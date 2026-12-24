import * as THREE from 'three';
import type { VillagerId } from '../../content/map.ts';
import { COLLAPSE } from '../../content/village/rules.ts';
import { angleDelta, clamp, damp, smoothstep } from '../../shared/math.ts';
import { noise3 } from '../../shared/noise.ts';
import { type HumanProportions, KARIN, LENE, ODO } from '../../shared/rigs.ts';
import { Rng } from '../../shared/rng.ts';
import type { Prologue } from '../../sim/village/prologue.ts';
import type { World } from '../../sim/world.ts';
import { HumanSolver } from '../characters/humanSolver.ts';
import { makePose, mixPose, P, type Pose, type PoseValues } from '../characters/pose.ts';
import { createSkinned } from '../characters/skinnedModel.ts';
import { createSculptMaterial } from '../materials/sculptMaterial.ts';
import type { ModelLibrary } from '../models/library.ts';
import { castSimpleShadow } from '../models/shadowRange.ts';
import { groundHeight } from './ground.ts';

const RAD = Math.PI / 180;
const FAR = 26;
const GRAVITY = 12;

interface Character {
  body: HumanProportions;
  /** Nobody is there to talk to. */
  idle: PoseValues;
  /** What the body does while talking: a hand, a step, a nod. */
  talk: PoseValues;
  feet: readonly [number, number, number, number];
  /** How far the head may turn, in degrees. */
  neck: number;
}

const CAST: Record<VillagerId, Character> = {
  // Sits on a stump with his hands towards the fire.
  odo: {
    body: ODO,
    idle: {
      hipY: -0.42,
      hipZ: -0.02,
      chestPitch: 24,
      headPitch: 12,
      handA: -16,
      handR: 0.36,
      handH: 1.14,
      leftA: 16,
      leftR: 0.36,
      leftH: 1.12,
    },
    talk: { chestPitch: 14, headPitch: -12, handA: -46, handR: 0.44, handH: 1.28, leftA: 20, leftH: 1.06 },
    feet: [-0.17, 0.42, 0.19, 0.36],
    neck: 75,
  },
  // Holds her own hands, because there is nobody else to hold.
  karin: {
    body: KARIN,
    idle: {
      chestPitch: 9,
      headPitch: 20,
      handA: -7,
      handR: 0.235,
      handH: 1.02,
      leftA: 8,
      leftR: 0.225,
      leftH: 0.99,
    },
    talk: {
      chestPitch: 3,
      headPitch: -4,
      handA: -10,
      handR: 0.27,
      handH: 1.2,
      leftA: 6,
      leftR: 0.25,
      leftH: 1.17,
    },
    feet: [-0.09, 0.02, 0.1, -0.03],
    neck: 70,
  },
  // Listens at the boards.
  lene: {
    body: LENE,
    idle: {
      chestPitch: 6,
      headPitch: 4,
      headRoll: 9,
      handA: -120,
      handR: 0.13,
      handH: 0.6,
      leftA: 120,
      leftR: 0.13,
      leftH: 0.6,
    },
    talk: { chestPitch: -2, headPitch: -20, headRoll: -6, handA: -40, handR: 0.2, handH: 0.72 },
    feet: [-0.075, 0.01, 0.08, -0.02],
    neck: 80,
  },
};

/** Something heavy that comes down once. */
interface Fall {
  mesh: THREE.Mesh;
  at: number;
  x: number;
  y: number;
  z: number;
  spin: THREE.Vector3;
}

interface Board {
  mesh: THREE.Mesh;
  home: THREE.Vector3;
  turn: number;
  /** Flight after it has been knocked off. */
  v: THREE.Vector3;
  spin: THREE.Vector3;
  loose: boolean;
  /** Falls with this blow: 1 is the first. */
  blow: number;
}

/** Seconds between the blows from inside: three, then a rest. */
const KNOCK_RHYTHM = [1.05, 1.05, 3.6];

/** Height, tilt in degrees and side shift of the boards in front of the mine. */
const BOARDS: readonly (readonly [number, number, number, number])[] = [
  [0.34, 3, 0.02, 3],
  [0.74, -4, -0.06, 2],
  [1.12, 7, 0.05, 3],
  [1.46, -2, 0.03, 1],
  [1.86, 5, -0.04, 2],
  [2.24, -5, 0.04, 3],
  [2.62, 2, 0, 2],
  // Two across everything
  [1.42, 33, 0, 1],
  [1.4, -31, 0, 3],
];

