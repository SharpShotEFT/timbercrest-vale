/**
 * World layout: the island's dimensions, the four zones and the shared palette.
 * Pure data plus small queries; no three.js here so tests can import it.
 */

export type ZoneId = 'homestead' | 'forest' | 'quarry' | 'market';

export interface ZoneDef {
  id: ZoneId;
  name: string;
  /** Short label for the HUD pill and map. */
  short: string;
  center: { x: number; z: number };
  radius: number;
  ground: string;
  accent: string;
}

export const WORLD = {
  /** Full map size including the surrounding ocean. */
  size: 120,
  half: 60,
  /** Half extents of the walkable island (rounded rectangle). */
  islandHalf: 50,
  islandCorner: 14,
  riverHalfWidth: 3.2,
  waterLevel: 0.06,
  bridgeDeckY: 0.08,
} as const;

export const ZONE_DEFS: readonly ZoneDef[] = [
  {
    id: 'homestead',
    name: 'Riverbank Homestead',
    short: 'Homestead',
    center: { x: -30, z: 25 },
    radius: 20,
    ground: '#9ccb72',
    accent: '#e8893a',
  },
  {
    id: 'forest',
    name: 'Whispering Forest',
    short: 'Forest',
    center: { x: -30, z: -30 },
    radius: 22,
    ground: '#6f9f5c',
    accent: '#5fa86b',
  },
  {
    id: 'quarry',
    name: 'Copper & Crystal Quarry',
    short: 'Quarry',
    center: { x: 30, z: -30 },
    radius: 20,
    ground: '#a89a86',
    accent: '#c98b5a',
  },
  {
    id: 'market',
    name: 'Cobblestone Market Square',
    short: 'Market',
    center: { x: 28, z: 25 },
    radius: 18,
    ground: '#b3a89a',
    accent: '#d98aa8',
  },
] as const;

/** Homestead spawn, facing north-east toward the market and quarry cliffs. */
export const SPAWN = { x: -30, z: 25, yaw: -Math.PI / 4 } as const;

/** Bridge decks across the river at these z positions (south to north). */
export const BRIDGES = [
  { z: -30, width: 4.8 },
  { z: 0, width: 4.2 },
  { z: 25, width: 5.2 },
] as const;

/** Farm grid: 6x6 tiles of 2 units, west of spawn. */
export const FARM_ORIGIN = { x: -44, z: 13 } as const;
export const FARM_TILE = 2;

/** Build grid: 10x8 cells, south of spawn. */
export const BUILD_ORIGIN = { x: -36, z: 35 } as const;
export const BUILD_CELL = 1.6;
export const BUILD_COLS = 10;
export const BUILD_ROWS = 8;

/** World-space bounds of the build grid. */
export const BUILD_AREA = {
  minX: BUILD_ORIGIN.x,
  maxX: BUILD_ORIGIN.x + BUILD_COLS * BUILD_CELL,
  minZ: BUILD_ORIGIN.z,
  maxZ: BUILD_ORIGIN.z + BUILD_ROWS * BUILD_CELL,
} as const;

/** Quarry terraces, from the low south apron to the high north shelf. */
export const QUARRY = {
  minX: 16,
  maxX: 44,
  northZ: -42,
  southZ: -22,
  steps: [
    { z: -22, low: 0, high: 1.8, rampX: [19, 22] as const },
    { z: -29, low: 1.8, high: 3.6, rampX: [32, 35] as const },
    { z: -36, low: 3.6, high: 5.4, rampX: [23, 26] as const },
  ],
  rampHalf: 2.2,
} as const;

/** Windmill hill: a low dome west of the river. */
export const WINDMILL_HILL = { x: -14, z: 10, radius: 9, height: 3 } as const;

export const PALETTE = {
  grass: '#8fbf6a',
  grassLight: '#a9d47e',
  grassDark: '#79a85c',
  forestFloor: '#6f9f5c',
  sand: '#e9d6a9',
  water: '#5aa9c9',
  waterDeep: '#3f86a8',
  waterSparkle: '#d8f4ff',
  path: '#c9a97a',
  pathEdge: '#b08f62',
  rock: '#9aa3a8',
  rockDark: '#6f7a80',
  rockLight: '#c2c8cb',
  copper: '#c97a45',
  iron: '#b9b4ae',
  crystal: '#8fe3e8',
  wood: '#8a5a35',
  woodDark: '#6b4527',
  woodLight: '#a97a4d',
  leafPine: '#3f7d4a',
  leafBirch: '#7fae52',
  leafOak: '#4f7d3c',
  cobble: '#a9a29a',
  cobbleDark: '#8e8780',
  cream: '#f6ead2',
  ink: '#3b2a1e',
} as const;

export function zoneById(id: ZoneId): ZoneDef {
  const zone = ZONE_DEFS.find((def) => def.id === id);
  if (!zone) throw new Error(`Unknown zone ${id}`);
  return zone;
}

/** The zone whose circle contains the point, or null in the wilds between them. */
export function zoneAt(x: number, z: number): ZoneId | null {
  let best: ZoneDef | null = null;
  let bestDistance = Infinity;
  for (const zone of ZONE_DEFS) {
    const dx = x - zone.center.x;
    const dz = z - zone.center.z;
    const distance = Math.hypot(dx, dz);
    if (distance <= zone.radius && distance < bestDistance) {
      best = zone;
      bestDistance = distance;
    }
  }
  return best ? best.id : null;
}

/** True when the point lies on the walkable island. */
export function insideIsland(x: number, z: number, margin = 0): boolean {
  const half = WORLD.islandHalf - margin;
  const corner = WORLD.islandCorner;
  const dx = Math.max(0, Math.abs(x) - (half - corner));
  const dz = Math.max(0, Math.abs(z) - (half - corner));
  return dx * dx + dz * dz <= corner * corner;
}

/**
 * True where the homestead's work happens: inside the homestead zone circle
 * or anywhere on the build grid. The grid's southern rows reach past the
 * circle, so a circle-only test closed build mode at the edge of its own plot.
 */
export function inHomestead(x: number, z: number, margin = 1.5): boolean {
  if (zoneAt(x, z) === 'homestead') return true;
  return (
    x >= BUILD_AREA.minX - margin &&
    x <= BUILD_AREA.maxX + margin &&
    z >= BUILD_AREA.minZ - margin &&
    z <= BUILD_AREA.maxZ + margin
  );
}
