import { isBoss } from '../content/bosses.ts';
import { ENEMIES, type EnemyKind, isWild } from '../content/enemies.ts';
import { FORGE } from '../content/forge.ts';
import type { Rarity } from '../content/items/types.ts';
import type { VillagerId } from '../content/map.ts';
import { MELODY } from '../content/quests/rules.ts';
import { taleOf } from '../content/quests/tales.ts';
import type { SoulBody } from '../content/quests/types.ts';
import type { EchoJob } from '../content/unquietOne.ts';
import type { EdgeId } from '../content/weapons.ts';
import { CHIME, type CritterKind, type Voice } from '../content/wonders.ts';
import { clamp } from '../shared/math.ts';
import type { SimEvent } from '../sim/core/events.ts';
import type { MarvelWhat } from '../sim/realm/marvels.ts';
import type { World } from '../sim/world.ts';
import type { SoundName } from './sounds.ts';
import { works } from './workReactions.ts';

export interface PlayOptions {
  /** Position in the room, for left and right. */
  x?: number;
  gain?: number;
  /** Playback speed. 1 is normal. */
  pitch?: number;
  /** Seconds to wait. */
  delay?: number;
  /** Belongs to the menus and follows their own volume. */
  menu?: boolean;
}

export interface Player {
  play(name: SoundName, options?: PlayOptions): void;
  /** Important sounds push the background down for a moment. */
  push(amount: number, time: number): void;
}

/** The end of the story. */
function farewell(out: Player, { what, x }: Extract<SimEvent, { type: 'finale' }>): void {
  switch (what) {
    case 'dark':
      out.play('lightGoes', { x });
      break;
    case 'souls':
      out.play('soulsRise', { x });
      break;
    case 'home':
      out.play('cameHome', { x });
      break;
    case 'sunrise':
      // One of them has to begin.
      out.play('dawnBird', { x, gain: 2 });
      out.play('dawnChatter', { x: x - 6, gain: 1.6, delay: 2.6 });
      break;
    case 'knock':
      out.play('stoneKnock', { x });
      break;
    case 'stones':
      out.play('stonesGive', { x });
      out.push(0.5, 1.6);
      break;
  }
}

