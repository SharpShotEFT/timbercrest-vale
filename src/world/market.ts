/**
 * Cobblestone Market Square: plaza, fountain, bunting, the two walk-up vendor
 * stalls with their signs and props, the shopkeeper NPCs and the clock tower.
 */

import * as THREE from 'three';
import { PALETTE } from './constants';
import { flat, groundDisc, solid } from './materials';
import type { CollisionWorld } from './collision';
import { buildSign, clockTexture } from './signs';
import { Npc } from './npc';

export interface MarketHandles {
  group: THREE.Group;
  bram: Npc;
  lina: Npc;
  bramPosition: THREE.Vector3;
  linaPosition: THREE.Vector3;
  update(dt: number, playerPosition: THREE.Vector3): void;
}

const MARKET_CENTER = { x: 28, z: 25 };

function buildFountain(collision: CollisionWorld): THREE.Group {
  const group = new THREE.Group();
  const base = solid(new THREE.CylinderGeometry(2.2, 2.4, 0.5, 12), flat(PALETTE.cobbleDark));
  base.position.y = 0.25;
  group.add(base);
  const rim = solid(new THREE.CylinderGeometry(2.25, 2.25, 0.16, 12), flat(PALETTE.rockLight));
  rim.position.y = 0.55;
  group.add(rim);
  const water = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 1.95, 0.1, 12), flat(PALETTE.water, { transparent: true, opacity: 0.85 }));
  water.position.y = 0.6;
  group.add(water);
  const pillar = solid(new THREE.CylinderGeometry(0.28, 0.36, 1.7, 8), flat(PALETTE.rockLight));
  pillar.position.y = 1.4;
  group.add(pillar);
  const top = solid(new THREE.IcosahedronGeometry(0.36, 0), flat(PALETTE.rockLight));
  top.position.y = 2.3;
  group.add(top);
  collision.addCircle(MARKET_CENTER.x, MARKET_CENTER.z, 2.5);
  return group;
}

function bunting(parent: THREE.Group, x1: number, z1: number, x2: number, z2: number): void {
  const colors = ['#d9534f', '#f2c14e', '#5fa86b', '#5a8fc2', '#d98aa8'];
  const points: THREE.Vector3[] = [];
  const segments = 12;
  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const x = x1 + (x2 - x1) * t;
    const z = z1 + (z2 - z1) * t;
    const y = 2.9 - Math.sin(t * Math.PI) * 0.5;
    points.push(new THREE.Vector3(x, y, z));
  }
  const ropeGeometry = new THREE.BufferGeometry().setFromPoints(points);
  const rope = new THREE.Line(ropeGeometry, new THREE.LineBasicMaterial({ color: PALETTE.ink }));
  parent.add(rope);
  for (let i = 1; i < segments; i += 2) {
    const point = points[i];
    if (!point) continue;
    const flag = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 3), flat(colors[i % colors.length] ?? '#d9534f'));
    flag.rotation.x = Math.PI;
    flag.position.copy(point);
    flag.position.y -= 0.16;
    parent.add(flag);
  }
  for (const [x, z] of [
    [x1, z1],
    [x2, z2],
  ] as const) {
    const post = solid(new THREE.CylinderGeometry(0.08, 0.1, 3, 6), flat(PALETTE.woodDark));
    post.position.set(x, 1.5, z);
    parent.add(post);
  }
}

