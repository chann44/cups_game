/**
 * Movement Transaction Builders
 * Helper functions to build transaction payloads for Move contract interactions
 */

import { aptos, CONTRACT_ADDRESS } from '@/src/lib/aptos';
import type { InputEntryFunctionData } from '@aptos-labs/ts-sdk';

/**
 * Build transaction payload for faucet function
 * Gets 1000 test tokens from the game contract
 */
export function buildFaucetTransaction(): InputEntryFunctionData {
  return {
    function: `${CONTRACT_ADDRESS}::game::faucet` as `${string}::${string}::${string}`,
    functionArguments: [],
  };
}

/**
 * Build transaction payload for create_game function
 * @param gameId Game ID as hex string (0x...)
 * @param commitment Merkle root commitment as hex string  
 * @param playerSeed Player's seed as hex string
 * @param tilesArray Array of tile counts per round (2-7)
 * @param betAmount Bet amount in base units (e.g., 10000000 for 10 tokens with 6 decimals)
 */
export function buildCreateGameTransaction(
  gameId: string,
  commitment: string,
  playerSeed: string,
  tilesArray: number[],
  betAmount: string
): InputEntryFunctionData {
  // Convert hex strings to vector<u8> format expected by Move
  const gameIdBytes = hexToVector(gameId);
  const commitmentBytes = hexToVector(commitment);
  const playerSeedBytes = hexToVector(playerSeed);

  return {
    function: `${CONTRACT_ADDRESS}::game::create_game` as `${string}::${string}::${string}`,
    functionArguments: [
      gameIdBytes,
      commitmentBytes,
      playerSeedBytes,
      tilesArray,
      betAmount,
    ],
  };
}

/**
 * Build transaction payload for cashout function
 * @param gameId Game ID as hex string
 * @param roundReached Number of rounds survived (0-indexed)
 * @param serverSeed Server's seed as hex string
 * @param merkleProofs Array of Merkle proofs - each proof is an array of hex strings (path nodes)
 */
export function buildCashoutTransaction(
  gameId: string,
  roundReached: number,
  serverSeed: string,
  merkleProofs: string[][]
): InputEntryFunctionData {
  // Use hexToVector for gameId/serverSeed to match create_game encoding
  const gameIdBytes = hexToVector(gameId);
  const serverSeedBytes = hexToVector(serverSeed);
  
  // Each proof is an array of hex strings (path nodes)
  // Contract expects vector<vector<u8>> where each inner vector is 
  // all path nodes concatenated (e.g., 3 nodes = 96 bytes)
  const proofsAsConcatenatedBytes = merkleProofs.map(proofPath => {
    // Concatenate all proof nodes into single byte array
    const allBytes: number[] = [];
    for (const hexNode of proofPath) {
      const nodeBytes = hexToVector(hexNode);
      allBytes.push(...nodeBytes);
    }
    return allBytes;
  });
  
  return {
    function: `${CONTRACT_ADDRESS}::game::cashout` as `${string}::${string}::${string}`,
    functionArguments: [
      gameIdBytes,
      roundReached,
      serverSeedBytes,
      proofsAsConcatenatedBytes, // Each element is concatenated proof for one round
    ],
  };
}

/**
 * Helper: Convert hex string to vector<u8> format
 * Move expects vector<u8> which the SDK represents as an array of numbers
 */
function hexToVector(hex: string): number[] {
  const normalized = hex.startsWith('0x') ? hex.slice(2) : hex;
  const bytes: number[] = [];
  
  for (let i = 0; i < normalized.length; i += 2) {
    bytes.push(parseInt(normalized.slice(i, i + 2), 16));
  }
  
  return bytes;
}

/**
 * Helper: Estimate gas for a transaction
 * @param transaction Transaction payload
 * @returns Estimated gas units
 */
export async function estimateGas(
  transaction: InputEntryFunctionData
): Promise<bigint> {
  try {
    // Note: This is a placeholder. Actual gas estimation would require
    // simulating the transaction with a specific sender address
    return BigInt(1000); // Default gas estimate
  } catch (error) {
    console.error('Error estimating gas:', error);
    return BigInt(1000);
  }
}
