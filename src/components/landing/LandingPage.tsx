"use client";

import { useState, useEffect } from "react";
import { usePrivy } from "@privy-io/react-auth";
import { useCreateWallet, useSignRawHash } from "@privy-io/react-auth/extended-chains";
import { createMovementWallet } from "@/src/lib/privy-movement";
import { getAptosPublicKey, signAndSubmitTransaction } from "@/src/lib/movement/privy-transactions";
import { buildCreateGameTransaction } from "@/src/lib/movement/transactions";
import { getTokenBalance } from "@/src/lib/wallet/aptos-wallet";
import { TOKEN_METADATA_ADDRESS } from "@/src/config/contract-constants";
import { CONTRACT_ADDRESS } from "@/src/lib/aptos";
import { formatCurrency, hasMinimumBalance, GAME_CONFIG } from "@/src/config/game-constants";

interface LandingPageProps {
  onPlayDemo: () => void;
  onStartRealMoneyGame: () => void;
}

export function LandingPage({ onPlayDemo, onStartRealMoneyGame }: LandingPageProps) {
  const { login, logout, authenticated, user, getAccessToken } = usePrivy();
  const { createWallet } = useCreateWallet();
  const { signRawHash } = useSignRawHash();

  // State
  const [showBetModal, setShowBetModal] = useState(false);
  const [betAmount, setBetAmount] = useState("50");
  const [walletBalance, setWalletBalance] = useState<string>("0");
  const [isLoadingBalance, setIsLoadingBalance] = useState(false);
  const [isCreatingWallet, setIsCreatingWallet] = useState(false);
  const [isStartingGame, setIsStartingGame] = useState(false);
  const [gameError, setGameError] = useState<string | null>(null);

  // Get wallet address
  const aptosWallet = user?.linkedAccounts?.find(
    (account: any) => account.chainType === "aptos"
  ) as any;
  const walletAddress = aptosWallet?.address;

  // Load balance when wallet connected
  useEffect(() => {
    if (walletAddress) {
      loadBalance();
    }
  }, [walletAddress]);

  // Store Privy refs in window for cashout hook to access
  useEffect(() => {
    if (user) {
      (window as any).__privyUser = user;
    }
    if (signRawHash) {
      (window as any).__privySignRawHash = signRawHash;
    }
  }, [user, signRawHash]);

  const loadBalance = async () => {
    if (!walletAddress) return;
    try {
      setIsLoadingBalance(true);
      const bal = await getTokenBalance(TOKEN_METADATA_ADDRESS, walletAddress, CONTRACT_ADDRESS);
      setWalletBalance(bal);
    } catch (err) {
      console.error("Failed to load balance:", err);
      setWalletBalance("0");
    } finally {
      setIsLoadingBalance(false);
    }
  };

  const handleCreateWallet = async () => {
    if (!authenticated || !user) return;
    try {
      setIsCreatingWallet(true);
      setGameError(null);
      await createMovementWallet(user, createWallet);
      await loadBalance();
    } catch (err) {
      console.error("Failed to create wallet:", err);
      setGameError(err instanceof Error ? err.message : "Failed to create wallet");
    } finally {
      setIsCreatingWallet(false);
    }
  };

  const handlePlayRealMoney = () => {
    if (!authenticated) {
      login();
      return;
    }
    setShowBetModal(true);
    setGameError(null);
  };

  const handleStartGame = async () => {
    if (!walletAddress) {
      setGameError("Please create a wallet first");
      return;
    }

    const betInBaseUnits = (parseFloat(betAmount) * 1_000_000).toString();
    if (!hasMinimumBalance(walletBalance) || BigInt(walletBalance) < BigInt(betInBaseUnits)) {
      setGameError("Insufficient balance for this bet amount");
      return;
    }

    try {
      setIsStartingGame(true);
      setGameError(null);

      // Generate game parameters
      const tilesArray = Array.from({ length: 5 }, () =>
        Math.floor(Math.random() * 6) + 2
      );
      const playerSeed = (`0x` + Array.from({ length: 64 }, () =>
        Math.floor(Math.random() * 16).toString(16)
      ).join('')) as `0x${string}`;

      // Get auth token
      const token = await getAccessToken();
      if (!token) {
        throw new Error("Failed to get authentication token");
      }

      // Create game on backend
      const response = await fetch("/api/game/start", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          playerSeed,
          tilesArray,
          betAmount: betInBaseUnits,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to create game");
      }

      const data = await response.json();
      if (!data.success) {
        throw new Error(data.error || "Failed to create game");
      }

      // Build and sign transaction
      const publicKey = getAptosPublicKey(user);
      if (!publicKey) {
        throw new Error("Could not retrieve wallet public key");
      }

      const createGameTx = buildCreateGameTransaction(
        data.data.gameId,
        data.data.commitment,
        playerSeed,
        tilesArray,
        betInBaseUnits
      );

      const txHash = await signAndSubmitTransaction(
        createGameTx,
        walletAddress,
        publicKey,
        signRawHash
      );

      // Confirm transaction
      const confirmResponse = await fetch("/api/game/confirm", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          gameId: data.data.gameId,
          txHash,
        }),
      });

      if (!confirmResponse.ok) {
        throw new Error("Failed to confirm transaction");
      }

      // Initialize game state and start
      const { useRealMoneyGame } = await import("@/src/hooks/useRealMoneyGame");
      const { initializeGame } = useRealMoneyGame.getState();
      (window as any).__privyGetAccessToken = getAccessToken;
      initializeGame(data.data.gameId, tilesArray, betInBaseUnits);

      setShowBetModal(false);
      onStartRealMoneyGame();
    } catch (err) {
      console.error("Failed to start game:", err);
      setGameError(err instanceof Error ? err.message : "Failed to start game");
    } finally {
      setIsStartingGame(false);
    }
  };

  // Upcoming rounds with multipliers
  const upcomingRounds = [
    { tiles: 6, multiplier: "1.66x" },
    { tiles: 4, multiplier: "1.32x" },
    { tiles: 3, multiplier: "1.10x" },
  ];

  return (
    <div className="relative min-h-screen w-full overflow-hidden">
      {/* Background Image */}
      <div
        className="absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: "url('/bar-background.png')" }}
      />
      <div className="absolute inset-0 bg-black/40" />

      {/* Content */}
      <div className="relative z-10 flex flex-col min-h-screen">
        {/* Left Side - Upcoming Multipliers */}
        <div className="absolute left-8 top-1/3 transform -translate-y-1/2 flex flex-col gap-8">
          {upcomingRounds.map((round, index) => (
            <div
              key={index}
              className="flex flex-col items-center"
              style={{
                opacity: 0.4 + (upcomingRounds.length - index) * 0.2,
                transform: `scale(${0.7 + (upcomingRounds.length - index) * 0.1})`,
              }}
            >
              <div className="flex flex-wrap justify-center gap-1 mb-2 max-w-[60px]">
                {Array.from({ length: round.tiles }).map((_, i) => (
                  <div
                    key={i}
                    className="w-3 h-4 bg-red-600 rounded-sm"
                    style={{ boxShadow: "0 0 4px rgba(255, 0, 0, 0.5)" }}
                  />
                ))}
              </div>
              <span className="text-white font-bold text-lg">{round.multiplier}</span>
            </div>
          ))}
        </div>

        {/* Center - Main Cups Display */}
        <div className="flex-1 flex items-center justify-center">
          <div className="relative">
            <div
              className="absolute inset-0 -m-8"
              style={{
                background: "radial-gradient(ellipse at center, rgba(0, 255, 255, 0.2) 0%, transparent 70%)",
              }}
            />
            <div className="relative flex flex-col items-center gap-2">
              <div className="flex gap-4">
                {[1, 2, 3].map((i) => (
                  <img key={i} src="/cup.webp" alt={`Cup ${i}`} className="w-20 h-24 object-contain" style={{ filter: "drop-shadow(0 0 10px rgba(255, 0, 0, 0.4))" }} />
                ))}
              </div>
              <div className="flex gap-4 -mt-4">
                {[4, 5].map((i) => (
                  <img key={i} src="/cup.webp" alt={`Cup ${i}`} className="w-20 h-24 object-contain" style={{ filter: "drop-shadow(0 0 10px rgba(255, 0, 0, 0.4))" }} />
                ))}
              </div>
              <div className="flex -mt-4">
                <img src="/cup.webp" alt="Cup 6" className="w-20 h-24 object-contain" style={{ filter: "drop-shadow(0 0 10px rgba(255, 0, 0, 0.4))" }} />
              </div>
            </div>
          </div>
        </div>

        {/* Bottom - Buttons */}
        <div className="flex flex-col items-center gap-4 pb-12">
          <div className="flex items-center gap-4">
            {/* Sign In / Play Real Money Button */}
            <button
              onClick={handlePlayRealMoney}
              className="px-8 py-3 bg-red-600 text-white font-semibold rounded-lg hover:bg-red-700 transition-all"
              style={{ boxShadow: "0 0 20px rgba(220, 38, 38, 0.5)" }}
            >
              {authenticated ? "Play Real Money" : "Sign In"}
            </button>

            <span className="text-gray-400 text-sm">or</span>

            {/* Play Demo Button */}
            <button
              onClick={onPlayDemo}
              className="px-8 py-3 bg-transparent text-white font-semibold rounded-lg border-2 border-white hover:bg-white/10 transition-all"
            >
              Play Demo
            </button>
          </div>

          <button className="text-gray-400 text-sm underline hover:text-white transition-colors">
            How does this work?
          </button>
        </div>

        {/* Sound toggle */}
        <button className="absolute bottom-4 right-4 p-2 text-gray-400 hover:text-white transition-colors" title="Toggle sound">
          🔊
        </button>
      </div>

      {/* Bet Modal */}
      {showBetModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50">
          <div
            className="bg-[#1a1a2e] p-8 rounded-xl max-w-md w-full mx-4 border-2 border-neon-pink"
            style={{ boxShadow: "0 0 40px rgba(255, 0, 222, 0.3)" }}
          >
            <h2 className="text-2xl font-bold text-center mb-6 text-neon-cyan">
              Place Your Bet
            </h2>

            {/* Wallet Section */}
            {!walletAddress ? (
              <div className="mb-6">
                <button
                  onClick={handleCreateWallet}
                  disabled={isCreatingWallet}
                  className="w-full bg-gradient-to-r from-green-500 to-emerald-600 text-white px-4 py-3 rounded-lg hover:from-green-600 hover:to-emerald-700 transition-all disabled:opacity-50"
                >
                  {isCreatingWallet ? "Creating Wallet..." : "Create Movement Wallet"}
                </button>
              </div>
            ) : (
              <>
                {/* Balance Display */}
                <div className="mb-4 flex items-center justify-between text-sm">
                  <span className="text-gray-400">Balance:</span>
                  <div className="flex items-center gap-2">
                    <span className="text-neon-cyan font-bold">
                      {isLoadingBalance ? "Loading..." : `${formatCurrency(walletBalance)} USDC`}
                    </span>
                    <button
                      onClick={loadBalance}
                      disabled={isLoadingBalance}
                      className="text-neon-cyan hover:text-neon-pink transition-colors"
                    >
                      🔄
                    </button>
                  </div>
                </div>

                {/* Bet Amount Input */}
                <div className="mb-6">
                  <label className="block text-gray-400 text-sm mb-2">Bet Amount (USDC)</label>
                  <input
                    type="number"
                    value={betAmount}
                    onChange={(e) => setBetAmount(e.target.value)}
                    min="50"
                    className="w-full bg-transparent border-2 border-neon-cyan text-white p-3 rounded-lg focus:outline-none focus:ring-2 focus:ring-neon-cyan"
                  />
                  <p className="text-xs text-gray-500 mt-1">Minimum: 50 USDC</p>
                </div>

                {/* Start Game Button */}
                <button
                  onClick={handleStartGame}
                  disabled={isStartingGame || parseFloat(betAmount) < 50}
                  className="w-full bg-gradient-to-r from-green-500 to-emerald-600 text-white px-4 py-3 rounded-lg hover:from-green-600 hover:to-emerald-700 transition-all disabled:opacity-50 font-bold"
                >
                  {isStartingGame ? "Starting Game..." : `✓ Play for ${betAmount} USDC`}
                </button>
              </>
            )}

            {/* Error Display */}
            {gameError && (
              <div className="mt-4 bg-red-900/50 border border-red-500 rounded-lg p-3">
                <p className="text-sm text-red-200">{gameError}</p>
              </div>
            )}

            {/* Close Button */}
            <button
              onClick={() => setShowBetModal(false)}
              className="mt-4 w-full text-gray-400 hover:text-white transition-colors text-sm"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
