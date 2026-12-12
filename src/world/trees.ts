/**
 * Trees: hand-built pine, birch and ancient oak models, instanced filler
 * groves that sway in the breeze, and harvestable trunks registered with the
 * gathering system.
 */

import * as THREE from 'three';
import type { GatherNodeKind } from '../logic/gathering';
import { PALETTE, insideIsland } from './constants';
import { flat, seededRandom, solid } from './materials';
import { terrainHeightAt } from './terrain';
import type { CollisionWorld } from './collision';
import type { GatherNodeManager } from './gatherNodes';

export type TreeKind = 'pine' | 'birch' | 'ancientOak';

const TREE_STATS: Record<TreeKind, { trunk: number; height: number; scale: number; collider: number }> = {
  pine: { trunk: 0.24, height: 1.8, scale: 1, collider: 0.42 },
  birch: { trunk: 0.16, height: 2.2, scale: 0.95, collider: 0.36 },
  ancientOak: { trunk: 0.5, height: 2.8, scale: 1.25, collider: 0.72 },
};

/** A detailed harvestable tree. */
export function buildTree(kind: TreeKind): THREE.Group {
  const group = new THREE.Group();
  const stats = TREE_STATS[kind];
  if (kind === 'pine') {
    const trunk = solid(new THREE.CylinderGeometry(0.14, stats.trunk, stats.height, 5), flat(PALETTE.wood));
    trunk.position.y = stats.height / 2;
    group.add(trunk);
    const layers = [
      { r: 1.15, h: 2.2, y: 2.1, color: PALETTE.leafPine },
      { r: 0.85, h: 1.7, y: 3.1, color: '#4a8c55' },
      { r: 0.5, h: 1.2, y: 3.9, color: '#569a60' },
    ];
    for (const layer of layers) {
      const cone = solid(new THREE.ConeGeometry(layer.r, layer.h, 6), flat(layer.color));
      cone.position.y = layer.y;
      group.add(cone);
    }
  } else if (kind === 'birch') {
    const trunk = solid(new THREE.CylinderGeometry(0.11, stats.trunk, stats.height, 5), flat('#e8e2d4'));
    trunk.position.y = stats.height / 2;
    group.add(trunk);
    for (let i = 0; i < 4; i += 1) {
      const ring = solid(new THREE.CylinderGeometry(0.125, 0.13, 0.06, 5), flat('#4b4038'));
      ring.position.y = 0.4 + i * 0.45;
      group.add(ring);
    }
    const canopy = solid(new THREE.IcosahedronGeometry(1.05, 0), flat(PALETTE.leafBirch));
    canopy.position.y = 2.9;
    group.add(canopy);
    const top = solid(new THREE.IcosahedronGeometry(0.65, 0), flat('#93c162'));
    top.position.set(0.35, 3.6, 0.1);
    group.add(top);
  } else {
    const trunk = solid(new THREE.CylinderGeometry(0.3, stats.trunk, stats.height, 6), flat(PALETTE.woodDark));
    trunk.position.y = stats.height / 2;
    group.add(trunk);
    for (const [x, y, z, r] of [
      [0, 3.3, 0, 1.6],
      [-1, 2.9, 0.4, 1.0],
      [0.9, 3.0, -0.5, 0.95],
      [0.2, 4.2, 0.2, 0.9],
    ] as const) {
      const blob = solid(new THREE.IcosahedronGeometry(r, 0), flat(PALETTE.leafOak));
      blob.position.set(x, y, z);
      group.add(blob);
    }
    const root = solid(new THREE.CylinderGeometry(0.55, 0.75, 0.4, 6), flat(PALETTE.woodDark));
    root.position.y = 0.2;
    group.add(root);
  }
  group.scale.setScalar(stats.scale);
  return group;
}

interface TreeSpot {
  x: number;
  z: number;
  scale: number;
  phase: number;
}

interface SwayLayer {
  mesh: THREE.InstancedMesh;
  spots: TreeSpot[];
}

const FILLER_COUNT = 62;

/** Decorative instanced groves plus every harvestable tree in the valley. */
export class ForestTrees {
  private readonly layers: SwayLayer[] = [];
  private readonly dummy = new THREE.Object3D();
  private time = 0;

