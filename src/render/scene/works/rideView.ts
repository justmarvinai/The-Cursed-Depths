import * as THREE from 'three';
import type { EnemyKind } from '../../../content/enemies.ts';
import { RIDE } from '../../../content/works/numbers.ts';
import type { RideStyle, RideThing } from '../../../content/works/types.ts';
import { clamp, damp, dirX, dirZ, lerp, lerpAngle, smoothstep } from '../../../shared/math.ts';
import type { RoomField } from '../../../sim/room/field.ts';
import type { Met, Pose, Ride } from '../../../sim/works/ride.ts';
import type { World } from '../../../sim/world.ts';
import { Puppet } from '../../characters/puppet.ts';
import type { ModelLibrary } from '../../models/library.ts';
import { evenGround, groundHeight } from '../ground.ts';
import { Herd } from '../herd.ts';
import { GLYPH, GlyphField } from './glyphs.ts';
import type { SkinLook } from './skins.ts';
import { type Along, SURFACE } from './water.ts';

type Tone = readonly [number, number, number];
interface StyleLook {
  vehicle: string;
  /** The model lies along x instead of z. */
  across?: true;
  size: Tone;
  /** Where the feet of the hero are. */
  deck: number;
  block: string;
  blockSize: number;
  beam: string;
  fall: string;
  fallSize: number;
  crate: string;
  flyer: EnemyKind;
  boarder: EnemyKind;
  /** Metres behind the middle, and height, at which somebody holds on. */
  back: readonly [number, number];
}

export const RIDE_LOOK: Readonly<Record<RideStyle, StyleLook>> = {
  cart: {
    ...{ vehicle: 'rideCart', across: true, size: [1.3, 1.12, 1.24], deck: 0.47 },
    ...{ block: 'rideBuffer', blockSize: 1, beam: 'rideBeam', fall: 'workRoller', fallSize: 0.82 },
    ...{ crate: 'crate', flyer: 'bat', boarder: 'rat', back: [0.98, 1.06] },
  },
  raft: {
    ...{ vehicle: 'rideRaft', size: [1, 1, 1], deck: 0.2 },
    ...{ block: 'rideSnag', blockSize: 1.15, beam: 'rideRoot', fall: 'workRoller', fallSize: 0.82 },
    ...{ crate: 'crate', flyer: 'bat', boarder: 'rat', back: [1.35, 0.24] },
  },
  sled: {
    ...{ vehicle: 'rideSled', size: [1.05, 1, 1.05], deck: 0.4 },
    ...{ block: 'rideFang', blockSize: 1, beam: 'rideIcicles', fall: 'workRoller', fallSize: 0.86 },
    ...{ crate: 'crate', flyer: 'bat', boarder: 'rat', back: [0.95, 0.52] },
  },
  ferry: {
    ...{ vehicle: 'rideFerry', size: [1, 1, 1], deck: 0.24 },
    ...{ block: 'ridePillar', blockSize: 1.1, beam: 'rideLintel', fall: 'ridePillar', fallSize: 1 },
    ...{ crate: 'crate', flyer: 'bat', boarder: 'rat', back: [1.4, 0.44] },
  },
};

const FLAT = Math.PI / 2;
/** Metres of the way that are drawn in front of the vehicle and behind it. */
const SEES = { ahead: 40, back: 14 } as const;
/** Warnings begin this far away, and are strongest here. */
const WARNS = { far: 27, near: 9 } as const;
const RED: Tone = [3.2, 0.36, 0.1];
const AMBER: Tone = [3, 1.35, 0.2];
const GOLD: Tone = [2.8, 1.7, 0.4];
/** Height from which stones fall, and seconds until they are down. */
const DROP = { from: 11, time: 0.85 } as const;
const FLYERS = 5;
const STRIPES = 5;

const here: Pose = { x: 0, z: 0, angle: 0 };
const there: Pose = { x: 0, z: 0, angle: 0 };

