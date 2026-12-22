import { HERO, type HumanProportions, MINER } from '../../shared/rigs.ts';
import { type Clip, makeClip, makePose, type Pose } from './pose.ts';

export interface HumanStyle {
  proportions: HumanProportions;
  /** Drawn a little larger than life, so faces and weapons read from above. */
  scale: number;
  /** Distance between the hands on the weapon. */
  gripLength: number;
  stance: Pose;
  running: Pose;
  clips: Record<string, Clip>;
  gait: {
    /** Metres covered by one full cycle (two steps). */
    stride: number;
    /** Share of the cycle a foot stays on the ground. */
    ground: number;
    lift: number;
    bob: number;
    lean: number;
    armSwing: number;
    limp: number;
    /** Speed at which the run pose is fully used. */
    fullSpeed: number;
  };
  toeOut: number;
}

const heroStance = makePose({
  hipY: -0.055, hipYaw: -16, chestYaw: -8, chestPitch: 9, headPitch: 6,
  handA: -52, handR: 0.4, handH: 0.98, bladeA: -14, bladeE: 24, bladeRoll: 60,
  leftA: 46, leftR: 0.34, leftH: 1.06,
  footRX: -0.17, footRZ: -0.15, footLX: 0.16, footLZ: 0.17,
});

export const HERO_STYLE: HumanStyle = {
  proportions: HERO,
  scale: 1.16,
  gripLength: 0.115,
  toeOut: 0.28,
  gait: { stride: 2.75, ground: 0.4, lift: 0.27, bob: 0.05, lean: 17, armSwing: 34, limp: 0, fullSpeed: 3.2 },
  stance: heroStance,
  running: makePose(
    { hipY: -0.075, hipYaw: 0, chestYaw: -6, chestPitch: 12, headPitch: -2, handA: -86, handR: 0.42, handH: 0.97, bladeA: -152, bladeE: -6, leftA: 48, leftR: 0.36, leftH: 1.12 },
    heroStance,
  ),
  clips: {
    slash: makeClip(heroStance, [
      { at: 0, hipYaw: -26, chestYaw: -26, handA: -88, handR: 0.42, handH: 1.2, bladeA: -100, bladeE: 26, bladeRoll: 8 },
      { at: 0.8, hipY: -0.1, hipZ: -0.03, hipYaw: -34, chestYaw: -44, chestPitch: 6, handA: -112, handR: 0.43, handH: 1.32, bladeA: -152, bladeE: 24, leftA: 30, leftR: 0.42, leftH: 1.2, footLZ: 0.3, footRZ: -0.2 },
      { at: 1.05, hipZ: 0.02, hipYaw: -18, chestYaw: -22, handA: -78, handR: 0.5, handH: 1.24, bladeA: -88, bladeE: 10 },
      { at: 1.5, hipY: -0.13, hipZ: 0.08, hipYaw: 12, chestYaw: 22, chestPitch: 16, handA: -10, handR: 0.53, handH: 1.12, bladeA: -4, bladeE: 1, leftA: 74, leftR: 0.36, leftH: 1.06 },
      { at: 2, hipZ: 0.1, hipYaw: 26, chestYaw: 44, chestPitch: 18, handA: 36, handR: 0.46, handH: 1.03, bladeA: 78, bladeE: -7, leftA: 118, leftR: 0.36, leftH: 1.0 },
      { at: 2.3, hipYaw: 30, chestYaw: 52, handA: 50, handR: 0.4, handH: 1.02, bladeA: 122, bladeE: -8 },
      { at: 3, hipZ: 0.02, hipYaw: 4, chestYaw: 14, chestPitch: 10, handA: 8, handR: 0.42, handH: 1.02, bladeA: 60, bladeE: 14, leftA: 70, leftR: 0.34, leftH: 1.04 },
    ]),
    backslash: makeClip(heroStance, [
      { at: 0, hipYaw: 26, chestYaw: 44, chestPitch: 14, handA: 44, handR: 0.4, handH: 1.06, bladeA: 110, bladeE: 4, bladeRoll: 8, leftA: 110, leftR: 0.34, leftH: 1.02, footLZ: 0.22, footRZ: -0.12 },
      { at: 0.8, hipY: -0.09, hipYaw: 34, chestYaw: 56, chestPitch: 8, handA: 58, handR: 0.38, handH: 1.24, bladeA: 150, bladeE: 20, footRZ: 0.24, footLZ: -0.12 },
      { at: 1.05, hipYaw: 22, chestYaw: 34, handA: 32, handR: 0.46, handH: 1.2, bladeA: 84, bladeE: 9 },
      { at: 1.5, hipY: -0.12, hipZ: 0.08, hipYaw: -6, chestYaw: -4, chestPitch: 14, handA: -18, handR: 0.54, handH: 1.14, bladeA: 2, bladeE: 2, leftA: 82, leftR: 0.38, leftH: 1.1 },
      { at: 2, hipZ: 0.1, hipYaw: -26, chestYaw: -34, chestPitch: 12, handA: -78, handR: 0.52, handH: 1.16, bladeA: -74, bladeE: 2, leftA: 46, leftR: 0.44, leftH: 1.16 },
      { at: 2.3, hipYaw: -30, chestYaw: -42, handA: -96, handR: 0.48, handH: 1.18, bladeA: -116, bladeE: 8 },
      { at: 3, hipZ: 0, hipYaw: -20, chestYaw: -16, chestPitch: 9, handA: -66, handR: 0.42, handH: 1.02, bladeA: -40, bladeE: 20, leftA: 46, leftR: 0.36, leftH: 1.08 },
    ]),
    finisher: makeClip(heroStance, [
      { at: 0, hipYaw: -28, chestYaw: -34, handA: -88, handR: 0.44, handH: 1.22, bladeA: -104, bladeE: 20, bladeRoll: 24 },
      { at: 0.75, hipY: -0.01, hipZ: -0.07, hipYaw: -36, chestYaw: -52, chestPitch: -10, chestRoll: -8, headPitch: 12, handA: -104, handR: 0.3, handH: 1.72, bladeA: -140, bladeE: 48, grip: 0.9, leftA: -30, leftR: 0.3, leftH: 1.5, footLZ: 0.42, footLX: 0.18, footRZ: -0.22 },
      { at: 0.95, hipY: -0.02, chestYaw: -55 },
      { at: 1.15, hipZ: 0.02, hipYaw: -14, chestYaw: -20, chestPitch: 4, handA: -62, handR: 0.46, handH: 1.6, bladeA: -72, bladeE: 34 },
      { at: 1.55, hipY: -0.17, hipZ: 0.14, hipYaw: 14, chestYaw: 24, chestPitch: 26, chestRoll: 6, handA: 0, handR: 0.56, handH: 1.16, bladeA: 6, bladeE: 2 },
      { at: 2, hipY: -0.24, hipZ: 0.18, hipYaw: 26, chestYaw: 42, chestPitch: 34, handA: 42, handR: 0.46, handH: 0.86, bladeA: 82, bladeE: -18, grip: 0.55, leftA: 88, leftR: 0.36, leftH: 0.95 },
      { at: 2.4, chestYaw: 50, handA: 56, handR: 0.42, handH: 0.82, bladeA: 126, bladeE: -16 },
      { at: 3, hipY: -0.08, hipZ: 0.02, hipYaw: 0, chestYaw: 12, chestPitch: 12, chestRoll: 0, handA: 0, handR: 0.42, handH: 0.98, bladeA: 46, bladeE: 12, grip: 0, leftA: 60, leftR: 0.34, leftH: 1.04 },
    ]),
    heavy: makeClip(heroStance, [
      { at: 0, hipYaw: -28, chestYaw: -28, handA: -84, handR: 0.42, handH: 1.06, bladeA: -96, bladeE: 8, bladeRoll: 6, grip: 0.4 },
      { at: 0.55, hipY: -0.19, hipZ: -0.08, hipYaw: -52, chestYaw: -62, chestPitch: 16, headPitch: 8, handA: -128, handR: 0.38, handH: 1.04, bladeA: -176, bladeE: -4, grip: 1, leftA: -40, leftR: 0.36, leftH: 1.06, footLZ: 0.34, footLX: 0.12, footRX: -0.24, footRZ: -0.26 },
      { at: 0.97, hipY: -0.21, chestYaw: -68, handA: -132, bladeA: -184 },
      { at: 1.15, hipYaw: -34, chestYaw: -44, handA: -96, handR: 0.48, handH: 1.06, bladeA: -98, bladeE: 3 },
      { at: 1.5, hipY: -0.17, hipZ: 0.1, hipYaw: 6, chestYaw: 8, chestPitch: 20, handA: -14, handR: 0.56, handH: 1.14, bladeA: -6, bladeE: 2 },
      { at: 2, hipY: -0.15, hipZ: 0.12, hipYaw: 44, chestYaw: 58, chestPitch: 20, handA: 62, handR: 0.44, handH: 1.12, bladeA: 114, bladeE: 2, grip: 0.7, leftA: 130, leftR: 0.36, leftH: 1.06, footRZ: 0.22, footLZ: -0.14 },
      { at: 2.35, hipYaw: 52, chestYaw: 66, handA: 74, handR: 0.4, handH: 1.16, bladeA: 158, bladeE: 10, grip: 0.3 },
      { at: 3, hipY: -0.06, hipZ: 0.02, hipYaw: 0, chestYaw: 10, chestPitch: 10, handA: -10, handR: 0.42, handH: 1.0, bladeA: 40, bladeE: 16, grip: 0, leftA: 60, leftR: 0.34, leftH: 1.04 },
    ]),
    dash: makeClip(heroStance, [
      { at: 0, hipY: -0.16, hipYaw: 0, chestYaw: -14, chestPitch: 26, headPitch: -6, handA: -118, handR: 0.44, handH: 0.98, bladeA: -168, bladeE: 2, leftA: 60, leftR: 0.42, leftH: 1.12 },
      { at: 1, hipY: -0.24, chestPitch: 38, handA: -132, bladeA: -176, bladeE: 6 },
    ]),
    stagger: makeClip(heroStance, [
      { at: 0, hipZ: -0.05, chestPitch: -24, chestYaw: 14, headPitch: -22, handA: -96, handR: 0.5, handH: 1.2, bladeA: -80, bladeE: 40, leftA: 100, leftR: 0.48, leftH: 1.3, footRZ: -0.34 },
      { at: 0.45, hipY: -0.13, hipZ: -0.08, chestPitch: -8, headPitch: -4 },
      { at: 1, hipZ: 0, hipY: -0.06, chestPitch: 9, chestYaw: -8, headPitch: 6, handA: -52, handR: 0.4, handH: 0.98, bladeA: -14, bladeE: 24, leftA: 46, leftR: 0.34, leftH: 1.06, footRZ: -0.15 },
    ]),
    dead: makeClip(heroStance, [
      { at: 0, chestPitch: -20, headPitch: -26, handA: -80, handR: 0.46, handH: 1.1, bladeA: -60, bladeE: 10, leftA: 80, leftR: 0.42, leftH: 1.2 },
      { at: 0.35, hipY: -0.44, hipZ: -0.04, chestPitch: 22, headPitch: 34, handA: -58, handR: 0.4, handH: 1.02, bladeA: -46, bladeE: -16, leftA: 40, leftR: 0.3, leftH: 1.15, footRZ: -0.42, footLZ: -0.3 },
      { at: 0.6, hipY: -0.47, chestPitch: 30, headPitch: 40 },
      { at: 0.95, tip: 66, lift: 0.02, hipY: -0.47, chestPitch: 26, headPitch: 20, handA: -30, handR: 0.5, handH: 1.38, bladeA: -30, bladeE: 60, leftA: 40, leftR: 0.5, leftH: 1.5 },
      { at: 1.1, tip: 63 },
      { at: 1.25, tip: 66 },
    ]),
  },
};

