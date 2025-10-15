/**
 * Utility module for extracting timing information from restaurant pages
 * Supports multiple detection methods: JSON-LD, meta tags, and text parsing
 */

import { Page } from 'playwright';

export interface TimingInfo {
  openingHours?: string; // Raw hours string (e.g., "11am – 11pm (Today)")
  openTime?: string; // Parsed open time in HH:MM format
  closeTime?: string; // Parsed close time in HH:MM format
  isOpen?: boolean; // Current open/closed status
  source: 'json-ld' | 'meta-tag' | 'text-parsing' | 'unknown';
  confidence: 'high' | 'medium' | 'low';
}

export interface OpenClosedStatus {
  isOpen: boolean;
  statusText?: string; // e.g., "Open now", "Closed", "Opens at 11 AM"
  source: string;
}

/**
 * Extract timing information using JSON-LD structured data (most reliable)
 */
export async function extractTimingFromJsonLd(page: Page, debug = false): Promise<TimingInfo | null> {
  try {
    const structuredData = await page.evaluate(() => {
      const scripts = Array.from(document.querySelectorAll('script[type="application/ld+json"]'));
      for (const script of scripts) {
        try {
          const data = JSON.parse(script.textContent || '');
          if (data['@type'] === 'Restaurant' && data.openingHours) {
            return {
              openingHours: data.openingHours,
              name: data.name,
            };
          }
        } catch (e) {
          // Continue to next script
        }
      }
      return null;
    });

    if (!structuredData) {
      if (debug) console.log('   [DEBUG] No JSON-LD structured data found');
      return null;
    }

    if (debug) {
      console.log('   [DEBUG] JSON-LD data found:');
      console.log(`           Restaurant: ${structuredData.name}`);
      console.log(`           Opening Hours: "${structuredData.openingHours}"`);
    }

    // Parse the opening hours string
    const parsed = parseHoursString(structuredData.openingHours);

    if (debug) {
      console.log(`   [DEBUG] Parsed hours: ${parsed.openTime} - ${parsed.closeTime}`);
    }

    return {
      openingHours: structuredData.openingHours,
      openTime: parsed.openTime,
      closeTime: parsed.closeTime,
      source: 'json-ld',
      confidence: 'high',
    };
  } catch (error) {
    if (debug) console.log(`   [DEBUG] Error extracting JSON-LD: ${error}`);
    return null;
  }
}

/**
 * Extract timing from visible page text (fallback method)
 */
export async function extractTimingFromText(page: Page): Promise<TimingInfo | null> {
  try {
    const pageText = await page.textContent('body');
    if (!pageText) {
      return null;
    }

    // Look for common time patterns
    const timePatterns = [
      // Format: "11am – 11pm", "11 AM - 11 PM", "11:00 AM - 11:00 PM"
      /(\d{1,2}(?::\d{2})?\s*(?:am|pm|AM|PM))\s*[-–—]\s*(\d{1,2}(?::\d{2})?\s*(?:am|pm|AM|PM))/,
    ];

    for (const pattern of timePatterns) {
      const match = pageText.match(pattern);
      if (match) {
        const parsed = parseHoursString(match[0]);
        return {
          openingHours: match[0],
          openTime: parsed.openTime,
          closeTime: parsed.closeTime,
          source: 'text-parsing',
          confidence: 'medium',
        };
      }
    }

    return null;
  } catch (error) {
    return null;
  }
}

/**
 * Extract open/closed status from page
 */
export async function extractOpenClosedStatus(page: Page, debug = false): Promise<OpenClosedStatus | null> {
  try {
    const status = await page.evaluate(() => {
      const body = document.body.innerText.toLowerCase();

      // Get a snippet of the body text for debugging
      const snippet = body.substring(0, 500);

      // Check for open now indicators
      if (body.includes('open now') || body.includes('currently open')) {
        return {
          isOpen: true,
          statusText: 'Open now',
          source: 'text-indicator',
          bodySnippet: snippet,
        };
      }

      // Check for closed indicators
      if (body.includes('closed now') || body.includes('currently closed')) {
        return {
          isOpen: false,
          statusText: 'Closed now',
          source: 'text-indicator',
          bodySnippet: snippet,
        };
      }

      // Check for "Opens at" pattern
      const opensAtMatch = body.match(/opens at (\d{1,2}(?::\d{2})?\s*(?:am|pm))/i);
      if (opensAtMatch) {
        return {
          isOpen: false,
          statusText: `Opens at ${opensAtMatch[1]}`,
          source: 'text-indicator',
          bodySnippet: snippet,
        };
      }

      // Check for "Closes at" pattern
      const closesAtMatch = body.match(/closes at (\d{1,2}(?::\d{2})?\s*(?:am|pm))/i);
      if (closesAtMatch) {
        return {
          isOpen: true,
          statusText: `Closes at ${closesAtMatch[1]}`,
          source: 'text-indicator',
          bodySnippet: snippet,
        };
      }

      return {
        isOpen: false,
        statusText: 'Unknown',
        source: 'no-indicator-found',
        bodySnippet: snippet,
      } as any;
    });

    if (debug && status) {
      console.log('   [DEBUG] Status detection:');
      console.log(`           Status Text: "${status.statusText}"`);
      console.log(`           Is Open: ${status.isOpen}`);
      console.log(`           Source: ${status.source}`);
      if ((status as any).bodySnippet) {
        console.log(`           Page snippet: "${(status as any).bodySnippet.substring(0, 200)}..."`);
      }
    }

    return status;
  } catch (error) {
    if (debug) console.log(`   [DEBUG] Error extracting status: ${error}`);
    return null;
  }
}

