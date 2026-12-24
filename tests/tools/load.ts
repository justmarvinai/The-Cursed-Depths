import { chromium } from 'playwright';

/**
 * How much the graphics card has to draw: node tests/tools/load.ts [size] [level] [layer]
 * Triangles do not depend on the size of the picture, only on its shape, so a small one saves time.
 * Visits three places in every level of a layer while a bot fights, and prints the highest and the average load.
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
      const { info } = cd.game.view.stage.renderer;
      for (let level = 1; level <= (layer > 5 ? 1 : 10); level++) {
        if (only ? level !== only || odd : level % 2 !== odd) continue;
        await cd.begin(false, 7, layer, level);
        const { world } = cd.game;
        const { realm } = world;
        if (!realm) throw new Error('no realm');
        world.cheats.godMode = true;
        // The heart of the level and two groups in other places.
        const { x, z } = world.player;
        const spots = [0, 0.4, 0.8].map(
          (share) => realm.packs[Math.floor(realm.packs.length * share)]?.spot ?? { id: 'hall', x, z },
        );
        for (const spot of spots) {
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
          console.log(
            `load ${`${layer}.${level} ${spot.id}`.padEnd(26)} ${(sum / 1e6).toFixed(2)} M average  ${(most / 1e6).toFixed(2)} M most  ` +
              `${calls} calls  ${world.enemies.length} enemies  ${info.memory.geometries} meshes  +${(info.programs?.length ?? 0) - shaders} shaders`,
          );
        }
      }
      if (odd || only || layer > 1) return;
      await cd.village();
      for (let k = 0; k < 6; k++) cd.draw();
      const { triangles, calls } = info.render;
      console.log(`load ashfold        ${(triangles / 1e6).toFixed(2)} M  ${calls} calls`);
    },
    [part, Number(process.argv[3] || 0), Number(process.argv[4] ?? 1)] as const,
  );
  await page.close();
}
await Promise.all([measure(0), measure(1)]);
await browser.close();
