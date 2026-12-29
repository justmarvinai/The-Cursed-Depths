import * as THREE from 'three';
import { hollowAt } from '../../content/hollows.ts';
import { CHEST, DOOR, LEVER } from '../../content/realm.ts';
import { HIDINGS, SLEEPER } from '../../content/sleepers.ts';
import { clamp, smoothstep } from '../../shared/math.ts';
import type { CoinKind } from '../../sim/core/events.ts';
import type { Realm } from '../../sim/realm/realm.ts';
import type { Sleeper } from '../../sim/realm/sleepers.ts';
import type { World } from '../../sim/world.ts';
import type { ModelLibrary } from '../models/library.ts';
import { castSimpleShadow } from '../models/shadowRange.ts';
import { groundHeight } from './ground.ts';
import { KEEPSAKE_MODEL } from './keepsakeModels.ts';
import type { WorldLights } from './lights.ts';

const RAD = Math.PI / 180;
/** Bars and gates sink this deep, so nothing of them remains to be seen. */
const DEEP = 3.15;
const MOST_COINS = 48;
/** Where the lid of a chest hangs, by size. */
const HINGE = { chest: { y: 0.44, z: -0.32 }, strongbox: { y: 0.44, z: -0.36 } } as const;
/** Height of the fire basket and of the crystal above its stone. */
export const FIRE_HEIGHT = 0.62;
export const HEART_HEIGHT = 1.38;

/** Where the wings of a door hang, how far they swing, and where its crystals and its light are. */
const WINGS = { x: 1.74, swing: 1.95 } as const;
export const SEALS = { y: 2.05, z: 0.62, gap: 0.62 } as const;
const SOCKET = { y: 3.2, z: 0.56 } as const;

interface Door {
  mesh: THREE.Mesh;
  /** 0 closed, 1 gone. */
  open: number;
}

/** Everything in the open world that can change: fires, lids, levers, doors, crystals and coins. */
export class RealmView {
  readonly group = new THREE.Group();
  private readonly library: ModelLibrary;
  private readonly material: THREE.Material;
  private readonly lights: WorldLights;
  private shown: Realm | null = null;
  private readonly parts = new THREE.Group();
  private embers: THREE.Mesh[] = [];
  private lids: THREE.Mesh[] = [];
  private treasures: THREE.Mesh[] = [];
  private arms: (THREE.Mesh | null)[] = [];
  private gates: Door[] = [];
  private wings: THREE.Mesh[] = [];
  /** The door that the hero has come through. */
  private behind: THREE.Mesh[] = [];
  /** One crystal for each strong enemy that is still alive, and the light of the keepsake. */
  private seals: THREE.Mesh[] = [];
  private sun: THREE.Mesh | null = null;
  private stones: THREE.Mesh[] = [];
  /** Graves and statues with somebody in them, and what is left of them. */
  /** Those who sleep in a hidden room, and in which one. */
  private guarded: (string | null)[] = [];
  private shells: { whole: THREE.Mesh; broken: THREE.Mesh | null }[] = [];
  private memories: THREE.Mesh[] = [];
  private hearts: (THREE.Mesh | null)[] = [];
  private bars: Door[][] = [];
  /** Gold, scraps and cores on the ground. */
  private readonly heaps: Readonly<Record<CoinKind, THREE.InstancedMesh>>;
  private readonly matrix = new THREE.Matrix4();
  private readonly turn = new THREE.Quaternion();
  private readonly at = new THREE.Vector3();
  private readonly size = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private time = 0;

