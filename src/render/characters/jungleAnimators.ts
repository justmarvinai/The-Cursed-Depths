import type * as THREE from 'three';
import { clamp, damp, lerp, smoothstep, TAU } from '../../shared/math.ts';
import { noise3 } from '../../shared/noise.ts';
import { BEETLE, MANTIS, RIGS, THORNLING, type V3 } from '../../shared/rigs.ts';
import { CritterAnimator, type CritterInput, pulse } from './critterAnimator.ts';
import { type LegSpec, WalkingLegs } from './walkingLegs.ts';

const { PI, sin, cos, max, abs } = Math;
const step = (p: number, a: number, b: number): number => smoothstep(a, b, p);

/** Legs from the joints of a rig. `out` says how much further than the knee the foot stands. */
function legsOf(
  joints: Readonly<Record<string, V3>>,
  tags: readonly string[],
  out: readonly [number, number],
): LegSpec[] {
  const names = Object.keys(joints);
  return tags.map((tag, i) => {
    const knee = joints[`shin${tag}`];
    // Neighbours never step at the same time.
    const row = Math.floor(i / 2) % 2;
    return {
      bone: names.indexOf(`leg${tag}`),
      foot: [knee[0] * out[0], 0.012, knee[2] * out[1]],
      group: ((row + (i % 2)) % 2) as 0 | 1,
    };
  });
}

// ---- Thornling: a mouth with legs

const [BODY, LID, CROWN] = [0, 1, 2];

export class ThornlingAnimator extends CritterAnimator {
  static readonly scale = 1.14;
  protected readonly stride = 0.7;
  /** 0 is a bush, 1 is awake. */
  private awake = 1;

  constructor() {
    super(RIGS.jungleThornling, [-1, 0, 1, 0, 3, 0, 5, 0, 7, 0, 9]);
    const legs = legsOf(THORNLING, ['FR', 'FL', 'BR', 'BL'], [1.18, 1.25]);
    this.legs = new WalkingLegs(this.chain, legs, ThornlingAnimator.scale, 0.12, 0.13, 7);
  }

  override reset(yaw: number): void {
    super.reset(yaw);
    this.awake = -1;
  }

  protected move(i: CritterInput, a: THREE.Vector3[], dt: number): void {
    const { time: t, run } = this;
    const { mode, phase } = i;
    const hidden = mode === 'hide';
    this.awake =
      this.awake < 0
        ? hidden
          ? 0
          : 1
        : this.awake + ((hidden ? 0 : 1) - this.awake) * damp(hidden ? 4 : 13, dt);
    const w = this.awake;
    const hop = abs(sin(this.cycle * TAU));
    const breath = sin(t * 3.1) * 0.5 + 0.5;
    this.hips.y = hop * 0.055 * run - 0.012 * breath;
    a[BODY].set(5 * run + noise3(t * 0.9, 1, 1) * 4, this.bend * 12, sin(this.cycle * TAU) * 7 * run);
    // It cannot keep its mouth shut.
    a[LID].x = -(5 + max(0, noise3(t * 1.9, 4, 2)) * 26 + hop * 18 * run);
    a[CROWN].set(
      -14 * run + sin(t * 2.2) * 4,
      noise3(t * 0.7, 3, 6) * 12 - this.bend * 20,
      sin(t * 1.7 + 1) * 5,
    );
    if (w < 0.99) {
      // Asleep: only the leaves look out of the ground, and they move with the wind.
      this.lift = -0.47 * (1 - w);
      this.loose = w < 0.6;
      this.spread = lerp(0.55, 1, w);
      a[LID].x *= w;
      a[BODY].multiplyScalar(w);
    }
    switch (mode) {
      case 'thornLeap': {
        const wind = pulse(phase, 0, 0.6, 0.98, 1.15);
        const air = clamp(phase - 1, 0, 1);
        const land = pulse(phase, 2, 2.1, 2.35, 2.9);
        const flies = phase >= 1 && phase < 2;
        this.quick = phase > 0.9 ? 44 : 22;
        this.hips.y = -0.1 * wind - 0.09 * land;
        this.hips.z = -0.07 * wind;
        a[BODY].set(-22 * wind + 16 * land + noise3(t * 26, 2, 2) * 5 * wind, 0, 0);
        a[LID].x = -62 * wind - (flies ? 78 * (1 - step(air, 0.72, 1)) : 0) - 4;
        a[CROWN].x = -30 * wind - (flies ? 34 : 0) + 30 * land;
        if (flies) {
          this.lift = sin(air * PI) * 0.52;
          this.tip = lerp(-22, 26, air);
          this.loose = true;
          this.spread = 1.12;
        }
        break;
      }
      case 'spawn': {
        this.lift = lerp(-0.95, 0, step(phase, 0, 0.55)) + sin(clamp((phase - 0.4) / 0.5, 0, 1) * PI) * 0.22;
        this.loose = phase < 0.9;
        this.spread = lerp(0.4, 1, step(phase, 0.4, 0.85));
        a[LID].x = -58 * pulse(phase, 0.3, 0.6, 0.75, 1);
        a[BODY].set(0, (1 - phase) * 200, sin(phase * 22) * 10 * (1 - phase));
        a[CROWN].x = 24 * (1 - phase);
        break;
      }
      case 'stagger': {
        const k = 1 - phase;
        a[BODY].set(-24 * k, sin(phase * 16) * 16 * k, sin(phase * 13 + 0.5) * 20 * k);
        a[LID].x = -38 * k;
        a[CROWN].x = 20 * k;
        this.hips.z = -0.1 * k;
        break;
      }
      case 'dead': {
        const k = step(phase, 0, 0.4);
        this.roll = 164 * k;
        this.lift = sin(clamp(phase * 2.5, 0, 1) * PI) * 0.4 + 0.46 * k;
        this.loose = true;
        this.spread = lerp(1, 0.35, step(phase, 0.25, 0.8));
        a[LID].x = -44 * k + 20 * step(phase, 0.6, 1);
        a[CROWN].x = 26 * k;
        break;
      }
    }
    a[BODY].x -= this.react * 40;
    a[CROWN].x += this.react * 60;
  }
}

