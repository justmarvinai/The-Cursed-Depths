import * as THREE from 'three';
import type { Stuff } from '../../content/breakables.ts';
import { GROWTH } from '../../content/growth.ts';
import { hollowAt } from '../../content/hollows.ts';
import type { GameMap, Spot } from '../../content/map.ts';
import { RAIL_HUB } from '../../content/rooms.ts';
import { RailPath, type RailPoint } from '../../shared/rail.ts';
import { Rng } from '../../shared/rng.ts';
import type { Brittle } from '../../sim/realm/breakables.ts';
import { FIELD_CELL, type RoomField } from '../../sim/room/field.ts';
import { createFloorMaterial, createRockMaterial } from '../materials/floorMaterial.ts';
import { createFrostFloorMaterial, createGlacierMaterial } from '../materials/frostMaterials.ts';
import { GLACIER_GLSL, LAKE_GLSL, SLATE_GLSL, SNOW_GLSL } from '../materials/frostTextures.ts';
import { createGlassMaterial } from '../materials/glassMaterial.ts';
import { createJungleFloorMaterial, createRootWallMaterial } from '../materials/jungleMaterials.ts';
import { HUMUS_GLSL, MOSS_GLSL, ROOTROCK_GLSL, WATER_GLSL } from '../materials/jungleTextures.ts';
import { createLand, type Land, landFloor, landRock } from '../materials/land.ts';
import { createBasaltMaterial, createLavaFloorMaterial } from '../materials/lavaMaterials.ts';
import { ASH_GLSL, BASALT_GLSL, COLUMN_GLSL, LAVA_GLSL } from '../materials/lavaTextures.ts';
import { createSculptMaterial, type SculptMaterial } from '../materials/sculptMaterial.ts';
import { createStoneMap, type StoneMap } from '../materials/stoneMap.ts';
import type { Surface, TextureLab } from '../materials/textureLab.ts';
import { createMasonryMaterial, createTombFloorMaterial } from '../materials/tombMaterials.ts';
import { ABYSS_GLSL, BONEDUST_GLSL, MASONRY_GLSL, SLAB_GLSL } from '../materials/tombTextures.ts';
import { EARTH_GLSL, FLOOR_GLSL, GRAVEL_GLSL, MEADOW_GLSL, ROCK_GLSL } from '../materials/worldTextures.ts';
import type { ModelLibrary } from '../models/library.ts';
import { castSimpleShadow, markShadowRange } from '../models/shadowRange.ts';
import type { ChunkFactory } from './chunkFactory.ts';
import { CHUNK, type ChunkPart, type GroundPlan, STEP_SCALE } from './chunkMesher.ts';
import { evenGround } from './ground.ts';
import { type Batch, type Piece, PropField } from './propField.ts';
import { mergeStatic, railGeometry } from './staticMesh.ts';

const RAIL_GAUGE = 0.42;
/** Metres of rail in one piece. */
const RAIL_PIECE = 9;
/** Squares closer than this to the camera must be ready before the player sees anything. */
const NEEDED = { w: 15, d: 11 } as const;
/** Milliseconds between two squares that are put in place, and how many may come with one picture. */
const PACE = 33;
const MOST_AT_ONCE = 6;

/** Materials that all maps share. */
export interface WorldLook {
  sculpt: SculptMaterial;
  stone: StoneMap;
  land: Land;
  /** Grass and trees that move in the wind. */
  leaves: THREE.Material;
  glass: THREE.Material;
  /** Floor and walls of a kind of world. Painted when they are needed for the first time. */
  shell: (kind: Shell) => { floor: THREE.Material; rock: THREE.Material };
  /** The picture of what grows over a map. */
  over: (map: GameMap) => Surface | null;
}

/** What a world is dug into. */
export type Shell = 'mine' | 'village' | 'frost' | 'lava' | 'jungle' | 'tomb';

