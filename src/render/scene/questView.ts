import * as THREE from 'three';
import { HOLD, WAGER } from '../../content/quests/rules.ts';
import type { SoulBody, Tale } from '../../content/quests/types.ts';
import { clamp } from '../../shared/math.ts';
import type { SimEvent } from '../../sim/core/events.ts';
import type { Errands } from '../../sim/quests/errands.ts';
import { LampsQuest, PartsQuest, PickaxeQuest, SearchQuest } from '../../sim/quests/finds.ts';
import { MelodyQuest, WagerQuest } from '../../sim/quests/games.ts';
import type { Quest } from '../../sim/quests/quest.ts';
import { HoldQuest } from '../../sim/quests/walks.ts';
import type { Realm } from '../../sim/realm/realm.ts';
import type { World } from '../../sim/world.ts';
import { HumanEnemyActor } from '../characters/humanEnemy.ts';
import { HumanPerson, MolePerson, type PersonActor } from '../characters/personActor.ts';
import { CIRCLE, Circles } from '../fx/circles.ts';
import { createSculptMaterial, type SculptMaterial } from '../materials/sculptMaterial.ts';
import type { ModelLibrary } from '../models/library.ts';
import { castSimpleShadow } from '../models/shadowRange.ts';
import { groundHeight } from './ground.ts';
import { besideRuna, type WorldLights } from './lights.ts';

const RAD = Math.PI / 180;
/** Nobody is drawn further away than this. */
const FAR = 23;
const SOUL = 0x3f6fd0;
const FIND = 0x7aa0e8;
const GOLD = 0xc98a2c;
const WARM = 0xd88a3a;
/** One colour for each of the four voices. None of them means danger. */
export const VOICES = [0x3f7bff, 0x2fd08a, 0xffb03a, 0xe26ad8] as const;
/** Where the flame of a lamp is, in front of its post. */
export const WICK = { y: 1.04, z: 0.27 } as const;

/** Somebody or something that belongs to one tale. */
interface Shown {
  quest: Quest;
  tale: Tale;
  actor: PersonActor | null;
  things: THREE.Mesh[];
  said: number;
}

/** What the picture has to know about an enemy that carries something. */
export type Carrier = (id: number) => unknown;

/** Souls that ask for help, whatever they have lost, and gems in the rock. */
/** What lies on the ground has to be seen from far above. */
const LARGER = new THREE.Vector3(1.3, 1.3, 1.3);

export class QuestView {
  readonly group = new THREE.Group();
  readonly circles = new Circles();
  /** The light of the soul that is closest. The last number is how bright it is. */
  readonly lamp = new THREE.Vector4(0, -50, 0, 0);
  readonly lampColor = new THREE.Color();
  private readonly library: ModelLibrary;
  private readonly living: SculptMaterial;
  private readonly material: THREE.Material;
  private readonly lights: WorldLights;
  private readonly parts = new THREE.Group();
  private readonly pick: THREE.Mesh;
  private readonly pool = new Map<SoulBody, PersonActor[]>();
  private shown: Shown[] = [];
  private veins: { rock: THREE.Mesh; gems: THREE.Mesh[] }[] = [];
  private errands: Errands | null = null;
  private time = 0;
  private readonly spot = new THREE.Vector3();
  private readonly turn = new THREE.Matrix4();

  constructor(library: ModelLibrary, material: THREE.Material, detail: THREE.Texture, lights: WorldLights) {
    this.library = library;
    this.material = material;
    this.lights = lights;
    this.living = createSculptMaterial(detail, 0.25);
    this.pick = this.mesh('runaPick');
    this.pick.matrixAutoUpdate = false;
    this.group.add(this.circles.group, this.parts, this.pick);
    this.group.name = 'quests';
    // Every kind of body once, so nothing has to be prepared when somebody appears.
    for (const body of ['miner', 'runa', 'mole'] as const) this.give(body, this.person(body));
  }

  private mesh(model: string): THREE.Mesh {
    const mesh = new THREE.Mesh(this.library.get(model).geometry, this.material);
    mesh.castShadow = mesh.receiveShadow = true;
    castSimpleShadow(mesh);
    return mesh;
  }

  private add(model: string, x: number, z: number, turn = 0): THREE.Mesh {
    const mesh = this.mesh(model);
    mesh.position.set(x, groundHeight(x, z), z);
    mesh.rotation.y = turn * RAD;
    this.parts.add(mesh);
    return mesh;
  }

