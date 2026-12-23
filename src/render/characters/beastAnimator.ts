import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep, TAU } from '../../shared/math.ts';
import { noise3 } from '../../shared/noise.ts';
import type { Rig } from '../../shared/rigs.ts';
import { BoneChain } from './boneChain.ts';

export type BeastMode = 'move' | 'spawn' | 'leap' | 'snap' | 'dart' | 'tail' | 'stagger' | 'dead';

export interface BeastInput {
  vx: number;
  vz: number;
  yaw: number;
  mode: BeastMode;
  /** 0-1 for spawn, stagger and death; 0-3 for attacks. */
  phase: number;
}

const PARENT = [-1, 0, 1, 2, 3, 0, 5, 6, 7, 1, 9, 1, 11, 0, 13, 0, 15];
const [HIPS, CHEST, NECK, HEAD, JAW, TAIL, FR, FL, BR, BL] = [0, 1, 2, 3, 4, 5, 9, 11, 13, 15];
const LEGS = [FR, FL, BR, BL] as const;
const SHIN = 1;
const wave = (phase: number, a: number, b: number): number => smoothstep(a, b, phase);

/** Shared parts of everything that runs on four legs. What a body does with them is up to the kind. */
export abstract class BeastAnimator {
  protected readonly chain: BoneChain;
  readonly matrices: Float32Array;
  lift = 0;
  tip = 0;
  roll = 0;
  /** Turn of the whole body in degrees, on top of where it looks. */
  spin = 0;
  protected readonly hips = new THREE.Vector3();
  private readonly hipsShown = new THREE.Vector3();
  protected cycle = Math.random();
  protected time = Math.random() * 30;
  protected run = 0;
  protected bend = 0;
  private lastYaw = 0;
  private react = 0;
  private reactSpeed = 0;
  /** Metres of one full step of all legs, seen from the size of the model. */
  protected abstract readonly stride: number;

  constructor(rig: Rig) {
    this.chain = new BoneChain(rig, PARENT);
    this.matrices = this.chain.matrices;
  }

  reset(yaw: number): void {
    this.lastYaw = yaw;
    this.run = this.bend = this.react = this.reactSpeed = this.spin = 0;
  }

  hit(power: number): void {
    this.reactSpeed += power;
  }

  protected abstract move(a: THREE.Vector3[]): void;
  protected abstract act(input: BeastInput, a: THREE.Vector3[]): void;

  update(input: BeastInput, dt: number): void {
    this.time += dt;
    const speed = Math.hypot(input.vx, input.vz);
    this.run += (smoothstep(0.2, 2.6, speed) - this.run) * damp(12, dt);
    this.cycle = (this.cycle + (speed * dt) / this.stride) % 1;
    let turn = input.yaw - this.lastYaw;
    turn -= Math.round(turn / TAU) * TAU;
    this.lastYaw = input.yaw;
    this.bend += (clamp(turn / Math.max(dt, 1e-3) / 7, -1, 1) - this.bend) * damp(9, dt);
    this.reactSpeed += (-this.react * 280 - this.reactSpeed * 17) * dt;
    this.react += this.reactSpeed * dt;
    const a = this.chain.angles;
    this.chain.relax();
    this.hips.set(0, 0, 0);
    this.lift = this.tip = this.roll = this.spin = 0;
    this.move(a);
    if (input.mode !== 'move') this.act(input, a);
    a[CHEST].x += this.react * 42;
    a[HEAD].x -= this.react * 30;
    const quick = input.mode !== 'move' && input.mode !== 'spawn';
    const k = damp(quick && input.phase > 0.85 ? 46 : 22, dt);
    this.chain.ease(k);
    this.hipsShown.lerp(this.hips, k);
    this.chain.solve(this.hipsShown);
  }
}

/** Runs like a wolf: two beats, the back bends and stretches. */
export class HoundAnimator extends BeastAnimator {
  protected readonly stride = 2.1;

