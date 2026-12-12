import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { defaultCosmetics } from '../src/logic/data';
import { CollisionWorld, overlaps, pushOut } from '../src/world/collision';
import { Hotbar, HOTBAR_SLOTS } from '../src/world/hotbar';
import { BUILD_CELL, BUILD_AREA, FARM_ORIGIN, FARM_TILE, insideIsland, inHomestead, zoneAt } from '../src/world/constants';
import { quarryHeightAt } from '../src/world/terrain';
import { groundDisc } from '../src/world/materials';
import { buildStructureMesh } from '../src/world/buildings';
import { PlayerAvatar } from '../src/world/player';
import { frameForBox } from '../src/ui/avatarPreview';

describe('collision world', () => {
  it('pushes a circle out of another circle', () => {
    const resolved = pushOut({ kind: 'circle', x: 0, z: 0, r: 1 }, 0.4, 0, 0.4);
    expect(Math.hypot(resolved.x, resolved.z)).toBeCloseTo(1.4);
  });

  it('pushes a circle out of a box through its nearest face', () => {
    const resolved = pushOut({ kind: 'aabb', minX: 2, maxX: 4, minZ: 2, maxZ: 4 }, 2.1, 3, 0.5);
    expect(resolved.x).toBeCloseTo(1.5);
    expect(resolved.z).toBe(3);
  });

  it('reports overlaps and resolves them', () => {
    const world = new CollisionWorld({ half: 50, corner: 14 });
    world.addCircle(0, 0, 1);
    expect(overlaps({ kind: 'circle', x: 0, z: 0, r: 1 }, 0.5, 0, 0.4)).toBe(true);
    expect(world.blocked(0.5, 0, 0.4)).toBe(true);
    const resolved = world.resolve(0.5, 0, 0.4);
    expect(Math.hypot(resolved.x, resolved.z)).toBeGreaterThanOrEqual(1.399);
    expect(world.blocked(resolved.x, resolved.z, 0.4)).toBe(false);
  });

  it('keeps the walker inside the rounded island bounds', () => {
    const world = new CollisionWorld({ half: 50, corner: 14 });
    expect(world.insideBounds(0, 0, 0.4)).toBe(true);
    expect(world.insideBounds(60, 60, 0.4)).toBe(false);
    const resolved = world.resolve(60, 0, 0.4);
    expect(resolved.x).toBeCloseTo(49.6);
    // A point well inside the island must not be pulled toward a corner.
    const inside = world.resolve(-20, 5, 0.4);
    expect(inside.x).toBeCloseTo(-20);
    expect(inside.z).toBeCloseTo(5);
  });
});

describe('hotbar', () => {
  it('starts on the axe and selects valid slots', () => {
    const hotbar = new Hotbar();
    expect(hotbar.current.id).toBe('axe');
    expect(hotbar.select(1).id).toBe('pickaxe');
    expect(hotbar.index).toBe(1);
  });

  it('ignores out-of-range slots', () => {
    const hotbar = new Hotbar();
    hotbar.select(HOTBAR_SLOTS.length + 3);
    expect(hotbar.index).toBe(0);
    hotbar.select(-1);
    expect(hotbar.index).toBe(0);
  });
});

function boxCorners(box: THREE.Box3): THREE.Vector3[] {
  const corners: THREE.Vector3[] = [];
  for (const x of [box.min.x, box.max.x]) {
    for (const y of [box.min.y, box.max.y]) {
      for (const z of [box.min.z, box.max.z]) corners.push(new THREE.Vector3(x, y, z));
    }
  }
  return corners;
}

describe('preview framing', () => {
  it('fits a wizard hat and fairy wings inside the preview camera', () => {
    const avatar = new PlayerAvatar();
    const look = defaultCosmetics();
    avatar.setLook({ ...look, equipped: { hat: 'hat_wizard', outfit: 'outfit_royalCoat', back: 'back_fairyWings' } });
    avatar.root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(avatar.root);
    // The preview canvas on a 1280x720 screen is about 268x444.
    const frame = frameForBox(box, 32, 268 / 444);
    const camera = new THREE.PerspectiveCamera(32, 268 / 444, 0.1, 20);
    camera.position.copy(frame.position);
    camera.lookAt(frame.target);
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    for (const corner of boxCorners(box)) {
      const ndc = corner.clone().project(camera);
      expect(Math.abs(ndc.y)).toBeLessThan(0.95);
      expect(Math.abs(ndc.x)).toBeLessThan(0.95);
    }
  });
});

