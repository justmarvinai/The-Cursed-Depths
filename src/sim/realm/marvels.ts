import { enemyHealthScale } from '../../content/balance.ts';
import type { MarvelSpot } from '../../content/map.ts';
import { BASIN, BUD, GAS, MIRROR, THIN_ICE } from '../../content/marvels.ts';
import { angleOf, lerp } from '../../shared/math.ts';
import { Rng } from '../../shared/rng.ts';
import { hazardHit, TICK } from '../combat/hitSource.ts';
import type { Enemy } from '../entities/enemy.ts';
import { addShards } from '../quests/rewards.ts';
import type { World } from '../world.ts';
import { hash } from './packs.ts';

/** `still`: nothing happens. `warns`: it is about to. `acts`: it does. `rests`: used up for a while. */
export type MarvelPhase = 'still' | 'warns' | 'acts' | 'rests';
export type MarvelWhat =
  /** Firedamp: a spark, the bang, and it is back. */
  | 'lit'
  | 'blows'
  | 'back'
  /** The bird in its cage: at ease, and beside itself. */
  | 'sings'
  | 'panics'
  /** Buds: they drink, open, do what they do, and wither. Or somebody has no blood to spare. */
  | 'drinks'
  | 'opens'
  | 'shoots'
  | 'wilts'
  | 'refuses'
  /** Thin ice. */
  | 'cracks'
  | 'breaks'
  | 'closes'
  /** White-hot iron: in the basin, and when the blade is cold again. */
  | 'dips'
  | 'cools'
  /** The black mirror: whispers behind the glass, through it, a soul, all of them, and back. */
  | 'calls'
  | 'enters'
  | 'soul'
  | 'whole'
  | 'leaves';

export interface Marvel {
  readonly spot: MarvelSpot;
  phase: MarvelPhase;
  /** Seconds in this phase, and until the next shot. */
  t: number;
  next: number;
  /** Where a thorn flies to. */
  aim: { x: number; z: number; t: number; enemy: number } | null;
  /** Its gift has been taken: a flower that healed, or a mirror without souls. */
  spent: boolean;
}

/** Metres in which the bird and the whispers can be heard. */
const HEARD = 8;

/** A lost soul on the other side. */
export interface LostSoul {
  x: number;
  z: number;
  found: boolean;
}

/** What only one stage has: firedamp, blood blossoms, thin ice, white-hot iron and black mirrors. */
export class Marvels {
  readonly list: Marvel[];
  /** The souls behind the mirror through which the hero went. */
  souls: LostSoul[] = [];
  private through: Marvel | null = null;

  constructor(spots: readonly MarvelSpot[]) {
    this.list = spots.map((spot) => ({ spot, phase: 'still', t: 99, next: 0, aim: null, spent: false }));
  }

  private say(
    world: World,
    m: Marvel,
    what: MarvelWhat,
    more: { x?: number; z?: number; duration?: number } = {},
  ): void {
    const { id, kind, x, z, r, bud } = m.spot;
    world.emit({
      ...{ type: 'marvel', marvel: id, kind, what, x, z, r, bud: bud ?? null, duration: 0 },
      ...more,
    });
  }

  private turn(m: Marvel, phase: MarvelPhase): void {
    m.phase = phase;
    m.t = 0;
  }

  offer(
    world: World,
    offer: (use: 'bud' | 'basin' | 'mirror', id: string, x: number, z: number, reach: number) => void,
  ): void {
    for (const { spot, phase, spent } of this.list) {
      const { kind, id, x, z } = spot;
      if (phase !== 'still' || (spent && kind === 'bud')) continue;
      if (kind === 'bud') offer(kind, id, x, z, BUD.reach);
      else if (kind === 'basin') offer(kind, id, x, z, BASIN.reach);
      else if (kind === 'mirror' && world.player.beyond <= 0) offer(kind, id, x, z, MIRROR.reach);
    }
  }

  use(world: World, id: string): void {
    const m = this.list.find((o) => o.spot.id === id);
    if (m?.phase !== 'still' || (m.spent && m.spot.kind === 'bud')) return;
    const { player: p } = world;
    const { x, z, kind } = m.spot;
    p.facing = p.pfacing = angleOf(x - p.x, z - p.z);
    if (kind === 'bud') {
      if (p.health <= p.maxHealth * BUD.least) {
        this.say(world, m, 'refuses');
        return;
      }
      if (!world.cheats.godMode) p.health -= Math.round(p.maxHealth * BUD.costs);
      this.turn(m, 'warns');
      this.say(world, m, 'drinks', { duration: BUD.opens });
    } else if (kind === 'basin') {
      p.whiteHot = BASIN.lasts;
      this.turn(m, 'rests');
      this.say(world, m, 'dips', { duration: BASIN.lasts });
    } else if (kind === 'mirror') this.enter(world, m);
  }

