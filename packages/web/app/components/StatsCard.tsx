/**
 * Statistics card component
 */

interface StatsCardProps {
  label: string;
  value: string | number;
  description?: string;
  highlight?: boolean;
}

export function StatsCard({ label, value, description, highlight }: StatsCardProps) {
  return (
    <div
      className={`rounded-lg p-6 ${
        highlight
          ? 'bg-yellow-50 border-2 border-yellow-400'
          : 'bg-white border border-gray-200'
      }`}
    >
      <p className="text-sm font-medium text-gray-600 mb-1">{label}</p>
      <p
        className={`text-3xl font-bold ${
          highlight ? 'text-yellow-900' : 'text-gray-900'
        }`}
      >
        {value}
      </p>
      {description && (
        <p className="text-xs text-gray-500 mt-2">{description}</p>
      )}
    </div>
  );
}
