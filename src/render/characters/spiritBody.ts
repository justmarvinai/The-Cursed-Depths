import * as THREE from 'three';
import { damp, lerp, smoothstep } from '../../shared/math.ts';
import { noise3 } from '../../shared/noise.ts';
import { RIGS } from '../../shared/rigs.ts';
import type { ModelLibrary } from '../models/library.ts';
import { drawSimplyInCrowds } from '../models/shadowRange.ts';
import { BoneChain } from './boneChain.ts';
import type { EnemyLook } from './enemyLook.ts';
import { placeRoot } from './placement.ts';
import { createSkinned } from './skinnedModel.ts';

const [ROOT, CHEST, HEAD, ARM_R, FORE_R, HAND_R, ARM_L, FORE_L, HAND_L, TAIL] = [
  0, 1, 2, 3, 4, 5, 6, 7, 8, 9,
];
const PARENTS = [-1, 0, 1, 1, 3, 4, 1, 6, 7, 0];

/** Angles in degrees. Positive pitch bends towards the hero, `out` lifts an arm to the side, `swing` to the front. */
export interface SpiritPose {
  /** Metres above the floor. */
  up: number;
  pitch: number;
  roll: number;
  twist: number;
  chest: number;
  head: number;
  tilt: number;
  /** Right arm: to the side, to the front, elbow, wrist. Then the left one. */
  outR: number;
  swingR: number;
  bendR: number;
  handR: number;
  outL: number;
  swingL: number;
  bendL: number;
  handL: number;
  tail: number;
}
export const SPIRIT_CALM: SpiritPose = {
  up: 0.35,
  pitch: 2,
  roll: 0,
  twist: 0,
  chest: -3,
  head: -16,
  tilt: 0,
  outR: 18,
  swingR: 14,
  bendR: 26,
  handR: 10,
  outL: 18,
  swingL: 14,
  bendL: 26,
  handL: 10,
  tail: 10,
};
const KEYS = Object.keys(SPIRIT_CALM) as (keyof SpiritPose)[];

/** The same on both sides. */
export const both = (out: number, swing: number, bend: number, hand: number): Partial<SpiritPose> => ({
  outR: out,
  swingR: swing,
  bendR: bend,
  handR: hand,
  outL: out,
  swingL: swing,
  bendL: bend,
  handL: hand,
});

const tipPoint = new THREE.Vector3();

/** The thing below the crown. It has no legs, and its hands never hang still. */
export class SpiritBody {
  readonly mesh: THREE.SkinnedMesh;
  readonly goal: SpiritPose = { ...SPIRIT_CALM };
  /** Tips of its claws, its breast and its face, in the world. */
  readonly claws = [new THREE.Vector3(), new THREE.Vector3()] as const;
  readonly wrists = [new THREE.Vector3(), new THREE.Vector3()] as const;
  readonly heart = new THREE.Vector3();
  readonly face = new THREE.Vector3();
  size = 1;
  private readonly chain: BoneChain;
  private readonly now: SpiritPose = { ...SPIRIT_CALM };
  private time = Math.random() * 9;
  private jolt = 0;
  private fresh = true;

  constructor(library: ModelLibrary, look: EnemyLook) {
    this.chain = new BoneChain(RIGS.tombSpirit, PARENTS);
    this.mesh = createSkinned(library.get('tombSpirit'), look.material, this.chain.matrices);
    this.mesh.matrixAutoUpdate = false;
    drawSimplyInCrowds(this.mesh, () => look.simple);
  }

  reset(): void {
    this.fresh = true;
    this.jolt = 0;
  }

  hit(power: number): void {
    this.jolt = Math.min(1.4, this.jolt + power);
  }

  /** Back to hanging in the air. Everything else is laid on top of it. */
  calm(): void {
    Object.assign(this.goal, SPIRIT_CALM);
    const { goal: g, time: t } = this;
    const breath = Math.sin(t * 1.15);
    g.up += breath * 0.1;
    g.chest += breath * 3;
    g.roll = Math.sin(t * 0.7) * 3;
    g.tilt = noise3(t * 0.4, 2, 5) * 22;
    g.outR += Math.sin(t * 0.9) * 6;
    g.outL += Math.sin(t * 0.9 + 1.4) * 6;
    // Fingers of somebody who plays with strings
    g.bendR += Math.sin(t * 1.9) * 8;
    g.bendL += Math.sin(t * 1.7 + 2) * 8;
    g.handR += Math.sin(t * 2.6) * 14;
    g.handL += Math.sin(t * 2.3 + 1) * 14;
    g.tail += Math.sin(t * 1.4) * 9;
  }

  set(part: Partial<SpiritPose>, share = 1): void {
    const { goal } = this;
    for (const k of KEYS) {
      const to = part[k];
      if (to !== undefined) goal[k] = lerp(goal[k], to, share);
    }
  }

  shiver(power: number): void {
    this.goal.roll += Math.sin(this.time * 43) * power * 0.6;
    this.goal.twist += Math.sin(this.time * 51 + 1) * power;
    this.goal.chest += Math.sin(this.time * 37 + 2) * power * 0.5;
  }

  /** `quick` is how fast it follows what it wants to do. */
  update(x: number, z: number, yaw: number, speed: number, quick: number, dt: number): void {
    this.time += dt;
    const { now, goal, chain } = this;
    this.jolt = Math.max(0, this.jolt - dt * 4);
    const run = smoothstep(0.5, 5, speed);
    goal.pitch += run * 16 - this.jolt * 14;
    goal.head -= run * 10 + this.jolt * 16;
    goal.tail += run * 26;
    const k = this.fresh ? 1 : damp(quick, dt);
    this.fresh = false;
    // The shorter way around
    now.twist += Math.round((goal.twist - now.twist) / 360) * 360;
    for (const key of KEYS) now[key] += (goal[key] - now[key]) * k;
    const a = chain.angles;
    a[ROOT].set(now.pitch, now.twist, now.roll);
    a[CHEST].set(now.chest, now.twist * 0.4, -now.roll * 0.5);
    a[HEAD].set(now.head, 0, now.tilt);
    a[ARM_R].set(-now.swingR, 0, -now.outR);
    a[FORE_R].set(-now.bendR, 0, 0);
    a[HAND_R].set(-now.handR, 0, 0);
    a[ARM_L].set(-now.swingL, 0, now.outL);
    a[FORE_L].set(-now.bendL, 0, 0);
    a[HAND_L].set(-now.handL, 0, 0);
    a[TAIL].set(now.tail, 0, Math.sin(this.time * 1.3) * 7);
    chain.ease(1);
    chain.solve(tipPoint.set(0, 0, 0));
    placeRoot(this.mesh.matrix, x, z, yaw, this.size, now.up / this.size, 0, 0);
    this.mesh.matrixWorldNeedsUpdate = true;
    const place = (out: THREE.Vector3, bone: number, dx: number, dy: number, dz: number): void => {
      out
        .set(dx, dy, dz)
        .applyQuaternion(chain.turnOf(bone))
        .add(chain.jointOf(bone))
        .applyMatrix4(this.mesh.matrix);
    };
    place(this.claws[0], HAND_R, -0.06, -0.55, 0.22);
    place(this.claws[1], HAND_L, 0.06, -0.55, 0.22);
    place(this.wrists[0], HAND_R, 0, 0, 0);
    place(this.wrists[1], HAND_L, 0, 0, 0);
    place(this.heart, CHEST, 0, 0.1, 0.2);
    place(this.face, HEAD, 0, 0.2, 0.3);
  }
}
