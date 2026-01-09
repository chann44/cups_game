"use client";

import { GameMode } from '@/src/config/game-constants';

interface GameModeSelectorProps {
  currentMode: GameMode;
  onModeChange: (mode: GameMode) => void;
  isWalletConnected: boolean;
  hasMinimumBalance: boolean;
  disabled?: boolean;
}

export default function GameModeSelector({
  currentMode,
  onModeChange,
  isWalletConnected,
  hasMinimumBalance,
  disabled = false,
}: GameModeSelectorProps) {
  const canPlayRealMoney = isWalletConnected && hasMinimumBalance;

  return (
    <div className="flex flex-col gap-4 mb-6">
      <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
        Choose Game Mode
      </h2>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Demo Mode Card */}
        <button
          onClick={() => onModeChange(GameMode.DEMO)}
          disabled={disabled}
          className={`
            relative p-6 rounded-xl border-2 transition-all
            ${currentMode === GameMode.DEMO
              ? 'border-blue-500 bg-blue-50 shadow-lg scale-105'
              : 'border-gray-300 bg-white hover:border-blue-300 hover:shadow-md'
            }
            ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
          `}
        >
          <div className="flex flex-col items-start gap-3">
            <div className="flex items-center gap-2">
              <span className="text-3xl">🎮</span>
              <h3 className="text-xl font-bold text-gray-900">Demo Mode</h3>
            </div>
            
            <div className="text-left space-y-2">
              <p className="text-sm text-gray-600">
                Play for free to learn the game
              </p>
              <ul className="text-xs text-gray-500 space-y-1">
                <li>✓ No wallet required</li>
                <li>✓ Unlimited practice rounds</li>
                <li>✓ No real money involved</li>
              </ul>
            </div>
            
            {currentMode === GameMode.DEMO && (
              <div className="absolute top-3 right-3">
                <span className="bg-blue-500 text-white text-xs px-2 py-1 rounded-full">
                  Active
                </span>
              </div>
            )}
          </div>
        </button>

        {/* Real Money Mode Card */}
        <button
          onClick={() => canPlayRealMoney && onModeChange(GameMode.REAL_MONEY)}
          disabled={disabled || !canPlayRealMoney}
          className={`
            relative p-6 rounded-xl border-2 transition-all
            ${currentMode === GameMode.REAL_MONEY
              ? 'border-green-500 bg-green-50 shadow-lg scale-105'
              : canPlayRealMoney
                ? 'border-gray-300 bg-white hover:border-green-300 hover:shadow-md'
                : 'border-gray-200 bg-gray-50 opacity-60'
            }
            ${disabled || !canPlayRealMoney ? 'cursor-not-allowed' : 'cursor-pointer'}
          `}
        >
          <div className="flex flex-col items-start gap-3">
            <div className="flex items-center gap-2">
              <span className="text-3xl">💰</span>
              <h3 className="text-xl font-bold text-gray-900">Real Money Mode</h3>
            </div>
            
            <div className="text-left space-y-2">
              <p className="text-sm text-gray-600">
                Play with real USDC on Movement
              </p>
              <ul className="text-xs text-gray-500 space-y-1">
                <li className={isWalletConnected ? '✓' : '✗'}>
                  {isWalletConnected ? '✓' : '✗'} Wallet connected
                </li>
                <li className={hasMinimumBalance ? '✓' : '✗'}>
                  {hasMinimumBalance ? '✓' : '✗'} Minimum 50 USDC balance
                </li>
                <li>💎 Win real money</li>
              </ul>
            </div>

            {currentMode === GameMode.REAL_MONEY && (
              <div className="absolute top-3 right-3">
                <span className="bg-green-500 text-white text-xs px-2 py-1 rounded-full">
                  Active
                </span>
              </div>
            )}
            
            {!canPlayRealMoney && (
              <div className="mt-2 text-xs text-orange-600 font-medium">
                {!isWalletConnected 
                  ? 'Connect wallet to enable'
                  : 'Insufficient balance (need 50 USDC)'}
              </div>
            )}
          </div>
        </button>
      </div>
    </div>
  );
}
