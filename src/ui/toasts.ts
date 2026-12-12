/**
 * The toast stack: short feedback pills that fade away on their own.
 */

import { el } from './dom';

const MAX_TOASTS = 4;
const LIFETIME_MS = 3200;

export class Toasts {
  readonly root: HTMLElement;

  constructor() {
    this.root = el('div', 'tv-toasts');
    document.body.appendChild(this.root);
  }

  show(message: string): void {
    const toast = el('div', 'tv-toast', message);
    this.root.append(toast);
    while (this.root.childElementCount > MAX_TOASTS) this.root.firstElementChild?.remove();
    window.setTimeout(() => toast.remove(), LIFETIME_MS);
  }

  destroy(): void {
    this.root.remove();
  }
}
