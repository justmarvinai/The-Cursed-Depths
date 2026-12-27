import { Rng } from '../../shared/rng.ts';
import type { RoomField } from '../../sim/room/field.ts';
import type { GameMap, Realm } from '../map.ts';
import type { PropPlacement, RoomLight } from '../rooms/types.ts';
import { backed, clearings, DEG, type Ring, Spread, survey } from '../world/furnish.ts';
import type { CellPlan } from '../world/plan.ts';

/**
 * Furnishes the caves of the Frost Caverns: glowing ice, icicles below every ledge, snow in the corners,
 * and people inside the walls. The result is always the same.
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
  const boxes = realm.bosses.map(({ hall }) => [hall[0] - 1, hall[1] - 0.6, hall[2] + 1, hall[3] + 1.4]);
  const clear = (x: number, z: number, r: number): boolean =>
    !rings.some(([cx, cz, cr]) => Math.hypot(cx - x, cz - z) < cr + r) &&
    !boxes.some((b) => x > b[0] && x < b[2] && z > b[1] && z < b[3]);
  const solids: Ring[] = map.props.map((p) => [p.x, p.z, p.kind === 'frostTent' ? 1.7 : 0.7]);
  const alone = (x: number, z: number, r: number): boolean =>
    !solids.some(([sx, sz, sr]) => Math.hypot(sx - x, sz - z) < sr + r);
  const put = (p: PropPlacement, r: number): void => {
    props.push(p);
    solids.push([p.x, p.z, r]);
  };
  const lamps = new Spread();
  const glows = new Spread();
  for (const l of map.lights) (l.kind === 'ice' ? glows : lamps).add(l.x, l.z);
  for (const c of realm.camps) lamps.add(c.x, c.z);
  const tombs = new Spread();
  const fringes = new Spread();
  const goods = new Spread();
  const rocks = new Spread();
  const drifts = new Spread();
  const webs = new Spread();
  const traces = new Spread();
  for (const p of map.props) if (/^frostTomb/.test(p.kind)) tombs.add(p.x, p.z);

  for (const plan of plans) {
    const rng = new Rng(8300 + plan.seed, 21);
    const { style } = plan;
    const { feet, floor, foot } = survey(plan, field, rng);
    const wall = (f: { nx: number; nz: number }): number => Math.atan2(f.nx, f.nz) * DEG;

    // People inside the walls. The camera only sees those who look at it.
    for (const f of feet) {
      if (f.nz < 0.62 || !tombs.free(f.x, f.z, style.tombs ?? 14) || !clear(f.x, f.z, 0.7)) continue;
      const at = foot(f, 0.12);
      if (!alone(at.x, at.z, 0.7)) continue;
      const turn = wall(at) + rng.range(-9, 9);
      const scale = rng.range(0.95, 1.1);
      put({ kind: rng.chance(0.55) ? 'frostTombA' : 'frostTombB', x: at.x, z: at.z, turn, scale }, 0.85);
      props.push({ kind: 'frostPane', x: at.x, z: at.z, turn, scale });
      tombs.add(at.x, at.z);
    }

    // Glowing ice is the light of this world.
    for (const f of feet) {
      if (!glows.free(f.x, f.z, style.crystals) || !clear(f.x, f.z, 0.7)) continue;
      const at = foot(f, 0.34);
      const scale = rng.range(0.75, 1.25);
      if (!alone(at.x, at.z, 0.65 * scale)) continue;
      put({ kind: 'frostCrystals', x: at.x, z: at.z, turn: rng.range(0, 360), scale }, 0.65 * scale);
      lights.push({
        kind: 'ice',
        x: at.x + at.nx * 0.45,
        y: 0.8 + scale * 0.4,
        z: at.z + at.nz * 0.45,
        strength: 0.45 + scale * 0.6,
        shadow: scale > 1.05,
      });
      glows.add(at.x, at.z);
    }

    // Lamps of those who came before us. A few still burn.
    for (const f of feet) {
      if (!lamps.free(f.x, f.z, style.lamps) || f.nz < 0.3 || !clear(f.x, f.z, 0.6)) continue;
      const at = foot(f, 0.24);
      if (!alone(at.x, at.z, 0.5)) continue;
      put({ kind: 'post', x: at.x, z: at.z, scale: 0.92 }, 0.4);
      lights.push({
        kind: 'lantern',
        x: at.x + at.nx * 0.36,
        y: 2.05,
        z: at.z + at.nz * 0.36,
        strength: rng.range(0.75, 0.95),
        shadow: true,
      });
      lamps.add(at.x, at.z);
    }

    // Icicles below the edge of the rock, where a wall faces the camera. Single pillars are too round for them.
    const thick = (x: number, z: number, nx: number, nz: number): boolean =>
      [2.4, 4.2].every((d) => field.wallDistance(x - nx * d, z - nz * d) < -1.6);
    for (const f of feet) {
      if (f.nz < 0.84 || !fringes.free(f.x, f.z, 3.1)) continue;
      const at = foot(f, 0.02);
      if (!clear(at.x, at.z, 0) || !thick(at.x, at.z, at.nx, at.nz)) continue;
      const [y, scale] = [rng.range(1.9, 2.5), rng.range(0.85, 1.15)];
      const turn = wall(at);
      if (backed(field, at.x, at.z, turn, 1.3))
        props.push({ kind: 'frostFringe', x: at.x, y, z: at.z, turn, scale });
      fringes.add(f.x, f.z);
    }

    if (style.webs)
      for (const f of feet) {
        if (f.nz < 0.1 || !webs.free(f.x, f.z, style.webs) || !clear(f.x, f.z, 0.6)) continue;
        const net = rng.chance(0.55);
        const at = foot(f, net ? 0.34 : 0.3);
        if (!alone(at.x, at.z, 0.7)) continue;
        put(
          {
            kind: net ? 'frostNet' : 'frostCocoon',
            x: at.x,
            z: at.z,
            turn: wall(at) + rng.range(-20, 20),
            scale: net ? rng.range(1, 1.35) : rng.range(0.85, 1.05),
          },
          0.8,
        );
        webs.add(at.x, at.z);
      }

    // What the expedition and the miners left behind.
    for (const f of feet) {
      if (f.nz < 0.35 || !goods.free(f.x, f.z, style.goods) || !clear(f.x, f.z, 1)) continue;
      const at = foot(f, 0.62);
      if (!alone(at.x, at.z, 0.7)) continue;
      const [tx, tz] = [at.nz, -at.nx];
      put(
        {
          kind: rng.pick(['crate', 'barrel'] as const),
          x: at.x,
          z: at.z,
          turn: wall(at) + rng.range(-16, 16),
        },
        0.6,
      );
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
      if (!rocks.free(f.x, f.z, style.rocks) || !clear(f.x, f.z, 0.5)) continue;
      const at = foot(f, rng.range(0.15, 0.4));
      const spire = rng.chance(style.spires ? 0.62 : 0.3);
      const scale = spire ? rng.range(0.7, 1.15) : rng.range(0.65, 1.15);
      if (!alone(at.x, at.z, 0.5 * scale)) continue;
      const kind = spire
        ? rng.pick(['frostSpiresA', 'frostSpiresB', 'frostSpiresB'] as const)
        : rng.pick(['frostRockA', 'frostRockB'] as const);
      put({ kind, x: at.x, z: at.z, turn: rng.range(0, 360), scale }, 0.55 * scale);
      rocks.add(at.x, at.z);
    }

    // Snow that the draught has carried into the corners. Nobody can stumble over it.
    for (const f of feet) {
      if (!drifts.free(f.x, f.z, 2.6) || field.iceDistance(f.x, f.z) > -0.4) continue;
      const at = foot(f, rng.range(0.05, 0.3));
      const s = rng.range(0.7, 1.25);
      props.push({
        kind: 'frostDrift',
        x: at.x,
        z: at.z,
        turn: wall(at) + rng.range(-12, 12),
        stretch: [s, s * rng.range(0.7, 1.2), s * rng.range(0.8, 1.1)],
      });
      drifts.add(f.x, f.z);
    }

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
