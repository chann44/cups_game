/**
 * POST /api/game/play-round
 * Play a round - check if user survived
 */

import { NextRequest } from "next/server";
import { connectDB } from "@/src/lib/db/mongodb";
import { Game } from "@/src/lib/models/game";
import { User } from "@/src/lib/models/user";
import { verifyAuthToken } from "@/src/lib/auth/privy";
import { computeDeathTile } from "@/src/lib/crypto";
import {
  validateHexString,
  validateRoundIndex,
  validateTileChoice,
} from "@/src/lib/api/validation";
import { successResponse, handleApiError, errors } from "@/src/lib/api/error";
import type { PlayRoundRequest, PlayRoundResponse } from "@/src/lib/api/types";
import { GAME_STATUS } from "@/src/config/constants";

export async function POST(request: NextRequest) {
  try {
    // Authenticate user
    const user = await verifyAuthToken(request);

    // Parse request
    const body: PlayRoundRequest = await request.json();
    const gameId = validateHexString(body.gameId, "gameId");

    // Connect to database
    await connectDB();

    // Find game
    const game = await Game.findOne({ gameId });
    if (!game) {
      throw errors.notFound("Game not found");
    }

    // Verify ownership
    if (game.privyUserId !== user.privyUserId) {
      throw errors.forbidden("You don't own this game");
    }

    // Verify game is active
    // This blocks cashout_triggered games to prevent race condition exploit:
    // Player can't get cashout data for round N then continue playing
    if (game.status !== GAME_STATUS.ACTIVE) {
      throw errors.badRequest(`Game is not active (status: ${game.status})`);
    }

    // Verify on-chain
    if (!game.onChainVerified) {
      throw errors.badRequest(
        "Game not verified on-chain. Call /api/game/confirm first."
      );
    }

    // Validate round
    const roundIndex = validateRoundIndex(
      body.roundIndex,
      game.tilesArray.length
    );

    // Must play rounds in order
    if (roundIndex !== game.currentRound) {
      throw errors.badRequest(
        `Must play round ${game.currentRound} next (received ${roundIndex})`
      );
    }

    const nTiles = game.tilesArray[roundIndex];
    const tileChoice = validateTileChoice(body.tileChoice, nTiles);

    // Compute death tile for this round
    const deathTile = computeDeathTile(
      game.serverSeed as `0x${string}`,
      game.playerSeed as `0x${string}`,
      roundIndex,
      nTiles
    );

    // Check if player hit death tile
    if (tileChoice === deathTile) {
      // Player lost
      game.status = GAME_STATUS.LOST;
      await game.save();

      // Update user stats - increment lost count
      await User.findOneAndUpdate(
        { privyUserId: user.privyUserId },
        {
          $inc: { totalLost: 1 },
          lastActiveAt: new Date(),
        }
      );

      return successResponse<PlayRoundResponse>({
        gameId: game.gameId,
        survived: false,
        roundIndex,
        tileChoice,
        deathTile,
        currentRound: game.tilesArray.length, // Game over
        currentMultiplier: calculateMultiplier(game.tilesArray, roundIndex),
      });
    }

    // Player survived this round
    game.currentRound = roundIndex + 1;
    await game.save();

    // Calculate current payout and multiplier after surviving this round
    const currentPayout = calculatePayout(
      game.betAmount,
      game.tilesArray,
      roundIndex
    );
    const currentMultiplier = calculateMultiplier(game.tilesArray, roundIndex);

    // Calculate next round values if there are more rounds to play
    let nextMultiplier: string | undefined;
    let nextPayout: string | undefined;
    if (game.currentRound < game.tilesArray.length) {
      nextMultiplier = calculateMultiplier(game.tilesArray, game.currentRound);
      nextPayout = calculatePayout(
        game.betAmount,
        game.tilesArray,
        game.currentRound
      );
    }

    return successResponse<PlayRoundResponse>({
      gameId: game.gameId,
      survived: true,
      roundIndex,
      tileChoice,
      deathTile,
      currentRound: game.currentRound,
      currentMultiplier,
      currentPayout,
      nextMultiplier,
      nextPayout,
    });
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