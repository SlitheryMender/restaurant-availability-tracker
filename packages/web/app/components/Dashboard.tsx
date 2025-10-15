/**
 * Main dashboard component
 */

'use client';

import { useEffect, useState } from 'react';
import { RestaurantWithAvailability } from '@tracker/shared';
import { RestaurantCard } from './RestaurantCard';
import { StatsCard } from './StatsCard';

interface DashboardData {
  restaurants: RestaurantWithAvailability[];
  stats: {
    totalRestaurants: number;
    totalSnapshots: number;
    recentMismatches: number;
    lastUpdate: string | null;
  };
  timestamp: string;
}

export function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);

  const fetchData = async () => {
    try {
      const response = await fetch('/api/restaurants');
      if (!response.ok) {
        throw new Error('Failed to fetch data');
      }
      const result = await response.json();
      setData(result);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();

    if (autoRefresh) {
      const interval = setInterval(fetchData, 30000); // Refresh every 30 seconds
      return () => clearInterval(interval);
    }
  }, [autoRefresh]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="text-red-500 text-4xl mb-4">⚠</div>
          <p className="text-gray-900 font-semibold mb-2">Error loading data</p>
          <p className="text-gray-600 mb-4">{error}</p>
          <button
            onClick={() => {
              setLoading(true);
              fetchData();
            }}
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!data) {
    return null;
  }

  const mismatches = data.restaurants.filter(
    (r) => r.latestSnapshot?.hasMismatch
  );

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                Restaurant Availability Tracker
              </h1>
              <p className="text-sm text-gray-600 mt-1">
                Real-time monitoring of restaurant availability status
              </p>
            </div>
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={autoRefresh}
                  onChange={(e) => setAutoRefresh(e.target.checked)}
                  className="rounded"
                />
                <span className="text-gray-700">Auto-refresh</span>
              </label>
              <button
                onClick={fetchData}
                className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 text-sm font-medium"
              >
                Refresh Now
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Statistics */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <StatsCard
            label="Total Restaurants"
            value={data.stats.totalRestaurants}
            description="Tracked locations"
          />
          <StatsCard
            label="Total Checks"
            value={data.stats.totalSnapshots}
            description="Availability snapshots"
          />
          <StatsCard
            label="Mismatches (24h)"
            value={data.stats.recentMismatches}
            description="Expected vs Actual differences"
            highlight={data.stats.recentMismatches > 0}
          />
          <StatsCard
            label="Last Update"
            value={
              data.stats.lastUpdate
                ? new Date(data.stats.lastUpdate).toLocaleTimeString()
                : 'N/A'
            }
            description="Latest pipeline run"
          />
        </div>

        {/* Mismatches Alert */}
        {mismatches.length > 0 && (
          <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 mb-8">
            <div className="flex">
              <div className="flex-shrink-0">
                <svg
                  className="h-5 w-5 text-yellow-400"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path
                    fillRule="evenodd"
                    d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
                    clipRule="evenodd"
                  />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-sm text-yellow-700">
                  <span className="font-medium">{mismatches.length}</span>{' '}
                  {mismatches.length === 1 ? 'restaurant has' : 'restaurants have'}{' '}
                  availability mismatches. These locations may need attention.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Restaurant Cards */}
        <div>
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            Monitored Locations
          </h2>
          {data.restaurants.length > 0 ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {data.restaurants.map((restaurant) => (
                <RestaurantCard key={restaurant.id} restaurant={restaurant} />
              ))}
            </div>
          ) : (
            <div className="text-center py-12 bg-white rounded-lg border border-gray-200">
              <p className="text-gray-500">
                No restaurants found. Run the pipeline to start collecting data.
              </p>
              <p className="text-sm text-gray-400 mt-2">
                Command: <code className="bg-gray-100 px-2 py-1 rounded">npm run pipeline:run</code>
              </p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
