import * as THREE from 'three';
import type { GameMap, Mood } from '../../content/map.ts';
import { taleOf } from '../../content/quests/tales.ts';
import type { RoomLight } from '../../content/rooms/types.ts';
import { clamp, damp, smoothstep } from '../../shared/math.ts';
import { noise3 } from '../../shared/noise.ts';
import type { RoomField } from '../../sim/room/field.ts';
import type { Quality } from '../quality.ts';

const FLAME = new THREE.Color(1, 0.53, 0.2);
const FIRE = new THREE.Color(1, 0.45, 0.13);
const CURSE = new THREE.Color(0.52, 0.16, 1);
const ICE = new THREE.Color(0.3, 0.68, 1);
const LAVA = new THREE.Color(1, 0.3, 0.06);
const GLOW = new THREE.Color(0.2, 1, 0.74);
const BLOOM = new THREE.Color(1, 0.24, 0.6);
const SOUL = new THREE.Color(0.46, 0.42, 1);
const WAX = new THREE.Color(1, 0.62, 0.27);

/** Where she has put her lamp: on her right, a little in front. */
export const besideRuna = ({ x, z, turn = 0 }: { x: number; z: number; turn?: number }): [number, number] => {
  const a = (turn * Math.PI) / 180;
  const [s, c] = [Math.sin(a), Math.cos(a)];
  return [x - c * 0.85 + s * 0.45, z + s * 0.85 + c * 0.45];
};

/** Lamps that hang somewhere, and grave candles that only the hero can light. */
export type LightKind = RoomLight['kind'] | 'candle';

export interface LightSource {
  position: THREE.Vector3;
  color: THREE.Color;
  /** Rough reach in metres, used by dust and mist. */
  reach: number;
  strength: number;
  kind: LightKind;
  shadow: boolean;
  /** Direction away from the wall it hangs on. */
  awayX: number;
  awayZ: number;
  /** A cold fire gives no light. */
  lit: boolean;
}

/** One of the lights that really exist. It moves to wherever a lamp is needed. */
export interface LightSlot {
  source: LightSource | null;
  /** 0 to 1: lamps never pop in or out. */
  fade: number;
  flicker: number;
}

interface PointSlot extends LightSlot {
  light: THREE.PointLight;
  seed: number;
}

interface SpotSlot {
  light: THREE.SpotLight;
  source: LightSource | null;
  fade: number;
}

interface EffectLight {
  light: THREE.PointLight;
  left: number;
  time: number;
  power: number;
}

const POWER: Record<LightKind, { alone: number; far: number; withSpot: number; near: number }> = {
  lantern: { alone: 24, far: 14, withSpot: 9, near: 5 },
  fire: { alone: 40, far: 15, withSpot: 22, near: 9 },
  crystal: { alone: 15, far: 8, withSpot: 15, near: 8 },
  ice: { alone: 17, far: 9.5, withSpot: 9, near: 6.5 },
  lava: { alone: 26, far: 16, withSpot: 12, near: 8 },
  glow: { alone: 24, far: 13, withSpot: 12, near: 7.5 },
  bloom: { alone: 18, far: 9.5, withSpot: 9, near: 6.5 },
  soul: { alone: 22, far: 12, withSpot: 11, near: 7.5 },
  candle: { alone: 34, far: 10.5, withSpot: 20, near: 8 },
};

const COLOR: Record<LightKind, THREE.Color> = {
  lantern: FLAME,
  fire: FIRE,
  crystal: CURSE,
  ice: ICE,
  lava: LAVA,
  glow: GLOW,
  bloom: BLOOM,
  soul: SOUL,
  candle: WAX,
};
/** How far it shines into dust and mist. */
const REACH: Record<LightKind, number> = {
  lantern: 6.5,
  fire: 8,
  crystal: 4,
  ice: 5.5,
  lava: 6,
  glow: 6,
  bloom: 5,
  soul: 6,
  candle: 5.5,
};

