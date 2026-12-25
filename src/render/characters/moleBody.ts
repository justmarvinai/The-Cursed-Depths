import * as THREE from 'three';
import { damp, smoothstep, TAU } from '../../shared/math.ts';
import { noise3 } from '../../shared/noise.ts';
import { RIGS } from '../../shared/rigs.ts';
import type { SculptMaterial } from '../materials/sculptMaterial.ts';
import type { ModelLibrary } from '../models/library.ts';
import { castSimpleShadow } from '../models/shadowRange.ts';
import { BoneChain } from './boneChain.ts';
import { createSkinned } from './skinnedModel.ts';

const { sin, cos, max, abs, floor } = Math;
const [BODY, CHEST, ARM_R, HAND_R, ARM_L, HAND_L, LEG_R, FOOT_R, LEG_L, FOOT_L, TAIL_1, TAIL_2, HEAD] = [
  0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
];
const DEG = 180 / Math.PI;
const PARENTS = [-1, 0, 1, 2, 1, 4, 0, 6, 0, 8, 0, 10, 1];

/** What the mole does. In between, everything flows into each other. */
export type MoleMood = 'stands' | 'walks' | 'digs' | 'cowers' | 'circles' | 'sleeps';
export const MOODS: readonly MoleMood[] = ['stands', 'walks', 'digs', 'cowers', 'circles', 'sleeps'];
/** What it does out of boredom, one after another. */
const HABITS = [
  'sniffs',
  'scratches',
  'listens',
  'shakes',
  'sniffs',
  'paws',
  'listens',
  'scratches',
] as const;
/** Seconds from one habit to the next, and how long each one takes. */
const EVERY = 5.2;
const LASTS = 2.9;
/** Metres for one round of its legs. */
const STRIDE = 1.05;

const pulse = (t: number, from: number, to: number, ease: number): number =>
  smoothstep(from, from + ease, t) * (1 - smoothstep(to - ease, to, t));

/** A big mole with shovels for hands. It waddles, digs, scratches itself, and hides behind its paws. */
export class MoleBody {
  readonly group = new THREE.Group();
  /** Everything it can be in at the moment. The shares grow and shrink. */
  private readonly share: Record<MoleMood, number> = {
    ...{ stands: 1, walks: 0, digs: 0, cowers: 0, circles: 0, sleeps: 0 },
  };
  private readonly chain = new BoneChain(RIGS.mole, PARENTS);
  private readonly head: THREE.Mesh;
  private readonly root = new THREE.Vector3();
  private readonly tip = new THREE.Vector3();
  private cycle = 0;
  private time: number;
  /** Seconds of joy that are left. */
  private joy = 0;

  /** `habit` is where in its habits it begins, so two moles never do the same. */
  constructor(library: ModelLibrary, material: SculptMaterial, habit = 0) {
    this.time = habit * EVERY;
    const body = createSkinned(library.get('mole'), material, this.chain.matrices);
    this.head = new THREE.Mesh(library.get('moleHead').geometry, material);
    this.head.castShadow = this.head.receiveShadow = true;
    castSimpleShadow(this.head);
    this.group.add(body, this.head);
    this.group.rotation.order = 'YXZ';
    this.group.name = 'mole';
  }

  /** At once, without a way from one to the other. */
  begin(mood: MoleMood): void {
    for (const m of MOODS) this.share[m] = m === mood ? 1 : 0;
    this.joy = 0;
  }

  /** Something nice has happened. */
  cheer(): void {
    this.joy = 1.9;
  }

  /** Something hangs on its collar: where that is now, seen from its feet. */
  hang(thing: THREE.Object3D, x: number, y: number, z: number): void {
    const rest = this.chain.restOf(CHEST);
    const turn = this.chain.turnOf(CHEST);
    thing.position
      .set(x - rest.x, y - rest.y, z - rest.z)
      .applyQuaternion(turn)
      .add(this.chain.jointOf(CHEST));
    thing.quaternion.copy(turn);
  }

