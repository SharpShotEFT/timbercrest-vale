/**
 * Bram's Toolsmith economy: sell prices, seed buying, equipment tiers, stat
 * scaling and before/after comparisons. Pure.
 */

import {
  BASE_MAX_STAMINA,
  BASE_MOVE_SPEED,
  CROPS,
  STARTING_GOLD,
  TIER_NAMES,
  TIER_ORDER,
  TOOL_NAMES,
  TOOL_POWER,
  canAfford,
  payCost,
  seedId,
  type Cost,
  type CropId,
  type ItemId,
  type ToolId,
  type ToolTier,
  type Wallet,
} from './data';
import { GATHER_NODES, type GatherNodeKind } from './gathering';

// ---------------------------------------------------------------------------
// Selling and seeds
// ---------------------------------------------------------------------------

export const SELL_PRICES: Partial<Record<ItemId, number>> = {
  wood: 2,
  hardwood: 5,
  stone: 2,
  copperOre: 6,
  ironOre: 12,
  crystalShard: 24,
  fiber: 1,
  berry: 3,
  mushroom: 4,
  trailSnack: 10,
  turnip: CROPS.turnip.sellPrice,
  wheat: CROPS.wheat.sellPrice,
  strawberry: CROPS.strawberry.sellPrice,
  sweetCorn: CROPS.sweetCorn.sellPrice,
  pumpkin: CROPS.pumpkin.sellPrice,
  goldenMelon: CROPS.goldenMelon.sellPrice,
};

export function sellPrice(item: ItemId): number {
  return SELL_PRICES[item] ?? 0;
}

export interface TradeResult {
  ok: boolean;
  message?: string;
  wallet?: Wallet;
}

/** Sells `count` of an item; seeds and unknown items cannot be sold. */
export function sellItem(wallet: Wallet, item: ItemId, count = 1): TradeResult {
  if (count <= 0) return { ok: false, message: 'Nothing to sell' };
  const price = sellPrice(item);
  if (price <= 0) return { ok: false, message: 'Bram will not buy that' };
  const held = wallet.inventory[item] ?? 0;
  if (held < count) return { ok: false, message: `You only have ${held}` };
  const inventory = { ...wallet.inventory };
  if (held === count) delete inventory[item];
  else inventory[item] = held - count;
  return { ok: true, wallet: { gold: wallet.gold + price * count, inventory } };
}

export function seedCost(crop: CropId, count = 1): Cost {
  return { gold: CROPS[crop].seedPrice * count, items: {} };
}

export function buySeed(wallet: Wallet, crop: CropId, count = 1): TradeResult {
  if (count <= 0) return { ok: false, message: 'Choose at least one seed' };
  const cost = seedCost(crop, count);
  if (!canAfford(cost, wallet.gold, wallet.inventory)) return { ok: false, message: `Need ${cost.gold} gold` };
  const paid = payCost(cost, wallet);
  if (!paid.ok) return { ok: false, message: paid.reason };
  const id = seedId(crop);
  const inventory = { ...paid.wallet.inventory, [id]: (paid.wallet.inventory[id] ?? 0) + count };
  return { ok: true, wallet: { gold: paid.wallet.gold, inventory } };
}

// ---------------------------------------------------------------------------
// Stats
// ---------------------------------------------------------------------------

export interface ToolStats {
  power: number;
  /** Swings per second multiplier. */
  swingSpeed: number;
  /** Drop-count multiplier. */
  harvestYield: number;
  wateringRadius: number;
  maxStamina: number;
  moveSpeed: number;
  /** Highest node tier the tool can damage. */
  tierAccess: ToolTier;
}

export const SWING_SPEED: Record<ToolTier, number> = { wood: 1, copper: 1.15, iron: 1.3, crystal: 1.5 };
export const HARVEST_YIELD: Record<ToolTier, number> = { wood: 1, copper: 1.15, iron: 1.3, crystal: 1.5 };

export const MAX_BACKPACK_LEVEL = 3;
export const MAX_BOOTS_LEVEL = 3;

export function maxStaminaFor(backpackLevel: number): number {
  return BASE_MAX_STAMINA + backpackLevel * 25;
}

export function moveSpeedFor(bootsLevel: number): number {
  return BASE_MOVE_SPEED + bootsLevel * 0.4;
}

