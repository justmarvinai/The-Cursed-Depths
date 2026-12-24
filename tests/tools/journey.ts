import { Bot } from '../../src/app/bot.ts';
import { keepDry } from '../../src/app/botFire.ts';
import { UPGRADES, type Upgrade } from '../../src/content/realm.ts';
import { idleInput, type PlayerInput } from '../../src/sim/core/input.ts';
import type { Fallen } from '../../src/sim/items/loot.ts';
import { openLayer } from '../../src/sim/realm/layers.ts';
import { STEP, World } from '../../src/sim/world.ts';
import type { Style } from './styles.ts';

/** Size of one square of the walking map, in metres. */
const CELL = 0.5;
const CLEAR = 0.6;
const NARROW = 0.44;

/** The way through the mine, roughly as a player would find it. */
export const ROUTE = [
  'chest-adit-south',
  'crack-adit',
  'chest-adit-secret',
  'keep-lamp',
  'chest-hub-south',
  'keep-whistle',
  'chest-hub-yard',
  'camp-powder',
  'seal-powder',
  'chest-powder-seal',
  'camp-powder',
  'camp-crossing',
  'chest-crossing-west',
  'chest-spike-west',
  'keep-boots',
  'chest-spike-south',
  'camp-crossing',
  'chest-fallen-south',
  'seal-fallen',
  'chest-fallen-seal',
  'gate-adit',
  'camp-sump',
  'chest-sump-west',
  'chest-sump-quarters',
  'keep-letter',
  'chest-shaft-west',
  'seal-shaft',
  'chest-shaft-seal',
  'chest-shaft-east',
  'camp-crystal',
  'chest-crystal-east',
  'gate-foreman',
  'camp-foreman',
  'boss-foreman',
  'grave-foreman',
  'gate-grave',
  'exit',
] as const;