/** Whatever carries the hero, and everything that comes towards them. */
export class RideView {
  readonly group = new THREE.Group();
  /** Where the hero stands, metres above the ground. */
  deck = 0;
  /** Direction and strength of the way for the camera: it has to see what comes. */
  readonly lead = { x: 0, z: 0, on: 0 };
  private readonly library: ModelLibrary;
  private readonly plain: THREE.Material;
  private readonly danger: THREE.Material;
  private readonly detail: THREE.Texture;
  private readonly glyphs: GlyphField;
  private readonly herds = new Map<string, Herd>();
  private readonly flyers: Puppet[] = [];
  private boarder: Puppet | null = null;
  private style: RideStyle | null = null;
  private trestles: { x: number; z: number; angle: number }[] = [];
  private look: SkinLook | null = null;
  private wet = false;
  private time = 0;
  private lean = 0;
  private yaw = 0;
  /** How far its nose points to the side that it drifts to. */
  private slip = 0;
  private side = 0;
  private low = 0;
  private bitten = 9;

  constructor(
    library: ModelLibrary,
    detail: THREE.Texture,
    plain: THREE.Material,
    danger: THREE.Material,
    clock: THREE.IUniform<number>,
  ) {
    this.library = library;
    this.detail = detail;
    this.plain = plain;
    this.danger = danger;
    this.glyphs = new GlyphField(180, clock);
    this.group.add(this.glyphs.mesh);
    this.group.name = 'ride';
  }

  private herd(name: string, most: number, danger = false, shadow = true): Herd {
    const known = this.herds.get(name);
    if (known) return known;
    const made = new Herd(this.library, name, danger ? this.danger : this.plain, most, this.group, {
      ...{ shadow, tinted: true },
    });
    this.herds.set(name, made);
    return made;
  }

  /** Another level. Everything that its ride needs is made at once, so nothing has to be prepared on the way. */
  place(rides: readonly Ride[], field: RoomField, look: SkinLook): void {
    this.look = look;
    this.trestles = [];
    this.wet = field.basins.some((b) => b.rapid);
    this.group.visible = rides.length > 0;
    this.lead.on = this.deck = 0;
    if (rides.length === 0) return;
    const { style } = rides[0].spot;
    if (style !== this.style) {
      this.style = style;
      const s = RIDE_LOOK[style];
      this.herd(s.vehicle, 1);
      this.herd(s.block, 40, true);
      this.herd(s.beam, 4, true);
      this.herd(s.fall, 12, true);
      this.herd('workRoller', 12, true);
      this.herd(s.crate, 8);
      this.herd('coins', 14, false, false);
      this.herd('rideWing', 6, true);
      this.herd('rideSignal', 3);
      this.herd('rideDisc', 3);
      this.herd('rideBoard', 3);
      this.herd('rideTrestle', 90);
      while (this.flyers.length < FLYERS)
        this.flyers.push(new Puppet(s.flyer, this.library, this.detail, this.group));
      this.boarder ??= new Puppet(s.boarder, this.library, this.detail, this.group);
    }
    this.yaw = rides[0].facing;
    // Rails over nothing need somebody who holds them.
    for (const { spot, lines } of rides)
      for (const line of spot.rails ? lines : [])
        for (let s = 1; s < line.length; s += 2)
          for (const lane of [-1, 0, 1]) {
            const at = line.at(s, lane * spot.span, here);
            if (field.chasmDistance(at.x, at.z) > -0.5) this.trestles.push({ ...at });
          }
  }

  /** The one that the hero is on, or the closest one. */
  private closest({ works, player: p }: World): Ride | undefined {
    let best = works.ride;
    if (best) return best;
    let least = Number.POSITIVE_INFINITY;
    for (const r of works.rides) {
      const d = Math.hypot(r.x - p.x, r.z - p.z);
      if (d >= least) continue;
      least = d;
      best = r;
    }
    return best;
  }

