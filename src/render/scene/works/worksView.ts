import * as THREE from 'three';
import { BLADE, BOULDER, CRUSHER, DART } from '../../../content/works/numbers.ts';
import type { Skin } from '../../../content/works/types.ts';
import { clamp, lerp, smoothstep } from '../../../shared/math.ts';
import { Blade, Boulder, Crusher, Dart, Thorns } from '../../../sim/works/dangers.ts';
import { Crumble, Hatch } from '../../../sim/works/machines.ts';
import type { AnyPart, Works } from '../../../sim/works/works.ts';
import type { World } from '../../../sim/world.ts';
import { createSculptMaterial } from '../../materials/sculptMaterial.ts';
import type { ModelLibrary } from '../../models/library.ts';
import { groundHeight } from '../ground.ts';
import { Herd } from '../herd.ts';
import { Blizzard } from './blizzard.ts';
import { Captives } from './captives.ts';
import { EchoView } from './echoes.ts';
import { FlowField } from './flows.ts';
import { GLYPH, GlyphField } from './glyphs.ts';
import { MeltView } from './melt.ts';
import { alongRides, RideView } from './rideView.ts';
import { SKIN_LOOK, type SkinLook } from './skins.ts';
import { WaterView } from './water.ts';

/** Machines further away than this are not drawn. */
const FAR = { x: 24, z: 19 } as const;
const FLAT = Math.PI / 2;
/** Bars and gates sink this deep. */
const DEEP = 3.2;
/** Metres that somebody or something falls into a pit before nobody sees it any more. */
const FALL = 8;
/** Half of the width of the bars. */
const BARS = 1.76;
/** Metres between the middle of a machine and the rock behind it. */
const STANDS = 0.42;

/** How many of each model can stand around the hero at once. */
const MOST = {
  workRim: 60,
  workPlate: 60,
  workPlateStone: 24,
  leverBase: 12,
  leverArm: 12,
  workBellFrame: 10,
  workBell: 10,
  workPipe: 8,
  workWheel: 8,
  workBox: 10,
  workCog: 24,
  workBrazier: 14,
  workTile: 220,
  workAltar: 2,
  workBlock: 14,
  workSlab: 6,
  workPlanks: 60,
  workLift: 14,
  workFloat: 40,
  workCracked: 60,
  workLid: 120,
  workSpring: 12,
  workLadder: 8,
  workMouth: 48,
  workBolt: 220,
  workCrusher: 24,
  workAxe: 20,
  workHanger: 20,
  workRoller: 6,
  workHorn: 1,
  spikePlate: 160,
  spikes: 160,
  bars: 12,
} as const;
type Model = keyof typeof MOST;
/** They do not throw a shadow of their own: too flat, or too many. */
const FLATS = new Set<string>([
  'workRim',
  'workPlate',
  'workPlateStone',
  'workTile',
  'spikePlate',
  'workBolt',
]);
/** These have a view of their own. */
const ALONE = new Set<string>(['ride', 'tide', 'storm', 'echo']);
const DANGERS = new Set<string>(['workBolt', 'workCrusher', 'workAxe', 'workRoller', 'spikes']);

/** What throws the hero into the air, in each stage. */
const PADS: Readonly<Record<Skin, { model: string; size: number; low: number }>> = {
  mine: { model: 'workSpring', size: 1, low: 0 },
  wild: { model: 'jungleCapA', size: 1.1, low: -0.5 },
  frost: { model: 'frostVent', size: 1, low: 0 },
  lava: { model: 'lavaGeyser', size: 0.9, low: 0 },
  tomb: { model: 'workSpring', size: 1, low: 0 },
};
/** Things that somebody carries to an altar, by their word. */
const RELICS: Readonly<Record<string, string>> = {
  seed: 'moonSeed',
  blossom: 'soulBlossom',
  dew: 'jungleDew',
  flower: 'jungleHealer',
  stone: 'tombShard',
  lamp: 'soulLamp',
  candle: 'tombCandle',
  coal: 'lavaEmber',
  heart: 'sealHeart',
  crown: 'crownPiece',
};

