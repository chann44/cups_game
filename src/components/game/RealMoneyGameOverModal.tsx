/**
 * Game Over Modal for Real Money Mode
 * Shows result and allows replay or cashout
 */

"use client";

import { ExternalLink, TrendingDown, Trophy } from "lucide-react";
import { formatCurrency } from "@/src/config/game-constants";

interface RealMoneyGameOverModalProps {
  isOpen: boolean;
  won: boolean;
  currentRound: number;
  totalRounds: number;
  betAmount: string;
  finalPayout: string;
  onPlayAgain: () => void;
  onClose: () => void;
}

export function RealMoneyGameOverModal({
  isOpen,
  won,
  currentRound,
  totalRounds,
  betAmount,
  finalPayout,
  onPlayAgain,
  onClose,
}: RealMoneyGameOverModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50 pointer-events-auto">
      <div
        className="bg-[#1a1a2e] p-8 rounded-xl max-w-md w-full mx-4 border-2"
        style={{
          borderColor: won ? "#00ff00" : "#ff1493",
          boxShadow: won
            ? "0 0 40px rgba(0, 255, 0, 0.5)"
            : "0 0 40px rgba(255, 20, 147, 0.5)",
        }}
      >
        {/* Header */}
        <div className="text-center mb-6">
          {won ? (
            <>
              <Trophy className="w-16 h-16 text-green-400 mx-auto mb-3" />
              <h2 className="text-3xl font-bold text-green-400">
                💰 Game Complete!
              </h2>
              <p className="text-gray-300 mt-2">
                Completed {currentRound} / {totalRounds} rounds
              </p>
            </>
          ) : (
            <>
              <TrendingDown className="w-16 h-16 text-red-400 mx-auto mb-3" />
              <h2 className="text-3xl font-bold text-red-400">💀 Game Over</h2>
              <p className="text-gray-300 mt-2">
                Hit death cup on round {currentRound + 1}
              </p>
            </>
          )}
        </div>

        {/* Stats */}
        <div className="bg-[#16213e] p-4 rounded-lg mb-6">
          <div className="flex justify-between mb-2">
            <span className="text-gray-400">Initial Bet:</span>
            <span className="text-white font-bold">
              {formatCurrency(betAmount)} USDC
            </span>
          </div>
          {won && (
            <>
              <div className="flex justify-between mb-2">
                <span className="text-gray-400">Final Payout:</span>
                <span className="text-green-400 font-bold">
                  {formatCurrency(finalPayout)} USDC
                </span>
              </div>
              <div className="flex justify-between border-t border-gray-700 pt-2">
                <span className="text-gray-400">Profit:</span>
                <span className="text-green-400 font-bold">
                  +{formatCurrency((BigInt(finalPayout) - BigInt(betAmount)).toString())} USDC
                </span>
              </div>
            </>
          )}
          {!won && (
            <div className="flex justify-between border-t border-gray-700 pt-2">
              <span className="text-gray-400">Loss:</span>
              <span className="text-red-400 font-bold">
                -{formatCurrency(betAmount)} USDC
              </span>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-3 bg-gray-700 text-white rounded-lg hover:bg-gray-600 transition-all font-medium"
          >
            Close
          </button>
          <button
            onClick={onPlayAgain}
            className="flex-1 px-4 py-3 bg-gradient-to-r from-pink-500 to-purple-600 text-white rounded-lg hover:from-pink-600 hover:to-purple-700 transition-all font-medium"
          >
            Play Again
          </button>
        </div>
      </div>
    </div>
  );
}
