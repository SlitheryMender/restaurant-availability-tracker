/**
 * Zomato scraper using Playwright
 */

import { firefox, Browser, Page } from 'playwright';
import {
  Restaurant,
  AvailabilitySnapshot,
  ScraperConfig,
} from '@tracker/shared';
import {
  extractTimingInfo,
  extractOpenClosedStatus,
  isCurrentlyOpen,
} from './timing-extractor';

export interface ZomatoScraperResult {
  restaurant: Restaurant;
  snapshot: AvailabilitySnapshot;
}

export class ZomatoScraper {
  private browser: Browser | null = null;
  private config: ScraperConfig;
  private debug: boolean;

  constructor(config?: Partial<ScraperConfig> & { debug?: boolean }) {
    this.config = {
      platform: 'doordash', // TODO: Add 'zomato' to ScraperConfig type
      headless: true,
      timeout: 30000,
      retries: 3,
      ...config,
    };
    this.debug = config?.debug ?? false;
  }

  /**
   * Initialize the browser
   */
  async init(): Promise<void> {
    this.browser = await firefox.launch({
      headless: this.config.headless,
    });
  }

  /**
   * Close the browser
   */
  async close(): Promise<void> {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
  }

  /**
   * Scrape a single restaurant from Zomato
   */
  async scrapeRestaurant(url: string): Promise<ZomatoScraperResult> {
    if (!this.browser) {
      await this.init();
    }

    const startTime = Date.now();
    const page = await this.browser!.newPage({
      userAgent: this.config.userAgent,
    });

    try {
      // Navigate to the restaurant page
      await page.goto(url, {
        waitUntil: 'domcontentloaded',
        timeout: this.config.timeout,
      });

      // Wait for dynamic content to load
      await page.waitForTimeout(5000);

      // Extract restaurant information
      const restaurant = await this.extractRestaurantInfo(page, url);

      if (this.debug) {
        console.log(`   [DEBUG] Restaurant ID: ${restaurant.id}`);
        console.log(`   [DEBUG] Restaurant Name: ${restaurant.name}`);
      }

      // Extract timing information using the timing-extractor module
      const timingInfo = await extractTimingInfo(page, this.debug);

      // Extract open/closed status
      const statusInfo = await extractOpenClosedStatus(page, this.debug);

      // Determine actual availability
      let isActuallyAvailable = false;
      if (statusInfo) {
        isActuallyAvailable = statusInfo.isOpen;
        if (this.debug) {
          console.log(`   [DEBUG] Using status indicator for availability: ${isActuallyAvailable}`);
        }
      } else {
        // Fallback: check if menu is visible
        const hasMenu = await this.hasVisibleMenu(page);
        isActuallyAvailable = hasMenu;
        if (this.debug) {
          console.log(`   [DEBUG] Using menu visibility for availability: ${isActuallyAvailable}`);
        }
      }

      // Calculate expected availability based on timing info
      const now = new Date();
      let isExpectedAvailable = false;

      if (timingInfo.openTime && timingInfo.closeTime) {
        isExpectedAvailable = isCurrentlyOpen(
          timingInfo.openTime,
          timingInfo.closeTime,
          now
        );
      }

      const scrapeDurationMs = Date.now() - startTime;

      const snapshot: AvailabilitySnapshot = {
        restaurantId: restaurant.id,
        timestamp: now,
        isActuallyAvailable,
        expectedOpenTime: timingInfo.openTime,
        expectedCloseTime: timingInfo.closeTime,
        isExpectedAvailable,
        hasMismatch: isActuallyAvailable !== isExpectedAvailable,
        scrapeDurationMs,
      };

      await page.close();

      return { restaurant, snapshot };
    } catch (error) {
      await page.close();
      const scrapeDurationMs = Date.now() - startTime;

      // Create a minimal restaurant object with error
      const restaurantId = this.extractRestaurantIdFromUrl(url);
      const restaurant: Restaurant = {
        id: restaurantId,
        name: 'Unknown',
        address: 'Unknown',
        city: 'Unknown',
        state: 'Unknown',
        zipCode: 'Unknown',
        platformUrl: url,
        chain: 'Unknown',
      };

      const snapshot: AvailabilitySnapshot = {
        restaurantId,
        timestamp: new Date(),
        isActuallyAvailable: false,
        isExpectedAvailable: false,
        hasMismatch: false,
        scrapeDurationMs,
        errorMessage: error instanceof Error ? error.message : String(error),
      };

      return { restaurant, snapshot };
    }
  }

