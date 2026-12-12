/**
 * The six-slot hotbar model. Pure data so the UI layer and tests can read it
 * without three.js.
 */

import type { ItemId, ToolId } from '../logic/data';

export type HotbarKind = 'tool' | 'food' | 'seed';

export interface HotbarEntry {
  id: string;
  label: string;
  kind: HotbarKind;
  tool?: ToolId;
  item?: ItemId;
}

export const HOTBAR_SLOTS: readonly HotbarEntry[] = [
  { id: 'axe', label: 'Axe', kind: 'tool', tool: 'axe' },
  { id: 'pickaxe', label: 'Pickaxe', kind: 'tool', tool: 'pickaxe' },
  { id: 'wateringCan', label: 'Watering Can', kind: 'tool', tool: 'wateringCan' },
  { id: 'berry', label: 'Wild Berry', kind: 'food', item: 'berry' },
  { id: 'mushroom', label: 'Mushroom', kind: 'food', item: 'mushroom' },
  { id: 'turnipSeed', label: 'Turnip Seeds', kind: 'seed', item: 'turnipSeed' },
] as const;

export class Hotbar {
  private selectedIndex = 0;

  get index(): number {
    return this.selectedIndex;
  }

  get current(): HotbarEntry {
    return HOTBAR_SLOTS[this.selectedIndex] ?? HOTBAR_SLOTS[0]!;
  }

  select(index: number): HotbarEntry {
    if (index >= 0 && index < HOTBAR_SLOTS.length) this.selectedIndex = index;
    return this.current;
  }
}
