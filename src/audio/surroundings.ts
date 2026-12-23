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
import { crackle } from './fireParts.ts';
import { GLASS, STEEL } from './parts.ts';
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

/** Draught in tunnels of ice: a hollow tone that comes and goes, and the finest splinters. */
function frost(side: Side): Signal {
  const r = makeRandom(610 + side * 31);
  const length = 19;
  const air = whiteNoise(length, r);
  const gust = (t: number): number =>
    0.5 + 0.32 * Math.sin(t * 0.46 + side * 1.3) + 0.18 * Math.sin(t * 0.97 + side * 2.7);
  const out = filter(air, 'low', (t) => 190 + gust(t) * 190, 0.8);
  for (const [f, q, g] of [
    [392, 26, 0.5],
    [587, 30, 0.3],
    [1174, 34, 0.12],
  ] as const) {
    const hollow = filter(air, 'band', (t) => f * (1 + (gust(t) - 0.5) * 0.05), q);
    for (let i = 0; i < out.length; i++) out[i] += hollow[i] * g * gust(i / RATE + f) ** 2 * 1.6;
  }
  for (let i = 0; i < 26; i++)
    mix(
      out,
      pluck(ring(0.5, 2400 + r() * 2600, GLASS, 0.35, r, 0.4), 0.001, 0.35),
      0.012 + r() * 0.02,
      r() * (length - 0.6),
    );
  return finish(loop(out, 2), 0.8);
}

/** A lake of melted rock: a deep breath of fire, thick bubbles, and sparks close to the ear. */
function lava(side: Side): Signal {
  const r = makeRandom(710 + side * 37);
  const length = 18;
  const air = whiteNoise(length, r);
  const heave = (t: number): number =>
    0.55 + 0.28 * Math.sin(t * 0.52 + side * 1.1) + 0.17 * Math.sin(t * 1.21 + side * 2.4);
  const out = filter(air, 'low', (t) => 120 + heave(t) * 210, 0.9);
  const roar = filter(air, 'band', (t) => 380 + heave(t) * 420, 0.8);
  for (let i = 0; i < out.length; i++) out[i] += roar[i] * 0.42 * heave(i / RATE);
  for (let i = 0; i < 62; i++) {
    const f = 70 + r() ** 2 * 380;
    const rise = 5 + r() * 7;
    mix(
      out,
      pluck(
        tone(0.22, (t) => f * (1 + t * rise)),
        0.008,
        0.09 + r() * 0.1,
      ),
      0.1 + r() * 0.16,
      r() * (length - 0.5),
    );
  }
  mix(out, crackle(r, length - 0.5, 90, 1300, 5600), 0.07);
  return finish(loop(out, 2), 0.8);
}

/** Halls where the bellows never stopped: a slow draught, iron that expands, and a deep tone in the walls. */
function forge(side: Side): Signal {
  const r = makeRandom(810 + side * 41);
  const length = 20;
  const air = whiteNoise(length, r);
  const pull = (t: number): number => Math.max(0, Math.sin((t / 5) * Math.PI * 2 + side * 0.25)) ** 0.8;
  const out = filter(air, 'band', (t) => 240 + pull(t) * 620, 0.8);
  for (let i = 0; i < out.length; i++) out[i] *= 0.16 + pull(i / RATE) * 0.55;
  for (const [f, g] of [
    [98 + side * 0.3, 0.1],
    [147 - side * 0.4, 0.07],
    [196 + side * 0.5, 0.03],
  ])
    mix(
      out,
      tone(length, (t) => f * (1 + Math.sin(t * 0.7) * 0.002)),
      g,
    );
  for (let i = 0; i < 12; i++)
    mix(out, pluck(ring(1.2, 300 + r() * 700, STEEL, 0.8, r, 0.45), 0.004, 0.8), 0.05, r() * (length - 1.4));
  return finish(loop(out, 2), 0.8);
}

/** Endless backgrounds, each with a left and a right side. */
export const BEDS = { cave: makeAmbience, wind, water, crystals, frost, lava, forge } as const;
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
  'frost-landing': { beds: { frost: 0.8, cave: 0.3 }, calls: ['farIce', 'farDrip', 'farCreak'] },
  'icicle-gallery': { beds: { frost: 0.8 }, calls: ['farDrip', 'farIce'] },
  'mirror-lake': { beds: { frost: 0.7, crystals: 0.3 }, calls: ['farIce', 'farIce', 'farSong'] },
  'lost-expedition': { beds: { frost: 0.75, wind: 0.35 }, calls: ['farCreak', 'farIce'] },
  'glass-tunnels': { beds: { frost: 1.1 }, calls: ['farSong', 'farIce'] },
  'white-web': { beds: { frost: 0.55, cave: 0.4 }, calls: ['farDrip', 'farMoan'] },
  'frozen-shift': { beds: { frost: 0.8, cave: 0.35 }, calls: ['farPick', 'farIce', 'farMoan'] },
  'breathing-hall': { beds: { frost: 1.1, wind: 0.3 }, calls: ['farSong', 'farMoan'] },
  'blue-quarry': { beds: { frost: 0.8, crystals: 0.4 }, calls: ['farIce', 'farSong'] },
  'scorched-stair': {
    beds: { cave: 0.6, lava: 0.35, forge: 0.4 },
    calls: ['farForge', 'farStones', 'farLava'],
  },
  'basalt-organ': {
    beds: { cave: 0.35, forge: 0.8, lava: 0.25 },
    calls: ['farForge', 'farLava', 'farStones'],
  },
  'ember-river': { beds: { lava: 1, cave: 0.3 }, calls: ['farLava', 'farStones'] },
  'old-foundry': { beds: { forge: 1.05, lava: 0.35 }, calls: ['farForge', 'farForge', 'farCreak'] },
  'smoking-mouths': { beds: { lava: 0.8, cave: 0.5 }, calls: ['farLava', 'farMoan'] },
  'ash-fields': { beds: { wind: 0.4, forge: 0.5, lava: 0.25 }, calls: ['farMoan', 'farStones', 'farForge'] },
  'cinder-chapel': {
    beds: { forge: 0.65, lava: 0.35, cave: 0.3 },
    calls: ['farPrayer', 'farPrayer', 'farMoan'],
  },
  'broken-causeway': { beds: { lava: 1.1, forge: 0.25 }, calls: ['farLava', 'farStones', 'farForge'] },
  'slag-works': { beds: { forge: 1.1, lava: 0.5 }, calls: ['farForge', 'farCreak', 'farLava'] },
  'burning-lake': { beds: { lava: 1.2, forge: 0.3 }, calls: ['farLava', 'farForge'] },
  'warden-lake': { beds: { frost: 0.9, crystals: 0.35 }, calls: ['farIce', 'farSong'] },
};

export const surroundings = (place: string): Surroundings => PLACES[place] ?? MINE;
