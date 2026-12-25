import { type Stuff, TOPPLE } from '../../content/breakables.ts';
import { CRACK, GATE } from '../../content/realm.ts';
import { SLEEPER } from '../../content/sleepers.ts';
import { dirX, dirZ } from '../../shared/math.ts';
import type { SimEvent } from '../../sim/core/events.ts';
import type { World } from '../../sim/world.ts';
import { FIRE_HEIGHT, HEART_HEIGHT, SEALS } from '../scene/realmView.ts';
import { CURSE, DUST, type Emitter, PALE, type Rgb, r, STEEL } from './emitter.ts';
import { MARK } from './groundMarks.ts';

const GOLD: Rgb = [4.6, 3.1, 1.1];
const FIRE: Rgb = [1.35, 0.36, 0.06];
const EMBER: Rgb = [1.7, 0.72, 0.17];
const SPARK: Rgb = [5, 2.2, 0.5];
const SMOKE: Rgb = [0.24, 0.27, 0.34];
/** What flies when something breaks, and the colour of its dust. */
const PIECES: Record<Stuff, { bits: 'debris' | 'wood' | 'clay' | 'ice' | 'leaves'; tint: Rgb }> = {
  wood: { bits: 'wood', tint: [0.42, 0.33, 0.24] },
  root: { bits: 'wood', tint: [0.36, 0.33, 0.22] },
  stone: { bits: 'debris', tint: DUST },
  basalt: { bits: 'debris', tint: SMOKE },
  marble: { bits: 'debris', tint: [0.6, 0.56, 0.58] },
  ice: { bits: 'ice', tint: [0.7, 0.82, 0.92] },
  clay: { bits: 'clay', tint: [0.5, 0.43, 0.36] },
  ash: { bits: 'debris', tint: SMOKE },
  plant: { bits: 'leaves', tint: DUST },
};
/** Farther away than this nothing can be seen. */
const FAR = 21;

/** Fires, dust and light of the open world. */
export class RealmEffects {
  private readonly fx: Emitter;
  private timer = 0;
  private beat = 0;

  constructor(fx: Emitter) {
    this.fx = fx;
  }

