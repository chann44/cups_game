/**
 * GET /api/game/[gameId]
 * Get game state and details
 */

import { NextRequest } from "next/server";
import { connectDB } from "@/src/lib/db/mongodb";
import { Game } from "@/src/lib/models/game";
import { verifyAuthToken } from "@/src/lib/auth/privy";
import { successResponse, handleApiError, errors } from "@/src/lib/api/error";
import type { GameStateResponse } from "@/src/lib/api/types";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ gameId: string }> }
) {
  try {
    // Authenticate user
    const user = await verifyAuthToken(request);

    const { gameId } = await params;

    // Connect to database
    await connectDB();

    // Find game
    const game = await Game.findOne({ gameId });
    if (!game) {
      throw errors.notFound("Game not found");
    }

    // Verify ownership (user can only see their own games)
    if (game.privyUserId !== user.privyUserId) {
      throw errors.forbidden("You don't own this game");
    }

    // Calculate current and next payouts if game is active
    let currentMultiplier: string | undefined;
    let currentPayout: string | undefined;
    let nextMultiplier: string | undefined;
    let nextPayout: string | undefined;

    if (game.status === "active") {
      if (game.currentRound > 0) {
        // Player has completed some rounds
        const roundReached = game.currentRound - 1;
        currentMultiplier = calculateMultiplier(game.tilesArray, roundReached);
        currentPayout = calculatePayout(
          game.betAmount,
          game.tilesArray,
          roundReached
        );
      } else {
        // No rounds played yet - show initial values
        currentMultiplier = "1.00x";
        currentPayout = game.betAmount;
      }

      // Calculate next round values if there are more rounds to play
      if (game.currentRound < game.tilesArray.length) {
        nextMultiplier = calculateMultiplier(
          game.tilesArray,
          game.currentRound
        );
        nextPayout = calculatePayout(
          game.betAmount,
          game.tilesArray,
          game.currentRound
        );
      }
    }

    const response: GameStateResponse = {
      gameId: game.gameId,
      betAmount: game.betAmount,
      tilesArray: game.tilesArray,
      status: game.status,
      currentRound: game.currentRound,
      onChainVerified: game.onChainVerified,
      currentMultiplier,
      currentPayout,
      nextMultiplier,
      nextPayout,
    };

    return successResponse(response);
  } catch (error) {
    return handleApiError(error);
  }
}

/**
 * Calculate payout for survived rounds
 */
function calculatePayout(
  betAmount: string,
  tilesArray: number[],
  roundReached: number
): string {
  let payout = BigInt(betAmount);

  for (let i = 0; i <= roundReached; i++) {
    const nTiles = BigInt(tilesArray[i]);
    payout = (payout * nTiles) / (nTiles - BigInt(1));
  }

  return payout.toString();
}

/**
 * Calculate multiplier for survived rounds
 */
function calculateMultiplier(
  tilesArray: number[],
  roundReached: number
): string {
  let multiplier = 1.0;

  for (let i = 0; i <= roundReached; i++) {
    const nTiles = tilesArray[i];
    multiplier *= nTiles / (nTiles - 1);
  }

  return multiplier.toFixed(2) + "x";
}