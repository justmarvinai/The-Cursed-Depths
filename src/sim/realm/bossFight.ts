import { BOSS, PILLAR } from '../../content/foreman.ts';
import type { BossSpot } from '../../content/map.ts';
import { XP } from '../../content/progress.ts';
import { GRAVE_SEAL, PACK } from '../../content/realm.ts';
import { Rng } from '../../shared/rng.ts';
import { TICK } from '../combat/hitSource.ts';
import type { Enemy } from '../entities/enemy.ts';
import { Foreman } from '../entities/foreman.ts';
import { gainXp } from '../items/actions.ts';
import { Loot } from '../items/loot.ts';
import { makeUnique } from '../items/roll.ts';
import type { RoomField } from '../room/field.ts';
import type { World } from '../world.ts';
import { hash } from './packs.ts';

export const bossBar = (boss: string, i: number): string => `${boss}/bar${i}`;
export const bossPillar = (boss: string, i: number): string => `${boss}/pillar${i}`;

/** What a saved game remembers about a boss. */
export interface BossRecord {
  /** Fights begun. */
  tries: number;
  won: boolean;
  /** Seconds the last fight took. */
  time: number;
  /** What he guarded has fallen to the ground. */
  paid: boolean;
  /** The player has picked up his grave seal. */
  taken: boolean;
}
export const freshBoss = (): BossRecord => ({ tries: 0, won: false, time: 0, paid: false, taken: false });

/** Bars and pillars of the hall, for the collision map. */
export function addHall(field: RoomField, spot: BossSpot): void {
  spot.bars.forEach(([x, z, turn], i) => {
    field.addBarrier(bossBar(spot.id, i), { x, z, turn, w: 2, d: 0.35 });
  });
  spot.pillars.forEach(([x, z], i) => {
    field.addBarrier(bossPillar(spot.id, i), { x, z, turn: 0, w: PILLAR, d: PILLAR });
  });
}

/** The fight against one boss, from the moment the player walks in until the grave seal is taken. */
export class BossFight {
  readonly spot: BossSpot;
  readonly depth: number;
  readonly record: BossRecord;
  phase: 'wait' | 'intro' | 'fight' | 'won' = 'wait';
  body: Foreman | null = null;
  readonly pillars: { x: number; z: number; standing: boolean; since: number; angle: number }[];
  /** Where the grave seal lies, and for how long. */
  readonly seal = { x: 0, z: 0, t: -1 };
  /** Those who came when he rang. */
  private readonly shift: Enemy[] = [];
  private timer = 0;
  private readonly tracks: { id: number; z: number }[];
  private readonly seed: number;

  constructor(world: World, spot: BossSpot, depth: number, seed: number, record: BossRecord) {
    this.spot = spot;
    this.depth = depth;
    this.seed = seed;
    this.record = record;
    this.pillars = spot.pillars.map(([x, z]) => ({ x, z, standing: true, since: 999, angle: 0 }));
    this.tracks = world.map.tracks.flatMap((t, id) =>
      t.carts === 'called' ? [{ id, z: t.points[0][1] }] : [],
    );
    this.lock(world, false);
    this.rebuild(world);
    if (!record.won) return;
    this.phase = 'won';
    const [x0, z0, x1, z1] = spot.hall;
    if (!record.taken || !record.paid)
      Object.assign(this.seal, { x: (x0 + x1) / 2, z: (z0 + z1) / 2, t: 99 });
  }

  get active(): boolean {
    return this.phase === 'intro' || this.phase === 'fight';
  }

  /** Tracks of the hall, the closest to the player first. */
  lanes(world: World): number[] {
    const { z } = world.player;
    return [...this.tracks].sort((a, b) => Math.abs(a.z - z) - Math.abs(b.z - z)).map((t) => t.id);
  }

  private lock(world: World, closed: boolean): void {
    this.spot.bars.forEach((_, i) => {
      world.field.setClosed(bossBar(this.spot.id, i), closed);
    });
  }

  private rebuild(world: World): void {
    this.pillars.forEach((p, i) => {
      p.standing = true;
      p.since = 999;
      world.field.setClosed(bossPillar(this.spot.id, i), true);
    });
  }

  private inside(world: World): boolean {
    const { x, z, state } = world.player;
    const [x0, z0, x1, z1] = this.spot.hall;
    return state !== 'dead' && x > x0 && x < x1 && z > z0 && z < z1;
  }

