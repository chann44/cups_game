/**
 * GET /api/game/active
 * Get the current active game for the authenticated user
 * Returns the game if there's an active, non-expired game
 */

import { NextRequest } from "next/server";
import { connectDB } from "@/src/lib/db/mongodb";
import { Game } from "@/src/lib/models/game";
import { verifyAuthToken } from "@/src/lib/auth/privy";
import { successResponse, handleApiError, errors } from "@/src/lib/api/error";
import { GAME_STATUS } from "@/src/config/constants";
import type { GameStateResponse } from "@/src/lib/api/types";

/**s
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

export async function GET(request: NextRequest) {
  try {
    // Authenticate user
    const user = await verifyAuthToken(request);

    // Connect to database
    await connectDB();

    // Find active game (pending or active status, not expired)
    const now = new Date();
    const game = await Game.findOne({
      privyUserId: user.privyUserId,
      status: { $in: [GAME_STATUS.PENDING, GAME_STATUS.ACTIVE] },
      expiresAt: { $gt: now },
    }).sort({ createdAt: -1 });

    // If no active game found, return 404
    if (!game) {
      throw errors.notFound("No active game found");
    }

    // Calculate current and next payouts if game is active
    let currentMultiplier: string | undefined;
    let currentPayout: string | undefined;
    let nextMultiplier: string | undefined;
    let nextPayout: string | undefined;

    if (game.status === GAME_STATUS.ACTIVE) {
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