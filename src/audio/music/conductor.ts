import type { BossKind } from '../../content/enemies.ts';
import { UnquietOne } from '../../sim/entities/unquietOne.ts';
import type { World } from '../../sim/world.ts';
import type { Cue } from './player.ts';

/** `farewell` is the end of the story before the music comes back. */
export type Stage = 'title' | 'play' | 'death' | 'farewell' | 'ending';

/** Seconds a fight has to be over before the music believes it. */
const CALM_AFTER = 3;
/** Seconds of silence after a boss has fallen. */
const AWE = 11;

export const TITLE: Cue = { track: 'title', levels: { bed: 1, melody: 1, choir: 1 }, fade: 2.5 };
/** The end of the story, and the names of those who made it. */
export const DAWN: Cue = { track: 'dawn', levels: { melody: 1, bed: 1 }, fade: 1 };
export const VILLAGE: Cue = { track: 'title', levels: { bed: 0.8, choir: 0.45 }, fade: 2.5 };
/** Every layer has its own music, for walking and for fighting. Rides, waves and rising lava count as a fight. */
export const LAYERS: readonly { calm: Cue; combat: Cue }[] = [
  {
    calm: { track: 'mine', levels: { calm: 1 }, fade: 3 },
    combat: { track: 'mine', levels: { calm: 0.65, combat: 1 }, fade: 3 },
  },
  {
    calm: { track: 'frost', levels: { calm: 1 }, fade: 3 },
    combat: { track: 'frost', levels: { calm: 0.6, combat: 1 }, fade: 3 },
  },
  {
    calm: { track: 'lava', levels: { calm: 1 }, fade: 3 },
    combat: { track: 'lava', levels: { calm: 0.6, combat: 1 }, fade: 3 },
  },
  {
    calm: { track: 'jungle', levels: { calm: 1 }, fade: 3 },
    combat: { track: 'jungle', levels: { calm: 0.6, combat: 1 }, fade: 3 },
  },
  {
    calm: { track: 'tomb', levels: { calm: 1 }, fade: 3 },
    combat: { track: 'tomb', levels: { calm: 0.6, combat: 1 }, fade: 3 },
  },
];
const FOREMAN: readonly Cue[] = [
  { track: 'foreman', levels: { first: 0.82 }, fade: 1 },
  { track: 'foreman', levels: { first: 0.95, second: 1 }, fade: 1 },
  { track: 'foreman', levels: { first: 1.05, second: 1.05, third: 1.2 }, fade: 1 },
];
const WARDEN: readonly Cue[] = [
  { track: 'warden', levels: { first: 0.9 }, fade: 1 },
  { track: 'warden', levels: { first: 0.95, second: 1 }, fade: 1 },
  { track: 'warden', levels: { first: 1, second: 0.95, third: 1.2 }, fade: 1 },
];
const COLOSSUS: readonly Cue[] = [
  { track: 'colossus', levels: { first: 0.9 }, fade: 1 },
  { track: 'colossus', levels: { first: 0.95, second: 1 }, fade: 1 },
  { track: 'colossus', levels: { first: 1, second: 0.95, third: 1.2 }, fade: 1 },
];
const ANCIENT: readonly Cue[] = [
  { track: 'ancient', levels: { first: 0.9 }, fade: 1 },
  { track: 'ancient', levels: { first: 0.95, second: 1 }, fade: 1 },
  { track: 'ancient', levels: { first: 1, second: 0.95, third: 1.2 }, fade: 1 },
];
const GRAVEDIGGER: readonly Cue[] = [
  { track: 'gravedigger', levels: { first: 0.95 }, fade: 1 },
  { track: 'gravedigger', levels: { first: 0.95, second: 1 }, fade: 1 },
  { track: 'gravedigger', levels: { first: 0.8, second: 0.6, third: 1.15 }, fade: 1 },
];
const UNQUIET: readonly Cue[] = [
  { track: 'unquiet', levels: { first: 0.95 }, fade: 1 },
  { track: 'unquiet', levels: { first: 0.75, second: 1 }, fade: 1 },
  { track: 'unquiet', levels: { first: 0.5, third: 1.1 }, fade: 1 },
];
/** The seals give the melody back its voices. The first is played while all places are still empty. */
export const SEALS: readonly Cue[] = [
  { track: 'seals', levels: { bed: 1 }, fade: 1.6 },
  { track: 'seals', levels: { bed: 1, first: 1 }, fade: 1.6 },
  { track: 'seals', levels: { bed: 0.9, first: 1, second: 1 }, fade: 1.6 },
  { track: 'seals', levels: { bed: 0.8, first: 1, second: 1, third: 1 }, fade: 1.6 },
];
/** What plays in each phase of a boss. */
export const BOSS: Readonly<Record<BossKind, readonly Cue[]>> = {
  foreman: FOREMAN,
  frostWarden: WARDEN,
  flameColossus: COLOSSUS,
  ancientRoot: ANCIENT,
  gravedigger: GRAVEDIGGER,
  unquietOne: UNQUIET,
};
const SILENCE: Cue = { track: null, levels: {}, fade: 1.4 };

/** Watches the game and decides what the musicians play. */
export class Conductor {
  private fight = 0;
  private awe = 0;
  private boss = false;

  cue(stage: Stage, world: World, dt: number): Cue {
    if (stage === 'title') {
      this.fight = this.awe = 0;
      this.boss = false;
      return TITLE;
    }
    if (stage === 'ending') return DAWN;
    if (stage === 'death' || stage === 'farewell') return SILENCE;
    const { realm, prologue } = world;
    if (prologue) return prologue.inside > 0 ? SILENCE : VILLAGE;
    this.awe = Math.max(0, this.awe - dt);
    const boss = realm?.bosses.find((b) => b.active);
    if (boss) {
      this.boss = true;
      const { body } = boss;
      if (body instanceof UnquietOne && body.ritual) {
        const all = Math.max(2, body.seats.length);
        return SEALS[Math.min(SEALS.length - 1, Math.ceil((body.set * (SEALS.length - 1)) / (all - 1)))];
      }
      return BOSS[boss.spot.kind][boss.body?.phase ?? 0];
    }
    if (this.boss) {
      this.boss = false;
      this.fight = 0;
      // Nobody hears music while a giant falls.
      if (world.player.state !== 'dead') this.awe = AWE;
    }
    if (this.awe > 0) return SILENCE;
    this.fight = world.fighting || world.works.tense ? CALM_AFTER : Math.max(0, this.fight - dt);
    const { calm, combat } = LAYERS[Math.min(LAYERS.length, world.map.look ?? 1) - 1];
    return this.fight > 0 ? combat : calm;
  }
}
