import * as THREE from 'three';
import { ANCIENT } from '../../content/ancientRoot.ts';
import { angleDelta, clamp, damp, dirX, dirZ, lerp, smoothstep } from '../../shared/math.ts';
import { ANCIENT_TREE, RIGS } from '../../shared/rigs.ts';
import { AncientRoot } from '../../sim/entities/ancientRoot.ts';
import type { Enemy } from '../../sim/entities/enemy.ts';
import { createSculptMaterial, type SculptMaterial } from '../materials/sculptMaterial.ts';
import type { ModelLibrary } from '../models/library.ts';
import { type EnemyActor, EnemyLook } from './enemyLook.ts';
import { smoothTime } from './placement.ts';
import { RootArm } from './rootArm.ts';
import { createSkinned } from './skinnedModel.ts';

const RAD = Math.PI / 180;
const BONES = RIGS.jungleAncient.bones;
const REST = BONES.map((b) => new THREE.Vector3(...b.at));
const [TRUNK, JAW, ANTLER_L, ANTLER_R, HEART] = [0, 1, 2, 3, 4];
const { shutters: SHUTTERS, petals: PETALS } = ANCIENT_TREE;
const SHUTTER = HEART + 1;
const PETAL = SHUTTER + SHUTTERS;
/** Metres that the sweeping arm is long, from the middle of the trunk to the middle of its knot. */
const ARM = ANCIENT.sweep.reach - 0.7;

/** Angles in degrees. Positive pitch bends towards the hero. */
interface Pose {
  /** Metres the trunk pushes itself up. */
  up: number;
  pitch: number;
  roll: number;
  /** Turn against the direction it looks in. */
  twist: number;
  jaw: number;
  /** Its antlers: raised, and spread to the sides. */
  raise: number;
  spread: number;
  /** Bark around the heart: 0 is closed, 1 lies flat. */
  bark: number;
  /** Petals: 0 is a bud, 1 is wide open, more bends them back. */
  bloom: number;
}
const CALM: Pose = { up: 0, pitch: 2, roll: 0, twist: 0, jaw: 3, raise: 0, spread: 0, bark: 0.4, bloom: 0 };
const KEYS = Object.keys(CALM) as (keyof Pose)[];

const m4 = new THREE.Matrix4();
const q = new THREE.Quaternion();
const q2 = new THREE.Quaternion();
const euler = new THREE.Euler();
const v = new THREE.Vector3();
const scale = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const way = Array.from({ length: 6 }, () => new THREE.Vector3());

/** The fourth boss above its stump, and the long arm that wipes around. Its other roots are bodies of their own. */
export class AncientActor implements EnemyActor {
  readonly group = new THREE.Group();
  readonly look: EnemyLook;
  readonly heart = new THREE.Vector3();
  readonly mouth = new THREE.Vector3();
  /** Strength of the light around its heart. */
  glow = 0;
  /** 0 to 1: how far the long arm has come out. */
  reach = 0;
  readonly arm: RootArm;
  private readonly body: THREE.SkinnedMesh;
  private readonly wood: SculptMaterial;
  private readonly matrices = new Float32Array(BONES.length * 16);
  private readonly trunk = new THREE.Matrix4();
  private readonly pose: Pose = { ...CALM };
  private readonly goal: Pose = { ...CALM };
  private yaw = 0;
  /** How far the blossom has turned. */
  private spin = 0;
  private beat = 0;
  private jolt = 0;
  private time = 0;
  private fresh = true;

  constructor(library: ModelLibrary, detail: THREE.Texture) {
    this.look = new EnemyLook(detail);
    this.body = createSkinned(library.get('jungleAncient'), this.look.material, this.matrices);
    this.body.matrixAutoUpdate = false;
    this.wood = createSculptMaterial(detail, 1.15);
    this.wood.u.uTint.value.setRGB(1.12, 1.1, 1.06);
    this.arm = new RootArm(library, this.wood);
    this.group.add(this.body, this.arm.mesh);
  }

