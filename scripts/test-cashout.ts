/**
 * Test cashout transaction with a specific game ID
 * Usage: pnpm tsx scripts/test-cashout.ts <gameId>
 */

import { loadEnvConfig } from "@next/env";

const projectDir = process.cwd();
loadEnvConfig(projectDir);

async function testCashout() {
  try {
    const gameId = process.argv[2] || "0xe90a500312b437c5d799bd87cc765f7fa3e92838b4adaeee98b62bdb1e2ab5f8";
    
    console.log("🔍 Testing cashout for game:", gameId);
    
    const { Aptos, AptosConfig, Network } = await import("@aptos-labs/ts-sdk");
    const { env } = await import("@/src/config/env");
    
    const config = new AptosConfig({
      network: Network.CUSTOM,
      fullnode: env.rpcUrl,
    });
    const client = new Aptos(config);
    
    // Helper to convert hex to vector<u8>
    function hexToBytes(hex: string): number[] {
      const normalized = hex.startsWith('0x') ? hex.slice(2) : hex;
      const bytes: number[] = [];
      for (let i = 0; i < normalized.length; i += 2) {
        bytes.push(parseInt(normalized.slice(i, i + 2), 16));
      }
      return bytes;
    }
    
    // Test 1: Try to get game from contract
    console.log("\n📝 Test 1: Getting game from contract...");
    try {
      const gameIdBytes = hexToBytes(gameId);
      const payload = {
        function: `${env.contractAddress}::game::get_game` as `${string}::${string}::${string}`,
        functionArguments: [gameIdBytes],
      };
      
      const result = await client.view({ payload });
      console.log("✅ Game found on-chain!");
      console.log("   Player:", result[0]);
      console.log("   Bet Amount:", result[1]);
      console.log("   Active:", result[5]);
    } catch (error: any) {
      console.log("❌ Game NOT found on-chain");
      console.log("   Error:", error.message);
    }
    
    // Test 2: Try different format - direct hex string
    console.log("\n📝 Test 2: Trying direct hex string...");
    try {
      const payload = {
        function: `${env.contractAddress}::game::get_game` as `${string}::${string}::${string}`,
        functionArguments: [gameId],
      };
      
      const result = await client.view({ payload });
      console.log("✅ Game found with direct hex string!");
      console.log("   Player:", result[0]);
      console.log("   Bet Amount:", result[1]);
    } catch (error: any) {
      console.log("❌ Direct hex string also failed");
      console.log("   Error:", error.message);
    }
    
    // Test 3: Check transaction that created the game
    console.log("\n📝 Test 3: Checking create_game transactions...");
    try {
      const txns = await client.getAccountTransactions({
        accountAddress: env.contractAddress,
      });
      
      const createGameTxns = txns.filter((tx: any) => 
        tx.payload?.function?.includes('create_game')
      );
      
      console.log(`   Found ${createGameTxns.length} create_game transactions`);
      
      if (createGameTxns.length > 0) {
        const latest = createGameTxns[0];
        console.log("   Latest create_game:");
        console.log("     Hash:", (latest as any).hash);
        console.log("     Success:", (latest as any).success);
        
        if ((latest as any).payload?.arguments) {
          const args = (latest as any).payload.arguments;
          console.log("     Game ID (arg 0):", args[0]);
        }
      }
    } catch (error: any) {
      console.log("❌ Error checking transactions:", error.message);
    }
    
    process.exit(0);
  } catch (error) {
    console.error("❌ Error:", error);
    process.exit(1);
  }
}

testCashout();
