import { chromium } from 'playwright';
import { errandsOf } from '../../src/content/quests/deal.ts';

/**
 * Pictures of the sidequests: whoever asks, and what happens then.
 * node tests/shots/tales.ts <folder> <seed> <tale> [<tale> ...]
 * A tale may name a later moment as well: `grete` is the request, `grete+` is what follows.
 */
const [folder, seedText, ...wanted] = process.argv.slice(2);
const seed = Number(seedText);
const base = process.env.SHOT_URL ?? 'http://localhost:5199/';
const [width, height] = (process.env.SHOT_SIZE ?? '960x600').split('x').map(Number);

const where = (id: string): { layer: number; level: number } | null => {
  for (let layer = 1; layer <= 5; layer++)
    for (let level = 1; level <= 9; level++)
      if (errandsOf(seed, layer, level).some((e) => e.tale.id === id && e.part === 0))
        return { layer, level };
  return null;
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width, height } });
page.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') console.log(`[${m.type()}]`, m.text().slice(0, 600));
});
page.on('pageerror', (e) => console.log('[page error]', e.message));
await page.goto(`${base}?manual`, { waitUntil: 'commit' });
await page.waitForFunction(() => window.__cd && window.__cd.ui.getState().screen !== 'loading', undefined, {
  timeout: 100_000,
});
let last = '';
for (const name of wanted) {
  const id = name.replace('+', '');
  const at = where(id);
  if (!at) {
    console.log(id, 'does not happen in this game');
    continue;
  }
  const start = Date.now();
  const place = `${at.layer}/${at.level}`;
  const said = await page.evaluate(
    async ({ id, layer, level, seed, fresh, later }) => {
      const cd = window.__cd;
      if (!cd) return 'no test access';
      if (fresh) await cd.begin(false, seed, layer, level);
      const w = cd.game.world;
      const { realm, player: p } = w;
      const q = realm?.errands.list.find((o) => o.tale.id === id);
      if (!realm || !q) return 'not here';
      w.cheats.godMode = true;
      if (id !== 'runa' || !later) for (const pack of realm.packs) pack.restore([]);
      const stand = { fight: false };
      const beside = async (x: number, z: number): Promise<void> => {
        const to = { x: x + 1.3, z: z + 1.1 };
        w.field.resolve(to, 0.5, false, true);
        await cd.go(to.x, to.z);
        p.facing = p.pfacing = Math.atan2(x - p.x, z - p.z);
        cd.play(1.4, stand);
      };
      const { spot } = q;
      if (!later) {
        if (q.tale.kind === 'thief') {
          (q as unknown as { t: number }).t = 99;
          await cd.go(...(spot.points[0] as [number, number]));
          cd.play(14, { fight: false, until: () => (q as unknown as { state: string }).state === 'runs' });
          cd.play(0.5, stand);
          return (q as unknown as { state: string }).state;
        }
        await beside(q.soul?.x ?? spot.x, q.soul?.z ?? spot.z);
        cd.use();
        cd.play(0.7, stand);
        return '';
      }
      // To the end of the request
      const { soul } = q;
      if (soul && Math.hypot(soul.x - p.x, soul.z - p.z) > 3) await beside(soul.x, soul.z);
      for (let i = 0; i < 9 && q.record.phase === 'new'; i++) cd.use();
      const [px, pz] = spot.points[0] ?? [spot.x, spot.z];
      switch (q.tale.kind) {
        case 'pickaxe':
        case 'search':
        case 'lamps':
          await beside(px, pz);
          break;
        case 'lead':
          cd.play(0.3, stand);
          p.x += 3;
          cd.play(0.9, stand);
          break;
        default:
          cd.play(3.2, stand);
      }
      return '';
    },
    { id, ...at, seed, fresh: last !== place, later: name.endsWith('+') },
  );
  last = place;
  await page.waitForTimeout(1200);
  // Words fade in. While much is drawn this starts late, and the picture would show them half.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().activeDuration !== Number.POSITIVE_INFINITY)
        .map((a) => a.finished.catch(() => null)),
    ).then(() => null),
  );
  await page.screenshot({ path: `${folder}/${name.replace('+', '-2')}.png`, timeout: 90_000 });
  console.log(name, place, Date.now() - start, 'ms', said ?? '');
}
await browser.close();
