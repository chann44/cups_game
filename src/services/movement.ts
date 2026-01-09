// Movement Network interaction service
// Currently using mock implementation - ready for smart contract integration

export interface BetTransaction {
    amount: number;
    timestamp: number;
    status: "pending" | "success" | "failed";
    txHash?: string;
}

/**
 * Submit a bet to the Movement Network
 * Currently returns a mock success after 2 seconds
 * Ready to integrate with signAndSubmitTransaction from wallet adapter
 */
export async function submitBet(amount: number): Promise<BetTransaction> {
    // Simulate network delay
    await new Promise((resolve) => setTimeout(resolve, 2000));

    // Mock successful transaction
    const transaction: BetTransaction = {
        amount,
        timestamp: Date.now(),
        status: "success",
        txHash: `0x${Math.random().toString(16).slice(2, 66)}`,
    };

    return transaction;
}

/**
 * Claim winnings from the Movement Network
 * Mock implementation for now
 */
export async function claimWinnings(amount: number): Promise<BetTransaction> {
    await new Promise((resolve) => setTimeout(resolve, 1500));

    return {
        amount,
        timestamp: Date.now(),
        status: "success",
        txHash: `0x${Math.random().toString(16).slice(2, 66)}`,
    };
}

// Contract addresses (to be configured for Movement Network)
export const CONTRACT_ADDRESSES = {
    mainnet: "",
    testnet: "",
} as const;
