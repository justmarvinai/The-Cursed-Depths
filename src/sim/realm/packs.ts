import { dangerOf } from '../../content/balance.ts';
import { CHAMPION, CHAMPIONS, type ChampionId } from '../../content/champions.ts';
import { ELITE, ELITE_MODIFIERS } from '../../content/elites.ts';
import { ENEMIES, type EnemyKind, kindsOf } from '../../content/enemies.ts';
import { LEVEL } from '../../content/levels/numbers.ts';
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

/** Without the heavy ones, if anybody is left then. */
const light = (kinds: readonly EnemyKind[]): readonly EnemyKind[] => {
  const able = kinds.filter((k) => ENEMIES[k].cost < HORDE.heavy);
  return able.length > 0 ? able : kinds;
};

const budgetOf = ({ budget, guard }: PackSpot): number => budget * (guard ? LEVEL.escort : 1);

/** Which part of its people a group brings along, because its neighbours come to help. */
export function shareOf(spot: PackSpot, all: readonly PackSpot[]): number {
  const { within, most } = HORDE.together;
  let sum = 0;
  for (const p of all) if (Math.hypot(p.x - spot.x, p.z - spot.z) < within) sum += budgetOf(p);
  return Math.min(1, most / sum);
}

interface Member extends Pick<SpawnOptions, 'elite' | 'champion' | 'guard'> {
  kind: Enemy['def']['kind'];
  alive: boolean;
  body: Enemy | null;
  /** Came because a leader called, and leaves again with the fight. */
  called?: boolean;
  /** Share of its health that a strong one has lost, and still misses after the hero has fallen. */
  hurt?: number;
}

/**
 * A group that lives at one spot. Who belongs to it depends on the game and on how often the player has rested,
 * so the same corner is never quite the same twice. A few of them stand around. The others lie in the ground
 * and climb out once the fight is going on.
 */
export class Pack {
  readonly spot: PackSpot;
  readonly depth: number;
  /** How much larger than planned they are. */
  private readonly crowd: number;
  members: Member[] = [];
  awake = false;
  /** The named one who leads them, until it is beaten. */
  champion: ChampionId | null;
  /** A strong one that keeps the door shut, until it is beaten. */
  guard: boolean;
  /** How many stood around when the player came. */
  private first = 0;
  private timer = 0;
  private calls = 0;

  constructor(
    spot: PackSpot,
    layer: number,
    depth: number,
    seed: number,
    night: number,
    beaten = false,
    fallen = false,
    share = 1,
  ) {
    this.spot = spot;
    this.depth = depth;
    this.crowd = HORDE.crowd(dangerOf(layer, depth)) * share;
    this.champion = beaten ? null : (spot.champion ?? null);
    this.guard = !fallen && spot.guard === true;
    this.gather(seed, night);
  }

  /** Somebody here still keeps the door shut. */
  get strong(): boolean {
    return this.champion !== null || this.guard;
  }

  /**
   * Nobody comes back after a rest. Small groups count when all of them are beaten, so nobody has to clear a corner
   * twice. Around a strong one and beside it every single enemy counts: each try gets a step further.
   */
  get stays(): boolean {
    if (this.members.length === 0) return false;
    return this.counts
      ? this.survivors.length < this.members.length
      : !!this.spot.small && this.survivors.length === 0;
  }

  /** Is every single one of them beaten for good? */
  private get counts(): boolean {
    const { beside, guard, champion } = this.spot;
    return beside === true || guard === true || champion !== undefined;
  }

