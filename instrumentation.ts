/**
 * Next.js Instrumentation
 * This file runs once when the server starts
 */

export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    console.log('🚀 Server starting up...');
    
    // Import and connect to MongoDB on startup
    const { connectDB } = await import('./src/lib/db/mongodb');
    
    try {
      await connectDB();
      console.log('✅ Application initialized successfully');
    } catch (error) {
      console.error('❌ Failed to initialize application:', error);
      // Don't throw - let the app start even if MongoDB is unavailable
      // API routes will handle connection errors individually
    }
  }
}
