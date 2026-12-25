import { ELITE } from '../../content/elites.ts';
import type { Element } from '../../content/hazards.ts';
import { dirX, dirZ } from '../../shared/math.ts';
import type { SimEvent } from '../../sim/core/events.ts';
import type { World } from '../../sim/world.ts';
import { BODY } from '../characters/enemyActors.ts';
import {
  BLOOD,
  CURSE,
  DANGER,
  DUST,
  type Emitter,
  FIRE,
  HEAL,
  ICE,
  PALE,
  type Rgb,
  r,
  SOOT,
  STEEL,
  VENOM,
} from './emitter.ts';
import { MARK } from './groundMarks.ts';

/** Owners of ground markers. Enemies use their own number, everything else gets its own range. */
const OWNER = { bomb: 1e6, keg: 2e6, aura: 3e6, rock: 4e6, cart: 8e6 } as const;
const FOREVER = 1e5;
const ELEMENT_COLOR: Record<Element, Rgb> = { frost: ICE, fire: FIRE, poison: VENOM, shadow: CURSE };

type EventOf<T extends SimEvent['type']> = Extract<SimEvent, { type: T }>;

/** Traps, explosions, lasting effects and what elites do. */
export class HazardEffects {
  private readonly fx: Emitter;
  private readonly auras = new Set<number>();
  /** The cart whose way is shown on the ground, and where it points. */
  private way = { id: '', angle: 0 };
  private timer = 0;

  constructor(fx: Emitter) {
    this.fx = fx;
  }

  clear(): void {
    this.auras.clear();
    this.way.id = '';
  }

  /** Damage over time: a small puff in the colour of the effect. */
  tick(e: EventOf<'hit'>, y: number): void {
    const color = e.element ? ELEMENT_COLOR[e.element] : CURSE;
    this.fx.motes(e.x, y - 0.3, e.z, 3, 0.25, 1, color, 0.6, 0.05);
  }

