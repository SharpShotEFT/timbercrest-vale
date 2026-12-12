/**
 * Bram's Toolsmith & Outfitter: sell gathered goods, buy crop seeds, and
 * upgrade tools, backpack and boots. Every upgrade shows the before/after stat
 * bars, and a tool upgrade refreshes the model in the player's hand at once.
 */

import {
  CROPS,
  ITEM_NAMES,
  TIER_NAMES,
  TOOL_IDS,
  TOOL_NAMES,
  costEntries,
  inventoryEntries,
  type Cost,
  type CropId,
  type ItemId,
  type ToolId,
  type ToolTier,
} from '../logic/data';
import {
  BACKPACK_COSTS,
  BOOTS_COSTS,
  MAX_BACKPACK_LEVEL,
  MAX_BOOTS_LEVEL,
  buyBackpack,
  buyBoots,
  buySeed,
  buyToolUpgrade,
  compareStats,
  formatStat,
  sellItem,
  sellPrice,
  statsFor,
  toolUpgradeCost,
  type StatKey,
  type ToolStats,
} from '../logic/shop';
import type { GameState } from '../logic/state';
import type { GameEvents } from '../world/events';
import { el } from './dom';
import { formatDelta, statBar } from './format';
import { itemIcon, toolIcon } from './icons';
import { openModal, tabRow, type ModalShell } from './modal';

export type BramTab = 'sell' | 'seeds' | 'equipment';

export interface BramDeps {
  state: GameState;
  events: GameEvents;
  changed(): void;
  onClose(): void;
  onToolChanged(): void;
  toast(message: string): void;
}

const TABS: readonly { id: BramTab; label: string }[] = [
  { id: 'sell', label: 'Sell' },
  { id: 'seeds', label: 'Seeds' },
  { id: 'equipment', label: 'Equipment' },
];

function owned(state: GameState, item: ItemId): number {
  return state.inventory[item] ?? 0;
}

/** Why a purchase is unavailable, or null when it can be bought. */
export function costReason(cost: Cost, state: GameState): string | null {
  if (state.gold < cost.gold) return `Need ${cost.gold - state.gold} more gold`;
  for (const [item, count] of costEntries(cost)) {
    const held = owned(state, item);
    if (held < count) return `Need ${count - held} more ${ITEM_NAMES[item] ?? item}`;
  }
  return null;
}

export function costText(cost: Cost, state: GameState): string {
  const parts: string[] = [];
  if (cost.gold > 0) parts.push(`${cost.gold} g`);
  for (const [item, count] of costEntries(cost)) {
    parts.push(`${count} ${ITEM_NAMES[item] ?? item} (${owned(state, item)})`);
  }
  return parts.length > 0 ? parts.join(' + ') : 'free';
}

function statRows(before: ToolStats, after: ToolStats, keys: readonly StatKey[]): HTMLElement {
  const box = el('div', 'tv-stats');
  for (const delta of compareStats(before, after)) {
    if (!keys.includes(delta.key)) continue;
    // A row that reads "0 -> 0" says nothing about this tool.
    if (delta.before === 0 && delta.after === 0) continue;
    const row = el('div', 'tv-stat');
    const name = el(
      'span',
      'tv-stat-name',
      `${delta.label} ${formatStat(delta.key, delta.before)} \u2192 ${formatStat(delta.key, delta.after)}`,
    );
    const bar = el('div', 'tv-bar');
    bar.title = `${formatStat(delta.key, delta.before)} to ${formatStat(delta.key, delta.after)}`;
    const { beforePct, afterPct } = statBar(delta.before, delta.after);
    const base = el('span', 'tv-bar-before');
    base.style.width = `${beforePct}%`;
    const gain = el('span', 'tv-bar-gain');
    gain.style.left = `${beforePct}%`;
    gain.style.width = `${Math.max(0, afterPct - beforePct)}%`;
    bar.append(base, gain);
    const value = el('span', delta.delta > 0 ? 'tv-stat-value tv-gain' : 'tv-stat-value', formatDelta(delta.before, delta.after));
    row.append(name, bar, value);
    box.append(row);
  }
  return box;
}

