/**
 * Shared low-poly materials and tiny geometry helpers. Every material is flat
 * shaded and cached by colour so the whole island stays cheap.
 */

import * as THREE from 'three';

const materialCache = new Map<string, THREE.MeshLambertMaterial>();

export function flat(color: string, options: { emissive?: string; emissiveIntensity?: number; transparent?: boolean; opacity?: number } = {}): THREE.MeshLambertMaterial {
  const key = `${color}|${options.emissive ?? ''}|${options.emissiveIntensity ?? 1}|${options.transparent ?? false}|${options.opacity ?? 1}`;
  const cached = materialCache.get(key);
  if (cached) return cached;
  const material = new THREE.MeshLambertMaterial({
    color,
    flatShading: true,
    emissive: options.emissive ?? '#000000',
    emissiveIntensity: options.emissiveIntensity ?? 1,
    transparent: options.transparent ?? false,
    opacity: options.opacity ?? 1,
  });
  materialCache.set(key, material);
  return material;
}

export function disposeMaterialCache(): void {
  for (const material of materialCache.values()) material.dispose();
  materialCache.clear();
}

/** A mesh with shadows enabled the way most props want them. */
export function solid(geometry: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * A flat disc lying on the ground, useful for zone tints and plazas. It sits
 * at (x, z) in world space: callers pass their zone or plaza centre, since a
 * disc left at the origin would land in the river instead of under the zone.
 */
export function groundDisc(
  radius: number,
  color: string,
  { x = 0, z = 0, y = 0.01, segments = 32 }: { x?: number; z?: number; y?: number; segments?: number } = {},
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, segments), flat(color));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  return mesh;
}

/** Deterministic pseudo-random generator so the island looks the same each load. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
