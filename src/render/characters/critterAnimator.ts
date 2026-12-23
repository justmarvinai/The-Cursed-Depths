import * as THREE from 'three';
import { clamp, damp, smoothstep, TAU } from '../../shared/math.ts';
import type { Rig } from '../../shared/rigs.ts';
import { BoneChain } from './boneChain.ts';
import type { WalkingLegs } from './walkingLegs.ts';

export interface CritterInput {
  x: number;
  z: number;
  yaw: number;
  vx: number;
  vz: number;
  /** Name of an attack, or `move`, `hide`, `spawn`, `stagger`, `tipped`, `dead`. */
  mode: string;
  /** 0 to 3 for attacks, otherwise 0 to 1. */
  phase: number;
  /** Seconds since the mode began, and how long it takes. */
  t: number;
  length: number;
}

/** From 0 to 1 between two moments, and back to 0 between two others. */
export const pulse = (p: number, a: number, b: number, c: number, d: number): number =>
  smoothstep(a, b, p) * (1 - smoothstep(c, d, p));

/** Shared parts of everybody in the jungle who is neither a beast nor a man. */
export abstract class CritterAnimator {
  readonly matrices: Float32Array;
  lift = 0;
  tip = 0;
  roll = 0;
  spin = 0;
  legs: WalkingLegs | null = null;
  readonly chain: BoneChain;
  protected readonly hips = new THREE.Vector3();
  private readonly hipsShown = new THREE.Vector3();
  protected time = Math.random() * 30;
  protected run = 0;
  protected bend = 0;
  protected cycle = Math.random();
  /** How far the feet stand apart, and whether they have left the ground. */
  protected spread = 1;
  protected loose = false;
  /** How quickly turns are followed. */
  protected quick = 20;
  protected react = 0;
  private reactSpeed = 0;
  private lastYaw = 0;
  private fresh = true;
  protected abstract readonly stride: number;

  constructor(rig: Rig, parents: readonly number[]) {
    this.chain = new BoneChain(rig, parents);
    this.matrices = this.chain.matrices;
  }

  reset(yaw: number): void {
    this.lastYaw = yaw;
    this.run = this.bend = this.react = this.reactSpeed = 0;
    this.fresh = true;
    this.legs?.reset();
  }

  hit(power: number): void {
    this.reactSpeed += power;
  }

  protected abstract move(input: CritterInput, a: THREE.Vector3[], dt: number): void;

  update(input: CritterInput, size: number, dt: number): void {
    this.time += dt;
    const speed = Math.hypot(input.vx, input.vz);
    this.run += (smoothstep(0.2, 2.4, speed) - this.run) * damp(12, dt);
    this.cycle = (this.cycle + (speed * dt) / this.stride) % 1;
    let turn = input.yaw - this.lastYaw;
    turn -= Math.round(turn / TAU) * TAU;
    this.lastYaw = input.yaw;
    this.bend += (clamp(turn / Math.max(dt, 1e-3) / 6, -1, 1) - this.bend) * damp(9, dt);
    this.reactSpeed += (-this.react * 280 - this.reactSpeed * 17) * dt;
    this.react += this.reactSpeed * dt;
    this.chain.relax();
    this.hips.set(0, 0, 0);
    this.lift = this.tip = this.roll = this.spin = 0;
    this.spread = 1;
    this.loose = false;
    this.quick = 20;
    this.move(input, this.chain.angles, dt);
    if (this.legs) {
      this.legs.plant(input, this.spread, this.loose, size, dt);
      this.feet(input);
    }
    const k = this.fresh ? 1 : damp(this.quick, dt);
    this.fresh = false;
    this.chain.ease(k);
    this.hipsShown.lerp(this.hips, k);
    this.chain.solve(this.hipsShown);
    this.legs?.solve(0, dt);
  }

  /** Feet that do something else than standing. */
  protected feet(_input: CritterInput): void {}
}