  constructor(scene: THREE.Scene, collision: CollisionWorld, gather: GatherNodeManager) {
    const random = seededRandom(21);
    const spots: Record<TreeKind, TreeSpot[]> = { pine: [], birch: [], ancientOak: [] };
    const taken: Array<{ x: number; z: number; r: number }> = [];
    const harvestSpots: Array<[TreeKind, number, number]> = [
      ['pine', -36, -24],
      ['pine', -24, -27],
      ['pine', -33, -37],
      ['pine', -22, -36],
      ['pine', -40, -31],
      ['pine', -27, -20],
      ['birch', -38, -20],
      ['birch', -20, -31],
      ['birch', -34, -30],
      ['birch', -26, -40],
      ['birch', -42, -26],
      ['ancientOak', -30, -34],
      ['ancientOak', -23, -23],
      ['ancientOak', -38, -39],
      ['pine', -18, 12],
      ['birch', -8, 14],
    ];
    for (const [, x, z] of harvestSpots) taken.push({ x, z, r: 1.5 });

    const clear = (x: number, z: number, r: number): boolean => {
      if (Math.abs(x) < 7) return false; // river
      if (Math.abs(x + 30) < 2.4 && z > -34) return false; // west path
      for (const other of taken) if (Math.hypot(x - other.x, z - other.z) < r + other.r) return false;
      return true;
    };

    for (let i = 0; i < FILLER_COUNT; i += 1) {
      const angle = random() * Math.PI * 2;
      const radius = 4 + random() * 19;
      let x = -30 + Math.cos(angle) * radius;
      let z = -30 + Math.sin(angle) * radius;
      if (i > 46) {
        // A few outliers west of the river so the wilds are not empty.
        x = -44 + random() * 20;
        z = -12 + random() * 46;
      }
      if (!clear(x, z, 1.4)) continue;
      if (!insideIsland(x, z, 2)) continue;
      const roll = random();
      const kind: TreeKind = roll < 0.55 ? 'pine' : roll < 0.85 ? 'birch' : 'ancientOak';
      const spot = { x, z, scale: 0.75 + random() * 0.5, phase: random() * Math.PI * 2 };
      spots[kind].push(spot);
      taken.push({ x, z, r: 1.3 });
      collision.addCircle(x, z, TREE_STATS[kind].collider * spot.scale);
    }

    // Instanced filler: one trunk and one canopy layer per kind.
    for (const kind of ['pine', 'birch', 'ancientOak'] as const) {
      const kindSpots = spots[kind];
      if (kindSpots.length === 0) continue;
      const trunkGeometry =
        kind === 'pine'
          ? new THREE.CylinderGeometry(0.14, 0.24, 1.8, 5).translate(0, 0.9, 0)
          : kind === 'birch'
            ? new THREE.CylinderGeometry(0.1, 0.16, 2.1, 5).translate(0, 1.05, 0)
            : new THREE.CylinderGeometry(0.3, 0.5, 2.6, 6).translate(0, 1.3, 0);
      const canopyGeometry =
        kind === 'pine'
          ? new THREE.ConeGeometry(1.15, 3.4, 6).translate(0, 3.0, 0)
          : kind === 'birch'
            ? new THREE.IcosahedronGeometry(1.05, 0).translate(0, 2.8, 0)
            : new THREE.IcosahedronGeometry(1.7, 0).translate(0, 3.4, 0);
      const trunkMesh = new THREE.InstancedMesh(trunkGeometry, flat(PALETTE.wood), kindSpots.length);
      const canopyMesh = new THREE.InstancedMesh(
        canopyGeometry,
        flat(kind === 'pine' ? PALETTE.leafPine : kind === 'birch' ? PALETTE.leafBirch : PALETTE.leafOak),
        kindSpots.length,
      );
      canopyMesh.castShadow = true;
      trunkMesh.castShadow = true;
      trunkMesh.receiveShadow = true;
      scene.add(trunkMesh, canopyMesh);
      this.layers.push({ mesh: trunkMesh, spots: kindSpots }, { mesh: canopyMesh, spots: kindSpots });
    }

    // Harvestable trees near the forest clearing and along the paths.
    for (const [kind, x, z] of harvestSpots) {
      const group = buildTree(kind);
      group.position.set(x, terrainHeightAt(x, z), z);
      group.rotation.y = random() * Math.PI * 2;
      scene.add(group);
      gather.add(kind as GatherNodeKind, group);
      collision.addCircle(x, z, TREE_STATS[kind].collider);
    }

    this.update(0);
  }

  update(dt: number): void {
    this.time += dt;
    for (const layer of this.layers) {
      for (let i = 0; i < layer.spots.length; i += 1) {
        const spot = layer.spots[i];
        if (!spot) continue;
        this.dummy.position.set(spot.x, 0, spot.z);
        this.dummy.rotation.set(0, 0, Math.sin(this.time * 1.1 + spot.phase) * 0.025);
        this.dummy.scale.setScalar(spot.scale);
        this.dummy.updateMatrix();
        layer.mesh.setMatrixAt(i, this.dummy.matrix);
      }
      layer.mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