  update(world: World, alpha: number, dt: number): void {
    const ride = this.closest(world);
    const { style, look } = this;
    this.lead.on +=
      ((ride?.phase === 'rides' || ride?.phase === 'falls' ? 1 : 0) - this.lead.on) * damp(3.2, dt);
    if (!ride || !style || !look) return;
    this.time += dt;
    for (const h of this.herds.values()) h.begin();
    this.glyphs.begin();
    const x = lerp(ride.px, ride.x, alpha);
    const z = lerp(ride.pz, ride.z, alpha);
    this.yaw = lerpAngle(ride.pfacing, ride.facing, alpha);
    const across = dt > 0 ? (ride.side - this.side) / dt : 0;
    this.side = ride.side;
    const most = ride.spot.rails ? 0.16 : 0.42;
    const drift = ride.phase === 'rides' ? Math.atan2(across, Math.max(5, ride.speed)) * 0.75 : 0;
    this.slip += (clamp(drift, -most, most) - this.slip) * damp(6, dt);
    this.low += ((ride.ducks > 0.12 ? 1 : 0) - this.low) * damp(16, dt);
    this.lead.x = dirX(this.yaw);
    this.lead.z = dirZ(this.yaw);
    this.vehicle(ride, RIDE_LOOK[style], x, z, dt);
    const { player: p } = world;
    const far = ride.phase === 'rides' || ride.phase === 'falls' ? null : Math.hypot(p.x - x, p.z - z);
    let flyers = 0;
    // Only what lies close by: the way winds, and its next row may be right beside this one.
    if (far === null || far < 40) flyers = this.things(ride, style, dt);
    for (; flyers < FLYERS; flyers++) this.flyers[flyers].hide();
    for (const t of this.trestles)
      if (Math.abs(t.x - p.x) < 27 && Math.abs(t.z - p.z) < 21)
        this.herd('rideTrestle', 0).tint(look.wood).put(t.x, 0, t.z, t.angle, 1);
    this.behind(ride, x, z, dt);
    for (const h of this.herds.values()) h.end();
    this.glyphs.end();
  }

  /** What carries the vehicle: the ground, or the water above it. */
  private floor(x: number, z: number): number {
    return this.wet ? evenGround(x, z) - SURFACE + 0.02 : groundHeight(x, z);
  }

  private vehicle(ride: Ride, s: StyleLook, x: number, z: number, dt: number): void {
    const { rails, speed: top } = ride.spot;
    const fast = clamp(ride.speed / top, 0, 1.2);
    const y = this.floor(x, z);
    const shaken = Math.max(0, 1 - ride.shaken / 0.55);
    let [bob, pitch, roll] = [0, 0, 0];
    if (rails) {
      bob = Math.abs(Math.sin(this.time * 34)) * 0.014 * fast;
      pitch = Math.sin(this.time * 27) * 0.006 * fast;
      const hop = ride.hop < 1 ? Math.sin(ride.hop * Math.PI) : 0;
      roll = hop * 0.2 * Math.sign(ride.side - ride.lane * ride.spot.span || 1);
    } else {
      bob = Math.sin(this.time * 2.1) * 0.03;
      pitch = Math.sin(this.time * 1.7) * 0.02 + fast * -0.02;
      roll = Math.sin(this.time * 1.3) * 0.025;
    }
    const turn = clamp((ride.facing - ride.pfacing) * 6, -0.16, 0.16);
    this.lean += (turn - this.lean) * damp(7, dt);
    roll += this.lean + Math.sin(this.time * 61) * 0.11 * shaken;
    pitch -= shaken * 0.16 * Math.sin((1 - shaken) * Math.PI);
    if (ride.phase === 'falls') pitch += Math.min(0.9, ride.lift * -0.16);
    // Whoever throws themselves down presses it down as well.
    const lift = ride.lift + bob - this.low * 0.05;
    pitch += this.low * 0.035;
    const nose = this.yaw - this.slip;
    this.deck = s.deck + lift + y - groundHeight(x, z);
    const [w, h, d] = s.size;
    const herd = this.herd(s.vehicle, 1).tint([1, 1, 1]);
    if (s.across) herd.put(x, y + 0.02 + lift, z, nose - FLAT, w, h, roll, -pitch, d);
    else herd.put(x, y + 0.02 + lift, z, nose, w, h, pitch, -roll, d);
    if (ride.phase === 'waits' || ride.phase === 'over')
      this.glyphs.put(GLYPH.ring, x, y + 0.04, z, 1.75, 0, FLAT, this.look?.glow ?? GOLD, 0.65);
  }