function nextTier(tier: ToolTier): ToolTier | null {
  const order: ToolTier[] = ['wood', 'copper', 'iron', 'crystal'];
  return order[order.indexOf(tier) + 1] ?? null;
}

export class BramShop {
  private shell: ModalShell | null = null;
  private tab: BramTab = 'equipment';

  constructor(private readonly deps: BramDeps) {}

  get isOpen(): boolean {
    return this.shell !== null;
  }

  open(tab: BramTab = this.tab): void {
    if (this.shell) this.close();
    this.tab = tab;
    this.shell = openModal({
      title: "Bram's Toolsmith & Outfitter",
      greeting: 'Bram: sturdy tools, fair prices. What can I forge for you?',
      gold: this.deps.state.gold,
      onClose: () => {
        this.shell = null;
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

  private render(): void {
    const shell = this.shell;
    if (!shell) return;
    shell.setGold(this.deps.state.gold);
    shell.tabs.replaceChildren(
      tabRow(TABS, this.tab, (id) => {
        this.tab = id as BramTab;
        this.render();
      }),
    );
    shell.body.replaceChildren();
    if (this.tab === 'sell') this.renderSell(shell);
    else if (this.tab === 'seeds') this.renderSeeds(shell);
    else this.renderEquipment(shell);
  }

  private toast(message: string): void {
    this.deps.toast(message);
  }

  // ------------------------------------------------------------------ sell

  private renderSell(shell: ModalShell): void {
    const state = this.deps.state;
    const sellables = inventoryEntries(state.inventory).filter(([item]) => sellPrice(item) > 0);
    if (sellables.length === 0) {
      shell.body.append(el('p', 'tv-empty', 'Your pack is empty - go gather!'));
      return;
    }
    for (const [item, count] of sellables) {
      const row = el('div', 'tv-row');
      const main = el('div', 'tv-row-main');
      const glyph = el('span', 'tv-inv-icon');
      glyph.innerHTML = itemIcon(item);
      const text = el('div');
      text.append(el('div', 'tv-row-name', ITEM_NAMES[item] ?? item), el('div', 'tv-row-sub', `${sellPrice(item)} g each - ${count} in pack`));
      main.append(glyph, text);
      const actions = el('div', 'tv-card-actions');
      actions.append(
        this.button(`Sell 1 (${sellPrice(item)} g)`, () => this.sell(item, 1)),
        this.button(`Sell all (${sellPrice(item) * count} g)`, () => this.sell(item, count), 'tv-btn tv-ghost tv-small'),
      );
      row.append(main, actions);
      shell.body.append(row);
    }
    shell.body.append(this.button('Sell everything', () => this.sellAll(), 'tv-btn tv-accent'));
  }

  private sell(item: ItemId, count: number): void {
    const state = this.deps.state;
    const result = sellItem({ gold: state.gold, inventory: state.inventory }, item, count);
    if (!result.ok || !result.wallet) {
      this.toast(result.message ?? 'Bram will not buy that');
      return;
    }
    state.gold = result.wallet.gold;
    state.inventory = result.wallet.inventory;
    this.deps.events.emit({ type: 'sfx', name: 'coin' });
    this.deps.changed();
    this.toast(`Sold ${count} ${ITEM_NAMES[item] ?? item}`);
    this.render();
  }

  private sellAll(): void {
    const sellables = inventoryEntries(this.deps.state.inventory).filter(([item]) => sellPrice(item) > 0);
    for (const [item, count] of sellables) this.sell(item, count);
  }

  // ----------------------------------------------------------------- seeds

  private renderSeeds(shell: ModalShell): void {
    const state = this.deps.state;
    const grid = el('div', 'tv-card-grid');
    for (const crop of Object.values(CROPS)) {
      const card = el('div', 'tv-card');
      const title = el('div', 'tv-card-title');
      const glyph = el('span', 'tv-inv-icon');
      glyph.innerHTML = itemIcon(`${crop.id}Seed`);
      title.append(el('span', '', `${crop.name} Seeds`), glyph);
      const seedCount = owned(state, `${crop.id}Seed`);
      card.append(
        title,
        el('div', 'tv-card-sub', `${crop.seedPrice} g each - grows in ${crop.growthDays} watered days - sells for ${crop.sellPrice} g`),
        el('div', 'tv-card-sub', `${seedCount} in pack`),
      );
      const reason = state.gold < crop.seedPrice ? `Need ${crop.seedPrice - state.gold} more gold` : null;
      const actions = el('div', 'tv-card-actions');
      actions.append(
        this.buyButton(`Buy 1 (${crop.seedPrice} g)`, reason, () => this.buySeed(crop.id, 1)),
        this.buyButton(`Buy 5 (${crop.seedPrice * 5} g)`, state.gold < crop.seedPrice * 5 ? 'Not enough gold' : null, () =>
          this.buySeed(crop.id, 5),
        ),
      );
      card.append(actions);      grid.append(card);
    }
    shell.body.append(grid);
  }

  private buySeed(crop: CropId, count: number): void {
    const state = this.deps.state;
    const result = buySeed({ gold: state.gold, inventory: state.inventory }, crop, count);
    if (!result.ok || !result.wallet) {
      this.toast(result.message ?? 'Bram cannot sell that seed');
      return;
    }
    state.gold = result.wallet.gold;
    state.inventory = result.wallet.inventory;
    this.deps.events.emit({ type: 'sfx', name: 'coin' });
    this.deps.changed();
    this.toast(`Bought ${count} ${CROPS[crop].name} seeds`);
    this.render();
  }

  // ------------------------------------------------------------- equipment

  private renderEquipment(shell: ModalShell): void {
    const state = this.deps.state;
    const gear = { backpack: state.backpackLevel, boots: state.bootsLevel };
    const grid = el('div', 'tv-card-grid');

    for (const tool of TOOL_IDS) {
      const current = state.tools[tool];
      const next = nextTier(current);
      const cost = toolUpgradeCost(tool, current);
      const card = el('div', 'tv-card');
      const title = el('div', 'tv-card-title');
      const glyph = el('span', 'tv-inv-icon');
      glyph.innerHTML = toolIcon(tool);
      title.append(el('span', '', TOOL_NAMES[tool]), glyph);
      card.append(title, el('div', 'tv-card-sub', next ? `${TIER_NAMES[current]} \u2192 ${TIER_NAMES[next]}` : `${TIER_NAMES[current]} - fully upgraded`));
      card.append(statRows(statsFor(tool, current, gear), statsFor(tool, next ?? current, gear), ['power', 'swingSpeed', 'harvestYield', 'wateringRadius', 'tierAccess']));
      if (cost && next) {
        card.append(el('div', 'tv-card-sub', costText(cost, state)));
        const reason = costReason(cost, state);
        card.append(this.buyButton(`Upgrade (${cost.gold} g)`, reason, () => this.upgradeTool(tool)));
      } else {
        card.append(el('div', 'tv-card-sub', 'Nothing left to forge for this tool'));
      }
      grid.append(card);
    }

    const backpackCost = BACKPACK_COSTS[state.backpackLevel];
    const backpackCard = el('div', 'tv-card');
    backpackCard.append(el('div', 'tv-card-title', 'Backpack'), el('div', 'tv-card-sub', `Level ${state.backpackLevel} of ${MAX_BACKPACK_LEVEL}`));
    backpackCard.append(
      statRows(
        statsFor('axe', state.tools.axe, { backpack: state.backpackLevel, boots: state.bootsLevel }),
        statsFor('axe', state.tools.axe, { backpack: Math.min(MAX_BACKPACK_LEVEL, state.backpackLevel + 1), boots: state.bootsLevel }),
        ['maxStamina'],
      ),
    );
    if (backpackCost) {
      backpackCard.append(el('div', 'tv-card-sub', costText(backpackCost, state)));
      backpackCard.append(this.buyButton('Upgrade pack', costReason(backpackCost, state), () => this.upgradeBackpack()));
    } else {
      backpackCard.append(el('div', 'tv-card-sub', 'Your pack is already the biggest'));
    }
    grid.append(backpackCard);

    const bootsCost = BOOTS_COSTS[state.bootsLevel];
    const bootsCard = el('div', 'tv-card');
    bootsCard.append(el('div', 'tv-card-title', 'Sprint Boots'), el('div', 'tv-card-sub', `Level ${state.bootsLevel} of ${MAX_BOOTS_LEVEL}`));
    bootsCard.append(
      statRows(
        statsFor('axe', state.tools.axe, { backpack: state.backpackLevel, boots: state.bootsLevel }),
        statsFor('axe', state.tools.axe, { backpack: state.backpackLevel, boots: Math.min(MAX_BOOTS_LEVEL, state.bootsLevel + 1) }),
        ['moveSpeed'],
      ),
    );
    if (bootsCost) {
      bootsCard.append(el('div', 'tv-card-sub', costText(bootsCost, state)));
      bootsCard.append(this.buyButton('Upgrade boots', costReason(bootsCost, state), () => this.upgradeBoots()));
    } else {
      bootsCard.append(el('div', 'tv-card-sub', 'Your boots are already the fastest'));
    }
    grid.append(bootsCard);

    shell.body.append(grid);
  }

  private upgradeTool(tool: ToolId): void {
    const state = this.deps.state;
    const result = buyToolUpgrade({ gold: state.gold, inventory: state.inventory }, tool, state.tools[tool]);
    if (!result.ok || !result.tier || !result.wallet) {
      this.toast(result.message ?? 'Bram cannot upgrade that yet');
      return;
    }
    state.gold = result.wallet.gold;
    state.inventory = result.wallet.inventory;
    state.tools[tool] = result.tier;
    this.deps.events.emit({ type: 'sfx', name: 'upgrade' });
    this.deps.onToolChanged();
    this.deps.changed();
    this.toast(`${TOOL_NAMES[tool]} upgraded to ${TIER_NAMES[result.tier]}`);
    this.render();
  }

  private upgradeBackpack(): void {
    const state = this.deps.state;
    const result = buyBackpack({ gold: state.gold, inventory: state.inventory }, state.backpackLevel);
    if (!result.ok || !result.level || !result.wallet) {
      this.toast(result.message ?? 'Bram cannot upgrade that pack');
      return;
    }
    state.gold = result.wallet.gold;
    state.inventory = result.wallet.inventory;
    state.backpackLevel = result.level;
    this.deps.events.emit({ type: 'sfx', name: 'upgrade' });
    this.deps.changed();
    this.toast('Your pack grew - more stamina');
    this.render();
  }

  private upgradeBoots(): void {
    const state = this.deps.state;
    const result = buyBoots({ gold: state.gold, inventory: state.inventory }, state.bootsLevel);
    if (!result.ok || !result.level || !result.wallet) {
      this.toast(result.message ?? 'Bram cannot upgrade those boots');
      return;
    }
    state.gold = result.wallet.gold;
    state.inventory = result.wallet.inventory;
    state.bootsLevel = result.level;
    this.deps.events.emit({ type: 'sfx', name: 'upgrade' });
    this.deps.changed();
    this.toast('Your boots feel lighter');
    this.render();
  }

  // --------------------------------------------------------------- helpers

  private button(label: string, onClick: () => void, className = 'tv-btn tv-small'): HTMLButtonElement {
    const node = el('button', className, label);
    node.type = 'button';
    node.addEventListener('click', onClick);
    return node;
  }

  private buyButton(label: string, reason: string | null, onClick: () => void): DocumentFragment {
    const fragment = document.createDocumentFragment();
    const node = this.button(label, onClick);
    if (reason) {
      node.disabled = true;
      node.title = reason;
      node.setAttribute('aria-disabled', 'true');
    }
    fragment.append(node);
    if (reason) fragment.append(el('span', 'tv-reason', reason));
    return fragment;
  }
}
