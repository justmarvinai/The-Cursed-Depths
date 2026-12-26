import { DROPS, enemyHealthScale, PLAYER } from '../content/balance.ts';
import { ELITE } from '../content/elites.ts';
import type { EnemyKind } from '../content/enemies.ts';
import { TICK_BOMB } from '../content/fire.ts';
import { WARD } from '../content/frost.ts';
import { BLAST, POTION } from '../content/hazards.ts';
import { POWERS } from '../content/items/uniques.ts';
import type { GameMap } from '../content/map.ts';
import { XP } from '../content/progress.ts';
import { RAIL_HUB } from '../content/rooms.ts';
import { Rng } from '../shared/rng.ts';
import { Director } from './ai/director.ts';
import { FlowField } from './ai/flow.ts';
import { Allies } from './combat/allies.ts';
import { Blows } from './combat/blows.ts';
import { Bombs } from './combat/bombs.ts';
import { diesCold } from './combat/powers.ts';
import { Shocks } from './combat/shocks.ts';
import { Shots } from './combat/shots.ts';
import { SpearField } from './combat/spears.ts';
import type { SimEvent } from './core/events.ts';
import type { PlayerInput } from './core/input.ts';
import { Enemy, type SpawnOptions } from './entities/enemy.ts';
import { Player } from './entities/player.ts';
import { hush, loosen, release } from './entities/shades.ts';
import { dressForStart, gainXp } from './items/actions.ts';
import { Loot } from './items/loot.ts';
import { Realm } from './realm/realm.ts';
import { newRun, type RunState } from './realm/state.ts';
import { Carts } from './room/carts.ts';
import { Cold } from './room/cold.ts';
import { RoomField } from './room/field.ts';
import { Gloom } from './room/gloom.ts';
import { Hazards } from './room/hazards.ts';
import { Heat } from './room/heat.ts';
import { Wild } from './room/wild.ts';
import { WaveDirector } from './run/waves.ts';
import { Prologue } from './village/prologue.ts';
import { Works } from './works/works.ts';

export const STEP = 1 / 60;
const SLOW_PACE = 0.3;

/** Separate random streams, so an extra roll in one place never changes another. */
const STREAM = { encounters: 1, combat: 2, ai: 3, traps: 4, loot: 5 } as const;

export interface Pickup {
  id: number;
  x: number;
  z: number;
  /** Seconds since it fell. */
  t: number;
}

export class World {
  readonly seed: number;
  readonly player = new Player();
  readonly enemies: Enemy[] = [];
  readonly pickups: Pickup[] = [];
  readonly bombs = new Bombs();
  readonly blows = new Blows();
  readonly shocks = new Shocks();
  readonly shots = new Shots();
  readonly spears = new SpearField();
  readonly loot = new Loot();
  readonly director = new Director();
  readonly waves = new WaveDirector();
  readonly encounterRng: Rng;
  readonly combatRng: Rng;
  readonly aiRng: Rng;
  readonly trapRng: Rng;
  readonly lootRng: Rng;
  readonly cheats = { godMode: false, oneHitKills: false, endlessPotions: false, used: false };
  map: GameMap;
  field: RoomField;
  flow: FlowField;
  /** The way for those who walk through lava. The same one where there is none. */
  wadeFlow: FlowField;
  hazards: Hazards;
  carts: Carts;
  cold: Cold;
  heat: Heat;
  wild: Wild;
  readonly allies = new Allies();
  gloom: Gloom;
  /** Levers, bridges, platforms, water and everything else that moves. */
  works: Works;
  /** The open world. Practice rooms have none. */
  readonly realm: Realm | null;
  /** The village before the mine. */
  readonly prologue: Prologue | null;
  /** 1 is the Old Mine. */
  readonly layer: number;
  /** The layer whose stone, light and people it shares. */
  readonly look: number;
  floor = 1;
  time = 0;
  tick = 0;
  kills = 0;
  /** Seconds in which everything except the player moves slowly. */
  slow = 0;
  private nextId = 1;
  private nextPickup = 1;
  private events: SimEvent[] = [];

