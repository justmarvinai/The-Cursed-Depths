import { ENEMIES } from '../../content/enemies.ts';
import { BOSS, MOVES } from '../../content/foreman.ts';
import { DIGGER } from '../../content/gravedigger.ts';
import { dirX, dirZ } from '../../shared/math.ts';
import type { SimEvent } from '../../sim/core/events.ts';
import type { World } from '../../sim/world.ts';
import type { BossView } from '../scene/bossView.ts';
import { AncientEffects } from './ancientEffects.ts';
import { ColossusEffects } from './colossusEffects.ts';
import { CURSE, DANGER, DUST, type Emitter, FIRE, ICE, PALE, type Rgb, r, STEEL } from './emitter.ts';
import type { FrostEffects } from './frostEffects.ts';
import { GravediggerEffects } from './gravediggerEffects.ts';
import { MARK } from './groundMarks.ts';
import type { JungleEffects } from './jungleEffects.ts';
import type { LavaEffects } from './lavaEffects.ts';
import type { TombEffects } from './tombEffects.ts';
import { UnquietEffects } from './unquietEffects.ts';
import { WardenEffects } from './wardenEffects.ts';

const GOLD: Rgb = [4.6, 3.1, 1.1];
type EventOf<T extends SimEvent['type']> = Extract<SimEvent, { type: T }>;

/** Everything a boss does to the hall, and what happens to it. The moves of the Foreman are painted here as well. */
export class BossEffects {
  readonly warden: WardenEffects;
  readonly colossus: ColossusEffects;
  readonly ancient: AncientEffects;
  readonly unquiet: UnquietEffects;
  readonly digger: GravediggerEffects;
  private readonly fx: Emitter;
  private readonly view: BossView;
  /** How far each line of breaking ground has been drawn. */
  private readonly drawn = new Map<number, number>();
  private timer = 0;
  private steps = 0;
  private rung = 0;
  /** Quarter turns of the whirl that have been drawn. */
  private turned = 0;
  /** How far each ring has been drawn. */
  private readonly waves = new Map<number, number>();
  private fallen = false;
  private shaken = 0;

  constructor(
    fx: Emitter,
    view: BossView,
    frost: FrostEffects,
    lava: LavaEffects,
    jungle: JungleEffects,
    tomb: TombEffects,
  ) {
    this.fx = fx;
    this.view = view;
    this.warden = new WardenEffects(fx, view, frost);
    this.colossus = new ColossusEffects(fx, view, lava);
    this.ancient = new AncientEffects(fx, jungle);
    this.unquiet = new UnquietEffects(fx, tomb);
    this.digger = new GravediggerEffects(fx, tomb);
  }

  /** What stone and steel throw up here. */
  private get spark(): Rgb {
    return this.fx.frozen ? ICE : this.fx.molten ? FIRE : STEEL;
  }

  clear(): void {
    this.drawn.clear();
    this.waves.clear();
    this.view.clear();
    this.warden.clear();
    this.colossus.clear();
    this.ancient.clear();
    this.unquiet.clear();
    this.digger.clear();
    this.fallen = false;
  }