const FADE_TIME = 0.45;
/** The look of the mine without a special mood. */
export const PLAIN_MOOD: Mood = { sky: 0x5f74ad, ground: 0x2a1c14, light: 1, mist: 1 };
/** Half of the area that the light from above covers. */
const SUN = { w: 15, d: 11 } as const;
const SUN_FROM = new THREE.Vector3(-6, 17, 6.5);
/** The one morning in this game. The sun comes up behind the houses, low and warm, and climbs a little. */
const MORNING = {
  /** Share of the dawn in which the moon goes. After that the sun is there. */
  moon: 0.3,
  sun: new THREE.Color(1, 0.63, 0.3),
  power: 8.8,
  low: new THREE.Vector3(16.4, 7.6, 5.6),
  // Not too low, or the firs would keep the whole village in their shadow.
  high: new THREE.Vector3(13.2, 12.2, 6),
  sky: new THREE.Color(0xccd0ea),
  ground: new THREE.Color(0x8c7454),
  light: 2.9,
  /** What is left of the lamps in daylight. */
  lamps: 0.16,
} as const;
const MOON = new THREE.Color(0x8fa8e6);

/**
 * All lights of the world. Their number never changes: adding or removing one would force the graphics card
 * to rebuild every material and freeze the game for a moment. Instead a few lights wander to the lamps
 * that are closest to the camera.
 */
export class WorldLights {
  readonly group = new THREE.Group();
  sources: LightSource[] = [];
  private readonly hidden: { hollow: string; source: LightSource }[] = [];
  /** Lamps that belong to a tale: they burn only for a while. */
  private readonly wicks = new Map<string, LightSource>();
  readonly points: PointSlot[] = [];
  readonly hero = new THREE.PointLight(0xffc896, 15, 9, 1.7);
  /** Belongs to a lantern bearer. Dark while there is none. */
  readonly cursed = new THREE.PointLight(0x9440ff, 0, 7, 1.6);
  private readonly spots: SpotSlot[] = [];
  private readonly effects: EffectLight[] = [];
  private readonly sky = new THREE.HemisphereLight(PLAIN_MOOD.sky, PLAIN_MOOD.ground, 0.85);
  private readonly sun = new THREE.DirectionalLight(MOON, 0.95);
  private readonly sunX = new THREE.Vector3();
  private readonly sunY = new THREE.Vector3();
  private readonly sunZ = new THREE.Vector3();
  private readonly sunFrom = SUN_FROM.clone();
  /** 0 is the light of every day down here, 1 is a morning. */
  private dawn = 0;
  private readonly texel: number;
  private readonly skyGoal = new THREE.Color(PLAIN_MOOD.sky);
  private readonly groundGoal = new THREE.Color(PLAIN_MOOD.ground);
  private lightGoal = 1;
  private lightNow = 1;
  private peddler!: LightSource;
  /** Where the candles begin in the list of lamps. */
  private candles = 0;
  private readonly order: { source: LightSource; d: number }[] = [];
  private turn = 0;
  private x = 0;
  private z = 0;

  constructor(quality: Quality) {
    const { sun } = this;
    sun.castShadow = true;
    sun.shadow.mapSize.setScalar(quality.sunShadow);
    Object.assign(sun.shadow.camera, {
      left: -SUN.w,
      right: SUN.w,
      top: SUN.d,
      bottom: -SUN.d,
      near: 2,
      far: 34,
    });
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.035;
    sun.shadow.radius = 3;
    this.texel = (SUN.w * 2) / quality.sunShadow;
    this.turnSun(SUN_FROM);
    this.group.add(this.sky, sun, sun.target);

    for (let i = 0; i < quality.shadowLamps; i++) {
      const spot = new THREE.SpotLight(FLAME, 0, 17, 1.32, 0.9, 1.65);
      spot.castShadow = true;
      spot.shadow.mapSize.setScalar(quality.lampShadow);
      spot.shadow.camera.near = 0.3;
      spot.shadow.camera.far = 17;
      spot.shadow.bias = -0.0015;
      spot.shadow.normalBias = 0.04;
      spot.shadow.radius = 4;
      spot.shadow.autoUpdate = false;
      spot.position.set(0, -50, 0);
      this.group.add(spot, spot.target);
      this.spots.push({ light: spot, source: null, fade: 0 });
    }
    for (let i = 0; i < quality.lamps; i++) {
      const light = new THREE.PointLight(FLAME, 0, 8, 1.7);
      light.position.set(0, -50, 0);
      this.group.add(light);
      this.points.push({ light, source: null, fade: 0, flicker: 1, seed: i * 17.3 });
    }
    this.cursed.position.set(0, -50, 0);
    this.group.add(this.hero, this.cursed);
    for (let i = 0; i < 2; i++) {
      const light = new THREE.PointLight(0xffffff, 0, 6, 1.6);
      light.position.set(0, -50, 0);
      this.group.add(light);
      this.effects.push({ light, left: 0, time: 1, power: 0 });
    }
  }

