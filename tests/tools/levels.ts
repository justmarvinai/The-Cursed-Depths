import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { openLevel } from '../../src/sim/realm/layers.ts';
import type { RoomField } from '../../src/sim/room/field.ts';

/**
 * Digs levels, counts what is in them and draws them as one picture.
 * node tests/tools/levels.ts [layer] [levels] [seeds] [picture.png]
 */
const layer = Number(process.argv[2] ?? 1);
const numbers = (text: string): number[] => text.split(',').map(Number);
const levels = numbers(process.argv[3] ?? '1,2,3,4,5,6,7,8,9,10');
const seeds = numbers(process.argv[4] ?? '7');
const out = process.argv[5];

/** Metres for each pixel. */
const STEP = 0.4;
type Color = readonly [number, number, number];
interface Tile {
  w: number;
  h: number;
  px: Uint8Array;
}

function ground(field: RoomField, x: number, z: number): Color {
  if (field.wallDistance(x, z) <= 0) return [34, 32, 40];
  if (field.distance(x, z) <= 0) return [120, 110, 96];
  if (field.lavaDistance(x, z) > 0) return [230, 90, 20];
  if (field.chasmDistance(x, z) > 0) return [70, 20, 140];
  if (field.bogDistance(x, z) > 0) return [80, 130, 30];
  if (field.pondDistance(x, z) > 0) return [50, 120, 180];
  if (field.iceDistance(x, z) > 0) return [130, 190, 230];
  return [88, 84, 92];
}

function draw({ map, field, realm }: ReturnType<typeof openLevel>): Tile {
  const w = Math.ceil(map.bounds[2] / STEP);
  const h = Math.ceil(map.bounds[3] / STEP);
  const px = new Uint8Array(w * h * 3);
  const put = (x: number, z: number, c: Color): void => {
    const i = (Math.round(z / STEP) * w + Math.round(x / STEP)) * 3;
    if (i >= 0 && i < px.length) px.set(c, i);
  };
  const dot = (x: number, z: number, radius: number, c: Color, ring = false): void => {
    for (let a = -radius; a <= radius; a += STEP)
      for (let b = -radius; b <= radius; b += STEP) {
        const d = Math.hypot(a, b);
        if (d <= radius && (!ring || d > radius - 0.7)) put(x + a, z + b, c);
      }
  };
  for (let row = 0; row < h; row++)
    for (let col = 0; col < w; col++) put(col * STEP, row * STEP, ground(field, col * STEP, row * STEP));
  for (const { points } of map.tracks)
    for (let i = 0; i < points.length - 1; i++)
      for (let t = 0; t <= 1; t += 0.02)
        put(
          points[i][0] + (points[i + 1][0] - points[i][0]) * t,
          points[i][1] + (points[i + 1][1] - points[i][1]) * t,
          [200, 200, 210],
        );
  for (const p of realm.packs)
    dot(p.x, p.z, p.radius, p.champion ? [255, 60, 200] : p.guard ? [255, 140, 40] : [200, 40, 40], true);
  for (const a of realm.ambushes) dot(a.x, a.z, a.radius, [160, 90, 255], true);
  for (const c of realm.cracks) dot(c.x, c.z, 1.2, [255, 255, 255], true);
  for (const c of realm.chests) dot(c.x, c.z, c.rich ? 1.4 : 1, [255, 215, 60]);
  for (const c of realm.camps) dot(c.x, c.z, 1.6, [255, 120, 20]);
  for (const t of realm.traders) dot(t.x, t.z, 1.6, [90, 160, 255]);
  for (const k of realm.keepsakes) dot(k.x, k.z, 1.4, [90, 255, 120]);
  if (realm.door) dot(realm.door.x, realm.door.z, 2, [60, 255, 255]);
  if (realm.back) dot(realm.back.x, realm.back.z, 1.6, [30, 140, 140]);
  dot(map.start[0], map.start[1], 1, [255, 255, 255]);
  return { w, h, px };
}

const crcs = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function chunk(name: string, data: Buffer): Buffer {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(name, 4);
  let c = 0xffffffff;
  for (const v of Buffer.concat([head.subarray(4), data])) c = crcs[(c ^ v) & 255] ^ (c >>> 8);
  const tail = Buffer.alloc(4);
  tail.writeUInt32BE((c ^ 0xffffffff) >>> 0, 0);
  return Buffer.concat([head, data, tail]);
}

/** Up to three maps next to each other, then the next row. */
function sheet(tiles: readonly Tile[]): Buffer {
  const cols = Math.min(3, tiles.length);
  const wide = Math.max(...tiles.map((t) => t.w)) + 4;
  const high = Math.max(...tiles.map((t) => t.h)) + 4;
  const w = wide * cols;
  const h = high * Math.ceil(tiles.length / cols);
  const raw = Buffer.alloc((w * 3 + 1) * h);
  tiles.forEach((t, i) => {
    const left = (i % cols) * wide;
    const top = Math.floor(i / cols) * high;
    for (let y = 0; y < t.h; y++)
      raw.set(t.px.subarray(y * t.w * 3, (y + 1) * t.w * 3), (top + y) * (w * 3 + 1) + 1 + left * 3);
  });
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head.set([8, 2], 8);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', head),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const tiles: Tile[] = [];
for (const seed of seeds)
  for (const level of levels) {
    const t = performance.now();
    const dug = openLevel(seed, layer, level);
    const { map, realm } = dug;
    const strong = realm.packs.filter((p) => p.guard || p.champion).length;
    console.log(
      `seed ${seed}  ${`${layer}.${level}`.padEnd(5)} ${realm.places[0].id.padEnd(17)} ${(performance.now() - t).toFixed(0).padStart(4)} ms  ${map.bounds[2]} x ${map.bounds[3]} m  packs ${realm.packs.length}, ${strong} strong  sleepers ${realm.sleepers.length}  chests ${realm.chests.length}  fires ${realm.camps.length}  traders ${realm.traders.length}  props ${map.props.length}  lights ${map.lights.length}`,
    );
    if (out) tiles.push(draw(dug));
  }
if (out) writeFileSync(out, sheet(tiles));
