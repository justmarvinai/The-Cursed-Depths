import { CHAMPIONS } from '../../content/champions.ts';
import type { EnemyKind } from '../../content/enemies.ts';
import { XP } from '../../content/progress.ts';
import { HORDE } from '../../content/realm.ts';
import { SIEGE } from '../../content/works/numbers.ts';
import type { SiegeSpot } from '../../content/works/types.ts';
import { Rng } from '../../shared/rng.ts';
import { gainXp } from '../items/actions.ts';
import { hash } from '../realm/packs.ts';
import { type Comer, leftOver } from '../run/again.ts';
import { type Group, planEncounter } from '../run/encounter.ts';
import type { World } from '../world.ts';

export const siegeBar = (siege: string, i: number): string => `${siege}/${i}`;

/** Wave after wave in one big hall. It begins when somebody blows the horn, and nobody leaves before the end. */
export class Siege {
  readonly spot: SiegeSpot;
  phase: 'wait' | 'intro' | 'fight' | 'won' = 'wait';
  /** The wave that is running, counted from 0. */
  wave = 0;
  /** Where the next attempt begins. */
  private from = 0;
  timer = 0;
  /** Enemies of this wave that still live or are on their way, and how many there were. */
  left = 0;
  total = 0;
  private rng: Rng;
  /** Seconds until the next stone falls. */
  private drops = 1;
  private readonly pending: Comer[] = [];
  /** Who was left of the wave that was too much. */
  private rest: readonly Group[] | null = null;

  constructor(spot: SiegeSpot, seed: number, won: boolean) {
    this.spot = spot;
    this.rng = new Rng(hash(`${seed}/${spot.id}`), 12);
    if (won) this.phase = 'won';
  }

  get active(): boolean {
    return this.phase === 'intro' || this.phase === 'fight';
  }

  private lock(world: World, closed: boolean): void {
    this.spot.bars.forEach((_, i) => {
      world.field.setClosed(siegeBar(this.spot.id, i), closed);
    });
  }

  begin(world: World): void {
    if (this.phase !== 'wait') return;
    this.phase = 'intro';
    this.timer = SIEGE.intro;
    this.wave = this.from;
    this.lock(world, true);
    this.say(world, 'begins');
  }

  private say(world: World, what: 'begins' | 'wave' | 'cleared' | 'won' | 'reset'): void {
    const { id, x, z, waves } = this.spot;
    world.emit({ type: 'siege', siege: id, what, wave: this.wave + 1, of: waves.length, x, z });
  }

  step(world: World, dt: number): void {
    if (!this.active) return;
    const p = world.player;
    this.timer -= dt;
    if (this.phase === 'intro') {
      if (this.timer > 0) return;
      this.phase = 'fight';
      this.plan(world);
      this.say(world, 'wave');
      return;
    }
    if (this.spot.waves[this.wave].style === 'rain') this.rain(world, dt);
    let alive = 0;
    for (const e of world.enemies) if (!e.home && e.state !== 'dead') alive++;
    this.left = alive + this.pending.length;
    if (this.pending.length > 0) {
      if (this.timer > 0 || alive >= SIEGE.most) return;
      const next = this.pending.shift();
      if (next)
        world.spawn(next.kind, next.x, next.z, {
          floor: world.floor,
          ...(next.elite ? { elite: next.elite } : {}),
          ...(next.champion ? { champion: next.champion } : {}),
        });
      this.timer = this.spot.waves[this.wave].style === 'stream' ? SIEGE.stream : SIEGE.gap;
      return;
    }
    if (alive > 0 || p.state === 'dead') return;
    this.wave++;
    if (this.wave % SIEGE.potion === 0) world.dropPotion(this.spot.x, this.spot.z + 1.6);
    if (this.wave < this.spot.waves.length) {
      this.phase = 'intro';
      this.timer = SIEGE.between;
      this.say(world, 'cleared');
      return;
    }
    this.phase = 'won';
    this.lock(world, false);
    this.say(world, 'won');
    gainXp(world, XP.seal * 1.5);
  }

  /** Whoever shouts so loud in here loosens the ceiling. */
  private rain(world: World, dt: number): void {
    this.drops -= dt;
    if (this.drops > 0) return;
    const { player: p } = world;
    const { rng } = this;
    this.drops = rng.range(...SIEGE.drops);
    const near = rng.chance(0.55);
    const [x0, z0, x1, z1] = this.spot.hall;
    if (near) world.hazards.dropAt(world, p.x + rng.range(-1.2, 1.2), p.z + rng.range(-1.2, 1.2));
    else world.hazards.dropAt(world, rng.range(x0 + 3, x1 - 3), rng.range(z0 + 3, z1 - 3));
  }

  /** The player fell. The next try goes on with whoever was left of this wave. */
  reset(world: World): void {
    if (!this.active) return;
    // In the pause between two waves nobody is left, and the next one comes whole.
    this.rest = this.phase === 'fight' ? leftOver(world, this.pending) : this.rest;
    this.phase = 'wait';
    this.from = this.wave;
    this.pending.length = 0;
    this.left = this.total = 0;
    this.lock(world, false);
    this.say(world, 'reset');
  }

  private plan(world: World): void {
    const { spot, rng } = this;
    const wave = spot.waves[this.wave];
    const crowd = HORDE.waves(world.danger);
    const again = this.rest?.length ? this.rest : null;
    this.rest = null;
    const groups: readonly Group[] =
      again ??
      planEncounter(rng, {
        budget: wave.budget * crowd,
        crowd,
        kinds: wave.kinds,
        elite: wave.elite ?? false,
      });
    const p = world.player;
    const far = [...spot.spawns].sort(
      (a, b) => Math.hypot(b[0] - p.x, b[1] - p.z) - Math.hypot(a[0] - p.x, a[1] - p.z),
    );
    const from = rng.int(0, spot.spawns.length - 1);
    let n = 0;
    const doors = (): readonly [number, number] => {
      n++;
      if (wave.style === 'ring') return spot.spawns[n % spot.spawns.length];
      if (wave.style === 'rush') return far[n % 2];
      if (wave.style === 'stream') return spot.spawns[(from + (n % 3)) % spot.spawns.length];
      return far[n % Math.max(1, far.length - 1)];
    };
    const put = (kind: EnemyKind, more: Pick<Comer, 'elite' | 'champion'> = {}): void => {
      const [x, z] = doors();
      const at = { x: x + rng.range(-1.2, 1.2), z: z + rng.range(-1.2, 1.2) };
      world.field.resolve(at, 0.6, false, true);
      this.pending.push({ kind, x: at.x, z: at.z, ...more });
    };
    for (const { kind, count, elite, champion } of groups)
      for (let i = 0; i < count; i++)
        put(kind, { ...(elite ? { elite } : {}), ...(champion ? { champion } : {}) });
    if (wave.style !== 'rush') rng.shuffle(this.pending);
    if (!again && wave.champion && spot.champion)
      put(CHAMPIONS[spot.champion].kind, { champion: spot.champion });
    this.total = this.left = this.pending.length;
    this.timer = 0;
  }
}
