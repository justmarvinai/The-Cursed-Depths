import { drive, filter, mix, pluck, ring, type Signal, silence, swell, tone, whiteNoise } from './dsp.ts';
import { air, shatter, strain } from './frostSounds.ts';
import { chime, click, creak, GLASS, rubble, type SoundDef, STEEL, thud, voice, whoosh } from './parts.ts';

type Random = () => number;

/** The Frost Warden: a woman's voice that has been cold for a hundred years, with glass behind every breath. */
function maid(r: Random, length: number, pitch: (t: number) => number, peak: number, hard = 1.4): Signal {
  const out = silence(length);
  mix(
    out,
    swell(
      voice(r, length, (t) => pitch(t) + r() * 1.5, 720, 1540, 0.003),
      peak,
      hard,
    ),
    1.1,
  );
  mix(
    out,
    swell(
      voice(r, length, (t) => pitch(t) * 0.5 + r(), 420, 980, 0.004),
      peak,
      hard,
    ),
    0.8,
  );
  mix(
    out,
    swell(
      filter(
        tone(length, (t) => pitch(t) * 3.01),
        'band',
        2400,
        3,
      ),
      peak,
      2,
    ),
    0.2,
  );
  mix(
    out,
    swell(
      air(r, length, (u) => 1500 + u * 1800, 2),
      peak,
      1.6,
    ),
    0.5,
  );
  return out;
}

/** A blade that is drawn over ice. */
const scrape = (r: Random, length: number, from: number, to: number, peak = 0.7): Signal => {
  const out = filter(whiteNoise(length, r), 'band', (t) => from + (to - from) * (t / length), 5);
  for (let i = 0; i < out.length; i++) out[i] *= 0.6 + 0.4 * Math.abs(Math.sin(i * 0.0061));
  mix(out, filter(whiteNoise(length, r), 'high', 5200, 0.8), 0.18);
  return swell(out, peak, 1.4);
};

/** The point of the spear hums before it moves. */
const hum = (r: Random, length: number, pitch: number, peak = 0.85): Signal =>
  swell(ring(length, pitch, STEEL, length * 3, r, 0.75), peak, 1.6);

