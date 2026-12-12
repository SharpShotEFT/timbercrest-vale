/**
 * Floating world-space feedback text ("Needs Iron Pickaxe", "+2 Wood") drawn
 * with runtime canvas textures, plus the toast event helper.
 */

import * as THREE from 'three';

interface FloatingLabel {
  sprite: THREE.Sprite;
  material: THREE.SpriteMaterial;
  life: number;
  maxLife: number;
}

const MAX_LABELS = 14;

export class FloatingText {
  private readonly group = new THREE.Group();
  private readonly labels: FloatingLabel[] = [];
  private readonly textureCache = new Map<string, THREE.CanvasTexture>();

  constructor(scene: THREE.Scene) {
    scene.add(this.group);
  }

  private texture(text: string, color: string): THREE.CanvasTexture {
    const key = `${text}|${color}`;
    const cached = this.textureCache.get(key);
    if (cached) return cached;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = '700 44px "Nunito", "Trebuchet MS", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(255,248,235,0.92)';
    ctx.strokeText(text, canvas.width / 2, canvas.height / 2);
    ctx.fillStyle = color;
    ctx.fillText(text, canvas.width / 2, canvas.height / 2);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    this.textureCache.set(key, texture);
    return texture;
  }

  show(position: THREE.Vector3, text: string, color = '#3b2a1e'): void {
    let label = this.labels.find((entry) => entry.life <= 0);
    if (!label && this.labels.length < MAX_LABELS) {
      const material = new THREE.SpriteMaterial({ transparent: true, depthTest: false });
      const sprite = new THREE.Sprite(material);
      sprite.scale.set(2.6, 0.5, 1);
      this.group.add(sprite);
      label = { sprite, material, life: 0, maxLife: 1 };
      this.labels.push(label);
    }
    if (!label) return;
    label.material.map = this.texture(text, color);
    label.material.needsUpdate = true;
    label.sprite.position.copy(position).add(new THREE.Vector3(0, 1.4, 0));
    label.maxLife = 1.6;
    label.life = label.maxLife;
    label.sprite.visible = true;
  }

  update(dt: number): void {
    for (const label of this.labels) {
      if (label.life <= 0) {
        label.sprite.visible = false;
        continue;
      }
      label.life -= dt;
      label.sprite.position.y += dt * 0.7;
      label.material.opacity = Math.min(1, label.life / (label.maxLife * 0.4));
      if (label.life <= 0) label.sprite.visible = false;
    }
  }
}
