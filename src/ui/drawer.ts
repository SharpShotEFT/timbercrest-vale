/**
 * The right-hand drawer with two tabs: the inventory grid and a top-down map
 * of the island with zone labels and the player's arrow.
 */

import { ITEM_NAMES, inventoryEntries } from '../logic/data';
import type { GameState } from '../logic/state';
import { WORLD, ZONE_DEFS, BRIDGES, FARM_ORIGIN, BUILD_ORIGIN } from '../world/constants';
import { clear, el } from './dom';
import { itemIcon } from './icons';
import type { DrawerTab } from './hud';

export interface DrawerDeps {
  state: GameState;
  player(): { x: number; z: number; yaw: number };
}

const MAP_SIZE = 360;
const WORLD_SPAN = WORLD.size;

function worldToMap(x: number, z: number): { x: number; y: number } {
  return {
    x: ((x + WORLD_SPAN / 2) / WORLD_SPAN) * MAP_SIZE,
    y: ((z + WORLD_SPAN / 2) / WORLD_SPAN) * MAP_SIZE,
  };
}

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export class Drawer {
  readonly root: HTMLElement;
  private readonly body: HTMLElement;
  private readonly inventoryTab: HTMLButtonElement;
  private readonly mapTab: HTMLButtonElement;
  private canvas: HTMLCanvasElement | null = null;
  private inventorySignature = '';
  private tab: DrawerTab = 'inventory';
  private open = false;

  constructor(private readonly deps: DrawerDeps) {
    this.root = el('aside', 'tv-drawer');
    this.root.setAttribute('aria-label', 'Inventory and map');

    const head = el('div', 'tv-drawer-head');
    head.append(el('span', 'tv-drawer-title', 'Your pack'));
    const close = el('button', 'tv-btn tv-ghost tv-small', 'Close');
    close.type = 'button';
    close.addEventListener('click', () => this.close());
    head.append(close);

    const tabs = el('div', 'tv-tabs');
    this.inventoryTab = el('button', 'tv-tab', 'Inventory');
    this.inventoryTab.type = 'button';
    this.inventoryTab.addEventListener('click', () => this.openTab('inventory'));
    this.mapTab = el('button', 'tv-tab', 'Map');
    this.mapTab.type = 'button';
    this.mapTab.addEventListener('click', () => this.openTab('map'));
    tabs.append(this.inventoryTab, this.mapTab);

    this.body = el('div', 'tv-drawer-body');
    this.root.append(head, tabs, this.body);
    document.body.appendChild(this.root);
  }

  get isOpen(): boolean {
    return this.open;
  }

  get activeTab(): DrawerTab {
    return this.tab;
  }

  toggle(tab: DrawerTab): void {
    if (this.open && this.tab === tab) this.close();
    else this.openTab(tab);
  }

  openTab(tab: DrawerTab): void {
    this.tab = tab;
    this.open = true;
    this.root.classList.add('is-open');
    this.inventoryTab.classList.toggle('is-active', tab === 'inventory');
    this.mapTab.classList.toggle('is-active', tab === 'map');
    this.render();
  }

  close(): void {
    this.open = false;
    this.root.classList.remove('is-open');
    this.canvas = null;
  }

  /** Redraws the map while the drawer is open so the player arrow follows. */
  update(): void {
    if (!this.open) return;
    if (this.tab === 'map') this.drawMap();
    else this.renderInventory();
  }

  private render(): void {
    if (this.tab === 'map') this.renderMap();
    else this.renderInventory();
  }

  private renderInventory(): void {
    this.canvas = null;
    const entries = inventoryEntries(this.deps.state.inventory).filter(([, count]) => count > 0);
    const signature = entries.map(([item, count]) => `${item}:${count}`).join('|');
    if (signature === this.inventorySignature && this.body.firstElementChild) return;
    this.inventorySignature = signature;
    clear(this.body);
    if (entries.length === 0) {
      this.body.append(el('p', 'tv-empty', 'Your pack is empty - go gather!'));
      return;
    }
    const grid = el('div', 'tv-inv-grid');
    for (const [item, count] of entries) {
      const chip = el('div', 'tv-inv-chip');
      const glyph = el('span', 'tv-inv-icon');
      glyph.innerHTML = itemIcon(item);
      chip.append(glyph, el('span', 'tv-inv-name', ITEM_NAMES[item] ?? item), el('span', 'tv-inv-count', `x${count}`));
      grid.append(chip);
    }
    this.body.append(grid);
  }

  private renderMap(): void {
    this.inventorySignature = '';
    clear(this.body);
    const wrap = el('div', 'tv-map-wrap');
    this.canvas = el('canvas', 'tv-map-canvas');
    this.canvas.width = MAP_SIZE;
    this.canvas.height = MAP_SIZE;
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', 'Map of the island with the four zones and your position');
    wrap.append(this.canvas);
    const legend = el('div', 'tv-map-legend');
    for (const zone of ZONE_DEFS) {
      const item = el('span', 'tv-legend');
      const dot = el('span', 'tv-legend-dot');
      dot.style.background = zone.accent;
      item.append(dot, el('span', '', zone.short));
      legend.append(item);
    }
    wrap.append(legend);
    this.body.append(wrap);
    this.drawMap();
  }

  private drawMap(): void {
    const canvas = this.canvas;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, MAP_SIZE, MAP_SIZE);

    // Surrounding water.
    ctx.fillStyle = '#7fb8cf';
    ctx.fillRect(0, 0, MAP_SIZE, MAP_SIZE);

    // The walkable island: a rounded rectangle matching the world bounds.
    const half = WORLD.islandHalf;
    const topLeft = worldToMap(-half, -half);
    const size = (half * 2 * MAP_SIZE) / WORLD_SPAN;
    ctx.fillStyle = '#a9d47e';
    roundedRect(ctx, topLeft.x, topLeft.y, size, size, (14 * MAP_SIZE) / WORLD_SPAN);
    ctx.fill();
    ctx.strokeStyle = '#e9d6a9';
    ctx.lineWidth = 6;
    ctx.stroke();

    // River running north-south through the middle.
    const river = worldToMap(-WORLD.riverHalfWidth, -half);
    const riverWidth = (WORLD.riverHalfWidth * 2 * MAP_SIZE) / WORLD_SPAN;
    ctx.fillStyle = '#5aa9c9';
    ctx.fillRect(river.x, topLeft.y, riverWidth, size);
    ctx.fillStyle = '#e9d6a9';
    for (const bridge of BRIDGES) {
      const point = worldToMap(-WORLD.riverHalfWidth - 1, bridge.z - bridge.width / 2);
      ctx.fillRect(point.x, point.y, riverWidth + (2 * MAP_SIZE) / WORLD_SPAN, (bridge.width * MAP_SIZE) / WORLD_SPAN);
    }

    // Zone discs and labels.
    ctx.font = '800 12px "Nunito", "Trebuchet MS", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const zone of ZONE_DEFS) {
      const center = worldToMap(zone.center.x, zone.center.z);
      const radius = (zone.radius * MAP_SIZE) / WORLD_SPAN;
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = zone.accent;
      ctx.beginPath();
      ctx.arc(center.x, center.y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#3b2a1e';
      ctx.fillText(zone.short, center.x, center.y);
    }

    // Farm and build grids as small hints.
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#8a5a35';
    const farm = worldToMap(FARM_ORIGIN.x, FARM_ORIGIN.z);
    ctx.fillRect(farm.x, farm.y, (12 * MAP_SIZE) / WORLD_SPAN, (12 * MAP_SIZE) / WORLD_SPAN);
    ctx.fillStyle = '#c9a97a';
    const build = worldToMap(BUILD_ORIGIN.x, BUILD_ORIGIN.z);
    ctx.fillRect(build.x, build.y, (16 * MAP_SIZE) / WORLD_SPAN, (12.8 * MAP_SIZE) / WORLD_SPAN);
    ctx.globalAlpha = 1;

    // Player arrow, pointing along the heading.
    const player = this.deps.player();
    const point = worldToMap(player.x, player.z);
    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.rotate(player.yaw);
    ctx.fillStyle = '#e8893a';
    ctx.strokeStyle = '#fff8eb';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(-6, 6);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-6, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  destroy(): void {
    this.root.remove();
  }
}
