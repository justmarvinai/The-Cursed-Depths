import { CART, STANDING_CART as RULES } from '../../content/hazards.ts';
import type { GameMap } from '../../content/map.ts';
import type { PropPlacement } from '../../content/rooms/types.ts';
import type { AttackWeight } from '../../content/weapons.ts';
import { angleDelta, angleOf, dirX, dirZ } from '../../shared/math.ts';
import { RailPath } from '../../shared/rail.ts';
import { Rng } from '../../shared/rng.ts';
import { addShards } from '../quests/rewards.ts';
import { hash } from '../realm/packs.ts';
import type { World } from '../world.ts';
import type { RoomField } from './field.ts';
import { runOver } from './hazards.ts';

const RAD = Math.PI / 180;
/** Marks one of the carts in the list of what a swing has already met. */
const KEY = -8000;

/** The rails it stands on, and where on them. */
interface OnRails {
  path: RailPath;
  s: number;
  /** Which of the two ends lies behind bars. At the other one the cart rolls on without rails. */
  shut: readonly [boolean, boolean];
}

export interface StandingCart {
  readonly id: string;
  /** Its place in the list of all things of the map. */
  readonly prop: number;
  readonly place: PropPlacement;
  /** It lies on its side or stands between rocks: nobody can push it, but there may be something in it. */
  readonly stuck: boolean;
  readonly rails: OnRails | null;
  /** `gone` is broken or, for one that is stuck, empty. */
  state: 'stands' | 'rolls' | 'gone';
  x: number;
  z: number;
  px: number;
  pz: number;
  /** Where it rolls to. */
  angle: number;
  speed: number;
  /** Seconds and metres since somebody pushed it. */
  t: number;
  far: number;
  /** On rails: which way. */
  dir: 1 | -1;
  /** It has left its rails. */
  loose: boolean;
  readonly struck: Set<number>;
}

const at = { x: 0, z: 0, angle: 0 };

/** Metres of free ground in this direction. Only rock counts, everything else breaks or stops the cart. */
function room(field: RoomField, x: number, z: number, angle: number): number {
  let far = 0.4;
  while (far < 12 && field.wallDistance(x + dirX(angle) * far, z + dirZ(angle) * far) > RULES.half)
    far += 0.3;
  return far;
}

/** The rails under a cart that stands along them. */
function railsUnder(map: GameMap, p: PropPlacement): OnRails | null {
  for (const track of map.tracks) {
    if (track.carts) continue;
    const path = new RailPath(track.points, 240);
    const step = path.length / (path.points.length - 1);
    const i = path.points.reduce(
      (best, q, k, all) =>
        Math.hypot(q.x - p.x, q.z - p.z) < Math.hypot(all[best].x - p.x, all[best].z - p.z) ? k : best,
      0,
    );
    const { x, z } = path.points[i];
    if (Math.hypot(x - p.x, z - p.z) > RULES.rails) continue;
    path.at(i * step, at);
    const off = Math.abs(angleDelta(at.angle, (p.turn ?? 0) * RAD + Math.PI / 2));
    if (Math.min(off, Math.PI - off) < 0.45)
      return { path, s: i * step, shut: [!!track.dens?.[0], !!track.dens?.[1]] };
  }
  return null;
}

/** Mine carts that stand around. A push or a heavy blow sends them off, and whoever is in the way regrets it. */
export class Carts {
  readonly list: StandingCart[] = [];

  constructor(map: GameMap, field: RoomField) {
    map.props.forEach((place, prop) => {
      if (place.kind !== 'mineCart' || (place.y ?? 0) > 0.6) return;
      const { x, z } = place;
      const angle = (place.turn ?? 0) * RAD + Math.PI / 2;
      const rails = map.village || place.tilt ? null : railsUnder(map, place);
      const way = Math.max(room(field, x, z, angle), room(field, x, z, angle + Math.PI));
      this.list.push({
        ...{ id: `${map.id}-cart${this.list.length}`, prop, place, rails, angle },
        // In the village somebody would stand in the way.
        stuck: !rails && (!!map.village || !!place.tilt || way < RULES.shortest),
        ...{
          state: 'stands',
          x,
          z,
          px: x,
          pz: z,
          speed: 0,
          t: 0,
          far: 0,
          dir: 1,
          loose: !rails,
          struck: new Set(),
        },
      });
    });
  }

