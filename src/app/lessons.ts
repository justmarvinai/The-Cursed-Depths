import { MARVEL_OF } from '../content/marvels.ts';
import type { LESSON_TEXT } from '../content/text/village.ts';
import type { PartKind } from '../content/works/types.ts';
import type { SaveStorage } from '../platform/storage.ts';
import { loadRecord, saveRecord } from '../save/records.ts';
import type { Action } from '../save/settings.ts';
import type { SimEvent } from '../sim/core/events.ts';
import type { World } from '../sim/world.ts';

export type LessonId = keyof typeof LESSON_TEXT;

interface Lesson {
  keys: readonly Action[];
  /** Goes away by itself after this many seconds. */
  stays: number;
  /** Learned even if the player only read it. Everything else comes back until it was done once. */
  read?: boolean;
  /** Pushes others aside. */
  urgent?: boolean;
}

const LESSONS: Readonly<Record<LessonId, Lesson>> = {
  move: { keys: ['up', 'left', 'down', 'right'], stays: 60 },
  attack: { keys: ['attack'], stays: 14 },
  heavy: { keys: ['heavy'], stays: 9 },
  dash: { keys: ['dash'], stays: 4.5, urgent: true },
  block: { keys: ['heavy'], stays: 5, urgent: true, read: true },
  potion: { keys: ['potion'], stays: 7, urgent: true },
  camp: { keys: ['interact'], stays: 8, read: true },
  map: { keys: ['map'], stays: 7, read: true },
  quests: { keys: ['quests'], stays: 8, read: true },
  inventory: { keys: ['inventory'], stays: 9, read: true },
  cold: { keys: [], stays: 6, read: true },
  struggle: { keys: ['dash'], stays: 2.5, urgent: true },
  plates: { keys: ['heavy'], stays: 7, urgent: true, read: true },
  venom: { keys: [], stays: 8, urgent: true, read: true },
  held: { keys: ['attack', 'dash'], stays: 3.2, urgent: true },
  seeds: { keys: [], stays: 5, read: true },
  candle: { keys: ['attack'], stays: 8, read: true },
  shadow: { keys: ['attack'], stays: 11, urgent: true, read: true },
  dread: { keys: [], stays: 7, urgent: true, read: true },
  void: { keys: [], stays: 7, read: true },
  again: { keys: [], stays: 7, urgent: true, read: true },
  echoes: { keys: [], stays: 8, urgent: true, read: true },
  night: { keys: [], stays: 9, urgent: true, read: true },
  hisLamp: { keys: [], stays: 9, urgent: true, read: true },
  seals: { keys: [], stays: 10, urgent: true, read: true },
  jump: { keys: ['dash'], stays: 9 },
  trips: { keys: [], stays: 7, urgent: true, read: true },
  works: { keys: ['interact'], stays: 8, read: true },
  stones: { keys: [], stays: 8, read: true },
  clue: { keys: [], stays: 7, read: true },
  swim: { keys: [], stays: 6, read: true },
  dive: { keys: [], stays: 6, urgent: true, read: true },
  loose: { keys: [], stays: 5, urgent: true, read: true },
  lifts: { keys: ['dash'], stays: 6, read: true },
  toil: { keys: ['interact'], stays: 7, read: true },
  horn: { keys: ['interact'], stays: 9, read: true },
  howling: { keys: [], stays: 9, urgent: true, read: true },
  rising: { keys: [], stays: 5, urgent: true, read: true },
  shade: { keys: [], stays: 10, urgent: true, read: true },
  wild: { keys: [], stays: 6, read: true },
  duck: { keys: ['dash'], stays: 4, urgent: true },
  gas: { keys: ['heavy'], stays: 9, read: true },
  bud: { keys: ['interact'], stays: 9, read: true },
  ice: { keys: ['heavy'], stays: 8, read: true },
  basin: { keys: ['interact'], stays: 9, read: true },
  mirror: { keys: ['interact'], stays: 9, read: true },
};
const IDS = Object.keys(LESSONS) as LessonId[];

/** Metres. */
const NEAR = {
  boards: 3.6,
  enemy: 6.5,
  camp: 5,
  blow: 4.6,
  plates: 4,
  candle: 4.5,
  edge: 2.2,
  machine: 5,
  beam: 10,
  marvel: 3.5,
};
const MACHINES: Readonly<Partial<Record<PartKind, LessonId>>> = {
  plate: 'trips',
  box: 'works',
  stone: 'stones',
  clue: 'clue',
  mover: 'lifts',
  captive: 'toil',
  valve: 'toil',
};
/** This much cold can be felt. */
const COLD = 0.42;
const VERSION = 1;