// ---- Spitting Blossom: a neck, a throat and six petals

const [STEM1, STEM2, STEM3, HEAD, JAW, PETAL] = [1, 2, 3, 4, 5, 6];
/** Degrees that its neck can turn before the leaves have to follow. */
const TWIST = 105;

export class SpitterAnimator extends CritterAnimator {
  static readonly scale = 1.2;
  protected readonly stride = 1;
  /** Where the leaves on the ground look, in radians. */
  private base = 0;
  private open = 1;

  constructor() {
    super(RIGS.jungleSpitter, [-1, 0, 1, 2, 3, 4, 4, 4, 4, 4, 4, 4]);
  }

  override reset(yaw: number): void {
    super.reset(yaw);
    this.base = yaw;
  }

  protected move(i: CritterInput, a: THREE.Vector3[], dt: number): void {
    const { time: t } = this;
    const { mode, phase } = i;
    let twist = (i.yaw - this.base) * (180 / PI);
    twist -= Math.round(twist / 360) * 360;
    const over = clamp(twist, -TWIST, TWIST);
    this.base += ((twist - over) * PI) / 180;
    this.spin = -over;
    twist = over;
    a[STEM1].set(sin(t * 0.9) * 3, twist * 0.3, sin(t * 0.7 + 1) * 4);
    a[STEM2].set(sin(t * 0.9 + 0.8) * 4 - 6, twist * 0.35, sin(t * 0.7 + 1.8) * 4);
    a[STEM3].set(sin(t * 0.9 + 1.6) * 4 + 6, twist * 0.35, 0);
    a[HEAD].set(sin(t * 1.3) * 4 + 6, noise3(t * 0.5, 2, 3) * 10, noise3(t * 0.6, 7, 3) * 14);
    a[JAW].x = 0;
    /** 1 is a flower in the sun, 0 is a bud, more bends the petals back. */
    let open = 1 + sin(t * 1.6) * 0.06;
    let flutter = 0.6;
    switch (mode) {
      case 'spitGlobs': {
        const wind = pulse(phase, 0, 0.7, 0.96, 1.06);
        // Three clumps, and the whole neck goes with each of them.
        let spit = 0;
        for (let n = 0; n < 3; n++)
          spit = max(spit, pulse(phase, 1 + n / 3 - 0.02, 1.06 + n / 3, 1.12 + n / 3, 1.32 + n / 3));
        this.quick = 34;
        a[STEM1].x += -16 * wind + 12 * spit;
        a[STEM2].x += -22 * wind + 16 * spit;
        a[STEM3].x += -6 * wind + 12 * spit;
        a[HEAD].x += 20 * wind - 26 * spit - (phase > 1 && phase < 2 ? 14 : 0);
        a[HEAD].y = 0;
        a[HEAD].z = noise3(t * 22, 1, 1) * 8 * wind;
        open = 1 - wind * 0.92 + spit * 0.5 - (phase > 1 && phase < 2 ? (1 - spit) * 0.45 : 0);
        flutter = 0.6 + wind * 3;
        break;
      }
      case 'sporePuff': {
        const wind = pulse(phase, 0, 0.6, 0.98, 1.12);
        const burst = pulse(phase, 1, 1.18, 1.9, 2.8);
        this.quick = 36;
        // It curls up into itself, trembles, and unfolds all at once.
        a[STEM1].x += 14 * wind - 4 * burst;
        a[STEM2].x += 34 * wind - 14 * burst;
        a[STEM3].x += 40 * wind - 16 * burst;
        a[HEAD].x += 34 * wind - 22 * burst + noise3(t * 26, 3, 1) * 8 * wind;
        a[HEAD].z = noise3(t * 24, 1, 6) * 9 * wind;
        this.hips.y = -0.06 * wind + 0.05 * burst;
        open = 1 - wind * 1.05 + burst * 0.75;
        flutter = 0.6 + wind * 4;
        break;
      }
      case 'spawn': {
        const up = step(phase, 0.1, 0.85);
        this.lift = lerp(-1.75, 0, step(phase, 0, 0.7));
        a[STEM1].x += 24 * (1 - up);
        a[STEM2].x += 46 * (1 - up);
        a[STEM3].x += 40 * (1 - up);
        a[HEAD].x += 30 * (1 - up);
        a[STEM2].y += (1 - up) * 160;
        open = step(phase, 0.6, 1);
        break;
      }
      case 'stagger': {
        const k = 1 - phase;
        a[STEM1].x -= 16 * k;
        a[STEM2].x -= 26 * k;
        a[STEM3].z = sin(phase * 17) * 24 * k;
        a[HEAD].set(-30 * k, sin(phase * 14) * 30 * k, sin(phase * 19) * 26 * k);
        open = 1 + 0.4 * k;
        flutter = 4 * k;
        break;
      }
      case 'dead': {
        const k = step(phase, 0, 0.55);
        const low = step(phase, 0.3, 0.9);
        a[STEM1].set(34 * k, twist * 0.3, 16 * k);
        a[STEM2].set(44 * k + 12 * low, twist * 0.35, 14 * k);
        a[STEM3].set(40 * k, twist * 0.35, 0);
        a[HEAD].set(28 * k, 0, 24 * k);
        open = 1.3 - 1.0 * low;
        break;
      }
    }
    this.open += (open - this.open) * damp(this.quick, dt);
    a[HEAD].x -= this.react * 50;
    a[STEM2].x -= this.react * 26;
    for (let n = 0; n < 6; n++) {
      const w = (n / 6) * TAU;
      // Closing bends every petal towards the middle of the throat.
      const close = (1 - this.open) * 74 + noise3(t * 7 + n, n, 2) * 4 * flutter;
      a[PETAL + n].set(cos(w) * close, sin(w) * -close, 0);
    }
  }
}

