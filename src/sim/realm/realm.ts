import { PLAYER } from '../../content/balance.ts';
import { CHAMPION, type ChampionId } from '../../content/champions.ts';
import { POTION } from '../../content/hazards.ts';
import { TRADER } from '../../content/items/loot.ts';
import type { BaseId } from '../../content/items/types.ts';
import type {
  CampSpot,
  ChestSpot,
  CrackSpot,
  GameMap,
  GateSpot,
  KeepsakeSpot,
  Place,
  Realm as RealmData,
} from '../../content/map.ts';
import { XP } from '../../content/progress.ts';
import {
  CAMP,
  CHEST,
  CRACK,
  EXIT_REACH,
  GATE,
  GOLD,
  GRAVE_SEAL,
  KEEPSAKE,
  LEVER,
  PACK,
  STEPS,
  UPGRADES,
  type Upgrade,
} from '../../content/realm.ts';
import type { AttackWeight } from '../../content/weapons.ts';
import { angleDelta, angleOf } from '../../shared/math.ts';
import { Rng } from '../../shared/rng.ts';
import { touchGold } from '../combat/firePowers.ts';
import type { PlayerInput } from '../core/input.ts';
import type { Enemy } from '../entities/enemy.ts';
import { gainXp } from '../items/actions.ts';
import type { RoomField } from '../room/field.ts';
import type { World } from '../world.ts';
import { Ambush, barId } from './ambush.ts';
import { addHall, BossFight, freshBoss } from './bossFight.ts';
import { Fog } from './fog.ts';
import { hash, Pack } from './packs.ts';
import type { RunState } from './state.ts';
import { Trader } from './trader.ts';

export interface Thing<T> {
  readonly spot: T;
  /** Lit, open, broken or taken. It stays that way. */
  done: boolean;
  /** Seconds since that happened. Very large after loading a saved game. */
  since: number;
}

export interface Coin {
  id: number;
  x: number;
  z: number;
  amount: number;
  t: number;
}

export type Use = 'camp' | 'chest' | 'lever' | 'gate' | 'keepsake' | 'trader' | 'seal' | 'exit' | 'talk';
export interface Target {
  use: Use;
  id: string;
  x: number;
  z: number;
}

const LONG_AGO = 999;

/** What the mine keeps when the player falls. */
export const lostGold = (gold: number): number => Math.ceil(gold * GOLD.lost);

/** Announces every door of a map, so the collision map can open and close them. All start open. */
export function addBarriers(field: RoomField, data: RealmData): void {
  for (const g of data.gates) field.addBarrier(g.id, { x: g.x, z: g.z, turn: g.turn, w: GATE.w, d: GATE.d });
  for (const c of data.cracks)
    field.addBarrier(c.id, { x: c.x, z: c.z, turn: c.turn, w: CRACK.w, d: CRACK.d });
  for (const t of data.traders)
    field.addBarrier(t.id, { x: t.x, z: t.z, turn: t.turn, w: TRADER.w, d: TRADER.d });
  for (const a of data.ambushes)
    a.bars.forEach(([x, z, turn], i) => {
      field.addBarrier(barId(a.id, i), { x, z, turn, w: GATE.w, d: GATE.d });
    });
  for (const b of data.bosses) addHall(field, b);
}

/** The place a point belongs to. */
export function placeOf({ places }: RealmData, x: number, z: number): Place {
  let best = places[0];
  let near = Number.POSITIVE_INFINITY;
  for (const p of places) {
    const [x0, z0, x1, z1] = p.area;
    const d = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
    if (d >= near) continue;
    near = d;
    best = p;
  }
  return best;
}

/** Seconds in which a pressed key for using things is remembered. */
const USE_WAITS = 0.4;

