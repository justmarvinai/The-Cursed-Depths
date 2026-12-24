import { DELVER } from '../../shared/rigs.ts';
import { type HumanStyle, MINER_STYLE } from './humanStyles.ts';
import { makePose, type PoseValues } from './pose.ts';

/** Those who are allowed to go home. Nothing pulls at them any more, so they stand up straight for the first time. */
const upright: PoseValues = {
  hipY: -0.02,
  hipZ: 0,
  hipYaw: 0,
  hipPitch: 0,
  chestYaw: 0,
  chestPitch: 5,
  headPitch: -4,
  headRoll: 0,
  handA: -82,
  handR: 0.3,
  handH: 0.76,
  bladeA: 0,
  bladeE: -80,
  bladeRoll: 0,
  grip: 0,
  leftA: 82,
  leftR: 0.3,
  leftH: 0.76,
  footRX: -0.13,
  footRZ: -0.03,
  footLX: 0.13,
  footLZ: 0.04,
};
const gait: HumanStyle['gait'] = {
  stride: 1.55,
  ground: 0.6,
  lift: 0.1,
  bob: 0.03,
  lean: 3,
  armSwing: 22,
  limp: 0.04,
  fullSpeed: 1,
};

const stand = makePose(upright);
export const SOUL_STYLE: HumanStyle = {
  ...MINER_STYLE,
  scale: 1,
  gait,
  stance: stand,
  running: makePose({ chestPitch: 9 }, stand),
};

/** The pickaxe over the shoulder, as on every evening. */
const shoulder = makePose(
  { handA: -34, handR: 0.3, handH: 1.14, bladeA: -172, bladeE: 34, bladeRoll: 90 },
  stand,
);
export const SOUL_WITH_PICK: HumanStyle = {
  ...SOUL_STYLE,
  stance: shoulder,
  running: makePose({ chestPitch: 9 }, shoulder),
  gait: { ...gait, armSwing: 12 },
};

/** The lamp in front of him, high enough for everybody who walks behind. */
const lamp = makePose({ handA: -24, handR: 0.44, handH: 1.12, bladeA: 6, bladeE: 62, bladeRoll: 90 }, stand);
export const SOUL_WITH_LAMP: HumanStyle = {
  ...SOUL_STYLE,
  proportions: DELVER,
  gripLength: 0.3,
  stance: lamp,
  running: makePose({ chestPitch: 9 }, lamp),
  gait: { ...gait, stride: 1.9, armSwing: 8 },
};
