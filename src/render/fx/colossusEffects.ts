import * as THREE from 'three';
import { COLOSSUS } from '../../content/colossus.ts';
import { clamp, damp, lerp, smoothstep } from '../../shared/math.ts';
import type { SimEvent } from '../../sim/core/events.ts';
import { Colossus } from '../../sim/entities/colossus.ts';
import type { ColossusHand } from '../../sim/entities/colossusHand.ts';
import { TIDE_GRID } from '../../sim/room/tide.ts';
import type { World } from '../../sim/world.ts';
import type { ColossusActor } from '../characters/colossusActor.ts';
import { LAKE } from '../materials/lavaMaterials.ts';
import type { BossView } from '../scene/bossView.ts';
import { DANGER, type Emitter, FIRE, type Rgb, r } from './emitter.ts';
import { createSheetMaterial, type SheetMaterial } from './flames.ts';
import { MARK } from './groundMarks.ts';
import { CINDER, type LavaEffects } from './lavaEffects.ts';

type EventOf<T extends SimEvent['type']> = Extract<SimEvent, { type: T }>;

const GLOW: Rgb = [3.6, 0.95, 0.12];
const SMOKE: Rgb = [0.05, 0.042, 0.04];
const STEAM: Rgb = [0.3, 0.27, 0.26];
const WALLS = 3;
/** Height of a wall of fire in metres. */
const TALL = 3.2;
/** Seconds between two rounds of small things in the air. */
const BEAT = 0.03;
/** Seconds until the whole lake has turned to stone. */
const COOLS = 3.6;
/** Metres a second that the flames of a nova run. */
const RUNS = 15;

/** What the Flame Colossus does with its hands and with its lake. */
export class ColossusEffects {
  readonly group = new THREE.Group();
  private readonly fx: Emitter;
  private readonly view: BossView;
  private readonly lava: LavaEffects;
  private readonly walls: { mesh: THREE.Mesh; look: SheetMaterial }[] = [];
  private timer = 0;
  private time = 0;
  /** Seconds since the last nova, and where it was. */
  private nova = 9;
  private readonly at = { x: 0, z: 0 };
  private fallen = false;
  private woken = 0;

  constructor(fx: Emitter, view: BossView, lava: LavaEffects) {
    this.fx = fx;
    this.view = view;
    this.lava = lava;
    const plane = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
    for (let i = 0; i < WALLS; i++) {
      const look = createSheetMaterial(true);
      const mesh = new THREE.Mesh(plane, look);
      mesh.visible = false;
      mesh.renderOrder = 6;
      this.walls.push({ mesh, look });
      this.group.add(mesh);
    }
  }

  clear(): void {
    this.nova = 9;
    this.fallen = false;
    this.woken = 0;
    for (const w of this.walls) w.mesh.visible = false;
    LAKE.uStage.value.set(0, 0, 0, 0);
    LAKE.uWet.value.fill(0);
    LAKE.uCooled.value = 0;
  }

  // ---- Warnings

