/**
 * Game Model
 * Stores game state for provably fair verification
 */

import { Schema, model, models, Document } from "mongoose";
import { GameStatus, GAME_STATUS } from "@/src/config/constants";

export interface IGame extends Document {
  gameId: string;
  playerAddress: string;
  privyUserId: string;
  betAmount: string; // Store as string to avoid precision issues
  serverSeedHash: string;
  serverSeed: string | null; // Revealed at cashout
  playerSeed: string;
  tilesArray: number[];
  merkleRoot: string;
  status: GameStatus;
  currentRound: number;
  finalPayout: string | null;
  createdAt: Date;
  updatedAt: Date;
  expiresAt: Date; // Game expiration timestamp (24 hours)
  // For contract verification
  onChainVerified: boolean;
  blockNumber?: number;
  transactionHash?: string; // Game creation tx hash
  cashoutTransactionHash?: string; // Cashout tx hash
}

const GameSchema = new Schema<IGame>(
  {
    gameId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    playerAddress: {
      type: String,
      required: true,
      lowercase: true,
      index: true,
    },
    privyUserId: {
      type: String,
      required: true,
      index: true,
    },
    betAmount: {
      type: String,
      required: true,
    },
    serverSeedHash: {
      type: String,
      required: true,
    },
    serverSeed: {
      type: String,
      default: null,
    },
    playerSeed: {
      type: String,
      required: true,
    },
    tilesArray: {
      type: [Number],
      required: true,
      validate: {
        validator: function (arr: number[]) {
          return arr.length > 0 && arr.length <= 20;
        },
        message: "tilesArray must have 1-20 elements",
      },
    },
    merkleRoot: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: Object.values(GAME_STATUS),
      default: GAME_STATUS.PENDING,
      index: true,
    },
    currentRound: {
      type: Number,
      default: 0,
      min: 0,
    },
    finalPayout: {
      type: String,
      default: null,
    },
    onChainVerified: {
      type: Boolean,
      default: false,
      index: true,
    },
    blockNumber: {
      type: Number,
    },
    transactionHash: {
      type: String,
      lowercase: true,
    },
    cashoutTransactionHash: {
      type: String,
      lowercase: true,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Compound indexes for efficient queries
GameSchema.index({ playerAddress: 1, status: 1, createdAt: -1 });
GameSchema.index({ status: 1, createdAt: -1 });
GameSchema.index({ gameId: 1, status: 1 });
GameSchema.index({ privyUserId: 1, status: 1, expiresAt: 1 }); // For finding active games

// Force model re-compilation in development to pick up enum changes
if (models.Game) {
  delete models.Game;
}

export const Game = model<IGame>("Game", GameSchema);