/**
 * Restaurant card component displaying availability status
 */

import { RestaurantWithAvailability, getTimeAgo } from '@tracker/shared';

interface RestaurantCardProps {
  restaurant: RestaurantWithAvailability;
}

export function RestaurantCard({ restaurant }: RestaurantCardProps) {
  const snapshot = restaurant.latestSnapshot;

  // Determine status colors and labels
  const getStatusColor = (isAvailable: boolean) => {
    return isAvailable
      ? 'bg-green-100 text-green-800 border-green-300'
      : 'bg-red-100 text-red-800 border-red-300';
  };

  const getStatusLabel = (isAvailable: boolean) => {
    return isAvailable ? 'Open' : 'Closed';
  };

  const hasMismatch = snapshot?.hasMismatch ?? false;
  const lastChecked = snapshot?.timestamp
    ? getTimeAgo(snapshot.timestamp)
    : 'Never';

  return (
    <div
      className={`border-2 rounded-lg p-6 transition-all hover:shadow-lg ${
        hasMismatch
          ? 'border-yellow-400 bg-yellow-50'
          : 'border-gray-200 bg-white'
      }`}
    >
      {/* Header */}
      <div className="flex justify-between items-start mb-4">
        <div>
          <h3 className="text-xl font-bold text-gray-900">{restaurant.name}</h3>
          <p className="text-sm text-gray-600 mt-1">
            {restaurant.address}, {restaurant.city}, {restaurant.state} {restaurant.zipCode}
          </p>
        </div>
        {hasMismatch && (
          <span className="px-3 py-1 text-xs font-semibold bg-yellow-400 text-yellow-900 rounded-full">
            MISMATCH
          </span>
        )}
      </div>

      {/* Status Information */}
      {snapshot ? (
        <div className="space-y-3">
          {/* Expected vs Actual Status */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs font-medium text-gray-500 mb-1">
                Expected Status
              </p>
              <span
                className={`inline-block px-3 py-1 text-sm font-semibold rounded border ${getStatusColor(
                  snapshot.isExpectedAvailable
                )}`}
              >
                {getStatusLabel(snapshot.isExpectedAvailable)}
              </span>
            </div>
            <div>
              <p className="text-xs font-medium text-gray-500 mb-1">
                Actual Status
              </p>
              <span
                className={`inline-block px-3 py-1 text-sm font-semibold rounded border ${getStatusColor(
                  snapshot.isActuallyAvailable
                )}`}
              >
                {getStatusLabel(snapshot.isActuallyAvailable)}
              </span>
            </div>
          </div>

          {/* Hours Information */}
          {snapshot.expectedOpenTime && snapshot.expectedCloseTime && (
            <div className="pt-3 border-t border-gray-200">
              <p className="text-xs font-medium text-gray-500 mb-1">
                Today's Hours
              </p>
              <p className="text-sm text-gray-700">
                {snapshot.expectedOpenTime} - {snapshot.expectedCloseTime}
              </p>
            </div>
          )}

          {/* Metadata */}
          <div className="pt-3 border-t border-gray-200 flex justify-between items-center">
            <p className="text-xs text-gray-500">
              Last checked: {lastChecked}
            </p>
            <a
              href={restaurant.platformUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-medium text-blue-600 hover:text-blue-800"
            >
              View on DoorDash →
            </a>
          </div>
        </div>
      ) : (
        <div className="text-center py-4">
          <p className="text-sm text-gray-500">No data available</p>
        </div>
      )}
    </div>
  );
}
