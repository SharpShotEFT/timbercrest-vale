/**
 * Player movement: camera-relative WASD, sprint, collision sliding and ground
 * height following. The avatar handles its own walk and swing animation.
 */

import * as THREE from 'three';
import type { GameState } from '../logic/state';
import { SPRINT_MULTIPLIER } from '../logic/data';
import { moveSpeedFor } from '../logic/shop';
import type { CollisionWorld } from './collision';
import type { InputManager } from './input';
import type { OrbitCamera } from './camera';
import type { PlayerAvatar } from './player';

export const PLAYER_RADIUS = 0.36;

export interface PlayerControllerDeps {
  avatar: PlayerAvatar;
  input: InputManager;
  camera: OrbitCamera;
  collision: CollisionWorld;
  state: GameState;
  groundHeight: (x: number, z: number) => number;
}

export class PlayerController {
  readonly position = new THREE.Vector3();
  readonly facing = new THREE.Vector3(0, 0, -1);
  moving = false;
  sprinting = false;

  constructor(private readonly deps: PlayerControllerDeps) {
    this.teleport(deps.state.player.x, deps.state.player.z, deps.state.player.yaw);
  }

  /** `heading` uses the logic convention: forward = (cos heading, sin heading). */
  teleport(x: number, z: number, heading?: number): void {
    this.position.set(x, this.deps.groundHeight(x, z), z);
    if (heading !== undefined) this.faceHeading(heading);
    this.deps.avatar.root.position.copy(this.position);
    this.deps.avatar.root.rotation.y = Math.atan2(this.facing.x, this.facing.z);
  }

  private faceHeading(heading: number): void {
    this.facing.set(Math.cos(heading), 0, Math.sin(heading));
  }

  get heading(): number {
    return Math.atan2(this.facing.z, this.facing.x);
  }

  update(dt: number): void {
    const { input, camera, collision, avatar, state } = this.deps;
    const move = input.move;
    const forward = camera.forward;
    const right = camera.right;
    const direction = new THREE.Vector3()
      .addScaledVector(forward, move.z)
      .addScaledVector(right, move.x);
    const length = direction.length();
    this.moving = length > 0.01;
    this.sprinting = this.moving && input.sprint;

    if (this.moving) {
      direction.normalize();
      this.facing.copy(direction);
      const speed = moveSpeedFor(state.bootsLevel) * (this.sprinting ? SPRINT_MULTIPLIER : 1);
      const nextX = this.position.x + direction.x * speed * dt;
      const nextZ = this.position.z + direction.z * speed * dt;
      const resolved = collision.resolve(nextX, nextZ, PLAYER_RADIUS);
      this.position.x = resolved.x;
      this.position.z = resolved.z;
      const targetRotation = Math.atan2(direction.x, direction.z);
      let delta = targetRotation - avatar.root.rotation.y;
      while (delta > Math.PI) delta -= Math.PI * 2;
      while (delta < -Math.PI) delta += Math.PI * 2;
      avatar.root.rotation.y += delta * Math.min(1, dt * 14);
    }

    this.position.y = this.deps.groundHeight(this.position.x, this.position.z);
    avatar.root.position.copy(this.position);
    avatar.update(dt, this.moving, this.sprinting);

    state.player.x = this.position.x;
    state.player.z = this.position.z;
    state.player.yaw = this.heading;
  }
}