// ---- Blade Mantis: stands like a dancer, strikes like a trap

const M = {
  hips: 0,
  belly: 1,
  tail: 2,
  chest: 3,
  head: 4,
  armR: 5,
  foreR: 6,
  bladeR: 7,
  armL: 8,
  foreL: 9,
  bladeL: 10,
  wingR: 11,
  wingL: 12,
};

export class MantisAnimator extends CritterAnimator {
  static readonly scale = 1.16;
  protected readonly stride = 1.1;

  constructor() {
    super(RIGS.jungleMantis, [-1, 0, 1, 0, 3, 3, 5, 6, 3, 8, 9, 0, 0, 0, 13, 0, 15, 0, 17, 0, 19]);
    const legs = legsOf(MANTIS, ['FR', 'FL', 'BR', 'BL'], [1.42, 1.55]);
    this.legs = new WalkingLegs(this.chain, legs, MantisAnimator.scale, 0.17, 0.16, 6);
  }

  /** Both arms at once. Outwards and inwards are the same for both. */
  private arms(
    a: THREE.Vector3[],
    up: number,
    out: number,
    fore: number,
    blade: number,
    turn = 0,
    only = 0,
  ): void {
    for (const k of [-1, 1]) {
      if (only !== 0 && k !== only) continue;
      const i = k < 0 ? M.armR : M.armL;
      a[i].set(-up, turn * -k, out * -k);
      a[i + 1].set(-fore, turn * -k * 0.5, 0);
      a[i + 2].set(-blade, 0, out * -k * 0.3);
    }
  }

