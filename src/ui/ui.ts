/**
 * The UI layer: mounts the HUD, toasts, drawer, build palette and both shop
 * modals, and wires them to the world's event bus and game state. It never
 * owns a rule; every purchase, sale or equip goes through src/logic and then
 * asks the world to refresh what the player sees.
 */

import './styles.css';
import type { BuildingId } from '../logic/data';
import type { GameState } from '../logic/state';
import type { GameAudio } from '../audio/audio';
import type { WorldActions } from '../world/actions';
import type { BuildMode } from '../world/buildMode';
import type { ZoneId } from '../world/constants';
import type { GameEvents } from '../world/events';
import type { Hotbar } from '../world/hotbar';
import type { PlayerAvatar } from '../world/player';
import { BuildPalette } from './buildPalette';
import { Drawer } from './drawer';
import { Hud, type DrawerTab } from './hud';
import { BramShop } from './shopBram';
import { LinaShop } from './shopLina';
import { Toasts } from './toasts';

export interface UiDeps {
  state: GameState;
  events: GameEvents;
  hotbar: Hotbar;
  actions: WorldActions;
  buildMode: BuildMode;
  avatar: PlayerAvatar;
  audio: GameAudio;
  changed(): void;
  zone(): ZoneId | null;
}

const POLL_MS = 140;

export class GameUI {
  readonly hud: Hud;
  private readonly toasts: Toasts;
  private readonly drawer: Drawer;
  private readonly buildPalette: BuildPalette;
  private readonly bram: BramShop;
  private readonly lina: LinaShop;
  private readonly unsubscribes: Array<() => void> = [];
  private readonly timer: number;

  constructor(deps: UiDeps) {
    const { state, events, hotbar, actions, buildMode, avatar, audio } = deps;
    this.toasts = new Toasts();
    this.drawer = new Drawer({
      state,
      player: () => ({ x: state.player.x, z: state.player.z, yaw: state.player.yaw }),
    });
    this.hud = new Hud({
      state,
      hotbar,
      soundEnabled: () => audio.isEnabled,
      zone: () => deps.zone(),
      onSelectSlot: (index) => actions.selectSlot(index),
      onToggleSound: () => {
        audio.toggle();
        this.hud.update();
      },
      onOpenDrawer: (tab) => this.drawer.toggle(tab),
    });
    this.buildPalette = new BuildPalette({ state, buildMode });
    this.bram = new BramShop({
      state,
      events,
      changed: () => deps.changed(),
      onClose: () => undefined,
      onToolChanged: () => actions.refreshTool(),
      toast: (message) => this.toasts.show(message),
    });
    this.lina = new LinaShop({
      state,
      events,
      changed: () => deps.changed(),
      onClose: () => undefined,
      onLookChanged: () => avatar.setLook(state.cosmetics),
      toast: (message) => this.toasts.show(message),
    });

    this.unsubscribes.push(
      events.on('toast', (event) => this.toasts.show(event.message)),
      events.on('prompt', (event) => this.hud.setPrompt(event.text)),
      events.on('inventory', () => this.hud.update()),
      events.on('clock', () => this.hud.update()),
      events.on('zone', () => this.hud.update()),
      events.on('hotbar', () => this.hud.update()),
      events.on('tool', () => this.hud.update()),
      events.on('build', (event) => this.onBuild(event.active, event.selected)),
      events.on('shop', (event) => this.openShop(event.shop)),
      events.on('sfx', (event) => audio.play(event.name)),
    );

    this.timer = window.setInterval(() => this.poll(), POLL_MS);
  }

  get isModalOpen(): boolean {
    return this.bram.isOpen || this.lina.isOpen;
  }

  openShop(shop: 'bram' | 'lina'): void {
    this.drawer.close();
    if (shop === 'bram') {
      this.lina.close();
      this.bram.open();
    } else {
      this.bram.close();
      this.lina.open();
    }
  }

  openDrawer(tab: DrawerTab): void {
    this.drawer.openTab(tab);
  }

  /** M or I: the same tab closes the drawer, another one switches to it. */
  toggleDrawer(tab: DrawerTab): void {
    this.drawer.toggle(tab);
  }

  /** Esc: close the topmost panel. Returns false when nothing was open. */
  handleEscape(): boolean {
    if (this.bram.isOpen) {
      this.bram.close();
      return true;
    }
    if (this.lina.isOpen) {
      this.lina.close();
      return true;
    }
    if (this.drawer.isOpen) {
      this.drawer.close();
      return true;
    }
    return false;
  }

  closeAll(): void {
    this.bram.close();
    this.lina.close();
    this.drawer.close();
  }

  /** Polled a few times a second: cheap text/width patches, no rebuilds. */
  poll(): void {
    this.hud.update();
    this.drawer.update();
  }

  private onBuild(active: boolean, selected: BuildingId | null): void {
    this.buildPalette.setActive(active, selected);
    this.hud.setBuildMode(active);
  }

  dispose(): void {
    window.clearInterval(this.timer);
    for (const unsubscribe of this.unsubscribes) unsubscribe();
    this.bram.close();
    this.lina.close();
    this.hud.destroy();
    this.toasts.destroy();
    this.drawer.destroy();
    this.buildPalette.destroy();
  }
}
