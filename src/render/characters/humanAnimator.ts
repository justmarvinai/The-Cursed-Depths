import { angleDelta, damp, lerpAngle, smoothstep, TAU } from '../../shared/math.ts';
import { noise3 } from '../../shared/noise.ts';
import { type FootTarget, HumanSolver } from './humanSolver.ts';
import type { HumanStyle } from './humanStyles.ts';
import { makePose, mixPose, P, type Pose, sampleClip } from './pose.ts';

export interface HumanInput {
  x: number;
  z: number;
  yaw: number;
  vx: number;
  vz: number;
  /** Name of a clip, or null for walking and standing. */
  clip: string | null;
  /** Position inside the clip. */
  phase: number;
  /** Changes with every new action, so the same attack twice in a row still blends. */
  key: string;
  fade: number;
  tremble: number;
  /** The legs keep running below an action, for example when attacking on the move. */
  striding: boolean;
  /** The feet stay below the body and slide with it, for example on ice or in the air. */
  gliding?: boolean;
}

interface Foot {
  side: 1 | -1;
  x: number;
  z: number;
  yaw: number;
  fromX: number;
  fromZ: number;
  fromYaw: number;
  /** 1 while standing, below 1 during a step. */
  step: number;
  out: FootTarget;
}

const RAD = Math.PI / 180;

/** Decides how a human body moves: gait, foot placement, attacks, blending and reactions. */
export class HumanAnimator {
  readonly solver: HumanSolver;
  style: HumanStyle;
  private readonly pose: Pose = makePose({});
  private readonly walk: Pose = makePose({});
  private readonly clipPose: Pose = makePose({});
  private readonly from: Pose = makePose({});
  private readonly shown: Pose = makePose({});
  private readonly scratch: Pose = makePose({});
  private readonly feet: [Foot, Foot];
  /** Counts footfalls while running. Sound and dust follow it. */
  footfalls = 0;
  private cycle = 0;
  private run = 0;
  /** 0 to 1: how much the legs may run below the current action. */
  private striding = 0;
  private key = '';
  private fadeLeft = 0;
  private fadeTime = 1;
  private leanX = 0;
  private leanZ = 0;
  private time = Math.random() * 20;
  private reactX = 0;
  private reactZ = 0;
  private reactVX = 0;
  private reactVZ = 0;
  private fresh = true;

  constructor(style: HumanStyle) {
    this.style = style;
    this.solver = new HumanSolver(style.proportions, style.gripLength);
    this.solver.dual = style.dual ?? false;
    this.shown.set(style.stance);
    const foot = (side: 1 | -1, out: FootTarget): Foot => ({
      side,
      x: 0,
      z: 0,
      yaw: 0,
      fromX: 0,
      fromZ: 0,
      fromYaw: 0,
      step: 1,
      out,
    });
    this.feet = [foot(-1, this.solver.footR), foot(1, this.solver.footL)];
  }

  /** Another weapon: another way to stand, run and strike. The body blends over. */
  change(style: HumanStyle): void {
    if (style === this.style) return;
    this.style = style;
    this.solver.gripLength = style.gripLength;
    this.solver.dual = style.dual ?? false;
    this.key = '';
  }

  /** Forget the past. Used when a body from the pool gets a new life. */
  reset(): void {
    this.fresh = true;
    this.fadeLeft = 0;
    this.key = '';
    this.run = this.striding = 0;
    this.reactX = this.reactZ = this.reactVX = this.reactVZ = 0;
  }

  /** Pushes the upper body, for example when hit. Direction in world space. */
  hit(angle: number, yaw: number, power: number): void {
    const a = angle - yaw;
    this.reactVX += Math.sin(a) * power;
    this.reactVZ += Math.cos(a) * power;
  }

  /** The pose the last update produced. */
  get current(): Pose {
    return this.shown;
  }