  protected move(i: CritterInput, a: THREE.Vector3[]): void {
    const { time: t, run } = this;
    const { mode, phase } = i;
    // It rocks from side to side like a leaf in the wind.
    const rock = sin(t * 2.6) * (1 - run * 0.6);
    this.hips.x = rock * 0.045;
    this.hips.y = sin(t * 1.9) * 0.012 + abs(sin(this.cycle * TAU)) * 0.03 * run;
    a[M.hips].set(4 * run, this.bend * 10, rock * 3);
    a[M.chest].set(10 * run - 2, this.bend * 14 + rock * 4, rock * -5);
    a[M.head].set(
      noise3(t * 0.9, 1, 1) * 12 - 6 * run,
      noise3(t * 0.8, 5, 1) * 40 + this.bend * 18,
      noise3(t * 0.7, 3, 8) * 30,
    );
    a[M.belly].set(sin(t * 1.9) * 3 + 6, -this.bend * 14, 0);
    a[M.tail].set(sin(t * 1.9 - 0.7) * 4 + 6, -this.bend * 14, 0);
    this.arms(a, sin(t * 1.9) * 3, 4, sin(t * 1.9 + 1) * 4, 0);
    let wings = 0;
    switch (mode) {
      case 'scythes': {
        const wind = pulse(phase, 0, 0.55, 0.97, 1.12);
        const hit = pulse(phase, 1.0, 1.32, 2.2, 2.85);
        const hold = pulse(phase, 1.9, 2.05, 2.3, 2.7);
        this.quick = phase > 0.94 && phase < 2 ? 58 : 20;
        this.hips.set(0, 0.06 * wind - 0.13 * hit, -0.12 * wind + 0.18 * hit);
        a[M.hips].set(-14 * wind + 12 * hit, 0, 0);
        a[M.chest].set(-20 * wind + 34 * hit, 0, 0);
        a[M.head].set(24 * wind - 30 * hit, 0, noise3(t * 20, 2, 2) * 7 * wind);
        a[M.belly].x = -16 * wind + 14 * hit;
        a[M.tail].x = 40 * wind - 10 * hit;
        // Both blades high above the head, then crosswise through whatever is in front.
        this.arms(
          a,
          74 * wind - 14 * hit,
          36 * wind - 10 * hit,
          26 * wind - 26 * hit + noise3(t * 24, 1, 4) * 5 * wind,
          66 * wind + 34 * hit - hold * 12,
          -10 * wind + 42 * hit,
        );
        wings = wind + hit * 0.35;
        break;
      }
      case 'nip': {
        const k = i.length > 0 && Math.floor(i.x * 3 + i.z * 5) % 2 === 0 ? 1 : -1;
        const wind = pulse(phase, 0, 0.6, 0.95, 1.1);
        const hit = pulse(phase, 1, 1.4, 2, 2.7);
        this.quick = 46;
        a[M.chest].set(-8 * wind + 24 * hit, -k * 22 * wind + k * 26 * hit, 0);
        a[M.head].set(6 * wind - 16 * hit, 0, 0);
        this.hips.z = -0.07 * wind + 0.14 * hit;
        this.arms(
          a,
          58 * wind + 18 * hit,
          24 * wind,
          10 * wind - 34 * hit,
          40 * wind + 52 * hit,
          30 * hit,
          k,
        );
        wings = wind * 0.25;
        break;
      }
      case 'spawn': {
        const up = step(phase, 0.1, 0.8);
        this.lift = lerp(1.9, 0, step(phase, 0, 0.42));
        this.loose = phase < 0.4;
        this.spread = lerp(0.6, 1, step(phase, 0.1, 0.5));
        const land = pulse(phase, 0.4, 0.5, 0.6, 1);
        this.hips.y = -0.24 * land;
        a[M.chest].x = 20 * land;
        this.arms(a, 40 * (1 - up), 30 * (1 - up), 0, 60 * (1 - up));
        wings = pulse(phase, 0, 0.1, 0.5, 0.95);
        break;
      }
      case 'stagger': {
        const k = 1 - phase;
        this.hips.set(0, -0.07 * k, -0.16 * k);
        a[M.hips].set(-16 * k, 0, sin(phase * 15) * 14 * k);
        a[M.chest].set(-30 * k, sin(phase * 12) * 22 * k, 0);
        a[M.head].set(-34 * k, sin(phase * 19) * 30 * k, 26 * k);
        this.arms(a, 40 * k, 50 * k, -20 * k, 30 * k);
        wings = 0.9 * k;
        break;
      }
      case 'dead': {
        const k = step(phase, 0, 0.45);
        this.roll = 98 * k;
        this.lift = 0.12 * k + sin(clamp(phase * 2.4, 0, 1) * PI) * 0.25;
        this.loose = true;
        this.spread = lerp(1, 0.3, step(phase, 0.2, 0.9));
        a[M.chest].x = 46 * k;
        a[M.head].x = 40 * k;
        a[M.tail].x = -40 * k;
        this.arms(a, -10 * k, 10, -50 * k, -30 * k);
        wings = 0.5 * (1 - k);
        break;
      }
    }
    a[M.chest].x -= this.react * 34;
    a[M.head].x += this.react * 30;
    const buzz = wings > 0.05 ? sin(t * 70) * 7 * wings : 0;
    a[M.wingR].set(50 * wings + buzz, 46 * wings, 0);
    a[M.wingL].set(50 * wings - buzz, -46 * wings, 0);
  }