  /** A strong blow of the hero: steel on rock makes sparks, and ice is only ice. */
  strike(world: World, x: number, z: number): void {
    for (const m of this.list) {
      const { spot } = m;
      if (Math.hypot(spot.x - x, spot.z - z) > spot.r) continue;
      if (spot.kind === 'gas') this.light(world, m);
      else if (spot.kind === 'ice') this.crack(world, m);
    }
  }

  /** Something explodes here. */
  blast(world: World, x: number, z: number, radius: number): void {
    for (const m of this.list) {
      const { spot } = m;
      if (Math.hypot(spot.x - x, spot.z - z) > spot.r + radius * 0.7) continue;
      if (spot.kind === 'gas') this.light(world, m);
      else if (spot.kind === 'ice') this.crack(world, m);
    }
  }

  private light(world: World, m: Marvel): void {
    if (m.phase !== 'still') return;
    this.turn(m, 'warns');
    this.say(world, m, 'lit', { duration: GAS.fuse });
  }

  private crack(world: World, m: Marvel): void {
    if (m.phase !== 'still') return;
    this.turn(m, 'warns');
    this.say(world, m, 'cracks', { duration: THIN_ICE.cracks });
  }

  /** Is the hero in water that was ice a moment ago? The picture and the feet want to know. */
  wades(x: number, z: number): boolean {
    return this.list.some(
      ({ spot, phase }) =>
        spot.kind === 'ice' && phase === 'acts' && Math.hypot(spot.x - x, spot.z - z) < spot.r,
    );
  }

  step(world: World, dt: number): void {
    const { player: p } = world;
    for (const m of this.list) {
      m.t += dt;
      if (m.phase !== 'warns' && (m.spot.kind === 'gas' || m.spot.kind === 'mirror'))
        this.speak(world, m, dt);
      const { kind } = m.spot;
      if (kind === 'gas') this.stepGas(world, m);
      else if (kind === 'bud') this.stepBud(world, m, dt);
      else if (kind === 'ice') this.stepIce(world, m, dt);
      else if (m.phase === 'rests' && m.t > (kind === 'basin' ? BASIN.rests : MIRROR.rests)) {
        this.turn(m, 'still');
        this.say(world, m, 'back');
      }
    }
    if (p.whiteHot > 0 && p.state !== 'dead') {
      p.whiteHot = Math.max(0, p.whiteHot - dt);
      const floor = p.maxHealth * BASIN.least;
      if (p.health > floor && !world.cheats.godMode)
        p.health = Math.max(floor, p.health - p.maxHealth * BASIN.costs * dt);
      const basin = this.list.find((m) => m.spot.kind === 'basin');
      if (p.whiteHot === 0 && basin) this.say(world, basin, 'cools', { x: p.x, z: p.z });
    }
    if (p.beyond > 0) this.stepBeyond(world, dt);
  }

  /** The bird warns whoever walks into the gas, and somebody whispers behind the glass. */
  private speak(world: World, m: Marvel, dt: number): void {
    const { spot, phase } = m;
    const { player: p } = world;
    const d = Math.hypot(p.x - spot.x, p.z - spot.z);
    if (d > spot.r + HEARD || p.state === 'dead') return;
    m.next -= dt;
    const bad = spot.kind === 'gas' && phase === 'still' && d < spot.r + 1.2;
    if (m.next > (bad && m.next > 1.3 ? 1.3 : 0)) return;
    if (spot.kind === 'mirror') {
      m.next = 9;
      if (phase === 'still') this.say(world, m, 'calls');
      return;
    }
    m.next = bad ? 1.3 : 6.5 + (Math.abs(spot.x * 7) % 3);
    const [x, z] = spot.bird ?? [spot.x, spot.z];
    this.say(world, m, bad ? 'panics' : 'sings', { x, z });
  }

  // ---- Firedamp

  private stepGas(world: World, m: Marvel): void {
    const { x, z, r } = m.spot;
    if (m.phase === 'still') {
      // Whoever burns is a torch.
      const { player: p } = world;
      const burns =
        (p.blaze.left > 0 && Math.hypot(p.x - x, p.z - z) < r) ||
        (p.whiteHot > 0 && Math.hypot(p.x - x, p.z - z) < r) ||
        world.enemies.some((e) => e.targetable && e.status.burn > 0 && Math.hypot(e.x - x, e.z - z) < r);
      if (burns) this.light(world, m);
    } else if (m.phase === 'warns' && m.t >= GAS.fuse) {
      this.turn(m, 'rests');
      this.explode(world, m);
    } else if (m.phase === 'rests' && m.t >= GAS.rests) {
      this.turn(m, 'still');
      this.say(world, m, 'back');
    }
  }

