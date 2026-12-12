/**
 * The river: water ribbon, sandy banks, drifting sparkles and the footbridges.
 * Banks are colliders everywhere except where a bridge crosses.
 */

import * as THREE from 'three';
import { BRIDGES, PALETTE, WORLD } from './constants';
import { flat, solid } from './materials';
import type { CollisionWorld } from './collision';
import { seededRandom } from './materials';

const RIVER_LENGTH = WORLD.islandHalf * 2;

export class River {
  readonly group = new THREE.Group();
  private readonly sparkleMaterial: THREE.PointsMaterial;
  private readonly sparkles: THREE.Points;
  private readonly sparkleBase: Float32Array;
  private time = 0;

  constructor(scene: THREE.Scene, collision: CollisionWorld) {
    const water = new THREE.Mesh(new THREE.BoxGeometry(WORLD.riverHalfWidth * 2, 0.16, RIVER_LENGTH), flat(PALETTE.water, { transparent: true, opacity: 0.88 }));
    water.position.y = 0.02;
    water.receiveShadow = true;
    this.group.add(water);

    for (const side of [-1, 1]) {
      const bank = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.1, RIVER_LENGTH), flat(PALETTE.sand));
      bank.position.set(side * (WORLD.riverHalfWidth + 0.6), 0.01, 0);
      bank.receiveShadow = true;
      this.group.add(bank);
    }

    const random = seededRandom(7);
    const count = 220;
    const positions = new Float32Array(count * 3);
    this.sparkleBase = new Float32Array(count);
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = (random() - 0.5) * (WORLD.riverHalfWidth * 2 - 0.6);
      positions[i * 3 + 1] = 0.14;
      positions[i * 3 + 2] = (random() - 0.5) * RIVER_LENGTH;
      this.sparkleBase[i] = random() * Math.PI * 2;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.sparkleMaterial = new THREE.PointsMaterial({
      color: PALETTE.waterSparkle,
      size: 0.16,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.sparkles = new THREE.Points(geometry, this.sparkleMaterial);
    this.group.add(this.sparkles);

    for (const bridge of BRIDGES) this.buildBridge(bridge.z, bridge.width);

    // Bank colliders, broken at each bridge deck.
    const spans: Array<[number, number]> = [];
    let cursor = -WORLD.islandHalf;
    const sorted = [...BRIDGES].sort((a, b) => a.z - b.z);
    for (const bridge of sorted) {
      spans.push([cursor, bridge.z - bridge.width / 2 - 0.4]);
      cursor = bridge.z + bridge.width / 2 + 0.4;
    }
    spans.push([cursor, WORLD.islandHalf]);
    for (const side of [-1, 1]) {
      const x = side * (WORLD.riverHalfWidth + 0.6);
      for (const [from, to] of spans) {
        if (to - from <= 0.1) continue;
        collision.addBox(Math.min(x - 0.65, x + 0.65), Math.max(x - 0.65, x + 0.65), from, to);
      }
    }

    scene.add(this.group);
  }

  private buildBridge(z: number, width: number): void {
    const deckWidth = WORLD.riverHalfWidth * 2 + 2.4;
    const planks = 11;
    for (let i = 0; i < planks; i += 1) {
      const x = -deckWidth / 2 + (i + 0.5) * (deckWidth / planks);
      const plank = solid(new THREE.BoxGeometry(deckWidth / planks - 0.04, 0.1, width), flat(i % 2 === 0 ? PALETTE.woodLight : PALETTE.wood));
      plank.position.set(x, 0.1, z);
      this.group.add(plank);
    }
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) {
        const post = solid(new THREE.BoxGeometry(0.14, 1.1, 0.14), flat(PALETTE.woodDark));
        post.position.set((end * deckWidth) / 2, 0.6, z + (side * width) / 2);
        this.group.add(post);
      }
      const rail = solid(new THREE.BoxGeometry(deckWidth, 0.1, 0.1), flat(PALETTE.woodLight));
      rail.position.set(0, 1.1, z + (side * width) / 2);
      this.group.add(rail);
    }
  }

  update(dt: number, night: number): void {
    this.time += dt;
    const attribute = this.sparkles.geometry.getAttribute('position') as THREE.BufferAttribute;
    const array = attribute.array as Float32Array;
    for (let i = 0; i < this.sparkleBase.length; i += 1) {
      const phase = this.sparkleBase[i] ?? 0;
      array[i * 3 + 1] = 0.14 + Math.max(0, Math.sin(this.time * 2 + phase)) * 0.1;
    }
    attribute.needsUpdate = true;
    this.sparkleMaterial.opacity = 0.35 + 0.3 * (1 - night) + Math.sin(this.time * 1.7) * 0.1;
  }
}