  /** The warnings on the floor. */
  windup(e: EventOf<'windup'>, world: World): void {
    if (e.kind === 'flameColossus') {
      this.colossus.windup(e, world);
      return;
    }
    if (e.kind === 'ancientRoot') {
      this.ancient.windup(e, world);
      return;
    }
    if (e.kind === 'unquietOne') {
      this.unquiet.windup(e, world);
      return;
    }
    if (e.kind === 'gravedigger') {
      this.digger.windup(e, world);
      return;
    }
    if (e.kind === 'frostWarden') {
      this.warden.windup(e, world);
      return;
    }
    const { marks } = this.fx;
    const body = world.enemies.find((n) => n.id === e.enemy);
    const a = ENEMIES[e.kind].attacks.find((n) => n.id === e.attack);
    if (!body || !a) return;
    const owner = e.enemy;
    const angle = body.facing;
    if (a.kind === 'line') {
      const phase = world.realm?.bosses.find((b) => b.body === body)?.body?.phase ?? 0;
      const { half, length } = BOSS.line;
      for (const off of (a.id === 'groundSlam' ? BOSS.gaps : BOSS.fan)[phase])
        marks.add(MARK.lane, e.x, e.z, half, e.duration, DANGER, {
          angle,
          offset: off,
          length: length / 2,
          owner,
        });
    } else if (a.kind === 'spin')
      marks.add(MARK.sector, e.x, e.z, a.reach, e.duration, DANGER, { owner, power: 1.1 });
    else if (a.kind === 'charge')
      marks.add(MARK.lane, e.x, e.z, BOSS.run.reach, e.duration, DANGER, {
        angle,
        length: 13,
        owner,
        power: 1.1,
      });
    else if (a.kind === 'roar') marks.add(MARK.ring, e.x, e.z, 3, e.duration, 0x9a50ff, { power: 0.8 });
    else if (a.kind === 'swing')
      marks.add(MARK.sector, e.x, e.z, a.reach + a.lunge, e.duration, DANGER, {
        angle,
        arc: a.arc,
        owner,
        power: e.heavy ? 1.2 : 0.62,
      });
  }

  strike(e: EventOf<'strike'>, world: World): void {
    if (e.kind === 'flameColossus') {
      this.colossus.strike(e, world);
      return;
    }
    if (e.kind === 'ancientRoot') {
      this.ancient.strike(e, world);
      return;
    }
    if (e.kind === 'unquietOne') {
      this.unquiet.strike(e, world);
      return;
    }
    if (e.kind === 'gravedigger') {
      this.digger.strike(e);
      return;
    }
    if (e.kind === 'frostWarden') {
      this.warden.strike(e);
      return;
    }
    const { fx } = this;
    const { marks, lights, camera } = fx;
    const ahead = (d: number): [number, number] => [e.x + dirX(e.facing) * d, e.z + dirZ(e.facing) * d];
    switch (e.attack) {
      case 'hammerRight':
      case 'hammerLeft':
        for (const d of [-0.7, 0, 0.7])
          fx.dust(
            e.x + dirX(e.facing + d) * 2.4,
            0.05,
            e.z + dirZ(e.facing + d) * 2.4,
            5,
            0.4,
            2,
            0.4,
            DUST,
            0.5,
            0.8,
          );
        camera.shake(0.25);
        break;
      case 'hammerSlam': {
        const [x, z] = ahead(3);
        this.crash(x, z, 2.1, e.facing);
        break;
      }
      case 'groundLine': {
        const [x, z] = ahead(1.6);
        this.crash(x, z, 1.3, e.facing);
        break;
      }
      case 'stomp':
        this.crash(e.x, e.z, 1.5, e.facing);
        marks.add(MARK.ring, e.x, e.z, 3.6, 0.45, 0xff9050, { power: 1.4 });
        for (let i = 0; i < 9; i++)
          this.view.burst(e.x + dirX(i * 0.7) * 2.1, e.z + dirZ(i * 0.7) * 2.1, i * 0.7, r(0.5, 0.8));
        break;
      case 'haftShove': {
        const [x, z] = ahead(1.7);
        fx.sparks(x, 1.5, z, e.facing, 0.7, 14, 8, STEEL);
        fx.dust(x, 0.1, z, 7, 0.4, 2.4, 0.4, DUST, 0.5, 0.8);
        marks.add(MARK.ring, x, z, 1.5, 0.3, 0xff9050, { power: 0.9 });
        camera.shake(0.3);
        break;
      }
      case 'bossLeap':
      case 'hop':
        fx.dust(e.x, 0.05, e.z, e.attack === 'hop' ? 10 : 24, 0.7, 2.8, 0.5, DUST, 0.6, 1.1);
        marks.add(MARK.crack, e.x, e.z, e.attack === 'hop' ? 0.9 : 1.6, 9, 0x0c090b);
        fx.chunks(fx.debris, e.x, 0.2, e.z, r(0, 6), e.attack === 'hop' ? 4 : 10, 3.6, 0.8);
        camera.shake(e.attack === 'hop' ? 0.15 : 0.4);
        break;
      case 'whirl':
        this.turned = 0;
        fx.dust(e.x, 0.05, e.z, 16, 1, 3, 0.5, DUST, 0.6, 1.1);
        camera.shake(0.3);
        break;
      case 'groundSlam': {
        const [x, z] = ahead(2.6);
        this.crash(x, z, 1.6, e.facing);
        break;
      }
      case 'bell':
        this.rung = 0;
        break;
      case 'charge':
      case 'chargeAgain':
        fx.dust(e.x, 0.05, e.z, 18, 0.8, 2.8, 0.6, DUST, 0.6, 1.2);
        camera.shake(0.3);
        break;
      case 'roar':
        marks.add(MARK.ring, e.x, e.z, BOSS.push.reach, 0.8, 0xa060ff, { power: 2 });
        marks.add(MARK.ring, e.x, e.z, BOSS.push.reach * 0.7, 0.6, 0xd0b0ff, { power: 1.4 });
        for (let i = 0; i < 12; i++) fx.sparks(e.x, 1.6, e.z, (i / 12) * 6.28, 0.25, 6, 13, CURSE);
        fx.dust(e.x, 0.1, e.z, 30, 1.6, 6, 0.6, DUST, 0.55, 1.3);
        fx.motes(e.x, 1, e.z, 60, 1, 3, CURSE, 1.6, 0.08);
        lights.flash(e.x, 2.4, e.z, 0x9a50ff, 60, 1);
        camera.shake(1);
        camera.hit(0.05);
        break;
    }
  }

