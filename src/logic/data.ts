/**
 * Static game data and small inventory/economy helpers shared by every logic module.
 *
 * Everything here is pure data plus pure functions: no DOM, no three.js.
 */

// ---------------------------------------------------------------------------
// Tiers and tools
// ---------------------------------------------------------------------------

export type ToolTier = 'wood' | 'copper' | 'iron' | 'crystal';

export const TOOL_TIERS = ['wood', 'copper', 'iron', 'crystal'] as const satisfies readonly ToolTier[];

export const TIER_ORDER: Record<ToolTier, number> = { wood: 0, copper: 1, iron: 2, crystal: 3 };

export const TIER_NAMES: Record<ToolTier, string> = {
  wood: 'Wood',
  copper: 'Copper',
  iron: 'Iron',
  crystal: 'Crystal',
};

/** True when `tier` is at least as strong as `required`. */
export function tierAtLeast(tier: ToolTier, required: ToolTier): boolean {
  return TIER_ORDER[tier] >= TIER_ORDER[required];
}

/** The next tier up, or null at crystal. */
export function nextTier(tier: ToolTier): ToolTier | null {
  return TOOL_TIERS[TIER_ORDER[tier] + 1] ?? null;
}

export type ToolId = 'axe' | 'pickaxe' | 'wateringCan';

export const TOOL_IDS = ['axe', 'pickaxe', 'wateringCan'] as const satisfies readonly ToolId[];

export const TOOL_NAMES: Record<ToolId, string> = {
  axe: 'Axe',
  pickaxe: 'Pickaxe',
  wateringCan: 'Watering Can',
};

/**
 * Base damage of one swing. Gathering uses this directly; the shop shows it as
 * the Power stat.
 */
export const TOOL_POWER: Record<ToolId, Record<ToolTier, number>> = {
  axe: { wood: 10, copper: 16, iron: 24, crystal: 34 },
  pickaxe: { wood: 8, copper: 14, iron: 20, crystal: 30 },
  wateringCan: { wood: 0, copper: 0, iron: 0, crystal: 0 },
};

export const BASE_MAX_STAMINA = 100;
export const BASE_MOVE_SPEED = 5;
export const SPRINT_MULTIPLIER = 1.6;

/** Coins a brand-new save starts with. */
export const STARTING_GOLD = 10;

// ---------------------------------------------------------------------------
// Items
// ---------------------------------------------------------------------------

export const RESOURCE_IDS = [
  'wood',
  'hardwood',
  'stone',
  'copperOre',
  'ironOre',
  'crystalShard',
  'fiber',
  'berry',
  'mushroom',
  'trailSnack',
] as const;

export type ResourceId = (typeof RESOURCE_IDS)[number];

export const CROP_IDS = ['turnip', 'wheat', 'strawberry', 'sweetCorn', 'pumpkin', 'goldenMelon'] as const;

export type CropId = (typeof CROP_IDS)[number];

/** Seeds are `${crop}Seed`, e.g. `turnipSeed`. */
export type SeedId = `${CropId}Seed`;

export type ItemId = ResourceId | CropId | SeedId;

export const ITEM_NAMES: Record<string, string> = {
  wood: 'Wood',
  hardwood: 'Hardwood',
  stone: 'Stone',
  copperOre: 'Copper Ore',
  ironOre: 'Iron Ore',
  crystalShard: 'Crystal Shard',
  fiber: 'Fiber',
  berry: 'Wild Berry',
  mushroom: 'Mushroom',
  trailSnack: 'Trail Snack',
  turnip: 'Turnip',
  wheat: 'Wheat',
  strawberry: 'Strawberry',
  sweetCorn: 'Sweet Corn',
  pumpkin: 'Pumpkin',
  goldenMelon: 'Golden Melon',
};

export function seedId(crop: CropId): SeedId {
  return `${crop}Seed`;
}

export function cropFromSeed(seed: SeedId): CropId {
  return seed.slice(0, -'Seed'.length) as CropId;
}

/** A sparse item stack map; a missing key means zero. */
export type Inventory = Partial<Record<ItemId, number>>;

export function countItem(inventory: Inventory, item: ItemId): number {
  return inventory[item] ?? 0;
}

export function inventoryEntries(inventory: Inventory): Array<[ItemId, number]> {
  return (Object.entries(inventory) as Array<[ItemId, number | undefined]>)
    .filter((entry): entry is [ItemId, number] => (entry[1] ?? 0) > 0)
    .map(([item, count]) => [item, count]);
}

