/**
 * Harvestable nodes: owns the live node state from the pure gathering logic,
 * the wobble/regrow animation of each mesh and the nearest-node query used by
 * the player's tool swing.
 */

import * as THREE from 'three';
import type { ToolTier } from '../logic/data';
import {
  hitNode,
  isNodeReady,
  regrowNode,
  spawnNode,
  type GatherHitResult,
  type GatherNodeKind,
  type GatherNodeState,
  type GatherTool,
} from '../logic/gathering';

export interface GatherNodeHandle {
  kind: GatherNodeKind;
  state: GatherNodeState;
  group: THREE.Group;
  baseScale: number;
  wobble: number;
  phase: number;
  /** 0 hidden, 1 full size; animated on depletion and regrow. */
  visible: number;
}

export class GatherNodeManager {
  readonly nodes: GatherNodeHandle[] = [];
  private time = 0;

  add(kind: GatherNodeKind, group: THREE.Group): GatherNodeHandle {
    const handle: GatherNodeHandle = {
      kind,
      state: spawnNode(kind),
      group,
      baseScale: group.scale.x || 1,
      wobble: 0,
      phase: Math.random() * Math.PI * 2,
      visible: 1,
    };
    this.nodes.push(handle);
    return handle;
  }

  /** The closest ready node in front of the player within range. */
  nearest(position: THREE.Vector3, direction: THREE.Vector3, range = 2.4): GatherNodeHandle | null {
    let best: GatherNodeHandle | null = null;
    let bestDistance = range;
    for (const handle of this.nodes) {
      if (!isNodeReady(handle.state, Date.now())) continue;
      const dx = handle.group.position.x - position.x;
      const dz = handle.group.position.z - position.z;
      const distance = Math.hypot(dx, dz);
      if (distance > bestDistance) continue;
      if (distance > 0.001) {
        const dot = (dx / distance) * direction.x + (dz / distance) * direction.z;
        if (dot < 0.1) continue;
      }
      best = handle;
      bestDistance = distance;
    }
    return best;
  }

  /** Applies one swing and returns the pure result (drops included). */
  hit(handle: GatherNodeHandle, tool: GatherTool, tier: ToolTier, yieldBonus: number, rng?: () => number): GatherHitResult {
    const result = hitNode({ node: handle.state, tool, toolTier: tier, yieldBonus, rng });
    handle.state = result.node;
    handle.wobble = result.blocked || result.wrongTool ? 0.5 : 1;
    return result;
  }

  update(dt: number, now: number): void {
    this.time += dt;
    for (const handle of this.nodes) {
      if (handle.state.regrowAt !== null && now >= handle.state.regrowAt) {
        handle.state = regrowNode(handle.state, now);
      }
      const ready = isNodeReady(handle.state, now);
      const target = ready ? 1 : 0;
      handle.visible += Math.sign(target - handle.visible) * Math.min(Math.abs(target - handle.visible), dt * 2.5);
      const scale = handle.baseScale * Math.max(0.001, handle.visible);
      handle.group.scale.setScalar(scale);
      handle.group.visible = handle.visible > 0.02;

      handle.wobble = Math.max(0, handle.wobble - dt * 2.2);
      const sway = Math.sin(this.time * 1.3 + handle.phase) * 0.015;
      const hitSway = Math.sin(this.time * 26 + handle.phase) * 0.12 * handle.wobble;
      handle.group.rotation.z = sway + hitSway;
      handle.group.rotation.x = hitSway * 0.4;
    }
  }
}
