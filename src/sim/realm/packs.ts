import { CHAMPION, CHAMPIONS, type ChampionId } from '../../content/champions.ts';
import { ENEMIES } from '../../content/enemies.ts';
import type { PackSpot } from '../../content/map.ts';
import { HORDE, PACK } from '../../content/realm.ts';
import { Rng } from '../../shared/rng.ts';
import { countGraves } from '../combat/tombPowers.ts';
import type { Enemy, SpawnOptions } from '../entities/enemy.ts';
import { planEncounter } from '../run/encounter.ts';
import type { World } from '../world.ts';

/** The same number for the same text. */
export const hash = (text: string): number => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
};

interface Member extends Pick<SpawnOptions, 'elite' | 'champion'> {
  kind: Enemy['def']['kind'];
  alive: boolean;
  body: Enemy | null;
  /** Came because a leader called, and leaves again with the fight. */
  called?: boolean;
}

/**
 * A group that lives at one spot. Who belongs to it depends on the game and on how often the player has rested,
 * so the same corner is never quite the same twice. A few of them stand around. The others lie in the ground
 * and climb out once the fight is going on.
 */
export class Pack {
  readonly spot: PackSpot;
  readonly depth: number;
  members: Member[] = [];
  awake = false;
  /** The named one who leads them, until it is beaten. */
  champion: ChampionId | null;
  /** How many stood around when the player came. */
  private first = 0;
  private timer = 0;
  private calls = 0;

  constructor(spot: PackSpot, depth: number, seed: number, night: number, beaten = false) {
    this.spot = spot;
    this.depth = depth;
    this.champion = beaten ? null : (spot.champion ?? null);
    this.gather(seed, night);
  }

  /** New enemies move in. */
  gather(seed: number, night: number): void {
    const { budget, kinds, elite } = this.spot;
    const rng = new Rng(hash(`${seed}/${this.spot.id}/${night}`), 11);
    this.awake = false;
    const crowd = HORDE.crowd(this.depth);
    this.members = planEncounter(rng, {
      budget: budget * crowd,
      kinds,
      elite: elite ?? false,
      crowd,
    }).flatMap((g) =>
      Array.from({ length: g.count }, () => ({
        kind: g.kind,
        alive: true,
        body: null,
        ...(g.elite ? { elite: g.elite } : {}),
      })),
    );
    if (this.champion)
      this.members.unshift({
        kind: CHAMPIONS[this.champion].kind,
        champion: this.champion,
        alive: true,
        body: null,
      });
  }

  get survivors(): number[] {
    return this.members.flatMap((m, i) => (m.alive && !m.called ? [i] : []));
  }

  /** Alive, but not in the world yet. */
  get reserve(): number {
    let n = 0;
    for (const m of this.members) if (m.alive && !m.body) n++;
    return n;
  }

  restore(survivors: readonly number[]): void {
    this.members.forEach((m, i) => {
      m.alive = survivors.includes(i);
    });
  }

  step(world: World, dt: number): void {
    const { x, z, radius, id } = this.spot;
    const p = world.player;
    const d = Math.hypot(p.x - x, p.z - z);
    if (!this.awake) {
      if (d > PACK.wake + radius) return;
      this.awake = true;
      this.first = this.calls = 0;
      this.timer = HORDE.gap;
      for (const m of this.members) {
        if (!m.alive) continue;
        if (this.first >= HORDE.standing) break;
        this.first++;
        this.appear(world, m);
      }
      return;
    }
    let busy = false;
    let left = 0;
    let fell = false;
    let leader: Enemy | null = null;
    for (const m of this.members) {
      if (!m.body) continue;
      if (m.body.state === 'dead') {
        m.alive = false;
        m.body = null;
        fell ||= !m.called;
        continue;
      }
      left++;
      if (m.champion) leader = m.body;
      if (m.body.engaged) busy = true;
    }
    if (fell && this.survivors.length === 0) countGraves(world);
    this.refill(world, dt, busy, left, leader);
    if (busy || d < PACK.sleep + radius) return;
    this.awake = false;
    this.members = this.members.filter((m) => !m.called);
    for (const m of this.members) m.body = null;
    // Copies of a splitting elite are not members, but they belong here too.
    world.dismiss((e) => e.home?.pack === id);
  }

