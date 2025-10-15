/**
 * Shared types for the Restaurant Availability Tracker
 */

/**
 * Restaurant information from the delivery platform
 */
export interface Restaurant {
  id: string;
  name: string;
  address: string;
  city: string;
  state: string;
  zipCode: string;
  latitude?: number;
  longitude?: number;
  platformUrl: string;
  chain: string;
}

/**
 * Operating hours for a specific day
 */
export interface DailyHours {
  dayOfWeek: number; // 0-6, where 0 is Sunday
  openTime: string; // HH:MM format
  closeTime: string; // HH:MM format
  isOpen: boolean;
}

/**
 * Availability status captured at a specific point in time
 */
export interface AvailabilitySnapshot {
  id?: number;
  restaurantId: string;
  timestamp: Date;
  isActuallyAvailable: boolean; // Actual status from platform
  expectedOpenTime?: string; // Expected open time for today (HH:MM)
  expectedCloseTime?: string; // Expected close time for today (HH:MM)
  currentDayHours?: DailyHours; // Full hours object for current day
  isExpectedAvailable: boolean; // Calculated expected status
  hasMismatch: boolean; // True if expected != actual
  scrapeDurationMs: number; // Time taken to scrape
  errorMessage?: string; // If scraping failed
}

/**
 * Complete restaurant data with latest availability
 */
export interface RestaurantWithAvailability extends Restaurant {
  latestSnapshot?: AvailabilitySnapshot;
  lastChecked?: Date;
}

/**
 * Database schema for restaurants table
 */
export interface RestaurantRow {
  id: string;
  name: string;
  address: string;
  city: string;
  state: string;
  zip_code: string;
  latitude?: number;
  longitude?: number;
  platform_url: string;
  chain: string;
  created_at: string;
  updated_at: string;
}

/**
 * Database schema for availability_snapshots table
 */
export interface AvailabilitySnapshotRow {
  id: number;
  restaurant_id: string;
  timestamp: string;
  is_actually_available: number; // SQLite uses 0/1 for boolean
  expected_open_time?: string;
  expected_close_time?: string;
  is_expected_available: number;
  has_mismatch: number;
  scrape_duration_ms: number;
  error_message?: string;
}

/**
 * Pipeline execution summary
 */
export interface PipelineResult {
  executionId: string;
  startTime: Date;
  endTime: Date;
  totalRestaurants: number;
  successfulScrapes: number;
  failedScrapes: number;
  mismatches: number;
  snapshots: AvailabilitySnapshot[];
  errors: Array<{ restaurantId: string; error: string }>;
}

/**
 * Configuration for scraping a specific platform
 */
export interface ScraperConfig {
  platform: 'doordash' | 'ubereats' | 'grubhub';
  headless: boolean;
  timeout: number; // milliseconds
  retries: number;
  userAgent?: string;
}

/**
 * Notification payload for mismatch alerts
 */
export interface MismatchAlert {
  restaurantId: string;
  restaurantName: string;
  address: string;
  expectedAvailable: boolean;
  actualAvailable: boolean;
  timestamp: Date;
  platformUrl: string;
}
