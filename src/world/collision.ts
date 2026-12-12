/**
 * Two-dimensional collision for the walkable world: circles (trees, rocks,
 * NPCs) and axis-aligned boxes (stalls, fences, river banks, cliffs).
 *
 * Pure math with no three.js import so it can be unit tested directly.
 */

export type Collider =
  | { kind: 'circle'; x: number; z: number; r: number }
  | { kind: 'aabb'; minX: number; maxX: number; minZ: number; maxZ: number };

export interface Point2 {
  x: number;
  z: number;
}

export function circleCollider(x: number, z: number, r: number): Collider {
  return { kind: 'circle', x, z, r };
}

export function boxCollider(minX: number, maxX: number, minZ: number, maxZ: number): Collider {
  return { kind: 'aabb', minX, maxX, minZ, maxZ };
}

/** True when a circle at (x, z) with `radius` overlaps the collider. */
export function overlaps(collider: Collider, x: number, z: number, radius: number): boolean {
  if (collider.kind === 'circle') {
    return Math.hypot(x - collider.x, z - collider.z) < radius + collider.r;
  }
  const nearestX = Math.max(collider.minX, Math.min(x, collider.maxX));
  const nearestZ = Math.max(collider.minZ, Math.min(z, collider.maxZ));
  return Math.hypot(x - nearestX, z - nearestZ) < radius;
}

/** Pushes a circle out of one collider, returning the corrected position. */
export function pushOut(collider: Collider, x: number, z: number, radius: number): Point2 {
  if (collider.kind === 'circle') {
    const dx = x - collider.x;
    const dz = z - collider.z;
    const distance = Math.hypot(dx, dz);
    const minimum = radius + collider.r;
    if (distance >= minimum) return { x, z };
    // Degenerate centre: pick a stable direction instead of dividing by zero.
    if (distance < 1e-5) return { x: collider.x + minimum, z: collider.z };
    const scale = minimum / distance;
    return { x: collider.x + dx * scale, z: collider.z + dz * scale };
  }
  const nearestX = Math.max(collider.minX, Math.min(x, collider.maxX));
  const nearestZ = Math.max(collider.minZ, Math.min(z, collider.maxZ));
  const dx = x - nearestX;
  const dz = z - nearestZ;
  const distance = Math.hypot(dx, dz);
  if (distance >= radius) return { x, z };
  if (distance > 1e-5) {
    const scale = radius / distance;
    return { x: nearestX + dx * scale, z: nearestZ + dz * scale };
  }
  // Centre is inside the box: leave through the nearest face.
  const left = x - collider.minX;
  const right = collider.maxX - x;
  const top = z - collider.minZ;
  const bottom = collider.maxZ - z;
  const nearest = Math.min(left, right, top, bottom);
  if (nearest === left) return { x: collider.minX - radius, z };
  if (nearest === right) return { x: collider.maxX + radius, z };
  if (nearest === top) return { x, z: collider.minZ - radius };
  return { x, z: collider.maxZ + radius };
}

/**
 * All colliders in one place. `resolve` is iterative so a corner between two
 * boxes settles instead of jittering.
 */
export class CollisionWorld {
  private readonly colliders: Collider[] = [];

  /** Keeps the walker inside the island rectangle with rounded corners. */
  readonly bounds: { half: number; corner: number };

  constructor(bounds: { half: number; corner: number }) {
    this.bounds = bounds;
  }

  add(collider: Collider): Collider {
    this.colliders.push(collider);
    return collider;
  }

  addCircle(x: number, z: number, r: number): Collider {
    return this.add(circleCollider(x, z, r));
  }

  addBox(minX: number, maxX: number, minZ: number, maxZ: number): Collider {
    return this.add(boxCollider(minX, maxX, minZ, maxZ));
  }

  /** Drops one collider, e.g. when a placed structure is removed. */
  remove(collider: Collider): void {
    const index = this.colliders.indexOf(collider);
    if (index >= 0) this.colliders.splice(index, 1);
  }

  clear(): void {
    this.colliders.length = 0;
  }

  /** True when the circle would overlap anything (including the island edge). */
  blocked(x: number, z: number, radius: number): boolean {
    if (!this.insideBounds(x, z, radius)) return true;
    return this.colliders.some((collider) => overlaps(collider, x, z, radius));
  }

  /** Slides the circle out of every overlap; returns the corrected position. */
  resolve(x: number, z: number, radius: number): Point2 {
    let px = x;
    let pz = z;
    for (let pass = 0; pass < 3; pass += 1) {
      let moved = false;
      for (const collider of this.colliders) {
        if (!overlaps(collider, px, pz, radius)) continue;
        const next = pushOut(collider, px, pz, radius);
        if (next.x !== px || next.z !== pz) {
          px = next.x;
          pz = next.z;
          moved = true;
        }
      }
      if (!moved) break;
    }
    return this.clampToBounds(px, pz, radius);
  }

  insideBounds(x: number, z: number, radius: number): boolean {
    const half = this.bounds.half - radius;
    const corner = this.bounds.corner;
    const dx = Math.max(0, Math.abs(x) - (half - corner));
    const dz = Math.max(0, Math.abs(z) - (half - corner));
    return dx * dx + dz * dz <= corner * corner;
  }

  private clampToBounds(x: number, z: number, radius: number): Point2 {
    const half = this.bounds.half - radius;
    const corner = this.bounds.corner;
    const inner = half - corner;
    // Only the part beyond the inner rectangle counts toward the corner arc.
    const ox = Math.max(0, Math.abs(x) - inner);
    const oz = Math.max(0, Math.abs(z) - inner);
    const distance = Math.hypot(ox, oz);
    if (distance <= corner) {
      return {
        x: Math.max(-half, Math.min(half, x)),
        z: Math.max(-half, Math.min(half, z)),
      };
    }
    const scale = corner / distance;
    return {
      x: Math.sign(x) * (inner + ox * scale),
      z: Math.sign(z) * (inner + oz * scale),
    };
  }
}
