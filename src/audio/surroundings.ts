import {
  filter,
  finish,
  loop,
  makeRandom,
  mix,
  pluck,
  RATE,
  ring,
  type Signal,
  silence,
  tone,
  whiteNoise,
} from './dsp.ts';
import { GLASS } from './parts.ts';
import { makeAmbience, type SoundName } from './sounds.ts';

type Side = 0 | 1;

/** Wind in the firs, and the cold of the night. */
function wind(side: Side): Signal {
  const r = makeRandom(300 + side * 17);
  const length = 18;
  const air = whiteNoise(length, r);
  const gust = (t: number): number =>
    0.5 + 0.3 * Math.sin(t * 0.7 + side * 0.9) + 0.2 * Math.sin(t * 0.31 + side * 2.1);
  const out = filter(air, 'low', (t) => 260 + gust(t) * 260, 0.8);
  const needles = filter(
    filter(air, 'band', (t) => 1900 + gust(t) * 900, 0.9),
    'high',
    900,
  );
  for (let i = 0; i < needles.length; i++) out[i] += needles[i] * 0.22 * gust(i / RATE) ** 2;
  return finish(loop(out, 2), 0.8);
}

/** Water that has nowhere to go. */
function water(side: Side): Signal {
  const r = makeRandom(410 + side * 23);
  const length = 16;
  const out = silence(length);
  const wash = whiteNoise(length, r);
  mix(
    out,
    filter(wash, 'band', (t) => 420 + Math.sin(t * 0.9 + side) * 130, 1.4),
    0.18,
  );
  for (let i = 0; i < 46; i++) {
    const f = 380 + r() * 1500;
    const rise = 1.5 + r() * 5;
    mix(
      out,
      pluck(
        tone(0.14, (t) => f * (1 + t * rise)),
        0.003,
        0.05 + r() * 0.08,
      ),
      0.04 + r() * 0.08,
      r() * (length - 0.4),
    );
  }
  return finish(loop(out, 2), 0.8);
}

/** The crystals sing. Quietly, and never quite the same note. */
function crystals(side: Side): Signal {
  const r = makeRandom(520 + side * 29);
  const length = 17;
  const out = silence(length);
  for (const [f, g] of [
    [293.7, 0.2],
    [440 + side * 0.6, 0.13],
    [587.3 - side * 0.7, 0.09],
    [622.3 + side, 0.045],
    [880 + side * 1.1, 0.04],
  ]) {
    const start = r() * 6.28;
    const wave = tone(length, (t) => f * (1 + Math.sin(t * 0.33 + start) * 0.0016));
    for (let i = 0; i < wave.length; i++)
      out[i] += wave[i] * g * (0.55 + 0.45 * Math.sin((i / RATE) * (0.25 + g) + start));
  }
  for (let i = 0; i < 6; i++)
    mix(
      out,
      pluck(ring(3, 1175 * (1 + Math.floor(r() * 3) * 0.335), GLASS, 2.8, r, 0.5), 0.05, 2.6),
      0.05,
      r() * (length - 4),
    );
  return finish(loop(out, 2), 0.8);
}

/** Endless backgrounds, each with a left and a right side. */
export const BEDS = { cave: makeAmbience, wind, water, crystals } as const;
export type Bed = keyof typeof BEDS;

export interface Surroundings {
  beds: Readonly<Partial<Record<Bed, number>>>;
  /** What can be heard now and then from somewhere. */
  calls: readonly SoundName[];
}

const MINE: Surroundings = { beds: { cave: 1 }, calls: ['farPick', 'farStones', 'farCreak'] };
/** Everything that sounds different from an ordinary tunnel. */
const PLACES: Readonly<Record<string, Surroundings>> = {
  title: { beds: { cave: 0.45, wind: 0.5 }, calls: [] },
  ashfold: { beds: { wind: 1 }, calls: ['owl', 'crickets', 'farCreak'] },
  'powder-store': { beds: { cave: 0.9 }, calls: ['farCreak', 'farStones'] },
  'fallen-hall': { beds: { cave: 1 }, calls: ['farStones', 'farMoan'] },
  'drowned-quarters': { beds: { cave: 0.55, water: 1 }, calls: ['farMoan', 'farCreak'] },
  'crystal-vein': { beds: { cave: 0.55, crystals: 0.9 }, calls: ['farPick', 'farMoan'] },
  'deep-shaft': { beds: { cave: 1, water: 0.25 }, calls: ['farPick', 'farMoan', 'farStones'] },
  'foreman-hall': { beds: { cave: 0.9, crystals: 0.35 }, calls: ['farPick', 'farStones'] },
};

export const surroundings = (place: string): Surroundings => PLACES[place] ?? MINE;