/** Teaches one thing at a time, when it is needed, and never again once it has been done. */
export class Lessons {
  now: { id: LessonId; keys: readonly Action[]; left: number } | null = null;
  on = true;
  private known: Set<LessonId>;
  /** Seconds before another one may appear. */
  private pause = 1.2;
  private walked = 0;
  private readonly last = { x: 0, z: 0 };
  private readonly storage: SaveStorage;

  constructor(storage: SaveStorage) {
    this.storage = storage;
    const { ids } = loadRecord(storage, 'lessons', VERSION, { ids: [] as LessonId[] }, (raw) => ({
      ids: Array.isArray(raw.ids) ? IDS.filter((id) => (raw.ids as unknown[]).includes(id)) : [],
    }));
    this.known = new Set(ids);
  }

  /** Everything is explained again. */
  forget(): void {
    this.known = new Set();
    this.write();
  }

  clear(): void {
    this.now = null;
    this.pause = 1.2;
    this.walked = 0;
  }

  private write(): void {
    saveRecord(this.storage, 'lessons', VERSION, { ids: [...this.known] });
  }

  learn(id: LessonId): void {
    if (this.now?.id === id) {
      this.now = null;
      this.pause = 1.4;
    }
    if (this.known.has(id)) return;
    this.known.add(id);
    this.write();
  }

  private show(id: LessonId): boolean {
    if (!this.on || this.known.has(id) || this.now?.id === id) return false;
    const { keys, stays, read, urgent } = LESSONS[id];
    if (!urgent && (this.now || this.pause > 0)) return false;
    this.now = { id, keys, left: stays };
    if (read) {
      this.known.add(id);
      this.write();
    }
    return true;
  }

  /** Returns true if the game should hold its breath for a moment, so there is time to read. */
  handle(e: SimEvent, world: World): boolean {
    const p = world.player;
    switch (e.type) {
      case 'swing':
        this.learn(e.weight === 'heavy' ? 'heavy' : 'attack');
        break;
      case 'dash':
        this.learn('dash');
        break;
      case 'heal':
        this.learn('potion');
        break;
      case 'boards':
        if (e.left > 0) this.show('heavy');
        break;
      case 'block':
        this.show('block');
        break;
      case 'heroFrozen':
        this.show('struggle');
        break;
      case 'struggle':
      case 'heroThawed':
        this.learn('struggle');
        break;
      case 'heroPoisoned':
        this.show('venom');
        break;
      case 'heroHeld':
        this.show('held');
        break;
      case 'heroFreed':
        this.learn('held');
        break;
      case 'heroMarked':
        this.show('dread');
        break;
      case 'candle':
        if (e.lit) this.learn('candle');
        break;
      case 'dawn':
        this.learn('shadow');
        break;
      case 'echo':
        if (e.phase === 'land') this.show('echoes');
        break;
      case 'ritual':
        if (e.phase === 'begin') this.show('seals');
        if (e.phase === 'set') this.learn('seals');
        break;
      case 'heroLeaps':
        if (!e.high) this.learn('jump');
        break;
      case 'heroReturns':
        if (e.again) this.show('again');
        break;
      case 'water':
        if (e.what === 'in') this.show('swim');
        if (e.what === 'under') this.show('dive');
        break;
      case 'work':
        if (e.kind === 'crumble' && e.what === 'shakes') this.show('loose');
        if (e.kind === 'storm' && e.what === 'howls') this.show('howling');
        if (e.kind === 'tide' && e.what === 'comes') this.show('rising');
        if (e.kind === 'echo' && e.what === 'rises') this.show('shade');
        if (e.kind !== 'ride') break;
        if (e.what === 'ducks') this.learn('duck');
        break;
      case 'tossLands':
        if (e.seed) this.show('seeds');
        break;
      case 'levelUp':
        this.show('inventory');
        break;
      case 'windup':
        return (
          e.kind !== 'bat' &&
          Math.hypot(e.x - p.x, e.z - p.z) < NEAR.blow &&
          p.dashCooldown <= 0 &&
          this.show('dash')
        );
      default:
        break;
    }
    return false;
  }

