/**
 * Cosmetic meshes for the avatar: hats, back accessories and outfit extras.
 * Each builder returns an object anchored at its attach point (hats at the top
 * of the head, backs at the shoulder blades, outfits around the torso).
 */

import * as THREE from 'three';
import { flat, solid } from './materials';

function hatStraw(): THREE.Group {
  const group = new THREE.Group();
  const brim = solid(new THREE.CylinderGeometry(0.42, 0.42, 0.045, 12), flat('#e9c97a'));
  group.add(brim);
  const crown = solid(new THREE.CylinderGeometry(0.2, 0.24, 0.2, 10), flat('#f0d693'));
  crown.position.y = 0.11;
  group.add(crown);
  const band = solid(new THREE.CylinderGeometry(0.235, 0.235, 0.05, 10), flat('#c96b4a'));
  band.position.y = 0.05;
  group.add(band);
  return group;
}

function hatBeanie(): THREE.Group {
  const group = new THREE.Group();
  const cap = solid(new THREE.SphereGeometry(0.3, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), flat('#d98aa8'));
  cap.position.y = 0.02;
  group.add(cap);
  const cuff = solid(new THREE.CylinderGeometry(0.3, 0.3, 0.09, 10), flat('#c2708f'));
  group.add(cuff);
  const pom = solid(new THREE.IcosahedronGeometry(0.08, 0), flat('#f6ead2'));
  pom.position.y = 0.33;
  group.add(pom);
  return group;
}

function hatWizard(): THREE.Group {
  const group = new THREE.Group();
  const brim = solid(new THREE.CylinderGeometry(0.4, 0.4, 0.05, 12), flat('#5c4a8a'));
  group.add(brim);
  const cone = solid(new THREE.ConeGeometry(0.24, 0.62, 8), flat('#6d5aa6'));
  cone.position.y = 0.33;
  group.add(cone);
  const band = solid(new THREE.CylinderGeometry(0.245, 0.245, 0.06, 8), flat('#f2c14e'));
  band.position.y = 0.08;
  group.add(band);
  return group;
}

function hatFlowerCrown(): THREE.Group {
  const group = new THREE.Group();
  const ring = solid(new THREE.TorusGeometry(0.3, 0.035, 5, 12), flat('#5fa86b'));
  ring.rotation.x = Math.PI / 2;
  group.add(ring);
  const colors = ['#f08ab0', '#f2c14e', '#f6ead2', '#c98bda', '#e8893a'];
  for (let i = 0; i < 5; i += 1) {
    const angle = (i / 5) * Math.PI * 2;
    const flower = solid(new THREE.IcosahedronGeometry(0.07, 0), flat(colors[i] ?? '#f08ab0'));
    flower.position.set(Math.cos(angle) * 0.3, 0.04, Math.sin(angle) * 0.3);
    group.add(flower);
  }
  return group;
}

function hatViking(): THREE.Group {
  const group = new THREE.Group();
  const dome = solid(new THREE.SphereGeometry(0.31, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), flat('#9aa3a8'));
  group.add(dome);
  for (const side of [-1, 1]) {
    const horn = solid(new THREE.ConeGeometry(0.07, 0.34, 6), flat('#f6ead2'));
    horn.rotation.z = (side * Math.PI) / 2.6;
    horn.position.set(side * 0.32, 0.16, 0);
    group.add(horn);
  }
  return group;
}

function hatGoldenCrown(): THREE.Group {
  const group = new THREE.Group();
  const band = solid(new THREE.CylinderGeometry(0.28, 0.3, 0.12, 10, 1, true), flat('#f2c14e', { emissive: '#a8791a', emissiveIntensity: 0.35 }));
  group.add(band);
  for (let i = 0; i < 6; i += 1) {
    const angle = (i / 6) * Math.PI * 2;
    const spike = solid(new THREE.ConeGeometry(0.05, 0.16, 4), flat('#f2c14e', { emissive: '#a8791a', emissiveIntensity: 0.35 }));
    spike.position.set(Math.cos(angle) * 0.28, 0.12, Math.sin(angle) * 0.28);
    group.add(spike);
  }
  return group;
}

export function buildHat(id: string): THREE.Object3D | null {
  switch (id) {
    case 'hat_straw':
      return hatStraw();
    case 'hat_beanie':
      return hatBeanie();
    case 'hat_wizard':
      return hatWizard();
    case 'hat_flowerCrown':
      return hatFlowerCrown();
    case 'hat_viking':
      return hatViking();
    case 'hat_goldenCrown':
      return hatGoldenCrown();
    default:
      return null;
  }
}

