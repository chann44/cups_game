"use client";

import { formatCurrency, GAME_CONFIG, GameMode } from '@/src/config/game-constants';

interface GameOverModalProps {
  isOpen: boolean;
  isWin: boolean;
  finalRound: number;
  totalRounds: number;
  betAmount: string;
  finalPayout: string;
  finalMultiplier: number;
  gameMode: GameMode;
  onRestart: () => void;
  onClose: () => void;
}

export default function GameOverModal({
  isOpen,
  isWin,
  finalRound,
  totalRounds,
  betAmount,
  finalPayout,
  finalMultiplier,
  gameMode,
  onRestart,
  onClose,
}: GameOverModalProps) {
  if (!isOpen) return null;

  const isRealMoney = gameMode === GameMode.REAL_MONEY;
  const profit = BigInt(finalPayout) - BigInt(betAmount);
  const isProfit = profit > BigInt(0);

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl max-w-md w-full p-8 shadow-2xl">
        {/* Header */}
        <div className="text-center mb-6">
          <div className="text-6xl mb-4">{isWin ? '🎉' : '💔'}</div>
          <h2 className="text-3xl font-bold text-gray-900 mb-2">
            {isWin ? 'Congratulations!' : 'Game Over'}
          </h2>
          <p className="text-gray-600">
            {isWin 
              ? 'You successfully cashed out!' 
              : `You made it to round ${finalRound} of ${totalRounds}`}
          </p>
        </div>

        {/* Stats */}
        <div className="space-y-3 mb-6">
          <div className="bg-gray-50 rounded-lg p-4">
            <p className="text-sm text-gray-600 mb-1">Final Multiplier</p>
            <p className="text-2xl font-bold text-gray-900">
              {finalMultiplier.toFixed(2)}x
            </p>
          </div>

          {isRealMoney && (
            <>
              <div className="bg-blue-50 rounded-lg p-4">
                <p className="text-sm text-gray-600 mb-1">Bet Amount</p>
                <p className="text-xl font-bold text-gray-900">
                  {formatCurrency(betAmount)} {GAME_CONFIG.TOKEN_SYMBOL}
                </p>
              </div>

              <div className={`rounded-lg p-4 ${isProfit ? 'bg-green-50' : 'bg-red-50'}`}>
                <p className="text-sm text-gray-600 mb-1">
                  {isWin ? 'Total Payout' : 'Amount Lost'}
                </p>
                <p className={`text-2xl font-bold ${isProfit ? 'text-green-700' : 'text-red-700'}`}>
                  {isWin 
                    ? `${formatCurrency(finalPayout)} ${GAME_CONFIG.TOKEN_SYMBOL}`
                    : `${formatCurrency(betAmount)} ${GAME_CONFIG.TOKEN_SYMBOL}`}
                </p>
                {isWin && (
                  <p className={`text-sm mt-1 ${isProfit ? 'text-green-600' : 'text-gray-600'}`}>
                    {isProfit ? '+' : ''}{formatCurrency(profit.toString())} {GAME_CONFIG.TOKEN_SYMBOL} profit
                  </p>
                )}
              </div>
            </>
          )}
        </div>

        {/* Game Mode Info */}
        {!isRealMoney && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 mb-4">
            <p className="text-xs text-yellow-800">
              💡 This was a demo game. Switch to Real Money mode to win actual USDC!
            </p>
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 bg-gray-200 text-gray-800 px-6 py-3 rounded-lg hover:bg-gray-300 transition-colors font-medium"
          >
            Close
          </button>
          <button
            onClick={onRestart}
            className="flex-1 bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors font-medium"
          >
            {isRealMoney ? `Play Again (${formatCurrency(betAmount)} ${GAME_CONFIG.TOKEN_SYMBOL})` : 'Play Again'}
          </button>
        </div>
      </div>
    </div>
  );
}