  /** The first low beams of a ride come faster than anybody can read. */
  private lowBeam({ ride }: World['works']): void {
    const beam = ride?.things[ride.leg].find(
      (m) => m.spot.kind === 'beam' && !m.gone && m.spot.at > ride.s && m.spot.at < ride.s + NEAR.beam,
    );
    if (beam) this.show('duck');
  }

  /** Levers, plates and blocks explain themselves as soon as somebody stands in front of one. */
  private machines(world: World): boolean {
    const { works, player: p, field } = world;
    if (!works.plan) return false;
    // A hole that somebody has to jump over
    if (field.chasmDistance(p.x, p.z) > -NEAR.edge && this.show(field.wild ? 'wild' : 'jump')) return true;
    for (const { spot, x, z, on } of works.parts) {
      if (on || Math.hypot(x - p.x, z - p.z) > NEAR.machine) continue;
      const id = MACHINES[spot.kind];
      // Not every plate is a trap: those that open something say so with their sign.
      const trap = works.parts.some(({ spot: q }) => q.kind === 'dart' && q.when?.includes(spot.id));
      if (spot.kind === 'plate' && !trap) continue;
      if (id && this.show(id)) return true;
    }
    const { siege } = works;
    return (
      siege?.phase === 'wait' &&
      Math.hypot(siege.spot.x - p.x, siege.spot.z - p.z) < NEAR.machine &&
      this.show('horn')
    );
  }

  /** What only this stage has. The first signs of the next stage are not explained: they are there to wonder about. */
  private marvels({ realm, player: p, look }: World): boolean {
    const own = realm?.marvels.list.find(
      ({ spot: s }) =>
        s.kind === MARVEL_OF[look] && Math.hypot(s.x - p.x, s.z - p.z) < Math.max(s.r + 1, NEAR.marvel),
    );
    return !!own && this.show(own.spot.kind);
  }

  update(world: World, dt: number): void {
    const { player: p, prologue, realm } = world;
    this.pause -= dt;
    this.walked += Math.min(1, Math.hypot(p.x - this.last.x, p.z - this.last.z));
    this.last.x = p.x;
    this.last.z = p.z;
    if (this.now) {
      this.now.left -= dt;
      if (this.now.id === 'move' && this.walked > 3) this.learn('move');
      else if (this.now.left <= 0) {
        this.now = null;
        this.pause = 2.5;
      }
    }
    if (!realm && !prologue) return;
    if (p.health < p.maxHealth * 0.5 && p.potions > 0 && p.state !== 'dead') this.show('potion');
    if (
      world.enemies.some((e) => e.plates > 0 && e.engaged && Math.hypot(e.x - p.x, e.z - p.z) < NEAR.plates)
    )
      this.show('plates');
    if (p.state === 'ride') {
      this.lowBeam(world.works);
      return;
    }
    if (this.now || this.pause > 0) return;
    if (p.chill.value > COLD) this.show('cold');
    if (prologue) {
      if (this.show('move')) this.walked = 0;
      if (
        !prologue.open &&
        Math.hypot(p.x - prologue.data.boards.x, p.z - prologue.data.boards.z) < NEAR.boards
      )
        this.show('attack');
    }
    for (const e of world.enemies) {
      if (!e.engaged || Math.hypot(e.x - p.x, e.z - p.z) > NEAR.enemy) continue;
      if (!this.show('attack') && world.kills > 0) this.show('heavy');
      break;
    }
    const { gloom } = world;
    if (gloom.night) this.show(gloom.hungry ? 'hisLamp' : 'night');
    if (gloom.inShadow && gloom.oil < 0.9) this.show('shadow');
    if (
      !gloom.inShadow &&
      gloom.candles.some((c) => !c.lit && Math.hypot(c.x - p.x, c.z - p.z) < NEAR.candle)
    )
      this.show('candle');
    if (!realm || world.fighting) return;
    if (this.machines(world) || this.marvels(world)) return;
    if (world.field.chasmDistance(p.x, p.z) > -NEAR.edge) this.show('void');
    if (realm.camps.some((c) => Math.hypot(c.spot.x - p.x, c.spot.z - p.z) < NEAR.camp)) this.show('camp');
    if (realm.visited.size > 1) this.show('map');
    if (realm.errands.promised && !realm.errands.talks) this.show('quests');
  }
}
