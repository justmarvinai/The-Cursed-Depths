import { Rng } from '../../shared/rng.ts';
import type { RoomField } from '../../sim/room/field.ts';
import type { GameMap, Realm } from '../map.ts';
import type { PropKind, PropPlacement, RoomLight } from '../rooms/types.ts';
import { clearings, DEG, type Foot, type Ring, Spread, survey } from '../world/furnish.ts';
import type { PlacePlan } from '../world/plan.ts';

/**
 * Furnishes the tomb: cold fires that nobody has lit, coffins and skulls along the walls, people of stone who
 * weep, and what the miners dropped when they ran. Warm light belongs to the candles that the hero lights,
 * and to nothing else. The result is always the same.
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
  // The chamber stays empty: everything that moves there has to be seen.
  const circles = realm.bosses.map(
    ({ hall: [x0, z0, x1, z1] }) => [(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2 + 0.4] as const,
  );
  const clear = (x: number, z: number, r: number): boolean =>
    field.chasmDistance(x, z) < -r - 0.55 &&
    !rings.some(([cx, cz, cr]) => Math.hypot(cx - x, cz - z) < cr + r) &&
    !circles.some(([cx, cz, cr]) => Math.hypot(cx - x, cz - z) < cr);
  const solids: Ring[] = map.props.map((p) => [p.x, p.z, p.kind === 'tombSarcophagus' ? 1.6 : 0.85]);
  /** Is it this wide here, measured from the wall? */
  const roomy = (f: Foot, half: number): boolean =>
    field.wallDistance(f.x + f.nx * half, f.z + f.nz * half) > half * 0.88;
  const alone = (x: number, z: number, r: number): boolean =>
    !solids.some(([sx, sz, sr]) => Math.hypot(sx - x, sz - z) < sr + r);
  /** Room for something next to the wall. In a narrow passage nothing stands across from it, so everybody gets by. */
  const fits = (f: Foot, at: { x: number; z: number }, r: number): boolean =>
    alone(at.x, at.z, roomy(f, 2.7) ? r : r + 1.2);
  const put = (p: PropPlacement, r: number): void => {
    props.push(p);
    solids.push([p.x, p.z, r]);
  };
  const lamps = new Spread();
  const glows = new Spread();
  for (const l of map.lights) lamps.add(l.x, l.z);
  for (const c of realm.camps) lamps.add(c.x, c.z);
  // A candle in the light of a lamp would be worth nothing.
  for (const [x, z] of map.traps?.candles ?? []) lamps.add(x, z);
  const [shards, coffins, mourners, goods, rocks, skulls, cloths, slabs, traces] = Array.from(
    { length: 9 },
    () => new Spread(),
  );

  for (const plan of plans) {
    const rng = new Rng(15_800 + plan.depth, 29);
    const { style } = plan;
    const { feet, floor, foot } = survey(plan, field, rng);
    const wall = (f: { nx: number; nz: number }): number => Math.atan2(f.nx, f.nz) * DEG;
    /** Straight walls want straight things: the closest quarter turn. */
    const square = (f: { nx: number; nz: number }): number => Math.round(wall(f) / 90) * 90;
    const flat = (f: { nx: number; nz: number }): boolean => Math.abs(wall(f) - square(f)) < 9;
    const lit = (kind: 'soul' | 'crystal', at: Foot, off: number, y: number, strength: number) =>
      lights.push({ kind, x: at.x + at.nx * off, y, z: at.z + at.nz * off, strength });

    // Fires without heat. They burned when the miners came, and nobody has put anything on them since.
    for (const f of feet) {
      if (!lamps.free(f.x, f.z, style.lamps * 0.72) || f.nz < -0.4 || !clear(f.x, f.z, 0.5)) continue;
      const at = foot(f, 0.56);
      if (!fits(f, at, 0.6)) continue;
      put({ kind: 'tombBrazier', x: at.x, z: at.z, turn: rng.range(0, 360) }, 0.6);
      lights.push({
        kind: 'soul',
        x: at.x + at.nx * 0.3,
        y: 1.7,
        z: at.z + at.nz * 0.3,
        strength: rng.range(0.95, 1.15),
        shadow: true,
      });
      lamps.add(at.x, at.z);
      glows.add(at.x, at.z);
    }

    // The curse grows out of the walls here, black with a light inside.
    for (const f of feet) {
      if (!shards.free(f.x, f.z, style.crystals) || !glows.free(f.x, f.z, 4.4) || !clear(f.x, f.z, 0.6))
        continue;
      const at = foot(f, 0.34);
      const scale = rng.range(0.85, 1.25);
      if (!fits(f, at, 0.6 * scale)) continue;
      put(
        {
          kind: rng.pick(['tombShardsA', 'tombShardsB'] as const),
          x: at.x,
          z: at.z,
          turn: wall(at) + rng.range(-20, 20),
          scale,
        },
        0.6 * scale,
      );
      lit('crystal', at, 0.5, 0.9 * scale, 0.5 + scale * 0.25);
      shards.add(at.x, at.z);
      glows.add(at.x, at.z);
    }

    // Coffins with their heads to the wall, or along it where it is narrow.
    if (style.coffins)
      for (const f of feet) {
        if (!coffins.free(f.x, f.z, style.coffins) || !flat(f) || !clear(f.x, f.z, 1.2)) continue;
        if (!roomy(f, 3.1)) {
          const along = foot(f, 0.62);
          if (!roomy(f, 1.85) || !fits(f, along, 1.1)) continue;
          put({ kind: 'tombCoffinA', x: along.x, z: along.z, turn: square(f) + 90 + rng.range(-3, 3) }, 1.1);
          coffins.add(along.x, along.z);
          continue;
        }
        const at = foot(f, 1.3);
        if (!alone(at.x, at.z, 1.2) || field.wallDistance(at.x, at.z) < 1.1) continue;
        const kind = rng.chance(0.6) ? 'tombCoffinA' : 'tombCoffinB';
        put({ kind, x: at.x, z: at.z, turn: square(f) + rng.range(-5, 5) }, 1.1);
        coffins.add(at.x, at.z);
        // They rarely come alone.
        const side = rng.sign();
        const next = { x: at.x + at.nz * 1.5 * side, z: at.z - at.nx * 1.5 * side };
        if (
          rng.chance(0.6) &&
          field.wallDistance(next.x, next.z) > 1.1 &&
          clear(next.x, next.z, 1) &&
          alone(next.x, next.z, 0.35)
        )
          put({ kind: 'tombCoffinA', ...next, turn: square(f) + rng.range(-7, 7) }, 1.1);
      }

    if (style.mourners)
      for (const f of feet) {
        if (f.nz < 0.2 || !mourners.free(f.x, f.z, style.mourners) || !clear(f.x, f.z, 0.9)) continue;
        const at = foot(f, 0.78);
        if (!roomy(f, 2.4) || !fits(f, at, 0.8)) continue;
        put({ kind: 'tombMourner', x: at.x, z: at.z, turn: square(f) + rng.range(-8, 8) }, 0.8);
        mourners.add(at.x, at.z);
      }

    // What the miners carried down here and did not carry up again.
    for (const f of feet) {
      if (f.nz < 0.35 || !goods.free(f.x, f.z, style.goods) || !clear(f.x, f.z, 1)) continue;
      const at = foot(f, 0.66);
      if (!roomy(f, 2) || !fits(f, at, 0.7)) continue;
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
      const next = foot({ ...at, x: at.x + at.nz * 1.1, z: at.z - at.nx * 1.1 }, 0.6);
      if (alone(next.x, next.z, 0.42) && clear(next.x, next.z, 0.6))
        put(
          {
            kind: rng.pick(['crate', 'sack', 'ropeCoil'] as const),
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
      const kind: PropKind = rng.pick([
        'tombRubbleA',
        'tombRubbleA',
        'tombRubbleB',
        'tombUrnA',
        'tombUrnA',
        'tombUrnB',
        'tombStump',
      ] as const);
      const scale = rng.range(0.85, 1.15);
      const at = foot(f, kind.startsWith('tombUrn') ? 0.4 : rng.range(0.2, 0.45));
      if (!fits(f, at, 0.5 * scale)) continue;
      put({ kind, x: at.x, z: at.z, turn: rng.range(0, 360), scale }, 0.5 * scale);
      rocks.add(at.x, at.z);
      if (kind === 'tombUrnA' && rng.chance(0.55)) {
        const next = foot({ ...at, x: at.x + at.nz * 0.72, z: at.z - at.nx * 0.72 }, 0.42);
        if (alone(next.x, next.z, 0.2) && clear(next.x, next.z, 0.3))
          put(
            {
              kind: rng.pick(['tombUrnA', 'tombUrnB'] as const),
              x: next.x,
              z: next.z,
              turn: rng.range(0, 360),
              scale: rng.range(0.7, 0.9),
            },
            0.35,
          );
      }
    }

    // Skulls in the walls that look at the camera, and torn cloth.
    for (const f of feet) {
      if (f.nz < 0.9 || !flat(f)) continue;
      const at = foot(f, 0.05);
      if (style.skulls && skulls.free(f.x, f.z, style.skulls) && cloths.free(f.x, f.z, 1.9)) {
        props.push({ kind: 'tombNiche', x: at.x, z: at.z, turn: square(f) });
        skulls.add(f.x, f.z);
      } else if (cloths.free(f.x, f.z, 8.5) && skulls.free(f.x, f.z, 1.9)) {
        props.push({
          kind: 'tombCloth',
          x: at.x,
          z: at.z,
          turn: square(f) + rng.range(-3, 3),
          stretch: [rng.range(0.9, 1.15), rng.range(0.9, 1.1), 1],
        });
        cloths.add(f.x, f.z);
      }
    }

    // Slabs in the floor. Somebody lies under every one of them.
    for (const f of floor) {
      if (!slabs.free(f.x, f.z, 5.4) || field.chasmDistance(f.x, f.z) > -1.1) continue;
      if (field.wallDistance(f.x, f.z) < 1.2) continue;
      props.push({ kind: 'tombSlab', x: f.x, z: f.z, turn: rng.pick([0, 0, 90, 180]) + rng.range(-3, 3) });
      slabs.add(f.x, f.z);
    }

    for (const f of floor) {
      if (!traces.free(f.x, f.z, style.traces) || !clear(f.x, f.z, 0.2) || !alone(f.x, f.z, 0.7)) continue;
      const turn = rng.range(0, 360);
      const kind = rng.pick(['bones', 'bones', 'bones', 'pickaxeProp', 'shovel', 'bucket'] as const);
      if (kind === 'bones') put({ kind, x: f.x, z: f.z, turn }, 0.5);
      else if (kind === 'bucket') put({ kind, x: f.x, y: 0.16, z: f.z, tilt: [0, turn, 84] }, 0.4);
      else if (kind === 'shovel') put({ kind, x: f.x, y: 0.03, z: f.z, tilt: [-14, turn, 8] }, 0.4);
      else put({ kind, x: f.x, y: 0.05, z: f.z, tilt: [0, turn, 0] }, 0.4);
      traces.add(f.x, f.z);
    }
  }
  return { props, lights };
}
