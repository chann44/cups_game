/**
 * Utility functions for creating and managing Movement wallets with Privy
 */

/**
 * Create a Movement wallet for a Privy user
 * @param user - The Privy user object
 * @param createWallet - The createWallet function from useCreateWallet hook
 * @returns The created wallet object with address
 */
export async function createMovementWallet(
  user: any,
  createWallet: (options?: any) => Promise<any>
): Promise<any> {
  try {
    // Check if user already has an Aptos/Movement wallet
    const existingAptosWallet = user?.linkedAccounts?.find(
      (account: any) => account.type === 'wallet' && account.chainType === 'aptos'
    );

    if (existingAptosWallet) {
      console.log('Movement wallet already exists:', existingAptosWallet.address);
      return existingAptosWallet;
    }

    // Check if user has any embedded wallet (EVM or other chain types)
    const existingEmbeddedWallet = user?.linkedAccounts?.find(
      (account: any) => account.type === 'wallet' && account.walletClientType === 'privy'
    );

    if (existingEmbeddedWallet && existingEmbeddedWallet.chainType !== 'aptos') {
      console.warn('User has an embedded wallet for a different chain:', existingEmbeddedWallet.chainType);
      throw new Error(
        `You already have an embedded ${existingEmbeddedWallet.chainType} wallet. ` +
        'Please log out, clear your browser data, and log back in to create a Movement wallet. ' +
        'Or contact support to migrate your wallet.'
      );
    }

    // Create a new Aptos/Movement wallet
    console.log('Creating new Movement wallet for user...');
    const wallet = await createWallet({ chainType: 'aptos' });
    
    console.log('Movement wallet created successfully:', (wallet as any).address);
    return wallet;
  } catch (error) {
    console.error('Error creating Movement wallet:', error);
    
    // Provide helpful error message if it's the "already has embedded wallet" error
    if (error instanceof Error && error.message.includes('already has an embedded wallet')) {
      throw new Error(
        'You already have an embedded wallet. Please log out, clear your browser data (cookies/local storage), ' +
        'and log back in to create a Movement wallet.'
      );
    }
    
    throw error;
  }
}