  /** The head of the hammer meets the floor. */
  private crash(x: number, z: number, size: number, angle: number): void {
    const { fx, view } = this;
    fx.marks.add(MARK.crack, x, z, 1.15 * size, 14, 0x0c090b);
    fx.marks.add(MARK.ring, x, z, 1.5 * size, 0.42, 0xff9050, { power: 1.3 });
    fx.dust(x, 0.05, z, 18 * size, 0.5 * size, 3.4, 0.55, DUST, 0.65, 1.2);
    fx.sparks(x, 0.2, z, angle, 3, 20 * size, 9, STEEL);
    for (let i = 0; i < 3 * size; i++) fx.chunks(fx.debris, x, 0.3, z, r(0, 6.3), 6, 4.6, 1);
    for (let i = 0; i < 4 * size; i++) {
      const a = (i / (4 * size)) * 6.28 + r(-0.3, 0.3);
      view.burst(x + dirX(a) * 0.55 * size, z + dirZ(a) * 0.55 * size, a, r(0.45, 0.85));
    }
    fx.lights.flash(x, 1, z, 0xff8840, 22 * size, 0.28);
    fx.camera.shake(0.4 * size);
    fx.camera.hit(0.02 * size);
  }

  handle(e: SimEvent, world: World): void {
    const { fx, view } = this;
    const { marks, lights, camera } = fx;
    switch (e.type) {
      case 'shock':
        this.drawn.set(e.shock, 0.6);
        break;
      case 'shockEnd':
        this.drawn.delete(e.shock);
        fx.dust(e.x, 0.1, e.z, 9, 0.5, 2, 0.45, DUST, 0.55, 1);
        fx.chunks(fx.debris, e.x, 0.3, e.z, r(0, 6), 5, 3.6, 0.8);
        break;
      case 'ring':
        marks.add(MARK.ring, e.x, e.z, BOSS.ring.reach * 1.06, BOSS.ring.reach / BOSS.ring.speed, 0xff6a38, {
          power: 2.4,
        });
        break;
      case 'land':
        if (e.kind === 'frostWarden') this.warden.handle(e);
        else if (e.kind === 'unquietOne') this.unquiet.handle(e, world);
        else if (e.kind === 'gravedigger') this.digger.handle(e, world);
        if (e.kind !== 'foreman') break;
        this.crash(e.x + dirX(e.facing) * 1.2, e.z + dirZ(e.facing) * 1.2, 2.3, e.facing);
        break;
      case 'pillar':
        for (const y of [0.6, 1.4, 2.2, 3]) {
          fx.dust(e.x, y, e.z, 14, 0.6, 2.8, 0.7, DUST, 0.65, 1.7);
          fx.chunks(fx.debris, e.x, y, e.z, e.angle, 6, 5, 1);
        }
        fx.sparks(e.x, 1.2, e.z, e.angle, 1.2, 40, 11, this.spark);
        if (fx.frozen) this.warden.handle(e);
        marks.add(MARK.crack, e.x, e.z, 1.7, 30, fx.frozen ? 0x18303e : 0x0c090b);
        lights.flash(e.x, 1.6, e.z, fx.frozen ? 0xa0dcff : 0xffc890, 34, 0.45);
        camera.shake(1);
        camera.hit(0.05);
        this.shaken = 1.6;
        break;
      case 'club':
      case 'heart':
      case 'nodeGone':
      case 'swamp':
      case 'shotEnd':
        this.ancient.handle(e, world);
        break;
      case 'husk':
      case 'echo':
      case 'echoGone':
      case 'ritual':
      case 'peace':
        this.unquiet.handle(e, world);
        break;
      case 'grave':
      case 'knock':
      case 'coffin':
      case 'lamp':
      case 'interred':
        this.digger.handle(e, world);
        break;
      case 'hand':
      case 'tide':
      case 'fireWall':
      case 'nova':
      case 'coreOut':
        this.colossus.handle(e);
        break;
      case 'iceBurst':
      case 'bareIce':
      case 'gale':
      case 'pillarWorn':
        this.warden.handle(e);
        break;
      case 'graveSeal':
        fx.motes(e.x, 0.8, e.z, 90, 0.6, 2.4, CURSE, 2, 0.07);
        fx.motes(e.x, 0.8, e.z, 50, 0.6, 2, GOLD, 1.8, 0.05);
        marks.add(MARK.ring, e.x, e.z, 6, 1.1, 0xffd890, { power: 1.4 });
        lights.flash(e.x, 1.6, e.z, 0xd0a0ff, 44, 1.2);
        break;
      case 'boss':
        this.ancient.handle(e, world);
        {
          const kind = world.realm?.bosses.find((b) => b.spot.id === e.boss)?.spot.kind;
          const own = kind === 'unquietOne' ? this.unquiet : kind === 'gravedigger' ? this.digger : null;
          own?.handle(e, world);
          if (own && e.event !== 'start') break;
        }
        if (e.event === 'start') {
          const spot = world.realm?.bosses.find((b) => b.spot.id === e.boss)?.spot;
          for (const [x, z] of spot?.bars ?? []) {
            fx.dust(x, 0.05, z, 22, 1.6, 0.9, 0.5, DUST, 0.5, 1.4);
            fx.chunks(fx.debris, x, 0.2, z, r(0, 6), 8, 2.2, 0.5);
          }
          camera.shake(0.45);
          this.fallen = false;
        } else if (e.event === 'cart') {
          fx.sparks(e.x, 1.2, e.z, 0, 3.1, 60, 13, STEEL);
          fx.chunks(fx.shards, e.x, 1.8, e.z, r(0, 6), 16, 6, 1.1);
          marks.add(MARK.ring, e.x, e.z, 3.6, 0.5, 0xffe0a0, { power: 1.6 });
          lights.flash(e.x, 2, e.z, 0xffe0a0, 44, 0.4);
          camera.shake(0.9);
          camera.hit(0.05);
        } else if (e.event === 'won') {
          view.clear();
          this.drawn.clear();
          for (let i = 0; i < 4; i++) fx.chunks(fx.shards, e.x, 1.4 + i * 0.4, e.z, i * 1.6, 12, 7, 1.4);
          fx.motes(e.x, 1, e.z, 120, 1, 3, CURSE, 2.4, 0.09);
          marks.add(MARK.ring, e.x, e.z, 9, 1.1, 0xc090ff, { power: 1.8 });
          marks.add(MARK.burst, e.x, e.z, 4, 0.9, 0x8030ff, { power: 1.6 });
          lights.flash(e.x, 2, e.z, 0xb070ff, 70, 1.2);
          camera.shake(1);
          camera.hit(0.07);
        }
        break;
    }
  }

