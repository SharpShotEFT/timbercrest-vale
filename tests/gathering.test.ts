import { describe, expect, it } from 'vitest';
import {
  GATHER_NODES,
  hitNode,
  isNodeReady,
  regrowNode,
  rollDrops,
  spawnNode,
} from '../src/logic/gathering';

/** Deterministic rng cycling through the given values. */
function seqRng(values: number[]): () => number {
  let index = 0;
  return () => {
    const value = values[index % values.length] ?? 0;
    index += 1;
    return value;
  };
}

describe('gather nodes', () => {
  it('spawns at full hp', () => {
    expect(spawnNode('pine')).toEqual({ kind: 'pine', hp: GATHER_NODES.pine.hp, regrowAt: null });
  });

  it('damages by tool power', () => {
    const node = spawnNode('pine');
    const woodHit = hitNode({ node, tool: 'axe', toolTier: 'wood', rng: seqRng([0.9]) });
    expect(woodHit.damage).toBe(10);
    expect(woodHit.remainingHp).toBe(GATHER_NODES.pine.hp - 10);
    const copperHit = hitNode({ node, tool: 'axe', toolTier: 'copper', rng: seqRng([0.9]) });
    expect(copperHit.damage).toBe(16);
  });

  it('blocks a node above the tool tier without damage or drops', () => {
    const node = spawnNode('ancientOak');
    const result = hitNode({ node, tool: 'axe', toolTier: 'wood', rng: seqRng([0]) });
    expect(result.blocked).toBe(true);
    expect(result.damage).toBe(0);
    expect(result.drops).toEqual({});
    expect(result.node).toBe(node);
  });

  it('allows the gated node once the tier matches', () => {
    const node = spawnNode('ancientOak');
    const result = hitNode({ node, tool: 'axe', toolTier: 'copper', rng: seqRng([0.9]) });
    expect(result.blocked).toBe(false);
    expect(result.damage).toBe(16);
  });

  it('gates crystal behind iron and iron behind copper', () => {
    expect(hitNode({ node: spawnNode('crystal'), tool: 'pickaxe', toolTier: 'copper' }).blocked).toBe(true);
    expect(hitNode({ node: spawnNode('crystal'), tool: 'pickaxe', toolTier: 'iron' }).blocked).toBe(false);
    expect(hitNode({ node: spawnNode('iron'), tool: 'pickaxe', toolTier: 'wood' }).blocked).toBe(true);
    expect(hitNode({ node: spawnNode('iron'), tool: 'pickaxe', toolTier: 'copper' }).blocked).toBe(false);
  });

  it('reports the wrong tool and leaves the node alone', () => {
    const node = spawnNode('pine');
    const result = hitNode({ node, tool: 'pickaxe', toolTier: 'crystal' });
    expect(result.wrongTool).toBe(true);
    expect(result.damage).toBe(0);
    expect(result.node).toBe(node);
  });

  it('depletes after enough hits, drops loot and stamps a regrow timer', () => {
    const now = 1_000;
    let node = spawnNode('stone');
    // stone hp 30, wood pickaxe damage 8 -> 4 hits.
    for (let i = 0; i < 3; i += 1) {
      const hit = hitNode({ node, tool: 'pickaxe', toolTier: 'wood', rng: seqRng([0.99]), now });
      expect(hit.depleted).toBe(false);
      node = hit.node;
    }
    const final = hitNode({ node, tool: 'pickaxe', toolTier: 'wood', rng: seqRng([0, 0, 0.99]), now });
    expect(final.depleted).toBe(true);
    expect(final.drops).toEqual({ stone: 1 });
    expect(final.node.regrowAt).toBe(now + GATHER_NODES.stone.regrowMs);
  });

  it('is deterministic for the same rng sequence', () => {
    const run = () => hitNode({ node: spawnNode('birch'), tool: 'axe', toolTier: 'crystal', rng: seqRng([0, 0, 0, 0, 0]), now: 0 }).drops;
    expect(run()).toEqual(run());
  });

  it('scales drops with the yield bonus', () => {
    const base = hitNode({ node: spawnNode('pine'), tool: 'axe', toolTier: 'crystal', rng: seqRng([0, 0, 0.99]), now: 0 });
    const boosted = hitNode({
      node: spawnNode('pine'),
      tool: 'axe',
      toolTier: 'crystal',
      yieldBonus: 2,
      rng: seqRng([0, 0, 0.99]),
      now: 0,
    });
    expect(base.drops.wood).toBe(1);
    expect(boosted.drops.wood).toBe(2);
  });

  it('regrows only after the timer', () => {
    const node = { kind: 'pine' as const, hp: 0, regrowAt: 5_000 };
    expect(isNodeReady(node, 4_999)).toBe(false);
    expect(regrowNode(node, 4_999)).toBe(node);
    expect(isNodeReady(node, 5_000)).toBe(true);
    expect(regrowNode(node, 5_000)).toEqual({ kind: 'pine', hp: GATHER_NODES.pine.hp, regrowAt: null });
  });

  it('rolls each drop independently', () => {
    const drops = rollDrops(
      [
        { item: 'wood', min: 1, max: 3, chance: 1 },
        { item: 'hardwood', min: 1, max: 1, chance: 0.5 },
      ],
      seqRng([0.2, 0.9, 0.6]),
    );
    expect(drops).toEqual({ wood: 3 });
  });
});
