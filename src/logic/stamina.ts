/**
 * Stamina and food: tool costs, eating for energy, resting at the campfire or
 * cottage. Pure.
 */

import { CROPS, countItem, type CropId, type Inventory, type ItemId } from './data';
import { restGrowthTick, type FarmTile } from './farming';

export const STAMINA_COSTS = {
  chop: 6,
  mine: 8,
  till: 5,
  water: 1,
  plant: 1,
} as const;

export type StaminaAction = keyof typeof STAMINA_COSTS;

export function staminaCost(action: StaminaAction): number {
  return STAMINA_COSTS[action];
}

export interface SpendResult {
  ok: boolean;
  stamina: number;
  message?: string;
}

/** Spends stamina for one action; zero stamina blocks the action. */
export function spendStamina(stamina: number, action: StaminaAction): SpendResult {
  const cost = staminaCost(action);
  if (stamina <= 0) return { ok: false, stamina: 0, message: 'You are out of stamina - eat something or rest' };
  if (stamina < cost) return { ok: false, stamina, message: `Not enough stamina for that (${cost})` };
  return { ok: true, stamina: stamina - cost };
}

/** Fixed stamina values for foraged food; crops use their own definition. */
export const FOOD_STAMINA: Partial<Record<ItemId, number>> = {
  berry: 6,
  mushroom: 8,
  trailSnack: 20,
};

export function foodStamina(item: ItemId): number {
  const fixed = FOOD_STAMINA[item];
  if (fixed !== undefined) return fixed;
  if ((Object.keys(CROPS) as CropId[]).includes(item as CropId)) return CROPS[item as CropId].stamina;
  return 0;
}

export interface EatState {
  stamina: number;
  maxStamina: number;
  inventory: Inventory;
}

export interface EatResult {
  ok: boolean;
  stamina: number;
  inventory: Inventory;
  message?: string;
}

/** Eats one food item, restoring stamina up to the maximum. */
export function eat(state: EatState, item: ItemId): EatResult {
  if (countItem(state.inventory, item) < 1) return { ok: false, stamina: state.stamina, inventory: state.inventory, message: 'You have none of that' };
  const restore = foodStamina(item);
  if (restore <= 0) return { ok: false, stamina: state.stamina, inventory: state.inventory, message: 'That is not food' };
  const inventory = { ...state.inventory };
  const left = countItem(inventory, item) - 1;
  if (left <= 0) delete inventory[item];
  else inventory[item] = left;
  return { ok: true, stamina: Math.min(state.maxStamina, state.stamina + restore), inventory };
}

export interface RestState {
  stamina: number;
  maxStamina: number;
  farmTiles: readonly FarmTile[];
}

export interface RestResult {
  stamina: number;
  farmTiles: FarmTile[];
}

/** Resting at the campfire/cottage refills stamina and advances crops one cycle. */
export function rest(state: RestState): RestResult {
  return { stamina: state.maxStamina, farmTiles: restGrowthTick(state.farmTiles) };
}
