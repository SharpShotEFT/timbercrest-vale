/**
 * Lina's live 3D try-on: a small second WebGL renderer showing the same chibi
 * avatar rig, turning slowly so the equipped hat, outfit and back accessory can
 * be seen from every side. It shares the procedural meshes with the world
 * avatar, so what the preview shows is exactly what the player wears.
 */

import * as THREE from 'three';
import type { CosmeticState } from '../logic/data';
import { PlayerAvatar } from '../world/player';

/**
 * Camera placement that fits an avatar's bounding box: a wizard hat or viking
 * horns are much taller than the bare head, so a fixed distance clipped the
 * tallest looks. The margin leaves a little air above and below.
 */
export function frameForBox(
  box: THREE.Box3,
  fovDeg: number,
  aspect = 1,
  margin = 1.15,
): { position: THREE.Vector3; target: THREE.Vector3 } {
  const bottom = Math.min(0, box.min.y);
  const height = Math.max(0.5, box.max.y - bottom);
  const width = Math.max(0.5, box.max.x - box.min.x);
  const centerY = (box.max.y + bottom) / 2;
  const halfFov = (fovDeg * Math.PI) / 360;
  // The vertical field of view is fixed, so a tall narrow canvas sees much
  // less horizontally; fit whichever side needs the most distance.
  const halfWidthFov = Math.atan(Math.tan(halfFov) * Math.max(aspect, 0.2));
  // Measure from the box's nearest face, not its centre: the front corners
  // project wider than the centre-based estimate suggests.
  const nearFace = Math.max(0.2, box.max.z);
  const distance = Math.max(height / 2 / Math.tan(halfFov), width / 2 / Math.tan(halfWidthFov)) * margin + nearFace;
  return { position: new THREE.Vector3(0, centerY, distance), target: new THREE.Vector3(0, centerY, 0) };
}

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
    this.frameAvatar();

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
    this.frameAvatar();
  }

  /** Fits the camera to whatever is worn. */
  private frameAvatar(): void {
    const frame = frameForBox(new THREE.Box3().setFromObject(this.avatar.root), this.camera.fov, this.camera.aspect);
    this.camera.position.copy(frame.position);
    this.camera.lookAt(frame.target);
  }

  refreshSize(): void {
    const width = this.canvas.clientWidth || 240;
    const height = this.canvas.clientHeight || 300;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    // The fit depends on the aspect, so re-frame after every size change.
    this.frameAvatar();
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
