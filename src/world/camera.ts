/**
 * Third-person orbit camera: drag to orbit, wheel to zoom, smoothed toward the
 * target angles, always looking at the player.
 */

import * as THREE from 'three';
import type { InputManager } from './input';

const MIN_DISTANCE = 5;
const MAX_DISTANCE = 17;
const MIN_PITCH = 0.12;
const MAX_PITCH = 1.15;

export class OrbitCamera {
  readonly camera: THREE.PerspectiveCamera;
  private yaw: number;
  private pitch = 0.42;
  private distance = 9.5;
  private targetYaw: number;
  private targetPitch = 0.42;
  private targetDistance = 9.5;

  constructor(aspect: number, initialYaw: number) {
    this.camera = new THREE.PerspectiveCamera(55, aspect, 0.1, 300);
    this.yaw = initialYaw;
    this.targetYaw = initialYaw;
  }

  /** Forward direction on the ground plane, used for camera-relative movement. */
  get forward(): THREE.Vector3 {
    return new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).normalize();
  }

  get right(): THREE.Vector3 {
    return new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).normalize();
  }

  handleInput(input: InputManager, dt: number): void {
    const drag = input.consumeDrag();
    if (drag.x !== 0 || drag.y !== 0) {
      this.targetYaw -= drag.x * 0.006;
      this.targetPitch = THREE.MathUtils.clamp(this.targetPitch - drag.y * 0.004, MIN_PITCH, MAX_PITCH);
    }
    const wheel = input.consumeWheel();
    if (wheel !== 0) this.targetDistance = THREE.MathUtils.clamp(this.targetDistance + wheel * 0.01, MIN_DISTANCE, MAX_DISTANCE);
    const smooth = 1 - Math.exp(-dt * 12);
    this.yaw += (this.targetYaw - this.yaw) * smooth;
    this.pitch += (this.targetPitch - this.pitch) * smooth;
    this.distance += (this.targetDistance - this.distance) * smooth;
  }

  /** Jumps the smoothed camera to its target angles, used when staging a scene. */
  snap(): void {
    this.yaw = this.targetYaw;
    this.pitch = this.targetPitch;
    this.distance = this.targetDistance;
  }

  /** Points the camera in a heading (the logic convention: forward = (cos, sin)). */
  setYaw(yaw: number): void {
    this.yaw = yaw;
    this.targetYaw = yaw;
  }

  update(target: THREE.Vector3): void {
    const offset = new THREE.Vector3(
      Math.sin(this.yaw) * Math.cos(this.pitch),
      Math.sin(this.pitch),
      Math.cos(this.yaw) * Math.cos(this.pitch),
    ).multiplyScalar(this.distance);
    this.camera.position.copy(target).add(offset);
    this.camera.lookAt(target.x, target.y + 1.1, target.z);
  }

  resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }
}
