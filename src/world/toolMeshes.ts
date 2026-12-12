/**
 * Procedural tool models. The head material carries the tier colour, so the
 * same axe reads as wood, copper, iron or crystal in the player's hand.
 */

import * as THREE from 'three';
import type { ToolId, ToolTier } from '../logic/data';
import { flat, solid } from './materials';

const TIER_COLORS: Record<ToolTier, { color: string; emissive?: string; emissiveIntensity?: number }> = {
  wood: { color: '#8a5a35' },
  copper: { color: '#c97a45' },
  iron: { color: '#b9b4ae' },
  crystal: { color: '#8fe3e8', emissive: '#3fb7c4', emissiveIntensity: 0.9 },
};

export function tierMaterial(tier: ToolTier): THREE.MeshLambertMaterial {
  const spec = TIER_COLORS[tier];
  return flat(spec.color, { emissive: spec.emissive, emissiveIntensity: spec.emissiveIntensity });
}

function handle(): THREE.Mesh {
  const mesh = solid(new THREE.CylinderGeometry(0.028, 0.034, 0.56, 6), flat('#8a5a35'));
  mesh.position.y = 0.2;
  return mesh;
}

function axeHead(tier: ToolTier): THREE.Group {
  const group = new THREE.Group();
  const material = tierMaterial(tier);
  const head = solid(new THREE.BoxGeometry(0.16, 0.13, 0.07), material);
  head.position.set(0.08, 0.46, 0);
  group.add(head);
  const blade = solid(new THREE.ConeGeometry(0.12, 0.16, 4), material);
  blade.rotation.z = -Math.PI / 2;
  blade.scale.set(1, 1, 0.45);
  blade.position.set(0.2, 0.46, 0);
  group.add(blade);
  return group;
}

function pickaxeHead(tier: ToolTier): THREE.Group {
  const group = new THREE.Group();
  const material = tierMaterial(tier);
  const bar = solid(new THREE.BoxGeometry(0.4, 0.06, 0.06), material);
  bar.position.y = 0.46;
  group.add(bar);
  for (const side of [-1, 1]) {
    const tip = solid(new THREE.ConeGeometry(0.06, 0.16, 4), material);
    tip.rotation.z = (side * Math.PI) / 2;
    tip.position.set(side * 0.26, 0.46, 0);
    group.add(tip);
  }
  return group;
}

function wateringCan(tier: ToolTier): THREE.Group {
  const group = new THREE.Group();
  const material = tierMaterial(tier);
  const body = solid(new THREE.CylinderGeometry(0.13, 0.15, 0.24, 8), material);
  body.position.y = 0.12;
  group.add(body);
  const spout = solid(new THREE.CylinderGeometry(0.025, 0.04, 0.28, 6), material);
  spout.rotation.z = -Math.PI / 3;
  spout.position.set(0.16, 0.2, 0);
  group.add(spout);
  const rose = solid(new THREE.CylinderGeometry(0.05, 0.03, 0.06, 6), material);
  rose.rotation.z = -Math.PI / 3;
  rose.position.set(0.28, 0.28, 0);
  group.add(rose);
  const grip = solid(new THREE.TorusGeometry(0.1, 0.02, 5, 8, Math.PI), material);
  grip.rotation.set(0, 0, 0);
  grip.position.set(-0.08, 0.24, 0);
  group.add(grip);
  return group;
}

function hoeHead(tier: ToolTier): THREE.Group {
  const group = new THREE.Group();
  const material = tierMaterial(tier);
  const neck = solid(new THREE.BoxGeometry(0.06, 0.1, 0.06), material);
  neck.position.set(0.04, 0.46, 0);
  group.add(neck);
  const blade = solid(new THREE.BoxGeometry(0.22, 0.12, 0.04), material);
  blade.position.set(0.15, 0.44, 0);
  blade.rotation.z = -0.25;
  group.add(blade);
  return group;
}

/** A tool model at the given tier, origin at the grip. */
export function buildToolMesh(tool: ToolId, tier: ToolTier): THREE.Group {
  const group = new THREE.Group();
  group.add(handle());
  if (tool === 'axe') group.add(axeHead(tier));
  else if (tool === 'pickaxe') group.add(pickaxeHead(tier));
  else group.add(wateringCan(tier));
  return group;
}

/** The hoe shares the handle but has a flat tilling blade. */
export function buildHoeMesh(tier: ToolTier): THREE.Group {
  const group = new THREE.Group();
  group.add(handle());
  group.add(hoeHead(tier));
  return group;
}