function buildBramStall(collision: CollisionWorld): THREE.Group {
  const group = new THREE.Group();
  group.position.set(20, 0, 25);
  group.rotation.y = Math.PI / 2; // face east toward the fountain

  const counter = solid(new THREE.BoxGeometry(3.2, 0.9, 0.7), flat(PALETTE.wood));
  counter.position.set(0, 0.45, 0.9);
  group.add(counter);
  const top = solid(new THREE.BoxGeometry(3.4, 0.12, 0.9), flat(PALETTE.woodLight));
  top.position.set(0, 0.96, 0.9);
  group.add(top);

  for (const side of [-1, 1]) {
    const post = solid(new THREE.BoxGeometry(0.14, 3, 0.14), flat(PALETTE.woodDark));
    post.position.set(side * 1.6, 1.5, -0.3);
    group.add(post);
  }
  for (let i = 0; i < 6; i += 1) {
    const stripe = solid(new THREE.BoxGeometry(0.56, 0.08, 1.9), flat(i % 2 === 0 ? '#c96b4a' : PALETTE.cream));
    stripe.position.set(-1.4 + i * 0.56, 2.7, 0.25);
    stripe.rotation.x = -0.12;
    group.add(stripe);
  }

  // Forge with glowing embers and an anvil on a stump.
  const forge = solid(new THREE.BoxGeometry(1.1, 0.9, 0.9), flat(PALETTE.rockDark));
  forge.position.set(-1.1, 0.45, -0.1);
  group.add(forge);
  const embers = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.08, 0.5), flat('#ff8a3d', { emissive: '#ff6a1f', emissiveIntensity: 1.6 }));
  embers.position.set(-1.1, 0.94, -0.1);
  group.add(embers);
  const forgeLight = new THREE.PointLight('#ff9a4d', 5, 7);
  forgeLight.position.set(-1.1, 1.5, -0.1);
  group.add(forgeLight);

  const stump = solid(new THREE.CylinderGeometry(0.28, 0.32, 0.5, 7), flat(PALETTE.woodDark));
  stump.position.set(0.9, 0.25, -0.1);
  group.add(stump);
  const anvil = solid(new THREE.BoxGeometry(0.5, 0.22, 0.24), flat('#5c6266'));
  anvil.position.set(0.9, 0.62, -0.1);
  group.add(anvil);
  const anvilTop = solid(new THREE.BoxGeometry(0.3, 0.12, 0.42), flat('#6f767a'));
  anvilTop.position.set(0.98, 0.75, -0.1);
  group.add(anvilTop);

  const sign = buildSign(["Bram's Toolsmith", '& Outfitter'], { width: 3.2, boardHeight: 0.9, postHeight: 3.2, background: PALETTE.cream });
  sign.position.set(0, 0, 0.2);
  group.add(sign);

  collision.addBox(18.5, 21.5, 23.8, 26.2);
  return group;
}

function buildLinaStall(collision: CollisionWorld): THREE.Group {
  const group = new THREE.Group();
  group.position.set(36, 0, 25);
  group.rotation.y = -Math.PI / 2; // face west toward the fountain

  const counter = solid(new THREE.BoxGeometry(3.2, 0.9, 0.7), flat('#b98a5e'));
  counter.position.set(0, 0.45, 0.9);
  group.add(counter);
  const top = solid(new THREE.BoxGeometry(3.4, 0.12, 0.9), flat('#d9ab7c'));
  top.position.set(0, 0.96, 0.9);
  group.add(top);

  for (const side of [-1, 1]) {
    const post = solid(new THREE.BoxGeometry(0.14, 3, 0.14), flat('#8a5a35'));
    post.position.set(side * 1.6, 1.5, -0.3);
    group.add(post);
  }
  const awningColors = ['#d98aa8', PALETTE.cream, '#5a8fc2', PALETTE.cream, '#5fa86b', PALETTE.cream];
  for (let i = 0; i < 6; i += 1) {
    const stripe = solid(new THREE.BoxGeometry(0.56, 0.08, 1.9), flat(awningColors[i] ?? PALETTE.cream));
    stripe.position.set(-1.4 + i * 0.56, 2.7, 0.25);
    stripe.rotation.x = -0.12;
    group.add(stripe);
  }

  // Fabric bolts and a dress form.
  const boltColors = ['#d98aa8', '#5a8fc2', '#5fa86b', '#f2c14e'];
  boltColors.forEach((color, index) => {
    const bolt = solid(new THREE.CylinderGeometry(0.14, 0.14, 0.6, 8), flat(color));
    bolt.rotation.z = Math.PI / 2;
    bolt.position.set(-1 + index * 0.55, 1.1, 0.85);
    group.add(bolt);
  });
  const form = new THREE.Group();
  const stand = solid(new THREE.CylinderGeometry(0.05, 0.14, 0.7, 6), flat(PALETTE.woodDark));
  stand.position.y = 0.35;
  form.add(stand);
  const dress = solid(new THREE.ConeGeometry(0.32, 0.8, 8), flat('#d98aa8'));
  dress.position.y = 1.05;
  form.add(dress);
  const bodice = solid(new THREE.CylinderGeometry(0.18, 0.26, 0.4, 8), flat('#c2708f'));
  bodice.position.y = 1.6;
  form.add(bodice);
  form.position.set(1.1, 0, 0.2);
  group.add(form);

  const sign = buildSign(["Lina's Tailor", '& Cosmetic Boutique'], { width: 3.2, boardHeight: 0.9, postHeight: 3.2, background: '#fdeef3' });
  sign.position.set(0, 0, 0.2);
  group.add(sign);

  collision.addBox(34.5, 37.5, 23.8, 26.2);
  return group;
}

