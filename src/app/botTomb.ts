import { isTomb } from '../content/enemies.ts';
import { CANDLE, LANTERN, RIFT, WELL } from '../content/tomb.ts';
import { UNQUIET } from '../content/unquietOne.ts';
import { angleOf, clamp, dirX, dirZ } from '../shared/math.ts';
import type { PlayerInput } from '../sim/core/input.ts';
import type { Enemy } from '../sim/entities/enemy.ts';
import { fromGrave, Gravedigger } from '../sim/entities/gravedigger.ts';
import { UnquietOne } from '../sim/entities/unquietOne.ts';
import type { Candle } from '../sim/room/gloom.ts';
import type { World } from '../sim/world.ts';
import type { Danger } from './botFire.ts';
import { go, leaveSpears } from './botJungle.ts';

/** How the automatic player lives through the tombs and the Origin of the Curse. `sees` is the chance to notice something in time. */
type Sees = (key: string) => boolean;

const bodyOf = (w: World): Enemy | null => w.realm?.bosses.find((b) => b.active)?.body ?? null;

/** Nobody runs after somebody who cannot be reached. */
export const outOfReach = (e: Enemy): boolean => isTomb(e.def.kind) && e.def.role === 'boss' && !e.targetable;

export function tombDangers(sees: Sees, w: World, out: Danger[]): void {
  const { gloom, player: p } = w;
  for (const r of gloom.rifts) {
    if (r.state !== 'warn' && r.state !== 'open') continue;
    if (!sees(`tr${r.id}${r.once ? '' : Math.round((w.time + r.t) / 3)}`)) continue;
    const along = clamp((p.x - r.x) * dirX(r.angle) + (p.z - r.z) * dirZ(r.angle), -r.half, r.half);
    out.push([r.x + dirX(r.angle) * along, r.z + dirZ(r.angle) * along, RIFT.wide + 0.2, r.t]);
  }
  for (const b of gloom.wells) {
    if (b.state === 'rest') continue;
    const left = b.t + (b.state === 'warn' ? WELL.pull : 0);
    if (sees(`tw${b.id}${b.once ? '' : Math.round((w.time + left) / 3)}`))
      out.push([b.x, b.z, WELL.burst + 1.6, left]);
  }
  const digger = bodyOf(w);
  if (!(digger instanceof Gravedigger)) return;
  for (const g of digger.graves) {
    if (g.state === 'fills' || g.his || !sees(`tg${g.id}${g.state}`)) continue;
    const along = clamp((p.x - g.x) * dirX(g.angle) + (p.z - g.z) * dirZ(g.angle), -1, 1);
    const wide = g.state === 'warn' ? 1.35 : 0.95;
    out.push([g.x + dirX(g.angle) * along, g.z + dirZ(g.angle) * along, wide, Math.max(0, -g.t)]);
  }
}

/** He jumps to wherever somebody stands. So: next to one of his graves, and away in the last moment. */
function baitDigger(sees: Sees, w: World, digger: Gravedigger, input: PlayerInput): boolean {
  const { attack, state } = digger;
  if (state !== 'windup' || !attack || (attack.kind !== 'pounce' && attack.kind !== 'charge')) return false;
  if (digger.t > digger.windup * 0.72 || !sees(`tb${Math.round(w.time - digger.t)}`)) return false;
  const p = w.player;
  let best = 5.5;
  let to = null;
  for (const g of digger.holes) {
    const d = fromGrave(g, p.x, p.z);
    if (d >= best) continue;
    best = d;
    to = g;
  }
  if (!to) return false;
  // On the other side of it, seen from him.
  const angle = angleOf(to.x - digger.x, to.z - digger.z);
  go(w, input, to.x + dirX(angle) * 2, to.z + dirZ(angle) * 2, 0.3);
  return true;
}