  /**
   * Puts running legs under an action. The hips follow the legs, the chest turns back by the same amount,
   * so arms and blade stay exactly where the action wants them.
   */
  private addLegs(pose: Pose): void {
    const w = this.walk;
    const k = this.run * this.striding;
    if (k < 0.001) return;
    const chest = pose[P.hipYaw] + pose[P.chestYaw];
    pose[P.hipYaw] += (w[P.hipYaw] - pose[P.hipYaw]) * k * 0.8;
    pose[P.chestYaw] = chest - pose[P.hipYaw];
    pose[P.hipX] += (w[P.hipX] - pose[P.hipX] * 0.7) * k;
    pose[P.hipZ] *= 1 - k * 0.7;
    pose[P.hipY] += (w[P.hipY] - pose[P.hipY] * 0.6) * k;
    pose[P.hipPitch] += (w[P.hipPitch] - pose[P.hipPitch] * 0.5) * k;
    pose[P.hipRoll] += (w[P.hipRoll] - pose[P.hipRoll] * 0.5) * k;
  }

  /** Weapon position at another moment of a clip. Used to draw smooth trails between frames. */
  solveAt(clip: string, phase: number): void {
    const c = this.style.clips[clip];
    if (!c) return;
    sampleClip(this.scratch, c, phase);
    this.addLegs(this.scratch);
    this.solver.solve(this.scratch);
  }
  /** How far the body had turned on its heel at that moment. */
  spinAt(): number {
    return this.scratch[P.spin];
  }

