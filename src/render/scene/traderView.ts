import * as THREE from 'three';
import { angleDelta, damp } from '../../shared/math.ts';
import { noise3 } from '../../shared/noise.ts';
import { TRADER as BODY } from '../../shared/rigs.ts';
import type { World } from '../../sim/world.ts';
import { HumanSolver } from '../characters/humanSolver.ts';
import { makePose, mixPose, P, type Pose } from '../characters/pose.ts';
import { createSkinned } from '../characters/skinnedModel.ts';
import { createSculptMaterial, type SculptMaterial } from '../materials/sculptMaterial.ts';
import type { ModelLibrary } from '../models/library.ts';
import { castSimpleShadow } from '../models/shadowRange.ts';
import { groundHeight } from './ground.ts';
import type { WorldLights } from './lights.ts';

const RAD = Math.PI / 180;
/** Everything around him stands in relation to the middle of his spot. */
const CART = [-0.73, -0.3] as const;
const MOLE = [1.12, -0.34] as const;
const MAN = [0.24, 0.52] as const;
/** Where his lantern hangs on the cart. */
const LAMP = [0.5, 1.44, 0.48] as const;
const FAR = 22;

const WAITING = makePose({
  hipY: -0.03,
  chestPitch: 20,
  headPitch: -8,
  handA: -14,
  handR: 0.3,
  handH: 0.98,
  leftA: 14,
  leftR: 0.3,
  leftH: 0.95,
  grip: 0,
  footRX: -0.12,
  footLX: 0.12,
});
/** One arm wide open: look at all this. */
const OFFERING = makePose(
  {
    chestPitch: 12,
    chestRoll: 5,
    headPitch: -12,
    handA: -74,
    handR: 0.52,
    handH: 1.12,
    leftA: 24,
    leftR: 0.26,
    leftH: 1.12,
  },
  WAITING,
);
/** Counting coins close to his nose. */
const COUNTING = makePose(
  { chestPitch: 26, headPitch: 12, handA: -8, handR: 0.27, handH: 1.2, leftA: 10, leftR: 0.27, leftH: 1.17 },
  WAITING,
);

/** The hooded trader, his cart, and the mole that pulls it. */
export class TraderView {
  readonly group = new THREE.Group();
  private readonly man: THREE.SkinnedMesh;
  private readonly solver = new HumanSolver(BODY, 0.1);
  private readonly pose: Pose = makePose({});
  private readonly mole: THREE.Mesh;
  private readonly head: THREE.Mesh;
  private readonly material: SculptMaterial;
  private readonly lights: WorldLights;
  private readonly lamp = new THREE.Vector3();
  private spot = '';
  private time = 0;
  private offer = 0;
  private count = 0;
  private look = 0;
  private near = false;

  constructor(library: ModelLibrary, detail: THREE.Texture, lights: WorldLights) {
    this.lights = lights;
    this.material = createSculptMaterial(detail, 0.25);
    const add = (name: string, x: number, z: number, turn: number): THREE.Mesh => {
      const mesh = new THREE.Mesh(library.get(name).geometry, this.material);
      mesh.castShadow = mesh.receiveShadow = true;
      castSimpleShadow(mesh);
      mesh.position.set(x, 0, z);
      mesh.rotation.y = turn;
      this.group.add(mesh);
      return mesh;
    };
    add('traderCart', CART[0], CART[1], 0);
    this.mole = add('mole', MOLE[0], MOLE[1], Math.PI / 2);
    this.head = add('moleHead', 0, 0.4, 0);
    this.head.position.set(0, 0.4, 0.47);
    this.head.rotation.order = 'YXZ';
    this.mole.add(this.head);
    this.man = createSkinned(library.get('trader'), this.material, this.solver.matrices);
    this.man.position.set(MAN[0], 0, MAN[1]);
    this.group.add(this.man);
    this.group.visible = false;
    this.group.name = 'trader';
  }

  /** Somebody wants to see the goods. */
  greet(): void {
    this.offer = 2.6;
  }

