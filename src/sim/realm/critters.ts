import type { Spot } from '../../content/map.ts';
import { CRITTER, type CritterKind } from '../../content/wonders.ts';
import { angleDelta, angleOf, dirX, dirZ } from '../../shared/math.ts';
import { Rng } from '../../shared/rng.ts';
import type { World } from '../world.ts';

export interface Critter {
  readonly home: Spot;
  x: number;
  z: number;
  facing: number;
  /** Metres per second. */
  speed: number;
  mood: 'sits' | 'strolls' | 'flees' | 'hidden';
  /** Seconds in this mood. */
  t: number;
  /** Seconds until something new comes to its mind. */
  wait: number;
  /** 0 in its hole, 1 outside. */
  out: number;
  /** A number of its own, for size and colour. */
  readonly tint: number;
}

const RADIUS = 0.14;
/** Nobody sees what they do further away than this. */
const AWAKE = 26;

/** Small animals that live in cracks of the rock. They have nothing to do with the curse, and are afraid of everybody. */
export class Critters {
  readonly list: Critter[] = [];
  readonly kind: CritterKind;
  private readonly rng: Rng;
  private settled = false;

  constructor(kind: CritterKind, holes: readonly Spot[], seed: number) {
    this.kind = kind;
    this.rng = new Rng(seed, 61);
    const { rng } = this;
    for (const home of holes)
      for (let i = rng.int(...CRITTER.family); i > 0; i--)
        this.list.push({
          ...{ home, x: home[0] + rng.range(-0.5, 0.5), z: home[1] + rng.range(-0.1, 0.7) },
          ...{ facing: rng.range(0, 6.28), speed: 0, mood: 'sits', t: 0, wait: rng.range(0.5, 3) },
          ...{ out: 1, tint: rng.next() },
        });
  }

  /** The places are only for the hole. Whoever would sit in the rock beside it moves up. */
  private settle(field: World['field']): void {
    this.settled = true;
    for (const c of this.list) {
      field.resolve(c, RADIUS);
      if (field.dry(c.x, c.z) < 0.1) [c.x, c.z] = c.home;
    }
  }

  /** Everybody runs who is close to this. */
  private startle(world: World, c: Critter, x: number, z: number): void {
    const { rng } = this;
    c.mood = 'flees';
    c.t = 0;
    c.wait = 0;
    c.facing = angleOf(c.x - x, c.z - z) + rng.range(-0.4, 0.4);
    world.emit({ type: 'critter', kind: this.kind, x: c.x, z: c.z });
  }

  step(world: World, dt: number): void {
    const { player: p, field } = world;
    const { rng } = this;
    if (!this.settled) this.settle(field);
    const loud = p.state === 'attack' || p.state === 'dash';
    for (const c of this.list) {
      const far = Math.hypot(c.x - p.x, c.z - p.z);
      if (far > AWAKE) {
        // Behind the edge of the picture everybody goes home.
        if (c.mood !== 'sits' && far > AWAKE + 6) {
          [c.x, c.z] = c.home;
          Object.assign(c, { mood: 'sits', out: 1, speed: 0, t: 0 });
        }
        continue;
      }
      c.t += dt;
      if (c.mood === 'hidden') {
        c.out = Math.max(0, c.out - dt * 7);
        c.speed = 0;
        const { shy, far: safe } = CRITTER;
        if (c.t > shy && far > CRITTER.hears + 1 && Math.hypot(c.home[0] - p.x, c.home[1] - p.z) < safe) {
          [c.x, c.z] = c.home;
          Object.assign(c, { mood: 'sits', t: 0, wait: rng.range(1, 3) });
        }
        continue;
      }
      c.out = Math.min(1, c.out + dt * 3);
      if (c.mood !== 'flees') {
        if (far < (loud ? CRITTER.hears : CRITTER.sees)) this.startle(world, c, p.x, p.z);
        else {
          const foe = world.enemies.find((e) => Math.hypot(e.x - c.x, e.z - c.z) < 1.5);
          if (foe) this.startle(world, c, foe.x, foe.z);
        }
      }
      if (c.mood === 'flees') this.flee(world, c, dt);
      else {
        c.wait -= dt;
        if (c.wait <= 0) {
          const walks = c.mood === 'sits';
          c.mood = walks ? 'strolls' : 'sits';
          c.t = 0;
          c.wait = walks ? rng.range(0.25, 0.7) : rng.range(0.8, 4);
          // Never far from the hole
          const lost = Math.hypot(c.x - c.home[0], c.z - c.home[1]) > 1.6;
          if (walks)
            c.facing = lost ? angleOf(c.home[0] - c.x, c.home[1] - c.z) : c.facing + rng.range(-1.4, 1.4);
        }
        c.speed = c.mood === 'strolls' ? 1.1 : 0;
      }
      if (c.speed > 0) {
        const [x, z] = [c.x, c.z];
        field.move(c, dirX(c.facing) * c.speed * dt, dirZ(c.facing) * c.speed * dt, RADIUS);
        if (field.dry(c.x, c.z) < 0.1) [c.x, c.z] = [x, z];
        // At a wall it turns along it, or slips into a crack.
        if (Math.hypot(c.x - x, c.z - z) < c.speed * dt * 0.35) {
          if (c.mood === 'flees' && c.t > 0.35) Object.assign(c, { mood: 'hidden', t: 0 });
          else c.facing += rng.chance(0.5) ? 1.1 : -1.1;
        }
      }
    }
  }

  private flee(world: World, c: Critter, dt: number): void {
    const { player: p } = world;
    const away = angleOf(c.x - p.x, c.z - p.z);
    c.facing += angleDelta(c.facing, away) * Math.min(1, dt * 3) + Math.sin(c.t * 9 + c.tint * 6) * dt * 3.4;
    c.speed = CRITTER.runs[this.kind];
    if (c.t > CRITTER.hides) Object.assign(c, { mood: 'hidden', t: 0 });
  }
}
