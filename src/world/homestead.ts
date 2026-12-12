/**
 * Riverbank Homestead: the tilled farm plot, the modular build grid, the
 * shipping bin, the campfire and the three cottage tiers.
 */

import * as THREE from 'three';
import { CROPS, type CottageTier, type CropId } from '../logic/data';
import { FARM_COLS, FARM_ROWS, stageOf, type CropStage, type FarmTile } from '../logic/farming';
import { BUILD_CELL, BUILD_ORIGIN, FARM_ORIGIN, FARM_TILE, PALETTE } from './constants';
import { flat, solid } from './materials';
import type { CollisionWorld } from './collision';

const TILE_COLORS = {
  untilled: '#7fa35c',
  tilled: '#8a5a35',
  watered: '#5e3c22',
} as const;

/** A distinct 3D crop for each crop and growth stage. */
function buildCrop(crop: CropId, stage: CropStage): THREE.Group {
  const group = new THREE.Group();
  const def = CROPS[crop];
  const leaf = flat('#5fa86b');

  if (stage === 'sprout') {
    const stem = solid(new THREE.ConeGeometry(0.09, 0.26, 5), leaf);
    stem.position.y = 0.13;
    group.add(stem);
    for (const side of [-1, 1]) {
      const bud = solid(new THREE.ConeGeometry(0.06, 0.13, 4), flat(def.color));
      bud.position.set(side * 0.09, 0.13, 0);
      bud.rotation.z = side * 0.9;
      group.add(bud);
    }
    return group;
  }

  // Every crop gets a leafy base so the stage reads even from a distance.
  for (let i = 0; i < 3; i += 1) {
    const angle = (i / 3) * Math.PI * 2;
    const blade = solid(new THREE.ConeGeometry(0.08, 0.3, 4), leaf);
    blade.position.set(Math.cos(angle) * 0.1, 0.16, Math.sin(angle) * 0.1);
    blade.rotation.z = Math.cos(angle) * 0.6;
    blade.rotation.x = Math.sin(angle) * 0.6;
    group.add(blade);
  }
  if (stage === 'leafy') {
    const bush = solid(new THREE.IcosahedronGeometry(0.24, 0), leaf);
    bush.position.y = 0.3;
    bush.scale.y = 0.8;
    group.add(bush);
    const hint = solid(new THREE.IcosahedronGeometry(0.1, 0), flat(def.color));
    hint.position.set(0.1, 0.4, 0.06);
    group.add(hint);
    return group;
  }

  const glow = flat(def.color, { emissive: def.color, emissiveIntensity: 0.55 });
  if (crop === 'wheat') {
    for (let i = 0; i < 3; i += 1) {
      const stalk = solid(new THREE.CylinderGeometry(0.02, 0.03, 0.7, 4), flat('#c9a84e'));
      stalk.position.set((i - 1) * 0.12, 0.35, (i % 2) * 0.1);
      group.add(stalk);
      const head = solid(new THREE.ConeGeometry(0.08, 0.22, 5), glow);
      head.position.set((i - 1) * 0.12, 0.75, (i % 2) * 0.1);
      group.add(head);
    }
  } else if (crop === 'sweetCorn') {
    const cob = solid(new THREE.CylinderGeometry(0.12, 0.14, 0.5, 7), glow);
    cob.position.y = 0.42;
    group.add(cob);
    for (const side of [-1, 1]) {
      const husk = solid(new THREE.ConeGeometry(0.12, 0.45, 4), leaf);
      husk.position.set(side * 0.1, 0.33, 0);
      husk.rotation.z = side * 0.4;
      group.add(husk);
    }
  } else if (crop === 'strawberry') {
    for (let i = 0; i < 3; i += 1) {
      const berry = solid(new THREE.IcosahedronGeometry(0.11, 0), glow);
      const angle = (i / 3) * Math.PI * 2;
      berry.position.set(Math.cos(angle) * 0.14, 0.26 + i * 0.04, Math.sin(angle) * 0.14);
      group.add(berry);
      const cap = solid(new THREE.ConeGeometry(0.07, 0.08, 4), leaf);
      cap.position.copy(berry.position).add(new THREE.Vector3(0, 0.1, 0));
      group.add(cap);
    }
  } else if (crop === 'pumpkin' || crop === 'goldenMelon') {
    const fruit = solid(new THREE.IcosahedronGeometry(0.32, 0), glow);
    fruit.position.y = 0.3;
    fruit.scale.set(1, 0.78, 1);
    group.add(fruit);
    const stem = solid(new THREE.CylinderGeometry(0.03, 0.04, 0.14, 4), flat('#5a7a3a'));
    stem.position.y = 0.6;
    group.add(stem);
    if (crop === 'goldenMelon') {
      const spark = solid(new THREE.OctahedronGeometry(0.1, 0), glow);
      spark.position.set(0.28, 0.5, 0.1);
      group.add(spark);
    }
  } else {
    // Turnip: a pale bulb half out of the soil with a purple crown.
    const bulb = solid(new THREE.ConeGeometry(0.2, 0.34, 6), glow);
    bulb.rotation.x = Math.PI;
    bulb.position.y = 0.3;
    group.add(bulb);
    const crown = solid(new THREE.CylinderGeometry(0.05, 0.08, 0.12, 5), flat('#b58fc4'));
    crown.position.y = 0.5;
    group.add(crown);
  }
  return group;
}

