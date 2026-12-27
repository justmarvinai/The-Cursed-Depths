import { type GrowthKind, growthAt } from '../content/growth.ts';
import { MARVEL_OF } from '../content/marvels.ts';
import { readingTime } from '../content/quests/tales.ts';
import { REMARK, REMARK_RULES, type RemarkRule } from '../content/remarks.ts';
import { REMARKS, type RemarkId } from '../content/text/remarks.ts';
import type { SaveStorage } from '../platform/storage.ts';
import { loadRecord, saveRecord } from '../save/records.ts';
import type { SimEvent } from '../sim/core/events.ts';
import type { MarvelWhat } from '../sim/realm/marvels.ts';
import type { World } from '../sim/world.ts';

const IDS = Object.keys(REMARKS) as RemarkId[];
const VERSION = 1;
/** What the hero sees when another stage grows into this one. */
const GROWS: Readonly<Record<GrowthKind, RemarkId>> = {
  moss: 'greens',
  algae: 'slimy',
  snow: 'frosts',
  rime: 'frosts',
  ice: 'frosts',
  ash: 'ashes',
  bone: 'bones',
  gravel: 'gravels',
};
/** The first steps in a stage, by its look. */
const STAGES: readonly RemarkId[] = ['mine', 'frost', 'lava', 'jungle', 'tombs', 'bottom'];
/** The words of a machine: kind and what it does. */
const WORKS: Readonly<Record<string, RemarkId>> = {
  'dart-hurts': 'plates',
  'spikes-hurts': 'pierced',
  'crusher-hurts': 'squashed',
  'blade-hurts': 'squashed',
  'boulder-hurts': 'squashed',
  'captive-done': 'freed',
  'latch-solved': 'solved',
  'order-solved': 'solved',
  'path-solved': 'solved',
  'altar-done': 'solved',
  'ride-begins': 'boards',
  'ride-hits': 'bruised',
  'ride-arrives': 'arrived',
  'tide-comes': 'ashes',
};

/** What only one stage has. */
const MARVEL: Readonly<Partial<Record<MarvelWhat, RemarkId>>> = {
  panics: 'gas',
  blows: 'gasBlew',
  opens: 'fed',
  breaks: 'iceBroke',
  dips: 'whiteHot',
  enters: 'beyond',
  leaves: 'returns',
};

export interface Said {
  id: RemarkId;
  text: string;
  /** Seconds that it stays. */
  stays: number;
  sound: RemarkRule['sound'];
}

/** Lets the hero say something now and then. It only reads the game and never changes it. */
export class Remarks {
  on = true;
  private readonly storage: SaveStorage;
  private readonly random: () => number;
  /** How many lines of each kind were said already, over all games. That way no line comes back too soon. */
  private readonly told: Partial<Record<RemarkId, number>>;
  /** Seconds until each of them is worth a word again. */
  private readonly rest = new Map<RemarkId, number>();
  private pause: number = REMARK.settles;
  private waiting: { id: RemarkId; left: number } | null = null;
  private idle = 0;
  private lowest = 1;
  private fought = false;
  private readonly kills: number[] = [];
  private clock = 0;
  private place = '';
  private grew = false;
  private readonly last = { x: 0, z: 0 };

  constructor(storage: SaveStorage, random: () => number = Math.random) {
    this.storage = storage;
    this.random = random;
    this.told = loadRecord(storage, 'remarks', VERSION, {} as Partial<Record<RemarkId, number>>, (raw) =>
      Object.fromEntries(
        IDS.flatMap((id) => {
          const n = raw[id];
          return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? [[id, Math.floor(n)]] : [];
        }),
      ),
    );
  }

  /** Another level or another game begins. */
  clear(): void {
    this.waiting = null;
    this.pause = REMARK.settles;
    this.idle = 0;
    this.lowest = 1;
    this.fought = false;
    this.kills.length = 0;
  }

  /** Something has happened that is worth a word, if there is room for it. */
  think(id: RemarkId): void {
    const rule = REMARK_RULES[id];
    if (!this.on || (this.rest.get(id) ?? 0) > this.clock || this.waiting?.id === id) return;
    if (this.waiting && !rule.urgent) return;
    if (this.random() >= rule.chance) {
      // The moment has passed. The next one like it comes soon enough.
      this.rest.set(id, this.clock + rule.again * 0.2);
      return;
    }
    this.waiting = { id, left: rule.waits ?? (rule.urgent ? 1 : 0.4) };
  }

