import type * as THREE from 'three';
import { ENEMIES, type EnemyKind } from '../../content/enemies.ts';
import { ECHO_JOBS } from '../../content/unquietOne.ts';
import type { ModelLibrary } from '../models/library.ts';
import { AncientActor } from './ancientActor.ts';
import { BatActor } from './batActor.ts';
import { BeastActor } from './beastActor.ts';
import { ColossusActor } from './colossusActor.ts';
import { ColossusArmActor } from './colossusArm.ts';
import { EchoActor } from './echoActor.ts';
import type { EnemyActor } from './enemyLook.ts';
import { GolemActor, HunterActor, WraithActor } from './frostEnemy.ts';
import { GravediggerActor } from './gravediggerActor.ts';
import {
  DrillerActor,
  ForemanActor,
  HumanEnemyActor,
  LanternBearerActor,
  PowderManActor,
} from './humanEnemy.ts';
import { CritterActor, RootwalkerActor, SporeMotherActor } from './jungleEnemy.ts';
import { DemonActor, LavaGolemActor, PriestActor } from './lavaEnemy.ts';
import { RatActor } from './ratActor.ts';
import { RootPartActor } from './rootPartActor.ts';
import { SpiderActor } from './spiderActor.ts';
import { CasterActor, DelverActor, ShadeActor, SingerActor, TombGuardianActor } from './tombEnemy.ts';
import { UnquietActor } from './unquietActor.ts';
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
  magmaTick: { middle: 0.5, top: 0.8, size: 0.65 },
  salamander: { middle: 0.6, top: 0.95, size: 1 },
  fireDemon: { middle: 1.3, top: 2.1, size: 1 },
  ashHound: { middle: 0.7, top: 1.1, size: 0.85 },
  lavaGolem: { middle: 1.6, top: 2.7, size: 1.75 },
  cinderPriest: { middle: 1.35, top: 2.15, size: 1 },
  foreman: { middle: 1.9, top: 3.2, size: 2 },
  frostWarden: { middle: 1.7, top: 2.9, size: 1.7 },
  flameColossus: { middle: 2.6, top: 6.5, size: 3.6 },
  colossusHand: { middle: 0.9, top: 1.7, size: 1.6 },
  thornling: { middle: 0.55, top: 0.95, size: 0.65 },
  rootwalker: { middle: 1.35, top: 2.3, size: 1.2 },
  spittingBloom: { middle: 1.1, top: 1.7, size: 1 },
  bladeMantis: { middle: 1.2, top: 2, size: 1.05 },
  hornedBeetle: { middle: 0.8, top: 1.4, size: 1.35 },
  sporeMother: { middle: 1.3, top: 2.2, size: 1.2 },
  graveHand: { middle: 0.4, top: 0.7, size: 0.65 },
  delver: { middle: 1.25, top: 2, size: 1 },
  shade: { middle: 1.25, top: 2.1, size: 0.95 },
  shardCaster: { middle: 1.3, top: 2.1, size: 1 },
  tombGuardian: { middle: 1.6, top: 2.75, size: 1.5 },
  graveSinger: { middle: 1.4, top: 2.3, size: 1 },
  ancientRoot: { middle: 2.2, top: 4.6, size: 3.2 },
  gravedigger: { middle: 1.8, top: 3.2, size: 1.9 },
  unquietOne: { middle: 1.05, top: 2.1, size: 1.2 },
  bossEcho: { middle: 1.4, top: 2.9, size: 1.9 },
  rootNode: { middle: 0.8, top: 1.4, size: 1.2 },
};

export function createEnemyActor(kind: EnemyKind, library: ModelLibrary, detail: THREE.Texture): EnemyActor {
  switch (kind) {
    case 'thornling':
    case 'spittingBloom':
    case 'bladeMantis':
    case 'hornedBeetle':
    case 'graveHand':
      return new CritterActor(kind, library, detail);
    case 'rootwalker':
      return new RootwalkerActor(library, detail);
    case 'sporeMother':
      return new SporeMotherActor(library, detail);
    case 'ancientRoot':
      return new AncientActor(library, detail);
    case 'rootNode':
      return new RootPartActor(library, detail);
    case 'rat':
    case 'fuseRat':
      return new RatActor(library, detail, kind);
    case 'crawler':
    case 'frostSpider':
    case 'magmaTick':
      return new SpiderActor(kind, library, detail);
    case 'iceHunter':
      return new HunterActor(library, detail);
    case 'iceGolem':
      return new GolemActor(library, detail);
    case 'frostWraith':
      return new WraithActor(library, detail);
    case 'salamander':
    case 'ashHound':
      return new BeastActor(kind, library, detail);
    case 'fireDemon':
      return new DemonActor(library, detail);
    case 'lavaGolem':
      return new LavaGolemActor(library, detail);
    case 'flameColossus':
      return new ColossusActor(library, detail);
    case 'colossusHand':
      return new ColossusArmActor(library, detail);
    case 'cinderPriest':
      return new PriestActor(library, detail);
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
    case 'delver':
      return new DelverActor(library, detail);
    case 'shade':
      return new ShadeActor(library, detail);
    case 'shardCaster':
      return new CasterActor(library, detail);
    case 'tombGuardian':
      return new TombGuardianActor(library, detail);
    case 'graveSinger':
      return new SingerActor(library, detail);
    case 'gravedigger':
      return new GravediggerActor(library, detail);
    case 'unquietOne':
      return new UnquietActor(library, detail);
    case 'bossEcho':
      return new EchoActor(library, detail);
    default:
      return new HumanEnemyActor(kind, library, detail);
  }
}

/** Bodies prepared at the start. The dead need theirs for a moment longer, so there are a few more. */
export const poolSize = (kind: EnemyKind): number =>
  kind === 'colossusHand'
    ? 2
    : kind === 'rootNode'
      ? 5
      : kind === 'bossEcho'
        ? ECHO_JOBS.length
        : ENEMIES[kind].role === 'boss'
          ? 1
          : ENEMIES[kind].most + 3;