/** Mirrors the pure farm tiles into 2D soil and 3D crop stages. */
export class FarmPlot {
  readonly group = new THREE.Group();
  private readonly tileMeshes: THREE.Mesh[] = [];
  private readonly cropGroups: THREE.Group[] = [];
  private signature: string[] = [];

  constructor() {
    this.group.position.set(FARM_ORIGIN.x, 0, FARM_ORIGIN.z);
    const geometry = new THREE.PlaneGeometry(FARM_TILE - 0.08, FARM_TILE - 0.08);
    for (let i = 0; i < FARM_COLS * FARM_ROWS; i += 1) {
      const x = (i % FARM_COLS) * FARM_TILE + FARM_TILE / 2;
      const z = Math.floor(i / FARM_COLS) * FARM_TILE + FARM_TILE / 2;
      const mesh = new THREE.Mesh(geometry, flat(TILE_COLORS.untilled));
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(x, 0.025, z);
      mesh.receiveShadow = true;
      this.group.add(mesh);
      this.tileMeshes.push(mesh);
      const crop = new THREE.Group();
      crop.position.set(x, 0.03, z);
      this.group.add(crop);
      this.cropGroups.push(crop);
      this.signature.push('');
    }
    // A low rail around the plot so it reads as a garden.
    for (const [x, z, w, d] of [
      [FARM_COLS * FARM_TILE / 2, -0.4, FARM_COLS * FARM_TILE, 0.12],
      [FARM_COLS * FARM_TILE / 2, FARM_ROWS * FARM_TILE + 0.4, FARM_COLS * FARM_TILE, 0.12],
      [-0.4, FARM_ROWS * FARM_TILE / 2, 0.12, FARM_ROWS * FARM_TILE],
      [FARM_COLS * FARM_TILE + 0.4, FARM_ROWS * FARM_TILE / 2, 0.12, FARM_ROWS * FARM_TILE],
    ] as const) {
      const rail = solid(new THREE.BoxGeometry(w, 0.3, d), flat(PALETTE.wood));
      rail.position.set(x, 0.15, z);
      this.group.add(rail);
    }
  }

  /** Rebuilds only the tiles whose state changed. */
  sync(tiles: readonly FarmTile[]): void {
    tiles.forEach((tile, index) => {
      const signature = `${tile.state}:${tile.watered}:${tile.crop}:${tile.growth}`;
      if (this.signature[index] === signature) return;
      this.signature[index] = signature;
      const mesh = this.tileMeshes[index];
      if (mesh) {
        const color = tile.state === 'untilled' ? TILE_COLORS.untilled : tile.watered ? TILE_COLORS.watered : TILE_COLORS.tilled;
        mesh.material = flat(color);
      }
      const cropGroup = this.cropGroups[index];
      if (!cropGroup) return;
      for (const child of [...cropGroup.children]) {
        cropGroup.remove(child);
        child.traverse((node) => {
          if (node instanceof THREE.Mesh) node.geometry.dispose();
        });
      }
      const stage = stageOf(tile);
      if (!stage || !tile.crop) return;
      cropGroup.add(buildCrop(tile.crop, stage));
    });
  }
}

