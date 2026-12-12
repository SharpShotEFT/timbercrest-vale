/**
 * What the player can do with the world: swing the equipped tool at nodes,
 * work the farm, eat food, pick forage, sell at the shipping bin, rest and talk
 * to shopkeepers. All rules come from src/logic; this file only mirrors their
 * results into meshes and events.
 */

import * as THREE from 'three';
import {
  CROPS,
  ITEM_NAMES,
  TIER_NAMES,
  TOOL_NAMES,
  addItems,
  inventoryEntries,
  type CropId,
  type Inventory,
  type ItemId,
  type ToolTier,
} from '../logic/data';
import { nodeDef } from '../logic/gathering';
import { harvest, isRipe, plantSeed, tillTile, waterArea, FARM_COLS } from '../logic/farming';
import { maxStaminaFor, statsFor } from '../logic/shop';
import { eat, foodStamina, rest, spendStamina } from '../logic/stamina';
import type { GameState } from '../logic/state';
import { targetFarmTile, farmTileCenter } from './farmMath';
import { inHomestead } from './constants';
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
  openShipping: () => void;
  fade: () => void;
  changed: () => void;
  syncFarm: () => void;
}

const SPARK_COLORS: Record<string, string> = {
  stone: '#d7dde0',
  copper: '#f0a86a',
  iron: '#e3e0da',
  crystal: '#8fe3e8',
};

/** Seconds between tool uses at swing speed 1; a faster tool shortens it. */
const USE_COOLDOWN = 0.45;

export class WorldActions {
  private prompt: string | null = null;
  private useCooldown = 0;

  constructor(private readonly deps: ActionDeps) {
    this.selectSlot(0, false);
  }

  /** Ticks the tool cooldown; the game loop calls it every frame. */
  update(dt: number): void {
    if (this.useCooldown > 0) this.useCooldown = Math.max(0, this.useCooldown - dt);
  }

  /** Swing-speed multiplier of the equipped tool; the hoe has no tier. */
  private swingSpeed(): number {
    const entry = this.deps.hotbar.current;
    if (!entry.tool || entry.tool === 'hoe') return 1;
    return statsFor(entry.tool, this.deps.state.tools[entry.tool]).swingSpeed;
  }

  handleInput(input: InputManager): void {
    while (input.consume('use') > 0) this.use();
    while (input.consume('interact') > 0) this.interact();
    const slot = input.takeHotbar();
    if (slot !== null) this.selectSlot(slot);
  }

  selectSlot(index: number, announce = true): void {
    // Pressing the seed or food slot again cycles through what the player owns.
    if (announce && index === this.deps.hotbar.index && this.deps.hotbar.current.kind === 'seed') {
      this.deps.hotbar.cycleSeed(this.ownedSeeds());
    }
    if (announce && index === this.deps.hotbar.index && this.deps.hotbar.current.kind === 'food') {
      this.deps.hotbar.cycleFood(this.ownedFoods());
    }
    const entry = this.deps.hotbar.select(index);
    const tier: ToolTier = entry.tool && entry.tool !== 'hoe' ? this.deps.state.tools[entry.tool] : 'wood';
    this.deps.avatar.setTool(entry.tool ?? null, tier);
    if (!announce) return;
    this.deps.events.emit({ type: 'hotbar', index: this.deps.hotbar.index, label: entry.label });
    this.deps.events.emit({ type: 'tool', tool: entry.tool ?? null, tier });
  }

  /** Re-applies the equipped tool after an upgrade changes its tier. */
  refreshTool(): void {
    const entry = this.deps.hotbar.current;
    this.deps.avatar.setTool(entry.tool ?? null, entry.tool && entry.tool !== 'hoe' ? this.deps.state.tools[entry.tool] : 'wood');
  }

  private ownedSeeds(): CropId[] {
    return (Object.keys(CROPS) as CropId[]).filter((crop) => (this.deps.state.inventory[`${crop}Seed`] ?? 0) > 0);
  }

  private ownedFoods(): ItemId[] {
    return inventoryEntries(this.deps.state.inventory)
      .map(([item]) => item)
      .filter((item) => foodStamina(item) > 0);
  }

  /** The farm tile under the player's reach, if any. */
  private targetTile(): number | null {
    const position = this.deps.player.position;
    const facing = this.deps.player.facing;
    return targetFarmTile(position.x, position.z, facing.x, facing.z);
  }