  windup(e: EventOf<'windup'>, world: World): void {
    const { marks } = this.fx;
    const giant = world.enemies.find((n) => n.id === e.enemy);
    if (!(giant instanceof Colossus) || !giant.attack) return;
    const a = giant.attack;
    const [x0, z0, x1, z1] = giant.stage;
    const hands = giant.hands.filter((h) => h.mode === 'aim');
    switch (a.kind) {
      case 'handSlam':
        for (const h of hands)
          marks.add(MARK.sector, h.x, h.z, a.reach, e.duration + a.active, DANGER, {
            owner: h.id,
            power: 1.3,
          });
        break;
      case 'handSwipe':
        for (const h of hands)
          marks.add(MARK.lane, h.x, h.z, a.reach, e.duration + a.active * 0.5, DANGER, {
            angle: h.side < 0 ? Math.PI / 2 : -Math.PI / 2,
            length: (x1 - x0 + COLOSSUS.hand.beyond * 2) / 2,
            owner: h.id,
            power: 1.1,
          });
        break;
      case 'handClap': {
        const [left] = giant.hands;
        marks.add(MARK.lane, left.to.x - 1.6, left.z, a.reach, e.duration + a.active, DANGER, {
          angle: Math.PI / 2,
          length: 2.55,
          owner: left.id,
          power: 1.3,
        });
        break;
      }
      case 'spit':
        marks.add(MARK.sector, giant.x, giant.z + 2.4, 9, e.duration, DANGER, {
          arc: COLOSSUS.spit.arc,
          angle: 0,
          power: 0.55,
        });
        break;
      case 'wall': {
        // Dark lanes: this is where nothing will burn.
        const half = COLOSSUS.wall.hole;
        const edges = [x0, ...giant.gaps.flatMap((h) => [h - half, h + half]).sort((p, q) => p - q), x1];
        for (let i = 0; i + 1 < edges.length; i += 2) {
          const wide = edges[i + 1] - edges[i];
          if (wide < 0.3) continue;
          marks.add(MARK.lane, (edges[i] + edges[i + 1]) / 2, z0 - 0.4, wide / 2, e.duration + 0.5, DANGER, {
            angle: 0,
            length: (z1 - z0 + 0.8) / 2,
            power: 0.8,
          });
        }
        break;
      }
      case 'nova':
        marks.add(MARK.sector, giant.x, giant.z + 1, a.reach, e.duration, DANGER, {
          owner: e.enemy,
          power: 1.4,
        });
        break;
      case 'roar':
        marks.add(MARK.ring, giant.x, giant.z + 1, 4, e.duration, 0x9a50ff, { power: 0.9 });
        break;
    }
  }

  strike(e: EventOf<'strike'>, world: World): void {
    const { fx } = this;
    const giant = world.enemies.find((n) => n.id === e.enemy);
    if (!(giant instanceof Colossus)) return;
    switch (giant.attack?.kind) {
      case 'roar':
        this.shout(giant.x, giant.z + 1);
        break;
      case 'spit':
        fx.fireball(giant.x, 3, giant.z + 2.4, 1.6, 20);
        fx.lights.flash(giant.x, 3, giant.z + 3, 0xff7a28, 40, 0.5);
        fx.camera.shake(0.25);
        break;
      case 'rain':
        fx.fireball(giant.x, 6, giant.z + 0.6, 1.6, 26);
        fx.camera.shake(0.3);
        break;
      case 'handSwipe':
        fx.camera.shake(0.3);
        break;
    }
  }

  /** A cry that runs over the whole platform. */
  private shout(x: number, z: number): void {
    const { fx } = this;
    fx.marks.add(MARK.ring, x, z, COLOSSUS.push.reach * 1.2, 0.8, 0xa060ff, { power: 2 });
    fx.marks.add(MARK.ring, x, z, COLOSSUS.push.reach * 0.8, 0.6, 0xffc090, { power: 1.4 });
    for (let i = 0; i < 14; i++) fx.sparks(x, 2, z, (i / 14) * 6.28, 0.25, 6, 14, FIRE);
    fx.dust(x, 0.1, z, 34, 2.4, 6, 0.7, CINDER, 0.55, 1.4);
    fx.motes(x, 2, z, 60, 1.6, 3, [1.5, 0.4, 3.4], 1.6, 0.08);
    fx.lights.flash(x, 3, z + 1, 0xff8a40, 70, 1.1);
    fx.camera.shake(1);
    fx.camera.hit(0.05);
  }

