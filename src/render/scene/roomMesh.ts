import * as THREE from 'three';
import { RAIL_HUB, type RoomTemplate } from '../../content/rooms.ts';
import { clamp, smoothstep } from '../../shared/math.ts';
import { fbm } from '../../shared/noise.ts';
import { RailPath, type RailPoint } from '../../shared/rail.ts';
import { Rng } from '../../shared/rng.ts';
import { FIELD_CELL, HALF_D, HALF_W, type RoomField } from '../../sim/room/field.ts';
import { createFloorMaterial, createRockMaterial } from '../materials/floorMaterial.ts';
import type { TextureLab } from '../materials/textureLab.ts';
import { FLOOR_GLSL, GRAVEL_GLSL, ROCK_GLSL } from '../materials/worldTextures.ts';
import type { ModelLibrary } from '../models/library.ts';
import { castSimpleShadow } from '../models/shadowRange.ts';
import type { RockRequest, RockResult } from './rockMesher.ts';
import { mergeStatic, railGeometry, type StaticPiece } from './staticMesh.ts';

const RAIL_GAUGE = 0.42;

/** The ground is slightly uneven. Everything that stands on it asks for the height here. */
export const groundHeight = (x: number, z: number): number => fbm(x * 0.35, 2.5, z * 0.35, 2) * 0.09;

/** The walls take the longest, so they are built in the background while textures are drawn. */
export function startRock(field: RoomField): Promise<RockResult> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./rock.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<RockResult>) => {
      worker.terminate();
      resolve(e.data);
    };
    worker.onerror = (e) => reject(new Error(e.message || 'The rock builder failed'));
    const request: RockRequest = {
      walls: field.walls,
      cols: field.cols,
      rows: field.rows,
      cell: FIELD_CELL,
      halfWidth: HALF_W,
      halfDepth: HALF_D,
    };
    worker.postMessage(request);
  });
}

/** Materials that all rooms share. Only the map of gravel, water and curse changes with the room. */
export interface RoomLook {
  sculpt: THREE.Material;
  floor: THREE.Material;
  rock: THREE.Material;
  zones: THREE.IUniform<THREE.Texture | null>;
}

export function createRoomLook(
  lab: TextureLab,
  sculpt: THREE.Material,
  time: THREE.IUniform<number>,
  textureSize: number,
): RoomLook {
  const zones: RoomLook['zones'] = { value: null };
  const slabs = lab.surface(textureSize, FLOOR_GLSL, 0.03);
  const gravel = lab.surface(textureSize, GRAVEL_GLSL, 0.028);
  return {
    sculpt,
    floor: createFloorMaterial(slabs, gravel, zones, new THREE.Vector2(16, 10.5), time),
    rock: createRockMaterial(lab.surface(textureSize, ROCK_GLSL, 0.045)),
    zones,
  };
}

export interface BuiltRoom {
  group: THREE.Group;
  zones: THREE.Texture;
}

/** Frees the memory of a room. The shared materials stay. */
export function disposeRoom(room: BuiltRoom): void {
  room.zones.dispose();
  for (const o of room.group.children) if (o instanceof THREE.Mesh) o.geometry.dispose();
}

/** Lets the game draw a picture between two pieces of work. */
const breathe = (): Promise<void> => new Promise((done) => setTimeout(done, 0));