/** Everything in a level that moves, asks or hurts: levers, plates, bridges, traps, stones and water. */
export class WorksView {
  readonly group = new THREE.Group();
  /** Fires that burn right now, for the flames: x, y, z and size. */
  readonly fires: { x: number; y: number; z: number; size: number }[] = [];
  readonly water: WaterView;
  readonly ride: RideView;
  readonly melt: MeltView;
  private readonly blizzard: Blizzard;
  private readonly echoes: EchoView;
  private readonly herds = new Map<Model, Herd>();
  private readonly library: ModelLibrary;
  private readonly material: THREE.Material;
  private readonly glyphs: GlyphField;
  private readonly flows: FlowField;
  private readonly captives: Captives;
  /** Single things of this level: gifts and whatever throws. */
  private readonly extras = new THREE.Group();
  private readonly gifts = new Map<string, THREE.Mesh>();
  private readonly pads = new Map<string, THREE.Mesh>();
  /** Where a machine is drawn, if the rock is in its way. */
  private readonly front = new Map<string, { x: number; z: number }>();
  private shown: Works | null = null;
  private shut = 0;
  private look: SkinLook = SKIN_LOOK.mine;
  private skin: Skin = 'mine';
  private time = 0;

  constructor(library: ModelLibrary, detail: THREE.Texture, clock: THREE.IUniform<number>) {
    this.library = library;
    const plain = createSculptMaterial(detail, 0.35);
    // What hurts has a red edge, however dark it is.
    const danger = createSculptMaterial(detail, 0.9);
    danger.u.uAura.value.setRGB(0.32, 0.05, 0.02);
    this.material = plain;
    for (const [name, most] of Object.entries(MOST) as [Model, number][])
      this.herds.set(
        name,
        new Herd(library, name, DANGERS.has(name) ? danger : plain, most, this.group, {
          shadow: !FLATS.has(name),
          tinted: true,
        }),
      );
    this.glyphs = new GlyphField(420, clock);
    this.flows = new FlowField(clock);
    this.water = new WaterView(clock);
    this.captives = new Captives(library, plain);
    this.ride = new RideView(library, detail, plain, danger, clock);
    this.melt = new MeltView(clock);
    this.blizzard = new Blizzard(clock);
    this.echoes = new EchoView(library);
    this.group.add(this.melt.group, this.blizzard.group, this.echoes.group);
    this.group.add(this.glyphs.mesh, this.flows.mesh, this.water.group, this.captives.group, this.extras);
    this.group.add(this.ride.group);
    this.group.name = 'works';
  }

  /** The light of somebody who waits to be freed. */
  get lamp(): THREE.Vector4 {
    return this.echoes.lamp.w > 0 ? this.echoes.lamp : this.captives.lamp;
  }

  private herd(name: Model): Herd {
    return this.herds.get(name) as Herd;
  }

  private single(name: string): THREE.Mesh {
    const mesh = new THREE.Mesh(this.library.get(name).geometry, this.material);
    mesh.castShadow = mesh.receiveShadow = true;
    this.extras.add(mesh);
    return mesh;
  }

  private place(world: World): void {
    const { works, field } = world;
    this.shown = works;
    this.skin = works.plan?.skin ?? 'mine';
    this.look = SKIN_LOOK[this.skin];
    this.extras.clear();
    this.gifts.clear();
    this.pads.clear();
    for (const { spot } of works.parts) {
      if (spot.kind === 'relic') this.gifts.set(spot.id, this.single(RELICS[spot.look] ?? spot.look));
      if (spot.kind === 'altar')
        for (const id of spot.needs) {
          const gift = works.parts.find((p) => p.spot.id === id)?.spot;
          if (gift?.kind === 'relic')
            this.gifts.set(`${spot.id}/${id}`, this.single(RELICS[gift.look] ?? gift.look));
        }
      if (spot.kind === 'pad' && PADS[this.skin].model !== 'workSpring')
        this.pads.set(spot.id, this.single(PADS[this.skin].model));
    }
    this.front.clear();
    // Machines stand in front of the rock, however crooked it has become.
    for (const part of works.parts) {
      const { spot, angle } = part;
      if (spot.kind !== 'box' && spot.kind !== 'dart' && spot.kind !== 'valve') continue;
      const at = { x: part.x, z: part.z };
      for (let i = 0; i < 16 && field.wallDistance(at.x, at.z) < STANDS; i++) {
        at.x += Math.sin(angle) * 0.1;
        at.z += Math.cos(angle) * 0.1;
      }
      this.front.set(part.id, at);
    }
    this.water.place(field, this.look, alongRides(works.rides));
    this.melt.place(field, world.map.molten === true, works.tides);
    this.captives.place(works, this.skin);
    this.ride.place(works.rides, field, this.look);
  }

