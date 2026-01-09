import { loadEnvConfig } from "@next/env";

const projectDir = process.cwd();
loadEnvConfig(projectDir);

async function initDB() {
  try {
    // Dynamic imports to ensure env vars are loaded first
    const { connectDB } = await import("@/src/lib/db/mongodb");
    const { User } = await import("@/src/lib/models/user");
    const { Game } = await import("@/src/lib/models/game");

    console.log("🔌 Connecting to MongoDB...");
    await connectDB();
    console.log("✅ Connected to MongoDB");

    console.log("🏗️  Ensuring indexes for User model...");
    await User.init();
    console.log("✅ User indexes ensured");

    console.log("🏗️  Ensuring indexes for Game model...");
    await Game.init();
    console.log("✅ Game indexes ensured");

    console.log("🎉 Database initialization complete!");
    process.exit(0);
  } catch (error) {
    console.error("❌ Database initialization failed:", error);
    process.exit(1);
  }
}

initDB();

