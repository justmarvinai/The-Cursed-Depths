import { BLAST, ROCKFALL, SPIKES } from '../content/hazards.ts';
import { angleDelta, angleOf } from '../shared/math.ts';
import { FlowField } from '../sim/ai/flow.ts';
import { idleInput, type PlayerInput } from '../sim/core/input.ts';
import type { RoomField } from '../sim/room/field.ts';
import type { World } from '../sim/world.ts';

const step = { x: 0, z: 0 };

/**
 * An automatic player for tests, pictures and balance runs. Plays like a careful beginner: walks to the nearest enemy, attacks in range, leaves marked areas
 * and dashes away from attacks it notices in time. `skill` is the chance to notice.
 */
export class Bot {
  private readonly noticed = new Map<string, boolean>();
  private clickGap = 0;
  private readonly skill: number;
  private strongIn = 0;
  private way: { field: RoomField; flow: FlowField; at: number } | null = null;
  /** Share of attacks that are heavy ones. */
  heavies = 0;
  private seed: number;
  constructor(skill: number, seed = 7) {
    this.skill = skill;
    this.seed = seed;
  }
  private roll(): number {
    this.seed = (Math.imul(this.seed, 1103515245) + 12345) & 0x7fffffff;
    return this.seed / 0x7fffffff;
  }
  private sees(key: string): boolean {
    const known = this.noticed.get(key);
    if (known !== undefined) return known;
    const seen = this.roll() < this.skill;
    this.noticed.set(key, seen);
    return seen;
  }
  /** Something stands between the bot and the enemy: take the way that enemies take, the other way round. */
  private walkAround(w: World, to: { x: number; z: number }, input: PlayerInput): void {
    if (this.way?.field !== w.field) this.way = { field: w.field, flow: new FlowField(w.field), at: -1 };
    if (w.time < this.way.at || w.time > this.way.at + 0.3) {
      this.way.flow.update(to.x, to.z);
      this.way.at = w.time;
    }
    this.way.flow.direction(w.player.x, w.player.z, step);
    if (step.x === 0 && step.z === 0) return;
    input.moveX = step.x;
    input.moveZ = step.z;
  }
  /** Areas about to hurt: [x, z, radius, seconds left]. */
  private dangers(w: World): [number, number, number, number][] {
    const out: [number, number, number, number][] = [];
    for (const b of w.bombs.list)
      if (!b.returned && b.own === undefined && this.sees(`b${b.id}`))
        out.push([b.toX, b.toZ, BLAST[b.kind].radius, b.flight - Math.min(b.t, b.flight) + b.fuse]);
    for (const k of w.hazards.kegs)
      if (k.state === 'lit' && this.sees(`k${k.id}${w.waves.wave}`))
        out.push([k.x, k.z, BLAST.keg.radius, k.fuse]);
    for (const r of w.hazards.rocks)
      if (this.sees(`r${r.id}`)) out.push([r.x, r.z, ROCKFALL.radius, ROCKFALL.warn - r.t]);
    for (const s of w.hazards.spikes)
      if (s.state === 'warn' && this.sees(`s${s.id}${Math.round(w.time - s.t)}`))
        out.push([s.x, s.z, 1.25, SPIKES.warn - s.t]);
    return out;
  }
  play(w: World): PlayerInput {
    const input = idleInput();
    const p = w.player;
    this.clickGap -= 1 / 60;
    let near = null;
    let best = 1e9;
    for (const e of w.enemies) {
      if (e.state === 'dead') continue;
      const d = Math.hypot(e.x - p.x, e.z - p.z);
      if (d < best) {
        best = d;
        near = e;
      }
      if (e.state !== 'windup' || !e.attack || e.attack.kind === 'throw') continue;
      const swoop = e.attack.kind === 'swoop';
      if (swoop && Math.abs(angleDelta(e.facing, angleOf(p.x - e.x, p.z - e.z))) > 0.25) continue;
      if (d < e.attack.reach + e.attack.lunge + 0.6 && this.sees(`e${e.id}${Math.round(w.time - e.t)}`)) {
        const left = e.windup - e.t + (swoop ? Math.max(0, d - 2) / 13 : 0);
        if (left < 0.08 && p.dashCooldown <= 0) {
          const a = angleOf(p.x - e.x, p.z - e.z) + (e.x > p.x ? 1 : -1) * (swoop ? 1.5 : 0.9);
          input.moveX = Math.sin(a);
          input.moveZ = Math.cos(a);
          input.dash = true;
        }
      }
    }
    for (const { cart, rail, id } of w.hazards.tracks) {
      if (!cart || cart.state === 'away' || !this.sees(`c${id}/${Math.round(w.time / 4)}`)) continue;
      // Step off the rails.
      for (const q of rail.points) {
        const d = Math.hypot(p.x - q.x, p.z - q.z);
        if (d > 1.7) continue;
        input.moveX = (p.x - q.x) / (d || 1);
        input.moveZ = (p.z - q.z) / (d || 1);
        return input;
      }
    }
    for (const [x, z, r, left] of this.dangers(w)) {
      const d = Math.hypot(p.x - x, p.z - z);
      if (d > r + 0.5) continue;
      const a = d > 0.1 ? angleOf(p.x - x, p.z - z) : 1;
      input.moveX = Math.sin(a);
      input.moveZ = Math.cos(a);
      if (left < 0.3 && p.dashCooldown <= 0) input.dash = true;
      return input;
    }
    if (p.health < p.maxHealth * 0.45 && p.potions > 0 && best > 2.6) input.potion = true;
    if (!near) return input;
    input.aimX = near.x;
    input.aimZ = near.z;
    if (input.dash) return input;
    const range = p.weapon.combo[0].reach * 0.84 + near.radius;
    if (best > range) {
      input.moveX = (near.x - p.x) / best;
      input.moveZ = (near.z - p.z) / best;
      if (!w.field.lineClear(p.x, p.z, near.x, near.z, 0.4)) this.walkAround(w, near, input);
      // Walk around the cart when it is in the way.
      if (w.field.distance(p.x + input.moveX * 0.8, p.z + input.moveZ * 0.8) < 0.4) {
        const x = input.moveX;
        input.moveX = -input.moveZ;
        input.moveZ = x;
      }
    } else if (this.clickGap <= 0) {
      if (near.guarding || this.strongIn >= 1) {
        input.heavy = true;
        this.strongIn = 0;
      } else {
        input.attack = true;
        // Clicks that only wait for the end of a slow swing do not count.
        if (p.state !== 'attack') this.strongIn += this.heavies;
      }
      this.clickGap = 0.16;
    }
    return input;
  }
}