/** The way through the Frost Caverns. */
export const FROST_ROUTE = [
  'chest-landing-west',
  'keep-mitten',
  'crack-landing',
  'chest-landing-secret',
  'camp-landing',
  'chest-gallery-north',
  'keep-cup',
  'chest-gallery-low',
  'camp-expedition',
  'chest-expedition-tent',
  'keep-diary',
  'crack-expedition',
  'chest-expedition-secret',
  'camp-expedition',
  'chest-lake-bank',
  'keep-skate',
  'seal-lake',
  'chest-lake-seal',
  'gate-lake',
  'camp-glass',
  'chest-glass-north',
  'chest-glass-south',
  'keep-harmonica',
  'camp-glass',
  'chest-web-south',
  'chest-web-larder',
  'keep-goggles',
  'seal-web',
  'chest-web-seal',
  'gate-web',
  'chest-shift-east',
  'keep-tag',
  'chest-shift-west',
  'camp-breath',
  'chest-breath-south',
  'keep-compass',
  'seal-breath',
  'chest-breath-seal',
  'camp-quarry',
  'chest-quarry-east',
  'chest-quarry-south',
  'keep-portrait',
  'crack-quarry',
  'chest-quarry-secret',
  'gate-warden',
  'camp-warden',
  'boss-warden',
  'grave-warden',
  'gate-grave-2',
  'exit',
] as const;
/** The way through the Lava Chambers. What lies behind a stream is left out: a traveller never jumps. */
export const LAVA_ROUTE = [
  'camp-stair',
  'keep-rope',
  'crack-stair',
  'chest-stair-secret',
  'chest-organ-north',
  'keep-tongs',
  'seal-river',
  'chest-river-seal',
  'keep-flask',
  'camp-foundry',
  'chest-foundry-south',
  'crack-foundry',
  'chest-foundry-secret',
  'gate-stair',
  'camp-foundry',
  'chest-mouths-west',
  'camp-mouths',
  'keep-coin',
  'gate-river',
  'seal-ash',
  'chest-ash-seal',
  'keep-collar',
  'camp-mouths',
  'camp-chapel',
  'keep-candle',
  'chest-chapel-crypt',
  'crack-chapel',
  'chest-chapel-secret',
  'camp-toll',
  'chest-causeway-east',
  'camp-slag',
  'keep-key',
  'chest-slag-south',
  'seal-slag',
  'chest-slag-seal',
  'camp-slag',
  'gate-hearth',
  'camp-hearth',
  'boss-flameColossus',
  'grave-flameColossus',
  'gate-grave-3',
  'exit',
] as const;
/** The way through the Enchanted Jungle. Chests behind green water are left out: a traveller never jumps. */
export const JUNGLE_ROUTE = [
  'chest-gate-west',
  'keep-seedling',
  'camp-gate',
  'chest-ferns-north',
  'keep-herbs',
  'camp-tree',
  'keep-spoon',
  'chest-tree-nook',
  'gate-tree',
  'crack-tree',
  'chest-tree-secret',
  'camp-tree',
  'keep-mirror',
  'chest-ponds-nook',
  'seal-ponds',
  'chest-ponds-seal',
  // The lever of the gate is on its other side, and the long way round leads past this fire.
  'camp-caps',
  'gate-ponds',
  'camp-caps',
  'keep-pillow',
  'chest-caps-north',
  'chest-caps-nook',
  'camp-caps',
  'keep-boot',
  'chest-snares-nook',
  'seal-snares',
  'chest-snares-seal',
  'camp-gardens',
  'keep-petal',
  'chest-gardens-east',
  'chest-gardens-nook',
  'crack-gardens',
  'chest-gardens-secret',
  'camp-mire',
  'chest-mire-east',
  'camp-thorns',
  'keep-shears',
  'chest-thorns-south',
  'chest-thorns-nook',
  'seal-thorns',
  'chest-thorns-seal',
  'camp-thorns',
  'gate-heart',
  'camp-heart',
  'boss-ancientRoot',
  'grave-ancientRoot',
  'gate-grave-4',
  'exit',
] as const;
/** The way through the tomb. Chests on islands in the void are left out: a traveller never jumps. */
export const ORIGIN_ROUTE = [
  'crack-door',
  'chest-door-secret',
  'camp-door',
  'keep-matches',
  'chest-door-chapel',
  'chest-names-west',
  'camp-names',
  'chest-names-nook',
  'keep-chalk',
  'camp-names',
  'seal-watch',
  'chest-watch-seal',
  'keep-helmet',
  'chest-watch-nook',
  'camp-candles',
  'keep-wick',
  'chest-gallery-nook',
  'crack-gallery',
  'chest-gallery-secret',
  'gate-gallery',
  'camp-candles',
  'camp-shift',
  'keep-bell',
  'chest-shift-north',
  'camp-shift',
  'seal-bones',
  'chest-bones-seal',
  'chest-bones-nook',
  'keep-tally',
  'gate-bones',
  'crack-bones',
  'chest-bones-secret',
  'camp-echoes',
  'chest-echoes-mine',
  'chest-echoes-green',
  'keep-tune',
  'camp-echoes',
  'camp-nave',
  'chest-nave-apse',
  'keep-plumb',
  'crack-nave',
  'chest-nave-secret',
  'camp-nave',
  'seal-graves',
  'chest-graves-seal',
  'chest-graves-nook',
  'keep-can',
  'camp-nave',
  'gate-chamber',
  'camp-last',
  'boss-unquietOne',
] as const;
export const ROUTES: readonly (readonly string[])[] = [
  ROUTE,
  FROST_ROUTE,
  LAVA_ROUTE,
  JUNGLE_ROUTE,
  ORIGIN_ROUTE,
];

/** The same hero, one layer deeper. */
export function deeper(world: World): World {
  const to = openLayer(world.layer + 1);
  if (!world.realm) throw new Error('no realm');
  const run = world.realm.elsewhere(world, to);
  return new World(run.seed, to.map, to.field, run);
}

export interface Leg {
  goal: string;
  deaths: number;
  /** Seconds. */
  time: number;
  gold: number;
}

/** Walks the whole mine without a screen: for tests and for balancing. */
export class Traveller {
  readonly legs: Leg[] = [];
  private readonly bot: Bot;
  private readonly world: World;
  private readonly cols: number;
  private readonly rows: number;
  private readonly far: Float32Array;
  private goalX = 0;
  private goalZ = 0;
  private breaking = false;
  private down = false;
  private stuck = 0;
  private lastX = 0;
  private lastZ = 0;
  /** Called after every step, before the events are thrown away. */
  onStep: (world: World) => void = () => {};
  private readonly style: Style | null;

  constructor(world: World, skill: number, seed = 7, style: Style | null = null) {
    this.style = style;
    this.world = world;
    this.bot = new Bot(skill, seed);
    this.bot.heavies = style?.heavies ?? 0.12;
    this.cols = Math.ceil(world.map.bounds[2] / CELL);
    this.rows = Math.ceil(world.map.bounds[3] / CELL);
    this.far = new Float32Array(this.cols * this.rows);
  }

