/**
 * Short-lived 3D effects: wood chips, pickaxe sparks and the ambient pollen
 * and fireflies. Everything is pooled; no allocation happens per hit.
 */

import * as THREE from 'three';
import { flat } from './materials';

interface Particle {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
}

const POOL_SIZE = 90;

export class ParticleSystem {
  private readonly group = new THREE.Group();
  private readonly pool: Particle[] = [];
  private readonly chipGeometry = new THREE.BoxGeometry(0.09, 0.05, 0.03);
  private readonly sparkGeometry = new THREE.TetrahedronGeometry(0.06, 0);
  private readonly chipMaterials = new Map<string, THREE.MeshLambertMaterial>();
  private readonly sparkMaterials = new Map<string, THREE.MeshLambertMaterial>();

  constructor(scene: THREE.Scene) {
    scene.add(this.group);
  }

  private chipMaterial(color: string): THREE.MeshLambertMaterial {
    let material = this.chipMaterials.get(color);
    if (!material) {
      material = flat(color);
      this.chipMaterials.set(color, material);
    }
    return material;
  }

  private sparkMaterial(color: string): THREE.MeshLambertMaterial {
    let material = this.sparkMaterials.get(color);
    if (!material) {
      material = flat(color, { emissive: color, emissiveIntensity: 1.2 });
      this.sparkMaterials.set(color, material);
    }
    return material;
  }

  private take(): Particle | null {
    if (this.pool.length < POOL_SIZE) {
      const mesh = new THREE.Mesh(this.chipGeometry, flat('#8a5a35'));
      this.group.add(mesh);
      const particle: Particle = { mesh, velocity: new THREE.Vector3(), life: 0, maxLife: 1, gravity: 1 };
      this.pool.push(particle);
      return particle;
    }
    let oldest: Particle | null = null;
    for (const particle of this.pool) {
      if (particle.life <= 0) return particle;
      if (!oldest || particle.life < oldest.life) oldest = particle;
    }
    return oldest;
  }

  /** Burst of wood chips from a chopped trunk. */
  chips(position: THREE.Vector3, count = 8): void {
    for (let i = 0; i < count; i += 1) {
      const particle = this.take();
      if (!particle) continue;
      particle.mesh.geometry = this.chipGeometry;
      particle.mesh.material = this.chipMaterial(i % 2 === 0 ? '#8a5a35' : '#a97a4d');
      particle.mesh.position.copy(position).add(new THREE.Vector3((Math.random() - 0.5) * 0.4, Math.random() * 0.5, (Math.random() - 0.5) * 0.4));
      particle.velocity.set((Math.random() - 0.5) * 2.4, 1.6 + Math.random() * 1.8, (Math.random() - 0.5) * 2.4);
      particle.maxLife = 0.55 + Math.random() * 0.3;
      particle.life = particle.maxLife;
      particle.gravity = 9;
      particle.mesh.visible = true;
      particle.mesh.scale.setScalar(1);
    }
  }

  /** Bright sparks from a pickaxe strike. */
  sparks(position: THREE.Vector3, color = '#ffd590', count = 10): void {
    for (let i = 0; i < count; i += 1) {
      const particle = this.take();
      if (!particle) continue;
      particle.mesh.geometry = this.sparkGeometry;
      particle.mesh.material = this.sparkMaterial(color);
      particle.mesh.position.copy(position).add(new THREE.Vector3((Math.random() - 0.5) * 0.5, Math.random() * 0.4, (Math.random() - 0.5) * 0.5));
      particle.velocity.set((Math.random() - 0.5) * 3.4, 1.8 + Math.random() * 2.4, (Math.random() - 0.5) * 3.4);
      particle.maxLife = 0.35 + Math.random() * 0.25;
      particle.life = particle.maxLife;
      particle.gravity = 7;
      particle.mesh.visible = true;
      particle.mesh.scale.setScalar(1);
    }
  }

  /** Soft puff for a cottage transformation: slow, rising, fading specks. */
  puff(position: THREE.Vector3, color = '#f6ead2', count = 18): void {
    for (let i = 0; i < count; i += 1) {
      const particle = this.take();
      if (!particle) continue;
      particle.mesh.geometry = this.sparkGeometry;
      particle.mesh.material = this.sparkMaterial(color);
      const angle = (i / count) * Math.PI * 2;
      particle.mesh.position.copy(position).add(new THREE.Vector3(Math.cos(angle) * 0.6, 0.3 + Math.random(), Math.sin(angle) * 0.6));
      particle.velocity.set(Math.cos(angle) * 1.6, 1.2 + Math.random() * 1.4, Math.sin(angle) * 1.6);
      particle.maxLife = 0.9 + Math.random() * 0.4;
      particle.life = particle.maxLife;
      particle.gravity = -0.6;
      particle.mesh.visible = true;
      particle.mesh.scale.setScalar(1.6);
    }
  }

