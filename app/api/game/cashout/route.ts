/**
 * POST /api/game/cashout
 * Generate Merkle proofs and reveal server seed for on-chain cashout
 */

import { NextRequest } from "next/server";
import { connectDB } from "@/src/lib/db/mongodb";
import { Game } from "@/src/lib/models/game";
import { User } from "@/src/lib/models/user";
import { verifyAuthToken } from "@/src/lib/auth/privy";
import { buildMerkleTree, generateAllProofs } from "@/src/lib/crypto";
import { validateHexString } from "@/src/lib/api/validation";
import { successResponse, handleApiError, errors } from "@/src/lib/api/error";
import type { CashoutRequest, CashoutResponse } from "@/src/lib/api/types";
import { GAME_STATUS, GAME_CONSTANTS } from "@/src/config/constants";
import { encodeFunctionData, parseAbi } from "viem";
import { env } from "@/src/config/env";

export async function POST(request: NextRequest) {
  try {
    // Authenticate user
    const user = await verifyAuthToken(request);

    // Parse request
    const body: CashoutRequest = await request.json();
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
    if (game.status !== GAME_STATUS.ACTIVE) {
      throw errors.badRequest(`Cannot cashout. Game status: ${game.status}`);
    }

    // Verify on-chain
    if (!game.onChainVerified) {
      throw errors.badRequest("Game not verified on-chain");
    }

    // Calculate round reached from server-tracked currentRound
    // currentRound is the NEXT round to play, so last completed round is currentRound - 1
    if (game.currentRound === 0) {
      throw errors.badRequest(
        "You haven't completed any rounds yet. Play at least one round before cashing out."
      );
    }

    const roundReached = game.currentRound - 1;

    // Rebuild Merkle tree with the server seed
    const { tree, leaves } = buildMerkleTree(
      game.serverSeed as `0x${string}`,
      game.playerSeed as `0x${string}`,
      game.tilesArray
    );

    // Generate Merkle proofs for all survived rounds
    const merkleProofs = generateAllProofs(tree, roundReached, leaves);

    // Calculate payout
    const { netPayout } = calculatePayoutWithFee(
      game.betAmount,
      game.tilesArray,
      roundReached
    );

    // CRITICAL: Mark game as cashout_triggered to prevent further play
    // This prevents the race condition where player gets cashout data, dies in next round,
    // then uses old cashout data on-chain
    game.status = GAME_STATUS.CASHOUT_TRIGGERED; // Lock the game
    game.finalPayout = netPayout;
    await game.save();

    // Update user stats
    await User.findOneAndUpdate(
      { privyUserId: user.privyUserId },
      {
        $inc: { totalWon: 1 },
        lastActiveAt: new Date(),
      }
    );

    // Prepare transaction data for frontend
    const cashoutAbi = parseAbi([
      "function cashout(bytes32 gameId, uint8 roundReached, bytes32 serverSeed, bytes32[][] merkleProofs) external",
    ]);

    const encodedData = encodeFunctionData({
      abi: cashoutAbi,
      functionName: "cashout",
      args: [
        gameId as `0x${string}`,
        roundReached,
        game.serverSeed as `0x${string}`,
        merkleProofs as `0x${string}`[][],
      ],
    });

    const response: CashoutResponse = {
      gameId: game.gameId,
      serverSeed: game.serverSeed as string,
      merkleProofs: merkleProofs.map((proof) => proof as string[]),
      roundReached,
      payout: netPayout,
      transactionData: {
        to: env.contractAddress,
        data: encodedData,
        value: "0",
      },
    };

    return successResponse(response);
  } catch (error) {
    return handleApiError(error);
  }
}

/**
 * Calculate payout with house edge fee
 */
function calculatePayoutWithFee(
  betAmount: string,
  tilesArray: number[],
  roundReached: number
): { grossPayout: string; fee: string; netPayout: string } {
  let payout = BigInt(betAmount);

  // Apply multiplier for each round survived
  for (let i = 0; i <= roundReached; i++) {
    const nTiles = BigInt(tilesArray[i]);
    payout = (payout * nTiles) / (nTiles - BigInt(1));
  }

  const grossPayout = payout;

  // Calculate house edge fee (10% of winnings)
  const winAmount =
    grossPayout > BigInt(betAmount)
      ? grossPayout - BigInt(betAmount)
      : BigInt(0);
  const fee =
    (winAmount * BigInt(GAME_CONSTANTS.HOUSE_EDGE_PERCENT)) / BigInt(100);
  const netPayout = grossPayout - fee;

  return {
    grossPayout: grossPayout.toString(),
    fee: fee.toString(),
    netPayout: netPayout.toString(),
  };
}