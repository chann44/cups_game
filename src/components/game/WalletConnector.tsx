"use client";

import { useState } from 'react';
import { usePrivy } from '@privy-io/react-auth';
import { useCreateWallet } from '@privy-io/react-auth/extended-chains';
import { createMovementWallet } from '@/src/lib/privy-movement';
import { formatCurrency, GAME_CONFIG, hasMinimumBalance } from '@/src/config/game-constants';

interface WalletConnectorProps {
  balance: string;
  onBalanceUpdate: (balance: string) => void;
  onFaucetRequest: () => Promise<void>;
}

export default function WalletConnector({
  balance,
  onBalanceUpdate,
  onFaucetRequest,
}: WalletConnectorProps) {
  const { login, logout, authenticated, user } = usePrivy();
  const { createWallet } = useCreateWallet();
  const [isCreatingWallet, setIsCreatingWallet] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Get the Aptos wallet address
  const aptosWallet = user?.linkedAccounts?.find(
    (account: any) => account.chainType === 'aptos'
  ) as any;
  const walletAddress = aptosWallet?.address;

  const handleCreateWallet = async () => {
    if (!authenticated || !user) return;

    try {
      setIsCreatingWallet(true);
      setError(null);
      
      const wallet = await createMovementWallet(user, createWallet);
      console.log('Wallet created:', wallet.address);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create wallet');
    } finally {
      setIsCreatingWallet(false);
    }
  };

  const handleFaucet = async () => {
    try {
      setError(null);
      await onFaucetRequest();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Faucet request failed');
    }
  };

  const meetsMinimum = hasMinimumBalance(balance);
  const formattedBalance = formatCurrency(balance);

  if (!authenticated) {
    return (
      <div className="bg-white rounded-xl p-6 border-2 border-gray-200 shadow-sm">
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="text-5xl">🔐</div>
          <h3 className="text-xl font-bold text-gray-900">Connect Wallet</h3>
          <p className="text-sm text-gray-600">
            Connect your wallet to play with real money
          </p>
          <button
            onClick={login}
            className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors font-medium"
          >
            Connect with Privy
          </button>
        </div>
      </div>
    );
  }

  if (!walletAddress) {
    return (
      <div className="bg-white rounded-xl p-6 border-2 border-gray-200 shadow-sm">
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="text-5xl">💼</div>
          <h3 className="text-xl font-bold text-gray-900">Create Movement Wallet</h3>
          <p className="text-sm text-gray-600">
            You need a Movement wallet to play
          </p>
          <button
            onClick={handleCreateWallet}
            disabled={isCreatingWallet}
            className="bg-green-600 text-white px-6 py-3 rounded-lg hover:bg-green-700 transition-colors font-medium disabled:bg-gray-400"
          >
            {isCreatingWallet ? 'Creating...' : 'Create Wallet'}
          </button>
          {error && (
            <p className="text-sm text-red-600">{error}</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl p-6 border-2 border-gray-200 shadow-sm">
      <div className="flex flex-col gap-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-gray-900">Your Wallet</h3>
          <button
            onClick={logout}
            className="text-sm text-gray-600 hover:text-red-600 transition-colors"
          >
            Disconnect
          </button>
        </div>

        {/* Wallet Address */}
        <div className="bg-gray-50 rounded-lg p-3">
          <p className="text-xs text-gray-500 mb-1">Address</p>
          <p className="text-sm font-mono text-gray-900 break-all">
            {walletAddress.slice(0, 10)}...{walletAddress.slice(-8)}
          </p>
        </div>

        {/* Balance Display */}
        <div className={`rounded-lg p-4 ${meetsMinimum ? 'bg-green-50 border-2 border-green-200' : 'bg-orange-50 border-2 border-orange-200'}`}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-600 mb-1">Balance</p>
              <p className="text-2xl font-bold text-gray-900">
                {formattedBalance} {GAME_CONFIG.TOKEN_SYMBOL}
              </p>
            </div>
            {meetsMinimum ? (
              <div className="text-green-600 text-3xl">✓</div>
            ) : (
              <div className="text-orange-600 text-3xl">⚠️</div>
            )}
          </div>
          {!meetsMinimum && (
            <p className="text-xs text-orange-700 mt-2">
              Need {formatCurrency(GAME_CONFIG.MINIMUM_BALANCE)} {GAME_CONFIG.TOKEN_SYMBOL} minimum
            </p>
          )}
        </div>

        {/* Faucet Button (Testnet only) */}
        <button
          onClick={handleFaucet}
          className="bg-blue-500 text-white px-4 py-2 rounded-lg hover:bg-blue-600 transition-colors text-sm font-medium"
        >
          🚰 Get Test Tokens
        </button>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-3">
            <p className="text-sm text-red-700">{error}</p>
          </div>
        )}
      </div>
    </div>
  );
}