  get material(): SculptMaterial {
    return this.look.material;
  }

  begin(e: Enemy): void {
    this.look.begin(e);
    this.look.material.u.uTint.value.setRGB(1.12, 1.1, 1.06);
    this.fresh = true;
    this.jolt = this.glow = this.reach = this.spin = 0;
    this.yaw = e.facing;
  }

  hit(_angle: number, _yaw: number, power: number): void {
    this.look.hit();
    this.jolt = Math.min(1, this.jolt + power * 0.02);
  }

  private set(part: Partial<Pose>, share = 1): void {
    const { goal } = this;
    for (const k of KEYS) {
      const to = part[k];
      if (to !== undefined) goal[k] = lerp(goal[k], to, share);
    }
  }

  private shiver(power: number): void {
    this.goal.roll += Math.sin(this.time * 41) * power * 0.5;
    this.goal.twist += Math.sin(this.time * 47 + 1) * power;
  }

  /** What the tree wants to do right now. Returns how fast it gets there. */
  private direct(e: Enemy, root: AncientRoot | null, t: number): number {
    Object.assign(this.goal, CALM);
    const { goal } = this;
    const phase = root?.phase ?? 0;
    goal.pitch += Math.sin(this.time * 0.9) * 1.1;
    goal.roll = Math.sin(this.time * 0.63) * 1.4;
    goal.raise = Math.sin(this.time * 0.9 - 0.7) * 2.5;
    if (phase > 1) this.set({ bark: 1, bloom: 0.92 + Math.sin(this.time * 1.3) * 0.05 });
    if (root?.closed) goal.bark = 0;
    switch (e.state) {
      case 'idle':
        // Nobody would notice that this tree is not only a tree.
        this.set({ pitch: 7, roll: 0, jaw: 0, raise: -9, spread: 0, bark: 0 });
        return 3;
      case 'alert': {
        const wakes = smoothstep(0.3, 1.5, t);
        this.set({ pitch: 7, jaw: 0, raise: -9, bark: 0 }, 1 - wakes);
        if (t > 0.3 && t < 1.7) this.shiver(1.6);
        this.roar(smoothstep(1.9, 2.4, t) * (1 - smoothstep(3.4, 3.9, t)));
        return 7;
      }
      case 'stagger':
        // Its heart lies open, and it hangs over the edge of its own stump.
        this.set({ pitch: 13, roll: Math.sin(this.time * 2.1) * 3, jaw: 22, raise: -17, spread: 8, bark: 1 });
        return 6;
      case 'dead': {
        const over = smoothstep(1.2, 3.4, t);
        this.roar(1 - smoothstep(0.9, 1.5, t));
        if (t < 2.6) this.shiver(3.2 * (1 - over));
        this.set(
          { pitch: 15, roll: 5, up: -0.35, jaw: 30, raise: -34, spread: 18, bark: 1, bloom: 1.5 },
          over,
        );
        return 8;
      }
    }
    if (e.attack && (e.state === 'windup' || e.state === 'attack' || e.state === 'recover'))
      this.act(e.attack.kind, e.attackPhase(t), root);
    return e.state === 'attack' ? 22 : 9;
  }

  private roar(share: number): void {
    this.set({ up: 0.16, pitch: -13, jaw: 40, raise: 20, spread: 14, bark: 0.75 }, share);
    if (share > 0.4) this.shiver(2.2);
  }

