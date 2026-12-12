/**
 * What the player can do with the world: swing the equipped tool at nodes,
 * eat food, pick forage and talk to shopkeepers. All rules come from
 * src/logic; this file only mirrors their results into meshes and events.
 */

import * as THREE from 'three';
import { ITEM_NAMES, TIER_NAMES, TOOL_NAMES, addItems, inventoryEntries, type Inventory, type ItemId, type ToolTier } from '../logic/data';
import { nodeDef } from '../logic/gathering';
import { maxStaminaFor, statsFor } from '../logic/shop';
import { eat, rest, spendStamina } from '../logic/stamina';
import type { GameState } from '../logic/state';
import type { Hotbar } from './hotbar';
import type { GatherNodeManager } from './gatherNodes';
import type { Forageables } from './forage';
import type { ParticleSystem } from './particles';
import type { FloatingText } from './feedback';
import type { PlayerAvatar } from './player';
import type { PlayerController } from './playerController';
import type { InputManager } from './input';
import type { GameEvents } from './events';
import type { MarketHandles } from './market';
import type { HomesteadHandles } from './homestead';

export interface ActionDeps {
  state: GameState;
  events: GameEvents;
  avatar: PlayerAvatar;
  player: PlayerController;
  gather: GatherNodeManager;
  forage: Forageables;
  particles: ParticleSystem;
  floating: FloatingText;
  hotbar: Hotbar;
  market: MarketHandles;
  homestead: HomesteadHandles;
  changed: () => void;
  syncFarm: () => void;
}

const SPARK_COLORS: Record<string, string> = {
  stone: '#d7dde0',
  copper: '#f0a86a',
  iron: '#e3e0da',
  crystal: '#8fe3e8',
};

export class WorldActions {
  private prompt: string | null = null;

  constructor(private readonly deps: ActionDeps) {
    this.selectSlot(0, false);
  }

  handleInput(input: InputManager): void {
    while (input.consume('use') > 0) this.use();
    while (input.consume('interact') > 0) this.interact();
    const slot = input.takeHotbar();
    if (slot !== null) this.selectSlot(slot);
  }

  selectSlot(index: number, announce = true): void {
    const entry = this.deps.hotbar.select(index);
    const tier: ToolTier = entry.tool ? this.deps.state.tools[entry.tool] : 'wood';
    this.deps.avatar.setTool(entry.tool ?? null, tier);
    if (!announce) return;
    this.deps.events.emit({ type: 'hotbar', index: this.deps.hotbar.index, label: entry.label });
    this.deps.events.emit({ type: 'tool', tool: entry.tool ?? null, tier });
  }

  /** Re-applies the equipped tool after an upgrade changes its tier. */
  refreshTool(): void {
    const entry = this.deps.hotbar.current;
    this.deps.avatar.setTool(entry.tool ?? null, entry.tool ? this.deps.state.tools[entry.tool] : 'wood');
  }

  updatePrompt(): void {
    const position = this.deps.player.position;
    let text: string | null = null;
    const bush = this.deps.forage.nearest(position, 2.2);
    if (bush) text = bush.kind === 'berry' ? 'E Pick Berries' : 'E Pick Mushroom';
    else if (position.distanceTo(this.deps.market.bramPosition) < 3.4) text = 'E Talk to Bram';
    else if (position.distanceTo(this.deps.market.linaPosition) < 3.4) text = 'E Talk to Lina';
    else if (position.distanceTo(this.deps.homestead.restPosition) < 2.8) text = 'E Rest';
    if (text === this.prompt) return;
    this.prompt = text;
    this.deps.events.emit({ type: 'prompt', text });
  }

  private toast(message: string, color = '#3b2a1e'): void {
    this.deps.events.emit({ type: 'toast', message });
    this.deps.floating.show(this.deps.player.position, message, color);
  }