class Villager {
  readonly mesh: THREE.SkinnedMesh;
  private readonly solver: HumanSolver;
  private readonly idle: Pose;
  private readonly talk: Pose;
  private readonly pose: Pose = makePose({});
  private readonly cast: Character;
  private readonly seed: number;
  /** Somebody they look at instead of the hero, for example a soul. */
  gaze: { x: number; z: number } | null = null;
  private look = 0;
  private turn = 0;
  private near = 0;
  private speaks = 0;

  constructor(library: ModelLibrary, material: THREE.Material, id: VillagerId, seed: number) {
    this.cast = CAST[id];
    this.seed = seed;
    this.solver = new HumanSolver(this.cast.body, 0.1);
    this.idle = makePose({ ...this.cast.idle, grip: 0 });
    this.talk = makePose(this.cast.talk, this.idle);
    this.mesh = createSkinned(library.get(id), material, this.solver.matrices);
    this.mesh.name = id;
  }

  place(x: number, z: number, turn: number): void {
    this.mesh.position.set(x, groundHeight(x, z), z);
    this.turn = turn * RAD;
    this.look = this.near = this.speaks = 0;
    this.gaze = null;
  }

  update(world: World, talking: boolean, sits: boolean, time: number, dt: number): void {
    const { mesh, pose, cast, seed } = this;
    const p = this.gaze ?? world.player;
    const dx = p.x - mesh.position.x;
    const dz = p.z - mesh.position.z;
    const close = this.gaze !== null || Math.hypot(dx, dz) < 4.2;
    const t = time + seed * 7;
    this.near += ((close ? 1 : 0) - this.near) * damp(2.2, dt);
    this.speaks += ((talking ? 1 : 0) - this.speaks) * damp(4, dt);
    // Whoever they have waited for gets all of their attention.
    if (this.gaze && !sits) this.turn += angleDelta(this.turn, Math.atan2(dx, dz)) * damp(1.3, dt);
    const away = angleDelta(this.turn, Math.atan2(dx, dz)) / RAD;
    // The body follows a listener a little, the head does the rest.
    const body = sits ? 0 : clamp(away, -65, 65) * this.near * 0.75;
    mesh.rotation.y = this.turn + body * RAD;
    const goal = close ? clamp(away - body, -cast.neck, cast.neck) : noise3(t * 0.13, seed, 1) * 34;
    this.look += (goal - this.look) * damp(close ? 3.4 : 1.1, dt);

    // While somebody speaks, the hands go up and down with the words.
    const word = this.speaks * (0.55 + 0.45 * noise3(t * 1.1, seed, 5));
    mixPose(pose, this.idle, this.talk, clamp(word, 0, 1));
    const breath = Math.sin(t * 1.5);
    pose[P.chestPitch] += breath * 1.1 + noise3(t * 0.27, seed, 9) * 2.4;
    pose[P.handH] += breath * 0.006 + this.speaks * noise3(t * 1.9, seed, 3) * 0.04;
    pose[P.leftH] += breath * 0.006 + this.speaks * noise3(t * 1.7, seed, 6) * 0.03;
    pose[P.hipX] += noise3(t * 0.2, seed, 2) * (sits ? 0.008 : 0.022);
    pose[P.handA] += noise3(t * 0.45, seed, 4) * 4;
    pose[P.leftA] += noise3(t * 0.45, seed, 14) * 4;
    pose[P.chestYaw] += this.look * (sits ? 0.42 : 0.24);
    pose[P.headYaw] += this.look * (sits ? 0.8 : 0.72);
    pose[P.headPitch] += this.speaks * noise3(t * 2.1, seed, 8) * 9 - this.near * 6;
    pose[P.headRoll] += noise3(t * 0.33, seed, 6) * 6;
    const { footR, footL } = this.solver;
    [footR.x, footR.z, footL.x, footL.z] = cast.feet;
    this.solver.solve(pose);
  }
}

/** The night in the village: people, the boards in front of the mine, and the end of the way back. */
export class VillageView {
  readonly group = new THREE.Group();
  /** Counts the blows that come from behind the boards, for the ears. */
  knocks = 0;
  private readonly people: Record<VillagerId, Villager>;
  private readonly boards: Board[] = [];
  private readonly falls: Fall[] = [];
  private readonly embers: THREE.Mesh;
  private shown: Prologue | null = null;
  private time = 0;
  private nextKnock = 2;
  private sinceKnock = 9;