  update(world: World, alpha: number, dt: number): void {
    const { works, player: p } = world;
    if (works !== this.shown) this.place(world);
    this.time += dt;
    this.fires.length = 0;
    for (const h of this.herds.values()) h.begin();
    this.glyphs.begin();
    this.flows.begin();
    const x = lerp(p.px, p.x, alpha);
    const z = lerp(p.pz, p.z, alpha);
    this.ride.update(world, alpha, dt);
    for (const part of works.parts) {
      if (ALONE.has(part.spot.kind)) continue;
      if (Math.abs(part.x - x) > FAR.x + reachOf(part) || Math.abs(part.z - z) > FAR.z + reachOf(part)) {
        const single = this.gifts.get(part.id) ?? this.pads.get(part.id);
        if (single) single.visible = false;
        continue;
      }
      this.draw(part, works, alpha);
    }
    this.drawSiege(works, x, z);
    this.melt.update(alpha, this.fires, this.time);
    this.echoes.update(world, alpha, dt, this.glyphs);
    this.blizzard.update(world, x, z);
    for (const h of this.herds.values()) h.end();
    this.glyphs.end();
    this.flows.end();
    const wet = world.field.waterDepth(p.x, p.z);
    this.water.update(x, z, wet > 0.1 ? 0.25 + Math.min(0.75, Math.hypot(p.vx, p.vz) * 0.3) : 0);
    this.captives.update(works, x, z, dt);
  }

  /** Bars that sink into the ground and shake while they move. */
  private bars(x: number, z: number, angle: number, half: number, open: number, moves: boolean): void {
    if (open >= 1) return;
    const shake = moves ? Math.sin(this.time * 66) * 0.015 : 0;
    this.herd('bars')
      .tint(this.look.iron)
      .put(x + shake, groundHeight(x, z) - open * DEEP, z, angle, half / BARS, 1, 0, 0, 1.5);
    // From above bars are only a line. This one glows, so nobody takes it for a crack.
    for (const side of [-0.5, 0.5])
      this.glyphs.put(
        GLYPH.full,
        x + Math.cos(angle) * half * side,
        groundHeight(x, z) + 0.05,
        z - Math.sin(angle) * half * side,
        half * 0.68,
        angle,
        FLAT,
        this.look.glow,
        (1 - open) * 0.75,
        0.09 / half,
      );
  }

  private drawSiege(works: Works, x: number, z: number): void {
    const { siege } = works;
    if (!siege) return;
    const { spot, phase } = siege;
    if (Math.abs(spot.x - x) > FAR.x + 26 || Math.abs(spot.z - z) > FAR.z + 18) return;
    const waits = phase === 'wait';
    // Only somebody who has heard it knows what it means: it glows until then.
    this.herd('workHorn')
      .tint(waits ? [1.25, 1.15, 1] : [0.8, 0.75, 0.7])
      .put(spot.x, groundHeight(spot.x, spot.z), spot.z, 0, 1);
    this.glyphs.put(
      GLYPH.ring,
      spot.x,
      groundHeight(spot.x, spot.z) + 0.03,
      spot.z,
      1.7,
      0,
      FLAT,
      this.look.glow,
      waits ? 0.8 : 0.1,
    );
    this.shut += ((siege.active ? 1 : 0) - this.shut) * 0.12;
    if (this.shut > 0.01)
      for (const [bx, bz, turn] of spot.bars)
        this.bars(bx, bz, (turn * Math.PI) / 180, 2, 1 - this.shut, this.shut < 0.97);
  }

