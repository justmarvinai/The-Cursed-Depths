import { Rng } from '../../shared/rng.ts';
import type { RoomField } from '../../sim/room/field.ts';
import type { GameMap, Realm } from '../map.ts';
import { support } from '../rooms/parts.ts';
import type { PropPlacement, RoomLight } from '../rooms/types.ts';
import type { PlacePlan } from '../world/plan.ts';
import { PLACE_HALF } from '../world/plan.ts';

type Ring = readonly [number, number, number];

/** A point at the foot of a wall. The normal points away from the rock. */
interface Foot {
  x: number;
  z: number;
  nx: number;
  nz: number;
}

const STEP = 0.7;
const DEG = 180 / Math.PI;

/** Everything that needs free ground around it. */
function clearings(map: GameMap, realm: Realm): Ring[] {
  const out: Ring[] = [[map.start[0], map.start[1], 2.5]];
  for (const c of realm.camps) out.push([c.x, c.z, 3.4]);
  for (const c of realm.chests) out.push([c.x, c.z, 1.7]);
  for (const k of realm.keepsakes) out.push([k.x, k.z, 1.5]);
  for (const t of realm.traders) out.push([t.x, t.z + 0.6, 3.1]);
  for (const c of realm.cracks) out.push([c.x, c.z, 3]);
  for (const g of realm.gates) {
    out.push([g.x, g.z, 3.2]);
    if (g.lever) out.push([g.lever[0], g.lever[1], 1.8]);
  }
  for (const a of realm.ambushes) {
    out.push([a.x, a.z, 5.4]);
    for (const [x, z] of a.bars) out.push([x, z, 3]);
  }
  for (const b of realm.bosses) for (const [x, z] of b.bars) out.push([x, z, 2.6]);
  for (const [x, z] of map.traps?.spikes ?? []) out.push([x, z, 2]);
  for (const [x, z] of map.traps?.kegs ?? []) out.push([x, z, 1.3]);
  for (const t of map.tracks)
    for (let i = 0; i < t.points.length - 1; i++) {
      const [ax, az] = t.points[i];
      const [bx, bz] = t.points[i + 1];
      const n = Math.ceil(Math.hypot(bx - ax, bz - az));
      for (let k = 0; k <= n; k++) out.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n, 1.35]);
    }
  out.push([realm.exit[0], realm.exit[1], 3]);
  return out;
}

/** Everything of one kind keeps its distance from its own kind. */
class Spread {
  private readonly taken: (readonly [number, number])[] = [];

  add(x: number, z: number): void {
    this.taken.push([x, z]);
  }

  free(x: number, z: number, gap: number): boolean {
    return !this.taken.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < gap);
  }
}

/**
 * Furnishes the caves between the handmade spots: timber, lamps, stacks of goods, rocks, crystals
 * and what the workers left behind. The result is always the same, so everybody explores the same mine.
 */