/**
 * Parse hours string into open and close times
 * Handles formats like:
 * - "11am – 11pm"
 * - "11:00 AM - 11:00 PM"
 * - "11am – 11pm (Today)"
 */
export function parseHoursString(hoursString: string): {
  openTime?: string;
  closeTime?: string;
} {
  // Remove "(Today)" or similar suffixes
  const cleanedHours = hoursString.replace(/\s*\([^)]*\)\s*$/, '').trim();

  // Pattern to match time ranges
  const pattern = /(\d{1,2}(?::\d{2})?\s*(?:am|pm|AM|PM))\s*[-–—]\s*(\d{1,2}(?::\d{2})?\s*(?:am|pm|AM|PM))/i;
  const match = cleanedHours.match(pattern);

  if (!match) {
    return {};
  }

  return {
    openTime: convertTo24Hour(match[1]),
    closeTime: convertTo24Hour(match[2]),
  };
}

/**
 * Convert 12-hour time to 24-hour format (HH:MM)
 */
export function convertTo24Hour(time12h: string): string {
  const cleaned = time12h.trim().toLowerCase();

  // Parse the time components
  const match = cleaned.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)/);
  if (!match) {
    return time12h; // Return original if can't parse
  }

  let hours = parseInt(match[1], 10);
  const minutes = match[2] ? match[2] : '00';
  const period = match[3];

  // Convert to 24-hour format
  if (period === 'pm' && hours !== 12) {
    hours += 12;
  } else if (period === 'am' && hours === 12) {
    hours = 0;
  }

  return `${hours.toString().padStart(2, '0')}:${minutes}`;
}

/**
 * Main extraction function that tries all methods in order of reliability
 */
export async function extractTimingInfo(page: Page, debug = false): Promise<TimingInfo> {
  if (debug) console.log('   [DEBUG] Starting timing extraction...');

  // Try JSON-LD first (most reliable)
  let timing = await extractTimingFromJsonLd(page, debug);
  if (timing) {
    if (debug) console.log('   [DEBUG] ✓ Using JSON-LD data');
    return timing;
  }

  // Try text parsing as fallback
  if (debug) console.log('   [DEBUG] Trying text parsing fallback...');
  timing = await extractTimingFromText(page);
  if (timing) {
    if (debug) console.log('   [DEBUG] ✓ Using text parsing');
    return timing;
  }

  // Return unknown status
  if (debug) console.log('   [DEBUG] ✗ No timing information found');
  return {
    source: 'unknown',
    confidence: 'low',
  };
}

/**
 * Determine if restaurant is currently open based on extracted timing
 */
export function isCurrentlyOpen(openTime: string, closeTime: string, now: Date = new Date()): boolean {
  try {
    const currentHours = now.getHours();
    const currentMinutes = now.getMinutes();
    const currentTimeInMinutes = currentHours * 60 + currentMinutes;

    // Parse open time
    const [openHours, openMinutes] = openTime.split(':').map(Number);
    const openTimeInMinutes = openHours * 60 + openMinutes;

    // Parse close time
    const [closeHours, closeMinutes] = closeTime.split(':').map(Number);
    let closeTimeInMinutes = closeHours * 60 + closeMinutes;

    // Handle cases where close time is past midnight (e.g., 11 PM - 2 AM)
    if (closeTimeInMinutes <= openTimeInMinutes) {
      closeTimeInMinutes += 24 * 60; // Add 24 hours

      // Adjust current time if it's early morning
      if (currentTimeInMinutes < openTimeInMinutes) {
        return currentTimeInMinutes <= (closeTimeInMinutes - 24 * 60);
      }
    }

    return currentTimeInMinutes >= openTimeInMinutes && currentTimeInMinutes < closeTimeInMinutes;
  } catch (error) {
    return false;
  }
}
