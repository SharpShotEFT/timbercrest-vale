import { describe, expect, it } from 'vitest';
import {
  BACKPACK_COSTS,
  BOOTS_COSTS,
  MAX_BACKPACK_LEVEL,
  MAX_BOOTS_LEVEL,
  SELL_PRICES,
  buyBackpack,
  buyBoots,
  buySeed,
  buyToolUpgrade,
  compareStats,
  estimateGoldPerMinute,
  expectedNodeValue,
  formatStat,
  maxStaminaFor,
  minutesToFirstCopperUpgrade,
  moveSpeedFor,
  sellItem,
  sellPrice,
  statsFor,
  toolUpgradeCost,
} from '../src/logic/shop';
import { BASE_MAX_STAMINA, BASE_MOVE_SPEED, CROPS, type Wallet } from '../src/logic/data';

function wallet(overrides: Partial<Wallet> = {}): Wallet {
  return { gold: 0, inventory: {}, ...overrides };
}

describe('selling', () => {
  it('knows a price for resources and crops', () => {
    expect(sellPrice('wood')).toBe(2);
    expect(sellPrice('crystalShard')).toBe(24);
    expect(sellPrice('pumpkin')).toBe(CROPS.pumpkin.sellPrice);
    expect(sellPrice('turnipSeed')).toBe(0);
    expect(SELL_PRICES.goldenMelon).toBe(150);
  });

  it('sells a stack for gold and removes it', () => {
    const result = sellItem(wallet({ inventory: { wood: 3 } }), 'wood', 2);
    expect(result.ok).toBe(true);
    expect(result.wallet?.gold).toBe(4);
    expect(result.wallet?.inventory).toEqual({ wood: 1 });
  });

  it('removes the stack when it is fully sold', () => {
    const result = sellItem(wallet({ inventory: { berry: 1 } }), 'berry');
    expect(result.wallet?.inventory.berry).toBeUndefined();
  });

  it('refuses more than you hold, seeds and zero counts', () => {
    expect(sellItem(wallet({ inventory: { wood: 1 } }), 'wood', 2).ok).toBe(false);
    expect(sellItem(wallet({ inventory: { turnipSeed: 1 } }), 'turnipSeed').ok).toBe(false);
    expect(sellItem(wallet({ inventory: { wood: 1 } }), 'wood', 0).ok).toBe(false);
  });
});

describe('seeds', () => {
  it('buys seeds at the crop price', () => {
    const result = buySeed(wallet({ gold: 10 }), 'turnip');
    expect(result.ok).toBe(true);
    expect(result.wallet?.gold).toBe(10 - CROPS.turnip.seedPrice);
    expect(result.wallet?.inventory.turnipSeed).toBe(1);
  });

  it('rejects when gold is short', () => {
    expect(buySeed(wallet({ gold: 1 }), 'goldenMelon').ok).toBe(false);
  });
});