  update(input: HumanInput, dt: number): void {
    const { gait, scale, stance, running } = this.style;
    this.time += dt;
    const sin = Math.sin(input.yaw);
    const cos = Math.cos(input.yaw);
    const lx = (input.vx * cos - input.vz * sin) / scale;
    const lz = (input.vx * sin + input.vz * cos) / scale;
    const speed = Math.hypot(lx, lz);
    const runTarget =
      input.clip && input.clip !== 'dash' && !input.striding
        ? 0
        : smoothstep(0.15, gait.fullSpeed / scale, speed);
    this.run += (runTarget - this.run) * damp(runTarget > this.run ? 18 : 13, dt);
    const run = this.run;
    this.striding += ((input.striding ? 1 : 0) - this.striding) * damp(20, dt);

    // ---- Walking pose. Legs run along the direction of travel, also sideways and backwards.
    const w = this.walk;
    mixPose(w, stance, running, run);
    let heading = speed > 0.05 ? Math.atan2(lx, lz) : 0;
    const backwards = Math.abs(heading) > 1.85;
    if (backwards) heading += heading > 0 ? -Math.PI : Math.PI;
    const travel = backwards ? -1 : 1;
    if (speed > 0.05) {
      const before = Math.floor(this.cycle * 2);
      this.cycle = (this.cycle + (speed * dt * travel) / (gait.stride / scale) + 1) % 1;
      if (Math.floor(this.cycle * 2) !== before && run > 0.5 && (!input.clip || input.striding))
        this.footfalls++;
    }
    const c = this.cycle * TAU;
    const turn = heading * 0.5;
    w[P.hipYaw] += (turn / RAD) * run + Math.sin(c) * -9 * run;
    w[P.chestYaw] += -(turn / RAD) * 0.7 * run + Math.sin(c) * 15 * run;
    w[P.hipY] +=
      (Math.cos(c * 2 + 0.6) * gait.bob - gait.bob * 0.3) * run + Math.sin(c) * gait.limp * 0.07 * run;
    w[P.hipX] += Math.sin(c) * 0.022 * run;
    w[P.hipRoll] += Math.sin(c) * (2.5 + gait.limp * 14) * run;
    w[P.chestRoll] -= Math.sin(c) * (2 + gait.limp * 9) * run;
    if (gait.pump) {
      const a = w[P.leftA] * RAD;
      const x = Math.sin(a) * w[P.leftR];
      // Who runs sideways has the chest turned away already.
      const pump = Math.sin(c) * gait.pump * (1 - 0.45 * Math.abs(Math.sin(heading))) * run;
      const z = Math.cos(a) * w[P.leftR] + pump;
      w[P.leftA] = Math.atan2(x, z) / RAD;
      w[P.leftR] = Math.hypot(x, z);
      w[P.leftH] += Math.cos(c * 2) * 0.012 * run + pump * 0.36;
    } else {
      w[P.leftA] += -Math.sin(c) * gait.armSwing * run;
      w[P.leftH] += Math.cos(c * 2) * 0.03 * run - Math.sin(c) * 0.05 * run * (gait.armSwing > 20 ? 1 : 0);
    }
    w[P.handA] += Math.sin(c) * gait.armSwing * 0.35 * run;
    w[P.handH] += Math.cos(c * 2 + 1) * 0.022 * run;
    w[P.bladeE] += Math.cos(c * 2 + 1.4) * 4 * run;
    const breath = Math.sin(this.time * 1.9);
    const still = 1 - run;
    w[P.hipY] += breath * 0.007 * still;
    w[P.chestPitch] += breath * 1.5 * still;
    w[P.handH] += breath * 0.012 * still;
    w[P.bladeE] += (Math.sin(this.time * 1.3) * 2.2 + breath * 1.2) * still;
    w[P.leftH] += breath * 0.012 * still;
    w[P.headYaw] += noise3(this.time * 0.35, 3, 7) * 16 * still;

    // ---- Action clip on top, with a short cross-fade whenever the action changes
    if (input.key !== this.key) {
      this.key = input.key;
      this.from.set(this.shown);
      this.fadeLeft = this.fadeTime = this.fresh ? 0 : input.fade;
      if (this.fresh) this.fadeTime = 1;
    }
    const pose = this.pose;
    const clip = input.clip ? this.style.clips[input.clip] : undefined;
    if (clip) {
      sampleClip(this.clipPose, clip, input.phase);
      pose.set(this.clipPose);
      this.addLegs(pose);
      if (input.clip === 'dash') pose[P.hipYaw] += turn / RAD;
    } else pose.set(w);
    if (this.fadeLeft > 0) {
      this.fadeLeft = Math.max(0, this.fadeLeft - dt);
      const t = 1 - this.fadeLeft / this.fadeTime;
      mixPose(pose, this.from, pose, t * t * (3 - 2 * t));
    }
    this.shown.set(pose);

    // ---- Lean into the movement, springy reaction to hits, tension before a blow
    const k = damp(11, dt);
    const leanScale = input.clip === 'dash' ? 26 : input.clip ? gait.lean * 0.5 * this.striding : gait.lean;
    const norm = speed > 0.05 ? Math.min(1, speed / (gait.fullSpeed / scale)) / speed : 0;
    this.leanX += (lx * norm * leanScale - this.leanX) * k;
    this.leanZ += (lz * norm * leanScale - this.leanZ) * k;
    const steps = Math.max(1, Math.ceil(dt / 0.012));
    for (let i = 0; i < steps; i++) {
      const h = dt / steps;
      this.reactVX += (-this.reactX * 260 - this.reactVX * 17) * h;
      this.reactVZ += (-this.reactZ * 260 - this.reactVZ * 17) * h;
      this.reactX += this.reactVX * h;
      this.reactZ += this.reactVZ * h;
    }
    pose[P.hipPitch] += this.leanZ * 0.45 + this.reactZ * 12;
    pose[P.hipRoll] -= this.leanX * 0.45 + this.reactX * 12;
    pose[P.chestPitch] += this.leanZ * 0.55 + this.reactZ * 34;
    pose[P.chestRoll] -= this.leanX * 0.55 + this.reactX * 34;
    pose[P.headPitch] -= this.leanZ * 0.4 - this.reactZ * 20;
    pose[P.hipX] += this.reactX * 0.1;
    pose[P.hipZ] += this.reactZ * 0.1;
    if (input.tremble > 0) {
      const s = input.tremble;
      pose[P.handH] += noise3(this.time * 21, 0, 1) * 0.045 * s;
      pose[P.handA] += noise3(this.time * 19, 5, 1) * 7 * s;
      pose[P.headRoll] += noise3(this.time * 16, 9, 1) * 14 * s;
    }

    this.placeFeet(input, pose, sin, cos, heading, travel, run, dt);
    this.solver.solve(pose);
    this.fresh = false;
  }