  update(dt: number): void {
    for (const particle of this.pool) {
      if (particle.life <= 0) {
        particle.mesh.visible = false;
        continue;
      }
      particle.life -= dt;
      particle.velocity.y -= particle.gravity * dt;
      particle.mesh.position.addScaledVector(particle.velocity, dt);
      particle.mesh.rotation.x += dt * 6;
      particle.mesh.rotation.y += dt * 4;
      const fade = Math.max(0, particle.life / particle.maxLife);
      particle.mesh.scale.setScalar(0.4 + fade * 0.6);
      if (particle.life <= 0) particle.mesh.visible = false;
    }
  }
}

/** Slow ambient pollen by day and fireflies by dusk. */
export class AmbientParticles {
  private readonly pollen: THREE.Points;
  private readonly fireflies: THREE.Points;
  private readonly fireflyMaterial: THREE.PointsMaterial;
  private readonly pollenMaterial: THREE.PointsMaterial;
  private readonly pollenBase: Float32Array;
  private readonly fireflyBase: Float32Array;
  private time = 0;

  constructor(scene: THREE.Scene) {
    const pollenCount = 140;
    const pollenPositions = new Float32Array(pollenCount * 3);
    this.pollenBase = new Float32Array(pollenCount);
    for (let i = 0; i < pollenCount; i += 1) {
      pollenPositions[i * 3] = (Math.random() - 0.5) * 96;
      pollenPositions[i * 3 + 1] = 0.6 + Math.random() * 5;
      pollenPositions[i * 3 + 2] = (Math.random() - 0.5) * 96;
      this.pollenBase[i] = Math.random() * Math.PI * 2;
    }
    const pollenGeometry = new THREE.BufferGeometry();
    pollenGeometry.setAttribute('position', new THREE.BufferAttribute(pollenPositions, 3));
    this.pollenMaterial = new THREE.PointsMaterial({ color: '#fff3c4', size: 0.12, transparent: true, opacity: 0.55, depthWrite: false });
    this.pollen = new THREE.Points(pollenGeometry, this.pollenMaterial);
    scene.add(this.pollen);

    const fireflyCount = 80;
    const fireflyPositions = new Float32Array(fireflyCount * 3);
    this.fireflyBase = new Float32Array(fireflyCount);
    for (let i = 0; i < fireflyCount; i += 1) {
      fireflyPositions[i * 3] = (Math.random() - 0.5) * 90;
      fireflyPositions[i * 3 + 1] = 0.5 + Math.random() * 3;
      fireflyPositions[i * 3 + 2] = (Math.random() - 0.5) * 90;
      this.fireflyBase[i] = Math.random() * Math.PI * 2;
    }
    const fireflyGeometry = new THREE.BufferGeometry();
    fireflyGeometry.setAttribute('position', new THREE.BufferAttribute(fireflyPositions, 3));
    this.fireflyMaterial = new THREE.PointsMaterial({
      color: '#ffe38f',
      size: 0.22,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.fireflies = new THREE.Points(fireflyGeometry, this.fireflyMaterial);
    scene.add(this.fireflies);
  }

  update(dt: number, night: number): void {
    this.time += dt;
    const pollenAttribute = this.pollen.geometry.getAttribute('position') as THREE.BufferAttribute;
    const pollenArray = pollenAttribute.array as Float32Array;
    for (let i = 0; i < this.pollenBase.length; i += 1) {
      const phase = this.pollenBase[i] ?? 0;
      pollenArray[i * 3 + 1] = 2 + Math.sin(this.time * 0.6 + phase) * 1.6;
      pollenArray[i * 3] = (pollenArray[i * 3] ?? 0) + Math.sin(this.time * 0.4 + phase) * dt * 0.15;
    }
    pollenAttribute.needsUpdate = true;
    this.pollenMaterial.opacity = 0.5 * (1 - night);

    const fireflyAttribute = this.fireflies.geometry.getAttribute('position') as THREE.BufferAttribute;
    const fireflyArray = fireflyAttribute.array as Float32Array;
    for (let i = 0; i < this.fireflyBase.length; i += 1) {
      const phase = this.fireflyBase[i] ?? 0;
      fireflyArray[i * 3 + 1] = 1 + Math.sin(this.time * 1.4 + phase) * 0.8;
    }
    fireflyAttribute.needsUpdate = true;
    this.fireflyMaterial.opacity = Math.max(0, night - 0.45) * 1.6;
  }
}