  handle(e: SimEvent, world: World): void {
    const { fx } = this;
    const { marks, lights, camera } = fx;
    switch (e.type) {
      case 'notice':
        if (e.first) fx.flare(e.x, 2.3, e.z, 0.35, [3, 1.1, 0.35], 0.2, 0.9);
        break;
      case 'camp':
        fx.fireball(e.x, FIRE_HEIGHT, e.z, 0.7, 26);
        fx.motes(e.x, 0.6, e.z, 60, 0.6, 3, SPARK, 1.6, 0.05);
        marks.add(MARK.ring, e.x, e.z, 5, 0.9, 0xffa050, { power: 1.3 });
        lights.flash(e.x, 1.6, e.z, 0xffa050, 40, 0.8);
        camera.shake(0.15);
        break;
      case 'rest':
        fx.motes(world.player.x, 0.3, world.player.z, 26, 0.5, 1.7, SPARK, 1.2, 0.045);
        break;
      case 'travel':
        fx.motes(world.player.x, 0.2, world.player.z, 40, 0.6, 2.2, SPARK, 1.4, 0.05);
        break;
      case 'chest':
        fx.motes(e.x, 0.45, e.z, e.rich ? 60 : 30, 0.4, 2.3, GOLD, 1.1, 0.045);
        fx.dust(e.x, 0.4, e.z, 8, 0.5, 1, 0.36, DUST, 0.45, 1);
        lights.flash(e.x, 1.2, e.z, 0xffc060, e.rich ? 26 : 16, 0.9);
        break;
      case 'coins':
        fx.sparks(e.x, 0.5, e.z, r(0, 6), 3.1, 8, 3, GOLD);
        break;
      case 'gold':
        fx.motes(e.x, 0.5, e.z, 7, 0.25, 1.4, GOLD, 0.5, 0.04);
        break;
      case 'lever':
        fx.sparks(e.x, 0.5, e.z, 0, 3.1, 12, 4, STEEL);
        fx.dust(e.x, 0.1, e.z, 6, 0.3, 1.2, 0.3);
        camera.shake(0.12);
        break;
      case 'gate':
        this.door(e.x, e.z, 26);
        camera.shake(0.3);
        break;
      case 'door':
        // Two wings of oak, as wide as a cart. Cold air comes out of the dark behind them.
        this.door(e.x, e.z + 0.5, 34);
        for (let i = 0; i < 4; i++)
          fx.dust(e.x + r(-1.4, 1.4), r(0.1, 2.6), e.z + 0.4, 8, 0.4, 0.8, 0.5, DUST, 0.4, 1.6);
        fx.motes(e.x, 1.2, e.z + 0.2, 60, 1.2, 1.5, PALE, 1.7, 0.05);
        lights.flash(e.x, 1.8, e.z + 0.8, 0xbfd4ff, 26, 1.4);
        camera.shake(0.45);
        break;
      case 'shut':
        // Whatever still holds it shut glows for a moment.
        fx.motes(e.x, 1.9, e.z + 0.7, 26, 0.9, 0.7, e.foes > 0 ? CURSE : PALE, 0.9, 0.05);
        lights.flash(e.x, 1.9, e.z + 0.9, e.foes > 0 ? 0x9a50ff : 0xbfd4ff, 14, 0.5);
        break;
      case 'foe':
        fx.motes(e.x, 0.6, e.z, 40, 0.6, 2.6, CURSE, 1.6, 0.055);
        this.crystal(world, e.left);
        break;
      case 'ready': {
        const door = world.realm?.door?.spot;
        if (!door) break;
        fx.motes(door.x, 1.8, door.z + 0.7, 70, 1.3, 1.6, PALE, 2, 0.05);
        marks.add(MARK.ring, door.x, door.z + 1.6, 3.4, 1.2, 0xbfd4ff, { power: 1.1 });
        lights.flash(door.x, 2, door.z + 0.9, 0xbfd4ff, 24, 1.6);
        break;
      }
      case 'smash':
        this.smash(e);
        break;
      case 'hollow':
        this.hollow(e);
        break;
      case 'toppled':
        this.toppled(e.x, e.z, e.angle);
        break;
      case 'treasure':
        fx.motes(e.x, 0.4, e.z, 70, 0.5, 2.6, GOLD, 1.8, 0.055);
        marks.add(MARK.ring, e.x, e.z, 2.4, 0.9, 0xffc060, { power: 1.2 });
        lights.flash(e.x, 1.4, e.z, 0xffc060, 30, 1.2);
        break;
      case 'crack':
        this.crack(e.x, e.z, e.angle, e.broken);
        break;
      case 'sleeper':
        this.sleeper(e);
        break;
      case 'keepsake':
        fx.motes(e.x, 0.4, e.z, 50, 0.4, 1.8, PALE, 1.8, 0.05);
        marks.add(MARK.ring, e.x, e.z, 2, 0.8, 0xbfd4ff, { power: 1 });
        lights.flash(e.x, 1.2, e.z, 0xbfd4ff, 18, 1);
        break;
      case 'ambush':
        this.ambush(e, world);
        break;
      case 'boards':
        this.boards(e.x, e.z, e.angle, e.left === 0);
        break;
      case 'enterMine':
        camera.shake(0.4);
        for (let i = 0; i < 5; i++)
          fx.dust(e.x + r(-1.4, 1.4), 3.4, e.z + r(-1.6, 0.4), 6, 0.5, 0.5, 0.5, DUST, 0.5, 1.2);
        break;
      case 'collapse':
        this.collapse(e.x, e.z);
        break;
      default:
        break;
    }
  }

  private door(x: number, z: number, count: number): void {
    const { fx } = this;
    fx.dust(x, 0.05, z, count, GATE.w, 0.9, 0.5, DUST, 0.5, 1.4);
    fx.chunks(fx.debris, x, 0.2, z, r(0, 6), 8, 2.2, 0.5);
  }

  /** One of the crystals on the door bursts. */
  private crystal(world: World, left: number): void {
    const { fx } = this;
    const { realm } = world;
    const door = realm?.door?.spot;
    if (!realm || !door) return;
    const { foes } = realm.goals;
    const x = door.x + (foes - left - 1 - (foes - 1) / 2) * SEALS.gap;
    fx.chunks(fx.ice, x, SEALS.y, door.z + SEALS.z, Math.PI / 2, 9, 2.6, 1);
    fx.motes(x, SEALS.y, door.z + SEALS.z, 24, 0.2, 1.4, CURSE, 1.2, 0.05);
    fx.lights.flash(x, SEALS.y, door.z + SEALS.z + 0.4, 0x9a50ff, 18, 0.6);
  }

