/**
 * API route for fetching restaurant data
 */

import { NextResponse } from 'next/server';
import { DatabaseClient } from '@tracker/pipeline';
import path from 'path';

// Get database path from environment or default
// Default path is relative to the workspace root
const DB_PATH = process.env.DB_PATH || path.join(process.cwd(), '../pipeline/data/tracker.db');

export async function GET() {
  try {
    const db = new DatabaseClient(DB_PATH);

    // Fetch all restaurants with their latest availability
    const restaurants = db.getRestaurantsWithLatestAvailability();

    // Get statistics
    const stats = db.getStats();

    db.close();

    return NextResponse.json({
      restaurants,
      stats,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Error fetching restaurant data:', error);
    return NextResponse.json(
      { error: 'Failed to fetch restaurant data' },
      { status: 500 }
    );
  }
}

export const dynamic = 'force-dynamic';
