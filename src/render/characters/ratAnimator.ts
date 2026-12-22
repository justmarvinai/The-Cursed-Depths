import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep, TAU } from '../../shared/math.ts';
import { noise3 } from '../../shared/noise.ts';
import { RIGS } from '../../shared/rigs.ts';
import { BoneChain } from './boneChain.ts';

export type RatMode = 'move' | 'spawn' | 'leap' | 'stagger' | 'dead';

export interface RatInput {
  vx: number;
  vz: number;
  yaw: number;
  mode: RatMode;
  /** 0-1 for spawn, stagger and death; 0-3 for the leap. */
  phase: number;
}

const PARENT = [-1, 0, 1, 2, 0, 4, 5, 6, 1, 1, 0, 0];
const BONE = { hips: 0, chest: 1, head: 2, jaw: 3, tail: 4, legFR: 8, legFL: 9, legBR: 10, legBL: 11 };

/** A rat is all spine: it bounds, coils before a leap and stretches through the air. */
export class RatAnimator {
  private readonly chain = new BoneChain(RIGS.rat, PARENT);
  readonly matrices = this.chain.matrices;
  /** Height and tilt of the whole body, applied by the actor. */
  lift = 0;
  tip = 0;
  roll = 0;
  private readonly hips = new THREE.Vector3();
  private readonly hipsShown = new THREE.Vector3();
  private cycle = Math.random();
  private time = Math.random() * 30;
  private run = 0;
  private lastYaw = 0;
  private bend = 0;
  private react = 0;
  private reactSpeed = 0;

  reset(yaw: number): void {
    this.lastYaw = yaw;
    this.run = this.bend = this.react = this.reactSpeed = 0;
  }

  hit(power: number): void {
    this.reactSpeed += power;
  }

  update(input: RatInput, dt: number): void {
    this.time += dt;
    const speed = Math.hypot(input.vx, input.vz);
    this.run += (smoothstep(0.2, 2.4, speed) - this.run) * damp(14, dt);
    this.cycle = (this.cycle + (speed * dt) / 1.15) % 1;
    let turn = input.yaw - this.lastYaw;
    turn -= Math.round(turn / TAU) * TAU;
    this.lastYaw = input.yaw;
    this.bend += (clamp(turn / Math.max(dt, 1e-3) / 9, -1, 1) - this.bend) * damp(10, dt);
    this.reactSpeed += (-this.react * 300 - this.reactSpeed * 18) * dt;
    this.react += this.reactSpeed * dt;

    const a = this.chain.angles;
    this.chain.relax();
    this.hips.set(0, 0, 0);
    this.lift = this.tip = this.roll = 0;
    const c = this.cycle * TAU;
    const run = this.run;
    const idle = 1 - run;

    // ---- Bounding run: the back legs push together, the front legs catch
    const front = Math.sin(c);
    const back = Math.sin(c + 2.5);
    this.hips.y = (Math.sin(c + 0.9) * 0.028 + 0.012) * run;
    a[BONE.hips].x = Math.sin(c + 1.9) * 12 * run;
    a[BONE.chest].x = -Math.sin(c + 1.9) * 21 * run;
    a[BONE.head].x = Math.sin(c + 1.9) * 9 * run + (noise3(this.time * 1.7, 1, 2) * 16 - 4) * idle;
    a[BONE.head].y = noise3(this.time * 1.3, 8, 2) * 50 * idle + this.bend * 20;
    a[BONE.chest].y = this.bend * 22;
    a[BONE.jaw].x = 6 + run * 9 + Math.max(0, noise3(this.time * 3, 4, 4)) * 14;
    a[BONE.legFR].x = -front * 46 * run;
    a[BONE.legFL].x = -Math.sin(c + 0.5) * 46 * run;
    a[BONE.legBR].x = -back * 42 * run;
    a[BONE.legBL].x = -Math.sin(c + 2.95) * 42 * run;
    // Sniffing
    this.hips.y += Math.sin(this.time * 7) * 0.002 * idle;
    for (let i = 0; i < 4; i++) {
      a[BONE.tail + i].y = Math.sin(this.time * (2.2 + run * 7) - i * 0.9) * (9 + run * 6) - this.bend * 16;
      a[BONE.tail + i].x = (i === 0 ? -8 : 3) * run + Math.sin(c - i * 0.8) * 6 * run - i * 1.5;
    }

    if (input.mode === 'leap') this.leap(input.phase);
    else if (input.mode === 'spawn') {
      const p = input.phase;
      this.lift =
        lerp(-0.55, 0, smoothstep(0, 0.6, p)) + Math.sin(clamp((p - 0.35) / 0.65, 0, 1) * Math.PI) * 0.3;
      this.tip = lerp(-75, 0, smoothstep(0.25, 0.85, p));
      a[BONE.jaw].x = 30;
      for (const l of [BONE.legFR, BONE.legFL]) a[l].x = -40 + Math.sin(p * 40 + l) * 40 * (1 - p);
    } else if (input.mode === 'stagger') {
      const k = 1 - input.phase;
      this.roll = Math.sin(input.phase * Math.PI) * 24;
      this.lift = Math.sin(clamp(input.phase * 1.7, 0, 1) * Math.PI) * 0.16;
      a[BONE.chest].x -= 28 * k;
      a[BONE.head].x -= 34 * k;
      a[BONE.jaw].x = 34 * k + 6;
      for (const l of [8, 9, 10, 11]) a[l].x = Math.sin(this.time * 34 + l * 2) * 34 * k;
    } else if (input.mode === 'dead') {
      const p = input.phase;
      this.roll = 172 * smoothstep(0, 0.32, p);
      this.lift = Math.sin(clamp(p * 3, 0, 1) * Math.PI) * 0.34 + 0.27 * smoothstep(0.05, 0.3, p);
      const twitch = Math.sin(this.time * 40) * 13 * smoothstep(0.7, 0.2, p);
      a[BONE.chest].x = -14;
      a[BONE.head].x = -28;
      a[BONE.jaw].x = 30;
      for (const l of [8, 9, 10, 11]) a[l].set(-22 + twitch * (l % 2 ? 1 : -1), 0, l % 2 ? 20 : -20);
      for (let i = 0; i < 4; i++) a[BONE.tail + i].set(10, 8, 0);
    }
    a[BONE.chest].x += this.react * 60;
    a[BONE.hips].x -= this.react * 30;

    const k = damp(input.mode === 'leap' && input.phase > 0.9 ? 60 : 26, dt);
    this.chain.ease(k);
    this.hipsShown.lerp(this.hips, k);
    this.chain.solve(this.hipsShown);
  }