/** The explorable world: who lives where, what can be found, and what the player has already done. */
export class Realm {
  readonly data: RealmData;
  readonly fog: Fog;
  readonly camps: Thing<CampSpot>[];
  readonly chests: Thing<ChestSpot>[];
  readonly gates: Thing<GateSpot>[];
  readonly cracks: Thing<CrackSpot>[];
  readonly keepsakes: Thing<KeepsakeSpot>[];
  readonly packs: Pack[];
  readonly ambushes: Ambush[];
  readonly bosses: BossFight[];
  readonly coins: Coin[] = [];
  readonly upgrades: Record<Upgrade, number>;
  readonly trader: Trader | null;
  readonly visited: Set<string>;
  /** Champions that will never come back. */
  readonly beaten: Set<ChampionId>;
  readonly hard: boolean;
  place: Place;
  /** What the player would use now. */
  near: Target | null = null;
  private asked = 0;
  camp: string;
  night: number;
  deaths: number;
  finished: boolean;
  readonly layer: number;
  /** Has talked to the trader since the game was loaded. He greets only once. */
  private dealt = false;
  /** Last place where nobody was after the player. Loading continues here. */
  private safeX: number;
  private safeZ: number;
  private readonly seed: number;
  /** The game as it was loaded. What happened in other layers is only kept, never read. */
  private readonly before: RunState;
  private readonly mapId: string;
  private nextCoin = 1;

  constructor(world: World, map: GameMap, data: RealmData, run: RunState) {
    const mark = <T extends { id: string }>(spots: readonly T[], done: readonly string[]): Thing<T>[] =>
      spots.map((spot) => ({ spot, done: done.includes(spot.id), since: LONG_AGO }));
    this.data = data;
    this.before = run;
    this.mapId = map.id;
    this.seed = run.seed;
    this.hard = run.hard;
    this.camps = mark(data.camps, run.camps);
    this.chests = mark(data.chests, run.chests);
    this.gates = mark(data.gates, run.gates);
    this.cracks = mark(data.cracks, run.cracks);
    this.keepsakes = mark(data.keepsakes, run.keepsakes);
    this.upgrades = { ...run.upgrades };
    this.visited = new Set(run.places);
    this.beaten = new Set(run.champions);
    this.camp = run.camp;
    this.night = run.night;
    this.deaths = run.deaths;
    this.layer = world.layer;
    this.finished = run.finished;
    this.safeX = run.x;
    this.safeZ = run.z;
    this.fog = new Fog(map.bounds);
    const fog = run.fogs[map.id];
    if (fog) this.fog.load(fog);
    this.place = this.placeAt(run.x, run.z);
    world.floor = this.place.depth;
    const { field, player } = world;
    for (const g of this.gates) field.setClosed(g.spot.id, !g.done);
    for (const c of this.cracks) field.setClosed(c.spot.id, !c.done);
    for (const a of data.ambushes) for (const i of a.bars.keys()) field.setClosed(barId(a.id, i), false);
    this.packs = data.packs.map(
      (p) =>
        new Pack(
          p,
          this.placeAt(p.x, p.z).depth,
          run.seed,
          run.night,
          p.champion !== undefined && run.champions.includes(p.champion),
        ),
    );
    for (const p of this.packs) {
      const left = run.packs[p.spot.id];
      if (left) p.restore(left);
    }
    this.ambushes = data.ambushes.map(
      (a) => new Ambush(a, this.placeAt(a.x, a.z).depth, run.seed, run.ambushes.includes(a.id)),
    );
    this.bosses = data.bosses.map(
      (b) =>
        new BossFight(world, b, this.placeAt(b.x, b.z).depth, run.seed, {
          ...freshBoss(),
          ...run.bosses[b.id],
        }),
    );
    player.place(run.x, run.z);
    player.gold = run.gold;
    this.dress(world, run);
    this.strengthen(world);
    this.trader = data.traders.length > 0 ? new Trader(data.traders, run.seed) : null;
    if (run.trader) this.trader?.load(world, run.trader);
    this.trader?.arrive(world, run.night);
    player.health = run.health > 0 ? Math.min(run.health, player.maxHealth) : player.maxHealth;
    player.potions = run.health > 0 ? run.potions : POTION.most;
    player.grace = run.grace || run.health <= 0;
    world.time = run.time;
    world.kills = run.kills;
  }

  /** Hands the saved equipment and experience back to the player. */
  private dress({ player, loot }: World, run: RunState): void {
    const { gear, growth } = player;
    growth.charLevel = run.charLevel;
    growth.xp = run.xp;
    growth.points = run.points;
    Object.assign(growth.attributes, run.attributes);
    if (!run.worn) return;
    Object.assign(gear.worn, run.worn);
    gear.bag.push(...run.bag);
    loot.dry = run.dry;
    for (const k of run.known) loot.known.add(k as BaseId);
    let highest = gear.highest;
    for (const f of run.loot) {
      highest = Math.max(highest, f.item.id);
      if (f.layer === run.layer) loot.list.push({ item: f.item, x: f.x, z: f.z, t: LONG_AGO });
    }
    for (const g of run.trader?.goods ?? []) highest = Math.max(highest, g.item.id);
    loot.nextId = highest + 1;
  }