  handle(e: SimEvent): void {
    const { fx } = this;
    const { marks, lights, camera } = fx;
    switch (e.type) {
      case 'shield':
        marks.add(MARK.ring, e.x, e.z, 2, 0.45, 0x60a0ff, { power: 1.5 });
        fx.sparks(e.x, 1.2, e.z, 0, 3.1, e.up ? 10 : 34, e.up ? 3 : 9, [0.9, 1.9, 4.2]);
        lights.flash(e.x, 1.4, e.z, 0x70b0ff, e.up ? 12 : 24, 0.35);
        if (!e.up) camera.shake(0.3);
        break;
      case 'call':
        marks.add(MARK.ring, e.x, e.z, 5.5, 0.8, 0x9a40ff, { power: 1.3 });
        fx.motes(e.x, 1.2, e.z, 34, 0.8, 3, CURSE, 1.1, 0.07);
        lights.flash(e.x, 1.8, e.z, 0x9040ff, 26, 0.7);
        camera.shake(0.5);
        break;
      case 'champion':
        marks.add(MARK.ring, e.x, e.z, 6, 0.9, 0xffb060, { power: 1.5 });
        fx.motes(e.x, 0.8, e.z, 70, 0.7, 3, CURSE, 1.7, 0.08);
        fx.motes(e.x, 0.8, e.z, 40, 0.6, 2.2, [4.6, 3.1, 1.1], 1.7, 0.05);
        lights.flash(e.x, 1.6, e.z, 0xffc080, 40, 0.9);
        camera.shake(0.6);
        break;
      case 'enrage':
        marks.add(MARK.ring, e.x, e.z, 2.8, 0.55, 0xff3018, { power: 1.6 });
        fx.motes(e.x, 0.4, e.z, 30, 0.7, 2.6, [3.6, 0.5, 0.12], 1.1, 0.07);
        lights.flash(e.x, 1.6, e.z, 0xff4020, 26, 0.6);
        camera.shake(0.35);
        break;
      case 'enemyHeal':
        fx.motes(e.x, 0.6, e.z, 16, 0.4, 1.7, BLOOD, 0.9, 0.055);
        break;
      case 'split':
        marks.add(MARK.ring, e.x, e.z, 2.4, 0.5, 0xe050c0, { power: 1.4 });
        fx.motes(e.x, 0.4, e.z, 24, 0.8, 1.8, [2.6, 0.4, 2], 0.9, 0.06);
        break;
      case 'status':
        this.status(e);
        break;
      case 'shadowBurst':
        marks.add(MARK.ring, e.x, e.z, 1.8, 0.35, 0x8a3cff, { power: 1.7 });
        fx.sparks(e.x, 1.1, e.z, 0, 3.1, 26, 8, CURSE);
        fx.dust(e.x, 0.8, e.z, 8, 0.4, 1.8, 0.4, SOOT, 0.7, 0.7);
        lights.flash(e.x, 1.4, e.z, 0x8a3cff, 20, 0.3);
        break;
      case 'bombThrown':
        marks.add(MARK.sector, e.toX, e.toZ, e.radius, e.duration, DANGER, { owner: OWNER.bomb + e.bomb });
        break;
      case 'chargeDropped':
        // The player's own charge is no danger for the player, so it must not look like one.
        if (e.own) {
          marks.add(MARK.aura, e.x, e.z, e.radius, e.duration, 0x7fc4ff, { owner: OWNER.bomb + e.bomb });
          fx.dust(e.x, 0.1, e.z, 3, 0.2, 0.8, 0.2);
        } else marks.add(MARK.sector, e.x, e.z, e.radius, e.duration, DANGER, { owner: OWNER.bomb + e.bomb });
        break;
      case 'bombReturned':
        marks.cancel(OWNER.bomb + e.bomb);
        marks.add(MARK.ring, e.x, e.z, 1.2, 0.3, 0xffe0a0, { power: 1.3 });
        fx.sparks(e.x, 0.8, e.z, e.angle, 0.5, 24, 11, STEEL);
        lights.flash(e.x, 1.2, e.z, 0xffd890, 16, 0.2);
        camera.kick(e.angle, 0.12);
        break;
      case 'bombGone':
        marks.cancel(OWNER.bomb + e.bomb);
        break;
      case 'kegLit':
        marks.add(MARK.sector, e.x, e.z, e.radius, e.duration, DANGER, { owner: OWNER.keg + e.keg });
        break;
      case 'blast':
        this.blast(e);
        break;
      case 'spikes':
        this.spikes(e);
        break;
      case 'cartHit':
        fx.sparks(e.x, 0.8, e.z, e.angle, 0.8, 26, 10, STEEL);
        fx.dust(e.x, 0.4, e.z, 8, 0.4, 2.4, 0.4);
        camera.kick(e.angle, 0.3);
        camera.shake(0.45);
        break;
      case 'cart':
        this.cart(e);
        break;
      case 'rockWarn':
        marks.add(MARK.sector, e.x, e.z, e.radius, e.duration, DANGER, { owner: OWNER.rock + e.rock });
        break;
      case 'rockFall':
        marks.cancel(OWNER.rock + e.rock);
        marks.add(MARK.crack, e.x, e.z, e.radius * 1.05, 12, 0x0c090b);
        marks.add(MARK.ring, e.x, e.z, e.radius * 1.4, 0.4, 0xc8a888, { power: 0.8 });
        fx.dust(e.x, 0.1, e.z, 24, 0.6, 3.4, 0.55, DUST, 0.7, 1.3);
        for (let i = 0; i < 4; i++) fx.chunks(fx.debris, e.x, 0.5, e.z, i * 1.57, 6, 4.4, 1.15);
        camera.shake(0.5);
        break;
      case 'mire':
        marks.add(MARK.mire, e.x, e.z, e.radius, e.duration, 0x7a2cff, { power: 1.1 });
        break;
      case 'drop':
        marks.add(MARK.ring, e.x, e.z, 0.9, 0.5, 0x60ff90, { power: 0.9 });
        lights.flash(e.x, 0.8, e.z, 0x60ff90, 7, 0.5);
        break;
      case 'pickup':
        fx.motes(e.x, 0.3, e.z, 16, 0.3, 1.8, HEAL, 0.8, 0.05);
        marks.add(MARK.ring, e.x, e.z, 1, 0.35, 0x60ff90, { power: 1.1 });
        break;
    }
  }

