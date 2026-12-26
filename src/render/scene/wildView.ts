import * as THREE from 'three';
import { DEWCUP, GLOB, HOLD, PUFF, SEED, SNAPPER, VINES } from '../../content/wild.ts';
import { clamp, damp, dirX, dirZ, lerp, smoothstep } from '../../shared/math.ts';
import type { SimEvent } from '../../sim/core/events.ts';
import type { Dewcup, Puff, Snapper, Vine } from '../../sim/room/wild.ts';
import type { World } from '../../sim/world.ts';
import { createSculptMaterial, type SculptMaterial } from '../materials/sculptMaterial.ts';
import type { ModelLibrary } from '../models/library.ts';
import { castSimpleShadow } from '../models/shadowRange.ts';
import { groundHeight } from './ground.ts';
import { Herd } from './herd.ts';

const COUNT = { plants: 16, grabs: 14, tosses: 24, spears: 260, fences: 24, flowers: 8, petals: 72 } as const;
/** Half of what can be seen, in metres. Plants outside are not drawn. */
const VIEW = { x: 21, z: 15 } as const;
/**
 * Angles of a snapper's lobes: waiting, wide open before it bites, and shut. Upright is -1.57, and there the rims
 * of both lobes touch. The hinge lies so far above the ground, and it rises when the plant opens its mouth.
 */
const JAW = { waits: -0.44, gapes: -0.14, shut: -1.5, hinge: 0.24, rises: 0.13 } as const;
/** Seconds in which a spear shoots up, stands, and sinks again. */
const SPEAR = { rises: 0.08, stands: 0.42, sinks: 0.5 } as const;
/** Height at which the water of a dewcup stands. */
const DEW = 0.62;
/** Seconds until the last of the great tree is gone. */
export const WITHERS = 4.5;
/** Metres above the ground at which petals fly. */
const FLIGHT = 0.95;

interface Spear {
  t: number;
  x: number;
  z: number;
  turn: number;
  size: number;
  leanX: number;
  leanZ: number;
}

/** Roots that have closed around nothing. */
interface Snatch {
  x: number;
  z: number;
  t: number;
  size: number;
}

/** 0 to 1: how much something tall in this place hides the hero. */
export const behind = (hero: { x: number; z: number }, x: number, z: number): number =>
  smoothstep(3.6, 2.4, Math.abs(hero.x - x)) *
  smoothstep(-0.6, -1.6, hero.z - z) *
  smoothstep(-8, -6.4, hero.z - z);

/** What grows in the Enchanted Jungle and moves by itself: vines, snappers, puffballs, dewcups, fences, seeds and spears. */
export class WildView {
  readonly group = new THREE.Group();
  private readonly herds: Herd[] = [];
  private readonly beds: Herd;
  private readonly grabs: Herd;
  private readonly jaws: Herd;
  private readonly roots: Herd;
  private readonly puffs: Herd;
  private readonly cups: Herd;
  private readonly dews: Herd;
  private readonly spears: Herd;
  private readonly walls: Herd;
  private readonly globs: Herd;
  private readonly seeds: Herd;
  private readonly flowers: Herd;
  private readonly petals: Herd;
  /** What is left of the great tree, and what grows out of it one day. */
  private readonly stump: THREE.Mesh;
  private readonly sprout: THREE.Mesh;
  private readonly hope: SculptMaterial;
  private readonly wood: SculptMaterial;
  /** How far the young tree has grown. Below zero: nobody has looked yet. */
  private grown = -1;
  private readonly standing: Spear[] = [];
  private readonly snatches: Snatch[] = [];
  /** How far each fence has come out of the ground, and how much it still shakes. */
  private readonly fences = new Map<number, { up: number; shake: number }>();
  /** How far each flower has opened. */
  private readonly opened = new Map<number, number>();
  /** How tightly the hero is held, and how much the roots shake after a blow. */
  private grip = 0;
  private tug = 0;
  private time = 0;