  /** Others climb out of the ground when many have fallen, or when their leader calls. */
  private refill(world: World, dt: number, busy: boolean, left: number, leader: Enemy | null): void {
    this.timer -= dt;
    const p = world.player;
    if (p.state === 'dead') return;
    const share = CHAMPION.calls[this.calls];
    if (leader && share !== undefined && leader.health < leader.maxHealth * share) {
      this.calls++;
      this.summon(world, leader);
      return;
    }
    if (this.timer > 0 || this.reserve === 0 || left > this.first * HORDE.refill) return;
    // Nobody follows a player who has walked away.
    if (!busy && Math.hypot(p.x - this.spot.x, p.z - this.spot.z) > this.spot.radius + PACK.sight) return;
    this.timer = HORDE.gap;
    this.climb(world, HORDE.group);
  }

  /** The leader calls. Those who are still in the ground come first, then others from somewhere else. */
  private summon(world: World, leader: Enemy): void {
    world.emit({ type: 'call', enemy: leader.id, kind: leader.def.kind, x: leader.x, z: leader.z });
    const { kinds } = this.spot;
    for (let i = this.reserve; i < CHAMPION.help; i++) {
      const light = kinds.filter((k) => ENEMIES[k].cost < CHAMPION.light && ENEMIES[k].role !== 'support');
      this.members.push({
        kind: light.length > 0 ? world.encounterRng.pick(light) : leader.def.kind,
        alive: true,
        called: true,
        body: null,
      });
    }
    this.timer = HORDE.gap;
    this.climb(world, CHAMPION.help);
  }

  private climb(world: World, count: number): void {
    let room = HORDE.most;
    for (const e of world.enemies) if (e.engaged) room--;
    for (const m of this.members) {
      if (count <= 0 || room <= 0) return;
      if (!m.alive || m.body) continue;
      const at = this.placeNear(world, ENEMIES[m.kind].radius);
      if (!at) return;
      this.appear(world, m, at);
      count--;
      room--;
    }
  }

  /** Free ground around the player, but never right below their feet. */
  private placeNear(world: World, radius: number): { x: number; z: number } | null {
    const p = world.player;
    const rng = world.encounterRng;
    for (let tries = 0; tries < 20; tries++) {
      const a = rng.range(0, Math.PI * 2);
      const r = rng.range(HORDE.near, HORDE.far);
      const x = p.x + Math.sin(a) * r;
      const z = p.z + Math.cos(a) * r;
      if (
        world.field.dry(x, z) > radius + 0.3 &&
        world.field.lineClear(p.x, p.z, x, z, 0.3) &&
        !world.realm?.peaceful(x, z)
      )
        return { x, z };
    }
    return null;
  }

  private appear(world: World, m: Member, rises?: { x: number; z: number }): void {
    const { x, z, radius, id } = this.spot;
    const at = rises ?? this.placeAtHome(world, m.champion ? 0.3 : 1);
    m.body = world.spawn(m.kind, at.x, at.z, {
      floor: this.depth,
      home: { pack: id, x, z, radius },
      ...(rises && { rises: true }),
      ...(m.elite && { elite: m.elite }),
      ...(m.champion && { champion: m.champion }),
    });
  }

  private placeAtHome(world: World, wide: number): { x: number; z: number } {
    const { x, z, radius } = this.spot;
    const rng = world.encounterRng;
    for (let tries = 0; tries < 12; tries++) {
      const a = rng.range(0, 6.283);
      const r = Math.sqrt(rng.range(0.05, 1)) * radius * wide;
      const at = { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r };
      if (world.field.dry(at.x, at.z) >= 0.8 && world.field.lineClear(x, z, at.x, at.z, 0.3)) return at;
    }
    return { x, z };
  }
}