/** One voice per attack, so a warning is understood without looking. */
const WARNING: Readonly<Record<string, SoundName>> = {
  leap: 'warnLeap',
  overhead: 'warnOverhead',
  sideswing: 'warnSwing',
  swoop: 'warnSwoop',
  throw: 'warnThrow',
  bash: 'warnBash',
  shove: 'warnShove',
  burst: 'warnBurst',
  blowUp: 'warnBundle',
  drillRun: 'warnDrill',
  drillJab: 'warnJab',
  crack: 'warnRod',
  pounce: 'warnPounce',
  legStab: 'warnStab',
  hammerRight: 'warnHammerRight',
  hammerLeft: 'warnHammerLeft',
  hammerSlam: 'warnHammerSlam',
  groundLine: 'warnGroundLine',
  stomp: 'warnStomp',
  bell: 'warnBell',
  charge: 'warnCharge',
  roar: 'warnRoar',
  haftShove: 'warnHaft',
  bossLeap: 'warnBossLeap',
  whirl: 'warnWhirl',
  hurl: 'warnHurl',
  hop: 'warnHop',
  groundSlam: 'warnGroundSlam',
  chargeAgain: 'warnChargeAgain',
  slide: 'warnSlide',
  iceOverhead: 'warnIceOverhead',
  iceSwing: 'warnIceSwing',
  web: 'warnWeb',
  frostPounce: 'warnFrostPounce',
  frostStab: 'warnFrostStab',
  icicle: 'warnIcicle',
  pound: 'warnPound',
  backhand: 'warnBackhand',
  ward: 'warnWard',
  coldBreath: 'warnColdBreath',
  wardenThrust: 'warnWardenThrust',
  wardenThrustAgain: 'warnWardenThrustAgain',
  wardenSweep: 'warnWardenSweep',
  wardenLunge: 'warnWardenLunge',
  wardenBash: 'warnWardenBash',
  wardenLance: 'warnWardenLance',
  wardenLanceAgain: 'warnWardenLanceAgain',
  wardenSpikes: 'warnWardenSpikes',
  wardenHail: 'warnWardenHail',
  wardenBeam: 'warnWardenBeam',
  wardenGale: 'warnWardenGale',
  wardenSkate: 'warnWardenSkate',
  wardenLeap: 'warnWardenLeap',
  wardenLeapAgain: 'warnWardenLeapAgain',
  wardenDance: 'warnWardenDance',
  wardenVow: 'warnWardenVow',
  swell: 'warnSwell',
  dart: 'warnDart',
  tail: 'warnTail',
  bite: 'warnBite',
  fan: 'warnFan',
  houndLeap: 'warnHoundLeap',
  snap: 'warnSnap',
  slam: 'warnSlagSlam',
  lump: 'warnLump',
  slagWhirl: 'warnSlagWhirl',
  kindle: 'warnKindle',
  raise: 'warnRaise',
  emberRing: 'warnEmberRing',
  colossusSlam: 'warnColossusSlam',
  colossusSlamAgain: 'warnColossusSlamAgain',
  colossusSwipe: 'warnColossusSwipe',
  colossusSwipeBack: 'warnColossusSwipeBack',
  colossusClap: 'warnColossusClap',
  colossusRain: 'warnColossusRain',
  colossusSpit: 'warnColossusSpit',
  colossusWall: 'warnColossusWall',
  colossusTide: 'warnColossusTide',
  colossusNova: 'warnColossusNova',
  colossusCry: 'warnColossusCry',
  thornLeap: 'warnThornLeap',
  rootLash: 'warnRootLash',
  rootGrasp: 'warnRootGrasp',
  rootStomp: 'warnRootStomp',
  spitGlobs: 'warnSpitGlobs',
  sporePuff: 'warnSporePuff',
  scythes: 'warnScythes',
  nip: 'warnNip',
  hornCharge: 'warnHornCharge',
  hornToss: 'warnHornToss',
  mend: 'warnMend',
  sow: 'warnSow',
  sporeRing: 'warnSporeRing',
  rootLines: 'warnAncientLines',
  rootRings: 'warnAncientRings',
  rootSweep: 'warnAncientSweep',
  rootFall: 'warnAncientFall',
  rootFallAgain: 'warnAncientFallAgain',
  rootGrip: 'warnAncientGrip',
  rootWalls: 'warnAncientWalls',
  rootSpit: 'warnAncientSpit',
  petals: 'warnAncientPetals',
  rootSeeds: 'warnAncientSeeds',
  mire: 'warnAncientMire',
  rootCry: 'warnAncientCry',
  handGrab: 'warnHandGrab',
  mirrorCut: 'warnMirrorCut',
  mirrorBack: 'warnMirrorBack',
  mirrorLeap: 'warnMirrorLeap',
  mirrorEnd: 'warnMirrorEnd',
  shadeStep: 'warnShadeStep',
  shadeRise: 'warnShadeRise',
  shardVolley: 'warnShardVolley',
  shardBloom: 'warnShardBloom',
  graveSweep: 'warnGraveSweep',
  gravePierce: 'warnGravePierce',
  riposte: 'warnRiposte',
  bond: 'warnBond',
  wail: 'warnWail',
  bodyCut: 'warnBodyCut',
  bodyCutAgain: 'warnBodyCutAgain',
  bodyCutLast: 'warnBodyCutLast',
  bodyCleave: 'warnBodyCleave',
  bodyPass: 'warnBodyPass',
  bodyPassAgain: 'warnBodyPassAgain',
  bodyDodge: 'warnBodyDodge',
  bodySplinters: 'warnBodySplinters',
  spiritEcho: 'warnSpiritEcho',
  spiritEchoAgain: 'warnSpiritEchoAgain',
  spiritVolley: 'warnSpiritVolley',
  spiritWell: 'warnSpiritWell',
  darkClaw: 'warnDarkClaw',
  darkClawAgain: 'warnDarkClawAgain',
  darkReap: 'warnDarkReap',
  darkSink: 'warnDarkSink',
  darkRise: 'warnDarkRise',
  darkWisps: 'warnDarkWisps',
  darkSnuff: 'warnDarkSnuff',
  darkTear: 'warnDarkTear',
  spiritCry: 'warnSpiritCry',
  spadeRight: 'warnSpade',
  spadeLeft: 'warnSpadeBack',
  spadeChop: 'warnSpadeChop',
  spadePat: 'warnSpadePat',
  spadeReap: 'warnSpadeReap',
  graveLeap: 'warnGraveLeap',
  graveLeapAgain: 'warnGraveLeapAgain',
  gravePlough: 'warnGravePlough',
  gravePloughAgain: 'warnGravePloughAgain',
  graveStep: 'warnGraveStep',
  graveDig: 'warnGraveDig',
  graveRows: 'warnGraveRows',
  graveKnock: 'warnGraveKnock',
  graveHush: 'warnGraveHush',
  graveAmen: 'warnGraveAmen',
};
const STRIKE: Readonly<Record<string, [SoundName, PlayOptions?]>> = {
  leap: ['leap'],
  overhead: ['strikeGround'],
  sideswing: ['swingBig', { pitch: 1.12, gain: 0.8 }],
  swoop: ['swoop'],
  throw: ['leap', { pitch: 0.8, gain: 1.2 }],
  bash: ['slamWood'],
  shove: ['swingBig', { pitch: 0.8 }],
  burst: ['cursedBlast'],
  drillRun: ['drillRun'],
  drillJab: ['swingBig', { pitch: 1.25, gain: 0.8 }],
  crack: ['strikeGround', { pitch: 1.2 }],
  pounce: ['leap', { pitch: 0.75, gain: 1.3 }],
  legStab: ['swing', { pitch: 1.3 }],
  hammerRight: ['bossSwing'],
  hammerLeft: ['bossSwing', { pitch: 1.08 }],
  hammerSlam: ['bossSlam'],
  groundLine: ['bossSlam', { pitch: 1.2, gain: 0.8 }],
  stomp: ['bossStomp'],
  bell: ['bossBell'],
  charge: ['bossRun'],
  roar: ['bossRoar'],
  haftShove: ['bossHaft'],
  bossLeap: ['bossJump'],
  whirl: ['bossWhirl'],
  hurl: ['bossThrow'],
  hop: ['bossJump', { pitch: 1.25, gain: 0.7 }],
  groundSlam: ['bossSlam', { pitch: 1.1 }],
  chargeAgain: ['bossRun', { pitch: 1.08 }],
  slide: ['leap', { pitch: 1.2, gain: 0.9 }],
  iceOverhead: ['iceCrash'],
  iceSwing: ['swingBig', { pitch: 1.05, gain: 0.85 }],
  web: ['webThrow'],
  frostPounce: ['leap', { pitch: 0.8, gain: 1.3 }],
  frostStab: ['swing', { pitch: 1.35 }],
  icicle: ['icicleShot'],
  pound: ['golemPound'],
  backhand: ['swingHuge', { pitch: 0.8 }],
  ward: ['wardUp', { gain: 0.5, pitch: 1.2 }],
  coldBreath: ['coldBlast'],
  wardenThrust: ['spearThrust'],
  wardenThrustAgain: ['spearThrust', { pitch: 1.1 }],
  wardenSweep: ['spearSweep'],
  wardenLunge: ['spearLunge'],
  wardenBash: ['shieldBash'],
  wardenLance: ['lanceRun'],
  wardenLanceAgain: ['lanceRun', { pitch: 1.07 }],
  wardenSpikes: ['thornsCall'],
  wardenHail: ['hailThrow'],
  wardenBeam: ['coldBeam'],
  wardenGale: ['coldBlast', { pitch: 0.7, gain: 0.8 }],
  wardenSkate: ['skateAway'],
  wardenLeap: ['wardenJump'],
  wardenLeapAgain: ['wardenJump', { pitch: 1.12, gain: 0.9 }],
  wardenDance: ['wardenDance'],
  wardenVow: ['wardenVow'],
  dart: ['dartRun'],
  tail: ['swingBig', { pitch: 1.05, gain: 0.9 }],
  bite: ['jawsShut'],
  fan: ['fanThrown'],
  houndLeap: ['leap', { pitch: 0.86, gain: 1.2 }],
  snap: ['jawsShut', { pitch: 1.15 }],
  slam: ['slagSlam'],
  lump: ['lumpThrown'],
  slagWhirl: ['swingHuge', { pitch: 0.7, gain: 1.1 }],
  kindle: ['kindled'],
  raise: ['kindled', { pitch: 0.7, gain: 1.2 }],
  emberRing: ['emberBlast'],
  colossusSlam: ['handFalls'],
  colossusSlamAgain: ['handFalls', { pitch: 1.1 }],
  colossusSwipe: ['handSweeps'],
  colossusSwipeBack: ['handSweeps', { pitch: 1.08 }],
  colossusClap: ['handFalls', { pitch: 1.2 }],
  colossusRain: ['spitsFire', { pitch: 0.82, gain: 0.8 }],
  colossusSpit: ['spitsFire'],
  colossusWall: ['colossusCries', { pitch: 1.15, gain: 0.5 }],
  colossusTide: ['handLands', { pitch: 0.8 }],
  colossusCry: ['colossusCries'],
  thornLeap: ['leap', { pitch: 1.25, gain: 0.8 }],
  rootLash: ['rootWhip'],
  rootStomp: ['rootStamp'],
  spitGlobs: ['globSpit'],
  sporePuff: ['sporesOut'],
  scythes: ['swingBig', { pitch: 1.3 }],
  nip: ['swing', { pitch: 1.4 }],
  hornCharge: ['hornRun'],
  hornToss: ['swingHuge', { pitch: 0.9, gain: 0.9 }],
  mend: ['mended', { pitch: 0.9 }],
  sow: ['seedsThrown'],
  sporeRing: ['sporesOut', { pitch: 0.8, gain: 1.2 }],
  rootLines: ['rootWhip', { pitch: 0.6, gain: 1.2 }],
  rootRings: ['rootStamp', { pitch: 0.7, gain: 1.2 }],
  rootSweep: ['armSweeps'],
  rootFall: ['clubFalls'],
  rootFallAgain: ['clubFalls', { pitch: 1.12 }],
  rootWalls: ['heartCloses'],
  rootSpit: ['globSpit', { pitch: 0.7, gain: 1.3 }],
  petals: ['petalsFly'],
  rootSeeds: ['seedsThrown', { pitch: 0.75, gain: 1.3 }],
  mire: ['rootStamp', { pitch: 0.6, gain: 1.1 }],
  rootCry: ['ancientCries'],
  handGrab: ['handSnaps'],
  mirrorCut: ['mirrorSlash'],
  mirrorBack: ['mirrorSlash', { pitch: 1.12 }],
  mirrorLeap: ['mirrorSlash', { pitch: 0.8, gain: 1.2 }],
  mirrorEnd: ['mirrorSlash', { pitch: 0.7, gain: 1.35 }],
  shadeStep: ['shadeSlides'],
  shadeRise: ['shadeBites'],
  shardBloom: ['shardRing'],
  graveSweep: ['graveBlade'],
  gravePierce: ['graveThrust'],
  riposte: ['graveThrust', { pitch: 1.15, gain: 0.9 }],
  wail: ['wailBlast'],
  bodyCut: ['mirrorSlash', { pitch: 0.92, gain: 1.15 }],
  bodyCutAgain: ['mirrorSlash', { gain: 1.15 }],
  bodyCutLast: ['mirrorSlash', { pitch: 0.78, gain: 1.35 }],
  bodyCleave: ['graveBlade', { pitch: 1.12 }],
  bodyPass: ['bodyPasses'],
  bodyPassAgain: ['bodyPasses', { pitch: 1.1 }],
  spiritEcho: ['spiritCalls'],
  spiritEchoAgain: ['spiritCalls', { pitch: 1.19 }],
  spiritWell: ['spiritSmites'],
  darkClaw: ['darkClaws'],
  darkClawAgain: ['darkClaws', { pitch: 1.12 }],
  darkReap: ['darkReaps'],
  darkSink: ['shadeSinks', { pitch: 0.8, gain: 1.4 }],
  darkRise: ['darkRises'],
  darkSnuff: ['windSnuffs'],
  spiritCry: ['spiritCries'],
  spadeRight: ['spadeSwings'],
  spadeLeft: ['spadeSwings', { pitch: 1.08 }],
  spadeChop: ['spadeChops'],
  spadePat: ['spadePats'],
  spadeReap: ['spadeReaps'],
  graveLeap: ['graveJumps'],
  graveLeapAgain: ['graveJumps', { pitch: 1.1 }],
  gravePlough: ['gravePloughs'],
  gravePloughAgain: ['gravePloughs', { pitch: 1.08 }],
  graveStep: ['graveJumps', { pitch: 1.3, gain: 0.6 }],
  graveDig: ['spadeDigs'],
  graveRows: ['graveRowsRise'],
  graveAmen: ['graveAmens'],
};
/** The voices of these belong to what they set free. */
const SILENT: ReadonlySet<string> = new Set([
  'blowUp',
  'swell',
  'colossusNova',
  'rootGrasp',
  'rootGrip',
  'shardVolley',
  'bond',
  'bodyDodge',
  'bodySplinters',
  'graveKnock',
  'graveHush',
  'spiritVolley',
  'darkWisps',
  'darkTear',
]);
type BossEvent = Extract<SimEvent, { type: 'boss' }>['event'];
const BOSS_CUE: Readonly<Record<string, Readonly<Record<BossEvent, SoundName>>>> = {
  foreman: { start: 'bossStart', phase: 'bossPhase', cart: 'cartHit', won: 'bossFalls' },
  warden: { start: 'wardenStart', phase: 'bossPhase', cart: 'cartHit', won: 'wardenFalls' },
  flameColossus: {
    start: 'colossusStart',
    phase: 'colossusCries',
    cart: 'colossusDrops',
    won: 'colossusFalls',
  },
  ancientRoot: { start: 'ancientWakes', phase: 'ancientCries', cart: 'heartOpens', won: 'ancientFalls' },
  gravedigger: { start: 'diggerStart', phase: 'diggerPhase', cart: 'diggerFalls', won: 'diggerRests' },
  unquietOne: { start: 'unquietStart', phase: 'unquietPhase', cart: 'spiritOpens', won: 'unquietFalls' },
};
const DROP: Readonly<Record<Rarity, SoundName>> = {
  common: 'dropCommon',
  uncommon: 'dropUncommon',
  rare: 'dropRare',
  epic: 'dropEpic',
  legendary: 'dropLegendary',
};
const ELEMENT = { frost: 'chill', fire: 'ignite', poison: 'venom', shadow: 'shadowMark' } as const;

