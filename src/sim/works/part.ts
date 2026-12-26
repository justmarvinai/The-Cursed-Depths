import { PLAYER } from '../../content/balance.ts';
import type { AttackWeight } from '../../content/weapons.ts';
import type { PartKind, PartSpot, SpotOf } from '../../content/works/types.ts';
import { dirX, dirZ } from '../../shared/math.ts';
import type { World } from '../world.ts';
import type { Works } from './works.ts';

/** Very long ago: whatever a saved game remembers is not new. */
export const LONG_AGO = 1e6;

/** Does something with this radius lie in the arc of a blow? */
export type Meets = (x: number, z: number, room: number) => boolean;

/** One machine, or one thing that sets it going. Everything that is drawn reads these few numbers. */
export abstract class Part<K extends PartKind = PartKind> {
  readonly spot: SpotOf<K>;
  x: number;
  z: number;
  px: number;
  pz: number;
  /** Switched on, pressed, open, burning or solved. */
  on = false;
  /** How far the movement has come, 0 to 1. */
  amount = 0;
  /** Seconds since `on` has changed. */
  since = LONG_AGO;

  constructor(spot: SpotOf<K>) {
    this.spot = spot;
    this.x = this.px = spot.x;
    this.z = this.pz = spot.z;
  }

  get id(): string {
    return this.spot.id;
  }

  /** Direction in radians. */
  get angle(): number {
    return ((this.spot.turn ?? 0) * Math.PI) / 180;
  }

  /** Is this written into a saved game while it is on? */
  get lasts(): boolean {
    return false;
  }

  /** Something that the hero can use right now, and how close they have to be. */
  get usable(): number {
    return 0;
  }

  /** Does this rest while nobody is near? */
  get rests(): boolean {
    return true;
  }

  step(_world: World, _works: Works, dt: number): void {
    this.since += dt;
  }

  use(_world: World, _works: Works): void {}

  struck(_world: World, _works: Works, _weight: AttackWeight): void {}

  /** How large it is for a weapon. Nothing can hit it if this is zero. */
  get target(): number {
    return 0;
  }

  /** The hero has left, has fallen or rests: whatever was not finished begins anew. */
  reset(_world: World): void {}

  /** As a saved game has left it. */
  restore(_world: World, _note: string): void {
    this.on = true;
    this.amount = 1;
  }

  /** Whatever a saved game has to know besides the name. */
  get note(): string {
    return '';
  }

  protected turnTo(on: boolean): boolean {
    if (this.on === on) return false;
    this.on = on;
    this.since = 0;
    return true;
  }

  /** Moves `amount` towards 0 or 1 in so many seconds. */
  protected glide(on: boolean, seconds: number, dt: number): void {
    const by = dt / seconds;
    this.amount = on ? Math.min(1, this.amount + by) : Math.max(0, this.amount - by);
  }

  say(world: World, what: string, x = this.x, z = this.z): void {
    world.emit({ type: 'work', part: this.id, kind: this.spot.kind, what, x, z, angle: this.angle });
  }
}

/** Metres from a point to a box that is turned, negative inside. */
export function boxGap(
  b: { x: number; z: number; w: number; d: number; angle: number },
  x: number,
  z: number,
): number {
  const [s, c] = [dirX(b.angle), dirZ(b.angle)];
  const qx = Math.abs((x - b.x) * c - (z - b.z) * s) - b.w;
  const qz = Math.abs((x - b.x) * s + (z - b.z) * c) - b.d;
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0);
}

/** Is the hero on the ground there? Whoever jumps or falls touches nothing. */
export const stands = ({ player: p }: World): boolean =>
  p.state !== 'dead' && p.state !== 'fall' && p.lift < 0.25;

export const heroNear = ({ player: p }: World, x: number, z: number, reach: number): boolean =>
  Math.hypot(p.x - x, p.z - z) < reach + PLAYER.radius;

export type AnyPart = Part & { readonly spot: PartSpot };
