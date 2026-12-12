/**
 * Boots the whole valley: renderer, scene, every world module, the player and
 * the game loop with a clamped delta time.
 */

import * as THREE from 'three';
import { loadGame, saveGame, type StorageAdapter } from '../logic/save';
import { dayTick } from '../logic/farming';
import type { GameState } from '../logic/state';
import { SPAWN, WORLD, zoneAt, type ZoneId } from './constants';
import { buildTerrain, terrainHeightAt } from './terrain';
import { River } from './river';
import { SkyCycle } from './sky';
import { ForestTrees } from './trees';
import { QuarryRocks } from './rocks';
import { Forageables } from './forage';
import { buildMarket, type MarketHandles } from './market';
import { buildHomestead, type HomesteadHandles } from './homestead';
import { BuildingsManager } from './buildings';
import { BuildMode } from './buildMode';
import { Windmill } from './landmarks';
import { PlayerAvatar } from './player';
import { OrbitCamera } from './camera';
import { InputManager } from './input';
import { GatherNodeManager } from './gatherNodes';
import { AmbientParticles, ParticleSystem } from './particles';
import { FloatingText } from './feedback';
import { Hotbar } from './hotbar';
import { PlayerController } from './playerController';
import { WorldActions } from './actions';
import { GameEvents } from './events';
import { CollisionWorld } from './collision';
import { createTouchControls, type TouchControls } from '../ui/touchControls';
import { QuickSellPanel } from '../ui/quickSell';
import { ScreenFade } from '../ui/fade';
import type { TvDebug } from './debug';

/** In-game minutes per real second: a full day is six real minutes. */
const MINUTES_PER_SECOND = 4;
const MAX_DT = 0.05;