describe('stats', () => {
  it('scales power with the tool tier', () => {
    expect(statsFor('axe', 'wood').power).toBe(10);
    expect(statsFor('axe', 'copper').power).toBe(16);
    expect(statsFor('axe', 'crystal').power).toBeGreaterThan(statsFor('axe', 'iron').power);
  });

  it('gives the watering radius only to the watering can', () => {
    expect(statsFor('wateringCan', 'iron').wateringRadius).toBe(2);
    expect(statsFor('axe', 'iron').wateringRadius).toBe(0);
  });

  it('raises stamina and speed with backpack and boots', () => {
    expect(statsFor('axe', 'wood').maxStamina).toBe(BASE_MAX_STAMINA);
    expect(statsFor('axe', 'wood', { backpack: 2 }).maxStamina).toBe(maxStaminaFor(2));
    expect(statsFor('axe', 'wood', { boots: 1 }).moveSpeed).toBe(moveSpeedFor(1));
    expect(maxStaminaFor(0)).toBe(BASE_MAX_STAMINA);
    expect(moveSpeedFor(0)).toBe(BASE_MOVE_SPEED);
  });

  it('exposes tier access', () => {
    expect(statsFor('pickaxe', 'iron').tierAccess).toBe('iron');
  });

  it('compares before and after with deltas and percentages', () => {
    const rows = compareStats(statsFor('axe', 'wood'), statsFor('axe', 'copper'));
    const power = rows.find((row) => row.key === 'power');
    expect(power).toMatchObject({ label: 'Power', before: 10, after: 16, delta: 6, deltaPct: 60 });
    const tier = rows.find((row) => row.key === 'tierAccess');
    expect(tier).toMatchObject({ before: 0, after: 1, deltaPct: 100 });
    expect(rows).toHaveLength(7);
  });

  it('formats the important stats readably', () => {
    expect(formatStat('tierAccess', 2)).toBe('Iron');
    expect(formatStat('swingSpeed', 1.3)).toBe('1.30x');
    expect(formatStat('power', 24)).toBe('24');
  });
});

describe('equipment upgrades', () => {
  it('walks wood to copper to iron to crystal then stops', () => {
    expect(toolUpgradeCost('axe', 'wood')?.gold).toBe(60);
    expect(toolUpgradeCost('axe', 'copper')?.gold).toBe(180);
    expect(toolUpgradeCost('axe', 'iron')?.gold).toBe(450);
    expect(toolUpgradeCost('axe', 'crystal')).toBeNull();
  });

  it('buys the next tier and pays gold plus materials', () => {
    const result = buyToolUpgrade(wallet({ gold: 100, inventory: { wood: 10, copperOre: 4 } }), 'axe', 'wood');
    expect(result.ok).toBe(true);
    expect(result.tier).toBe('copper');
    expect(result.wallet).toEqual({ gold: 40, inventory: {} });
  });

  it('rejects an upgrade without the materials or at crystal', () => {
    expect(buyToolUpgrade(wallet({ gold: 100, inventory: { wood: 1 } }), 'axe', 'wood').ok).toBe(false);
    expect(buyToolUpgrade(wallet({ gold: 9999, inventory: {} }), 'axe', 'crystal').ok).toBe(false);
  });

  it('sells backpacks and boots up to their cap', () => {
    const pack = buyBackpack(wallet({ gold: 40, inventory: { fiber: 6 } }), 0);
    expect(pack).toMatchObject({ ok: true, level: 1 });
    expect(pack.wallet).toEqual({ gold: 0, inventory: {} });
    expect(buyBackpack(wallet({ gold: 9999, inventory: {} }), MAX_BACKPACK_LEVEL).ok).toBe(false);
    expect(BACKPACK_COSTS).toHaveLength(MAX_BACKPACK_LEVEL);

    const boots = buyBoots(wallet({ gold: 35, inventory: { fiber: 4 } }), 0);
    expect(boots).toMatchObject({ ok: true, level: 1 });
    expect(BOOTS_COSTS).toHaveLength(MAX_BOOTS_LEVEL);
    expect(buyBoots(wallet({ gold: 9999, inventory: {} }), MAX_BOOTS_LEVEL).ok).toBe(false);
  });
});

describe('early-game balance', () => {
  it('values a pine at the starter tool tier', () => {
    // wood 1.5 avg * 2 + hardwood 0.25 * 5 = 4.25
    expect(expectedNodeValue('pine', 'wood')).toBeCloseTo(4.25);
    expect(expectedNodeValue('ancientOak', 'wood')).toBe(0);
  });

  it('lets a new player afford the first copper upgrade after about ten minutes', () => {
    const minutes = minutesToFirstCopperUpgrade();
    expect(minutes).toBeGreaterThan(7);
    expect(minutes).toBeLessThan(13);
    expect(estimateGoldPerMinute()).toBeGreaterThan(0);
  });
});
