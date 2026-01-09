/**
 * Privy Authentication
 * Server-side auth verification using Privy
 * Reference: https://docs.privy.io/basics/nodeJS/setup
 */

import { PrivyClient } from "@privy-io/node";
import { env } from "@/src/config/env";
import { errors } from "@/src/lib/api/error";
import { NextRequest } from "next/server";
import type { AuthenticatedUser } from "@/src/lib/api/types";

// Initialize Privy client
let privyClient: PrivyClient | null = null;

function getPrivyClient(): PrivyClient {
  if (!privyClient) {
    if (!env.privyAppId || !env.privyAppSecret) {
      throw new Error(
        "Privy credentials not configured. Set NEXT_PUBLIC_PRIVY_APP_ID and PRIVY_APP_SECRET"
      );
    }
    privyClient = new PrivyClient({
      appId: env.privyAppId,
      appSecret: env.privyAppSecret,
    });
  }
  return privyClient;
}

/**
 * Strip "did:privy:" prefix from Privy user ID
 * Input: "did:privy:cmiuboy6l020cl40dnxcxnh5q"
 * Output: "cmiuboy6l020cl40dnxcxnh5q"
 */
function stripPrivyPrefix(privyId: string): string {
  return privyId.replace(/^did:privy:/, "");
}

/**
 * Verify Privy auth token from request headers
 * Reference: https://docs.privy.io/basics/nodeJS/quickstart
 */
export async function verifyAuthToken(
  request: NextRequest
): Promise<AuthenticatedUser> {
  const authHeader = request.headers.get("authorization");

  if (!authHeader?.startsWith("Bearer ")) {
    throw errors.unauthorized();
  }

  const token = authHeader.substring(7);

  try {
    const client = getPrivyClient();

    // Verify the auth token using utils().auth()
    const verifiedClaims = await client.utils().auth().verifyAuthToken(token);

    // Get user data by ID (using snake_case)
    const user = await client.users()._get(verifiedClaims.user_id);

    // Find the first linked wallet
    const wallet = user.linked_accounts.find(
      (account) => account.type === "wallet"
    );

    if (!wallet || !("address" in wallet) || !wallet.address) {
      throw errors.unauthorized();
    }

    return {
      privyUserId: stripPrivyPrefix(user.id),
      walletAddress: wallet.address.toLowerCase() as `0x${string}`,
    };
  } catch (error) {
    console.error("Auth verification error:", error);
    throw errors.unauthorized();
  }
}

/**
 * Verify user owns a specific wallet address
 */
export async function verifyWalletOwnership(
  privyUserId: string,
  walletAddress: string
): Promise<boolean> {
  try {
    const client = getPrivyClient();
    // Add back the prefix when querying Privy API
    const fullPrivyId = privyUserId.startsWith("did:privy:")
      ? privyUserId
      : `did:privy:${privyUserId}`;
    const user = await client.users()._get(fullPrivyId);

    const wallet = user.linked_accounts.find(
      (account) =>
        account.type === "wallet" &&
        "address" in account &&
        account.address &&
        account.address.toLowerCase() === walletAddress.toLowerCase()
    );

    return !!wallet;
  } catch (error) {
    console.error("Wallet ownership verification error:", error);
    return false;
  }
}