export function createWorldLook(
  lab: TextureLab,
  sculpt: SculptMaterial,
  detail: THREE.Texture,
  time: THREE.IUniform<number>,
  textureSize: number,
): WorldLook {
  const stone = createStoneMap();
  const land = createLand();
  const painted = new Map<string, Surface>();
  /** Pictures that several worlds share are painted only once. */
  const paint = (body: string, relief: number): Surface => {
    const s = painted.get(body) ?? lab.surface(textureSize, body, relief);
    painted.set(body, s);
    return s;
  };
  const moss = (): Surface => paint(MOSS_GLSL, 0.03);
  const snow = (): Surface => paint(SNOW_GLSL, 0.03);
  const ash = (): Surface => paint(ASH_GLSL, 0.026);
  const bone = (): Surface => paint(BONEDUST_GLSL, 0.028);
  const lake = (): Surface => paint(LAKE_GLSL, 0.01);
  const gravel = (): Surface => paint(GRAVEL_GLSL, 0.028);
  const surfaces = { moss, snow, ash, bone, gravel, lake };
  const rock = (): Surface => paint(ROCK_GLSL, 0.045);
  const build: Record<Shell, () => { floor: THREE.Material; rock: THREE.Material }> = {
    mine: () => ({
      floor: landFloor(createFloorMaterial(paint(FLOOR_GLSL, 0.03), gravel(), time, stone), land, 'uGrav'),
      rock: landRock(createRockMaterial(rock(), stone), land),
    }),
    village: () => ({
      floor: landFloor(
        createFloorMaterial(paint(MEADOW_GLSL, 0.03), paint(EARTH_GLSL, 0.028), time, stone),
        land,
        'uGrav',
      ),
      rock: shell('mine').rock,
    }),
    frost: () => ({
      floor: landFloor(
        createFrostFloorMaterial(paint(SLATE_GLSL, 0.03), snow(), lake(), time, stone),
        land,
        'uSnow',
      ),
      rock: landRock(createGlacierMaterial(paint(GLACIER_GLSL, 0.05), snow(), stone), land),
    }),
    lava: () => {
      const basalt = paint(BASALT_GLSL, 0.05);
      return {
        floor: landFloor(
          createLavaFloorMaterial(basalt, ash(), paint(LAVA_GLSL, 0.05), time, stone),
          land,
          'uSlab',
        ),
        rock: landRock(createBasaltMaterial(paint(COLUMN_GLSL, 0.05), basalt, ash(), time, stone), land),
      };
    },
    jungle: () => {
      const water = paint(WATER_GLSL, 0.03);
      return {
        floor: landFloor(
          createJungleFloorMaterial(paint(HUMUS_GLSL, 0.032), moss(), water, time, stone),
          land,
          'uSlab',
        ),
        rock: landRock(createRootWallMaterial(paint(ROOTROCK_GLSL, 0.045), moss(), water, time, stone), land),
      };
    },
    tomb: () => {
      const abyss = paint(ABYSS_GLSL, 0.01);
      return {
        floor: landFloor(
          createTombFloorMaterial(paint(SLAB_GLSL, 0.03), bone(), abyss, time, stone),
          land,
          null,
        ),
        rock: landRock(createMasonryMaterial(paint(MASONRY_GLSL, 0.04), bone(), abyss, time, stone), land),
      };
    },
  };
  const ready = new Map<Shell, ReturnType<WorldLook['shell']>>();
  const shell = (kind: Shell): ReturnType<WorldLook['shell']> => {
    const pair = ready.get(kind) ?? build[kind]();
    ready.set(kind, pair);
    return pair;
  };
  return {
    sculpt,
    stone,
    land,
    leaves: createSculptMaterial(detail, 0, undefined, time),
    glass: createGlassMaterial(0x9fdcff, 0.14),
    shell,
    over: (map) => (map.growth ? surfaces[GROWTH[map.growth.kind].surface]() : null),
  };
}

/** Every room gets its own puddles and stones. The first one keeps those it was approved with. */
const mapSeed = (id: string): number =>
  id === RAIL_HUB.id ? 0 : [...id].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 997, 7);