  /** The same axes that the shadow camera uses. */
  private turnSun(from: THREE.Vector3): void {
    this.sunFrom.copy(from);
    this.sunZ.copy(from).normalize();
    this.sunX.set(0, 1, 0).cross(this.sunZ).normalize();
    this.sunY.copy(this.sunZ).cross(this.sunX);
  }

  /** From night to morning. The light from above changes its place while there is almost none of it. */
  setDawn(dawn: number): void {
    if (dawn === this.dawn) return;
    this.dawn = dawn;
    const up = smoothstep(MORNING.moon, 1, dawn);
    if (dawn <= MORNING.moon) {
      this.turnSun(SUN_FROM);
      this.sun.color.copy(MOON);
      return;
    }
    this.turnSun(this.sunny.lerpVectors(MORNING.low, MORNING.high, up));
    this.sun.color.copy(MORNING.sun);
  }

  private readonly sunny = new THREE.Vector3();
  private readonly quiet = { x: 0, z: 0, radius: 0 };

  /** The curse has gone out in this circle, and with it every lamp that it kept burning. */
  setCalm(x: number, z: number, radius: number): void {
    Object.assign(this.quiet, { x, z, radius });
  }

  /** How much is left of a lamp. */
  private left({ kind, position }: LightSource): number {
    const { x, z, radius } = this.quiet;
    if (radius <= 0 || (kind !== 'crystal' && kind !== 'soul')) return 1;
    return 1 - 0.88 * smoothstep(0, 2.4, radius - Math.hypot(position.x - x, position.z - z));
  }

  /** Learns where the lamps of a map hang. Campfires come last, in the order of the camps. */
  place(map: GameMap, field: RoomField): void {
    const away = { x: 0, z: 1 };
    const make = (
      kind: LightKind,
      x: number,
      y: number,
      z: number,
      strength: number,
      shadow: boolean,
    ): LightSource => {
      field.away(x, z, away);
      return {
        position: new THREE.Vector3(x, y, z),
        color: COLOR[kind],
        reach: REACH[kind],
        strength,
        kind,
        shadow,
        awayX: away.x,
        awayZ: away.z,
        lit: true,
      };
    };
    this.hidden.length = 0;
    this.sources = map.lights.map((l) => {
      const source = make(l.kind, l.x, l.y, l.z, l.strength, l.shadow ?? false);
      if (l.hollow) {
        source.lit = false;
        this.hidden.push({ hollow: l.hollow, source });
      }
      return source;
    });
    // Braziers and torches of a level burn only when somebody has lit them.
    for (const w of map.realm?.works?.parts ?? []) {
      if (w.kind !== 'brazier') continue;
      const source = make('fire', w.x, 1.75, w.z, 0.7, false);
      source.awayX = source.awayZ = 0;
      source.lit = false;
      this.hidden.push({ hollow: w.id, source });
      this.sources.push(source);
    }
    // Whoever is freed shines for a moment.
    this.candles = this.sources.length;
    for (const [x, z] of map.traps?.candles ?? []) {
      const c = make('candle', x, 1.55, z, 1, true);
      c.lit = false;
      this.sources.push(c);
    }
    this.wicks.clear();
    for (const q of map.realm?.quests ?? []) {
      const { kind } = taleOf(q.tale);
      if (kind === 'pickaxe') {
        // Runa has a lamp beside her, and she will not give that one away.
        const [lx, lz] = besideRuna(q);
        const lamp = make('candle', lx, 0.85, lz, 0.9, false);
        lamp.awayX = lamp.awayZ = 0;
        this.sources.push(lamp);
      }
      if (kind !== 'lamps') continue;
      q.points.forEach(([px, pz], i) => {
        const wick = make('candle', px, 1.25, pz + 0.3, 0.8, false);
        wick.awayX = wick.awayZ = 0;
        wick.lit = false;
        this.wicks.set(`${q.id}/${i}`, wick);
        this.sources.push(wick);
      });
    }
    // He carries his light with him, so its place is not known yet.
    this.peddler = make('lantern', 0, -50, 0, 0.85, false);
    this.peddler.awayX = this.peddler.awayZ = 0;
    this.peddler.lit = false;
    this.sources.push(this.peddler);
    for (const c of map.realm?.camps ?? []) {
      const fire = make('fire', c.x, 1.35, c.z, 1, false);
      fire.lit = false;
      this.sources.push(fire);
    }
    for (const s of [...this.points, ...this.spots]) {
      s.source = null;
      s.fade = 0;
      s.light.intensity = 0;
      s.light.position.set(0, -50, 0);
    }
  }

