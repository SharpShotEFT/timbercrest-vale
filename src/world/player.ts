/**
 * The chibi player avatar built from primitives: a rig with leg and arm
 * pivots, a tool socket in the right hand, and attach points for hats, back
 * accessories, hair and outfit extras. Cosmetics render live.
 */

import * as THREE from 'three';
import type { ToolId, ToolTier } from '../logic/data';
import type { CosmeticState } from '../logic/data';
import { swatchFor } from '../logic/cosmetics';
import { flat } from './materials';
import { buildHoeMesh, buildToolMesh } from './toolMeshes';
import { buildBack, buildHat, buildOutfitExtra } from './cosmeticsMeshes';

const SKIN_FALLBACK = '#f6d7c0';
const HAIR_FALLBACK = '#6b4a2f';
const OUTFIT_FALLBACK = '#5fa86b';

export class PlayerAvatar {
  readonly root = new THREE.Group();
  readonly body = new THREE.Group();
  readonly rightArm = new THREE.Group();
  readonly leftArm = new THREE.Group();
  readonly rightLeg = new THREE.Group();
  readonly leftLeg = new THREE.Group();
  readonly hatAnchor = new THREE.Group();
  readonly hairAnchor = new THREE.Group();
  readonly backAnchor = new THREE.Group();
  readonly outfitAnchor = new THREE.Group();
  readonly toolSocket = new THREE.Group();

  private readonly skinMaterial = new THREE.MeshLambertMaterial({ color: SKIN_FALLBACK, flatShading: true });
  private readonly hairMaterial = new THREE.MeshLambertMaterial({ color: HAIR_FALLBACK, flatShading: true });
  private readonly outfitMaterial = new THREE.MeshLambertMaterial({ color: OUTFIT_FALLBACK, flatShading: true });
  private tool: THREE.Group | null = null;
  private swingProgress: number | null = null;
  private swingSpeed = 1;
  private walkPhase = 0;
  private idleTime = 0;

  constructor() {
    this.root.add(this.body);
    this.buildLegs();
    this.buildTorso();
    this.buildHead();
    this.buildArms();
    this.body.add(this.hatAnchor, this.backAnchor, this.outfitAnchor);

    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.34, 16),
      new THREE.MeshBasicMaterial({ color: '#2b2118', transparent: true, opacity: 0.22, depthWrite: false }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    this.root.add(shadow);
  }

