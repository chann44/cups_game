/**
 * Privy Transaction Signing Utilities
 * Helper functions to sign and submit Movement blockchain transactions using Privy embedded wallets
 */

import {
  AccountAuthenticatorEd25519,
  Ed25519PublicKey,
  Ed25519Signature,
  generateSigningMessageForTransaction,
  SimpleTransaction,
  InputEntryFunctionData,
} from '@aptos-labs/ts-sdk';
import { aptos, toHex } from '@/src/lib/aptos';

export interface SignRawHashFunction {
  (params: { address: string; chainType: 'aptos'; hash: `0x${string}` }): Promise<{
    signature: string;
  }>;
}

/**
 * Sign and submit a transaction using Privy's embedded wallet
 * @param transactionPayload - The transaction payload (function, arguments, etc.)
 * @param walletAddress - User's Aptos wallet address
 * @param publicKeyHex - User's public key in hex format
 * @param signRawHash - Privy's signRawHash function from useSignRawHash hook
 * @returns Transaction hash
 */
export const signAndSubmitTransaction = async (
  transactionPayload: InputEntryFunctionData,
  walletAddress: string,
  publicKeyHex: string,
  signRawHash: SignRawHashFunction
): Promise<string> => {
  try {
    console.log('[Privy Transaction] Starting transaction:', { 
      function: transactionPayload.function,
      walletAddress, 
      publicKeyLength: publicKeyHex?.length 
    });

    // Build the transaction (user pays gas fees)
    const rawTxn = await aptos.transaction.build.simple({
      sender: walletAddress,
      data: transactionPayload,
    });

    console.log('[Privy Transaction] Transaction built successfully');

    // Generate signing message
    const message = generateSigningMessageForTransaction(rawTxn);
    console.log('[Privy Transaction] Signing message generated');

    // Sign with Privy wallet
    const { signature: rawSignature } = await signRawHash({
      address: walletAddress,
      chainType: 'aptos',
      hash: `0x${toHex(message)}`,
    });

    console.log('[Privy Transaction] Transaction signed successfully');

    // Create authenticator
    // Ensure publicKeyHex is properly formatted (remove 0x prefix and any leading bytes)
    let cleanPublicKey = publicKeyHex.startsWith('0x') ? publicKeyHex.slice(2) : publicKeyHex;

    // If public key is 66 characters (33 bytes), remove the first byte (00 prefix)
    if (cleanPublicKey.length === 66) {
      cleanPublicKey = cleanPublicKey.slice(2);
    }

    const senderAuthenticator = new AccountAuthenticatorEd25519(
      new Ed25519PublicKey(cleanPublicKey),
      new Ed25519Signature(rawSignature.startsWith('0x') ? rawSignature.slice(2) : rawSignature)
    );

    console.log('[Privy Transaction] Submitting transaction to blockchain');

    // Submit the signed transaction directly to the blockchain
    const committedTransaction = await aptos.transaction.submit.simple({
      transaction: rawTxn,
      senderAuthenticator,
    });

    console.log('[Privy Transaction] Transaction submitted:', committedTransaction.hash);

    // Wait for confirmation
    const executed = await aptos.waitForTransaction({
      transactionHash: committedTransaction.hash,
    });

    if (!executed.success) {
      throw new Error('Transaction failed on-chain');
    }

    console.log('[Privy Transaction] Transaction confirmed successfully');

    return committedTransaction.hash;
  } catch (error) {
    console.error('Error signing and submitting transaction:', error);
    throw error;
  }
};

/**
 * Get the wallet's public key in hex format
 * @param user - Privy user object
 * @returns Public key hex string
 */
export const getAptosPublicKey = (user: any): string | null => {
  const aptosWallet = user?.linkedAccounts?.find(
    (account: any) => account.chainType === 'aptos'
  );
  
  return aptosWallet?.publicKey || null;
};