  private explode(world: World, m: Marvel): void {
    const { x, z, r } = m.spot;
    const { player: p } = world;
    this.say(world, m, 'blows');
    const share = (d: number): number => lerp(1, GAS.rim, Math.min(1, d / r));
    const far = Math.hypot(p.x - x, p.z - z);
    if (far < r) {
      const angle = far > 0.05 ? angleOf(p.x - x, p.z - z) : p.facing + Math.PI;
      p.takeHit(world, p.maxHealth * GAS.player * share(far), angle, true, { element: 'fire', blast: true });
    }
    this.everybody(world, x, z, r, (e, d) => {
      const part = e.elite ? GAS.elite : GAS.enemy;
      e.takeHit(
        world,
        Math.round(e.maxHealth * part * share(d)),
        false,
        hazardHit(GAS.knockback),
        angleOf(e.x - x, e.z - z),
        'hazard',
        'fire',
      );
    });
    world.hazards.light(world, x, z, r);
    world.realm?.blast(world, x, z, r);
    world.bombs.shake(x, z, r);
  }

  /** All enemies in a circle, except bosses. Those who are born while it happens are not part of it. */
  private everybody(
    world: World,
    x: number,
    z: number,
    r: number,
    then: (e: Enemy, d: number) => void,
  ): void {
    const count = world.enemies.length;
    for (let i = 0; i < count; i++) {
      const e = world.enemies[i];
      if (!e?.targetable || e.def.role === 'boss') continue;
      const d = Math.hypot(e.x - x, e.z - z);
      if (d < r + e.radius * 0.4) then(e, d);
    }
  }

  // ---- Blood blossoms

  private stepBud(world: World, m: Marvel, dt: number): void {
    const { bud = 'thorns', x, z } = m.spot;
    if (m.phase === 'warns' && m.t >= BUD.opens) {
      this.turn(m, 'acts');
      m.next = 0;
      this.say(world, m, 'opens', { duration: BUD[bud].lasts });
      if (bud === 'sleep')
        this.everybody(world, x, z, BUD.sleep.radius, (e) =>
          e.daze(world, e.elite ? BUD.sleep.elite : BUD.sleep.seconds),
        );
    } else if (m.phase === 'acts') {
      if (bud === 'thorns') this.shoot(world, m, dt);
      else if (bud === 'nectar') {
        const { player: p } = world;
        if (p.state !== 'dead' && Math.hypot(p.x - x, p.z - z) < BUD.nectar.radius)
          p.mend(BUD.nectar.heals * dt);
      }
      if (m.t < BUD[bud].lasts) return;
      m.aim = null;
      m.spent = bud === 'nectar';
      this.turn(m, 'rests');
      this.say(world, m, 'wilts');
    } else if (m.phase === 'rests' && m.t >= BUD[bud].rests) {
      this.turn(m, 'still');
      this.say(world, m, 'back');
    }
  }

  private shoot(world: World, m: Marvel, dt: number): void {
    const { x, z } = m.spot;
    const { every, range, damage, flies } = BUD.thorns;
    if (m.aim) {
      m.aim.t += dt;
      if (m.aim.t < flies) return;
      const e = world.enemies.find((o) => o.id === m.aim?.enemy);
      m.aim = null;
      if (e?.targetable)
        e.takeHit(
          world,
          Math.round(damage * enemyHealthScale(world.layer, world.floor)),
          false,
          TICK,
          angleOf(e.x - x, e.z - z),
          'hazard',
        );
    }
    m.next -= dt;
    if (m.next > 0) return;
    let best: Enemy | null = null;
    let near: number = range;
    for (const e of world.enemies) {
      const d = Math.hypot(e.x - x, e.z - z);
      if (!e.targetable || d > near || !world.field.lineClear(x, z, e.x, e.z, 0.1)) continue;
      [best, near] = [e, d];
    }
    if (!best) {
      m.next = 0.15;
      return;
    }
    m.next = every;
    m.aim = { x: best.x, z: best.z, t: 0, enemy: best.id };
    this.say(world, m, 'shoots', { x: best.x, z: best.z, duration: flies });
  }

  // ---- Thin ice

