/**
 * Aptos Wallet Utility Functions
 * Helper functions for interacting with Aptos/Movement wallets via Privy
 */

import { Aptos } from '@aptos-labs/ts-sdk';
import { aptos } from '@/src/lib/aptos';

/**
 * Get Movement wallet address from Privy user object
 * @param user Privy user object
 * @returns Movement wallet address or null if not found
 */
export function getMovementWalletAddress(user: any): string | null {
  if (!user?.linkedAccounts) return null;
  
  const movementWallet = user.linkedAccounts.find(
    (account: any) => account.type === 'wallet' && account.chainType === 'aptos'
  );
  
  return movementWallet?.address || null;
}

/**
 * Get token balance for a given address
 * @param tokenMetadataAddress The token metadata object address
 * @param ownerAddress The wallet address to check balance for
 * @returns Balance as a string (in base units)
 */
export async function getTokenBalance(
  tokenMetadataAddress: string,
  ownerAddress: string,
  contractAddress: string
): Promise<string> {
  try {
    const payload = {
      function: `${contractAddress}::cup_token::balance_of` as `${string}::${string}::${string}`,
      // Contract expects: balance_of(fa_obj: Object<Metadata>, addr: address)
      functionArguments: [tokenMetadataAddress, ownerAddress],
    };

    const [balance] = await aptos.view({ payload });
    return balance?.toString() || '0';
  } catch (error) {
    console.error('Error fetching token balance:', error);
    return '0';
  }
}

/**
 * Format balance from base units to human-readable format
 * @param balance Balance in base units
 * @param decimals Number of decimals (default 6 for USDC)
 * @returns Formatted balance string
 */
export function formatBalance(balance: string | bigint, decimals: number = 6): string {
  const balanceBigInt = typeof balance === 'string' ? BigInt(balance) : balance;
  const divisor = BigInt(10 ** decimals);
  const wholePart = balanceBigInt / divisor;
  const fractionalPart = balanceBigInt % divisor;
  
  // Format with decimals
  const fractionalStr = fractionalPart.toString().padStart(decimals, '0');
  const trimmedFractional = fractionalStr.replace(/0+$/, '');
  
  if (trimmedFractional === '') {
    return wholePart.toString();
  }
  
  return `${wholePart}.${trimmedFractional}`;
}

/**
 * Wait for transaction confirmation
 * @param client Aptos client instance
 * @param txHash Transaction hash
 * @returns Transaction response
 */
export async function waitForTransaction(
  client: Aptos,
  txHash: string
) {
  try {
    const response = await client.waitForTransaction({
      transactionHash: txHash,
    });
    return response;
  } catch (error) {
    console.error('Error waiting for transaction:', error);
    throw error;
  }
}

/**
 * Convert hex string to Uint8Array
 * @param hex Hex string (with or without 0x prefix)
 * @returns Uint8Array
 */
export function hexToUint8Array(hex: string): Uint8Array {
  const normalized = hex.startsWith('0x') ? hex.slice(2) : hex;
  const bytes = new Uint8Array(normalized.length / 2);
  for (let i = 0; i < normalized.length; i += 2) {
    bytes[i / 2] = parseInt(normalized.slice(i, i + 2), 16);
  }
  return bytes;
}

/**
 * Convert Uint8Array to hex string
 * @param bytes Uint8Array
 * @returns Hex string with 0x prefix
 */
export function uint8ArrayToHex(bytes: Uint8Array): string {
  return '0x' + Array.from(bytes)
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}
