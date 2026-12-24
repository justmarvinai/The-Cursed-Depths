import { ANCIENT } from '../content/ancientRoot.ts';
import { PLAYER } from '../content/balance.ts';
import { DEWCUP, GLOB, GRASP, PUFF, SEED, SNAPPER, VINES } from '../content/wild.ts';
import { angleDelta, angleOf, clamp, dirX, dirZ } from '../shared/math.ts';
import { inSpears } from '../sim/combat/spears.ts';
import type { PlayerInput } from '../sim/core/input.ts';
import { AncientRoot } from '../sim/entities/ancientRoot.ts';
import type { World } from '../sim/world.ts';
import type { Danger } from './botFire.ts';

/** How the automatic player lives through the Enchanted Jungle. `sees` is the chance to notice something in time. */
type Sees = (key: string) => boolean;

const rootOf = (w: World): AncientRoot | null => {
  const body = w.realm?.bosses.find((b) => b.active)?.body;
  return body instanceof AncientRoot ? body : null;
};

export function jungleDangers(sees: Sees, w: World, out: Danger[]): void {
  const { wild } = w;
  for (const t of wild.tosses) if (!t.seed && sees(`jt${t.id}`)) out.push([t.x, t.z, GLOB.radius, t.wait]);
  for (const m of wild.puffs)
    if (m.state === 'swell' && sees(`jp${m.id}${Math.round(w.time + m.t)}`))
      out.push([m.x, m.z, PUFF.cloud.radius, m.t]);
  for (const s of wild.snappers)
    if (s.state === 'warn' && sees(`js${s.id}${Math.round(w.time - s.t)}`))
      out.push([s.x, s.z, SNAPPER.radius, SNAPPER.warn - s.t]);
  for (const v of wild.vines)
    if (v.state === 'warn' && sees(`jv${v.id}${Math.round(w.time - v.t)}`))
      out.push([v.x, v.z, VINES.radius, VINES.warn - v.t]);
  for (const c of wild.patches)
    if (c.kind !== 'mend' && c.own === null && sees(`jc${c.id}`)) out.push([c.x, c.z, c.radius - 0.2, 9]);
  for (const e of w.enemies)
    if (e.attack?.kind === 'grasp' && e.state === 'windup' && e.t > e.windup * e.attack.trackUntil)
      if (sees(`jg${e.id}${Math.round(w.time - e.t)}`))
        out.push([e.goal.x, e.goal.z, GRASP.radius + 0.1, e.windup - e.t]);
}

/** Out from under a falling root, to where there is room. Whoever runs into the rock is caught. */
function leaveRoots(sees: Sees, w: World, root: AncientRoot, input: PlayerInput): boolean {
  const a = root.attack;
  if (a?.kind !== 'rootFall') return false;
  const c = root.clubs.find((q) => q.mode === 'aim' || q.mode === 'fall');
  if (!c || !sees(`jf${c.id}${Math.round((w.time - root.t) * 2)}`)) return false;
  const p = w.player;
  // As long as it follows there is no use in running far.
  const settled = root.state === 'attack' || root.t > root.windup * a.trackUntil;
  const safe = settled ? a.reach + 0.5 : 1.1;
  if (Math.hypot(p.x - c.x, p.z - c.z) > safe) return false;
  let best = 1e9;
  for (let r = 0.8; r <= 4; r += 0.8)
    for (let i = 0; i < 16; i++) {
      const angle = (i * Math.PI) / 8;
      const [x, z] = [p.x + dirX(angle) * r, p.z + dirZ(angle) * r];
      if (Math.hypot(x - c.x, z - c.z) < safe || !w.field.lineClear(p.x, p.z, x, z, PLAYER.radius)) continue;
      if (root.clubs.some((q) => q.mode === 'lies' && Math.hypot(x - q.x, z - q.z) < 1.4)) continue;
      // Not into a corner: the next one comes soon.
      const price = r + (w.field.distance(x, z) < 1.5 ? 1.5 : 0) + (w.wild.foul(w, x, z) ? 1.5 : 0);
      if (price >= best) continue;
      best = price;
      input.moveX = dirX(angle);
      input.moveZ = dirZ(angle);
    }
  const left = root.state === 'attack' ? 0.05 : root.windup - root.t;
  input.dash = settled && left < 0.3 && p.dashCooldown <= 0;
  return best < 1e9;
}

/** Walks to this point. True when there. */
export function go(w: World, input: PlayerInput, x: number, z: number, near = 0.25): boolean {
  const p = w.player;
  const d = Math.hypot(x - p.x, z - p.z);
  if (d < near) return true;
  input.moveX = (x - p.x) / d;
  input.moveZ = (z - p.z) / d;
  return false;
}

/** The shortest way out of all spears that are about to come. */
export function leaveSpears(sees: Sees, w: World, input: PlayerInput): boolean {
  const p = w.player;
  const list = w.spears.list.filter((s) => sees(`jl${s.id}`));
  const hit = list.filter((s) => inSpears(s.shape, p.x, p.z, PLAYER.radius * 0.5));
  if (hit.length === 0) return false;
  const left = Math.min(...hit.map((s) => s.wait));
  let best = 99;
  for (let r = 0.5; r <= 4.5 && best === 99; r += 0.5)
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8;
      const [x, z] = [p.x + dirX(a) * r, p.z + dirZ(a) * r];
      if (w.field.distance(x, z) < 0.35 || w.wild.foul(w, x, z) || w.field.chasmDistance(x, z) > -0.2)
        continue;
      if (hit.some((s) => inSpears(s.shape, x, z, PLAYER.radius * 0.6))) continue;
      const price = r + (list.some((s) => inSpears(s.shape, x, z, 0.2)) ? 0.4 : 0);
      if (price >= best) continue;
      best = price;
      input.moveX = dirX(a);
      input.moveZ = dirZ(a);
    }
  if (best === 99) return false;
  input.dash = p.dashCooldown <= 0 && (left < 0.12 || left < best / 5.2);
  return true;
}