  private act(kind: string, p: number, root: AncientRoot | null): void {
    const { goal } = this;
    /** Gathers strength until it strikes, and the blow itself. */
    const wind = smoothstep(0, 0.75, p) * (1 - smoothstep(0.95, 1.12, p));
    const blow = smoothstep(0.95, 1.15, p) * (1 - smoothstep(1.9, 2.7, p));
    switch (kind) {
      case 'rootLines':
        this.set({ pitch: -9, raise: 14, jaw: 10 }, wind);
        this.set({ pitch: 13, raise: -10, spread: 10, jaw: 26 }, blow);
        break;
      case 'rootRings':
        this.set({ up: 0.24, raise: 22, spread: -6, jaw: 6 }, wind);
        this.set({ up: -0.14, raise: -16, spread: 14, jaw: 20 }, blow);
        if (p > 1 && p < 2) this.shiver(1.6);
        break;
      case 'rootSweep': {
        // It winds itself up against the direction of the arm and follows with its whole body.
        const s = root?.arm.dir ?? 1;
        this.set({ twist: -s * 26, roll: s * 5, raise: 8, jaw: 8 }, wind);
        this.set({ twist: s * 18, roll: -s * 6, pitch: 6, jaw: 24 }, blow);
        break;
      }
      case 'rootFall': {
        const s = root?.clubs[1]?.busy ? 1 : -1;
        this.set({ pitch: -8, roll: s * 6, raise: 16, jaw: 6 }, wind);
        this.set({ pitch: 11, roll: -s * 4, raise: -12, jaw: 18 }, blow);
        break;
      }
      case 'grasp':
        this.set({ pitch: 8, raise: -14, spread: -14 }, wind);
        this.set({ pitch: -4, raise: 12, spread: 6 }, blow);
        break;
      case 'rootWalls':
        this.set({ up: -0.2, pitch: 7, raise: -20, spread: -10, bark: 0 }, Math.max(wind, blow));
        if (p > 1 && p < 1.9) this.shiver(1.8);
        break;
      case 'glob': {
        const throws = Math.max(0, Math.sin(clamp(p - 1, 0, 1) * Math.PI * ANCIENT.spit.count));
        this.set({ pitch: -12, jaw: 14, raise: 8 }, wind);
        this.set({ pitch: 2 + throws * 9, jaw: 40, raise: -6 }, blow);
        break;
      }
      case 'petals':
        this.set({ up: 0.12, bloom: 0.4, raise: -14, spread: 10 }, wind);
        this.set({ up: 0.2, bloom: 1.12, raise: -20, spread: 16, pitch: 0, jaw: 16 }, blow);
        break;
      case 'sow':
        this.set({ up: -0.16, bloom: 0.3 }, wind);
        this.set({ up: 0.3, bloom: 1.3, raise: 12 }, blow);
        break;
      case 'mire':
        this.set({ up: -0.24, pitch: 14, raise: -24, jaw: 12 }, wind);
        this.set({ up: 0.16, pitch: -10, raise: 18, jaw: 36 }, blow);
        break;
      case 'roar':
        this.set({ up: -0.2, pitch: 12, raise: -20 }, wind);
        this.roar(smoothstep(0.9, 1.1, p) * (1 - smoothstep(1.9, 2.7, p)));
        goal.bloom = Math.max(goal.bloom, smoothstep(1, 1.5, p) * (root && root.phase > 1 ? 1.2 : 0));
        break;
    }
  }

  update(e: Enemy, alpha: number, dt: number): void {
    this.time += dt;
    const t = smoothTime(e, alpha);
    const root = e instanceof AncientRoot ? e : null;
    const speed = this.direct(e, root, t);
    const { pose, goal } = this;
    const k = this.fresh ? 1 : damp(speed, dt);
    for (const key of KEYS) pose[key] += (goal[key] - pose[key]) * k;
    const facing = e.pfacing + angleDelta(e.pfacing, e.facing) * alpha;
    this.yaw += angleDelta(this.yaw, facing) * (this.fresh ? 1 : damp(7, dt));
    this.jolt = Math.max(0, this.jolt - dt * 4);
    const turning = e.attack?.kind === 'petals' && e.state === 'attack' ? 2.3 : 0.12;
    this.spin += dt * turning * smoothstep(0.3, 0.8, pose.bloom);
    // It beats faster the worse things get for it.
    const hurry = e.state === 'stagger' ? 9 : 3.4 + (root?.phase ?? 0) * 1.3;
    this.beat = (this.beat + dt * hurry * 0.32) % 1;
    this.fresh = false;
    this.solve(e.x, e.z);
    this.show(e, root, t, alpha, dt);
  }