/** Returns a new inventory with `items` added. */
export function addItems(inventory: Inventory, items: Partial<Record<ItemId, number>>): Inventory {
  const next: Inventory = { ...inventory };
  for (const [item, count] of Object.entries(items) as Array<[ItemId, number | undefined]>) {
    if (!count || count <= 0) continue;
    next[item] = countItem(next, item) + count;
  }
  return next;
}

/** Returns a new inventory with `items` removed, or null when any stack is short. */
export function removeItems(inventory: Inventory, items: Partial<Record<ItemId, number>>): Inventory | null {
  const next: Inventory = { ...inventory };
  for (const [item, count] of Object.entries(items) as Array<[ItemId, number | undefined]>) {
    if (!count || count <= 0) continue;
    const remaining = countItem(next, item) - count;
    if (remaining < 0) return null;
    if (remaining === 0) delete next[item];
    else next[item] = remaining;
  }
  return next;
}

// ---------------------------------------------------------------------------
// Crops
// ---------------------------------------------------------------------------

export interface CropDef {
  id: CropId;
  name: string;
  /** Watered day ticks needed to ripen. */
  growthDays: number;
  /** Coins from one harvested crop at the shipping bin or a shop. */
  sellPrice: number;
  /** Stamina restored when eaten. */
  stamina: number;
  seedPrice: number;
  /** Flat-shaded fruit color used by the 3D crop meshes. */
  color: string;
}

export const CROPS: Record<CropId, CropDef> = {
  turnip: { id: 'turnip', name: 'Turnip', growthDays: 2, sellPrice: 12, stamina: 8, seedPrice: 5, color: '#e8d5f2' },
  wheat: { id: 'wheat', name: 'Wheat', growthDays: 3, sellPrice: 20, stamina: 10, seedPrice: 8, color: '#f2c14e' },
  strawberry: { id: 'strawberry', name: 'Strawberry', growthDays: 4, sellPrice: 32, stamina: 14, seedPrice: 12, color: '#d9534f' },
  sweetCorn: { id: 'sweetCorn', name: 'Sweet Corn', growthDays: 5, sellPrice: 48, stamina: 20, seedPrice: 18, color: '#f6d860' },
  pumpkin: { id: 'pumpkin', name: 'Pumpkin', growthDays: 6, sellPrice: 72, stamina: 28, seedPrice: 26, color: '#e8893a' },
  goldenMelon: { id: 'goldenMelon', name: 'Golden Melon', growthDays: 8, sellPrice: 150, stamina: 45, seedPrice: 50, color: '#f2c14e' },
};

// Seed ids are derived from the crops, so their names are too: without this
// the inventory and shops would show raw ids such as `turnipSeed`.
for (const crop of Object.values(CROPS)) {
  ITEM_NAMES[`${crop.id}Seed`] = `${crop.name} Seeds`;
}

// ---------------------------------------------------------------------------
// Costs and wallets
// ---------------------------------------------------------------------------

/** A price in coins plus item stacks. */
export interface Cost {
  gold: number;
  items: Partial<Record<ItemId, number>>;
}

export function freeCost(): Cost {
  return { gold: 0, items: {} };
}

export function costEntries(cost: Cost): Array<[ItemId, number]> {
  return inventoryEntries(cost.items);
}

export function canAfford(cost: Cost, gold: number, inventory: Inventory): boolean {
  if (gold < cost.gold) return false;
  return costEntries(cost).every(([item, count]) => countItem(inventory, item) >= count);
}

export interface Wallet {
  gold: number;
  inventory: Inventory;
}

export type PayResult = { ok: true; wallet: Wallet } | { ok: false; reason: string };

/** Checks and deducts a cost, returning a new wallet. */
export function payCost(cost: Cost, wallet: Wallet): PayResult {
  if (wallet.gold < cost.gold) return { ok: false, reason: `Need ${cost.gold - wallet.gold} more gold` };
  const inventory = removeItems(wallet.inventory, cost.items);
  if (!inventory) return { ok: false, reason: 'Missing materials' };
  return { ok: true, wallet: { gold: wallet.gold - cost.gold, inventory } };
}

// ---------------------------------------------------------------------------
// Buildings
// ---------------------------------------------------------------------------

export const BUILDING_IDS = [
  'fence',
  'lanternPost',
  'gardenBed',
  'storageCrate',
  'windmill',
  'craftingBench',
  'cottage',
] as const;