const SMALL: ReadonlySet<EnemyKind> = new Set([
  'rat',
  'fuseRat',
  'crawler',
  'frostling',
  'frostSpider',
  'magmaTick',
  'thornling',
  'graveHand',
]);
/** How deep somebody is when they climb out of the ground, and when they call. */
const DEPTH: Readonly<Partial<Record<EnemyKind, number>>> = {
  guard: 0.76,
  lantern: 1.15,
  iceGolem: 0.62,
  lavaGolem: 0.55,
  rootwalker: 0.7,
  hornedBeetle: 0.6,
  tombGuardian: 0.6,
  shade: 1.4,
  graveSinger: 1.2,
};
const VOICE: Readonly<Partial<Record<EnemyKind, number>>> = {
  guard: 0.65,
  lantern: 1.3,
  frozenMiner: 0.86,
  iceHunter: 1.12,
  iceGolem: 0.5,
  frostWraith: 1.6,
  salamander: 0.9,
  fireDemon: 1.35,
  ashHound: 0.78,
  lavaGolem: 0.45,
  cinderPriest: 1.06,
  rootwalker: 0.62,
  spittingBloom: 0.95,
  bladeMantis: 1.7,
  hornedBeetle: 0.55,
  sporeMother: 1.25,
  delver: 0.92,
  shade: 1.7,
  shardCaster: 1.35,
  tombGuardian: 0.48,
  graveSinger: 1.5,
};
/** What the hero hears when one of the four comes back for a blow, and how deep. */
const ECHOES: Readonly<Record<EchoJob, readonly [SoundName, number]>> = {
  foreman: ['bossSlam', 0.94],
  warden: ['spearLunge', 0.92],
  hand: ['handFalls', 0.94],
  root: ['clubFalls', 0.94],
};

/** How deep somebody's breath sounds before they speak. */
const MOUTH: Readonly<Record<VillagerId, number>> = { odo: 0.72, karin: 1, lene: 1.45 };

/** The same for those who have something to ask. */
const BREATH: Readonly<Record<SoulBody, number>> = {
  ...{ miner: 0.86, elder: 0.7, boy: 1.3, child: 1.5, woman: 1.12, granny: 0.96 },
  ...{ thief: 1.2, runa: 0.95, mole: 1 },
};
/** What the four voices of a melody sound like. */
/** Which crystal sings how, and how each animal runs away. */
const CRYSTALS: Readonly<Record<Voice, SoundName>> = {
  curse: 'crystalCurse',
  ice: 'crystalIce',
  ember: 'crystalEmber',
  shard: 'crystalShard',
  bloom: 'crystalBloom',
};
const FLEES: Readonly<Record<CritterKind, SoundName>> = {
  mouse: 'mouseFlees',
  hare: 'hareFlees',
  newt: 'newtFlees',
  frog: 'frogFlees',
  beetle: 'beetleFlees',
};
const SONG: Readonly<Record<string, SoundName>> = {
  songIce: 'voiceIce',
  songAnvil: 'voiceAnvil',
  songFlower: 'voiceFlower',
};
type EventNamed<T extends SimEvent['type']> = Extract<SimEvent, { type: T }>;

/** Somebody asks, waits or says thank you. */
function tale(
  out: Player,
  e: EventNamed<'tell' | 'quest' | 'thing' | 'thief' | 'note' | 'soulLamp' | 'ore'>,
): void {
  const { x } = e;
  switch (e.type) {
    case 'tell': {
      const { body } = taleOf(e.tale);
      if (body === 'mole') out.play('moleSniffs', { x });
      else if (body === 'runa') out.play('menuTalk', { x, pitch: BREATH.runa });
      else if (body === 'thief') out.play('thiefLaughs', { x, gain: 0.7, pitch: 0.85 });
      else out.play('soulSpeaks', { x, pitch: BREATH[body] });
      break;
    }
    case 'quest':
      if (e.phase === 'begins') out.play('errandBegins', { x });
      else if (e.phase === 'ready') out.play('errandReady', { x });
      else if (e.phase === 'hunted') {
        out.play('soulHunted', { x });
        out.push(0.35, 0.8);
      } else {
        out.play('errandDone', { x });
        out.push(0.6, 2.4);
      }
      break;
    case 'thing':
      out.play(e.phase === 'hums' ? 'thingHums' : e.phase === 'taken' ? 'thingTaken' : 'pickFalls', { x });
      break;
    case 'soulLamp':
      // Each one sounds a little higher than the last.
      if (e.phase === 'lit') out.play('wickLit', { x, pitch: 2 ** ((e.n - 1) / 6) });
      else out.play('wickOut', { x });
      break;
    case 'note':
      out.play(SONG[e.thing] ?? 'voiceIce', { x, pitch: 2 ** (MELODY.notes[e.voice] / 12) });
      break;
    case 'thief':
      if (e.phase === 'comes') {
        out.play('thiefComes', { x });
        out.push(0.4, 1.4);
      } else if (e.phase === 'laughs') out.play('thiefLaughs', { x });
      else if (e.phase === 'hit') out.play('thiefHurt', { x });
      else if (e.phase === 'caught') {
        out.play('thiefHurt', { x, pitch: 0.8 });
        out.play('wagerWon', { x, delay: 0.25 });
      }
      break;
    case 'ore':
      if (e.phase === 'hit') out.play('pickHits', { x });
      else if (e.phase === 'breaks') out.play('pickBreaks', { x });
      else if (e.phase === 'clinks') out.play('bladeSlips', { x });
      else out.play('thingHums', { x, pitch: 0.75 });
      break;
  }
}