function backScarf(): THREE.Group {
  const group = new THREE.Group();
  const wrap = solid(new THREE.TorusGeometry(0.24, 0.07, 5, 10), flat('#d9534f'));
  wrap.rotation.x = Math.PI / 2;
  group.add(wrap);
  const tail = solid(new THREE.BoxGeometry(0.14, 0.42, 0.05), flat('#c0453f'));
  tail.position.set(0.08, -0.24, -0.2);
  tail.rotation.z = 0.2;
  group.add(tail);
  return group;
}

function backLeatherBackpack(): THREE.Group {
  const group = new THREE.Group();
  const pack = solid(new THREE.BoxGeometry(0.42, 0.44, 0.2), flat('#9a6438'));
  pack.position.set(0, -0.18, -0.26);
  group.add(pack);
  const flap = solid(new THREE.BoxGeometry(0.44, 0.16, 0.22), flat('#7d4f2c'));
  flap.position.set(0, 0.02, -0.26);
  group.add(flap);
  for (const side of [-1, 1]) {
    const strap = solid(new THREE.BoxGeometry(0.06, 0.36, 0.04), flat('#6b4527'));
    strap.position.set(side * 0.16, -0.1, -0.15);
    group.add(strap);
  }
  return group;
}

function backLanternPack(): THREE.Group {
  const group = backLeatherBackpack();
  const lantern = new THREE.Group();
  const cage = solid(new THREE.CylinderGeometry(0.08, 0.09, 0.2, 6), flat('#6b4527'));
  lantern.add(cage);
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 5), flat('#ffd590', { emissive: '#ffb066', emissiveIntensity: 1.4 }));
  lantern.add(glow);
  const light = new THREE.PointLight('#ffb066', 2.4, 5);
  lantern.add(light);
  lantern.position.set(0.16, -0.02, -0.38);
  group.add(lantern);
  return group;
}

function backFairyWings(): THREE.Group {
  const group = new THREE.Group();
  const material = flat('#bfe9f7', { transparent: true, opacity: 0.65, emissive: '#9fd8ea', emissiveIntensity: 0.45 });
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.CircleGeometry(0.3, 6), material);
    wing.scale.set(0.7, 1.3, 1);
    wing.rotation.y = side * 0.6;
    wing.position.set(side * 0.22, -0.05, -0.28);
    group.add(wing);
  }
  return group;
}

export function buildBack(id: string): THREE.Object3D | null {
  switch (id) {
    case 'back_scarf':
      return backScarf();
    case 'back_leatherBackpack':
      return backLeatherBackpack();
    case 'back_lanternPack':
      return backLanternPack();
    case 'back_fairyWings':
      return backFairyWings();
    default:
      return null;
  }
}

function outfitSweater(): THREE.Group {
  const group = new THREE.Group();
  const collar = solid(new THREE.TorusGeometry(0.2, 0.06, 5, 10), flat('#f3e6cf'));
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.2;
  group.add(collar);
  for (const side of [-1, 1]) {
    const cuff = solid(new THREE.CylinderGeometry(0.07, 0.07, 0.08, 6), flat('#f3e6cf'));
    cuff.position.set(side * 0.34, -0.24, 0);
    group.add(cuff);
  }
  return group;
}

function outfitRangerCloak(): THREE.Group {
  const group = new THREE.Group();
  const cloak = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.8, 7, 1, true, 0, Math.PI * 1.2), flat('#4f7d3c'));
  cloak.position.set(0, -0.24, -0.08);
  cloak.rotation.y = Math.PI * 0.4;
  group.add(cloak);
  const clasp = solid(new THREE.IcosahedronGeometry(0.06, 0), flat('#f2c14e'));
  clasp.position.set(0, 0.18, 0.2);
  group.add(clasp);
  return group;
}

function outfitRoyalCoat(): THREE.Group {
  const group = new THREE.Group();
  for (const side of [-1, 1]) {
    const tail = solid(new THREE.BoxGeometry(0.2, 0.42, 0.06), flat('#5c4a8a'));
    tail.position.set(side * 0.14, -0.36, -0.12);
    tail.rotation.z = side * 0.14;
    group.add(tail);
  }
  const collar = solid(new THREE.BoxGeometry(0.5, 0.12, 0.3), flat('#f3e6cf'));
  collar.position.y = 0.24;
  group.add(collar);
  for (let i = 0; i < 3; i += 1) {
    const button = solid(new THREE.SphereGeometry(0.025, 5, 4), flat('#f2c14e'));
    button.position.set(0, 0.1 - i * 0.14, 0.2);
    group.add(button);
  }
  return group;
}

export function buildOutfitExtra(id: string): THREE.Object3D | null {
  switch (id) {
    case 'outfit_sweater':
      return outfitSweater();
    case 'outfit_rangerCloak':
      return outfitRangerCloak();
    case 'outfit_royalCoat':
      return outfitRoyalCoat();
    default:
      return null;
  }
}
