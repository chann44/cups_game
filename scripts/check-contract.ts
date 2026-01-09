import { loadEnvConfig } from "@next/env";

const projectDir = process.cwd();
loadEnvConfig(projectDir);

async function checkContract() {
  try {
    const { movementClient } = await import("@/src/lib/contract/client");
    const { env } = await import("@/src/config/env");
    const { Aptos, AptosConfig, Network } = await import("@aptos-labs/ts-sdk");
    
    console.log("🔍 Checking contract limits...");
    
    const limits = await movementClient.getContractLimits();
    
    console.log("📊 Contract Limits (from FA balance):");
    console.log("  House Pool (raw):", limits.housePool);
    console.log("  House Pool (tokens):", BigInt(limits.housePool) / BigInt(10**6));
    console.log("  Max Bet (raw):", limits.maxBet);
    console.log("  Max Bet (tokens):", BigInt(limits.maxBet) / BigInt(10**6));
    console.log("  Max Win (raw):", limits.maxWin);
    console.log("  Max Win (tokens):", BigInt(limits.maxWin) / BigInt(10**6));
    
    // Check the actual registry.house_pool value from the contract
    console.log("\n📋 Checking on-chain registry.house_pool...");
    const config = new AptosConfig({
      network: Network.CUSTOM,
      fullnode: env.rpcUrl,
    });
    const client = new Aptos(config);
    
    const payload = {
      function: `${env.contractAddress}::game::get_house_pool` as `${string}::${string}::${string}`,
      functionArguments: [],
    };
    
    const [registryHousePool] = await client.view({ payload });
    console.log("  Registry House Pool (raw):", registryHousePool);
    console.log("  Registry House Pool (tokens):", BigInt(registryHousePool as string) / BigInt(10**6));
    console.log("  Registry Max Bet (1%):", BigInt(registryHousePool as string) / BigInt(100) / BigInt(10**6), "tokens");
    
    process.exit(0);
  } catch (error) {
    console.error("❌ Error checking contract:", error);
    process.exit(1);
  }
}

checkContract();
