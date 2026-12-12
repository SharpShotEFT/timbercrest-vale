import { beforeEach, describe, expect, it } from 'vitest';
import {
  HOMESTEAD_GRID,
  canPlace,
  cellsOf,
  cottageUpgradeCost,
  describeCost,
  footprintOf,
  placeBuilding,
  refundFor,
  removeBuilding,
  resetBuildingIds,
  upgradeCottage,
  type PlacedBuilding,
} from '../src/logic/building';
import { BUILDINGS, type Wallet } from '../src/logic/data';

function wallet(overrides: Partial<Wallet> = {}): Wallet {
  return { gold: 0, inventory: { wood: 40, stone: 20, copperOre: 10, crystalShard: 5 }, ...overrides };
}

beforeEach(() => {
  resetBuildingIds();
});

describe('cost text', () => {
  it('omits zero gold and names items for people, not as raw keys', () => {
    expect(describeCost({ gold: 0, items: { wood: 4, ironOre: 2 } })).toBe('4 Wood, 2 Iron Ore');
    expect(describeCost({ gold: 30, items: { crystalShard: 1 } })).toBe('30 gold, 1 Crystal Shard');
    expect(describeCost({ gold: 12, items: {} })).toBe('12 gold');
  });
});

describe('footprints', () => {
  it('swaps width and height on odd rotations', () => {
    expect(footprintOf('gardenBed', 0)).toEqual({ w: 2, h: 1 });
    expect(footprintOf('gardenBed', 1)).toEqual({ w: 1, h: 2 });
    expect(footprintOf('windmill', 2)).toEqual({ w: 3, h: 3 });
  });

  it('expands a footprint into cells', () => {
    expect(cellsOf('gardenBed', 2, 3, 0)).toEqual([
      { x: 2, y: 3 },
      { x: 3, y: 3 },
    ]);
  });
});

describe('placement checks', () => {
  it('accepts an in-bounds empty spot', () => {
    expect(canPlace([], 'fence', 0, 0, 0)).toEqual({ ok: true });
  });

  it('rejects a footprint crossing the grid edge', () => {
    const result = canPlace([], 'windmill', HOMESTEAD_GRID.cols - 1, 0, 0);
    expect(result).toMatchObject({ ok: false, reason: 'out-of-bounds' });
  });

  it('rejects overlapping footprints', () => {
    const placed: PlacedBuilding[] = [{ id: 'a', type: 'gardenBed', x: 2, y: 2, rotation: 0 }];
    expect(canPlace(placed, 'fence', 3, 2, 0)).toMatchObject({ ok: false, reason: 'overlap' });
    expect(canPlace(placed, 'fence', 2, 3, 0)).toEqual({ ok: true });
  });

  it('accounts for rotation when checking overlap', () => {
    const placed: PlacedBuilding[] = [{ id: 'a', type: 'gardenBed', x: 2, y: 2, rotation: 1 }];
    // Rotated the bed occupies (2,2) and (2,3) instead of (2,2) and (3,2).
    expect(canPlace(placed, 'fence', 2, 3, 0)).toMatchObject({ ok: false, reason: 'overlap' });
    expect(canPlace(placed, 'fence', 3, 2, 0)).toEqual({ ok: true });
  });
});

describe('placing', () => {
  it('deducts the cost and adds the building', () => {
    const result = placeBuilding([], 'fence', 1, 1, 0, wallet({ inventory: { wood: 10 } }));
    expect(result.ok).toBe(true);
    expect(result.buildings).toHaveLength(1);
    expect(result.buildings?.[0]).toMatchObject({ id: 'b1', type: 'fence', x: 1, y: 1 });
    expect(result.wallet?.inventory.wood).toBe(6);
  });

  it('rejects an unaffordable placement without spending anything', () => {
    const result = placeBuilding([], 'windmill', 0, 0, 0, wallet({ inventory: { wood: 1 } }));
    expect(result).toMatchObject({ ok: false, reason: 'unaffordable' });
    expect(result.wallet).toBeUndefined();
  });

  it('rejects the unique cottage from the palette', () => {
    expect(placeBuilding([], 'cottage', 0, 0, 0, wallet())).toMatchObject({ ok: false, reason: 'unique' });
  });

  it('rejects a blocked cell even when rich', () => {
    const first = placeBuilding([], 'fence', 0, 0, 0, wallet({ inventory: { wood: 20 } }));
    const second = placeBuilding(first.buildings ?? [], 'fence', 0, 0, 0, first.wallet ?? wallet());
    expect(second).toMatchObject({ ok: false, reason: 'overlap' });
  });
});

describe('removing', () => {
  it('refunds half of the item cost', () => {
    expect(refundFor('fence')).toEqual({ gold: 0, items: { wood: 2 } });
    expect(refundFor('lanternPost')).toEqual({ gold: 0, items: { wood: 3, stone: 1 } });
  });

  it('removes the building and grants the refund', () => {
    const placed: PlacedBuilding[] = [{ id: 'b1', type: 'fence', x: 0, y: 0, rotation: 0 }];
    const result = removeBuilding(placed, 'b1', wallet({ inventory: {} }));
    expect(result?.buildings).toEqual([]);
    expect(result?.wallet.inventory.wood).toBe(2);
  });

  it('returns null for an unknown id', () => {
    expect(removeBuilding([], 'nope', wallet())).toBeNull();
  });
});

describe('cottage upgrades', () => {
  it('follows the tier cost ladder and stops at three', () => {
    expect(BUILDINGS.cottage.unique).toBe(true);
    expect(cottageUpgradeCost(1)?.gold).toBe(120);
    expect(cottageUpgradeCost(2)?.gold).toBe(400);
    expect(cottageUpgradeCost(3)).toBeNull();
  });

  it('upgrades when the materials are there', () => {
    const rich = wallet({ gold: 120, inventory: { wood: 20, stone: 10 } });
    const result = upgradeCottage(1, rich);
    expect(result.ok).toBe(true);
    expect(result.tier).toBe(2);
    expect(result.wallet?.gold).toBe(0);
  });

  it('refuses when poor or already at the top', () => {
    expect(upgradeCottage(1, wallet({ gold: 0, inventory: {} }))).toMatchObject({ ok: false });
    expect(upgradeCottage(3, wallet({ gold: 999, inventory: { wood: 99, stone: 99, copperOre: 99, crystalShard: 99 } }))).toMatchObject({ ok: false });
  });
});
