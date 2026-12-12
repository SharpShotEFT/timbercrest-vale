/**
 * The shipping bin's quick-sell panel. Lists everything in the pack that can
 * be sold, with its unit price, and sells a whole stack per press.
 */

import { ITEM_NAMES, inventoryEntries, type ItemId } from '../logic/data';
import { sellItem, sellPrice } from '../logic/shop';
import type { GameState } from '../logic/state';
import type { GameEvents } from '../world/events';

export interface QuickSellDeps {
  state: GameState;
  events: GameEvents;
  changed: () => void;
}

const PANEL_FONT = '"Nunito", "Trebuchet MS", system-ui, sans-serif';

function style(el: HTMLElement, css: Partial<CSSStyleDeclaration>): void {
  Object.assign(el.style, css);
}

export class QuickSellPanel {
  private el: HTMLDivElement | null = null;

  constructor(private readonly deps: QuickSellDeps) {}

  get isOpen(): boolean {
    return this.el !== null;
  }

  toggle(): void {
    if (this.isOpen) this.close();
    else this.open();
  }

  open(): void {
    if (this.isOpen) return;
    const panel = document.createElement('div');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'Shipping bin');
    style(panel, {
      position: 'fixed',
      top: '88px',
      right: '24px',
      width: '320px',
      maxHeight: '70vh',
      overflowY: 'auto',
      background: 'var(--bg-panel, rgba(255,248,235,0.92))',
      color: 'var(--ink, #3b2a1e)',
      border: '2px solid var(--line, rgba(59,42,30,0.18))',
      borderRadius: '16px',
      boxShadow: 'var(--shadow, 0 6px 18px rgba(40,25,10,0.25))',
      padding: '16px',
      fontFamily: PANEL_FONT,
      fontSize: '14px',
      fontWeight: '600',
      zIndex: '30',
    });
    this.el = panel;
    document.body.appendChild(panel);
    this.render();
  }

  close(): void {
    this.el?.remove();
    this.el = null;
  }

  private render(): void {
    const panel = this.el;
    if (!panel) return;
    const { state } = this.deps;
    panel.replaceChildren();

    const header = document.createElement('div');
    style(header, { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' });
    const title = document.createElement('strong');
    title.textContent = 'Shipping Bin';
    style(title, { fontSize: '20px', fontWeight: '800' });
    const gold = document.createElement('span');
    gold.textContent = `${state.gold} g`;
    style(gold, { color: 'var(--ink-soft, #7a5f48)', fontVariantNumeric: 'tabular-nums' });
    header.append(title, gold);
    panel.append(header);

    const sellables = inventoryEntries(state.inventory).filter(([item]) => sellPrice(item) > 0);
    if (sellables.length === 0) {
      const empty = document.createElement('p');
      empty.textContent = 'Your pack is empty - go gather!';
      style(empty, { margin: '8px 0 16px', color: 'var(--ink-soft, #7a5f48)' });
      panel.append(empty);
    } else {
      for (const [item, count] of sellables) {
        const row = document.createElement('div');
        style(row, {
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '8px',
          padding: '6px 0',
          borderBottom: '1px solid var(--line, rgba(59,42,30,0.18))',
        });
        const label = document.createElement('span');
        label.textContent = `${ITEM_NAMES[item] ?? item} x${count}`;
        const right = document.createElement('span');
        style(right, { display: 'flex', alignItems: 'center', gap: '8px' });
        const price = document.createElement('span');
        price.textContent = `${sellPrice(item) * count} g`;
        style(price, { color: 'var(--ink-soft, #7a5f48)', fontVariantNumeric: 'tabular-nums' });
        const sell = this.button(`Sell ${count}`, () => this.sell(item, count));
        right.append(price, sell);
        row.append(label, right);
        panel.append(row);
      }
    }

    const footer = document.createElement('div');
    style(footer, { display: 'flex', gap: '8px', marginTop: '12px' });
    footer.append(
      this.button('Sell everything', () => this.sellAll(), 'var(--accent, #e8893a)'),
      this.button('Close', () => this.close()),
    );
    panel.append(footer);
  }

  private button(label: string, onClick: () => void, background = 'var(--accent-2, #5fa86b)'): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    style(button, {
      background,
      color: '#fff8eb',
      border: 'none',
      borderRadius: '999px',
      padding: '6px 12px',
      fontFamily: PANEL_FONT,
      fontSize: '12px',
      fontWeight: '800',
      cursor: 'pointer',
    });
    button.addEventListener('click', onClick);
    return button;
  }

  private sell(item: ItemId, count: number): void {
    const { state } = this.deps;
    const result = sellItem({ gold: state.gold, inventory: state.inventory }, item, count);
    if (!result.ok || !result.wallet) {
      this.deps.events.emit({ type: 'toast', message: result.message ?? 'Bram will not buy that' });
      return;
    }
    state.gold = result.wallet.gold;
    state.inventory = result.wallet.inventory;
    this.deps.events.emit({ type: 'inventory', inventory: state.inventory });
    this.deps.events.emit({ type: 'sfx', name: 'coin' });
    this.deps.changed();
    this.render();
  }

  private sellAll(): void {
    const sellables = inventoryEntries(this.deps.state.inventory).filter(([item]) => sellPrice(item) > 0);
    for (const [item, count] of sellables) this.sell(item, count);
  }
}