/** What only one stage has. */
const MARVEL_SOUND: Readonly<Partial<Record<MarvelWhat, SoundName>>> = {
  sings: 'canarySings',
  panics: 'canaryPanics',
  lit: 'gasLit',
  blows: 'gasBlows',
  drinks: 'budDrinks',
  refuses: 'budRefuses',
  opens: 'budOpens',
  shoots: 'budShoots',
  wilts: 'budWilts',
  cracks: 'iceTears',
  breaks: 'iceGives',
  closes: 'iceCloses',
  dips: 'basinDips',
  cools: 'basinCools',
  calls: 'mirrorCalls',
  enters: 'mirrorEnters',
  soul: 'mirrorSoul',
  whole: 'mirrorWhole',
  leaves: 'mirrorLeaves',
};
const EDGE_SOUND: Readonly<Record<EdgeId, SoundName>> = {
  slow: 'edgeSlow',
  bleed: 'edgeBleed',
  fell: 'edgeFell',
  leech: 'edgeLeech',
  sunder: 'edgeSunder',
  weaken: 'edgeWeaken',
  point: 'edgePoint',
};
/** The seals: a chord in D major that opens from below. */
const SEAL_TONES = [0.749, 1, 1.26, 1.498, 2] as const;

/** Decides which sound belongs to what just happened. */
export function react(out: Player, e: SimEvent, world: World): void {
  if (works(out, e)) return;
  switch (e.type) {
    case 'swing':
      swing(out, e);
      break;
    case 'heavyWindup':
      out.play('charge', { x: e.x });
      break;
    case 'hit':
      hit(out, e);
      break;
    case 'quake':
      if (e.ice) {
        out.play('iceRow', { x: e.x });
        out.push(0.25, 0.2);
        break;
      }
      out.play('quake', { x: e.x, pitch: e.heavy ? 0.9 : 1.15, gain: e.heavy ? 1 : 0.65 });
      out.push(e.heavy ? 0.6 : 0.3, 0.35);
      break;
    case 'orbit':
      out.play('hammersCalled', { x: e.x });
      break;
    case 'orbitEnds':
      out.play('hammersFade', { x: e.x });
      break;
    case 'whirl':
      // Both heads pass by, a little higher with every round.
      out.play('whirl', { x: e.x, pitch: 1 + Math.min(8, e.half) * 0.02, gain: 0.8 });
      break;
    case 'throwBlade':
      out.play('throwBlade', { x: e.x });
      break;
    case 'bladeGone':
      out.play('bladeBack', { x: e.x });
      break;
    case 'windBlade':
      out.play('windBlade', { x: e.x });
      break;
    case 'heartbeat':
      out.play('heartbeat', { x: e.x });
      out.push(0.5, 0.4);
      break;
    case 'emberRing':
    case 'plateBreaks':
    case 'plateGrows':
      out.play(e.type, { x: e.x });
      break;
    case 'guardian':
      out.play('guardian', { x: e.x });
      out.push(0.7, 0.5);
      break;
    case 'slow':
      out.play('slowTime');
      out.push(0.85, e.duration);
      break;

    case 'lootFell':
      out.play(DROP[e.rarity], { x: e.x });
      if (e.rarity === 'epic' || e.rarity === 'legendary') out.push(0.6, e.rarity === 'epic' ? 0.9 : 2);
      break;
    case 'lootTaken':
      out.play('take', { x: e.x });
      break;
    case 'bagFull':
      out.play('sealed', { pitch: 1.5, gain: 0.5 });
      break;
    case 'equip':
      if (e.off) out.play('takeOff');
      else if (e.slot === 'accessory') out.play('attribute', { pitch: 1.35, gain: 0.8 });
      else out.play(e.slot === 'weapon' ? 'equipWeapon' : 'equipArmour');
      break;
    case 'broken':
      out.play('breakDown');
      break;
    case 'levelUp':
      out.play('levelUp');
      out.push(0.6, 1.6);
      break;
    case 'attribute':
      out.play('attribute', { pitch: e.attribute ? 1 : 0.75 });
      break;
    case 'trader':
      out.play('mole', { x: e.x });
      break;
    case 'bought':
    case 'sold':
      out.play('trade', { pitch: e.type === 'sold' ? 1.1 : 1 });
      break;

    case 'dash':
      // With the Hollow Mantle nobody dashes, see heroBlink.
      if (!e.hollow) out.play('dash', { x: e.x });
      break;
    case 'dodge':
      out.play('dodge', { x: e.x });
      break;
    case 'playerHurt':
      out.play('hurt', { x: e.x, pitch: e.heavy ? 0.84 : 1, gain: e.heavy ? 1.15 : 1 });
      out.push(0.75, 0.3);
      break;
    case 'heal':
      if (e.amount >= 1) out.play('heal', { x: e.x });
      break;
    case 'drink':
      out.play('drink', { x: e.x });
      break;
    case 'heavyNotReady':
      out.play('tooEarly');
      break;
    case 'heavyReady':
      out.play('blowReady', { x: e.x });
      break;
    case 'noPotion':
      out.play('emptyBottle');
      break;
    case 'drop':
    case 'pickup':
      out.play('bottle', { x: e.x, pitch: e.type === 'pickup' ? 1.12 : 0.9 });
      break;

    case 'spawn':
      if (e.elite) {
        out.play('eliteSpawn', { x: e.x });
        out.push(0.6, 0.8);
      }
      if (e.kind === 'bat' || e.kind === 'frostWraith') out.play('swoop', { x: e.x, pitch: 0.8 });
      else if (e.kind === 'shade') out.play('wispFlies', { x: e.x, pitch: 0.8 });
      else if (SMALL.has(e.kind)) out.play('digSmall', { x: e.x });
      else out.play('dig', { x: e.x, pitch: DEPTH[e.kind] ?? 1 });
      if (ENEMIES[e.kind].hot) out.play('fireLives', { x: e.x, gain: 0.8 });
      if (ENEMIES[e.kind].cold) out.play('iceCrack', { x: e.x, pitch: 0.7, gain: 0.8 });
      break;
    case 'windup':
      out.play(WARNING[e.attack] ?? 'warnSwing', { x: e.x });
      out.push(isBoss(e.kind) ? 0.5 : 0.35, 0.3);
      break;
    case 'strike': {
      if (SILENT.has(e.attack)) break;
      const [name, options] = STRIKE[e.attack] ?? ['swingBig'];
      out.play(name, { x: e.x, ...options });
      break;
    }
    case 'land':
      if (e.kind === 'colossusHand' || e.kind === 'rootNode') break;
      if (e.kind === 'foreman') out.play('bossSlam', { x: e.x, pitch: 0.86 });
      else if (e.kind === 'frostWarden') out.play('golemPound', { x: e.x, pitch: 1.1 });
      else if (e.kind === 'gravedigger') out.play('graveLands', { x: e.x });
      else out.play('land', { x: e.x, pitch: 1.1 - Math.min(0.4, e.radius * 0.1) });
      break;
    case 'boss':
      out.play((BOSS_CUE[e.boss] ?? BOSS_CUE.foreman)[e.event], { x: e.x });
      // In the last phase she has no shield any more.
      if (e.boss === 'warden' && e.event === 'phase' && e.phase === 2)
        out.play('shieldShatters', { x: e.x, delay: 0.05 });
      out.push(0.8, e.event === 'won' ? 3.5 : 1.2);
      break;
    case 'shock':
      out.play(e.big ? 'shockwave' : 'crackRuns', { x: e.x });
      break;
    case 'ring':
      out.play('ringRuns', { x: e.x });
      break;
    case 'pillar':
      out.play(world.map.look === 2 ? 'icePillarBreaks' : 'pillarBreak', { x: e.x });
      out.push(0.8, 1);
      break;
    case 'pillarWorn':
      out.play('pillarCracks', { x: e.x });
      break;
    case 'bareIce':
      out.play('stormStrips');
      out.push(0.7, 1.6);
      break;
    case 'gale':
      out.play('galeBlows');
      break;
    case 'graveSeal':
      out.play('graveSeal');
      out.push(0.8, 3);
      break;
    case 'stagger':
      // Its fall has a sound of its own.
      if (e.kind === 'flameColossus' || e.kind === 'ancientRoot' || e.kind === 'rootNode') break;
      if (e.kind === 'foreman') out.play('bossDazed', { x: e.x });
      else if (e.kind === 'frostWarden') out.play('wardenDazed', { x: e.x });
      else if (e.kind === 'unquietOne') out.play('spiritDazed', { x: e.x });
      else if (e.kind === 'gravedigger') out.play('diggerDazed', { x: e.x });
      else if (!SMALL.has(e.kind) && e.kind !== 'bat')
        out.play('stagger', { x: e.x, pitch: DEPTH[e.kind] ?? 1 });
      break;
    case 'block':
      out.play('block', { x: e.x });
      break;
    case 'guardBreak':
      out.play('guardBreak', { x: e.x });
      out.push(0.5, 0.3);
      break;
    case 'wallSlam':
      out.play('wallSlam', { x: e.x });
      break;
    case 'shield':
      out.play(e.up ? 'shieldUp' : 'shieldBreak', { x: e.x });
      break;
    case 'call':
      out.play('call', {
        x: e.x,
        pitch: SMALL.has(e.kind) || e.kind === 'bat' ? 1.5 : 1,
      });
      out.push(0.7, 0.8);
      break;
    case 'champion':
      out.play('championFalls', { x: e.x });
      break;
    case 'enrage':
      out.play('enrage', { x: e.x });
      out.push(0.6, 0.5);
      break;
    case 'enemyHeal':
      out.play('venom', { x: e.x, pitch: 0.7, gain: 1.3 });
      break;
    case 'split':
      out.play('split', { x: e.x });
      break;
    case 'status':
      out.play(e.frozen ? 'freeze' : ELEMENT[e.element], { x: e.x });
      break;
    case 'marvel': {
      const name = MARVEL_SOUND[e.what];
      if (name) out.play(name, { x: e.x });
      if (e.what === 'opens' && e.bud === 'sleep') out.play('budSleeps', { x: e.x });
      if (e.what === 'blows') out.push(0.8, 1.4);
      break;
    }
    case 'edge':
      if (e.first) out.play(EDGE_SOUND[e.edge], { x: e.x });
      break;
    case 'shadowBurst':
      out.play('cursedBlast', { x: e.x, pitch: 1.3, gain: 0.7 });
      break;

    case 'bombThrown':
      out.play('fuse', { x: e.toX });
      break;
    case 'chargeDropped':
      out.play('ticking', { x: e.x });
      break;
    case 'bombReturned':
      out.play('bombReturn', { x: e.x });
      break;
    case 'kegLit':
      out.play('fuse', { x: e.x, gain: 1.5, pitch: 1.25 });
      break;
    case 'blast':
      if (e.kind === 'magma') {
        out.play('tickBursts', { x: e.x });
        out.push(0.35, 0.25);
        break;
      }
      out.play('blast', { x: e.x, pitch: e.kind === 'keg' ? 0.85 : 1.1, gain: e.kind === 'keg' ? 1 : 0.8 });
      out.push(0.8, 0.5);
      break;
    case 'spikes':
      if (e.phase !== 'down') out.play(e.phase === 'click' ? 'spikesClick' : 'spikesStrike', { x: e.x });
      break;
    case 'cartWarn':
      out.play('cart');
      out.push(0.5, 2.2);
      break;
    case 'cartHit':
      out.play('cartHit', { x: e.x });
      break;
    case 'cart':
      if (e.phase === 'rolls') {
        out.play('cartHit', { x: e.x, gain: 0.35, pitch: 1.25 });
        out.play('cartRolls', { x: e.x });
      } else if (e.phase === 'crashes') {
        out.play('cartBreaks', { x: e.x });
        out.push(0.5, 0.4);
      } else if (e.phase === 'searched') out.play('stoneHit', { x: e.x, pitch: 0.85 });
      else out.play('cartHit', { x: e.x, gain: 0.3, pitch: 1.4 });
      break;
    case 'rockWarn':
      out.play('rockWarn', { x: e.x });
      break;
    case 'rockFall':
      out.play('rockFall', { x: e.x });
      break;
    case 'mire':
      out.play('mire', { x: e.x });
      break;

    case 'heroFrozen':
      out.play('frozenSolid', { x: e.x });
      out.push(0.85, 1);
      break;
    case 'struggle':
      out.play('iceCrack', { x: e.x });
      break;
    case 'heroThawed':
      out.play('wardBreak', { x: e.x, pitch: 0.85 });
      break;
    case 'shotEnd':
      if (e.petal) {
        out.play('petalCut', { x: e.x, gain: e.broken ? 1.2 : 0.8, pitch: e.broken ? 1.1 : 0.9 });
        break;
      }
      if (e.dark) {
        out.play('shardEnds', { x: e.x, gain: e.broken ? 1.3 : 0.7, pitch: e.broken ? 1.12 : 0.95 });
        break;
      }
      out.play(e.fire ? 'fireballEnds' : 'icicleBreak', {
        x: e.x,
        gain: e.broken ? 1.3 : 0.8,
        pitch: e.broken ? 1.15 : 1,
      });
      break;
    case 'shot':
      // Fire and ice are heard once for all of them. Splinters of the void leave one after the other.
      if (e.dark) out.play('shardsFly', { x: e.x });
      break;
    case 'webLands':
      out.play('webLands', { x: e.x });
      break;
    case 'iceWarn':
      out.play('iceSwell', { x: e.x, pitch: e.spikes ? 1.5 : 1, gain: e.spikes ? 0.6 : 1 });
      break;
    case 'iceBurst':
      out.play(e.spikes ? 'thornBurst' : 'iceBurst', { x: e.x });
      if (!e.spikes) out.push(0.4, 0.3);
      break;
    case 'vent':
      out.play(e.phase === 'warn' ? 'ventHiss' : 'ventBlow', { x: e.x });
      break;
    case 'sheet':
      out.play('floorFreezes', { x: e.x });
      break;
    case 'plate':
      out.play('plateBreak', { x: e.x, pitch: e.left === 0 ? 0.82 : 1.05 });
      if (e.left === 0) out.push(0.5, 0.4);
      break;
    case 'ward':
      out.play(e.up ? 'wardUp' : 'wardBreak', { x: e.x });
      break;
    case 'skip':
      out.play('leap', { x: e.x, pitch: 1.3, gain: 0.6 });
      break;

    case 'scorch':
      out.play('scorch', { x: e.x, gain: e.from === 'burn' ? 0.6 : 1 });
      break;
    case 'heroBurns':
      out.play('clothesBurn', { x: e.x });
      break;
    case 'heroDoused':
      out.play('clothesOut', { x: e.x });
      break;
    case 'lavaHiss':
      out.play('lavaHiss', { x: e.x, gain: e.enemy ? 0.8 : 1 });
      break;
    case 'fire':
      if (!e.pool) out.play('fireLives', { x: e.x, gain: e.own ? 0.7 : 0.45 });
      break;
    case 'jet':
      out.play(e.phase === 'warn' ? 'jetWarn' : 'jetBlow', { x: e.x });
      break;
    case 'geyser':
      out.play(e.phase === 'warn' ? 'geyserWarn' : 'geyserBlow', { x: e.x });
      if (e.phase === 'blow') out.push(0.4, 0.4);
      break;
    case 'slab':
      out.play(e.phase === 'crack' ? 'slabCracks' : e.phase === 'sink' ? 'slabSinks' : 'slabRises', {
        x: e.x,
      });
      break;
    case 'lumpLands':
      out.play('lumpLands', { x: e.x });
      break;
    case 'tickLit':
      out.play('warnSwell', { x: e.x, pitch: 1.25, gain: 0.8 });
      break;
    case 'blink':
      out.play('blinkAway', { x: e.x });
      out.play('blinkAway', { x: e.toX, pitch: 0.8, delay: e.duration });
      break;
    case 'kindle':
      if (e.up) out.play('kindled', { x: e.x, pitch: 1.1, gain: 0.7 });
      break;
    case 'raised':
      out.play('raised', { x: e.x });
      out.push(0.5, 0.6);
      break;
    case 'core':
      out.play(e.weak ? 'coreHit' : 'shellHit', { x: e.x });
      break;
    case 'charge':
      out.play('bladeGlows', { x: e.x, pitch: 0.84 + e.step * 0.16, gain: 0.7 + e.step * 0.15 });
      break;
    case 'emberBurst':
      out.play('emberBlast', { x: e.x, gain: 0.6 + Math.min(0.4, e.count * 0.05) });
      break;
    case 'smelt':
      out.play('smelt', { x: e.x });
      break;
    case 'slag':
      out.play(e.up ? 'slagGrows' : 'plateBreaks', { x: e.x });
      break;
    case 'hand':
      if (e.phase === 'lift') out.play('handLifts', { x: e.x });
      else {
        out.play(e.job === 'clap' ? 'handsMeet' : 'handLands', {
          x: e.x,
          gain: e.job === 'swipe' ? 0.5 : 1,
          pitch: e.job === 'swipe' ? 1.25 : 1,
        });
        out.push(0.6, 0.4);
      }
      break;
    case 'tide':
      out.play(e.phase === 'warn' ? 'lakeSwells' : e.phase === 'rise' ? 'lakeRises' : 'lakeFalls');
      if (e.phase !== 'ebb') out.push(0.5, 1);
      break;
    case 'fireWall':
      out.play('wallBurns', { x: e.x, delay: Math.max(0, e.duration - 0.2) });
      break;
    case 'nova':
      out.play('novaBursts', { x: e.x });
      out.push(0.9, 1.4);
      break;
    case 'coreOut':
      out.play('coreGoesOut', { x: e.x, pitch: 0.92 + (3 - e.left) * 0.06 });
      out.push(0.7, 1);
      break;

    case 'heroPoisoned':
      out.play('poisoned', { x: e.x });
      break;
    case 'wither':
      out.play('poisonBites', { x: e.x });
      break;
    case 'heroCleansed':
      out.play('cleansed', { x: e.x });
      break;
    case 'wash':
      out.play('dewcup', { x: e.x, pitch: 1.2, gain: 0.6 });
      break;
    case 'bogStep':
      out.play('bogStep', { x: e.x });
      break;
    case 'heroHeld':
      out.play('rootsGrab', { x: e.x });
      out.push(0.5, 0.5);
      break;
    case 'rootCut':
      out.play('rootCut', { x: e.x, pitch: 1.25 - e.left * 0.25 });
      break;
    case 'heroFreed':
      out.play('rootsTorn', { x: e.x });
      break;
    case 'patch':
      if (e.kind === 'mend') out.play('mended', { x: e.x });
      break;
    case 'tossLands':
      out.play(e.seed ? 'seedLands' : 'globLands', { x: e.x });
      break;
    case 'seed':
      out.play(e.crushed ? 'seedCrushed' : 'seedHatches', { x: e.x });
      break;
    case 'vine':
      if (e.phase === 'warn') out.play('vineWarn', { x: e.x });
      else if (e.phase === 'close') out.play('rootsGrab', { x: e.x, pitch: 1.15, gain: 0.7 });
      else if (e.phase === 'hurt') out.play('rootCut', { x: e.x });
      else if (e.phase === 'cut') out.play('rootsTorn', { x: e.x, pitch: 1.2, gain: 0.8 });
      break;
    case 'snapper':
      if (e.phase !== 'open') out.play(e.phase === 'warn' ? 'snapperWarn' : 'snapperBites', { x: e.x });
      break;
    case 'puff':
      if (e.phase !== 'grow') out.play(e.phase === 'swell' ? 'puffSwells' : 'puffBursts', { x: e.x });
      break;
    case 'dewcup':
      if (e.open) out.play('dewcup', { x: e.x });
      break;
    case 'rustle':
      out.play('rustle', { x: e.x });
      break;
    case 'unveil':
      out.play('unveil', { x: e.x });
      break;
    case 'bush':
      out.play('bushShakes', { x: e.x });
      break;
    case 'grasp':
      out.play('rootsGrab', { x: e.x, pitch: 0.85, gain: e.caught ? 1 : 0.8 });
      break;
    case 'burrow':
      out.play('burrow', { x: e.x });
      break;
    case 'spears':
      out.play('groundCracks', { x: 'x' in e.shape ? e.shape.x : undefined });
      break;
    case 'spearsUp':
      out.play('spearsUp', { x: e.x });
      break;
    case 'fence':
      if (e.phase === 'grow') out.play('fenceGrows', { x: e.x });
      else if (e.phase === 'hurt') out.play('rootCut', { x: e.x, pitch: 0.85 });
      else out.play('rootsTorn', { x: e.x, pitch: 0.85, gain: e.phase === 'cut' ? 1 : 0.4 });
      break;
    case 'nodeGone':
      out.play('nodeDies', { x: e.x, pitch: 0.92 + (2 - e.left) * 0.08 });
      out.push(0.6, 0.8);
      break;
    case 'club':
      out.play(e.phase === 'land' ? 'clubLands' : 'clubLifts', { x: e.x });
      if (e.phase === 'land') out.push(0.5, 0.35);
      break;
    case 'swamp':
      out.play('poisonRises', { pitch: e.rises ? 1 : 0.75, gain: e.rises ? 1 : 0.6 });
      if (e.rises) out.push(0.5, 1.4);
      break;
    case 'snared':
      out.play('rootsGrab', { x: e.x, pitch: 1.1, gain: 0.7 });
      break;
    case 'faded':
      out.play('fades', { x: e.x });
      break;
    case 'thorns':
      out.play('thorns', { x: e.x });
      break;
    case 'thunder':
      out.play('thunder', { x: e.x });
      out.push(0.4, 0.3);
      break;
    case 'flower':
      if (e.phase === 'grow') out.play('flowerGrows', { x: e.x });
      break;
    case 'grave':
      if (e.phase === 'his') break;
      out.play(e.phase === 'warn' ? 'graveSags' : e.phase === 'open' ? 'graveOpens' : 'graveCloses', {
        x: e.x,
      });
      if (e.phase === 'open') out.push(0.4, 0.3);
      break;
    case 'knock':
      out.play(e.n < 2 ? 'graveKnocks' : 'graveAnswers', { x: e.x, pitch: 1 - e.n * 0.04 });
      out.push(0.3, 0.3);
      break;
    case 'coffin':
      out.play('coffinFalls', { x: e.x, delay: 0.35 });
      break;
    case 'lamp':
      out.play(e.on ? 'lampShown' : 'lampCovered', { x: e.x });
      break;
    case 'interred':
      out.play('interred', { x: e.x, pitch: e.size > 0.6 ? 0.85 : 1.05 });
      break;
    case 'secondBlade':
      out.play('secondBlade', { x: e.x });
      break;
    case 'heroBlink':
      out.play('heroBlink', { x: e.tx });
      break;
    case 'shadowBlow':
      out.play(e.phase === 'stand' ? 'shadowStands' : 'shadowStrikes', { x: e.x });
      break;
    case 'ally':
      out.play(e.phase === 'rise' ? 'minersRise' : e.phase === 'sink' ? 'minersRest' : 'minerStrikes', {
        x: e.x,
      });
      break;
    case 'grace':
      out.play('graceFlares', { x: e.x });
      out.push(0.85, 1.4);
      break;
    case 'pickGrows':
      out.play('pickGrows', { x: e.x });
      break;
    case 'tipped':
      out.play('beetleTips', { x: e.x });
      out.push(0.35, 0.3);
      break;

    case 'brink':
      out.play('brink', { x: e.x });
      break;
    case 'heroFalls':
      out.play('heroPlunges', { x: e.x });
      out.push(0.85, 0.9);
      break;
    case 'heroReturns':
      out.play('heroReturns', { x: e.x });
      break;
    case 'plunge':
      out.play('plunge', { x: e.x, pitch: SMALL.has(e.kind) ? 1.5 : (VOICE[e.kind] ?? 1) });
      break;
    case 'rift':
      out.play(e.phase === 'warn' ? 'riftWarn' : e.phase === 'open' ? 'riftOpen' : 'riftShut', { x: e.x });
      break;
    case 'well':
      out.play(e.phase === 'warn' ? 'wellWarn' : e.phase === 'pull' ? 'wellPull' : 'wellBurst', { x: e.x });
      if (e.phase === 'burst') out.push(0.4, 0.4);
      break;
    case 'candle':
      out.play(e.lit ? 'candleLit' : 'candleOut', { x: e.x });
      break;
    case 'lantern':
      out.play(e.now === 'low' ? 'lanternLow' : e.now === 'out' ? 'lanternOut' : 'lanternBack', { x: e.x });
      break;
    case 'gnaw':
      out.play('shadowBites', { x: e.x });
      break;
    case 'dawn':
      out.play('dawn', { x: e.x });
      out.push(0.7, 0.5);
      break;
    case 'wisp':
      out.play('wispFlies', { x: e.x });
      break;
    case 'wispEnd':
      // One that hits is heard as the shadow it leaves.
      if (e.how !== 'hit') out.play(e.how === 'cut' ? 'wispCut' : 'wispFades', { x: e.x });
      break;
    case 'heroMarked':
      out.play('dreadMarks', { x: e.x });
      break;
    case 'dreadBurst':
      out.play('dreadBurst', { x: e.x });
      out.push(0.6, 0.4);
      break;
    case 'heroUnmarked':
      out.play('dreadFades', { x: e.x });
      break;
    case 'sink':
      out.play('shadeSinks', { x: e.x, pitch: e.down ? 1 : 1.25 });
      break;
    case 'bond':
      out.play(e.up ? 'bondTies' : 'bondBreaks', { x: e.x });
      break;
    case 'parry':
      out.play('parry', { x: e.x });
      out.push(0.35, 0.25);
      break;
    case 'husk':
      out.play('huskFalls', { x: e.x });
      out.push(0.9, 2);
      break;
    case 'echo': {
      const [blow, pitch] = ECHOES[e.job];
      if (e.phase === 'aim') out.play('echoComes', { x: e.x, pitch: 0.8 + pitch * 0.2 });
      else {
        out.play(blow, { x: e.x, pitch });
        out.play('echoBlow', { x: e.x });
      }
      break;
    }
    case 'echoGone':
      out.play('echoShatters', { x: e.x, pitch: 0.9 + (3 - e.left) * 0.06 });
      out.push(0.6, 0.9);
      break;
    case 'ritual':
      if (e.phase === 'begin') {
        out.play('ritualBegins');
        out.push(0.7, 1.5);
      } else if (e.phase === 'touch') out.play('sealTouched', { x: e.x });
      else if (e.phase === 'broken') out.play('sealLost', { x: e.x });
      else {
        // Every seal is a tone of the same chord. The last one closes it.
        out.play('sealSet', {
          x: e.x,
          pitch: SEAL_TONES[clamp(SEAL_TONES.length - 1 - e.left, 0, SEAL_TONES.length - 1)],
        });
        out.push(0.7, 1.2);
      }
      break;
    case 'peace':
      out.play('peaceComes', { delay: 0.6 });
      out.push(0.95, 5);
      break;

    case 'notice':
      if (e.first && !SMALL.has(e.kind) && e.kind !== 'bat')
        out.play(isWild(e.kind) ? 'beastSpeaks' : 'notice', { x: e.x, pitch: VOICE[e.kind] ?? 1 });
      break;
    case 'place':
      if (e.first) out.play('newPlace');
      break;
    case 'camp':
      out.play('campLit', { x: e.x });
      break;
    case 'rest':
      out.play('rest', { delay: 0.1 });
      break;
    case 'travel':
      out.play('campLit', { pitch: 1.25, gain: 0.6 });
      break;
    case 'chest':
      out.play('chest', { x: e.x, pitch: e.rich ? 0.86 : 1, gain: e.rich ? 1.2 : 1 });
      break;
    case 'coins':
      out.play('coins', { x: e.x, delay: 0.12 });
      break;
    case 'gold':
      out.play('gold', { x: e.x });
      break;
    case 'lever':
      out.play('lever', { x: e.x });
      break;
    case 'gate':
      // Heard wherever it stands: the player should know that the lever did something.
      out.play('gate', { x: e.x, delay: 0.35 });
      break;
    case 'sealed':
      out.play('sealed', { x: e.x });
      break;
    case 'locked':
      out.play('sealed', { x: e.x, pitch: 1.3, gain: 0.6 });
      break;
    case 'shutBehind':
      out.play('sealed', { x: e.x, gain: 0.7, pitch: 0.9 });
      break;
    case 'door':
      out.play('doorOpens', { x: e.x });
      out.push(0.5, 1);
      break;
    case 'shut':
      out.play('sealed', { x: e.x });
      break;
    case 'foe':
      out.play('doorCrystal', { delay: 0.5, pitch: 1 - Math.min(4, e.left) * 0.05 });
      break;
    case 'ready':
      out.play('doorReady', { delay: 1.1 });
      break;
    case 'ascend':
      out.play('descend', { pitch: 1.2, gain: 0.8 });
      break;
    case 'crack':
      out.play(e.broken ? 'crackOpen' : 'crackHit', { x: e.x });
      if (e.broken) out.push(0.6, 0.6);
      break;
    case 'smash': {
      const { x, stuff, broken } = e;
      // The bigger, the deeper.
      const pitch = Math.min(1.35, Math.max(0.75, 1.28 - e.size * 0.6));
      if (e.falls && broken) out.play('pillarGives', { x });
      else if (stuff === 'wood' || stuff === 'root')
        out.play(broken ? 'woodBreaks' : 'woodHit', { x, pitch: stuff === 'root' ? 0.75 : pitch });
      else if (stuff === 'clay') out.play('jarBreaks', { x, pitch });
      else if (stuff === 'ash') out.play('ashFalls', { x });
      else if (stuff === 'plant') out.play('plantCut', { x });
      else if (stuff === 'ice' && broken) out.play('iceBurst', { x, gain: 0.55, pitch: pitch * 1.15 });
      else out.play(broken ? 'stoneBreaks' : 'stoneHit', { x, pitch });
      break;
    }
    case 'hollow':
      if (e.phase === 'trickles') out.play('gritTrickles', { x: e.x });
      else if (e.phase === 'cracks') out.play('wallHollow', { x: e.x });
      else if (e.phase === 'falls') {
        out.play('wallHollow', { x: e.x, pitch: 0.8 });
        out.play('crackOpen', { x: e.x, delay: 0.12 });
        out.push(0.6, 0.6);
      } else if (world.realm?.forge) out.play('forgeOpens', { x: e.x, delay: 0.2 });
      else out.play('secretOpens', { x: e.x, delay: 0.2 });
      break;
    case 'toppled':
      out.play('pillarFalls', { x: e.x });
      out.push(0.35, 0.3);
      break;
    case 'treasure':
      out.play('treasureFound', { x: e.x, delay: 0.15 });
      break;
    case 'sleeper': {
      const { shell, x } = e;
      const pitch = shell === 'ash' ? 1.35 : 1;
      if (e.phase === 'murmurs') out.play('sleeperMurmurs', { x, pitch: shell === 'ice' ? 1.5 : 1 });
      else if (e.phase === 'stirs') {
        out.play(shell === 'earth' ? 'earthStirs' : 'stoneStirs', { x, pitch });
        if (shell === 'ice') out.play('iceCrack', { x, gain: 0.8 });
        if (shell === 'roots') out.play('groundCracks', { x });
      } else {
        if (shell === 'ice') out.play('iceBurst', { x });
        else if (shell === 'roots') out.play('rootsTorn', { x });
        else out.play(shell === 'earth' ? 'earthOpens' : 'stoneBursts', { x, pitch });
        out.push(0.45, 0.4);
      }
      break;
    }
    case 'keepsake':
      out.play('keepsake', { x: e.x });
      break;
    case 'ambush':
      if (e.phase === 'start') {
        out.play('ambush');
        out.push(0.8, 1.5);
      }
      out.play(e.phase === 'start' ? 'barsUp' : 'gate', { gain: 0.9, delay: e.phase === 'won' ? 0.7 : 0 });
      if (e.phase === 'won')
        out.play(
          world.realm?.ambushes.find((a) => a.spot.id === e.ambush)?.spot.heart ? 'sealBreak' : 'waveCleared',
        );
      break;
    case 'upgrade':
      out.play('upgrade');
      break;
    case 'descend':
      out.play('descend');
      break;

    case 'boards':
      out.play(e.left > 0 ? 'boardHit' : 'boardsBreak', { x: e.x });
      if (e.left === 0) out.push(0.7, 1.2);
      break;
    case 'talk':
      out.play('menuTalk', { pitch: MOUTH[e.who] });
      break;
    case 'tell':
    case 'quest':
    case 'thing':
    case 'soulLamp':
    case 'note':
    case 'thief':
    case 'ore':
      tale(out, e);
      break;
    case 'shrine':
      out.play('shrineGives', { x: e.x });
      out.push(0.35, 1.2);
      break;
    case 'blessing':
      // Its beginning is heard at the altar, or in the well.
      if (e.phase === 'ends') out.play('blessingEnds');
      break;
    case 'warded':
      out.play('stoneHolds', { x: e.x, pitch: 1.1 - e.left * 0.08 });
      break;
    case 'wish':
      if (e.phase === 'coin') out.play('coinFalls', { x: e.x });
      else if (e.phase === 'poor') out.play('sealed', { x: e.x, pitch: 1.3, gain: 0.5 });
      else if (e.wish === 'guests') {
        out.play('wellWakes', { x: e.x });
        out.push(0.6, 0.8);
      } else if (e.wish !== 'nothing') out.play('wellGives', { x: e.x });
      break;
    case 'gong':
      out.play(e.loud ? 'gongLoud' : 'gongDull', { x: e.x });
      if (e.loud) out.push(0.75, 1.6);
      break;
    case 'chime':
      out.play(CRYSTALS[e.voice], {
        ...{ x: e.x, gain: 0.25 + e.loud * 0.75 },
        pitch: 2 ** (CHIME.notes[e.note] / 12),
      });
      break;
    case 'critter':
      out.play(FLEES[e.kind], { x: e.x });
      break;
    case 'anvil':
      out.play('anvilRings', { x: e.x, gain: 0.55 });
      break;
    case 'forge':
      if (world.player.pick) out.play('menuTalk', { pitch: BREATH.runa });
      break;
    case 'forged':
      // Three blows in the window, then the water.
      for (const i of [0, 1, 2])
        out.play('anvilRings', { menu: true, delay: 0.05 + i * 0.55, pitch: 1 + i * 0.06 });
      out.play('forgeQuench', { menu: true, delay: FORGE.works, pitch: e.rarity === 'epic' ? 1.12 : 1 });
      out.push(0.4, 3);
      break;
    case 'soulFeels':
      if (e.afraid) out.play('soulGasps', { x: e.x, pitch: BREATH[taleOf(e.tale).body] });
      break;
    case 'soulDigs':
      out.play('moleDigs', { x: e.x });
      break;
    case 'hold':
      if (e.phase === 'starts') out.play('holdStarts', { x: e.x });
      else if (e.phase === 'wave') out.play('holdWave', { x: e.x });
      else if (e.phase === 'lost') out.play('errandLost', { x: e.x });
      break;
    case 'wager':
      out.play(e.phase === 'starts' ? 'wagerStarts' : e.phase === 'won' ? 'wagerWon' : 'errandLost', {
        x: e.x,
      });
      break;
    case 'melody':
      out.play(e.right ? 'melodyRight' : 'melodyWrong', { x: e.x, delay: 0.3 });
      break;
    case 'stolen':
      out.play('thiefSteals', { x: e.x });
      out.push(0.6, 1);
      break;
    case 'shards':
      out.play('shardsWon', { x: e.x, delay: 0.1 });
      break;
    case 'enterMine':
      out.play('mineWakes');
      break;
    case 'collapse':
      out.play('collapse');
      out.push(0.9, 4);
      break;
    case 'finale':
      farewell(out, e);
      break;

    case 'waveStart':
      out.play('waveStart');
      break;
    case 'waveCleared':
      out.play('waveCleared');
      break;
    case 'roomDone':
      out.play('gate', { delay: 0.9 });
      break;
    case 'gameOver':
      out.play('fallen', { x: world.player.x });
      out.push(0.9, 1.5);
      break;
  }
}