  update(mood: MoleMood, speed: number, dt: number): void {
    this.time += dt;
    this.joy = max(0, this.joy - dt);
    const { share, chain, time: t, root } = this;
    for (const m of MOODS) share[m] += ((m === mood ? 1 : 0) - share[m]) * damp(m === 'sleeps' ? 2.6 : 8, dt);
    this.cycle = (this.cycle + (speed / STRIDE) * dt + (mood === 'circles' ? dt * 1.5 : 0)) % 1;
    chain.relax();
    root.set(0, 0, 0);

    const { stands, digs, cowers, sleeps } = share;
    const awake = 1 - sleeps;
    const breath = sin(t * (1.9 + cowers * 9 - sleeps * 0.8));
    const a = chain.angles;
    a[BODY].x = breath * (0.8 + sleeps * 1.3);
    a[CHEST].x = -breath * (1 + sleeps * 1.6);
    root.y = breath * 0.004 * (1 + sleeps);
    // The nose never rests.
    const sniff = max(0, noise3(t * 0.5, 21, 0)) * 1.8 * awake * (1 - cowers);
    a[HEAD].set(
      6 - sniff * 16 + sin(t * 17) * sniff * 2.4,
      noise3(t * 0.4, 31, 0) * 38 * awake * (1 - cowers),
      0,
    );
    a[TAIL_1].y = noise3(t * 0.6, 7, 3) * 34 * awake;
    a[TAIL_2].y = noise3(t * 0.8, 9, 5) * 40 * awake;

    this.walk(max(share.walks, share.circles * 0.8), a);
    if (stands > 0.02) this.idle(stands, a);
    if (digs > 0.02) this.dig(digs, t * 15, a);
    if (cowers > 0.02) this.cower(cowers, a);
    if (sleeps > 0.02) this.sleep(sleeps, a);
    if (this.joy > 0) this.rejoice(pulse(this.joy, 0, 1.9, 0.35), a);

    chain.ease(1);
    chain.solve(root);
    // Hands that would sink into the ground are lifted. Only when it digs they may.
    const floor = 0.014 - digs * 0.05;
    let sinks = false;
    for (const [s, arm, hand] of [
      [1, ARM_L, HAND_L],
      [-1, ARM_R, HAND_R],
    ] as const) {
      const wrist = chain.jointOf(hand);
      const tip = this.tip
        .set(0.09 * s, -0.08, 0.16)
        .applyQuaternion(chain.turnOf(hand))
        .add(wrist);
      const low = floor - Math.min(tip.y, wrist.y - 0.075);
      if (low <= 0) continue;
      sinks = true;
      a[arm].x -= (low / 0.27) * DEG;
      a[hand].x += (low / 0.27) * DEG * 0.7;
    }
    if (sinks) {
      chain.ease(1);
      chain.solve(root);
    }
    this.head.position.copy(chain.jointOf(HEAD));
    this.head.quaternion.copy(chain.turnOf(HEAD));
    // Afraid, it makes itself as flat as it can.
    this.group.scale.set(1 + cowers * 0.05, 1 - cowers * 0.12 - sleeps * 0.06, 1);
  }

  /** The hands row through the air like oars, the short legs trip along behind. */
  private walk(k: number, a: THREE.Vector3[]): void {
    if (k < 0.02) return;
    const c = this.cycle * TAU;
    this.root.y += abs(sin(c)) * 0.045 * k;
    a[BODY].z += sin(c) * 7 * k;
    a[BODY].y += cos(c) * 6 * k;
    a[CHEST].y -= cos(c) * 11 * k;
    a[CHEST].x += sin(c * 2) * 3 * k;
    a[HEAD].z -= sin(c) * 6 * k;
    a[HEAD].x += (sin(c * 2 + 1) * 5 - 4) * k;
    a[TAIL_1].y += sin(c) * 26 * k;
    a[TAIL_2].y += sin(c - 0.8) * 30 * k;
    for (const [s, arm, hand, leg, foot] of [
      [1, ARM_L, HAND_L, LEG_L, FOOT_L],
      [-1, ARM_R, HAND_R, LEG_R, FOOT_R],
    ] as const) {
      // The hand of one side goes with the foot of the other.
      const p = c + (s > 0 ? 0 : Math.PI);
      const lift = max(0, cos(p));
      a[arm].x -= lift * 30 * k;
      a[arm].y += -sin(p) * 34 * s * k;
      a[hand].x += (lift * 34 - 6) * k;
      a[leg].x += sin(p) * 34 * k;
      a[foot].x += (-sin(p) * 22 + max(0, -cos(p)) * 30) * k;
    }
  }

  /** Habits, one after another. */
  private idle(k: number, a: THREE.Vector3[]): void {
    const { time: t } = this;
    const n = floor(t / EVERY);
    const s = t - n * EVERY;
    const w = pulse(s, 0.2, LASTS, 0.45) * k;
    if (w <= 0) return;
    switch (HABITS[n % HABITS.length]) {
      case 'sniffs':
        // Nose high into the wind
        a[CHEST].x -= 9 * w;
        a[HEAD].x -= (26 + sin(t * 21) * 5) * w;
        a[HEAD].y *= 1 - w;
        a[HEAD].y += sin(s * 2.1) * 26 * w;
        break;
      case 'listens':
        this.rise(w, a);
        a[HEAD].y += sin(s * 2.6) * 34 * w;
        break;
      case 'scratches': {
        const beat = sin(t * 34);
        a[BODY].z += (17 + beat * 1.5) * w;
        a[BODY].y += 9 * w;
        a[CHEST].y += 16 * w;
        a[HEAD].z -= 20 * w;
        a[HEAD].y *= 1 - w;
        a[HEAD].y += 34 * w;
        a[HEAD].x += (4 + beat * 3) * w;
        a[LEG_L].x -= (74 + beat * 20) * w;
        a[LEG_L].z += 26 * w;
        a[FOOT_L].x -= (18 - beat * 22) * w;
        this.root.y -= 0.012 * w;
        break;
      }
      case 'shakes': {
        const beat = sin(t * 30) * pulse(s, 0.5, 2, 0.4) * k;
        a[BODY].z += beat * 7;
        a[CHEST].z += beat * 9;
        a[HEAD].z += beat * 22;
        a[HEAD].y += sin(t * 30 + 1) * 14 * pulse(s, 0.5, 2, 0.4) * k;
        a[TAIL_1].y += beat * 30;
        break;
      }
      default:
        this.dig(w * 0.62, t * 11, a);
    }
  }

