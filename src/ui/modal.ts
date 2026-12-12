/**
 * The shared shop modal shell: overlay, card, stall header with greeting and
 * gold, tabs and a scrolling body. Both vendors build their panels inside it.
 */

import { el } from './dom';
import { hudIcons } from './icons';
import { formatGold } from './format';

export interface ModalShell {
  overlay: HTMLDivElement;
  tabs: HTMLDivElement;
  body: HTMLDivElement;
  setGold(gold: number): void;
  close(): void;
}

export interface ModalOptions {
  title: string;
  greeting: string;
  gold: number;
  onClose(): void;
}

export function openModal(options: ModalOptions): ModalShell {
  const overlay = el('div', 'tv-overlay');
  const modal = el('div', 'tv-modal');
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', options.title);

  const head = el('div', 'tv-modal-head');
  const titles = el('div');
  titles.append(el('div', 'tv-modal-title', options.title), el('div', 'tv-modal-greeting', options.greeting));
  const right = el('div', 'tv-modal-head-right');
  const gold = el('div', 'tv-chip');
  gold.append(el('span', 'tv-coin'), el('span', 'tv-chip-value', formatGold(options.gold)));
  const goldValue = gold.lastElementChild as HTMLElement;
  const closeButton = el('button', 'tv-iconbtn');
  closeButton.type = 'button';
  closeButton.setAttribute('aria-label', 'Close');
  closeButton.innerHTML = hudIcons.close;
  right.append(gold, closeButton);
  head.append(titles, right);

  const tabs = el('div', 'tv-tabs');
  const body = el('div', 'tv-shop-main');
  modal.append(head, tabs, body);
  overlay.append(modal);
  document.body.append(overlay);

  const close = (): void => {
    overlay.remove();
    options.onClose();
  };
  closeButton.addEventListener('click', close);
  overlay.addEventListener('pointerdown', (event) => {
    if (event.target === overlay) close();
  });

  return {
    overlay,
    tabs,
    body,
    setGold(value: number): void {
      goldValue.textContent = formatGold(value);
    },
    close,
  };
}

/** A tab row: names with their key and active state. */
export function tabRow(
  tabs: readonly { id: string; label: string }[],
  active: string,
  onPick: (id: string) => void,
): HTMLDivElement {
  const row = el('div', 'tv-tab-row');
  for (const tab of tabs) {
    const button = el('button', 'tv-tab', tab.label);
    button.type = 'button';
    if (tab.id === active) button.classList.add('is-active');
    button.addEventListener('click', () => onPick(tab.id));
    row.append(button);
  }
  return row;
}
