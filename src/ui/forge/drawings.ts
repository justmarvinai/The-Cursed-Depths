import { flask } from './flask.ts';
import * as frames from './frames.ts';
import * as hud from './hudArt.ts';
import { orbBack, orbLiquid, orbRing } from './orb.ts';

/** Every picture of the interface. All of them are drawn by the forge when the page opens. */
export const DRAWINGS = {
  orbBack,
  orbHealth: () => orbLiquid([232, 30, 30], [70, 4, 8]),
  orbLost: () => orbLiquid([246, 214, 170], [120, 74, 48]),
  orbDash: () => orbLiquid([60, 190, 204], [8, 44, 58]),
  orbRing,
  orbSkull: () => hud.orbSkull('empty'),
  orbSkullAngry: () => hud.orbSkull('red'),
  barPlate: hud.barPlate,
  slot: hud.slot,
  flask: () => flask(true),
  flaskEmpty: () => flask(false),
  emblem: hud.emblem,
  spearEnd: hud.spearEnd,
  spearMiddle: hud.spearMiddle,
  spearShaft: () => hud.shaft(4.6),
  twigEnd: hud.twigEnd,
  twigShaft: () => hud.shaft(3.6),
  eliteMark: hud.eliteMark,
  panel: frames.panel,
  crest: frames.crest,
  buttonCold: () => frames.button('cold'),
  buttonWarm: () => frames.button('warm'),
  buttonHot: () => frames.button('hot'),
  choiceCold: () => frames.button('cold', false),
  choiceWarm: () => frames.button('warm', false),
  choiceHot: () => frames.button('hot', false),
  tagRed: () => frames.tag('red'),
  tagGrey: () => frames.tag('grey'),
  strip: frames.strip,
  sign: frames.sign,
  plaque: frames.plaque,
  divider: frames.divider,
  barFrame: frames.barFrame,
  closer: frames.closer,
  knob: frames.knob,
  bullet: frames.bullet,
  skullGold: () => frames.glyph('skull', 'gold'),
  timeGold: () => frames.glyph('time', 'gold'),
  waveGold: () => frames.glyph('wave', 'gold'),
  wingReady: () => frames.glyph('wing', 'pale'),
  wingSpent: () => frames.glyph('wing', 'dim'),
} satisfies Record<string, () => string>;

export type ArtName = keyof typeof DRAWINGS;