  /** Follows what goes on for longer than a moment. */
  update(world: World, footfalls: number, dt: number): void {
    const { fx, view } = this;
    for (const s of world.shocks.list) {
      let far = this.drawn.get(s.id) ?? s.far;
      // A small crack throws up small stones.
      const size = s.shape.half / BOSS.line.half;
      for (; far < s.far; far += 0.52) {
        const side = r(-0.42, 0.42) * size;
        const x = s.x + dirX(s.angle) * far + dirZ(s.angle) * side;
        const z = s.z + dirZ(s.angle) * far - dirX(s.angle) * side;
        if (s.shape === DIGGER.rows.shape) {
          // His rows are straight, and what grows there is stone.
          far += 0.24;
          this.digger.row(s.x + dirX(s.angle) * far, s.z + dirZ(s.angle) * far, s.angle);
          continue;
        }
        view.burst(x, z, s.angle, r(0.6, 1.05) * size ** 1.6);
        fx.dust(x, 0.05, z, 3, 0.4, 1.4, 0.42, DUST, 0.55, 0.9);
        fx.sparks(x, 0.2, z, s.angle, 1.6, 3, 6, this.spark);
        if (Math.floor(far / 0.52) % 3 === 0) {
          fx.marks.add(MARK.crack, x, z, 0.95, 9, fx.frozen ? 0x18303e : 0x0c090b);
          fx.chunks(fx.debris, x, 0.2, z, s.angle, 2, 4, 0.8);
        }
      }
      this.drawn.set(s.id, far);
      fx.camera.shake(dt * 1.4 * size ** 3);
    }
    this.runRings(world);
    this.warden.storm(world, dt);
    this.colossus.update(world, dt);
    this.ancient.update(world, dt);
    this.unquiet.update(world, dt);
    this.shaken = Math.max(0, this.shaken - dt);
    if (this.shaken > 0) fx.camera.shake(dt * 1.6);

    const fight = world.realm?.bosses.find((b) => b.body !== null);
    const body = fight?.body;
    if (!fight || !body) return;
    const giant = body.def.kind === 'foreman';
    if (footfalls !== this.steps) {
      this.steps = footfalls;
      const run = body.attack?.kind === 'charge' && body.state === 'attack';
      fx.dust(body.x, 0.04, body.z, run ? 9 : 5, 0.5, run ? 2.2 : 1.1, run ? 0.5 : 0.34, DUST, 0.5, 0.9);
      const near = Math.hypot(body.x - world.player.x, body.z - world.player.z) < 14;
      if (near && fight.active) fx.camera.shake(run ? 0.22 : 0.1);
    }
    if (giant && body.state === 'attack' && body.attack?.kind === 'spin') this.whirl(body);
    // Rings of sound around the bell
    if (giant && body.state === 'attack' && body.attack?.kind === 'call') {
      const n = Math.floor(body.t / 0.1) + 1;
      if (n > this.rung && n < 6) {
        this.rung = n;
        fx.marks.add(MARK.ring, body.x, body.z, 4.5 + n, 0.7, 0xffc860, { power: 1.1 });
        fx.flare(
          body.x + dirX(body.facing + 0.6),
          3.1,
          body.z + dirZ(body.facing + 0.6),
          0.7,
          [3.2, 2.2, 0.8],
          0.16,
          0.9,
        );
      }
    }
    if (giant && body.state === 'dead') {
      if (!this.fallen && body.t > 2.2) {
        this.fallen = true;
        const x = body.x + dirX(body.facing) * 1.6;
        const z = body.z + dirZ(body.facing) * 1.6;
        fx.dust(x, 0.1, z, 46, 1.6, 3.4, 0.7, DUST, 0.65, 1.9);
        fx.marks.add(MARK.crack, x, z, 2.4, 40, 0x0c090b);
        fx.camera.shake(0.9);
      }
    }
    this.timer += dt;
    if (this.timer < 0.05) return;
    this.timer = 0;
    if (body.state === 'dead') {
      if (giant && body.t > 2.2 && body.t < 6.2) {
        const along = r(0, 2.8);
        fx.motes(
          body.x + dirX(body.facing) * along,
          0.3,
          body.z + dirZ(body.facing) * along,
          4,
          0.7,
          2.2,
          CURSE,
          2,
          0.07,
        );
      }
      return;
    }
    if (body.state === 'stagger') {
      // Stars around his head: hit him now.
      const a = body.t * 5;
      for (const k of [0, 2.1, 4.2])
        fx.motes(
          body.x + dirX(a + k) * 0.8 + dirX(body.facing) * 0.9,
          2.3,
          body.z + dirZ(a + k) * 0.8 + dirZ(body.facing) * 0.9,
          1,
          0.05,
          0.2,
          GOLD,
          0.45,
          0.09,
        );
    }
    if (!giant) return;
    if (body.phase > 0 && Math.random() < 0.3 + body.phase * 0.25)
      fx.motes(
        body.x,
        r(0.6, 2.6),
        body.z,
        body.phase,
        0.8,
        1.3,
        body.phase > 1 ? [3.2, 0.4, 1.6] : CURSE,
        1,
        0.055,
      );
    if (body.state === 'idle' && Math.random() < 0.2)
      fx.motes(body.x, 1.8, body.z, 1, 0.7, 0.5, PALE, 1.2, 0.03);
  }

