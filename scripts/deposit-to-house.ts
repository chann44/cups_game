/**
 * Deposit tokens to house pool
 * This transfers FA tokens from your wallet to the contract and updates registry.house_pool
 */

import { loadEnvConfig } from "@next/env";

const projectDir = process.cwd();
loadEnvConfig(projectDir);

async function depositToHouse() {
  try {
    const { Aptos, AptosConfig, Network, Account, Ed25519PrivateKey } = await import("@aptos-labs/ts-sdk");
    const { env } = await import("@/src/config/env");
    
    // You need to provide your admin private key
    const privateKeyHex = process.env.ADMIN_PRIVATE_KEY;
    if (!privateKeyHex) {
      console.error("❌ ADMIN_PRIVATE_KEY not found in environment");
      console.log("💡 Add ADMIN_PRIVATE_KEY to your .env file");
      process.exit(1);
    }
    
    const config = new AptosConfig({
      network: Network.CUSTOM,
      fullnode: env.rpcUrl,
    });
    const client = new Aptos(config);
    
    // Create admin account from private key
    const privateKey = new Ed25519PrivateKey(privateKeyHex);
    const admin = Account.fromPrivateKey({ privateKey });
    
    console.log("👤 Admin address:", admin.accountAddress.toString());
    console.log("📝 Contract address:", env.contractAddress);
    
    // Amount to deposit (100,000 tokens = 100000 * 10^6)
    const amount = 100000 * (10 ** 6);
    console.log(`\n💰 Depositing ${amount / (10 ** 6)} tokens to house pool...`);
    
    // Build transaction
    const transaction = await client.transaction.build.simple({
      sender: admin.accountAddress,
      data: {
        function: `${env.contractAddress}::game::deposit_to_house` as `${string}::${string}::${string}`,
        functionArguments: [amount],
      },
    });
    
    // Sign and submit
    const committedTxn = await client.signAndSubmitTransaction({
      signer: admin,
      transaction,
    });
    
    console.log("📤 Transaction submitted:", committedTxn.hash);
    
    // Wait for confirmation
    const executedTransaction = await client.waitForTransaction({
      transactionHash: committedTxn.hash,
    });
    
    console.log("✅ Transaction confirmed!");
    console.log("🎉 House pool updated successfully!");
    
    process.exit(0);
  } catch (error) {
    console.error("❌ Error depositing to house:", error);
    process.exit(1);
  }
}

depositToHouse();