  /** The legs that can be seen from here, and how far away their start is. */
  private things(ride: Ride, style: RideStyle, dt: number): number {
    let flyers = 0;
    const todo: [number, number][] = [[ride.leg, -ride.s]];
    for (let q = 0; q < todo.length; q++) {
      const [leg, from] = todo[q];
      for (const m of ride.things[leg]) {
        const ahead = from + m.spot.at;
        if (ahead > SEES.ahead || ahead < -SEES.back) continue;
        if (m.spot.kind === 'flyer') {
          if (flyers < FLYERS && this.flies(ride, leg, m, ahead, this.flyers[flyers], dt)) flyers++;
        } else this.thing(ride, style, leg, m, ahead);
      }
      const end = from + ride.lines[leg].length;
      if (end < SEES.ahead) for (const next of ride.spot.legs[leg].next) todo.push([next, end]);
    }
    // What lies behind on the leg before is still in the picture for a moment.
    const before = ride.spot.legs.findIndex((l) => l.next.includes(ride.leg));
    if (before >= 0 && ride.s < SEES.back)
      for (const m of ride.things[before]) {
        const ahead = m.spot.at - ride.lines[before].length - ride.s;
        if (ahead > -SEES.back && m.spot.kind !== 'flyer') this.thing(ride, style, before, m, ahead);
      }
    return flyers;
  }

  private flies(ride: Ride, leg: number, m: Met, ahead: number, puppet: Puppet, dt: number): boolean {
    if (m.gone && m.since > 0.9) return false;
    if (!m.gone && ahead < -6) return false;
    const at = ride.place(leg, m.spot, here);
    at.angle += Math.PI;
    const sway = Math.sin(this.time * 5 + m.spot.at) * 0.3;
    at.x += Math.cos(at.angle) * sway;
    at.z -= Math.sin(at.angle) * sway;
    const y = this.floor(at.x, at.z);
    puppet.show(at, y - 0.25, m.gone ? 0 : 7, m.gone ? m.since : null, dt);
    if (!m.gone && ahead > 0)
      this.glyphs.put(
        GLYPH.ring,
        at.x,
        y + 0.16,
        at.z,
        0.6,
        0,
        FLAT,
        RED,
        clamp((WARNS.far - ahead) / 12, 0, 0.9),
      );
    return true;
  }

