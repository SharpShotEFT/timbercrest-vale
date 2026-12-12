/**
 * Forageables: wild berry bushes and mushrooms in the forest. E picks them,
 * and they grow back after a short timer.
 */

import * as THREE from 'three';
import type { ItemId } from '../logic/data';
import { flat, seededRandom, solid } from './materials';
import { terrainHeightAt } from './terrain';

export type ForageKind = 'berry' | 'mushroom';

export interface ForageSpot {
  kind: ForageKind;
  group: THREE.Group;
  pickables: THREE.Object3D[];
  available: boolean;
  regrowAt: number;
}

const REGROW_MS = 30_000;

function buildBerryBush(): { group: THREE.Group; pickables: THREE.Object3D[] } {
  const group = new THREE.Group();
  const bush = solid(new THREE.IcosahedronGeometry(0.55, 0), flat('#4f7d3c'));
  bush.position.y = 0.5;
  bush.scale.set(1, 0.8, 1);
  group.add(bush);
  const pickables: THREE.Object3D[] = [];
  for (let i = 0; i < 5; i += 1) {
    const angle = (i / 5) * Math.PI * 2;
    const berry = solid(new THREE.IcosahedronGeometry(0.08, 0), flat('#d9534f'));
    berry.position.set(Math.cos(angle) * 0.45, 0.55 + (i % 2) * 0.2, Math.sin(angle) * 0.45);
    group.add(berry);
    pickables.push(berry);
  }
  return { group, pickables };
}

function buildMushroom(): { group: THREE.Group; pickables: THREE.Object3D[] } {
  const group = new THREE.Group();
  const stem = solid(new THREE.CylinderGeometry(0.06, 0.08, 0.26, 6), flat('#f3e6cf'));
  stem.position.y = 0.13;
  group.add(stem);
  const cap = solid(new THREE.SphereGeometry(0.18, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), flat('#c96b4a'));
  cap.position.y = 0.26;
  group.add(cap);
  for (const [x, z] of [
    [0.08, 0.05],
    [-0.06, 0.09],
  ] as const) {
    const dot = solid(new THREE.SphereGeometry(0.035, 5, 4), flat('#f6ead2'));
    dot.position.set(x, 0.31, z);
    group.add(dot);
  }
  return { group, pickables: [group] };
}

export class Forageables {
  readonly spots: ForageSpot[] = [];

  constructor(scene: THREE.Scene) {
    const random = seededRandom(13);
    const placements: Array<[ForageKind, number, number]> = [
      ['berry', -36, -27],
      ['berry', -25, -32],
      ['berry', -33, -39],
      ['berry', -21, -22],
      ['berry', -40, -34],
      ['berry', -12, 10],
      ['mushroom', -38, -25],
      ['mushroom', -27, -28],
      ['mushroom', -31, -36],
      ['mushroom', -22, -38],
      ['mushroom', -42, -30],
      ['mushroom', -16, -8],
    ];
    for (const [kind, x, z] of placements) {
      const built = kind === 'berry' ? buildBerryBush() : buildMushroom();
      built.group.position.set(x, terrainHeightAt(x, z), z);
      built.group.rotation.y = random() * Math.PI * 2;
      scene.add(built.group);
      this.spots.push({ kind, group: built.group, pickables: built.pickables, available: true, regrowAt: 0 });
    }
  }

  nearest(position: THREE.Vector3, range = 2.2): ForageSpot | null {
    let best: ForageSpot | null = null;
    let bestDistance = range;
    for (const spot of this.spots) {
      if (!spot.available) continue;
      const distance = Math.hypot(spot.group.position.x - position.x, spot.group.position.z - position.z);
      if (distance < bestDistance) {
        best = spot;
        bestDistance = distance;
      }
    }
    return best;
  }

  harvest(spot: ForageSpot, now: number): ItemId | null {
    if (!spot.available) return null;
    spot.available = false;
    spot.regrowAt = now + REGROW_MS;
    for (const pickable of spot.pickables) pickable.visible = false;
    return spot.kind === 'berry' ? 'berry' : 'mushroom';
  }

  update(now: number): void {
    for (const spot of this.spots) {
      if (!spot.available && now >= spot.regrowAt) {
        spot.available = true;
        for (const pickable of spot.pickables) pickable.visible = true;
      }
    }
  }
}
