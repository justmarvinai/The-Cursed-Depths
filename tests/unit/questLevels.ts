import { errandsOf } from '../../src/content/quests/deal.ts';
import { TALES } from '../../src/content/quests/tales.ts';
import type { QuestKind, QuestRecord } from '../../src/content/quests/types.ts';
import { hazardHit } from '../../src/sim/combat/hitSource.ts';
import type { SimEvent } from '../../src/sim/core/events.ts';
import { idleInput, type PlayerInput } from '../../src/sim/core/input.ts';
import type { Quest } from '../../src/sim/quests/quest.ts';
import type { Level } from '../../src/sim/realm/layers.ts';
import { newRun } from '../../src/sim/realm/state.ts';
import { World } from '../../src/sim/world.ts';
import { run } from './helpers.ts';
import { doors, level } from './levelChecks.ts';

const SEED = 1;
/** A blow that nobody can block. */
export const BLOW = hazardHit(1);

/** The level in which one part of a tale happens. */
export function levelOf(tale: string, part = 0): Level {
  const { layer } = TALES.find((t) => t.id === tale) ?? { layer: 1 };
  for (let n = 1; n < 10; n++)
    if (errandsOf(SEED, layer, n).some((e) => e.tale.id === tale && e.part === part))
      return level(layer, n, SEED);
  throw new Error(`Nobody tells ${tale}`);
}

/** The first tale of a kind. */
export const taleFor = (kind: QuestKind): string => TALES.find((t) => t.kind === kind)?.id ?? '';

export class Errand {
  readonly w: World;
  readonly tale: string;

  constructor(tale: string, part = 0, quests: Record<string, QuestRecord> = {}, peaceful = true) {
    this.tale = tale;
    const to = levelOf(tale, part);
    doors(to, true);
    this.w = new World(SEED, to.map, to.field, {
      ...{ ...newRun(SEED, false, to), quests, gates: to.realm.gates.map((g) => g.id) },
      // Nobody climbs out of a grave in the middle of a test.
      risen: peaceful ? to.realm.sleepers.map((s) => s.id) : [],
    });
    this.w.cheats.godMode = true;
    if (peaceful) for (const p of this.w.realm?.packs ?? []) p.restore([]);
    run(this.w, 0.1);
  }

  get q(): Quest {
    const q = this.w.realm?.errands.list.find((l) => l.tale.id === this.tale);
    if (!q) throw new Error('No such tale here');
    return q;
  }

  stand(x: number, z: number): void {
    const at = { x, z };
    this.w.field.resolve(at, 0.45, false, true);
    this.w.player.place(at.x, at.z);
    run(this.w, 0.05);
  }

  /** Beside the soul. */
  visit(): void {
    const { soul } = this.q;
    if (!soul) throw new Error('Nobody is here');
    this.stand(soul.x + 0.2, soul.z + 1.3);
  }

  /** Presses the key and lets go of it. */
  use(times = 1): SimEvent[] {
    const out: SimEvent[] = [];
    for (let i = 0; i < times; i++) {
      this.w.step({ ...this.still(), interact: true });
      out.push(...this.w.drainEvents(), ...run(this.w, 0.1));
    }
    return out;
  }

  still(input: Partial<PlayerInput> = {}): PlayerInput {
    const { x, z } = this.w.player;
    return { ...idleInput(), aimX: x, aimZ: z + 5, ...input };
  }

  /** Listens to the end of everything they have to say. */
  hear(): SimEvent[] {
    this.visit();
    const out: SimEvent[] = [];
    for (let i = 0; i < 9; i++) {
      out.push(...this.use());
      if (out.some((e) => e.type === 'tell' && !e.more)) return out;
    }
    throw new Error('They never stop talking');
  }

  /** Everybody who has come falls at once. */
  beat(): void {
    for (const e of this.w.enemies) if (e.state !== 'dead') e.takeHit(this.w, 1e6, false, BLOW, 0, 'player');
  }
}