export function dress(
  map: GameMap,
  realm: Realm,
  plans: readonly PlacePlan[],
  field: RoomField,
): { props: PropPlacement[]; lights: RoomLight[] } {
  const props: PropPlacement[] = [];
  const lights: RoomLight[] = [];
  const rings = clearings(map, realm);
  const boxes = plans.flatMap((p) =>
    (p.stamps ?? []).map((s) => [p.x + s.x - 12, p.z + s.z - 6.6, p.x + s.x + 12, p.z + s.z + 6.6]),
  );
  // The hall of a boss is furnished by hand: nothing may be in the way there.
  for (const { hall } of realm.bosses) boxes.push([hall[0] - 2, hall[1] - 1.4, hall[2] + 2, hall[3] + 1.6]);
  const clear = (x: number, z: number, r: number): boolean =>
    !rings.some(([cx, cz, cr]) => Math.hypot(cx - x, cz - z) < cr + r) &&
    !boxes.some((b) => x > b[0] && x < b[2] && z > b[1] && z < b[3]);
  const solids: Ring[] = map.props.map((p) => [p.x, p.z, 0.6]);
  const alone = (x: number, z: number, r: number): boolean =>
    !solids.some(([sx, sz, sr]) => Math.hypot(sx - x, sz - z) < sr + r);
  const put = (p: PropPlacement, r: number): void => {
    props.push(p);
    solids.push([p.x, p.z, r]);
  };
  const lamps = new Spread();
  const glows = new Spread();
  for (const l of map.lights) (l.kind === 'crystal' ? glows : lamps).add(l.x, l.z);
  for (const c of realm.camps) lamps.add(c.x, c.z);
  const goods = new Spread();
  const rocks = new Spread();
  const traces = new Spread();
  const veins = new Spread();
  const frames = new Spread();
  const n = { x: 0, z: 0 };

  for (const plan of plans) {
    const rng = new Rng(4200 + plan.depth, 21);
    const { style } = plan;
    const feet: Foot[] = [];
    const floor: Foot[] = [];
    for (let z = plan.z - PLACE_HALF.d; z < plan.z + PLACE_HALF.d; z += STEP)
      for (let x = plan.x - PLACE_HALF.w; x < plan.x + PLACE_HALF.w; x += STEP) {
        const px = x + rng.range(-0.3, 0.3);
        const pz = z + rng.range(-0.3, 0.3);
        const d = field.wallDistance(px, pz);
        if (d > 0.25 && d < 0.75) {
          field.away(px, pz, n);
          feet.push({ x: px, z: pz, nx: n.x, nz: n.z });
        } else if (d >= 0.9 && d < 2.8) {
          field.away(px, pz, n);
          floor.push({ x: px, z: pz, nx: n.x, nz: n.z });
        }
      }
    rng.shuffle(feet);
    rng.shuffle(floor);

    /** The spot at exactly this distance from the rock. */
    const foot = (f: Foot, far: number): Foot => {
      const at = { ...f };
      for (let i = 0; i < 5; i++) {
        const off = far - field.wallDistance(at.x, at.z);
        at.x += at.nx * off * 0.8;
        at.z += at.nz * off * 0.8;
      }
      return at;
    };

    // Timber frames with lamps where the wall faces the camera, single posts elsewhere.
    for (const pass of [0, 1])
      for (const f of feet) {
        if (!lamps.free(f.x, f.z, style.lamps) || !clear(f.x, f.z, 0.6)) continue;
        if (pass === 0) {
          if (f.nz < 0.86 || !frames.free(f.x, f.z, 6)) continue;
          const width = rng.range(3.5, 4.3);
          const [a, b] = [-1, 1].map((side) =>
            foot({ ...f, x: f.x + (side * width) / 2, z: f.z - (side * f.nx * width) / 2 / f.nz }, 0.16),
          );
          const span = Math.hypot(b.x - a.x, b.z - a.z);
          const mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
          if (span < 3.2 || span > 4.8 || Math.abs(a.z - b.z) > 1.3) continue;
          const back = field.wallDistance(mid.x, mid.z);
          if (back < -0.5 || back > 0.9 || !clear(mid.x, mid.z, 2) || !alone(a.x, a.z, 0.5)) continue;
          if (!alone(b.x, b.z, 0.5)) continue;
          const turn = -Math.atan2(b.z - a.z, b.x - a.x) * DEG;
          for (const p of support(mid.x, mid.z, span, turn)) props.push(p);
          solids.push([a.x, a.z, 0.4], [b.x, b.z, 0.4]);
          if (rng.chance(0.6))
            props.push({ kind: 'brace', x: a.x + 0.55, y: 2.4, z: a.z + 0.06, turn: turn + 180 });
          const lit = rng.chance(0.5) ? a : b;
          lights.push({
            kind: 'lantern',
            x: lit.x + f.nx * 0.35,
            y: 2.22,
            z: lit.z + 0.36,
            strength: rng.range(0.82, 1),
            shadow: true,
          });
          lamps.add(lit.x, lit.z);
          frames.add(mid.x, mid.z);
        } else {
          const at = foot(f, 0.2);
          if (!alone(at.x, at.z, 0.5)) continue;
          put({ kind: 'post', x: at.x, z: at.z, scale: 0.92 }, 0.4);
          lights.push({
            kind: 'lantern',
            x: at.x + at.nx * 0.36,
            y: 2.05,
            z: at.z + at.nz * 0.36,
            strength: rng.range(0.75, 0.9),
            shadow: true,
          });
          lamps.add(at.x, at.z);
        }
      }

    // More timber without lamps, so long walls look worked on.
    for (const f of feet) {
      if (f.nz < 0.9 || !frames.free(f.x, f.z, 7.5) || !clear(f.x, f.z, 2)) continue;
      const a = foot({ ...f, x: f.x - 1.9 }, 0.16);
      const b = foot({ ...f, x: f.x + 1.9 }, 0.16);
      if (Math.abs(a.z - b.z) > 1 || Math.abs(b.x - a.x - 3.8) > 0.8) continue;
      if (!alone(a.x, a.z, 0.5) || !alone(b.x, b.z, 0.5)) continue;
      const turn = -Math.atan2(b.z - a.z, b.x - a.x) * DEG;
      for (const p of support((a.x + b.x) / 2, (a.z + b.z) / 2, Math.hypot(b.x - a.x, b.z - a.z), turn))
        props.push(p);
      solids.push([a.x, a.z, 0.4], [b.x, b.z, 0.4]);
      frames.add(f.x, f.z);
    }

    // The curse breaks through the walls.
    for (const f of feet) {
      if (!glows.free(f.x, f.z, style.crystals) || !clear(f.x, f.z, 0.7)) continue;
      const at = foot(f, 0.32);
      const scale = rng.range(0.7, 1.2);
      if (!alone(at.x, at.z, 0.7 * scale)) continue;
      put({ kind: 'crystals', x: at.x, z: at.z, turn: rng.range(0, 360), scale }, 0.65 * scale);
      lights.push({
        kind: 'crystal',
        x: at.x + at.nx * 0.45,
        y: 0.75 + scale * 0.4,
        z: at.z + at.nz * 0.45,
        strength: 0.3 + scale * 0.7,
      });
      glows.add(at.x, at.z);
    }

    for (const f of feet) {
      if (f.nz < 0.8 || !veins.free(f.x, f.z, 13) || !clear(f.x, f.z, 0.3)) continue;
      const at = foot(f, -0.1);
      if (!alone(at.x, at.z, 1)) continue;
      const turn = Math.atan2(at.nx, at.nz) * DEG;
      put({ kind: 'oreVein', x: at.x, y: rng.range(1.1, 1.4), z: at.z, turn }, 0.7);
      veins.add(at.x, at.z);
    }

    // Goods, always in small groups that lean on each other.
    for (const f of feet) {
      if (f.nz < 0.35 || !goods.free(f.x, f.z, style.goods) || !clear(f.x, f.z, 1)) continue;
      const at = foot(f, 0.62);
      const [tx, tz] = [at.nz, -at.nx];
      if (!alone(at.x, at.z, 0.6)) continue;
      const wall = Math.atan2(at.nx, at.nz) * DEG;
      const wood = rng.chance(0.5);
      put({ kind: wood ? 'crate' : 'barrel', x: at.x, z: at.z, turn: wall + rng.range(-14, 14) }, 0.6);
      goods.add(at.x, at.z);
      const second = foot({ ...at, x: at.x + tx * 1.12, z: at.z + tz * 1.12 }, 0.58);
      if (alone(second.x, second.z, 0.42) && clear(second.x, second.z, 0.6)) {
        const kind = rng.pick(['crate', 'barrel', 'sack'] as const);
        put(
          { kind, x: second.x, z: second.z, turn: wall + rng.range(-25, 25), scale: rng.range(0.85, 0.95) },
          0.55,
        );
        if (wood && kind === 'crate' && rng.chance(0.6))
          props.push({
            kind: 'crate',
            x: (at.x + second.x) / 2,
            y: 0.97,
            z: (at.z + second.z) / 2,
            turn: wall + rng.range(20, 50),
            scale: 0.8,
          });
      }
      const third = foot({ ...at, x: at.x - tx * 1.05, z: at.z - tz * 1.05 }, 0.7);
      if (alone(third.x, third.z, 0.35) && clear(third.x, third.z, 0.5))
        put(
          {
            kind: rng.pick(['sack', 'bucket', 'ropeCoil', 'sack'] as const),
            x: third.x,
            z: third.z,
            turn: rng.range(0, 360),
          },
          0.4,
        );
    }

    for (const f of feet) {
      if (!rocks.free(f.x, f.z, style.rocks) || !clear(f.x, f.z, 0.5)) continue;
      const at = foot(f, rng.range(0.1, 0.35));
      const scale = rng.range(0.65, 1.15);
      if (!alone(at.x, at.z, 0.5 * scale)) continue;
      const kind = rng.pick(['rockA', 'rockB', 'rockC'] as const);
      put({ kind, x: at.x, z: at.z, turn: rng.range(0, 360), scale }, 0.55 * scale);
      rocks.add(at.x, at.z);
    }

    // The missing workers.
    for (const f of floor) {
      if (!traces.free(f.x, f.z, style.traces) || !clear(f.x, f.z, 0.2) || !alone(f.x, f.z, 0.7)) continue;
      const turn = rng.range(0, 360);
      const kind = rng.pick(['bones', 'bones', 'pickaxeProp', 'shovel', 'bucket'] as const);
      if (kind === 'bones') put({ kind, x: f.x, z: f.z, turn }, 0.5);
      else if (kind === 'bucket') put({ kind, x: f.x, y: 0.16, z: f.z, tilt: [0, turn, 84] }, 0.4);
      else if (kind === 'shovel') put({ kind, x: f.x, y: 0.03, z: f.z, tilt: [-14, turn, 8] }, 0.4);
      else put({ kind, x: f.x, y: 0.05, z: f.z, tilt: [0, turn, 0] }, 0.4);
      traces.add(f.x, f.z);
    }
  }
  return { props, lights };
}