  constructor(library: ModelLibrary, material: THREE.Material, lights: WorldLights) {
    this.library = library;
    this.material = material;
    this.lights = lights;
    const heap = (model: string): THREE.InstancedMesh => {
      const mesh = new THREE.InstancedMesh(library.get(model).geometry, material, MOST_COINS);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MOST_COINS * 3).fill(1), 3);
      mesh.frustumCulled = false;
      mesh.castShadow = mesh.receiveShadow = true;
      castSimpleShadow(mesh);
      mesh.count = 0;
      return mesh;
    };
    this.heaps = { gold: heap('coins'), scrap: heap('scrap'), core: heap('core') };
    this.group.add(this.parts, ...Object.values(this.heaps));
    this.group.name = 'realm';
  }

  private add(model: string, x: number, y: number, z: number, turn = 0, scale = 1): THREE.Mesh {
    const mesh = new THREE.Mesh(this.library.get(model).geometry, this.material);
    mesh.castShadow = mesh.receiveShadow = true;
    castSimpleShadow(mesh);
    mesh.position.set(x, y + groundHeight(x, z), z);
    mesh.rotation.set(0, turn * RAD, 0, 'YXZ');
    mesh.scale.setScalar(scale);
    this.parts.add(mesh);
    return mesh;
  }

  /** A new game or another world. What has been done before is simply there, without movement. */
  private place(realm: Realm): void {
    this.shown = realm;
    this.parts.clear();
    this.embers = realm.camps.map(({ spot }) => this.add('embers', spot.x, 0, spot.z));
    this.lids = [];
    this.treasures = [];
    for (const { spot } of realm.chests) {
      const kind = spot.rich ? 'strongbox' : 'chest';
      const turn = spot.turn ?? 0;
      const { y, z } = HINGE[kind];
      const [s, c] = [Math.sin(turn * RAD), Math.cos(turn * RAD)];
      this.lids.push(this.add(`${kind}Lid`, spot.x + s * z, y, spot.z + c * z, turn));
      this.treasures.push(this.add('treasure', spot.x, 0.06, spot.z, turn, spot.rich ? 1.12 : 1));
    }
    this.arms = realm.gates.map(({ spot: { lever } }) =>
      lever ? this.add('leverArm', lever[0], 0.42, lever[1], lever[2]) : null,
    );
    this.gates = realm.gates.map(({ spot, done }) => {
      return {
        mesh: this.add(spot.boss ? 'gate' : 'bars', spot.x, 0, spot.z, spot.turn),
        open: done ? 1 : 0,
      };
    });
    this.hang(realm);
    this.stones = realm.cracks.map(({ spot }) => this.add('rubble', spot.x, 0, spot.z, spot.turn));
    this.shells = realm.sleepers.map(({ spot: s }) => {
      const hiding = HIDINGS[s.model];
      return {
        whole: this.add(s.model, s.x, 0, s.z, s.turn, s.scale),
        broken: hiding?.leaves
          ? this.add(hiding.leaves, s.x, 0, s.z, s.turn, s.scale * (hiding.rest ?? 1))
          : null,
      };
    });
    const rooms = realm.hollows.map((h) => h.spot);
    this.guarded = realm.sleepers.map(({ spot: s }) => hollowAt(rooms, s.x, s.z)?.id ?? null);
    this.memories = realm.keepsakes.map(({ spot }) =>
      this.add(KEEPSAKE_MODEL[spot.id], spot.x, 0.34, spot.z, 12),
    );
    this.bars = realm.ambushes.map(({ spot }) =>
      spot.bars.map(([x, z, turn]) => ({ mesh: this.add('bars', x, 0, z, turn), open: 1 })),
    );
    this.hearts = realm.ambushes.map(({ spot }) =>
      spot.heart ? this.add('sealHeart', spot.x, HEART_HEIGHT, spot.z, 0, 1.5) : null,
    );
  }

  /** The door to the next level, and the one behind the hero. */
  private hang(realm: Realm): void {
    const { back } = realm.data;
    const pair = ({ x, z }: { x: number; z: number }): THREE.Mesh[] => [
      this.add('doorLeaf', x - WINGS.x, 0, z),
      this.add('doorLeaf', x + WINGS.x, 0, z, 180),
    ];
    this.behind = back ? pair(back) : [];
    this.wings = [];
    this.seals = [];
    this.sun = null;
    const { door, goals } = realm;
    if (!door) return;
    const { x, z } = door.spot;
    this.wings = pair(door.spot);
    for (let i = 0; i < goals.foes; i++) {
      const side = i - (goals.foes - 1) / 2;
      this.seals.push(this.add('sealGem', x + side * SEALS.gap, SEALS.y - Math.abs(side) * 0.1, z + SEALS.z));
    }
    this.sun = this.add('doorLight', x, SOCKET.y, z + SOCKET.z);
  }

  private swing({ door, goals, entrance }: Realm): void {
    if (this.behind.length > 0) {
      const wide = entrance.open * entrance.open * WINGS.swing;
      this.behind[0].rotation.y = wide;
      this.behind[1].rotation.y = Math.PI - wide;
    }
    if (!door) return;
    const open = door.done ? smoothstep(0.15, DOOR.opens, door.since) * WINGS.swing : 0;
    const [left, right] = this.wings;
    left.rotation.y = open;
    right.rotation.y = Math.PI - open;
    this.seals.forEach((gem, i) => {
      gem.visible = i >= goals.beaten;
      gem.rotation.z = Math.sin(this.time * 0.9 + i * 2) * 0.05;
    });
    if (this.sun) this.sun.visible = goals.keepsake !== false;
  }

  update(world: World, dt: number): void {
    const { realm } = world;
    this.group.visible = realm !== null;
    if (!realm) return;
    if (this.shown !== realm) this.place(realm);
    this.time += dt;

    realm.camps.forEach((c, i) => {
      this.embers[i].visible = c.done;
      this.lights.setFire(i, realm.camps.length, c.done);
    });
    realm.chests.forEach((c, i) => {
      const room = c.spot.hollow;
      this.lids[i].visible = !room || this.known(realm, room);
      const t = c.done ? clamp(c.since / CHEST.open, 0, 1) : 0;
      // Swings a little too far and settles.
      const swing =
        t < 1 ? Math.sin(t * Math.PI * 0.5) ** 0.7 * 1.08 : 1.08 - 0.08 * smoothstep(0.7, 1.1, c.since);
      this.lids[i].rotation.x = -1.95 * swing;
      this.treasures[i].visible = c.done && c.since < 1.3;
      if (this.treasures[i].visible)
        this.treasures[i].scale.setScalar(1 - smoothstep(0.75, 1.3, c.since) * 0.9);
    });
    realm.gates.forEach((g, i) => {
      const door = this.gates[i];
      const arm = this.arms[i];
      if (arm) arm.rotation.x = -0.62 + 1.24 * (g.done ? smoothstep(0, LEVER.time, g.since) : 0);
      const speed = g.spot.boss ? 0.42 : 1.1;
      this.move(door, g.done && g.since > (arm ? LEVER.time * 0.8 : 0) ? 1 : 0, speed, dt, g.since > 60);
    });
    this.swing(realm);
    realm.cracks.forEach((c, i) => {
      this.stones[i].visible = !c.done;
    });
    for (const h of realm.hollows) this.lights.setHollow(h.spot.id, h.phase === 'open');
    realm.sleepers.forEach((s, i) => {
      const room = this.guarded[i];
      const { whole, broken } = this.shells[i];
      if (!room || this.known(realm, room)) this.shake(s, this.shells[i]);
      else {
        whole.visible = false;
        if (broken) broken.visible = false;
      }
    });
    realm.keepsakes.forEach((k, i) => {
      // Still there while the player reads about it.
      this.memories[i].visible = !k.done || k.since < 0.05;
    });
    realm.ambushes.forEach((a, i) => {
      for (const door of this.bars[i]) this.move(door, a.active ? 0 : 1, a.active ? 6 : 1.4, dt, false);
      const heart = this.hearts[i];
      if (!heart) return;
      heart.visible = a.phase !== 'won';
      const wild = a.active ? 5 : 1;
      heart.rotation.y += dt * 0.5 * wild;
      heart.position.y =
        groundHeight(a.spot.x, a.spot.z) + HEART_HEIGHT + Math.sin(this.time * 1.4 * Math.sqrt(wild)) * 0.07;
    });
    this.showCoins(realm);
  }

  /** Has somebody found this hidden room? */
  private known(realm: Realm, id: string): boolean {
    return realm.hollows.some((h) => h.spot.id === id && h.phase === 'open');
  }

  /** Trembles more and more, until there is nothing left to tremble. */
  private shake(s: Sleeper, { whole, broken }: { whole: THREE.Mesh; broken: THREE.Mesh | null }): void {
    const open = s.phase === 'open';
    whole.visible = !open;
    if (broken) broken.visible = open;
    if (open) return;
    const { spot } = s;
    const k = s.phase === 'stirs' ? 0.25 + 0.75 * clamp(s.t / SLEEPER.warns, 0, 1) : 0;
    const flat = s.shell === 'earth';
    whole.position.x = spot.x + Math.sin(this.time * 61) * 0.03 * k;
    whole.position.z = spot.z + Math.sin(this.time * 53 + 1) * 0.03 * k;
    whole.position.y =
      groundHeight(spot.x, spot.z) + (flat ? Math.abs(Math.sin(this.time * 21)) * 0.09 * k : 0);
    whole.rotation.z = Math.sin(this.time * 47) * (flat ? 0.02 : 0.04) * k;
    whole.rotation.x = Math.sin(this.time * 41 + 2) * 0.03 * k;
  }

  private move(door: Door, goal: number, speed: number, dt: number, now: boolean): void {
    door.open = now ? goal : door.open + clamp(goal - door.open, -speed * dt, speed * dt);
    const { mesh } = door;
    mesh.visible = door.open < 1;
    // Heavy things start slowly and shake while they move.
    const t = door.open * door.open * (3 - 2 * door.open);
    const shake = door.open > 0 && door.open < 1 ? Math.sin(this.time * 58) * 0.018 : 0;
    mesh.position.y = groundHeight(mesh.position.x, mesh.position.z) - t * DEEP + shake;
  }

  private showCoins(realm: Realm): void {
    for (const mesh of Object.values(this.heaps)) mesh.count = 0;
    for (const c of realm.coins) {
      const mesh = this.heaps[c.kind];
      if (mesh.count >= MOST_COINS) continue;
      const jump = Math.max(0, Math.sin(clamp(c.t / 0.42, 0, 1) * Math.PI)) * 0.7;
      const core = c.kind === 'core';
      // A core is worth a detour, so it floats and turns.
      const up = core ? 0.24 + Math.sin(this.time * 2.6 + c.id) * 0.05 : 0;
      const s = core ? 1.15 : 0.85 + Math.min(0.6, c.amount / (c.kind === 'gold' ? 40 : 12));
      this.at.set(c.x, groundHeight(c.x, c.z) + jump + up, c.z);
      this.matrix.compose(
        this.at,
        this.turn.setFromAxisAngle(this.up, c.id * 2.4 + jump * 4 + (core ? this.time * 1.3 : 0)),
        this.size.setScalar(s),
      );
      mesh.setMatrixAt(mesh.count++, this.matrix);
    }
    for (const mesh of Object.values(this.heaps)) if (mesh.count > 0) mesh.instanceMatrix.needsUpdate = true;
  }
}