  /** Puts what was found and bought into effect. */
  private strengthen({ player }: World): void {
    player.keepsakes = this.found.length;
    player.blade = this.upgrades.blade;
    player.plating = this.upgrades.armour;
    player.refresh();
  }

  /** Ids of what is done here, and of what was done in other layers. */
  private all(now: readonly Thing<{ id: string }>[], then: readonly string[]): string[] {
    const here = new Set(now.map((t) => t.spot.id));
    return [...then.filter((id) => !here.has(id)), ...now.filter((t) => t.done).map((t) => t.spot.id)];
  }

  /** Every keepsake that was found so far, in all layers. */
  get found(): string[] {
    return this.all(this.keepsakes, this.before.keepsakes);
  }

  /** Every fire that burns, in all layers. */
  get fires(): string[] {
    return this.all(this.camps, this.before.camps);
  }

  /** The state to save. Fights are never saved: the player continues at the last quiet place. */
  snapshot(world: World): RunState {
    const { player } = world;
    const { before } = this;
    const packs: RunState['packs'] = {};
    for (const p of this.packs) if (p.survivors.length < p.members.length) packs[p.spot.id] = p.survivors;
    return {
      seed: this.seed,
      hard: this.hard,
      layer: world.layer,
      x: Math.round(this.safeX * 100) / 100,
      z: Math.round(this.safeZ * 100) / 100,
      camp: this.camp,
      health: Math.max(1, Math.round(player.health)),
      potions: player.potions,
      grace: player.grace,
      gold: player.gold,
      upgrades: { ...this.upgrades },
      time: Math.round(world.time),
      kills: world.kills,
      deaths: this.deaths,
      night: this.night,
      camps: this.fires,
      chests: this.all(this.chests, before.chests),
      gates: this.all(this.gates, before.gates),
      cracks: this.all(this.cracks, before.cracks),
      keepsakes: this.found,
      ambushes: this.all(
        this.ambushes.map((a) => ({ spot: a.spot, done: a.phase === 'won', since: 0 })),
        before.ambushes,
      ),
      champions: [...this.beaten],
      places: [...this.visited],
      bosses: {
        ...before.bosses,
        ...Object.fromEntries(this.bosses.map((b) => [b.spot.id, { ...b.record }])),
      },
      // Whoever stands in the mine has walked in.
      entered: true,
      finished: this.finished,
      packs,
      fogs: { ...before.fogs, [this.mapId]: this.fog.save() },
      charLevel: player.growth.charLevel,
      xp: player.growth.xp,
      points: player.growth.points,
      attributes: { ...player.growth.attributes },
      worn: { ...player.gear.worn },
      bag: [...player.gear.bag],
      loot: [
        ...before.loot.filter((f) => f.layer !== world.layer),
        ...world.loot.list.map(({ item, x, z }) => ({
          item,
          x: Math.round(x * 100) / 100,
          z: Math.round(z * 100) / 100,
          layer: world.layer,
        })),
      ],
      dry: world.loot.dry,
      known: [...world.loot.known],
      trader: this.trader?.save() ?? null,
    };
  }

  /**
   * The state to save after a death: at the last fire, poorer, and everything else is alive again.
   * Closing the game on the death screen changes nothing.
   */
  afterlife(world: World): RunState {
    const camp = this.camps.find((c) => c.spot.id === this.camp) ?? this.camps[0];
    const at = this.standAt(camp.spot, world);
    const { gold } = world.player;
    return {
      ...this.snapshot(world),
      x: at.x,
      z: at.z,
      health: 0,
      gold: gold - lostGold(gold),
      deaths: this.deaths + 1,
      night: this.night + 1,
      packs: {},
    };
  }

  placeAt(x: number, z: number): Place {
    return placeOf(this.data, x, z);
  }

  /** Nobody follows the player to a burning fire, or to the trader's lamp. */
  peaceful(x: number, z: number): boolean {
    for (const c of this.camps) if (c.done && Math.hypot(c.spot.x - x, c.spot.z - z) < CAMP.safe) return true;
    const t = this.trader?.spot;
    if (t && Math.hypot(t.x - x, t.z - z) < TRADER.safe) return true;
    return false;
  }

