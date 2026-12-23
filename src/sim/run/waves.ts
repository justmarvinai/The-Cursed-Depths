import { WAVES } from '../../content/balance.ts';
import type { EliteModifier } from '../../content/elites.ts';
import { ENEMIES, ENEMY_KINDS, type EnemyKind } from '../../content/enemies.ts';
import type { World } from '../world.ts';
import { type Group, planEncounter } from './encounter.ts';

interface Pending {
  kind: EnemyKind;
  x: number;
  z: number;
  elite?: EliteModifier;
}

/** Endless waves for practising combat. */
export class WaveDirector {
  wave = 0;
  phase: 'break' | 'fight' | 'travel' = 'break';
  enabled = true;
  /** Rooms to visit in turn. Empty: stay here. */
  route: readonly string[] = [];
  private stop = 0;
  private timer: number = WAVES.introDelay;
  private readonly pending: Pending[] = [];

  get remaining(): number {
    return this.pending.length;
  }

  /** The room the player is in, or on the way to. */
  get goal(): string {
    return this.route[this.stop] ?? '';
  }

  /** Starts a certain wave right away (developer menu). */
  jumpTo(wave: number): void {
    this.wave = Math.max(0, wave - 1);
    this.pending.length = 0;
    this.phase = 'break';
    this.timer = 0.4;
  }

  /** The player is in the next room. */
  arrive(): void {
    this.pending.length = 0;
    this.phase = 'break';
    this.timer = WAVES.arriveDelay;
  }

  /** Continue the route from this room on. */
  startAt(room: string): void {
    this.stop = Math.max(0, this.route.indexOf(room));
  }

  step(world: World, dt: number): void {
    if (!this.enabled || world.player.state === 'dead' || this.phase === 'travel') return;
    this.timer -= dt;
    if (this.phase === 'break') {
      if (this.timer > 0) return;
      this.wave++;
      world.floor = Math.min(10, 1 + Math.floor((this.wave - 1) / WAVES.perDepth));
      this.phase = 'fight';
      this.plan(world);
      this.timer = 0;
      world.hazards.refill();
      world.emit({ type: 'waveStart', wave: this.wave });
      return;
    }
    const alive = world.aliveCount;
    if (this.pending.length > 0) {
      if (this.timer <= 0 && alive < WAVES.maxActive) {
        const next = this.pending.shift();
        if (next) world.spawn(next.kind, next.x, next.z, next.elite ? { elite: next.elite } : {});
        this.timer = WAVES.spawnGap;
      }
      return;
    }
    if (alive > 0) return;
    this.phase = 'break';
    this.timer = WAVES.breakTime;
    world.emit({ type: 'waveCleared', wave: this.wave });
    world.player.heal(world, world.player.maxHealth * WAVES.healBetween);
    if (this.wave % WAVES.perRoom !== 0) return;
    world.player.addPotion();
    if (this.route.length < 2) return;
    this.stop = (this.stop + 1) % this.route.length;
    this.phase = 'travel';
    world.emit({ type: 'roomDone', next: this.route[this.stop] });
  }

  private groups(world: World): Group[] {
    const n = this.wave;
    if (n === 1) return [{ kind: 'rat', count: 3 }];
    if (n === 2)
      return [
        { kind: 'miner', count: 1 },
        { kind: 'miner', count: 1 },
      ];
    const kinds = ENEMY_KINDS.filter((k) => ENEMIES[k].fromWave <= n);
    const lead = kinds.find((k) => ENEMIES[k].fromWave === n);
    return planEncounter(world.encounterRng, {
      budget: WAVES.budget(n),
      kinds,
      elite: n >= WAVES.eliteFrom && (n - WAVES.eliteFrom) % 2 === 0 && !lead,
      ...(lead ? { lead } : {}),
    });
  }

  private plan(world: World): void {
    const used = new Set<number>();
    for (const g of this.groups(world)) {
      const def = ENEMIES[g.kind];
      const spot = this.pickSpawn(world, used);
      const turn = world.encounterRng.range(0, 6.28);
      for (let i = 0; i < g.count; i++) {
        const a = turn + (i / g.count) * 6.28;
        const r = g.count > 1 ? 0.75 : 0;
        const body = { x: spot[0] + Math.cos(a) * r, z: spot[1] + Math.sin(a) * r };
        world.field.resolve(body, def.radius + 0.1);
        this.pending.push({ kind: g.kind, x: body.x, z: body.z, ...(g.elite ? { elite: g.elite } : {}) });
      }
    }
  }

  /** Never right next to the player, and not twice at the same place if avoidable. */
  private pickSpawn(world: World, used: Set<number>): readonly [number, number] {
    const spots = world.map.spawns;
    const free: number[] = [];
    let farthest = 0;
    let far = -1;
    for (let i = 0; i < spots.length; i++) {
      const d = Math.hypot(spots[i][0] - world.player.x, spots[i][1] - world.player.z);
      if (d > far) {
        far = d;
        farthest = i;
      }
      if (d > 4.5 && !used.has(i)) free.push(i);
    }
    const i = free.length > 0 ? world.encounterRng.pick(free) : farthest;
    used.add(i);
    return spots[i];
  }
}