  private use(): void {
    const entry = this.deps.hotbar.current;
    if (entry.kind === 'food' && entry.item) {
      this.eat(entry.item);
      return;
    }
    if (entry.kind === 'seed') {
      this.toast('Seeds go in tilled soil', '#7a5f48');
      return;
    }
    if (!entry.tool) return;
    const tool = entry.tool;
    this.deps.avatar.startSwing();
    if (tool === 'wateringCan') {
      // Watering the farm is the farming part's job; the swing still reads.
      this.deps.events.emit({ type: 'sfx', name: 'water' });
      return;
    }
    const node = this.deps.gather.nearest(this.deps.player.position, this.deps.player.facing);
    if (!node) return;

    const action = tool === 'axe' ? 'chop' : 'mine';
    const spend = spendStamina(this.deps.state.stamina, action);
    if (!spend.ok) {
      this.toast(spend.message ?? 'You are out of stamina', '#d9534f');
      return;
    }

    const tier = this.deps.state.tools[tool];
    const stats = statsFor(tool, tier, { backpack: this.deps.state.backpackLevel, boots: this.deps.state.bootsLevel });
    const result = this.deps.gather.hit(node, tool, tier, stats.harvestYield);

    if (result.blocked) {
      const def = nodeDef(node.kind);
      this.toast(`Needs ${TIER_NAMES[def.requiredTier]} ${TOOL_NAMES[def.tool]}`, '#d9534f');
      this.deps.events.emit({ type: 'sfx', name: 'clink' });
      return;
    }
    if (result.wrongTool) {
      this.toast(`That needs a ${TOOL_NAMES[nodeDef(node.kind).tool === 'axe' ? 'axe' : 'pickaxe']}`, '#7a5f48');
      return;
    }

    this.deps.state.stamina = spend.stamina;
    const hitPoint = node.group.position.clone().add(new THREE.Vector3(0, 1.4, 0));
    if (tool === 'axe') {
      this.deps.particles.chips(hitPoint);
      this.deps.events.emit({ type: 'sfx', name: 'chop' });
    } else if (tool === 'pickaxe') {
      this.deps.particles.sparks(hitPoint, SPARK_COLORS[node.kind] ?? '#ffd590');
      this.deps.events.emit({ type: 'sfx', name: 'mine' });
    } else {
      this.deps.events.emit({ type: 'sfx', name: 'water' });
    }

    if (result.depleted) {
      this.deps.state.inventory = addItems(this.deps.state.inventory, result.drops);
      for (const [item, count] of inventoryEntries(result.drops)) {
        this.deps.floating.show(node.group.position, `+${count} ${ITEM_NAMES[item] ?? item}`, '#5fa86b');
      }
      this.deps.events.emit({ type: 'inventory', inventory: this.deps.state.inventory });
      this.deps.events.emit({ type: 'sfx', name: 'pickup' });
      this.deps.changed();
    }
  }

  private eat(item: ItemId): void {
    const result = eat(
      {
        stamina: this.deps.state.stamina,
        maxStamina: maxStaminaFor(this.deps.state.backpackLevel),
        inventory: this.deps.state.inventory,
      },
      item,
    );
    if (!result.ok) {
      this.toast(result.message ?? 'That is not food', '#7a5f48');
      return;
    }
    const restored = Math.round(result.stamina - this.deps.state.stamina);
    this.deps.state.stamina = result.stamina;
    this.deps.state.inventory = result.inventory;
    this.deps.floating.show(this.deps.player.position, `+${restored} stamina`, '#5fa86b');
    this.deps.events.emit({ type: 'inventory', inventory: this.deps.state.inventory });
    this.deps.events.emit({ type: 'sfx', name: 'eat' });
    this.deps.changed();
  }

  private interact(): void {
    const position = this.deps.player.position;
    const bush = this.deps.forage.nearest(position, 2.2);
    if (bush) {
      const item = this.deps.forage.harvest(bush, Date.now());
      if (item) {
        this.deps.state.inventory = addItems(this.deps.state.inventory, { [item]: 1 });
        this.deps.floating.show(bush.group.position, `+1 ${ITEM_NAMES[item] ?? item}`, '#5fa86b');
        this.deps.events.emit({ type: 'inventory', inventory: this.deps.state.inventory });
        this.deps.events.emit({ type: 'sfx', name: 'pickup' });
        this.deps.changed();
      }
      return;
    }
    if (position.distanceTo(this.deps.market.bramPosition) < 3.4) {
      this.deps.events.emit({ type: 'shop', shop: 'bram' });
      return;
    }
    if (position.distanceTo(this.deps.market.linaPosition) < 3.4) {
      this.deps.events.emit({ type: 'shop', shop: 'lina' });
      return;
    }
    if (position.distanceTo(this.deps.homestead.restPosition) < 2.8) {
      const result = rest({
        stamina: this.deps.state.stamina,
        maxStamina: maxStaminaFor(this.deps.state.backpackLevel),
        farmTiles: this.deps.state.farmTiles,
      });
      this.deps.state.stamina = result.stamina;
      this.deps.state.farmTiles = result.farmTiles;
      this.deps.syncFarm();
      this.toast('Rested - energy restored and crops grew a little', '#5fa86b');
      this.deps.events.emit({ type: 'sfx', name: 'rest' });
      this.deps.changed();
    }
  }

  /** Exposed for the debug hook and later UI parts. */
  get currentPrompt(): string | null {
    return this.prompt;
  }

  /** Grants items from a shop purchase or debug action. */
  grant(items: Partial<Record<ItemId, number>>): void {
    this.deps.state.inventory = addItems(this.deps.state.inventory, items);
    this.deps.events.emit({ type: 'inventory', inventory: this.deps.state.inventory });
    this.deps.changed();
  }

  get inventory(): Inventory {
    return this.deps.state.inventory;
  }
}
