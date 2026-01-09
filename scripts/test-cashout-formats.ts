/**
 * Test cashout transaction formats
 * This tests different ways to pass arguments to see what the SDK accepts
 */

import { loadEnvConfig } from "@next/env";

const projectDir = process.cwd();
loadEnvConfig(projectDir);

// Test data from backend
const testData = {
  gameId: "0x71c7603161f83111e87e9d9f4d62604cc68a412f8b26a200c15d2bf4193b9508",
  serverSeed: "0xa3eaf209de04461de1ebeb1663e44d1bcc944ac82fa0567de3af6b7bfd0a9290",
  merkleProofs: [
    [
      "0x8dfede1d1546cf9ce7c841a015e135748209bbc71fc136e909dc23350b1fad8a",
      "0x9a15e3f0f26e7a4a4002fa1b339d1b076eb87c440b9dcad65c36d7786b8e60d6",
      "0xd9eebd9488e2b04388ae31ae1f0c5d51e88ff4a2d194089644bb9fcd98f9d7c0"
    ]
  ],
  roundReached: 0,
};

function hexToVector(hex: string): number[] {
  const normalized = hex.startsWith('0x') ? hex.slice(2) : hex;
  const bytes: number[] = [];
  for (let i = 0; i < normalized.length; i += 2) {
    bytes.push(parseInt(normalized.slice(i, i + 2), 16));
  }
  return bytes;
}

async function testFormats() {
  try {
    const { Aptos, AptosConfig, Network, Account, Ed25519PrivateKey } = await import("@aptos-labs/ts-sdk");
    const { env } = await import("@/src/config/env");
    
    const privateKeyHex = process.env.ADMIN_PRIVATE_KEY;
    if (!privateKeyHex) {
      throw new Error("ADMIN_PRIVATE_KEY required");
    }
    
    const config = new AptosConfig({
      network: Network.CUSTOM,
      fullnode: env.rpcUrl,
    });
    const client = new Aptos(config);
    
    const privateKey = new Ed25519PrivateKey(privateKeyHex);
    const admin = Account.fromPrivateKey({ privateKey });
    
    console.log("🧪 Testing different cashout transaction formats...\n");
    
    // Test 1: All as hex strings (direct)
    console.log("Test 1: All hex strings (direct)");
    try {
      const tx1 = await client.transaction.build.simple({
        sender: admin.accountAddress,
        data: {
          function: `${env.contractAddress}::game::cashout` as `${string}::${string}::${string}`,
          functionArguments: [
            testData.gameId,
            testData.roundReached,
            testData.serverSeed,
            testData.merkleProofs,
          ],
        },
      });
      console.log("✅ Format 1 WORKS - All hex strings\n");
    } catch (error: any) {
      console.log("❌ Format 1 FAILED:", error.message, "\n");
    }
    
    // Test 2: gameId and serverSeed as bytes, proofs as hex strings
    console.log("Test 2: gameId/serverSeed as bytes, proofs as hex strings");
    try {
      const tx2 = await client.transaction.build.simple({
        sender: admin.accountAddress,
        data: {
          function: `${env.contractAddress}::game::cashout` as `${string}::${string}::${string}`,
          functionArguments: [
            hexToVector(testData.gameId),
            testData.roundReached,
            hexToVector(testData.serverSeed),
            testData.merkleProofs, // Keep as hex strings
          ],
        },
      });
      console.log("✅ Format 2 WORKS - Mixed format\n");
    } catch (error: any) {
      console.log("❌ Format 2 FAILED:", error.message, "\n");
    }
    
    // Test 3: All as bytes including nested proofs
    console.log("Test 3: All as bytes (nested arrays)");
    try {
      const proofsAsBytes = testData.merkleProofs.map(proof =>
        proof.map(hex => hexToVector(hex))
      );
      
      const tx3 = await client.transaction.build.simple({
        sender: admin.accountAddress,
        data: {
          function: `${env.contractAddress}::game::cashout` as `${string}::${string}::${string}`,
          functionArguments: [
            hexToVector(testData.gameId),
            testData.roundReached,
            hexToVector(testData.serverSeed),
            proofsAsBytes,
          ],
        },
      });
      console.log("✅ Format 3 WORKS - All bytes\n");
    } catch (error: any) {
      console.log("❌ Format 3 FAILED:", error.message, "\n");
    }
    
    // Test 4: Flatten the merkle proofs
    console.log("Test 4: Flattened merkle proofs");
    try {
      const flatProofs = testData.merkleProofs.flat(); // Flatten to single array
      
      const tx4 = await client.transaction.build.simple({
        sender: admin.accountAddress,
        data: {
          function: `${env.contractAddress}::game::cashout` as `${string}::${string}::${string}`,
          functionArguments: [
            hexToVector(testData.gameId),
            testData.roundReached,
            hexToVector(testData.serverSeed),
            flatProofs,
          ],
        },
      });
      console.log("✅ Format 4 WORKS - Flattened proofs\n");
    } catch (error: any) {
      console.log("❌ Format 4 FAILED:", error.message, "\n");
    }
    
    console.log("Test complete! Use the working format in buildCashoutTransaction.");
    process.exit(0);
  } catch (error) {
    console.error("Error:", error);
    process.exit(1);
  }
}

testFormats();