export const BACKPACK_COSTS: Cost[] = [
  { gold: 40, items: { fiber: 6 } },
  { gold: 120, items: { fiber: 12, hardwood: 4 } },
  { gold: 300, items: { fiber: 20, hardwood: 10, crystalShard: 2 } },
];

export const BOOTS_COSTS: Cost[] = [
  { gold: 35, items: { fiber: 4 } },
  { gold: 110, items: { fiber: 10, hardwood: 6 } },
  { gold: 280, items: { fiber: 18, hardwood: 12, ironOre: 4 } },
];

export interface Gear {
  backpack?: number;
  boots?: number;
}

/**
 * Stats for one tool at one tier. Backpack and boots are optional gear that
 * adjust max stamina and move speed.
 */
export function statsFor(tool: ToolId, tier: ToolTier, gear: Gear = {}): ToolStats {
  const backpack = gear.backpack ?? 0;
  const boots = gear.boots ?? 0;
  return {
    power: TOOL_POWER[tool][tier],
    swingSpeed: SWING_SPEED[tier],
    harvestYield: HARVEST_YIELD[tier],
    wateringRadius: tool === 'wateringCan' ? TIER_ORDER[tier] : 0,
    maxStamina: maxStaminaFor(backpack),
    moveSpeed: moveSpeedFor(boots),
    tierAccess: tier,
  };
}

export type StatKey = keyof ToolStats;

export const STAT_LABELS: Record<StatKey, string> = {
  power: 'Power',
  swingSpeed: 'Swing Speed',
  harvestYield: 'Harvest Yield',
  wateringRadius: 'Watering Radius',
  maxStamina: 'Max Stamina',
  moveSpeed: 'Move Speed',
  tierAccess: 'Resource Tier Access',
};

export interface StatDelta {
  key: StatKey;
  label: string;
  before: number;
  after: number;
  delta: number;
  /** Percent change, rounded to the nearest whole percent; 0 when before is 0. */
  deltaPct: number;
}

function numericStat(key: StatKey, stats: ToolStats): number {
  return key === 'tierAccess' ? TIER_ORDER[stats.tierAccess] : stats[key];
}

/** Before/after rows for the shop's stat bars. */
export function compareStats(before: ToolStats, after: ToolStats): StatDelta[] {
  return (Object.keys(STAT_LABELS) as StatKey[]).map((key) => {
    const b = numericStat(key, before);
    const a = numericStat(key, after);
    return {
      key,
      label: STAT_LABELS[key],
      before: b,
      after: a,
      delta: a - b,
      deltaPct: b === 0 ? (a > 0 ? 100 : 0) : Math.round(((a - b) / b) * 100),
    };
  });
}

/** Display text for a stat value, e.g. "Iron" for tier access. */
export function formatStat(key: StatKey, value: number): string {
  if (key === 'tierAccess') {
    const tier = (Object.keys(TIER_ORDER) as ToolTier[]).find((t) => TIER_ORDER[t] === value);
    return tier ? TIER_NAMES[tier] : String(value);
  }
  if (key === 'swingSpeed' || key === 'harvestYield') return `${value.toFixed(2)}x`;
  if (key === 'moveSpeed') return value.toFixed(1);
  return String(value);
}

// ---------------------------------------------------------------------------
// Equipment upgrades
// ---------------------------------------------------------------------------

export const TOOL_UPGRADE_COSTS: Record<ToolId, Partial<Record<ToolTier, Cost>>> = {
  axe: {
    copper: { gold: 60, items: { wood: 10, copperOre: 4 } },
    iron: { gold: 180, items: { wood: 20, copperOre: 10, ironOre: 5 } },
    crystal: { gold: 450, items: { hardwood: 15, ironOre: 12, crystalShard: 5 } },
  },
  pickaxe: {
    copper: { gold: 65, items: { wood: 8, copperOre: 6 } },
    iron: { gold: 200, items: { wood: 16, copperOre: 12, ironOre: 6 } },
    crystal: { gold: 480, items: { hardwood: 12, ironOre: 14, crystalShard: 6 } },
  },
  wateringCan: {
    copper: { gold: 55, items: { wood: 6, copperOre: 3 } },
    iron: { gold: 150, items: { wood: 14, copperOre: 8, ironOre: 4 } },
    crystal: { gold: 380, items: { hardwood: 10, ironOre: 10, crystalShard: 4 } },
  },
};