  private status(e: EventOf<'status'>): void {
    const { fx } = this;
    fx.sparks(e.x, 1.1, e.z, r(-3, 3), 3, 7, 4, ELEMENT_COLOR[e.element]);
    if (!e.frozen) return;
    fx.marks.add(MARK.ring, e.x, e.z, 1.5, 0.4, 0x90d0ff, { power: 1.4 });
    fx.motes(e.x, 0.3, e.z, 22, 0.6, 0.8, ICE, 1, 0.05);
    fx.dust(e.x, 0.1, e.z, 8, 0.6, 1.2, 0.4, [0.3, 0.38, 0.46], 0.4, 1);
    fx.lights.flash(e.x, 1.3, e.z, 0x90d0ff, 14, 0.35);
  }

  private blast(e: EventOf<'blast'>): void {
    const { fx } = this;
    const size = e.radius / 1.75;
    fx.flare(e.x, 0.7, e.z, e.radius * 0.8, [2.4, 1.3, 0.45], 0.1, 0.8);
    fx.fireball(e.x, 0.35, e.z, e.radius, 34 * size);
    fx.sparks(e.x, 0.5, e.z, 0, 3.15, 46 * size, 13, e.kind === 'magma' ? FIRE : STEEL);
    // Drops of lava fly up in a circle and burn where they land.
    if (e.kind === 'magma')
      for (let i = 0; i < 6; i++) fx.sparks(e.x, 0.9, e.z, i * 1.05, 0.5, 6, 7, [5, 1.7, 0.25]);
    fx.dust(e.x, 0.3, e.z, 18 * size, e.radius * 0.45, 2.8, 0.62 * size, [0.07, 0.06, 0.058], 0.75, 1.7);
    for (let i = 0; i < 5; i++) fx.chunks(fx.debris, e.x, 0.3, e.z, i * 1.26, 3 * size, 6.5, 0.7);
    fx.marks.add(MARK.burst, e.x, e.z, e.radius * 1.25, 0.4, 0xff7a20, { power: 2 });
    fx.marks.add(MARK.ring, e.x, e.z, e.radius * 1.35, 0.38, 0xffb060, { power: 1.6 });
    fx.marks.add(MARK.ash, e.x, e.z, e.radius * 0.95, 20, 0x120d0c);
    if (e.kind !== 'charge') fx.marks.add(MARK.crack, e.x, e.z, e.radius * 0.8, 16, 0x0c090b);
    fx.lights.flash(e.x, 1.6, e.z, 0xff9040, 62 * size, 0.42);
    fx.camera.shake(0.5 * size);
    fx.camera.hit(0.03 * size);
  }

  private spikes(e: EventOf<'spikes'>): void {
    const { fx } = this;
    if (e.phase === 'click') {
      fx.dust(e.x, 0.05, e.z, 5, 0.8, 0.5, 0.24);
    } else if (e.phase === 'strike') {
      fx.dust(e.x, 0.05, e.z, 12, 0.85, 1.4, 0.34, DUST, 0.55, 0.8);
      fx.sparks(e.x, 0.3, e.z, 0, 3.1, 12, 5, STEEL);
      fx.camera.shake(0.16);
    }
  }

