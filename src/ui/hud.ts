/**
 * The cozy HUD: coins, stamina, day/time and zone on the left; sound, map and
 * inventory buttons on the right; the six-slot hotbar and the interaction
 * prompt pill along the bottom. Values are patched from a slow poll, so the
 * DOM only changes when something actually changed.
 */

import { CROPS, ITEM_NAMES, countItem, seedId, type ToolTier } from '../logic/data';
import type { GameState } from '../logic/state';
import { maxStaminaFor } from '../logic/shop';
import { HOTBAR_SLOTS, seedShortName, shortNameFor, type Hotbar, type HotbarEntry } from '../world/hotbar';
import { ZONE_DEFS, type ZoneId } from '../world/constants';
import { el, icon, setText, setWidth } from './dom';
import { formatClock, formatCount, formatDay, formatGold, isNight, parsePrompt } from './format';
import { hudIcons, itemIcon, toolIcon } from './icons';

export type DrawerTab = 'inventory' | 'map';

export interface HudDeps {
  state: GameState;
  hotbar: Hotbar;
  soundEnabled(): boolean;
  zone(): ZoneId | null;
  onSelectSlot(index: number): void;
  onToggleSound(): void;
  onOpenDrawer(tab: DrawerTab): void;
}

const TIER_COLORS: Record<ToolTier, string> = {
  wood: '#8a5a35',
  copper: '#c97a45',
  iron: '#b9b4ae',
  crystal: '#8fe3e8',
};

interface SlotView {
  label: string;
  short: string;
  icon: string;
  count: number;
  tier: ToolTier | null;
}

function slotView(entry: HotbarEntry, hotbar: Hotbar, state: GameState): SlotView {
  if (entry.kind === 'seed') {
    const id = seedId(hotbar.seed);
    return { label: `${CROPS[hotbar.seed].name} Seeds`, short: seedShortName(hotbar.seed), icon: itemIcon(id), count: countItem(state.inventory, id), tier: null };
  }
  if (entry.kind === 'food') {
    const item = hotbar.food;
    return { label: ITEM_NAMES[item] ?? entry.label, short: shortNameFor(item) ?? entry.short ?? entry.label, icon: itemIcon(item), count: countItem(state.inventory, item), tier: null };
  }
  const tool = entry.tool ?? 'axe';
  return {
    label: entry.label,
    short: entry.short ?? entry.label,
    icon: toolIcon(tool),
    count: 0,
    tier: tool === 'hoe' ? null : state.tools[tool],
  };
}

export class Hud {
  readonly root: HTMLElement;
  private readonly coinValue: HTMLElement;
  private readonly staminaFill: HTMLElement;
  private readonly staminaText: HTMLElement;
  private readonly dayText: HTMLElement;
  private readonly timeText: HTMLElement;
  private readonly dayGlyph: HTMLElement;
  private readonly zoneText: HTMLElement;
  private readonly zoneDot: HTMLElement;
  private readonly soundButton: HTMLButtonElement;
  private readonly prompt: HTMLElement;
  private readonly promptKey: HTMLElement;
  private readonly promptText: HTMLElement;
  private readonly hotbar: HTMLElement;
  private hotbarSignature = '';
  private promptSignature = '\u0000';

  constructor(private readonly deps: HudDeps) {
    this.root = el('div', 'tv-ui');

    const left = el('div', 'tv-hud-left');
    const coin = el('div', 'tv-chip');
    coin.append(el('span', 'tv-coin'), (this.coinValue = el('span', 'tv-chip-value', '0')));

    const stamina = el('div', 'tv-stamina');
    const staminaHead = el('div', 'tv-stamina-head');
    staminaHead.append(el('span', '', 'Stamina'), (this.staminaText = el('span', '', '100 / 100')));
    const track = el('div', 'tv-stamina-track');
    this.staminaFill = el('div', 'tv-stamina-fill');
    track.append(this.staminaFill);
    stamina.append(staminaHead, track);

    const badge = el('div', 'tv-badge');
    this.dayGlyph = icon(hudIcons.sun);
    this.dayText = el('span', '', 'Day 1');
    this.timeText = el('span', '', '08:00');
    badge.append(this.dayGlyph, this.dayText, el('span', '', '\u00b7'), this.timeText);

    const zone = el('div', 'tv-zone');
    this.zoneDot = el('span', 'tv-zone-dot');
    this.zoneText = el('span', '', 'Riverbank Homestead');
    zone.append(this.zoneDot, this.zoneText);

    left.append(coin, stamina, badge, zone);

    const right = el('div', 'tv-hud-right');
    this.soundButton = el('button', 'tv-iconbtn');
    this.soundButton.type = 'button';
    this.soundButton.title = 'Toggle sound';
    this.soundButton.setAttribute('aria-label', 'Toggle sound');
    this.soundButton.innerHTML = hudIcons.soundOff;
    this.soundButton.addEventListener('click', () => this.deps.onToggleSound());
    const mapButton = el('button', 'tv-iconbtn');
    mapButton.type = 'button';
    mapButton.title = 'Map';
    mapButton.setAttribute('aria-label', 'Open map');
    mapButton.innerHTML = hudIcons.map;
    mapButton.addEventListener('click', () => this.deps.onOpenDrawer('map'));
    const bagButton = el('button', 'tv-iconbtn');
    bagButton.type = 'button';
    bagButton.title = 'Inventory';
    bagButton.setAttribute('aria-label', 'Open inventory');
    bagButton.innerHTML = hudIcons.bag;
    bagButton.addEventListener('click', () => this.deps.onOpenDrawer('inventory'));
    right.append(this.soundButton, mapButton, bagButton);

    this.prompt = el('div', 'tv-prompt tv-hidden');
    this.promptKey = el('span', 'tv-kbd', 'E');
    this.promptText = el('span', 'tv-prompt-text', '');
    this.prompt.append(this.promptKey, this.promptText);

    this.hotbar = el('div', 'tv-hotbar');

    this.root.append(left, right, this.prompt, this.hotbar);
    document.body.appendChild(this.root);
    this.update();
    this.renderHotbar();
  }

