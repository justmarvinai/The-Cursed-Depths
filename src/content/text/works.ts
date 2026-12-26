/** Words for machines, riddles, water, rides and waves. */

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

/** What the door asks for besides keepsakes and strong enemies. `line`: in the list, `missing`: when it stays shut. */
export const TASK_TEXT: Readonly<Record<string, { line: string; missing: string }>> = {
  way: { line: 'Find a way to the door', missing: 'the way through' },
  miners: { line: 'Buried miners freed', missing: 'the miners under the stones' },
  drain: { line: 'Valves turned', missing: 'the valves of the pumps' },
  waves: { line: 'Blow the horn and stand', missing: 'the fight in the great hall' },
  ride: { line: 'Ride to the end of the line', missing: 'the end of the line' },
};

/** Said once, when somebody first stands in front of such a thing. */
export const WORK_HINT: Readonly<Record<string, string>> = {};

export const SIEGE_TEXT = {
  wave: (n: number, of: number): string => `Wave ${n} of ${of}`,
  next: 'More are coming',
  won: 'The hall is quiet',
  left: (n: number): string => (n === 1 ? 'One enemy left' : `${n} enemies left`),
} as const;