  private show(e: Enemy, root: AncientRoot | null, t: number, alpha: number, dt: number): void {
    this.look.update(e, t, dt);
    const { u } = this.look.material;
    // The whole tree does not glow before a blow. The part that will strike does.
    u.uCharge.value *= 0.16;
    const pulse = this.throb();
    const asleep = e.state === 'idle' ? 0.12 : e.state === 'alert' ? smoothstep(0.6, 1.8, t) : 1;
    const open = this.pose.bark;
    if (e.state === 'dead') u.uGlow.value = Math.max(0, 1.7 - t * 0.55) * (0.7 + pulse * 0.5);
    else u.uGlow.value = asleep * (0.75 + pulse * 0.5 + (e.state === 'stagger' ? 0.5 : 0));
    u.uDissolve.value = e.state === 'dead' ? smoothstep(2.9, 4.4, t) : 0;
    this.body.castShadow = this.look.solid;
    this.glow =
      e.state === 'dead'
        ? Math.max(0, 46 - t * 13)
        : asleep * (5 + open * 13 + pulse * 7 + (e.state === 'stagger' ? 16 : 0));
    this.swing(e, root, t, alpha, dt);
  }

  /** Two beats and a pause. */
  private throb(): number {
    const b = this.beat;
    return Math.exp(-((b - 0.12) ** 2) * 260) + Math.exp(-((b - 0.36) ** 2) * 260) * 0.7;
  }

  /** The long arm: it comes out before it wipes, and goes back into the trunk afterwards. */
  private swing(e: Enemy, root: AncientRoot | null, t: number, alpha: number, dt: number): void {
    const busy = e.attack?.kind === 'rootSweep' && root;
    const p = busy ? e.attackPhase(t) : 9;
    const goal = p < 1 ? smoothstep(0.05, 0.8, p) : busy && root.arm.out ? 1 : 0;
    this.reach += (goal - this.reach) * (p < 1 ? 1 : damp(goal ? 20 : 5, dt));
    const { arm } = this;
    arm.mesh.visible = this.reach > 0.02 && e.state !== 'dead';
    if (!arm.mesh.visible || !root) return;
    const angle = root.arm.pangle + angleDelta(root.arm.pangle, root.arm.angle) * alpha;
    const back = p < 1 ? smoothstep(0.55, 0.98, p) * 0.16 : 0;
    // Its end is a little late, like the end of a whip.
    const late = p >= 1 && root.arm.out ? 0.045 : p < 1 ? -0.03 : 0;
    const lift = p < 1 ? smoothstep(0.6, 0.95, p) * 0.55 : 0;
    for (let i = 0; i < way.length; i++) {
      const u = 1 - i / (way.length - 1);
      const a = angle - root.arm.dir * (back * (0.4 + u * 0.6) + late * u * u);
      const r = 0.2 + u * (ARM - 0.2);
      way[i].set(
        root.x + dirX(a) * r,
        lerp(0.95, 0.42, smoothstep(0.1, 0.5, u)) +
          lift * u +
          Math.sin(u * 9 + this.time * 3) * 0.05 * u +
          (p < 1 ? Math.sin(u * 7 - this.time * 6) * 0.14 * (1 - this.reach) : 0),
        root.z + dirZ(a) * r,
      );
    }
    RootArm.lay(way, (1 - this.reach) * (ARM - 1.6), arm.joints);
    arm.show();
    const { u } = this.wood;
    u.uCharge.value = p < 1 ? 0.2 + smoothstep(0.2, 1, p) * 1.1 : root.arm.out ? 0.85 : 0;
    u.uFlash.value = this.look.material.u.uFlash.value;
  }

