/**
 * Real Money Multiplier Display
 * Shows current and next multipliers, payouts, and round progress
 */

"use client";

import { formatCurrency } from "@/src/config/game-constants";
import { Trophy, TrendingUp } from "lucide-react";

interface RealMoneyMultiplierProps {
  currentRound: number;
  totalRounds: number;
  currentMultiplier: string;
  currentPayout: string;
  nextMultiplier?: string | null;
  nextPayout?: string | null;
  betAmount: string;
}

export function RealMoneyMultiplier({
  currentRound,
  totalRounds,
  currentMultiplier,
  currentPayout,
  nextMultiplier,
  nextPayout,
  betAmount,
}: RealMoneyMultiplierProps) {
  return (
    <div className="fixed top-24 left-8 pointer-events-auto z-20">
      <div
        className="bg-[#1a1a2e] p-4 rounded-xl border-2 border-neon-cyan"
        style={{ boxShadow: "0 0 20px rgba(0, 255, 255, 0.3)" }}
      >
        {/* Round Progress */}
        <div className="text-center mb-3">
          <div className="text-sm text-gray-400">Round</div>
          <div className="text-2xl font-bold text-neon-cyan">
            {currentRound + 1} / {totalRounds}
          </div>
        </div>

        {/* Current Status */}
        <div className="border-t border-gray-700 pt-3 mb-3">
          <div className="flex items-center gap-2 mb-2">
            <Trophy className="w-4 h-4 text-neon-pink" />
            <span className="text-xs text-gray-400">Current</span>
          </div>
          <div className="text-lg font-bold text-neon-pink">
            {currentMultiplier}
          </div>
          <div className="text-sm text-gray-300">
            {formatCurrency(currentPayout)} USDC
          </div>
        </div>

        {/* Next Round Preview */}
        {nextMultiplier && nextPayout && (
          <div className="border-t border-gray-700 pt-3">
            <div className="flex items-center gap-2 mb-2">
              <TrendingUp className="w-4 h-4 text-green-400" />
              <span className="text-xs text-gray-400">Next Round</span>
            </div>
            <div className="text-lg font-bold text-green-400">
              {nextMultiplier}
            </div>
            <div className="text-sm text-gray-300">
              {formatCurrency(nextPayout)} USDC
            </div>
          </div>
        )}

        {/* Bet Amount */}
        <div className="border-t border-gray-700 pt-3 mt-3">
          <div className="text-xs text-gray-500">
            Initial Bet: {formatCurrency(betAmount)} USDC
          </div>
        </div>
      </div>
    </div>
  );
}