  constructor(library: ModelLibrary, detail: THREE.Texture) {
    const plain = createSculptMaterial(detail, 0.25);
    const water = createSculptMaterial(detail, 0.7);
    const wall = createSculptMaterial(detail, 0.9);
    // Spears are gone before the eye has got used to them.
    const spear = createSculptMaterial(detail, 0.9);
    spear.u.uAura.value.setRGB(0.09, 0.05, 0.025);
    // Whoever is held has to see it at once, whatever the light.
    const tight = createSculptMaterial(detail, 0.8);
    tight.u.uAura.value.setRGB(0.42, 0.1, 0.03);
    const herd = (name: string, most: number, material: THREE.Material = plain, shadow = true): Herd => {
      const h = new Herd(library, name, material, most, this.group, { shadow });
      this.herds.push(h);
      return h;
    };
    this.beds = herd('jungleVineBed', COUNT.plants, plain, false);
    this.grabs = herd('jungleGrab', COUNT.grabs, tight);
    this.jaws = herd('jungleSnapperJaw', COUNT.plants * 2);
    this.roots = herd('jungleSnapperRoot', COUNT.plants);
    this.puffs = herd('junglePuffball', COUNT.plants);
    this.cups = herd('jungleDewcup', COUNT.plants);
    this.dews = herd('jungleDew', COUNT.plants, water, false);
    this.spears = herd('jungleSpear', COUNT.spears, spear);
    this.walls = herd('jungleFence', COUNT.fences, wall);
    this.globs = herd('jungleGlob', COUNT.tosses);
    this.seeds = herd('jungleSeed', COUNT.tosses);
    this.flowers = herd('jungleHealer', COUNT.flowers, water, false);
    // Sharp petals are a danger, so they glow by themselves.
    const sharp = createSculptMaterial(detail, 1.5);
    sharp.u.uAura.value.setRGB(0.5, 0.05, 0.16);
    this.petals = herd('junglePetal', COUNT.petals, sharp);
    this.wood = createSculptMaterial(detail, 1);
    this.hope = createSculptMaterial(detail, 1);
    const single = (name: string, material: THREE.Material): THREE.Mesh => {
      const mesh = new THREE.Mesh(library.get(name).geometry, material);
      mesh.castShadow = mesh.receiveShadow = true;
      castSimpleShadow(mesh);
      this.group.add(mesh);
      return mesh;
    };
    this.stump = single('jungleAncientStump', this.wood);
    this.sprout = single('jungleSprout', this.hope);
  }

  clear(): void {
    this.standing.length = this.snatches.length = 0;
    this.fences.clear();
    this.opened.clear();
    this.grip = this.tug = 0;
    this.grown = -1;
  }

  /** A spear of wood shoots out of the ground. `after` is in seconds. */
  spear(x: number, z: number, size: number, after = 0, leanX = 0, leanZ = 0): void {
    if (this.standing.length >= COUNT.spears) this.standing.shift();
    this.standing.push({ t: -after, x, z, turn: Math.random() * 6.3, size, leanX, leanZ });
  }

