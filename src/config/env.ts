/**
 * Environment Configuration
 * Centralized config for all environment variables
 */

// Validate required environment variables
const requiredEnvVars = {
  MONGODB_URI: process.env.MONGODB_URI,
  NEXT_PUBLIC_CONTRACT_ADDRESS: process.env.NEXT_PUBLIC_CONTRACT_ADDRESS,
  NEXT_PUBLIC_CHAIN_ID: process.env.NEXT_PUBLIC_CHAIN_ID,
  NEXT_PUBLIC_RPC_URL: process.env.NEXT_PUBLIC_RPC_URL,
} as const;

// Check for missing required variables (only on server)
if (typeof window === "undefined") {
  const missing = Object.entries(requiredEnvVars)
    .filter(([, value]) => !value)
    .map(([key]) => key);

  if (missing.length > 0) {
    console.warn(
      `⚠️ Missing environment variables: ${missing.join(", ")}\n` +
        "Some features may not work correctly."
    );
  }
}

export const env = {
  // MongoDB
  mongoUri: process.env.MONGODB_URI || "",

  // Contract Addresses
  contractAddress: (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS ||
    "") as `0x${string}`,
    chainId: parseInt(process.env.NEXT_PUBLIC_CHAIN_ID || "250", 10), // movement testnet by default
    rpcUrl: process.env.NEXT_PUBLIC_RPC_URL || "https://testnet.movementnetwork.xyz/v1",

    // Privy
  privyAppId: process.env.NEXT_PUBLIC_PRIVY_APP_ID || "",
  privyAppSecret: process.env.PRIVY_APP_SECRET || "",
    
  // Node Environment
  nodeEnv: process.env.NODE_ENV || "development",
  isDev: process.env.NODE_ENV === "development",
  isProd: process.env.NODE_ENV === "production",
} as const;

// Type-safe environment variables
export type Env = typeof env;