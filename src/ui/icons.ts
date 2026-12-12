/**
 * Inline SVG icons drawn from simple shapes: tools, items, buildings and the
 * HUD buttons. No image file or icon font is ever loaded.
 */

const wrap = (body: string, viewBox = '0 0 24 24'): string =>
  `<svg viewBox="${viewBox}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

const filled = (body: string, viewBox = '0 0 24 24'): string =>
  `<svg viewBox="${viewBox}" fill="currentColor" stroke="none" aria-hidden="true">${body}</svg>`;

// ------------------------------------------------------------------ tools

const AXE = wrap('<path d="M7 20 15 8" /><path d="M13 5c1.6-1.2 4.2-1.4 6-.4-1.1 2-3.1 3.5-5.5 3.8L13 5Z" fill="currentColor" fill-opacity=".25" />');
const PICKAXE = wrap('<path d="M8 20 15 9" /><path d="M9 7c2-2 6-2 8 0-2.2 1.6-5.8 1.6-8 0Z" fill="currentColor" fill-opacity=".25" /><path d="m6 6 2 2" />');
const HOE = wrap('<path d="M7 20 15 9" /><path d="M13 8h5" /><path d="M13 6.5 18 8l-.6 2.2" fill="currentColor" fill-opacity=".25" />');
const CAN = wrap('<path d="M6 12h8v6H6z" fill="currentColor" fill-opacity=".2" /><path d="M14 13c2 0 3-1 5-2" /><path d="M19 10l2-1" /><path d="M8 12V9c0-1 .8-2 2-2" />');
const SEED = wrap('<path d="M12 20c-4-2-6-5-6-9 4 0 6 2 6 5 0-3 2-5 6-5 0 4-2 7-6 9Z" fill="currentColor" fill-opacity=".22" />');
const BERRY = wrap('<circle cx="9" cy="14" r="3.4" fill="currentColor" fill-opacity=".28" /><circle cx="15" cy="15" r="3" fill="currentColor" fill-opacity=".28" /><path d="M12 10c0-2 1-3 3-4" />');
const MUSHROOM = wrap('<path d="M5 12c0-4 3-7 7-7s7 3 7 7c-2 1-4 1.4-7 1.4S7 13 5 12Z" fill="currentColor" fill-opacity=".28" /><path d="M10 13v5c0 1 .8 2 2 2s2-1 2-2v-5" />');
const WOOD = wrap('<rect x="5" y="10" width="14" height="5" rx="2.5" fill="currentColor" fill-opacity=".25" /><path d="M8 10v5M12 10v5M16 10v5" />');
const STONE = wrap('<path d="m6 17 1-6 5-4 6 3 1 7-6 3Z" fill="currentColor" fill-opacity=".25" />');
const ORE = wrap('<path d="m6 17 1-6 5-4 6 3 1 7-6 3Z" fill="currentColor" fill-opacity=".2" /><circle cx="10" cy="13" r="1.4" fill="currentColor" /><circle cx="15" cy="15" r="1.1" fill="currentColor" />');
const CRYSTAL = wrap('<path d="m12 3 5 6-5 12-5-12Z" fill="currentColor" fill-opacity=".3" /><path d="m12 3 5 6-5 12" />');
const CROP = wrap('<path d="M12 21V9" /><path d="M12 12c-3 0-5-2-5-5 3 0 5 2 5 5Z" fill="currentColor" fill-opacity=".25" /><path d="M12 10c3 0 5-2 5-5-3 0-5 2-5 5Z" fill="currentColor" fill-opacity=".25" />');
const SNACK = wrap('<path d="M7 7h10l-1 13H8Z" fill="currentColor" fill-opacity=".22" /><path d="M9 7c0-2 1-3 3-3s3 1 3 3" />');
const FIBER = wrap('<path d="M7 20c0-5 2-9 5-12" /><path d="M12 20c0-5 2-9 5-12" /><path d="M9 13c-2 0-3-1-3-3 2 0 3 1 3 3Z" />');

// -------------------------------------------------------------- buildings

const FENCE = wrap('<path d="M5 19V7l2-2 2 2v12M15 19V7l2-2 2 2v12" /><path d="M4 12h16M4 16h16" />');
const LANTERN = wrap('<path d="M12 21v-6" /><rect x="9" y="7" width="6" height="8" rx="2" fill="currentColor" fill-opacity=".25" /><path d="M9 9H7m10 0h-2M10 5h4" />');
const GARDEN = wrap('<path d="M4 17h16v3H4z" fill="currentColor" fill-opacity=".2" /><path d="M8 17v-4m4 4V9m4 8v-6" /><path d="M8 13c-2 0-3-1-3-3 2 0 3 1 3 3ZM12 9c-2 0-3-1-3-3 2 0 3 1 3 3Z" />');
const CRATE = wrap('<rect x="5" y="7" width="14" height="12" rx="1.5" fill="currentColor" fill-opacity=".2" /><path d="M5 11h14M12 7v12" />');
const WINDMILL = wrap('<path d="M10 21h4l-1-9h-2Z" /><circle cx="12" cy="9" r="1.6" fill="currentColor" /><path d="m12 7 1-5M14 9l5-1M12 11l-1 5M10 9 5 10" />');
const BENCH = wrap('<path d="M4 12h16v3H4z" fill="currentColor" fill-opacity=".22" /><path d="M6 15v5m12-5v5" /><path d="M8 12V8h8v4" />');
const COTTAGE = wrap('<path d="m4 11 8-7 8 7" /><path d="M6 10v10h12V10" fill="currentColor" fill-opacity=".15" /><path d="M10 20v-5h4v5" />');

// -------------------------------------------------------------- HUD icons

const SOUND_ON = wrap('<path d="M5 10v4h3l4 3V7l-4 3Z" fill="currentColor" fill-opacity=".3" /><path d="M15 9c1.4 1.5 1.4 4.5 0 6M18 6c2.6 3 2.6 9 0 12" />');
const SOUND_OFF = wrap('<path d="M5 10v4h3l4 3V7l-4 3Z" fill="currentColor" fill-opacity=".3" /><path d="m15 10 5 5m0-5-5 5" />');
const MAP = wrap('<path d="m4 6 5-2 6 2 5-2v14l-5 2-6-2-5 2Z" fill="currentColor" fill-opacity=".12" /><path d="M9 4v14M15 6v14" />');
const BAG = wrap('<path d="M7 8h10l1.4 11H5.6Z" fill="currentColor" fill-opacity=".18" /><path d="M9 8V6a3 3 0 0 1 6 0v2" />');
const CLOSE = wrap('<path d="m6 6 12 12M18 6 6 18" />');
const SUN = wrap('<circle cx="12" cy="12" r="4" fill="currentColor" fill-opacity=".35" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4M17.6 17.6 19 19M19 5l-1.4 1.4M6.4 17.6 5 19" />');
const MOON = wrap('<path d="M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10Z" fill="currentColor" fill-opacity=".3" />');
const ARROW = filled('<path d="M12 3 20 21l-8-5-8 5Z" />');

// ------------------------------------------------------------------ items

const ITEM_ICONS: Record<string, string> = {
  wood: WOOD,
  hardwood: WOOD,
  stone: STONE,
  copperOre: ORE,
  ironOre: ORE,
  crystalShard: CRYSTAL,
  fiber: FIBER,
  berry: BERRY,
  mushroom: MUSHROOM,
  trailSnack: SNACK,
  turnip: CROP,
  wheat: CROP,
  strawberry: BERRY,
  sweetCorn: CROP,
  pumpkin: CROP,
  goldenMelon: CROP,
  turnipSeed: SEED,
  wheatSeed: SEED,
  strawberrySeed: SEED,
  sweetCornSeed: SEED,
  pumpkinSeed: SEED,
  goldenMelonSeed: SEED,
};

const TOOL_ICONS: Record<string, string> = {
  axe: AXE,
  pickaxe: PICKAXE,
  hoe: HOE,
  wateringCan: CAN,
};

const BUILDING_ICONS: Record<string, string> = {
  fence: FENCE,
  lanternPost: LANTERN,
  gardenBed: GARDEN,
  storageCrate: CRATE,
  windmill: WINDMILL,
  craftingBench: BENCH,
  cottage: COTTAGE,
};

export function itemIcon(id: string): string {
  return ITEM_ICONS[id] ?? CROP;
}

export function toolIcon(id: string): string {
  return TOOL_ICONS[id] ?? AXE;
}

export function buildingIcon(id: string): string {
  return BUILDING_ICONS[id] ?? COTTAGE;
}

export const hudIcons = {
  soundOn: SOUND_ON,
  soundOff: SOUND_OFF,
  map: MAP,
  bag: BAG,
  close: CLOSE,
  sun: SUN,
  moon: MOON,
  arrow: ARROW,
} as const;
