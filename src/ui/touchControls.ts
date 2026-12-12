/**
 * Minimal mobile overlay: a virtual joystick and action buttons. The UI part
 * replaces the styling; this keeps the same input actions as the keyboard.
 * Only mounted on touch devices.
 */

import type { InputManager } from '../world/input';

export interface TouchControls {
  element: HTMLElement;
  dispose(): void;
}

export function isTouchDevice(): boolean {
  return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
}

export function createTouchControls(input: InputManager): TouchControls | null {
  if (!isTouchDevice()) return null;

  const root = document.createElement('div');
  root.className = 'tv-touch';
  root.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:20;touch-action:none;user-select:none;';

  const base = document.createElement('div');
  base.style.cssText =
    'position:absolute;left:20px;bottom:24px;width:128px;height:128px;border-radius:50%;pointer-events:auto;background:rgba(255,248,235,0.28);border:2px solid rgba(59,42,30,0.28);backdrop-filter:blur(2px);touch-action:none;';
  const knob = document.createElement('div');
  knob.style.cssText =
    'position:absolute;left:50%;top:50%;width:54px;height:54px;margin:-27px 0 0 -27px;border-radius:50%;background:rgba(255,248,235,0.75);border:2px solid rgba(59,42,30,0.3);touch-action:none;';
  base.appendChild(knob);
  root.appendChild(base);

  let active = false;
  let pointerId: number | null = null;

  const update = (event: PointerEvent): void => {
    const rect = base.getBoundingClientRect();
    const dx = event.clientX - (rect.left + rect.width / 2);
    const dy = event.clientY - (rect.top + rect.height / 2);
    const radius = rect.width / 2;
    const length = Math.hypot(dx, dy);
    const scale = length > radius ? radius / length : 1;
    const x = (dx * scale) / radius;
    const y = (dy * scale) / radius;
    knob.style.transform = `translate(${x * radius * 0.55}px, ${y * radius * 0.55}px)`;
    input.setTouchMove(x, -y);
  };

  const onDown = (event: PointerEvent): void => {
    active = true;
    pointerId = event.pointerId;
    base.setPointerCapture(event.pointerId);
    update(event);
  };
  const onMove = (event: PointerEvent): void => {
    if (!active || event.pointerId !== pointerId) return;
    update(event);
  };
  const onUp = (event: PointerEvent): void => {
    if (event.pointerId !== pointerId) return;
    active = false;
    pointerId = null;
    knob.style.transform = '';
    input.setTouchMove(0, 0);
    base.releasePointerCapture(event.pointerId);
  };
  base.addEventListener('pointerdown', onDown);
  base.addEventListener('pointermove', onMove);
  base.addEventListener('pointerup', onUp);
  base.addEventListener('pointercancel', onUp);

  const buttons: Array<{ label: string; action: string }> = [
    { label: 'Use', action: 'use' },
    { label: 'E', action: 'interact' },
    { label: 'B', action: 'build' },
    { label: 'M', action: 'map' },
  ];
  const buttonHost = document.createElement('div');
  buttonHost.style.cssText = 'position:absolute;right:20px;bottom:24px;display:grid;grid-template-columns:repeat(2,64px);gap:10px;pointer-events:auto;';
  for (const button of buttons) {
    const element = document.createElement('button');
    element.type = 'button';
    element.textContent = button.label;
    element.style.cssText =
      'width:64px;height:64px;border-radius:50%;border:2px solid rgba(59,42,30,0.28);background:rgba(255,248,235,0.75);color:#3b2a1e;font:800 16px "Nunito","Trebuchet MS",system-ui,sans-serif;touch-action:none;';
    element.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      input.press(button.action);
    });
    buttonHost.appendChild(element);
  }
  root.appendChild(buttonHost);

  const sprint = document.createElement('button');
  sprint.type = 'button';
  sprint.textContent = 'Sprint';
  sprint.style.cssText =
    'position:absolute;left:160px;bottom:44px;width:72px;height:48px;border-radius:999px;border:2px solid rgba(59,42,30,0.28);background:rgba(255,248,235,0.75);color:#3b2a1e;font:800 13px "Nunito","Trebuchet MS",system-ui,sans-serif;pointer-events:auto;touch-action:none;';
  let sprintOn = false;
  sprint.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    sprintOn = !sprintOn;
    input.setTouchSprint(sprintOn);
    sprint.style.background = sprintOn ? 'rgba(232,137,58,0.8)' : 'rgba(255,248,235,0.75)';
  });
  root.appendChild(sprint);

  document.body.appendChild(root);

  return {
    element: root,
    dispose(): void {
      base.removeEventListener('pointerdown', onDown);
      base.removeEventListener('pointermove', onMove);
      base.removeEventListener('pointerup', onUp);
      base.removeEventListener('pointercancel', onUp);
      input.setTouchMove(0, 0);
      root.remove();
    },
  };
}