/** Everything the Frost Warden and her lake can be heard with. */
export const WARDEN_SOUNDS = {
  // ---- Warnings. Each attack has its own, so a player who listens knows what comes.
  warnWardenThrust: {
    variants: 2,
    gain: 0.7,
    echo: 0.35,
    make: (r) => {
      const out = silence(0.56);
      mix(
        out,
        maid(r, 0.5, (t) => 196 + t * 120, 0.75),
        1,
      );
      mix(out, hum(r, 0.5, 620), 0.5);
      return out;
    },
  },
  warnWardenThrustAgain: {
    variants: 2,
    gain: 0.7,
    echo: 0.3,
    make: (r) => {
      // The same word again, higher and shorter
      const out = silence(0.44);
      mix(
        out,
        maid(r, 0.38, (t) => 262 + t * 190, 0.7),
        1.05,
      );
      mix(out, hum(r, 0.38, 830), 0.5);
      return out;
    },
  },
  warnWardenSweep: {
    variants: 2,
    gain: 0.75,
    echo: 0.35,
    make: (r) => {
      // The spear is pulled all the way back over the ice
      const out = silence(0.62);
      mix(out, scrape(r, 0.56, 2600, 900, 0.6), 1.1);
      mix(
        out,
        maid(r, 0.52, (t) => 240 - t * 110, 0.5),
        0.8,
        0.04,
      );
      return out;
    },
  },
  warnWardenLunge: {
    variants: 2,
    gain: 0.95,
    echo: 0.5,
    make: (r) => {
      // One breath that climbs for a whole second, and steel that begins to sing
      const out = silence(1.04);
      mix(
        out,
        maid(r, 0.98, (t) => 150 + t * t * 260, 0.93, 1.7),
        1.2,
      );
      mix(out, swell(ring(0.98, 440, STEEL, 4, r, 0.85), 0.95, 2), 0.7);
      mix(out, thud(0.4, 84, 46, 0.3), 1, 0.04);
      return drive(out, 1.4);
    },
  },
  warnWardenBash: {
    variants: 2,
    gain: 0.8,
    echo: 0.3,
    make: (r) => {
      // Iron and ice are pressed against a shoulder
      const out = silence(0.42);
      mix(out, creak(r, 0.36, 380, 900), 0.9);
      mix(
        out,
        maid(r, 0.34, (t) => 170 - t * 60, 0.3),
        1,
      );
      mix(out, thud(0.26, 110, 60, 0.2), 1.1, 0.02);
      return drive(out, 1.5);
    },
  },
  warnWardenLance: {
    variants: 1,
    gain: 0.95,
    echo: 0.5,
    make: (r) => {
      // Two long pushes with the blades under her feet, then a shout that does not end
      const out = silence(1);
      mix(out, scrape(r, 0.3, 1500, 3600), 1.3, 0.02);
      mix(out, scrape(r, 0.28, 1700, 4200), 1.4, 0.34);
      mix(
        out,
        maid(r, 0.62, (t) => 220 + t * 330, 0.92, 1.6),
        1.3,
        0.36,
      );
      mix(out, hum(r, 0.9, 520, 0.95), 0.5, 0.06);
      return drive(out, 1.4);
    },
  },
  warnWardenLanceAgain: {
    variants: 1,
    gain: 0.95,
    echo: 0.45,
    make: (r) => {
      // She turns: one hard scrape in the other direction
      const out = silence(0.74);
      mix(out, scrape(r, 0.34, 4400, 1300, 0.3), 1.6);
      mix(
        out,
        maid(r, 0.44, (t) => 290 + t * 420, 0.9, 1.6),
        1.3,
        0.26,
      );
      return drive(out, 1.4);
    },
  },
  warnWardenSpikes: {
    variants: 1,
    gain: 0.85,
    echo: 0.5,
    make: (r) => {
      // The lake answers from below, deeper and deeper
      const out = silence(0.76);
      mix(out, strain(0.7, 420, 74, 4), 0.9);
      mix(out, strain(0.5, 1500, 210, 6), 0.4, 0.16);
      mix(
        out,
        maid(r, 0.66, (t) => 146 + Math.sin(t * 40) * 5, 0.8),
        0.7,
        0.04,
      );
      mix(out, creak(r, 0.6, 300, 1100), 0.4, 0.06);
      return drive(out, 1.4);
    },
  },
  warnWardenHail: {
    variants: 2,
    gain: 0.75,
    echo: 0.45,
    make: (r) => {
      // Splinters gather in the air: glass upon glass, faster and faster
      const out = silence(0.68);
      let at = 0;
      for (let i = 0; i < 15; i++) {
        mix(out, pluck(ring(0.14, 1500 + i * 170 + r() * 160, GLASS, 0.1, r, 0.55), 0.0008, 0.1), 0.5, at);
        at += 0.075 * 0.9 ** i;
      }
      mix(
        out,
        swell(
          air(r, 0.62, (u) => 1800 + u * 3800, 2.4),
          0.92,
          1.8,
        ),
        0.8,
      );
      return out;
    },
  },
  warnWardenBeam: {
    variants: 1,
    gain: 1,
    echo: 0.7,
    make: (r) => {
      // The whole cave breathes in. Four voices climb to one note, and then it is quiet for a heartbeat.
      const out = silence(1.4);
      for (const [i, f] of [146.8, 220, 293.7, 440].entries())
        mix(
          out,
          maid(r, 1.28, (t) => f * (0.78 + 0.22 * Math.min(1, t * 0.95)), 0.93, 1.5),
          0.5 - i * 0.05,
          i * 0.015,
        );
      mix(
        out,
        swell(
          air(r, 1.3, (u) => 400 + u * u * 5200, 2),
          0.95,
          2.2,
        ),
        1.4,
      );
      mix(out, swell(tone(1.3, 55), 0.9, 1.6), 0.9);
      return drive(out, 1.3);
    },
  },
  warnWardenGale: {
    variants: 1,
    gain: 0.85,
    echo: 0.6,
    make: (r) => {
      const out = silence(0.82);
      mix(
        out,
        swell(
          air(r, 0.8, (u) => 260 + u * 1500, 1.6),
          0.94,
          1.8,
        ),
        2,
      );
      mix(
        out,
        maid(r, 0.74, (t) => 330 - t * 130, 0.4),
        0.8,
      );
      return out;
    },
  },
  warnWardenSkate: {
    variants: 3,
    gain: 0.55,
    echo: 0.25,
    make: (r) => {
      const out = silence(0.36);
      mix(out, scrape(r, 0.32, 1300, 3000, 0.8), 1);
      mix(out, click(r, 2600, 0.03), 0.5);
      return out;
    },
  },
  warnWardenLeap: {
    variants: 2,
    gain: 0.95,
    echo: 0.5,
    make: (r) => {
      // Ice groans under a foot that is about to push off
      const out = silence(0.78);
      mix(out, strain(0.6, 1200, 120, 7), 0.6);
      mix(
        out,
        maid(r, 0.72, (t) => 174 + t * t * 560, 0.93, 1.7),
        1.3,
      );
      mix(out, creak(r, 0.6, 260, 1200), 0.6);
      return drive(out, 1.4);
    },
  },
  warnWardenLeapAgain: {
    variants: 2,
    gain: 0.9,
    echo: 0.45,
    make: (r) => {
      const out = silence(0.74);
      mix(
        out,
        maid(r, 0.32, (t) => 420 - t * 260, 0.25),
        1,
      );
      mix(
        out,
        maid(r, 0.44, (t) => 230 + t * t * 1300, 0.92, 1.7),
        1.2,
        0.26,
      );
      mix(out, scrape(r, 0.3, 3200, 1500, 0.3), 0.6);
      return drive(out, 1.4);
    },
  },
  warnWardenDance: {
    variants: 1,
    gain: 0.9,
    echo: 0.45,
    make: (r) => {
      // The spear begins to turn above her head
      const out = silence(0.8);
      let at = 0;
      for (const gap of [0.22, 0.17, 0.13, 0.1, 0.08]) {
        mix(out, whoosh(r, gap + 0.08, 500, 2300, 0.5, 0.6), 1.4, at);
        at += gap;
      }
      mix(
        out,
        maid(r, 0.7, (t) => 247 + Math.sin(t * 26) * 30 + t * 60, 0.85),
        0.9,
      );
      return out;
    },
  },
  warnWardenVow: {
    variants: 1,
    gain: 0.95,
    echo: 0.6,
    make: (r) => {
      const out = silence(0.88);
      mix(
        out,
        swell(
          air(r, 0.84, (u) => 500 + u * 3400, 1.6),
          0.94,
          2,
        ),
        1.6,
      );
      mix(out, swell(ring(0.84, 466, GLASS, 4, r, 0.8), 0.95, 1.8), 0.9);
      for (let i = 0; i < 6; i++) mix(out, strain(0.3, 2600 - i * 200, 300, 14), 0.2, 0.1 + i * 0.11);
      return out;
    },
  },

  // ---- Blows
  spearThrust: {
    variants: 3,
    gain: 0.85,
    echo: 0.35,
    make: (r) => {
      const out = silence(0.42);
      mix(out, whoosh(r, 0.26, 700, 4200, 0.3, 0.5), 1.7);
      mix(out, pluck(ring(0.36, 1240, STEEL, 0.2, r, 0.6), 0.001, 0.2), 0.3, 0.04);
      mix(out, thud(0.2, 160, 80, 0.12), 0.7);
      return out;
    },
  },
  spearSweep: {
    variants: 2,
    gain: 0.9,
    echo: 0.4,
    make: (r) => {
      const out = silence(0.6);
      mix(out, whoosh(r, 0.5, 260, 2300, 0.4, 1), 2);
      mix(
        out,
        maid(r, 0.3, (t) => 330 - t * 280, 0.2),
        0.6,
      );
      return drive(out, 1.4);
    },
  },
  spearLunge: {
    variants: 2,
    gain: 1,
    echo: 0.5,
    make: (r) => {
      // Air is torn, then the point goes deep into the ice
      const out = silence(1);
      mix(out, whoosh(r, 0.3, 500, 3600, 0.3, 0.9), 1.9);
      mix(
        out,
        maid(r, 0.34, (t) => 520 - t * 600, 0.15),
        1,
      );
      mix(out, thud(0.5, 170, 44, 0.42), 1.9, 0.13);
      mix(out, shatter(r, 0.7, 20, 800, 3600), 0.7, 0.14);
      mix(out, strain(0.8, 3000, 130, 12), 0.45, 0.14);
      return drive(out, 1.6);
    },
  },
  shieldBash: {
    variants: 2,
    gain: 0.95,
    echo: 0.4,
    make: (r) => {
      const out = silence(0.7);
      mix(out, whoosh(r, 0.2, 180, 900, 0.5, 1.6), 1.4);
      mix(out, thud(0.46, 150, 46, 0.36), 2, 0.07);
      mix(out, pluck(ring(0.6, 232, STEEL, 0.5, r, 0.7), 0.001, 0.5), 0.8, 0.07);
      mix(out, shatter(r, 0.4, 9, 1100, 3200), 0.5, 0.08);
      return drive(out, 1.7);
    },
  },
  lanceRun: {
    variants: 1,
    gain: 0.95,
    echo: 0.45,
    make: (r) => {
      // Two blades on the ice at full speed, and the wind in her cloak
      const out = silence(1.3);
      const rush = air(r, 1.2, (u) => 900 + Math.sin(u * 3.1) * 1700, 1.1);
      mix(out, swell(rush, 0.3, 1.2), 1.7);
      for (let i = 0; i < 4; i++) mix(out, scrape(r, 0.3, 2100 + i * 200, 4200, 0.4), 1, i * 0.25);
      mix(
        out,
        maid(r, 1.1, (t) => 440 - t * 90 + Math.sin(t * 52) * 9, 0.15, 1.1),
        1,
      );
      mix(out, swell(tone(1.2, 92), 0.3, 1.2), 0.5);
      return drive(out, 1.5);
    },
  },
  thornsCall: {
    variants: 1,
    gain: 0.95,
    echo: 0.6,
    make: (r) => {
      // Spear into the lake, and the crack that runs through all of it
      const out = silence(1.5);
      mix(out, thud(0.7, 150, 40, 0.6), 2);
      mix(out, click(r, 1500, 0.05), 1);
      mix(out, strain(1.4, 3400, 88, 6), 0.9, 0.01);
      mix(out, strain(1, 2100, 140, 9), 0.5, 0.13);
      mix(out, shatter(r, 0.8, 18, 900, 3800), 0.5, 0.02);
      return drive(out, 1.5);
    },
  },
  /** Thorns of ice break out of the ground. */
  thornBurst: {
    variants: 3,
    gain: 0.8,
    echo: 0.35,
    make: (r) => {
      const out = silence(0.75);
      mix(out, thud(0.4, 180, 58, 0.3), 1.5);
      mix(out, shatter(r, 0.6, 26, 700, 3000), 0.8);
      for (let i = 0; i < 5; i++)
        mix(
          out,
          pluck(
            tone(0.12, (t) => 300 + i * 90 + t * 3400),
            0.001,
            0.09,
          ),
          0.35,
          i * 0.018,
        );
      mix(out, rubble(r, 0.6, 14, 900, 3600), 0.5, 0.06);
      return drive(out, 1.5);
    },
  },
  hailThrow: {
    variants: 2,
    gain: 0.85,
    echo: 0.4,
    make: (r) => {
      const out = silence(0.8);
      mix(out, whoosh(r, 0.4, 400, 3000, 0.3, 0.8), 1.7);
      for (let i = 0; i < 9; i++)
        mix(
          out,
          pluck(ring(0.3, 1700 + r() * 1900, GLASS, 0.2, r, 0.55), 0.0006, 0.2),
          0.45,
          0.04 + i * 0.021,
        );
      return out;
    },
  },
  /** As long as the line of cold burns: a choir and a storm in one narrow tube. */
  coldBeam: {
    variants: 1,
    gain: 1,
    echo: 0.6,
    make: (r) => {
      const long = 3.5;
      const out = silence(long);
      const envelope = (s: Signal): Signal => pluck(s, 0.05, 0.5, long - 0.7);
      mix(out, envelope(air(r, long, (u) => 1500 + Math.sin(u * 40) * 320, 1.1)), 1.1);
      mix(out, envelope(filter(whiteNoise(long, r), 'high', 5600, 0.9)), 0.35);
      for (const [i, f] of [146.8, 220, 293.7, 587.3].entries())
        mix(
          out,
          envelope(voice(r, long, (t) => f * (1 + Math.sin(t * (5 + i)) * 0.006), 720, 1500, 0.003)),
          0.42 - i * 0.06,
        );
      mix(out, envelope(tone(long, (t) => 55 + Math.sin(t * 21) * 1.5)), 0.8);
      mix(out, thud(0.6, 200, 46, 0.5), 1.6);
      for (let i = 0; i < 26; i++)
        mix(
          out,
          pluck(ring(0.16, 1800 + r() * 3000, GLASS, 0.1, r, 0.5), 0.0006, 0.1),
          0.3,
          0.1 + i * 0.12 + r() * 0.06,
        );
      return drive(out, 1.4);
    },
  },
  galeBlows: {
    variants: 1,
    gain: 0.85,
    echo: 0.4,
    make: (r) => {
      const out = silence(4.4);
      const wander = (t: number): number =>
        620 + Math.sin(t * 2.1) * 260 + Math.sin(t * 5.3) * 140 + (r() - 0.5) * 8;
      mix(out, swell(filter(whiteNoise(4.3, r), 'band', wander, 2.2), 0.25, 0.9), 2.2);
      mix(
        out,
        swell(
          filter(whiteNoise(4.3, r), 'band', (t) => wander(t) * 2.6, 5),
          0.3,
          1.1,
        ),
        0.9,
      );
      mix(out, swell(filter(whiteNoise(4.3, r), 'low', 240, 1), 0.2, 0.9), 1.2);
      return out;
    },
  },
  skateAway: {
    variants: 3,
    gain: 0.6,
    echo: 0.25,
    make: (r) => {
      const out = silence(0.5);
      mix(out, scrape(r, 0.44, 3400, 1500, 0.2), 1.2);
      mix(out, whoosh(r, 0.4, 300, 1400, 0.3, 0.8), 0.9);
      return out;
    },
  },
  wardenJump: {
    variants: 2,
    gain: 0.85,
    echo: 0.4,
    make: (r) => {
      const out = silence(0.7);
      mix(out, thud(0.3, 140, 56, 0.24), 1.4);
      mix(out, shatter(r, 0.4, 10, 1000, 3000), 0.5);
      mix(out, whoosh(r, 0.62, 260, 1900, 0.4, 0.9), 1.6, 0.03);
      mix(
        out,
        maid(r, 0.4, (t) => 560 - t * 260, 0.2),
        0.9,
      );
      return out;
    },
  },
  wardenDance: {
    variants: 1,
    gain: 0.95,
    echo: 0.4,
    make: (r) => {
      const out = silence(2.2);
      for (let i = 0; i < 5; i++) {
        mix(out, whoosh(r, 0.46, 260, 2500, 0.45, 0.9), 1.9, i * 0.4);
        mix(out, scrape(r, 0.34, 1600, 3200, 0.5), 0.5, i * 0.4 + 0.06);
      }
      mix(
        out,
        maid(r, 1.9, (t) => 311 + Math.sin(t * 15.7) * 46, 0.3, 1.1),
        0.8,
      );
      return drive(out, 1.4);
    },
  },
  wardenVow: {
    variants: 1,
    gain: 1,
    echo: 0.75,
    make: (r) => {
      // One long note over the whole lake, and the ice breaks under it
      const out = silence(2.8);
      const pitch = (t: number): number => 294 + 190 * Math.exp(-t * 2.6) + Math.sin(t * 38) * 7 - t * 16;
      mix(out, maid(r, 2.5, pitch, 0.14, 1.2), 1.5);
      mix(
        out,
        maid(r, 2.4, (t) => pitch(t) * 1.498, 0.18, 1.3),
        0.7,
      );
      mix(out, thud(1.4, 90, 32, 1.2), 1.6);
      for (let i = 0; i < 7; i++)
        mix(out, strain(0.7, 3200 - i * 260, 100 + i * 14, 9), 0.4, 0.03 + i * 0.09);
      mix(out, shatter(r, 1.4, 34, 700, 3600), 0.6, 0.02);
      return drive(out, 1.8);
    },
  },
  /** The storm takes the snow from the lake. */
  stormStrips: {
    variants: 1,
    gain: 0.9,
    echo: 0.5,
    make: (r) => {
      const out = silence(2.6);
      mix(
        out,
        swell(
          air(r, 2.5, (u) => 380 + Math.sin(u * 3.1) * 1300, 1.1),
          0.35,
          1.3,
        ),
        2.2,
      );
      mix(out, rubble(r, 2.2, 60, 1500, 5200), 0.4, 0.1);
      mix(out, swell(tone(2.4, 49), 0.3, 1.3), 0.8);
      return out;
    },
  },
  shieldShatters: {
    variants: 1,
    gain: 1,
    echo: 0.6,
    make: (r) => {
      // Iron bursts, and all the ice that held it together
      const out = silence(2);
      mix(out, thud(0.7, 170, 40, 0.6), 2);
      mix(out, pluck(ring(1.8, 196, STEEL, 1.5, r, 0.75), 0.001, 1.5), 1.1);
      mix(out, shatter(r, 1.5, 70, 700, 4600), 1);
      mix(out, click(r, 900, 0.08), 1.4);
      mix(out, rubble(r, 1.5, 30, 600, 3000), 0.6, 0.1);
      return drive(out, 1.8);
    },
  },
  pillarCracks: {
    variants: 2,
    gain: 0.85,
    echo: 0.5,
    make: (r) => {
      const out = silence(1);
      mix(out, strain(0.9, 3000, 150, 8), 0.8);
      mix(out, strain(0.6, 1900, 220, 12), 0.5, 0.1);
      mix(out, shatter(r, 0.7, 16, 900, 3000), 0.6, 0.02);
      mix(out, click(r, 1200, 0.05), 1);
      return out;
    },
  },
  icePillarBreaks: {
    variants: 1,
    gain: 1,
    echo: 0.7,
    make: (r) => {
      const out = silence(2.3);
      mix(out, click(r, 800, 0.08), 1.5);
      mix(out, strain(1, 3600, 90, 7), 1);
      mix(out, thud(1, 120, 34, 0.9), 2.1, 0.12);
      mix(out, shatter(r, 1.9, 90, 500, 3800), 1.1, 0.04);
      mix(out, rubble(r, 1.8, 60, 300, 2600), 1, 0.12);
      return drive(out, 1.8);
    },
  },
  wardenDazed: {
    variants: 1,
    gain: 0.85,
    echo: 0.5,
    make: (r) => {
      const out = silence(1.5);
      mix(
        out,
        maid(r, 0.9, (t) => 392 - t * 230 + Math.sin(t * 15) * 12, 0.15),
        1.3,
      );
      mix(out, pluck(ring(1.4, 311, GLASS, 1.2, r, 0.75), 0.001, 1.2), 0.9);
      mix(out, shatter(r, 0.6, 10, 900, 2800), 0.4);
      return out;
    },
  },
  wardenStart: {
    variants: 1,
    gain: 1,
    echo: 0.75,
    make: (r) => {
      // Ice falls from somebody who has not moved for a hundred years. She raises her head.
      const out = silence(3.2);
      for (const [at, f] of [
        [0, 1800],
        [0.34, 2600],
        [0.5, 1400],
        [0.86, 3000],
      ])
        mix(out, strain(0.7, f, 120, 10), 0.6, at);
      mix(out, shatter(r, 1.6, 40, 800, 3600), 0.8, 0.5);
      mix(
        out,
        maid(r, 1.7, (t) => 147 + t * 44, 0.75, 1.3),
        1.2,
        1.1,
      );
      mix(out, thud(0.8, 110, 40, 0.7), 1.5, 2.1);
      mix(out, pluck(ring(1.1, 233, STEEL, 0.9, r, 0.7), 0.001, 0.9), 0.6, 2.1);
      mix(out, swell(tone(2.8, 49), 0.7, 1.4), 0.5, 0.2);
      return drive(out, 1.4);
    },
  },
  wardenFalls: {
    variants: 1,
    gain: 1,
    echo: 0.85,
    make: (r) => {
      // No scream. She lets go, and the lake sings for her.
      const out = silence(5.6);
      mix(
        out,
        maid(r, 2.4, (t) => 330 - t * 62, 0.15, 1.2),
        1.1,
      );
      mix(out, thud(0.8, 110, 40, 0.7), 1.5, 1.5);
      mix(out, pluck(ring(1.8, 262, STEEL, 1.6, r, 0.6), 0.001, 1.6), 0.6, 1.5);
      mix(out, shatter(r, 2.4, 60, 700, 4200), 0.7, 1.4);
      mix(out, chime(r, [146.8, 220, 293.7, 349.2, 440], 0.34, 2.4, GLASS), 0.8, 1.6);
      mix(
        out,
        swell(
          air(r, 3.6, (u) => 1900 - u * 1300, 1.8),
          0.3,
          1.4,
        ),
        0.7,
        1.6,
      );
      return out;
    },
  },
} satisfies Record<string, SoundDef>;
