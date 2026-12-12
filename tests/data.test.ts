import { describe, expect, it } from 'vitest';
import {
  CROPS,
  ITEM_NAMES,
  addItems,
  canAfford,
  countItem,
  cropFromSeed,
  inventoryEntries,
  nextTier,
  payCost,
  removeItems,
  seedId,
  tierAtLeast,
  type Inventory,
} from '../src/logic/data';

describe('tiers', () => {
  it('orders tiers and compares them', () => {
    expect(tierAtLeast('copper', 'wood')).toBe(true);
    expect(tierAtLeast('wood', 'copper')).toBe(false);
    expect(tierAtLeast('crystal', 'crystal')).toBe(true);
  });

  it('walks the tier ladder and stops at crystal', () => {
    expect(nextTier('wood')).toBe('copper');
    expect(nextTier('copper')).toBe('iron');
    expect(nextTier('iron')).toBe('crystal');
    expect(nextTier('crystal')).toBeNull();
  });
});

describe('item helpers', () => {
  it('round-trips seed ids and crop ids', () => {
    for (const crop of Object.keys(CROPS) as Array<keyof typeof CROPS>) {
      expect(cropFromSeed(seedId(crop))).toBe(crop);
    }
  });

  it('names every seed instead of falling back to its id', () => {
    for (const crop of Object.values(CROPS)) {
      const name = ITEM_NAMES[seedId(crop.id)];
      expect(name).toBe(`${crop.name} Seeds`);
    }
  });

  it('adds items without mutating the original inventory', () => {
    const before: Inventory = { wood: 2 };
    const after = addItems(before, { wood: 3, stone: 1 });
    expect(before).toEqual({ wood: 2 });
    expect(after).toEqual({ wood: 5, stone: 1 });
    expect(countItem(after, 'wood')).toBe(5);
    expect(countItem(after, 'ironOre')).toBe(0);
  });

  it('removes items and refuses to go negative', () => {
    const inventory: Inventory = { wood: 4, stone: 1 };
    expect(removeItems(inventory, { wood: 2 })).toEqual({ wood: 2, stone: 1 });
    expect(removeItems(inventory, { wood: 2, stone: 1 })).toEqual({ wood: 2 });
    expect(removeItems(inventory, { wood: 5 })).toBeNull();
  });

  it('lists only positive stacks', () => {
    expect(inventoryEntries({ wood: 2, stone: 0, ironOre: 1 })).toEqual([
      ['wood', 2],
      ['ironOre', 1],
    ]);
  });
});

describe('costs', () => {
  it('checks gold and materials together', () => {
    const cost = { gold: 10, items: { wood: 2 } };
    expect(canAfford(cost, 10, { wood: 2 })).toBe(true);
    expect(canAfford(cost, 9, { wood: 2 })).toBe(false);
    expect(canAfford(cost, 10, { wood: 1 })).toBe(false);
  });

  it('pays a cost and returns a new wallet', () => {
    const wallet = { gold: 12, inventory: { wood: 3 } as Inventory };
    const paid = payCost({ gold: 10, items: { wood: 2 } }, wallet);
    expect(paid.ok).toBe(true);
    if (!paid.ok) return;
    expect(paid.wallet).toEqual({ gold: 2, inventory: { wood: 1 } });
    expect(wallet.gold).toBe(12);
  });

  it('reports why a payment failed', () => {
    const poor = payCost({ gold: 5, items: {} }, { gold: 1, inventory: {} });
    expect(poor).toMatchObject({ ok: false });
    if (poor.ok) return;
    expect(poor.reason).toContain('gold');

    const missing = payCost({ gold: 0, items: { stone: 2 } }, { gold: 0, inventory: { stone: 1 } });
    expect(missing).toMatchObject({ ok: false });
    if (missing.ok) return;
    expect(missing.reason).toContain('materials');
  });
});
