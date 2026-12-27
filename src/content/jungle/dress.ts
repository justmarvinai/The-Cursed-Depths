import { Rng } from '../../shared/rng.ts';
import type { RoomField } from '../../sim/room/field.ts';
import type { GameMap, Realm } from '../map.ts';
import type { PropKind, PropPlacement, RoomLight } from '../rooms/types.ts';
import { backed, clearings, DEG, type Foot, type Ring, Spread, survey } from '../world/furnish.ts';
import { type CellPlan, halfOf } from '../world/plan.ts';

/** Metres between two lights in the ponds. */
const GLOW = 4.6;
/** What grows wherever there is a hand of earth. Nobody can stumble over it. */
const LEAVES: readonly PropKind[] = [
  'jungleFernA',
  'jungleFernA',
  'jungleFernB',
  'jungleFernB',
  'jungleLeaf',
];

/**
 * Lets the jungle grow: ferns at the foot of every wall, roots out of the rock, caps and blossoms that glow, and
 * the few things of the expedition that are not overgrown yet. The result is always the same.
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
  // The clearing of a boss stays empty: everything that moves there has to be seen.
  const circles = realm.bosses.map(({ x, z, hall }) => [x, z, (hall[2] - hall[0]) / 2 - 0.5] as const);
  const wet = (x: number, z: number): number => Math.max(field.bogDistance(x, z), field.pondDistance(x, z));
  const clear = (x: number, z: number, r: number): boolean =>
    // Nothing stands so close to the water that nobody can pass.
    wet(x, z) < -r - 0.45 &&
    !rings.some(([cx, cz, cr]) => Math.hypot(cx - x, cz - z) < cr + r) &&
    !circles.some(([cx, cz, cr]) => Math.hypot(cx - x, cz - z) < cr);
  const solids: Ring[] = map.props.map((p) => [p.x, p.z, p.kind === 'jungleHollow' ? 3.6 : 0.8]);
  const alone = (x: number, z: number, r: number): boolean =>
    !solids.some(([sx, sz, sr]) => Math.hypot(sx - x, sz - z) < sr + r);
  const put = (p: PropPlacement, r: number): void => {
    props.push(p);
    solids.push([p.x, p.z, r]);
  };
  const lamps = new Spread();
  const glows = new Spread();
  const blooms = new Spread();
  for (const l of map.lights) lamps.add(l.x, l.z);
  for (const c of realm.camps) lamps.add(c.x, c.z);
  const [caps, held, goods, rocks, curtains, ferns, moss, traces] = Array.from(
    { length: 8 },
    () => new Spread(),
  );

  for (const plan of plans) {
    const rng = new Rng(12_400 + plan.seed, 23);
    const { style } = plan;
    const { feet, floor, foot } = survey(plan, field, rng);
    const wall = (f: { nx: number; nz: number }): number => Math.atan2(f.nx, f.nz) * DEG;
    const lit = (
      kind: 'glow' | 'bloom',
      at: Foot,
      off: number,
      y: number,
      strength: number,
      shadow = false,
    ) =>
      lights.push({
        kind,
        x: at.x + at.nx * off,
        y,
        z: at.z + at.nz * off,
        strength,
        ...(shadow && { shadow }),
      });

    // The ponds glow from below, and leaves swim on them.
    const half = halfOf(plan);
    for (let z = plan.z - half.d; z < plan.z + half.d; z += 0.8)
      for (let x = plan.x - half.w; x < plan.x + half.w; x += 0.8) {
        const deep = field.pondDistance(x, z);
        if (deep < 0.3 || field.wallDistance(x, z) < 0.3) continue;
        if (deep > 0.6 && glows.free(x, z, GLOW)) {
          lights.push({ kind: 'glow', x, y: 0.7, z, strength: 0.6 + Math.min(0.5, deep * 0.35) });
          glows.add(x, z);
        }
        if (deep < 0.85 && rng.chance(0.2))
          props.push({
            kind: 'junglePads',
            x,
            z,
            y: -0.03,
            turn: rng.range(0, 360),
            scale: rng.range(0.8, 1.2),
          });
      }

    // Those who lay down for a moment.
    if (style.held)
      for (const f of feet) {
        if (f.nz < 0.45 || !held.free(f.x, f.z, style.held) || !clear(f.x, f.z, 0.8)) continue;
        const at = foot(f, 0.34);
        if (!alone(at.x, at.z, 0.7)) continue;
        put(
          {
            kind: 'jungleHeld',
            x: at.x,
            z: at.z,
            turn: wall(at) + rng.range(-9, 9),
            scale: rng.range(0.96, 1.06),
          },
          0.7,
        );
        held.add(at.x, at.z);
      }

    // Pods with a light in them. Whatever lives here finds its way by them.
    for (const f of feet) {
      if (!lamps.free(f.x, f.z, style.lamps) || f.nz < 0.1 || !clear(f.x, f.z, 0.5)) continue;
      const at = foot(f, 0.42);
      if (!alone(at.x, at.z, 0.6)) continue;
      put({ kind: 'jungleLantern', x: at.x, z: at.z, turn: wall(at) + rng.range(-20, 20) }, 0.55);
      lit('glow', at, 0.55, 1.75, rng.range(0.95, 1.15), true);
      lamps.add(at.x, at.z);
      glows.add(at.x, at.z);
    }

    for (const f of feet) {
      if (!blooms.free(f.x, f.z, style.crystals) || !glows.free(f.x, f.z, 4) || !clear(f.x, f.z, 0.6))
        continue;
      const at = foot(f, 0.4);
      const scale = rng.range(0.85, 1.2);
      if (!alone(at.x, at.z, 0.6 * scale)) continue;
      put({ kind: 'jungleBloom', x: at.x, z: at.z, turn: wall(at) + rng.range(-30, 30), scale }, 0.6 * scale);
      lit('bloom', at, 0.4, 0.75 + scale * 0.3, 0.55 + scale * 0.3);
      blooms.add(at.x, at.z);
    }

    if (style.caps)
      for (const f of feet) {
        if (!caps.free(f.x, f.z, style.caps) || !clear(f.x, f.z, 0.7)) continue;
        const big = rng.chance(0.62);
        const at = foot(f, big ? 0.7 : 0.12);
        const scale = rng.range(0.8, 1.2);
        if (!alone(at.x, at.z, 0.8 * scale)) continue;
        put(
          {
            kind: big ? 'jungleCapA' : 'jungleCapB',
            x: at.x,
            z: at.z,
            turn: wall(at) + rng.range(-25, 25),
            scale,
          },
          0.8 * scale,
        );
        if (big && glows.free(at.x, at.z, 5.4)) {
          lit('glow', at, 0.3, 0.8, 0.5 * scale);
          glows.add(at.x, at.z);
        }
        caps.add(at.x, at.z);
      }

    // What the expedition carried down here.
    for (const f of feet) {
      if (f.nz < 0.35 || !goods.free(f.x, f.z, style.goods) || !clear(f.x, f.z, 1)) continue;
      const at = foot(f, 0.62);
      if (!alone(at.x, at.z, 0.7)) continue;
      const turn = wall(at) + rng.range(-16, 16);
      put({ kind: rng.pick(['crate', 'barrel'] as const), x: at.x, z: at.z, turn }, 0.6);
      goods.add(at.x, at.z);
      const next = foot({ ...at, x: at.x + at.nz * 1.1, z: at.z - at.nx * 1.1 }, 0.6);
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
      const root = rng.chance(0.55);
      const at = foot(f, root ? 0.05 : rng.range(0.1, 0.35));
      const scale = root ? rng.range(0.8, 1.2) : rng.range(0.7, 1.15);
      if (!alone(at.x, at.z, 0.5 * scale)) continue;
      const kind = root
        ? rng.pick(['jungleRootA', 'jungleRootB'] as const)
        : rng.pick(['jungleRockA', 'jungleRockA', 'jungleRockB', 'jungleStump'] as const);
      put(
        { kind, x: at.x, z: at.z, turn: root ? wall(at) + rng.range(-24, 24) : rng.range(0, 360), scale },
        0.55 * scale,
      );
      rocks.add(at.x, at.z);
    }

    // Curtains of vines on every wall that looks at the camera.
    for (const f of feet) {
      if (f.nz < 0.55 || !curtains.free(f.x, f.z, 3.1)) continue;
      const at = foot(f, 0.02);
      const turn = wall(at) + rng.range(-8, 8);
      const stretch: [number, number, number] = [rng.range(0.8, 1.2), rng.range(0.85, 1.1), 1];
      if (backed(field, at.x, at.z, turn, 1.4))
        props.push({ kind: 'jungleVines', x: at.x, z: at.z, turn, stretch });
      curtains.add(f.x, f.z);
    }

    // Leaves everywhere. They stay away from everything that wants to be seen in time.
    const grow = (
      spots: Foot[],
      gap: number,
      near: number,
      far: number,
      kinds: readonly PropKind[],
    ): void => {
      for (const f of spots) {
        if (!ferns.free(f.x, f.z, gap) || !clear(f.x, f.z, 0.1)) continue;
        const at = near < 0.9 ? foot(f, rng.range(near, far)) : f;
        if (!alone(at.x, at.z, 0.2)) continue;
        props.push({
          kind: rng.pick(kinds),
          x: at.x,
          z: at.z,
          turn: wall(at) + rng.range(-50, 50),
          scale: rng.range(0.75, 1.2),
        });
        ferns.add(f.x, f.z);
      }
    };
    grow(feet, style.ferns ?? 2, 0.12, 0.5, LEAVES);
    grow(floor, (style.ferns ?? 2) * 1.5, 1, 3, [
      'jungleGrass',
      'jungleGrass',
      'jungleGrass',
      'jungleFernB',
      'jungleCapSmall',
    ]);

    for (const f of floor) {
      if (!moss.free(f.x, f.z, 3.4) || wet(f.x, f.z) > -0.8) continue;
      const s = rng.range(0.8, 1.5);
      props.push({
        kind: 'jungleMoss',
        x: f.x,
        z: f.z,
        turn: rng.range(0, 360),
        stretch: [s, 1, s * rng.range(0.7, 1)],
      });
      moss.add(f.x, f.z);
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