  protected move(a: THREE.Vector3[]): void {
    const c = this.cycle * TAU;
    const { run, time } = this;
    const idle = 1 - run;
    // The back opens while it flies and closes when it lands.
    this.hips.y = (Math.sin(c + 0.6) * 0.05 - 0.02) * run + Math.sin(time * 5.2) * 0.005 * idle - 0.02 * idle;
    a[HIPS].x = Math.sin(c + 1.7) * 11 * run;
    a[CHEST].x = -Math.sin(c + 1.7) * 19 * run + 4 * idle;
    a[CHEST].y = this.bend * 18;
    a[HIPS].y = -this.bend * 8;
    a[NECK].x = 14 + 10 * run + Math.sin(c + 1.7) * 8 * run + Math.sin(time * 5.2) * 2 * idle;
    a[NECK].y = this.bend * 14 + noise3(time * 0.7, 3, 2) * 26 * idle;
    a[HEAD].x = 6 - 14 * run - Math.sin(c + 1.7) * 4 * run + noise3(time * 1.1, 1, 2) * 12 * idle;
    a[HEAD].y = this.bend * 14 + noise3(time * 0.8, 8, 2) * 24 * idle;
    a[JAW].x = 9 + 12 * run + Math.max(0, Math.sin(time * 5.2)) * 6;
    // Legs: the back pair pushes, the front pair catches
    const beats = [c + 0.0, c + 0.55, c + 2.7, c + 3.3];
    LEGS.forEach((leg, i) => {
      const s = Math.sin(beats[i]);
      const up = Math.max(0, Math.cos(beats[i]));
      const back = i > 1;
      a[leg].x = -s * (back ? 40 : 46) * run + (back ? 4 : 0) * idle;
      a[leg + SHIN].x = up * (back ? 46 : 58) * run + 4 * run;
    });
    for (let i = 0; i < 4; i++) {
      a[TAIL + i].x = (i === 0 ? 16 : 7) * run - (i === 0 ? 26 : 8) * idle + Math.sin(c - i * 0.7) * 7 * run;
      a[TAIL + i].y = Math.sin(time * (2 + run * 5) - i * 0.8) * (6 + run * 4) - this.bend * 12;
    }
  }

