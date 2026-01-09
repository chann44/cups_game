/**
 * GET /api/contract/limits
 * Get current contract limits (house pool, max bet, max win)
 */

import { getHousePool, getMaxBet, getMaxWin } from "@/src/lib/contract/client";
import { successResponse, handleApiError } from "@/src/lib/api/error";

export async function GET() {
  try {
    // Fetch all limits from contract
    const [housePool, maxBet, maxWin] = await Promise.all([
      getHousePool(),
      getMaxBet(),
      getMaxWin(),
    ]);

    return successResponse({
      housePool: housePool.toString(),
      maxBet: maxBet.toString(),
      maxWin: maxWin.toString(),
      housePoolUSDC: (Number(housePool) / 1e6).toFixed(2),
      maxBetUSDC: (Number(maxBet) / 1e6).toFixed(2),
      maxWinUSDC: (Number(maxWin) / 1e6).toFixed(2),
    });
  } catch (error) {
    return handleApiError(error);
  }
}