  /** On its hind legs, with both hands in front of the belly. */
  private rise(w: number, a: THREE.Vector3[]): void {
    this.root.y += 0.1 * w;
    this.root.z -= 0.05 * w;
    a[BODY].x -= 44 * w;
    a[CHEST].x -= 6 * w;
    a[HEAD].x += (30 + sin(this.time * 19) * 4) * w;
    for (const [s, arm, hand, leg] of [
      [1, ARM_L, HAND_L, LEG_L],
      [-1, ARM_R, HAND_R, LEG_R],
    ] as const) {
      // Bent at the wrist, like somebody who holds a hat
      a[arm].x += 6 * w;
      a[arm].y -= 62 * s * w;
      a[arm].z -= 14 * s * w;
      a[hand].x += 66 * w;
      a[hand].y -= 20 * s * w;
      a[leg].x += 44 * w;
    }
    a[TAIL_1].x -= 30 * w;
  }

  /** Both shovels in turn, the nose close to the ground, the back high. */
  private dig(k: number, beat: number, a: THREE.Vector3[]): void {
    this.root.y += (0.035 + abs(sin(beat)) * 0.015) * k;
    a[BODY].x += 11 * k;
    a[BODY].z += sin(beat) * 5 * k;
    a[CHEST].x += 7 * k;
    a[CHEST].y += sin(beat) * 9 * k;
    a[HEAD].y *= 1 - k;
    a[HEAD].x += (8 + sin(beat * 2) * 4) * k;
    a[HEAD].z -= sin(beat) * 8 * k;
    a[TAIL_1].x += 32 * k;
    for (const [s, arm, hand] of [
      [1, ARM_L, HAND_L],
      [-1, ARM_R, HAND_R],
    ] as const) {
      const p = beat + (s > 0 ? 0 : Math.PI);
      const lift = max(0, cos(p));
      a[arm].y += (-22 - sin(p) * 42) * s * k;
      a[arm].x += (-8 - lift * 46) * k;
      a[hand].x += (22 - lift * 10) * k;
      a[hand].y += sin(p) * 24 * s * k;
    }
  }

  /** Whoever sees nobody is not seen. */
  private cower(k: number, a: THREE.Vector3[]): void {
    const shiver = sin(this.time * 41) * 1.3;
    this.root.y -= 0.035 * k;
    a[BODY].z += shiver * k;
    a[CHEST].x += 7 * k;
    a[HEAD].x += (20 + shiver) * k;
    a[TAIL_1].y += 62 * k;
    a[TAIL_2].y += 48 * k;
    for (const [s, arm, hand] of [
      [1, ARM_L, HAND_L],
      [-1, ARM_R, HAND_R],
    ] as const) {
      a[arm].x -= (78 + shiver) * k;
      a[arm].y -= 38 * s * k;
      a[hand].x += 26 * k;
      a[hand].y -= 34 * s * k;
      a[hand].z += 30 * s * k;
    }
  }

  /** Rolled up beside the fire. Now and then one hand still digs. */
  private sleep(k: number, a: THREE.Vector3[]): void {
    const dream = max(0, noise3(this.time * 0.35, 3, 8) - 0.18) * 3.2 * k;
    this.root.y -= 0.062 * k;
    a[BODY].z += 7 * k;
    a[CHEST].x += 9 * k;
    a[CHEST].y += 20 * k;
    a[HEAD].x += 16 * k;
    a[HEAD].y += 26 * k;
    a[HEAD].z += 9 * k;
    a[TAIL_1].y += 58 * k;
    a[TAIL_2].y += 52 * k;
    a[ARM_L].y -= 26 * k;
    a[ARM_R].y += 34 * k;
    a[ARM_L].x += 6 * k;
    a[ARM_R].x += (6 - abs(sin(this.time * 7)) * 20 * dream) * k;
    a[ARM_R].y -= sin(this.time * 7) * 22 * dream;
    a[HAND_R].x += abs(sin(this.time * 7)) * 16 * dream;
    a[LEG_L].z += 22 * k;
    a[LEG_R].z -= 10 * k;
  }

  /** It cannot clap, but nearly. */
  private rejoice(k: number, a: THREE.Vector3[]): void {
    const { time: t } = this;
    this.root.y += abs(sin(t * 11)) * 0.075 * k;
    a[BODY].x -= 9 * k;
    a[HEAD].x -= 17 * k;
    a[HEAD].z += sin(t * 20) * 11 * k;
    a[ARM_L].x -= abs(sin(t * 11)) * 30 * k;
    a[ARM_R].x -= abs(sin(t * 11)) * 30 * k;
    a[HAND_L].x += abs(sin(t * 11)) * 40 * k;
    a[HAND_R].x += abs(sin(t * 11)) * 40 * k;
    a[TAIL_1].y += sin(t * 26) * 34 * k;
    a[TAIL_2].y += sin(t * 26 - 0.8) * 30 * k;
  }
}
