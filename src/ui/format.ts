/**
 * Pure display helpers for the HUD, prompt pill and shop stat bars. Kept
 * DOM-free so vitest can cover them.
 */

export interface PromptParts {
  key: string | null;
  label: string;
}

/**
 * Splits a prompt like "E Harvest Turnip" into its keyboard chip and words.
 * A prompt without a leading key ("Click to place Fence") keeps the whole text.
 */
export function parsePrompt(text: string): PromptParts {
  const match = /^([A-Z])\s+(.+)$/.exec(text.trim());
  if (!match || !match[1] || !match[2]) return { key: null, label: text.trim() };
  return { key: match[1], label: match[2] };
}

/** "08:30" from minutes since midnight, wrapping at 24 hours. */
export function formatClock(minutes: number): string {
  const wrapped = ((Math.floor(minutes) % 1440) + 1440) % 1440;
  const hours = Math.floor(wrapped / 60);
  const mins = wrapped % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

/** Night runs from 19:00 to 06:00, when the badge shows a moon. */
export function isNight(minutes: number): boolean {
  const wrapped = ((Math.floor(minutes) % 1440) + 1440) % 1440;
  return wrapped >= 19 * 60 || wrapped < 6 * 60;
}

export function formatDay(day: number): string {
  return `Day ${Math.max(1, Math.floor(day))}`;
}

/**
 * Bar geometry for a before/after stat row: the grey bar shows the current
 * value and the green overlay the gained part, both against the larger value.
 */
export function statBar(before: number, after: number): { beforePct: number; afterPct: number } {
  const max = Math.max(before, after, 0.0001);
  return {
    beforePct: (Math.max(0, before) / max) * 100,
    afterPct: (Math.max(0, after) / max) * 100,
  };
}

/** "+40%" for a gain, "-10%" for a loss, "no change" when equal. */
export function formatDelta(before: number, after: number): string {
  if (after === before) return 'no change';
  if (before === 0) return after > 0 ? '+100%' : 'no change';
  const diff = after - before;
  const pct = Math.sign(diff) * Math.round((Math.abs(diff) / before) * 100);
  return `${pct > 0 ? '+' : ''}${pct}%`;
}

/** Gold with a thin separator for large counts. */
export function formatGold(gold: number): string {
  return Math.max(0, Math.floor(gold)).toLocaleString('en-US');
}

/** A short "x3" count label, or nothing for empty stacks. */
export function formatCount(count: number | undefined): string {
  const value = count ?? 0;
  return value > 0 ? `x${value}` : '';
}