  private buildLegs(): void {
    for (const [group, side] of [
      [this.rightLeg, 1],
      [this.leftLeg, -1],
    ] as const) {
      group.position.set(side * 0.14, 0.46, 0);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.4, 0.16), this.outfitMaterial);
      leg.position.y = -0.2;
      leg.castShadow = true;
      group.add(leg);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.26), flat('#6b4527'));
      foot.position.set(0, -0.42, 0.04);
      foot.castShadow = true;
      group.add(foot);
      this.body.add(group);
    }
  }

  private buildTorso(): void {
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.5, 0.34), this.outfitMaterial);
    torso.position.y = 0.72;
    torso.castShadow = true;
    this.body.add(torso);
    // Outfit extras are modelled around the torso centre (collars above it,
    // cuffs and coat tails below), so the anchor must sit at torso height.
    this.outfitAnchor.position.y = 0.72;
    const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.3, 8), this.outfitMaterial);
    skirt.position.y = 0.5;
    skirt.castShadow = true;
    this.body.add(skirt);
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.07, 0.36), flat('#6b4527'));
    belt.position.y = 0.6;
    this.body.add(belt);
  }

  private buildHead(): void {
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), this.skinMaterial);
    head.position.y = 1.2;
    head.castShadow = true;
    this.body.add(head);

    this.hairAnchor.position.y = 1.23;
    this.body.add(this.hairAnchor);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), this.hairMaterial);
    this.hairAnchor.add(hair);
    const fringe = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.1), this.hairMaterial);
    fringe.position.set(0, 0.11, 0.31);
    this.hairAnchor.add(fringe);

    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 5), flat('#2b2118'));
      eye.position.set(side * 0.12, 1.22, 0.33);
      this.body.add(eye);
      const blush = new THREE.Mesh(new THREE.CircleGeometry(0.05, 8), flat('#f0a3a3', { transparent: true, opacity: 0.8 }));
      blush.position.set(side * 0.2, 1.12, 0.32);
      this.body.add(blush);
    }

    this.hatAnchor.position.y = 1.56;
  }

  private buildArms(): void {
    for (const [group, side] of [
      [this.rightArm, 1],
      [this.leftArm, -1],
    ] as const) {
      group.position.set(side * 0.34, 0.9, 0);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.36, 0.13), this.outfitMaterial);
      arm.position.y = -0.18;
      arm.castShadow = true;
      group.add(arm);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.075, 6, 5), this.skinMaterial);
      hand.position.y = -0.38;
      group.add(hand);
      this.body.add(group);
    }
    this.rightArm.add(this.toolSocket);
    this.toolSocket.position.set(0, -0.38, 0.02);
    this.backAnchor.position.set(0, 0.9, -0.16);
  }

  /** Applies equipped cosmetics and palette colours to the live rig. */
  setLook(state: CosmeticState): void {
    const hair = swatchFor('hair', state.colors.hair)?.hex ?? HAIR_FALLBACK;
    const skin = swatchFor('skin', state.colors.skin)?.hex ?? SKIN_FALLBACK;
    const outfit = swatchFor('outfit', state.colors.outfit)?.hex ?? OUTFIT_FALLBACK;
    this.hairMaterial.color.set(hair);
    this.skinMaterial.color.set(skin);
    this.outfitMaterial.color.set(outfit);

    this.replaceChildren(this.hatAnchor, buildHat(state.equipped.hat));
    this.replaceChildren(this.backAnchor, buildBack(state.equipped.back));
    this.replaceChildren(this.outfitAnchor, buildOutfitExtra(state.equipped.outfit));
  }

  private replaceChildren(anchor: THREE.Group, next: THREE.Object3D | null): void {
    for (const child of [...anchor.children]) {
      anchor.remove(child);
      child.traverse((node) => {
        if (node instanceof THREE.Mesh) node.geometry.dispose();
      });
    }
    if (next) anchor.add(next);
  }

  /** Shows the equipped tool, or nothing for food and seed slots. */
  setTool(tool: ToolId | 'hoe' | null, tier: ToolTier): void {
    if (this.tool) {
      this.toolSocket.remove(this.tool);
      this.tool.traverse((node) => {
        if (node instanceof THREE.Mesh) node.geometry.dispose();
      });
      this.tool = null;
    }
    if (!tool) return;
    const mesh = tool === 'hoe' ? buildHoeMesh(tier) : buildToolMesh(tool, tier);
    mesh.rotation.x = -0.5;
    mesh.position.y = -0.06;
    this.tool = mesh;
    this.toolSocket.add(mesh);
  }

  /** Starts the swing arc; `speed` is the tool's swing-speed multiplier. */
  startSwing(speed = 1): void {
    this.swingProgress = 0;
    this.swingSpeed = speed;
  }

  get swinging(): boolean {
    return this.swingProgress !== null;
  }

  update(dt: number, moving: boolean, sprint: boolean): void {
    this.idleTime += dt;
    if (moving) this.walkPhase += dt * (sprint ? 13 : 9);
    else this.walkPhase *= Math.max(0, 1 - dt * 8);

    const stride = moving ? (sprint ? 0.9 : 0.6) : 0;
    this.rightLeg.rotation.x = Math.sin(this.walkPhase) * stride;
    this.leftLeg.rotation.x = -Math.sin(this.walkPhase) * stride;

    if (this.swingProgress === null) {
      const idleSwing = Math.sin(this.walkPhase) * stride * 0.5;
      this.rightArm.rotation.x = -idleSwing;
      this.leftArm.rotation.x = idleSwing;
      this.rightArm.rotation.z = 0;
    } else {
      this.swingProgress += dt * 3.2 * this.swingSpeed;
      if (this.swingProgress >= 1) {
        this.swingProgress = null;
        this.rightArm.rotation.x = 0;
        this.rightArm.rotation.z = 0;
      } else {
        const arc = Math.sin(this.swingProgress * Math.PI);
        this.rightArm.rotation.x = -arc * 2.2;
        this.rightArm.rotation.z = -arc * 0.5;
      }
    }

    const bob = moving ? Math.abs(Math.sin(this.walkPhase)) * 0.05 : Math.sin(this.idleTime * 2) * 0.015;
    this.body.position.y = bob;
  }

  /** World position of the tool head, for hit effects. */
  toolWorldPosition(target = new THREE.Vector3()): THREE.Vector3 {
    return this.toolSocket.getWorldPosition(target);
  }
}
