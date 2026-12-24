import type { VillagerId } from '../map.ts';

/** What somebody says, line after line. The last one is repeated. */
export type Lines = readonly string[];

/** What the village knows about earlier heroes. */
export type Fame = 'first' | 'again' | 'won';

/** Everything that is told before the hero enters the mine. */
export const VILLAGE_TEXT = {
  opening: [
    'Ashfold lived from the mine, and for a hundred years the mine was good to Ashfold.',
    'Then nine miners dug too deep. They broke into a tomb and took the four golden seals inside it.',
    'None of them came home. But every night, somebody down there is still working.',
    'The mine was nailed shut. Tonight, somebody has come to open it.',
  ],
  skip: 'Skip',
  names: { odo: 'Odo', karin: 'Karin', lene: 'Lene' } satisfies Record<VillagerId, string>,
  roles: {
    odo: 'the tenth miner',
    karin: 'mother of Mats',
    lene: 'the lamplighter’s daughter',
  } satisfies Record<VillagerId, string>,
  next: 'Listen',
  talk: {
    odo: [
      'I hoped somebody would come. I also hoped nobody would.',
      'We were ten. Behind the vein there was a door, and behind the door a tomb with four golden seals. I said: leave them.',
      'The others pried them out. I turned back. I am the only one who did.',
      'Those seals kept something asleep. Bring all four back to the tomb, and it will sleep again.',
      'I nailed the boards on myself. Good oak. Strike them hard.',
    ],
    karin: [
      'Nine graves and nobody in them. We buried their helmets, so that there is a place to go to.',
      'The smallest one is for Mats. He was twelve. He carried their water.',
      'If you find his boots down there, do not leave them lying in the dark.',
    ],
    lene: [
      'Papa said he comes up on Sunday. There have been a lot of Sundays.',
      'He hums when he works. I can hear it through the boards. Can you?',
      'Karin says I must never hum back.',
    ],
  } satisfies Record<VillagerId, Lines>,
  /** The first line for a player who has been here before. */
  greeting: {
    again: {
      odo: 'Another one. The last one had a good sword as well.',
      karin: 'I made room for a tenth grave. I would rather not need it.',
      lene: 'Somebody went in before you. Now there is one more hammer.',
    },
    won: {
      odo: 'One night the hammer fell silent. Then it began again, further down.',
      karin: 'For one night it was quiet. I slept, for the first time since spring.',
      lene: 'The hammer stopped. But the humming is still there. It is deeper now.',
    },
  } satisfies Record<Exclude<Fame, 'first'>, Record<VillagerId, string>>,
  shut: 'The way back is gone.',
} as const;

/** One lesson at a time, at the moment it is needed. The keys stand in front of the words. */
export const LESSON_TEXT = {
  move: 'Walk',
  attack: 'Strike. Hold it for the whole combo.',
  heavy: 'Heavy blow. Slow, but it breaks almost everything.',
  dash: 'Dash through the blow. Nothing can hit you while you do.',
  block: 'Its guard stops light blows. A heavy one breaks it.',
  potion: 'Drink a potion',
  camp: 'Rest here. You wake at your last fire when you fall.',
  map: 'The map shows where you have been',
  inventory: 'Look at what you have found',
  cold: 'The cold makes you slow. Stay out of it for a moment, or you freeze.',
  struggle: 'Frozen! Press again and again to break free.',
  plates: 'Ice protects it. Heavy blows and the end of a combo break the plates.',
  venom: 'Poison takes the green part of your health. Clear water, a blue flower or a potion washes it out.',
  held: 'Roots hold you. Strike them, or press again and again to tear them off.',
  seeds: 'Step on the seeds before they hatch.',
  candle: 'Strike a candle to light it. The dark keeps away from it, and the dead are weaker in its light.',
  dread: 'A shadow lies on you: the next heavy blow hurts much more. Candlelight takes it away.',
  void: 'Blows can carry you over the edge. You do not die down there, but it costs health.',
  echoes: 'You cannot reach it up there. Strike its echoes while they stand.',
  night: 'Steel hardly touches it in the dark. Light the candles and fight it there.',
  seals: 'Put it to rest. Stand on each of the four signs until the seal lies, and do not get hit.',
} as const;