  private thing(ride: Ride, style: RideStyle, leg: number, m: Met, ahead: number): void {
    const s = RIDE_LOOK[style];
    const { spot } = m;
    const look = this.look as SkinLook;
    const { x, z, angle } = ride.place(leg, spot, here);
    const y = this.floor(x, z);
    const near = smoothstep(WARNS.far, WARNS.near, ahead) * (ahead > -0.5 ? 1 : 0);
    switch (spot.kind) {
      case 'block': {
        if (m.gone) break;
        this.herd(s.block, 0)
          .tint(s.block === 'rideBuffer' || s.block === 'rideSnag' ? [1, 1, 1] : look.stone)
          .put(x, y, z, angle + Math.PI, s.blockSize);
        this.stripes(ride, leg, spot, near, RED);
        break;
      }
      case 'fall':
        this.falls(ride, leg, m, near, s, look);
        break;
      case 'crate':
        if (m.gone) break;
        this.herd(s.crate, 0).tint(look.wood).put(x, y, z, spot.at, 1.15);
        this.glyphs.put(GLYPH.empty, x, y + 0.05, z, 0.95, angle, FLAT, GOLD, near * 0.8);
        break;
      case 'gold': {
        if (m.gone) break;
        const up = Math.sin(this.time * 3 + spot.at) * 0.05;
        this.herd('coins', 0)
          .tint([1.25, 1.2, 1.1])
          .put(x, y + 0.16 + up, z, this.time * 1.4, 2.6);
        this.glyphs.put(GLYPH.ring, x, y + 0.05, z, 0.72, 0, FLAT, GOLD, 0.35 + near * 0.6);
        break;
      }
      case 'beam': {
        this.herd(s.beam, 0).tint([1, 1, 1]).put(x, y, z, angle, 1);
        const line = ride.lines[leg];
        // Across everything: no rail is safe, only somebody who ducks.
        for (let i = 0; i < 3; i++) {
          const at = line.at(clamp(spot.at - 1.6 - i * 1.5, 0, line.length), 0, there);
          const wave = 0.55 + 0.45 * Math.sin(this.time * 9 - i * -1.4);
          this.glyphs.put(
            ...([GLYPH.full, at.x, this.floor(at.x, at.z) + 0.16, at.z, 4.6] as const),
            ...([at.angle, FLAT, AMBER, near * wave, 0.032] as const),
          );
        }
        break;
      }
      case 'gate':
        this.gate(ride, leg, m, ahead, near);
        break;
      case 'sign':
        this.boards(ride, leg, spot);
        break;
      case 'boarder':
        break;
    }
  }

  /** Short bars on the rail that run towards what lies there. */
  private stripes(ride: Ride, leg: number, spot: RideThing, near: number, tone: Tone): void {
    if (near <= 0.01) return;
    const line = ride.lines[leg];
    const side = spot.lane * ride.spot.span;
    for (let i = 0; i < STRIPES; i++) {
      const s = spot.at - 1.5 - i * 1.15;
      if (s < 0 || (leg === ride.leg && s < ride.s + 0.6)) continue;
      const at = line.at(s, side, there);
      const wave = 0.45 + 0.55 * Math.max(0, Math.sin(this.time * 10 + i * 1.25));
      const fade = 1 - (i / STRIPES) * 0.55;
      this.glyphs.put(
        ...([GLYPH.full, at.x, this.floor(at.x, at.z) + 0.16, at.z, 0.95] as const),
        ...([at.angle, FLAT, tone, near * wave * fade, 0.26] as const),
      );
    }
  }

  private falls(ride: Ride, leg: number, m: Met, near: number, s: StyleLook, look: SkinLook): void {
    if (!m.open || m.gone) return;
    const { x, z, angle } = ride.place(leg, m.spot, here);
    const y = this.floor(x, z);
    const k = clamp(m.since / DROP.time, 0, 1);
    const down = 1 - k * k;
    const r = s.fallSize;
    this.herd(s.fall, 0)
      .tint(look.stone)
      .put(x, y + r * 0.85 + down * DROP.from, z, angle + m.spot.at, r, r, (1 - k) * 4);
    // The circle closes while it comes down, and stays as long as it lies there.
    this.glyphs.put(
      GLYPH.ring,
      x,
      y + 0.17,
      z,
      1.15 + down * 1.3,
      0,
      FLAT,
      RED,
      Math.max(near, 0.4 + k * 0.6),
    );
    if (k >= 1) this.stripes(ride, leg, m.spot, near, RED);
  }

