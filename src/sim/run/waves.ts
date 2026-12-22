import { WAVES } from '../../content/balance.ts';
import { ENEMIES, type EnemyKind } from '../../content/enemies.ts';
import type { World } from '../world.ts';

interface Pending {
  kind: EnemyKind;
  x: number;
  z: number;
}

/** Endless waves for practising combat. */
export class WaveDirector {
  wave = 0;
  phase: 'break' | 'fight' = 'break';
  enabled = true;
  private timer: number = WAVES.introDelay;
  private readonly pending: Pending[] = [];

  get remaining(): number {
    return this.pending.length;
  }

  /** Starts a certain wave right away (developer menu). */
  jumpTo(wave: number): void {
    this.wave = Math.max(0, wave - 1);
    this.pending.length = 0;
    this.phase = 'break';
    this.timer = 0.4;
  }

  step(world: World, dt: number): void {
    if (!this.enabled || world.player.state === 'dead') return;
    this.timer -= dt;
    if (this.phase === 'break') {
      if (this.timer > 0) return;
      this.wave++;
      this.phase = 'fight';
      this.plan(world);
      this.timer = 0;
      world.emit({ type: 'waveStart', wave: this.wave });
      return;
    }
    const alive = world.aliveCount;
    if (this.pending.length > 0) {
      if (this.timer <= 0 && alive < WAVES.maxActive) {
        const next = this.pending.shift();
        if (next) world.spawn(next.kind, next.x, next.z);
        this.timer = WAVES.spawnGap;
      }
      return;
    }
    if (alive === 0) {
      this.phase = 'break';
      this.timer = WAVES.breakTime;
      world.emit({ type: 'waveCleared', wave: this.wave });
      world.player.heal(world, world.player.maxHealth * WAVES.healBetween);
    }
  }

  private plan(world: World): void {
    const groups: EnemyKind[] = [];
    if (this.wave === 1) groups.push('rat');
    else if (this.wave === 2) groups.push('miner', 'miner');
    else if (this.wave === 3) groups.push('miner', 'rat', 'miner');
    else {
      let budget = WAVES.budget(this.wave);
      const ratPack = ENEMIES.rat.cost * ENEMIES.rat.packSize;
      while (budget >= ENEMIES.miner.cost) {
        const rats = budget >= ratPack && world.encounterRng.chance(0.42);
        groups.push(rats ? 'rat' : 'miner');
        budget -= rats ? ratPack : ENEMIES.miner.cost;
      }
    }
    const used = new Set<number>();
    for (const kind of groups) {
      const spot = this.pickSpawn(world, used);
      const pack = ENEMIES[kind].packSize;
      const turn = world.encounterRng.range(0, 6.28);
      for (let i = 0; i < pack; i++) {
        const a = turn + (i / pack) * 6.28;
        const r = pack > 1 ? 0.75 : 0;
        const body = { x: spot[0] + Math.cos(a) * r, z: spot[1] + Math.sin(a) * r };
        world.field.resolve(body, ENEMIES[kind].radius + 0.1);
        this.pending.push({ kind, x: body.x, z: body.z });
      }
    }
  }

  /** Never right next to the player, and not twice at the same place if avoidable. */
  private pickSpawn(world: World, used: Set<number>): readonly [number, number] {
    const spots = world.template.spawns;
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