  private spot(id: string): { x: number; z: number } {
    const { realm } = this.world;
    if (!realm) throw new Error('no realm');
    const { exit } = realm.data;
    if (id === 'exit' && exit) return { x: exit[0], z: exit[1] + 2.6 };
    const boss = realm.bosses.find(
      (b) => id.endsWith(b.spot.id) && !id.startsWith('gate') && !id.startsWith('camp'),
    );
    if (boss) {
      const [x0, , x1, z1] = boss.spot.hall;
      return id.startsWith('grave') ? boss.seal : { x: (x0 + x1) / 2, z: z1 - 1.5 };
    }
    const gate = realm.data.gates.find((g) => g.id === id);
    if (gate)
      return gate.lever
        ? { x: gate.lever[0], z: gate.lever[1] }
        : gate.turn === 90
          ? { x: gate.x + 1.6, z: gate.z }
          : { x: gate.x, z: gate.z + (id === 'gate-heart' ? -1.6 : 1.6) };
    const all = [...realm.camps, ...realm.chests, ...realm.keepsakes, ...realm.cracks, ...realm.ambushes];
    const found = all.find((t) => t.spot.id === id)?.spot;
    if (!found) throw new Error(`unknown goal ${id}`);
    return found;
  }

  /** Is this goal reached for good? */
  private done(id: string): boolean {
    const { realm } = this.world;
    if (!realm) return true;
    if (id === 'exit') return this.down;
    if (id.startsWith('boss')) return realm.bosses.some((b) => b.record.won);
    if (id.startsWith('grave')) return realm.bosses.some((b) => b.record.taken);
    if (id.startsWith('camp'))
      return realm.camp === id && this.world.player.health === this.world.player.maxHealth;
    if (id.startsWith('seal')) return realm.ambushes.some((a) => a.spot.id === id && a.phase === 'won');
    return [...realm.chests, ...realm.keepsakes, ...realm.cracks, ...realm.gates].some(
      (t) => t.spot.id === id && t.done,
    );
  }

  /** Metres to everything that a traveller does not touch: rock, lava and poison water. */
  private room(x: number, z: number): number {
    const { field } = this.world;
    return Math.min(field.dry(x, z), -field.bogDistance(x, z));
  }

  /** Does something here wait for feet? */
  private bites(x: number, z: number): boolean {
    const { vines, snappers, puffs } = this.world.wild;
    const { rifts, wells } = this.world.gloom;
    const close = (list: readonly { x: number; z: number }[], r: number): boolean =>
      list.some((t) => Math.abs(t.x - x) < r && Math.hypot(t.x - x, t.z - z) < r);
    return (
      close(vines, 1.3) || close(snappers, 1.5) || close(puffs, 1.9) || close(rifts, 2) || close(wells, 2.6)
    );
  }