export type BuildingId = (typeof BUILDING_IDS)[number];

export interface BuildingDef {
  id: BuildingId;
  name: string;
  /** Footprint in build-grid cells at rotation 0 (width along x, height along y). */
  footprint: { w: number; h: number };
  cost: Cost;
  /** A short line for the build palette. */
  description: string;
  /** Unique structures are not placed from the palette; the cottage is upgraded instead. */
  unique?: boolean;
}

function cost(gold: number, items: Partial<Record<ItemId, number>>): Cost {
  return { gold, items };
}

export const BUILDINGS: Record<BuildingId, BuildingDef> = {
  fence: {
    id: 'fence',
    name: 'Wooden Fence',
    footprint: { w: 1, h: 1 },
    cost: cost(0, { wood: 4 }),
    description: 'A tidy rail fence for the homestead edge.',
  },
  lanternPost: {
    id: 'lanternPost',
    name: 'Lantern Post',
    footprint: { w: 1, h: 1 },
    cost: cost(0, { wood: 6, stone: 2 }),
    description: 'Warm light that glows at dusk.',
  },
  gardenBed: {
    id: 'gardenBed',
    name: 'Raised Garden Bed',
    footprint: { w: 2, h: 1 },
    cost: cost(0, { wood: 8, stone: 4 }),
    description: 'Planted decoration that speeds nothing but looks lovely.',
  },
  storageCrate: {
    id: 'storageCrate',
    name: 'Storage Crate',
    footprint: { w: 1, h: 1 },
    cost: cost(0, { wood: 10 }),
    description: 'Keeps the homestead clutter in one place.',
  },
  windmill: {
    id: 'windmill',
    name: 'Windmill',
    footprint: { w: 3, h: 3 },
    cost: cost(0, { wood: 30, stone: 10, copperOre: 6 }),
    description: 'The homestead landmark; sails turn in the breeze.',
  },
  craftingBench: {
    id: 'craftingBench',
    name: 'Crafting Bench',
    footprint: { w: 2, h: 1 },
    cost: cost(0, { wood: 12, copperOre: 4 }),
    description: 'A sturdy bench for future recipes.',
  },
  cottage: {
    id: 'cottage',
    name: 'Cottage',
    footprint: { w: 4, h: 4 },
    cost: freeCost(),
    description: 'Your home, upgraded in place.',
    unique: true,
  },
};

/** Palette order: everything placeable, cottage excluded. */
export const BUILDABLE_IDS = BUILDING_IDS.filter((id) => !BUILDINGS[id].unique);

export type CottageTier = 1 | 2 | 3;

export const COTTAGE_NAMES: Record<CottageTier, string> = {
  1: 'Campfire Tent',
  2: 'Timber Cabin',
  3: 'Stone-and-Timber Manor',
};

/** Cost to reach the given tier from the one below. */
export const COTTAGE_UPGRADE_COSTS: Record<2 | 3, Cost> = {
  2: cost(120, { wood: 20, stone: 10 }),
  3: cost(400, { wood: 40, stone: 30, copperOre: 15, crystalShard: 5 }),
};

// ---------------------------------------------------------------------------
// Cosmetics
// ---------------------------------------------------------------------------

export type CosmeticCategory = 'hat' | 'outfit' | 'back';

export const COSMETIC_CATEGORIES = ['hat', 'outfit', 'back'] as const satisfies readonly CosmeticCategory[];

export const COSMETIC_CATEGORY_NAMES: Record<CosmeticCategory, string> = {
  hat: 'Hats',
  outfit: 'Outfits',
  back: 'Back',
};

export interface CosmeticDef {
  id: string;
  name: string;
  category: CosmeticCategory;
  price: number;
  /** Free starter item; always unlocked. */
  starter?: boolean;
}

