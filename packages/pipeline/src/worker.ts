/**
 * Worker - processes restaurants from database using Zomato scraper
 */

import { ZomatoScraper } from './scrapers/zomato';
import { DatabaseClient } from './database';
import { PipelineResult, generateExecutionId } from '@tracker/shared';
import path from 'path';

const DB_PATH = process.env.DB_PATH || path.join(process.cwd(), 'data', 'tracker.db');

/**
 * Process all restaurants from the database
 */
export async function runWorker(): Promise<PipelineResult> {
  const executionId = generateExecutionId();
  const startTime = new Date();

  console.log('👷 Worker Mode (Zomato Scraper)');
  console.log('='.repeat(50));
  console.log(`📋 Execution ID: ${executionId}`);
  console.log(`🕐 Start Time: ${startTime.toISOString()}`);
  console.log(`📍 Database: ${DB_PATH}`);
  console.log('='.repeat(50) + '\n');

  const db = new DatabaseClient(DB_PATH);
  const scraper = new ZomatoScraper({
    headless: process.env.HEADLESS !== 'false',
    timeout: 30000,
    debug: true, // Enable debug logging
  });

  await scraper.init();

  // Fetch restaurants from database
  const restaurants = db.getAllRestaurants();

  if (restaurants.length === 0) {
    console.log('⚠️  No restaurants found in database!');
    console.log('💡 Tip: Run `npm run pipeline:seed` to populate the database.\n');

    db.close();

    return {
      executionId,
      startTime,
      endTime: new Date(),
      totalRestaurants: 0,
      successfulScrapes: 0,
      failedScrapes: 0,
      mismatches: 0,
      snapshots: [],
      errors: [],
    };
  }

  console.log(`🍽️  Processing ${restaurants.length} restaurants...\n`);

  const result: PipelineResult = {
    executionId,
    startTime,
    endTime: new Date(),
    totalRestaurants: restaurants.length,
    successfulScrapes: 0,
    failedScrapes: 0,
    mismatches: 0,
    snapshots: [],
    errors: [],
  };

  // Process each restaurant (simple for-loop)
  for (const restaurant of restaurants) {
    try {
      console.log(`🔍 [${result.successfulScrapes + result.failedScrapes + 1}/${restaurants.length}] Checking: ${restaurant.name}`);

      const { snapshot } = await scraper.scrapeRestaurant(restaurant.platformUrl);

      // Override snapshot restaurantId to match the database ID
      snapshot.restaurantId = restaurant.id;

      // Store availability snapshot
      const snapshotId = db.insertSnapshot(snapshot);
      snapshot.id = snapshotId;

      if (snapshot.errorMessage) {
        result.failedScrapes++;
        result.errors.push({
          restaurantId: restaurant.id,
          error: snapshot.errorMessage,
        });
        console.log(`   ❌ FAILED: ${snapshot.errorMessage}`);
      } else {
        result.successfulScrapes++;
        if (snapshot.hasMismatch) {
          result.mismatches++;
          console.log(
            `   ⚠️  MISMATCH: Expected ${snapshot.isExpectedAvailable ? 'Open' : 'Closed'}, ` +
            `Actual ${snapshot.isActuallyAvailable ? 'Open' : 'Closed'}`
          );
        } else {
          console.log(
            `   ✅ OK: ${snapshot.isActuallyAvailable ? 'Open' : 'Closed'} ` +
            `(${snapshot.scrapeDurationMs}ms)`
          );
        }
      }

      result.snapshots.push(snapshot);

      // Small delay between requests
      await new Promise((resolve) => setTimeout(resolve, 2000));
    } catch (error) {
      result.failedScrapes++;
      const errorMessage = error instanceof Error ? error.message : String(error);
      result.errors.push({
        restaurantId: restaurant.id,
        error: errorMessage,
      });
      console.error(`   ❌ ERROR: ${errorMessage}`);
    }
  }

  await scraper.close();
  db.close();

  result.endTime = new Date();
  const durationSeconds = (result.endTime.getTime() - startTime.getTime()) / 1000;

  console.log('\n' + '='.repeat(50));
  console.log('🎉 Worker completed!');
  console.log('='.repeat(50));
  console.log(`📊 Summary:`);
  console.log(`   Total:        ${result.totalRestaurants}`);
  console.log(`   Successful:   ${result.successfulScrapes}`);
  console.log(`   Failed:       ${result.failedScrapes}`);
  console.log(`   Mismatches:   ${result.mismatches}`);
  console.log(`   Duration:     ${durationSeconds.toFixed(2)}s`);
  console.log('='.repeat(50) + '\n');

  return result;
}

// Execute if run directly
if (require.main === module) {
  runWorker()
    .then((result) => {
      if (result.failedScrapes > 0) {
        process.exit(1);
      }
    })
    .catch((error) => {
      console.error('Fatal error:', error);
      process.exit(1);
    });
}