  private draw(part: AnyPart, works: Works, alpha: number): void {
    const { stone, wood, iron, glow } = this.look;
    const { spot, angle: a, amount: k } = part;
    const { x, z } = this.front.get(part.id) ?? part;
    const y = groundHeight(x, z);
    const [s, c] = [Math.sin(a), Math.cos(a)];
    const g = this.glyphs;
    switch (spot.kind) {
      case 'lever':
        this.herd('leverBase').tint(iron).put(x, y, z, a, 1);
        this.herd('leverArm')
          .tint([1, 1, 1])
          .put(x, y + 0.42, z, a, 1, 1, lerp(-0.62, 0.62, smoothstep(0, 1, k)));
        break;
      case 'plate': {
        this.herd('workRim').tint(iron).put(x, y, z, a, 1);
        this.herd(spot.stones ? 'workPlateStone' : 'workPlate')
          .tint(stone)
          .put(x, y + 0.035 - k * 0.075, z, a, 1);
        g.put(
          spot.stones ? GLYPH.empty : GLYPH.ring,
          x,
          y + 0.15 - k * 0.075,
          z,
          spot.stones ? 0.52 : 0.46,
          a,
          FLAT,
          glow,
          0.12 + k * 0.88,
        );
        break;
      }
      case 'bell': {
        // Deep voices hang in large bells.
        const size = 1.12 - spot.tone * 0.085;
        this.herd('workBellFrame').tint(wood).put(x, y, z, a, 1);
        const swing = Math.sin(part.since * 7.5) * Math.exp(-part.since * 1.7) * 0.6;
        this.herd('workBell')
          .tint([1, 1, 1])
          .put(x, y + 1.72, z, a, size, size, swing);
        break;
      }
      case 'valve': {
        this.herd('workPipe').tint(iron).put(x, y, z, a, 1);
        this.herd('workWheel')
          .tint([1, 1, 1])
          .put(x + s * 0.2, y + 1.05, z + c * 0.2, a, 1, 1, 0, -k * Math.PI * 3);
        g.put(GLYPH.ring, x + s * 0.55, y + 0.04, z + c * 0.55, 0.42, a, FLAT, glow, part.on ? 1 : 0.25);
        break;
      }
      case 'box': {
        const wild = this.time * (part.on ? 0 : 2.4 * (1 - k));
        this.herd('workBox')
          .tint(part.on ? [0.7, 0.66, 0.62] : [1.7, 1.6, 1.45])
          .put(x, y, z, a, 1);
        g.put(GLYPH.ring, x + s * 0.95, y + 0.04, z + c * 0.95, 0.46, a, FLAT, glow, part.on ? 0.05 : 0.9);
        const lost = part.on ? smoothstep(0, 0.5, part.since) : 0;
        for (const [lx, ly, size, dir] of [
          [-0.13, 0.52, 1, 1],
          [0.21, 0.4, 0.72, -1.4],
        ]) {
          const out = 0.19 + lost * 0.55;
          this.herd('workCog')
            .tint([1, 1, 1])
            .put(
              x + c * lx + s * out,
              y + lerp(ly, 0.05, lost),
              z - s * lx + c * out,
              a,
              size,
              size,
              lost * -FLAT,
              wild * dir,
            );
        }
        break;
      }
      case 'brazier':
        this.herd('workBrazier').tint(iron).put(x, y, z, a, 1);
        if (k > 0.03) this.fires.push({ x, y: y + 0.82, z, size: 0.35 + k * 0.55 });
        break;
      case 'rune': {
        this.herd('workTile')
          .tint(stone)
          .put(x, y - 0.02 - k * 0.02, z, a, 1.9, 1.3);
        g.put(spot.glyph, x, y + 0.075 - k * 0.02, z, 0.58, a, FLAT, glow, 0.06 + k * 0.94);
        break;
      }
      case 'altar': {
        this.herd('workAltar').tint(stone).put(x, y, z, a, 1);
        const laid = Math.round(k * spot.needs.length + 0.25);
        spot.needs.forEach((id, i) => {
          const at = (i - (spot.needs.length - 1) / 2) * 0.82;
          const gift = this.gifts.get(`${spot.id}/${id}`);
          if (gift) {
            gift.visible = i < laid;
            gift.position.set(x + c * at, y + 1.0, z - s * at);
          }
          g.put(
            GLYPH.ring,
            x + c * at + s * 0.04,
            y + 1.03,
            z - s * at + c * 0.04,
            0.3,
            a,
            FLAT,
            glow,
            i < laid ? 1 : 0.2,
          );
        });
        break;
      }
      case 'relic': {
        const mesh = this.gifts.get(spot.id);
        if (!mesh) break;
        mesh.visible = k < 1;
        // Lies on something, floats a little and turns: nobody walks past it.
        mesh.position.set(x, y + 0.75 + Math.sin(this.time * 1.8) * 0.06 + k * 0.7, z);
        mesh.rotation.y = this.time * 0.9;
        mesh.scale.setScalar(1.5 * (1 - k * k));
        g.put(GLYPH.ring, x, y + 0.03, z, 0.8, 0, FLAT, glow, (1 - k) * 0.9);
        break;
      }
      case 'stone': {
        const [sx, sz] = [lerp(part.px, x, alpha), lerp(part.pz, z, alpha)];
        const h = groundHeight(sx, sz);
        const done = works.solved(spot.id);
        this.herd('workBlock').tint(stone).put(sx, h, sz, 0, 1);
        g.put(GLYPH.empty, sx, h + 1.29, sz, 0.42, 0, FLAT, glow, done ? 1 : 0.25);
        break;
      }
      case 'clue':
        this.drawClue(spot, x, y, z, a);
        break;
      case 'path':
        this.drawPath(part, x, z);
        break;
      case 'gate':
        this.bars(x, z, a, spot.w, k, k > 0 && k < 1);
        break;
      case 'bridge': {
        // The planks come one after the other.
        const n = Math.max(1, Math.round(spot.d * 2));
        const long = (spot.d * 2) / n;
        const herd = this.herd('workPlanks').tint(wood);
        for (let i = 0; i < n; i++) {
          const up = smoothstep(i / (n + 2), (i + 3) / (n + 2), k);
          if (up <= 0.01) continue;
          const t = (i + 0.5) * long - spot.d;
          herd.put(x + s * t, y + 0.02 - (1 - up) * 2.6, z + c * t, a, spot.w, 1, (1 - up) * 0.9, 0, long);
        }
        break;
      }
      case 'mover': {
        const [mx, mz] = [lerp(part.px, x, alpha), lerp(part.pz, z, alpha)];
        const herd =
          this.skin === 'mine' ? this.herd('workLift').tint(wood) : this.herd('workFloat').tint(stone);
        const bob = this.skin === 'mine' ? 0 : Math.sin(this.time * 1.3 + spot.x) * 0.02;
        herd.put(mx, y + 0.02 + bob, mz, a, spot.w * 2, 1.35, 0, 0, spot.d * 2);
        break;
      }
      case 'crumble': {
        const wild = part instanceof Crumble ? part.shakes : 0;
        const shake = wild > 0 ? 0.02 + wild * 0.03 : 0;
        if (k >= 1) break;
        this.herd('workCracked')
          .tint(wild > 0 ? [stone[0] * 1.2, stone[1] * 0.95, stone[2] * 0.85] : stone)
          .put(
            x + Math.sin(this.time * 61 + x) * shake,
            y + 0.03 - wild * 0.05 - k * k * FALL,
            z + Math.cos(this.time * 53 + z) * shake,
            a,
            spot.w * 2,
            1.3,
            k * 0.5,
            k * 0.35,
            spot.d * 2,
          );
        break;
      }
      case 'hatch': {
        const warns = part instanceof Hatch ? part.warns : 0;
        const shake = warns > 0 ? Math.sin(this.time * 74) * 0.02 : 0;
        const lid = this.herd('workLid').tint(warns > 0 ? [1.5, 1, 0.8] : wood);
        const swing = -k * 1.5 - (warns > 0 ? 0.03 : 0);
        for (const side of [-1, 1])
          lid.put(
            x + c * spot.w * side + shake,
            y + 0.03 + shake * 0.5,
            z - s * spot.w * side,
            a + (side > 0 ? Math.PI : 0),
            spot.w,
            1,
            0,
            swing,
            spot.d * 2,
          );
        break;
      }
      case 'pad': {
        const press = Math.sin(Math.min(1, part.since / 0.35) * Math.PI) * 0.45;
        const { size, low } = PADS[this.skin];
        const mesh = this.pads.get(spot.id);
        if (mesh) {
          mesh.visible = true;
          mesh.position.set(x, y + low, z);
          mesh.scale.set(size * (1 + press * 0.25), size * (1 - press), size * (1 + press * 0.25));
        } else {
          const to = Math.atan2(spot.to[0] - x, spot.to[1] - z);
          this.herd('workSpring')
            .tint([1, 1, 1])
            .put(x, y, z, to, size, size * (1 + press));
        }
        g.put(GLYPH.ring, x, y + 0.04, z, 1.0, 0, FLAT, glow, 0.55 + Math.sin(this.time * 3) * 0.2);
        break;
      }
      case 'flow':
        this.flows.put(spot, part.amount, x, y, z, a);
        break;
      case 'ladder':
        // The hole that it comes out of is part of the ground around it.
        this.herd('workLadder')
          .tint(wood)
          .put(x - s * 0.2, y - 0.35, z - c * 0.2, a, 1, 1, -0.22);
        g.put(GLYPH.full, x, y + 0.025, z, 0.7, a, FLAT, [0, 0, 0], 1);
        g.put(GLYPH.empty, x, y + 0.03, z, 0.8, a, FLAT, glow, 0.5);
        break;
      default:
        this.drawDanger(part, y);
    }
  }

