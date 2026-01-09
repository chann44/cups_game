/**
 * Cryptographic Hashing Utilities
 * Using viem for keccak256 to match Solidity implementation
 */

import { keccak256, encodePacked, hexToBytes, bytesToHex } from "viem";
import crypto from "crypto";

/**
 * Generate a random 32-byte server seed
 */
export function generateServerSeed(): `0x${string}` {
  const randomBytes = crypto.randomBytes(32);
  return `0x${randomBytes.toString("hex")}` as `0x${string}`;
}

/**
 * Hash the server seed to create commitment
 */
export function hashServerSeed(serverSeed: `0x${string}`): `0x${string}` {
  return keccak256(serverSeed);
}

/**
 * Compute death tile index for a specific round
 * Matches Solidity: hash(serverSeed + playerSeed + roundIndex) % nTiles
 */
export function computeDeathTile(
  serverSeed: `0x${string}`,
  playerSeed: `0x${string}`,
  roundIndex: number,
  nTiles: number
): number {
  // Encode and hash the same way as Solidity
  // IMPORTANT: roundIndex must be uint8 to match contract's abi.encodePacked
  const hash = keccak256(
    encodePacked(
      ["bytes32", "bytes32", "uint8"],
      [serverSeed, playerSeed, roundIndex]
    )
  );

  // Convert hash to BigInt and compute modulo
  // Move contract uses first 8 bytes as u64
  const hashBytes = hexToBytes(hash);
  
  // Take first 8 bytes to match Move contract
  let result = BigInt(0);
  for (let i = 0; i < 8; i++) {
    result = (result << BigInt(8)) | BigInt(hashBytes[i]);
  }
  
  const deathTileIndex = Number(result % BigInt(nTiles));

  return deathTileIndex;
}

/**
 * Create a leaf hash for Merkle tree
 * Matches Solidity: keccak256(abi.encodePacked(roundIndex, nTiles, deathTileIndex))
 */
export function createLeafHash(
  roundIndex: number,
  nTiles: number,
  deathTileIndex: number
): `0x${string}` {
  return keccak256(
    encodePacked(
      ["uint8", "uint8", "uint8"],
      [roundIndex, nTiles, deathTileIndex]
    )
  );
}

/**
 * Compute all death tiles for a game
 */
export function computeAllDeathTiles(
  serverSeed: `0x${string}`,
  playerSeed: `0x${string}`,
  tilesArray: number[]
): number[] {
  return tilesArray.map((nTiles, roundIndex) =>
    computeDeathTile(serverSeed, playerSeed, roundIndex, nTiles)
  );
}

/**
 * Generate a random game ID
 */
export function generateGameId(): `0x${string}` {
  return generateServerSeed();
}
