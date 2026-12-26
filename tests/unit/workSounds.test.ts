import { describe, expect, it } from 'vitest';
import { finish } from '../../src/audio/dsp.ts';
import { MOOD_SOUNDS } from '../../src/audio/moodSounds.ts';
import { RIDE_SOUNDS } from '../../src/audio/rideSounds.ts';
import { WORK_SOUNDS } from '../../src/audio/workSounds.ts';
import { Rng } from '../../src/shared/rng.ts';

describe('the sounds of machines and rides', () => {
  it.each(Object.entries({ ...WORK_SOUNDS, ...RIDE_SOUNDS, ...MOOD_SOUNDS }))(
    '%s can be heard and has no holes',
    (_, def) => {
      const rng = new Rng(3, 1);
      const signal = finish(def.make(() => rng.range(0, 1)));
      let loud = 0;
      let energy = 0;
      for (const v of signal) {
        if (!Number.isFinite(v)) throw new Error('It has a hole');
        loud = Math.max(loud, Math.abs(v));
        energy += v * v;
      }
      expect(loud).toBeGreaterThan(0.5);
      expect(loud).toBeLessThanOrEqual(0.91);
      // Not only one short click in a long silence
      expect(Math.sqrt(energy / signal.length)).toBeGreaterThan(0.01);
    },
  );
});