  /** Somebody has done something with a cart that stood around. */
  private cart({ phase, x, z, angle }: EventOf<'cart'>): void {
    const { fx } = this;
    const { marks, camera } = fx;
    const [dx, dz] = [dirX(angle), dirZ(angle)];
    switch (phase) {
      case 'rings':
        fx.sparks(x - dx * 0.7, 0.8, z - dz * 0.7, angle + Math.PI, 0.9, 10, 6, STEEL);
        break;
      case 'searched':
        fx.dust(x, 0.9, z, 7, 0.4, 0.8, 0.32);
        fx.chunks(fx.debris, x, 0.9, z, angle, 5, 1.6, 0.4);
        break;
      case 'rolls':
        fx.dust(x - dx * 0.6, 0.1, z - dz * 0.6, 12, 0.5, 1.8, 0.5, DUST, 0.6, 1.3);
        fx.sparks(x, 0.15, z, angle + Math.PI, 0.6, 12, 5, STEEL);
        camera.shake(0.16);
        break;
      case 'crashes':
        marks.add(MARK.ring, x + dx * 0.6, z + dz * 0.6, 2.8, 0.45, 0xd8c8b0, { power: 0.8 });
        marks.add(MARK.crack, x + dx * 0.6, z + dz * 0.6, 1.5, 12, 0x0c090b);
        fx.sparks(x + dx * 0.8, 0.7, z + dz * 0.8, angle + Math.PI, 1.3, 44, 10, STEEL);
        fx.dust(x + dx * 0.4, 0.3, z + dz * 0.4, 26, 0.7, 3.2, 0.6, DUST, 0.7, 1.6);
        for (let i = 0; i < 3; i++) fx.chunks(fx.debris, x, 0.7, z, angle + (i - 1) * 1.1, 7, 4.6, 1);
        fx.chunks(fx.shards, x, 0.8, z, angle, 6, 4, 1);
        fx.chunks(fx.wood, x, 0.4, z, angle + Math.PI, 5, 3, 0.9);
        camera.kick(angle, 0.22);
        camera.shake(0.5);
        break;
    }
  }

  /** Whoever stands next to a cart sees where it would go. */
  private showWay({ player: p, carts, field, realm }: World): void {
    const { marks } = this.fx;
    const near = realm?.near?.use === 'cart' ? realm.near.id : '';
    const cart = near ? carts.list.find((c) => c.id === near) : undefined;
    if (!cart) {
      if (this.way.id) marks.cancel(OWNER.cart);
      this.way.id = '';
      return;
    }
    const { angle } = carts.aim(cart, field, p.x, p.z);
    if (this.way.id === near && Math.abs(this.way.angle - angle) < 0.01) return;
    marks.cancel(OWNER.cart);
    this.way = { id: near, angle };
    const [x, z] = [cart.x + dirX(angle) * 1.1, cart.z + dirZ(angle) * 1.1];
    const options = { owner: OWNER.cart, angle, length: 1.7, power: 0.75 };
    marks.add(MARK.way, x, z, 0.62, 1e4, 0x9ccaff, options);
  }

  update(world: World, dt: number): void {
    const { fx } = this;
    const { marks } = fx;
    this.showWay(world);
    for (const k of world.hazards.kegs) if (k.state === 'lit') marks.follow(OWNER.keg + k.id, k.x, k.z, 0);
    this.updateAuras(world);
    const p = world.player;
    for (const { cart } of world.hazards.tracks) {
      if (cart?.state !== 'moving' || Math.hypot(cart.x - p.x, cart.z - p.z) > 20) continue;
      // A lamp at the front, so the cart is seen before it arrives.
      const x = cart.x + dirX(cart.angle) * 0.95;
      const z = cart.z + dirZ(cart.angle) * 0.95;
      fx.flare(x, 0.85, z, 0.95, [1.5, 0.85, 0.32], 0.05, 0.8);
      fx.flare(x, 0.85, z, 0.26, [4, 2.8, 1.4], 0.04, 0.9);
    }

    // Small things that go on all the time run at a fixed beat, whatever the frame rate.
    this.timer += dt;
    const beat = 0.04;
    if (this.timer < beat) return;
    const beats = Math.min(3, Math.floor(this.timer / beat));
    this.timer %= beat;
    for (let i = 0; i < beats; i++) this.simmer(world);
  }

  private updateAuras(world: World): void {
    const { marks } = this.fx;
    for (const e of world.enemies) {
      const commander = e.elite?.has('commander');
      const radius = e.def.aura?.radius ?? (commander ? ELITE.commander.radius : 0);
      if (radius === 0) continue;
      const owner = OWNER.aura + e.id;
      if (e.state === 'dead') {
        if (this.auras.delete(owner)) marks.cancel(owner);
      } else if (e.state !== 'spawn') {
        if (!this.auras.has(owner)) {
          this.auras.add(owner);
          marks.add(MARK.aura, e.x, e.z, radius, FOREVER, commander ? 0xb0a0ff : 0x9a48ff, {
            owner,
            angle: 0,
            power: 0.62,
          });
        }
        marks.follow(owner, e.x, e.z, 0);
      }
    }
  }