  private drawClue(
    spot: Extract<AnyPart['spot'], { kind: 'clue' }>,
    x: number,
    y: number,
    z: number,
    a: number,
  ): void {
    const { cols, rows, shows } = spot;
    const { stone, glow } = this.look;
    const g = this.glyphs;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    // The slab leans back, so it can be read from above.
    const lean = spot.flat ? FLAT : 0.62;
    const size = Math.min(1.7 / cols, 1.55 / rows, 0.62);
    if (!spot.flat) this.herd('workSlab').tint(stone).put(x, y, z, a, 1, 1, -0.4);
    const [up, back] = [Math.cos(lean), Math.sin(lean)];
    const [bx, by] = spot.flat ? [0, 0.05] : [0.16, 1.02];
    for (let r = 0; r < rows; r++)
      for (let q = 0; q < cols; q++) {
        const i = r * cols + q;
        const [u, v] = [(q - (cols - 1) / 2) * size, ((rows - 1) / 2 - r) * size];
        const px = x + c * u + s * (bx - v * back);
        const pz = z - s * u + c * (bx - v * back);
        const sign = spot.glyphs ? shows[i] : shows.includes(i) ? GLYPH.full : GLYPH.empty;
        if (sign === undefined) continue;
        const lit = spot.glyphs || shows.includes(i);
        g.put(sign, px, y + by + v * up, pz, size * 0.44, a, lean, glow, lit ? 0.95 : 0.12);
      }
  }