  /** How far every square is from the goal. */
  private chart(x: number, z: number): void {
    const { far, cols, rows } = this;
    const { field } = this.world;
    this.goalX = x;
    this.goalZ = z;
    far.fill(1e9);
    const queue: number[] = [];
    // Goals may be solid, so the walk ends next to them.
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++)
        if (Math.hypot(c * CELL - x, r * CELL - z) < 1.7 && this.room(c * CELL, r * CELL) > CLEAR * 0.7) {
          far[r * cols + c] = 0;
          queue.push(r * cols + c);
        }
    // First the wide ways, around plants that bite. Narrow gaps lead out to them, never into them.
    // What is left then lies behind a stream of poison, and only a dash leads there.
    for (const [room, careful, wet] of [
      [CLEAR, true, false],
      [NARROW, false, false],
      [NARROW, false, true],
    ] as const)
      for (let i = 0; i < queue.length; i++) {
        const q = queue[i];
        for (const j of [q - 1, q + 1, q - cols, q + cols]) {
          if (j < 0 || j >= far.length || far[j] < 1e9) continue;
          const [x, z] = [(j % cols) * CELL, Math.floor(j / cols) * CELL];
          if ((wet ? field.dry(x, z) : this.room(x, z)) < room || (careful && this.bites(x, z))) continue;
          far[j] = far[q] + 1;
          queue.push(j);
        }
      }
  }

  private step(): void {
    const { world } = this;
    const p = world.player;
    const input: PlayerInput = idleInput();
    // The closest square of the walking map, then downhill from there.
    const cx = Math.round(p.x / CELL);
    const cz = Math.round(p.z / CELL);
    let here = -1;
    let near = 1e9;
    for (let r = cz - 7; r <= cz + 7; r++)
      for (let c = cx - 7; c <= cx + 7; c++) {
        const i = r * this.cols + c;
        const d = Math.hypot(c * CELL - p.x, r * CELL - p.z);
        if (this.far[i] < 1e9 && d < near) {
          near = d;
          here = i;
        }
      }
    if (here < 0 || near > 1.2) {
      this.hop();
      return;
    }
    let best = this.far[here];
    if (near < CELL)
      for (const j of [here - 1, here + 1, here - this.cols, here + this.cols])
        if (this.far[j] < best) {
          best = this.far[j];
          here = j;
        }
    input.moveX = (here % this.cols) * CELL - p.x;
    input.moveZ = Math.floor(here / this.cols) * CELL - p.z;
    const l = Math.hypot(input.moveX, input.moveZ);
    if (l > 0.01) {
      input.moveX /= l;
      input.moveZ /= l;
    }
    input.aimX = p.x + input.moveX;
    input.aimZ = p.z + input.moveZ;
    if (best === 0) {
      const d = Math.hypot(this.goalX - p.x, this.goalZ - p.z);
      input.moveX = (this.goalX - p.x) / d;
      input.moveZ = (this.goalZ - p.z) / d;
      input.aimX = this.goalX;
      input.aimZ = this.goalZ;
      input.interact = true;
      // Loose stones are not used but broken, and only a heavy blow does that.
      input.heavy = this.breaking && Math.round(world.time * 60) % 100 === 0;
    }
    if (p.health < p.maxHealth * 0.5 && p.potions > 0) input.potion = true;
    // Small things that block the straight way: step aside for a moment.
    if (Math.hypot(p.x - this.lastX, p.z - this.lastZ) > 0.6) {
      this.lastX = p.x;
      this.lastZ = p.z;
      this.stuck = 0;
    } else if (best > 0) this.stuck += STEP;
    if (this.stuck > 0.7) {
      const side = Math.floor(world.time / 0.6) % 2 === 0 ? 1 : -1;
      [input.moveX, input.moveZ] = [input.moveZ * side, -input.moveX * side];
      if (this.stuck > 2.4) this.stuck = 0;
    }
    if (!this.leap(here, input)) keepDry(world, input);
    world.step(input);
  }

  /** The way leads through poison: run up to the shore, wait for the dash, and over it. */
  private leap(here: number, input: PlayerInput): boolean {
    const { far, cols } = this;
    const { field, player: p } = this.world;
    const wet = (x: number, z: number): boolean => field.bogDistance(x, z) > -0.2;
    let [at, streams] = [here, wet(p.x, p.z)];
    for (let k = 0; k < 14; k++) {
      const [x, z] = [(at % cols) * CELL, Math.floor(at / cols) * CELL];
      const now = wet(x, z);
      if (now && !streams && k > 2) return false;
      streams ||= now;
      if (streams && !now) {
        const d = Math.hypot(x - p.x, z - p.z) || 1;
        input.moveX = (x - p.x) / d;
        input.moveZ = (z - p.z) / d;
        input.aimX = x;
        input.aimZ = z;
        input.dash = p.dashCooldown <= 0;
        if (!input.dash && !wet(p.x, p.z)) input.moveX = input.moveZ = 0;
        return true;
      }
      const next = [at - 1, at + 1, at - cols, at + cols].find((j) => far[j] < far[at]);
      if (next === undefined) return false;
      at = next;
    }
    return false;
  }

  /** Somewhere behind a stream, after a fight for example. Back over it with a dash. */
  private hop(): void {
    const { world } = this;
    const p = world.player;
    const input = idleInput();
    let best = 1e9;
    for (let i = 0; i < this.far.length; i++) {
      if (this.far[i] >= 1e9) continue;
      const [x, z] = [(i % this.cols) * CELL - p.x, Math.floor(i / this.cols) * CELL - p.z];
      const d = Math.hypot(x, z);
      if (d >= best) continue;
      best = d;
      input.moveX = x / (d || 1);
      input.moveZ = z / (d || 1);
    }
    // Locked in between two waves: wait for the next one.
    if (best > 4.5 && world.realm?.ambushes.some((a) => a.phase === 'intro' || a.phase === 'fight')) {
      world.step(idleInput());
      return;
    }
    // Travellers do not know how to use floating stones. Somebody carries them back from an island of lava.
    if (best > 20) throw new Error(`no way from ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
    if (best > 4.5) p.place(p.x + input.moveX * best, p.z + input.moveZ * best);
    input.aimX = p.x + input.moveX;
    input.aimZ = p.z + input.moveZ;
    if (world.field.dry(p.x + input.moveX * 0.5, p.z + input.moveZ * 0.5) < 0.1) {
      input.dash = p.dashCooldown <= 0;
      if (!input.dash && !world.heat.molten(world, p.x, p.z)) input.moveX = input.moveZ = 0;
    }
    world.step(input);
  }

  private fighting(): boolean {
    const { player: p, enemies } = this.world;
    return enemies.some(
      (e) =>
        e.engaged &&
        (e.def.role === 'boss'
          ? !/colossusHand|rootNode/.test(e.def.kind) && e.state !== 'alert'
          : Math.hypot(e.x - p.x, e.z - p.z) < 8.5),
    );
  }

  /** Pieces that lie where the straight way does not lead. */
  private readonly skipped = new Set<number>();
  private tried = 0;

  private nearest(): Fallen | undefined {
    const { player: p, loot } = this.world;
    if (p.gear.full || p.state === 'dead') return undefined;
    return loot.list.find((f) => !this.skipped.has(f.item.id) && Math.hypot(f.x - p.x, f.z - p.z) < 5);
  }

  /** Picks up what lies around before going on. */
  private collect(it: Fallen): void {
    const { player: p } = this.world;
    const d = Math.hypot(it.x - p.x, it.z - p.z);
    const input = idleInput();
    if (d > 0.3) {
      input.moveX = (it.x - p.x) / d;
      input.moveZ = (it.z - p.z) / d;
    }
    input.aimX = it.x;
    input.aimZ = it.z;
    keepDry(this.world, input);
    this.world.step(input);
    this.tried += STEP;
    if (this.tried < 2.5) return;
    this.skipped.add(it.item.id);
    this.tried = 0;
  }

  /** Spends the gold at a fire, as everybody does. */
  spend(): void {
    const { world } = this;
    for (const u of Object.keys(UPGRADES) as Upgrade[]) while (world.realm?.buy(world, u));
  }

  /** Goes to one goal. Wakes up at the last fire after every death. */
  visit(id: string, seconds = 400): Leg {
    const { world } = this;
    const { realm } = world;
    if (!realm) throw new Error('no realm');
    const start = world.time;
    const died = realm.deaths;
    const at = this.spot(id);
    this.breaking = id.startsWith('crack');
    this.chart(at.x, at.z);
    // Gates open, and bars close during a special fight.
    const doors = (): string =>
      [...realm.gates.map((g) => g.done), ...realm.ambushes.map((a) => a.phase)].join();
    let closed = doors();
    let down = 0;
    let bored = 0;
    let last = '';
    while (!this.done(id) || this.nearest()) {
      if (world.time - start > seconds)
        throw new Error(
          `${id} not reached: stands at ${world.player.x.toFixed(1)}, ${world.player.z.toFixed(1)} after ${realm.deaths - died} deaths, near ${world.enemies
            .filter((e) => e.engaged)
            .map((e) => `${e.def.kind} ${e.state} ${e.x.toFixed(1)} ${e.z.toFixed(1)}`)
            .join(', ')}`,
        );
      if (world.player.state === 'dead') {
        world.step(idleInput());
        down += STEP;
        if (down > 1) {
          realm.wakeUp(world);
          down = 0;
        }
      } else if (bored < 5 && this.fighting()) {
        world.step(this.bot.play(world));
        // Nothing happens for a while: the enemy is behind a wall. Walk on for some seconds.
        const now = world.enemies.map((e) => Math.round(e.health)).join() + Math.round(world.player.health);
        bored = now === last ? bored + STEP : 0;
        last = now;
      } else if (this.nearest()) this.collect(this.nearest() as Fallen);
      else {
        this.step();
        this.tried = 0;
        if (bored > 0) bored -= STEP * 0.4;
        if (bored < 4 && bored > 0) bored = 0;
      }
      this.style?.look(world);
      this.onStep(world);
      if (world.drainEvents().some((e) => e.type === 'descend')) this.down = true;
      const now = doors();
      if (now !== closed) {
        closed = now;
        this.chart(at.x, at.z);
      }
    }
    const leg = { goal: id, deaths: realm.deaths - died, time: world.time - start, gold: world.player.gold };
    this.legs.push(leg);
    return leg;
  }
}
