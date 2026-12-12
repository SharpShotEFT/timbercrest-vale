/**
 * Persistence: serialize a GameState to JSON and read it back with validation.
 * A corrupt, foreign or outdated save falls back to a fresh game instead of
 * throwing. Storage is injected so tests (and the browser) can differ.
 */

import {
  BUILDINGS,
  COSMETIC_CATEGORIES,
  COSMETICS,
  COLOR_PALETTES,
  COLOR_SLOTS,
  CROP_IDS,
  RESOURCE_IDS,
  TOOL_IDS,
  TOOL_TIERS,
  defaultCosmetics,
  seedId,
  type CosmeticState,
  type CottageTier,
  type Inventory,
  type ToolId,
  type ToolTier,
} from './data';
import { FARM_COLS, FARM_ROWS, type CropStage, type FarmTile, type TileState } from './farming';
import { newGame, SAVE_VERSION, type GameState, type PlayerPose } from './state';

export const SAVE_KEY = 'timbercrest-vale-save';

export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** A simple in-memory storage for tests and headless runs. */
export function memoryStorage(): StorageAdapter {
  const store = new Map<string, string>();
  return {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => {
      store.set(key, value);
    },
    removeItem: (key) => {
      store.delete(key);
    },
  };
}

export function serialize(state: GameState): string {
  return JSON.stringify(state);
}

// ---------------------------------------------------------------------------
// Validation helpers
// ---------------------------------------------------------------------------

const ALL_ITEM_IDS = new Set<string>([
  ...RESOURCE_IDS,
  ...CROP_IDS,
  ...CROP_IDS.map((crop) => seedId(crop)),
]);