  private gate(ride: Ride, leg: number, m: Met, ahead: number, near: number): void {
    const { spot } = m;
    if (spot.kind !== 'gate') return;
    const line = ride.lines[leg];
    const look = this.look as SkinLook;
    const at = line.at(spot.at, 0, here);
    const open = m.open ? smoothstep(0, 0.45, m.since) : m.gone ? 1 : 0;
    const y = this.floor(at.x, at.z);
    const wings = this.herd('rideWing', 0).tint(look.wood);
    const half = 4.35;
    for (const side of [-1, 1]) {
      const [hx, hz] = [at.x - dirZ(at.angle) * side * half, at.z + dirX(at.angle) * side * half];
      // Both wings meet in the middle and open in the direction of the ride.
      const turn = at.angle + (side > 0 ? 0 : Math.PI) + side * open * -1.75;
      wings.put(hx, y + 0.03, hz, turn, half / 4.52, 1, 0, 0, 1);
    }
    if (open < 1 && ahead > 0)
      for (let i = 0; i < 2; i++) {
        const bar = line.at(clamp(spot.at - 1.2 - i * 1.3, 0, line.length), 0, there);
        this.glyphs.put(
          ...([GLYPH.full, bar.x, this.floor(bar.x, bar.z) + 0.16, bar.z, 4.6] as const),
          ...([bar.angle, FLAT, RED, near * (1 - open) * 0.85, 0.032] as const),
        );
      }
    // The signal stands beside the rail, where a blow reaches it.
    const s = spot.at - spot.before;
    const outside = spot.lane * (ride.spot.span + 1.45);
    const post = line.at(s, outside, there);
    const py = this.floor(post.x, post.z);
    const comes = ahead - spot.before;
    this.herd('rideSignal', 0).tint(look.iron).put(post.x, py, post.z, post.angle, 1);
    const spin = m.open ? (1 - Math.exp(-m.since * 2.4)) * 9.42 : 0;
    const glow = m.open ? 0.35 : 1.1 + Math.sin(this.time * 8) * 0.35;
    this.herd('rideDisc', 0)
      .tint([glow, glow, glow])
      .put(post.x, py + 1.55, post.z, spin, 1.1, 1.1, -0.35);
    if (m.open || comes < -2) return;
    const close = smoothstep(WARNS.far + 6, WARNS.near, comes);
    const lane = line.at(s, spot.lane * ride.spot.span, there);
    this.glyphs.put(
      ...([GLYPH.ring, post.x, py + 0.17, post.z, 1.05 + Math.sin(this.time * 6) * 0.12, 0, FLAT] as const),
      ...([GOLD, 0.4 + close * 0.6] as const),
    );
    this.glyphs.put(
      ...([GLYPH.empty, lane.x, this.floor(lane.x, lane.z) + 0.17, lane.z, 1.0, lane.angle, FLAT] as const),
      ...([GOLD, close * 0.8] as const),
    );
  }

  /** One board above each of the two ways, turned to whoever looks at the picture. */
  private boards(ride: Ride, leg: number, spot: RideThing): void {
    if (spot.kind !== 'sign') return;
    const look = this.look as SkinLook;
    const { next } = ride.spot.legs[leg];
    [spot.left, spot.right].forEach((what, i) => {
      const line = ride.lines[next[i]];
      if (!line) return;
      const { x, z } = line.at(Math.min(6.5, line.length), 0, there);
      const y = this.floor(x, z) + 2.5;
      const sway = Math.sin(this.time * 1.4 + i) * 0.04;
      const lean = -0.72 + sway;
      this.herd('rideBoard', 0).tint(look.wood).put(x, y, z, 0, 1.75, 1.75, lean);
      const tone = what === 'end' ? RED : what === 'gold' ? GOLD : look.glow;
      const sign = what === 'end' ? GLYPH.end : what === 'gold' ? GLYPH.gold : GLYPH.way;
      // The arrow points where the way goes. The other signs stand upright.
      const off = 0.13;
      this.glyphs.put(sign, x, y + off * 0.7, z + off, 0.78, 0, -lean, tone, 1);
    });
  }