/** Held, in the way of roots, poisoned, or in front of the Ancient Root. True if there is something to do. */
export function jungleStep(sees: Sees, w: World, input: PlayerInput, ready: boolean): boolean {
  const { player: p, wild } = w;
  if (p.hold.active) {
    input.attack = ready;
    input.dash = !ready && p.dashCooldown <= 0 && Math.round(w.time * 60) % 12 === 0;
    return true;
  }
  if (leaveSpears(sees, w, input)) return true;
  const root = rootOf(w);
  if (root && leaveRoots(sees, w, root, input)) return true;
  if (root && duckArm(sees, w, root, input)) return true;
  if (root && stayDry(w, root, input)) return true;
  // Clear water, when the blood is green.
  if (p.venom.pending > p.maxHealth * 0.15 && !near(w, 2.6)) {
    const cup = wild.dewcups.find((c) => c.full && Math.hypot(c.x - p.x, c.z - p.z) < 7);
    if (cup && w.field.lineClear(p.x, p.z, cup.x, cup.z, 0.3)) {
      input.aimX = cup.x;
      input.aimZ = cup.z;
      if (go(w, input, cup.x, cup.z, DEWCUP.radius * 0.5)) input.attack = ready;
      return true;
    }
  }
  const seed = wild.seeds.find((s) => Math.hypot(s.x - p.x, s.z - p.z) < 4 && sees(`jx${s.id}`));
  if (seed && w.field.lineClear(p.x, p.z, seed.x, seed.z, 0.3)) {
    go(w, input, seed.x, seed.z, SEED.crush * 0.3);
    return true;
  }
  return root ? cutThrough(w, root, input, ready) : false;
}

const near = (w: World, far: number): boolean =>
  w.enemies.some((e) => e.engaged && Math.hypot(e.x - w.player.x, e.z - w.player.z) < far);

/** The arm that wipes around: through it at the last moment, or behind it. */
function duckArm(sees: Sees, w: World, root: AncientRoot, input: PlayerInput): boolean {
  const { arm } = root;
  if (!arm.out || root.attack?.kind !== 'rootSweep') return false;
  if (!sees(`ja${Math.round(w.time - root.t)}`)) return false;
  const p = w.player;
  const d = Math.hypot(p.x - root.x, p.z - root.z);
  const angle = angleOf(p.x - root.x, p.z - root.z);
  const ahead = angleDelta(arm.angle, angle) * arm.dir * d;
  if (ahead < 0 || ahead > 4) return false;
  // Straight against it. Without a dash, run as long as possible.
  const against = angle - arm.dir * 1.57;
  const side = p.dashCooldown <= 0 ? 1 : -1;
  if (side > 0 && ahead > 1.9) return false;
  input.moveX = dirX(against) * side;
  input.moveZ = dirZ(against) * side;
  input.dash = side > 0;
  return true;
}

/** The poison comes from the edge. */
function stayDry(w: World, root: AncientRoot, input: PlayerInput): boolean {
  if (root.flood <= 0) return false;
  const p = w.player;
  const d = Math.hypot(p.x - root.x, p.z - root.z);
  if (d < ANCIENT.mire.dry - 0.3) return false;
  return !go(w, input, root.x, root.z, 0.1);
}

/** The heart is closed: to the closest node, and through the wall if there is one in between. */
function cutThrough(w: World, root: AncientRoot, input: PlayerInput, ready: boolean): boolean {
  if (!root.closed) return false;
  const p = w.player;
  const { edges } = ANCIENT.walls;
  const mine = angleOf(p.x - root.x, p.z - root.z);
  let best = 99;
  let to = 0;
  for (const n of root.nodes) {
    if (n.mode !== 'lies') continue;
    const off = angleDelta(mine, angleOf(n.x - root.x, n.z - root.z));
    if (Math.abs(off) >= best) continue;
    best = Math.abs(off);
    to = off;
  }
  if (best === 99) return false;
  const wall = root.fences.find((f) => {
    const off = angleDelta(mine, (f.turn * Math.PI) / 180);
    if (f.half <= 0 || f.id % 2 !== 1) return false;
    // Somebody who leans against a wall is not past it yet.
    return Math.abs(off) < 0.2 || (Math.sign(off) === Math.sign(to) && Math.abs(off) < Math.abs(to));
  });
  if (wall?.state !== 'up') return false;
  // In front of its outer half, on this side.
  const turn = (wall.turn * Math.PI) / 180;
  const r = (edges[1] + edges[2]) / 2;
  const off = (Math.sign(to) * 1.1) / r;
  const at = turn - off;
  input.aimX = root.x + dirX(turn) * r;
  input.aimZ = root.z + dirZ(turn) * r;
  // Around the trunk, not through it.
  const d = Math.hypot(p.x - root.x, p.z - root.z);
  const step = mine + clamp(angleDelta(mine, at), -0.35, 0.35);
  const far = clamp(r, d - 2, d + 2);
  if (!go(w, input, root.x + dirX(step) * far, root.z + dirZ(step) * far, 0.35)) return true;
  if (p.heavyCooldown <= 0) input.heavy = ready;
  else input.attack = ready;
  return true;
}
