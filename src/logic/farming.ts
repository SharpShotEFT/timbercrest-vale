/**
 * Farming logic: tilling, planting, watering, growth ticks, harvest and the
 * watering-can radius. Pure; the world layer mirrors tiles into 3D meshes.
 */

import {
  CROPS,
  TIER_ORDER,
  countItem,
  cropFromSeed,
  removeItems,
  seedId,
  type CropId,
  type Inventory,
  type ToolTier,
} from './data';

export const FARM_COLS = 6;
export const FARM_ROWS = 6;

export type TileState = 'untilled' | 'tilled' | 'planted';

export type CropStage = 'sprout' | 'leafy' | 'ripe';

export interface FarmTile {
  state: TileState;
  crop: CropId | null;
  /** Watered day ticks accumulated for the current crop. */
  growth: number;
  watered: boolean;
}

export function emptyTile(): FarmTile {
  return { state: 'untilled', crop: null, growth: 0, watered: false };
}

export function emptyFarm(): FarmTile[] {
  return Array.from({ length: FARM_COLS * FARM_ROWS }, emptyTile);
}

/** Tills an untilled tile; anything else is a no-op returning null. */
export function tillTile(tile: FarmTile): FarmTile | null {
  if (tile.state !== 'untilled') return null;
  return { state: 'tilled', crop: null, growth: 0, watered: false };
}

/** Plants a seed from the inventory. Returns null when the tile or seed is unusable. */
export function plantSeed(tile: FarmTile, seed: CropId, inventory: Inventory): { tile: FarmTile; inventory: Inventory } | null {
  if (tile.state !== 'tilled') return null;
  const id = seedId(seed);
  if (countItem(inventory, id) < 1) return null;
  const inventoryAfter = removeItems(inventory, { [id]: 1 });
  if (!inventoryAfter) return null;
  return { tile: { state: 'planted', crop: seed, growth: 0, watered: false }, inventory: inventoryAfter };
}

/** Waters a tilled or planted tile; untilled soil is a no-op. */
export function waterTile(tile: FarmTile): FarmTile {
  if (tile.state === 'untilled') return tile;
  return { ...tile, watered: true };
}

/** Chebyshev radius watered by a can tier: wood 0 (one tile), copper 1, iron 2, crystal 3. */
export function wateringRadiusFor(canTier: ToolTier): number {
  return TIER_ORDER[canTier];
}

/**
 * Waters every tillable tile within the can radius of (x, y) on the farm grid.
 * Tiles outside the grid or untilled stay untouched.
 */
export function waterArea(
  tiles: readonly FarmTile[],
  x: number,
  y: number,
  canTier: ToolTier,
  cols = FARM_COLS,
  rows = FARM_ROWS,
): FarmTile[] {
  const radius = wateringRadiusFor(canTier);
  return tiles.map((tile, index) => {
    const tx = index % cols;
    const ty = Math.floor(index / cols);
    if (tx >= cols || ty >= rows) return tile;
    if (Math.max(Math.abs(tx - x), Math.abs(ty - y)) > radius) return tile;
    return waterTile(tile);
  });
}

/** Stage shown by a planted tile, or null for an empty tile. */
export function stageOf(tile: FarmTile): CropStage | null {
  if (tile.state !== 'planted' || !tile.crop) return null;
  const def = CROPS[tile.crop];
  const progress = tile.growth / def.growthDays;
  if (progress >= 1) return 'ripe';
  if (progress >= 1 / 3) return 'leafy';
  return 'sprout';
}

export function isRipe(tile: FarmTile): boolean {
  return stageOf(tile) === 'ripe';
}

/**
 * One day tick: watered crops grow by one day and lose their watered flag;
 * unwatered crops do not grow. Tilled soil dries out as well.
 */
export function dayTick(tiles: readonly FarmTile[]): FarmTile[] {
  return tiles.map((tile) => {
    if (tile.state === 'planted') {
      const growth = tile.watered ? tile.growth + 1 : tile.growth;
      return { ...tile, growth, watered: false };
    }
    return { ...tile, watered: false };
  });
}

export interface HarvestResult {
  crop: CropId;
  tile: FarmTile;
}

/** Harvests a ripe crop; the soil returns to an empty tilled tile. */
export function harvest(tile: FarmTile): HarvestResult | null {
  if (!isRipe(tile) || !tile.crop) return null;
  return { crop: tile.crop, tile: { state: 'tilled', crop: null, growth: 0, watered: false } };
}

/** Rest at the campfire/cottage: advances every crop by one growth cycle. */
export function restGrowthTick(tiles: readonly FarmTile[]): FarmTile[] {
  return tiles.map((tile) => {
    if (tile.state !== 'planted') return tile;
    return { ...tile, growth: tile.growth + 1 };
  });
}

/** The crop harvested from a seed id, for hotbar and shop display. */
export function cropOfSeed(seed: string): CropId | null {
  const crop = cropFromSeed(seed as `${CropId}Seed`);
  return crop in CROPS ? crop : null;
}