function buildCampfire(): THREE.Group {
  const group = new THREE.Group();
  for (let i = 0; i < 5; i += 1) {
    const angle = (i / 5) * Math.PI * 2;
    const log = solid(new THREE.CylinderGeometry(0.07, 0.08, 0.7, 5), flat(PALETTE.woodDark));
    log.rotation.z = Math.PI / 2;
    log.rotation.y = angle;
    log.position.set(Math.cos(angle) * 0.2, 0.12, Math.sin(angle) * 0.2);
    group.add(log);
  }
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.6, 5), flat('#ffb066', { emissive: '#ff8a3d', emissiveIntensity: 1.4 }));
  flame.position.y = 0.45;
  group.add(flame);
  const light = new THREE.PointLight('#ffb066', 5, 9);
  light.position.y = 0.8;
  group.add(light);
  return group;
}

function buildTent(): THREE.Group {
  const group = new THREE.Group();
  const tent = solid(new THREE.ConeGeometry(1.6, 2, 5), flat('#e9d6a9'));
  tent.position.y = 1;
  group.add(tent);
  const entrance = solid(new THREE.ConeGeometry(0.5, 0.8, 4), flat('#6b4527'));
  entrance.position.set(0, 0.4, 1.3);
  entrance.rotation.x = Math.PI;
  group.add(entrance);
  return group;
}

function buildCabin(): THREE.Group {
  const group = new THREE.Group();
  const base = solid(new THREE.BoxGeometry(3.6, 2.2, 3), flat(PALETTE.wood));
  base.position.y = 1.1;
  group.add(base);
  const roof = solid(new THREE.ConeGeometry(2.9, 1.8, 4), flat('#8a3f2f'));
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 3;
  group.add(roof);
  const door = solid(new THREE.BoxGeometry(0.7, 1.2, 0.1), flat(PALETTE.woodDark));
  door.position.set(0, 0.6, 1.55);
  group.add(door);
  for (const side of [-1, 1]) {
    const window = solid(new THREE.BoxGeometry(0.6, 0.6, 0.1), flat('#bfe9f7', { emissive: '#ffd590', emissiveIntensity: 0.4 }));
    window.position.set(side * 1.1, 1.4, 1.55);
    group.add(window);
  }
  const chimney = solid(new THREE.BoxGeometry(0.45, 1.1, 0.45), flat(PALETTE.rock));
  chimney.position.set(1, 3.1, -0.7);
  group.add(chimney);
  return group;
}

function buildManor(): THREE.Group {
  const group = new THREE.Group();
  const stone = solid(new THREE.BoxGeometry(5, 1.6, 4.2), flat(PALETTE.rock));
  stone.position.y = 0.8;
  group.add(stone);
  const timber = solid(new THREE.BoxGeometry(4.6, 1.6, 3.8), flat(PALETTE.woodLight));
  timber.position.y = 2.4;
  group.add(timber);
  const roof = solid(new THREE.ConeGeometry(4.2, 2.4, 4), flat('#7d3a2c'));
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 4.4;
  group.add(roof);
  const door = solid(new THREE.BoxGeometry(0.9, 1.5, 0.12), flat(PALETTE.woodDark));
  door.position.set(0, 0.75, 2.15);
  group.add(door);
  for (const side of [-1, 1]) {
    for (const level of [0.9, 2.5]) {
      const window = solid(new THREE.BoxGeometry(0.7, 0.7, 0.12), flat('#bfe9f7', { emissive: '#ffd590', emissiveIntensity: 0.5 }));
      window.position.set(side * 1.5, level, 2.15);
      group.add(window);
    }
  }
  const turret = solid(new THREE.CylinderGeometry(0.7, 0.8, 4.4, 8), flat(PALETTE.rockLight));
  turret.position.set(-2.2, 2.2, -1.4);
  group.add(turret);
  const turretRoof = solid(new THREE.ConeGeometry(0.95, 1.5, 8), flat('#7d3a2c'));
  turretRoof.position.set(-2.2, 5.1, -1.4);
  group.add(turretRoof);
  return group;
}

export interface HomesteadHandles {
  group: THREE.Group;
  farm: FarmPlot;
  binPosition: THREE.Vector3;
  restPosition: THREE.Vector3;
  cottagePosition: THREE.Vector3;
  cottageRestPosition: THREE.Vector3;
  setCottageTier(tier: CottageTier): void;
  setGridVisible(visible: boolean): void;
  update(dt: number, night: number): void;
}