  step(world: World, dt: number): void {
    const { spot, record } = this;
    for (const p of this.pillars) if (!p.standing) p.since += dt;
    if (this.seal.t >= 0) this.seal.t += dt;
    const p = world.player;
    this.timer -= dt;
    switch (this.phase) {
      case 'wait': {
        if (this.body && !world.enemies.includes(this.body)) this.body = null;
        const far = Math.hypot(p.x - spot.x, p.z - spot.z);
        if (!this.body && far < PACK.wake + 8)
          this.body = world.summon(
            (id) => new Foreman(world, id, spot.x, spot.z, this, { floor: this.depth }),
          );
        if (!this.body || !this.inside(world)) return;
        this.phase = 'intro';
        this.timer = BOSS.intro;
        record.tries++;
        record.time = 0;
        this.lock(world, true);
        this.body.notice();
        world.emit({ type: 'boss', boss: spot.id, x: spot.x, z: spot.z, event: 'start', phase: 0 });
        return;
      }
      case 'intro':
        if (this.timer > 0) return;
        this.phase = 'fight';
        this.body?.begin();
        return;
      case 'fight':
        record.time += dt;
        return;
      case 'won':
        if (this.timer <= 0 && this.timer + dt > 0) this.lock(world, false);
        if (!record.paid && this.seal.t >= BOSS.spoils) this.pay(world);
    }
  }

  /** The dead of his shift climb out of the ground. */
  callShift(world: World, phase: number): void {
    const { most, count, kinds } = BOSS.shift;
    const { shift } = this;
    for (let i = shift.length - 1; i >= 0; i--) if (shift[i].state === 'dead') shift.splice(i, 1);
    const kind = kinds[phase];
    const [x0, z0, x1, z1] = this.spot.hall;
    const p = world.player;
    for (let i = 0; i < count[phase] && shift.length < most; i++) {
      for (let tries = 0; tries < 20; tries++) {
        const x = world.encounterRng.range(x0 + 1, x1 - 1);
        const z = world.encounterRng.range(z0 + 1, z1 - 1);
        if (world.field.distance(x, z) < 0.8 || Math.hypot(p.x - x, p.z - z) < 4) continue;
        shift.push(world.spawn(kind, x, z, { floor: this.depth, rises: true }));
        break;
      }
    }
  }

  /** Without him nobody has to work any more. */
  private endShift(world: World): void {
    for (const e of this.shift)
      if (e.state !== 'dead') e.takeHit(world, e.health * 9, false, TICK, e.facing, 'hazard');
    this.shift.length = 0;
  }

  /** A pillar gives way under him. */
  breakPillar(world: World, i: number, angle: number): void {
    const p = this.pillars[i];
    if (!p?.standing) return;
    p.standing = false;
    p.since = 0;
    p.angle = angle;
    world.field.setClosed(bossPillar(this.spot.id, i), false);
    world.emit({ type: 'pillar', pillar: i, x: p.x, z: p.z, angle });
  }

  /** He falls. What he guarded belongs to the player. */
  win(world: World): void {
    const { spot, record } = this;
    const body = this.body;
    if (!body || this.phase === 'won') return;
    this.phase = 'won';
    record.won = true;
    this.timer = BOSS.outro;
    world.shocks.clear();
    world.hazards.clear();
    world.bombs.clear();
    this.endShift(world);
    const at = { x: body.x, z: body.z };
    // Away from the walls, so the seal can always be reached.
    world.field.resolve(at, 1.2);
    Object.assign(this.seal, { ...at, t: -GRAVE_SEAL.falls });
    this.seal.t = 0;
    world.emit({ type: 'boss', boss: spot.id, x: body.x, z: body.z, event: 'won', phase: body.phase });
    gainXp(world, XP.boss);
  }

  /** Equipment, a potion and gold. Also when the game was closed while he fell. */
  private pay(world: World): void {
    const { spot, record, depth, seal: at } = this;
    record.paid = true;
    const rng = new Rng(hash(`${this.seed}/${spot.id}`), 14);
    const prize = makeUnique(rng, world.loot.nextId++, BOSS.prize, Loot.levelAt(world, depth));
    world.loot.drop(world, prize, at.x, at.z + 1.2);
    world.loot.from(world, rng, 'boss', at.x, at.z, depth);
    world.dropPotion(at.x - 1.4, at.z + 0.8);
    world.realm?.shower(world, at.x, at.z);
  }

  /** Can it be picked up? */
  get sealLies(): boolean {
    return this.phase === 'won' && !this.record.taken && this.seal.t > GRAVE_SEAL.falls;
  }

  take(world: World): void {
    this.record.taken = true;
    world.emit({ type: 'graveSeal', boss: this.spot.id, x: this.seal.x, z: this.seal.z });
  }

  /** The player fell. He goes back to work, and the hall is whole again. */
  reset(world: World): void {
    if (this.phase === 'won') return;
    world.dismiss((e) => e === this.body || this.shift.includes(e));
    this.shift.length = 0;
    this.body = null;
    this.phase = 'wait';
    world.shocks.clear();
    this.lock(world, false);
    this.rebuild(world);
  }
}