  /** Stones jump up all around where the wave runs through. */
  private runRings(world: World): void {
    const { fx, view } = this;
    for (const s of world.shocks.rings) {
      let far = this.waves.get(s.id) ?? s.far;
      for (; far < s.far; far += 0.62) {
        const n = Math.round(6 + far * 4.5);
        const turn = r(0, 6.28);
        for (let i = 0; i < n; i++) {
          const a = turn + (i / n) * 6.28;
          const x = s.x + dirX(a) * far;
          const z = s.z + dirZ(a) * far;
          view.burst(x, z, a, r(0.42, 0.7), 0.55);
          if (i % 2) fx.dust(x, 0.05, z, 1, 0.2, 1.1, 0.36, DUST, 0.5, 0.6);
          if (i % 3 === 0) fx.sparks(x, 0.15, z, a, 0.8, 1, 5, STEEL);
        }
        fx.camera.shake(0.05);
      }
      this.waves.set(s.id, far);
    }
    for (const id of this.waves.keys())
      if (!world.shocks.rings.some((s) => s.id === id)) this.waves.delete(id);
  }

  /** The head of the hammer draws a circle of dust and sparks around him. */
  private whirl(body: { x: number; z: number; t: number }): void {
    const { fx } = this;
    const n = Math.floor(body.t / (BOSS.spin.turn / 4)) + 1;
    if (n <= this.turned) return;
    this.turned = n;
    const reach = MOVES.whirl.reach - 0.3;
    for (let i = 0; i < 4; i++) {
      const a = -n * 1.571 + i * 0.4;
      const x = body.x + dirX(a) * reach;
      const z = body.z + dirZ(a) * reach;
      fx.dust(x, 0.05, z, 2, 0.3, 2.2, 0.42, DUST, 0.5, 0.8);
      fx.sparks(x, 0.9, z, a - 1.57, 0.4, 3, 8, STEEL);
    }
    if (n % 2)
      fx.marks.add(MARK.ring, body.x, body.z, MOVES.whirl.reach * 1.12, 0.42, 0xff5a30, { power: 1.5 });
    fx.camera.shake(0.09);
  }

  /** The hammer hits the crystal while he works. */
  stroke(x: number, z: number, facing: number): void {
    const { fx } = this;
    const [hx, hz] = [x + dirX(facing) * 2.3, z + dirZ(facing) * 1.5];
    fx.sparks(hx, 1.2, hz, facing + Math.PI, 1.3, 16, 7, STEEL);
    fx.sparks(hx, 1.2, hz, facing + Math.PI, 1.6, 12, 6, CURSE);
    fx.lights.flash(hx, 1.6, hz + 0.4, 0xb070ff, 12, 0.3);
  }
}