  updatePrompt(): void {
    const position = this.deps.player.position;
    let text: string | null = null;
    const tileIndex = this.targetTile();
    const tile = tileIndex !== null ? this.deps.state.farmTiles[tileIndex] : undefined;
    if (tile && isRipe(tile) && tile.crop) text = `E Harvest ${CROPS[tile.crop].name}`;
    else {
      const bush = this.deps.forage.nearest(position, 2.2);
      if (bush) text = bush.kind === 'berry' ? 'E Pick Berries' : 'E Pick Mushroom';
      else if (position.distanceTo(this.deps.homestead.binPosition) < 2.8) text = 'E Sell Goods';
      else if (position.distanceTo(this.deps.market.bramPosition) < 3.4) text = 'E Talk to Bram';
      else if (position.distanceTo(this.deps.market.linaPosition) < 3.4) text = 'E Talk to Lina';
      else if (this.nearRest(position)) text = 'E Rest';
      else if (inHomestead(position.x, position.z)) text = 'B Build';
    }
    if (text === this.prompt) return;
    this.prompt = text;
    this.deps.events.emit({ type: 'prompt', text });
  }

  private nearRest(position: THREE.Vector3): boolean {
    return position.distanceTo(this.deps.homestead.restPosition) < 2.8 || position.distanceTo(this.deps.homestead.cottageRestPosition) < 2.8;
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
    if (this.useCooldown > 0) return;
    const speed = this.swingSpeed();
    this.useCooldown = USE_COOLDOWN / speed;
    if (entry.kind === 'seed') {
      this.plant();
      return;
    }
    if (entry.tool === 'hoe') {
      this.till(speed);
      return;
    }
    if (entry.tool === 'wateringCan') {
      this.water(speed);
      return;
    }
    if (!entry.tool) return;
    this.swing(entry.tool, speed);
  }

  // -------------------------------------------------------------------------
  // Farming
  // -------------------------------------------------------------------------

  private till(speed = 1): void {
    const index = this.targetTile();
    if (index === null) {
      this.toast('Stand by the farm plot to till soil', '#7a5f48');
      return;
    }
    const tile = this.deps.state.farmTiles[index];
    if (!tile) return;
    const tilled = tillTile(tile);
    if (!tilled) {
      this.toast(tile.state === 'untilled' ? 'That soil is not ready' : 'This soil is already tilled', '#7a5f48');
      return;
    }
    const spend = spendStamina(this.deps.state.stamina, 'till');
    if (!spend.ok) {
      this.toast(spend.message ?? 'You are out of stamina', '#d9534f');
      return;
    }
    this.deps.state.stamina = spend.stamina;
    this.deps.state.farmTiles[index] = tilled;
    this.deps.avatar.startSwing(speed);
    this.deps.particles.chips(this.tilePoint(index), 6);
    this.deps.events.emit({ type: 'sfx', name: 'till' });
    this.deps.syncFarm();
    this.deps.changed();
  }

  private plant(): void {
    const index = this.targetTile();
    if (index === null) {
      this.toast('Stand by the farm plot to plant', '#7a5f48');
      return;
    }
    const tile = this.deps.state.farmTiles[index];
    if (!tile) return;
    if (tile.state !== 'tilled') {
      this.toast(tile.state === 'untilled' ? 'Till the soil first' : 'Something is already growing here', '#7a5f48');
      return;
    }
    const crop = this.deps.hotbar.seed;
    const result = plantSeed(tile, crop, this.deps.state.inventory);
    if (!result) {
      this.toast(`No ${CROPS[crop].name} seeds in your pack`, '#7a5f48');
      return;
    }
    const spend = spendStamina(this.deps.state.stamina, 'plant');
    if (!spend.ok) {
      this.toast(spend.message ?? 'You are out of stamina', '#d9534f');
      return;
    }
    this.deps.state.stamina = spend.stamina;
    this.deps.state.farmTiles[index] = result.tile;
    this.deps.state.inventory = result.inventory;
    this.deps.events.emit({ type: 'inventory', inventory: this.deps.state.inventory });
    this.deps.floating.show(this.tilePoint(index), `Planted ${CROPS[crop].name}`, '#5fa86b');
    this.deps.events.emit({ type: 'sfx', name: 'plant' });
    this.deps.syncFarm();
    this.deps.changed();
  }

