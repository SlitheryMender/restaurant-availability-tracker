/**
 * Test script for Zomato scraper
 * Run with: npx tsx src/scrapers/test-zomato.ts
 */

import { ZomatoScraper } from './zomato';

async function testZomatoScraper() {
  console.log('🔍 Testing Zomato Scraper\n');

  const scraper = new ZomatoScraper({
    headless: false, // Set to true for production
    timeout: 30000,
  });

  try {
    await scraper.init();

    // Test URL: Domino's Pizza in Hyderabad
    const testUrl = 'https://www.zomato.com/hyderabad/dominos-pizza-charminar/order';
    console.log(`📍 Testing URL: ${testUrl}\n`);

    const result = await scraper.scrapeRestaurant(testUrl);

    console.log('='.repeat(60));
    console.log('🍽️  RESTAURANT INFO');
    console.log('='.repeat(60));
    console.log(`Name: ${result.restaurant.name}`);
    console.log(`Chain: ${result.restaurant.chain}`);
    console.log(`Address: ${result.restaurant.address}`);
    console.log(`City: ${result.restaurant.city}`);
    console.log(`State: ${result.restaurant.state}`);
    console.log(`Zip: ${result.restaurant.zipCode}`);
    console.log(`URL: ${result.restaurant.platformUrl}`);
    console.log(`ID: ${result.restaurant.id}`);

    console.log('\n' + '='.repeat(60));
    console.log('📊 AVAILABILITY SNAPSHOT');
    console.log('='.repeat(60));
    console.log(`Timestamp: ${result.snapshot.timestamp.toISOString()}`);
    console.log(`Is Actually Available: ${result.snapshot.isActuallyAvailable ? '✅ YES' : '❌ NO'}`);
    console.log(`Expected Open Time: ${result.snapshot.expectedOpenTime || 'N/A'}`);
    console.log(`Expected Close Time: ${result.snapshot.expectedCloseTime || 'N/A'}`);
    console.log(`Is Expected Available: ${result.snapshot.isExpectedAvailable ? '✅ YES' : '❌ NO'}`);
    console.log(`Has Mismatch: ${result.snapshot.hasMismatch ? '⚠️  YES' : '✅ NO'}`);
    console.log(`Scrape Duration: ${result.snapshot.scrapeDurationMs}ms`);

    if (result.snapshot.errorMessage) {
      console.log(`❌ Error: ${result.snapshot.errorMessage}`);
    }

    console.log('\n' + '='.repeat(60));
    console.log('🎯 SUMMARY');
    console.log('='.repeat(60));

    if (result.snapshot.hasMismatch) {
      console.log('⚠️  MISMATCH DETECTED!');
      console.log(`   Expected: ${result.snapshot.isExpectedAvailable ? 'OPEN' : 'CLOSED'}`);
      console.log(`   Actual: ${result.snapshot.isActuallyAvailable ? 'OPEN' : 'CLOSED'}`);
    } else {
      console.log('✅ No mismatch - Expected and actual availability match!');
    }

    console.log('\n✅ Test completed successfully!');
  } catch (error) {
    console.error('\n❌ Test failed:', error);
    process.exit(1);
  } finally {
    await scraper.close();
  }
}

// Run the test
testZomatoScraper();