  /** Whatever was used before the game was saved is gone. In another game in the same level it stands again. */
  recall(field: RoomField, done: readonly string[]): void {
    for (const c of this.list) {
      if (done.includes(c.id)) c.state = 'gone';
      field.setGone(c.place, c.state === 'gone' && !c.stuck);
    }
  }

  get done(): string[] {
    return this.list.filter((c) => c.state !== 'stands').map((c) => c.id);
  }

  offer(offer: (use: 'cart' | 'load', id: string, x: number, z: number, reach: number) => void): void {
    for (const c of this.list)
      if (c.state === 'stands') offer(c.stuck ? 'load' : 'cart', c.id, c.x, c.z, RULES.reach);
  }

  /** Where a cart would go if somebody pushed it from here. */
  aim(c: StandingCart, field: RoomField, x: number, z: number): { angle: number; dir: 1 | -1 } {
    const from = angleOf(c.x - x, c.z - z);
    if (c.rails) {
      c.rails.path.at(c.rails.s, at);
      const dir = Math.cos(angleDelta(from, at.angle)) >= 0 ? 1 : -1;
      return { angle: dir === 1 ? at.angle : at.angle + Math.PI, dir };
    }
    const axis = (c.place.turn ?? 0) * RAD + Math.PI / 2;
    const [ahead, back] =
      Math.cos(angleDelta(from, axis)) >= 0 ? [axis, axis + Math.PI] : [axis + Math.PI, axis];
    // Nobody pushes a cart against the rock right behind it.
    const blocked = room(field, c.x, c.z, ahead) < RULES.shortest;
    return { angle: blocked ? back : ahead, dir: 1 };
  }

  /** The key was pressed next to a cart. */
  use(world: World, id: string): void {
    const c = this.list.find((o) => o.id === id);
    if (c?.state !== 'stands') return;
    const p = world.player;
    p.facing = p.pfacing = angleOf(c.x - p.x, c.z - p.z);
    if (!c.stuck) {
      p.leanOn(id);
      return;
    }
    if (world.realm) c.state = 'gone';
    world.emit({ type: 'cart', phase: 'searched', cart: c.prop, x: c.x, z: c.z, angle: c.angle });
    this.spill(world, c);
  }

  /** The hero leans against it with all their weight. */
  shove(world: World, id: string): void {
    const c = this.list.find((o) => o.id === id);
    if (c) this.launch(world, c, world.player.x, world.player.z);
  }

  private launch(world: World, c: StandingCart, fromX: number, fromZ: number): void {
    if (c.state !== 'stands' || c.stuck) return;
    const { angle, dir } = this.aim(c, world.field, fromX, fromZ);
    c.state = 'rolls';
    c.angle = angle;
    c.dir = dir;
    c.speed = RULES.start;
    c.t = c.far = 0;
    c.struck.clear();
    world.field.setGone(c.place, true);
    world.emit({ type: 'cart', phase: 'rolls', cart: c.prop, x: c.x, z: c.z, angle });
  }

