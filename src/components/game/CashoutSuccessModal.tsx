/**
 * Cashout Success Modal
 * Shows transaction details and payout information
 */

"use client";

import { ExternalLink, CheckCircle, Wallet } from "lucide-react";
import { formatCurrency } from "@/src/config/game-constants";

interface CashoutSuccessModalProps {
  isOpen: boolean;
  txHash: string;
  payout: string;
  betAmount: string;
  roundsCompleted: number;
  onClose: () => void;
  onPlayAgain: () => void;
}

export function CashoutSuccessModal({
  isOpen,
  txHash,
  payout,
  betAmount,
  roundsCompleted,
  onClose,
  onPlayAgain,
}: CashoutSuccessModalProps) {
  console.log('[CashoutSuccessModal] render:', { isOpen, txHash, payout });
  
  if (!isOpen) return null;

  const explorerUrl = `https://explorer.movementnetwork.xyz/txn/${txHash}?network=testnet`;
  const profit = (BigInt(payout) - BigInt(betAmount)).toString();

  return (
    <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50 pointer-events-auto">
      <div
        className="bg-[#1a1a2e] p-8 rounded-xl max-w-md w-full mx-4 border-2 border-green-400"
        style={{ boxShadow: "0 0 40px rgba(0, 255, 0, 0.5)" }}
      >
        {/* Header */}
        <div className="text-center mb-6">
          <CheckCircle className="w-16 h-16 text-green-400 mx-auto mb-3" />
          <h2 className="text-3xl font-bold text-green-400">
            💰 Cashout Successful!
          </h2>
          <p className="text-gray-300 mt-2">
            You completed {roundsCompleted} rounds
          </p>
        </div>

        {/* Payout Details */}
        <div className="bg-[#16213e] p-4 rounded-lg mb-4">
          <div className="flex justify-between mb-2">
            <span className="text-gray-400">Initial Bet:</span>
            <span className="text-white font-bold">
              {formatCurrency(betAmount)} USDC
            </span>
          </div>
          <div className="flex justify-between mb-2">
            <span className="text-gray-400">Payout:</span>
            <span className="text-green-400 font-bold text-xl">
              {formatCurrency(payout)} USDC
            </span>
          </div>
          <div className="flex justify-between border-t border-gray-700 pt-2">
            <span className="text-gray-400">Profit:</span>
            <span className="text-green-400 font-bold">
              +{formatCurrency(profit)} USDC
            </span>
          </div>
        </div>

        {/* Transaction Link */}
        <a
          href={explorerUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 bg-[#16213e] p-3 rounded-lg mb-6 hover:bg-[#1e2a47] transition-all text-neon-cyan"
        >
          <Wallet className="w-4 h-4" />
          <span className="text-sm">View Transaction</span>
          <ExternalLink className="w-4 h-4" />
        </a>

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
            className="flex-1 px-4 py-3 bg-gradient-to-r from-green-500 to-emerald-600 text-white rounded-lg hover:from-green-600 hover:to-emerald-700 transition-all font-medium"
          >
            Play Again
          </button>
        </div>
      </div>
    </div>
  );
}