  private leap(phase: number): void {
    const a = this.chain.angles;
    if (phase < 1) {
      // Coil: hips drop, chest presses to the floor, tail goes stiff.
      const p = smoothstep(0, 0.6, phase);
      const shake = noise3(this.time * 22, 2, 2) * 5 * smoothstep(0.5, 1, phase);
      this.hips.set(0, -0.035 * p, -0.07 * p);
      a[BONE.hips].x = -9 * p;
      a[BONE.chest].x = 17 * p + shake;
      a[BONE.head].x = -26 * p;
      a[BONE.head].y = shake;
      a[BONE.jaw].x = 8 + 26 * p;
      for (const l of [BONE.legFR, BONE.legFL]) a[l].x = -30 * p;
      for (const l of [BONE.legBR, BONE.legBL]) a[l].x = -24 * p;
      for (let i = 0; i < 4; i++)
        a[BONE.tail + i].set(i === 0 ? 16 * p : 7 * p, Math.sin(this.time * 17 + i) * 6 * p, 0);
    } else if (phase < 2) {
      const p = phase - 1;
      this.lift = Math.sin(p * Math.PI) * 0.5;
      this.tip = lerp(-34, 26, p);
      a[BONE.hips].x = -6;
      a[BONE.chest].x = -10;
      a[BONE.head].x = -12;
      a[BONE.jaw].x = 46;
      for (const l of [BONE.legFR, BONE.legFL]) a[l].x = lerp(-78, -46, p);
      for (const l of [BONE.legBR, BONE.legBL]) a[l].x = lerp(74, 26, p);
      for (let i = 0; i < 4; i++) a[BONE.tail + i].x = lerp(-14, 16, p);
    } else {
      const p = 1 - smoothstep(0, 0.45, phase - 2);
      this.hips.y = -0.04 * p;
      a[BONE.chest].x += 16 * p;
      a[BONE.head].x += 12 * p + noise3(this.time * 9, 3, 1) * 20;
      for (const l of [BONE.legFR, BONE.legFL]) a[l].x = -28 * p;
    }
  }
}