  protected override feet(i: CritterInput): void {
    if (i.mode !== 'dead' || !this.legs) return;
    // The legs fold over its belly.
    const k = step(i.phase, 0.2, 0.9);
    for (const l of this.legs.legs)
      l.goal.set(l.foot[0] * lerp(1, 0.25, k), lerp(0, 0.3, k), l.foot[2] * lerp(1, 0.4, k));
  }
}

// ---- Horned Beetle: a wall on six legs

const B = { body: 0, head: 1, caseR: 2, caseL: 3 };
/** Height of its back when it lies on it. */
const SHELL = 0.98;

export class BeetleAnimator extends CritterAnimator {
  static readonly scale = 1.24;
  protected readonly stride = 0.9;
  private flip = 1;

  constructor() {
    super(RIGS.jungleBeetle, [-1, 0, 0, 0, 0, 4, 0, 6, 0, 8, 0, 10, 0, 12, 0, 14]);
    const legs = legsOf(BEETLE, ['FR', 'FL', 'MR', 'ML', 'BR', 'BL'], [1.24, 1.22]);
    this.legs = new WalkingLegs(this.chain, legs, BeetleAnimator.scale, 0.14, 0.12, 6);
  }

  override hit(power: number): void {
    super.hit(power * 0.45);
  }

