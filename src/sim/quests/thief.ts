import type { WornSlot } from '../../content/items/types.ts';
import { THIEF } from '../../content/quests/rules.ts';
import type { QuestRecord, QuestSpot } from '../../content/quests/types.ts';
import type { AttackWeight } from '../../content/weapons.ts';
import { angleDelta, angleOf, damp } from '../../shared/math.ts';
import type { World } from '../world.ts';
import { type Mark, type Progress, Quest, type Soul, type Within } from './quest.ts';
import { reward } from './rewards.ts';
import { findWay } from './way.ts';

/** What he likes, the best first. He never touches a weapon: even thieves have their honour. */
const LIKES: readonly WornSlot[] = [
  'accessory1',
  'accessory2',
  'helmet',
  'gloves',
  'boots',
  'trousers',
  'chest',
];
/** He takes something else in every layer: gold, something to wear, the flasks. */
const TASTE: readonly ('gold' | 'piece' | 'potions')[] = ['gold', 'piece', 'potions', 'gold', 'piece'];

/** A ghost creeps up from behind, takes something, and runs. Whoever strikes him three times gets everything back. */
export class ThiefQuest extends Quest {
  state: 'hides' | 'creeps' | 'runs' | 'waits' | 'stunned' | 'caught' = 'hides';
  /** Seconds in this state. */
  t = 0;
  hits = 0;
  private hole = 0;
  private way: { x: number; z: number }[] = [];
  private pace: number = THIEF.runs;
  private laughs = 0;

  constructor(spot: QuestSpot, record: QuestRecord) {
    super(spot, record);
    this.soul = null;
    if (record.phase !== 'open') return;
    if (this.ready) {
      this.state = 'caught';
      this.soul = { ...this.person(spot.x, spot.z), mood: 'cowers' };
      return;
    }
    // He sits in one of his holes and counts his loot.
    this.state = 'waits';
    this.hole = Math.min(1, spot.points.length - 1);
    const [x, z] = spot.points[this.hole];
    this.soul = this.person(x, z);
  }

  private enter(state: ThiefQuest['state']): void {
    this.state = state;
    this.t = 0;
  }

  protected override run(world: World, dt: number): void {
    if (this.record.phase === 'done') return;
    this.t += dt;
    const p = world.player;
    if (this.state === 'hides') {
      this.lurk(world);
      return;
    }
    const { soul } = this;
    if (!soul || p.state === 'dead') return;
    soul.seen += ((this.state === 'creeps' ? 0.55 : 1) - soul.seen) * damp(4, dt);
    const d = Math.hypot(p.x - soul.x, p.z - soul.z);
    switch (this.state) {
      case 'creeps':
        this.creep(world, soul, d, dt);
        break;
      case 'runs':
        this.flee(world, soul, dt);
        break;
      case 'waits':
        soul.mood = 'stands';
        soul.speed = 0;
        soul.facing += angleDelta(soul.facing, angleOf(p.x - soul.x, p.z - soul.z)) * damp(6, dt);
        this.laughs -= dt;
        if (d < 26 && this.laughs <= 0) {
          this.laughs = world.aiRng.range(4, 7);
          this.tell(world, 'laughs');
        }
        if (d < THIEF.flees && world.field.lineClear(p.x, p.z, soul.x, soul.z, 0.1)) this.bolt(world, soul);
        break;
      case 'stunned':
        soul.mood = 'stunned';
        soul.speed = 0;
        if (this.t > THIEF.stops) this.bolt(world, soul);
        break;
      default:
        break;
    }
  }

  /** Is there anything worth stealing, and does nobody look? */
  private lurk(world: World): void {
    const p = world.player;
    const [x, z] = this.spot.points[0];
    if (this.t < THIEF.rests || p.state !== 'free') return;
    const near = this.spot.points.some(([hx, hz]) => Math.hypot(p.x - hx, p.z - hz) < THIEF.wakes);
    if (!near || world.realm?.peaceful(p.x, p.z) || world.realm?.threatened(world)) return;
    // Out of the rock behind the hero
    const back = p.facing + Math.PI + world.aiRng.range(-0.6, 0.6);
    const soul = this.person(x, z);
    soul.x = p.x + Math.sin(back) * THIEF.behind;
    soul.z = p.z + Math.cos(back) * THIEF.behind;
    soul.facing = back + Math.PI;
    this.soul = soul;
    this.enter('creeps');
    this.tell(world, 'comes');
  }

  /** Through rock, if he has to. He has no body. */
  private creep(world: World, soul: Soul, d: number, dt: number): void {
    const p = world.player;
    if (d < THIEF.grabs) {
      this.steal(world, soul);
      return;
    }
    if (this.t > THIEF.patience || world.realm?.threatened(world)) {
      this.soul = null;
      this.enter('hides');
      this.tell(world, 'gives-up');
      return;
    }
    this.walk(soul, p.x, p.z, THIEF.creeps, dt);
  }

  private walk(soul: Soul, x: number, z: number, speed: number, dt: number): boolean {
    const dx = x - soul.x;
    const dz = z - soul.z;
    const d = Math.hypot(dx, dz);
    const step = Math.min(d, speed * dt);
    if (d > 1e-3) {
      soul.x += (dx / d) * step;
      soul.z += (dz / d) * step;
      soul.facing += angleDelta(soul.facing, angleOf(dx, dz)) * damp(12, dt);
    }
    soul.speed = speed;
    soul.mood = 'walks';
    return d - step < 0.15;
  }