  protected act({ mode, phase }: BeastInput, a: THREE.Vector3[]): void {
    const { time } = this;
    const front = [FR, FL];
    const back = [BR, BL];
    if (mode === 'leap') {
      if (phase < 1) {
        // Presses itself to the ground, the hips stay up and shiver.
        const p = wave(phase, 0, 0.6);
        const shake = noise3(time * 24, 2, 2) * 5 * wave(phase, 0.45, 1);
        this.hips.set(0, -0.12 * p, -0.17 * p);
        a[HIPS].x = 17 * p + shake * 0.4;
        a[CHEST].x = 9 * p;
        a[NECK].x = -4 * p;
        a[HEAD].x = -26 * p + shake;
        a[JAW].x = 9 + 24 * p;
        for (const l of front) {
          a[l].x = -58 * p;
          a[l + SHIN].x = 34 * p;
        }
        for (const l of back) {
          a[l].x = -46 * p;
          a[l + SHIN].x = 56 * p;
        }
        for (let i = 0; i < 4; i++) a[TAIL + i].set(-14 * p, Math.sin(time * 19 + i) * 6 * p, 0);
      } else if (phase < 2) {
        const p = phase - 1;
        this.lift = Math.sin(p * Math.PI) * 0.62;
        this.tip = lerp(-26, 24, p);
        a[HIPS].x = -4;
        a[CHEST].x = -10;
        a[NECK].x = -14;
        a[HEAD].x = lerp(6, -16, p);
        a[JAW].x = 46;
        for (const l of front) {
          a[l].x = lerp(-86, -50, p);
          a[l + SHIN].x = lerp(30, 8, p);
        }
        for (const l of back) {
          a[l].x = lerp(72, 18, p);
          a[l + SHIN].x = lerp(8, 40, p);
        }
        for (let i = 0; i < 4; i++) a[TAIL + i].x = lerp(-10, 14, p);
      } else {
        const p = 1 - wave(phase - 2, 0, 0.55);
        this.hips.set(0, -0.12 * p, 0.05 * p);
        this.tip = 8 * p;
        a[CHEST].x += 14 * p;
        a[NECK].x += 10 * p;
        a[HEAD].x -= 18 * p;
        a[HEAD].y += noise3(time * 8, 3, 1) * 26 * p;
        for (const l of front) {
          a[l].x = -36 * p;
          a[l + SHIN].x = 40 * p;
        }
      }
    } else if (mode === 'snap') {
      const wind = wave(phase, 0, 0.7) * (1 - wave(phase, 0.95, 1.3));
      const bite = wave(phase, 0.95, 1.4) * (1 - wave(phase, 1.7, 2.6));
      this.hips.set(0, -0.05 * wind, -0.12 * wind + 0.16 * bite);
      a[NECK].x += -34 * wind + 26 * bite;
      a[HEAD].x += 14 * wind - 20 * bite;
      a[HEAD].z = 16 * wind - 20 * bite;
      a[JAW].x = 44 * wind + 6;
      a[CHEST].x += -8 * wind + 12 * bite;
      for (const l of front) a[l].x += 14 * wind - 26 * bite;
      for (const l of back) a[l].x += -10 * wind + 24 * bite;
    } else if (mode === 'spawn') {
      this.lift =
        lerp(-1.25, 0, wave(phase, 0, 0.6)) + Math.sin(clamp((phase - 0.45) / 0.55, 0, 1) * Math.PI) * 0.16;
      this.tip = lerp(-48, 0, wave(phase, 0.2, 0.8));
      a[NECK].x = -30 * (1 - phase);
      a[JAW].x = 40 * (1 - phase) + 8;
      for (const l of front) {
        a[l].x = -50 + Math.sin(phase * 30 + l) * 26 * (1 - phase);
        a[l + SHIN].x = 40 * (1 - phase);
      }
    } else if (mode === 'stagger') {
      const p = 1 - phase;
      this.roll = Math.sin(phase * Math.PI) * 16;
      this.hips.set(0.08 * p, -0.1 * p, -0.12 * p);
      a[CHEST].x -= 14 * p;
      a[NECK].x -= 36 * p;
      a[NECK].y += 34 * p;
      a[HEAD].z = 26 * p;
      a[JAW].x = 40 * p + 6;
      for (const l of LEGS) {
        a[l].x = Math.sin(l * 2.1) * 26 * p;
        a[l + SHIN].x = 24 * p;
      }
    } else if (mode === 'dead') {
      const fall = wave(phase, 0.05, 0.5);
      this.roll = 86 * fall;
      this.lift = Math.sin(clamp(phase * 2, 0, 1) * Math.PI) * 0.18 + 0.1 * fall;
      const kick = Math.sin(time * 26) * 16 * wave(phase, 0.9, 0.3);
      a[HIPS].x = -8 * fall;
      a[CHEST].x = 12 * fall;
      a[NECK].x = -26 * fall;
      a[HEAD].x = -22 * fall;
      a[JAW].x = 34 * fall;
      LEGS.forEach((l, i) => {
        a[l].x = (i > 1 ? 22 : -26) * fall + kick * (i % 2 ? 1 : -1);
        a[l + SHIN].x = 26 * fall;
      });
    }
  }
}

/** Swims over the ground: the whole body bends from side to side, and the legs only follow. */
export class NewtAnimator extends BeastAnimator {
  protected readonly stride = 1.5;