describe('world layout', () => {
  it('finds each zone at its centre and nothing in the wilds', () => {
    expect(zoneAt(-30, 25)).toBe('homestead');
    expect(zoneAt(-30, -30)).toBe('forest');
    expect(zoneAt(30, -30)).toBe('quarry');
    expect(zoneAt(28, 25)).toBe('market');
    expect(zoneAt(0, 0)).toBeNull();
  });

  it('knows the walkable island from the surrounding water', () => {
    expect(insideIsland(0, 0)).toBe(true);
    expect(insideIsland(-30, 25)).toBe(true);
    expect(insideIsland(55, 0)).toBe(false);
    expect(insideIsland(50, 50)).toBe(false);
  });

  it('counts the whole build grid as homestead, apart from the farm plot', () => {
    // The southern rows of the grid sit outside the zone circle.
    expect(zoneAt(BUILD_AREA.maxX, BUILD_AREA.maxZ)).toBeNull();
    for (const [x, z] of [
      [BUILD_AREA.minX, BUILD_AREA.minZ],
      [BUILD_AREA.maxX, BUILD_AREA.maxZ],
      [BUILD_AREA.minX, BUILD_AREA.maxZ],
      [BUILD_AREA.maxX, BUILD_AREA.minZ],
    ] as const) {
      expect(inHomestead(x, z)).toBe(true);
    }
    expect(inHomestead(-30, 25)).toBe(true);
    expect(inHomestead(0, 0)).toBe(false);
    // The farm plot is its own homestead area and never inside the build grid.
    expect(BUILD_AREA.minZ).toBeGreaterThan(FARM_ORIGIN.z + 6 * FARM_TILE);
  });

  it('places a ground disc at the centre it is given', () => {
    const atMarket = groundDisc(13, '#a9a29a', { x: 28, z: 25, y: 0.02 });
    expect([atMarket.position.x, atMarket.position.y, atMarket.position.z]).toEqual([28, 0.02, 25]);
    const atOrigin = groundDisc(4, '#ffffff');
    expect([atOrigin.position.x, atOrigin.position.z]).toEqual([0, 0]);
  });

  it('keeps a 2x1 structure its full length when the group is rotated', () => {
    const model = buildStructureMesh('gardenBed');
    const flat = new THREE.Box3().setFromObject(model.group).getSize(new THREE.Vector3());
    expect(flat.x).toBeGreaterThan(BUILD_CELL * 1.5);
    model.group.rotation.y = Math.PI / 2;
    model.group.updateMatrixWorld(true);
    const turned = new THREE.Box3().setFromObject(model.group).getSize(new THREE.Vector3());
    expect(turned.z).toBeGreaterThan(BUILD_CELL * 1.5);
    expect(turned.x).toBeLessThan(BUILD_CELL * 1.5);
  });

  it('finishes a swing sooner at a higher swing speed', () => {
    const slow = new PlayerAvatar();
    slow.startSwing(1);
    slow.update(0.25, false, false);
    expect(slow.swinging).toBe(true);
    const fast = new PlayerAvatar();
    fast.startSwing(1.5);
    fast.update(0.25, false, false);
    expect(fast.swinging).toBe(false);
  });

  it('wears outfit extras around the torso, not at the ankles', () => {
    const avatar = new PlayerAvatar();
    const look = defaultCosmetics();
    avatar.setLook({ ...look, equipped: { ...look.equipped, outfit: 'outfit_royalCoat' } });
    avatar.root.updateMatrixWorld(true);
    const coat = new THREE.Box3().setFromObject(avatar.outfitAnchor);
    // The coat tails hang below the torso but must stay above the ground.
    expect(coat.min.y).toBeGreaterThan(0.1);
    expect(coat.max.y).toBeGreaterThan(0.7);
    expect(coat.max.y).toBeLessThan(1.3);
  });

  it('steps the quarry terraces and slopes the ramps', () => {
    expect(quarryHeightAt(30, -25)).toBeCloseTo(1.8);
    expect(quarryHeightAt(30, -33)).toBeCloseTo(3.6);
    expect(quarryHeightAt(30, -39)).toBeCloseTo(5.4);
    expect(quarryHeightAt(10, 0)).toBe(0);
    expect(quarryHeightAt(20.5, -22)).toBeCloseTo(1.8);
    expect(quarryHeightAt(20.5, -19.8)).toBeCloseTo(0.9);
    expect(quarryHeightAt(20.5, -17.6)).toBeCloseTo(0);
    expect(quarryHeightAt(33.5, -29)).toBeCloseTo(3.6);
    expect(quarryHeightAt(33.5, -24.6)).toBeCloseTo(1.8);
  });
});