  private crack(x: number, z: number, angle: number, broken: boolean): void {
    const { fx } = this;
    if (!broken) {
      fx.sparks(x - dirX(angle) * 0.6, 1, z - dirZ(angle) * 0.6, angle + Math.PI, 1, 14, 6, STEEL);
      fx.dust(x, 1, z, 8, CRACK.w * 0.6, 0.8, 0.36, DUST, 0.5, 1);
      return;
    }
    for (let i = 0; i < 4; i++) {
      const [ox, oz] = [r(-1.3, 1.3), r(-0.4, 0.4)];
      fx.dust(x + ox, r(0.2, 1.4), z + oz, 14, 0.8, 2.4, 0.75, DUST, 0.6, 1.7);
      fx.chunks(fx.debris, x + ox, r(0.4, 1.6), z + oz, angle, 11, 4.4, 1.5);
    }
    fx.motes(x, 0.8, z, 24, 1.2, 1.2, CURSE, 1.2, 0.05);
    fx.lights.flash(x, 1.4, z, 0xffc890, 20, 0.35);
    fx.camera.shake(0.65);
    fx.camera.hit(0.03);
  }

  /** A false wall. The angle leads from the wall into the cave. */
  private hollow({ x, z, angle, phase }: Extract<SimEvent, { type: 'hollow' }>): void {
    const { fx } = this;
    const [dx, dz] = [dirX(angle), dirZ(angle)];
    const along = (side: number, out: number): readonly [number, number] => [
      x + dz * side + dx * out,
      z - dx * side + dz * out,
    ];
    if (phase === 'trickles') {
      const [px, pz] = along(r(-1, 1), 0.25);
      fx.dust(px, r(1, 1.7), pz, 3, 0.12, 0.25, 0.26, DUST, 0.42, 1.1);
      fx.chunks(fx.debris, px, 1.5, pz, angle, 3, 0.7, 0.3);
      return;
    }
    if (phase === 'cracks') {
      const [px, pz] = along(0, 0.3);
      fx.sparks(px, 1, pz, angle, 1, 8, 4, STEEL);
      fx.dust(px, 1.1, pz, 12, 1.1, 0.8, 0.4, DUST, 0.5, 1.2);
      fx.chunks(fx.debris, px, 1.4, pz, angle, 10, 2.2, 0.55);
      fx.camera.shake(0.16);
      return;
    }
    const opens = phase === 'opens';
    for (let i = -2; i <= 2; i++) {
      const [px, pz] = along(i * 0.6, opens ? r(0, 1.1) : 0.5);
      // The rock would cut a large cloud in two, so it rolls out into the cave.
      const [near, far] = opens ? [9, 7] : [6, 3];
      const [ox, oz] = [px + dx * 0.4, pz + dz * 0.4];
      fx.dust(ox, r(0.2, 1.1), oz, near, 0.6, opens ? 2.4 : 1.4, 0.5, DUST, 0.5, 1.4);
      fx.dust(px + dx, 0.15, pz + dz, far, 0.7, opens ? 3.2 : 1.8, 0.62, DUST, 0.36, 1.9);
      fx.chunks(fx.debris, px, r(0.6, 1.9), pz, angle, opens ? 9 : 4, opens ? 3.8 : 1.5, 1.3);
    }
    if (!opens) {
      fx.camera.shake(0.35);
      return;
    }
    const [ix, iz] = along(0, -2);
    fx.motes(ix, 0.8, iz, 30, 1.4, 1.1, GOLD, 1.7, 0.045);
    fx.lights.flash(ix, 1.5, iz, 0xffd090, 18, 0.9);
    fx.camera.shake(0.7);
    fx.camera.hit(0.03);
  }

