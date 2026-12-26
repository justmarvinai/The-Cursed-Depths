import type { RideStyle } from '../../content/works/types.ts';
import { dirX, dirZ } from '../../shared/math.ts';
import type { SimEvent } from '../../sim/core/events.ts';
import type { Ride } from '../../sim/works/ride.ts';
import type { World } from '../../sim/world.ts';
import { groundHeight } from '../scene/ground.ts';
import { DANGER, DUST, type Emitter, PALE, type Rgb, r, STEEL } from './emitter.ts';
import { MARK } from './groundMarks.ts';

type WorkEvent = Extract<SimEvent, { type: 'work' }>;
const WATER: Rgb = [0.34, 0.5, 0.56];
const SNOW: Rgb = [0.72, 0.82, 0.95];
const VOID: Rgb = [0.5, 0.36, 1.3];
const COINS: Rgb = [4, 2.6, 0.7];
/** What flies up behind each of them. */
const WAKE: Readonly<Record<RideStyle, Rgb>> = { cart: DUST, raft: WATER, sled: SNOW, ferry: VOID };

/** Sparks, spray, splinters and warnings around whoever rides. */
export class RideEffects {
  private readonly fx: Emitter;
  private timer = 0;

  constructor(fx: Emitter) {
    this.fx = fx;
  }

  handle({ what, x, z }: WorkEvent, world: World): void {
    const { ride } = world.works;
    if (!ride) return;
    const { fx } = this;
    const { style } = ride.spot;
    const a = ride.facing;
    const wake = WAKE[style];
    switch (what) {
      case 'begins':
      case 'arrives':
        fx.dust(x, 0.1, z, 16, 0.8, 1.6, 0.4, wake);
        fx.camera.shake(0.16);
        break;
      case 'hops':
        this.wheels(ride, 9, 3.6);
        break;
      case 'lands':
        this.wheels(ride, 16, 5);
        fx.dust(x, 0.12, z, 5, 0.5, 1.4, 0.3, wake);
        fx.camera.shake(0.07);
        break;
      case 'falls':
        fx.camera.shake(0.4);
        fx.chunks(fx.debris, x, 0.2, z, a, 9, 4, 0.9);
        break;
      case 'returns':
        fx.motes(x, 0.5, z, 40, 0.8, 3, PALE, 1.2, 0.05);
        break;
      case 'chased':
        fx.camera.shake(0.5);
        fx.dust(x - dirX(a) * 12, 1.6, z - dirZ(a) * 12, 30, 2.4, 3, 0.7);
        break;
      case 'crushed':
        fx.dust(x - dirX(a) * 1.5, 0.8, z - dirZ(a) * 1.5, 40, 1.4, 4, 0.7);
        for (let i = 0; i < 4; i++) fx.chunks(fx.debris, x, 0.7, z, r(0, 6), 7, 5, 1.1);
        fx.camera.shake(0.7);
        break;
      case 'block-hits':
      case 'fall-hits':
      case 'gate-hits':
      case 'beam-hits':
        fx.dust(x, 0.6, z, 26, 0.9, 3.6, 0.55);
        for (let i = 0; i < 3; i++) fx.chunks(fx.debris, x, 0.8, z, a + r(-1, 1), 6, 5, 0.9);
        fx.sparks(x, 0.5, z, a, 1.6, 26, 7, STEEL);
        fx.camera.shake(0.55);
        break;
      case 'fall-falls':
        fx.marks.add(MARK.burst, x, z, 1.5, 1, DANGER, { power: 0.5 });
        fx.dust(x, 5, z, 10, 0.8, 0.8, 0.36);
        fx.camera.shake(0.12);
        break;
      case 'crate-breaks':
        fx.dust(x, 0.5, z, 12, 0.5, 2.4, 0.36);
        fx.chunks(fx.debris, x, 0.6, z, a, 10, 5, 0.8);
        fx.motes(x, 0.6, z, 22, 0.4, 3.2, COINS, 0.9, 0.05);
        fx.camera.shake(0.12);
        break;
      case 'gold-takes':
        fx.motes(x, 0.5, z, 26, 0.35, 3, COINS, 0.9, 0.05);
        fx.lights.flash(x, 1.2, z, 0xffc870, 12, 0.35);
        break;
      case 'flyer-kills':
      case 'boarder-kills':
        fx.dust(x, 1, z, 12, 0.3, 2.4, 0.34, [0.1, 0.06, 0.13]);
        fx.sparks(x, 1, z, a, 2.4, 12, 5, PALE);
        fx.camera.shake(0.1);
        break;
      case 'flyer-hits':
      case 'boarder-bites':
        fx.sparks(x, 1.3, z, a + Math.PI, 2, 12, 4, [3, 0.4, 0.2]);
        fx.camera.shake(0.2);
        break;
      case 'boarder-boards':
        fx.dust(x - dirX(a), 0.6, z - dirZ(a), 8, 0.4, 1.4, 0.3);
        break;
      case 'gate-opens':
        fx.sparks(x, 1.5, z, r(0, 6), 3, 24, 6, COINS);
        fx.marks.add(MARK.ring, x, z, 2.4, 0.5, 0xffd890, { power: 1 });
        fx.lights.flash(x, 1.8, z, 0xffd890, 22, 0.5);
        break;
    }
  }

  /** Iron on iron: sparks to both sides. */
  private wheels({ x, z, facing: a, spot, lift }: Ride, n: number, speed: number): void {
    const { fx } = this;
    if (!spot.rails) return;
    for (const side of [-0.46, 0.46])
      fx.sparks(
        ...([x + dirZ(a) * side, groundHeight(x, z) + 0.12 + lift, z - dirX(a) * side] as const),
        ...([a + Math.PI, 0.8, n, speed, [4.4, 2.2, 0.7]] as const),
      );
  }

  update(world: World, dt: number): void {
    const { ride } = world.works;
    if (ride?.phase !== 'rides') return;
    this.timer += dt;
    if (this.timer < 0.05) return;
    this.timer = 0;
    const { fx } = this;
    const { x, z, facing: a, speed, spot } = ride;
    const y = groundHeight(x, z);
    const fast = speed / spot.speed;
    const back = spot.style === 'ferry' ? 1.9 : 1.1;
    const [bx, bz] = [x - dirX(a) * back, z - dirZ(a) * back];
    const turns = Math.abs(ride.facing - ride.pfacing) > 0.004;
    if (spot.style === 'cart') {
      if (Math.random() < 0.35 * fast) fx.dust(bx, y + 0.1, bz, 1, 0.4, 0.7, 0.3);
      // In a bend the wheels scream.
      if (turns && ride.hop >= 1) this.wheels(ride, 3, 3.4);
    } else {
      const tone = WAKE[spot.style];
      for (const side of [-0.8, 0.8])
        fx.dust(
          ...([bx + dirZ(a) * side, y + 0.12, bz - dirX(a) * side, Math.random() < fast ? 1 : 0] as const),
          ...([0.2, spot.style === 'ferry' ? 0.3 : 1.1, 0.34, tone, 0.35, 0.7] as const),
        );
    }
  }
}