/** The Frost Caverns are a world of ice. */
export const isFrozen = (map: GameMap): boolean => map.look === 2;
/** The Lava Chambers are a world of fire. */
export const isMolten = (map: GameMap): boolean => map.look === 3;
/** The jungle is a world of roots and moss. */
export const isWild = (map: GameMap): boolean => map.look === 4;
/** The Forgotten Tombs, and old halls that somebody has built elsewhere. */
export const isHewn = (map: GameMap): boolean => map.look === 5 || map.ruins === true;

const SHELLS: Readonly<Record<number, Shell>> = { 1: 'mine', 2: 'frost', 3: 'lava', 4: 'jungle', 5: 'tomb' };
export const shellOf = (map: GameMap): Shell =>
  map.village ? 'village' : isHewn(map) ? 'tomb' : (SHELLS[map.look ?? 1] ?? 'mine');

/** What lies on the ground when something is broken. Plants leave nothing behind. */
const WRECK: Partial<Record<Stuff, string>> = {
  wood: 'wreckWood',
  root: 'wreckWood',
  clay: 'wreckClay',
  stone: 'wreckStone',
  basalt: 'lavaWreck',
  ash: 'lavaWreck',
  ice: 'frostWreck',
  marble: 'tombWreck',
};

interface Buried {
  id: string;
  buried: boolean;
}

/** Small stones of the same kind as the wall, in each layer. */
const GRIT: Readonly<Record<number, string>> = { 2: 'frostWreck', 3: 'lavaWreck', 5: 'tombWreck' };

let serial = 0;

/**
 * The visible world of one map. It is built in squares by background workers, those around the camera first.
 * Finished squares stay, so nothing has to be loaded twice.
 */
export class WorldMesh {
  readonly group = new THREE.Group();
  readonly props: PropField;
  /** Name of the map that is shown here. */
  readonly id: string;
  /** Kept in memory while the player is elsewhere. */
  readonly lasting: boolean;
  private readonly whole: boolean;
  /** Not on screen: its squares are built after everything else. */
  asleep = false;
  private readonly look: WorldLook;
  private readonly factory: ChunkFactory;
  private readonly key: string;
  private readonly missing = new Set<string>();
  private readonly arrived: { cx: number; cz: number; part: ChunkPart }[] = [];
  private updated = 0;
  private waiting: { x: number; z: number; done: () => void }[] = [];
  private focusX: number;
  private focusZ: number;
  /** The ground of this map, which may not be on screen yet. */
  private readonly height: (x: number, z: number) => number;
  private readonly ground: THREE.Material;
  private readonly rock: THREE.Material;
  private disposed = false;
  /** Where every object of the map is kept, by its number. */
  private readonly pieces = new Map<number, Piece>();
  private readonly wrecks = new Map<number, Batch>();
  private readonly squares = new Map<string, { meshes: THREE.Mesh[]; pebbles: Batch[] }>();
  /** Hidden rooms, and whether they are drawn as rock. */
  private readonly hollows: Buried[];
  /** What stands in them, by its number in the list of props. */
  private readonly within = new Map<number, Buried>();
  private readonly onError: (e: Error) => void;

