/**
 * The build-mode palette that replaces the hotbar: one card per structure with
 * its icon, name and cost, plus the cottage upgrade card showing the tier
 * transformation. Clicking a card selects it for the ghost placement.
 */

import { BUILDINGS, COTTAGE_NAMES, ITEM_NAMES, costEntries, type BuildingId, type Cost } from '../logic/data';
import { cottageUpgradeCost } from '../logic/building';
import type { GameState } from '../logic/state';
import { BUILD_PALETTE, type BuildMode } from '../world/buildMode';
import { el } from './dom';
import { buildingIcon } from './icons';

export interface BuildPaletteDeps {
  state: GameState;
  buildMode: BuildMode;
}

export function costLabel(cost: Cost): string {
  const parts: string[] = [];
  if (cost.gold > 0) parts.push(`${cost.gold} g`);
  for (const [item, count] of costEntries(cost)) parts.push(`${count} ${ITEM_NAMES[item] ?? item}`);
  return parts.length > 0 ? parts.join(' + ') : 'free';
}

export class BuildPalette {
  readonly root: HTMLElement;
  private selected: BuildingId | null = null;

  constructor(private readonly deps: BuildPaletteDeps) {
    this.root = el('div', 'tv-build-palette tv-hidden');
    document.body.appendChild(this.root);
  }

  setActive(active: boolean, selected: BuildingId | null): void {
    this.selected = selected;
    this.root.classList.toggle('tv-hidden', !active);
    // Always redraw while open: the cottage card is re-emitted after an
    // upgrade with the same selection, and its tier text has changed.
    if (active) this.render();
  }

  render(): void {
    this.root.replaceChildren();
    BUILD_PALETTE.forEach((type, index) => {
      const card = el('button', 'tv-build-card');
      card.type = 'button';
      if (type === this.selected) card.classList.add('is-selected');
      const glyph = el('span', 'tv-build-icon');
      glyph.innerHTML = buildingIcon(type);
      const name = type === 'cottage' ? 'Cottage' : BUILDINGS[type].name;
      card.append(el('span', 'tv-slot-num', String(index + 1)), glyph, el('span', 'tv-build-name', name));
      if (type === 'cottage') {
        const tier = this.deps.state.cottageTier;
        const cost = cottageUpgradeCost(tier);
        const transform = el('span', 'tv-build-transform');
        transform.textContent = tier >= 3 ? `${COTTAGE_NAMES[3]} - complete` : `${COTTAGE_NAMES[tier]} \u2192 ${COTTAGE_NAMES[(tier + 1) as 2 | 3]}`;
        card.append(transform, el('span', 'tv-build-cost', cost ? costLabel(cost) : 'complete'));
      } else {
        card.append(el('span', 'tv-build-cost', costLabel(BUILDINGS[type].cost)));
      }
      card.addEventListener('click', () => this.deps.buildMode.select(index));
      this.root.append(card);
    });
  }

  destroy(): void {
    this.root.remove();
  }
}
