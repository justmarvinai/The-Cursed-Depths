/** Words for machines, riddles, water, rides and waves. */

import type { RideStyle } from '../works/types.ts';

/** What the key does at a machine. */
export const WORK_USE: Readonly<Record<string, string>> = {
  'work-lever': 'Pull the lever',
  'work-bell': 'Ring it',
  'work-valve': 'Turn the valve',
  'work-box': 'Take the works apart',
  'work-brazier': 'Light the fire',
  'work-relic': 'Take it',
  'work-altar': 'Lay down what you carry',
  'work-captive': 'Dig them out',
  'work-ladder': 'Climb',
  'work-order': 'Listen',
  'work-horn': 'Blow the horn',
  'work-ride': 'Climb on',
};

/** The same in the other stages, where something else holds people. */
export const SKIN_USE: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  wild: {
    'work-captive': 'Tear the roots away',
    'work-valve': 'Open the sluice',
    'work-bell': 'Touch the flower',
  },
  frost: { 'work-captive': 'Break the ice', 'work-bell': 'Strike the ice' },
  lava: { 'work-captive': 'Dig them out', 'work-bell': 'Strike the pipe' },
  tomb: { 'work-captive': 'Open the shackles', 'work-box': 'Break the seal', 'work-bell': 'Ring for them' },
};

/** What the door asks for besides keepsakes and strong enemies. `line`: in the list, `missing`: when it stays shut. */
export const TASK_TEXT: Readonly<Record<string, { line: string; missing: string; done: string }>> = {
  way: { line: 'Find a way to the door', missing: 'the way through', done: 'The way is open' },
  miners: {
    line: 'Buried miners freed',
    missing: 'the miners under the stones',
    done: 'Everybody who was buried here is free',
  },
  drain: {
    line: 'Flooded halls opened',
    missing: 'the bars in the flooded halls',
    done: 'The water holds nobody back any more',
  },
  traps: {
    line: 'Trap works taken apart',
    missing: 'the works behind the traps',
    done: 'All traps stand still',
  },
  waves: {
    line: 'Blow the horn and stand',
    missing: 'the fight in the great hall',
    done: 'The hall is yours',
  },
  ride: { line: 'Ride to the end of the line', missing: 'the end of the line', done: 'The end of the line' },
  altar: { line: 'Offerings laid down', missing: 'the offerings for the altar', done: 'The altar has woken' },
  riddles: { line: 'Riddles solved', missing: 'the riddles of the ruins', done: 'Every riddle is solved' },
  frozen: {
    line: 'People freed from the ice',
    missing: 'the people in the ice',
    done: 'Nobody is left in the ice',
  },
  organ: {
    line: 'Melodies played',
    missing: 'the songs of the organ',
    done: 'The organ has played its last song',
  },
  forge: {
    line: 'Machines stopped',
    missing: 'the machines of the foundry',
    done: 'The foundry stands still',
  },
  beacons: {
    line: 'Fires in the storm lit',
    missing: 'the fires in the storm',
    done: 'A way of light leads through the storm',
  },
  flight: { line: 'Outrun the lava', missing: 'the way over the causeway', done: 'The lava sinks back' },
  echoes: {
    line: 'Halls of echoes crossed',
    missing: 'the halls of echoes',
    done: 'Nobody walks behind you any more',
  },
  dark: {
    line: 'Dark halls won back',
    missing: 'the halls in the dark',
    done: 'Every hall has its light again',
  },
  souls: { line: 'Souls led to rest', missing: 'the souls who wait', done: 'They have all gone home' },
  names: { line: 'Names spoken', missing: 'the names on the walls', done: 'No name is forgotten' },
  lights: {
    line: 'Braziers lit',
    missing: 'the fires in the dark',
    done: 'The dark has nowhere left to stand',
  },
};

/** Which key does what on a ride. Shown for a few seconds whenever somebody climbs on. */
export const RIDE_KEYS: Readonly<Record<RideStyle, { name: string; steer: string }>> = {
  cart: { name: 'Mine cart', steer: 'Change tracks' },
  raft: { name: 'Raft', steer: 'Steer' },
  sled: { name: 'Sled', steer: 'Steer' },
  ferry: { name: 'Soul ferry', steer: 'Steer' },
};
export const RIDE_DOES = { duck: 'Duck', strike: 'Strike' } as const;

export const SIEGE_TEXT = {
  begins: 'The horn has been heard',
  wave: (n: number, of: number): string => `Wave ${n} of ${of}`,
  next: 'More are coming',
  won: 'The hall is quiet',
  wonSub: 'Nobody else has answered',
  left: (n: number): string => (n === 1 ? 'One enemy left' : `${n} enemies left`),
} as const;

/** Water, and what else happens to somebody on the way. */
export const AIR = (share: number): string => `Air ${Math.round(share * 100)} %`;
export const DRAINED = 'Somewhere below, the water finds a way out';
export const CARRIES = (n: number, of: number): string => `You carry ${n} of ${of}`;
export const EMPTY_HANDS = 'The altar waits. You carry nothing for it yet.';
export const BACK_AGAIN = 'Everything stands where it stood before';