  /**
   * Extract restaurant information from the page
   */
  private async extractRestaurantInfo(page: Page, url: string): Promise<Restaurant> {
    // Extract restaurant name from H1
    const name = await page
      .locator('h1')
      .first()
      .textContent()
      .catch(() => 'Unknown');

    // Try to extract address from JSON-LD structured data first
    const structuredData = await page.evaluate(() => {
      const scripts = Array.from(document.querySelectorAll('script[type="application/ld+json"]'));
      for (const script of scripts) {
        try {
          const data = JSON.parse(script.textContent || '');
          if (data['@type'] === 'Restaurant' && data.address) {
            return {
              name: data.name,
              address: data.address,
              url: data.url,
            };
          }
        } catch (e) {
          // Continue to next script
        }
      }
      return null;
    });

    // Parse address from structured data or page text
    let address = 'Unknown';
    let city = 'Unknown';
    let state = 'Unknown';
    let zipCode = 'Unknown';

    if (structuredData?.address) {
      const addr = structuredData.address;
      if (typeof addr === 'object') {
        address = addr.streetAddress || 'Unknown';
        city = addr.addressLocality || 'Unknown';
        state = addr.addressRegion || 'Unknown';
        zipCode = addr.postalCode || 'Unknown';
      } else if (typeof addr === 'string') {
        // Parse string address
        address = addr;
        // Try to extract city from URL or page
        const urlMatch = url.match(/zomato\.com\/([^\/]+)\//);
        if (urlMatch) {
          city = urlMatch[1].replace(/-/g, ' ');
        }
      }
    } else {
      // Fallback: try to find address in page text
      const addressText = await page
        .locator('[class*="address"], [class*="location"]')
        .first()
        .textContent()
        .catch(() => null);

      if (addressText) {
        address = addressText.trim();
      }

      // Try to extract city from URL
      const urlMatch = url.match(/zomato\.com\/([^\/]+)\//);
      if (urlMatch) {
        city = urlMatch[1].replace(/-/g, ' ');
        // Capitalize first letter of each word
        city = city.replace(/\b\w/g, (l) => l.toUpperCase());
      }
    }

    // Extract restaurant ID from URL
    const restaurantId = this.extractRestaurantIdFromUrl(url);

    // Determine chain from restaurant name
    const chain = this.determineChain(name || '');

    return {
      id: restaurantId,
      name: name || 'Unknown',
      address,
      city,
      state,
      zipCode,
      platformUrl: url,
      chain,
    };
  }

  /**
   * Check if menu is visible on the page (indicates restaurant is open)
   */
  private async hasVisibleMenu(page: Page): Promise<boolean> {
    try {
      // Look for menu items - Zomato typically uses these patterns
      const menuSelectors = [
        '[data-testid="menu-item"]',
        '[class*="menu-item"]',
        '[class*="MenuItem"]',
        '[class*="item-card"]',
      ];

      for (const selector of menuSelectors) {
        const count = await page.locator(selector).count();
        if (count > 0) {
          return true;
        }
      }

      // Check for "Add" or "Order" buttons
      const hasOrderButton = await page
        .locator('button:has-text("Add"), button:has-text("Order")')
        .count() > 0;

      return hasOrderButton;
    } catch (error) {
      return false;
    }
  }

  /**
   * Extract restaurant ID from Zomato URL
   */
  private extractRestaurantIdFromUrl(url: string): string {
    // Zomato URLs are typically: https://www.zomato.com/city/restaurant-name-id/order
    // or https://www.zomato.com/city/restaurant-name-id
    const match = url.match(/\/([^\/]+)(?:\/order)?$/);
    if (match) {
      return match[1];
    }

    // Fallback: use the entire URL as ID
    return url;
  }

  /**
   * Determine restaurant chain from name
   */
  private determineChain(name: string): string {
    const nameLower = name.toLowerCase();

    // Fast food chains
    if (nameLower.includes("mcdonald's") || nameLower.includes('mcdonalds')) {
      return "McDonald's";
    }
    if (nameLower.includes('burger king')) {
      return 'Burger King';
    }
    if (nameLower.includes('subway')) {
      return 'Subway';
    }
    if (nameLower.includes('kfc')) {
      return 'KFC';
    }
    if (nameLower.includes("domino's") || nameLower.includes('dominos')) {
      return "Domino's Pizza";
    }
    if (nameLower.includes('pizza hut')) {
      return 'Pizza Hut';
    }
    if (nameLower.includes('starbucks')) {
      return 'Starbucks';
    }
    if (nameLower.includes('chipotle')) {
      return 'Chipotle';
    }
    if (nameLower.includes('taco bell')) {
      return 'Taco Bell';
    }
    if (nameLower.includes('dunkin')) {
      return 'Dunkin';
    }

    return 'Unknown';
  }
}