  /** Something of the surroundings is struck. Each stuff has its own pieces and its own dust. */
  private smash({ x, z, angle, size, broken, stuff, falls }: Extract<SimEvent, { type: 'smash' }>): void {
    const { fx } = this;
    const { bits, tint } = PIECES[stuff];
    const target = fx[bits];
    if (!broken || falls) {
      // Only chips fly, and they fly back at whoever struck.
      const [cx, cz] = [x - dirX(angle) * size, z - dirZ(angle) * size];
      if (stuff !== 'ash') fx.sparks(cx, 0.8, cz, angle + Math.PI, 0.9, falls ? 14 : 7, 5, STEEL);
      fx.chunks(target, cx, 0.7, cz, angle + Math.PI, falls ? 9 : 4, 2.6, 0.36);
      fx.dust(cx, 0.6, cz, falls ? 14 : 4, 0.3, 0.8, 0.34, tint, 0.45, 0.9);
      if (falls) fx.camera.shake(0.22);
      return;
    }
    if (stuff === 'plant') {
      fx.chunks(target, x, 0.5, z, angle, 9, 3, 0.9);
      return;
    }
    const many = stuff === 'clay' ? 11 : 9;
    for (let i = 0; i < 2; i++)
      fx.chunks(
        target,
        x,
        0.35 + i * 0.4,
        z,
        angle + (i === 0 ? 0 : 2.6),
        many,
        i === 0 ? 4.6 : 2.4,
        stuff === 'wood' ? 1 : 0.7,
      );
    fx.dust(x, 0.3, z, 12, size, 1.7, 0.5, tint, 0.5, 1.1);
    if (stuff === 'ash') fx.motes(x, 0.6, z, 14, 0.4, 1.4, EMBER, 1.1, 0.04);
    fx.camera.kick(angle, 0.05);
    fx.camera.shake(stuff === 'clay' || stuff === 'ash' ? 0.07 : 0.14);
  }

  /** A pillar has met the ground, all along its length. */
  private toppled(x: number, z: number, angle: number): void {
    const { fx } = this;
    for (let i = 0; i < 5; i++) {
      const far = (0.3 + i * 0.68) * (TOPPLE.length / 2.9);
      const [px, pz] = [x + dirX(angle) * far, z + dirZ(angle) * far];
      fx.dust(px, 0.1, pz, 13, 0.6, 2.8, 0.75, DUST, 0.65, 1.9);
      fx.chunks(fx.debris, px, 0.4, pz, angle + (i % 2 === 0 ? 1.5 : -1.5), 8, 4, 1.25);
    }
    const end = [x + dirX(angle) * TOPPLE.length * 0.6, z + dirZ(angle) * TOPPLE.length * 0.6] as const;
    fx.marks.add(MARK.ring, end[0], end[1], 2.6, 0.5, 0xd8c8b0, { power: 0.7 });
    fx.camera.shake(0.6);
    fx.camera.hit(0.025);
  }

  /** Grit trickles, then everything shakes, then somebody is there. */
  private sleeper({ x, z, shell, phase, turn }: Extract<SimEvent, { type: 'sleeper' }>): void {
    const { fx } = this;
    const { lights, camera, marks } = fx;
    const high = shell === 'earth' ? 0.25 : shell === 'ash' || shell === 'roots' ? 1 : 1.8;
    const splinters = shell === 'ice' ? fx.ice : fx.debris;
    const tint = shell === 'ash' ? SMOKE : DUST;
    if (phase === 'murmurs') {
      fx.dust(x + r(-0.3, 0.3), high, z + r(-0.3, 0.3), 4, 0.15, 0.3, 0.2, tint, 0.45, 0.9);
      fx.chunks(splinters, x, high, z, r(0, 6.3), 3, 0.8, 0.22);
      return;
    }
    if (phase === 'stirs') {
      // Light through the first cracks
      lights.flash(x, high * 0.6 + 0.3, z, shell === 'ice' ? 0x58a8ff : 0x9a50ff, 15, SLEEPER.warns);
      marks.add(MARK.ring, x, z, 1.7, SLEEPER.warns, 0x8a50e0, { power: 0.8 });
      for (let i = 0; i < 3; i++) {
        fx.dust(x + r(-0.4, 0.4), high * r(0.4, 1), z + r(-0.4, 0.4), 7, 0.3, 0.7, 0.34, tint, 0.5, 1.3);
        fx.chunks(splinters, x, high * r(0.5, 1), z, r(0, 6.3), 3, 1.6, 0.3);
      }
      camera.shake(0.1);
      return;
    }
    if (shell === 'earth') {
      // The earth jumps, and the slab goes with it
      for (let i = 0; i < 4; i++) {
        const far = r(-0.6, 0.6);
        const [ox, oz] = [dirX(turn) * far, dirZ(turn) * far];
        fx.chunks(fx.debris, x + ox, 0.15, z + oz, i * 1.57, 8, 3, 0.8);
        fx.dust(x + ox, 0.1, z + oz, 12, 0.5, 2.6, 0.6, DUST, 0.65, 1.7);
      }
    } else
      for (let i = 0; i < 5; i++) {
        const y = 0.3 + (i / 5) * high;
        fx.chunks(splinters, x, y, z, i * 1.26, shell === 'ash' ? 4 : 8, 4.2, shell === 'ash' ? 0.5 : 0.95);
        fx.dust(x, y, z, 10, 0.5, 2.2, 0.6, tint, 0.6, 1.5);
      }
    if (shell === 'ash') fx.motes(x, 0.7, z, 26, 0.5, 1.6, EMBER, 1.3, 0.045);
    fx.motes(x, 0.8, z, 16, 0.5, 1.4, CURSE, 1.1, 0.05);
    lights.flash(x, 1.3, z, shell === 'ice' ? 0x78c0ff : 0x9a50ff, 30, 0.45);
    camera.shake(0.36);
  }