/** Everything that can sit in the cosmetic unlocked list: items and colors. */
const UNLOCKABLE_IDS = new Set<string>([
  ...Object.keys(COSMETICS),
  ...COLOR_SLOTS.flatMap((slot) => COLOR_PALETTES[slot].map((swatch) => swatch.id)),
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function parseInventory(value: unknown): Inventory {
  const inventory: Inventory = {};
  if (!isRecord(value)) return inventory;
  for (const [item, count] of Object.entries(value)) {
    if (!ALL_ITEM_IDS.has(item)) continue;
    if (typeof count !== 'number' || !Number.isFinite(count) || count <= 0) continue;
    inventory[item as keyof Inventory] = Math.floor(count);
  }
  return inventory;
}

function parseTools(value: unknown): Record<ToolId, ToolTier> {
  const tools: Record<ToolId, ToolTier> = { axe: 'wood', pickaxe: 'wood', wateringCan: 'wood' };
  if (!isRecord(value)) return tools;
  for (const tool of TOOL_IDS) {
    const tier = value[tool];
    if (typeof tier === 'string' && (TOOL_TIERS as readonly string[]).includes(tier)) tools[tool] = tier as ToolTier;
  }
  return tools;
}

const TILE_STATES: readonly TileState[] = ['untilled', 'tilled', 'planted'];

function parseFarmTiles(value: unknown): FarmTile[] | null {
  if (!Array.isArray(value) || value.length !== FARM_COLS * FARM_ROWS) return null;
  const tiles: FarmTile[] = [];
  for (const raw of value) {
    if (!isRecord(raw)) return null;
    const state = raw['state'];
    if (typeof state !== 'string' || !(TILE_STATES as readonly string[]).includes(state)) return null;
    const crop = raw['crop'];
    const cropOk = crop === null || (typeof crop === 'string' && (CROP_IDS as readonly string[]).includes(crop));
    if (!cropOk) return null;
    tiles.push({
      state: state as TileState,
      crop: crop as FarmTile['crop'],
      growth: Math.max(0, Math.floor(finite(raw['growth'], 0))),
      watered: raw['watered'] === true,
    });
  }
  return tiles;
}

function parseBuildings(value: unknown): GameState['buildings'] | null {
  if (!Array.isArray(value)) return null;
  const buildings: GameState['buildings'] = [];
  for (const raw of value) {
    if (!isRecord(raw)) return null;
    const type = raw['type'];
    if (typeof type !== 'string' || !(type in BUILDINGS)) return null;
    const id = raw['id'];
    if (typeof id !== 'string') return null;
    const rotation = finite(raw['rotation'], 0);
    buildings.push({
      id,
      type: type as GameState['buildings'][number]['type'],
      x: Math.max(0, Math.floor(finite(raw['x'], 0))),
      y: Math.max(0, Math.floor(finite(raw['y'], 0))),
      rotation: (clamp(Math.round(rotation), 0, 3) as 0 | 1 | 2 | 3),
    });
  }
  return buildings;
}

function parseCosmetics(value: unknown): CosmeticState {
  const fallback = defaultCosmetics();
  if (!isRecord(value)) return fallback;
  const unlockedRaw = value['unlocked'];
  const unlocked = Array.isArray(unlockedRaw)
    ? unlockedRaw.filter((id): id is string => typeof id === 'string' && UNLOCKABLE_IDS.has(id))
    : [];
  for (const starter of fallback.unlocked) if (!unlocked.includes(starter)) unlocked.push(starter);
  const equippedRaw = isRecord(value['equipped']) ? value['equipped'] : {};
  const equipped = { ...fallback.equipped };
  for (const category of COSMETIC_CATEGORIES) {
    const id = equippedRaw[category];
    if (typeof id === 'string' && id in COSMETICS && unlocked.includes(id)) equipped[category] = id;
  }
  const colorsRaw = isRecord(value['colors']) ? value['colors'] : {};
  const colors = { ...fallback.colors };
  for (const slot of COLOR_SLOTS) {
    const id = colorsRaw[slot];
    if (typeof id === 'string') colors[slot] = id;
  }
  return { unlocked, equipped, colors };
}

function parsePlayer(value: unknown): PlayerPose {
  const fallback = newGame().player;
  if (!isRecord(value)) return fallback;
  return { x: finite(value['x'], fallback.x), z: finite(value['z'], fallback.z), yaw: finite(value['yaw'], fallback.yaw) };
}

/**
 * Reads a save string. Anything unusable (bad JSON, wrong version, missing or
 * malformed fields) returns a fresh game rather than throwing.
 */
export function deserialize(raw: string | null): GameState {
  if (!raw) return newGame();
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return newGame();
  }
  if (!isRecord(parsed)) return newGame();
  if (parsed['version'] !== SAVE_VERSION) return newGame();

  const farmTiles = parseFarmTiles(parsed['farmTiles']);
  if (!farmTiles) return newGame();
  const buildings = parseBuildings(parsed['buildings']);
  if (!buildings) return newGame();

  const base = newGame();
  const cottage = finite(parsed['cottageTier'], 1);
  return {
    version: SAVE_VERSION,
    day: Math.max(1, Math.floor(finite(parsed['day'], base.day))),
    timeOfDay: clamp(Math.floor(finite(parsed['timeOfDay'], base.timeOfDay)), 0, 24 * 60 - 1),
    gold: Math.max(0, Math.floor(finite(parsed['gold'], base.gold))),
    stamina: Math.max(0, finite(parsed['stamina'], base.stamina)),
    inventory: parseInventory(parsed['inventory']),
    tools: parseTools(parsed['tools']),
    backpackLevel: clamp(Math.floor(finite(parsed['backpackLevel'], 0)), 0, 3),
    bootsLevel: clamp(Math.floor(finite(parsed['bootsLevel'], 0)), 0, 3),
    farmTiles,
    buildings,
    cottageTier: clamp(Math.round(cottage), 1, 3) as CottageTier,
    cosmetics: parseCosmetics(parsed['cosmetics']),
    soundEnabled: parsed['soundEnabled'] === true,
    player: parsePlayer(parsed['player']),
  };
}

export function saveGame(state: GameState, storage: StorageAdapter): void {
  storage.setItem(SAVE_KEY, serialize(state));
}

export function loadGame(storage: StorageAdapter): GameState {
  return deserialize(storage.getItem(SAVE_KEY));
}

export function clearSave(storage: StorageAdapter): void {
  storage.removeItem(SAVE_KEY);
}

/** Stage helper kept here so save validation and the world agree on names. */
export function stageName(stage: CropStage): string {
  return stage;
}
