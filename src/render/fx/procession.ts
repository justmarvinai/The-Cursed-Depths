import * as THREE from 'three';
import { NINE, type Walk } from '../../content/village/finale.ts';
import { clamp, damp, lerpAngle, smoothstep } from '../../shared/math.ts';
import { HumanAnimator, type HumanInput } from '../characters/humanAnimator.ts';
import type { HumanStyle } from '../characters/humanStyles.ts';
import { placeRoot } from '../characters/placement.ts';
import { P } from '../characters/pose.ts';
import { createSkinned } from '../characters/skinnedModel.ts';
import { SOUL_STYLE, SOUL_WITH_LAMP, SOUL_WITH_PICK } from '../characters/soulStyles.ts';
import type { ModelLibrary } from '../models/library.ts';
import { groundHeight } from '../scene/ground.ts';
import { type GhostMaterial, ghostMaterial } from './ghosts.ts';

const RAD = Math.PI / 180;
/** Seconds in which somebody gets up from the ground. */
const RISING = 2.4;
/** Seconds in which they appear, and in which they are gone. */
const COMES = 1.1;
const GOES = 1.5;
/** The sun takes its time. */
const MELTS = 3.4;
/** Metres in which they slow down before they stand. */
const SLOWS = 1.1;
const NIGHT = new THREE.Color(0x6fa2ff);
const DAY = new THREE.Color(0xffb765);
/** The light at the end of the pole, in metres along it. */
const LAMP = new THREE.Vector3(0, 1.22, 0.16);

const STYLE: Record<'lamp' | 'pickaxe' | 'bucket' | 'none', HumanStyle> = {
  lamp: SOUL_WITH_LAMP,
  pickaxe: SOUL_WITH_PICK,
  bucket: SOUL_STYLE,
  none: SOUL_STYLE,
};

interface Soul {
  body: THREE.SkinnedMesh;
  tool: THREE.Mesh | null;
  material: GhostMaterial;
  animator: HumanAnimator;
  input: HumanInput;
  root: THREE.Matrix4;
  walk: Walk | null;
  length: number;
}

/** Length of a way in metres. */
const measure = (path: Walk['path']): number =>
  path.slice(1).reduce((n, [x, z], i) => n + Math.hypot(x - path[i][0], z - path[i][1]), 0);

/** The nine miners on their way home, made of light. */
export class Procession {
  readonly group = new THREE.Group();
  /** Where they are and how much of them can be seen, for sparks around them. */
  readonly at = NINE.map(() => new THREE.Vector4(0, -50, 0, 0));
  /** The lamp of the one who walks in front. Its last number is how brightly it shines. */
  readonly lamp = new THREE.Vector4(0, -50, 0, 0);
  private readonly souls: Soul[];
  private readonly veil = Object.assign(ghostMaterial(0), { depthWrite: true, colorWrite: false });
  private readonly spot = new THREE.Vector3();
  private readonly point = { x: 0, z: 0, dx: 0, dz: 1 };

  constructor(library: ModelLibrary) {
    this.group.name = 'procession';
    this.souls = NINE.map(({ who, scale, carries }) => {
      const material = ghostMaterial(NIGHT, 0.24);
      const style = { ...STYLE[carries ?? 'none'], scale };
      const animator = new HumanAnimator(style);
      const body = createSkinned(
        library.get(who === 'father' ? 'tombLamplighter' : 'miner'),
        material,
        animator.solver.matrices,
      );
      const tool = carries
        ? new THREE.Mesh(library.get(carries === 'lamp' ? 'tombPole' : carries).geometry, material)
        : null;
      const parts = tool ? [body, tool] : [body];
      for (const m of parts) {
        m.castShadow = m.receiveShadow = m.matrixAutoUpdate = m.frustumCulled = m.visible = false;
        m.renderOrder = 6;
        this.group.add(m);
        // First only the depth: what lies behind something else does not shine through it.
        const solid = m.clone();
        solid.material = this.veil;
        solid.renderOrder = 5.5;
        solid.matrixAutoUpdate = false;
        solid.visible = true;
        m.add(solid);
      }
      return {
        body,
        tool,
        material,
        animator,
        root: new THREE.Matrix4(),
        walk: null,
        length: 0,
        input: {
          x: 0,
          z: 0,
          yaw: 0,
          vx: 0,
          vz: 0,
          clip: null,
          phase: 0,
          key: '',
          fade: 0.5,
          tremble: 0,
          striding: false,
        },
      };
    });
  }

  hide(): void {
    this.lamp.set(0, -50, 0, 0);
    for (const [i, s] of this.souls.entries()) {
      s.walk = null;
      s.body.visible = false;
      if (s.tool) s.tool.visible = false;
      this.at[i].set(0, -50, 0, 0);
    }
  }

