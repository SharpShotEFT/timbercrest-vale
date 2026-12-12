/**
 * Small DOM helpers shared by every panel. Plain DOM only: the HUD is built
 * once and then patched, so the helpers keep that code short.
 */

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** An element holding trusted, static inline SVG markup from icons.ts. */
export function icon(markup: string, className = 'tv-icon'): HTMLSpanElement {
  const span = document.createElement('span');
  span.className = className;
  span.innerHTML = markup;
  return span;
}

export function button(label: string, className = 'tv-btn', onClick?: () => void): HTMLButtonElement {
  const node = el('button', className, label);
  node.type = 'button';
  if (onClick) node.addEventListener('click', onClick);
  return node;
}

/** Clears a node's children without innerHTML. */
export function clear(node: Element): void {
  while (node.firstChild) node.removeChild(node.firstChild);
}

/** Replaces text only when it changed, to avoid layout churn each tick. */
export function setText(node: Element, text: string): void {
  if (node.textContent !== text) node.textContent = text;
}

export function setWidth(node: HTMLElement, percent: number): void {
  const value = `${Math.max(0, Math.min(100, percent)).toFixed(1)}%`;
  if (node.style.width !== value) node.style.width = value;
}