  constructor(
    map: GameMap,
    field: RoomField,
    library: ModelLibrary,
    look: WorldLook,
    factory: ChunkFactory,
    onError: (e: Error) => void,
  ) {
    this.look = look;
    this.factory = factory;
    this.onError = onError;
    this.hollows = (map.realm?.hollows ?? []).map(({ id }) => ({ id, buried: field.isBuried(id) }));
    this.key = `${map.id}#${++serial}`;
    [this.focusX, this.focusZ] = map.start;
    this.id = map.id;
    this.lasting = map.realm !== undefined;
    this.whole = map.village !== undefined;
    this.group.name = 'world';
    const shell = look.shell(shellOf(map));
    // The picture has to be ready before the world is shown.
    look.over(map);
    this.ground = shell.floor;
    this.rock = shell.rock;
    this.height = (x, z) => evenGround(x, z) - field.sunken(x, z);
    this.props = new PropField(library, look.sculpt, look.leaves, look.glass);
    this.group.add(this.props.group);

    const rails = map.tracks.map((t) => {
      const length = t.points.reduce(
        (n, p, i) => (i === 0 ? 0 : n + Math.hypot(p[0] - t.points[i - 1][0], p[1] - t.points[i - 1][1])),
        0,
      );
      return new RailPath(t.points, Math.max(160, Math.ceil(length * 3)));
    });
    factory.learn(
      this.key,
      plan(
        map,
        field,
        rails.flatMap((r) => r.points),
      ),
    );
    this.furnish(map);
    // Grit at the foot of a wall. Whoever looks closely may wonder where it comes from.
    for (const h of map.realm?.hollows ?? []) {
      const a = (h.turn * Math.PI) / 180;
      this.wreck(
        GRIT[map.look ?? 1] ?? 'wreckStone',
        h.x + Math.sin(a) * 0.45,
        h.z + Math.cos(a) * 0.45,
        0.62,
        h.x,
      );
    }
    for (const rail of rails) this.layRails(rail);
    this.props.seal();
    this.stow();

    const [x0, z0, x1, z1] = map.bounds;
    // Tunnels at the edge of a practice room go on for a few metres.
    const reach = map.realm || map.village ? 0 : 1;
    for (let cz = Math.floor((z0 - reach) / CHUNK); cz * CHUNK < z1 + reach; cz++)
      for (let cx = Math.floor((x0 - reach) / CHUNK); cx * CHUNK < x1 + reach; cx++) {
        const id = `${cx},${cz}`;
        this.missing.add(id);
        factory.build({
          map: this.key,
          cx,
          cz,
          urgency: () => this.urgency((cx + 0.5) * CHUNK, (cz + 0.5) * CHUNK),
          done: (part) => {
            if (this.disposed) return;
            this.arrived.push({ cx, cz, part });
            // Somebody is waiting behind a black screen: no need to spread the work.
            if (this.waiting.length > 0) while (this.arrived.length > 0) this.install();
          },
          failed: onError,
        });
      }
  }

  /** Rock is black, but not as thick as a crate is high: whatever is buried must not be drawn. */
  private stow(only?: Buried): void {
    for (const [i, hollow] of this.within) {
      const piece = this.pieces.get(i);
      if (piece && (!only || only === hollow)) this.props.hide(piece, hollow.buried);
    }
  }

  /** The wall in front of a hidden room has fallen, or another game has not found it yet. */
  dig(field: RoomField): void {
    for (const h of this.hollows) {
      const buried = field.isBuried(h.id);
      if (h.buried === buried) continue;
      h.buried = buried;
      this.stow(h);
      const rock = field.hollowRock(h.id);
      if (!rock) continue;
      const { c0, r0, w, h: rows, walls } = rock;
      this.factory.change(this.key, { c0, r0, w, walls });
      const square = (cells: number, from: number): number => Math.floor((from + cells * FIELD_CELL) / CHUNK);
      const fresh: { cx: number; cz: number; part: ChunkPart }[] = [];
      const wanted: [number, number][] = [];
      for (let cz = square(r0, field.z0); cz <= square(r0 + rows, field.z0); cz++)
        for (let cx = square(c0, field.x0); cx <= square(c0 + w, field.x0); cx++) wanted.push([cx, cz]);
      for (const [cx, cz] of wanted)
        this.factory.build({
          ...{ map: this.key, cx, cz, urgency: () => -1000, failed: this.onError },
          done: (part) => {
            fresh.push({ cx, cz, part });
            // All at once, or there would be a hole for a moment.
            if (fresh.length === wanted.length && !this.disposed) for (const f of fresh) this.lay(f);
          },
        });
    }
  }

  /** How soon a square is needed: close to the camera, or to a point somebody waits for. */
  private urgency(x: number, z: number): number {
    let near = Math.hypot(x - this.focusX, (z - this.focusZ) * 1.3) + (this.asleep ? 500 : 0);
    for (const w of this.waiting) near = Math.min(near, Math.hypot(x - w.x, (z - w.z) * 1.3) - 100);
    return near;
  }

