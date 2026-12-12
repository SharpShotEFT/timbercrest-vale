/**
 * Chibi shopkeeper NPCs. They idle-bob and turn to face the player when you
 * walk up to their stall.
 */

import * as THREE from 'three';
import { flat } from './materials';

export interface NpcOptions {
  skin: string;
  hair: string;
  outfit: string;
  apron?: string;
  beard?: boolean;
  bun?: boolean;
  scale?: number;
}

export class Npc {
  readonly group = new THREE.Group();
  private readonly body = new THREE.Group();
  private time = Math.random() * 10;

  constructor(options: NpcOptions) {
    const skin = new THREE.MeshLambertMaterial({ color: options.skin, flatShading: true });
    const hair = new THREE.MeshLambertMaterial({ color: options.hair, flatShading: true });
    const outfit = new THREE.MeshLambertMaterial({ color: options.outfit, flatShading: true });
    this.group.add(this.body);

    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.36, 0.15), flat('#4b4038'));
      leg.position.set(side * 0.13, 0.18, 0);
      leg.castShadow = true;
      this.body.add(leg);
    }
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.32), outfit);
    torso.position.y = 0.62;
    torso.castShadow = true;
    this.body.add(torso);
    if (options.apron) {
      const apron = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.05), flat(options.apron));
      apron.position.set(0, 0.58, 0.18);
      this.body.add(apron);
    }
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), skin);
    head.position.y = 1.1;
    head.castShadow = true;
    this.body.add(head);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hair);
    cap.position.y = 1.13;
    this.body.add(cap);
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 5), flat('#2b2118'));
      eye.position.set(side * 0.11, 1.12, 0.29);
      this.body.add(eye);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.34, 0.12), outfit);
      arm.position.set(side * 0.32, 0.64, 0);
      this.body.add(arm);
    }
    if (options.beard) {
      const beard = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.34, 6), hair);
      beard.position.set(0, 0.92, 0.24);
      beard.rotation.x = Math.PI;
      this.body.add(beard);
    }
    if (options.bun) {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), hair);
      bun.position.set(0, 1.36, -0.14);
      this.body.add(bun);
    }
    this.group.scale.setScalar(options.scale ?? 1);
  }

  update(dt: number, playerPosition: THREE.Vector3): void {
    this.time += dt;
    this.body.position.y = Math.sin(this.time * 2.2) * 0.03;
    const dx = playerPosition.x - this.group.position.x;
    const dz = playerPosition.z - this.group.position.z;
    if (Math.hypot(dx, dz) < 9) {
      const target = Math.atan2(dx, dz);
      let delta = target - this.group.rotation.y;
      while (delta > Math.PI) delta -= Math.PI * 2;
      while (delta < -Math.PI) delta += Math.PI * 2;
      this.group.rotation.y += delta * Math.min(1, dt * 4);
    }
  }
}
