import { WEAPONS } from '../content/weapons.ts';
import type { SimEvent } from '../sim/core/events.ts';
import type { World } from '../sim/world.ts';
import type { HeroSound } from './heroVoice.ts';
import type { PlayOptions } from './reactions.ts';

/** The last blow of every combo. */
const FINISHERS: ReadonlySet<string> = new Set(
  Object.values(WEAPONS).flatMap((w) => w.combo.slice(-1).map((a) => a.id)),
);

/** How often the hero is heard with each of these. Somebody who shouts at every step is soon hated. */
const OFTEN = { strike: 0.36, dash: 0.55, jump: 0.7, land: 0.45, drink: 0.8 } as const;
/** Seconds between two sounds. More important ones do not wait that long. */
const BREATH = [0.5, 0.28, 0.05] as const;
/** A share of all health. Above it a wound is cried out loud. */
const DEEP = 0.16;

/** The voice of the hero. It knows when it is time to be quiet. */
export class Throat {
  /** Quieter for a while, because somebody speaks. */
  private last = -9;
  private weight = 0;
  private hurts = 0;
  private readonly random: () => number;

  constructor(random: () => number = Math.random) {
    this.random = random;
  }

  /** `weight`: 0 = only if nothing else was heard, 2 = always. */
  private say(
    play: (name: HeroSound, options: PlayOptions) => void,
    name: HeroSound,
    weight: 0 | 1 | 2,
    world: World,
    options: PlayOptions = {},
  ): void {
    const { time, player } = world;
    if (time < this.last) this.last = -9;
    const since = time - this.last;
    if (since < BREATH[weight] || (weight < this.weight && since < 0.8)) return;
    this.last = time;
    this.weight = weight;
    play(name, { x: player.x, ...options });
  }

  handle(e: SimEvent, world: World, play: (name: HeroSound, options: PlayOptions) => void): void {
    const say = (name: HeroSound, weight: 0 | 1 | 2, options?: PlayOptions): void =>
      this.say(play, name, weight, world, options);
    const chance = (p: number): boolean => this.random() < p;
    switch (e.type) {
      case 'swing':
        if (e.weight === 'heavy') say('heroHeavy', 1);
        else if (FINISHERS.has(e.attack)) say('heroCombo', 1);
        else if (chance(OFTEN.strike)) say('heroStrike', 0);
        break;
      case 'heavyWindup':
        say('heroGathers', 0);
        break;
      case 'dash':
        if (!e.hollow && chance(OFTEN.dash)) say('heroDash', 0);
        break;
      case 'heroLeaps':
        if (chance(OFTEN.jump)) say('heroJump', 1);
        break;
      case 'heroLands':
        if (chance(OFTEN.land)) say('heroLands', 0);
        break;
      case 'playerHurt': {
        if (e.killed) {
          say('heroDies', 2);
          break;
        }
        // The same cry twice in a row sounds like a machine.
        const deep = e.heavy || e.amount > world.player.maxHealth * DEEP;
        this.hurts = deep ? 0 : this.hurts + 1;
        if (deep) say('heroPain', 2);
        else if (this.hurts % 2 === 1) say('heroHurt', 1);
        break;
      }
      case 'heroFalls':
        say('heroFalls', 2);
        break;
      case 'trialFails':
        say(e.why === 'trap' ? 'heroFalls' : 'heroHurt', 2);
        break;
      case 'water':
        if (e.what === 'up') say('heroGasps', 2, { delay: 0.1 });
        if (e.what === 'in') say('heroShivers', 1, { delay: 0.35 });
        break;
      case 'heroPoisoned':
        say('heroCoughs', 1, { delay: 0.2 });
        break;
      case 'heroThawed':
        say('heroShivers', 1);
        break;
      case 'drink':
        if (chance(OFTEN.drink)) say('heroSighs', 1, { delay: e.duration + 0.1 });
        break;
      case 'work':
        if (e.kind === 'ride' && e.what === 'ducks' && chance(0.6)) say('heroDash', 0);
        if (e.kind === 'ride' && e.what === 'hits') say('heroPain', 2);
        break;
    }
  }
}