function buildClockTower(collision: CollisionWorld): THREE.Group {
  const group = new THREE.Group();
  group.position.set(38, 0, 14);
  const base = solid(new THREE.BoxGeometry(3.2, 1.2, 3.2), flat(PALETTE.cobbleDark));
  base.position.y = 0.6;
  group.add(base);
  const tower = solid(new THREE.BoxGeometry(2.6, 7, 2.6), flat('#e6d8bd'));
  tower.position.y = 4.7;
  group.add(tower);
  const trim = solid(new THREE.BoxGeometry(3, 0.3, 3), flat(PALETTE.woodDark));
  trim.position.y = 8.2;
  group.add(trim);
  const roof = solid(new THREE.ConeGeometry(2.4, 2.2, 4), flat('#8a5a35'));
  roof.position.y = 9.4;
  roof.rotation.y = Math.PI / 4;
  group.add(roof);
  const faceMaterial = new THREE.MeshLambertMaterial({ map: clockTexture() });
  for (const side of [-1, 1]) {
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.85, 16), faceMaterial);
    face.position.set(0, 6.2, side * 1.32);
    if (side === -1) face.rotation.y = Math.PI;
    group.add(face);
  }
  collision.addBox(36.4, 39.6, 12.4, 15.6);
  return group;
}

export function buildMarket(scene: THREE.Scene, collision: CollisionWorld): MarketHandles {
  const group = new THREE.Group();
  scene.add(group);

  group.add(groundDisc(13, PALETTE.cobble, { x: MARKET_CENTER.x, z: MARKET_CENTER.z, y: 0.02, segments: 40 }));
  const inner = groundDisc(8.5, '#b6afa6', { x: MARKET_CENTER.x, z: MARKET_CENTER.z, y: 0.03, segments: 36 });
  group.add(inner);
  for (let i = 0; i < 20; i += 1) {
    const angle = (i / 20) * Math.PI * 2;
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 0.06, 6), flat(i % 2 === 0 ? PALETTE.cobbleDark : '#bdb6ad'));
    stone.position.set(MARKET_CENTER.x + Math.cos(angle) * 11, 0.04, MARKET_CENTER.z + Math.sin(angle) * 11);
    stone.receiveShadow = true;
    group.add(stone);
  }

  const fountain = buildFountain(collision);
  fountain.position.set(MARKET_CENTER.x, 0, MARKET_CENTER.z);
  group.add(fountain);

  bunting(group, 19, 16, 37, 16);
  bunting(group, 19, 34, 37, 34);
  bunting(group, 18, 16, 18, 34);

  group.add(buildBramStall(collision));
  group.add(buildLinaStall(collision));
  group.add(buildClockTower(collision));

  // Lamp posts and planters around the plaza edge.
  for (const [x, z] of [
    [21, 17],
    [35, 17],
    [21, 33],
    [35, 33],
  ] as const) {
    const post = solid(new THREE.CylinderGeometry(0.08, 0.12, 2.6, 6), flat(PALETTE.woodDark));
    post.position.set(x, 1.3, z);
    group.add(post);
    const lamp = new THREE.Mesh(new THREE.IcosahedronGeometry(0.18, 0), flat('#ffd590', { emissive: '#ffb066', emissiveIntensity: 1.1 }));
    lamp.position.set(x, 2.7, z);
    group.add(lamp);
    collision.addCircle(x, z, 0.25);
  }

  const bram = new Npc({ skin: '#e0a878', hair: '#4b4038', outfit: '#8a5a35', apron: '#6b4527', beard: true, scale: 1.05 });
  bram.group.position.set(20, 0.05, 25);
  group.add(bram.group);
  const lina = new Npc({ skin: '#f6d7c0', hair: '#c26a35', outfit: '#d98aa8', apron: '#fdeef3', bun: true, scale: 0.98 });
  lina.group.position.set(36, 0.05, 25);
  group.add(lina.group);

  return {
    group,
    bram,
    lina,
    bramPosition: new THREE.Vector3(20, 0, 25),
    linaPosition: new THREE.Vector3(36, 0, 25),
    update(dt: number, playerPosition: THREE.Vector3): void {
      bram.update(dt, playerPosition);
      lina.update(dt, playerPosition);
    },
  };
}