  private boards(x: number, z: number, angle: number, broken: boolean): void {
    const { fx } = this;
    fx.chunks(fx.debris, x, 1.2, z, angle, broken ? 26 : 9, broken ? 5.5 : 3.6, 0.7);
    fx.dust(x, 1.1, z, broken ? 26 : 9, broken ? 1.5 : 0.6, 1.6, 0.46, DUST, 0.5, 1.3);
    fx.sparks(x, 1.3, z, angle + Math.PI, 1.2, 10, 6, STEEL);
    fx.camera.kick(angle, 0.12);
    fx.camera.shake(broken ? 0.5 : 0.26);
    if (!broken) return;
    // What was behind them breathes out.
    fx.motes(x, 0.9, z - 0.8, 60, 1.3, 1.8, CURSE, 2.4, 0.07);
    fx.lights.flash(x, 1.5, z - 1.2, 0x8a3cff, 34, 1.2);
    fx.camera.hit(0.03);
  }

  private collapse(x: number, z: number): void {
    const { fx } = this;
    for (let i = 0; i < 8; i++) {
      const [ox, oz] = [r(-1.6, 1.6), r(-1.2, 1)];
      fx.dust(x + ox, r(0.2, 2.6), z + oz, 14, 1, 2.6, 0.95, DUST, 0.7, 2.4);
      fx.chunks(fx.debris, x + ox, r(1.5, 3.2), z + oz, r(0, 6), 9, 4, 1.6);
    }
    fx.camera.shake(1);
  }

  /** The night above: a fire, smoke from the chimneys, and what leaks through the boards. */
  private village(world: World): void {
    const { prologue } = world;
    if (!prologue) return;
    const { fire, boards } = prologue.data;
    this.fire(fire[0], fire[1]);
    // The way in keeps coming down until nothing can be seen any more.
    if (prologue.inside > 0.9 && this.beat % 3 === 0) {
      this.fx.dust(
        boards.x + r(-1.6, 1.6),
        r(0.4, 2.8),
        boards.z + r(-1.8, 0.8),
        7,
        0.9,
        1.6,
        0.9,
        DUST,
        0.65,
        2.4,
      );
      this.fx.camera.shake(0.12);
    }
    if (this.beat % 4 !== 0) return;
    this.fx.motes(boards.x, r(0.3, 1.6), boards.z - 0.5, 1, 1.2, 0.5, CURSE, 2, 0.045);
    if (this.beat % 16 !== 0) return;
    for (const p of world.map.props) {
      if (p.kind !== 'house') continue;
      const a = ((p.turn ?? 0) * Math.PI) / 180;
      const [cx, cz] = [1.35, -0.62];
      this.fx.dust(
        p.x + cx * Math.cos(a) + cz * Math.sin(a),
        4.8,
        p.z - cx * Math.sin(a) + cz * Math.cos(a),
        1,
        0.06,
        0.35,
        0.6,
        SMOKE,
        0.34,
        5.5,
      );
    }
  }