  constructor(seed: number, map: GameMap = RAIL_HUB, field = new RoomField(map), run?: RunState) {
    this.seed = seed;
    this.map = map;
    this.layer = map.layer ?? 1;
    this.look = map.look ?? this.layer;
    this.field = field;
    this.flow = new FlowField(field);
    this.wadeFlow = field.perilous ? new FlowField(field, undefined, false) : this.flow;
    this.hazards = new Hazards(map);
    this.carts = new Carts(map, field);
    this.cold = new Cold(map);
    this.heat = new Heat(map);
    this.wild = new Wild(map);
    this.gloom = new Gloom(map);
    this.works = new Works(map, field, seed);
    this.works.outside = this.halls;
    this.encounterRng = new Rng(seed, STREAM.encounters);
    this.combatRng = new Rng(seed, STREAM.combat);
    this.aiRng = new Rng(seed, STREAM.ai);
    this.trapRng = new Rng(seed, STREAM.traps);
    this.lootRng = new Rng(seed, STREAM.loot);
    const [x, z] = map.start;
    this.player.place(x, z);
    if (!run?.worn) dressForStart(this);
    this.realm = map.realm
      ? new Realm(
          this,
          map,
          map.realm,
          run ?? newRun(seed, false, { layer: this.layer, level: map.level ?? 1, map, realm: map.realm }),
        )
      : null;
    this.prologue = map.village ? new Prologue(field, map.village) : null;
    if (this.realm || this.prologue) this.waves.enabled = false;
    this.updateFlow();
  }

  /** Has somebody freed the dark hall with this name? */
  private readonly halls = (id: string): boolean | null => {
    const hall = this.gloom.halls.find((h) => h.id === id);
    return hall ? hall.free !== null : null;
  };

  private updateFlow(): void {
    this.flow.update(this.player.x, this.player.z);
    if (this.wadeFlow !== this.flow) this.wadeFlow.update(this.player.x, this.player.z);
  }

  /** Moves the player into another room. Everything left in the old one is gone. */
  enterRoom(map: GameMap, field: RoomField): void {
    // Nothing the player has earned stays behind.
    for (const _ of this.pickups) this.player.addPotion();
    this.map = map;
    this.field = field;
    this.flow = this.wadeFlow = new FlowField(field);
    this.hazards = new Hazards(map);
    this.carts = new Carts(map, field);
    this.cold = new Cold(map);
    this.heat = new Heat(map);
    this.wild = new Wild(map);
    this.gloom = new Gloom(map);
    this.works = new Works(map, field, this.seed);
    this.works.outside = this.halls;
    this.enemies.length = 0;
    this.pickups.length = 0;
    // Forgotten finds come along, as far as the bag has room.
    for (const f of this.loot.list.splice(0)) this.player.gear.add(f.item);
    this.bombs.clear();
    this.blows.clear();
    this.shocks.clear();
    this.shots.clear();
    this.spears.clear();
    this.allies.clear();
    this.player.place(map.start[0], map.start[1]);
    this.waves.arrive();
  }

  get aliveCount(): number {
    let n = 0;
    for (const e of this.enemies) if (e.state !== 'dead') n++;
    return n;
  }

  /** Is anybody after the player? */
  get fighting(): boolean {
    for (const e of this.enemies) if (e.engaged) return true;
    return false;
  }