/** Cost of the next tier for a tool, or null at crystal. */
export function toolUpgradeCost(tool: ToolId, current: ToolTier): Cost | null {
  const next = (Object.keys(TOOL_UPGRADE_COSTS[tool]) as ToolTier[]).find((tier) => TIER_ORDER[tier] === TIER_ORDER[current] + 1);
  return next ? (TOOL_UPGRADE_COSTS[tool][next] ?? null) : null;
}

export interface UpgradeResult extends TradeResult {
  tier?: ToolTier;
}

export function buyToolUpgrade(wallet: Wallet, tool: ToolId, current: ToolTier): UpgradeResult {
  const cost = toolUpgradeCost(tool, current);
  if (!cost) return { ok: false, message: `${TOOL_NAMES[tool]} is already crystal` };
  if (!canAfford(cost, wallet.gold, wallet.inventory)) return { ok: false, message: `You need more to upgrade ${TOOL_NAMES[tool]}` };
  const paid = payCost(cost, wallet);
  if (!paid.ok) return { ok: false, message: paid.reason };
  const next = (Object.keys(TIER_ORDER) as ToolTier[]).find((tier) => TIER_ORDER[tier] === TIER_ORDER[current] + 1);
  return { ok: true, tier: next ?? current, wallet: paid.wallet };
}

export function buyBackpack(wallet: Wallet, level: number): TradeResult & { level?: number } {
  if (level >= MAX_BACKPACK_LEVEL) return { ok: false, message: 'Your pack is already the biggest' };
  const cost = BACKPACK_COSTS[level];
  if (!cost) return { ok: false, message: 'No such pack' };
  if (!canAfford(cost, wallet.gold, wallet.inventory)) return { ok: false, message: 'You need more for this pack' };
  const paid = payCost(cost, wallet);
  if (!paid.ok) return { ok: false, message: paid.reason };
  return { ok: true, level: level + 1, wallet: paid.wallet };
}

export function buyBoots(wallet: Wallet, level: number): TradeResult & { level?: number } {
  if (level >= MAX_BOOTS_LEVEL) return { ok: false, message: 'Your boots are already the fastest' };
  const cost = BOOTS_COSTS[level];
  if (!cost) return { ok: false, message: 'No such boots' };
  if (!canAfford(cost, wallet.gold, wallet.inventory)) return { ok: false, message: 'You need more for these boots' };
  const paid = payCost(cost, wallet);
  if (!paid.ok) return { ok: false, message: paid.reason };
  return { ok: true, level: level + 1, wallet: paid.wallet };
}

// ---------------------------------------------------------------------------
// Early-game balance model
// ---------------------------------------------------------------------------

export interface GatherLoop {
  node: GatherNodeKind;
  /** Seconds spent per fully gathered node, travel and missed swings included. */
  secondsPerNode: number;
}

/** A cautious model of a brand-new player chopping pine near spawn. */
export const STARTER_LOOP: GatherLoop = { node: 'pine', secondsPerNode: 55 };

/** Average coin value of one node's drops at a given tool tier and yield bonus. */
export function expectedNodeValue(node: GatherNodeKind, toolTier: ToolTier, yieldBonus = 1): number {
  const def = GATHER_NODES[node];
  if (TIER_ORDER[toolTier] < TIER_ORDER[def.requiredTier]) return 0;
  let total = 0;
  for (const entry of def.drops) {
    const average = (entry.min + entry.max) / 2;
    total += entry.chance * average * yieldBonus * sellPrice(entry.item);
  }
  return total;
}

export function estimateGoldPerMinute(loop: GatherLoop = STARTER_LOOP, toolTier: ToolTier = 'wood'): number {
  if (loop.secondsPerNode <= 0) return 0;
  return (60 / loop.secondsPerNode) * expectedNodeValue(loop.node, toolTier);
}

/** Minutes of the starter loop until the cheapest copper upgrade is affordable. */
export function minutesToFirstCopperUpgrade(): number {
  const cheapest = Math.min(
    ...(Object.keys(TOOL_UPGRADE_COSTS) as ToolId[]).map((tool) => TOOL_UPGRADE_COSTS[tool].copper?.gold ?? Infinity),
  );
  const remaining = Math.max(0, cheapest - STARTING_GOLD);
  return remaining / estimateGoldPerMinute();
}