  constructor(library: ModelLibrary, detail: THREE.Texture, material: THREE.Material) {
    const cloth = createSculptMaterial(detail, 0.25);
    this.people = {
      odo: new Villager(library, cloth, 'odo', 1),
      karin: new Villager(library, cloth, 'karin', 2),
      lene: new Villager(library, cloth, 'lene', 3),
    };
    for (const v of Object.values(this.people)) this.group.add(v.mesh);
    const add = (model: string): THREE.Mesh => {
      const mesh = new THREE.Mesh(library.get(model).geometry, material);
      mesh.castShadow = mesh.receiveShadow = true;
      castSimpleShadow(mesh);
      this.group.add(mesh);
      return mesh;
    };
    this.embers = add('embers');
    BOARDS.forEach(([y, turn, x, blow], i) => {
      const mesh = add(i === 4 || i === 7 ? 'plankMarked' : 'plank');
      this.boards.push({
        mesh,
        home: new THREE.Vector3(x, y, i > 6 ? 0.1 : (i % 2) * 0.05),
        turn: turn * RAD,
        v: new THREE.Vector3(),
        spin: new THREE.Vector3(),
        loose: false,
        blow,
      });
    });
    const rng = new Rng(33, 9);
    for (let i = 0; i < 15; i++) {
      const row = i < 6 ? 0 : i < 11 ? 1 : 2;
      const mesh = add(`rock${'ABC'[i % 3]}`);
      mesh.scale.setScalar(rng.range(1.25, 1.75) - row * 0.12);
      this.falls.push({
        mesh,
        at: COLLAPSE.stones + 0.05 + row * 0.3 + rng.range(0, 0.4),
        x: rng.range(-1.5, 1.5),
        y: 0.05 + row * 0.75 + rng.range(-0.1, 0.1),
        z: rng.range(-0.9, 0.5) * (1 - row * 0.2),
        spin: new THREE.Vector3(rng.range(-5, 5), rng.range(-3, 3), rng.range(-5, 5)),
      });
    }
    this.group.visible = false;
    this.group.name = 'village';
  }

  private place(story: Prologue): void {
    this.shown = story;
    const { data } = story;
    this.moved.odo = this.moved.karin = this.moved.lene = false;
    for (const v of data.villagers) this.people[v.id].place(v.x, v.z, v.turn);
    const [x, z] = data.fire;
    this.embers.position.set(x, groundHeight(x, z), z);
    for (const b of this.boards) {
      b.loose = false;
      b.mesh.position
        .set(data.boards.x, groundHeight(data.boards.x, data.boards.z), data.boards.z)
        .add(b.home);
      b.mesh.rotation.set(0, 0, b.turn);
    }
  }

  /** `eye` is where the camera looks in a scene, when the hero is somewhere else. */
  update(world: World, dt: number, eye: { x: number; z: number } | null = null): void {
    const story = world.prologue;
    this.group.visible = story !== null;
    if (!story) {
      this.shown = null;
      return;
    }
    if (this.shown !== story) this.place(story);
    this.time += dt;
    const p = eye ?? world.player;
    for (const v of story.data.villagers) {
      const who = this.people[v.id];
      who.mesh.visible = Math.hypot(v.x - p.x, v.z - p.z) < FAR || dt === 0;
      who.update(world, story.speaker?.id === v.id || this.moved[v.id], v.id === 'odo', this.time, dt);
    }
    this.knock(story, dt);
    this.moveBoards(story, dt);
    this.fall(story);
  }

  /** Somebody works on the other side. He stops for good when the boards are gone. */
  private knock(story: Prologue, dt: number): void {
    this.sinceKnock += dt;
    this.nextKnock -= dt;
    if (this.nextKnock > 0 || story.boards <= 0) return;
    this.nextKnock = KNOCK_RHYTHM[this.knocks % KNOCK_RHYTHM.length];
    this.sinceKnock = 0;
    this.knocks++;
  }

