/**
 * The seven placeable homestead structures as procedural low-poly models, plus
 * the manager that mirrors the saved building list into meshes and colliders.
 */

import * as THREE from 'three';
import { BUILDINGS, type BuildingId } from '../logic/data';
import { footprintOf, type PlacedBuilding } from '../logic/building';
import { BUILD_CELL, PALETTE } from './constants';
import { buildCellCenter } from './farmMath';
import { flat, solid } from './materials';
import type { CollisionWorld } from './collision';

interface StructureModel {
  group: THREE.Group;
  /** Rotating part (windmill sails). */
  spin?: THREE.Object3D;
  /** Lantern glass whose emissive rises at dusk. */
  glass?: THREE.MeshLambertMaterial;
  /** Point light switched on at dusk. */
  light?: THREE.PointLight;
}

function fence(width: number): StructureModel {
  const group = new THREE.Group();
  for (const side of [-1, 1]) {
    const post = solid(new THREE.BoxGeometry(0.12, 0.9, 0.12), flat(PALETTE.woodDark));
    post.position.set((side * width) / 2 - side * 0.08, 0.45, 0);
    group.add(post);
  }
  for (const y of [0.35, 0.68]) {
    const rail = solid(new THREE.BoxGeometry(width - 0.12, 0.1, 0.08), flat(PALETTE.woodLight));
    rail.position.y = y;
    group.add(rail);
  }
  return { group };
}

function lanternPost(): StructureModel {
  const group = new THREE.Group();
  const base = solid(new THREE.CylinderGeometry(0.16, 0.2, 0.18, 6), flat(PALETTE.rockDark));
  base.position.y = 0.09;
  group.add(base);
  const post = solid(new THREE.CylinderGeometry(0.06, 0.08, 2.1, 6), flat(PALETTE.woodDark));
  post.position.y = 1.15;
  group.add(post);
  const cap = solid(new THREE.ConeGeometry(0.24, 0.18, 4), flat(PALETTE.woodDark));
  cap.position.y = 2.42;
  cap.rotation.y = Math.PI / 4;
  group.add(cap);
  const glass = new THREE.MeshLambertMaterial({ color: '#ffd590', emissive: '#ffb066', emissiveIntensity: 0, flatShading: true });
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 0.26), glass);
  lamp.position.y = 2.2;
  group.add(lamp);
  const light = new THREE.PointLight('#ffb066', 0, 6);
  light.position.y = 2.2;
  group.add(light);
  return { group, glass, light };
}

function gardenBed(width: number): StructureModel {
  const group = new THREE.Group();
  const frame = solid(new THREE.BoxGeometry(width - 0.1, 0.34, 1.2), flat(PALETTE.woodLight));
  frame.position.y = 0.17;
  group.add(frame);
  const soil = new THREE.Mesh(new THREE.BoxGeometry(width - 0.3, 0.12, 1), flat('#5e3c22'));
  soil.position.y = 0.33;
  soil.receiveShadow = true;
  group.add(soil);
  const colors = ['#7fae52', '#5fa86b', '#e8893a', '#d9534f'];
  const count = Math.max(3, Math.round(width * 2));
  for (let i = 0; i < count; i += 1) {
    const x = -width / 2 + 0.3 + (i / (count - 1)) * (width - 0.6);
    const sprout = solid(new THREE.ConeGeometry(0.1, 0.28, 5), flat(colors[i % colors.length] ?? '#7fae52'));
    sprout.position.set(x, 0.5, (i % 2 === 0 ? 1 : -1) * 0.18);
    group.add(sprout);
  }
  return { group };
}

function storageCrate(): StructureModel {
  const group = new THREE.Group();
  const box = solid(new THREE.BoxGeometry(1.1, 0.9, 1.1), flat(PALETTE.wood));
  box.position.y = 0.45;
  group.add(box);
  for (const y of [0.2, 0.7]) {
    const band = solid(new THREE.BoxGeometry(1.16, 0.1, 1.16), flat(PALETTE.woodDark));
    band.position.y = y;
    group.add(band);
  }
  const lid = solid(new THREE.BoxGeometry(1.16, 0.1, 1.16), flat(PALETTE.woodLight));
  lid.position.y = 0.93;
  group.add(lid);
  return { group };
}

