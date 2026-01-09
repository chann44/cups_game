/**
 * POST /api/game/cashout/confirm
 * Confirm cashout transaction was completed on-chain
 */

import { NextRequest } from "next/server";
import { connectDB } from "@/src/lib/db/mongodb";
import { Game } from "@/src/lib/models/game";
import { verifyAuthToken } from "@/src/lib/auth/privy";
import { validateHexString } from "@/src/lib/api/validation";
import { successResponse, handleApiError, errors } from "@/src/lib/api/error";
import { GAME_STATUS } from "@/src/config/constants";
import type {
  CashoutConfirmResponse,
  ConfirmCashoutRequest,
} from "@/src/lib/api/types";

export async function POST(request: NextRequest) {
  try {
    // Authenticate user
    const user = await verifyAuthToken(request);

    // Parse request
    const body: ConfirmCashoutRequest = await request.json();
    const gameId = validateHexString(body.gameId, "gameId");
    const txHash = validateHexString(body.txHash, "txHash");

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

    // Verify game is in cashout_triggered state
    if (game.status !== GAME_STATUS.CASHOUT_TRIGGERED) {
      throw errors.badRequest(
        `Cannot confirm cashout. Game status is ${game.status}, expected ${GAME_STATUS.CASHOUT_TRIGGERED}`
      );
    }

    // Update game status to cashed out (completed)
    game.status = GAME_STATUS.CASHED_OUT;
    game.cashoutTransactionHash = txHash.toLowerCase();
    await game.save();

    const response: CashoutConfirmResponse = {
      gameId: game.gameId,
      status: game.status,
      payout: game.finalPayout || "0",
    };

    return successResponse(response);
  } catch (error) {
    return handleApiError(error);
  }
}