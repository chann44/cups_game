/**
 * Real Money Game UI Component
 * Full-screen UI overlay with bar background, multiplier display, upcoming rounds, and game hash
 */

"use client";

import { formatCurrency } from "@/src/config/game-constants";
import { useRealMoneyGame } from "@/src/hooks/useRealMoneyGame";
import CashoutButton from "./CashoutButton";

// Format gameId for display (0x892be...900d)
function formatGameHash(hash: string | null): string {
  if (!hash) return "";
  if (hash.length <= 12) return hash;
  return `${hash.slice(0, 6)}...${hash.slice(-4)}`;
}

interface UpcomingRound {
  tiles: number;
  multiplier: string;
}

export function RealMoneyGameUI() {
  const {
    isActive,
    gameId,
    currentRound,
    totalRounds,
    currentMultiplier,
    currentPayout,
    tilesArray,
    betAmount,
    isLoading,
    cashOut,
  } = useRealMoneyGame();

  if (!isActive) return null;

  // Calculate upcoming rounds with their multipliers
  const upcomingRounds: UpcomingRound[] = [];
  
  // Simple multiplier calculation based on tiles
  const calculateMultiplier = (tiles: number, roundIndex: number): string => {
    // Base multiplier increases with each safe round
    let mult = 1.0;
    for (let i = 0; i <= roundIndex; i++) {
      const tilesInRound = tilesArray[i] || 3;
      mult *= tilesInRound / (tilesInRound - 1);
    }
    return mult.toFixed(2) + "x";
  };

  // Get upcoming rounds (ones after current round)
  for (let i = currentRound + 1; i < Math.min(currentRound + 3, totalRounds); i++) {
    upcomingRounds.push({
      tiles: tilesArray[i] || 3,
      multiplier: calculateMultiplier(tilesArray[i] || 3, i),
    });
  }

  const formattedBetAmount = formatCurrency(betAmount);

  return (
    <>
      {/* Full-screen bar background */}
      <div
        className="fixed inset-0 z-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: "url('/bar-background.png')" }}
      />
      <div className="fixed inset-0 z-0 bg-black/30" />

      {/* Top Center - Round and Multiplier Display */}
      <div className="fixed top-16 left-1/2 transform -translate-x-1/2 z-20 pointer-events-none">
        {/* Round Label */}
        <div className="text-center mb-2">
          <span className="text-white text-sm font-semibold tracking-widest uppercase">
            Round {currentRound + 1}
          </span>
        </div>

        {/* Multiplier Box */}
        <div
          className="bg-[#1a1a2e]/90 px-8 py-4 rounded-xl border border-neon-pink"
          style={{ boxShadow: "0 0 20px rgba(255, 0, 222, 0.4)" }}
        >
          <div className="flex items-center gap-4">
            <span className="text-4xl font-bold text-white">
              {currentMultiplier}
            </span>
            <div className="flex items-center gap-1">
              <span className="text-neon-pink text-xl">◇</span>
              <span className="text-neon-pink text-xl font-bold">{formattedBetAmount}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Left Side - Upcoming Rounds */}
      {upcomingRounds.length > 0 && (
        <div className="fixed left-8 top-1/3 transform -translate-y-1/2 z-20 pointer-events-none flex flex-col gap-6">
          {upcomingRounds.map((round, index) => {
            const opacity = 0.4 + (upcomingRounds.length - index) * 0.2;
            const scale = 0.7 + (upcomingRounds.length - index) * 0.1;

            return (
              <div
                key={index}
                className="flex flex-col items-center"
                style={{ opacity, transform: `scale(${scale})` }}
              >
                {/* Mini cups arrangement */}
                <div className="flex flex-wrap justify-center gap-1 mb-2 max-w-[60px]">
                  {Array.from({ length: round.tiles }).map((_, i) => (
                    <div
                      key={i}
                      className="w-3 h-4 bg-red-600 rounded-sm"
                      style={{ boxShadow: "0 0 4px rgba(255, 0, 0, 0.5)" }}
                    />
                  ))}
                </div>
                {/* Multiplier */}
                <span className="text-white font-bold text-lg">{round.multiplier}</span>
              </div>
            );
          })}
        </div>
      )}

      {/* Bottom - Cashout Button & Game Hash */}
      <div className="fixed bottom-8 left-1/2 transform -translate-x-1/2 z-20 pointer-events-auto flex flex-col items-center gap-2">
        <div className="w-80">
          <CashoutButton
            currentPayout={currentPayout}
            currentRound={currentRound}
            disabled={isLoading}
            onCashout={cashOut}
          />
        </div>
        
        {/* Game Hash */}
        {gameId && (
          <div className="flex items-center gap-2 text-gray-400 text-xs">
            <span>🔒</span>
            <span>GAME HASH: {formatGameHash(gameId)}</span>
          </div>
        )}
      </div>

      {/* Sound Toggle - Bottom Right */}
      <button
        className="fixed bottom-4 right-4 z-20 p-2 text-gray-400 hover:text-white transition-colors pointer-events-auto"
        title="Toggle sound"
      >
        🔊
      </button>
    </>
  );
}
