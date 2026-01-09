/**
 * API Types
 * Shared types for API requests and responses
 */

export interface ApiResponse<T = Record<string, unknown>> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface ApiError {
  error: string;
  message?: string;
  statusCode: number;
}

// Request types
export interface StartGameRequest {
  playerSeed: string; // 0x prefixed hex
  tilesArray: number[]; // Array of 2-5 per round
  betAmount: string; // USDC amount in wei (string for precision)
}

export interface PlayRoundRequest {
  gameId: string;
  roundIndex: number;
  tileChoice: number; // 0 to nTiles-1
}

export interface CashoutRequest {
  gameId: string;
  // roundReached is calculated server-side from game.currentRound - no user input!
}

// Response types
export interface StartGameResponse {
  gameId: string;
  commitment: string;
  transactionData: {
    to: string;
    data: string;
    value: string;
  };
}

export interface PlayRoundResponse {
  gameId: string;
  survived: boolean;
  roundIndex: number; // Round that was just played
  tileChoice: number; // Tile player chose
  deathTile: number; // Death tile for this round
  currentRound: number; // Next round to play (or total rounds if game over)
  currentMultiplier?: string; // Current multiplier after this round
  currentPayout?: string; // What you can cashout now (only if survived)
  nextMultiplier?: string; // Multiplier if you win next round (only if survived and more rounds left)
  nextPayout?: string; // Payout if you win next round (only if survived and more rounds left)
}

export interface CashoutResponse {
  gameId: string;
  serverSeed: string;
  merkleProofs: string[][];
  roundReached: number;
  payout: string; // Net payout after fees
  transactionData: {
    to: string;
    data: string;
    value: string;
  };
}

export interface CashoutConfirmResponse {
  gameId: string;
  status: string; // "cashedout"
  payout: string;
}

export interface GameStateResponse {
  gameId: string;
  betAmount: string;
  tilesArray: number[];
  status: string;
  currentRound: number;
  onChainVerified: boolean;
  currentMultiplier?: string; // Current multiplier (e.g., "2.5x")
  currentPayout?: string; // What you can cashout now
  nextMultiplier?: string; // Multiplier if you win next round
  nextPayout?: string; // Payout if you win next round
}

export interface UserStatsResponse {
  privyUserId: string;
  walletAddress: string;
  totalGamesPlayed: number;
  totalWon: number;
  totalLost: number;
  lastActiveAt: string;
}

export interface FarcasterInfo {
  fid?: number;
  username?: string;
  pfp?: string;
}

export interface LeaderboardEntry {
  rank: number;
  walletAddress: string;
  gamesWon: number;
  gamesLost: number;
  totalWon: string; // Total amount won (sum of payouts) in wei
  totalLost: string; // Total amount lost (sum of bets) in wei
  totalChange: string; // Net change: totalWon - totalLost (positive = gain, negative = loss)
  value: string; // Formatted totalChange with USDC (e.g., "10 USDC" or "-5 USDC")
  farcaster?: FarcasterInfo;
}

export type LeaderboardSortBy =
  | "highestPayout"
  | "mostWins"
  | "winRate"
  | "highestRound"
  | "mostLosses";

export interface LeaderboardResponse {
  sortBy: LeaderboardSortBy;
  limit: number;
  entries: LeaderboardEntry[];
}

// User API types
export interface GameInfo {
  gameId: string;
  status: string;
  betAmount: string;
  finalPayout: string | null;
  currentRound: number;
  tilesArray: number[];
  onChainVerified: boolean;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
  transactionHash?: string;
  cashoutTransactionHash?: string;
}

export interface UserResponse {
  privyUserId: string;
  walletAddress: string;
  // Basic stats (counts)
  totalGamesPlayed: number;
  totalWon: number; // Count of games won
  totalLost: number; // Count of games lost
  // Financial stats (in wei)
  totalAmountWon: string; // Sum of all payouts from cashed out games
  totalAmountLost: string; // Sum of all bet amounts from lost games
  totalAmountBet: string; // Sum of all bet amounts across all games
  netChange: string; // totalAmountWon - totalAmountLost
  // Calculated stats
  winRate: number; // Percentage of games won (0-100)
  averageBetAmount: string; // Average bet amount
  highestRoundReached: number; // Highest round reached in any game
  bestPayout: string; // Highest payout received
  // Game lists
  activeGame: GameInfo | null; // Current active game (if any)
  recentGames: GameInfo[]; // Last 10 games
  allGames: GameInfo[]; // All games (or paginated if too many)
  // Status breakdown
  gamesByStatus: {
    pending: number;
    active: number;
    lost: number;
    cashedout: number;
    expired: number;
    cashout_triggered: number;
  };
  // Timestamps
  createdAt: string;
  updatedAt: string;
  lastActiveAt: string;
  // Farcaster info
  farcaster?: FarcasterInfo;
}

// Contract limits response
export interface ContractLimitsResponse {
  housePoolUSDC: string;
  maxBetUSDC: string;
  maxWinUSDC: string;
}

// Test page specific types
export interface MintResponse {
  hash: string;
}

export interface ApproveResponse {
  hash: string;
}

export interface ActiveGameResponse {
  gameId: string;
  status: string;
  currentRound: number;
  [key: string]: unknown;
}

export interface ConfirmResponse {
  status: string;
  [key: string]: unknown;
}

// MongoDB lean document types
export interface LeanGame {
  gameId: string;
  status: string;
  betAmount: string;
  finalPayout: string | null;
  currentRound: number;
  tilesArray: number[];
  onChainVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
  expiresAt: Date;
  transactionHash?: string;
  cashoutTransactionHash?: string;
}

// Authentication types
export interface AuthenticatedUser {
  privyUserId: string;
  walletAddress: `0x${string}`;
}

// Request types
export interface ConfirmGameRequest {
  gameId: string;
  txHash: string;
}

export interface ConfirmCashoutRequest {
  gameId: string;
  txHash: string;
}

// Contract verification types
export interface VerifiedGameCreation {
  gameId: `0x${string}`;
  player: `0x${string}`;
  betAmount: bigint;
  commitment: `0x${string}`;
  playerSeed: `0x${string}`;
  tilesArray: number[];
  blockNumber: bigint;
  transactionHash: `0x${string}`;
}