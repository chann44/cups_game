"use client";

import { calculateMultiplier, calculateCumulativeMultiplier, formatCurrency, GAME_CONFIG } from '@/src/config/game-constants';

interface MultiplierDisplayProps {
  currentRound: number;
  tilesArray: number[];
  betAmount: string;
}

export default function MultiplierDisplay({
  currentRound,
  tilesArray,
  betAmount,
}: MultiplierDisplayProps) {
  // Get tiles for completed rounds
  const completedTiles = tilesArray.slice(0, currentRound);
  
  // Calculate current multiplier
  const currentMultiplier = currentRound > 0 
    ? calculateCumulativeMultiplier(completedTiles)
    : 1;
  
  // Calculate next multiplier (if there's a next round)
  const nextTiles = tilesArray[currentRound];
  const nextRoundMultiplier = nextTiles ? calculateMultiplier(nextTiles) : 0;
  const nextMultiplier = currentMultiplier * nextRoundMultiplier;
  
  // Calculate payouts
  const bet = BigInt(betAmount);
  const currentPayout = bet * BigInt(Math.floor(currentMultiplier * 1000)) / BigInt(1000);
  const nextPayout = nextTiles ? bet * BigInt(Math.floor(nextMultiplier * 1000)) / BigInt(1000) : BigInt(0);

  return (
    <div className="bg-gradient-to-br from-purple-500 to-indigo-600 rounded-xl p-6 text-white shadow-lg">
      <div className="flex flex-col gap-4">
        {/* Round Info */}
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-medium opacity-90">Round {currentRound}/{tilesArray.length}</h3>
          <div className="text-xs opacity-75">Bet: {formatCurrency(betAmount)} {GAME_CONFIG.TOKEN_SYMBOL}</div>
        </div>

        {/* Current Multiplier */}
        <div className="bg-white bg-opacity-20 rounded-lg p-4">
          <p className="text-xs opacity-90 mb-1">Current Multiplier</p>
          <div className="flex items-baseline gap-2">
            <span className="text-4xl font-bold">{currentMultiplier.toFixed(2)}x</span>
            <span className="text-lg opacity-75">
              = {formatCurrency(currentPayout.toString())} {GAME_CONFIG.TOKEN_SYMBOL}
            </span>
          </div>
        </div>

        {/* Next Round Preview */}
        {nextTiles && (
          <div className="border-t border-white border-opacity-20 pt-3">
            <p className="text-xs opacity-75 mb-2">If you win next round:</p>
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xl font-bold">{nextMultiplier.toFixed(2)}x</span>
                <span className="text-xs opacity-75 ml-2">
                  (+{nextRoundMultiplier.toFixed(2)}x)
                </span>
              </div>
              <div className="text-right">
                <span className="text-lg font-semibold">
                  {formatCurrency(nextPayout.toString())} {GAME_CONFIG.TOKEN_SYMBOL}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
