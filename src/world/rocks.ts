/**
 * Quarry rocks: harvestable stone, copper, iron and glowing crystal boulders
 * on the terraces, plus instanced pebbles for texture.
 */

import * as THREE from 'three';
import type { RockKind } from '../logic/gathering';
import { PALETTE, QUARRY } from './constants';
import { flat, seededRandom, solid } from './materials';
import { terrainHeightAt } from './terrain';
import type { CollisionWorld } from './collision';
import type { GatherNodeManager } from './gatherNodes';

const ROCK_COLORS: Record<RockKind, { base: string; vein: string; emissive?: string }> = {
  stone: { base: PALETTE.rock, vein: PALETTE.rockLight },
  copper: { base: '#8c7f72', vein: PALETTE.copper },
  iron: { base: '#8a8580', vein: PALETTE.iron },
  crystal: { base: '#5c6a70', vein: PALETTE.crystal, emissive: '#3fb7c4' },
};

export function buildBoulder(kind: RockKind): THREE.Group {
  const group = new THREE.Group();
  const spec = ROCK_COLORS[kind];
  const base = solid(new THREE.IcosahedronGeometry(0.9, 0), flat(spec.base));
  base.scale.set(1, 0.8, 1);
  base.position.y = 0.65;
  group.add(base);
  const chunk = solid(new THREE.IcosahedronGeometry(0.45, 0), flat(spec.base));
  chunk.position.set(0.5, 0.35, 0.2);
  group.add(chunk);

  if (kind === 'crystal') {
    for (let i = 0; i < 4; i += 1) {
      const shard = solid(
        new THREE.ConeGeometry(0.16, 0.7 + i * 0.12, 5),
        flat(spec.vein, { emissive: spec.emissive, emissiveIntensity: 1.2 }),
      );
      shard.position.set(-0.3 + i * 0.2, 1.1 + (i % 2) * 0.25, (i % 2 === 0 ? 1 : -1) * 0.2);
      shard.rotation.z = (i - 1.5) * 0.2;
      group.add(shard);
    }
    const light = new THREE.PointLight('#7fe6ee', 4, 9);
    light.position.y = 1.4;
    group.add(light);
  } else {
    const veinCount = kind === 'stone' ? 2 : 4;
    for (let i = 0; i < veinCount; i += 1) {
      const vein = solid(new THREE.IcosahedronGeometry(0.18, 0), flat(spec.vein, { emissive: kind === 'copper' ? '#5a2e14' : undefined, emissiveIntensity: 0.3 }));
      vein.position.set(Math.cos(i * 2.1) * 0.6, 0.5 + (i % 3) * 0.28, Math.sin(i * 2.1) * 0.55);
      group.add(vein);
    }
  }
  return group;
}

const BOULDER_SPOTS: Array<[RockKind, number, number]> = [
  ['stone', 20, -25],
  ['stone', 27, -24],
  ['stone', 38, -26],
  ['stone', 33, -23],
  ['copper', 23, -27],
  ['copper', 38, -24],
  ['copper', 41, -23],
  ['iron', 20, -32],
  ['iron', 29, -33],
  ['iron', 39, -32],
  ['crystal', 28, -39],
  ['crystal', 34, -38],
  ['crystal', 24, -38],
];

export class QuarryRocks {
  private time = 0;
  private readonly crystals: THREE.Group[] = [];

  constructor(scene: THREE.Scene, collision: CollisionWorld, gather: GatherNodeManager) {
    const random = seededRandom(5);
    for (const [kind, x, z] of BOULDER_SPOTS) {
      const group = buildBoulder(kind);
      const y = terrainHeightAt(x, z);
      group.position.set(x, y, z);
      group.rotation.y = random() * Math.PI * 2;
      scene.add(group);
      gather.add(kind, group);
      collision.addCircle(x, z, 0.95);
      if (kind === 'crystal') this.crystals.push(group);
    }

    const pebbleGeometry = new THREE.IcosahedronGeometry(0.16, 0);
    const pebbleMaterial = flat(PALETTE.rockDark);
    const count = 90;
    const pebbles = new THREE.InstancedMesh(pebbleGeometry, pebbleMaterial, count);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i += 1) {
      const x = QUARRY.minX + random() * (QUARRY.maxX - QUARRY.minX);
      const z = QUARRY.northZ + random() * (QUARRY.southZ - QUARRY.northZ);
      dummy.position.set(x, terrainHeightAt(x, z) + 0.08, z);
      dummy.rotation.set(random() * Math.PI, random() * Math.PI, random() * Math.PI);
      dummy.scale.setScalar(0.5 + random() * 1.2);
      dummy.updateMatrix();
      pebbles.setMatrixAt(i, dummy.matrix);
    }
    pebbles.instanceMatrix.needsUpdate = true;
    scene.add(pebbles);
  }

  update(dt: number): void {
    this.time += dt;
    for (const [index, crystal] of this.crystals.entries()) {
      const light = crystal.children.find((child): child is THREE.PointLight => child instanceof THREE.PointLight);
      if (light) light.intensity = 3.4 + Math.sin(this.time * 2.1 + index) * 0.9;
    }
  }
}
