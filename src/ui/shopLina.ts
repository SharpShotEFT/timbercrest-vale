/**
 * Lina's Tailor & Cosmetic Boutique: a live rotating 3D try-on beside tabs for
 * hats, outfits, back accessories and the hair/skin/outfit color palettes.
 * Buying or equipping updates the preview and the world avatar together.
 */

import {
  COLOR_PALETTES,
  COLOR_SLOTS,
  COSMETICS,
  COSMETIC_CATEGORIES,
  COSMETIC_CATEGORY_NAMES,
  type CosmeticCategory,
  type ColorSlot,
} from '../logic/data';
import { buyColor, buyCosmetic, catalogByCategory, equipCosmetic, isEquipped, isUnlocked, setColor, swatchFor } from '../logic/cosmetics';
import type { GameState } from '../logic/state';
import type { GameEvents } from '../world/events';
import { el } from './dom';
import { AvatarPreview } from './avatarPreview';
import { openModal, tabRow, type ModalShell } from './modal';

type LinaTab = CosmeticCategory | 'colors';

export interface LinaDeps {
  state: GameState;
  events: GameEvents;
  changed(): void;
  onClose(): void;
  onLookChanged(): void;
  toast(message: string): void;
}

const TABS: readonly { id: LinaTab; label: string }[] = [
  ...COSMETIC_CATEGORIES.map((category) => ({ id: category as LinaTab, label: COSMETIC_CATEGORY_NAMES[category] })),
  { id: 'colors', label: 'Colors' },
];

export class LinaShop {
  private shell: ModalShell | null = null;
  private preview: AvatarPreview | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private tab: LinaTab = 'hat';

  constructor(private readonly deps: LinaDeps) {}

  get isOpen(): boolean {
    return this.shell !== null;
  }

  open(tab: LinaTab = this.tab): void {
    if (this.shell) this.close();
    this.tab = tab;
    this.shell = openModal({
      title: "Lina's Tailor & Cosmetic Boutique",
      greeting: 'Lina: try it on, spin around, and see how it feels.',
      gold: this.deps.state.gold,
      onClose: () => {
        this.shell = null;
        this.preview?.dispose();
        this.preview = null;
        this.canvas = null;
        this.deps.onClose();
      },
    });
    this.render();
  }

  close(): void {
    if (!this.shell) return;
    const shell = this.shell;
    this.shell = null;
    shell.close();
  }

  private toast(message: string): void {
    this.deps.toast(message);
  }

  private afterLookChange(): void {
    this.preview?.setLook(this.deps.state.cosmetics);
    this.deps.onLookChanged();
    this.deps.changed();
  }

  private render(): void {
    const shell = this.shell;
    if (!shell) return;
    shell.setGold(this.deps.state.gold);

    const layout = el('div', 'tv-lina-layout');
    const previewColumn = el('div', 'tv-preview');
    if (!this.canvas) {
      this.canvas = el('canvas', 'tv-preview-canvas');
      this.canvas.setAttribute('aria-label', 'Live 3D preview of your avatar');
      this.preview = new AvatarPreview(this.canvas);
      this.preview.setLook(this.deps.state.cosmetics);
    }
    previewColumn.append(this.canvas, el('div', 'tv-preview-caption', 'Live try-on - turns on its own'));
    const main = el('div', 'tv-lina-main');
    main.append(
      tabRow(TABS as readonly { id: string; label: string }[], this.tab, (id) => {
        this.tab = id as LinaTab;
        this.render();
      }),
    );
    main.append(this.tab === 'colors' ? this.renderColors() : this.renderCategory(this.tab));
    layout.append(previewColumn, main);
    shell.body.replaceChildren(layout);
    requestAnimationFrame(() => this.preview?.refreshSize());
  }

