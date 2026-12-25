import { flask } from './flask.ts';
import * as frames from './frames.ts';
import * as hud from './hudArt.ts';
import { slot, slotEmpty, xpFrame } from './slots.ts';

/** Every picture of the interface. All of them are drawn by the forge when the page opens. */
export const DRAWINGS = {
  medallion: hud.medallion,
  healthFrame: hud.healthFrame,
  mapRing: hud.mapRing,
  coin: hud.coin,
  shards: hud.shards,
  pouch: () => hud.pouch(true),
  pouchEmpty: () => hud.pouch(false),
  flask: () => flask(true),
  flaskEmpty: () => flask(false),
  twigEnd: hud.twigEnd,
  twigShaft: () => hud.shaft(3.6),
  eliteMark: hud.eliteMark,
  panel: frames.panel,
  crest: frames.crest,
  buttonCold: () => frames.button('cold'),
  buttonWarm: () => frames.button('warm'),
  buttonHot: () => frames.button('hot'),
  tag: frames.tag,
  divider: frames.divider,
  barFrame: frames.barFrame,
  bossFrame: hud.bossFrame,
  closer: frames.closer,
  knob: frames.knob,
  wingReady: () => frames.glyph('wing', 'pale'),
  wingSpent: () => frames.glyph('wing', 'dim'),
  blowReady: () => frames.glyph('blow', 'warm'),
  blowSpent: () => frames.glyph('blow', 'dim'),
  giftHammer: () => frames.glyph('hammer', 'warm'),
  giftWind: () => frames.glyph('gust', 'pale'),
  giftStone: () => frames.glyph('shield', 'pale'),
  giftVein: () => frames.glyph('gem', 'gold'),
  giftHearth: () => frames.glyph('heart', 'warm'),
  slotEmpty,
  slotCommon: () => slot('common'),
  slotUncommon: () => slot('uncommon'),
  slotRare: () => slot('rare'),
  slotEpic: () => slot('epic'),
  slotLegendary: () => slot('legendary'),
  xpFrame,
} satisfies Record<string, () => string>;

export type ArtName = keyof typeof DRAWINGS;
