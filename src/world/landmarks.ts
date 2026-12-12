/**
 * Landmarks visible from spawn. The windmill sits on its hill west of the
 * river and its sails turn gently.
 */

import * as THREE from 'three';
import { PALETTE, WINDMILL_HILL } from './constants';
import { flat, solid } from './materials';
import { terrainHeightAt } from './terrain';
import type { CollisionWorld } from './collision';

export class Windmill {
  readonly group = new THREE.Group();
  private readonly sails = new THREE.Group();
  private time = 0;

  constructor(scene: THREE.Scene, collision: CollisionWorld) {
    const x = WINDMILL_HILL.x;
    const z = WINDMILL_HILL.z;
    const y = terrainHeightAt(x, z);
    this.group.position.set(x, y, z);

    const base = solid(new THREE.CylinderGeometry(0.5, 0.7, 0.8, 8), flat(PALETTE.rock));
    base.position.y = 0.4;
    this.group.add(base);
    const tower = solid(new THREE.CylinderGeometry(1.05, 1.45, 4.2, 8), flat('#e6d8bd'));
    tower.position.y = 2.9;
    this.group.add(tower);
    const band = solid(new THREE.CylinderGeometry(1.1, 1.1, 0.25, 8), flat(PALETTE.woodDark));
    band.position.y = 4.5;
    this.group.add(band);
    const cap = solid(new THREE.ConeGeometry(1.35, 1.4, 8), flat('#8a3f2f'));
    cap.position.y = 5.7;
    this.group.add(cap);
    const door = solid(new THREE.BoxGeometry(0.8, 1.3, 0.2), flat(PALETTE.woodDark));
    door.position.set(0, 0.7, 1.35);
    this.group.add(door);

    this.sails.position.set(0, 4.8, 1.5);
    const hub = solid(new THREE.CylinderGeometry(0.18, 0.18, 0.4, 8), flat(PALETTE.woodDark));
    hub.rotation.x = Math.PI / 2;
    this.sails.add(hub);
    for (let i = 0; i < 4; i += 1) {
      const arm = new THREE.Group();
      const spar = solid(new THREE.BoxGeometry(0.16, 3, 0.1), flat(PALETTE.woodLight));
      spar.position.y = 1.5;
      arm.add(spar);
      const sail = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.2, 0.05), flat('#f6ead2', { transparent: true, opacity: 0.9 }));
      sail.position.set(0.5, 1.5, 0.02);
      arm.add(sail);
      arm.rotation.z = (i / 4) * Math.PI * 2;
      this.sails.add(arm);
    }
    this.group.add(this.sails);
    scene.add(this.group);
    collision.addCircle(x, z, 1.7);
  }

  update(dt: number): void {
    this.time += dt;
    this.sails.rotation.z = this.time * 0.5;
  }
}