  /** Are all squares there that the camera can see from here? */
  covers(x: number, z: number): boolean {
    // The opening scene jumps around, so the village has to be complete.
    if (this.whole) return this.finished;
    for (let cz = Math.floor((z - NEEDED.d) / CHUNK); cz * CHUNK < z + NEEDED.d; cz++)
      for (let cx = Math.floor((x - NEEDED.w) / CHUNK); cx * CHUNK < x + NEEDED.w; cx++)
        if (this.missing.has(`${cx},${cz}`)) return false;
    return true;
  }

  get finished(): boolean {
    return this.missing.size === 0;
  }

  /** Resolves when the surroundings of a point are built. They are built before everything else. */
  ready(x: number, z: number): Promise<void> {
    while (this.arrived.length > 0) this.install();
    if (this.covers(x, z)) return Promise.resolve();
    return new Promise((done) => this.waiting.push({ x, z, done }));
  }

  /** Every frame: where the camera looks, and half of what it sees. */
  update(x: number, z: number, w: number, d: number): void {
    this.focusX = x;
    this.focusZ = z;
    // One square per picture, so arriving squares never cause a hitch. Slow machines draw few pictures and
    // take more at once, or their players would stand in front of holes.
    const now = performance.now();
    const share = Math.min(Math.max(Math.round((now - this.updated) / PACE), 1), MOST_AT_ONCE);
    this.updated = now;
    for (let i = 0; i < share && this.arrived.length > 0; i++) this.install();
    this.props.update(x, z, w, d);
  }

  private install(): void {
    if (this.arrived.length === 0) return;
    let nearest = 0;
    let least = Number.POSITIVE_INFINITY;
    for (let i = 0; i < this.arrived.length; i++) {
      const { cx, cz } = this.arrived[i];
      const u = this.urgency((cx + 0.5) * CHUNK, (cz + 0.5) * CHUNK);
      if (u >= least) continue;
      least = u;
      nearest = i;
    }
    const [next] = this.arrived.splice(nearest, 1);
    // Rock that has changed in the meantime is newer.
    if (!this.squares.has(`${next.cx},${next.cz}`)) this.lay(next);
    this.waiting = this.waiting.filter((w) => {
      if (!this.covers(w.x, w.z)) return true;
      w.done();
      return false;
    });
  }

