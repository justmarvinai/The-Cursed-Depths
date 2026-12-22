import { PLAYER } from '../content/balance.ts';
import type { EnemyKind } from '../content/enemies.ts';
import { RAIL_HUB, type RoomTemplate } from '../content/rooms.ts';
import { Rng } from '../shared/rng.ts';
import { Director } from './ai/director.ts';
import { FlowField } from './ai/flow.ts';
import type { SimEvent } from './core/events.ts';
import type { PlayerInput } from './core/input.ts';
import { CORPSE_TIME, Enemy } from './entities/enemy.ts';
import { Player } from './entities/player.ts';
import { RoomField } from './room/field.ts';
import { WaveDirector } from './run/waves.ts';

export const STEP = 1 / 60;

/** Separate random streams, so an extra roll in one place never changes another. */
const STREAM = { encounters: 1, combat: 2, ai: 3 } as const;

export class World {
  readonly seed: number;
  readonly template: RoomTemplate;
  readonly field: RoomField;
  readonly flow: FlowField;
  readonly player = new Player();
  readonly enemies: Enemy[] = [];
  readonly director = new Director();
  readonly waves = new WaveDirector();
  readonly encounterRng: Rng;
  readonly combatRng: Rng;
  readonly aiRng: Rng;
  readonly cheats = { godMode: false, oneHitKills: false, used: false };
  layer = 1;
  floor = 1;
  time = 0;
  tick = 0;
  kills = 0;
  private nextId = 1;
  private events: SimEvent[] = [];

  constructor(seed: number, template: RoomTemplate = RAIL_HUB, field = new RoomField(template)) {
    this.seed = seed;
    this.template = template;
    this.field = field;
    this.flow = new FlowField(field);
    this.encounterRng = new Rng(seed, STREAM.encounters);
    this.combatRng = new Rng(seed, STREAM.combat);
    this.aiRng = new Rng(seed, STREAM.ai);
    this.player.x = this.player.px = template.start[0];
    this.player.z = this.player.pz = template.start[1];
  }

  get aliveCount(): number {
    let n = 0;
    for (const e of this.enemies) if (e.state !== 'dead') n++;
    return n;
  }

  emit(event: SimEvent): void {
    this.events.push(event);
  }

  /** Hands over everything that happened since the last call. */
  drainEvents(): SimEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  spawn(kind: EnemyKind, x: number, z: number): Enemy {
    const e = new Enemy(this, this.nextId++, kind, x, z);
    this.enemies.push(e);
    return e;
  }

  onEnemyKilled(): void {
    this.kills++;
  }

  step(input: PlayerInput): void {
    this.tick++;
    const wasAlive = this.player.state !== 'dead';
    if (wasAlive) this.time += STEP;
    this.player.step(this, input, STEP);
    if (this.tick % 10 === 1) this.flow.update(this.player.x, this.player.z);
    this.director.step(this, STEP);
    for (const e of this.enemies) e.step(this, STEP);
    this.separate();
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.state === 'dead' && e.t > CORPSE_TIME) this.enemies.splice(i, 1);
    }
    this.waves.step(this, STEP);
    if (wasAlive && this.player.state === 'dead')
      this.emit({ type: 'gameOver', wave: this.waves.wave, kills: this.kills, time: this.time });
  }

  /** Bodies do not overlap. A dash and a leap go through, so nobody gets stuck in a crowd. */
  private separate(): void {
    const p = this.player;
    for (let i = 0; i < this.enemies.length; i++) {
      const a = this.enemies[i];
      if (a.state === 'dead' || a.state === 'spawn') continue;
      const leaping = a.state === 'attack' && a.def.role === 'swarm';
      for (let j = i + 1; j < this.enemies.length; j++) {
        const b = this.enemies[j];
        if (b.state === 'dead' || b.state === 'spawn' || leaping) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const d = Math.hypot(dx, dz);
        const min = a.def.radius + b.def.radius;
        if (d >= min || d < 1e-5) continue;
        const share = b.def.mass / (a.def.mass + b.def.mass);
        const push = (min - d) / d;
        this.field.move(a, -dx * push * share, -dz * push * share, a.def.radius);
        this.field.move(b, dx * push * (1 - share), dz * push * (1 - share), b.def.radius);
      }
      if (p.state === 'dash' || p.state === 'dead' || leaping) continue;
      const dx = p.x - a.x;
      const dz = p.z - a.z;
      const d = Math.hypot(dx, dz);
      const min = a.def.radius + PLAYER.radius;
      if (d >= min || d < 1e-5) continue;
      const share = a.def.mass / (a.def.mass + 1.4);
      const push = (min - d) / d;
      this.field.move(p, dx * push * share, dz * push * share, PLAYER.radius);
      this.field.move(a, -dx * push * (1 - share), -dz * push * (1 - share), a.def.radius);
    }
  }
}
