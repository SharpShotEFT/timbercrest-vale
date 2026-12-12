/**
 * The whole persistent game state and its factory. Pure data.
 */

import {
  BASE_MAX_STAMINA,
  STARTING_GOLD,
  defaultCosmetics,
  type CosmeticState,
  type CottageTier,
  type Inventory,
  type ToolId,
  type ToolTier,
} from './data';
import { emptyFarm, type FarmTile } from './farming';
import type { PlacedBuilding } from './building';

export const SAVE_VERSION = 1;

/** Homestead spawn point: facing north-east toward the market and quarry. */
export const SPAWN_POINT = { x: -30, z: 25, yaw: -Math.PI / 4 } as const;

export interface PlayerPose {
  x: number;
  z: number;
  yaw: number;
}

export interface GameState {
  version: number;
  day: number;
  /** Minutes since midnight, 0..1439. */
  timeOfDay: number;
  gold: number;
  stamina: number;
  inventory: Inventory;
  tools: Record<ToolId, ToolTier>;
  backpackLevel: number;
  bootsLevel: number;
  farmTiles: FarmTile[];
  buildings: PlacedBuilding[];
  cottageTier: CottageTier;
  cosmetics: CosmeticState;
  soundEnabled: boolean;
  player: PlayerPose;
}

/** A fresh save with starter tools, a few turnip seeds and snacks. */
export function newGame(overrides: Partial<GameState> = {}): GameState {
  return {
    version: SAVE_VERSION,
    day: 1,
    timeOfDay: 8 * 60,
    gold: STARTING_GOLD,
    stamina: BASE_MAX_STAMINA,
    inventory: { turnipSeed: 3, berry: 2, wood: 5 },
    tools: { axe: 'wood', pickaxe: 'wood', wateringCan: 'wood' },
    backpackLevel: 0,
    bootsLevel: 0,
    farmTiles: emptyFarm(),
    buildings: [],
    cottageTier: 1,
    cosmetics: defaultCosmetics(),
    soundEnabled: false,
    player: { ...SPAWN_POINT },
    ...overrides,
  };
}
