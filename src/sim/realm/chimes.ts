import type { GameMap } from '../../content/map.ts';
import { CHIME, CHIMES, type Voice } from '../../content/wonders.ts';
import type { World } from '../world.ts';

export interface Chime {
  readonly prop: number;
  readonly x: number;
  readonly z: number;
  readonly voice: Voice;
  readonly reach: number;
  /** Place in the row of notes: large crystals sing low. */
  readonly note: number;
  /** Seconds since it has sung. */
  since: number;
}

const KEY = -20_000;

/** Crystals sing when a blade touches them, and others that stand close by answer. */
export class Chimes {
  readonly list: Chime[] = [];
  /** Sound on its way to somebody who will answer. */
  private readonly waves: { to: Chime; t: number; loud: number }[] = [];

  constructor(map: GameMap) {
    map.props.forEach((p, prop) => {
      const kind = CHIMES[p.kind];
      if (!kind || (p.y ?? 0) > 1.2) return;
      const scale = p.scale ?? 1;
      const place = Math.abs(Math.round(p.x * 7.3 + p.z * 3.1)) % 3;
      const low = Math.round((1.5 - Math.min(1.5, scale)) * 5);
      const note = Math.min(CHIME.notes.length - 1, Math.max(0, low + place - 1));
      const { voice, reach } = kind;
      this.list.push({ prop, x: p.x, z: p.z, voice, reach: reach * scale, note, since: 99 });
    });
  }

  strike(world: World, within: (x: number, z: number, room: number) => boolean, done: Set<number>): boolean {
    let felt = false;
    this.list.forEach((c, i) => {
      if (done.has(KEY - i) || !within(c.x, c.z, c.reach)) return;
      done.add(KEY - i);
      felt = true;
      if (c.since > 0.25) this.sing(world, c, 1);
    });
    return felt;
  }

  private sing(world: World, c: Chime, loud: number): void {
    const { x, z, voice, note, prop } = c;
    c.since = 0;
    world.emit({ type: 'chime', x, z, voice, note, prop, loud });
    const next = loud * CHIME.quieter;
    if (next < CHIME.least) return;
    for (const to of this.list) {
      const d = Math.hypot(to.x - x, to.z - z);
      if (d > CHIME.hears || to.since < CHIME.rests || this.waves.some((w) => w.to === to)) continue;
      this.waves.push({ to, t: d / CHIME.speed, loud: next });
    }
  }

  step(world: World, dt: number): void {
    for (const c of this.list) c.since += dt;
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i];
      w.t -= dt;
      if (w.t > 0) continue;
      this.waves.splice(i, 1);
      this.sing(world, w.to, w.loud);
    }
  }
}
