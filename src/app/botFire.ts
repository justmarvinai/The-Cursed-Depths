import { COLOSSUS } from '../content/colossus.ts';
import { GEYSER, LUMP, TICK_BOMB } from '../content/fire.ts';
import { BLAST } from '../content/hazards.ts';
import { angleOf } from '../shared/math.ts';
import type { PlayerInput } from '../sim/core/input.ts';
import { Colossus } from '../sim/entities/colossus.ts';
import type { World } from '../sim/world.ts';

/** How the automatic player lives through the Lava Chambers. `sees` is the chance to notice something in time. */
type Sees = (key: string) => boolean;
/** x, z, radius and seconds left. */
export type Danger = [number, number, number, number];

/** Room to dash, and how far a dash carries. */
const LEAP = 2.7;

/** Can somebody stand here? */
const safe = (w: World, x: number, z: number): boolean =>
  w.field.distance(x, z) > 0.3 &&
  !w.heat.molten(w, x, z) &&
  !w.heat.tide.marked(x, z) &&
  !w.wild.foul(w, x, z) &&
  w.field.chasmDistance(x, z) < -0.2;

export function fireDangers(sees: Sees, w: World, out: Danger[]): void {
  const { heat } = w;
  for (const l of heat.lumps) if (sees(`fl${l.id}`)) out.push([l.x, l.z, LUMP.radius, l.wait]);
  for (const g of heat.geysers)
    if (g.state === 'warn' && sees(`fg${g.id}${Math.round(w.time + g.t)}`))
      out.push([g.x, g.z, GEYSER.radius, g.t]);
  for (const e of w.enemies)
    if (e.def.kind === 'magmaTick' && e.state === 'dead' && !e.spent && sees(`ft${e.id}`))
      out.push([e.x, e.z, BLAST.magma.radius, TICK_BOMB.wait - e.t]);
}

/** Walks to this point. True when there. */
function go(w: World, input: PlayerInput, x: number, z: number, near = 0.2): boolean {
  const p = w.player;
  const d = Math.hypot(x - p.x, z - p.z);
  if (d < near) return true;
  input.moveX = (x - p.x) / d;
  input.moveZ = (z - p.z) / d;
  return false;
}

/** Burning ground, flames out of walls, and the lake of the Colossus. True if there is something to do. */
export function fireStep(sees: Sees, w: World, input: PlayerInput): boolean {
  const { heat, player: p } = w;
  for (const j of heat.jets) {
    if (j.state === 'rest' || !heat.inJet(j, p.x, p.z, 0.6)) continue;
    if (!sees(`fj${j.id}/${Math.round(w.time / 3)}`)) continue;
    const side = Math.sign((p.x - j.x) * Math.cos(j.angle) - (p.z - j.z) * Math.sin(j.angle)) || 1;
    input.moveX = Math.cos(j.angle) * side;
    input.moveZ = -Math.sin(j.angle) * side;
    input.dash = j.state === 'blow' && p.dashCooldown <= 0;
    return true;
  }
  if (boss(sees, w, input)) return true;
  // The wind of a dash puts out burning clothes.
  if (p.blaze.left > 1.2 && p.dashCooldown <= 0 && sees(`fo${Math.round(w.time)}`)) {
    for (let i = 0; i < 12; i++) {
      const a = p.facing + Math.PI / 2 + (i * Math.PI) / 6;
      const [x, z] = [p.x + Math.sin(a) * LEAP, p.z + Math.cos(a) * LEAP];
      if (!safe(w, x, z) || heat.burning(x, z, 0.4)) continue;
      input.moveX = Math.sin(a);
      input.moveZ = Math.cos(a);
      input.dash = true;
      return true;
    }
  }
  // Off the burning ground, away from the middle of the flames.
  for (const f of heat.fires) {
    const d = Math.hypot(p.x - f.x, p.z - f.z);
    if (f.own !== null || d > f.radius + 0.35 || !sees(`ff${f.id}`)) continue;
    let best = 99;
    let angle = 0;
    const out = d > 0.05 ? angleOf(p.x - f.x, p.z - f.z) : 0;
    for (let i = 0; i < 12; i++) {
      const a = out + (i * Math.PI) / 6;
      const [x, z] = [p.x + Math.sin(a) * 1.5, p.z + Math.cos(a) * 1.5];
      const price = (safe(w, x, z) ? 0 : 9) + (heat.burning(x, z, 0.3) ? 3 : 0) + Math.min(i, 12 - i) * 0.3;
      if (price >= best) continue;
      best = price;
      angle = a;
    }
    input.moveX = Math.sin(angle);
    input.moveZ = Math.cos(angle);
    return true;
  }
  return false;
}

