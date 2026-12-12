/**
 * The island itself: rounded-rectangle land mass, beach and ocean, zone ground
 * tints, paths, the windmill hill and the terraced quarry. Also owns the
 * walkable height function used by the player, camera and prop placement.
 */

import * as THREE from 'three';
import { BRIDGES, PALETTE, QUARRY, WINDMILL_HILL, WORLD, ZONE_DEFS } from './constants';
import { flat, groundDisc, solid } from './materials';
import type { CollisionWorld } from './collision';

function roundedRectShape(half: number, corner: number): THREE.Shape {
  const shape = new THREE.Shape();
  const inner = half - corner;
  shape.moveTo(-inner, -half);
  shape.lineTo(inner, -half);
  shape.quadraticCurveTo(half, -half, half, -inner);
  shape.lineTo(half, inner);
  shape.quadraticCurveTo(half, half, inner, half);
  shape.lineTo(-inner, half);
  shape.quadraticCurveTo(-half, half, -half, inner);
  shape.lineTo(-half, -inner);
  shape.quadraticCurveTo(-half, -half, -inner, -half);
  return shape;
}

function flatShape(half: number, corner: number, color: string, y: number): THREE.Mesh {
  const geometry = new THREE.ShapeGeometry(roundedRectShape(half, corner), 12);
  geometry.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, flat(color));
  mesh.position.y = y;
  mesh.receiveShadow = true;
  return mesh;
}

function hillHeightAt(x: number, z: number): number {
  const dx = x - WINDMILL_HILL.x;
  const dz = z - WINDMILL_HILL.z;
  const distance = Math.hypot(dx, dz);
  if (distance >= WINDMILL_HILL.radius) return 0;
  const t = 1 - (distance / WINDMILL_HILL.radius) ** 2;
  return WINDMILL_HILL.height * Math.sqrt(Math.max(0, t));
}

/** Platform height inside the quarry, with smooth ramps at each step. */
export function quarryHeightAt(x: number, z: number): number {
  if (x < QUARRY.minX || x > QUARRY.maxX) return 0;
  if (z < QUARRY.northZ) return 0;
  let height = 0;
  for (const step of QUARRY.steps) {
    if (z <= step.z) height = step.high;
  }
  for (const step of QUARRY.steps) {
    const [rampMin, rampMax] = step.rampX;
    if (x < rampMin || x > rampMax) continue;
    const rampLength = QUARRY.rampHalf * 2;
    if (z < step.z || z > step.z + rampLength) continue;
    const t = (z - step.z) / rampLength;
    height = step.high + (step.low - step.high) * t;
  }
  return height;
}

function bridgeHeightAt(x: number, z: number): number {
  if (Math.abs(x) > WORLD.riverHalfWidth + 1.2) return 0;
  for (const bridge of BRIDGES) {
    if (Math.abs(z - bridge.z) <= bridge.width / 2) return 0.15;
  }
  return 0;
}

/** Walkable ground height at a world position. */
export function terrainHeightAt(x: number, z: number): number {
  return Math.max(hillHeightAt(x, z), quarryHeightAt(x, z), bridgeHeightAt(x, z));
}

