/**
 * A short full-screen fade used when resting at the campfire or cottage.
 * Purely cosmetic; it never blocks input.
 */

export class ScreenFade {
  private readonly el: HTMLDivElement;
  private timer = 0;

  constructor() {
    this.el = document.createElement('div');
    this.el.setAttribute('aria-hidden', 'true');
    Object.assign(this.el.style, {
      position: 'fixed',
      inset: '0',
      background: '#1a120b',
      opacity: '0',
      pointerEvents: 'none',
      transition: 'opacity 180ms ease-in-out',
      zIndex: '40',
    } satisfies Partial<CSSStyleDeclaration>);
    document.body.appendChild(this.el);
  }

  play(): void {
    this.el.style.opacity = '0.85';
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      this.el.style.opacity = '0';
    }, 180);
  }

  dispose(): void {
    window.clearTimeout(this.timer);
    this.el.remove();
  }
}
