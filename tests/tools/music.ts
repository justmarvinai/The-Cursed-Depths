/**
 * Plays a piece of music without speakers, much faster than real time, and measures it.
 *
 * node tests/tools/music.ts out-folder title:40 mine:32 mine-combat:24 foreman-3:32 frost:40 lava-switch:40 warden-all:60 colossus-all:60 jungle:40 ancient-all:60 tomb:60 unquiet-all:60 seals-all:60 dawn:60
 *
 * Needs the dev server on port 5199. Writes a WAV file and a picture of all tones for each piece.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const [folder = '.', ...jobs] = process.argv.slice(2);
mkdirSync(folder, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage();
// An empty page of the dev server, so the game itself does not start.
await page.route('**/silence', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html>' }));
await page.goto('http://localhost:5199/silence');

const results = await Promise.all(
  jobs.map((job) =>
    page.evaluate(async (text) => {
      const load = (path: string): Promise<Record<string, never>> => import(/* @vite-ignore */ path);
      const [name, length] = text.split(':');
      const [track, part = ''] = name.split('-');
      const seconds = Number(length ?? 30);
      const RATE = 44100;
      const { Music } = (await load('/src/audio/music/player.ts')) as never;
      const { allNotes, noteKey } = (await load('/src/audio/music/notes.ts')) as never;
      const { makeNote, makeHall } = (await load('/src/audio/music/instruments.ts')) as never;
      const { Mixer } = (await load('/src/audio/mixer.ts')) as never;
      const c = new OfflineAudioContext(2, seconds * RATE, RATE);
      const buffer = (...sides: Float32Array[]): AudioBuffer => {
        const b = c.createBuffer(sides.length, sides[0].length, RATE);
        sides.forEach((s, i) => {
          b.copyToChannel(new Float32Array(s), i);
        });
        return b;
      };
      const notes = new Map<string, AudioBuffer>();
      for (const [n, pitch, v] of (allNotes as () => Iterable<[string, number, number]>)())
        notes.set(
          (noteKey as (...a: unknown[]) => string)(n, pitch, v),
          buffer((makeNote as (...a: unknown[]) => Float32Array)(n, pitch, v)),
        );
      const hall = (makeHall as (side: number) => Float32Array) ?? (() => new Float32Array(1));
      const mixer = new (
        Mixer as never as new (
          ...a: unknown[]
        ) => {
          music: GainNode;
          hall: GainNode;
          set(...a: unknown[]): void;
        }
      )(c, { hall: buffer(hall(0), hall(1)) });
      mixer.set(
        { master: 0.8, music: 0.7, effects: 1, ambience: 0.7, interface: 0.8 },
        { paused: false, dull: false, hidden: false },
        0.01,
      );
      const music = new (Music as never as new (...a: unknown[]) => { follow(cue: unknown): void })(
        c,
        mixer.music,
        mixer.hall,
        notes,
      );
      const cues = (await load('/src/audio/music/conductor.ts')) as never as Record<string, unknown> & {
        BOSS: Record<string, unknown[]>;
        SEALS: unknown[];
        LAYERS: { calm: unknown; combat: unknown }[];
      };
      const cue = (t: number): unknown => {
        const u = t / seconds;
        if (track === 'title') return part === 'village' ? cues.VILLAGE : cues.TITLE;
        const layer = ['mine', 'frost', 'lava', 'jungle', 'tomb'].indexOf(track);
        if (layer >= 0) {
          const { calm, combat } = cues.LAYERS[layer];
          return part === 'combat' || (part === 'switch' && u > 0.3 && u < 0.7) ? combat : calm;
        }
        if (track === 'dawn') return cues.DAWN;
        if (track === 'seals') return cues.SEALS[part === 'all' ? Math.floor(u * 4) : Number(part || 1) - 1];
        const boss =
          cues.BOSS[
            {
              warden: 'frostWarden',
              colossus: 'flameColossus',
              ancient: 'ancientRoot',
              unquiet: 'unquietOne',
            }[track] ?? track
          ];
        return boss[part === 'all' ? Math.floor(u * 3) : Number(part || 1) - 1];
      };
      for (let t = 0; t < seconds; t += 0.2)
        void c.suspend(t).then(() => {
          music.follow(cue(t));
          void c.resume();
        });
      const out = await c.startRendering();
      const [l, r] = [out.getChannelData(0), out.getChannelData(1)];

      // Loudness in every second, and where the energy is.
      const loud: number[] = [];
      let peak = 0;
      for (let s = 0; s < seconds; s++) {
        let e = 0;
        for (let i = s * RATE; i < (s + 1) * RATE; i++) {
          e += l[i] ** 2 + r[i] ** 2;
          peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i]));
        }
        loud.push(Math.round(10 * Math.log10(e / RATE / 2 + 1e-9)));
      }

      // The picture: time from left to right, tones from low to high, one octave every 60 pixels.
      const N = 4096;
      const w = 1400;
      const h = 540;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const g = canvas.getContext('2d') as CanvasRenderingContext2D;
      const image = g.createImageData(w, h);
      const re = new Float64Array(N);
      const im = new Float64Array(N);
      const bands = [0, 0, 0, 0, 0];
      const edges = [90, 300, 1200, 4500, 20000];
      for (let x = 0; x < w; x++) {
        const start = Math.floor((x / w) * (l.length - N));
        for (let i = 0; i < N; i++) {
          re[i] = (l[start + i] + r[start + i]) * (0.5 - 0.5 * Math.cos((i / N) * Math.PI * 2));
          im[i] = 0;
        }
        for (let i = 1, j = 0; i < N; i++) {
          let bit = N >> 1;
          for (; j & bit; bit >>= 1) j ^= bit;
          j ^= bit;
          if (i < j) [re[i], re[j]] = [re[j], re[i]];
        }
        for (let len = 2; len <= N; len <<= 1)
          for (let i = 0; i < N; i += len)
            for (let k = 0; k < len / 2; k++) {
              const a = (-2 * Math.PI * k) / len;
              const [cs, sn] = [Math.cos(a), Math.sin(a)];
              const [p, q] = [i + k, i + k + len / 2];
              const [tr, ti] = [re[q] * cs - im[q] * sn, re[q] * sn + im[q] * cs];
              re[q] = re[p] - tr;
              im[q] = im[p] - ti;
              re[p] += tr;
              im[p] += ti;
            }
        for (let k = 1; k < N / 2; k++) {
          const f = (k * RATE) / N;
          bands[edges.findIndex((e) => f < e)] += re[k] ** 2 + im[k] ** 2;
        }
        for (let y = 0; y < h; y++) {
          const f = 30 * 2 ** ((h - y) / 60);
          const k = Math.min(N / 2 - 1, Math.round((f * N) / RATE));
          const db = 10 * Math.log10(re[k] ** 2 + im[k] ** 2 + 1e-9);
          const v = Math.max(0, Math.min(1, (db + 5) / 60));
          const at = (y * w + x) * 4;
          image.data[at] = 255 * v ** 1.2;
          image.data[at + 1] = 255 * v ** 2.4;
          image.data[at + 2] = 90 * v + 165 * v ** 6;
          image.data[at + 3] = 255;
        }
      }
      g.putImageData(image, 0, 0);
      const whole = bands.reduce((a, b) => a + b, 0);
      let wav = '';
      for (let i = 0; i < l.length; i++)
        for (const s of [l[i], r[i]]) {
          const v = Math.round(Math.max(-1, Math.min(1, s)) * 32767) & 65535;
          wav += String.fromCharCode(v & 255, v >> 8);
        }
      return {
        name,
        peak: peak.toFixed(2),
        loud: loud.join(' '),
        bands: bands.map((b) => `${Math.round((b / whole) * 100)}%`).join(' '),
        picture: canvas.toDataURL('image/png').split(',')[1],
        wav: btoa(wav),
      };
    }, job),
  ),
);

for (const { name, peak, loud, bands, picture, wav } of results) {
  const data = Buffer.from(wav, 'base64');
  const head = Buffer.alloc(44);
  head.write('RIFF', 0);
  head.writeUInt32LE(36 + data.length, 4);
  head.write('WAVEfmt ', 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(2, 22);
  head.writeUInt32LE(44100, 24);
  head.writeUInt32LE(44100 * 4, 28);
  head.writeUInt16LE(4, 32);
  head.writeUInt16LE(16, 34);
  head.write('data', 36);
  head.writeUInt32LE(data.length, 40);
  writeFileSync(`${folder}/${name}.wav`, Buffer.concat([head, data]));
  writeFileSync(`${folder}/${name}.png`, Buffer.from(picture, 'base64'));
  console.log(`${name.padEnd(14)} peak ${peak}  under 90/300/1200/4500/20000 Hz: ${bands}\n  dB ${loud}`);
}
await browser.close();