  private renderCategory(category: CosmeticCategory): HTMLElement {
    const state = this.deps.state;
    const grid = el('div', 'tv-tile-grid');
    const ids = catalogByCategory()[category];
    for (const id of ids) {
      const def = COSMETICS[id];
      if (!def) continue;
      const owned = isUnlocked(state.cosmetics, id);
      const equipped = isEquipped(state.cosmetics, id);
      const tile = el('div', 'tv-tile');
      if (equipped) tile.classList.add('is-equipped');
      tile.append(el('div', 'tv-tile-name', def.name));
      const meta = el('div', 'tv-tile-meta');
      meta.append(el('span', '', owned ? (equipped ? 'Equipped' : 'Owned') : `${def.price} g`));
      tile.append(meta);
      if (equipped) {
        const done = el('button', 'tv-btn tv-small tv-ghost', 'Equipped');
        done.type = 'button';
        done.disabled = true;
        tile.append(done);
      } else if (owned) {
        const equip = el('button', 'tv-btn tv-small', 'Equip');
        equip.type = 'button';
        equip.addEventListener('click', () => this.equip(category, id));
        tile.append(equip);
      } else {
        const buy = el('button', 'tv-btn tv-small tv-accent', `Buy (${def.price} g)`);
        buy.type = 'button';
        if (state.gold < def.price) {
          buy.disabled = true;
          buy.title = `Need ${def.price - state.gold} more gold`;
          tile.append(buy, el('span', 'tv-reason', `Need ${def.price - state.gold} more gold`));
        } else {
          buy.addEventListener('click', () => this.buy(id));
          tile.append(buy);
        }
      }
      grid.append(tile);
    }
    return grid;
  }

  private renderColors(): HTMLElement {
    const state = this.deps.state;
    const wrap = el('div');
    for (const slot of COLOR_SLOTS) {
      const section = el('div', 'tv-swatch-section');
      section.append(el('h4', '', `${slot[0]?.toUpperCase() ?? ''}${slot.slice(1)}`));
      const row = el('div', 'tv-swatch-row');
      for (const swatch of COLOR_PALETTES[slot]) {
        const owned = isUnlocked(state.cosmetics, swatch.id);
        const active = state.cosmetics.colors[slot] === swatch.id;
        const chip = el('button', 'tv-swatch');
        chip.type = 'button';
        if (active) chip.classList.add('is-active');
        chip.title = owned ? swatch.name : `${swatch.name} - ${swatch.price} g`;
        const dot = el('span', 'tv-swatch-dot');
        dot.style.background = swatch.hex;
        chip.append(dot, el('span', '', swatch.name), el('span', '', owned ? (active ? 'Worn' : 'Apply') : `${swatch.price} g`));
        chip.addEventListener('click', () => this.pickColor(slot, swatch.id));
        row.append(chip);
      }
      section.append(row);
      wrap.append(section);
    }
    return wrap;
  }

  private buy(id: string): void {
    const state = this.deps.state;
    const def = COSMETICS[id];
    if (!def) return;
    const result = buyCosmetic(state.cosmetics, id, state.gold);
    if (!result.ok || result.gold === undefined || !result.cosmetics) {
      this.toast(result.message ?? 'Lina cannot sell that');
      return;
    }
    state.gold = result.gold;
    state.cosmetics = result.cosmetics;
    this.deps.events.emit({ type: 'sfx', name: 'coin' });
    this.afterLookChange();
    this.toast(`Bought ${def.name}`);
    this.render();
  }

  private equip(category: CosmeticCategory, id: string): void {
    const state = this.deps.state;
    const result = equipCosmetic(state.cosmetics, category, id);
    if (!result.ok || !result.cosmetics) {
      this.toast(result.message ?? 'You do not own that yet');
      return;
    }
    state.cosmetics = result.cosmetics;
    this.afterLookChange();
    this.render();
  }

  private pickColor(slot: ColorSlot, id: string): void {
    const state = this.deps.state;
    const swatch = swatchFor(slot, id);
    if (!swatch) return;
    if (!isUnlocked(state.cosmetics, id)) {
      const bought = buyColor(state.cosmetics, slot, id, state.gold);
      if (!bought.ok || bought.gold === undefined || !bought.cosmetics) {
        this.toast(bought.message ?? 'Lina cannot sell that color');
        return;
      }
      state.gold = bought.gold;
      state.cosmetics = bought.cosmetics;
      this.deps.events.emit({ type: 'sfx', name: 'coin' });
      this.toast(`Bought ${swatch.name}`);
    }
    const applied = setColor(state.cosmetics, slot, id);
    if (!applied.ok || !applied.cosmetics) {
      this.toast(applied.message ?? 'That color cannot be worn');
      return;
    }
    state.cosmetics = applied.cosmetics;
    this.afterLookChange();
    this.render();
  }
}