  /** Something changed hands. */
  deal(): void {
    this.offer = 0;
    this.count = 1.8;
  }

  /** Another world: the lamps have been handed out again. */
  reset(): void {
    this.spot = '';
  }

  update(world: World, dt: number): void {
    const trader = world.realm?.trader;
    const p = world.player;
    if (!trader) {
      this.group.visible = false;
      return;
    }
    const { spot } = trader;
    if (this.spot !== `${spot.id}/${trader.visit}`) {
      this.spot = `${spot.id}/${trader.visit}`;
      this.group.position.set(spot.x, groundHeight(spot.x, spot.z), spot.z);
      this.group.rotation.y = spot.turn * RAD;
      this.group.updateMatrixWorld();
      this.lamp.set(CART[0] + LAMP[0], LAMP[1], CART[1] + LAMP[2]).applyMatrix4(this.group.matrixWorld);
      this.lights.setTrader(this.lamp.x, this.lamp.y + 0.1, this.lamp.z + 0.25);
    }
    const dx = p.x - (spot.x + MAN[0]);
    const dz = p.z - (spot.z + MAN[1]);
    const d = Math.hypot(dx, dz);
    this.group.visible = d < FAR;
    if (!this.group.visible) return;
    this.time += dt;
    const t = this.time;

    // He sees customers early and turns to them.
    const near = d < 5.5 && p.state !== 'dead';
    if (near && !this.near) this.greet();
    this.near = near;
    this.offer = Math.max(0, this.offer - dt);
    this.count = Math.max(0, this.count - dt);
    const wave = Math.min(1, this.offer * 1.6) * Math.min(1, (2.6 - this.offer) * 3.2);
    const coins = Math.min(1, this.count * 3) * Math.min(1, (1.8 - this.count) * 5);
    const goal = near ? angleDelta(this.group.rotation.y, Math.atan2(dx, dz)) : noise3(t * 0.16, 3, 1) * 1.2;
    this.look += (Math.max(-1.1, Math.min(1.1, goal)) - this.look) * damp(near ? 4 : 1.2, dt);

    const { pose } = this;
    mixPose(pose, WAITING, OFFERING, wave * (1 - coins));
    mixPose(pose, pose, COUNTING, coins);
    const breath = Math.sin(t * 1.7);
    pose[P.chestPitch] += breath * 1.4 + noise3(t * 0.3, 9, 0) * 3;
    pose[P.handH] += breath * 0.008 + coins * Math.abs(Math.sin(t * 9)) * 0.02;
    pose[P.leftH] += breath * 0.008;
    pose[P.hipX] += noise3(t * 0.22, 1, 5) * 0.03;
    pose[P.handA] += noise3(t * 0.5, 4, 0) * 5;
    pose[P.leftA] += noise3(t * 0.5, 14, 0) * 5;
    pose[P.chestYaw] += (this.look / RAD) * 0.3;
    pose[P.headYaw] += (this.look / RAD) * 0.6;
    pose[P.headRoll] += noise3(t * 0.4, 6, 2) * 9;
    const { footR, footL } = this.solver;
    footR.x = pose[P.footRX];
    footL.x = pose[P.footLX];
    this.solver.solve(pose);

    // The mole breathes, sniffs, and now and then shakes its head so that the bells ring.
    this.mole.scale.set(1 + breath * 0.012, 1 + Math.sin(t * 1.3) * 0.014, 1);
    const sniff = Math.max(0, noise3(t * 0.35, 21, 0)) * 2.2;
    const shake = Math.max(0, noise3(t * 0.21, 41, 0) - 0.38) * 4;
    this.head.rotation.set(
      0.12 - sniff * 0.3 + Math.sin(t * 17) * sniff * 0.04,
      noise3(t * 0.3, 31, 0) * 0.7 + Math.sin(t * 22) * shake * 0.25,
      Math.sin(t * 22 + 1) * shake * 0.2,
    );
  }
}