export function buildHomestead(scene: THREE.Scene, collision: CollisionWorld, cottageTier: CottageTier): HomesteadHandles {
  const group = new THREE.Group();
  scene.add(group);
  const farm = new FarmPlot();
  group.add(farm.group);

  // Build grid: faint lines on the ground.
  const points: THREE.Vector3[] = [];
  const width = 10 * BUILD_CELL;
  const depth = 8 * BUILD_CELL;
  for (let col = 0; col <= 10; col += 1) {
    points.push(new THREE.Vector3(BUILD_ORIGIN.x + col * BUILD_CELL, 0.03, BUILD_ORIGIN.z));
    points.push(new THREE.Vector3(BUILD_ORIGIN.x + col * BUILD_CELL, 0.03, BUILD_ORIGIN.z + depth));
  }
  for (let row = 0; row <= 8; row += 1) {
    points.push(new THREE.Vector3(BUILD_ORIGIN.x, 0.03, BUILD_ORIGIN.z + row * BUILD_CELL));
    points.push(new THREE.Vector3(BUILD_ORIGIN.x + width, 0.03, BUILD_ORIGIN.z + row * BUILD_CELL));
  }
  const gridGeometry = new THREE.BufferGeometry().setFromPoints(points);
  const gridMaterial = new THREE.LineBasicMaterial({ color: PALETTE.pathEdge, transparent: true, opacity: 0.4 });
  const grid = new THREE.LineSegments(gridGeometry, gridMaterial);
  grid.visible = false;
  group.add(grid);

  // Shipping bin.
  const bin = new THREE.Group();
  const box = solid(new THREE.BoxGeometry(1.6, 1, 1.2), flat(PALETTE.woodLight));
  box.position.y = 0.5;
  bin.add(box);
  const lid = solid(new THREE.BoxGeometry(1.7, 0.12, 1.3), flat(PALETTE.woodDark));
  lid.position.set(0, 1.1, -0.3);
  lid.rotation.x = -0.35;
  bin.add(lid);
  const binSign = solid(new THREE.BoxGeometry(1.2, 0.35, 0.08), flat('#e9d6a9'));
  binSign.position.set(0, 0.7, 0.64);
  bin.add(binSign);
  bin.position.set(-27, 0, 20);
  group.add(bin);
  collision.addBox(-27.9, -26.1, 19.3, 20.7);

  // Campfire and cottage.
  const rest = new THREE.Group();
  rest.position.set(-24, 0, 29);
  const fire = buildCampfire();
  rest.add(fire);
  group.add(rest);
  collision.addCircle(-24, 29, 0.8);

  const cottage = new THREE.Group();
  cottage.position.set(-21, 0, 32);
  group.add(cottage);
  let currentTier: CottageTier = cottageTier;
  let time = 0;

  const rebuildCottage = (tier: CottageTier): void => {
    for (const child of [...cottage.children]) {
      cottage.remove(child);
      child.traverse((node) => {
        if (node instanceof THREE.Mesh) node.geometry.dispose();
      });
    }
    cottage.add(tier === 1 ? buildTent() : tier === 2 ? buildCabin() : buildManor());
  };
  rebuildCottage(cottageTier);
  collision.addBox(-24, -18, 29.5, 34.5);

  const fireLight = fire.children.find((child): child is THREE.PointLight => child instanceof THREE.PointLight);

  return {
    group,
    farm,
    binPosition: new THREE.Vector3(-27, 0, 20),
    restPosition: new THREE.Vector3(-24, 0, 29),
    cottagePosition: new THREE.Vector3(-21, 0, 32),
    cottageRestPosition: new THREE.Vector3(-21, 0, 28.4),
    setCottageTier(tier: CottageTier): void {
      if (tier === currentTier) return;
      currentTier = tier;
      rebuildCottage(tier);
    },
    setGridVisible(visible: boolean): void {
      grid.visible = visible;
      gridMaterial.opacity = visible ? 0.75 : 0.4;
    },
    update(dt: number, night: number): void {
      time += dt;
      if (fireLight) fireLight.intensity = (4.4 + Math.sin(time * 7) * 1.2) * (1 + night);
    },
  };
}
