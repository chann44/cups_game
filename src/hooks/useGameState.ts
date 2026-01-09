"use client";

import { create } from "zustand";

export interface GameState {
    // State
    balance: number;
    bet: number;
    multiplier: number;
    isPlaying: boolean;
    cupsHit: number;
    totalCups: number;
    message: string | null;
    messageType: "win" | "loss" | null;
    isLoading: boolean;
    isDeathCup: boolean;
    onPlayAgain: (() => void) | null;

    // Actions
    setBet: (bet: number) => void;
    startGame: () => void;
    handleWin: () => void;
    handleLoss: () => void;
    setMultiplier: (multiplier: number, totalCups: number) => void;
    resetGame: () => void;
    setBalance: (balance: number) => void;
    setDeathCup: (isDeath: boolean, onPlayAgain?: () => void) => void;
}

export const useGameState = create<GameState>((set, get) => ({
    // Initial State
    balance: 1000,
    bet: 100,
    multiplier: 2,
    isPlaying: false,
    cupsHit: 0,
    totalCups: 0,
    message: null,
    messageType: null,
    isLoading: false,
    isDeathCup: false,
    onPlayAgain: null,

    // Actions
    setBet: (bet: number) => set({ bet }),

    startGame: () => {
        const state = get();
        if (state.bet > state.balance) {
            return;
        }
        set({
            balance: state.balance - state.bet,
            isPlaying: true,
            message: null,
            messageType: null,
            cupsHit: 0,
            isDeathCup: false,
            onPlayAgain: null,
        });
    },

    handleWin: () => {
        const state = get();
        const winAmount = state.bet * state.multiplier;
        set({
            isPlaying: false,
            cupsHit: state.cupsHit + 1,
            balance: state.balance + winAmount,
            message: `SCORE! +$${winAmount}`,
            messageType: "win",
            isDeathCup: false,
            onPlayAgain: null,
        });
    },

    handleLoss: () => {
        set({
            isPlaying: false,
            message: "MISS!",
            messageType: "loss",
            isDeathCup: false,
            onPlayAgain: null,
        });
    },

    setMultiplier: (multiplier: number, totalCups: number) => {
        set({ multiplier, totalCups });
    },

    resetGame: () => {
        set({
            isPlaying: false,
            message: null,
            messageType: null,
            cupsHit: 0,
            isDeathCup: false,
            onPlayAgain: null,
        });
    },

    setBalance: (balance: number) => set({ balance }),

    setDeathCup: (isDeath: boolean, onPlayAgain?: () => void) => {
        set({ isDeathCup: isDeath, onPlayAgain: onPlayAgain || null });
    },
}));
