import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep, TAU } from '../../shared/math.ts';
import { noise3 } from '../../shared/noise.ts';
import { FINGERTIPS, RIGS } from '../../shared/rigs.ts';
import { CritterAnimator, type CritterInput, pulse } from './critterAnimator.ts';
import { WalkingLegs } from './walkingLegs.ts';

const { PI, sin, abs, max } = Math;
const step = (p: number, a: number, b: number): number => smoothstep(a, b, p);

const [PALM, STUMP] = [0, 1];
const goal = new THREE.Vector3();

/** A hand of stone. It runs on its fingers, and it waits in the floor with nothing but the fingers above it. */
export class HandAnimator extends CritterAnimator {
  static readonly scale = 1.2;
  protected readonly stride = 0.8;
  /** 0 is buried, 1 is awake. */
  private awake = 1;
  /** 0 to 1: fingers stretched up, and fingers closed around something. */
  private stretch = 0;
  private fist = 0;

  constructor() {
    super(RIGS.tombHand, [-1, 0, 0, 2, 0, 4, 0, 6, 0, 8, 0, 10]);
    const legs = FINGERTIPS.map((foot, i) => ({ bone: 2 + i * 2, foot, group: (i % 2) as 0 | 1 }));
    this.legs = new WalkingLegs(this.chain, legs, HandAnimator.scale, 0.11, 0.12, 9);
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
        : this.awake + ((hidden ? 0 : 1) - this.awake) * damp(hidden ? 4 : 12, dt);
    const w = this.awake;
    this.stretch = 1 - w;
    this.fist = 0;
    const beat = sin(this.cycle * TAU);
    this.hips.y = (0.035 + abs(beat) * 0.04) * run + sin(t * 2.3) * 0.006;
    // Leans into the run, or the fingers would always be far ahead.
    this.hips.z = 0.15 * run;
    a[PALM].set(
      -4 + 9 * run + noise3(t * 0.8, 2, 1) * 5,
      this.bend * 14 + noise3(t * 0.6, 5, 3) * 10 * (1 - run),
      beat * 5 * run,
    );
    // The rest of the arm drags behind and swings.
    a[STUMP].set(6 * run + sin(t * 1.6) * 3, -this.bend * 22 - beat * 9 * run, 0);
    if (w < 0.99) {
      this.tip = -84 * (1 - w);
      this.lift = -0.2 * (1 - w);
      this.loose = w < 0.7;
    }
    switch (mode) {
      case 'handGrab': {
        const wind = pulse(phase, 0, 0.6, 0.96, 1.2);
        const air = clamp(phase - 1, 0, 1);
        const land = pulse(phase, 1.85, 2.05, 2.4, 2.95);
        const flies = phase >= 1 && phase < 2;
        this.quick = phase > 0.9 ? 46 : 22;
        // Rears up on its stump and opens like a flower.
        this.hips.z = -0.12 * wind;
        this.hips.y = -0.07 * wind - 0.08 * land;
        a[PALM].set(-54 * wind + noise3(t * 24, 1, 2) * 5 * wind + 10 * land, 0, 0);
        a[STUMP].x = 46 * wind - 10 * land;
        this.stretch = wind * 0.75;
        this.fist = land;
        if (flies) {
          this.lift = sin(air * PI) * 0.5;
          this.tip = lerp(-34, 18, air);
          this.stretch = 1 - step(air, 0.55, 1);
          this.fist = step(air, 0.7, 1);
          this.loose = true;
          this.spread = 1.15;
        }
        break;
      }
      case 'spawn':
        this.loose = phase < 0.85;
        this.tip = -84 * (1 - step(phase, 0.45, 0.85));
        this.lift = lerp(-0.95, -0.12, step(phase, 0, 0.4)) * (1 - step(phase, 0.5, 0.85));
        this.stretch = 1 - step(phase, 0.45, 0.8);
        a[PALM].z = sin(phase * 26) * 9 * (1 - phase);
        break;
      case 'stagger': {
        const k = 1 - phase;
        a[PALM].set(-26 * k, sin(phase * 15) * 18 * k, sin(phase * 13 + 0.5) * 26 * k);
        a[STUMP].y = sin(phase * 17) * 30 * k;
        this.hips.z = -0.1 * k;
        this.stretch = 0.4 * k;
        break;
      }
      case 'dead': {
        // On its back, and the fingers close one last time
        const k = step(phase, 0, 0.4);
        this.roll = 172 * k;
        this.lift = sin(clamp(phase * 2.5, 0, 1) * PI) * 0.45 + 0.42 * k;
        this.loose = true;
        this.stretch = 0.5 * (1 - step(phase, 0.3, 0.6));
        this.fist = step(phase, 0.45, 1.1);
        break;
      }
    }
    a[PALM].x -= this.react * 40;
    a[STUMP].x += this.react * 60;
  }

  protected override feet(i: CritterInput): void {
    const { stretch, fist, time: t } = this;
    if (stretch < 0.01 && fist < 0.01) return;
    this.legs?.legs.forEach((l, n) => {
      const foot = FINGERTIPS[n];
      const thumb = n === 0;
      // Fingers that feel the air for somebody
      const feel = i.mode === 'hide' ? sin(t * 1.7 + n * 1.3) * 0.05 + max(0, sin(t * 0.7 + n)) * 0.04 : 0;
      l.goal.lerp(
        goal.set(foot[0] * (thumb ? 1.35 : 1.25), 0.33 + feel, thumb ? 0.24 : foot[2] * 1.32 - feel),
        stretch,
      );
      l.goal.lerp(goal.set(foot[0] * 0.34, 0.06, thumb ? 0.13 : 0.1 + n * 0.01), fist * 0.85);
    });
  }
}