function buildHill(scene: THREE.Scene): void {
  const geometry = new THREE.SphereGeometry(WINDMILL_HILL.radius, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  geometry.scale(1, WINDMILL_HILL.height / WINDMILL_HILL.radius, 1);
  const mound = solid(geometry, flat(PALETTE.grassLight));
  mound.receiveShadow = true;
  mound.position.set(WINDMILL_HILL.x, 0, WINDMILL_HILL.z);
  scene.add(mound);
}

function buildQuarry(scene: THREE.Scene, collision: CollisionWorld): void {
  const width = QUARRY.maxX - QUARRY.minX;
  const centerX = (QUARRY.minX + QUARRY.maxX) / 2;
  const tiers = [
    { zMin: -29, zMax: QUARRY.southZ, height: QUARRY.steps[0]?.high ?? 1.8 },
    { zMin: -36, zMax: -29, height: QUARRY.steps[1]?.high ?? 3.6 },
    { zMin: QUARRY.northZ, zMax: -36, height: QUARRY.steps[2]?.high ?? 5.4 },
  ];
  for (const tier of tiers) {
    const depth = tier.zMax - tier.zMin;
    const geometry = new THREE.BoxGeometry(width, tier.height + 1.5, depth);
    const rock = solid(geometry, flat(PALETTE.rock));
    rock.position.set(centerX, tier.height - (tier.height + 1.5) / 2, (tier.zMin + tier.zMax) / 2);
    scene.add(rock);
    // A grassy cap on the shelf keeps the quarry from reading as bare concrete.
    const cap = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.4, depth - 0.4), flat(PALETTE.rockLight));
    cap.rotation.x = -Math.PI / 2;
    cap.position.set(centerX, tier.height + 0.01, (tier.zMin + tier.zMax) / 2);
    cap.receiveShadow = true;
    scene.add(cap);
  }

  // Ramps: short stepped wedges on the low side of each cliff.
  for (const step of QUARRY.steps) {
    const [rampMin, rampMax] = step.rampX;
    const rampWidth = rampMax - rampMin;
    const rampLength = QUARRY.rampHalf * 2;
    const slices = 8;
    for (let i = 0; i < slices; i += 1) {
      const z0 = step.z + (i / slices) * rampLength;
      const z1 = step.z + ((i + 1) / slices) * rampLength;
      const top = step.high + (step.low - step.high) * ((i + 0.5) / slices);
      const bottom = step.low - 0.6;
      const geometry = new THREE.BoxGeometry(rampWidth, top - bottom, z1 - z0 + 0.02);
      const slice = solid(geometry, flat(PALETTE.rockDark));
      slice.position.set((rampMin + rampMax) / 2, (top + bottom) / 2, (z0 + z1) / 2);
      scene.add(slice);
    }
  }

  // Collision: cliff faces with a gap at every ramp, plus the outer edges.
  for (const step of QUARRY.steps) {
    const [rampMin, rampMax] = step.rampX;
    collision.addBox(QUARRY.minX, rampMin, step.z - 0.35, step.z + 0.35);
    collision.addBox(rampMax, QUARRY.maxX, step.z - 0.35, step.z + 0.35);
    collision.addBox(rampMin - 0.25, rampMin, step.z, step.z + QUARRY.rampHalf * 2);
    collision.addBox(rampMax, rampMax + 0.25, step.z, step.z + QUARRY.rampHalf * 2);
  }
  collision.addBox(QUARRY.minX - 0.4, QUARRY.minX, QUARRY.northZ, QUARRY.southZ);
  collision.addBox(QUARRY.maxX, QUARRY.maxX + 0.4, QUARRY.northZ, QUARRY.southZ);
  collision.addBox(QUARRY.minX, QUARRY.maxX, QUARRY.northZ - 0.4, QUARRY.northZ);
}

function pathStrip(x1: number, z1: number, x2: number, z2: number, width = 2.6): THREE.Mesh {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const length = Math.hypot(dx, dz);
  const geometry = new THREE.PlaneGeometry(width, length);
  geometry.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, flat(PALETTE.path));
  mesh.position.set((x1 + x2) / 2, 0.018, (z1 + z2) / 2);
  mesh.rotation.y = Math.atan2(dx, dz);
  mesh.receiveShadow = true;
  return mesh;
}

function buildPaths(scene: THREE.Scene): void {
  const paths: Array<[number, number, number, number]> = [
    [-30, 25, 0, 25],
    [0, 25, 26, 25],
    [0, -30, -28, -30],
    [0, -30, 28, -30],
    [-30, 25, -30, -30],
    [28, 25, 28, -30],
    [-30, 0, 0, 0],
    [0, 0, 28, 0],
  ];
  for (const [x1, z1, x2, z2] of paths) scene.add(pathStrip(x1, z1, x2, z2));
}

export function buildTerrain(scene: THREE.Scene, collision: CollisionWorld): void {
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), flat(PALETTE.waterDeep));
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.y = -0.14;
  ocean.receiveShadow = true;
  scene.add(ocean);

  scene.add(flatShape(WORLD.islandHalf + 3, WORLD.islandCorner + 1, PALETTE.sand, -0.03));
  scene.add(flatShape(WORLD.islandHalf, WORLD.islandCorner, PALETTE.grass, 0));

  for (const zone of ZONE_DEFS) {
    scene.add(groundDisc(zone.radius, zone.ground, { x: zone.center.x, z: zone.center.z, y: 0.012 }));
  }

  buildHill(scene);
  buildQuarry(scene, collision);
  buildPaths(scene);
}