  /** Somebody from the pool, or somebody new. */
  private person(body: SoulBody): PersonActor {
    const waiting = this.pool.get(body)?.pop();
    if (waiting) return waiting;
    const made =
      body === 'mole'
        ? new MolePerson(this.library, this.living)
        : new HumanPerson(this.library, body, body === 'runa' ? this.living : undefined);
    made.group.visible = false;
    this.group.add(made.group);
    return made;
  }

  private give(body: SoulBody, actor: PersonActor): void {
    actor.group.visible = false;
    this.pool.set(body, [...(this.pool.get(body) ?? []), actor]);
  }

  /** Another level, or the same one in another game. */
  private place(realm: Realm): void {
    for (const { tale, actor } of this.shown) if (actor) this.give(tale.body, actor);
    this.parts.clear();
    this.errands = realm.errands;
    this.shown = realm.errands.list.map((quest) => ({
      quest,
      tale: quest.tale,
      actor: null,
      things: this.lay(quest),
      said: 99,
    }));
    this.veins = realm.veins.list.map(({ spot: { x, z, turn } }) => ({
      rock: this.add('oreRock', x, z, turn),
      gems: ['oreGems1', 'oreGems2', 'oreGems3'].map((name) => this.add(name, x, z, turn)),
    }));
  }

  /** What lies around for this tale. */
  private lay({ tale, spot }: Quest): THREE.Mesh[] {
    const { thing } = tale;
    const angle = (i: number): number => ((i * 47 + spot.x * 13) % 50) - 25;
    switch (tale.kind) {
      case 'lamps':
        return spot.points.map(([x, z], i) => this.add('soulLamp', x, z, angle(i)));
      case 'search':
      case 'melody':
        return thing ? spot.points.map(([x, z], i) => this.add(thing, x, z, angle(i))) : [];
      case 'parts':
        return thing && spot.part > 0 ? [this.add(thing, spot.x, spot.z, angle(1))] : [];
      case 'pickaxe': {
        const lamp = this.add('lantern', ...besideRuna(spot), 30);
        lamp.position.y += 0.41;
        return [lamp];
      }
      case 'hold':
        return thing ? [this.add(thing, spot.x, spot.z, angle(2) * 0.6)] : [];
      default:
        return [];
    }
  }

  handle(e: SimEvent): void {
    if (e.type !== 'tell') return;
    const s = this.shown.find((o) => o.tale.id === e.tale);
    if (s) s.said = 0;
  }

  update(world: World, carrier: Carrier, dt: number): void {
    const { realm, player: p } = world;
    const { circles } = this;
    this.group.visible = realm !== null;
    this.lamp.set(0, -50, 0, 0);
    if (!realm) return;
    if (this.errands !== realm.errands) this.place(realm);
    this.time += dt;
    circles.begin(dt);
    this.pick.visible = false;
    let near = FAR;
    for (const s of this.shown) {
      s.said += dt;
      this.stage(s, p.x, p.z);
      if (s.quest instanceof PickaxeQuest) this.hold(s.quest, carrier);
      const { soul, home } = s.quest;
      const d = soul ? Math.hypot(soul.x - p.x, soul.z - p.z) : FAR;
      const there = soul !== null && d < FAR && (soul.seen > 0.01 || s.tale.alive === true);
      if (!soul || !there) {
        if (s.actor) this.give(s.tale.body, s.actor);
        s.actor = null;
        continue;
      }
      const state = { soul, home, said: s.said };
      if (!s.actor) {
        s.actor = this.person(s.tale.body);
        s.actor.begin(state);
        s.actor.group.visible = true;
      }
      s.actor.update(state, dt);
      const { light } = s.actor;
      const warm = s.tale.alive || home >= 0;
      const color = warm ? WARM : s.tale.body === 'thief' ? GOLD : SOUL;
      if (light.w > 0) circles.show(CIRCLE.halo, light.x, light.z, 1.5, color, light.w * 0.5);
      if (light.w > 0.05 && d < near) {
        near = d;
        this.lamp.copy(light);
        this.lampColor.setHex(warm || color === GOLD ? 0xffb468 : 0x7fa8ff);
      }
    }
    realm.veins.list.forEach((v, i) => {
      const { gems } = this.veins[i];
      const shake = v.since < 0.3 ? Math.sin(v.since * 90) * 0.02 * (1 - v.since / 0.3) : 0;
      gems.forEach((g, k) => {
        g.visible = k >= 3 - v.left;
        g.position.x = v.spot.x + shake;
      });
      this.veins[i].rock.position.x = v.spot.x + shake * 0.5;
    });
    circles.end();
  }