  /** Enemies after the player, or a locked fight. */
  threatened(world: World): boolean {
    if (this.ambushes.some((a) => a.active) || this.bosses.some((b) => b.active)) return true;
    const p = world.player;
    return world.enemies.some((e) => e.engaged && Math.hypot(e.x - p.x, e.z - p.z) < 18);
  }

  step(world: World, input: PlayerInput, dt: number): void {
    const p = world.player;
    for (const list of [this.camps, this.chests, this.gates, this.cracks, this.keepsakes])
      for (const t of list) if (t.done) t.since += dt;
    for (const pack of this.packs) pack.step(world, dt);
    for (const a of this.ambushes) a.step(world, dt);
    for (const b of this.bosses) b.step(world, dt);
    this.stepCoins(world, dt);
    if (p.state === 'dead') {
      this.near = null;
      return;
    }
    if (world.tick % 10 === 0) this.fog.reveal(p.x, p.z);
    if (world.tick % 20 === 0) this.look(world);
    this.near = this.findTarget(world);
    // Pressed at the end of a swing, the key still counts once the hands are free.
    this.asked = input.interact ? USE_WAITS : this.asked - dt;
    if (this.asked <= 0 || !this.near || p.state !== 'free') return;
    this.asked = 0;
    this.use(world, this.near);
  }

  private look(world: World): void {
    const p = world.player;
    const here = this.placeAt(p.x, p.z);
    if (here !== this.place || !this.visited.has(here.id)) {
      const first = !this.visited.has(here.id);
      this.place = here;
      this.visited.add(here.id);
      world.floor = here.depth;
      world.emit({ type: 'place', place: here.id, first });
      if (first && this.visited.size > 1) gainXp(world, XP.place);
    }
    const cart = this.trader;
    if (cart && !cart.met && Math.hypot(cart.spot.x - p.x, cart.spot.z - p.z) < TRADER.safe) cart.met = true;
    if (this.threatened(world) || world.field.distance(p.x, p.z) < PLAYER.radius) return;
    this.safeX = p.x;
    this.safeZ = p.z;
  }

  // ---- Using things

  private findTarget(world: World): Target | null {
    const p = world.player;
    let best: Target | null = null;
    let near = Number.POSITIVE_INFINITY;
    const offer = (use: Use, id: string, x: number, z: number, reach: number): void => {
      const d = Math.hypot(p.x - x, p.z - z);
      if (d > reach || d >= near) return;
      near = d;
      best = { use, id, x, z };
    };
    for (const c of this.camps) offer('camp', c.spot.id, c.spot.x, c.spot.z, CAMP.reach);
    for (const c of this.chests) if (!c.done) offer('chest', c.spot.id, c.spot.x, c.spot.z, CHEST.reach);
    for (const k of this.keepsakes)
      if (!k.done) offer('keepsake', k.spot.id, k.spot.x, k.spot.z, KEEPSAKE.reach);
    for (const g of this.gates) {
      if (g.done) continue;
      const { id, x, z, lever } = g.spot;
      if (lever) offer('lever', id, lever[0], lever[1], LEVER.reach);
      // From behind, the lever says enough.
      offer('gate', id, x, z, GATE.reach);
    }
    for (const b of this.bosses)
      if (b.sealLies) offer('seal', b.spot.id, b.seal.x, b.seal.z, GRAVE_SEAL.reach);
    const cart = this.trader?.spot;
    if (cart) offer('trader', cart.id, cart.x, cart.z, TRADER.reach);
    const { exit } = this.data;
    if (exit) offer('exit', 'exit', exit[0], exit[1], EXIT_REACH);
    return best;
  }

  private use(world: World, target: Target): void {
    const { id, x, z } = target;
    switch (target.use) {
      case 'camp':
        this.atCamp(world, target);
        break;
      case 'chest':
        this.openChest(world, id);
        break;
      case 'keepsake':
        this.takeKeepsake(world, id);
        break;
      case 'lever':
        this.pullLever(world, id, x, z);
        break;
      case 'gate':
        this.pushGate(world, id, x, z);
        break;
      case 'trader':
        this.atTrader(world, x, z);
        break;
      case 'seal':
        this.bosses.find((b) => b.spot.id === id)?.take(world);
        break;
      case 'exit':
        world.emit({ type: 'descend' });
        break;
      default:
        break;
    }
  }

