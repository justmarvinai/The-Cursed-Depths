import type { SimEvent } from '../sim/core/events.ts';
import type { Player } from './reactions.ts';
import type { SoundName } from './sounds.ts';

type WorkEvent = Extract<SimEvent, { type: 'work' }>;

/** Bells of a riddle, in half tones above the lowest one. No two of them sound wrong together. */
export const BELLS = [0, 3, 5, 7, 10, 12, 15, 17] as const;

/** What each machine sounds like when it does something. */
const SOUND_OF: Readonly<Record<string, SoundName>> = {
  'lever-on': 'leverPull',
  'lever-off': 'leverPull',
  'lever-tick': 'leverTick',
  'plate-down': 'plateDown',
  'plate-up': 'plateUp',
  'valve-begins': 'valveTurn',
  'valve-turns': 'valveTurn',
  'valve-done': 'valveOpen',
  'box-begins': 'boxTwist',
  'box-turns': 'boxTwist',
  'box-done': 'boxDies',
  'captive-begins': 'digStones',
  'captive-turns': 'digStones',
  'captive-done': 'freed',
  'brazier-lit': 'brazierLit',
  'brazier-out': 'brazierOut',
  'rune-lit': 'signStep',
  'relic-taken': 'relicTaken',
  'altar-laid': 'altarTakes',
  'altar-empty': 'blockStuck',
  'altar-done': 'altarWakes',
  'stone-moves': 'blockMoves',
  'stone-slides': 'blockSlides',
  'stone-stops': 'blockStops',
  'stone-stuck': 'blockStuck',
  'bridge-opens': 'bridgeComes',
  'bridge-shuts': 'bridgeComes',
  'crumble-shakes': 'slabShakes',
  'crumble-falls': 'slabFalls',
  'hatch-shakes': 'hatchWarns',
  'hatch-opens': 'hatchOpens',
  'pad-throws': 'padThrows',
  'dart-warns': 'dartWarns',
  'dart-shoots': 'dartShoots',
  'crusher-warns': 'crusherWarns',
  'crusher-lands': 'crusherHits',
  'blade-swings': 'axeSwings',
  'spikes-warns': 'spikesClick',
  'spikes-lands': 'spikesStrike',
  'boulder-lands': 'rockFall',
  'order-right': 'answerRight',
  'path-right': 'answerRight',
  'latch-solved': 'answerWhole',
  'order-solved': 'answerWhole',
  'path-solved': 'answerWhole',
  'order-wrong': 'answerWrong',
  'path-wrong': 'answerWrong',
  'ladder-climbs': 'boardHit',
  'brood-comes': 'splashOut',
  'brood-hurts': 'splashIn',
  'stone-back': 'blockMoves',
  'crumble-back': 'plateUp',
  'storm-howls': 'stormBreaks',
  'storm-blows': 'stormBlows',
  'storm-fades': 'stormFades',
  'tide-comes': 'meltWakes',
  'tide-roars': 'meltRoars',
  'tide-takes': 'meltTakes',
  'tide-ends': 'meltRests',
  'echo-rises': 'shadeRises',
  'echo-steps': 'shadeSteps',
  'echo-touches': 'shadeTouches',
  'echo-fades': 'shadeFades',
  'ride-begins': 'rideStarts',
  'ride-hops': 'rideHops',
  'ride-lands': 'rideLands',
  'ride-ducks': 'rideDucks',
  'ride-swings': 'swing',
  'ride-falls': 'rideBroken',
  'ride-returns': 'rideLands',
  'ride-arrives': 'rideStops',
  'ride-back': 'rideStarts',
  'ride-crushed': 'rockFall',
  'ride-block-hits': 'rideCrash',
  'ride-fall-hits': 'rideCrash',
  'ride-beam-hits': 'rideCrash',
  'ride-gate-hits': 'rideCrash',
  'ride-fall-falls': 'rideDrops',
  'ride-gate-opens': 'rideSignal',
  'ride-gold-takes': 'rideGold',
  'ride-crate-breaks': 'woodBreaks',
  'ride-flyer-hits': 'rideWings',
  'ride-flyer-kills': 'ratDeath',
  'ride-boarder-boards': 'rideWings',
  'ride-boarder-bites': 'hit',
  'ride-boarder-kills': 'ratDeath',
};
/** What the way itself sounds like. */
const ROLLS: Readonly<Record<string, SoundName>> = {
  cart: 'rideRails',
  raft: 'rideWaves',
  sled: 'rideSnow',
  ferry: 'rideSouls',
};
/** Heard above everything else for a moment. */
const LOUD = new Set(['altar-done', 'latch-solved', 'order-solved', 'captive-done', 'valve-done']);

function machine(out: Player, { kind, what, x }: WorkEvent): void {
  if (what.startsWith('ring')) {
    const tone = BELLS[Number(what.slice(4)) % BELLS.length];
    out.play('riddleBell', { x, pitch: 2 ** (tone / 12) });
    return;
  }
  if (kind === 'ride' && what.startsWith('rolls')) {
    const [style, fast] = what.slice(6).split('-');
    out.play(ROLLS[style] ?? 'rideRails', { x, pitch: 0.82 + Number(fast) * 0.024 });
    return;
  }
  if (kind === 'ride' && what === 'chased') {
    out.play('boulderWarns', { x });
    for (const delay of [0.8, 3.4, 6]) out.play('boulderRolls', { x, delay });
    out.push(0.4, 1.5);
    return;
  }
  if (kind === 'gate') {
    out.play('gate', { x });
    return;
  }
  if (kind === 'boulder' && what === 'warns') {
    out.play('boulderWarns', { x });
    out.play('boulderRolls', { x, delay: 1 });
    out.push(0.4, 1.5);
    return;
  }
  const key = `${kind}-${what}`;
  const sound = SOUND_OF[key];
  if (sound) out.play(sound, { x });
  if (LOUD.has(key)) out.push(0.4, 1.2);
  if (key === 'tide-comes') out.push(0.5, 2);
}

/** Machines, water, jumps and the waves of a hall. Returns whether it was one of them. */
export function works(out: Player, e: SimEvent): boolean {
  switch (e.type) {
    case 'work':
      machine(out, e);
      return true;
    case 'heroLeaps':
      if (!e.high) out.play('leapOff', { x: e.x });
      return true;
    case 'heroLands':
      out.play('landing', { x: e.x, gain: e.hard ? 1.3 : 0.9, pitch: e.hard ? 0.85 : 1 });
      return true;
    case 'water':
      out.play(
        e.what === 'in'
          ? 'splashIn'
          : e.what === 'out'
            ? 'splashOut'
            : e.what === 'under'
              ? 'underWater'
              : 'gasps',
        { x: e.x },
      );
      return true;
    case 'drained':
      out.play('waterLeaves', { x: e.x });
      out.push(0.5, 2.5);
      return true;
    case 'siege':
      if (e.what === 'begins') {
        out.play('hornBlows');
        out.play('barsUp', { gain: 0.9, delay: 0.5 });
        out.push(0.7, 3);
      } else if (e.what === 'cleared') out.play('answerRight');
      else if (e.what === 'won') {
        out.play('answerWhole');
        out.play('gate', { delay: 0.8 });
      }
      return true;
    default:
      return false;
  }
}
