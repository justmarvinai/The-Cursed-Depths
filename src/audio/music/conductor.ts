import type { World } from '../../sim/world.ts';
import type { Cue } from './player.ts';

export type Stage = 'title' | 'play' | 'death' | 'ending';

/** Seconds a fight has to be over before the music believes it. */
const CALM_AFTER = 3;
/** Seconds of silence after a boss has fallen. */
const AWE = 11;

export const TITLE: Cue = { track: 'title', levels: { bed: 1, melody: 1, choir: 1 }, fade: 2.5 };
export const VILLAGE: Cue = { track: 'title', levels: { bed: 0.8, choir: 0.45 }, fade: 2.5 };
export const CALM: Cue = { track: 'mine', levels: { calm: 1 }, fade: 3 };
export const COMBAT: Cue = { track: 'mine', levels: { calm: 0.65, combat: 1 }, fade: 3 };
export const BOSS: readonly Cue[] = [
  { track: 'foreman', levels: { first: 0.82 }, fade: 1 },
  { track: 'foreman', levels: { first: 0.95, second: 1 }, fade: 1 },
  { track: 'foreman', levels: { first: 1.05, second: 1.05, third: 1.2 }, fade: 1 },
];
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
    if (stage === 'ending') return TITLE;
    if (stage === 'death') return SILENCE;
    const { realm, prologue } = world;
    if (prologue) return prologue.inside > 0 ? SILENCE : VILLAGE;
    this.awe = Math.max(0, this.awe - dt);
    const boss = realm?.bosses.find((b) => b.active);
    if (boss) {
      this.boss = true;
      return BOSS[boss.body?.phase ?? 0];
    }
    if (this.boss) {
      this.boss = false;
      this.fight = 0;
      // Nobody hears music while a giant falls.
      if (world.player.state !== 'dead') this.awe = AWE;
    }
    if (this.awe > 0) return SILENCE;
    this.fight = world.fighting ? CALM_AFTER : Math.max(0, this.fight - dt);
    return this.fight > 0 ? COMBAT : CALM;
  }
}
