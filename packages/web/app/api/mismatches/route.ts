/**
 * API route for fetching recent mismatches
 */

import { NextResponse } from 'next/server';
import { DatabaseClient } from '@tracker/pipeline';
import path from 'path';

const DB_PATH = process.env.DB_PATH || path.join(process.cwd(), '../../data/tracker.db');

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const hours = parseInt(searchParams.get('hours') || '24', 10);

    const db = new DatabaseClient(DB_PATH);
    const mismatches = db.getRecentMismatches(hours);
    db.close();

    return NextResponse.json({
      mismatches,
      hours,
      count: mismatches.length,
    });
  } catch (error) {
    console.error('Error fetching mismatches:', error);
    return NextResponse.json(
      { error: 'Failed to fetch mismatches' },
      { status: 500 }
    );
  }
}

export const dynamic = 'force-dynamic';