  /**
   * New enemies move in. After a fall nobody does: whoever was beaten stays down, and a strong one keeps a part of
   * its wounds. So each try gets a step further, and nobody has to fight the whole way back once more.
   */
  gather(seed: number, night: number, fell = false): void {
    this.awake = false;
    if (this.stays || fell) {
      this.members = this.members.filter((m) => !m.called);
      for (const m of this.members) {
        const { body } = m;
        if (!fell) m.hurt = 0;
        else if ((m.guard || m.champion) && body) m.hurt = (1 - body.health / body.maxHealth) * HORDE.wounds;
        m.body = null;
      }
      return;
    }
    const { kinds, elite, beside } = this.spot;
    // Whoever stays has to be the same after every rest.
    const rng = new Rng(hash(`${seed}/${this.spot.id}/${this.counts ? 0 : night}`), 11);
    const { crowd } = this;
    const { champion } = this.spot;
    const guard = this.spot.guard ? this.leader(seed) : null;
    const leader = guard?.kind ?? (champion && CHAMPIONS[champion].kind);
    this.members = planEncounter(rng, {
      budget: budgetOf(this.spot) * crowd,
      kinds: beside ? light(kinds) : kinds,
      elite: elite ?? false,
      crowd,
      ...(leader && { leader }),
    }).flatMap((g) =>
      Array.from({ length: g.count }, () => ({
        kind: g.kind,
        alive: true,
        body: null,
        ...(g.elite ? { elite: g.elite } : {}),
      })),
    );
    // Whoever led them keeps the first place, even if nobody stands there any more. Saved games count on it.
    if (champion)
      this.members.unshift({
        ...{ kind: CHAMPIONS[champion].kind, champion, body: null },
        alive: this.champion !== null,
      });
    if (guard) this.members.unshift(guard);
  }

  /** One of the stronger ones, bigger than any elite. It is the same one after every rest. */
  private leader(seed: number): Member {
    const rng = new Rng(hash(`${seed}/${this.spot.id}/guard`), 11);
    const able = this.spot.kinds.filter(
      (k) => !ENEMIES[k].plain && ENEMIES[k].role !== 'support' && ENEMIES[k].cost >= ELITE.guard.from,
    );
    // The heavier, the likelier. But not always the same golem in front of every door.
    const weight = (k: EnemyKind): number => Math.min(ENEMIES[k].cost, ELITE.guard.most);
    const { bearer } = this.spot;
    const kinds = bearer ? [bearer] : able.length > 0 ? able : this.spot.kinds;
    let at = rng.range(
      0,
      kinds.reduce((sum, k) => sum + weight(k), 0),
    );
    let kind = kinds[0];
    for (const k of kinds) {
      kind = k;
      at -= weight(k);
      if (at <= 0) break;
    }
    const fitting = ELITE_MODIFIERS.filter(
      (m) => !(ENEMIES[kind].flying && m === 'cursedGround') && !(kind === 'powder' && m === 'vampiric'),
    );
    return { kind, elite: rng.pick(fitting), guard: true, alive: this.guard, body: null };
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

  /** Something was so loud that nobody here still stands around. */
  rouse(world: World): void {
    if (this.awake) return;
    this.awake = true;
    this.first = this.calls = 0;
    this.timer = HORDE.gap;
    for (const m of this.members) {
      if (!m.alive) continue;
      if (this.first >= HORDE.standing) break;
      this.first++;
      this.appear(world, m);
    }
  }

  step(world: World, dt: number): void {
    const { x, z, radius, id } = this.spot;
    const p = world.player;
    const d = Math.hypot(p.x - x, p.z - z);
    if (!this.awake) {
      if (d <= PACK.wake + radius) this.rouse(world);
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
        if (m.guard) {
          this.guard = false;
          world.realm?.felled(world, this, m.body);
        }
        m.body = null;
        fell ||= !m.called;
        continue;
      }
      left++;
      if (m.champion || m.guard) leader = m.body;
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
    const small = (k: Member['kind']): boolean =>
      ENEMIES[k].cost < CHAMPION.light && ENEMIES[k].role !== 'support';
    // If only heavy ones live here, the small ones of the layer come. Never a second wall of shields.
    const light = this.spot.kinds.filter(small);
    const kinds = light.length > 0 ? light : kindsOf(world.look).filter(small);
    for (let i = this.reserve; i < CHAMPION.help; i++) {
      this.members.push({
        kind: world.encounterRng.pick(kinds),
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
    const { x, z, radius, id, small = false } = this.spot;
    const at = rises ?? this.placeAtHome(world, m.champion || m.guard ? 0.3 : 1);
    const { cost } = ENEMIES[m.kind];
    m.body = world.spawn(m.kind, at.x, at.z, {
      floor: this.depth,
      home: { pack: id, x, z, radius, small },
      ...(rises && { rises: true }),
      ...(m.elite && { elite: m.elite }),
      ...(m.guard && { guard: true, size: ELITE.guard.size(cost), health: ELITE.guard.health(cost) }),
      ...(m.champion && { champion: m.champion }),
    });
    if (m.hurt) m.body.health = Math.ceil(m.body.maxHealth * (1 - m.hurt));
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