  private water(speed = 1): void {
    const index = this.targetTile();
    if (index === null) {
      this.toast('Stand by the farm plot to water', '#7a5f48');
      return;
    }
    const col = index % FARM_COLS;
    const row = Math.floor(index / FARM_COLS);
    const canTier = this.deps.state.tools.wateringCan;
    const before = this.deps.state.farmTiles;
    const after = waterArea(before, col, row, canTier);
    const changedTiles = after.filter((tile, i) => tile.watered && !before[i]?.watered);
    if (changedTiles.length === 0) {
      this.toast('Nothing to water here - till the soil first', '#7a5f48');
      return;
    }
    const spend = spendStamina(this.deps.state.stamina, 'water');
    if (!spend.ok) {
      this.toast(spend.message ?? 'You are out of stamina', '#d9534f');
      return;
    }
    this.deps.state.stamina = spend.stamina;
    this.deps.state.farmTiles = after;
    this.deps.avatar.startSwing(speed);
    this.deps.particles.sparks(this.tilePoint(index).add(new THREE.Vector3(0, 0.4, 0)), '#9fd8ef', 8);
    this.deps.events.emit({ type: 'sfx', name: 'water' });
    this.deps.syncFarm();
    this.deps.changed();
  }

  private harvestAt(index: number): boolean {
    const tile = this.deps.state.farmTiles[index];
    if (!tile) return false;
    const result = harvest(tile);
    if (!result) return false;
    this.deps.state.farmTiles[index] = result.tile;
    const crop = result.crop;
    this.deps.state.inventory = addItems(this.deps.state.inventory, { [crop]: 1 });
    this.deps.floating.show(this.tilePoint(index), `+1 ${CROPS[crop].name}`, '#5fa86b');
    this.deps.events.emit({ type: 'inventory', inventory: this.deps.state.inventory });
    this.deps.events.emit({ type: 'sfx', name: 'pickup' });
    this.deps.syncFarm();
    this.deps.changed();
    return true;
  }

  private tilePoint(index: number): THREE.Vector3 {
    const center = farmTileCenter(index);
    return new THREE.Vector3(center.x, 0.2, center.z);
  }

  // -------------------------------------------------------------------------
  // Gathering
  // -------------------------------------------------------------------------

  private swing(tool: 'axe' | 'pickaxe', speed = 1): void {
    this.deps.avatar.startSwing(speed);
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
    this.deps.changed();
    const hitPoint = node.group.position.clone().add(new THREE.Vector3(0, 1.4, 0));
    if (tool === 'axe') {
      this.deps.particles.chips(hitPoint);
      this.deps.events.emit({ type: 'sfx', name: 'chop' });
    } else {
      this.deps.particles.sparks(hitPoint, SPARK_COLORS[node.kind] ?? '#ffd590');
      this.deps.events.emit({ type: 'sfx', name: 'mine' });
    }

    if (result.depleted) {
      this.deps.state.inventory = addItems(this.deps.state.inventory, result.drops);
      for (const [item, count] of inventoryEntries(result.drops)) {
        this.deps.floating.show(node.group.position, `+${count} ${ITEM_NAMES[item] ?? item}`, '#5fa86b');
      }
      this.deps.events.emit({ type: 'inventory', inventory: this.deps.state.inventory });
      this.deps.events.emit({ type: 'sfx', name: 'pickup' });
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

  // -------------------------------------------------------------------------
  // Interacting
  // -------------------------------------------------------------------------

  private interact(): void {
    const position = this.deps.player.position;
    const tileIndex = this.targetTile();
    if (tileIndex !== null && this.deps.state.farmTiles[tileIndex] && isRipe(this.deps.state.farmTiles[tileIndex]!)) {
      this.harvestAt(tileIndex);
      return;
    }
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
    if (position.distanceTo(this.deps.homestead.binPosition) < 2.8) {
      this.deps.openShipping();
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
    if (this.nearRest(position)) {
      const result = rest({
        stamina: this.deps.state.stamina,
        maxStamina: maxStaminaFor(this.deps.state.backpackLevel),
        farmTiles: this.deps.state.farmTiles,
      });
      this.deps.state.stamina = result.stamina;
      this.deps.state.farmTiles = result.farmTiles;
      this.deps.fade();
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