  /** Nobody is here any more. Only for the pictures at the end of the story. */
  forsake(): void {
    for (const p of this.packs) p.members.length = 0;
    this.ambushes.length = 0;
    this.bosses.length = 0;
  }

  /** The curse is over. It ends only once. */
  finish(world: World): void {
    if (this.finished) return;
    this.finished = true;
    world.emit({ type: 'peace' });
  }

  private atCamp(world: World, { id, x, z }: Target): void {
    const camp = this.camps.find((c) => c.spot.id === id);
    if (!camp) return;
    if (this.threatened(world)) {
      world.emit({ type: 'locked', x, z });
      return;
    }
    if (!camp.done) {
      camp.done = true;
      camp.since = 0;
      world.emit({ type: 'camp', camp: id, x, z, lit: true });
    }
    this.camp = id;
    world.player.facing = angleOf(x - world.player.x, z - world.player.z);
    this.rest(world);
    world.emit({ type: 'rest', camp: id, x, z });
  }

  private atTrader(world: World, x: number, z: number): void {
    if (this.threatened(world)) {
      world.emit({ type: 'locked', x, z });
      return;
    }
    const p = world.player;
    p.facing = p.pfacing = angleOf(x - p.x, z - p.z);
    const first = !this.dealt;
    this.dealt = true;
    world.emit({ type: 'trader', x, z, first });
  }

  /** Whole again, but so is everything else that lives down here. */
  private rest(world: World): void {
    const p = world.player;
    p.health = p.maxHealth;
    p.grace = true;
    p.potions = Math.max(p.potions, POTION.most);
    this.night++;
    world.dismiss(() => true);
    for (const pack of this.packs) pack.gather(this.seed, this.night);
    this.trader?.arrive(world, this.night);
    world.hazards.refill();
    this.safeX = p.x;
    this.safeZ = p.z;
  }

  private standAt(camp: CampSpot, world: World): { x: number; z: number } {
    const at = { x: camp.x, z: camp.z + 1.7 };
    world.field.resolve(at, PLAYER.radius + 0.1);
    return at;
  }

  /** From one burning fire to another. */
  travel(world: World, id: string): boolean {
    const camp = this.camps.find((c) => c.spot.id === id && c.done);
    if (!camp || this.threatened(world)) return false;
    const at = this.standAt(camp.spot, world);
    world.dismiss(() => true);
    world.allies.clear();
    for (const pack of this.packs) pack.awake = false;
    world.player.place(at.x, at.z);
    this.camp = id;
    this.safeX = at.x;
    this.safeZ = at.z;
    this.look(world);
    this.fog.reveal(at.x, at.z);
    world.emit({ type: 'travel', camp: id });
    return true;
  }

  /**
   * The state of the same hero in another layer. Without a camp they come down the shaft and stand at the start,
   * next to a fire that already burns. Enemies everywhere are back, and the trader has a different cart to show.
   */
  elsewhere(world: World, to: { layer: number; map: GameMap }, camp?: string): RunState {
    const camps = to.map.realm?.camps ?? [];
    const fire = camps.find((c) => c.id === camp);
    const at = fire ? { x: fire.x, z: fire.z + 1.7 } : { x: to.map.start[0], z: to.map.start[1] };
    const now = this.snapshot(world);
    const first = fire ?? camps[0];
    return {
      ...now,
      layer: to.layer,
      x: at.x,
      z: at.z,
      camp: first.id,
      camps: now.camps.includes(first.id) ? now.camps : [...now.camps, first.id],
      packs: {},
      trader: null,
    };
  }

  /** The player opens their eyes at the last fire. */
  wakeUp(world: World): void {
    const p = world.player;
    const camp = this.camps.find((c) => c.spot.id === this.camp) ?? this.camps[0];
    const at = this.standAt(camp.spot, world);
    this.deaths++;
    p.gold -= lostGold(p.gold);
    this.coins.length = 0;
    world.pickups.length = 0;
    world.bombs.clear();
    world.blows.clear();
    world.hazards.clear();
    world.allies.clear();
    this.abandon(world);
    p.revive();
    p.place(at.x, at.z);
    this.rest(world);
    this.look(world);
  }

