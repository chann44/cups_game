/**
 * Game Configuration Constants
 * Settings for demo and real money game modes
 */

// Balance and betting limits (in base units with 6 decimals)
export const GAME_CONFIG = {
  // Minimum balance required to play real money mode (50 USDC)
  MINIMUM_BALANCE: '50000000', // 50.000000 USDC
  
  // Betting amounts
  MINIMUM_BET: '10000000', // 10 USDC
  DEFAULT_BET: '50000000', // 50 USDC
  
  // Game configuration
  MAX_ROUNDS: 20,
  MIN_TILES: 2,
  MAX_TILES: 5,
  
  // Token configuration
  DECIMALS: 6,
  TOKEN_SYMBOL: 'USDC',
} as const;

// Game modes
export enum GameMode {
  DEMO = 'demo',
  REAL_MONEY = 'real_money',
}

// Game states
export enum GameState {
  IDLE = 'idle',
  INITIALIZING = 'initializing',
  PLAYING = 'playing',
  GAME_OVER = 'game_over',
  CASHED_OUT = 'cashed_out',
}

// Multiplier calculation based on number of tiles
export function calculateMultiplier(tiles: number): number {
  // Formula: multiplier = tiles / (tiles - 1)
  // 2 tiles = 2x, 3 tiles = 1.5x, 4 tiles = 1.33x, 5 tiles = 1.25x
  if (tiles <= 1) return 1;
  return tiles / (tiles - 1);
}

// Calculate cumulative multiplier for multiple rounds
export function calculateCumulativeMultiplier(tilesArray: number[]): number {
  return tilesArray.reduce((acc, tiles) => {
    return acc * calculateMultiplier(tiles);
  }, 1);
}

// Calculate payout based on bet and multiplier
export function calculatePayout(betAmount: string, multiplier: number): string {
  const bet = BigInt(betAmount);
  const payoutBigInt = bet * BigInt(Math.floor(multiplier * 1000)) / BigInt(1000);
  return payoutBigInt.toString();
}

// Format currency display
export function formatCurrency(amount: string, decimals: number = GAME_CONFIG.DECIMALS): string {
  const amountBigInt = BigInt(amount);
  const divisor = BigInt(10 ** decimals);
  const wholePart = amountBigInt / divisor;
  const fractionalPart = amountBigInt % divisor;
  
  const fractionalStr = fractionalPart.toString().padStart(decimals, '0');
  const trimmedFractional = fractionalStr.replace(/0+$/, '').slice(0, 2); // Max 2 decimal places
  
  if (!trimmedFractional) {
    return wholePart.toString();
  }
  
  return `${wholePart}.${trimmedFractional}`;
}

// Validate balance meets minimum requirement
export function hasMinimumBalance(balance: string): boolean {
  return BigInt(balance) >= BigInt(GAME_CONFIG.MINIMUM_BALANCE);
}