const minerStance = makePose({
  hipY: -0.09, hipZ: -0.05, hipYaw: -8, hipPitch: 8, chestYaw: -6, chestPitch: 34, headPitch: 6, headRoll: 7,
  handA: -38, handR: 0.42, handH: 0.94, bladeA: 52, bladeE: 26, bladeRoll: 20, grip: 1,
  leftA: 44, leftR: 0.36, leftH: 0.95,
  footRX: -0.19, footRZ: -0.13, footLX: 0.18, footLZ: 0.14,
});

export const MINER_STYLE: HumanStyle = {
  proportions: MINER,
  scale: 1.16,
  gripLength: 0.34,
  toeOut: 0.35,
  gait: { stride: 1.5, ground: 0.58, lift: 0.13, bob: 0.045, lean: 6, armSwing: 5, limp: 0.3, fullSpeed: 1.1 },
  stance: minerStance,
  running: makePose({ hipY: -0.1, chestPitch: 40, handA: -34, handR: 0.4, handH: 0.98, bladeA: 40, bladeE: 40 }, minerStance),
  clips: {
    overhead: makeClip(minerStance, [
      { at: 0, bladeRoll: 70, bladeA: 20, bladeE: 60 },
      { at: 0.42, hipY: 0.0, hipZ: -0.1, hipYaw: -14, hipPitch: -4, chestYaw: -14, chestPitch: -16, headPitch: 14, headRoll: 0, handA: -26, handR: 0.2, handH: 1.72, bladeA: 0, bladeE: 122, bladeRoll: 90, footLZ: 0.3, footRZ: -0.24 },
      { at: 0.95, hipY: 0.01, hipZ: -0.14, chestPitch: -24, handR: 0.12, handH: 1.78, bladeE: 146 },
      { at: 1.2, hipZ: -0.02, chestPitch: 0, handR: 0.42, handH: 1.66, bladeE: 84 },
      { at: 2, hipY: -0.27, hipZ: 0.12, hipPitch: 16, hipYaw: 4, chestYaw: 6, chestPitch: 48, headPitch: 18, handA: -8, handR: 0.56, handH: 0.84, bladeE: -30 },
      { at: 2.12, hipY: -0.29, chestPitch: 52, handH: 0.8, bladeE: -34 },
      { at: 2.5, hipY: -0.26, chestPitch: 46, handH: 0.84, bladeE: -31 },
      { at: 2.68, hipY: -0.16, hipZ: -0.04, chestPitch: 30, handR: 0.46, handH: 0.98, bladeE: 2 },
      { at: 3, hipY: -0.09, hipZ: -0.05, hipPitch: 8, chestYaw: -6, chestPitch: 34, headPitch: 6, handA: -36, handR: 0.42, handH: 0.94, bladeA: 48, bladeE: 26, bladeRoll: 30 },
    ]),
    sideswing: makeClip(minerStance, [
      { at: 0, bladeA: -10, bladeE: 20, bladeRoll: 6 },
      { at: 0.7, hipY: -0.12, hipZ: -0.06, hipYaw: -34, chestYaw: -52, chestPitch: 18, headPitch: 8, headRoll: 0, handA: -96, handR: 0.42, handH: 1.14, bladeA: -146, bladeE: 14, bladeRoll: 0, footLZ: 0.3, footRZ: -0.2 },
      { at: 0.97, chestYaw: -57, bladeA: -152 },
      { at: 1.15, hipYaw: -20, chestYaw: -30, handA: -76, handR: 0.5, bladeA: -88, bladeE: 6 },
      { at: 1.5, hipY: -0.15, hipZ: 0.05, hipYaw: 8, chestYaw: 12, chestPitch: 26, handA: -8, handR: 0.54, handH: 1.04, bladeA: -2, bladeE: 0 },
      { at: 2, hipYaw: 32, chestYaw: 46, chestPitch: 26, handA: 48, handR: 0.42, handH: 1.0, bladeA: 86, bladeE: -4 },
      { at: 2.3, hipYaw: 38, chestYaw: 54, handA: 58, handR: 0.38, bladeA: 118, bladeE: -4 },
      { at: 3, hipZ: -0.05, hipYaw: -8, chestYaw: -6, chestPitch: 34, headPitch: 6, handA: -36, handR: 0.42, handH: 0.94, bladeA: 52, bladeE: 24, bladeRoll: 20 },
    ]),
    stagger: makeClip(minerStance, [
      { at: 0, hipZ: -0.1, hipPitch: -8, chestPitch: -22, chestYaw: 22, headPitch: -28, headRoll: 16, handA: -74, handR: 0.48, handH: 1.24, bladeA: -30, bladeE: 52, grip: 0, leftA: 104, leftR: 0.52, leftH: 1.36, footRZ: -0.36 },
      { at: 0.5, hipY: -0.15, hipZ: -0.12, chestPitch: 2, headPitch: -6, handA: -64, handR: 0.44, handH: 1.02, bladeA: 0, bladeE: 24, leftA: 84, leftR: 0.44, leftH: 1.02 },
      { at: 1, hipY: -0.09, hipZ: -0.05, hipPitch: 8, chestYaw: -6, chestPitch: 34, headPitch: 6, headRoll: 7, handA: -38, handR: 0.42, handH: 0.94, bladeA: 52, bladeE: 26, grip: 1, leftA: 44, leftR: 0.36, leftH: 0.95, footRZ: -0.13 },
    ]),
    spawn: makeClip(minerStance, [
      { at: 0, lift: -1.75, tip: 12, chestPitch: 20, headPitch: 40, handA: -60, handR: 0.42, handH: 1.5, bladeA: 10, bladeE: 70, grip: 0, leftA: 60, leftR: 0.45, leftH: 1.7 },
      { at: 0.45, lift: -0.7, tip: 20, chestPitch: 44, leftA: 34, leftR: 0.52, leftH: 1.3, handH: 1.3 },
      { at: 0.8, lift: 0.02, tip: 0, hipY: -0.3, chestPitch: 58, headPitch: 34, handH: 0.95, bladeE: 20, leftA: 40, leftR: 0.42, leftH: 0.9 },
      { at: 1, lift: 0, hipY: -0.09, chestPitch: 34, headPitch: 6, handA: -38, handR: 0.42, handH: 0.94, bladeA: 52, bladeE: 26, grip: 1, leftA: 44, leftR: 0.36, leftH: 0.95 },
    ]),
    dead: makeClip(minerStance, [
      { at: 0, hipPitch: -12, chestPitch: -26, chestYaw: 16, headPitch: -40, handA: -86, handR: 0.52, handH: 1.35, bladeA: -60, bladeE: 40, grip: 0, leftA: 98, leftR: 0.54, leftH: 1.45 },
      { at: 0.3, hipY: -0.18, tip: -24, chestPitch: -16, handH: 1.2, leftH: 1.3 },
      { at: 0.75, tip: -80, lift: 0.1, hipY: -0.16, chestPitch: -6, headPitch: -20, handA: -92, handR: 0.54, handH: 1.34, bladeA: -92, bladeE: 6, leftA: 96, leftR: 0.54, leftH: 1.4 },
      { at: 0.85, tip: -76, lift: 0.12 },
      { at: 1, tip: -81, lift: 0.1 },
    ]),
  },
};
