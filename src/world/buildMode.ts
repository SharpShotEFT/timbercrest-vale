/**
 * Homestead build mode: the grid ghost, rotation, placement and the cottage
 * upgrade. Rules (bounds, overlap, cost) come from src/logic/building.
 */

import * as THREE from 'three';
import {
  BUILDINGS,
  BUILDABLE_IDS,
  canAfford,
  type BuildingId,
  type Wallet,
} from '../logic/data';
import {
  canPlace,
  cottageUpgradeCost,
  describeCost,
  footprintOf,
  placeBuilding,
  upgradeCottage,
  type Rotation,
} from '../logic/building';
import { zoneAt } from './constants';
import { buildCellAt, buildCellCenter } from './farmMath';
import { buildStructureMesh, type BuildingsManager } from './buildings';
import type { GameState } from '../logic/state';
import type { GameEvents } from './events';
import type { FloatingText } from './feedback';
import type { HomesteadHandles } from './homestead';
import type { InputManager } from './input';
import type { OrbitCamera } from './camera';
import type { ParticleSystem } from './particles';
import type { PlayerController } from './playerController';

export interface BuildModeDeps {
  state: GameState;
  input: InputManager;
  camera: OrbitCamera;
  player: PlayerController;
  homestead: HomesteadHandles;
  buildings: BuildingsManager;
  particles: ParticleSystem;
  floating: FloatingText;
  events: GameEvents;
  changed: () => void;
}

/** Palette order: the placeable structures, then the cottage upgrade. */
export const BUILD_PALETTE: readonly BuildingId[] = [...BUILDABLE_IDS, 'cottage'];

const GHOST_VALID = new THREE.MeshBasicMaterial({ color: '#5fa86b', transparent: true, opacity: 0.45, depthWrite: false });
const GHOST_BLOCKED = new THREE.MeshBasicMaterial({ color: '#d9534f', transparent: true, opacity: 0.45, depthWrite: false });

export class BuildMode {
  active = false;
  selected: BuildingId = 'fence';
  rotation: Rotation = 0;
  prompt: string | null = null;

  private ghost: THREE.Group | null = null;
  private ghostSignature = '';
  private cell = { x: 0, y: 0 };
  private valid = false;
  private readonly raycaster = new THREE.Raycaster();
  private readonly plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  constructor(private readonly deps: BuildModeDeps) {}

  get paletteIndex(): number {
    return BUILD_PALETTE.indexOf(this.selected);
  }

  update(): void {
    const input = this.deps.input;
    while (input.consume('build') > 0) this.toggle();
    if (!this.active) {
      // Drop presses made outside build mode so they do not replay on entry.
      while (input.consume('rotate') > 0) {
        // Nothing to rotate.
      }
      return;
    }
    const position = this.deps.player.position;
    if (zoneAt(position.x, position.z) !== 'homestead') {
      this.deps.events.emit({ type: 'toast', message: 'You left the homestead - build mode closed' });
      this.exit();
      return;
    }

    while (input.consume('rotate') > 0) {
      this.rotation = ((this.rotation + 1) % 4) as Rotation;
      this.refreshGhost();
    }
    const slot = input.takeHotbar();
    if (slot !== null) this.select(slot);
    this.updateCell();
    this.refreshGhost();
    while (input.consume('use') > 0) this.place();
  }

  toggle(): void {
    if (this.active) {
      this.exit();
      return;
    }
    const position = this.deps.player.position;
    if (zoneAt(position.x, position.z) !== 'homestead') {
      this.deps.events.emit({ type: 'toast', message: 'Build mode is only available at the homestead' });
      this.deps.floating.show(position, 'Build mode is only available at the homestead', '#7a5f48');
      return;
    }
    this.active = true;
    this.deps.homestead.setGridVisible(true);
    this.select(this.paletteIndex >= 0 ? this.paletteIndex : 0);
    this.refreshGhost();
    this.deps.events.emit({ type: 'build', active: true, selected: this.selected });
  }

  exit(): void {
    this.active = false;
    this.clearGhost();
    this.deps.homestead.setGridVisible(false);
    this.prompt = null;
    this.deps.events.emit({ type: 'prompt', text: null });
    this.deps.events.emit({ type: 'build', active: false, selected: null });
  }

  select(index: number): void {
    const type = BUILD_PALETTE[index];
    if (!type) return;
    this.selected = type;
    this.refreshGhost();
    const cost = type === 'cottage' ? cottageUpgradeCost(this.deps.state.cottageTier) : BUILDINGS[type].cost;
    const label = type === 'cottage' ? 'Cottage upgrade' : BUILDINGS[type].name;
    const line = cost ? `${label} - ${describeCost(cost)}` : `${label} - already the manor`;
    this.deps.floating.show(this.deps.player.position, line, '#3b2a1e');
    this.deps.events.emit({ type: 'build', active: true, selected: type });
  }