function windmill(width: number): StructureModel {
  const group = new THREE.Group();
  const base = solid(new THREE.CylinderGeometry(width * 0.28, width * 0.34, 0.6, 8), flat(PALETTE.rock));
  base.position.y = 0.3;
  group.add(base);
  const tower = solid(new THREE.CylinderGeometry(width * 0.2, width * 0.3, 2.4, 8), flat('#e6d8bd'));
  tower.position.y = 1.8;
  group.add(tower);
  const cap = solid(new THREE.ConeGeometry(width * 0.26, 0.8, 8), flat('#8a3f2f'));
  cap.position.y = 3.4;
  group.add(cap);
  const door = solid(new THREE.BoxGeometry(0.5, 0.8, 0.1), flat(PALETTE.woodDark));
  door.position.set(0, 0.6, width * 0.29);
  group.add(door);

  const spin = new THREE.Group();
  spin.position.set(0, 2.9, width * 0.22);
  for (let i = 0; i < 4; i += 1) {
    const arm = new THREE.Group();
    const spar = solid(new THREE.BoxGeometry(0.08, 1.5, 0.06), flat(PALETTE.woodLight));
    spar.position.y = 0.75;
    arm.add(spar);
    const sail = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.1, 0.03), flat('#f6ead2', { transparent: true, opacity: 0.9 }));
    sail.position.set(0.28, 0.8, 0.02);
    arm.add(sail);
    arm.rotation.z = (i / 4) * Math.PI * 2;
    spin.add(arm);
  }
  group.add(spin);
  return { group, spin };
}

function craftingBench(width: number): StructureModel {
  const group = new THREE.Group();
  const top = solid(new THREE.BoxGeometry(width - 0.2, 0.14, 1), flat(PALETTE.woodLight));
  top.position.y = 0.9;
  group.add(top);
  for (const side of [-1, 1]) {
    const leg = solid(new THREE.BoxGeometry(0.14, 0.9, 0.8), flat(PALETTE.woodDark));
    leg.position.set((side * (width - 0.5)) / 2, 0.45, 0);
    group.add(leg);
  }
  const vice = solid(new THREE.BoxGeometry(0.3, 0.2, 0.3), flat(PALETTE.iron));
  vice.position.set(-width / 2 + 0.5, 1.07, 0.2);
  group.add(vice);
  const hammer = new THREE.Group();
  const handle = solid(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 5), flat(PALETTE.woodDark));
  handle.rotation.z = Math.PI / 2;
  hammer.add(handle);
  const head = solid(new THREE.BoxGeometry(0.16, 0.12, 0.12), flat(PALETTE.iron));
  head.position.x = 0.28;
  hammer.add(head);
  hammer.position.set(width / 2 - 0.6, 1.03, 0);
  group.add(hammer);
  return { group };
}

/**
 * A structure model at the origin, footprint centred on x/z. The model is
 * always built along x at the unrotated width: callers rotate the whole group
 * by `rotation`, so taking the rotated footprint here too would shrink a 2x1
 * building to half length at 90 and 270 degrees.
 */
export function buildStructureMesh(type: Exclude<BuildingId, 'cottage'>): StructureModel {
  const footprint = footprintOf(type, 0);
  const width = footprint.w * BUILD_CELL;
  switch (type) {
    case 'fence':
      return fence(width);
    case 'lanternPost':
      return lanternPost();
    case 'gardenBed':
      return gardenBed(width);
    case 'storageCrate':
      return storageCrate();
    case 'windmill':
      return windmill(width);
    case 'craftingBench':
      return craftingBench(width);
  }
  throw new Error(`No model for ${type satisfies never}`);
}

interface StructureEntry {
  model: StructureModel;
  collider: ReturnType<CollisionWorld['addBox']>;
}

/** Mirrors `GameState.buildings` into the scene and the collision world. */
export class BuildingsManager {
  private entries: StructureEntry[] = [];
  private time = 0;

  constructor(
    scene: THREE.Scene,
    private readonly collision: CollisionWorld,
    private readonly root = new THREE.Group(),
  ) {
    scene.add(root);
  }

  /** Rebuilds every structure. Cheap at homestead scale (a handful of models). */
  sync(buildings: readonly PlacedBuilding[]): void {
    for (const entry of this.entries) {
      this.root.remove(entry.model.group);
      entry.model.group.traverse((node) => {
        if (node instanceof THREE.Mesh) node.geometry.dispose();
      });
      this.collision.remove(entry.collider);
    }
    this.entries = [];
    for (const building of buildings) {
      const footprint = footprintOf(building.type, building.rotation);
      const center = buildCellCenter(building.x, building.y, footprint.w, footprint.h);
      const model = buildStructureMesh(building.type as Exclude<BuildingId, 'cottage'>);
      model.group.position.set(center.x, 0, center.z);
      model.group.rotation.y = (building.rotation * Math.PI) / 2;
      this.root.add(model.group);
      const minX = center.x - (footprint.w * BUILD_CELL) / 2;
      const minZ = center.z - (footprint.h * BUILD_CELL) / 2;
      const collider = this.collision.addBox(minX, minX + footprint.w * BUILD_CELL, minZ, minZ + footprint.h * BUILD_CELL);
      this.entries.push({ model, collider });
    }
  }

  update(dt: number, night: number): void {
    this.time += dt;
    for (const entry of this.entries) {
      if (entry.model.spin) entry.model.spin.rotation.z = this.time * 0.8;
      if (entry.model.glass) entry.model.glass.emissiveIntensity = night * 1.6;
      if (entry.model.light) entry.model.light.intensity = night * 3.2;
    }
  }
}

/** Human-readable cost line for the build prompt. */
export function structureName(type: BuildingId): string {
  return BUILDINGS[type].name;
}
