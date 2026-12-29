import {
  type Appearance,
  BEARDS,
  BODIES,
  BUILDS,
  EYES,
  FACES,
  HAIR_COLOURS,
  HAIRS,
  MARKS,
  PLAIN_LOOK,
} from '../content/appearance.ts';
import type { HeroClass } from '../content/classes.ts';

/** Somebody who could go down there. */
export interface Who {
  hero: HeroClass;
  look: Appearance;
}
export const SOMEBODY: Who = { hero: 'knight', look: PLAIN_LOOK };

/** The usual colours of skin. The last three belong to those who were down here for too long. */
const LIVING = 6;

/** Somebody nobody has thought of. The class stays, that is a decision. */
export function anybody(hero: HeroClass, random: () => number = Math.random): Who {
  const pick = <T>(all: readonly T[]): T => all[Math.floor(random() * all.length)];
  const some = (n: number): number => Math.floor(random() * n);
  const body = pick(BODIES);
  return {
    hero,
    look: {
      ...{
        body,
        build: pick(BUILDS),
        face: some(FACES),
        skin: random() < 0.12 ? LIVING + some(3) : some(LIVING),
      },
      ...{ hair: pick(HAIRS), hairColour: some(HAIR_COLOURS.length), eyes: some(EYES.length) },
      beard: body === 'female' ? 'none' : pick(BEARDS),
      mark: random() < 0.55 ? 'none' : pick(MARKS),
      helmet: true,
    },
  };
}

/** The neighbours in a list, round and round. */
export const step = (at: number, all: number, by: number): number => (at + by + all) % all;
