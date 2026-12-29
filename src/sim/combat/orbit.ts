import { type AttackDef, HAMMER_ORBIT as ORBIT } from '../../content/weapons.ts';
import { TAU } from '../../shared/math.ts';
import type { Player } from '../entities/player.ts';
import type { World } from '../world.ts';

/**
 * Copies of both hammers, made of pale light. They circle around the hero for a while, and strike everybody on
 * their way. The real hammers stay in the hands, so the hero goes on walking and fighting.
 */
export class Orbit {
  /** Seconds left, and all seconds of this call. */
  left = 0;
  whole = 0;
  /** Angle of the first copy in the world. The second one is on the other side. */
  angle = 0;
  pangle = 0;
  private turned = 0;
  private touch: AttackDef | null = null;
  /** Whoever was touched, and how far the copies had turned then. */
  private readonly touched = new Map<number, number>();
  private readonly done = new Set<number>();

  get active(): boolean {
    return this.left > 0;
  }

  /** How far the copies are from the hands: 0 to 1. They fly out quickly, and fade where they are. */
  get spread(): number {
    return Math.min(1, (this.whole - this.left) / ORBIT.flies);
  }

  start(world: World, p: Player, a: AttackDef, seconds: number): void {
    this.left = this.whole = seconds;
    // They leave the hands to both sides.
    this.angle = this.pangle = p.facing + Math.PI / 2;
    this.turned = 0;
    // Many small touches: they sound and shake like light blows.
    this.touch = { ...a, weight: 'light' };
    this.touched.clear();
    this.done.clear();
    world.emit({ type: 'orbit', x: p.x, z: p.z, duration: seconds });
  }

  /** Gone without a farewell: another weapon, another place, or death. */
  clear(): void {
    this.left = 0;
    this.touch = null;
  }

  step(world: World, p: Player, dt: number): void {
    this.pangle = this.angle;
    const { touch } = this;
    if (!this.active || !touch?.orbit) return;
    // Attack speed makes them faster, never longer.
    const step = touch.orbit.turns * p.pace * TAU * dt;
    const half = Math.floor(this.turned / Math.PI);
    if (this.turned === 0 || Math.floor((this.turned + step) / Math.PI) > half) {
      p.met = 0;
      world.emit({ type: 'whirl', x: p.x, z: p.z, half: this.turned === 0 ? 0 : half + 1 });
    }
    // Everybody can be touched once by each copy in every turn.
    for (const [id, at] of this.touched)
      if (this.turned - at >= Math.PI * 0.95) {
        this.touched.delete(id);
        this.done.delete(id);
      }
    for (const side of [0, Math.PI]) p.strikeArc(world, touch, this.angle + side, 0, step, this.done);
    this.angle += step;
    this.turned += step;
    for (const id of this.done) if (!this.touched.has(id)) this.touched.set(id, this.turned);
    this.left -= dt;
    if (this.left <= 0) this.end(world, p);
  }

  /**
   * The same key again calls the copies back, and the pause begins earlier. While they still fly out
   * nothing happens, or a hasty double click would throw the whole attack away.
   */
  recall(world: World, p: Player): boolean {
    if (!this.active || this.spread < 1) return false;
    this.end(world, p);
    return true;
  }

  private end(world: World, p: Player): void {
    const { touch } = this;
    this.clear();
    world.emit({ type: 'orbitEnds', x: p.x, z: p.z, angle: this.angle });
    if (touch) p.afterOrbit(world, touch);
  }
}
