/**
 * User Model
 * Stores Privy user data and game statistics
 */

import { Schema, model, models, Document } from "mongoose";

export interface IUser extends Document {
  privyUserId: string;
  walletAddress: string;
  createdAt: Date;
  updatedAt: Date;
  totalGamesPlayed?: number;
  totalWon?: number;
  totalLost?: number;
  lastActiveAt?: Date;
}

const UserSchema = new Schema<IUser>(
  {
    privyUserId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    walletAddress: {
      type: String,
      required: true,
      lowercase: true,
      index: true,
    },
    totalGamesPlayed: {
      type: Number,
      default: 0,
    },
    totalWon: {
      type: Number,
      default: 0,
    },
    totalLost: {
      type: Number,
      default: 0,
    },
    lastActiveAt: {
      type: Date,
      default: Date.now,
    }
  },
  {
    timestamps: true,
  }
);

// Create compound index for efficient queries
UserSchema.index({ walletAddress: 1, createdAt: -1 });

export const User = models.User || model<IUser>("User", UserSchema);