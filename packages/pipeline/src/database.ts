/**
 * Database layer using SQLite
 */

import Database from 'better-sqlite3';
import path from 'path';
import {
  Restaurant,
  AvailabilitySnapshot,
  RestaurantRow,
  AvailabilitySnapshotRow,
  RestaurantWithAvailability,
} from '@tracker/shared';

const DB_PATH = process.env.DB_PATH || path.join(process.cwd(), 'data', 'tracker.db');

export class DatabaseClient {
  private db: Database.Database;

  constructor(dbPath: string = DB_PATH) {
    this.db = new Database(dbPath);
    this.db.pragma('journal_mode = WAL'); // Write-Ahead Logging for better concurrency
    this.initSchema();
  }

  /**
   * Initialize database schema
   */
  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS restaurants (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        address TEXT NOT NULL,
        city TEXT NOT NULL,
        state TEXT NOT NULL,
        zip_code TEXT NOT NULL,
        latitude REAL,
        longitude REAL,
        platform_url TEXT NOT NULL,
        chain TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS availability_snapshots (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        restaurant_id TEXT NOT NULL,
        timestamp TEXT NOT NULL DEFAULT (datetime('now')),
        is_actually_available INTEGER NOT NULL,
        expected_open_time TEXT,
        expected_close_time TEXT,
        is_expected_available INTEGER NOT NULL,
        has_mismatch INTEGER NOT NULL,
        scrape_duration_ms INTEGER NOT NULL,
        error_message TEXT,
        FOREIGN KEY (restaurant_id) REFERENCES restaurants(id)
      );

      CREATE INDEX IF NOT EXISTS idx_snapshots_restaurant_id
        ON availability_snapshots(restaurant_id);

      CREATE INDEX IF NOT EXISTS idx_snapshots_timestamp
        ON availability_snapshots(timestamp DESC);

      CREATE INDEX IF NOT EXISTS idx_snapshots_mismatch
        ON availability_snapshots(has_mismatch) WHERE has_mismatch = 1;
    `);
  }

  /**
   * Insert or update a restaurant
   */
  upsertRestaurant(restaurant: Restaurant): void {
    const stmt = this.db.prepare(`
      INSERT INTO restaurants (
        id, name, address, city, state, zip_code,
        latitude, longitude, platform_url, chain, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        address = excluded.address,
        city = excluded.city,
        state = excluded.state,
        zip_code = excluded.zip_code,
        latitude = excluded.latitude,
        longitude = excluded.longitude,
        platform_url = excluded.platform_url,
        chain = excluded.chain,
        updated_at = datetime('now')
    `);

    stmt.run(
      restaurant.id,
      restaurant.name,
      restaurant.address,
      restaurant.city,
      restaurant.state,
      restaurant.zipCode,
      restaurant.latitude ?? null,
      restaurant.longitude ?? null,
      restaurant.platformUrl,
      restaurant.chain
    );
  }

  /**
   * Insert an availability snapshot
   */
  insertSnapshot(snapshot: AvailabilitySnapshot): number {
    const stmt = this.db.prepare(`
      INSERT INTO availability_snapshots (
        restaurant_id, timestamp, is_actually_available,
        expected_open_time, expected_close_time, is_expected_available,
        has_mismatch, scrape_duration_ms, error_message
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const result = stmt.run(
      snapshot.restaurantId,
      snapshot.timestamp.toISOString(),
      snapshot.isActuallyAvailable ? 1 : 0,
      snapshot.expectedOpenTime ?? null,
      snapshot.expectedCloseTime ?? null,
      snapshot.isExpectedAvailable ? 1 : 0,
      snapshot.hasMismatch ? 1 : 0,
      snapshot.scrapeDurationMs,
      snapshot.errorMessage ?? null
    );

    return result.lastInsertRowid as number;
  }

  /**
   * Get all restaurants
   */
  getAllRestaurants(): Restaurant[] {
    const stmt = this.db.prepare('SELECT * FROM restaurants ORDER BY name');
    const rows = stmt.all() as RestaurantRow[];

    return rows.map(this.mapRestaurantRow);
  }

  /**
   * Get restaurant by ID
   */
  getRestaurantById(id: string): Restaurant | null {
    const stmt = this.db.prepare('SELECT * FROM restaurants WHERE id = ?');
    const row = stmt.get(id) as RestaurantRow | undefined;

    return row ? this.mapRestaurantRow(row) : null;
  }

  /**
   * Get all restaurants with their latest availability snapshot
   */
  getRestaurantsWithLatestAvailability(): RestaurantWithAvailability[] {
    const restaurants = this.getAllRestaurants();

    return restaurants.map((restaurant) => {
      const snapshot = this.getLatestSnapshot(restaurant.id);
      return {
        ...restaurant,
        latestSnapshot: snapshot ?? undefined,
        lastChecked: snapshot?.timestamp,
      };
    });
  }

  /**
   * Get latest snapshot for a restaurant
   */
  getLatestSnapshot(restaurantId: string): AvailabilitySnapshot | null {
    const stmt = this.db.prepare(`
      SELECT * FROM availability_snapshots
      WHERE restaurant_id = ?
      ORDER BY timestamp DESC
      LIMIT 1
    `);
    const row = stmt.get(restaurantId) as AvailabilitySnapshotRow | undefined;

    return row ? this.mapSnapshotRow(row) : null;
  }

  /**
   * Get snapshots for a restaurant within a time range
   */
  getSnapshotsInRange(
    restaurantId: string,
    startTime: Date,
    endTime: Date
  ): AvailabilitySnapshot[] {
    const stmt = this.db.prepare(`
      SELECT * FROM availability_snapshots
      WHERE restaurant_id = ?
        AND timestamp BETWEEN ? AND ?
      ORDER BY timestamp DESC
    `);
    const rows = stmt.all(
      restaurantId,
      startTime.toISOString(),
      endTime.toISOString()
    ) as AvailabilitySnapshotRow[];

    return rows.map(this.mapSnapshotRow);
  }

  /**
   * Get all snapshots with mismatches in the last N hours
   */
  getRecentMismatches(hours: number = 24): AvailabilitySnapshot[] {
    const cutoffTime = new Date(Date.now() - hours * 60 * 60 * 1000);

    const stmt = this.db.prepare(`
      SELECT * FROM availability_snapshots
      WHERE has_mismatch = 1
        AND timestamp >= ?
      ORDER BY timestamp DESC
    `);
    const rows = stmt.all(cutoffTime.toISOString()) as AvailabilitySnapshotRow[];

    return rows.map(this.mapSnapshotRow);
  }

  /**
   * Get statistics for the dashboard
   */
  getStats() {
    const totalRestaurants = this.db
      .prepare('SELECT COUNT(*) as count FROM restaurants')
      .get() as { count: number };

    const totalSnapshots = this.db
      .prepare('SELECT COUNT(*) as count FROM availability_snapshots')
      .get() as { count: number };

    const recentMismatches = this.db
      .prepare(`
        SELECT COUNT(*) as count
        FROM availability_snapshots
        WHERE has_mismatch = 1
          AND timestamp >= datetime('now', '-24 hours')
      `)
      .get() as { count: number };

    const lastUpdate = this.db
      .prepare('SELECT MAX(timestamp) as last_update FROM availability_snapshots')
      .get() as { last_update: string | null };

    return {
      totalRestaurants: totalRestaurants.count,
      totalSnapshots: totalSnapshots.count,
      recentMismatches: recentMismatches.count,
      lastUpdate: lastUpdate.last_update ? new Date(lastUpdate.last_update) : null,
    };
  }

  /**
   * Map database row to Restaurant type
   */
  private mapRestaurantRow(row: RestaurantRow): Restaurant {
    return {
      id: row.id,
      name: row.name,
      address: row.address,
      city: row.city,
      state: row.state,
      zipCode: row.zip_code,
      latitude: row.latitude ?? undefined,
      longitude: row.longitude ?? undefined,
      platformUrl: row.platform_url,
      chain: row.chain,
    };
  }

  /**
   * Map database row to AvailabilitySnapshot type
   */
  private mapSnapshotRow(row: AvailabilitySnapshotRow): AvailabilitySnapshot {
    return {
      id: row.id,
      restaurantId: row.restaurant_id,
      timestamp: new Date(row.timestamp),
      isActuallyAvailable: row.is_actually_available === 1,
      expectedOpenTime: row.expected_open_time ?? undefined,
      expectedCloseTime: row.expected_close_time ?? undefined,
      isExpectedAvailable: row.is_expected_available === 1,
      hasMismatch: row.has_mismatch === 1,
      scrapeDurationMs: row.scrape_duration_ms,
      errorMessage: row.error_message ?? undefined,
    };
  }

  /**
   * Close the database connection
   */
  close(): void {
    this.db.close();
  }
}
