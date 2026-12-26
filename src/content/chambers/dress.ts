import { Rng } from '../../shared/rng.ts';
import type { RoomField } from '../../sim/room/field.ts';
import type { GameMap, Realm } from '../map.ts';
import type { PropPlacement, RoomLight } from '../rooms/types.ts';
import { clearings, DEG, type Ring, Spread, survey } from '../world/furnish.ts';
import { type CellPlan, halfOf } from '../world/plan.ts';

/** Metres between two lights over the lava. */
const GLOW = 6.4;

/**
 * Furnishes the caves of the Lava Chambers: columns of basalt, glowing rock, ash in the corners, and everything that
 * the smelters of old have left behind. The result is always the same.
 */
export function dress(
  map: GameMap,
  realm: Realm,
  plans: readonly CellPlan[],
  field: RoomField,
): { props: PropPlacement[]; lights: RoomLight[] } {
  const props: PropPlacement[] = [];
  const lights: RoomLight[] = [];
  const rings = clearings(map, realm);
  // The hall of a boss is furnished by hand: nothing may be in the way there.
  const boxes = realm.bosses.map(({ hall }) => [hall[0] - 4, hall[1] - 9, hall[2] + 4, hall[3] + 1.4]);
  const clear = (x: number, z: number, r: number): boolean =>
    // Nothing stands so close to the lava that nobody can pass.
    field.lavaDistance(x, z) < -r - 0.5 &&
    !rings.some(([cx, cz, cr]) => Math.hypot(cx - x, cz - z) < cr + r) &&
    !boxes.some((b) => x > b[0] && x < b[2] && z > b[1] && z < b[3]);
  const solids: Ring[] = map.props.map((p) => [p.x, p.z, 0.8]);
  const alone = (x: number, z: number, r: number): boolean =>
    !solids.some(([sx, sz, sr]) => Math.hypot(sx - x, sz - z) < sr + r);
  const put = (p: PropPlacement, r: number): void => {
    props.push(p);
    solids.push([p.x, p.z, r]);
  };
  const lamps = new Spread();
  const glows = new Spread();
  for (const l of map.lights) lamps.add(l.x, l.z);
  for (const c of realm.camps) lamps.add(c.x, c.z);
  const kneelers = new Spread();
  const works = new Spread();
  const goods = new Spread();
  const rocks = new Spread();
  const ash = new Spread();
  const traces = new Spread();
  for (const p of map.props) {
    if (/^lavaStatue|^lavaKneeler/.test(p.kind)) kneelers.add(p.x, p.z);
    if (/^lavaOven|^lavaMould|^lavaAnvil/.test(p.kind)) works.add(p.x, p.z);
  }

  for (const plan of plans) {
    const rng = new Rng(9100 + plan.seed, 21);
    const { style } = plan;
    const { feet, floor, foot } = survey(plan, field, rng);
    const wall = (f: { nx: number; nz: number }): number => Math.atan2(f.nx, f.nz) * DEG;

    // The rivers light their own banks, and the walls above them.
    const half = halfOf(plan);
    for (let z = plan.z - half.d; z < plan.z + half.d; z += 0.9)
      for (let x = plan.x - half.w; x < plan.x + half.w; x += 0.9) {
        const deep = field.lavaDistance(x, z);
        if (deep < 0.3 || field.wallDistance(x, z) < 0.6 || !glows.free(x, z, GLOW)) continue;
        lights.push({
          kind: 'lava',
          x,
          y: 0.9 + Math.min(1, deep * 0.4),
          z,
          strength: 0.75 + Math.min(0.75, deep * 0.3),
        });
        glows.add(x, z);
      }

    // People of ash. They kneel towards the fire.
    if (style.kneelers)
      for (const f of feet) {
        if (f.nz < 0.1 || !kneelers.free(f.x, f.z, style.kneelers) || !clear(f.x, f.z, 0.8)) continue;
        const at = foot(f, 0.75);
        if (!alone(at.x, at.z, 0.6)) continue;
        put(
          {
            kind: 'lavaKneeler',
            x: at.x,
            z: at.z,
            turn: wall(at) + rng.range(-25, 25),
            scale: rng.range(0.94, 1.08),
          },
          0.6,
        );
        kneelers.add(at.x, at.z);
      }

    // Ovens and moulds. The camera only sees those who look at it.
    if (style.works)
      for (const f of feet) {
        if (f.nz < 0.6 || !works.free(f.x, f.z, style.works) || !clear(f.x, f.z, 1.2)) continue;
        const kind = rng.pick(['lavaOven', 'lavaMould', 'lavaAnvil', 'lavaCrucible'] as const);
        const at = foot(f, kind === 'lavaOven' ? 0.55 : 0.85);
        if (!alone(at.x, at.z, 1)) continue;
        const turn = wall(at) + rng.range(-10, 10);
        put({ kind, x: at.x, z: at.z, turn }, kind === 'lavaOven' ? 1.25 : 0.9);
        if (kind === 'lavaOven') {
          lights.push({
            kind: 'fire',
            x: at.x + at.nx * 0.95,
            y: 0.95,
            z: at.z + at.nz * 0.95,
            strength: 0.9,
            shadow: true,
          });
          lamps.add(at.x, at.z);
        }
        works.add(at.x, at.z);
      }

    // Bowls of fire that nobody has fed for a thousand years. They burn all the same.
    for (const f of feet) {
      if (!lamps.free(f.x, f.z, style.lamps) || f.nz < 0.2 || !clear(f.x, f.z, 0.6)) continue;
      const at = foot(f, 0.55);
      if (!alone(at.x, at.z, 0.6)) continue;
      put({ kind: 'lavaBrazier', x: at.x, z: at.z, turn: rng.range(0, 360) }, 0.55);
      lights.push({
        kind: 'fire',
        x: at.x + at.nx * 0.2,
        y: 1.75,
        z: at.z + at.nz * 0.2,
        strength: rng.range(0.85, 1.05),
        shadow: true,
      });
      lamps.add(at.x, at.z);
    }

    // Rock that is still melted on the inside.
    for (const f of feet) {
      if (!glows.free(f.x, f.z, style.crystals) || !clear(f.x, f.z, 0.7)) continue;
      const at = foot(f, 0.34);
      const scale = rng.range(0.75, 1.25);
      if (!alone(at.x, at.z, 0.65 * scale)) continue;
      put({ kind: 'lavaEmber', x: at.x, z: at.z, turn: rng.range(0, 360), scale }, 0.65 * scale);
      lights.push({
        kind: 'lava',
        x: at.x + at.nx * 0.5,
        y: 0.6 + scale * 0.35,
        z: at.z + at.nz * 0.5,
        strength: 0.35 + scale * 0.45,
      });
      glows.add(at.x, at.z);
    }

    // What the expedition and the smelters left behind.
    for (const f of feet) {
      if (f.nz < 0.35 || !goods.free(f.x, f.z, style.goods) || !clear(f.x, f.z, 1)) continue;
      const at = foot(f, 0.62);
      if (!alone(at.x, at.z, 0.7)) continue;
      const [tx, tz] = [at.nz, -at.nx];
      const turn = wall(at) + rng.range(-16, 16);
      const kind = rng.pick(
        style.works ? (['lavaIngots', 'lavaIngots', 'crate'] as const) : (['crate', 'barrel'] as const),
      );
      put({ kind, x: at.x, z: at.z, turn }, 0.6);
      goods.add(at.x, at.z);
      const next = foot({ ...at, x: at.x + tx * 1.1, z: at.z + tz * 1.1 }, 0.6);
      if (alone(next.x, next.z, 0.42) && clear(next.x, next.z, 0.6))
        put(
          {
            kind: rng.pick(['crate', 'sack', 'barrel', 'ropeCoil'] as const),
            x: next.x,
            z: next.z,
            turn: rng.range(0, 360),
            scale: rng.range(0.85, 0.95),
          },
          0.5,
        );
    }

    for (const f of feet) {
      if (!rocks.free(f.x, f.z, style.rocks) || !clear(f.x, f.z, 0.3)) continue;
      const at = foot(f, rng.range(0.1, 0.35));
      const column = rng.chance(style.spires ? 0.8 : 0.5);
      const scale = column ? rng.range(0.75, 1.2) : rng.range(0.65, 1.15);
      if (!alone(at.x, at.z, 0.5 * scale)) continue;
      const kind = column
        ? rng.pick(['lavaColumnsA', 'lavaColumnsB', 'lavaColumnsC'] as const)
        : rng.pick(['lavaRockA', 'lavaRockB'] as const);
      put({ kind, x: at.x, z: at.z, turn: rng.range(0, 360), scale }, 0.55 * scale);
      rocks.add(at.x, at.z);
    }

    // Ash that has settled in the corners. Nobody can stumble over it.
    for (const f of feet) {
      if (!ash.free(f.x, f.z, 3) || field.lavaDistance(f.x, f.z) > -1) continue;
      const at = foot(f, rng.range(0.05, 0.3));
      const s = rng.range(0.7, 1.2);
      props.push({
        kind: 'lavaAsh',
        x: at.x,
        z: at.z,
        turn: wall(at) + rng.range(-12, 12),
        stretch: [s, s * rng.range(0.6, 1.1), s * rng.range(0.8, 1.1)],
      });
      ash.add(f.x, f.z);
    }

    for (const f of floor) {
      if (!traces.free(f.x, f.z, style.traces) || !clear(f.x, f.z, 0.2) || !alone(f.x, f.z, 0.7)) continue;
      const turn = rng.range(0, 360);
      const kind = rng.pick(['bones', 'lavaRibs', 'pickaxeProp', 'shovel', 'bucket'] as const);
      if (kind === 'bones' || kind === 'lavaRibs') put({ kind, x: f.x, z: f.z, turn }, 0.5);
      else if (kind === 'bucket') put({ kind, x: f.x, y: 0.16, z: f.z, tilt: [0, turn, 84] }, 0.4);
      else if (kind === 'shovel') put({ kind, x: f.x, y: 0.03, z: f.z, tilt: [-14, turn, 8] }, 0.4);
      else put({ kind, x: f.x, y: 0.05, z: f.z, tilt: [0, turn, 0] }, 0.4);
      traces.add(f.x, f.z);
    }
  }
  return { props, lights };
}