/** Wisps, darkness, and the last boss. True if there is something to do. */
export function tombStep(sees: Sees, w: World, input: PlayerInput, ready: boolean): boolean {
  const { player: p, gloom } = w;
  if (p.state === 'fall') return true;
  if (leaveSpears(sees, w, input)) return true;
  for (const s of gloom.wisps) {
    if (s.wait > 0 || Math.hypot(s.x - p.x, s.z - p.z) > p.weapon.combo[0].reach + 0.8) continue;
    if (!sees(`ts${s.id}`)) continue;
    input.aimX = s.x;
    input.aimZ = s.z;
    input.attack = ready;
    return true;
  }
  if (keepLight(w, input, ready)) return true;
  const spirit = bodyOf(w);
  if (spirit instanceof Gravedigger) return baitDigger(sees, w, spirit, input);
  if (!(spirit instanceof UnquietOne)) return false;
  if (spirit.ritual) return setSeals(w, spirit, input);
  return spirit.phase === 2 ? fightInTheLight(w, spirit, input, ready) : false;
}

/** The lantern runs out: to the next candle, before the shadow bites. True if there is no time for anything else. */
function keepLight(w: World, input: PlayerInput, ready: boolean): boolean {
  const { player: p, gloom } = w;
  if (!gloom.inShadow || gloom.oil > LANTERN.low) return false;
  let best = 1e9;
  let to: Candle | null = null;
  for (const c of gloom.candles) {
    const d = Math.hypot(c.x - p.x, c.z - p.z);
    if (d >= best || d > 24 || !w.field.lineClear(p.x, p.z, c.x, c.z, 0.3)) continue;
    best = d;
    to = c;
  }
  if (!to) return false;
  input.aimX = to.x;
  input.aimZ = to.z;
  if (go(w, input, to.x, to.z, 1.4) && !to.lit) input.attack = ready;
  return true;
}

function setSeals(w: World, spirit: UnquietOne, input: PlayerInput): boolean {
  const p = w.player;
  let best = 1e9;
  let to = null;
  for (const s of spirit.seats) {
    const d = Math.hypot(s.x - p.x, s.z - p.z);
    if (s.done || d >= best) continue;
    best = d;
    to = s;
  }
  if (to) around(w, spirit, input, to.x, to.z, 0.3);
  return true;
}

/** Not over the tomb but around it. True when there. */
function around(
  w: World,
  spirit: UnquietOne,
  input: PlayerInput,
  x: number,
  z: number,
  near: number,
): boolean {
  const p = w.player;
  const { tomb } = spirit;
  if (w.field.lineClear(p.x, p.z, x, z, 0.4)) return go(w, input, x, z, near);
  const mine = angleOf(p.x - tomb.x, p.z - tomb.z);
  const goal = angleOf(x - tomb.x, z - tomb.z);
  const off = Math.atan2(Math.sin(goal - mine), Math.cos(goal - mine));
  const step = mine + clamp(off, -0.5, 0.5);
  go(w, input, tomb.x + dirX(step) * (UNQUIET.tomb + 2.6), tomb.z + dirZ(step) * (UNQUIET.tomb + 2.6), 0.1);
  return false;
}

/** In the dark nothing hurts it. Light a candle and wait there. */
function fightInTheLight(w: World, spirit: UnquietOne, input: PlayerInput, ready: boolean): boolean {
  const p = w.player;
  const { gloom } = w;
  if (spirit.state === 'stagger' || gloom.lit(spirit.x, spirit.z)) return false;
  const busy = spirit.state === 'windup' || spirit.state === 'attack';
  if (busy && Math.hypot(spirit.x - p.x, spirit.z - p.z) < 4.6) return false;
  let candle: Candle | null = null;
  let best = 1e9;
  for (const c of gloom.candles) {
    if (Math.hypot(c.x - spirit.tomb.x, c.z - spirit.tomb.z) > UNQUIET.arena + 1) continue;
    // One that burns is worth a longer way.
    const d = Math.hypot(c.x - p.x, c.z - p.z) - (c.lit ? 5 : 0);
    if (d >= best) continue;
    best = d;
    candle = c;
  }
  if (!candle) return false;
  // Between the candle and the tomb, where it comes into the light from every side.
  const angle = angleOf(spirit.tomb.x - candle.x, spirit.tomb.z - candle.z);
  const far = candle.lit ? CANDLE.radius * 0.35 : 1.1;
  const there = around(w, spirit, input, candle.x + dirX(angle) * far, candle.z + dirZ(angle) * far, 0.5);
  if (candle.lit) return true;
  input.aimX = candle.x;
  input.aimZ = candle.z;
  if (there) input.attack = ready;
  return true;
}