  protected move(i: CritterInput, a: THREE.Vector3[]): void {
    const { time: t, run } = this;
    const { mode, phase } = i;
    const c = this.cycle * TAU;
    this.hips.y = sin(t * 1.5) * 0.012 + abs(sin(c)) * 0.025 * run;
    a[B.body].set(sin(t * 1.5) * 1, this.bend * 6, sin(c) * 3.4 * run);
    a[B.head].set(
      4 + noise3(t * 0.6, 1, 4) * 8,
      noise3(t * 0.5, 6, 4) * 16 + this.bend * 20,
      sin(c + 1) * 3 * run,
    );
    let cases = 0;
    switch (mode) {
      case 'hornCharge': {
        const wind = pulse(phase, 0, 0.45, 0.98, 1.1);
        const runs = pulse(phase, 0.98, 1.08, 1.95, 2.05);
        const skid = pulse(phase, 2, 2.1, 2.3, 2.9);
        this.quick = 26;
        // Paws the ground, pulls back, and lowers the horn.
        this.hips.set(0, -0.05 * wind + 0.05 * runs - 0.06 * skid, -0.2 * step(phase, 0.3, 0.9) * wind);
        a[B.body].set(5 * wind + 5 * runs - 8 * skid + sin(t * 40) * 1.6 * wind, 0, sin(t * 26) * 4 * runs);
        a[B.head].set(22 * wind + 16 * runs - 14 * skid, sin(phase * 24) * 7 * wind, 0);
        cases = wind * (0.7 + 0.3 * sin(t * 44)) + runs * 0.25;
        break;
      }
      case 'hornToss': {
        const wind = pulse(phase, 0, 0.6, 0.98, 1.1);
        const hit = pulse(phase, 1, 1.35, 1.9, 2.7);
        this.quick = phase > 0.96 && phase < 2 ? 48 : 20;
        this.hips.set(0, -0.09 * wind + 0.09 * hit, -0.12 * wind + 0.16 * hit);
        a[B.body].set(13 * wind - 19 * hit, 0, 0);
        a[B.head].set(26 * wind - 48 * hit, 0, noise3(t * 20, 1, 3) * 5 * wind);
        cases = wind * 0.3 + hit * 0.2;
        break;
      }
      case 'spawn': {
        this.lift = lerp(-1.5, 0, step(phase, 0, 0.75));
        this.loose = phase < 0.7;
        a[B.body].set(-26 * (1 - step(phase, 0.3, 0.9)), 0, sin(phase * 30) * 5 * (1 - phase));
        a[B.head].x = -20 * (1 - phase);
        cases = pulse(phase, 0.6, 0.75, 0.85, 1);
        break;
      }
      case 'stagger': {
        const k = 1 - phase;
        this.hips.z = -0.08 * k;
        a[B.body].set(-7 * k, sin(phase * 14) * 6 * k, sin(phase * 12) * 6 * k);
        a[B.head].set(-22 * k, sin(phase * 16) * 22 * k, 0);
        cases = 0.5 * k;
        break;
      }
      case 'tipped': {
        if (i.t < 0.03) this.flip = Math.random() < 0.5 ? 1 : -1;
        const over = step(i.t, 0, 0.38);
        const back = step(i.t, i.length - 0.42, i.length - 0.04);
        const lies = over * (1 - back);
        this.roll = this.flip * (180 * over + 180 * back + sin(i.t * 7) * 11 * lies);
        this.lift = SHELL * lies + sin(over * PI) * 0.5 + sin(back * PI) * 0.45;
        this.loose = lies > 0.1;
        a[B.head].set(noise3(t * 4, 1, 1) * 40, noise3(t * 3.4, 4, 1) * 50, 0);
        cases = lies * 0.35;
        this.quick = 30;
        break;
      }
      case 'dead': {
        const over = step(phase, 0.05, 0.4);
        this.roll = 180 * over;
        this.lift = SHELL * over + sin(over * PI) * 0.55;
        this.loose = true;
        a[B.head].x = -24 * over;
        cases = 0.3 * over;
        break;
      }
    }
    a[B.head].x -= this.react * 26;
    a[B.caseR].set(13 * cases, 11 * cases, 0);
    a[B.caseL].set(13 * cases, -11 * cases, 0);
  }

  protected override feet(i: CritterInput): void {
    const legs = this.legs?.legs;
    if (!legs) return;
    const { time: t } = this;
    if (i.mode === 'hornCharge' && i.phase < 1) {
      // One front leg scratches the ground.
      const k = pulse(i.phase, 0.1, 0.25, 0.75, 0.9);
      const s = (i.phase * 5) % 1;
      legs[0].goal.y += k * max(0, sin(s * PI)) * 0.2;
      legs[0].goal.z += k * (0.16 - s * 0.36);
    } else if (this.loose && (i.mode === 'tipped' || i.mode === 'dead')) {
      const alive = i.mode === 'tipped' ? 1 : 1 - step(i.phase, 0.45, 0.75);
      const curl = i.mode === 'dead' ? step(i.phase, 0.4, 0.9) : 0;
      legs.forEach((l, n) => {
        const k = t * 13 + n * 2.1;
        l.goal.set(
          l.foot[0] * lerp(0.86, 0.35, curl) + sin(k) * 0.12 * alive,
          -0.16 + cos(k * 1.1) * 0.14 * alive + curl * 0.1,
          l.foot[2] * lerp(0.9, 0.5, curl) + cos(k) * 0.16 * alive,
        );
      });
    }
  }
}
