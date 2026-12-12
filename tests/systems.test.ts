import { beforeEach, describe, expect, it } from 'vitest';
import { BUILD_CELL, BUILD_ORIGIN, FARM_ORIGIN, FARM_TILE } from '../src/world/constants';
import { buildCellAt, buildCellCenter, farmTileCenter, farmTileIndexAt, targetFarmTile } from '../src/world/farmMath';
import { Hotbar, SEED_SLOT } from '../src/world/hotbar';
import { placeBuilding, resetBuildingIds, type PlacedBuilding } from '../src/logic/building';
import { FARM_COLS } from '../src/logic/farming';

describe('farm grid math', () => {
  it('maps world positions to farm tiles and rejects soil outside the plot', () => {
    expect(farmTileIndexAt(FARM_ORIGIN.x + 1, FARM_ORIGIN.z + 1)).toBe(0);
    expect(farmTileIndexAt(FARM_ORIGIN.x + FARM_TILE * 2 + 0.5, FARM_ORIGIN.z + 0.5)).toBe(2);
    expect(farmTileIndexAt(FARM_ORIGIN.x + FARM_TILE * FARM_COLS + 0.1, FARM_ORIGIN.z + 0.5)).toBeNull();
    expect(farmTileIndexAt(FARM_ORIGIN.x - 0.5, FARM_ORIGIN.z + 0.5)).toBeNull();
  });

  it('round-trips a tile index through its centre', () => {
    for (const index of [0, 5, 7, 35]) {
      const centre = farmTileCenter(index);
      expect(farmTileIndexAt(centre.x, centre.z)).toBe(index);
    }
  });

  it('targets the tile ahead of the player, falling back to the one underfoot', () => {
    const centre = farmTileCenter(14);
    expect(targetFarmTile(centre.x - 1.6, centre.z, 1, 0)).toBe(14);
    // At the plot edge, facing out still works while standing on a tile.
    const edge = farmTileCenter(0);
    expect(targetFarmTile(edge.x, edge.z, -1, 0)).toBe(0);
    expect(targetFarmTile(0, 0, 1, 0)).toBeNull();
  });
});

describe('build grid math', () => {
  it('maps world positions to build cells and back to footprint centres', () => {
    const cell = buildCellAt(BUILD_ORIGIN.x + BUILD_CELL * 2.5, BUILD_ORIGIN.z + BUILD_CELL * 3.5);
    expect(cell).toEqual({ x: 2, y: 3 });
    const centre = buildCellCenter(2, 3, 2, 1);
    expect(centre.x).toBe(BUILD_ORIGIN.x + 3 * BUILD_CELL);
    expect(centre.z).toBe(BUILD_ORIGIN.z + 3.5 * BUILD_CELL);
  });
});

describe('hotbar seed and food slots', () => {
  it('cycles the seed slot through the seeds the player owns', () => {
    const hotbar = new Hotbar();
    expect(hotbar.seed).toBe('turnip');
    hotbar.cycleSeed(['turnip', 'wheat', 'pumpkin']);
    expect(hotbar.seed).toBe('wheat');
    hotbar.cycleSeed(['turnip', 'wheat', 'pumpkin']);
    expect(hotbar.seed).toBe('pumpkin');
    hotbar.cycleSeed(['turnip', 'wheat', 'pumpkin']);
    expect(hotbar.seed).toBe('turnip');
  });

  it('shows the selected seed in the seed slot label', () => {
    const hotbar = new Hotbar();
    hotbar.select(SEED_SLOT);
    hotbar.setSeed('strawberry');
    expect(hotbar.current.item).toBe('strawberrySeed');
    expect(hotbar.current.label).toBe('Strawberry Seeds');
    expect(hotbar.current.short).toBe('Strawb.');
  });

  it('gives narrow slots short labels while keeping the full name', () => {
    const hotbar = new Hotbar();
    expect(hotbar.select(3).short).toBe('Can');
    expect(hotbar.select(3).label).toBe('Watering Can');
    expect(hotbar.select(5).short).toBe('Berries');
    expect(hotbar.select(5).label).toBe('Wild Berry');
  });

  it('cycles the food slot and keeps a stable entry when nothing is owned', () => {
    const hotbar = new Hotbar();
    expect(hotbar.food).toBe('berry');
    hotbar.cycleFood(['berry', 'turnip']);
    expect(hotbar.food).toBe('turnip');
    expect(hotbar.cycleFood([])).toBe('turnip');
  });
});

describe('building ids after a reload', () => {
  beforeEach(() => {
    resetBuildingIds();
  });

  it('never reuses an id already present in the saved list', () => {
    const saved: PlacedBuilding[] = [{ id: 'b1', type: 'fence', x: 0, y: 0, rotation: 0 }];
    const result = placeBuilding(saved, 'fence', 1, 1, 0, { gold: 0, inventory: { wood: 10 } });
    expect(result.ok).toBe(true);
    expect(result.buildings?.[1]?.id).toBe('b2');
  });
});