  /** Every blow shakes them and knocks some off. The last one takes the rest. */
  private moveBoards(story: Prologue, dt: number): void {
    const { boards } = story.data;
    const hits = 3 - story.boards;
    const shake = Math.exp(-story.struck * 9) * 0.05;
    const tremble = Math.exp(-this.sinceKnock * 11) * 0.016;
    for (const [i, b] of this.boards.entries()) {
      const { mesh } = b;
      if (!b.loose && b.blow <= hits) {
        b.loose = true;
        const side = (i % 2 === 0 ? 1 : -1) * (0.4 + (i % 3) * 0.35);
        // Into the mine, away from the blow. A few drop where they were.
        b.v.set(side, 1.6 + (i % 4) * 0.45, i % 3 === 0 ? 1.1 : -2.3 - (i % 2));
        b.spin.set(-3 - (i % 3), side * 1.6, side * 2.4);
      }
      if (!b.loose) {
        mesh.position.set(
          boards.x +
            b.home.x +
            Math.sin(story.struck * 70 + i) * shake +
            Math.sin(this.sinceKnock * 85 + i * 2) * tremble,
          groundHeight(boards.x, boards.z) + b.home.y,
          boards.z + b.home.z - shake * 0.8 + tremble * 1.5,
        );
        continue;
      }
      const floor = groundHeight(mesh.position.x, mesh.position.z) + 0.05 + (i % 4) * 0.022;
      if (mesh.position.y <= floor && b.v.y <= 0) {
        // Lies flat.
        mesh.rotation.x += (-Math.PI / 2 - mesh.rotation.x) * damp(16, dt);
        mesh.rotation.y += (0 - mesh.rotation.y) * damp(3, dt);
        mesh.position.y = floor;
        continue;
      }
      b.v.y -= 13 * dt;
      mesh.position.addScaledVector(b.v, dt);
      mesh.position.x = clamp(mesh.position.x, boards.x - 0.9, boards.x + 0.9);
      mesh.position.y = Math.max(floor, mesh.position.y);
      mesh.rotation.x = Math.max(-Math.PI / 2, mesh.rotation.x + b.spin.x * dt);
      mesh.rotation.y += b.spin.y * dt * 0.3;
      mesh.rotation.z += b.spin.z * dt * 0.3;
    }
  }

  /** Who looks where in the last scene. Whoever talks is moved by what they see. */
  watch(id: VillagerId, at: { x: number; z: number } | null, moved = false): void {
    this.people[id].gaze = at;
    this.moved[id] = moved;
  }

  private readonly moved: Record<VillagerId, boolean> = { odo: false, karin: false, lene: false };

  /** Pushed out from inside: the upper ones fly, the lower ones roll to the side. */
  private burst(f: Fall, x: number, z: number, t: number): void {
    const side = f.x < 0 ? -1 : 1;
    const vx = side * (1.5 + Math.abs(f.x) * 0.9) + f.spin.z * 0.12;
    const vz = 2.1 + f.y * 1.1 + f.spin.y * 0.25;
    const vy = 1.1 + f.y * 0.9;
    const air = (vy + Math.sqrt(vy * vy + 2 * GRAVITY * Math.max(0, f.y))) / GRAVITY;
    const flown = Math.min(t, air);
    // On the ground they roll until they are tired.
    const rolled = Math.max(0, 1 - Math.exp(-Math.max(0, t - air) * 2.6)) * 0.34;
    const mx = x + f.x + vx * (flown + rolled);
    const mz = z + f.z + vz * (flown + rolled);
    const up = Math.max(0, f.y + vy * flown - 0.5 * GRAVITY * flown * flown);
    f.mesh.position.set(mx, groundHeight(mx, mz) + up, mz);
    const turned = flown + rolled * 1.4;
    f.mesh.rotation.set(f.x + vz * turned * 1.7, f.z * 3, -vx * turned * 1.5);
  }

  private fall(story: Prologue): void {
    const { x, z } = story.data.boards;
    for (const f of this.falls) {
      if (story.freed >= 0) {
        f.mesh.visible = true;
        this.burst(f, x, z, story.freed);
        continue;
      }
      const t = story.inside - f.at;
      f.mesh.visible = t > 0;
      if (t <= 0) continue;
      const down = smoothstep(0, 1, Math.min(1, t / 0.34) ** 2);
      const y = groundHeight(x + f.x, z + f.z) + f.y + (1 - down) * 5.2;
      f.mesh.position.set(x + f.x, y, z + f.z);
      const left = 1 - Math.min(1, t / 0.4);
      f.mesh.rotation.set(
        f.x + f.spin.x * left * 0.4,
        f.z * 3 + f.spin.y * left * 0.4,
        f.spin.z * left * 0.4,
      );
    }
  }
}