  private placeFeet(
    input: HumanInput,
    pose: Pose,
    sin: number,
    cos: number,
    heading: number,
    travel: number,
    run: number,
    dt: number,
  ): void {
    const { gait, scale, toeOut } = this.style;
    const dash = input.clip === 'dash';
    const reach = ((gait.stride / scale) * gait.ground) / 2;
    for (const f of this.feet) {
      const right = f.side < 0;
      const px = pose[right ? P.footRX : P.footLX];
      const pz = pose[right ? P.footRZ : P.footLZ];

      // Where the foot is in the running cycle, measured along the direction of travel.
      const t = (this.cycle + (right ? 0 : 0.5)) % 1;
      let along: number;
      let lift = 0;
      let pitch = 0;
      if (dash) {
        along = right ? -0.5 : 0.46;
        lift = right ? 0.2 : 0.05;
        pitch = right ? 0.9 : -0.35;
      } else if (t < gait.ground) {
        const u = t / gait.ground;
        along = reach * (1 - 2 * u);
        pitch = Math.max(0, u - 0.6) * 1.5 - Math.max(0, 0.2 - u) * 1.4;
      } else {
        const u = (t - gait.ground) / (1 - gait.ground);
        const s = u * u * (3 - 2 * u);
        along = reach * (2 * s - 1) - Math.sin(u * Math.PI) * 0.08;
        lift = Math.sin(Math.PI * Math.min(1, u * 1.05)) * gait.lift * (right ? 1 - gait.limp : 1);
        pitch = 0.95 * Math.sin(Math.PI * u) * (1 - u) * 1.8 - 0.3 * u;
      }
      const width = f.side * (0.085 + 0.02 * gait.limp);
      const hs = Math.sin(heading);
      const hc = Math.cos(heading);
      const gx = hs * along + hc * width;
      const gz = hc * along - hs * width;

      // Where the foot stands when not running: it stays put and steps when the body moves away.
      const wantX = input.x + (cos * px + sin * pz) * scale;
      const wantZ = input.z + (-sin * px + cos * pz) * scale;
      const wantYaw = input.yaw + f.side * toeOut;
      if (this.fresh || input.gliding || run > 0.55) {
        f.x = input.x + (cos * gx + sin * gz) * scale;
        f.z = input.z + (-sin * gx + cos * gz) * scale;
        f.yaw = input.yaw + heading * 0.5;
        f.step = 1;
        if (this.fresh || input.gliding) {
          f.x = wantX;
          f.z = wantZ;
          f.yaw = wantYaw;
        }
      } else {
        const other = this.feet[right ? 1 : 0];
        const off = Math.hypot(wantX - f.x, wantZ - f.z);
        const limit = input.clip ? 0.1 : 0.2;
        if (
          f.step >= 1 &&
          (other.step >= 0.7 || off > 0.6) &&
          (off > limit || Math.abs(angleDelta(f.yaw, wantYaw)) > 0.7)
        ) {
          f.step = 0;
          f.fromX = f.x;
          f.fromZ = f.z;
          f.fromYaw = f.yaw;
        }
        if (f.step < 1) {
          f.step = Math.min(1, f.step + dt / (input.clip ? 0.1 : 0.17));
          const s = f.step * f.step * (3 - 2 * f.step);
          f.x = f.fromX + (wantX - f.fromX) * s;
          f.z = f.fromZ + (wantZ - f.fromZ) * s;
          f.yaw = lerpAngle(f.fromYaw, wantYaw, s);
        }
      }
      const dx = (f.x - input.x) / scale;
      const dz = (f.z - input.z) / scale;
      const sx = cos * dx - sin * dz;
      const sz = sin * dx + cos * dz;
      const k = dash ? 1 : run;
      const o = f.out;
      o.x = sx + (gx - sx) * k;
      o.z = sz + (gz - sz) * k;
      o.y = Math.sin(Math.PI * f.step) * 0.11 * (1 - k) + lift * k;
      o.pitch = Math.sin(Math.PI * f.step) * 0.35 * (1 - k) + pitch * travel * k;
      o.yaw = angleDelta(input.yaw, f.yaw) * (1 - k) + heading * 0.5 * k;
    }
    const tip = Math.abs(pose[P.tip]);
    if (tip > 1 || pose[P.lift] < -0.05) {
      // Falling, or rising out of the ground: the legs belong to the body, not to the floor.
      const k = Math.min(1, tip / 25 + Math.max(0, -pose[P.lift]) * 3);
      for (const f of this.feet) {
        const right = f.side < 0;
        const o = f.out;
        o.x += (pose[right ? P.footRX : P.footLX] - o.x) * k;
        o.z += (pose[right ? P.footRZ : P.footLZ] - o.z) * k;
        o.y *= 1 - k;
      }
    }
  }
}