  handle(e: SimEvent): void {
    switch (e.type) {
      case 'vine':
        if (e.phase === 'close') this.snatches.push({ x: e.x, z: e.z, t: 0, size: 1 });
        break;
      case 'grasp':
        if (!e.caught) this.snatches.push({ x: e.x, z: e.z, t: 0, size: 1.1 });
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * 6.28 + Math.random() * 0.4;
          this.spear(e.x + dirX(a) * e.radius, e.z + dirZ(a) * e.radius, 0.4 + Math.random() * 0.2, 0);
        }
        break;
      case 'fence': {
        const f = this.fences.get(e.fence);
        if (f && e.phase === 'hurt') f.shake = 1;
        break;
      }
      case 'rootCut':
        this.tug = 1;
        break;
    }
  }

  update(world: World, alpha: number, dt: number): void {
    this.time += dt;
    this.group.visible = world.map.look === 4;
    if (!this.group.visible) return;
    const p = world.player;
    const { wild } = world;
    const seen = (t: { x: number; z: number }): boolean =>
      Math.abs(t.x - p.x) < VIEW.x && Math.abs(t.z - p.z) < VIEW.z;
    for (const h of this.herds) h.begin();
    for (const v of wild.vines) if (seen(v)) this.showVine(v);
    for (const s of wild.snappers) if (seen(s)) this.showSnapper(s);
    for (const m of wild.puffs) if (seen(m)) this.showPuff(m);
    for (const c of wild.dewcups) if (seen(c)) this.showCup(c);
    this.showGrabs(world, alpha, dt);
    this.showSpears(dt);
    this.showFences(world, dt);
    this.showTosses(world);
    this.showFlowers(world, dt);
    this.showPetals(world, alpha);
    this.showTree(world, dt);
    for (const h of this.herds) h.end();
  }

  private showPetals(world: World, alpha: number): void {
    for (const s of world.shots.list) {
      if (s.element !== 'poison') continue;
      const x = lerp(s.px, s.x, alpha);
      const z = lerp(s.pz, s.z, alpha);
      // They turn like the blade of a saw.
      this.petals.put(x, groundHeight(x, z) + FLIGHT, z, this.time * 15 + s.id, 1, 1, 0.16, 0.1);
    }
  }

  private showTree(world: World, dt: number): void {
    const fight = world.realm?.bosses.find((b) => b.spot.kind === 'ancientRoot');
    this.stump.visible = fight !== undefined;
    this.sprout.visible = false;
    if (!fight) return;
    const { x, z } = fight.spot;
    const y = groundHeight(x, z);
    this.stump.position.set(x, y, z);
    this.wood.u.uGhost.value = behind(world.player, x, z);
    const left = world.enemies.find((e) => e === fight.body);
    const free = fight.record.won && (!left || left.t > WITHERS) ? 1 : 0;
    if (this.grown < 0) this.grown = free;
    this.grown += (free - this.grown) * damp(0.9, dt);
    if (this.grown < 0.01) return;
    this.sprout.visible = true;
    this.sprout.position.set(x, y, z);
    this.sprout.scale.set(this.grown, this.grown * (0.6 + this.grown * 0.4), this.grown);
    this.sprout.rotation.set(Math.sin(this.time * 0.9) * 0.02, 0.4, Math.sin(this.time * 0.7) * 0.025);
    this.hope.u.uGlow.value = 1 + Math.sin(this.time * 1.6) * 0.25;
  }

  private showVine(v: Vine): void {
    const y = groundHeight(v.x, v.z);
    const { time } = this;
    let wide = 1;
    let high = 1;
    let turn = v.id * 2.1;
    if (v.state === 'warn') {
      // They pull themselves together and stand up.
      const t = clamp(v.t / VINES.warn, 0, 1);
      wide = 1 - t * 0.16 + Math.sin(time * 46 + v.id) * 0.012;
      high = 1 + t * 2.6;
      turn += t * 0.5;
    } else if (v.state === 'rest') {
      const back = smoothstep(VINES.rest - 1.1, VINES.rest, v.t);
      wide = lerp(0.62, 1, back);
      high = lerp(1.6, 1, back);
    } else if (v.state === 'cut') {
      const back = smoothstep(VINES.back - 1.6, VINES.back, v.t);
      wide = lerp(0.42, 1, back);
      high = lerp(0.4, 1, back);
    } else high = 1 + Math.sin(time * 1.4 + v.id) * 0.1;
    this.beds.put(v.x, y, v.z, turn, wide, high);
  }

  private showSnapper(s: Snapper): void {
    const y = groundHeight(s.x, s.z);
    const { time } = this;
    const turn = s.id * 1.9 + 0.4;
    let jaw = JAW.waits + Math.sin(time * 1.1 + s.id) * 0.04;
    let up = 0;
    if (s.state === 'warn') {
      const t = clamp(s.t / SNAPPER.warn, 0, 1);
      jaw = lerp(jaw, JAW.gapes, smoothstep(0, 0.7, t)) + Math.sin(time * 58) * 0.03 * t;
      up = JAW.rises * smoothstep(0, 0.7, t);
    } else if (s.state === 'shut') {
      const bite = Math.min(1, s.t / 0.07);
      const chew = s.t > 0.3 ? Math.max(0, Math.sin(s.t * 7.5)) * 0.13 * (1 - s.t / SNAPPER.shut) : 0;
      jaw = lerp(JAW.gapes, JAW.shut, bite) + chew;
      up = JAW.rises * (1 - bite) - chew * 0.3;
    } else if (s.state === 'opening')
      jaw = lerp(JAW.shut, JAW.waits, smoothstep(0, 1, clamp(s.t / SNAPPER.opens, 0, 1)));
    this.roots.put(s.x, y, s.z, turn, 1);
    for (const side of [0, Math.PI]) this.jaws.put(s.x, y + JAW.hinge + up, s.z, turn + side, 1, 1, jaw);
  }

  private showPuff(m: Puff): void {
    const y = groundHeight(m.x, m.z);
    let wide = 1 + Math.sin(this.time * 1.7 + m.id) * 0.015;
    let high = wide;
    if (m.state === 'swell') {
      const t = 1 - clamp(m.t / PUFF.warn, 0, 1);
      wide = 1 + t * 0.26 + Math.sin(this.time * 40) * 0.025 * t;
      high = 1 + t * 0.16;
    } else if (m.state === 'gone') {
      // An empty skin, until the next one grows.
      const back = smoothstep(2.2, 0, m.t);
      wide = lerp(0.78, 1, back);
      high = lerp(0.2, 1, back);
    }
    this.puffs.put(m.x, y, m.z, m.id * 2.3, wide, high);
  }

  private showCup(c: Dewcup): void {
    const y = groundHeight(c.x, c.z);
    const back = c.full ? 1 : smoothstep(2, 0, c.t);
    const spread = c.full ? 0 : 1 - smoothstep(DEWCUP.back, DEWCUP.back - 0.35, c.t);
    const sway = Math.sin(this.time * 1.2 + c.id) * 0.02;
    const wide = lerp(0.84, 1, back) + spread * 0.2;
    this.cups.put(c.x, y, c.z, c.id * 1.7, wide, lerp(0.88, 1, back), sway, sway * 0.6);
    if (back > 0.02) {
      const s = back * (1 + Math.sin(this.time * 2.1 + c.id) * 0.012);
      this.dews.put(c.x, y + DEW * lerp(0.8, 1, back), c.z, this.time * 0.2, s, s, sway, sway * 0.6);
    }
  }

  private showGrabs(world: World, alpha: number, dt: number): void {
    const p = world.player;
    const { hold } = p;
    const { time } = this;
    this.tug = Math.max(0, this.tug - dt * 6);
    const goal = hold.active ? 0.72 + 0.28 * (hold.strength / hold.full) : 0;
    this.grip += (goal - this.grip) * damp(hold.active ? 24 : 9, dt);
    if (this.grip > 0.03) {
      const shake = this.tug * Math.sin(time * 70) * 0.05;
      const x = lerp(p.px, p.x, alpha);
      const z = lerp(p.pz, p.z, alpha);
      this.grabs.put(
        x + shake,
        groundHeight(x, z),
        z,
        0.6,
        0.85 + this.grip * 0.32,
        this.grip * 1.15,
        shake,
        shake,
      );
    }
    for (const e of world.enemies) {
      if (e.snared <= 0 || e.state === 'dead') continue;
      const s = smoothstep(0, 0.25, e.snared) * Math.max(0.8, e.radius * 2.1);
      this.grabs.put(e.x, groundHeight(e.x, e.z), e.z, e.id, s, s * 0.8);
    }
    for (let i = this.snatches.length - 1; i >= 0; i--) {
      const s = this.snatches[i];
      s.t += dt;
      if (s.t > HOLD.lasts * 0.35) {
        this.snatches.splice(i, 1);
        continue;
      }
      // Whoever has been caught is already inside of them.
      if (hold.active && Math.hypot(p.x - s.x, p.z - s.z) < 1.2) continue;
      const up = smoothstep(0, 0.08, s.t) * (1 - smoothstep(0.6, 1.1, s.t));
      if (up > 0.02) this.grabs.put(s.x, groundHeight(s.x, s.z), s.z, s.x, s.size * (0.8 + up * 0.2), up);
    }
  }

  private showSpears(dt: number): void {
    const end = SPEAR.rises + SPEAR.stands + SPEAR.sinks;
    let n = 0;
    for (const s of this.standing) {
      s.t += dt;
      if (s.t >= end) continue;
      this.standing[n++] = s;
      if (s.t < 0) continue;
      const up = Math.min(1, s.t / SPEAR.rises) * (1 - smoothstep(end - SPEAR.sinks, end, s.t));
      const over = 1 + Math.max(0, 0.16 - s.t) * 1.2;
      const y = groundHeight(s.x, s.z) - (1 - up) * s.size * 1.7;
      this.spears.put(s.x, y, s.z, s.turn, s.size, s.size * over, s.leanX, s.leanZ);
    }
    this.standing.length = n;
  }

  private showFences(world: World, dt: number): void {
    for (const f of world.wild.fences) {
      let look = this.fences.get(f.id);
      if (!look) {
        look = { up: 0, shake: 0 };
        this.fences.set(f.id, look);
      }
      look.up += ((f.state === 'up' ? 1 : 0) - look.up) * damp(f.state === 'up' ? 9 : 5, dt);
      look.shake = Math.max(0, look.shake - dt * 4);
      if (look.up < 0.02) continue;
      const a = (f.turn * Math.PI) / 180;
      const pieces = Math.max(1, Math.round(f.half));
      const long = (f.half * 2) / pieces;
      const hurt = 1 - f.tough / f.full;
      for (let i = 0; i < pieces; i++) {
        const along = -f.half + long * (i + 0.5);
        const x = f.x + dirX(a) * along;
        const z = f.z + dirZ(a) * along;
        const shake = Math.sin(this.time * 63 + i * 2) * 0.05 * look.shake;
        const y = groundHeight(x, z) - (1 - look.up) * 2.1 - hurt * 0.25;
        // The model lies along its x axis.
        this.walls.put(x, y, z, a - Math.PI / 2 + (i % 2) * Math.PI, long / 2, 1, shake, 0, 1);
      }
    }
  }

  private showTosses(world: World): void {
    for (const t of world.wild.tosses) {
      const { flight, height } = t.seed ? SEED : GLOB;
      const k = clamp(1 - t.wait / flight, 0, 1);
      const x = lerp(t.fromX, t.x, k);
      const z = lerp(t.fromZ, t.z, k);
      const y = (t.seed ? 2.2 : 1.7) * (1 - k) + Math.sin(k * Math.PI) * height * 0.8 + 0.15;
      if (t.seed) this.seeds.put(x, y, z, t.id, 1, 1, k * 9, k * 5);
      else {
        // It wobbles, and it is long while it falls.
        const w = 1 + Math.sin(this.time * 24 + t.id) * 0.1;
        this.globs.put(x, y, z, t.id, 1.15 * w, 1.25 / w, k * 3);
      }
    }
    for (const s of world.wild.seeds) {
      const t = 1 - s.t / SEED.hatches;
      const beat = Math.sin(this.time * (5 + t * 26) + s.id) * (0.03 + t * 0.07);
      this.seeds.put(
        s.x,
        groundHeight(s.x, s.z) + 0.02,
        s.z,
        s.id,
        1.1 + t * 0.45 + beat,
        1.1 + t * 0.6 - beat,
      );
    }
  }

  private showFlowers(world: World, dt: number): void {
    for (const f of world.wild.flowers) {
      const open = Math.min(1, (this.opened.get(f.id) ?? 0) + dt * 2.6);
      this.opened.set(f.id, open);
      const s = Math.min(smoothstep(0, 1, open), smoothstep(0, 1.2, f.left)) * 1.1;
      const sway = Math.sin(this.time * 1.8 + f.id) * 0.07;
      this.flowers.put(f.x, groundHeight(f.x, f.z), f.z, f.id, s, s, sway, sway);
    }
    if (this.opened.size > 40) this.opened.clear();
  }
}
