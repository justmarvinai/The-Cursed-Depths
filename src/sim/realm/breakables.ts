import { enemyHealthScale } from '../../content/balance.ts';
import { BLOW, BREAKABLES, type Breakable, HIDDEN_WEAPON, SPOILS, TOPPLE } from '../../content/breakables.ts';
import type { GameMap } from '../../content/map.ts';
import { PROP_COLLIDERS, type PropPlacement } from '../../content/rooms/types.ts';
import type { AttackWeight } from '../../content/weapons.ts';
import { angleDelta, angleOf, clamp, dirX, dirZ } from '../../shared/math.ts';
import { Rng } from '../../shared/rng.ts';
import { hazardHit } from '../combat/hitSource.ts';
import type { World } from '../world.ts';
import { pack, unpack } from './fog.ts';
import { hash } from './packs.ts';

/** One thing of the surroundings that can be broken. */
export interface Brittle {
  /** Its number in the list of props of the map. */
  readonly prop: number;
  readonly place: PropPlacement;
  readonly kind: Breakable;
  readonly radius: number;
  /** What stands on it falls with it. */
  readonly riders: readonly number[];
  tough: number;
  broken: boolean;
}

/** A pillar on its way down. */
interface Falling {
  kind: PropPlacement['kind'];
  turn: number;
  x: number;
  z: number;
  angle: number;
  t: number;
}

/** Keys in the list of what a swing has already met. */
const KEY = -100_000;
/** Metres. What stands higher than this stands on something else. */
const RAISED = 0.3;

/** Crates, barrels, stones and pillars: whatever a blow can break, and what falls out of it. */
export class Breakables {
  readonly list: Brittle[] = [];
  readonly falling: Falling[] = [];
  private readonly map: GameMap;

