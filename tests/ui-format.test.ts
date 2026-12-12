import { describe, expect, it } from 'vitest';
import { formatClock, formatCount, formatDay, formatDelta, formatGold, isNight, parsePrompt, statBar } from '../src/ui/format';

describe('prompt pill formatting', () => {
  it('splits a key chip from its words', () => {
    expect(parsePrompt('E Harvest Turnip')).toEqual({ key: 'E', label: 'Harvest Turnip' });
    expect(parsePrompt('B Build')).toEqual({ key: 'B', label: 'Build' });
  });

  it('keeps prompts without a leading key whole', () => {
    expect(parsePrompt('Click to place Fence - R rotate - B exit')).toEqual({
      key: null,
      label: 'Click to place Fence - R rotate - B exit',
    });
    expect(parsePrompt('  ')).toEqual({ key: null, label: '' });
  });
});

describe('clock formatting', () => {
  it('formats minutes since midnight', () => {
    expect(formatClock(8 * 60 + 30)).toBe('08:30');
    expect(formatClock(0)).toBe('00:00');
    expect(formatClock(23 * 60 + 59)).toBe('23:59');
  });

  it('wraps past a day and before midnight', () => {
    expect(formatClock(1440)).toBe('00:00');
    expect(formatClock(-30)).toBe('23:30');
    expect(formatDay(0)).toBe('Day 1');
  });

  it('knows when it is night', () => {
    expect(isNight(12 * 60)).toBe(false);
    expect(isNight(20 * 60)).toBe(true);
    expect(isNight(2 * 60)).toBe(true);
    expect(isNight(6 * 60)).toBe(false);
  });
});

describe('stat bars', () => {
  it('scales before and after against the larger value', () => {
    expect(statBar(10, 20)).toEqual({ beforePct: 50, afterPct: 100 });
    expect(statBar(5, 5)).toEqual({ beforePct: 100, afterPct: 100 });
    expect(statBar(0, 8)).toEqual({ beforePct: 0, afterPct: 100 });
  });

  it('formats percentage deltas', () => {
    expect(formatDelta(10, 16)).toBe('+60%');
    expect(formatDelta(16, 10)).toBe('-38%');
    expect(formatDelta(3, 3)).toBe('no change');
    expect(formatDelta(0, 5)).toBe('+100%');
    expect(formatDelta(0, 0)).toBe('no change');
  });

  it('formats gold and counts', () => {
    expect(formatGold(1234)).toBe('1,234');
    expect(formatGold(-5)).toBe('0');
    expect(formatCount(3)).toBe('x3');
    expect(formatCount(undefined)).toBe('');
  });
});