  /** A blade meets a cart. Light blows only ring, a heavy one sends it off. */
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
    this.list.forEach((c, i) => {
      const d = Math.hypot(c.x - x, c.z - z);
      if (c.state !== 'stands' || done.has(KEY - i) || d > reach + RULES.half) return;
      const rel = angleDelta(facing, angleOf(c.x - x, c.z - z));
      if (d > 1 && (rel < lo - 0.4 || rel > hi + 0.4)) return;
      done.add(KEY - i);
      felt = true;
      if (weight === 'heavy' && !c.stuck) this.launch(world, c, x, z);
      else world.emit({ type: 'cart', phase: 'rings', cart: c.prop, x: c.x, z: c.z, angle: facing });
    });
    return felt;
  }

  /** An explosion, or another cart. */
  blast(world: World, x: number, z: number, radius: number): void {
    for (const c of this.list)
      if (c.state === 'stands' && Math.hypot(c.x - x, c.z - z) < radius + RULES.half)
        this.launch(world, c, x, z);
  }

  step(world: World, dt: number): void {
    for (const c of this.list) if (c.state === 'rolls') this.roll(world, c, dt);
  }

  private roll(world: World, c: StandingCart, dt: number): void {
    const { field, player: p } = world;
    c.px = c.x;
    c.pz = c.z;
    c.t += dt;
    c.speed =
      c.t < RULES.gains
        ? Math.min(RULES.top, c.speed + RULES.gain * dt)
        : c.speed - (c.loose ? RULES.drag : 0) * dt;
    const step = c.speed * dt;
    c.far += step;
    if (c.rails && !c.loose) {
      const { path, shut } = c.rails;
      c.rails.s += c.dir * step;
      const s = c.rails.s;
      path.at(s, at);
      c.x = at.x;
      c.z = at.z;
      c.angle = c.dir === 1 ? at.angle : at.angle + Math.PI;
      if (s <= 0.05 || s >= path.length - 0.05) {
        if (shut[c.dir === 1 ? 1 : 0]) {
          this.crash(world, c);
          return;
        }
        c.loose = true;
      }
    } else {
      c.x += dirX(c.angle) * step;
      c.z += dirZ(c.angle) * step;
    }
    const [fx, fz] = [c.x + dirX(c.angle) * RULES.nose, c.z + dirZ(c.angle) * RULES.nose];
    // It goes through crates and boards. Rock, bars and whatever is stronger than a cart end the ride.
    world.realm?.brittle.blast(world, fx, fz, RULES.breaks);
    world.hazards.light(world, fx, fz, CART.radius * 0.6);
    runOver(world, c);
    this.brush(c, p);
    // Rails were laid close to the rock here and there.
    const least = c.loose ? RULES.touch : 0.02;
    if ((c.far > 0.3 && field.dry(fx, fz) < least) || (c.t > RULES.gains && c.speed < RULES.slow))
      this.crash(world, c);
  }

  /** It never hurts whoever pushed it. They only have to make room. */
  private brush(c: StandingCart, p: World['player']): void {
    const d = Math.hypot(p.x - c.x, p.z - c.z);
    if (d > CART.radius || c.far < 0.6) return;
    const side = Math.sign(angleDelta(c.angle, angleOf(p.x - c.x, p.z - c.z))) || 1;
    p.push(c.angle + side * 1.5, RULES.nudge);
  }

  private crash(world: World, c: StandingCart): void {
    c.state = 'gone';
    const { x, z, angle } = c;
    world.emit({ type: 'cart', phase: 'crashes', cart: c.prop, x, z, angle });
    const [fx, fz] = [x + dirX(angle) * RULES.nose, z + dirZ(angle) * RULES.nose];
    // Loose stones, thin walls, and the next cart.
    world.realm?.blast(world, fx, fz, RULES.crash);
    if (!world.realm) this.blast(world, fx, fz, RULES.crash);
    this.spill(world, c);
  }

  /** What was in it. The same cart holds the same things in the same game. */
  private spill(world: World, c: StandingCart): void {
    const { realm } = world;
    if (!realm) return;
    const { gold, gems, piece, potion } = RULES.holds;
    const rng = new Rng(hash(`${realm.seed}/${c.id}`), 23);
    const spot = { x: c.x - dirX(c.angle) * 0.7, z: c.z - dirZ(c.angle) * 0.7 };
    world.field.resolve(spot, 0.5, false, true);
    const { x, z } = spot;
    realm.scatter(world, x, z, rng.range(gold[0], gold[1]));
    if (rng.next() < gems) addShards(world, 1, x, z);
    const luck = rng.next();
    if (luck < piece) world.loot.from(world, rng, 'crate', x, z, realm.placeAt(x, z).depth, {});
    else if (luck < piece + potion) world.dropPotion(x, z);
  }
}