  /** What rolls behind, and who has jumped on. */
  private behind(ride: Ride, x: number, z: number, dt: number): void {
    const s = RIDE_LOOK[ride.spot.style];
    const { boarder } = this;
    this.bitten += dt;
    if (boarder) {
      if (ride.rider !== null) {
        const [back, high] = s.back;
        here.x = x - dirX(this.yaw) * back;
        here.z = z - dirZ(this.yaw) * back;
        here.angle = this.yaw;
        // Just before it bites it rises.
        const bites = clamp(1 - ride.rider / 0.4, 0, 1);
        boarder.show(here, this.floor(x, z) + high + ride.lift + bites * 0.12, 1.5, null, dt);
        this.glyphs.put(
          ...([GLYPH.ring, here.x, this.floor(here.x, here.z) + 0.17, here.z, 0.85, 0, FLAT] as const),
          ...([RED, 0.35 + bites * 0.65] as const),
        );
      } else boarder.hide();
    }
    const { chased } = ride.line.leg;
    if (!chased || ride.phase !== 'rides' || ride.gap > 900) return;
    const behind = ride.s - ride.gap - 3.2;
    const at = ride.line.at(Math.max(0, behind), 0, here);
    // Before the leg begins it comes out of the wall behind.
    if (behind < 0) {
      at.x += dirX(at.angle) * behind;
      at.z += dirZ(at.angle) * behind;
    }
    const r = 2.5;
    this.herd('workRoller', 0)
      .tint((this.look as SkinLook).stone)
      .put(at.x, this.floor(at.x, at.z) + r * 0.93, at.z, at.angle, r, r, ride.s / r);
    const close = 1 - clamp(ride.gap / RIDE.chase.gap, 0, 1);
    for (let i = 0; i < 3; i++) {
      const p = ride.line.at(clamp(behind + 3.6 + i * 1.4, 0, ride.line.length), 0, there);
      this.glyphs.put(
        ...([GLYPH.full, p.x, this.floor(p.x, p.z) + 0.16, p.z, 2.6] as const),
        ...([p.angle, FLAT, RED, (0.3 + close * 0.7) * (0.6 + 0.4 * Math.sin(this.time * 9 - i))] as const),
        0.07,
      );
    }
  }
}

/** Where a point lies on the ways of all rides: how far along, and how far beside the middle. */
export function alongRides(rides: readonly Ride[]): Along | null {
  if (rides.length === 0) return null;
  const parts: { x: number; z: number; ux: number; uz: number; l: number; s: number }[] = [];
  for (const { spot } of rides) {
    const lengths = spot.legs.map((l) =>
      l.path.reduce(
        (n, p, i) => n + (i ? Math.hypot(p[0] - l.path[i - 1][0], p[1] - l.path[i - 1][1]) : 0),
        0,
      ),
    );
    // Both sides of a fork begin where the first leg ends.
    const from = spot.legs.map((_, i) => (i === 0 ? 0 : i < 3 ? lengths[0] : lengths[0] + lengths[1]));
    spot.legs.forEach(({ path }, k) => {
      let s = from[k];
      for (let i = 1; i < path.length; i++) {
        const [[ax, az], [bx, bz]] = [path[i - 1], path[i]];
        const l = Math.hypot(bx - ax, bz - az);
        if (l < 1e-4) continue;
        parts.push({ x: ax, z: az, ux: (bx - ax) / l, uz: (bz - az) / l, l, s });
        s += l;
      }
    });
  }
  return (x, z) => {
    let best = 1e9;
    let [s, side] = [0, 0];
    for (const p of parts) {
      const [dx, dz] = [x - p.x, z - p.z];
      if (Math.abs(dx) > 14 || Math.abs(dz) > 14) continue;
      const t = Math.max(0, Math.min(p.l, dx * p.ux + dz * p.uz));
      const d = Math.hypot(dx - p.ux * t, dz - p.uz * t);
      if (d >= best) continue;
      best = d;
      s = p.s + dx * p.ux + dz * p.uz;
      side = dx * p.uz - dz * p.ux;
    }
    return [s, side];
  };
}