  private updateCell(): void {
    const pointer = this.deps.input.pointerNdc;
    this.raycaster.setFromCamera(new THREE.Vector2(pointer.x, pointer.y), this.deps.camera.camera);
    const hit = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.plane, hit)) {
      this.cell = buildCellAt(hit.x, hit.z);
      return;
    }
    const position = this.deps.player.position;
    const facing = this.deps.player.facing;
    this.cell = buildCellAt(position.x + facing.x * 2.5, position.z + facing.z * 2.5);
  }

  private refreshGhost(): void {
    if (!this.active) return;
    const state = this.deps.state;
    const wallet: Wallet = { gold: state.gold, inventory: state.inventory };
    const type = this.selected;
    const isCottage = type === 'cottage';

    let position: { x: number; z: number };
    if (isCottage) {
      position = { x: this.deps.homestead.cottagePosition.x, z: this.deps.homestead.cottagePosition.z };
      const cost = cottageUpgradeCost(state.cottageTier);
      this.valid = cost !== null && canAfford(cost, wallet.gold, wallet.inventory);
    } else {
      const footprint = footprintOf(type, this.rotation);
      const check = canPlace(state.buildings, type, this.cell.x, this.cell.y, this.rotation);
      this.valid = check.ok && canAfford(BUILDINGS[type].cost, wallet.gold, wallet.inventory);
      position = buildCellCenter(this.cell.x, this.cell.y, footprint.w, footprint.h);
    }

    const signature = `${type}:${this.cell.x},${this.cell.y}:${this.rotation}:${this.valid}`;
    if (signature !== this.ghostSignature || !this.ghost) {
      this.clearGhost();
      this.ghostSignature = signature;
      const ghost = type === 'cottage' ? this.cottageGhost() : buildStructureMesh(type).group;
      ghost.position.set(position.x, 0.02, position.z);
      ghost.rotation.y = type === 'cottage' ? 0 : (this.rotation * Math.PI) / 2;
      ghost.traverse((node) => {
        if (node instanceof THREE.Mesh) {
          node.material = this.valid ? GHOST_VALID : GHOST_BLOCKED;
          node.castShadow = false;
        }
      });
      this.ghost = ghost;
      this.deps.homestead.group.add(ghost);
    }

    this.setPrompt();
  }

  private cottageGhost(): THREE.Group {
    const group = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(6.4, 4, 6.4), GHOST_VALID);
    box.position.y = 2;
    group.add(box);
    return group;
  }

  private setPrompt(): void {
    const type = this.selected;
    const name = type === 'cottage' ? 'Cottage upgrade' : BUILDINGS[type].name;
    const text = this.valid ? `Click to place ${name} - R rotate - B exit` : `${name} blocked or unaffordable - R rotate - B exit`;
    if (text === this.prompt) return;
    this.prompt = text;
    this.deps.events.emit({ type: 'prompt', text });
  }

  private place(): void {
    const state = this.deps.state;
    const wallet: Wallet = { gold: state.gold, inventory: state.inventory };
    if (this.selected === 'cottage') {
      const result = upgradeCottage(state.cottageTier, wallet);
      if (!result.ok || !result.tier || !result.wallet) {
        this.fail(result.message ?? 'You cannot upgrade the cottage yet');
        return;
      }
      state.cottageTier = result.tier;
      state.gold = result.wallet.gold;
      state.inventory = result.wallet.inventory;
      this.deps.homestead.setCottageTier(result.tier);
      this.deps.particles.puff(this.deps.homestead.cottagePosition.clone().add(new THREE.Vector3(0, 1.6, 0)));
      this.deps.events.emit({ type: 'sfx', name: 'upgrade' });
      this.deps.floating.show(this.deps.homestead.cottagePosition, 'The cottage transformed', '#f2c14e');
      this.deps.changed();
      // The selection is unchanged but its card now shows the next tier and cost.
      this.deps.events.emit({ type: 'build', active: true, selected: this.selected });
      this.refreshGhost();
      return;
    }

    const result = placeBuilding(state.buildings, this.selected, this.cell.x, this.cell.y, this.rotation, wallet);
    if (!result.ok || !result.buildings || !result.wallet) {
      this.fail(result.message ?? 'That spot cannot take a building');
      return;
    }
    state.buildings = result.buildings;
    state.gold = result.wallet.gold;
    state.inventory = result.wallet.inventory;
    this.deps.buildings.sync(state.buildings);
    this.deps.particles.chips(new THREE.Vector3(this.deps.player.position.x, 0.6, this.deps.player.position.z), 10);
    this.deps.events.emit({ type: 'sfx', name: 'place' });
    this.deps.events.emit({ type: 'inventory', inventory: state.inventory });
    this.deps.floating.show(this.deps.player.position, `Built ${BUILDINGS[this.selected].name}`, '#5fa86b');
    this.deps.changed();
    this.refreshGhost();
  }

  private fail(message: string): void {
    this.deps.events.emit({ type: 'toast', message });
    this.deps.floating.show(this.deps.player.position, message, '#d9534f');
    this.deps.events.emit({ type: 'sfx', name: 'clink' });
  }

  private clearGhost(): void {
    if (!this.ghost) return;
    this.deps.homestead.group.remove(this.ghost);
    this.ghost.traverse((node) => {
      if (node instanceof THREE.Mesh) node.geometry.dispose();
    });
    this.ghost = null;
    this.ghostSignature = '';
  }
}
