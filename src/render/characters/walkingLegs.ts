import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep } from '../../shared/math.ts';
import type { V3 } from '../../shared/rigs.ts';
import type { BoneChain } from './boneChain.ts';

const UP = new THREE.Vector3(0, 1, 0);
const m4 = new THREE.Matrix4();
const [ax, ay, az] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const [at, dir, bend, side, knee, end] = Array.from({ length: 6 }, () => new THREE.Vector3());
const q = new THREE.Quaternion();

/** Turn that carries the direction and the plane of a leg part. */
function plane(out: THREE.Quaternion, along: THREE.Vector3, normal: THREE.Vector3): THREE.Quaternion {
  ay.copy(along).normalize();
  az.copy(normal).addScaledVector(ay, -normal.dot(ay)).normalize();
  ax.crossVectors(ay, az);
  return out.setFromRotationMatrix(m4.makeBasis(ax, ay, az));
}

/** Normal of the upright plane in which a leg bends, and the direction its knee points to. */
function bendOf(along: THREE.Vector3, outwards: THREE.Vector3): void {
  bend.copy(UP).addScaledVector(along, -UP.dot(along));
  if (bend.lengthSq() < 1e-4) bend.copy(outwards);
  bend.normalize();
  side.crossVectors(bend, along);
}

export interface LegSpec {
  /** Number of its first bone. The second one follows. */
  bone: number;
  /** Where the foot stands at rest. */
  foot: V3;
  /** Legs of the same group step together. */
  group: 0 | 1;
}

export interface Walk {
  /** Place of the body in the world. */
  x: number;
  z: number;
  yaw: number;
  vx: number;
  vz: number;
}

interface Leg extends LegSpec {
  upper: number;
  lower: number;
  outwards: THREE.Vector3;
  restUpper: THREE.Quaternion;
  restLower: THREE.Quaternion;
  x: number;
  z: number;
  fromX: number;
  fromZ: number;
  step: number;
  /** Where it should be, and where it is shown, seen from the body. */
  goal: THREE.Vector3;
  shown: THREE.Vector3;
}

/** Legs with two parts that really stand on the ground. Each one lifts only when the body has moved on without it. */
export class WalkingLegs {
  readonly legs: Leg[];
  /** Counts the steps, for sounds and dust. */
  footfalls = 0;
  private readonly chain: BoneChain;
  private readonly scale: number;
  private readonly slack: number;
  private readonly high: number;
  private readonly quick: number;
  private time = Math.random() * 9;
  private fresh = true;

  /**
   * `scale` is the size of the drawn body, because the feet are planted in the world. `slack` is how far a foot may stay
   * behind, `high` how much it lifts, `quick` how many steps it can take in a second.
   */
  constructor(
    chain: BoneChain,
    specs: readonly LegSpec[],
    scale: number,
    slack: number,
    high: number,
    quick: number,
  ) {
    this.chain = chain;
    this.scale = scale;
    this.slack = slack;
    this.high = high;
    this.quick = quick;
    this.legs = specs.map((s) => {
      const hip = chain.restOf(s.bone);
      const joint = chain.restOf(s.bone + 1);
      const foot = new THREE.Vector3(...s.foot);
      const outwards = new THREE.Vector3(foot.x, 0, foot.z).normalize();
      bendOf(dir.copy(foot).sub(hip).normalize(), outwards);
      return {
        ...s,
        outwards,
        upper: hip.distanceTo(joint),
        lower: joint.distanceTo(foot),
        restUpper: plane(new THREE.Quaternion(), at.copy(joint).sub(hip), side).invert(),
        restLower: plane(new THREE.Quaternion(), at.copy(foot).sub(joint), side).invert(),
        x: 0,
        z: 0,
        fromX: 0,
        fromZ: 0,
        step: 1,
        goal: foot.clone(),
        shown: foot.clone(),
      };
    });
  }

  reset(): void {
    this.fresh = true;
  }

  /** Where every foot wants to be. `loose` feet belong to the body and not to the ground. */
  plant(w: Walk, spread: number, loose: boolean, size: number, dt: number): void {
    this.time += dt;
    const scale = this.scale * size;
    const run = smoothstep(0.2, 2.5, Math.hypot(w.vx, w.vz));
    const [sin, cos] = [Math.sin(w.yaw), Math.cos(w.yaw)];
    let lifted = 0;
    for (const l of this.legs) if (l.step < 1) lifted++;
    const most = Math.ceil(this.legs.length / 2);
    for (const l of this.legs) {
      const [hx, hz] = [l.foot[0] * spread, l.foot[2] * spread];
      const wantX = w.x + (cos * hx + sin * hz) * scale + w.vx * 0.1;
      const wantZ = w.z + (-sin * hx + cos * hz) * scale + w.vz * 0.1;
      if (this.fresh || loose) {
        l.x = wantX;
        l.z = wantZ;
        l.step = 1;
      } else {
        const off = Math.hypot(wantX - l.x, wantZ - l.z);
        const turn = Math.floor(this.time * this.quick * (0.6 + run)) % 2 === l.group;
        if (l.step >= 1 && ((off > this.slack && turn && lifted < most) || off > this.slack * 3.2)) {
          l.step = 0;
          l.fromX = l.x;
          l.fromZ = l.z;
          lifted++;
        }
        if (l.step < 1) {
          l.step = Math.min(1, l.step + (dt * this.quick) / lerp(1.1, 0.62, run));
          const k = smoothstep(0, 1, l.step);
          l.x = lerp(l.fromX, wantX, k);
          l.z = lerp(l.fromZ, wantZ, k);
          if (l.step >= 1) this.footfalls++;
        }
      }
      const [dx, dz] = [(l.x - w.x) / scale, (l.z - w.z) / scale];
      l.goal.set(
        cos * dx - sin * dz,
        l.foot[1] + Math.sin(l.step * Math.PI) * this.high,
        sin * dx + cos * dz,
      );
    }
  }

  /** Bends the legs so that the feet get where they should be. After the body has been solved. */
  solve(body: number, dt: number): void {
    const { chain } = this;
    const k = this.fresh ? 1 : damp(42, dt);
    this.fresh = false;
    const turn = chain.turnOf(body);
    for (const l of this.legs) {
      l.shown.lerp(l.goal, k);
      const hip = at
        .copy(chain.restOf(l.bone))
        .sub(chain.restOf(body))
        .applyQuaternion(turn)
        .add(chain.jointOf(body));
      dir.copy(l.shown).sub(hip);
      const d = clamp(dir.length(), Math.abs(l.upper - l.lower) + 0.02, (l.upper + l.lower) * 0.998);
      dir.normalize();
      bendOf(dir, l.outwards);
      const along = (d * d + l.upper ** 2 - l.lower ** 2) / (2 * d);
      knee
        .copy(hip)
        .addScaledVector(dir, along)
        .addScaledVector(bend, Math.sqrt(Math.max(0, l.upper ** 2 - along * along)));
      end.copy(hip).addScaledVector(dir, d);
      chain.write(l.bone, hip, plane(q, dir.copy(knee).sub(hip), side).multiply(l.restUpper));
      chain.write(l.bone + 1, knee, plane(q, dir.copy(end).sub(knee), side).multiply(l.restLower));
    }
  }
}
