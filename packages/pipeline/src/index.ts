/**
 * Pipeline entry point
 * Can be executed as a standalone script or imported as a module
 *
 * Modes:
 * - seed: Populate database with restaurants from config
 * - orchestrate: Fetch restaurants from DB and report stats
 * - worker: Process all restaurants from DB
 * - full: Run orchestrator + worker (default)
 * - legacy: Use original pipeline (backward compatibility)
 */

import { Pipeline } from './pipeline';
import { DatabaseClient } from './database';
import { seedDatabase } from './seed';
import { orchestrate } from './orchestrator';
import { runWorker } from './worker';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

/**
 * Parse command line arguments
 */
function parseArgs(): { mode: string } {
  const args = process.argv.slice(2);
  const modeArg = args.find(arg => arg.startsWith('--mode='));

  const mode = modeArg ? modeArg.split('=')[1] : 'full';

  return { mode };
}

/**
 * Main execution function
 */
async function main() {
  // Ensure data directory exists
  const dataDir = path.join(process.cwd(), 'data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  const { mode } = parseArgs();

  console.log(`\n🚀 Restaurant Availability Tracker`);
  console.log(`📍 Mode: ${mode}\n`);

  try {
    switch (mode) {
      case 'seed':
        // Seed database with restaurants from config
        await seedDatabase();
        break;

      case 'orchestrate':
        // Orchestrator mode: fetch restaurants and report
        await orchestrate();
        break;

      case 'worker':
        // Worker mode: process restaurants from database
        const workerResult = await runWorker();
        if (workerResult.failedScrapes > 0) {
          process.exit(1);
        }
        break;

      case 'full':
        // Full mode: orchestrate + worker
        console.log('🎬 Running full pipeline (orchestrator + worker)\n');
        await orchestrate();
        console.log('\n');
        const fullResult = await runWorker();
        if (fullResult.failedScrapes > 0) {
          process.exit(1);
        }
        break;

      case 'legacy':
        // Legacy mode: use original pipeline
        console.log('🔙 Running in legacy mode (original pipeline)\n');
        const pipeline = new Pipeline();
        try {
          const result = await pipeline.execute();
          if (result.failedScrapes > 0) {
            process.exit(1);
          }
        } finally {
          pipeline.close();
        }
        break;

      default:
        console.error(`❌ Unknown mode: ${mode}`);
        console.log('\n📖 Available modes:');
        console.log('   --mode=seed        Populate database from config');
        console.log('   --mode=orchestrate Fetch restaurants and report');
        console.log('   --mode=worker      Process restaurants from DB');
        console.log('   --mode=full        Run orchestrator + worker (default)');
        console.log('   --mode=legacy      Use original pipeline\n');
        process.exit(1);
    }
  } catch (error) {
    console.error('❌ Execution failed:', error);
    process.exit(1);
  }
}

// Execute if run directly
if (require.main === module) {
  main().catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}

// Export for programmatic use
export { Pipeline, DatabaseClient, seedDatabase, orchestrate, runWorker };
export * from './scrapers/zomato';
