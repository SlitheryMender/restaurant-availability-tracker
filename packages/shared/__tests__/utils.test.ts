/**
 * Unit tests for shared utilities
 */

import {
  isCurrentlyExpectedOpen,
  convertTo24Hour,
  getTimeAgo,
  generateExecutionId,
} from '../src/utils';

describe('isCurrentlyExpectedOpen', () => {
  it('should return true when current time is within operating hours', () => {
    const testTime = new Date('2024-01-01T14:30:00'); // 2:30 PM
    expect(isCurrentlyExpectedOpen('09:00', '17:00', testTime)).toBe(true);
  });

  it('should return false when current time is before opening', () => {
    const testTime = new Date('2024-01-01T08:30:00'); // 8:30 AM
    expect(isCurrentlyExpectedOpen('09:00', '17:00', testTime)).toBe(false);
  });

  it('should return false when current time is after closing', () => {
    const testTime = new Date('2024-01-01T18:30:00'); // 6:30 PM
    expect(isCurrentlyExpectedOpen('09:00', '17:00', testTime)).toBe(false);
  });

  it('should handle overnight hours correctly', () => {
    const testTime = new Date('2024-01-01T01:00:00'); // 1:00 AM
    expect(isCurrentlyExpectedOpen('22:00', '02:00', testTime)).toBe(true);
  });

  it('should return false for overnight hours outside range', () => {
    const testTime = new Date('2024-01-01T03:00:00'); // 3:00 AM
    expect(isCurrentlyExpectedOpen('22:00', '02:00', testTime)).toBe(false);
  });
});

describe('convertTo24Hour', () => {
  it('should convert AM times correctly', () => {
    expect(convertTo24Hour('9:30 AM')).toBe('09:30');
    expect(convertTo24Hour('11:45 AM')).toBe('11:45');
  });

  it('should convert PM times correctly', () => {
    expect(convertTo24Hour('1:30 PM')).toBe('13:30');
    expect(convertTo24Hour('9:00 PM')).toBe('21:00');
  });

  it('should handle 12 AM (midnight) correctly', () => {
    expect(convertTo24Hour('12:00 AM')).toBe('00:00');
  });

  it('should handle 12 PM (noon) correctly', () => {
    expect(convertTo24Hour('12:00 PM')).toBe('12:00');
  });

  it('should throw error for invalid format', () => {
    expect(() => convertTo24Hour('invalid')).toThrow('Invalid time format');
  });
});

describe('getTimeAgo', () => {
  it('should return seconds for recent times', () => {
    const now = new Date();
    const past = new Date(now.getTime() - 30000); // 30 seconds ago
    expect(getTimeAgo(past)).toMatch(/30s ago/);
  });

  it('should return minutes for times within an hour', () => {
    const now = new Date();
    const past = new Date(now.getTime() - 300000); // 5 minutes ago
    expect(getTimeAgo(past)).toMatch(/5m ago/);
  });

  it('should return hours for times within a day', () => {
    const now = new Date();
    const past = new Date(now.getTime() - 7200000); // 2 hours ago
    expect(getTimeAgo(past)).toMatch(/2h ago/);
  });

  it('should return days for older times', () => {
    const now = new Date();
    const past = new Date(now.getTime() - 172800000); // 2 days ago
    expect(getTimeAgo(past)).toMatch(/2d ago/);
  });
});

describe('generateExecutionId', () => {
  it('should generate unique IDs', () => {
    const id1 = generateExecutionId();
    const id2 = generateExecutionId();
    expect(id1).not.toBe(id2);
  });

  it('should start with exec_ prefix', () => {
    const id = generateExecutionId();
    expect(id).toMatch(/^exec_/);
  });

  it('should contain timestamp and random string', () => {
    const id = generateExecutionId();
    const parts = id.split('_');
    expect(parts).toHaveLength(3);
    expect(parts[0]).toBe('exec');
    expect(parts[1]).toMatch(/^\d+$/); // timestamp
    expect(parts[2]).toMatch(/^[a-z0-9]+$/); // random string
  });
});
