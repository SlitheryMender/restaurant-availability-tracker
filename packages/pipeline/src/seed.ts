/**
 * Database seeder - populates restaurants table from config
 */

import { DatabaseClient } from './database';
import { SEED_RESTAURANTS } from './config';
import { ZomatoScraper } from './scrapers/zomato';
import path from 'path';

const DB_PATH = process.env.DB_PATH || path.join(process.cwd(), 'data', 'tracker.db');

/**
 * Seed the database with restaurants from config
 */
async function seedDatabase() {
  console.log('🌱 Starting database seeding...');
  console.log(`📍 Database path: ${DB_PATH}`);

  // Ensure data directory exists
  const fs = require('fs');
  const dbDir = path.dirname(DB_PATH);
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
    console.log(`📁 Created directory: ${dbDir}`);
  }

  const db = new DatabaseClient(DB_PATH);
  const scraper = new ZomatoScraper({
    headless: process.env.HEADLESS !== 'false',
    timeout: 30000,
  });

  try {
    await scraper.init();

    let successCount = 0;
    let errorCount = 0;

    console.log(`\n📝 Processing ${SEED_RESTAURANTS.length} restaurants...\n`);

    for (const seedRestaurant of SEED_RESTAURANTS) {
      try {
        console.log(`🔍 Scraping: ${seedRestaurant.url}`);

        const { restaurant } = await scraper.scrapeRestaurant(seedRestaurant.url);

        // Override with configured data
        restaurant.id = seedRestaurant.id;
        restaurant.chain = seedRestaurant.chain;

        db.upsertRestaurant(restaurant);
        successCount++;

        console.log(`✅ Added: ${restaurant.name} (${restaurant.city}, ${restaurant.state})`);

        // Small delay between scrapes
        await new Promise(resolve => setTimeout(resolve, 2000));
      } catch (error) {
        errorCount++;
        const errorMessage = error instanceof Error ? error.message : String(error);
        console.error(`❌ Failed to seed ${seedRestaurant.id}: ${errorMessage}`);
      }
    }

    await scraper.close();
    db.close();

    console.log('\n' + '='.repeat(50));
    console.log('🎉 Database seeding completed!');
    console.log('='.repeat(50));
    console.log(`✅ Successfully seeded: ${successCount} restaurants`);
    console.log(`❌ Failed: ${errorCount} restaurants`);
    console.log(`📊 Total in database: ${successCount} restaurants`);
    console.log('='.repeat(50) + '\n');

    if (errorCount > 0) {
      process.exit(1);
    }
  } catch (error) {
    console.error('💥 Fatal error during seeding:', error);
    db.close();
    process.exit(1);
  }
}

// Execute if run directly
if (require.main === module) {
  seedDatabase().catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}

export { seedDatabase };