function browserStorage(): StorageAdapter {
  return {
    getItem: (key) => {
      try {
        return window.localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    setItem: (key, value) => {
      try {
        window.localStorage.setItem(key, value);
      } catch {
        // Private browsing can refuse storage; the game still runs.
      }
    },
    removeItem: (key) => {
      try {
        window.localStorage.removeItem(key);
      } catch {
        // Ignore the same refusal.
      }
    },
  };
}

export interface GameOptions {
  storage?: StorageAdapter;
  state?: GameState;
}

export class TimbercrestGame {
  readonly state: GameState;
  readonly events = new GameEvents();
  readonly scene = new THREE.Scene();
  readonly renderer: THREE.WebGLRenderer;
  readonly collision: CollisionWorld;
  readonly avatar = new PlayerAvatar();
  readonly hotbar = new Hotbar();

  private readonly host: HTMLElement;
  private readonly storage: StorageAdapter;
  private readonly cameraController: OrbitCamera;
  private readonly input: InputManager;
  private readonly sky: SkyCycle;
  private readonly river: River;
  private readonly trees: ForestTrees;
  private readonly rocks: QuarryRocks;
  private readonly forage: Forageables;
  private readonly market: MarketHandles;
  private readonly homestead: HomesteadHandles;
  private readonly buildings: BuildingsManager;
  private readonly buildMode: BuildMode;
  private readonly quickSell: QuickSellPanel;
  private readonly fade: ScreenFade;
  private readonly windmill: Windmill;
  private readonly gather = new GatherNodeManager();
  private readonly particles: ParticleSystem;
  private readonly ambient: AmbientParticles;
  private readonly floating: FloatingText;
  private readonly player: PlayerController;
  private readonly actions: WorldActions;
  private readonly touch: TouchControls | null;
  private readonly debug: TvDebug;
  private readonly onResize = (): void => this.resize();

  private frameId = 0;
  private lastTime = 0;
  private running = false;
  private dirty = false;
  private saveTimer = 0;
  private clockTimer = 0;
  private autosave = 0;
  private zone: ZoneId | null = null;

  constructor(host: HTMLElement, options: GameOptions = {}) {
    this.host = host;
    this.storage = options.storage ?? browserStorage();
    this.state = options.state ?? loadGame(this.storage);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(host.clientWidth || window.innerWidth, host.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(this.renderer.domElement);

    this.collision = new CollisionWorld({ half: WORLD.islandHalf, corner: WORLD.islandCorner });

    buildTerrain(this.scene, this.collision);
    this.river = new River(this.scene, this.collision);
    this.sky = new SkyCycle(this.scene);
    this.trees = new ForestTrees(this.scene, this.collision, this.gather);
    this.rocks = new QuarryRocks(this.scene, this.collision, this.gather);
    this.forage = new Forageables(this.scene);
    this.market = buildMarket(this.scene, this.collision);
    this.homestead = buildHomestead(this.scene, this.collision, this.state.cottageTier);
    this.buildings = new BuildingsManager(this.scene, this.collision);
    this.buildings.sync(this.state.buildings);
    this.windmill = new Windmill(this.scene, this.collision);
    this.particles = new ParticleSystem(this.scene);
    this.ambient = new AmbientParticles(this.scene);
    this.floating = new FloatingText(this.scene);
    this.fade = new ScreenFade();
    this.quickSell = new QuickSellPanel({ state: this.state, events: this.events, changed: () => this.markDirty() });

    this.scene.add(this.avatar.root);
    this.avatar.setLook(this.state.cosmetics);
    const heading = this.state.player.yaw;
    const cameraYaw = Math.atan2(-Math.cos(heading), -Math.sin(heading));
    this.cameraController = new OrbitCamera(
      (host.clientWidth || window.innerWidth) / (host.clientHeight || window.innerHeight),
      Number.isFinite(cameraYaw) ? cameraYaw : SPAWN.yaw,
    );
    this.input = new InputManager(this.renderer.domElement);
    this.player = new PlayerController({
      avatar: this.avatar,
      input: this.input,
      camera: this.cameraController,
      collision: this.collision,
      state: this.state,
      groundHeight: terrainHeightAt,
    });
    this.actions = new WorldActions({
      state: this.state,
      events: this.events,
      avatar: this.avatar,
      player: this.player,
      gather: this.gather,
      forage: this.forage,
      particles: this.particles,
      floating: this.floating,
      hotbar: this.hotbar,
      market: this.market,
      homestead: this.homestead,
      openShipping: () => this.quickSell.open(),
      fade: () => this.fade.play(),
      changed: () => this.markDirty(),
      syncFarm: () => this.homestead.farm.sync(this.state.farmTiles),
    });
    this.homestead.farm.sync(this.state.farmTiles);
    this.buildMode = new BuildMode({
      state: this.state,
      input: this.input,
      camera: this.cameraController,
      player: this.player,
      homestead: this.homestead,
      buildings: this.buildings,
      particles: this.particles,
      floating: this.floating,
      events: this.events,
      changed: () => this.markDirty(),
    });
    this.touch = createTouchControls(this.input);

    this.debug = {
      state: this.state,
      ready: false,
      zone: null,
      player: { x: this.player.position.x, z: this.player.position.z, yaw: heading },
      teleport: (x, z, yaw) => this.teleport(x, z, yaw),
      step: (seconds) => this.step(seconds),
      getPrompt: () => this.getPrompt(),
    };
    window.__tv = this.debug;

    window.addEventListener('resize', this.onResize);
    window.addEventListener('beforeunload', this.saveNow);
    this.cameraController.update(this.player.position);
  }

  private markDirty(): void {
    this.dirty = true;
    this.saveTimer = 0;
  }

  private readonly saveNow = (): void => {
    if (!this.dirty && this.saveTimer === 0) return;
    saveGame(this.state, this.storage);
    this.dirty = false;
  };

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.frameId = requestAnimationFrame(this.frame);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.frameId);
  }

  /** Advances the simulation without drawing; used by headless checks. */
  step(seconds: number): void {
    const fixed = 1 / 60;
    const steps = Math.max(1, Math.round(seconds / fixed));
    for (let i = 0; i < steps; i += 1) this.update(fixed);
  }

  teleport(x: number, z: number, yaw?: number): void {
    this.player.teleport(x, z, yaw);
    this.cameraController.update(this.player.position);
    this.debug.player.x = x;
    this.debug.player.z = z;
    if (yaw !== undefined) this.debug.player.yaw = yaw;
  }

  private readonly frame = (now: number): void => {
    if (!this.running) return;
    const dt = Math.min(MAX_DT, Math.max(0, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.update(dt);
    this.renderer.render(this.scene, this.cameraController.camera);
    if (!this.debug.ready) this.debug.ready = true;
    this.frameId = requestAnimationFrame(this.frame);
  };

  private update(dt: number): void {
    this.cameraController.handleInput(this.input, dt);
    this.player.update(dt);
    this.cameraController.update(this.player.position);

    while (this.input.consume('escape') > 0) {
      if (this.quickSell.isOpen) this.quickSell.close();
      else if (this.buildMode.active) this.buildMode.exit();
    }
    this.buildMode.update();
    if (!this.buildMode.active) {
      this.actions.handleInput(this.input);
      this.actions.updatePrompt();
    }

    this.state.timeOfDay += dt * MINUTES_PER_SECOND;
    while (this.state.timeOfDay >= 1440) {
      this.state.timeOfDay -= 1440;
      this.state.day += 1;
      this.advanceDay();
    }
    // Day and time persist too: autosave the clock even without an action.
    this.autosave += dt;
    if (this.autosave >= 30) {
      this.autosave = 0;
      this.markDirty();
    }
    const night = this.sky.update(dt, this.state.timeOfDay, this.player.position);
    this.river.update(dt, night);
    this.ambient.update(dt, night);
    this.trees.update(dt);
    this.rocks.update(dt);
    this.gather.update(dt, Date.now());
    this.forage.update(Date.now());
    this.market.update(dt, this.player.position);
    this.homestead.update(dt, night);
    this.buildings.update(dt, night);
    this.windmill.update(dt);
    this.particles.update(dt);
    this.floating.update(dt);

    const zone = zoneAt(this.player.position.x, this.player.position.z);
    if (zone !== this.zone) {
      this.zone = zone;
      this.debug.zone = zone;
      this.events.emit({ type: 'zone', zone });
    }

    this.clockTimer += dt;
    if (this.clockTimer > 3) {
      this.clockTimer = 0;
      this.events.emit({ type: 'clock', day: this.state.day, timeOfDay: this.state.timeOfDay });
    }

    this.debug.player.x = this.player.position.x;
    this.debug.player.z = this.player.position.z;
    this.debug.player.yaw = this.player.heading;

    if (this.dirty) {
      this.saveTimer += dt;
      if (this.saveTimer > 0.6) this.saveNow();
    }
  }

  /** The interaction pill text the UI part reads: build prompt or farm/shop prompt. */
  getPrompt(): string | null {
    return this.buildMode.active ? this.buildMode.prompt : this.actions.currentPrompt;
  }

  /** One day passed: watered crops grow and soil dries out. */
  private advanceDay(): void {
    this.state.farmTiles = dayTick(this.state.farmTiles);
    this.homestead.farm.sync(this.state.farmTiles);
    this.markDirty();
  }

  private resize(): void {
    const width = this.host.clientWidth || window.innerWidth;
    const height = this.host.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height);
    this.cameraController.resize(width / height);
  }

  dispose(): void {
    this.stop();
    this.saveNow();
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('beforeunload', this.saveNow);
    this.touch?.dispose();
    this.input.dispose();
    this.quickSell.close();
    this.fade.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
    if (window.__tv === this.debug) delete window.__tv;
  }
}
