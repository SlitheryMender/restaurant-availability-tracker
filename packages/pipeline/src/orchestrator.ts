/**
 * Orchestrator - fetches restaurants from database and coordinates processing
 */

import { DatabaseClient } from './database';
import { generateExecutionId } from '@tracker/shared';
import path from 'path';

const DB_PATH = process.env.DB_PATH || path.join(process.cwd(), 'data', 'tracker.db');

/**
 * Orchestrate the pipeline execution
 * In POC: simply fetches restaurants and reports stats
 * In production: would divide into batches and publish to SQS
 */
export async function orchestrate() {
  const executionId = generateExecutionId();
  const startTime = new Date();

  console.log('🎭 Orchestrator Mode');
  console.log('='.repeat(50));
  console.log(`📋 Execution ID: ${executionId}`);
  console.log(`🕐 Start Time: ${startTime.toISOString()}`);
  console.log(`📍 Database: ${DB_PATH}`);
  console.log('='.repeat(50) + '\n');

  const db = new DatabaseClient(DB_PATH);

  try {
    // Fetch all restaurants from database
    const restaurants = db.getAllRestaurants();

    if (restaurants.length === 0) {
      console.log('⚠️  No restaurants found in database!');
      console.log('💡 Tip: Run `npm run pipeline:seed` to populate the database.\n');
      db.close();
      return {
        executionId,
        restaurantCount: 0,
        success: false,
      };
    }

    console.log(`🍽️  Found ${restaurants.length} restaurants in database:\n`);

    // Display restaurant list
    restaurants.forEach((restaurant, index) => {
      console.log(`  ${index + 1}. ${restaurant.name}`);
      console.log(`     📍 ${restaurant.city}, ${restaurant.state}`);
      console.log(`     🔗 ${restaurant.platformUrl}\n`);
    });

    console.log('='.repeat(50));
    console.log('✅ Orchestrator completed successfully');
    console.log(`📊 Total restaurants ready for processing: ${restaurants.length}`);
    console.log('='.repeat(50) + '\n');

    console.log('💡 Next steps:');
    console.log('   - Run `npm run pipeline:work` to process these restaurants');
    console.log('   - Or run `npm run pipeline:run` to do both orchestrate + work\n');

    db.close();

    return {
      executionId,
      restaurantCount: restaurants.length,
      restaurantIds: restaurants.map(r => r.id),
      success: true,
    };
  } catch (error) {
    console.error('❌ Orchestrator failed:', error);
    db.close();
    throw error;
  }
}

// Execute if run directly
if (require.main === module) {
  orchestrate().catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}