  /** A hand comes down like a falling house. */
  private crash(x: number, z: number, size: number): void {
    const { fx, view } = this;
    fx.marks.add(MARK.crack, x, z, 1.7 * size, 16, 0x0c090b);
    fx.marks.add(MARK.ring, x, z, 3.1 * size, 0.45, 0xff9040, { power: 1.8 });
    fx.dust(x, 0.05, z, 30 * size, 1.2 * size, 4.2, 0.6, CINDER, 0.65, 1.3);
    fx.sparks(x, 0.2, z, 0, 3.1, 44 * size, 11, FIRE);
    fx.fireball(x, 0.15, z, 1.5 * size, 18);
    for (let i = 0; i < 5; i++) fx.chunks(fx.debris, x, 0.3, z, i * 1.26, 5 * size, 5.4, 1);
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * 6.28 + r(-0.2, 0.2);
      view.burst(x + Math.sin(a) * 1.65 * size, z + Math.cos(a) * 1.65 * size, a, r(0.5, 0.85) * size);
    }
    fx.lights.flash(x, 1.2, z, 0xff7424, 46 * size, 0.35);
    fx.camera.shake(0.75 * size);
    fx.camera.hit(0.035 * size);
  }

  handle(e: SimEvent): void {
    const { fx, view } = this;
    const { marks, lights, camera } = fx;
    switch (e.type) {
      case 'hand':
        if (e.phase === 'land') {
          marks.cancel(e.hand);
          this.crash(e.x, e.z, e.job === 'clap' ? 0.72 : 1);
        } else {
          fx.dust(e.x, 0.1, e.z, 14, 1, 2.2, 0.5, CINDER, 0.6, 1.1);
          fx.chunks(fx.debris, e.x, 0.4, e.z, r(0, 6), 9, 3.4, 0.8);
          fx.sparks(e.x, 0.3, e.z, 0, 3.1, 16, 5, FIRE);
          camera.shake(0.2);
        }
        break;
      case 'tide':
        if (e.phase === 'rise') {
          camera.shake(0.6);
          lights.flash(LAKE_MIDDLE.x, 2, LAKE_MIDDLE.z, 0xff6a1c, 60, 0.8);
        } else if (e.phase === 'warn') camera.shake(0.3);
        break;
      case 'fireWall':
        fx.fireball(e.x, 0.4, e.z, 2.4, 20);
        lights.flash(e.x, 2, e.z + 1, 0xff7a28, 50, 1.4);
        camera.shake(0.35);
        break;
      case 'nova': {
        this.nova = 0;
        Object.assign(this.at, { x: e.x, z: e.z });
        marks.add(MARK.burst, e.x, e.z, e.radius * 1.2, 0.7, 0xff5a10, { power: 2.4 });
        marks.add(MARK.ring, e.x, e.z, e.radius * 1.3, 0.55, 0xffb060, { power: 2.4 });
        marks.add(MARK.ash, e.x, e.z, e.radius * 0.95, 30, 0x0e0a09);
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * 6.28;
          fx.fireball(e.x + Math.sin(a) * 2.4, 0.5, e.z + Math.cos(a) * 2.4, 1.6, 7);
          fx.sparks(e.x, 1, e.z, a, 0.5, 14, 17, FIRE);
          fx.chunks(fx.debris, e.x, 1, e.z, a, 4, 8, 1);
        }
        fx.dust(e.x, 0.3, e.z, 40, 3.4, 5, 0.9, SMOKE, 0.7, 2);
        for (let i = 0; i < 26; i++) {
          const a = (i / 26) * 6.28;
          view.burst(e.x + Math.sin(a) * e.radius * 0.8, e.z + Math.cos(a) * e.radius * 0.8, a, r(0.5, 0.9));
        }
        lights.flash(e.x, 3, e.z + 1, 0xffa050, 130, 0.9);
        camera.shake(1);
        camera.hit(0.09);
        break;
      }
      case 'coreOut': {
        fx.chunks(fx.shards, e.x, 1.6, e.z, 0, 12, 6, 1.2);
        fx.chunks(fx.debris, e.x, 1.4, e.z, r(0, 6), 14, 6, 0.9);
        fx.fireball(e.x, 1.4, e.z, 1.5, 24);
        fx.sparks(e.x, 1.6, e.z, 0, 3.1, 50, 13, [5, 3.2, 1.2]);
        fx.dust(e.x, 1.6, e.z, 26, 0.6, 2.6, 0.7, STEAM, 0.6, 2);
        marks.add(MARK.ring, e.x, e.z, 4.4, 0.55, 0xffe0a0, { power: 1.8 });
        lights.flash(e.x, 2.4, e.z, 0xffe0a0, 60, 0.6);
        camera.shake(0.9);
        camera.hit(0.06);
        break;
      }
    }
  }

  // ---- Everything that goes on for longer than a moment

  /** The body itself: fires in its shoulders, smoke out of its pipes, and what its movements throw up. */
  follow(giant: Colossus, actor: ColossusActor, dt: number): void {
    const { fx } = this;
    const { flames } = this.lava;
    const dead = giant.state === 'dead';
    const wild = 1 + actor.heat * 1.3 + actor.breath * 0.35;
    actor.cores.forEach((c, i) => {
      if (!giant.cores[i] || (dead && giant.t > 0.8)) {
        if (Math.random() < dt * 14) fx.dust(c.x, c.y, c.z, 1, 0.25, 0.9, 0.5, SMOKE, 0.5, 2.2);
        return;
      }
      const wide = i === 1 ? 0.3 : 0.38;
      const size = (i === 1 ? 1.05 : 1.2) * wild * (giant.spentOut ? 0.6 : 1);
      for (let k = 0; k < 4; k++) {
        const a = k * 1.57 + i;
        flames.put(
          c.x + Math.sin(a) * wide,
          c.y - 0.25,
          c.z + Math.cos(a) * wide,
          size * (k ? 0.85 : 1.1),
          i * 5 + k * 1.9,
          0.46,
        );
      }
      fx.flare(c.x, c.y + 0.1, c.z, 1 * wild, [1, 0.28, 0.04], 0.05, 0.25);
      if (Math.random() < dt * 16 * wild) fx.motes(c.x, c.y + 0.3, c.z, 1, 0.4, 2.2, GLOW, 1.4, 0.05);
      // Open and within reach: hit it here.
      if (giant.open && giant.phase > 1 && Math.random() < dt * 20)
        fx.motes(c.x, c.y + 0.4, c.z, 1, 0.5, 0.7, [4.6, 3.1, 1.1], 0.5, 0.09);
    });
    if (actor.breath > 0.05) {
      const { mouth } = actor;
      fx.flare(
        mouth.x,
        mouth.y,
        mouth.z,
        0.3 + actor.breath * 0.6,
        [2.6, 0.8, 0.12],
        0.05,
        actor.breath * 0.6,
      );
      if (Math.random() < dt * 60 * actor.breath)
        fx.flame(mouth.x + r(-0.3, 0.3), mouth.y, mouth.z, 0.6, [2.2, 0.6, 0.08], 2);
    }
    if (actor.heat > 0.05 && Math.random() < dt * 110 * actor.heat) {
      // Everything glowing is drawn in before it bursts.
      const a = r(0, 6.28);
      const far = r(3, 6.6);
      const [x, z] = [giant.x + Math.sin(a) * far, giant.z + 1 + Math.cos(a) * far];
      fx.gust(x, r(0.2, 2.4), z, -Math.sin(a), -Math.cos(a), far * 2.4, [4.4, 1.5, 0.25]);
    }
    if (!dead && giant.state !== 'idle')
      for (const p of actor.pipes)
        if (Math.random() < dt * 9) fx.dust(p.x, p.y, p.z, 1, 0.2, 1.1, 0.6, SMOKE, 0.42, 3);
    this.wake(giant, dt);
    this.fall(giant);
    for (const h of giant.hands) this.hand(h, dt);
  }

  /** It breaks through the surface of the lake. */
  private wake(giant: Colossus, dt: number): void {
    const { fx } = this;
    if (giant.state !== 'alert') {
      this.woken = 0;
      return;
    }
    const before = this.woken;
    this.woken = giant.t;
    const now = (t: number): boolean => before < t && giant.t >= t;
    if (now(0.15))
      for (const k of [-1, 1]) {
        const x = giant.x + k * 5;
        fx.fireball(x, 0.2, giant.z + 1.6, 2, 26);
        fx.sparks(x, 0.3, giant.z + 1.6, 0, 3.1, 40, 11, FIRE);
        fx.lights.flash(x, 1.5, giant.z + 2.6, 0xff7020, 40, 0.5);
        fx.camera.shake(0.5);
      }
    if (now(0.75)) for (const k of [-1, 1]) this.crash(giant.x + k * 5, giant.z + 4.6, 0.8);
    if (now(2.6)) this.shout(giant.x, giant.z + 1);
    if (giant.t > 0.7 && giant.t < 2.4 && Math.random() < dt * 60) {
      const a = r(0, 6.28);
      const [x, z] = [giant.x + Math.sin(a) * 2.6, giant.z + Math.cos(a) * 2.2];
      fx.fireball(x, 0.1, z, 1, 7);
      fx.sparks(x, 0.4, z, a, 0.8, 8, 7, FIRE);
      fx.camera.shake(0.07);
    }
  }

  private fall(giant: Colossus): void {
    const { fx } = this;
    if (giant.lean < 0.5) this.fallen = false;
    else if (giant.lean > 0.86 && !this.fallen && giant.state !== 'dead') {
      this.fallen = true;
      const z = giant.stage[1] + 0.7;
      for (const k of [-2.2, 0, 2.2]) {
        fx.dust(giant.x + k, 0.1, z, 24, 1.2, 4, 0.7, CINDER, 0.65, 1.6);
        fx.chunks(fx.debris, giant.x + k, 0.4, z, r(-1, 1), 10, 5.4, 1);
        fx.marks.add(MARK.crack, giant.x + k, z, 1.7, 20, 0x0c090b);
        fx.sparks(giant.x + k, 0.4, z, 0, 1.6, 26, 10, FIRE);
      }
      fx.marks.add(MARK.ring, giant.x, z, 5.5, 0.55, 0xffc080, { power: 1.6 });
      fx.lights.flash(giant.x, 1.6, z + 1, 0xff8a40, 60, 0.5);
      fx.camera.shake(1);
      fx.camera.hit(0.05);
    }
  }

  private hand(h: ColossusHand, dt: number): void {
    const { fx } = this;
    if (h.mode === 'aim') {
      if (h.job === 'slam') fx.marks.follow(h.id, h.x, h.z, 0);
      else if (h.job === 'swipe') fx.marks.follow(h.id, h.x, h.z, h.side < 0 ? Math.PI / 2 : -Math.PI / 2);
      else if (h.side < 0) fx.marks.follow(h.id, h.to.x - 1.6, h.z, Math.PI / 2);
      // Drops of lava fall from the hand before it does.
      if (h.job === 'slam' && Math.random() < dt * 24)
        fx.sparks(h.x + r(-0.8, 0.8), 3.6, h.z + r(-0.8, 0.8), 0, 3.1, 1, 1.6, FIRE);
      return;
    }
    if (h.mode !== 'strike' || h.job === 'slam') return;
    if (Math.random() < dt * 70) {
      const back = h.side < 0 ? -Math.PI / 2 : Math.PI / 2;
      fx.dust(h.x, 0.05, h.z + r(-1.1, 1.1), 3, 0.4, 2.6, 0.5, CINDER, 0.6, 1);
      fx.sparks(h.x, 0.2, h.z + r(-1.1, 1.1), back, 0.8, 5, 8, FIRE);
      fx.chunks(fx.debris, h.x, 0.2, h.z + r(-1, 1), back + Math.PI, 1, 4.5, 0.7);
      fx.camera.shake(0.06);
    }
  }

  update(world: World, dt: number): void {
    const { fx } = this;
    this.time += dt;
    const fight =
      world.realm?.bosses.find(
        (b) => b.spot.lake && Math.hypot(b.spot.x - world.player.x, b.spot.z - world.player.z) < 70,
      ) ?? null;
    // ---- The lake is shown by the floor itself
    const { uStage, uWet, uCool, uCooled } = LAKE;
    if (!fight?.spot.lake) {
      uStage.value.set(0, 0, 0, 0);
      uCooled.value = 0;
    } else {
      const [x0, z0, x1, z1] = fight.spot.hall;
      LAKE_MIDDLE.x = (x0 + x1) / 2;
      LAKE_MIDDLE.z = (z0 + z1) / 2;
      uCool.value.set(...fight.spot.lake);
      const cold = world.field.cooled !== null;
      if (cold && uCooled.value === 0 && fight.phase === 'won' && fight.body === null) uCooled.value = 1;
      const before = uCooled.value;
      uCooled.value = clamp(before + (cold ? dt / COOLS : -dt), 0, 1);
      if (cold && before < 1 && Math.random() < dt * 40) this.steam(fight.spot.lake);
      const { flood } = world.heat.tide;
      if (flood) uStage.value.set(...flood.edges);
      else uStage.value.set(x0, z0, x1, z1);
      for (let i = 0; i < uWet.value.length; i++) {
        let v = 0;
        if (flood?.wet[i]) {
          if (flood.state === 'warn') v = -clamp(flood.t / (flood.warn * 0.55), 0.12, 1);
          else if (flood.state === 'high') v = smoothstep(0, 0.32, flood.t);
          else v = 1 - smoothstep(0, flood.ebbs, flood.t);
        }
        uWet.value[i] = v;
      }
    }
    this.showWalls(world, dt);
    if (this.nova < 0.6) {
      this.nova += dt;
      const far = this.nova * RUNS;
      if (far < 7.4)
        for (let i = 0; i < 30; i++) {
          const a = (i / 30) * 6.28 + this.time;
          this.lava.flames.put(
            this.at.x + Math.sin(a) * far,
            0,
            this.at.z + Math.cos(a) * far,
            1.7 * (1 - far / 12),
            i * 2.7,
            0.7,
          );
        }
    }
    this.timer += dt;
    if (this.timer < BEAT) return;
    this.timer %= BEAT;
    const { flood } = world.heat.tide;
    if (!flood || flood.state === 'ebb') return;
    const [x0, z0, x1, z1] = flood.edges;
    const [w, d] = [(x1 - x0) / TIDE_GRID.cols, (z1 - z0) / TIDE_GRID.rows];
    for (let k = 0; k < 3; k++) {
      const i = Math.floor(Math.random() * flood.wet.length);
      if (!flood.wet[i]) continue;
      const x = x0 + ((i % TIDE_GRID.cols) + Math.random()) * w;
      const z = z0 + (Math.floor(i / TIDE_GRID.cols) + Math.random()) * d;
      if (flood.state === 'warn') {
        if (Math.random() < 0.5) fx.sparks(x, 0.05, z, r(0, 6.3), 0.6, 2, 3.4, FIRE);
        else fx.dust(x, 0.05, z, 1, 0.2, 0.8, 0.34, STEAM, 0.3, 1.1);
      } else if (Math.random() < 0.6) fx.motes(x, 0.05, z, 1, 0.3, 1.8, GLOW, 1, 0.045);
      else fx.flame(x, 0.1, z, 0.5, [2.6, 0.7, 0.1], 1.2);
    }
  }

  /** White clouds where the lava turns to stone. */
  private steam(lake: readonly [number, number, number, number]): void {
    const x = r(lake[0] + 4, lake[2] - 4);
    const z = r(lake[1] + 3, lake[3] - 3);
    this.fx.dust(x, 0.1, z, 5, 1.4, 1.4, 0.8, STEAM, 0.4, 2.6);
    this.fx.camera.shake(0.03);
  }

  private showWalls(world: World, dt: number): void {
    const { walls } = world.heat.tide;
    this.walls.forEach((w, i) => {
      const wall = walls[i];
      w.mesh.visible = wall !== undefined;
      if (!wall) return;
      const { uTime, uGrown, uSize, uHoles, uPower } = w.look.uniforms;
      const wide = wall.x1 - wall.x0;
      const mid = (wall.x0 + wall.x1) / 2;
      const left = wall.end - wall.z;
      uTime.value += dt;
      uGrown.value = lerp(uGrown.value, wall.wait > 0 ? 0.4 : clamp(left / 1.4, 0, 1), damp(14, dt));
      uPower.value = 0.62;
      uSize.value.set(wide / 2, TALL);
      const to = (x: number): number => (x - mid) / (wide / 2);
      const [a, b, c] = wall.holes;
      uHoles.value.set(
        a === undefined ? 9 : to(a),
        b === undefined ? 9 : to(b),
        c === undefined ? 9 : to(c),
        wall.hole / (wide / 2),
      );
      w.mesh.position.set(mid, 0, wall.z);
      w.mesh.scale.set(wide, TALL, 1);
      w.mesh.rotation.x = -0.22;
      // Single flames in front and behind give it depth.
      const n = Math.round(wide / 0.62);
      for (let k = 0; k < n; k++) {
        const x = wall.x0 + ((k + 0.5) / n) * wide;
        if (wall.holes.some((h) => Math.abs(x - h) < wall.hole + 0.1)) continue;
        this.lava.flames.put(x, 0, wall.z + (k % 2 ? 0.28 : -0.24), 1.2 * uGrown.value, k * 1.7 + i, 0.5);
        if (Math.random() < dt * 3) this.fx.sparks(x, 0.5, wall.z, 0, 0.6, 1, 6, FIRE);
      }
    });
  }
}

/** Middle of the platform of the fight that is close. */
const LAKE_MIDDLE = { x: 0, z: 0 };