  /** The hero is suddenly somewhere else. Every special fight ends, and starts from the beginning next time. */
  abandon(world: World): void {
    world.shocks.clear();
    for (const a of this.ambushes) a.reset(world);
    for (const b of this.bosses) b.reset(world);
  }

  price(upgrade: Upgrade): number | null {
    const step = this.upgrades[upgrade];
    return step < STEPS * this.layer ? (UPGRADES[upgrade].price[step] ?? null) : null;
  }

  buy(world: World, upgrade: Upgrade): boolean {
    const price = this.price(upgrade);
    if (price === null || world.player.gold < price) return false;
    world.player.gold -= price;
    this.upgrades[upgrade]++;
    this.strengthen(world);
    world.emit({ type: 'upgrade', upgrade, step: this.upgrades[upgrade] });
    return true;
  }

  private openChest(world: World, id: string): void {
    const chest = this.chests.find((c) => c.spot.id === id);
    if (!chest || chest.done) return;
    const { x, z, rich, ambush, gift } = chest.spot;
    if (ambush && this.ambushes.some((a) => a.spot.id === ambush && a.phase !== 'won')) {
      world.emit({ type: 'locked', x, z });
      return;
    }
    chest.done = true;
    chest.since = 0;
    // The same chest holds the same treasure in the same game.
    const rng = new Rng(hash(`${this.seed}/${id}`), 13);
    const [lo, hi] = rich ? GOLD.rich : GOLD.chest;
    const depth = 1 + (this.placeAt(x, z).depth - 1) * GOLD.perDepth;
    const gold = Math.round(rng.range(lo, hi) * depth * world.player.stats.goldFound);
    world.emit({ type: 'chest', chest: id, x, z, gold, rich: rich ?? false });
    world.player.gold += gold;
    touchGold(world, world.player);
    world.emit({ type: 'gold', x, z, amount: gold });
    if (rich || rng.chance(CHEST.potion)) world.dropPotion(x + 0.9, z + 0.9);
    world.loot.from(world, rng, rich ? 'rich' : 'chest', x, z, this.placeAt(x, z).depth, gift);
  }

  private takeKeepsake(world: World, id: string): void {
    const it = this.keepsakes.find((k) => k.spot.id === id);
    if (!it || it.done) return;
    it.done = true;
    it.since = 0;
    this.strengthen(world);
    gainXp(world, XP.keepsake);
    world.player.health = Math.min(world.player.maxHealth, world.player.health + KEEPSAKE.health * 4);
    const found = this.keepsakes.filter((k) => k.done).length;
    world.emit({ type: 'keepsake', keepsake: id, x: it.spot.x, z: it.spot.z, found });
  }

  /** Seals of the last gate that still hold. */
  get sealsLeft(): number {
    return this.ambushes.filter((a) => a.spot.seal && a.phase !== 'won').length;
  }

  private pushGate(world: World, id: string, x: number, z: number): void {
    const gate = this.gates.find((g) => g.spot.id === id);
    if (!gate) return;
    const { seals, boss } = gate.spot;
    if (boss && !this.bosses.some((b) => b.spot.id === boss && b.record.taken)) {
      world.emit({ type: 'sealed', gate: id, x, z, left: 0, boss });
      return;
    }
    const left = seals
      ? this.ambushes.filter((a) => seals.includes(a.spot.id) && a.phase !== 'won').length
      : 0;
    if (left > 0 || (!seals && !boss)) {
      world.emit({ type: 'sealed', gate: id, x, z, left });
      return;
    }
    gate.done = true;
    gate.since = 0;
    world.field.setClosed(id, false);
    world.emit({ type: 'gate', gate: id, x, z, open: true });
  }

  private pullLever(world: World, id: string, x: number, z: number): void {
    const gate = this.gates.find((g) => g.spot.id === id);
    if (!gate || gate.done) return;
    gate.done = true;
    gate.since = 0;
    world.field.setClosed(id, false);
    world.emit({ type: 'lever', gate: id, x, z });
    world.emit({ type: 'gate', gate: id, x: gate.spot.x, z: gate.spot.z, open: true });
  }

  // ---- Cracked walls

