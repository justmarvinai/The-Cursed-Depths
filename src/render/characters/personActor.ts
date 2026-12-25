import * as THREE from 'three';
import { angleDelta, clamp, damp } from '../../shared/math.ts';
import { noise3 } from '../../shared/noise.ts';
import type { Soul } from '../../sim/quests/quest.ts';
import { type GhostMaterial, ghostMaterial, soulMaterial } from '../fx/ghosts.ts';
import type { SculptMaterial } from '../materials/sculptMaterial.ts';
import type { ModelLibrary } from '../models/library.ts';
import { castSimpleShadow } from '../models/shadowRange.ts';
import { groundHeight } from '../scene/ground.ts';
import { HumanAnimator, type HumanInput } from './humanAnimator.ts';
import { PERSON, PERSON_MODEL, type PersonBody } from './personStyles.ts';
import { placeRoot } from './placement.ts';
import { P } from './pose.ts';
import { createSkinned } from './skinnedModel.ts';

const RAD = Math.PI / 180;
const NIGHT = new THREE.Color(0x6fa2ff);
/** The thief has always liked what shines. */
const GREEDY = new THREE.Color(0xffdc8c);
const HOME = new THREE.Color(0xffb765);
/** Seconds of one round of gestures. */
const SPEECH = 4;

/** Who is shown, and what for. */
export interface PersonState {
  soul: Soul;
  /** Seconds since they have begun to go home, or -1. */
  home: number;
  /** Seconds since they have said something. */
  said: number;
}

export interface PersonActor {
  readonly group: THREE.Group;
  /** Where their light is, and how bright. */
  readonly light: THREE.Vector4;
  /** Somebody else from now on. */
  begin(state: PersonState): void;
  update(state: PersonState, dt: number): void;
}

/** Follows somebody who only moves sixty times in a second. */
class Follower {
  x = 0;
  z = 0;
  begin(soul: Soul): void {
    this.x = soul.x;
    this.z = soul.z;
  }
  update(soul: Soul, dt: number): void {
    if (Math.hypot(soul.x - this.x, soul.z - this.z) > 2) this.begin(soul);
    const k = damp(28, dt);
    this.x += (soul.x - this.x) * k;
    this.z += (soul.z - this.z) * k;
  }
}

const CLIP: Readonly<Record<Soul['mood'], string | null>> = {
  stands: null,
  walks: null,
  cowers: 'cower',
  sits: 'sit',
  stunned: 'daze',
  works: 'forge',
};

/** Somebody made of light, or of flesh and blood if a material is given. */
export class HumanPerson implements PersonActor {
  readonly group = new THREE.Group();
  readonly light = new THREE.Vector4();
  readonly animator: HumanAnimator;
  /** Share of the present blow of a hammer that is over. */
  beat = 0;
  private readonly tool: THREE.Mesh | null;
  private readonly body: PersonBody;
  private readonly mesh: THREE.SkinnedMesh;
  private readonly ghost: GhostMaterial | null;
  private readonly at = new Follower();
  private readonly root = new THREE.Matrix4();
  private readonly tint: THREE.Color;
  private readonly input: HumanInput = {
    ...{ x: 0, z: 0, yaw: 0, vx: 0, vz: 0, clip: null, phase: 0, key: '', fade: 0.35, tremble: 0 },
    striding: false,
  };
  private time = Math.random() * 9;

  constructor(library: ModelLibrary, body: PersonBody, material?: SculptMaterial, tool?: THREE.Mesh) {
    this.body = body;
    this.tool = tool ?? null;
    if (tool) {
      tool.matrixAutoUpdate = false;
      this.group.add(tool);
    }
    this.animator = new HumanAnimator(PERSON[body]);
    this.tint = body === 'thief' ? GREEDY : NIGHT;
    this.ghost = material ? null : soulMaterial(this.tint);
    this.mesh = createSkinned(
      library.get(PERSON_MODEL[body]),
      material ?? (this.ghost as GhostMaterial),
      this.animator.solver.matrices,
    );
    const { mesh } = this;
    mesh.matrixAutoUpdate = false;
    if (!material) {
      mesh.castShadow = mesh.receiveShadow = false;
      mesh.renderOrder = 6;
      // First only the depth: what lies behind something else does not shine through it.
      const solid = mesh.clone();
      solid.material = VEIL;
      solid.renderOrder = 5.5;
      mesh.add(solid);
    }
    this.group.add(mesh);
    this.group.name = `person-${body}`;
  }

  begin({ soul }: PersonState): void {
    this.at.begin(soul);
    this.animator.reset();
  }

