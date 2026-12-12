/**
 * The debug hook exposed as `window.__tv` for screenshots and smoke tests.
 */

import type { GameState } from '../logic/state';
import type { ZoneId } from './constants';

export interface TvDebug {
  state: GameState;
  ready: boolean;
  zone: ZoneId | null;
  player: { x: number; z: number; yaw: number };
  teleport(x: number, z: number, yaw?: number): void;
  /** Runs the simulation for a number of seconds without rendering. */
  step(seconds: number): void;
  /** The interaction prompt currently shown, or null. */
  getPrompt(): string | null;
}

declare global {
  interface Window {
    __tv?: TvDebug;
  }
}