  /** The player's blade meets loose stones. Only a heavy blow breaks them. */
  strike(
    world: World,
    x: number,
    z: number,
    facing: number,
    reach: number,
    lo: number,
    hi: number,
    weight: AttackWeight,
    done: Set<number>,
  ): boolean {
    let any = false;
    this.cracks.forEach((c, i) => {
      const key = -1000 - i;
      if (c.done || done.has(key)) return;
      const d = Math.hypot(c.spot.x - x, c.spot.z - z);
      const angle = angleOf(c.spot.x - x, c.spot.z - z);
      const rel = angleDelta(facing, angle);
      if (d > reach + 1.1 || rel < lo - 0.5 || rel > hi + 0.5) return;
      done.add(key);
      any = true;
      if (weight === 'heavy') this.shatter(world, c, angle);
      else world.emit({ type: 'crack', crack: c.spot.id, x: c.spot.x, z: c.spot.z, angle, broken: false });
    });
    return any;
  }

  blast(world: World, x: number, z: number, radius: number): void {
    for (const c of this.cracks)
      if (!c.done && Math.hypot(c.spot.x - x, c.spot.z - z) < radius + 1.2)
        this.shatter(world, c, angleOf(c.spot.x - x, c.spot.z - z));
  }

  private shatter(world: World, c: Thing<CrackSpot>, angle: number): void {
    c.done = true;
    c.since = 0;
    world.field.setClosed(c.spot.id, false);
    world.emit({ type: 'crack', crack: c.spot.id, x: c.spot.x, z: c.spot.z, angle, broken: true });
    gainXp(world, XP.secret);
  }

  // ---- Gold

  onKill(world: World, e: Enemy): void {
    if (e.def.role === 'boss') return;
    const champion = e.elite?.champion;
    if (champion) this.beat(world, champion, e);
    const rng = world.lootRng;
    if (!e.elite && !rng.chance(GOLD.chance)) return;
    const depth = 1 + (e.floor - 1) * GOLD.perDepth;
    const amount =
      e.def.gold *
      rng.range(0.7, 1.4) *
      depth *
      (champion ? GOLD.champion : e.elite ? GOLD.elite : 1) *
      world.player.stats.goldFound;
    this.coins.push({ id: this.nextCoin++, x: e.x, z: e.z, amount: Math.max(1, Math.round(amount)), t: 0 });
    world.emit({ type: 'coins', x: e.x, z: e.z, amount: Math.round(amount) });
  }

  private beat(world: World, champion: ChampionId, e: Enemy): void {
    this.beaten.add(champion);
    for (const p of this.packs) if (p.champion === champion) p.champion = null;
    world.slowDown(CHAMPION.slow);
    world.emit({ type: 'champion', champion, x: e.x, z: e.z, left: this.championsLeft });
    world.dropPotion(e.x, e.z + 0.8);
  }

  /** Named enemies of this layer that are still alive. */
  get championsLeft(): number {
    return this.packs.filter((p) => p.champion !== null).length;
  }

  /** So much gold that it falls in several heaps. */
  shower(world: World, x: number, z: number, gold: number): void {
    const heaps = 9;
    for (let i = 0; i < heaps; i++) {
      const a = (i / heaps) * Math.PI * 2;
      const at = { x: x + Math.sin(a) * 2.3, z: z + Math.cos(a) * 2.3 };
      world.field.resolve(at, 0.4, false, true);
      const amount = Math.round((gold / heaps) * world.player.stats.goldFound);
      this.coins.push({ id: this.nextCoin++, x: at.x, z: at.z, amount, t: -0.3 });
      world.emit({ type: 'coins', x: at.x, z: at.z, amount });
    }
  }

  private stepCoins(world: World, dt: number): void {
    const p = world.player;
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      c.t += dt;
      if (c.t < 0.5 || p.state === 'dead') continue;
      const dx = p.x - c.x;
      const dz = p.z - c.z;
      const d = Math.hypot(dx, dz);
      if (d > PACK.sleep * 2) {
        this.coins.splice(i, 1);
        continue;
      }
      if (d > GOLD.pull) continue;
      if (d < 0.5) {
        this.coins.splice(i, 1);
        p.gold += c.amount;
        touchGold(world, p);
        world.emit({ type: 'gold', x: c.x, z: c.z, amount: c.amount });
        continue;
      }
      const step = Math.min(d, (4 + (GOLD.pull - d) * 5) * dt);
      c.x += (dx / d) * step;
      c.z += (dz / d) * step;
    }
  }
}