  update({ soul, home, said }: PersonState, dt: number): void {
    this.time += dt;
    const { at, input: n, animator } = this;
    at.update(soul, dt);
    n.x = at.x;
    n.z = at.z;
    n.yaw = soul.facing;
    n.vx = Math.sin(soul.facing) * soul.speed;
    n.vz = Math.cos(soul.facing) * soul.speed;
    const calm = soul.mood === 'stands' || soul.mood === 'sits';
    const talks = calm && home < 0 && said < SPEECH;
    n.clip = CLIP[soul.mood];
    if (talks) n.clip = soul.mood === 'sits' ? (this.body === 'runa' ? 'tells' : 'sit') : 'speak';
    n.phase = talks ? said : soul.mood === 'works' ? this.beat : 0;
    n.key = n.clip ?? 'walk';
    n.tremble = soul.mood === 'cowers' ? 0.6 : soul.mood === 'stunned' ? 1 : 0;
    n.fade = soul.mood === 'stunned' ? 0.08 : 0.35;
    animator.update(n, dt);
    const pose = animator.current;
    const { scale } = animator.style;
    const gone = home >= 0 ? home : 0;
    const float = this.ghost ? 0.05 + Math.sin(this.time * 1.7) * 0.02 + gone * gone * 0.16 : 0;
    placeRoot(
      this.root,
      at.x,
      at.z,
      n.yaw + pose[P.spin] * RAD,
      scale,
      pose[P.lift] + float,
      pose[P.tip],
      pose[P.tilt],
    );
    this.mesh.matrix.copy(this.root);
    this.mesh.matrixWorldNeedsUpdate = true;
    if (this.tool) {
      this.tool.matrix.multiplyMatrices(this.root, animator.solver.weapon);
      this.tool.matrixWorldNeedsUpdate = true;
    }
    this.light.set(at.x, groundHeight(at.x, at.z) + 1.1 * scale + float, at.z, 0);
    if (!this.ghost) return;
    const { uPower, uColor } = this.ghost.uniforms;
    const flicker = 0.9 + noise3(this.time * 2.2, 5, 1) * 0.22;
    // Everybody has to see him run.
    const bright = this.body === 'thief' ? 1.55 : 1;
    uPower.value = clamp(soul.seen, 0, 1) * bright * flicker * (1 + Math.min(1, gone) * 0.8);
    uColor.value.lerpColors(this.tint, HOME, Math.min(1, gone * 0.9));
    this.light.w = clamp(soul.seen, 0, 1);
  }
}

const VEIL = Object.assign(ghostMaterial(0), { depthWrite: true, colorWrite: false });

/** A mole that has pulled one cart too many. */
export class MolePerson implements PersonActor {
  readonly group = new THREE.Group();
  readonly light = new THREE.Vector4();
  private readonly body: THREE.Mesh;
  private readonly head: THREE.Mesh;
  private readonly at = new Follower();
  private yaw = 0;
  private step = 0;
  private low = 0;
  private time = 0;

  constructor(library: ModelLibrary, material: SculptMaterial) {
    const make = (name: string): THREE.Mesh => {
      const mesh = new THREE.Mesh(library.get(name).geometry, material);
      mesh.castShadow = mesh.receiveShadow = true;
      castSimpleShadow(mesh);
      return mesh;
    };
    this.body = make('mole');
    this.head = make('moleHead');
    this.head.position.set(0, 0.4, 0.47);
    this.head.rotation.order = 'YXZ';
    this.body.rotation.order = 'YXZ';
    this.body.add(this.head);
    // The lantern of the cart still hangs on its collar.
    const lamp = make('lantern');
    lamp.position.set(0.3, 0.52, 0.36);
    lamp.scale.setScalar(0.8);
    this.body.add(lamp);
    this.group.add(this.body);
    this.group.name = 'person-mole';
  }

  begin({ soul }: PersonState): void {
    this.at.begin(soul);
    this.yaw = soul.facing;
  }

  update({ soul, said }: PersonState, dt: number): void {
    this.time += dt;
    const { at, body, head, time: t } = this;
    at.update(soul, dt);
    this.yaw += angleDelta(this.yaw, soul.facing) * damp(8, dt);
    this.step += soul.speed * dt * 4.6;
    const run = Math.min(1, soul.speed / 3);
    const hop = Math.abs(Math.sin(this.step)) * run;
    this.low += ((soul.mood === 'cowers' ? 1 : 0) - this.low) * damp(9, dt);
    const { low } = this;
    const size = 0.86;
    const breath = Math.sin(t * (2 + low * 7));
    body.position.set(at.x, groundHeight(at.x, at.z) + hop * 0.09 - low * 0.08, at.z);
    body.rotation.set(Math.sin(this.step * 2) * 0.05 * run, this.yaw, Math.sin(this.step) * 0.09 * run);
    body.scale.set(
      size * (1 + breath * 0.014 + low * 0.08),
      size * (1 - low * 0.26),
      size * (1 - low * 0.08),
    );
    const sniff = Math.max(0, noise3(t * 0.5, 21, 0)) * 1.8;
    const happy = said < 2 ? 1 - said / 2 : 0;
    head.rotation.set(
      0.1 - sniff * 0.3 + low * 0.5 + Math.sin(t * 17) * sniff * 0.04 - happy * 0.3,
      noise3(t * 0.4, 31, 0) * 0.8 * (1 - low) + Math.sin(t * 20) * happy * 0.18,
      Math.sin(t * 20 + 1) * happy * 0.2,
    );
    const [s, c] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    this.light.set(at.x + c * 0.3 + s * 0.4, 0.55, at.z - s * 0.3 + c * 0.4, 1);
  }
}