  /** A point on a way, and where the way leads from there. */
  private along({ path }: Walk, far: number): void {
    const { point } = this;
    for (let i = 1; i < path.length; i++) {
      const [ax, az] = path[i - 1];
      const dx = path[i][0] - ax;
      const dz = path[i][1] - az;
      const long = Math.hypot(dx, dz) || 1;
      if (far > long && i < path.length - 1) {
        far -= long;
        continue;
      }
      const s = Math.min(1, far / long);
      point.x = ax + dx * s;
      point.z = az + dz * s;
      point.dx = dx / long;
      point.dz = dz / long;
      return;
    }
  }

  /** Metres that somebody has walked. They slow down before they stand. */
  private walked(walk: Walk, length: number, t: number): number {
    const far = Math.max(0, t - walk.from - (walk.waits ?? 0)) * walk.pace;
    const slow = Math.max(0, length - SLOWS);
    if (far <= slow) return far;
    return slow + (length - slow) * (1 - Math.exp(-(far - slow) / Math.max(0.01, length - slow)));
  }

  /** `t` is the time in this part of the end, `dawn` goes from night to morning. */
  update(walks: readonly Walk[], t: number, dawn: number, dt: number): void {
    this.lamp.set(0, -50, 0, 0);
    for (const [i, s] of this.souls.entries()) {
      const walk = walks.find((w) => w.who === i && t >= w.from && t < w.to) ?? null;
      const { animator, input: n } = s;
      s.body.visible = walk !== null;
      if (s.tool) s.tool.visible = walk !== null;
      if (!walk) {
        s.walk = null;
        this.at[i].set(0, -50, 0, 0);
        continue;
      }
      const fresh = s.walk !== walk;
      if (fresh) {
        s.walk = walk;
        s.length = measure(walk.path);
        animator.reset();
      }
      const { point } = this;
      const far = this.walked(walk, s.length, t);
      this.along(walk, far);
      const { x, z } = point;
      n.vx = fresh || dt <= 0 ? 0 : (x - n.x) / dt;
      n.vz = fresh || dt <= 0 ? 0 : (z - n.z) / dt;
      n.x = x;
      n.z = z;
      const here = walk.turn !== undefined && far > s.length - 0.35;
      const goal = here ? (walk.turn ?? 0) * RAD : Math.atan2(point.dx, point.dz);
      n.yaw = fresh ? goal : lerpAngle(n.yaw, goal, damp(here ? 2.2 : 4.5, dt));
      const age = t - walk.from;
      const rising = walk.rises && age < RISING;
      n.clip = rising ? 'spawn' : null;
      n.key = rising ? 'rise' : 'walk';
      n.phase = clamp(age / RISING, 0, 1);
      animator.update(n, dt);
      const pose = animator.current;
      const left = walk.to - t;
      const gone = 1 - smoothstep(0, walk.sun ? MELTS : GOES, left);
      placeRoot(
        s.root,
        x,
        z,
        n.yaw + pose[P.spin] * RAD,
        NINE[i].scale,
        // Light has no weight. In the sun they rise.
        pose[P.lift] + 0.05 + (walk.sun ? gone * gone * 1.5 : 0),
        pose[P.tip],
        pose[P.tilt],
      );
      s.body.matrix.copy(s.root);
      if (s.tool) {
        s.tool.matrix.multiplyMatrices(s.root, animator.solver.weapon);
        if (NINE[i].carries === 'bucket') this.hang(s.tool.matrix, n.yaw, NINE[i].scale);
        if (NINE[i].carries === 'lamp') this.shine(s.tool.matrix, 1 - gone);
        s.tool.matrixWorldNeedsUpdate = true;
      }
      s.body.matrixWorldNeedsUpdate = true;
      const seen = smoothstep(0, walk.rises ? RISING * 0.7 : COMES, age) * (1 - gone);
      const { uPower, uColor } = s.material.uniforms;
      uPower.value = seen * (1.5 + dawn * 0.5);
      uColor.value.lerpColors(NIGHT, DAY, Math.min(1, dawn * 2.2));
      this.at[i].set(x, groundHeight(x, z) + (walk.sun ? gone * 1.6 : 0), z, seen);
    }
  }

  /** A bucket hangs straight down from the hand. */
  private hang(m: THREE.Matrix4, yaw: number, scale: number): void {
    this.spot.setFromMatrixPosition(m);
    m.makeRotationY(yaw)
      .scale(new THREE.Vector3(scale, scale, scale))
      .setPosition(this.spot.x, this.spot.y - 0.46 * scale, this.spot.z);
  }

  private shine(m: THREE.Matrix4, power: number): void {
    this.spot.copy(LAMP).applyMatrix4(m);
    this.lamp.set(this.spot.x, this.spot.y, this.spot.z, power);
  }
}