  /** Puts a finished square in its place, and takes away what was there before. */
  private lay({ cx, cz, part }: { cx: number; cz: number; part: ChunkPart }): void {
    const id = `${cx},${cz}`;
    const old = this.squares.get(id);
    if (old) {
      for (const mesh of old.meshes) {
        this.group.remove(mesh);
        mesh.geometry.dispose();
      }
      for (const batch of old.pebbles) batch.count = 0;
    }
    const square: { meshes: THREE.Mesh[]; pebbles: Batch[] } = { meshes: [], pebbles: [] };
    this.squares.set(id, square);
    this.missing.delete(id);
    if (part.rock) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(part.rock.position, 4, true));
      g.setAttribute('normal', new THREE.BufferAttribute(part.rock.normal, 4, true));
      g.setAttribute('aData', new THREE.BufferAttribute(part.rock.data, 4, true));
      g.setIndex(new THREE.BufferAttribute(part.rock.index, 1));
      markShadowRange(g, part.rock.full);
      const half = CHUNK / 2 + 1;
      g.boundingSphere = new THREE.Sphere(
        new THREE.Vector3(half, 3, half).divideScalar(STEP_SCALE),
        Math.hypot(CHUNK / 2, CHUNK / 2, 2.6) / STEP_SCALE,
      );
      const rock = new THREE.Mesh(g, this.rock);
      rock.position.set(cx * CHUNK - 1, -1, cz * CHUNK - 1);
      rock.scale.setScalar(STEP_SCALE);
      rock.castShadow = rock.receiveShadow = true;
      castSimpleShadow(rock);
      rock.name = 'rock';
      this.group.add(rock);
      square.meshes.push(rock);
    }
    if (part.floor) {
      const count = part.floor.position.length / 3;
      const up = new Int8Array(count * 4);
      for (let i = 0; i < count; i++) up[i * 4 + 1] = 127;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(part.floor.position, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(up, 4, true));
      g.setAttribute('aZone', new THREE.BufferAttribute(part.floor.zone, 4, true));
      g.setAttribute('aLand', new THREE.BufferAttribute(part.floor.land, 2, true));
      g.setIndex(new THREE.BufferAttribute(part.floor.index, 1));
      const floor = new THREE.Mesh(g, this.ground);
      floor.receiveShadow = true;
      floor.renderOrder = -10;
      floor.name = 'floor';
      this.group.add(floor);
      square.meshes.push(floor);
    }
    let from = 0;
    part.pebbles.count.forEach((n, i) => {
      const matrix = part.pebbles.matrix.subarray(from * 16, (from + n) * 16);
      const shade = part.pebbles.shade.subarray(from, from + n);
      square.pebbles.push(this.props.add(`pebble${'ABC'[i]}`, matrix, shade, n));
      from += n;
    });
  }

  private furnish(map: GameMap): void {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const at = new THREE.Vector3();
    const scale = new THREE.Vector3();
    const rad = Math.PI / 180;
    const moving = map.tracks.flatMap((t) => (t.carts ? (t.dens ?? []) : []));
    map.props.forEach((prop, i) => {
      // Bars in front of running carts move, so the traps draw them.
      if (prop.kind === 'bars' && moving.some((d) => d && Math.hypot(d.x - prop.x, d.z - prop.z) < 0.5))
        return;
      if (prop.kind === 'pickaxeProp') e.set(Math.PI / 2, 0, (prop.tilt?.[1] ?? 0) * rad, 'YXZ');
      else if (prop.tilt) e.set(prop.tilt[0] * rad, prop.tilt[1] * rad, prop.tilt[2] * rad, 'YXZ');
      else e.set(0, (prop.turn ?? 0) * rad, 0, 'YXZ');
      const s = prop.scale ?? 1;
      const st = prop.stretch ?? [1, 1, 1];
      const y = prop.y ?? 0;
      const lift = y < 1.2 ? this.height(prop.x, prop.z) : 0;
      const piece = this.props.put(
        prop.kind === 'pickaxeProp' ? 'pickaxe' : prop.kind,
        m.compose(
          at.set(prop.x, y + lift, prop.z),
          q.setFromEuler(e),
          scale.set(st[0] * s, st[1] * s, st[2] * s),
        ),
      );
      this.pieces.set(i, piece);
      const room = hollowAt(map.realm?.hollows ?? [], prop.x, prop.z);
      const hollow = room && this.hollows.find((h) => h.id === room.id);
      if (hollow) this.within.set(i, hollow);
    });
    for (const l of map.lights)
      if (l.kind === 'lantern')
        this.props.put('lantern', m.makeScale(1.25, 1.25, 1.25).setPosition(l.x, l.y + 0.32, l.z));
  }

  /** What stood here is broken: only its remains lie on the ground. */
  smash({ prop, riders, place, kind, radius }: Brittle): void {
    for (const i of [prop, ...riders]) {
      const piece = this.pieces.get(i);
      if (piece) this.props.hide(piece, true);
    }
    const model = WRECK[kind.stuff];
    if (!model) return;
    const old = this.wrecks.get(prop);
    if (old) old.hidden = undefined;
    else this.wrecks.set(prop, this.wreck(model, place.x, place.z, Math.min(1.3, radius / 0.48), prop));
    this.props.refresh();
  }

  /** Shows one thing of the map, or takes it away. */
  show(prop: number, visible: boolean): void {
    const piece = this.pieces.get(prop);
    if (piece) this.props.hide(piece, !visible);
  }

  /** Pieces on the ground that nobody trips over. */
  wreck(model: string, x: number, z: number, size: number, seed: number): Batch {
    const m = new THREE.Matrix4().makeRotationY(seed * 2.4).scale(new THREE.Vector3(size, size, size));
    m.setPosition(x, this.height(x, z) + 0.004, z);
    return this.props.add(model, new Float32Array(m.elements), new Float32Array([0.92]), 1);
  }

  /** Another game in the same level: everything is where that game left it. */
  restore(list: readonly Brittle[]): void {
    for (const b of list) {
      if (b.broken) {
        this.smash(b);
        continue;
      }
      for (const i of [b.prop, ...b.riders]) {
        const piece = this.pieces.get(i);
        if (piece) this.props.hide(piece, this.within.get(i)?.buried ?? false);
      }
      const wreck = this.wrecks.get(b.prop);
      if (wreck) wreck.hidden = new Uint8Array([1]);
    }
    this.props.refresh();
  }

  private layRails(rail: RailPath): void {
    const rng = new Rng(71, 1);
    const ties = Math.floor(rail.length / 0.62);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const at = new THREE.Vector3();
    const scale = new THREE.Vector3();
    const spot = { x: 0, z: 0, angle: 0 };
    for (let i = 0; i < ties; i++) {
      rail.at(((i + 0.5) / ties) * rail.length, spot);
      e.set(rng.range(-0.02, 0.02), spot.angle + rng.range(-0.05, 0.05), rng.range(-0.02, 0.02));
      at.set(spot.x, this.height(spot.x, spot.z) + 0.012 + rng.range(-0.012, 0.008), spot.z);
      scale.set(rng.range(0.94, 1.06), 1, rng.range(0.9, 1.15));
      this.props.put('sleeper', m.compose(at, q.setFromEuler(e), scale), rng.range(0.82, 1.1));
    }
    const points = rail.points.map((v) => new THREE.Vector3(v.x, this.height(v.x, v.z) + 0.078, v.z));
    const pieces = Math.max(1, Math.round(rail.length / RAIL_PIECE));
    const unit = new THREE.Matrix4();
    for (let i = 0; i < pieces; i++) {
      const from = Math.floor((i / pieces) * (points.length - 1));
      const to = Math.floor(((i + 1) / pieces) * (points.length - 1));
      const part = points.slice(from, to + 1);
      const mesh = new THREE.Mesh(
        mergeStatic(
          [-RAIL_GAUGE, RAIL_GAUGE].map((side) => ({ geometry: railGeometry(part, side), matrix: unit })),
        ),
        this.look.sculpt,
      );
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.name = 'rail';
      this.group.add(mesh);
    }
  }

  /** Frees the memory. The shared materials stay. */
  dispose(): void {
    this.disposed = true;
    this.factory.cancel(this.key);
    this.props.dispose();
    for (const o of this.group.children) if (o instanceof THREE.Mesh) o.geometry.dispose();
  }
}

