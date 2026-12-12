/**
 * Homestead building logic: grid placement, footprint collision, resource
 * costs, removal refunds and the cottage upgrade path. Pure.
 */

import {
  BUILDINGS,
  COTTAGE_UPGRADE_COSTS,
  ITEM_NAMES,
  canAfford,
  costEntries,
  payCost,
  type BuildingId,
  type CottageTier,
  type Cost,
  type Wallet,
} from './data';

export interface BuildGrid {
  cols: number;
  rows: number;
}

/** The homestead build area (matches the 10x8 grid in the world layout). */
export const HOMESTEAD_GRID: BuildGrid = { cols: 10, rows: 8 };

export type Rotation = 0 | 1 | 2 | 3;

export interface PlacedBuilding {
  id: string;
  type: BuildingId;
  /** Origin cell (top-left corner of the footprint). */
  x: number;
  y: number;
  rotation: Rotation;
}

export interface Footprint {
  w: number;
  h: number;
}

/** Rotation by 90 degrees swaps width and height. */
export function footprintOf(type: BuildingId, rotation: Rotation): Footprint {
  const base = BUILDINGS[type].footprint;
  return rotation % 2 === 0 ? { ...base } : { w: base.h, h: base.w };
}

export function cellsOf(type: BuildingId, x: number, y: number, rotation: Rotation): Array<{ x: number; y: number }> {
  const { w, h } = footprintOf(type, rotation);
  const cells: Array<{ x: number; y: number }> = [];
  for (let dy = 0; dy < h; dy += 1) {
    for (let dx = 0; dx < w; dx += 1) cells.push({ x: x + dx, y: y + dy });
  }
  return cells;
}

export type PlacementReason = 'out-of-bounds' | 'overlap' | 'unique' | 'unaffordable' | 'unknown';

export type PlacementCheck = { ok: true } | { ok: false; reason: PlacementReason; message: string };

function inBounds(cells: Array<{ x: number; y: number }>, grid: BuildGrid): boolean {
  return cells.every((cell) => cell.x >= 0 && cell.y >= 0 && cell.x < grid.cols && cell.y < grid.rows);
}

/** Checks bounds and overlap only; costs are checked by the caller. */
export function canPlace(
  placed: readonly PlacedBuilding[],
  type: BuildingId,
  x: number,
  y: number,
  rotation: Rotation,
  grid: BuildGrid = HOMESTEAD_GRID,
): PlacementCheck {
  const cells = cellsOf(type, x, y, rotation);
  if (!inBounds(cells, grid)) return { ok: false, reason: 'out-of-bounds', message: 'That spot is outside the homestead build area' };
  const occupied = new Set<string>();
  for (const building of placed) {
    for (const cell of cellsOf(building.type, building.x, building.y, building.rotation)) occupied.add(`${cell.x},${cell.y}`);
  }
  for (const cell of cells) {
    if (occupied.has(`${cell.x},${cell.y}`)) return { ok: false, reason: 'overlap', message: 'Something already stands there' };
  }
  return { ok: true };
}

export interface PlaceResult {
  ok: boolean;
  reason?: PlacementReason;
  message?: string;
  buildings?: PlacedBuilding[];
  wallet?: Wallet;
}

let nextBuildingId = 0;

/** Test hook: resets the id counter so ids are predictable. */
export function resetBuildingIds(): void {
  nextBuildingId = 0;
}

function makeId(placed: readonly PlacedBuilding[]): string {
  let id: string;
  do {
    nextBuildingId += 1;
    id = `b${nextBuildingId}`;
  } while (placed.some((building) => building.id === id));
  return id;
}

/** Checks placement and cost, then deducts and returns the new building list. */
export function placeBuilding(
  placed: readonly PlacedBuilding[],
  type: BuildingId,
  x: number,
  y: number,
  rotation: Rotation,
  wallet: Wallet,
  grid: BuildGrid = HOMESTEAD_GRID,
): PlaceResult {
  const def = BUILDINGS[type];
  if (def.unique) return { ok: false, reason: 'unique', message: `${def.name} is upgraded, not placed` };
  const check = canPlace(placed, type, x, y, rotation, grid);
  if (!check.ok) return { ok: false, reason: check.reason, message: check.message };
  if (!canAfford(def.cost, wallet.gold, wallet.inventory)) {
    return { ok: false, reason: 'unaffordable', message: `You need ${describeCost(def.cost)}` };
  }
  const paid = payCost(def.cost, wallet);
  if (!paid.ok) return { ok: false, reason: 'unaffordable', message: paid.reason };
  const building: PlacedBuilding = { id: makeId(placed), type, x, y, rotation };
  return { ok: true, buildings: [...placed, building], wallet: paid.wallet };
}

/** Half of a building's item cost comes back; gold is never refunded. */
export function refundFor(type: BuildingId): Cost {
  const items: Cost['items'] = {};
  for (const [item, count] of costEntries(BUILDINGS[type].cost)) {
    const refund = Math.floor(count / 2);
    if (refund > 0) items[item] = refund;
  }
  return { gold: 0, items };
}

export interface RemoveResult {
  buildings: PlacedBuilding[];
  wallet: Wallet;
}

/** Removes a placed building and returns the refunded materials. */
export function removeBuilding(placed: readonly PlacedBuilding[], id: string, wallet: Wallet): RemoveResult | null {
  const target = placed.find((building) => building.id === id);
  if (!target) return null;
  const refund = refundFor(target.type);
  const inventory = { ...wallet.inventory };
  for (const [item, count] of costEntries(refund)) inventory[item] = (inventory[item] ?? 0) + count;
  return {
    buildings: placed.filter((building) => building.id !== id),
    wallet: { gold: wallet.gold + refund.gold, inventory },
  };
}

/** Cost of the next cottage tier, or null at tier 3. */
export function cottageUpgradeCost(tier: CottageTier): Cost | null {
  if (tier === 1) return COTTAGE_UPGRADE_COSTS[2];
  if (tier === 2) return COTTAGE_UPGRADE_COSTS[3];
  return null;
}

export interface CottageUpgradeResult {
  ok: boolean;
  message?: string;
  tier?: CottageTier;
  wallet?: Wallet;
}

export function upgradeCottage(tier: CottageTier, wallet: Wallet): CottageUpgradeResult {
  const cost = cottageUpgradeCost(tier);
  if (!cost) return { ok: false, message: 'Your cottage is already the manor' };
  if (!canAfford(cost, wallet.gold, wallet.inventory)) return { ok: false, message: `You need ${describeCost(cost)}` };
  const paid = payCost(cost, wallet);
  if (!paid.ok) return { ok: false, message: paid.reason };
  return { ok: true, tier: (tier + 1) as CottageTier, wallet: paid.wallet };
}

export function describeCost(cost: Cost): string {
  const parts: string[] = [];
  if (cost.gold > 0) parts.push(`${cost.gold} gold`);
  for (const [item, count] of costEntries(cost)) parts.push(`${count} ${ITEM_NAMES[item] ?? item}`);
  return parts.length > 0 ? parts.join(', ') : 'free';
}
