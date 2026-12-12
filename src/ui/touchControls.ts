/**
 * Mobile overlay: a virtual joystick and action buttons. It feeds the same
 * InputManager actions as the keyboard, so the game code never branches on
 * touch. Only mounted on touch devices.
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

  const base = document.createElement('div');
  base.className = 'tv-touch-stick';
  const knob = document.createElement('div');
  knob.className = 'tv-touch-knob';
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
  buttonHost.className = 'tv-touch-buttons';
  for (const button of buttons) {
    const element = document.createElement('button');
    element.type = 'button';
    element.className = 'tv-touch-btn';
    element.textContent = button.label;
    element.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      input.press(button.action);
    });
    buttonHost.appendChild(element);
  }
  root.appendChild(buttonHost);

  const sprint = document.createElement('button');
  sprint.type = 'button';
  sprint.className = 'tv-touch-sprint';
  sprint.textContent = 'Sprint';
  let sprintOn = false;
  sprint.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    sprintOn = !sprintOn;
    input.setTouchSprint(sprintOn);
    sprint.classList.toggle('is-on', sprintOn);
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
      input.setTouchSprint(false);
      root.remove();
    },
  };
}
