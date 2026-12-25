import type { SoulBody } from '../../content/quests/types.ts';
import { type HumanProportions, KARIN, LENE, MAGPIE, MINER, ODO, RUNA } from '../../shared/rigs.ts';
import type { HumanStyle } from './humanStyles.ts';
import { makeClip, makePose, type PoseValues } from './pose.ts';
import { SOUL_STYLE } from './soulStyles.ts';

/** Bodies of those who have something to ask. The mole has no style. */
export type PersonBody = Exclude<SoulBody, 'mole'>;

/** Numbers in metres. A child has shorter ones. */
const LONG = new Set([
  ...['hipX', 'hipY', 'hipZ', 'handR', 'handH', 'leftR', 'leftH'],
  ...['footRX', 'footRZ', 'footLX', 'footLZ', 'lift'],
]);
const sized = (values: PoseValues, k: number): PoseValues =>
  Object.fromEntries(Object.entries(values).map(([key, v]) => [key, LONG.has(key) ? v * k : v]));

const UPRIGHT: PoseValues = {
  ...{ hipY: -0.02, chestPitch: 6, headPitch: -2, bladeE: -80, grip: 0 },
  ...{ handA: -58, handR: 0.27, handH: 0.82, leftA: 58, leftR: 0.27, leftH: 0.82 },
  ...{ footRX: -0.12, footRZ: -0.03, footLX: 0.12, footLZ: 0.04 },
};
/** Hands together in front of the apron. */
const MODEST: PoseValues = {
  ...{
    handA: -12,
    handR: 0.24,
    handH: 0.94,
    leftA: 14,
    leftR: 0.25,
    leftH: 0.92,
    chestPitch: 8,
    headPitch: 4,
  },
};
const BENT: PoseValues = {
  ...{ hipY: -0.06, hipPitch: 8, chestPitch: 26, headPitch: -8 },
  ...{ handA: -18, handR: 0.32, handH: 0.9, leftA: 30, leftR: 0.3, leftH: 0.84 },
};
/** Always half in the next shadow. */
const LURKING: PoseValues = {
  ...{ hipY: -0.13, hipZ: -0.04, hipPitch: 12, chestPitch: 30, headPitch: -22, headRoll: 8 },
  ...{ handA: -26, handR: 0.36, handH: 1.06, leftA: 26, leftR: 0.34, leftH: 1.12 },
  ...{ footRX: -0.15, footRZ: -0.16, footLX: 0.13, footLZ: 0.16 },
};

const COWERS: PoseValues = {
  ...{ hipY: -0.5, hipZ: -0.06, hipPitch: 22, chestPitch: 44, headPitch: 34, headRoll: 4 },
  ...{ handA: -16, handR: 0.22, handH: 0.98, leftA: 16, leftR: 0.22, leftH: 1.0, grip: 0 },
  ...{ footRX: -0.13, footRZ: 0.05, footLX: 0.13, footLZ: 0.17 },
};
const SITS: PoseValues = {
  ...{ hipY: -0.66, hipZ: -0.12, hipPitch: -8, chestPitch: 26, headPitch: 2 },
  ...{ handA: -14, handR: 0.42, handH: 0.5, leftA: 14, leftR: 0.42, leftH: 0.48, grip: 0 },
  ...{ footRX: -0.11, footRZ: 0.42, footLX: 0.12, footLZ: 0.48 },
};
const DAZED: PoseValues = {
  ...{ hipY: -0.1, hipZ: -0.08, chestPitch: -14, chestRoll: 10, headPitch: -20, headRoll: 16 },
  ...{ handA: -62, handR: 0.4, handH: 1.32, leftA: 70, leftR: 0.42, leftH: 1.18, grip: 0 },
};

/** Somebody who talks uses their hands. The clip starts where it ends. */
const speech = (rest: PoseValues, k: number) =>
  [
    { at: 0, ...rest },
    { at: 0.6, handA: -34, handR: 0.36, handH: 1.12, chestYaw: 6, headPitch: -6, headRoll: 5 },
    { at: 1.3, handA: -52, handR: 0.42, handH: 1.02, chestYaw: -4, headPitch: 2, headRoll: -3 },
    { at: 2.1, handA: -20, handR: 0.3, handH: 1.08, leftA: 34, leftR: 0.36, leftH: 1.06, headRoll: 3 },
    { at: 3, leftA: 52, leftR: 0.4, leftH: 1.0, chestYaw: 5, headPitch: -5, headRoll: -4 },
    { at: 4, ...rest },
  ].map(({ at, ...values }) => ({ at, ...sized(values, k) }));