  protected move(a: THREE.Vector3[]): void {
    const c = this.cycle * TAU;
    const { run, time } = this;
    const idle = 1 - run;
    const s = Math.sin(c);
    a[HIPS].y = s * 17 * run - this.bend * 10;
    a[CHEST].y = -s * 30 * run + this.bend * 24;
    a[NECK].y = s * 13 * run + this.bend * 12 + noise3(time * 0.6, 4, 2) * 20 * idle;
    a[HEAD].y = s * 9 * run + noise3(time * 0.8, 9, 2) * 18 * idle;
    a[HEAD].x = -4 + noise3(time * 0.9, 1, 7) * 9 * idle;
    a[JAW].x = 5 + Math.max(0, Math.sin(time * 2.4)) * 9 + 6 * run;
    this.hips.y = Math.sin(time * 2.4) * 0.008 * idle;
    this.roll = Math.sin(c + 0.6) * 4 * run;
    for (let i = 0; i < 4; i++) {
      a[TAIL + i].y =
        Math.sin(c + 2.6 - i * 0.95) * (15 + i * 3) * run +
        Math.sin(time * 1.5 - i * 0.8) * 11 * idle -
        this.bend * 16;
      a[TAIL + i].x = i === 0 ? 3 : -2;
    }
    // Legs go round like oars. Opposite corners move together.
    LEGS.forEach((leg, i) => {
      const left = i % 2 === 1;
      const p = c + (i === 1 || i === 2 ? 0 : Math.PI) + (i > 1 ? 0.4 : 0);
      const out = left ? 1 : -1;
      const up = Math.max(0, Math.cos(p));
      a[leg].y = Math.sin(p) * 38 * run * out;
      a[leg].z = up * 24 * run * out;
      a[leg + SHIN].z = up * 16 * run * -out;
      a[leg + SHIN].y = Math.sin(p) * 12 * run * out;
    });
  }

