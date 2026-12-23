import type * as THREE from 'three';
import { ENEMIES, type EnemyKind } from '../../content/enemies.ts';
import type { ModelLibrary } from '../models/library.ts';
import { BatActor } from './batActor.ts';
import type { EnemyActor } from './enemyLook.ts';
import { GolemActor, HunterActor, WraithActor } from './frostEnemy.ts';
import {
  DrillerActor,
  ForemanActor,
  HumanEnemyActor,
  LanternBearerActor,
  PowderManActor,
} from './humanEnemy.ts';
import { RatActor } from './ratActor.ts';
import { SpiderActor } from './spiderActor.ts';
import { WardenActor } from './wardenActor.ts';

/** Where effects belong on a body: middle, top and how big everything is compared to a miner. */
export const BODY: Record<EnemyKind, { middle: number; top: number; size: number }> = {
  rat: { middle: 0.45, top: 0.55, size: 0.6 },
  miner: { middle: 1.25, top: 1.95, size: 1 },
  bat: { middle: 1.3, top: 1.7, size: 0.65 },
  powder: { middle: 1.2, top: 1.9, size: 1 },
  guard: { middle: 1.4, top: 2.4, size: 1.35 },
  fuseRat: { middle: 0.45, top: 0.75, size: 0.6 },
  driller: { middle: 1.3, top: 2.0, size: 1.1 },
  dowser: { middle: 1.1, top: 1.75, size: 0.9 },
  crawler: { middle: 0.6, top: 0.9, size: 0.75 },
  lantern: { middle: 1.4, top: 2.3, size: 1 },
  frostling: { middle: 0.55, top: 0.95, size: 0.65 },
  frozenMiner: { middle: 1.25, top: 2, size: 1.05 },
  frostSpider: { middle: 0.6, top: 0.95, size: 0.8 },
  iceHunter: { middle: 1.25, top: 2.1, size: 1 },
  iceGolem: { middle: 1.6, top: 2.8, size: 1.7 },
  frostWraith: { middle: 1.4, top: 2.2, size: 1 },
  foreman: { middle: 1.9, top: 3.2, size: 2 },
  frostWarden: { middle: 1.7, top: 2.9, size: 1.7 },
};

export function createEnemyActor(kind: EnemyKind, library: ModelLibrary, detail: THREE.Texture): EnemyActor {
  switch (kind) {
    case 'rat':
    case 'fuseRat':
      return new RatActor(library, detail, kind);
    case 'crawler':
    case 'frostSpider':
      return new SpiderActor(kind, library, detail);
    case 'iceHunter':
      return new HunterActor(library, detail);
    case 'iceGolem':
      return new GolemActor(library, detail);
    case 'frostWraith':
      return new WraithActor(library, detail);
    case 'driller':
      return new DrillerActor(library, detail);
    case 'bat':
      return new BatActor(library, detail);
    case 'powder':
      return new PowderManActor(library, detail);
    case 'lantern':
      return new LanternBearerActor(library, detail);
    case 'foreman':
      return new ForemanActor(library, detail);
    case 'frostWarden':
      return new WardenActor(library, detail);
    default:
      return new HumanEnemyActor(kind, library, detail);
  }
}

/** Bodies prepared at the start. The dead need theirs for a moment longer, so there are a few more. */
export const poolSize = (kind: EnemyKind): number =>
  ENEMIES[kind].role === 'boss' ? 1 : ENEMIES[kind].most + 3;
