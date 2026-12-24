import { chromium } from 'playwright';

/**
 * Is a shader ever prepared while somebody plays? Each one makes the picture stutter once.
 * Visits every group, chest, keepsake and fire of the levels 1 to 9 of a layer and prints what comes too late.
 * node tests/tools/shaders.ts [layer] [levels, for example 1,2,3]
 * Needs a running server, like load.ts. The address can be given as SHOT_URL.
 */
const layer = Number(process.argv[2] ?? 1);
const levels = (process.argv[3] ?? '1,2,3,4,5,6,7,8,9').split(',').map(Number);
const base = process.env.SHOT_URL ?? 'http://localhost:5199/';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 480, height: 270 } });
page.on('console', (m) => m.text().startsWith('late ') && console.log(m.text().slice(5)));
page.on('pageerror', (e) => console.log('[page error]', e.message));
await page.goto(`${base}?manual`, { waitUntil: 'commit' });
await page.waitForFunction(() => window.__cd && window.__cd.ui.getState().screen !== 'loading', undefined, {
  timeout: 100_000,
});
await page.evaluate(
  async ([of, list]) => {
    const cd = window.__cd;
    if (!cd) throw new Error('no test access');
    const keys = (): Map<string, WebGLProgram> =>
      new Map(cd.game.view.stage.renderer.info.programs?.map((p) => [p.cacheKey, p.program as WebGLProgram]));
    for (const level of list) {
      await cd.begin(false, 7, of, level);
      const { world } = cd.game;
      const { realm } = world;
      if (!realm) throw new Error('no realm');
      world.cheats.godMode = true;
      for (let k = 0; k < 4; k++) cd.draw();
      let had = keys();
      const start = had.size;
      let late = 0;
      const { chests, keepsakes, camps } = realm.data;
      const spots = [...realm.packs.map((p) => p.spot), ...chests, ...keepsakes, ...camps];
      for (const s of spots) {
        await cd.go(s.x, s.z + 1.5);
        cd.draw();
        cd.bot(0.4);
        cd.draw();
        const now = keys();
        for (const [key, program] of now) {
          if (had.has(key)) continue;
          late++;
          const gl = cd.game.view.stage.renderer.getContext();
          const text = gl.getShaderSource(gl.getAttachedShaders(program)?.[1] ?? ({} as WebGLShader)) ?? '';
          const own = text.slice(text.lastIndexOf('#define')).split('\n');
          const lines = own.filter((l) => /uniform|varying|gl_FragColor/.test(l)).slice(0, 14);
          // Who asked for it: the first object that uses the shader, with everything it hangs on.
          const owner: string[] = [];
          const { scene, renderer } = cd.game.view.stage;
          scene.traverse((o) => {
            const { material } = o as unknown as { material?: object };
            if (owner.length || !material) return;
            const known = renderer.properties.get(material) as { programs?: Map<string, unknown> };
            if (!known.programs?.has(key)) return;
            for (let up: typeof o | null = o; up; up = up.parent)
              owner.push(
                `${up.type}:${up.name || (up as unknown as { geometry?: { type: string } }).geometry?.type || '-'}`,
              );
          });
          console.log(
            `late ${of}.${level} ${s.id}: ${owner.join(' < ')} | ${lines.join(' ').replace(/\s+/g, ' ').slice(0, 300)}`,
          );
        }
        had = now;
      }
      console.log(`late ${of}.${level} ${start} shaders, ${late} too late, ${spots.length} places`);
    }
  },
  [layer, levels] as const,
);
await browser.close();