export const COSMETICS: Record<string, CosmeticDef> = {
  // Hats
  hat_none: { id: 'hat_none', name: 'None', category: 'hat', price: 0, starter: true },
  hat_straw: { id: 'hat_straw', name: 'Straw Hat', category: 'hat', price: 25 },
  hat_beanie: { id: 'hat_beanie', name: 'Knit Beanie', category: 'hat', price: 40 },
  hat_flowerCrown: { id: 'hat_flowerCrown', name: 'Flower Crown', category: 'hat', price: 65 },
  hat_wizard: { id: 'hat_wizard', name: 'Wizard Hat', category: 'hat', price: 140 },
  hat_viking: { id: 'hat_viking', name: 'Viking Helm', category: 'hat', price: 180 },
  hat_goldenCrown: { id: 'hat_goldenCrown', name: 'Golden Crown', category: 'hat', price: 420 },
  // Outfits
  outfit_adventurer: { id: 'outfit_adventurer', name: 'Adventurer Tunic', category: 'outfit', price: 0, starter: true },
  outfit_sweater: { id: 'outfit_sweater', name: 'Cozy Sweater', category: 'outfit', price: 45 },
  outfit_rangerCloak: { id: 'outfit_rangerCloak', name: 'Forest Ranger Cloak', category: 'outfit', price: 110 },
  outfit_royalCoat: { id: 'outfit_royalCoat', name: 'Royal Coat', category: 'outfit', price: 260 },
  // Back accessories
  back_none: { id: 'back_none', name: 'None', category: 'back', price: 0, starter: true },
  back_scarf: { id: 'back_scarf', name: 'Scarf', category: 'back', price: 20 },
  back_leatherBackpack: { id: 'back_leatherBackpack', name: 'Leather Backpack', category: 'back', price: 55 },
  back_lanternPack: { id: 'back_lanternPack', name: 'Lantern Pack', category: 'back', price: 95 },
  back_fairyWings: { id: 'back_fairyWings', name: 'Fairy Wings', category: 'back', price: 160 },
};

export type ColorSlot = 'hair' | 'skin' | 'outfit';

export const COLOR_SLOTS = ['hair', 'skin', 'outfit'] as const satisfies readonly ColorSlot[];

export interface ColorSwatch {
  id: string;
  name: string;
  hex: string;
  price: number;
}

export const COLOR_PALETTES: Record<ColorSlot, ColorSwatch[]> = {
  hair: [
    { id: 'hair_brown', name: 'Chestnut', hex: '#6b4a2f', price: 0 },
    { id: 'hair_black', name: 'Ink', hex: '#2f2622', price: 10 },
    { id: 'hair_ginger', name: 'Ginger', hex: '#c26a35', price: 10 },
    { id: 'hair_blonde', name: 'Honey', hex: '#e0b76b', price: 15 },
    { id: 'hair_mint', name: 'Mint', hex: '#8fd6b4', price: 25 },
  ],
  skin: [
    { id: 'skin_light', name: 'Porcelain', hex: '#f6d7c0', price: 0 },
    { id: 'skin_tan', name: 'Honey', hex: '#e0a878', price: 0 },
    { id: 'skin_deep', name: 'Cocoa', hex: '#9c6440', price: 0 },
    { id: 'skin_olive', name: 'Olive', hex: '#c99a6b', price: 0 },
  ],
  outfit: [
    { id: 'outfit_green', name: 'Fern', hex: '#5fa86b', price: 0 },
    { id: 'outfit_orange', name: 'Ember', hex: '#e8893a', price: 15 },
    { id: 'outfit_blue', name: 'River', hex: '#5a8fc2', price: 15 },
    { id: 'outfit_pink', name: 'Blossom', hex: '#d98aa8', price: 20 },
    { id: 'outfit_cream', name: 'Cream', hex: '#f3e6cf', price: 20 },
  ],
};

/** Default color id per slot (the first, free swatch). */
export function defaultColor(slot: ColorSlot): string {
  return COLOR_PALETTES[slot][0]?.id ?? '';
}

// ---------------------------------------------------------------------------
// Cosmetic state
// ---------------------------------------------------------------------------

export interface EquippedCosmetics {
  hat: string;
  outfit: string;
  back: string;
}

export interface CosmeticState {
  unlocked: string[];
  equipped: EquippedCosmetics;
  colors: Record<ColorSlot, string>;
}

export function defaultCosmetics(): CosmeticState {
  const unlocked = Object.values(COSMETICS)
    .filter((def) => def.starter)
    .map((def) => def.id);
  for (const slot of COLOR_SLOTS) {
    for (const swatch of COLOR_PALETTES[slot]) if (swatch.price === 0) unlocked.push(swatch.id);
  }
  return {
    unlocked,
    equipped: { hat: 'hat_none', outfit: 'outfit_adventurer', back: 'back_none' },
    colors: { hair: defaultColor('hair'), skin: defaultColor('skin'), outfit: defaultColor('outfit') },
  };
}
