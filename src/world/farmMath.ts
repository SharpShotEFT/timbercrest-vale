/**
 * Grid math for the 6x6 farm plot and the homestead build grid. Pure (no
 * three.js) so the targeting rules can be unit tested directly.
 */

import { FARM_COLS, FARM_ROWS } from '../logic/farming';
import { BUILD_CELL, BUILD_ORIGIN, FARM_ORIGIN, FARM_TILE } from './constants';

export interface Cell {
  x: number;
  y: number;
}

/** Farm tile index under a world position, or null outside the plot. */
export function farmTileIndexAt(worldX: number, worldZ: number): number | null {
  const col = Math.floor((worldX - FARM_ORIGIN.x) / FARM_TILE);
  const row = Math.floor((worldZ - FARM_ORIGIN.z) / FARM_TILE);
  if (col < 0 || row < 0 || col >= FARM_COLS || row >= FARM_ROWS) return null;
  return row * FARM_COLS + col;
}

/** World centre of a farm tile. */
export function farmTileCenter(index: number): { x: number; z: number } {
  const col = index % FARM_COLS;
  const row = Math.floor(index / FARM_COLS);
  return {
    x: FARM_ORIGIN.x + col * FARM_TILE + FARM_TILE / 2,
    z: FARM_ORIGIN.z + row * FARM_TILE + FARM_TILE / 2,
  };
}

/**
 * The tile the player is working on: the one just ahead of their facing
 * direction, or the one under their feet when that is outside the plot.
 */
export function targetFarmTile(playerX: number, playerZ: number, facingX: number, facingZ: number, reach = 1.6): number | null {
  const ahead = farmTileIndexAt(playerX + facingX * reach, playerZ + facingZ * reach);
  if (ahead !== null) return ahead;
  return farmTileIndexAt(playerX, playerZ);
}

/** Build-grid cell under a world position (may be outside the grid). */
export function buildCellAt(worldX: number, worldZ: number): Cell {
  return {
    x: Math.floor((worldX - BUILD_ORIGIN.x) / BUILD_CELL),
    y: Math.floor((worldZ - BUILD_ORIGIN.z) / BUILD_CELL),
  };
}

/** World centre of a footprint whose origin cell is (x, y). */
export function buildCellCenter(x: number, y: number, width: number, height: number): { x: number; z: number } {
  return {
    x: BUILD_ORIGIN.x + (x + width / 2) * BUILD_CELL,
    z: BUILD_ORIGIN.z + (y + height / 2) * BUILD_CELL,
  };
}
