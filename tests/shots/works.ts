import { chromium } from 'playwright';

/**
 * Pictures of the machines of a level, needs the dev server on 5199.
 * node tests/shots/works.ts <folder/name> <layer> <level> <seed> <size> <what> [<what> ...]
 * `what` is a kind of machine (`lever`), or its number (`lever:2`), or a place (`@12,-4`). Then `+dx,dz` for the hero
 * beside it, `~2.5` for seconds that pass before the picture, and `*` presses the key for using it.
 * `>1.5` plays on from there with a bot, for so many seconds. That is how a ride is photographed.
 * `g1.5` does the same with the bot that knows the way through the level.
 * `#2.9` goes on in another level: layer 2, level 9. `list` prints what the level has.
 */
const [out, layer, level, seed, size, ...jobs] = process.argv.slice(2);
const [width, height] = size.split('x').map(Number);
const base = process.env.SHOT_URL ?? 'http://localhost:5199/';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width, height } });
page.on('console', (m) => {
  const text = m.text();
  if ((m.type() === 'error' || m.type() === 'warning') && !text.includes('GL Driver'))
    console.log(`[${m.type()}]`, text.slice(0, 900));
});
page.on('pageerror', (e) => console.log('[page error]', e.message, e.stack?.split('\n')[1]));
await page.goto(`${base}?manual`, { waitUntil: 'commit' });
await page.waitForFunction(() => window.__cd && window.__cd.ui.getState().screen !== 'loading', undefined, {
  timeout: 100_000,
});
const ask = <T>(code: string): Promise<T> =>
  page.evaluate(
    (c) => new Function('cd', `return (async () => { ${c} })()`)(window.__cd),
    code,
  ) as Promise<T>;
type Found = { kind: string; id: string; x: number; z: number }[];
const enter = async (depth: string): Promise<Found> => {
  // Nobody wants to see a fallen hero in every second picture.
  await ask(
    `await cd.begin(false, ${seed}, ${depth.replace('.', ', ')}); cd.game.world.cheats.godMode = true;`,
  );
  return ask<Found>(
    'return cd.game.world.works.parts.map((p) => ({ kind: p.spot.kind, id: p.id, x: p.x, z: p.z }))',
  );
};
let parts = await enter(`${layer}.${level}`);
for (const [n, job] of jobs.entries()) {
  if (job.startsWith('#')) {
    parts = await enter(job.slice(1));
    continue;
  }
  if (job === 'list') {
    for (const p of parts) console.log(p.kind, p.id, p.x.toFixed(1), p.z.toFixed(1));
    continue;
  }
  const t = Date.now();
  if (/^[>g][\d.]+$/.test(job)) {
    const info = await ask(`
      cd.bot(${Number(job.slice(1))}, { guide: ${job.startsWith('g')} }); cd.game.view.stage.jump(); cd.draw(); cd.bot(0.1); cd.draw();
      for (let i = 0; i < 25 && cd.game.view.stage.world.missing?.length !== 0; i++) { await new Promise((d) => setTimeout(d, 120)); cd.draw(); }
      await new Promise((d) => setTimeout(d, 150)); cd.draw();
      const { player: p, works } = cd.game.world; const r = works.ride;
      return [p.state, p.x.toFixed(1), p.z.toFixed(1), Math.round(p.health), r ? "leg " + r.leg + " at " + r.s.toFixed(0) : ''].join(' ');`);
    await page.waitForTimeout(150);
    await page.screenshot({ path: `${out}-${n}-on.png`, timeout: 90_000 });
    console.log(`${out}-${n}-on.png`, Date.now() - t, 'ms', info);
    continue;
  }
  const what = job.match(/^[^+~*]+/)?.[0] ?? '';
  const [kind, nth = '0'] = what.split(':');
  const spot = what.startsWith('@')
    ? { x: Number(what.slice(1).split(',')[0]), z: Number(what.split(',')[1]) }
    : parts.filter((p) => p.kind === kind)[Number(nth)];
  if (!spot) {
    console.log('there is no', what);
    continue;
  }
  const [dx, dz] = (job.match(/\+(-?[\d.]+,-?[\d.]+)/)?.[1] ?? '0,2.2').split(',').map(Number);
  const wait = Number(job.match(/~([\d.]+)/)?.[1] ?? 0.4);
  const info = await ask(`
    const { game } = cd; const w = game.world;
    w.enemies.length = 0;
    await cd.go(${spot.x + dx}, ${spot.z + dz});
    w.player.health = w.player.maxHealth;
    ${job.includes('*') ? 'cd.bot(0.1, { fight: false }); cd.use(); cd.bot(0.1, { fight: false });' : ''}
    cd.play(${wait}, { fight: false });
    for (let i = 0; i < 12 && game.view.stage.world.missing?.length !== 0; i++) { await new Promise((d) => setTimeout(d, 120)); cd.draw(); }
    await new Promise((d) => setTimeout(d, 200)); cd.draw();
    const p = w.player; return [p.state, p.x.toFixed(1), p.z.toFixed(1), Math.round(p.health)].join(' ');`);
  await page.waitForTimeout(200);
  const file = `${out}-${n}-${what.replace(/[^\w-]/g, '_')}.png`;
  await page.screenshot({ path: file, timeout: 90_000 });
  console.log(file, Date.now() - t, 'ms', info);
}
await browser.close();
