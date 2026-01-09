"use client";

import { useState } from 'react';

interface CashoutButtonProps {
  currentPayout: string;
  currentRound: number;
  disabled: boolean;
  onCashout: () => Promise<void>;
}

export default function CashoutButton({
  currentPayout,
  currentRound,
  disabled,
  onCashout,
}: CashoutButtonProps) {
  const [isCashingOut, setIsCashingOut] = useState(false);

  const handleCashout = async () => {
    try {
      setIsCashingOut(true);
      await onCashout();
    } catch (error) {
      console.error('Cashout failed:', error);
    } finally {
      setIsCashingOut(false);
    }
  };

  const canCashout = currentRound > 0 && !disabled;

  return (
    <button
      onClick={handleCashout}
      disabled={!canCashout || isCashingOut}
      className={`
        w-full py-4 rounded-lg font-bold text-sm uppercase tracking-wider transition-all
        ${canCashout
          ? 'bg-white text-gray-900 hover:bg-gray-100 shadow-lg'
          : 'bg-gray-600/50 text-gray-400 cursor-not-allowed'
        }
        ${isCashingOut ? 'opacity-75' : ''}
      `}
    >
      {isCashingOut ? 'Processing...' : 'Cash Out'}
    </button>
  );
}