  private ambush(e: Extract<SimEvent, { type: 'ambush' }>, world: World): void {
    const { fx } = this;
    const { marks, lights, camera } = fx;
    const spot = world.realm?.ambushes.find((a) => a.spot.id === e.ambush)?.spot;
    for (const [x, z] of spot?.bars ?? []) this.door(x, z, 18);
    if (e.phase === 'start') {
      camera.shake(0.5);
      marks.add(MARK.ring, e.x, e.z, 7, 0.9, 0x9a50ff, { power: 1.4 });
      lights.flash(e.x, 1.6, e.z, 0x8a3cff, 30, 0.7);
    } else if (e.phase === 'won' && spot?.heart) {
      fx.chunks(fx.shards, e.x, HEART_HEIGHT, e.z, r(0, 6), 34, 6.5, 1.5);
      fx.motes(e.x, 1, e.z, 90, 0.7, 2.6, CURSE, 2, 0.08);
      fx.sparks(e.x, HEART_HEIGHT, e.z, 0, 3.1, 50, 10, CURSE);
      marks.add(MARK.burst, e.x, e.z, 4, 0.8, 0x8030ff, { power: 1.6 });
      marks.add(MARK.ring, e.x, e.z, 8, 1, 0xc090ff, { power: 1.6 });
      lights.flash(e.x, 1.8, e.z, 0xa060ff, 60, 1);
      camera.shake(0.8);
    }
  }

  /** Small things that never stop. They run at a fixed beat, whatever the frame rate. */
  update(world: World, dt: number): void {
    const { realm, prologue, player: p } = world;
    if (!realm && !prologue) return;
    this.timer += dt;
    const step = 1 / 30;
    let n = Math.min(3, Math.floor(this.timer / step));
    this.timer %= step;
    const near = (x: number, z: number): boolean => Math.abs(x - p.x) < FAR && Math.abs(z - p.z) < FAR * 0.7;
    for (; n > 0; n--) {
      this.beat++;
      this.village(world);
      if (!realm) continue;
      for (const { spot, done } of realm.camps) if (done && near(spot.x, spot.z)) this.fire(spot.x, spot.z);
      if (this.beat % 3 !== 0) continue;
      for (const a of realm.ambushes)
        if (a.spot.heart && a.phase !== 'won' && near(a.spot.x, a.spot.z))
          this.fx.motes(a.spot.x, HEART_HEIGHT - 0.5, a.spot.z, 1.4, 0.4, 0.7, CURSE, 1.1, 0.045);
      if (this.beat % 24 !== 0) continue;
      const { chests, keepsakes, coins } = realm;
      for (const c of chests)
        if (!c.done && near(c.spot.x, c.spot.z) && Math.random() < 0.7)
          this.glint(c.spot.x + r(-0.45, 0.45), 0.55 + r(0, 0.2), c.spot.z + 0.3);
      for (const k of keepsakes)
        if (!k.done && near(k.spot.x, k.spot.z))
          this.fx.motes(k.spot.x, 0.4, k.spot.z, 2, 0.3, 0.6, PALE, 1.6, 0.035);
      for (const c of coins)
        if (near(c.x, c.z) && Math.random() < 0.6) this.glint(c.x + r(-0.1, 0.1), 0.14, c.z);
      const { exit } = realm.data;
      if (exit && near(exit[0], exit[1])) this.fx.motes(exit[0], 0.1, exit[1], 5, 1.2, 1.1, CURSE, 1.8, 0.05);
    }
  }

  private glint(x: number, y: number, z: number): void {
    this.fx.flare(x, y, z, 0.11, [5, 3.8, 1.8], 0.22, 0.9);
  }

  private fire(x: number, z: number): void {
    const { fx } = this;
    // Red tongues outside, a bright core inside. Too many of them would only make a white ball.
    fx.flame(x + r(-0.26, 0.26), FIRE_HEIGHT + r(-0.12, 0.05), z + r(-0.26, 0.26), 0.36, FIRE, 2.1);
    if (this.beat % 2 === 0) fx.flame(x + r(-0.1, 0.1), FIRE_HEIGHT, z + r(-0.1, 0.1), 0.22, EMBER, 2.7);
    if (this.beat % 8 === 0) fx.motes(x, 0.7, z, 1, 0.25, 2.6, SPARK, 1.5, 0.035);
  }
}