  handle(e: SimEvent, world: World): void {
    const p = world.player;
    switch (e.type) {
      case 'water':
        if (e.what === 'in') this.think('wet');
        if (e.what === 'up') this.think('surfaced');
        if (e.what === 'out') this.think('dripping');
        break;
      case 'heroThawed':
        this.think('thawed');
        break;
      case 'heroBurns':
        this.think('burning');
        break;
      case 'heroPoisoned':
        this.think('poisoned');
        break;
      case 'heroCleansed':
        this.think('cleansed');
        break;
      case 'heroHeld':
        this.think('held');
        break;
      case 'gnaw':
        this.think('gnawed');
        break;
      case 'heroReturns':
        this.think('falls');
        break;
      case 'heroLands':
        this.think('hop');
        break;
      case 'block':
        this.think('bounces');
        break;
      case 'hit':
        if (e.killed) this.kills.push(this.clock);
        break;
      case 'foe':
      case 'champion':
        this.think('leader');
        break;
      case 'boss':
        if (e.event === 'won') this.think('giant');
        break;
      case 'work':
        if (e.what === 'hurts' && Math.hypot(e.x - p.x, e.z - p.z) > 6) break;
        if (`${e.kind}-${e.what}` in WORKS) this.think(WORKS[`${e.kind}-${e.what}`]);
        break;
      case 'siege':
        if (e.what === 'begins') this.think('horn');
        break;
      case 'treasure':
        this.think('treasure');
        break;
      case 'lootTaken':
        if (e.item.rarity === 'legendary') this.think('treasure');
        break;
      case 'noPotion':
        this.think('emptied');
        break;
      case 'pickup':
        this.think('potion');
        break;
      case 'hollow':
        if (e.phase === 'trickles' || e.phase === 'opens') this.think('secret');
        break;
      case 'shards':
        this.think('shiny');
        break;
      case 'keepsake':
        this.think('letter');
        break;
      case 'rest':
        this.think('resting');
        break;
      case 'chime':
        if (e.loud >= 1) this.think('sings');
        break;
      case 'gong':
        if (e.loud) this.think('gong');
        break;
      case 'critter':
        this.think('critter');
        break;
      case 'trader':
        if (e.first) this.think('mole');
        break;
      case 'sleeper':
        if (e.phase === 'opens') this.think('wakes');
        break;
      case 'levelUp':
        this.think('stronger');
        break;
      case 'marvel': {
        const id = MARVEL[e.what];
        if (id) this.think(id);
        break;
      }
    }
  }

  /** The hero has fallen and stands at a fire again. */
  woke(): void {
    this.clear();
    this.think('fallen');
  }

  /** `room`: is there space for words? A lesson leaves some for what cannot wait. */
  update(world: World, dt: number, room: 'none' | 'little' | 'plenty'): Said | null {
    this.clock += dt;
    this.pause -= dt;
    if (!this.on || world.player.state === 'dead') return null;
    this.look(world, dt);
    const { waiting } = this;
    if (!waiting) return null;
    const rule = REMARK_RULES[waiting.id];
    const free =
      (rule.urgent ? room !== 'none' : room === 'plenty' && this.pause <= 0) &&
      (rule.fight || !world.fighting);
    if (!free) {
      waiting.left -= dt;
      if (waiting.left <= 0) this.waiting = null;
      return null;
    }
    this.waiting = null;
    return this.say(waiting.id, rule);
  }

  private say(id: RemarkId, rule: RemarkRule): Said {
    const lines = REMARKS[id];
    const n = this.told[id] ?? Math.floor(this.random() * lines.length);
    this.told[id] = n + 1;
    saveRecord(this.storage, 'remarks', VERSION, this.told);
    const [least, most] = REMARK.pause;
    this.pause = least + this.random() * (most - least);
    this.rest.set(id, this.clock + rule.again);
    this.idle = 0;
    const text = lines[n % lines.length];
    return { id, text, stays: readingTime(text) + 0.6, sound: rule.sound };
  }

  /** What nobody tells the hero: the place, the cold, the dark, a crowd, or nothing at all. */
  private look(world: World, dt: number): void {
    const { player: p, map, gloom, realm } = world;
    if (!realm) return;
    if (this.place !== map.id) {
      this.place = map.id;
      this.grew = false;
      const { layer, level } = realm;
      if (level === 1) this.think(STAGES[layer > 5 ? 5 : world.look - 1]);
    }
    const { growth } = map;
    if (growth?.visits && !this.grew && growthAt(growth, p.x, p.z) > REMARK.growth) {
      this.grew = true;
      this.think(GROWS[growth.kind]);
    }
    if (p.chill.value > REMARK.cold) this.think('freezing');
    if (gloom.inShadow && !world.fighting) this.think('dark');
    if (!world.fighting && world.field.lavaDistance(p.x, p.z) > -REMARK.hot) this.think('scorching');
    for (const { spot, phase } of realm.marvels.list) {
      const far = Math.hypot(spot.x - p.x, spot.z - p.z);
      if (spot.kind === 'ice' && phase === 'still' && far < spot.r) this.think('thinIce');
      // Something from another stage, and no word that explains it
      if (spot.kind !== MARVEL_OF[world.look] && far < REMARK.strange) this.think('strange');
    }
    if (!p.swims && !world.fighting && world.field.chasmDistance(p.x, p.z) > -REMARK.edge) this.think('edge');

    const near = world.enemies.filter(
      (e) => e.state !== 'dead' && e.engaged && Math.hypot(e.x - p.x, e.z - p.z) < 12,
    ).length;
    if (near >= REMARK.horde) this.think('horde');
    const { kills, within } = REMARK.slaughter;
    while (this.kills.length > 0 && this.kills[0] < this.clock - within) this.kills.shift();
    if (this.kills.length >= kills) {
      this.kills.length = 0;
      this.think('slaughter');
    }
    if (world.fighting) {
      this.fought = true;
      this.lowest = Math.min(this.lowest, p.health / p.maxHealth);
    } else if (this.fought) {
      if (this.lowest < REMARK.close) this.think('close');
      this.fought = false;
      this.lowest = 1;
    }
    const still = Math.hypot(p.x - this.last.x, p.z - this.last.z) < 0.4 * dt && p.state === 'free';
    this.last.x = p.x;
    this.last.z = p.z;
    this.idle = still && !world.fighting ? this.idle + dt : 0;
    if (this.idle > REMARK.bored) {
      this.idle = 0;
      this.think('bored');
    }
  }
}
