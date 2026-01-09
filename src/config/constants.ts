/**
 * Application Constants
 * Game rules and configuration constants
 */

export const GAME_CONSTANTS = {
  MAX_ROUNDS: 20,
  MIN_TILES: 2,
  MAX_TILES: 7,
  HOUSE_EDGE_PERCENT: 10,
  MAX_BET_PERCENT: 1,
  MAX_WIN_PERCENT: 5,
  PERCENT_DENOMINATOR: 100,
  GAME_EXPIRATION_HOURS: 24, // Games expire after 24 hours
  TOKEN_DECIMALS: 6, // CoinType has 6 decimals
} as const;

export const GAME_STATUS = {
  PENDING: "pending",
  ACTIVE: "active",
  CASHOUT_TRIGGERED: "cashout_triggered", // Player generated cashout data, game locked
  LOST: "lost",
  CASHED_OUT: "cashedout",
  EXPIRED: "expired",
} as const;

export type GameStatus = (typeof GAME_STATUS)[keyof typeof GAME_STATUS];

export const API_ERRORS = {
  UNAUTHORIZED: "Unauthorized",
  INVALID_REQUEST: "Invalid request",
  GAME_NOT_FOUND: "Game not found",
  GAME_NOT_ACTIVE: "Game is not active",
  INVALID_ROUND: "Invalid round",
  DEATH_TILE_HIT: "Death tile hit",
  CONTRACT_VERIFICATION_FAILED: "Contract verification failed",
  INTERNAL_ERROR: "Internal server error",
} as const;

export const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  INTERNAL_ERROR: 500,
} as const;