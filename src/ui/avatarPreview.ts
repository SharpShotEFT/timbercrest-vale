/**
 * Lina's live 3D try-on: a small second WebGL renderer showing the same chibi
 * avatar rig, turning slowly so the equipped hat, outfit and back accessory can
 * be seen from every side. It shares the procedural meshes with the world
 * avatar, so what the preview shows is exactly what the player wears.
 */

import * as THREE from 'three';
import type { CosmeticState } from '../logic/data';
import { PlayerAvatar } from '../world/player';

export class AvatarPreview {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly avatar = new PlayerAvatar();
  private readonly pivot = new THREE.Group();
  private readonly onResize = (): void => this.refreshSize();
  private frame = 0;
  private last = 0;
  private angle = 0.4;
  private running = true;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 20);
    this.camera.position.set(0, 1.3, 3.3);
    this.camera.lookAt(0, 0.95, 0);

    const hemi = new THREE.HemisphereLight('#fff4dd', '#c9b08a', 2.6);
    const key = new THREE.DirectionalLight('#fff1d6', 2.4);
    key.position.set(2, 4, 3);
    const rim = new THREE.DirectionalLight('#9fd8ef', 0.9);
    rim.position.set(-3, 2, -2);
    this.scene.add(hemi, key, rim);

    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.55, 24),
      new THREE.MeshBasicMaterial({ color: '#8a6b4a', transparent: true, opacity: 0.18, depthWrite: false }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.01;
    this.pivot.add(this.avatar.root, shadow);
    this.scene.add(this.pivot);

    this.refreshSize();
    window.addEventListener('resize', this.onResize);
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.loop);
  }

  setLook(state: CosmeticState): void {
    this.avatar.setLook(state);
  }

  refreshSize(): void {
    const width = this.canvas.clientWidth || 240;
    const height = this.canvas.clientHeight || 300;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  private readonly loop = (now: number): void => {
    if (!this.running) return;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.angle += dt * 0.6;
    this.pivot.rotation.y = this.angle;
    this.avatar.update(dt, false, false);
    this.renderer.render(this.scene, this.camera);
    this.frame = requestAnimationFrame(this.loop);
  };

  dispose(): void {
    this.running = false;
    cancelAnimationFrame(this.frame);
    window.removeEventListener('resize', this.onResize);
    this.avatar.root.traverse((node) => {
      if (node instanceof THREE.Mesh) node.geometry.dispose();
    });
    this.renderer.dispose();
  }
}