  /** The trader hangs his lantern somewhere else. */
  setTrader(x: number, y: number, z: number): void {
    const { peddler } = this;
    peddler.position.set(x, y, z);
    peddler.lit = true;
    for (const s of [...this.points, ...this.spots])
      if (s.source === peddler) {
        s.source = null;
        s.fade = 0;
      }
  }

  /** The fire of a camp, by its number. */
  setFire(camp: number, count: number, lit: boolean): void {
    const fire = this.sources[this.sources.length - count + camp];
    if (fire) fire.lit = lit;
  }

  /** Lamps in a hidden room shine as soon as somebody has found it. */
  setHollow(id: string, lit: boolean): void {
    for (const { hollow, source } of this.hidden) if (hollow === id) source.lit = lit;
  }

  /** A lamp of a tale. */
  setWick(id: string, n: number, lit: boolean): void {
    const wick = this.wicks.get(`${id}/${n}`);
    if (wick) wick.lit = lit;
  }

  setCandle(id: number, lit: boolean): void {
    const c = this.sources[this.candles + id];
    if (c?.kind === 'candle') c.lit = lit;
  }

  setMood(mood: Mood, now = false): void {
    this.skyGoal.setHex(mood.sky);
    this.groundGoal.setHex(mood.ground);
    this.lightGoal = mood.light;
    if (!now) return;
    this.sky.color.copy(this.skyGoal);
    this.sky.groundColor.copy(this.groundGoal);
    this.lightNow = this.lightGoal;
  }

  /** Follows the camera. After a jump all lamps are there at once. */
  follow(x: number, z: number, jump = false): void {
    this.x = x;
    this.z = z;
    // The shadow map moves in whole pixels, or the edges of all shadows would crawl.
    const u = Math.round((x * this.sunX.x + z * this.sunX.z) / this.texel) * this.texel;
    const v = Math.round((x * this.sunY.x + z * this.sunY.z) / this.texel) * this.texel;
    const w = x * this.sunZ.x + z * this.sunZ.z;
    const { target } = this.sun;
    target.position
      .copy(this.sunX)
      .multiplyScalar(u)
      .addScaledVector(this.sunY, v)
      .addScaledVector(this.sunZ, w);
    this.sun.position.copy(target.position).add(this.sunFrom);
    if (!jump) return;
    // Lamps of the old surroundings let go at once instead of fading out.
    for (const s of [...this.points, ...this.spots]) s.source = null;
    this.assign();
    for (const s of [...this.points, ...this.spots]) s.fade = s.source ? 1 : 0;
    for (const s of this.spots) s.light.shadow.needsUpdate = true;
  }

  /** A short burst of light, for example when steel hits steel. */
  flash(x: number, y: number, z: number, color: number, power: number, time: number): void {
    const slot = this.effects.reduce((a, b) => (b.left / b.time < a.left / a.time ? b : a));
    slot.light.position.set(x, y, z);
    slot.light.color.setHex(color);
    slot.left = slot.time = time;
    slot.power = power;
  }

  /** Puts out all short flashes. */
  clear(): void {
    for (const e of this.effects) e.left = 0;
  }

  /** Gives the lights to the lamps closest to the camera. Lamps that already shine have an advantage. */
  private assign(): void {
    const { order } = this;
    order.length = 0;
    for (const source of this.sources) {
      if (!source.lit) continue;
      const { x, z } = source.position;
      const reach = source.kind === 'crystal' || source.kind === 'ice' ? 1 : 1.15;
      const d = Math.hypot(x - this.x, (z - this.z) * 1.35) / reach;
      if (d > 24) continue;
      order.push({ source, d: this.points.some((p) => p.source === source) ? d - 1.5 : d });
    }
    order.sort((a, b) => a.d - b.d);
    this.hand(this.points, order, (s, at) => {
      s.source = at;
      s.light.color.copy(at.color);
      if (at.kind === 'lantern')
        s.light.position.set(at.position.x + at.awayX * 0.25, at.position.y, at.position.z + at.awayZ * 0.25);
      else s.light.position.set(at.position.x, at.position.y + 0.2, at.position.z);
    });
    this.hand(
      this.spots,
      order.filter((o) => o.source.shadow || o.source.kind === 'fire'),
      (s, at) => {
        s.source = at;
        const { x, y, z } = at.position;
        s.light.color.copy(at.color);
        s.light.position.set(x + at.awayX * 0.14, y + 0.1, z + at.awayZ * 0.14);
        // Lanterns hang on walls: aim into the open.
        s.light.target.position.set(x + at.awayX * 4.5, 0, z + at.awayZ * 4.5);
        s.light.shadow.needsUpdate = true;
      },
    );
  }

