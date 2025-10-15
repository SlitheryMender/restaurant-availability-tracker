/**
 * Main pipeline orchestrator
 */

import { ZomatoScraper } from './scrapers/zomato';
import { DatabaseClient } from './database';
import { PipelineResult, generateExecutionId } from '@tracker/shared';
import { SEED_RESTAURANTS } from './config';

export class Pipeline {
  private scraper: ZomatoScraper;
  private db: DatabaseClient;

  constructor(dbPath?: string) {
    this.scraper = new ZomatoScraper({
      headless: process.env.HEADLESS !== 'false',
      timeout: 30000,
    });
    this.db = new DatabaseClient(dbPath);
  }

  /**
   * Execute the pipeline for all configured restaurants
   */
  async execute(): Promise<PipelineResult> {
    const executionId = generateExecutionId();
    const startTime = new Date();

    console.log(`[${executionId}] Starting pipeline execution`);
    console.log(`[${executionId}] Processing ${SEED_RESTAURANTS.length} restaurants`);

    await this.scraper.init();

    const result: PipelineResult = {
      executionId,
      startTime,
      endTime: new Date(), // Will be updated at the end
      totalRestaurants: SEED_RESTAURANTS.length,
      successfulScrapes: 0,
      failedScrapes: 0,
      mismatches: 0,
      snapshots: [],
      errors: [],
    };

    // Process each restaurant
    for (const seedRestaurant of SEED_RESTAURANTS) {
      try {
        console.log(`[${executionId}] Scraping: ${seedRestaurant.url}`);

        const { restaurant, snapshot } = await this.scraper.scrapeRestaurant(
          seedRestaurant.url
        );

        // Store restaurant info
        this.db.upsertRestaurant(restaurant);

        // Store availability snapshot
        const snapshotId = this.db.insertSnapshot(snapshot);
        snapshot.id = snapshotId;

        if (snapshot.errorMessage) {
          result.failedScrapes++;
          result.errors.push({
            restaurantId: restaurant.id,
            error: snapshot.errorMessage,
          });
          console.log(
            `[${executionId}] FAILED: ${restaurant.name} - ${snapshot.errorMessage}`
          );
        } else {
          result.successfulScrapes++;
          if (snapshot.hasMismatch) {
            result.mismatches++;
            console.log(
              `[${executionId}] MISMATCH DETECTED: ${restaurant.name} - Expected: ${snapshot.isExpectedAvailable ? 'Open' : 'Closed'}, Actual: ${snapshot.isActuallyAvailable ? 'Open' : 'Closed'}`
            );
          } else {
            console.log(
              `[${executionId}] SUCCESS: ${restaurant.name} - Status: ${snapshot.isActuallyAvailable ? 'Open' : 'Closed'}`
            );
          }
        }

        result.snapshots.push(snapshot);

        // Add a small delay between requests to be respectful
        await new Promise((resolve) => setTimeout(resolve, 1000));
      } catch (error) {
        result.failedScrapes++;
        const errorMessage = error instanceof Error ? error.message : String(error);
        result.errors.push({
          restaurantId: seedRestaurant.url,
          error: errorMessage,
        });
        console.error(`[${executionId}] Error processing ${seedRestaurant.url}:`, errorMessage);
      }
    }

    await this.scraper.close();

    result.endTime = new Date();
    const durationSeconds = (result.endTime.getTime() - startTime.getTime()) / 1000;

    console.log(`\n[${executionId}] Pipeline execution completed in ${durationSeconds.toFixed(2)}s`);
    console.log(`[${executionId}] Summary:`);
    console.log(`  Total: ${result.totalRestaurants}`);
    console.log(`  Successful: ${result.successfulScrapes}`);
    console.log(`  Failed: ${result.failedScrapes}`);
    console.log(`  Mismatches: ${result.mismatches}`);

    return result;
  }

  /**
   * Get database client for queries
   */
  getDatabase(): DatabaseClient {
    return this.db;
  }

  /**
   * Close all connections
   */
  close(): void {
    this.db.close();
  }
}
