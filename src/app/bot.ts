import { NOVA, WEB } from '../content/frost.ts';
import { BLAST, ROCKFALL, SPIKES } from '../content/hazards.ts';
import { GAS, THIN_ICE } from '../content/marvels.ts';
import { angleDelta, angleOf } from '../shared/math.ts';
import { FlowField } from '../sim/ai/flow.ts';
import { idleInput, type PlayerInput } from '../sim/core/input.ts';
import type { Enemy } from '../sim/entities/enemy.ts';
import { FrostWarden } from '../sim/entities/warden.ts';
import type { RoomField } from '../sim/room/field.ts';
import type { World } from '../sim/world.ts';
import { fireDangers, fireStep, keepDry, waitFor, wantsHeavy } from './botFire.ts';
import { jungleDangers, jungleStep } from './botJungle.ts';
import { outOfReach, tombDangers, tombStep } from './botTomb.ts';
import { holdOn } from './rider.ts';

const step = { x: 0, z: 0 };
/** Seconds that are left to run once it has begun. */
const FUSES = { gas: GAS.fuse, ice: THIN_ICE.cracks } as const;

/** Somebody who comes in a straight line. Bosses have a rule of their own. */
const runs = (e: Enemy): boolean =>
  e.attack?.kind === 'rush' || (e.attack?.kind === 'charge' && e.def.role !== 'boss');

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
  private readonly stuck = { x: 0, z: 0, at: 0, pushed: 0, until: 0, side: 1 };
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
        out.push([s.x, s.z, s.wall ? 1.7 : 1.25, SPIKES.warn - s.t]);
    for (const n of w.cold.novas) if (this.sees(`v${n.id}`)) out.push([n.x, n.z, NOVA.radius, n.wait]);
    for (const t of w.cold.webs)
      if (t.wait > 0 && this.sees(`t${t.id}`)) out.push([t.x, t.z, WEB.radius, t.wait]);
    for (const { spot, phase, t } of w.realm?.marvels.list ?? [])
      if (phase === 'warns' && spot.kind in FUSES && this.sees(`m${spot.id}${Math.round(w.time - t)}`))
        out.push([spot.x, spot.z, spot.r + 0.3, FUSES[spot.kind as keyof typeof FUSES] - t]);
    fireDangers((key) => this.sees(key), w, out);
    if (w.look === 4) jungleDangers((key) => this.sees(key), w, out);
    if (w.look === 5) tombDangers((key) => this.sees(key), w, out);
    return out;
  }
  /** Boss moves that run in a line: out of the way, or behind a pillar. Returns true if there is something to do. */
  private sidestep(w: World, input: PlayerInput): boolean {
    const p = w.player;
    const away = (x: number, z: number, angle: number, dash: boolean): void => {
      const side = Math.sign(angleDelta(angle, angleOf(p.x - x, p.z - z))) || 1;
      input.moveX = Math.sin(angle + side * 1.57);
      input.moveZ = Math.cos(angle + side * 1.57);
      input.dash = dash && p.dashCooldown <= 0;
    };
    for (const s of w.shocks.list) {
      const along = (p.x - s.x) * Math.sin(s.angle) + (p.z - s.z) * Math.cos(s.angle);
      const side = Math.abs((p.x - s.x) * Math.cos(s.angle) - (p.z - s.z) * Math.sin(s.angle));
      if (side > s.shape.half + 0.7 || along < s.far || along > s.far + 5 || !this.sees(`l${s.id}`)) continue;
      away(s.x, s.z, s.angle, along < s.far + 2.4);
      return true;
    }
    for (const s of w.shots.list) {
      const along = (p.x - s.x) * Math.sin(s.angle) + (p.z - s.z) * Math.cos(s.angle);
      const side = Math.abs((p.x - s.x) * Math.cos(s.angle) - (p.z - s.z) * Math.sin(s.angle));
      if (side > s.shape.half + 0.75 || along < 0 || along > 9 || !this.sees(`h${s.id}`)) continue;
      away(s.x, s.z, s.angle, along < 3.4);
      return true;
    }
    for (const v of w.cold.vents) {
      if (v.state === 'rest' || !w.cold.inJet(v, p.x, p.z, 0.7)) continue;
      if (!this.sees(`j${v.id}/${Math.round(w.time / 3)}`)) continue;
      away(v.x, v.z, v.angle, v.state === 'blow');
      return true;
    }
    for (const s of w.shocks.rings) {
      const d = Math.hypot(p.x - s.x, p.z - s.z);
      if (s.hit || d < s.far || d > s.far + 1.1 || !this.sees(`o${s.id}`)) continue;
      // Through it, towards the middle.
      input.moveX = (s.x - p.x) / (d || 1);
      input.moveZ = (s.z - p.z) / (d || 1);
      if (p.dashCooldown <= 0) input.dash = true;
      else {
        input.moveX *= -1;
        input.moveZ *= -1;
      }
      return true;
    }
    const fight = w.realm?.bosses.find((b) => b.active);
    const body = fight?.body;
    if (body?.goesOn && body.state === 'recover') {
      const d = Math.hypot(p.x - body.x, p.z - body.z);
      if (d < 5.6 && this.sees(`g${Math.round((w.time - body.t) * 2)}`)) {
        const a = angleOf(p.x - body.x, p.z - body.z) + (w.field.distance(p.x, p.z) < 1.2 ? 1.3 : 0.2);
        input.moveX = Math.sin(a);
        input.moveZ = Math.cos(a);
        return true;
      }
    }
    if (body?.attack && (body.state === 'windup' || body.state === 'attack')) {
      const { kind, reach } = body.attack;
      const start = Math.round(w.time - body.t - (body.state === 'attack' ? body.windup : 0));
      const d = Math.hypot(p.x - body.x, p.z - body.z);
      const angle = angleOf(p.x - body.x, p.z - body.z);
      // Lines: to the side as soon as he has made up his mind.
      if (kind === 'line' && body.t > body.windup * body.attack.trackUntil && this.sees(`n${start}`)) {
        if (Math.abs(angleDelta(body.facing, angle)) < (d < 4 ? 1.2 : 0.25))
          away(body.x, body.z, body.facing, d < 5);
        return true;
      }
      // Never back into a blow that is still on its way.
      if (kind === 'swing' && body.state === 'attack' && d < reach + 2.4 && this.sees(`a${start}`)) {
        input.moveX = Math.sin(angle);
        input.moveZ = Math.cos(angle);
        return true;
      }
    }
    if (body?.attack?.kind === 'spin' && (body.state === 'windup' || body.state === 'attack')) {
      const start = body.t + (body.state === 'attack' ? body.windup : 0);
      const d = Math.hypot(p.x - body.x, p.z - body.z);
      if (d < body.attack.reach + 2 && this.sees(`w${Math.round(w.time - start)}`)) {
        const a = angleOf(p.x - body.x, p.z - body.z) + (w.field.distance(p.x, p.z) < 1.2 ? 0.9 : 0.25);
        input.moveX = Math.sin(a);
        input.moveZ = Math.cos(a);
        input.dash = d < body.attack.reach + 0.6 && body.state === 'attack' && p.dashCooldown <= 0;
        return true;
      }
    }
    if (!fight || !body || body.attack?.kind !== 'charge') return false;
    if (body.state !== 'windup' && body.state !== 'attack') return false;
    if (!this.sees(`r${Math.round(w.time - body.t - (body.state === 'attack' ? body.windup : 0))}`))
      return false;
    const d = Math.hypot(p.x - body.x, p.z - body.z);
    if (body.state === 'attack') {
      if (Math.abs(angleDelta(body.facing, angleOf(p.x - body.x, p.z - body.z))) < Math.min(1.2, 1.9 / d))
        away(body.x, body.z, body.facing, d < 4.5);
      return true;
    }
    // A pillar between them does the work.
    let best = 1e9;
    let go = { x: p.x, z: p.z };
    for (const q of fight.pillars) {
      if (!q.standing) continue;
      const a = angleOf(q.x - body.x, q.z - body.z);
      const at = { x: q.x + Math.sin(a) * 1.7, z: q.z + Math.cos(a) * 1.7 };
      const far = Math.hypot(at.x - p.x, at.z - p.z);
      if (far < best) {
        best = far;
        go = at;
      }
    }
    const far = Math.hypot(go.x - p.x, go.z - p.z);
    if (far > 0.25) {
      // Around the pillar, not into it.
      const block = fight.pillars.find((q) => q.standing && Math.hypot(q.x - p.x, q.z - p.z) < 1.35);
      const to = angleOf(go.x - p.x, go.z - p.z);
      const at = block ? angleDelta(to, angleOf(block.x - p.x, block.z - p.z)) : 9;
      const angle = Math.abs(at) < 1.2 ? to + at - (Math.sign(at) || 1) * 1.5 : to;
      input.moveX = Math.sin(angle);
      input.moveZ = Math.cos(angle);
    }
    return true;
  }
  /** The line of cold sweeps over the lake: behind a pillar, or through it at the last moment. */
  private shelter(w: World, input: PlayerInput): boolean {
    const p = w.player;
    const fight = w.realm?.bosses.find((b) => b.active);
    const body = fight?.body;
    if (!fight || !(body instanceof FrostWarden) || body.attack?.kind !== 'beam') return false;
    if (body.state !== 'windup' && body.state !== 'attack') return false;
    if (!this.sees(`x${Math.round(w.time - body.t - (body.state === 'attack' ? body.windup : 0))}`))
      return false;
    let best = 6.5;
    let go: { x: number; z: number } | null = null;
    for (const q of fight.pillars) {
      if (!q.standing) continue;
      const a = angleOf(q.x - body.x, q.z - body.z);
      const at = { x: q.x + Math.sin(a) * 1.35, z: q.z + Math.cos(a) * 1.35 };
      const far = Math.hypot(at.x - p.x, at.z - p.z);
      if (far < best && w.field.distance(at.x, at.z) > 0.4) {
        best = far;
        go = at;
      }
    }
    const angle = angleOf(p.x - body.x, p.z - body.z);
    if (body.state === 'attack' && body.beam.on && (!go || best > 0.8)) {
      // It comes from this side. Straight into it when it is close enough to jump through.
      const left = angleDelta(body.beam.angle, angle) * body.beam.side;
      const d = Math.hypot(p.x - body.x, p.z - body.z);
      if (left > 0 && left * d < 1.5 && p.dashCooldown <= 0) {
        input.moveX = Math.sin(angle - body.beam.side * 1.57);
        input.moveZ = Math.cos(angle - body.beam.side * 1.57);
        input.dash = true;
        return true;
      }
    }
    if (!go) return false;
    if (best < 0.22) return true;
    this.walkAround(w, go, input);
    if (best < 1.6 || (input.moveX === 0 && input.moveZ === 0)) {
      input.moveX = (go.x - p.x) / best;
      input.moveZ = (go.z - p.z) / best;
    }
    return true;
  }
  /** A shield in front, and nothing ready to break it: around it. */
  private circle(w: World, e: Enemy, input: PlayerInput): boolean {
    const p = w.player;
    if (e.def.role !== 'boss' || !e.guarding || p.heavyCooldown <= 0) return false;
    const a = angleOf(p.x - e.x, p.z - e.z);
    const off = angleDelta(e.facing, a);
    if (Math.abs(off) > 1.5 || !this.sees(`u${Math.round(w.time / 2)}`)) return false;
    const side = Math.sign(off) || 1;
    input.moveX = Math.sin(a + side * 1.75);
    input.moveZ = Math.cos(a + side * 1.75);
    if (p.dashCooldown <= 0 && e.state === 'approach') input.dash = true;
    return true;
  }
  play(w: World): PlayerInput {
    const { ride } = w.works;
    if (w.player.state === 'ride' && ride) {
      const input = idleInput();
      holdOn(ride, input);
      return input;
    }
    const input = this.think(w);
    this.loosen(w, input);
    keepDry(w, input);
    return input;
  }
  /** Runs against something and does not get anywhere: a few steps to the side, then once more. */
  private loosen(w: World, input: PlayerInput): void {
    const p = w.player;
    const s = this.stuck;
    const pushes = Math.hypot(input.moveX, input.moveZ) > 0.5 && p.state === 'free';
    if (Math.hypot(p.x - s.x, p.z - s.z) > 0.5 || w.time < s.at)
      Object.assign(s, { x: p.x, z: p.z, pushed: 0 });
    else if (pushes) s.pushed += w.time - s.at;
    s.at = w.time;
    if (s.pushed > 1.5) {
      s.pushed = 0;
      s.side = -s.side;
      s.until = w.time + 0.8;
    }
    if (w.time > s.until || !pushes || input.dash) return;
    [input.moveX, input.moveZ] = [
      input.moveZ * s.side - input.moveX * 0.3,
      -input.moveX * s.side - input.moveZ * 0.3,
    ];
  }
  private think(w: World): PlayerInput {
    const input = idleInput();
    const p = w.player;
    this.clickGap -= 1 / 60;
    if (p.chill.frozen > 0) {
      input.attack = this.clickGap <= 0;
      if (input.attack) this.clickGap = 0.16;
      return input;
    }
    if (fireStep((key) => this.sees(key), w, input)) return input;
    if (w.look === 4 && jungleStep((key) => this.sees(key), w, input, this.clickGap <= 0)) {
      if (input.attack || input.heavy) this.clickGap = 0.16;
      return input;
    }
    if (w.look === 5 && tombStep((key) => this.sees(key), w, input, this.clickGap <= 0)) {
      if (input.attack) this.clickGap = 0.16;
      return input;
    }
    if (this.shelter(w, input) || this.sidestep(w, input)) return input;
    let near = null;
    let best = 1e9;
    let rated = 1e9;
    /** Somebody is about to run through here. */
    let aside: number | null = null;
    let back: number | null = null;
    /** Spots where somebody comes down or goes off. */
    const jumps: [number, number, number, number][] = [];
    for (const e of w.enemies) {
      if (e.state === 'dead' || ((e.def.hot || e.def.plant) && e.def.role === 'boss' && !e.targetable))
        continue;
      if (outOfReach(e)) continue;
      const d = Math.hypot(e.x - p.x, e.z - p.z);
      // Ice held by a wraith is a waste of time: the wraith comes first.
      const rank =
        d + (e.ward && p.heavyCooldown > 0 ? 4 : 0) - (/frostWraith|cinderPriest/.test(e.def.kind) ? 2 : 0);
      if (rank < rated) {
        rated = rank;
        best = d;
        near = e;
      }
      if (e.attack?.kind === 'shoot' && e.state === 'windup') {
        // Out of the line as soon as it stands still.
        const a = angleDelta(e.facing, angleOf(p.x - e.x, p.z - e.z));
        const off = Math.sin(a) * d;
        if (
          e.t > e.windup * e.attack.trackUntil &&
          Math.abs(a) < 1 &&
          Math.abs(off) < 0.9 &&
          this.sees(`q${e.id}${Math.round(w.time - e.t)}`)
        )
          aside = e.facing + (off < 0 ? -1 : 1) * 1.57;
        continue;
      }
      if (e.attack?.kind === 'pounce' && (e.state === 'windup' || e.state === 'attack')) {
        if (this.sees(`p${e.id}${Math.round(w.time - e.t - (e.state === 'attack' ? e.windup : 0))}`))
          jumps.push([
            e.goal.x,
            e.goal.z,
            e.attack.reach * e.size,
            e.state === 'attack' ? e.attack.active - e.t : e.windup - e.t + e.attack.active,
          ]);
        continue;
      }
      if (runs(e) && (e.state === 'windup' || e.state === 'attack')) {
        const a = angleDelta(e.facing, angleOf(p.x - e.x, p.z - e.z));
        const away = Math.sin(a) * d;
        const seen = this.sees(`r${e.id}${Math.round(w.time - e.t - (e.state === 'attack' ? e.windup : 0))}`);
        if (seen && Math.abs(a) < 1.4 && Math.abs(away) < 1.7 && d < 9.5) {
          aside = e.facing + (away < 0 ? -1 : 1) * 1.57;
          if (
            p.dashCooldown <= 0 &&
            Math.abs(away) < 1.3 &&
            (e.state === 'attack' ? d < 4 : e.windup - e.t < 0.05)
          )
            input.dash = true;
        }
        continue;
      }
      if (e.attack?.kind === 'swoop' && e.state === 'attack') {
        // It comes in a straight line, so one jump to the side is enough, but only at the right moment.
        const off = Math.abs(angleDelta(e.facing, angleOf(p.x - e.x, p.z - e.z)));
        if (
          d < 3 &&
          off < 0.6 &&
          p.dashCooldown <= 0 &&
          this.sees(`e${e.id}${Math.round(w.time - e.t - e.windup)}`)
        ) {
          input.moveX = Math.cos(e.facing);
          input.moveZ = -Math.sin(e.facing);
          input.dash = true;
        }
        continue;
      }
      if (e.state !== 'windup' || !e.attack || e.attack.reach === 0) continue;
      if (
        /throw|crack|grasp|root[A-Z]|mend|sow|petals|mire|stalk|shards|bond|echo|bend|wisps|tear/.test(
          e.attack.kind,
        )
      )
        continue;
      if (e.attack.kind === 'detonate') {
        if (this.sees(`d${e.id}`)) jumps.push([e.x, e.z, e.attack.reach, e.windup - e.t]);
        continue;
      }
      const swoop = e.attack.kind === 'swoop';
      if (swoop && Math.abs(angleDelta(e.facing, angleOf(p.x - e.x, p.z - e.z))) > 0.25) continue;
      if (d < e.attack.reach + e.attack.lunge + 0.6 && this.sees(`e${e.id}${Math.round(w.time - e.t)}`)) {
        const left = e.windup - e.t + (swoop ? Math.max(0, d - 2) / 13 : 0);
        // No dash left in time: walk out of his reach.
        if (e.def.role === 'boss' && p.dashCooldown > left) back = angleOf(p.x - e.x, p.z - e.z);
        if (left < 0.08 && p.dashCooldown <= 0) {
          const a = angleOf(p.x - e.x, p.z - e.z) + (e.x > p.x ? 1 : -1) * (swoop ? 1.5 : 0.9);
          input.moveX = Math.sin(a);
          input.moveZ = Math.cos(a);
          input.dash = true;
        }
      }
    }
    aside ??= back;
    if (aside !== null) {
      input.moveX = Math.sin(aside);
      input.moveZ = Math.cos(aside);
      return input;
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
    for (const [x, z, r, left] of [...jumps, ...this.dangers(w)]) {
      const d = Math.hypot(p.x - x, p.z - z);
      if (d > r + 0.5) continue;
      const a = d > 0.1 ? angleOf(p.x - x, p.z - z) : 1;
      input.moveX = Math.sin(a);
      input.moveZ = Math.cos(a);
      if (left < 0.3 && p.dashCooldown <= 0) input.dash = true;
      return input;
    }
    if (p.health < p.maxHealth * 0.45 && p.potions > 0 && best > 2.6) input.potion = true;
    if (!near) {
      waitFor(w, input);
      return input;
    }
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
    } else if (this.circle(w, near, input)) {
      return input;
    } else if (this.clickGap <= 0) {
      if (
        p.heavyCooldown <= 0 &&
        (near.guarding || near.plates > 0 || near.ward || wantsHeavy(near) || this.strongIn >= 1)
      ) {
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
