/**
 * POST /api/game/start
 * Create a new game with Merkle commitment
 * Returns gameId and commitment for frontend to use in on-chain tx
 */

import { NextRequest } from "next/server";
import { connectDB } from "@/src/lib/db/mongodb";
import { Game } from "@/src/lib/models/game";
import { User } from "@/src/lib/models/user";
import { verifyAuthToken } from "@/src/lib/auth/privy";
import { generateGameId, setupGame } from "@/src/lib/crypto";
import {
  validateTilesArray,
  validateHexString,
  validateBetAmount,
} from "@/src/lib/api/validation";
import { successResponse, handleApiError, errors } from "@/src/lib/api/error";
import { getMaxBet } from "@/src/lib/contract/client";
import type { StartGameRequest, StartGameResponse } from "@/src/lib/api/types";
import { encodeFunctionData, parseAbi } from "viem";
import { env } from "@/src/config/env";
import { GAME_CONSTANTS, GAME_STATUS } from "@/src/config/constants";

// format string from 0x892be2880d86b17832cc7bd0210f469fcf7c0e3cf5aaa4aa798f044a5805900d to 0x8...00d
function formatString(str: string) {
    return str.slice(0, 6) + "..." + str.slice(-4);
}

export async function POST(request: NextRequest) {
  try {
    // Authenticate user
    const user = await verifyAuthToken(request);

    // Parse request body
    const body: StartGameRequest = await request.json();
    const { playerSeed, tilesArray, betAmount } = body;

    // Validate inputs
    const validatedTiles = validateTilesArray(tilesArray);
    const validatedPlayerSeed = validateHexString(playerSeed, "playerSeed");
    const validatedBetAmount = validateBetAmount(betAmount);

    // Check bet amount against contract max bet (1% of house pool)
    // Both amounts are in raw units (with 6 decimals), so we need to compare them properly
    const maxBet = await getMaxBet();
    const betAmountBigInt = BigInt(validatedBetAmount);
    const maxBetBigInt = BigInt(maxBet);
    
    // Convert to actual token amounts for better error messaging
    const betAmountActual = betAmountBigInt / BigInt(10 ** GAME_CONSTANTS.TOKEN_DECIMALS);
    const maxBetActual = maxBetBigInt / BigInt(10 ** GAME_CONSTANTS.TOKEN_DECIMALS);
    
    if (betAmountBigInt > maxBetBigInt) {
      throw errors.badRequest(
        `Bet amount (${betAmountActual} tokens) exceeds max bet (${maxBetActual} tokens). Max bet is 1% of house pool.`
      );
    }

    // Connect to database
    await connectDB();

    // Ensure user exists in DB
    let dbUser = await User.findOne({ privyUserId: user.privyUserId });
    if (!dbUser) {
      dbUser = new User({
        privyUserId: user.privyUserId,
        walletAddress: user.walletAddress,
      });
      await dbUser.save();
    }

    // Check for existing active game (pending or active status, not expired)
    const now = new Date();
    const existingGame = await Game.findOne({
      privyUserId: user.privyUserId,
      status: { $in: [GAME_STATUS.PENDING, GAME_STATUS.ACTIVE] },
      expiresAt: { $gt: now },
    }).sort({ createdAt: -1 });

    // If user has an active game that hasn't expired, prevent creating a new one
    if (existingGame) {
      throw errors.badRequest(
        `You already have an active game (${formatString(existingGame.gameId)}). Please finish or wait for your current game to expire before starting a new one. Use /api/game/active to retrieve your active game.`
      );
    }

    // No active game found, create a new game
    const gameId = generateGameId();
    const { serverSeed, serverSeedHash, merkleRoot } = setupGame(
      validatedPlayerSeed,
      validatedTiles
    );

    // Calculate expiration time (24 hours from now)
    const expiresAt = new Date(
      now.getTime() + GAME_CONSTANTS.GAME_EXPIRATION_HOURS * 60 * 60 * 1000
    );

    // Create game in database (status: pending until confirmed on-chain)
    const game = new Game({
      gameId,
      playerAddress: user.walletAddress,
      privyUserId: user.privyUserId,
      betAmount: validatedBetAmount,
      serverSeedHash,
      serverSeed, // Store server seed (will be kept secret until cashout)
      playerSeed: validatedPlayerSeed,
      tilesArray: validatedTiles,
      merkleRoot,
      status: "pending", // Will be "active" after on-chain confirmation
      currentRound: 0,
      onChainVerified: false,
      expiresAt,
    });

    await game.save();

    // Prepare transaction data for frontend
    const createGameAbi = parseAbi([
      "function createGame(bytes32 gameId, bytes32 commitment, bytes32 playerSeed, uint8[] tilesArray, uint256 betAmount) external",
    ]);

    const encodedData = encodeFunctionData({
      abi: createGameAbi,
      functionName: "createGame",
      args: [
        gameId as `0x${string}`,
        merkleRoot as `0x${string}`,
        validatedPlayerSeed as `0x${string}`,
        validatedTiles as number[],
        BigInt(validatedBetAmount),
      ],
    });

    const response: StartGameResponse = {
      gameId,
      commitment: merkleRoot,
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