import { describe, expect, it } from 'vitest';
import { CollisionWorld, overlaps, pushOut } from '../src/world/collision';
import { Hotbar, HOTBAR_SLOTS } from '../src/world/hotbar';
import { insideIsland, zoneAt } from '../src/world/constants';
import { quarryHeightAt } from '../src/world/terrain';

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
