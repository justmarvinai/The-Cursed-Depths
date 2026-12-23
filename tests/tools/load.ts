import { chromium } from 'playwright';

/**
 * How much the graphics card has to draw: node tests/tools/load.ts [size] [place] [layer]
 * Triangles do not depend on the size of the picture, only on its shape, so a small one saves time.
 * Visits every place of the open world while a bot fights, and prints the highest and the average load.
 * Needs a running dev server on port 5199. Two browsers share the work.
 */
const [width, height] = (process.argv[2] || '480x270').split('x').map(Number);
const base = process.env.SHOT_URL ?? 'http://localhost:5199/';
const browser = await chromium.launch();

async function measure(part: number): Promise<void> {
  const page = await browser.newPage({ viewport: { width, height } });
  page.on('console', (m) => m.text().startsWith('load ') && console.log(m.text().slice(5)));
  await page.goto(`${base}?manual`, { waitUntil: 'commit' });
  await page.waitForFunction(() => window.__cd && window.__cd.ui.getState().screen !== 'loading', undefined, {
    timeout: 100_000,
  });
  await page.evaluate(
    async ([odd, only, layer]) => {
      const cd = window.__cd;
      if (!cd) throw new Error('no test access');
      await cd.begin(false, 7, layer);
      const { world } = cd.game;
      const { realm } = world;
      if (!realm) throw new Error('no realm');
      world.cheats.godMode = true;
      const { info } = cd.game.view.stage.renderer;
      for (const [i, p] of realm.data.places.entries()) {
        if (only ? p.id !== only || odd : i % 2 !== odd) continue;
        const packs = realm.packs.filter(
          ({ spot: s }) => s.x > p.area[0] && s.x < p.area[2] && s.z > p.area[1] && s.z < p.area[3],
        );
        const spot = packs[0]?.spot ?? { x: (p.area[0] + p.area[2]) / 2, z: (p.area[1] + p.area[3]) / 2 };
        await cd.go(spot.x, spot.z + 2);
        // Right after a jump all shadows are drawn at once. That is not what a player walks through.
        for (let k = 0; k < 6; k++) cd.draw();
        let most = 0;
        let sum = 0;
        let calls = 0;
        const shaders = info.programs?.length ?? 0;
        for (let k = 0; k < 4; k++) {
          cd.bot(0.7);
          cd.draw();
          most = Math.max(most, info.render.triangles);
          calls = Math.max(calls, info.render.calls);
          sum += info.render.triangles / 4;
        }
        const near = world.enemies.length;
        console.log(
          `load ${p.id.padEnd(14)} ${(sum / 1e6).toFixed(2)} M average  ${(most / 1e6).toFixed(2)} M most  ` +
            `${calls} calls  ${near} enemies  ${info.memory.geometries} meshes  +${(info.programs?.length ?? 0) - shaders} shaders`,
        );
      }
      if (odd || only || layer > 1) return;
      await cd.village();
      for (let k = 0; k < 6; k++) cd.draw();
      const { triangles, calls } = info.render;
      console.log(`load ashfold        ${(triangles / 1e6).toFixed(2)} M  ${calls} calls`);
    },
    [part, process.argv[3] ?? '', Number(process.argv[4] ?? 1)] as const,
  );
  await page.close();
}
await Promise.all([measure(0), measure(1)]);
await browser.close();
