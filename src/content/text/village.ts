import type { VillagerId } from '../map.ts';
import type { PartId } from '../village/finale.ts';

/** What somebody says, line after line. The last one is repeated. */
export type Lines = readonly string[];

/** What the village knows about earlier heroes. */
export type Fame = 'first' | 'again' | 'won' | 'over';

/** Everything that is told before the hero enters the mine. */
export const VILLAGE_TEXT = {
  opening: [
    'Ashfold lived from the mine, and for a hundred years the mine was good to Ashfold.',
    'Then ten miners dug too deep. They broke into a tomb, and nine of them took a golden seal each.',
    'They ran for the surface. Every one of them fell in another depth. And every night, somebody down there is still working.',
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
      'We were ten. Behind the vein there was a door, and behind the door a tomb with a ring of golden seals. I said: leave them.',
      'Nine seals, nine pairs of hands. I turned back. I am the only one who did.',
      'I heard them run. One after the other they went quiet, each of them in another depth. What killed them has their seal now.',
      'Those seals kept something asleep. Bring them back to where they belong, and it will sleep again.',
      'I nailed the boards on myself. Good oak. Strike them hard.',
    ],
    karin: [
      'Nine graves and nobody in them. We buried their helmets, so that there is a place to go to.',
      'The smallest one is for Mats. He was twelve. He carried their water, and he was always cold.',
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
    // Somebody has already seen the end of the story, and three people have dreamt of it.
    over: {
      odo: 'I dreamt that it was over. There was one cup too many by the fire, and it was not sad.',
      karin: 'I dreamt of a morning. Mats stood at the fence, and his hands were warm.',
      lene: 'I know you. You are the one who knocks from inside! Or is that later?',
    },
  } satisfies Record<Exclude<Fame, 'first'>, Record<VillagerId, string>>,
  shut: 'The way back is gone.',
} as const;

/** The end of the story. */
export const ENDING_TEXT = {
  /** One line for every picture, in the order of `FINALE`. */
  scene: {
    tomb: [
      'The last seal lies where it was taken from. What has not slept for four hundred winters is asleep.',
      'Nine miners look up. Nobody has told them for a long time that the shift is over.',
    ],
    mine: ['The purple light goes out, layer by layer. They walk home the way they came.'],
    village: [
      'In Ashfold the hammer has stopped. Somebody is coming up the tunnel, and he hums.',
      'Karin always said that Lene must never hum back. Tonight nobody says it.',
      'Karin asks Mats if he is cold. He is not. Not any more.',
      'When the sun comes over the firs, nine graves are not empty any more.',
      'And then there is a knock from inside. Three times, and a rest. This one is alive.',
      'The mine of Ashfold is quiet.',
    ],
  } satisfies Record<PartId, readonly string[]>,
  title: 'Morning',
  lines: [
    'Nobody in Ashfold asks what it was. Odo pulls the nails out of the timber, one after another, and keeps them.',
    'There is one more cup beside the fire than there was last night. It is yours.',
  ],
  more: 'Your game goes on where the curse has ended. Not everybody down there has heard of it yet.',
  charLevel: 'Level',
  /** Back into the mine, to the names of those who made the game, and past them. */
  explore: 'Go down again',
  leave: 'To the title',
  credits: 'Credits',
  skip: 'Go on',
  goesOn: 'It is over. Not everybody down here has heard of it yet.',
} as const;

/** One lesson at a time, at the moment it is needed. The keys stand in front of the words. */
export const LESSON_TEXT = {
  move: 'Walk',
  attack: 'Strike. Hold it for the whole combo.',
  heavy: 'Heavy blow. Slow, but it breaks almost everything.',
  dash: 'Dash through the blow. Nothing can hit you while you do.',
  block: 'Its guard stops light blows. A heavy one breaks it.',
  potion: 'Drink a potion',
  camp: 'Rest here, and work on your gear. Whoever falls wakes at the beginning of the level.',
  map: 'The map shows where you have been. Press it twice to keep it in view.',
  quests: 'Whoever has asked you for something is in your quest log',
  inventory: 'You have grown. Spend your points on what you need most.',
  cold: 'The cold makes you slow. Stay out of it for a moment, or you freeze.',
  struggle: 'Frozen! Press again and again to break free.',
  plates: 'Ice protects it. Heavy blows and the end of a combo break the plates.',
  venom: 'Poison takes the green part of your health. Clear water, a blue flower or a potion washes it out.',
  held: 'Roots hold you. Strike them, or press again and again to tear them off.',
  seeds: 'Step on the seeds before they hatch.',
  candle: 'Strike a candle to light it. The dark keeps away from it, and the dead are weaker in its light.',
  shadow:
    'The shadow eats the light of your lantern. Without light it bites. Light enough candles, and it leaves this hall for good.',
  dread: 'A shadow lies on you: the next heavy blow hurts much more. Candlelight takes it away.',
  again: 'You have failed in this room, so it begins again. Take your time and look first.',
  void: 'Blows can carry you over the edge. You do not die down there, but it costs health.',
  echoes: 'You cannot reach it up there. Strike its echoes while they stand.',
  night: 'Steel hardly touches it in the dark. Light the candles and fight it there.',
  hisLamp: 'He carries the only light. Stay close to it, or the shadow bites.',
  jump: 'Jump. Run to the edge and press it: you land on the other side.',
  trips: 'Something listens under these plates. Go around them.',
  works: 'Every trap has its works. Find the box behind it and take it apart.',
  stones: 'Lean against the block and it moves. A lever puts all of them back.',
  clue: 'The slab shows how it was meant to be.',
  swim: 'You can swim, but not fight in the water.',
  dive: 'Under the rock there is no air. You have one breath of nine seconds.',
  loose: 'These slabs are loose. Do not stand still.',
  lifts: 'It comes back. Wait for it, then jump.',
  toil: 'This takes a moment. Every blow makes you begin again.',
  horn: 'Whoever blows this horn calls everybody down here. Rest first.',
  howling: 'The storm eats every warmth. Go from fire to fire, and light them.',
  rising: 'The rock below is melting. Run, and do not look back.',
  shade:
    'It walks where you have walked, a moment later. It presses plates for you, but do not let it touch you.',
  wild: 'Nobody swims in this water. Take the raft.',
  duck: 'Duck!',
  gas: 'Bad air. One spark sets it off: a heavy blow, a fire, a bomb. Lure them in, strike, and run.',
  bud: 'A blood blossom drinks a little of your health. Red ones shoot, golden ones heal, violet ones bring sleep.',
  ice: 'Thin ice. A heavy blow breaks it under everybody who stands on it. Also under you.',
  basin:
    'White-hot iron. For a while your weapon burns them and cuts through every shield, but it burns you too.',
  mirror:
    'Behind the black glass nobody sees you. Free the lost souls there. Your first blow brings you back, and it hits hard.',
  seals: 'Put it to rest. Stand on every sign until the seal lies, and do not get hit.',
} as const;