  /** Enemies leave without a trace. */
  dismiss(who: (e: Enemy) => boolean): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) if (who(this.enemies[i])) this.enemies.splice(i, 1);
  }

  emit(event: SimEvent): void {
    this.events.push(event);
  }

  /** Looks at the waiting events without taking them. */
  peekEvents(): readonly SimEvent[] {
    return this.events;
  }

  /** Hands over everything that happened since the last call. */
  drainEvents(): SimEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  spawn(kind: EnemyKind, x: number, z: number, options?: SpawnOptions): Enemy {
    const e = new Enemy(this, this.nextId++, kind, x, z, options);
    this.enemies.push(e);
    return e;
  }

  /** Somebody special appears, who is more than an ordinary enemy. */
  summon<T extends Enemy>(make: (id: number) => T): T {
    const e = make(this.nextId++);
    this.enemies.push(e);
    return e;
  }

  onEnemyKilled(e: Enemy): void {
    this.kills++;
    e.status.spread(this, e);
    if (e.elite?.has('splitting')) this.split(e);
    if (e.def.kind === 'fuseRat' && !e.spent) this.bombs.leave(this, e.x, e.z);
    // Whoever burns has no ice left in them.
    if (e.bursts) this.cold.burst(this, e.x, e.z);
    if (this.player.stats.powers.has('pale-gloves') && diesCold(e)) this.cold.snap(e.x, e.z);
    if (e.def.role === 'support') this.unward(e);
    if (e.bond) loosen(this, e);
    if (e.def.kind === 'graveSinger') hush(this, e);
    release(this, e);
    if (e.def.kind === 'magmaTick' && !e.spent)
      this.emit({
        type: 'tickLit',
        enemy: e.id,
        x: e.x,
        z: e.z,
        radius: BLAST.magma.radius,
        duration: TICK_BOMB.wait,
      });
    this.leaveAshes(e);
    this.garden(e);
    this.allies.call(this, e);
    this.realm?.onKill(this, e);
    const { stats } = this.player;
    if (stats.killHeal > 0 && this.player.state !== 'dead') this.player.heal(this, stats.killHeal);
    // In practice rooms nobody grows and nothing is found: there only the fight counts.
    // What a boss leaves behind is decided by his fight.
    if (e.def.role === 'boss' || e.raised) return;
    if (this.realm) this.reward(e);
    if (this.lootRng.chance(e.elite ? DROPS.elite : DROPS.normal)) this.dropPotion(e.x, e.z);
  }

  /** What the pieces of the jungle make of somebody who falls. */
  private garden(e: Enemy): void {
    const p = this.player;
    const { powers } = p.stats;
    if (p.state === 'dead') return;
    if (powers.has('mooncap-hood') && e.status.poison > 0) p.heal(this, p.maxHealth * POWERS.mooncap.heal);
    if (!powers.has('gardeners-ring') || e.raised) return;
    p.harvest++;
    if (p.harvest < POWERS.garden.every && !e.elite) return;
    p.harvest = 0;
    this.wild.bloom(this, e.x, e.z);
  }

  /** Where a cinder priest is near, nobody is gone for good at once. */
  private leaveAshes(e: Enemy): void {
    const { role, kind } = e.def;
    if (e.elite || e.raised || role === 'boss' || role === 'support' || role === 'swarm') return;
    if (!this.enemies.some((o) => o.def.kind === 'cinderPriest' && o.engaged)) return;
    this.heat.ashes.push({ kind, x: e.x, z: e.z, floor: e.floor, home: e.home, t: 0 });
  }

  private reward(e: Enemy): void {
    gainXp(
      this,
      XP.perCost *
        e.def.cost *
        XP.layer[this.layer - 1] *
        (1 + XP.perDepth * (e.floor - 1)) *
        (e.elite?.champion ? XP.champion : e.elite ? XP.elite : 1),
    );
    this.loot.from(
      this,
      this.lootRng,
      e.elite?.champion ? 'champion' : e.elite ? 'elite' : 'enemy',
      e.x,
      e.z,
      e.floor,
    );
  }

  /** Slippery ground: frozen lakes, and ice that somebody has just made. */
  onIce(x: number, z: number): boolean {
    return (this.field.onIce(x, z) && !this.cold.snowed(x, z)) || this.cold.slippery(x, z);
  }

  /** How much more than in the first room everybody here can take. Traps hit them this much harder. */
  get toughness(): number {
    return enemyHealthScale(this.layer, this.floor);
  }

  /** How deep it is here, counted through all layers. */
  get depth(): number {
    return (this.layer - 1) * 10 + this.floor;
  }

  /** The ice around the friends of this one breaks. */
  unward(by: Enemy): void {
    for (const e of this.enemies) {
      if (e.ward !== by) continue;
      e.dropWard(this);
      by.cooldown = Math.max(by.cooldown, this.aiRng.range(WARD.again[0], WARD.again[1]));
    }
  }

  private split(e: Enemy): void {
    this.emit({ type: 'split', x: e.x, z: e.z });
    const { copies, size, health } = ELITE.splitting;
    for (let i = 0; i < copies; i++) {
      const a = e.facing + Math.PI / 2 + (i / copies) * Math.PI * 2;
      const at = { x: e.x + Math.sin(a) * 0.8, z: e.z + Math.cos(a) * 0.8 };
      this.field.resolve(at, e.def.radius, e.def.flying, !e.def.wades);
      const copy = this.spawn(e.def.kind, at.x, at.z, {
        size: size * (e.elite?.champion ? 1.2 : 1),
        health: health * (e.elite?.champion ? 2 : 1),
        floor: e.floor,
        ...(e.home ? { home: e.home } : {}),
      });
      if (e.home) copy.enter('approach');
    }
  }

  slowDown(seconds: number): void {
    this.slow = Math.max(this.slow, seconds);
    this.emit({ type: 'slow', duration: seconds });
  }

  /** Depths of all places the player has been to. */
  realmDepths(): number[] {
    const { realm } = this;
    return realm
      ? realm.data.places.filter((p) => realm.visited.has(p.id)).map((p) => p.depth)
      : [this.floor];
  }

  dropPotion(x: number, z: number): void {
    const at = { x, z };
    this.field.resolve(at, 0.4, false, true);
    const p: Pickup = { id: this.nextPickup++, x: at.x, z: at.z, t: 0 };
    this.pickups.push(p);
    this.emit({ type: 'drop', pickup: p.id, x: p.x, z: p.z });
  }

  step(input: PlayerInput): void {
    this.tick++;
    const wasAlive = this.player.state !== 'dead';
    if (wasAlive) this.time += STEP;
    if (this.cheats.endlessPotions) this.player.potions = POTION.most;
    this.works.step(this, STEP);
    this.player.step(this, input, STEP);
    this.gloom.footing(this);
    if (this.tick % 10 === 1) this.updateFlow();
    this.shareAuras();
    // While time is slow, only the player keeps their speed.
    const pace = this.slow > 0 ? STEP * SLOW_PACE : STEP;
    this.slow = Math.max(0, this.slow - STEP);
    this.director.step(this, pace);
    const count = this.enemies.length;
    for (let i = 0; i < count; i++) this.enemies[i].step(this, pace);
    this.separate();
    this.hazards.step(this, pace);
    this.carts.step(this, pace);
    this.bombs.step(this, pace);
    this.blows.step(this, STEP);
    this.shocks.step(this, pace);
    this.shots.step(this, pace);
    this.cold.step(this, pace);
    this.heat.step(this, pace);
    this.wild.step(this, pace);
    this.gloom.step(this, pace);
    this.spears.step(this, pace);
    this.allies.step(this, STEP);
    this.stepPickups();
    this.loot.step(this, STEP);
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.state === 'dead' && e.t > e.corpseTime) this.enemies.splice(i, 1);
    }
    this.waves.step(this, STEP);
    this.realm?.step(this, input, STEP);
    this.prologue?.step(this, input, STEP);
    if (wasAlive && this.player.state === 'dead')
      this.emit({ type: 'gameOver', wave: this.waves.wave, kills: this.kills, time: this.time });
  }

  /** Lantern bearers and commanders make the others near them stronger. */
  private shareAuras(): void {
    for (const e of this.enemies) {
      e.auraSpeed = 1;
      e.auraDamage = 1;
    }
    for (const s of this.enemies) {
      if (s.state === 'dead' || s.state === 'spawn' || s.status.frozen > 0) continue;
      const aura = s.def.aura;
      const commands = s.elite?.has('commander');
      if (!aura && !commands) continue;
      for (const e of this.enemies) {
        if (e === s || e.state === 'dead') continue;
        const d = Math.hypot(e.x - s.x, e.z - s.z);
        if (aura && e.def.role !== 'support' && d < aura.radius) {
          e.auraSpeed = Math.max(e.auraSpeed, aura.speed);
          e.auraDamage = Math.max(e.auraDamage, aura.damage);
        }
        if (commands && d < ELITE.commander.radius)
          e.auraDamage = Math.max(e.auraDamage, ELITE.commander.damage);
      }
    }
  }

  private stepPickups(): void {
    const p = this.player;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const it = this.pickups[i];
      it.t += STEP;
      if (it.t < 0.45 || p.state === 'dead' || Math.hypot(p.x - it.x, p.z - it.z) > POTION.reach) continue;
      if (!p.addPotion()) continue;
      this.pickups.splice(i, 1);
      this.emit({ type: 'pickup', pickup: it.id, x: it.x, z: it.z });
    }
  }

  /** Bodies do not overlap. A dash, a leap and wings go through, so nobody gets stuck in a crowd. */
  private separate(): void {
    const p = this.player;
    // In a crowd nobody pushes the others over the edge. Blows do that.
    const edge = this.field.hollow || this.field.basins.length > 0;
    // Whoever rides goes where the vehicle goes, over water and over nothing.
    if (p.state !== 'dead' && p.state !== 'fall' && p.state !== 'ride') {
      if (p.lift < 1) {
        this.hazards.blockBodies(p, PLAYER.radius);
        this.works.block(p, PLAYER.radius);
        this.field.resolve(p, PLAYER.radius, false, p.careful(this), p.lean);
      }
    }
    for (let i = 0; i < this.enemies.length; i++) {
      const a = this.enemies[i];
      if (a.state === 'dead' || a.state === 'spawn' || a.bodiless) continue;
      const flies = a.def.flying ?? false;
      if (!flies) {
        this.hazards.blockBodies(a, a.radius);
        this.works.block(a, a.radius);
      }
      const leaping =
        a.state === 'attack' && (a.def.role === 'swarm' || flies || a.attack?.kind === 'pounce');
      for (let j = i + 1; j < this.enemies.length; j++) {
        const b = this.enemies[j];
        if (b.state === 'dead' || b.state === 'spawn' || leaping || b.bodiless) continue;
        if (flies !== (b.def.flying ?? false)) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const d = Math.hypot(dx, dz);
        const min = a.radius + b.radius;
        if (d >= min || d < 1e-5) continue;
        if (a.def.rooted && b.def.rooted) continue;
        // Whatever has roots stays where it grows, no matter how many push.
        const share = a.def.rooted ? 0 : b.def.rooted ? 1 : b.mass / (a.mass + b.mass);
        const push = (min - d) / d;
        const [ea, eb] = [edge && !a.def.wades && !a.thrown, edge && !b.def.wades && !b.thrown];
        if (!a.def.rooted) this.field.move(a, -dx * push * share, -dz * push * share, a.radius, flies, ea);
        if (!b.def.rooted)
          this.field.move(b, dx * push * (1 - share), dz * push * (1 - share), b.radius, flies, eb);
      }
      if (p.flies || p.state === 'dead' || p.state === 'fall' || p.state === 'ride' || leaping || flies)
        continue;
      const dx = p.x - a.x;
      const dz = p.z - a.z;
      const d = Math.hypot(dx, dz);
      const min = a.radius + PLAYER.radius;
      if (d >= min || d < 1e-5) continue;
      const share = a.def.rooted ? 1 : a.mass / (a.mass + 1.4);
      const push = (min - d) / d;
      this.field.move(p, dx * push * share, dz * push * share, PLAYER.radius, false, p.careful(this), p.lean);
      if (a.def.rooted) continue;
      const ea = edge && !a.def.wades && !a.thrown;
      this.field.move(a, -dx * push * (1 - share), -dz * push * (1 - share), a.radius, false, ea);
    }
  }
}
