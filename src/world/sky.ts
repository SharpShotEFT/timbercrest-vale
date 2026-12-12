/**
 * Day cycle and atmosphere: sun and hemisphere light, sky and fog colour,
 * drifting clouds and the shadow frustum that follows the player.
 */

import * as THREE from 'three';
import { seededRandom } from './materials';

const DAY_SKY = new THREE.Color('#bfe3d6');
const GOLDEN_SKY = new THREE.Color('#f3c79a');
const NIGHT_SKY = new THREE.Color('#1c2a44');
const DAY_SUN = new THREE.Color('#fff0cf');
const GOLDEN_SUN = new THREE.Color('#f6b26b');
const NIGHT_SUN = new THREE.Color('#8fa8d8');
const DAY_HORIZON = new THREE.Color('#6d8f62');
const NIGHT_HORIZON = new THREE.Color('#2a3550');

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export class SkyCycle {
  readonly sun: THREE.DirectionalLight;
  readonly hemi: THREE.HemisphereLight;
  private readonly scene: THREE.Scene;
  private readonly clouds: THREE.Group[] = [];

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    scene.background = DAY_SKY.clone();
    scene.fog = new THREE.Fog(DAY_SKY.clone(), 55, 130);

    this.hemi = new THREE.HemisphereLight('#fff3d6', DAY_HORIZON, 1.5);
    scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight('#fff0cf', 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.left = -30;
    this.sun.shadow.camera.right = 30;
    this.sun.shadow.camera.top = 30;
    this.sun.shadow.camera.bottom = -30;
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 160;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    scene.add(this.sun);
    scene.add(this.sun.target);

    const random = seededRandom(31);
    for (let i = 0; i < 10; i += 1) {
      const cloud = new THREE.Group();
      const blobs = 3 + Math.floor(random() * 3);
      for (let b = 0; b < blobs; b += 1) {
        const blob = new THREE.Mesh(
          new THREE.IcosahedronGeometry(1.4 + random() * 1.6, 0),
          new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true, transparent: true, opacity: 0.82 }),
        );
        blob.position.set((b - blobs / 2) * 1.7, random() * 0.6, random() * 1.2 - 0.6);
        blob.scale.y = 0.55;
        cloud.add(blob);
      }
      cloud.position.set((random() - 0.5) * 130, 20 + random() * 10, (random() - 0.5) * 130);
      cloud.scale.setScalar(0.8 + random() * 0.9);
      this.clouds.push(cloud);
      scene.add(cloud);
    }

    this.update(0, 8 * 60, new THREE.Vector3());
  }

  /** Returns how dark it is (0 day, 1 night) for particles and sparkles. */
  update(dt: number, timeOfDay: number, playerPosition: THREE.Vector3): number {
    const angle = (timeOfDay / 1440) * Math.PI * 2 - Math.PI / 2;
    const elevation = Math.sin(angle);

    const day = clamp01(elevation * 2.2);
    const golden = clamp01(1 - Math.abs(elevation) * 4);
    const night = clamp01(-elevation * 2.4);

    const sky = NIGHT_SKY.clone().lerp(GOLDEN_SKY, clamp01((elevation + 0.15) * 3)).lerp(DAY_SKY, day);
    if (this.scene.background instanceof THREE.Color) this.scene.background.copy(sky);
    if (this.scene.fog instanceof THREE.Fog) this.scene.fog.color.copy(sky);

    const sunColor = NIGHT_SUN.clone().lerp(GOLDEN_SUN, golden).lerp(DAY_SUN, day);
    this.sun.color.copy(sunColor);
    this.sun.intensity = 0.15 + day * 2.5;
    const horizon = NIGHT_HORIZON.clone().lerp(DAY_HORIZON, day);
    this.hemi.groundColor.copy(horizon);
    this.hemi.intensity = 0.35 + day * 1.25;

    const direction = new THREE.Vector3(Math.cos(angle), Math.max(0.12, elevation), 0.4).normalize();
    this.sun.position.copy(playerPosition).addScaledVector(direction, 70);
    this.sun.target.position.copy(playerPosition);
    this.sun.target.updateMatrixWorld();

    for (const [index, cloud] of this.clouds.entries()) {
      cloud.position.x += dt * (0.5 + index * 0.05);
      if (cloud.position.x > 75) cloud.position.x = -75;
    }

    return night;
  }
}