  /** Things and lights of one tale. */
  private stage({ quest, tale, things }: Shown, px: number, pz: number): void {
    const { circles } = this;
    const { spot, record } = quest;
    const breath = 0.75 + Math.sin(this.time * 2) * 0.25;
    if (quest instanceof SearchQuest) {
      spot.points.forEach(([x, z], i) => {
        const lies = !quest.has(i) && record.phase !== 'done';
        things[i].visible = lies;
        if (lies && Math.hypot(x - px, z - pz) < FAR)
          circles.show(CIRCLE.halo, x, z, 1.25, FIND, 0.34 * breath);
      });
    } else if (quest instanceof PartsQuest) {
      if (!things[0]) return;
      things[0].visible = quest.lies;
      if (quest.lies) circles.show(CIRCLE.halo, spot.x, spot.z, 1.6, FIND, 0.5 * breath);
    } else if (quest instanceof LampsQuest) {
      spot.points.forEach(([x, z], i) => {
        const left = quest.lit ? 9 : quest.burns[i];
        this.lights.setWick(quest.spot.id, i, left > 0);
        // About to go out: it flickers.
        const weak = left < 2.5 ? 0.5 + Math.sin(this.time * 23 + i) * 0.35 : 1;
        if (left > 0) circles.show(CIRCLE.halo, x, z + 0.25, 2.3, WARM, 0.42 * weak);
        else if (quest.open) circles.show(CIRCLE.halo, x, z + 0.25, 0.9, FIND, 0.24 * breath);
      });
    } else if (quest instanceof MelodyQuest) {
      spot.points.forEach(([x, z], i) => {
        const since = quest.rang[i];
        const loud = Math.max(0, 1 - since / 0.75);
        const mesh = things[i];
        const jump = Math.sin(since * 26) * loud * 0.07;
        mesh.scale.set(1 - jump * 0.6, 1 + jump, 1 - jump * 0.6);
        const awake = quest.phase === 'rests' ? 0.12 : 0.3;
        circles.show(CIRCLE.halo, x, z, 1.05 + loud * 0.75, VOICES[i], awake + loud * 1.9);
      });
    } else if (quest instanceof HoldQuest) {
      const { running, meter } = quest;
      const thing = things[0];
      if (thing) {
        const { x } = spot;
        thing.position.x = x + (running ? Math.sin(this.time * 47) * 0.008 * (0.4 + meter) : 0);
        if (tale.thing === 'soulBlossom') {
          const grown = record.phase === 'done' || quest.ready ? 1 : meter;
          thing.scale.setScalar(0.78 + 0.34 * grown);
        }
      }
      if (running) circles.show(CIRCLE.ring, spot.x, spot.z, HOLD.radius, 0x5f90ff, 0.85, meter);
      else if (quest.open && !quest.ready)
        circles.show(CIRCLE.ring, spot.x, spot.z, HOLD.radius, 0x5f90ff, 0.28 * breath);
      if (record.phase !== 'new' || running)
        circles.show(CIRCLE.halo, spot.x, spot.z, 1.9, quest.ready ? WARM : FIND, 0.25 + meter * 0.6);
    } else if (quest instanceof WagerQuest && quest.running) {
      const sand = clamp(quest.sand / WAGER.time, 0, 1);
      circles.show(CIRCLE.ring, spot.x, spot.z, WAGER.radius, GOLD, 0.8, sand);
    }
  }

  /** On the back of a thief, or on the ground where he fell. */
  private hold(quest: PickaxeQuest, carrier: Carrier): void {
    const { pick } = this;
    if (quest.lies) {
      const { x, z } = quest.lies;
      pick.visible = true;
      // Stuck in the ground with one end
      pick.matrix
        .makeRotationFromEuler(new THREE.Euler(0.25, 0.7, 2.35))
        .scale(LARGER)
        .setPosition(x, groundHeight(x, z) + 0.42 + Math.sin(this.time * 1.8) * 0.03, z);
      pick.matrixWorldNeedsUpdate = true;
      this.circles.show(CIRCLE.halo, x, z, 1.7, GOLD, 0.6 + Math.sin(this.time * 2.4) * 0.15);
      return;
    }
    const actor = quest.carrier ? carrier(quest.carrier.id) : null;
    if (!(actor instanceof HumanEnemyActor)) return;
    pick.visible = actor.group.visible;
    const back = this.turn.fromArray(actor.animator.solver.matrices, 2 * 16);
    pick.matrix
      .makeRotationFromEuler(new THREE.Euler(0.16, 0, 0.62))
      .setPosition(this.spot.set(0, 1.28, -0.27))
      .premultiply(back)
      .premultiply(actor.root);
    pick.matrixWorldNeedsUpdate = true;
  }
}
