import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep, TAU } from '../../shared/math.ts';
import { noise3 } from '../../shared/noise.ts';
import { RIGS } from '../../shared/rigs.ts';
import { BoneChain } from './boneChain.ts';

export type BatMode = 'move' | 'spawn' | 'swoop' | 'stagger' | 'dead';

export interface BatInput {
  vx: number;
  vz: number;
  yaw: number;
  mode: BatMode;
  /** 0-1 for spawn, stagger and death; 0-3 for the swoop. */
  phase: number;
}

const PARENT = [-1, 0, 1, 0, 3, 4, 0, 6, 7, 0];
const BONE = { body: 0, head: 1, jaw: 2, wingR: 3, wingL: 6, feet: 9 };
/** Metres above the ground. */
const HOVER = 1.35;

/** Wing beats carry the body: it sinks while the wings rise and is thrown up when they come down. */
export class BatAnimator {
  private readonly chain = new BoneChain(RIGS.bat, PARENT);
  readonly matrices = this.chain.matrices;
  /** Height and tilt of the whole body, applied by the actor. */
  lift = HOVER;
  tip = 0;
  roll = 0;
  private readonly offset = new THREE.Vector3();
  private beat = Math.random() * TAU;
  private time = Math.random() * 30;
  private lastYaw = 0;
  private bank = 0;
  private height = HOVER;
  private react = 0;
  private reactSpeed = 0;

  reset(yaw: number): void {
    this.lastYaw = yaw;
    this.bank = this.react = this.reactSpeed = 0;
    this.height = HOVER;
  }

  hit(power: number): void {
    this.reactSpeed += power;
  }

  update(input: BatInput, dt: number): void {
    this.time += dt;
    let turn = input.yaw - this.lastYaw;
    turn -= Math.round(turn / TAU) * TAU;
    this.lastYaw = input.yaw;
    this.bank += (clamp(turn / Math.max(dt, 1e-3) / 7, -1, 1) - this.bank) * damp(8, dt);
    this.reactSpeed += (-this.react * 240 - this.reactSpeed * 14) * dt;
    this.react += this.reactSpeed * dt;

    this.chain.relax();
    const a = this.chain.angles;
    const p = input.phase;
    const forward = input.vx * Math.sin(input.yaw) + input.vz * Math.cos(input.yaw);
    const sideways = input.vx * Math.cos(input.yaw) - input.vz * Math.sin(input.yaw);

    let rate = 15 + Math.abs(forward) * 0.9;
    let depth = 1;
    let goal = HOVER + noise3(this.time * 0.9, 3, 5) * 0.22;
    let follow = 7;
    this.tip = forward * 4.5;
    this.roll = -sideways * 4 - this.bank * 22;
    /** Spread of the wings: 1 open, 0 folded back. */
    let open = 1;
    let raise = 0;
    a[BONE.jaw].x = 8 + Math.max(0, noise3(this.time * 4, 4, 4)) * 22;
    a[BONE.head].y = noise3(this.time * 1.4, 8, 2) * 40;
    a[BONE.head].x = -this.tip * 0.6 + noise3(this.time * 1.8, 1, 2) * 14;

    if (input.mode === 'swoop') {
      if (p < 1) {
        // Climbs, throws the wings up and hangs in the air for a heartbeat.
        const k = smoothstep(0, 0.55, p);
        goal = HOVER + 0.75 * k;
        follow = 11;
        rate = lerp(24, 9, k);
        depth = lerp(1, 0.25, smoothstep(0.35, 0.8, p));
        raise = 48 * smoothstep(0.3, 0.85, p);
        this.tip = -30 * k + 12 * smoothstep(0.85, 1, p);
        this.roll *= 1 - k;
        a[BONE.head].set(22 * k, 0, noise3(this.time * 20, 1, 1) * 10 * k);
        a[BONE.jaw].x = 8 + 40 * smoothstep(0.35, 0.7, p);
      } else if (p < 2) {
        const u = p - 1;
        const dive = Math.sin(clamp(u * 1.08, 0, 1) * Math.PI) ** 0.7;
        goal = lerp(HOVER + 0.6, 0.62, dive);
        follow = 32;
        depth = 0.06;
        open = 0.32 + 0.5 * smoothstep(0.7, 1, u);
        raise = 6;
        this.tip = lerp(34, -22, smoothstep(0.15, 0.95, u));
        this.roll = 0;
        a[BONE.head].set(-this.tip * 0.7, 0, 0);
        a[BONE.jaw].x = 52;
      } else {
        rate = 25;
        depth = 1.2;
        this.tip = -16 * (1 - (p - 2));
      }
    } else if (input.mode === 'spawn') {
      // Drops from the ceiling as a bundle and opens the wings just above the ground.
      const fall = smoothstep(0.05, 0.6, p);
      open = smoothstep(0.42, 0.72, p);
      goal = p < 0.6 ? lerp(6.5, 0.85, fall * fall) : lerp(0.85, HOVER, smoothstep(0.6, 1, p));
      follow = 60;
      depth = open;
      rate = 22;
      this.tip = lerp(84, 0, smoothstep(0.4, 0.75, p));
      this.roll = 0;
    } else if (input.mode === 'stagger') {
      const k = Math.sin(clamp(p, 0, 1) * Math.PI);
      goal = lerp(HOVER, 0.42, k ** 0.6);
      follow = 14;
      rate = 34;
      depth = 0.75;
      this.roll = Math.sin(this.time * 15) * 48 * k;
      this.tip = -26 * k + Math.sin(this.time * 11) * 22 * k;
      a[BONE.head].set(-24 * k, Math.sin(this.time * 18) * 40 * k, 0);
      a[BONE.jaw].x = 40;
    } else if (input.mode === 'dead') {
      goal = 0.1;
      follow = 5 + p * 16;
      open = lerp(0.7, 0.36, smoothstep(0.1, 0.5, p));
      raise = lerp(44, -6, smoothstep(0.28, 0.5, p));
      depth = 0;
      this.roll = 178 * smoothstep(0.02, 0.36, p);
      this.tip = -20 * Math.sin(clamp(p * 2.4, 0, 1) * Math.PI);
      a[BONE.jaw].x = 34;
      a[BONE.head].x = -26;
    }

    this.height += (goal - this.height) * damp(follow, dt);
    this.beat = (this.beat + rate * dt) % (TAU * 100);
    const down = Math.sin(this.beat);
    // Outer joints trail behind the inner ones, which makes the skin look soft.
    const lag1 = Math.sin(this.beat - 0.75);
    const lag2 = Math.sin(this.beat - 1.5);
    for (const [first, side] of [
      [BONE.wingL, 1],
      [BONE.wingR, -1],
    ] as const) {
      const fold = (1 - open) * side;
      a[first].set(-down * 9 * depth, fold * 46, side * (down * 40 * depth + raise + 6));
      a[first + 1].set(0, fold * -34, side * (lag1 * 26 * depth + raise * 0.35 - 8 * open));
      a[first + 2].set(0, fold * 78, side * (lag2 * 30 * depth - 10 * open));
    }
    a[BONE.feet].x = 24 + Math.cos(this.beat) * 9 * depth;
    a[BONE.body].x = this.react * 60;
    this.lift = this.height - Math.cos(this.beat - 0.4) * 0.055 * depth;

    this.chain.ease(damp(48, dt));
    this.chain.solve(this.offset);
  }
}