  private bone(i: number, turn: THREE.Quaternion, size: number, drop = 0): void {
    v.copy(REST[i]).sub(REST[TRUNK]);
    v.y += drop;
    m4.compose(v, turn, scale.setScalar(size)).premultiply(this.trunk);
    this.write(i, m4);
  }

  private write(i: number, m: THREE.Matrix4): void {
    const r = REST[i];
    const e = m.elements;
    const o = i * 16;
    for (let c = 0; c < 12; c++) this.matrices[o + c] = e[c];
    for (let c = 0; c < 3; c++)
      this.matrices[o + 12 + c] = e[12 + c] - (e[c] * r.x + e[4 + c] * r.y + e[8 + c] * r.z);
    this.matrices[o + 15] = 1;
  }

  /** A turn around the hinge of something that stands in a circle around the heart. */
  private hinge(angle: number, degrees: number, spin = 0): THREE.Quaternion {
    q.setFromAxisAngle(UP, angle + spin);
    q2.setFromEuler(euler.set(degrees * RAD, 0, 0));
    q.multiply(q2);
    return q.multiply(q2.setFromAxisAngle(UP, -angle));
  }

  private solve(x: number, z: number): void {
    const p = this.pose;
    const shake = Math.sin(this.time * 60) * this.jolt;
    const { trunk } = this;
    q.setFromEuler(
      euler.set((p.pitch + shake * 1.6) * RAD, this.yaw + p.twist * RAD, (p.roll + shake) * RAD, 'YXZ'),
    );
    trunk.compose(v.set(x, REST[TRUNK].y + p.up, z), q, scale.setScalar(1));
    this.write(TRUNK, trunk);
    this.bone(JAW, q.setFromEuler(euler.set(p.jaw * RAD, 0, 0, 'YXZ')), 1);
    const sway = Math.sin(this.time * 1.7) * 1.5 + shake * 4;
    for (const [i, s] of [
      [ANTLER_L, 1],
      [ANTLER_R, -1],
    ] as const)
      this.bone(
        i,
        q.setFromEuler(
          euler.set(-p.raise * 0.35 * RAD, s * p.spread * RAD, s * (p.raise + sway) * RAD, 'YXZ'),
        ),
        1,
      );
    const throb = 1 + this.throb() * 0.12;
    this.bone(HEART, q.identity(), throb * (0.9 + smoothstep(0, 0.6, p.bark) * 0.12));
    for (let i = 0; i < SHUTTERS; i++) {
      const a = (i / SHUTTERS) * Math.PI * 2;
      const own = Math.sin(i * 2.7) * 7 * p.bark + Math.sin(this.time * 1.4 + i) * 2 * p.bark;
      this.bone(SHUTTER + i, this.hinge(a, p.bark * 112 + own), 1);
    }
    const size = lerp(0.3, 1, smoothstep(0.1, 0.8, p.bloom));
    for (let i = 0; i < PETALS; i++) {
      const a = (i / PETALS) * Math.PI * 2;
      const wave = Math.sin(this.time * 2.1 + i * 1.7) * 4 * p.bloom;
      const at = PETAL + i;
      const turn = this.hinge(a, lerp(-74, 6, p.bloom) + wave + (i % 2) * 5, this.spin);
      // The whole ring turns, so the hinge moves as well.
      const r = ANCIENT_TREE.petalOut;
      v.set(Math.sin(a + this.spin) * r, ANCIENT_TREE.petalHigh - REST[TRUNK].y, Math.cos(a + this.spin) * r);
      m4.compose(v, turn, scale.setScalar(size)).premultiply(trunk);
      this.write(at, m4);
    }
    this.heart.set(0, ANCIENT_TREE.heart[1] - REST[TRUNK].y, 0).applyMatrix4(trunk);
    this.mouth.set(0, 0.35, 1.9).applyMatrix4(trunk);
  }
}
