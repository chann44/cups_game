/**
 * Real Money Game Hook
 * Manages real money game state with backend synchronization
 */

"use client";

import { create } from "zustand";

export interface RealMoneyGameState {
  // Game identification
  gameId: string | null;
  isRealMoney: boolean;

  // Game state
  isActive: boolean;
  currentRound: number;
  totalRounds: number;
  tilesInCurrentRound: number;
  tilesArray: number[];

  // Financial state
  betAmount: string;
  currentMultiplier: string;
  currentPayout: string;
  nextMultiplier: string | null;
  nextPayout: string | null;

  // UI state
  isLoading: boolean;
  error: string | null;
  gameOver: boolean;
  won: boolean;
  showGameOverModal: boolean;
  showCashoutModal: boolean;
  cashoutTxHash: string | null;

  // Actions
  initializeGame: (gameId: string, tilesArray: number[], betAmount: string) => void;
  submitMove: (tileChoice: number, onSuccess: () => void, onDeath: () => void) => Promise<void>;
  cashOut: () => Promise<void>;
  resetGame: () => void;
  setError: (error: string | null) => void;
  closeGameOverModal: () => void;
  closeCashoutModal: () => void;
}

export const useRealMoneyGame = create<RealMoneyGameState>((set, get) => ({
  // Initial state
  gameId: null,
  isRealMoney: false,
  isActive: false,
  currentRound: 0,
  totalRounds: 0,
  tilesInCurrentRound: 0,
  tilesArray: [],
  betAmount: "0",
  currentMultiplier: "1.00x",
  currentPayout: "0",
  nextMultiplier: null,
  nextPayout: null,
  isLoading: false,
  error: null,
  gameOver: false,
  won: false,
  showGameOverModal: false,
  showCashoutModal: false,
  cashoutTxHash: null,

  // Initialize game with backend data
  initializeGame: (gameId, tilesArray, betAmount) => {
    set({
      gameId,
      isRealMoney: true,
      isActive: true,
      currentRound: 0,
      totalRounds: tilesArray.length,
      tilesArray,
      tilesInCurrentRound: tilesArray[0],
      betAmount,
      currentMultiplier: "1.00x",
      currentPayout: betAmount,
      nextMultiplier: null,
      nextPayout: null,
      isLoading: false,
      error: null,
      gameOver: false,
      won: false,
    });
  },

  // Submit a move to the backend
  submitMove: async (tileChoice, onSuccess, onDeath) => {
    const state = get();
    if (!state.gameId || !state.isActive || state.isLoading) {
      return;
    }

    set({ isLoading: true, error: null });

    try {
      // Get auth token from window (set by GameOverlay)
      const getAccessToken = (window as any).__privyGetAccessToken;
      if (!getAccessToken) {
        throw new Error("Authentication not available");
      }

      const token = await getAccessToken();
      if (!token) {
        throw new Error("Failed to get authentication token");
      }

      const response = await fetch("/api/game/play", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          gameId: state.gameId,
          tileChoice,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to submit move");
      }

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || "Move failed");
      }

      const result = data.data;

      if (result.isDeathTile) {
        // Hit death tile - game over
        console.log('[RealMoneyGame] Death tile hit! Showing game over modal');
        set({
          isActive: false,
          gameOver: true,
          won: false,
          showGameOverModal: true,
          isLoading: false,
        });
        onDeath();
      } else if (result.gameOver) {
        // Completed all rounds - won!
        set({
          isActive: false,
          gameOver: true,
          won: true,
          showGameOverModal: true,
          currentRound: result.currentRound,
          currentMultiplier: result.currentMultiplier,
          currentPayout: result.currentPayout,
          isLoading: false,
        });
        onSuccess();
      } else {
        // Survived this round - continue
        set({
          currentRound: result.currentRound,
          tilesInCurrentRound: result.nextTilesCount || state.tilesArray[result.currentRound],
          currentMultiplier: result.currentMultiplier,
          currentPayout: result.currentPayout,
          nextMultiplier: result.nextMultiplier || null,
          nextPayout: result.nextPayout || null,
          isLoading: false,
        });
        onSuccess();
      }
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Unknown error";
      set({
        error: errorMsg,
        isLoading: false,
      });
    }
  },

  // Cash out the game
  cashOut: async () => {
    const state = get();
    if (!state.gameId || !state.isActive) {
      return;
    }

    set({ isLoading: true, error: null });

    try {
      // Get auth token
      const getAccessToken = (window as any).__privyGetAccessToken;
      if (!getAccessToken) {
        throw new Error("Authentication not available");
      }

      const token = await getAccessToken();
      if (!token) {
        throw new Error("Failed to get authentication token");
      }

      console.log('[Cashout] Calling /api/game/cashout');
      
      // Call backend to get cashout data
      const response = await fetch("/api/game/cashout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          gameId: state.gameId,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Cashout failed");
      }

      const data = await response.json();
      if (!data.success) {
        throw new Error(data.error || "Cashout failed");
      }

      const cashoutData = data.data;
      console.log('[Cashout] Got cashout data:', cashoutData);

      // Get Privy user and wallet info
      const user = (window as any).__privyUser;
      if (!user || !user.linkedAccounts) {
        throw new Error("Wallet not connected");
      }

      const aptosWallet = user.linkedAccounts.find(
        (account: any) => account.chainType === 'aptos'
      );
      if (!aptosWallet) {
        throw new Error("Movement wallet not found");
      }

      // Build cashout transaction
      const { buildCashoutTransaction } = await import('@/src/lib/movement/transactions');
      const cashoutTx = buildCashoutTransaction(
        cashoutData.gameId,
        cashoutData.roundReached,
        cashoutData.serverSeed,
        cashoutData.merkleProofs
      );

      console.log('[Cashout] Signing cashout transaction');

      // Sign and submit transaction
      const { getAptosPublicKey } = await import('@/src/lib/movement/privy-transactions');
      const { signAndSubmitTransaction } = await import('@/src/lib/movement/privy-transactions');
      const signRawHash = (window as any).__privySignRawHash;
      
      if (!signRawHash) {
        throw new Error("Privy signing not available");
      }

      const publicKey = getAptosPublicKey(user);
      if (!publicKey) {
        throw new Error("Could not retrieve wallet public key");
      }

      const txHash = await signAndSubmitTransaction(
        cashoutTx,
        aptosWallet.address,
        publicKey,
        signRawHash
      );

      console.log('[Cashout] Transaction submitted:', txHash);

      // Confirm cashout with backend
      const confirmResponse = await fetch('/api/game/cashout/confirm', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          gameId: state.gameId,
          txHash,
        }),
      });

      if (!confirmResponse.ok) {
        console.warn('[Cashout] Failed to confirm with backend, but transaction succeeded');
      }

      console.log('[Cashout] Success!');

      set({
        isActive: false,
        gameOver: true,
        won: true,
        showCashoutModal: true,
        cashoutTxHash: txHash,
        isLoading: false,
      });
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Cash out failed";
      console.error('[Cashout] Error:', errorMsg);
      set({
        error: errorMsg,
        isLoading: false,
      });
    }
  },

  // Reset game state
  resetGame: () => {
    set({
      gameId: null,
      isRealMoney: false,
      isActive: false,
      currentRound: 0,
      totalRounds: 0,
      tilesInCurrentRound: 0,
      tilesArray: [],
      betAmount: "0",
      currentMultiplier: "1.00x",
      currentPayout: "0",
      nextMultiplier: null,
      nextPayout: null,
      isLoading: false,
      error: null,
      gameOver: false,
      won: false,
      showGameOverModal: false,
      showCashoutModal: false,
      cashoutTxHash: null,
    });
  },

  setError: (error) => set({ error }),

  closeGameOverModal: () => set({ showGameOverModal: false }),
  closeCashoutModal: () => set({ showCashoutModal: false }),
}));
