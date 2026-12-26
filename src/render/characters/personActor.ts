import * as THREE from 'three';
import { angleDelta, clamp, damp, smoothstep } from '../../shared/math.ts';
import { noise3 } from '../../shared/noise.ts';
import type { Soul } from '../../sim/quests/quest.ts';
import { type GhostMaterial, ghostMaterial, soulMaterial } from '../fx/ghosts.ts';
import type { SculptMaterial } from '../materials/sculptMaterial.ts';
import type { ModelLibrary } from '../models/library.ts';
import { castSimpleShadow } from '../models/shadowRange.ts';
import { groundHeight } from '../scene/ground.ts';
import { HumanAnimator, type HumanInput } from './humanAnimator.ts';
import { MoleBody, type MoleMood } from './moleBody.ts';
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
  /** How strongly a soul shines, compared with the others. */
  shine = 1;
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

  constructor(
    library: ModelLibrary,
    body: PersonBody,
    material?: SculptMaterial,
    tool?: THREE.Mesh,
    tint = body === 'thief' ? GREEDY : NIGHT,
  ) {
    this.body = body;
    this.tool = tool ?? null;
    if (tool) {
      tool.matrixAutoUpdate = false;
      this.group.add(tool);
    }
    this.animator = new HumanAnimator(PERSON[body]);
    this.tint = tint;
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
    const bright = this.body === 'thief' ? 1.55 : this.shine;
    uPower.value = clamp(soul.seen, 0, 1) * bright * flicker * (1 + Math.min(1, gone) * 0.8);
    uColor.value.lerpColors(this.tint, HOME, Math.min(1, gone * 0.9));
    this.light.w = clamp(soul.seen, 0, 1);
  }
}

const VEIL = Object.assign(ghostMaterial(0), { depthWrite: true, colorWrite: false });

/** Where the lantern of its old cart hangs. */
const LANTERN = [0.3, 0.52, 0.36] as const;
/** Before it lies down it turns around three times, as moles do. */
const CIRCLES = { times: 3, lasts: 4.2 } as const;

/** A mole that has pulled one cart too many. */
export class MolePerson implements PersonActor {
  readonly group: THREE.Group;
  readonly light = new THREE.Vector4();
  private readonly body: MoleBody;
  private readonly lamp: THREE.Mesh;
  private readonly at = new Follower();
  private readonly shine = new THREE.Vector3();
  private yaw = 0;
  /** Seconds that it has been at the fire. */
  private rests = 0;
  private said = 0;

  constructor(library: ModelLibrary, material: SculptMaterial) {
    this.body = new MoleBody(library, material);
    this.group = this.body.group;
    this.lamp = new THREE.Mesh(library.get('lantern').geometry, material);
    this.lamp.castShadow = this.lamp.receiveShadow = true;
    castSimpleShadow(this.lamp);
    this.lamp.scale.setScalar(0.8);
    this.group.add(this.lamp);
  }

  begin({ soul }: PersonState): void {
    this.at.begin(soul);
    this.yaw = soul.facing;
    this.said = 0;
    // Whoever finds it here later finds it asleep.
    const asleep = soul.mood === 'sits';
    this.rests = asleep ? CIRCLES.lasts : 0;
    this.body.begin(asleep ? 'sleeps' : 'stands');
  }

  private mood({ mood, speed }: Soul): MoleMood {
    if (mood === 'sits') return this.rests < CIRCLES.lasts ? 'circles' : 'sleeps';
    if (mood === 'cowers') return 'cowers';
    if (mood === 'works') return 'digs';
    return speed > 0.4 ? 'walks' : 'stands';
  }

  update({ soul, said }: PersonState, dt: number): void {
    const { at, body, group } = this;
    at.update(soul, dt);
    if (soul.mood === 'sits') this.rests += dt;
    else this.rests = 0;
    this.yaw += angleDelta(this.yaw, soul.facing) * damp(8, dt);
    if (said < this.said && soul.mood !== 'cowers' && soul.mood !== 'sits') body.cheer();
    this.said = said;
    const turns = smoothstep(0, 1, Math.min(1, this.rests / CIRCLES.lasts)) * CIRCLES.times * Math.PI * 2;
    group.rotation.y = this.yaw + (soul.mood === 'sits' ? turns : 0);
    body.update(this.mood(soul), soul.speed, dt);
    // The size after the body has made itself small or tall
    group.scale.multiplyScalar(0.86);
    group.position.set(at.x, groundHeight(at.x, at.z), at.z);
    body.hang(this.lamp, ...LANTERN);
    this.shine.copy(this.lamp.position).multiplyScalar(0.86).applyEuler(group.rotation);
    this.light.set(at.x + this.shine.x, 0.1 + this.shine.y, at.z + this.shine.z, 1);
  }
}