  private steal(world: World, soul: Soul): void {
    const { player: p } = world;
    const { record } = this;
    record.phase = 'open';
    let taste = TASTE[world.layer - 1] ?? 'gold';
    const slot = LIKES.find((s) => p.gear.worn[s]);
    if (taste === 'piece' && !slot) taste = 'gold';
    if (taste === 'potions' && p.potions === 0) taste = 'gold';
    if (taste === 'gold' && p.gold < THIEF.gold.least)
      taste = p.potions > 0 ? 'potions' : slot ? 'piece' : 'gold';
    if (taste === 'piece' && slot) {
      record.item = p.gear.worn[slot] ?? undefined;
      p.gear.worn[slot] = null;
      p.gear.version++;
      p.refresh();
    } else if (taste === 'potions') {
      record.potions = p.potions;
      p.potions = 0;
    } else {
      record.gold = Math.ceil(p.gold * THIEF.gold.share);
      p.gold -= record.gold;
    }
    world.emit({
      type: 'stolen',
      ...{ x: soul.x, z: soul.z, tale: this.tale.id, gold: record.gold ?? 0, potions: record.potions ?? 0 },
      item: record.item ?? null,
    });
    this.bolt(world, soul);
  }

  /** Off to the hiding place that is furthest away from the hero. */
  private bolt(world: World, soul: Soul): void {
    const p = world.player;
    const holes = this.spot.points
      .map(([x, z], i) => ({ i, x, z, d: Math.hypot(x - p.x, z - p.z) }))
      .filter((h) => h.i !== this.hole || this.t === 0)
      .sort((a, b) => b.d - a.d);
    this.way = [];
    for (const h of holes) {
      const way = findWay(world.field, soul, h);
      if (!way) continue;
      this.way = way;
      this.hole = h.i;
      break;
    }
    this.pace = Math.max(THIEF.slowest, this.pace - THIEF.tires * 0.5);
    this.enter('runs');
    this.tell(world, 'bolts');
  }

  private flee(world: World, soul: Soul, dt: number): void {
    const next = this.way[0];
    if (!next) {
      this.enter('waits');
      this.laughs = 1;
      return;
    }
    // Runs out of breath, although he does not have any.
    const speed = Math.max(THIEF.slowest, this.pace - this.t * 0.12);
    if (this.walk(soul, next.x, next.z, speed, dt)) this.way.shift();
    if (world.tick % 9 === 0) this.tell(world, 'loses');
  }

  override strike(world: World, within: Within, _weight: AttackWeight): boolean {
    const { soul } = this;
    if (!soul || this.state === 'hides' || this.state === 'caught' || this.state === 'stunned') return false;
    if (!within(soul.x, soul.z, THIEF.radius + 0.35)) return false;
    // Whoever turns around in time catches him with empty hands.
    const early = this.state === 'creeps';
    if (early) this.record.phase = 'open';
    this.hits += early ? THIEF.hits : 1;
    this.pace = Math.max(THIEF.slowest, this.pace - THIEF.tires);
    if (this.hits < THIEF.hits) {
      this.enter('stunned');
      this.tell(world, 'hit');
      return true;
    }
    this.enter('caught');
    soul.mood = 'cowers';
    soul.speed = 0;
    this.tell(world, 'caught');
    this.giveBack(world, soul);
    this.arrive(world);
    return true;
  }

  override blast(world: World, within: Within): void {
    this.strike(world, within, 'heavy');
  }

  private giveBack(world: World, soul: Soul): void {
    const { record } = this;
    const p = world.player;
    if (record.gold) {
      p.gold += record.gold;
      world.emit({ type: 'gold', x: soul.x, z: soul.z, amount: record.gold });
    }
    if (record.potions) p.potions += record.potions;
    if (record.item) world.loot.drop(world, record.item, soul.x, soul.z + 0.7);
    delete record.gold;
    delete record.potions;
    delete record.item;
  }

  protected override finish(world: World): void {
    super.finish(world);
    // The last time he leaves something of his own.
    if (this.tale.layer !== TASTE.length || !this.soul) return;
    const { x, z } = this.soul;
    const item = world.loot.roll(world, world.lootRng, 'champion', world.floor, {
      ...{ slot: 'accessory', rarity: 'legendary' },
    });
    world.loot.drop(world, item, x, z + 0.9);
    reward(world, this.tale, x, z);
  }

  protected override speaks(): boolean {
    return this.state === 'caught';
  }

  private tell(
    world: World,
    phase: 'comes' | 'gives-up' | 'laughs' | 'bolts' | 'loses' | 'hit' | 'caught',
  ): void {
    const { x, z } = this.soul ?? world.player;
    world.emit({ type: 'thief', phase, x, z, left: THIEF.hits - this.hits });
  }

  override leave(world: World): void {
    super.leave(world);
    if (this.state === 'creeps') {
      this.soul = null;
      this.enter('hides');
    }
  }

  override marks(mark: Mark): void {
    const { soul } = this;
    if (soul && this.open && this.home < 0) mark('errand', soul.x, soul.z, true);
  }

  protected override count(): Omit<Progress, 'tale' | 'ready'> {
    return { done: Math.min(this.hits, THIEF.hits), all: THIEF.hits, left: null };
  }
}
