/**
 * Typed event bus between the world and the UI layer. The world never touches
 * the DOM HUD directly; later parts subscribe to these events.
 */

import type { Inventory } from '../logic/data';
import type { BuildingId } from '../logic/data';
import type { ZoneId } from './constants';

export type GameEvent =
  | { type: 'toast'; message: string }
  | { type: 'sfx'; name: string }
  | { type: 'shop'; shop: 'bram' | 'lina' }
  | { type: 'prompt'; text: string | null }
  | { type: 'zone'; zone: ZoneId | null }
  | { type: 'clock'; day: number; timeOfDay: number }
  | { type: 'inventory'; inventory: Inventory }
  | { type: 'hotbar'; index: number; label: string }
  | { type: 'tool'; tool: string | null; tier: string }
  | { type: 'build'; active: boolean; selected: BuildingId | null };

type Listener<T extends GameEvent> = (event: T) => void;

export class GameEvents {
  private readonly listeners = new Map<GameEvent['type'], Set<Listener<GameEvent>>>();

  on<T extends GameEvent['type']>(type: T, listener: Listener<Extract<GameEvent, { type: T }>>): () => void {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    const wrapped = listener as Listener<GameEvent>;
    set.add(wrapped);
    return () => set?.delete(wrapped);
  }

  emit(event: GameEvent): void {
    const set = this.listeners.get(event.type);
    if (!set) return;
    for (const listener of set) listener(event);
  }
}
