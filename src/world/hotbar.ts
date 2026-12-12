/**
 * The six-slot hotbar model. Pure data so the UI layer and tests can read it
 * without three.js. The hoe is a world-only tool (it tills but gathers
 * nothing), and the seed slot follows whichever crop seed is selected.
 */

import { CROPS, ITEM_NAMES, seedId, type CropId, type ItemId, type ToolId } from '../logic/data';

export type HotbarKind = 'tool' | 'food' | 'seed';

/** Tools that can sit in a hotbar slot; the hoe has no gathering stats. */
export type HotbarTool = ToolId | 'hoe';

export interface HotbarEntry {
  id: string;
  label: string;
  kind: HotbarKind;
  tool?: HotbarTool;
  item?: ItemId;
}

export const HOTBAR_SLOTS: readonly HotbarEntry[] = [
  { id: 'axe', label: 'Axe', kind: 'tool', tool: 'axe' },
  { id: 'pickaxe', label: 'Pickaxe', kind: 'tool', tool: 'pickaxe' },
  { id: 'hoe', label: 'Hoe', kind: 'tool', tool: 'hoe' },
  { id: 'wateringCan', label: 'Watering Can', kind: 'tool', tool: 'wateringCan' },
  { id: 'seed', label: 'Turnip Seeds', kind: 'seed', item: 'turnipSeed' },
  { id: 'berry', label: 'Wild Berry', kind: 'food', item: 'berry' },
] as const;

/** Index of the seed slot, used when a new seed is picked. */
export const SEED_SLOT = 4;

export class Hotbar {
  private selectedIndex = 0;
  private selectedSeed: CropId = 'turnip';
  private selectedFood: ItemId = 'berry';

  get index(): number {
    return this.selectedIndex;
  }

  get seed(): CropId {
    return this.selectedSeed;
  }

  /** The seed shown by the seed slot. */
  setSeed(crop: CropId): void {
    this.selectedSeed = crop;
  }

  get food(): ItemId {
    return this.selectedFood;
  }

  /** Cycles the food slot through the edible items the player owns. */
  cycleFood(available: readonly ItemId[]): ItemId {
    if (available.length === 0) return this.selectedFood;
    const at = available.indexOf(this.selectedFood);
    this.selectedFood = available[(at + 1) % available.length] ?? this.selectedFood;
    return this.selectedFood;
  }

  /**
   * Moves the seed slot to the next crop in `available` (usually the seeds the
   * player owns), wrapping around. Returns the crop now selected.
   */
  cycleSeed(available: readonly CropId[]): CropId {
    if (available.length === 0) return this.selectedSeed;
    const at = available.indexOf(this.selectedSeed);
    this.selectedSeed = available[(at + 1) % available.length] ?? this.selectedSeed;
    return this.selectedSeed;
  }

  get current(): HotbarEntry {
    const entry = HOTBAR_SLOTS[this.selectedIndex] ?? HOTBAR_SLOTS[0]!;
    if (entry.kind === 'seed') return { ...entry, item: seedId(this.selectedSeed), label: `${CROPS[this.selectedSeed].name} Seeds` };
    if (entry.kind === 'food') return { ...entry, item: this.selectedFood, label: ITEM_NAMES[this.selectedFood] ?? entry.label };
    return entry;
  }

  select(index: number): HotbarEntry {
    if (index >= 0 && index < HOTBAR_SLOTS.length) this.selectedIndex = index;
    return this.current;
  }
}