/** Every kind of weapon moves the air in its own way. */
function swing(out: Player, e: Extract<SimEvent, { type: 'swing' }>): void {
  const { x, attack } = e;
  const heavy = e.weight === 'heavy';
  if (attack.startsWith('dagger'))
    out.play('stab', { x, pitch: attack === 'dagger5' ? 0.85 : 1.2, gain: 0.85 });
  else if (attack.startsWith('short'))
    out.play(heavy ? 'swingBig' : 'swing', { x, pitch: heavy ? 1.05 : 1.16 });
  else if (attack.startsWith('spear'))
    out.play(heavy ? 'swingHuge' : 'stab', { x, pitch: heavy ? 1.2 : 0.86 });
  else if (attack.startsWith('great')) out.play('swingHuge', { x, pitch: heavy ? 0.8 : 1 });
  else if (attack === 'twinCall') out.play('swingBig', { x, pitch: 0.95 });
  else if (attack.startsWith('twin')) out.play('swingBig', { x, pitch: attack === 'twin4' ? 0.78 : 0.94 });
  else if (attack.startsWith('hammer')) out.play('swingHuge', { x, pitch: heavy ? 0.72 : 0.88 });
  else
    out.play(e.weight === 'light' ? 'swing' : 'swingBig', {
      x,
      pitch: attack === 'backslash' ? 1.1 : heavy ? 0.82 : 1,
    });
}

function hit(out: Player, e: Extract<SimEvent, { type: 'hit' }>): void {
  const small = e.kind === 'rat' || e.kind === 'bat';
  if (e.shielded) out.play('shieldHit', { x: e.x });
  else if (e.by === 'player')
    out.play(e.weight === 'light' ? 'hit' : 'hitBig', {
      x: e.x,
      pitch: small ? 1.22 : e.weight === 'heavy' ? 0.88 : e.kind === 'guard' ? 0.86 : 1,
    });
  if (e.crit) out.play('critical', { x: e.x });
  if (e.killed)
    out.play(small ? 'ratDeath' : 'crumble', {
      x: e.x,
      pitch: e.elite ? 0.7 : e.kind === 'bat' ? 1.3 : e.kind === 'guard' ? 0.82 : 1,
      gain: e.elite ? 1.3 : 1,
    });
  if (e.killed && e.elite) out.play('shieldBreak', { x: e.x, pitch: 0.7 });
  if (e.weight === 'heavy' && e.by === 'player') out.push(0.5, 0.15);
}