  private stepIce(world: World, m: Marvel, dt: number): void {
    const { x, z, r } = m.spot;
    const { player: p } = world;
    if (m.phase === 'warns' && m.t >= THIN_ICE.cracks) {
      this.turn(m, 'acts');
      this.say(world, m, 'breaks', { duration: THIN_ICE.open });
      const far = Math.hypot(p.x - x, p.z - z);
      if (far < r)
        p.takeHit(
          world,
          p.maxHealth * THIN_ICE.player,
          far > 0.05 ? angleOf(p.x - x, p.z - z) : p.facing,
          true,
          {
            element: 'frost',
            chill: THIN_ICE.chill,
          },
        );
      this.everybody(world, x, z, r, (e) => {
        if (e.def.flying) return;
        const part = e.elite ? THIN_ICE.elite : THIN_ICE.enemy;
        const angle = angleOf(e.x - x, e.z - z);
        e.takeHit(
          world,
          Math.round(e.maxHealth * part),
          false,
          hazardHit(THIN_ICE.knockback),
          angle,
          'hazard',
          'frost',
        );
        if (e.elite) e.status.add(world, e, 'frost', 2);
        else e.status.freeze(world, e);
      });
    } else if (m.phase === 'acts') {
      // Icy water up to the knees
      if (p.state !== 'dead' && p.lift < 0.2 && Math.hypot(p.x - x, p.z - z) < r)
        p.chill.add(world, THIN_ICE.bites * dt);
      for (const e of world.enemies)
        if (e.targetable && !e.def.flying && Math.hypot(e.x - x, e.z - z) < r)
          e.status.chillTime = Math.max(e.status.chillTime, 0.5);
      if (m.t < THIN_ICE.open) return;
      this.turn(m, 'rests');
      this.say(world, m, 'closes', { duration: THIN_ICE.closes });
    } else if (m.phase === 'rests' && m.t >= THIN_ICE.closes) this.turn(m, 'still');
  }

  // ---- The black mirror

  private enter(world: World, m: Marvel): void {
    const { player: p, realm, field, flow } = world;
    if (!realm) return;
    p.beyond = MIRROR.lasts;
    this.through = m;
    this.turn(m, 'acts');
    this.souls = [];
    // Without its souls it is still a way to vanish.
    if (!m.spent) {
      const rng = new Rng(hash(`${realm.seed}/${m.spot.id}`), 61);
      const { near, far, souls } = MIRROR;
      for (let i = 0; i < 400 && this.souls.length < souls; i++) {
        const a = rng.range(0, Math.PI * 2);
        const d = rng.range(near, far);
        const [x, z] = [m.spot.x + Math.sin(a) * d, m.spot.z + Math.cos(a) * d];
        if (field.distance(x, z) < 0.6 || field.dry(x, z) < 0.6 || field.pondDistance(x, z) > -0.3) continue;
        if (flow.steps(x, z) > d * 2.4 + 6) continue;
        if (this.souls.some((s) => Math.hypot(s.x - x, s.z - z) < 3.2)) continue;
        this.souls.push({ x, z, found: false });
      }
    }
    // Whoever was after the hero stands there and does not understand.
    for (const e of world.enemies) if (e.engaged) e.mind?.loses(world, e);
    this.say(world, m, 'enters', { duration: MIRROR.lasts });
  }

  private stepBeyond(world: World, dt: number): void {
    const { player: p, realm } = world;
    const m = this.through;
    p.beyond = Math.max(0, p.beyond - dt);
    if (!m || !realm || p.state === 'dead') {
      p.beyond = 0;
      return;
    }
    let left = 0;
    for (const s of this.souls) {
      if (s.found) continue;
      if (Math.hypot(s.x - p.x, s.z - p.z) > MIRROR.takes) {
        left++;
        continue;
      }
      s.found = true;
      p.mend(MIRROR.heals);
      this.say(world, m, 'soul', { x: s.x, z: s.z });
    }
    if (left === 0 && this.souls.length > 0) {
      const { x, z } = p;
      this.souls = [];
      m.spent = true;
      this.say(world, m, 'whole', { x, z });
      addShards(world, MIRROR.shards, x, z);
      realm.scatter(world, x, z + 0.6, MIRROR.gold);
    }
    // The first blow brings the hero back.
    if (p.state === 'attack' || p.beyond === 0) this.leave(world, m);
  }

  private leave(world: World, m: Marvel): void {
    const { player: p } = world;
    p.beyond = 0;
    this.souls = [];
    this.through = null;
    this.turn(m, 'rests');
    this.say(world, m, 'leaves', { x: p.x, z: p.z });
  }
}
