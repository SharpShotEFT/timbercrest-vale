/**
 * Gathering logic: node health, tool damage, tier gating, deterministic drops
 * and regrow timers. Pure; the world layer only renders what this returns.
 */

import {
  TOOL_POWER,
  type Inventory,
  type ItemId,
  type ToolTier,
  tierAtLeast,
} from './data';

export type TreeKind = 'pine' | 'birch' | 'ancientOak';
export type RockKind = 'stone' | 'copper' | 'iron' | 'crystal';
export type GatherNodeKind = TreeKind | RockKind;
export type GatherTool = 'axe' | 'pickaxe';

export interface DropDef {
  item: ItemId;
  min: number;
  max: number;
  /** 0..1 probability that this drop happens at all. */
  chance: number;
}

export interface GatherNodeDef {
  kind: GatherNodeKind;
  tool: GatherTool;
  /** Lowest tool tier that can damage this node. */
  requiredTier: ToolTier;
  hp: number;
  regrowMs: number;
  drops: DropDef[];
}

const drop = (item: ItemId, min: number, max: number, chance = 1): DropDef => ({ item, min, max, chance });

export const GATHER_NODES: Record<GatherNodeKind, GatherNodeDef> = {
  pine: {
    kind: 'pine',
    tool: 'axe',
    requiredTier: 'wood',
    hp: 30,
    regrowMs: 45_000,
    drops: [drop('wood', 1, 2), drop('hardwood', 1, 1, 0.25)],
  },
  birch: {
    kind: 'birch',
    tool: 'axe',
    requiredTier: 'wood',
    hp: 36,
    regrowMs: 50_000,
    drops: [drop('wood', 1, 3), drop('hardwood', 1, 1, 0.35), drop('fiber', 1, 2, 0.5)],
  },
  ancientOak: {
    kind: 'ancientOak',
    tool: 'axe',
    requiredTier: 'copper',
    hp: 90,
    regrowMs: 90_000,
    drops: [drop('wood', 2, 3), drop('hardwood', 1, 2), drop('fiber', 1, 1, 0.4)],
  },
  stone: {
    kind: 'stone',
    tool: 'pickaxe',
    requiredTier: 'wood',
    hp: 30,
    regrowMs: 40_000,
    drops: [drop('stone', 1, 2), drop('copperOre', 1, 1, 0.15)],
  },
  copper: {
    kind: 'copper',
    tool: 'pickaxe',
    requiredTier: 'wood',
    hp: 45,
    regrowMs: 60_000,
    drops: [drop('stone', 1, 1), drop('copperOre', 1, 2)],
  },
  iron: {
    kind: 'iron',
    tool: 'pickaxe',
    requiredTier: 'copper',
    hp: 70,
    regrowMs: 80_000,
    drops: [drop('stone', 1, 2), drop('ironOre', 1, 2)],
  },
  crystal: {
    kind: 'crystal',
    tool: 'pickaxe',
    requiredTier: 'iron',
    hp: 110,
    regrowMs: 120_000,
    drops: [drop('stone', 1, 1), drop('crystalShard', 1, 2)],
  },
};

export function nodeDef(kind: GatherNodeKind): GatherNodeDef {
  return GATHER_NODES[kind];
}

/** A live node in the world. `regrowAt` is an epoch millisecond timestamp. */
export interface GatherNodeState {
  kind: GatherNodeKind;
  hp: number;
  regrowAt: number | null;
}

export function spawnNode(kind: GatherNodeKind): GatherNodeState {
  return { kind, hp: GATHER_NODES[kind].hp, regrowAt: null };
}

export function isNodeReady(node: GatherNodeState, now: number): boolean {
  if (node.regrowAt === null) return node.hp > 0;
  return now >= node.regrowAt;
}

/** Brings a depleted node back once its timer elapsed; otherwise returns it unchanged. */
export function regrowNode(node: GatherNodeState, now: number): GatherNodeState {
  if (node.regrowAt === null || now < node.regrowAt) return node;
  return spawnNode(node.kind);
}

export interface GatherHitInput {
  node: GatherNodeState;
  tool: GatherTool;
  toolTier: ToolTier;
  /** Multiplier from tool harvest-yield stats; 1 means unmodified. */
  yieldBonus?: number;
  /** Injectable random source in [0, 1); defaults to Math.random. */
  rng?: () => number;
  /** Current epoch ms; used to stamp the regrow timer when the node depletes. */
  now?: number;
}

export interface GatherHitResult {
  /** The tool tier is too low for this node: no damage, no drops. */
  blocked: boolean;
  /** The tool kind is wrong (axe on a rock, pickaxe on a tree). */
  wrongTool: boolean;
  damage: number;
  remainingHp: number;
  depleted: boolean;
  drops: Inventory;
  node: GatherNodeState;
}

/** Rolls one node's drop table deterministically for the given rng. */
export function rollDrops(drops: DropDef[], rng: () => number, yieldBonus = 1): Inventory {
  const result: Inventory = {};
  for (const entry of drops) {
    if (rng() >= entry.chance) continue;
    const span = entry.max - entry.min + 1;
    const base = entry.min + Math.floor(rng() * span);
    const count = Math.max(1, Math.round(base * yieldBonus));
    result[entry.item] = (result[entry.item] ?? 0) + count;
  }
  return result;
}

export function hitNode(input: GatherHitInput): GatherHitResult {
  const { node, tool, toolTier, yieldBonus = 1, rng = Math.random, now = Date.now() } = input;
  const def = nodeDef(node.kind);

  if (def.tool !== tool) {
    return {
      blocked: false,
      wrongTool: true,
      damage: 0,
      remainingHp: node.hp,
      depleted: false,
      drops: {},
      node,
    };
  }
  if (!tierAtLeast(toolTier, def.requiredTier)) {
    return {
      blocked: true,
      wrongTool: false,
      damage: 0,
      remainingHp: node.hp,
      depleted: false,
      drops: {},
      node,
    };
  }

  const damage = TOOL_POWER[tool][toolTier];
  const remainingHp = Math.max(0, node.hp - damage);
  if (remainingHp > 0) {
    return { blocked: false, wrongTool: false, damage, remainingHp, depleted: false, drops: {}, node: { ...node, hp: remainingHp } };
  }

  const drops = rollDrops(def.drops, rng, yieldBonus);
  return {
    blocked: false,
    wrongTool: false,
    damage,
    remainingHp: 0,
    depleted: true,
    drops,
    node: { ...node, hp: 0, regrowAt: now + def.regrowMs },
  };
}
