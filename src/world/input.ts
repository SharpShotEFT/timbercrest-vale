/**
 * Keyboard, pointer and touch input. Movement is held state; tool use,
 * interact and menu toggles are queued once per press so a game update never
 * misses or repeats them.
 */

export interface MoveInput {
  x: number;
  z: number;
}

const MOVE_KEYS: Record<string, [number, number]> = {
  KeyW: [0, 1],
  ArrowUp: [0, 1],
  KeyS: [0, -1],
  ArrowDown: [0, -1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

export class InputManager {
  private readonly keys = new Set<string>();
  private readonly pressed = new Set<string>();
  private readonly actions = new Map<string, number>();
  private dragX = 0;
  private dragY = 0;
  private wheelDelta = 0;
  private pointerDown = false;
  private pointerMoved = 0;
  private pointerStart = 0;
  private lastX = 0;
  private lastY = 0;
  private touchMove: MoveInput = { x: 0, z: 0 };
  private touchSprint = false;
  private pointer = { x: 0, y: 0 };

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    const target = event.target;
    if (target instanceof HTMLElement && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
    if (event.code in MOVE_KEYS || ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
    this.keys.add(event.code);
    if (event.repeat) return;
    this.pressed.add(event.code);
    if (/^Digit[1-6]$/.test(event.code)) this.actions.set('hotbar', Number(event.code.slice(5)) - 1);
    if (event.code === 'KeyB') this.actions.set('build', (this.actions.get('build') ?? 0) + 1);
    if (event.code === 'KeyM') this.actions.set('map', (this.actions.get('map') ?? 0) + 1);
    if (event.code === 'KeyI') this.actions.set('inventory', (this.actions.get('inventory') ?? 0) + 1);
    if (event.code === 'Escape') this.actions.set('escape', (this.actions.get('escape') ?? 0) + 1);
    if (event.code === 'KeyE') this.actions.set('interact', (this.actions.get('interact') ?? 0) + 1);
    if (event.code === 'KeyR') this.actions.set('rotate', (this.actions.get('rotate') ?? 0) + 1);
    if (event.code === 'Space' || event.code === 'KeyF') this.actions.set('use', (this.actions.get('use') ?? 0) + 1);
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.code);
  };

  private readonly onPointerDown = (event: PointerEvent): void => {
    this.trackPointer(event);
    if (event.button !== 0) return;
    this.pointerDown = true;
    this.pointerMoved = 0;
    this.pointerStart = performance.now();
    this.lastX = event.clientX;
    this.lastY = event.clientY;
    (event.target as Element | null)?.setPointerCapture?.(event.pointerId);
  };

  /** Pointer position in normalised device coordinates, for build-mode picking. */
  private trackPointer(event: PointerEvent): void {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.pointer = {
      x: ((event.clientX - rect.left) / rect.width) * 2 - 1,
      y: -((event.clientY - rect.top) / rect.height) * 2 + 1,
    };
  }

  get pointerNdc(): { x: number; y: number } {
    return this.pointer;
  }

  private readonly onPointerMove = (event: PointerEvent): void => {
    this.trackPointer(event);
    if (!this.pointerDown) return;
    const dx = event.clientX - this.lastX;
    const dy = event.clientY - this.lastY;
    this.lastX = event.clientX;
    this.lastY = event.clientY;
    this.dragX += dx;
    this.dragY += dy;
    this.pointerMoved += Math.abs(dx) + Math.abs(dy);
  };

  private readonly onPointerUp = (event: PointerEvent): void => {
    if (!this.pointerDown) return;
    this.pointerDown = false;
    if (this.pointerMoved < 6 && performance.now() - this.pointerStart < 350) {
      this.actions.set('use', (this.actions.get('use') ?? 0) + 1);
    }
    (event.target as Element | null)?.releasePointerCapture?.(event.pointerId);
  };

  private readonly onWheel = (event: WheelEvent): void => {
    event.preventDefault();
    this.wheelDelta += event.deltaY;
  };

  constructor(private readonly canvas: HTMLElement) {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('wheel', this.onWheel, { passive: false });
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('wheel', this.onWheel);
  }

  get move(): MoveInput {
    let x = this.touchMove.x;
    let z = this.touchMove.z;
    for (const [code, [mx, mz]] of Object.entries(MOVE_KEYS)) {
      if (!this.keys.has(code)) continue;
      x += mx;
      z += mz;
    }
    const length = Math.hypot(x, z);
    if (length > 1) {
      x /= length;
      z /= length;
    }
    return { x, z };
  }

  get sprint(): boolean {
    return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchSprint;
  }

  get anyKey(): boolean {
    return this.keys.size > 0;
  }

  /** Consumes one queued action, returning how many are left. */
  consume(action: string): number {
    const count = this.actions.get(action) ?? 0;
    if (count > 0) this.actions.set(action, count - 1);
    return count;
  }

  /** Consumes the queued hotbar slot, if a number key was pressed. */
  takeHotbar(): number | null {
    const index = this.actions.get('hotbar');
    if (index === undefined) return null;
    this.actions.delete('hotbar');
    return index;
  }

  consumeDrag(): { x: number; y: number } {
    const drag = { x: this.dragX, y: this.dragY };
    this.dragX = 0;
    this.dragY = 0;
    return drag;
  }

  consumeWheel(): number {
    const wheel = this.wheelDelta;
    this.wheelDelta = 0;
    return wheel;
  }

  /** Touch controls write into the same move vector as the keyboard. */
  setTouchMove(x: number, z: number): void {
    this.touchMove = { x, z };
  }

  setTouchSprint(sprint: boolean): void {
    this.touchSprint = sprint;
  }

  /** Touch buttons queue the same actions as their keys. */
  press(action: string): void {
    this.actions.set(action, (this.actions.get(action) ?? 0) + 1);
  }

  get pressedKeys(): ReadonlySet<string> {
    return this.pressed;
  }
}