  constructor(world: World, map: GameMap, saved?: string) {
    this.map = map;
    const halls = (map.realm?.bosses ?? []).map((b) => b.hall);
    map.props.forEach((place, prop) => {
      const kind = BREAKABLES[place.kind];
      const y = place.y ?? 0;
      if (!kind || y > 0.6) return;
      const { x, z } = place;
      // Bosses build and break their halls themselves, and a lamp must not hang in the air.
      if (halls.some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1)) return;
      if (map.lights.some((l) => Math.hypot(l.x - x, l.z - z) < 0.75)) return;
      const shape = PROP_COLLIDERS[place.kind];
      const size = shape && ('r' in shape ? shape.r : (shape.w + shape.d) / 2);
      const radius = (kind.reach ?? size ?? 0.4) * (place.scale ?? 1);
      const riders: number[] = [];
      map.props.forEach((o, i) => {
        const up = (o.y ?? 0) - y;
        if (i !== prop && up > RAISED && up < 1.7 && Math.hypot(o.x - x, o.z - z) < radius + 0.25)
          riders.push(i);
      });
      this.list.push({ prop, place, kind, radius, riders, tough: kind.tough, broken: false });
    });
    const gone = saved ? unpack(saved, this.list.length) : null;
    this.list.forEach((b, i) => {
      b.broken = gone?.[i] === 1;
      // The collision map may have been used by another game before.
      world.field.setGone(b.place, b.broken);
    });
  }

  /** Which ones are broken, packed. Nothing at all as long as everything stands. */
  save(): string {
    if (!this.list.some((b) => b.broken)) return '';
    return pack(Uint8Array.from(this.list, (b) => (b.broken ? 1 : 0)));
  }

  /** Numbers of all props that are not there any more. */
  get missing(): number[] {
    return this.list.filter((b) => b.broken).flatMap((b) => [b.prop, ...b.riders]);
  }

  step(world: World, dt: number): void {
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const f = this.falling[i];
      f.t += dt;
      if (f.t < TOPPLE.time) continue;
      this.falling.splice(i, 1);
      this.crush(world, f);
    }
  }

  /** The player's blade meets things. Returns true if the hand should feel it. */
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
    let felt = false;
    this.list.forEach((b, i) => {
      if (b.broken) return;
      const dx = b.place.x - x;
      const dz = b.place.z - z;
      if (Math.abs(dx) > 6 || Math.abs(dz) > 6 || done.has(KEY - i)) return;
      const d = Math.hypot(dx, dz);
      if (d > reach + b.radius) return;
      const margin = d < 0.9 ? 1 : Math.asin(clamp(b.radius / d, 0, 1)) + 0.05;
      const angle = angleOf(dx, dz);
      const rel = angleDelta(facing, angle);
      if (rel < lo - margin || rel > hi + margin) return;
      done.add(KEY - i);
      if (this.hurt(world, b, BLOW[weight], angle) && b.kind.stuff !== 'plant') felt = true;
    });
    return felt;
  }

  /** Something explodes or crashes here. */
  blast(world: World, x: number, z: number, radius: number): void {
    for (const b of this.list) {
      const dx = b.place.x - x;
      const dz = b.place.z - z;
      if (!b.broken && Math.hypot(dx, dz) < radius + b.radius)
        this.hurt(world, b, BLOW.blast, angleOf(dx, dz));
    }
  }

  /** Returns true if it broke. */
  private hurt(world: World, b: Brittle, power: number, angle: number): boolean {
    // Whatever stands in a hidden room is safe behind its rock.
    if (world.field.wallDistance(b.place.x, b.place.z) < -0.5) return false;
    b.tough -= power;
    const { x, z } = b.place;
    const broken = b.tough <= 0;
    world.emit({
      ...{ type: 'smash', x, z, angle, broken, stuff: b.kind.stuff, prop: b.prop, size: b.radius },
      riders: broken ? b.riders : [],
      falls: b.kind.falls ?? false,
    });
    if (!broken) return false;
    b.broken = true;
    world.field.setGone(b.place, true);
    if (b.kind.falls) this.falling.push({ kind: b.place.kind, turn: b.place.turn ?? 0, x, z, angle, t: 0 });
    this.spill(world, b);
    return true;
  }

  /** The same crate holds the same thing in the same game, however often somebody tries. */
  private spill(world: World, b: Brittle): void {
    const { holds } = b.kind;
    const { realm } = world;
    if (!holds || !realm) return;
    const { gold, amount, piece, potion, treasure } = SPOILS[holds];
    const rng = new Rng(hash(`${realm.seed}/${this.map.id}/${b.prop}`), 17);
    const { x, z } = b.place;
    let luck = rng.next();
    if (luck < treasure) {
      const legendary = rng.chance(HIDDEN_WEAPON.legendary);
      const rarity = legendary ? 'legendary' : 'epic';
      world.loot.from(world, rng, 'chest', x, z, realm.placeAt(x, z).depth + HIDDEN_WEAPON.ahead, {
        slot: 'weapon',
        rarity,
      });
      world.emit({ type: 'treasure', x, z });
      return;
    }
    luck -= treasure;
    if (luck < potion) world.dropPotion(x, z);
    else if (luck < potion + piece) world.loot.from(world, rng, 'crate', x, z, realm.placeAt(x, z).depth, {});
    else if (luck < potion + piece + gold) realm.scatter(world, x, z, rng.range(amount[0], amount[1]));
  }

  private crush(world: World, f: Falling): void {
    const [dx, dz] = [dirX(f.angle), dirZ(f.angle)];
    world.emit({ type: 'toppled', x: f.x, z: f.z, angle: f.angle });
    for (const e of world.enemies) {
      if (!e.targetable) continue;
      const along = clamp((e.x - f.x) * dx + (e.z - f.z) * dz, 0, TOPPLE.length);
      const off = Math.hypot(e.x - f.x - dx * along, e.z - f.z - dz * along);
      if (off > TOPPLE.half + e.radius) continue;
      const amount = TOPPLE.damage * enemyHealthScale(world.layer, world.floor);
      e.takeHit(world, Math.round(amount), false, hazardHit(TOPPLE.knockback), f.angle, 'hazard');
    }
    const [x, z] = [f.x + dx * TOPPLE.length * 0.75, f.z + dz * TOPPLE.length * 0.75];
    // It takes crates and stones with it.
    this.blast(world, x, z, 0.9);
    this.blast(world, f.x + dx * 1.1, f.z + dz * 1.1, 0.6);
  }
}