  private drawPath(part: AnyPart, x: number, z: number): void {
    const { spot } = part;
    if (spot.kind !== 'path') return;
    const { cols, rows, w, d } = spot;
    const [tw, td] = [(w * 2) / cols, (d * 2) / rows];
    const herd = this.herd('workTile').tint(this.look.stone);
    const wrong = 'wrong' in part ? Number(part.wrong) : -1;
    for (let i = 0; i < cols * rows; i++) {
      const tx = x - w + ((i % cols) + 0.5) * tw;
      const tz = z - d + (Math.floor(i / cols) + 0.5) * td;
      const y = groundHeight(tx, tz);
      const bad = part.on && i === wrong;
      herd.put(tx, y - 0.02 - (bad ? 0.06 : 0), tz, 0, tw * 0.98, 1.2, 0, 0, td * 0.98);
      if (bad)
        this.glyphs.put(GLYPH.full, tx, y + 0.08, tz, Math.min(tw, td) * 0.5, 0, FLAT, [3, 0.35, 0.1], 1);
    }
  }

  private drawDanger(part: AnyPart, y: number): void {
    const { stone, iron } = this.look;
    const { spot, angle: a } = part;
    const { x, z } = this.front.get(part.id) ?? part;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    if (part instanceof Dart) {
      const breath = part.phase === 'warn' ? 1 + part.amount * 0.05 : 1;
      const bright = part.phase === 'warn' ? 2.6 : 1.7;
      this.herd('workMouth')
        .tint([stone[0] * bright, stone[1] * 1.5, stone[2] * 1.4])
        .put(x, y, z, a, breath);
      const bolt = this.herd('workBolt').tint([1.3, 1.2, 1.1]);
      for (const b of part.bolts) if (b.live) bolt.put(part.x + s * b.s, y + 0.96, part.z + c * b.s, a, 1.25);
    } else if (part instanceof Crusher && spot.kind === 'crusher') {
      const shake = part.phase === 'warn' ? Math.sin(this.time * 80) * 0.03 : 0;
      const sinks = part.phase === 'warn' ? Math.min(1, part.t / CRUSHER.warn) * 0.18 : 0;
      this.herd('workCrusher')
        .tint(stone)
        .put(x + shake, y + (1 - part.amount) * 2.5 - sinks, z, a, spot.w * 2, 1.15, 0, 0, spot.d * 2);
    } else if (part instanceof Blade && spot.kind === 'blade') {
      const long = spot.reach / Math.sin(BLADE.angle);
      const size = Math.max(0.85, long / 3.29);
      const top = y + size * 3.29 + 0.22;
      const lean = Math.asin(clamp((part.at * spot.reach) / (size * 3.29), -1, 1));
      this.herd('workHanger').tint(iron).put(x, top, z, a, 0.8);
      this.herd('workAxe')
        .tint([1, 1, 1])
        .put(x, top, z, a - Math.PI / 2, size, size, 0, lean);
    } else if (part instanceof Thorns && spot.kind === 'spikes') {
      const [nx, nz] = [Math.max(1, Math.round(spot.w / 0.9)), Math.max(1, Math.round(spot.d / 0.9))];
      const [sx, sz] = [spot.w / nx / 0.9, spot.d / nz / 0.9];
      const up = -0.95 + clamp(part.amount * 1.02, 0, 1) * 0.95;
      const shake = part.phase === 'warn' ? Math.sin(this.time * 70) * 0.012 : 0;
      for (let i = 0; i < nx; i++)
        for (let j = 0; j < nz; j++) {
          const [u, v] = [(i + 0.5) * sx * 1.8 - spot.w, (j + 0.5) * sz * 1.8 - spot.d];
          const [px, pz] = [x + c * u + s * v, z - s * u + c * v];
          this.herd('spikePlate').tint(iron).put(px, y, pz, a, sx, 1, 0, 0, sz);
          if (up > -0.9)
            this.herd('spikes')
              .tint([1, 1, 1])
              .put(px, y + up + shake, pz, a, sx, 1, 0, 0, sz);
        }
    } else if (part instanceof Boulder && spot.kind === 'boulder') {
      const { length } = part;
      const [dx, dz] = [(spot.to[0] - spot.x) / length, (spot.to[1] - spot.z) / length];
      if (part.phase === 'rest') return;
      const r = BOULDER.radius;
      const [bx, bz] = [spot.x + dx * part.s, spot.z + dz * part.s];
      const drop = part.phase === 'warn' ? (1 - smoothstep(0, 0.6, part.t / BOULDER.warn)) * 4 : 0;
      this.herd('workRoller')
        .tint(stone)
        .put(bx, y + r * 0.92 + drop, bz, Math.atan2(dx, dz), r, r, part.s / r);
    }
  }
}

/** How far a part reaches from its middle. */
function reachOf({ spot }: AnyPart): number {
  if (spot.kind === 'mover') return 20;
  if ('w' in spot && 'd' in spot) return Math.max(spot.w, spot.d);
  if (spot.kind === 'boulder') return Math.hypot(spot.to[0] - spot.x, spot.to[1] - spot.z);
  return spot.kind === 'dart' ? Math.min(DART.speed, spot.reach) : 2;
}
