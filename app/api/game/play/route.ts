/**
 * POST /api/game/play
 * Submit a move (tile choice) for the current round
 * Backend checks if it's a death tile and updates game state
 */

import { NextRequest } from "next/server";
import { connectDB } from "@/src/lib/db/mongodb";
import { Game } from "@/src/lib/models/game";
import { verifyAuthToken } from "@/src/lib/auth/privy";
import { validateHexString } from "@/src/lib/api/validation";
import { successResponse, handleApiError, errors } from "@/src/lib/api/error";
import { computeDeathTile } from "@/src/lib/crypto";
import { GAME_STATUS, GAME_CONSTANTS } from "@/src/config/constants";

interface PlayMoveRequest {
  gameId: string;
  tileChoice: number; // 0-indexed tile choice for current round
}

interface PlayMoveResponse {
  success: boolean;
  isDeathTile: boolean;
  gameOver: boolean;
  currentRound: number;
  tilesInRound: number;
  currentMultiplier: string;
  currentPayout: string;
  nextMultiplier?: string;
  nextPayout?: string;
  nextTilesCount?: number;
}

export async function POST(request: NextRequest) {
  try {
    // Authenticate user
    const user = await verifyAuthToken(request);

    // Parse request
    const body: PlayMoveRequest = await request.json();
    const gameId = validateHexString(body.gameId, "gameId");
    const { tileChoice } = body;

    if (typeof tileChoice !== "number" || tileChoice < 0) {
      throw errors.badRequest("tileChoice must be a non-negative number");
    }

    // Connect to database
    await connectDB();

    // Find game
    const game = await Game.findOne({ gameId });
    if (!game) {
      throw errors.notFound("Game not found");
    }

    // Verify user owns this game
    if (game.privyUserId !== user.privyUserId) {
      throw errors.forbidden("You don't own this game");
    }

    // Verify game is active
    if (game.status !== GAME_STATUS.ACTIVE) {
      throw errors.badRequest(`Game is not active. Current status: ${game.status}`);
    }

    // Verify round is valid
    const currentRound = game.currentRound;
    if (currentRound >= game.tilesArray.length) {
      throw errors.badRequest("All rounds completed. Please cash out.");
    }

    const nTiles = game.tilesArray[currentRound];

    // Verify tile choice is valid
    if (tileChoice >= nTiles) {
      throw errors.badRequest(`tileChoice (${tileChoice}) must be less than ${nTiles}`);
    }

    // Compute death tile for this round
    if (!game.serverSeed) {
      throw errors.internal("Server seed not available");
    }

    const deathTile = computeDeathTile(
      game.serverSeed as `0x${string}`,
      game.playerSeed as `0x${string}`,
      currentRound,
      nTiles
    );

    const isDeathTile = tileChoice === deathTile;

    if (isDeathTile) {
      // Player hit the death tile - game over (lost)
      game.status = GAME_STATUS.LOST;
      await game.save();

      return successResponse<PlayMoveResponse>({
        success: true,
        isDeathTile: true,
        gameOver: true,
        currentRound,
        tilesInRound: nTiles,
        currentMultiplier: "0x",
        currentPayout: "0",
      });
    }

    // Player survived this round - advance to next round
    game.currentRound = currentRound + 1;
    await game.save();

    // Calculate current multiplier and payout
    const currentMultiplier = calculateMultiplier(game.tilesArray, currentRound);
    const currentPayout = calculatePayout(game.betAmount, game.tilesArray, currentRound);

    // Check if game is complete
    const gameComplete = game.currentRound >= game.tilesArray.length;

    // Calculate next round values if not complete
    let nextMultiplier: string | undefined;
    let nextPayout: string | undefined;
    let nextTilesCount: number | undefined;

    if (!gameComplete) {
      nextMultiplier = calculateMultiplier(game.tilesArray, game.currentRound);
      nextPayout = calculatePayout(game.betAmount, game.tilesArray, game.currentRound);
      nextTilesCount = game.tilesArray[game.currentRound];
    }

    return successResponse<PlayMoveResponse>({
      success: true,
      isDeathTile: false,
      gameOver: gameComplete,
      currentRound: game.currentRound,
      tilesInRound: nTiles,
      currentMultiplier,
      currentPayout,
      nextMultiplier,
      nextPayout,
      nextTilesCount,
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