  /** Polled a few times a second by the UI orchestrator. */
  update(): void {
    const { state } = this.deps;
    setText(this.coinValue, formatGold(state.gold));
    const max = maxStaminaFor(state.backpackLevel);
    setWidth(this.staminaFill, (state.stamina / max) * 100);
    setText(this.staminaText, `${Math.round(state.stamina)} / ${max}`);
    setText(this.dayText, formatDay(state.day));
    setText(this.timeText, formatClock(state.timeOfDay));
    const night = isNight(state.timeOfDay);
    if (this.dayGlyph.dataset.night !== String(night)) {
      this.dayGlyph.dataset.night = String(night);
      this.dayGlyph.innerHTML = night ? hudIcons.moon : hudIcons.sun;
    }

    const zone = this.deps.zone();
    const def = zone ? ZONE_DEFS.find((entry) => entry.id === zone) : undefined;
    setText(this.zoneText, def ? def.name : 'The wild island');
    const dot = def?.accent ?? '#7a5f48';
    if (this.zoneDot.dataset.color !== dot) {
      this.zoneDot.dataset.color = dot;
      this.zoneDot.style.background = dot;
    }

    const sound = this.deps.soundEnabled();
    if (this.soundButton.dataset.on !== String(sound)) {
      this.soundButton.dataset.on = String(sound);
      this.soundButton.innerHTML = sound ? hudIcons.soundOn : hudIcons.soundOff;
      this.soundButton.classList.toggle('is-active', sound);
      this.soundButton.setAttribute('aria-pressed', String(sound));
    }

    this.renderHotbar();
  }

  setPrompt(text: string | null): void {
    const signature = text ?? '\u0000';
    if (signature === this.promptSignature) return;
    this.promptSignature = signature;
    if (!text) {
      this.prompt.classList.add('tv-hidden');
      return;
    }
    const parts = parsePrompt(text);
    this.prompt.classList.remove('tv-hidden');
    this.promptKey.textContent = parts.key ?? '';
    this.promptKey.classList.toggle('tv-hidden', parts.key === null);
    this.promptText.textContent = parts.label;
  }

  setBuildMode(active: boolean): void {
    this.hotbar.classList.toggle('tv-hidden', active);
  }

  private renderHotbar(): void {
    const { hotbar, state } = this.deps;
    const views = HOTBAR_SLOTS.map((entry) => slotView(entry, hotbar, state));
    const signature = `${hotbar.index}:${hotbar.seed}:${hotbar.food}:${views
      .map((view) => `${view.label}:${view.short}:${view.count}:${view.tier ?? ''}`)
      .join('|')}`;
    if (signature === this.hotbarSignature) return;
    this.hotbarSignature = signature;
    this.hotbar.replaceChildren();
    HOTBAR_SLOTS.forEach((_entry, index) => {
      const view = views[index];
      if (!view) return;
      const slot = el('button', 'tv-slot');
      slot.type = 'button';
      slot.title = `${view.label} (${index + 1})`;
      slot.setAttribute('aria-label', `${view.label}, slot ${index + 1}`);
      slot.setAttribute('aria-pressed', String(index === hotbar.index));
      if (index === hotbar.index) slot.classList.add('is-selected');
      slot.append(el('span', 'tv-slot-num', String(index + 1)));
      if (view.tier) {
        const dot = el('span', 'tv-slot-tier');
        dot.style.background = TIER_COLORS[view.tier];
        slot.append(dot);
      }
      const glyph = icon(view.icon);
      glyph.className = 'tv-slot-icon';
      slot.append(glyph, el('span', 'tv-slot-label', view.short));
      const count = formatCount(view.count);
      if (count) slot.append(el('span', 'tv-slot-count', count));
      slot.addEventListener('click', () => this.deps.onSelectSlot(index));
      this.hotbar.append(slot);
    });
  }

  destroy(): void {
    this.root.remove();
  }
}
