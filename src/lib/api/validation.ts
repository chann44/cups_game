/**
 * API Request Validation
 * Input validation utilities
 */

import { GAME_CONSTANTS } from "@/src/config/constants";
import { errors } from "./error";

export function validateTilesArray(tilesArray: unknown): number[] {
  if (!Array.isArray(tilesArray)) {
    throw errors.badRequest("tilesArray must be an array");
  }

  if (
    tilesArray.length === 0 ||
    tilesArray.length > GAME_CONSTANTS.MAX_ROUNDS
  ) {
    throw errors.badRequest(
      `tilesArray must have 1-${GAME_CONSTANTS.MAX_ROUNDS} elements`
    );
  }

  // Validate each tile count
  for (const tiles of tilesArray) {
    if (typeof tiles !== "number" || !Number.isInteger(tiles)) {
      throw errors.badRequest("Each tile count must be an integer");
    }

    if (tiles < GAME_CONSTANTS.MIN_TILES || tiles > GAME_CONSTANTS.MAX_TILES) {
      throw errors.badRequest(
        `Each tile count must be between ${GAME_CONSTANTS.MIN_TILES} and ${GAME_CONSTANTS.MAX_TILES}`
      );
    }
  }

  return tilesArray;
}

export function validateHexString(value: unknown, name: string): `0x${string}` {
  if (typeof value !== "string") {
    throw errors.badRequest(`${name} must be a string`);
  }

  if (!value.startsWith("0x")) {
    throw errors.badRequest(`${name} must start with 0x`);
  }

  if (!/^0x[0-9a-fA-F]+$/.test(value)) {
    throw errors.badRequest(`${name} must be a valid hex string`);
  }

  return value as `0x${string}`;
}

export function validateAddress(address: unknown): `0x${string}` {
  const addr = validateHexString(address, "address");

  if (addr.length !== 42) {
    throw errors.badRequest("Address must be 42 characters (0x + 40 hex)");
  }

  return addr;
}

export function validateBetAmount(amount: unknown): string {
  if (typeof amount !== "string") {
    throw errors.badRequest("betAmount must be a string");
  }

  // Check if it's a valid number string
  if (!/^\d+$/.test(amount)) {
    throw errors.badRequest("betAmount must be a valid number string");
  }

  const amountBigInt = BigInt(amount);
  if (amountBigInt <= BigInt(0)) {
    throw errors.badRequest("betAmount must be greater than 0");
  }

  // Validate the actual token amount (divided by 10^6) is reasonable
  // But return the raw amount for contract usage
  const actualAmount = amountBigInt / BigInt(10 ** GAME_CONSTANTS.TOKEN_DECIMALS);
  if (actualAmount <= BigInt(0)) {
    throw errors.badRequest("betAmount must be greater than 0 after decimal conversion");
  }

  return amount;
}

export function validateRoundIndex(
  roundIndex: unknown,
  maxRound: number
): number {
  if (typeof roundIndex !== "number" || !Number.isInteger(roundIndex)) {
    throw errors.badRequest("roundIndex must be an integer");
  }

  if (roundIndex < 0 || roundIndex >= maxRound) {
    throw errors.badRequest(`roundIndex must be between 0 and ${maxRound - 1}`);
  }

  return roundIndex;
}

export function validateTileChoice(
  tileChoice: unknown,
  nTiles: number
): number {
  if (typeof tileChoice !== "number" || !Number.isInteger(tileChoice)) {
    throw errors.badRequest("tileChoice must be an integer");
  }

  if (tileChoice < 0 || tileChoice >= nTiles) {
    throw errors.badRequest(`tileChoice must be between 0 and ${nTiles - 1}`);
  }

  return tileChoice;
}