function boss(sees: Sees, w: World, input: PlayerInput): boolean {
  const fight = w.realm?.bosses.find((b) => b.active);
  const body = fight?.body;
  if (!fight || !(body instanceof Colossus)) return false;
  const { player: p, heat } = w;
  const { tide } = heat;
  const [x0, z0, x1, z1] = fight.spot.hall;
  const start = Math.round(w.time - body.t - (body.state === 'attack' ? body.windup : 0));
  const busy = body.state === 'windup' || body.state === 'attack';
  const kind = busy ? body.attack?.kind : null;
  const a = body.attack;

  // The hole in the wall of fire comes first: nothing else saves anybody.
  let wall = null;
  for (const v of tide.walls)
    if (!v.hit && v.z < p.z + 0.4 && p.z - v.z < 9 && (!wall || v.z > wall.z)) wall = v;
  if (wall && sees(`fw${wall.id}`)) {
    let best = 99;
    let x = p.x;
    for (const h of wall.holes) {
      const d = Math.abs(h - p.x);
      if (d >= best) continue;
      best = d;
      x = h;
    }
    if (best < wall.hole * 0.55) return false;
    input.moveX = Math.sign(x - p.x);
    const left = (p.z - wall.z) / wall.speed;
    input.dash = p.dashCooldown <= 0 && (best - wall.hole * 0.5) / 5 > left - 0.15;
    return true;
  }
  // Dry ground before the lake comes.
  if (tide.marked(p.x, p.z) && tide.flood && sees(`fd${tide.flood.id}`)) {
    const at = Colossus.dryPart(w, p.x, p.z);
    if (at) {
      go(w, input, at.x, at.z);
      input.dash = tide.flood.state === 'high' && p.dashCooldown <= 0;
      return true;
    }
  }
  if (a && kind === 'nova') {
    const d = Math.hypot(p.x - body.x, p.z - body.z - 1);
    if (d < a.reach + 0.8 && body.state === 'windup' && sees(`fn${start}`)) {
      // South, and to the side with more room.
      const x = p.x < body.x ? Math.max(x0 + 1.4, p.x - 3) : Math.min(x1 - 1.4, p.x + 3);
      go(w, input, x, z1 - 0.7);
      input.dash = p.dashCooldown <= 0 && body.windup - body.t < 0.9;
      return true;
    }
    return false;
  }
  if (!a || !kind || !busy) return false;
  for (const h of body.hands) {
    if (h.mode !== 'aim' && h.mode !== 'strike') continue;
    const left = body.state === 'windup' ? body.windup - body.t + a.active : a.active - body.t;
    if (!sees(`fh${h.id}${start}${a.id}`)) continue;
    const settled = body.state === 'attack' || body.t > body.windup * a.trackUntil;
    if (h.job === 'slam') {
      const d = Math.hypot(p.x - h.to.x, p.z - h.to.z);
      if (d > a.reach + 0.5) continue;
      // As long as it follows there is no use in running far. Stay in motion along the platform.
      const out =
        settled && d > 0.1 ? angleOf(p.x - h.to.x, p.z - h.to.z) : p.x > (x0 + x1) / 2 ? -1.57 : 1.57;
      input.moveX = Math.sin(out);
      input.moveZ = Math.cos(out);
      input.dash = settled && left < 0.3 && d < a.reach * 0.8 && p.dashCooldown <= 0;
      return true;
    }
    const line = h.job === 'swipe' ? h.z : h.to.z;
    const off = p.z - line;
    if (Math.abs(off) > a.reach + 0.6) continue;
    if (h.job === 'clap' && Math.abs(p.x - (body.hands[0].to.x + body.hands[1].to.x) / 2) > 3) continue;
    if (!settled) continue;
    // Out of its way, to the side with room.
    const north = p.z - a.reach - 0.6 > z0 + 0.6;
    const south = p.z + a.reach + 0.6 < z1 - 0.3;
    const dir = off >= 0 ? (south || !north ? 1 : -1) : north || !south ? -1 : 1;
    input.moveZ = dir;
    const near = h.job === 'swipe' ? Math.abs(h.x - p.x) < 3.4 : left < 0.25;
    input.dash = near && body.state === 'attack' && p.dashCooldown <= 0;
    return true;
  }
  return false;
}

/** Where to wait while nothing of the Colossus is in reach. */
export function waitFor(w: World, input: PlayerInput): void {
  const fight = w.realm?.bosses.find((b) => b.active);
  if (!(fight?.body instanceof Colossus)) return;
  const [x0, z0, x1, z1] = fight.spot.hall;
  const at = { x: (x0 + x1) / 2, z: (z0 + z1) / 2 + 1 };
  if (!w.heat.tide.marked(at.x, at.z)) go(w, input, at.x, at.z, 3);
}

/** Only an empty Colossus shows its cores, and only a heavy blow puts one out. */
export const wantsHeavy = (e: unknown): boolean =>
  e instanceof Colossus && e.phase >= COLOSSUS.phases.length && e.open && e.lean > 0.8;

/** The last word on every step: nobody walks into lava or poison on purpose. */
export function keepDry(w: World, input: PlayerInput): void {
  if (!w.field.lava && !w.field.bog && !w.wild.mire && !w.field.hollow) return;
  const p = w.player;
  if (!safe(w, p.x, p.z) && !input.dash) {
    // Out of it, the shortest way.
    let best = 99;
    for (let r = 0.6; r < 5 && best === 99; r += 0.6)
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8;
        const [x, z] = [p.x + Math.sin(a) * r, p.z + Math.cos(a) * r];
        if (!safe(w, x, z) || r >= best) continue;
        best = r;
        input.moveX = Math.sin(a);
        input.moveZ = Math.cos(a);
      }
    if (best > 1.6 && p.dashCooldown <= 0) input.dash = true;
    return;
  }
  if (input.moveX === 0 && input.moveZ === 0) return;
  const want = angleOf(input.moveX, input.moveZ);
  const good = (a: number): boolean => {
    const [sin, cos] = [Math.sin(a), Math.cos(a)];
    if (input.dash) return safe(w, p.x + sin * LEAP, p.z + cos * LEAP);
    return safe(w, p.x + sin * 0.55, p.z + cos * 0.55) && safe(w, p.x + sin * 0.95, p.z + cos * 0.95);
  };
  for (const off of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6, 2.2, -2.2, 3.1]) {
    if (!good(want + off)) continue;
    input.moveX = Math.sin(want + off);
    input.moveZ = Math.cos(want + off);
    return;
  }
  input.dash = false;
  input.moveX = input.moveZ = 0;
}