  protected act({ mode, phase }: BeastInput, a: THREE.Vector3[]): void {
    const { time } = this;
    if (mode === 'dart') {
      // Bends like a spring, then shoots over the ground with its mouth open.
      const wind = wave(phase, 0, 0.65) * (1 - wave(phase, 0.96, 1.12));
      const shoot = wave(phase, 0.98, 1.1) * (1 - wave(phase, 1.95, 2.3));
      const shake = noise3(time * 26, 2, 2) * 4 * wind;
      this.hips.set(0, -0.05 * wind - 0.03 * shoot, -0.12 * wind);
      a[HIPS].y = 32 * wind + shake;
      a[CHEST].y = -54 * wind;
      a[NECK].y = 20 * wind;
      a[HEAD].y = 10 * wind;
      a[HEAD].x = -22 * wind - 6 * shoot;
      a[JAW].x = 34 * wind + 40 * shoot;
      for (let i = 0; i < 4; i++) {
        a[TAIL + i].y = -26 * wind + Math.sin(time * 34 - i * 1.1) * 20 * shoot;
        a[TAIL + i].x = 9 * wind;
      }
      LEGS.forEach((leg, i) => {
        const out = i % 2 === 1 ? 1 : -1;
        // Pressed to the body, like a crocodile in the water
        a[leg].y = (i > 1 ? 30 : 34) * wind * out + 52 * shoot * out;
        a[leg].z = 0;
        a[leg + SHIN].y = 22 * shoot * out;
      });
      if (phase > 2) a[HEAD].x += 14 * (1 - wave(phase, 2, 2.6));
    } else if (mode === 'tail') {
      const wind = wave(phase, 0, 0.75) * (1 - wave(phase, 0.96, 1.2));
      const swing = clamp((phase - 0.98) / 1.05, 0, 1);
      const after = 1 - wave(phase, 2, 2.8);
      this.spin = -26 * wind + 360 * smoothstep(0, 1, swing) * (phase < 3 ? 1 : 0);
      this.hips.set(0, -0.03 * wind, 0);
      const drag = swing > 0 && swing < 1 ? 1 : 0;
      a[HIPS].y = 20 * wind - 18 * drag;
      a[CHEST].y = 26 * wind + 16 * drag;
      a[NECK].y = 18 * wind;
      a[HEAD].x = -14 * wind;
      a[JAW].x = 20 * wind + 10;
      for (let i = 0; i < 4; i++) {
        a[TAIL + i].y = 30 * wind - 24 * drag + Math.sin(time * 9 - i) * 6 * after;
        a[TAIL + i].x = (i === 0 ? 16 : 4) * wind;
      }
      LEGS.forEach((leg, i) => {
        const out = i % 2 === 1 ? 1 : -1;
        a[leg].z = -8 * wind * out;
        a[leg].y = 16 * drag * out;
      });
    } else if (mode === 'snap') {
      const wind = wave(phase, 0, 0.7) * (1 - wave(phase, 0.95, 1.3));
      const bite = wave(phase, 0.95, 1.4) * (1 - wave(phase, 1.7, 2.6));
      this.hips.set(0, 0.03 * wind, -0.16 * wind + 0.2 * bite);
      a[CHEST].x = -16 * wind + 6 * bite;
      a[NECK].x = -22 * wind + 12 * bite;
      a[HEAD].x = -8 * wind - 6 * bite;
      a[HEAD].z = 20 * wind - 34 * bite;
      a[JAW].x = 52 * wind + 5;
      for (const leg of [FR, FL]) a[leg].y = (leg === FL ? 1 : -1) * (24 * wind - 24 * bite);
    } else if (mode === 'spawn') {
      // Climbs out of the glowing ground
      this.lift = lerp(-0.7, 0, wave(phase, 0, 0.7));
      this.tip = lerp(-46, 0, wave(phase, 0.25, 0.9));
      const p = 1 - phase;
      a[HEAD].x = -18 * p;
      a[JAW].x = 40 * p + 6;
      LEGS.forEach((leg, i) => {
        const out = i % 2 === 1 ? 1 : -1;
        a[leg].y = Math.sin(phase * 22 + i * 2) * 40 * p * out;
        a[leg].z = Math.max(0, Math.cos(phase * 22 + i * 2)) * 26 * p * out;
      });
      for (let i = 0; i < 4; i++) a[TAIL + i].y = Math.sin(phase * 16 - i) * 24 * p;
    } else if (mode === 'stagger') {
      const p = 1 - phase;
      this.roll = Math.sin(phase * Math.PI) * -18;
      this.hips.set(0, 0.03 * p, -0.12 * p);
      a[CHEST].y = 26 * p;
      a[CHEST].x = -10 * p;
      a[NECK].y = 30 * p;
      a[HEAD].x = -30 * p;
      a[HEAD].z = 24 * p;
      a[JAW].x = 44 * p;
      for (let i = 0; i < 4; i++) a[TAIL + i].y = -26 * p + Math.sin(time * 20 - i) * 14 * p;
    } else if (mode === 'dead') {
      const fall = wave(phase, 0.05, 0.42);
      this.roll = 176 * fall;
      this.lift = Math.sin(clamp(phase * 2.4, 0, 1) * Math.PI) * 0.36 + 0.42 * fall;
      const twitch = Math.sin(time * 24) * 22 * wave(phase, 1, 0.3);
      a[CHEST].y = 14 * fall;
      a[NECK].x = -16 * fall;
      a[HEAD].x = -14 * fall;
      a[JAW].x = 34 * fall;
      LEGS.forEach((leg, i) => {
        const out = i % 2 === 1 ? 1 : -1;
        a[leg].z = (44 * fall + twitch * (i > 1 ? 1 : -1) * 0.6) * out;
        a[leg + SHIN].z = 40 * fall * out;
      });
      for (let i = 0; i < 4; i++) a[TAIL + i].set(-4, 16 * fall + twitch * 0.3, 0);
    }
  }
}
