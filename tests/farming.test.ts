import { describe, expect, it } from 'vitest';
import { CROPS } from '../src/logic/data';
import {
  FARM_COLS,
  FARM_ROWS,
  dayTick,
  emptyFarm,
  emptyTile,
  harvest,
  isRipe,
  plantSeed,
  restGrowthTick,
  stageOf,
  tillTile,
  waterArea,
  waterTile,
  wateringRadiusFor,
} from '../src/logic/farming';

describe('tilling and planting', () => {
  it('tills only untilled soil', () => {
    const tilled = tillTile(emptyTile());
    expect(tilled).toEqual({ state: 'tilled', crop: null, growth: 0, watered: false });
    expect(tillTile(tilled!)).toBeNull();
  });

  it('plants a seed from the inventory onto tilled soil', () => {
    const tile = tillTile(emptyTile())!;
    const result = plantSeed(tile, 'turnip', { turnipSeed: 2 });
    expect(result).not.toBeNull();
    expect(result!.tile).toEqual({ state: 'planted', crop: 'turnip', growth: 0, watered: false });
    expect(result!.inventory).toEqual({ turnipSeed: 1 });
  });

  it('refuses to plant without a seed or without tilled soil', () => {
    const tile = tillTile(emptyTile())!;
    expect(plantSeed(tile, 'turnip', {})).toBeNull();
    expect(plantSeed(emptyTile(), 'turnip', { turnipSeed: 1 })).toBeNull();
  });
});

describe('watering', () => {
  it('waters tilled and planted tiles but not untilled soil', () => {
    const untilled = emptyTile();
    expect(waterTile(untilled)).toBe(untilled);
    const tilled = tillTile(untilled)!;
    expect(waterTile(tilled).watered).toBe(true);
  });

  it('scales the watering radius with the can tier', () => {
    expect(wateringRadiusFor('wood')).toBe(0);
    expect(wateringRadiusFor('copper')).toBe(1);
    expect(wateringRadiusFor('iron')).toBe(2);
    expect(wateringRadiusFor('crystal')).toBe(3);
  });

  it('waters a square area and nothing outside it', () => {
    const tiles = emptyFarm().map((tile) => tillTile(tile)!);
    const watered = waterArea(tiles, 2, 2, 'copper');
    const count = watered.filter((tile) => tile.watered).length;
    expect(count).toBe(9);
    expect(watered[2 + 2 * FARM_COLS]!.watered).toBe(true);
    expect(watered[0]!.watered).toBe(false);
  });

  it('waters a single tile with the wooden can', () => {
    const tiles = emptyFarm().map((tile) => tillTile(tile)!);
    expect(waterArea(tiles, 3, 3, 'wood').filter((tile) => tile.watered).length).toBe(1);
  });
});

describe('growth', () => {
  const planted = (crop: keyof typeof CROPS, growth: number, watered = false) => ({
    state: 'planted' as const,
    crop,
    growth,
    watered,
  });

  it('moves through sprout, leafy and ripe stages', () => {
    const days = CROPS.turnip.growthDays;
    expect(stageOf(planted('turnip', 0))).toBe('sprout');
    expect(stageOf(planted('turnip', Math.ceil(days / 3)))).toBe('leafy');
    expect(stageOf(planted('turnip', days))).toBe('ripe');
    expect(stageOf(emptyTile())).toBeNull();
  });

  it('advances only watered crops on a day tick and dries the soil', () => {
    const tiles = [planted('turnip', 0, true), planted('wheat', 0, false)];
    const after = dayTick(tiles);
    expect(after[0]).toEqual({ state: 'planted', crop: 'turnip', growth: 1, watered: false });
    expect(after[1]).toEqual({ state: 'planted', crop: 'wheat', growth: 0, watered: false });
  });

  it('dries tilled soil too', () => {
    const tiles = [{ state: 'tilled' as const, crop: null, growth: 0, watered: true }];
    expect(dayTick(tiles)[0]!.watered).toBe(false);
  });

  it('rest advances every crop one cycle regardless of water', () => {
    const tiles = [planted('turnip', 1), planted('pumpkin', 2, false)];
    expect(restGrowthTick(tiles).map((tile) => tile.growth)).toEqual([2, 3]);
  });
});

describe('harvest', () => {
  it('harvests only ripe crops and resets the tile', () => {
    const ripe = { state: 'planted' as const, crop: 'turnip' as const, growth: CROPS.turnip.growthDays, watered: false };
    expect(isRipe(ripe)).toBe(true);
    const result = harvest(ripe);
    expect(result).toEqual({ crop: 'turnip', tile: { state: 'tilled', crop: null, growth: 0, watered: false } });
  });

  it('refuses unripe or empty tiles', () => {
    expect(harvest({ state: 'planted', crop: 'turnip', growth: 0, watered: false })).toBeNull();
    expect(harvest(emptyTile())).toBeNull();
  });
});

describe('farm grid', () => {
  it('is a 6x6 field of untilled tiles', () => {
    const farm = emptyFarm();
    expect(farm).toHaveLength(FARM_COLS * FARM_ROWS);
    expect(farm.every((tile) => tile.state === 'untilled')).toBe(true);
  });
});