export async function buildRoom(
  template: RoomTemplate,
  field: RoomField,
  library: ModelLibrary,
  look: RoomLook,
): Promise<BuiltRoom> {
  const group = new THREE.Group();
  const pending = startRock(field);
  const rail = template.rails ? new RailPath(template.rails) : null;
  const railPoints = rail?.points ?? [];
  const zones = zoneTexture(template, field, railPoints);

  await breathe();

  // ---- Floor
  const floorGeometry = new THREE.PlaneGeometry(32, 21, 96, 63).rotateX(-Math.PI / 2);
  const p = floorGeometry.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setY(i, groundHeight(p.getX(i), p.getZ(i)));
  const floor = new THREE.Mesh(floorGeometry, look.floor);
  floor.receiveShadow = true;
  floor.renderOrder = -10;
  floor.name = 'floor';
  group.add(floor);

  // ---- Everything that stands or lies in the room
  const pieces: StaticPiece[] = [];
  /** Flat things: they receive shadows but casting them would only cost time. */
  const clutter: StaticPiece[] = [];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const rad = Math.PI / 180;
  const put = (
    model: string,
    at: THREE.Vector3,
    scale: THREE.Vector3,
    detailScale: number,
    shade = 1,
    flat = false,
  ): void => {
    (flat ? clutter : pieces).push({
      geometry: library.get(model).geometry,
      matrix: m.compose(at, q, scale).clone(),
      detailScale,
      shade,
    });
  };
  for (const prop of template.props) {
    // Bars in front of running carts move, so the traps draw them.
    if (prop.kind === 'bars' && template.traps?.carts) continue;
    if (prop.tilt) e.set(prop.tilt[0] * rad, prop.tilt[1] * rad, prop.tilt[2] * rad, 'YXZ');
    else e.set(0, (prop.turn ?? 0) * rad, 0);
    if (prop.kind === 'pickaxeProp') e.set(Math.PI / 2, 0, (prop.tilt?.[1] ?? 0) * rad, 'YXZ');
    q.setFromEuler(e);
    const s = prop.scale ?? 1;
    const st = prop.stretch ?? [1, 1, 1];
    const y = prop.y ?? 0;
    const lift = y < 1.2 ? groundHeight(prop.x, prop.z) : 0;
    put(
      prop.kind === 'pickaxeProp' ? 'pickaxe' : prop.kind,
      new THREE.Vector3(prop.x, y + lift, prop.z),
      new THREE.Vector3(st[0] * s, st[1] * s, st[2] * s),
      s,
    );
  }
  for (const l of template.lights) {
    if (l.kind !== 'lantern') continue;
    q.identity();
    put('lantern', new THREE.Vector3(l.x, l.y + 0.32, l.z), new THREE.Vector3(1.25, 1.25, 1.25), 1);
  }

  // ---- Rails on wooden ties
  if (rail) {
    const rng = new Rng(71, 1);
    const ties = Math.floor(rail.length / 0.62);
    const at = new THREE.Vector3();
    const spot = { x: 0, z: 0, angle: 0 };
    for (let i = 0; i < ties; i++) {
      rail.at(((i + 0.5) / ties) * rail.length, spot);
      at.set(spot.x, 0, spot.z);
      e.set(rng.range(-0.02, 0.02), spot.angle + rng.range(-0.05, 0.05), rng.range(-0.02, 0.02));
      q.setFromEuler(e);
      at.y = groundHeight(at.x, at.z) + 0.012 + rng.range(-0.012, 0.008);
      put(
        'sleeper',
        at,
        new THREE.Vector3(rng.range(0.94, 1.06), 1, rng.range(0.9, 1.15)),
        1,
        rng.range(0.82, 1.1),
        true,
      );
    }
    for (const side of [-RAIL_GAUGE, RAIL_GAUGE])
      pieces.push({
        geometry: railGeometry(
          railPoints.map((v) => new THREE.Vector3(v.x, groundHeight(v.x, v.z) + 0.078, v.z)),
          side,
        ),
        matrix: new THREE.Matrix4(),
      });
  }

  await breathe();

  // ---- Loose stones, thick along the walls and thin in the open
  const rng = new Rng(88 + roomSeed(template.id), 2);
  for (let i = 0; i < 1500; i++) {
    const x = rng.range(-14, 14);
    const z = rng.range(-9, 8.4);
    const d = field.wallDistance(x, z);
    if (d < -0.05) continue;
    const chance = d < 0.5 ? 0.95 : d < 1.2 ? 0.4 : 0.075;
    if (!rng.chance(chance)) continue;
    const size =
      (d < 0.7 ? rng.range(0.5, 2.6) : rng.range(0.3, 1.0)) * (rng.chance(0.06) && d < 0.8 ? 1.7 : 1);
    e.set(rng.range(0, 6), rng.range(0, 6), rng.range(0, 6));
    q.setFromEuler(e);
    put(
      `pebble${'ABC'[rng.int(0, 2)]}`,
      new THREE.Vector3(x, groundHeight(x, z) + 0.012 * size, z),
      new THREE.Vector3(size, size * rng.range(0.7, 1), size),
      size,
      rng.range(0.8, 1.15),
      true,
    );
  }
  await breathe();
  const props = new THREE.Mesh(mergeStatic(pieces), look.sculpt);
  props.castShadow = props.receiveShadow = true;
  castSimpleShadow(props);
  props.name = 'props';
  await breathe();
  const ground = new THREE.Mesh(mergeStatic(clutter), look.sculpt);
  ground.receiveShadow = true;
  ground.name = 'clutter';
  group.add(props, ground);

  // ---- Rock
  const r = await pending;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(r.position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(r.normal, 3));
  g.setAttribute('aData', new THREE.BufferAttribute(r.data, 4));
  g.setIndex(new THREE.BufferAttribute(r.index, 1));
  const rock = new THREE.Mesh(g, look.rock);
  rock.castShadow = rock.receiveShadow = true;
  rock.name = 'rock';
  group.add(rock);
  return { group, zones };
}

/** Every room gets its own puddles and stones. The first one keeps those it was approved with. */
const roomSeed = (id: string): number =>
  id === RAIL_HUB.id ? 0 : [...id].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 997, 7);

/** Red: distance to walls. Green: gravel. Blue: water. Alpha: strength of the curse. */
function zoneTexture(
  template: RoomTemplate,
  field: RoomField,
  rail: readonly RailPoint[],
): THREE.DataTexture {
  const w = 256;
  const h = 168;
  const data = new Uint8Array(w * h * 4);
  const seed = roomSeed(template.id) * 0.37;
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const x = ((i + 0.5) / w) * 32 - 16;
      const z = ((j + 0.5) / h) * 21 - 10.5;
      const d = field.wallDistance(x, z);
      let toRail = 9;
      for (const v of rail) toRail = Math.min(toRail, Math.hypot(v.x - x, v.z - z));
      const n = fbm(x * 0.5 + seed, 11, z * 0.5, 4);
      const gravel = Math.max(
        smoothstep(1.75, 0.5, toRail + n * 1.1),
        smoothstep(1.1, 0.1, d + n * 1.3) * 0.9,
        smoothstep(0.12, 0.42, n) * 0.85,
      );
      const puddle =
        smoothstep(0.16, 0.36, fbm(x * 0.36 + 40 + seed, 5, z * 0.36 + 9, 3)) *
        smoothstep(0.9, 1.7, d) *
        smoothstep(1.1, 1.9, toRail);
      let curse = 0;
      for (const l of template.lights)
        if (l.kind === 'crystal') {
          const reach = 1.1 + l.strength * 1.7;
          curse = Math.max(curse, smoothstep(reach, 0.3, Math.hypot(l.x - x, l.z - z) + n * 0.9));
        }
      const v = (j * w + i) * 4;
      data[v] = clamp(d / 2, 0, 1) * 255;
      data[v + 1] = clamp(gravel, 0, 1) * 255;
      data[v + 2] = clamp(puddle, 0, 1) * 255;
      data[v + 3] = clamp(curse, 0, 1) * 255;
    }
  const t = new THREE.DataTexture(data, w, h);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
