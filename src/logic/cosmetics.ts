/**
 * Lina's boutique logic: cosmetic catalogs, buying, unlocking, equipping and
 * color palettes. Equipping something locked is always rejected. Pure.
 */

import {
  COLOR_PALETTES,
  COSMETICS,
  COSMETIC_CATEGORIES,
  defaultCosmetics,
  type ColorSlot,
  type CosmeticCategory,
  type CosmeticState,
  type EquippedCosmetics,
} from './data';

export interface CosmeticResult {
  ok: boolean;
  message?: string;
  cosmetics?: CosmeticState;
}

export function cosmeticsInCategory(category: CosmeticCategory): string[] {
  return Object.values(COSMETICS)
    .filter((def) => def.category === category)
    .map((def) => def.id);
}

export function isUnlocked(state: CosmeticState, id: string): boolean {
  return state.unlocked.includes(id);
}

export function equippedIn(state: CosmeticState, category: CosmeticCategory): string {
  return state.equipped[category];
}

export function isEquipped(state: CosmeticState, id: string): boolean {
  return Object.values(state.equipped).includes(id);
}

/** Buys a cosmetic with gold; already-owned items are rejected. */
export function buyCosmetic(state: CosmeticState, id: string, gold: number): CosmeticResult & { gold?: number } {
  const def = COSMETICS[id];
  if (!def) return { ok: false, message: 'Lina does not stock that' };
  if (isUnlocked(state, id)) return { ok: false, message: 'You already own that' };
  if (gold < def.price) return { ok: false, message: `Need ${def.price - gold} more gold` };
  return {
    ok: true,
    gold: gold - def.price,
    cosmetics: { ...state, unlocked: [...state.unlocked, id] },
  };
}

/** Equips an owned cosmetic; locked items are rejected. */
export function equipCosmetic(state: CosmeticState, category: CosmeticCategory, id: string): CosmeticResult {
  const def = COSMETICS[id];
  if (!def || def.category !== category) return { ok: false, message: 'That does not go there' };
  if (!isUnlocked(state, id)) return { ok: false, message: 'Buy it from Lina first' };
  const equipped: EquippedCosmetics = { ...state.equipped, [category]: id };
  return { ok: true, cosmetics: { ...state, equipped } };
}

export function swatchFor(slot: ColorSlot, id: string) {
  return COLOR_PALETTES[slot].find((swatch) => swatch.id === id) ?? null;
}

/** Buys a color swatch with gold. */
export function buyColor(state: CosmeticState, slot: ColorSlot, id: string, gold: number): CosmeticResult & { gold?: number } {
  const swatch = swatchFor(slot, id);
  if (!swatch) return { ok: false, message: 'No such color' };
  if (isUnlocked(state, id)) return { ok: false, message: 'You already have that color' };
  if (gold < swatch.price) return { ok: false, message: `Need ${swatch.price - gold} more gold` };
  return { ok: true, gold: gold - swatch.price, cosmetics: { ...state, unlocked: [...state.unlocked, id] } };
}

/** Applies an owned color swatch to a slot. */
export function setColor(state: CosmeticState, slot: ColorSlot, id: string): CosmeticResult {
  const swatch = swatchFor(slot, id);
  if (!swatch) return { ok: false, message: 'No such color' };
  if (!isUnlocked(state, id)) return { ok: false, message: 'Buy that color first' };
  return { ok: true, cosmetics: { ...state, colors: { ...state.colors, [slot]: id } } };
}

/** Catalog grouped for the boutique tabs. */
export function catalogByCategory(): Record<CosmeticCategory, string[]> {
  const grouped = { hat: [], outfit: [], back: [] } as Record<CosmeticCategory, string[]>;
  for (const category of COSMETIC_CATEGORIES) grouped[category] = cosmeticsInCategory(category);
  return grouped;
}

export { defaultCosmetics };