  private simmer(world: World): void {
    for (const c of world.carts.list) {
      if (c.state !== 'rolls') continue;
      const [x, z] = [c.x - dirX(c.angle) * 0.7, c.z - dirZ(c.angle) * 0.7];
      this.fx.dust(x, 0.05, z, 1, 0.35, 0.7, 0.34);
      if (Math.random() < 0.5) this.fx.sparks(x, 0.1, z, c.angle + Math.PI, 0.5, 3, 4, STEEL);
    }
    const { fx } = this;
    const near = (d: number): number => r(-d, d);
    for (const e of world.enemies) {
      if (e.state === 'dead') continue;
      const { middle } = BODY[e.def.kind];
      const s = e.status;
      const w = e.radius * 0.8;
      if (s.burn > 0) {
        for (let k = 0; k < 2; k++) fx.flame(e.x + near(w), r(0.2, middle * 1.5), e.z + near(w), 0.32, FIRE);
        if (Math.random() < 0.6) fx.flame(e.x + near(w), middle, e.z + near(w), 0.16, [5, 2.6, 0.6]);
      }
      if (s.poison > 0 && Math.random() < 0.1 + s.poison * 0.09)
        fx.motes(e.x, r(0.3, middle), e.z, 1, w, 0.7, VENOM, 0.8, 0.055);
      if (s.chillTime > 0 && Math.random() < 0.2)
        fx.motes(e.x, r(0.2, middle), e.z, 1, w, 0.15, ICE, 0.8, 0.04);
      if (s.mark > 0 && Math.random() < 0.3)
        fx.motes(e.x, middle + 0.6, e.z, 1, w * 0.6, 0.6, CURSE, 0.7, 0.05);
      if (e.elite?.enraged && Math.random() < 0.6)
        fx.flame(e.x + near(w), middle, e.z + near(w), 0.17, [3.8, 0.45, 0.1], 2.2);
      if (e.elite?.has('swift') && Math.hypot(e.vx, e.vz) > 1)
        fx.motes(e.x, r(0.2, middle), e.z, 1, w, 0.1, [0.4, 1.8, 2.1], 0.45, 0.06);
      if (e.elite?.has('volatile') && Math.random() < 0.3)
        fx.sparks(e.x + near(w), middle, e.z + near(w), near(3), 3, 1, 2, STEEL);
      if (e.auraSpeed > 1 && Math.random() < 0.16) fx.motes(e.x, 0.1, e.z, 1, w, 1.5, CURSE, 0.7, 0.045);
    }
    // The curse seeps out of everything it holds.
    const any = world.enemies[Math.floor(Math.random() * world.enemies.length)];
    if (any && any.state !== 'dead' && Math.random() < 0.45)
      fx.motes(any.x, BODY[any.def.kind].middle, any.z, 1, 0.25, 0.7, CURSE, 0.9, 0.035);
    for (const rock of world.hazards.rocks) for (let i = 0; i < 2; i++) fx.trickle(rock.x, rock.z, 0.9);
    const p = world.player;
    if (p.state === 'drink')
      fx.motes(p.x + dirX(p.facing) * 0.2, 0.6, p.z + dirZ(p.facing) * 0.2, 1, 0.4, 1.4, HEAL, 0.8, 0.05);
    for (const { cart } of world.hazards.tracks) {
      if (cart?.state !== 'moving' || Math.hypot(cart.x - p.x, cart.z - p.z) > 20) continue;
      fx.sparks(cart.x + near(0.5), 0.12, cart.z + near(0.4), cart.angle + Math.PI, 0.5, 4, 6, STEEL);
      if (Math.random() < 0.5) fx.dust(cart.x, 0.1, cart.z, 1, 0.4, 0.8, 0.34, DUST, 0.45, 0.8);
    }
    for (const it of world.pickups)
      if (Math.random() < 0.12)
        fx.motes(it.x, 0.2, it.z, 1, 0.3, 0.8, Math.random() < 0.8 ? HEAL : PALE, 1, 0.04);
  }
}
