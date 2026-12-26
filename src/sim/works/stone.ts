import { PLAYER } from '../../content/balance.ts';
import { STONE } from '../../content/works/numbers.ts';
import type { World } from '../world.ts';
import { Part, stands } from './part.ts';
import type { Works } from './works.ts';

/** A heavy block. Whoever leans against it moves it by one step, on ice much further. */
export class Stone extends Part<'stone'> {
  private lean = 0;
  private fromX = 0;
  private fromZ = 0;
  private toX: number;
  private toZ: number;
  /** Direction of the last push. */
  dx = 0;
  dz = 0;
  private t = 1;
  private time: number = STONE.time;

  constructor(spot: Stone['spot']) {
    super(spot);
    this.toX = this.x;
    this.toZ = this.z;
  }

  get moving(): boolean {
    return this.t < 1;
  }

  override get rests(): boolean {
    return false;
  }

  override get lasts(): boolean {
    return this.toX !== this.spot.x || this.toZ !== this.spot.z;
  }

  override get note(): string {
    return `${this.toX.toFixed(2)},${this.toZ.toFixed(2)}`;
  }

  private put(x: number, z: number): void {
    this.x = this.px = this.toX = x;
    this.z = this.pz = this.toZ = z;
    this.t = 1;
  }

  override restore(_world: World, note: string): void {
    const [x, z] = note.split(',').map(Number);
    if (Number.isFinite(x) && Number.isFinite(z)) this.put(x, z);
  }

  override reset(world: World): void {
    if (this.x === this.spot.x && this.z === this.spot.z) return;
    this.put(this.spot.x, this.spot.z);
    this.say(world, 'back');
  }

  /** Is there room for it? */
  private fits(world: World, works: Works, x: number, z: number): boolean {
    const { field } = world;
    const { within } = this.spot;
    if (within && (x < within[0] - 0.1 || z < within[1] - 0.1 || x > within[2] + 0.1 || z > within[3] + 0.1))
      return false;
    if (field.distance(x, z) < STONE.half * 0.92 || field.peril(x, z) > -0.4) return false;
    return !works.stones.some((s) => s !== this && Math.hypot(s.toX - x, s.toZ - z) < STONE.half * 1.7);
  }

  /** Keeps bodies out. The hero who walks against it pushes it. */
  block(body: { x: number; z: number }, radius: number): boolean {
    const [ox, oz] = [body.x - this.x, body.z - this.z];
    const far = STONE.half + radius;
    if (Math.abs(ox) >= far || Math.abs(oz) >= far) return false;
    if (Math.abs(ox) > Math.abs(oz)) body.x = this.x + Math.sign(ox || 1) * far;
    else body.z = this.z + Math.sign(oz || 1) * far;
    return true;
  }

  push(world: World, works: Works, dx: number, dz: number): boolean {
    if (this.moving) return false;
    let steps = 0;
    const most = this.spot.slides ? 40 : 1;
    while (
      steps < most &&
      this.fits(world, works, this.x + dx * STONE.step * (steps + 1), this.z + dz * STONE.step * (steps + 1))
    )
      steps++;
    if (steps === 0) {
      this.say(world, 'stuck');
      return false;
    }
    this.fromX = this.x;
    this.fromZ = this.z;
    this.toX = Math.round((this.x + dx * STONE.step * steps) * 1000) / 1000;
    this.toZ = Math.round((this.z + dz * STONE.step * steps) * 1000) / 1000;
    this.dx = dx;
    this.dz = dz;
    this.t = 0;
    this.time = this.spot.slides ? Math.max(0.2, (steps * STONE.step) / STONE.slide) : STONE.time;
    this.since = 0;
    this.say(world, this.spot.slides ? 'slides' : 'moves');
    return true;
  }

  override step(world: World, works: Works, dt: number): void {
    super.step(world, works, dt);
    this.px = this.x;
    this.pz = this.z;
    if (this.moving) {
      this.t = Math.min(1, this.t + dt / this.time);
      const k = this.spot.slides ? this.t : this.t * this.t * (3 - 2 * this.t);
      this.x = this.fromX + (this.toX - this.fromX) * k;
      this.z = this.fromZ + (this.toZ - this.fromZ) * k;
      if (!this.moving) this.say(world, 'stops');
      return;
    }
    const { player: p } = world;
    const { wishX, wishZ } = p;
    const [ox, oz] = [this.x - p.x, this.z - p.z];
    const far = STONE.half + PLAYER.radius + 0.12;
    const alongX = Math.abs(ox) > Math.abs(oz);
    const touches =
      stands(world) &&
      p.state === 'free' &&
      (alongX
        ? Math.abs(ox) < far && Math.abs(oz) < STONE.half
        : Math.abs(oz) < far && Math.abs(ox) < STONE.half);
    const [dx, dz] = alongX ? [Math.sign(ox), 0] : [0, Math.sign(oz)];
    const wish = wishX * dx + wishZ * dz;
    if (!touches || wish < 0.6) {
      this.lean = 0;
      return;
    }
    this.lean += dt;
    if (this.lean < STONE.lean) return;
    this.lean = -0.15;
    this.push(world, works, dx, dz);
  }
}