/** A point every half metre along a way. */
function along(points: readonly Spot[], half: number): (readonly [number, number, number])[] {
  const out: (readonly [number, number, number])[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, az] = points[i];
    const [bx, bz] = points[i + 1];
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) * 2);
    for (let k = 0; k <= n; k++) out.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n, half]);
  }
  return out;
}

function plan(map: GameMap, field: RoomField, rails: readonly RailPoint[]): GroundPlan {
  return {
    walls: field.walls,
    cols: field.cols,
    rows: field.rows,
    cell: FIELD_CELL,
    x0: field.x0,
    z0: field.z0,
    seed: mapSeed(map.id) * 0.37,
    water: (map.realm?.places ?? []).map((p) => [...p.area, p.water] as const),
    rails,
    clearing: field.clearing,
    frozen: isFrozen(map) && !map.ruins,
    molten: isMolten(map) && !map.ruins,
    wild: isWild(map) && !map.ruins,
    hewn: isHewn(map),
    lava: field.lava,
    bog: field.bog,
    pond: field.pond,
    chasm: field.chasm,
    ice: field.ice,
    basins: field.basins.map(({ map: edge, depth, slope }) => ({ map: edge, depth, slope })),
    roads: (map.village?.roads ?? []).flatMap(({ points, half }) => along(points, half)),
    crystals: map.lights
      .filter((l) => l.kind === 'crystal' && !l.hollow)
      .map((l) => [l.x, l.z, l.strength] as const),
  };
}
