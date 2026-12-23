import type * as THREE from 'three';
import { ENEMIES, type EnemyKind } from '../../content/enemies.ts';
import type { ModelLibrary } from '../models/library.ts';
import { BatActor } from './batActor.ts';
import type { EnemyActor } from './enemyLook.ts';
import { ForemanActor, HumanEnemyActor, LanternBearerActor, PowderManActor } from './humanEnemy.ts';
import { RatActor } from './ratActor.ts';

/** Where effects belong on a body: middle, top and how big everything is compared to a miner. */
export const BODY: Record<EnemyKind, { middle: number; top: number; size: number }> = {
  rat: { middle: 0.45, top: 0.55, size: 0.6 },
  miner: { middle: 1.25, top: 1.95, size: 1 },
  bat: { middle: 1.3, top: 1.7, size: 0.65 },
  powder: { middle: 1.2, top: 1.9, size: 1 },
  guard: { middle: 1.4, top: 2.4, size: 1.35 },
  lantern: { middle: 1.4, top: 2.3, size: 1 },
  foreman: { middle: 1.9, top: 3.2, size: 2 },
};

export function createEnemyActor(kind: EnemyKind, library: ModelLibrary, detail: THREE.Texture): EnemyActor {
  switch (kind) {
    case 'rat':
      return new RatActor(library, detail);
    case 'bat':
      return new BatActor(library, detail);
    case 'powder':
      return new PowderManActor(library, detail);
    case 'lantern':
      return new LanternBearerActor(library, detail);
    case 'foreman':
      return new ForemanActor(library, detail);
    default:
      return new HumanEnemyActor(kind, library, detail);
  }
}

/** Bodies prepared at the start. The dead need theirs for a moment longer, so there are a few more. */
export const poolSize = (kind: EnemyKind): number =>
  ENEMIES[kind].role === 'boss' ? 1 : ENEMIES[kind].most + 3;