  private hand<T extends { source: LightSource | null; fade: number }>(
    slots: readonly T[],
    order: readonly { source: LightSource }[],
    take: (slot: T, source: LightSource) => void,
  ): void {
    const wanted = order.slice(0, slots.length).map((o) => o.source);
    for (const s of slots) if (s.source && s.fade <= 0 && !wanted.includes(s.source)) s.source = null;
    for (const w of wanted) {
      if (slots.some((s) => s.source === w)) continue;
      const free = slots.find((s) => s.source === null);
      if (free) take(free, w);
    }
    for (const s of slots) this.keep.set(s, s.source !== null && wanted.includes(s.source));
  }

  private readonly keep = new Map<object, boolean>();

  update(time: number, dt: number): void {
    if (this.turn % 6 === 0) this.assign();
    this.turn++;
    const k = damp(1.4, dt);
    this.sky.color.lerp(this.skyGoal, k);
    this.sky.groundColor.lerp(this.groundGoal, k);
    this.lightNow += (this.lightGoal - this.lightNow) * k;
    this.sky.intensity = 0.85 * this.lightNow;
    this.sun.intensity = 0.95 * this.lightNow;
    const { dawn } = this;
    if (dawn > 0) {
      this.sky.color.copy(this.skyGoal).lerp(MORNING.sky, dawn);
      this.sky.groundColor.copy(this.groundGoal).lerp(MORNING.ground, dawn);
      this.sky.intensity = 0.85 * (this.lightNow + (MORNING.light - this.lightNow) * dawn);
      this.sun.intensity =
        dawn <= MORNING.moon
          ? 0.95 * this.lightNow * (1 - smoothstep(0, MORNING.moon, dawn))
          : MORNING.power * smoothstep(MORNING.moon, 1, dawn);
    }
    const lamps = 1 - (1 - MORNING.lamps) * dawn;

    // The lamps take turns: each frame redraws the shadows of only one of them.
    if (this.spots.length > 0) this.spots[this.turn % this.spots.length].light.shadow.needsUpdate = true;
    const step = dt / FADE_TIME;
    for (const s of this.spots) s.fade = clamp(s.fade + (this.keep.get(s) ? step : -step), 0, 1);
    for (const s of this.points) {
      s.fade = clamp(s.fade + (this.keep.get(s) ? step : -step), 0, 1);
      const { source } = s;
      if (!source) {
        s.light.intensity = 0;
        continue;
      }
      const { kind, strength } = source;
      s.flicker =
        kind === 'crystal' || kind === 'ice'
          ? 0.88 + Math.sin(time * 1.6 + s.seed) * 0.16
          : 0.93 +
            noise3(time * 3.1, s.seed, 0) * (kind === 'fire' ? 0.3 : 0.16) +
            noise3(time * 11, s.seed, 4) * (kind === 'fire' ? 0.16 : 0.09);
      s.flicker *= this.left(source);
      const spot = this.spots.find((o) => o.source === source);
      const shared = spot?.fade ?? 0;
      const p = POWER[kind];
      s.light.distance = p.far + (p.near - p.far) * shared;
      s.light.intensity = (p.alone + (p.withSpot - p.alone) * shared) * strength * s.flicker * s.fade * lamps;
      if (spot) spot.light.intensity = 36 * strength * s.flicker * spot.fade * lamps;
    }
    for (const s of this.spots) if (!s.source || s.fade <= 0) s.light.intensity = 0;
    for (const e of this.effects) {
      e.left = Math.max(0, e.left - dt);
      const p = e.left / e.time;
      e.light.intensity = e.power * p * p;
    }
  }
}