const person = (
  proportions: HumanProportions,
  rest: PoseValues,
  options: { scale?: number; k?: number; gait?: Partial<HumanStyle['gait']>; run?: PoseValues } = {},
): HumanStyle => {
  const { k = 1 } = options;
  const own = { ...UPRIGHT, ...rest };
  const stance = makePose(sized(own, k));
  return {
    ...SOUL_STYLE,
    proportions,
    scale: options.scale ?? 1.12,
    stance,
    running: makePose(sized({ chestPitch: 14, hipY: -0.05, ...options.run }, k), stance),
    clips: {
      speak: makeClip(stance, speech(own, k)),
      cower: makeClip(stance, [{ at: 0, ...sized(COWERS, k) }]),
      sit: makeClip(stance, [{ at: 0, ...sized(SITS, k) }]),
      daze: makeClip(stance, [{ at: 0, ...sized(DAZED, k) }]),
    },
    gait: { ...SOUL_STYLE.gait, stride: 2.2, lift: 0.17, bob: 0.04, fullSpeed: 1.8, ...options.gait },
  };
};

/** She has sat in worse places. The left leg stays where it is. */
const RESTS: PoseValues = {
  ...{ hipY: -0.68, hipZ: -0.2, hipPitch: -14, chestPitch: 12, headPitch: 2, chestYaw: -4 },
  ...{ handA: -58, handR: 0.34, handH: 0.56, leftA: 24, leftR: 0.36, leftH: 0.52, grip: 0 },
  ...{ footRX: -0.16, footRZ: 0.24, footLX: 0.16, footLZ: 0.62 },
};
const runa = person(RUNA, { handA: -70, leftA: 70, handH: 0.8, leftH: 0.8 }, { scale: 1.16 });
Object.assign(runa.clips, {
  sit: makeClip(runa.stance, [{ at: 0, ...RESTS }]),
  // The blow falls at the seam of the clip.
  forge: makeClip(runa.stance, [
    {
      at: 0,
      ...{ hipY: -0.08, hipZ: 0.02, hipPitch: 10, chestPitch: 26, chestYaw: 6, headPitch: 8, headRoll: 0 },
      ...{ handA: -6, handR: 0.5, handH: 1.02, bladeA: 0, bladeE: -4, bladeRoll: 0, grip: 0 },
      ...{ leftA: 26, leftR: 0.44, leftH: 1.0, footRX: -0.16, footRZ: -0.12, footLX: 0.17, footLZ: 0.14 },
    },
    { at: 0.1, handH: 1.12, bladeE: 16, chestPitch: 22 },
    { at: 0.2, handH: 1.03, bladeE: 0, chestPitch: 24 },
    {
      at: 0.55,
      handA: -22,
      handR: 0.3,
      handH: 1.5,
      bladeE: 104,
      chestPitch: 6,
      chestYaw: -14,
      headPitch: 14,
    },
    { at: 0.8, handA: -26, handR: 0.26, handH: 1.62, bladeE: 124, chestPitch: 2, chestYaw: -18, hipY: -0.04 },
    {
      at: 1,
      ...{ hipY: -0.08, chestPitch: 26, chestYaw: 6, headPitch: 8 },
      ...{ handA: -6, handR: 0.5, handH: 1.02, bladeE: -4 },
    },
  ]),
  tells: makeClip(runa.stance, [
    { at: 0, ...RESTS },
    { at: 0.5, handA: -30, handR: 0.4, handH: 0.92, chestPitch: 16, headRoll: 5 },
    { at: 1.3, handA: -52, handR: 0.44, handH: 0.8, headRoll: -4, chestYaw: 6 },
    { at: 2.1, handA: -14, handR: 0.36, handH: 1.0, headPitch: -6, chestYaw: -6 },
    { at: 3, handA: -40, handR: 0.42, handH: 0.78, headRoll: 3 },
    { at: 4, ...RESTS },
  ]),
});

export const PERSON: Readonly<Record<PersonBody, HumanStyle>> = {
  miner: person(MINER, {}),
  woman: person(KARIN, MODEST),
  granny: person(KARIN, { ...MODEST, ...BENT }, { scale: 1.06, gait: { limp: 0.2 } }),
  child: person(LENE, MODEST, { k: 0.66, scale: 1.12, gait: { stride: 1.55, lift: 0.13, bob: 0.05 } }),
  boy: person(MINER, {}, { scale: 0.76, gait: { stride: 1.7 } }),
  elder: person(ODO, BENT, { gait: { limp: 0.25 } }),
  thief: person(MAGPIE, LURKING, {
    scale: 1.1,
    gait: { stride: 2.9, ground: 0.42, lift: 0.3, bob: 0.07, lean: 12, fullSpeed: 4.4 },
    run: {
      ...{ hipY: -0.1, chestPitch: 34, headPitch: -26, handA: -150, handR: 0.42, handH: 0.96 },
      ...{ leftA: 26, leftR: 0.24, leftH: 1.22 },
    },
  }),
  runa,
};
/** What the bodies are made of. */
export const PERSON_MODEL: Readonly<Record<PersonBody, string>> = {
  miner: 'miner',
  woman: 'karin',
  granny: 'karin',
  child: 'lene',
  boy: 'miner',
  elder: 'odo',
  thief: 'magpie',
  runa: 'runa',
};
