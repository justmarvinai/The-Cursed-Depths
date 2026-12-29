import { chromium } from 'playwright';
import { CLASSES } from '../../src/content/classes.ts';
import { COSMETIC, COSMETICS } from '../../src/content/cosmetics.ts';
import { PIECES } from '../../src/content/gear.ts';

/**
 * Is a shader ever prepared while somebody plays? Each one makes the picture stutter once.
 * Visits every group, chest, keepsake and fire of the levels 1 to 9 of a layer and prints what comes too late.
 * node tests/tools/shaders.ts [layer] [levels, for example 1,2,3] [things, task or clothes]
 * With `things` it takes every sidequest, digs, prays, rings, breaks one of everything and uses the forge instead.
 * With `task` somebody who knows the way plays the task of each level, from the first machine to the last ride.
 * With `clothes` all classes put on the gear of all stages down to this one, and everything the trader has.
 * Needs a running server, like load.ts. The address can be given as SHOT_URL.
 */
const layer = Number(process.argv[2] ?? 1);
const levels = (process.argv[3] ?? '1,2,3,4,5,6,7,8,9').split(',').map(Number);
const mode = process.argv[4] ?? '';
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
  async ([of, list, what, wardrobe]) => {
    const only = what === 'things';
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
      type Stop = { id: string; x: number; z: number; act?: () => void };
      const spots: Stop[] = [...realm.packs.map((p) => p.spot), ...chests, ...keepsakes, ...camps];
      if (only) {
        const p = world.player;
        p.pick = true;
        p.gold = p.shards = 9999;
        const close = (x: number, z: number, room: number): boolean =>
          Math.hypot(x - p.x, z - p.z) < room + 2.5;
        const again = (): void => {
          for (let k = 0; k < 6; k++) {
            cd.use();
            cd.bot(0.4, { fight: false });
            cd.draw();
          }
          cd.game.resume();
        };
        const seen = new Set<string>();
        const kinds = realm.brittle.list.filter((b) => !seen.has(b.place.kind) && seen.add(b.place.kind));
        const { quests, ores, forges } = realm.data;
        const [den] = realm.bosses;
        if (den) {
          await cd.go(den.spot.x, den.spot.z + 5);
          world.cheats.oneHitKills = true;
          cd.bot(240, { until: () => den.phase === 'won' });
          cd.bot(8, { fight: false });
        }
        spots.length = 0;
        spots.push(
          { ...world.player, id: 'copies', act: () => p.orbit.start(world, p, p.weapon.heavy, 3) },
          ...kinds.map((b) => ({
            ...{ x: b.place.x, z: b.place.z, id: `break ${b.place.kind}` },
            act: () => realm.brittle.blast(world, b.place.x, b.place.z, 1),
          })),
          ...ores.map((o) => ({ ...o, act: again })),
          // Pushed once, each of them rolls and breaks.
          ...world.carts.list.map((c) => ({ x: c.x, z: c.z, id: c.id, act: again })),
          ...realm.wonders.list.map(({ spot }) => ({
            ...{ ...spot, id: `${spot.kind} ${spot.id}` },
            act: () => (spot.kind === 'gong' ? realm.wonders.strike(world, close, new Set()) : again()),
          })),
          ...realm.marvels.list.map(({ spot }) => ({
            ...{
              x: spot.x,
              z: spot.z + (spot.r > 2 ? 1 - spot.r : 0.3),
              id: `${spot.kind} ${spot.bud ?? ''}`,
            },
            act: () => {
              if (spot.kind === 'gas' || spot.kind === 'ice') realm.marvels.strike(world, spot.x, spot.z);
              // Somebody for the thorns to shoot at
              if (spot.kind === 'bud') world.spawn('miner', spot.x + 3, spot.z);
              again();
              world.dismiss(() => true);
            },
          })),
          ...realm.chimes.list.slice(0, 3).map((c) => ({
            ...{ x: c.x, z: c.z, id: 'chime' },
            act: () => realm.chimes.strike(world, close, new Set()),
          })),
          ...realm.hollows.map((h) => ({
            x: h.spot.x,
            z: h.spot.z,
            id: 'hollow',
            act: () => h.hurt(world, 9),
          })),
          ...quests.flatMap((q) => [
            { x: q.x, z: q.z, id: `${q.tale} asks`, act: again },
            ...q.points.map(([x, z]) => ({ x, z, id: `${q.tale} place`, act: again })),
            { x: q.x, z: q.z, id: `${q.tale} ends`, act: again },
          ]),
          ...forges.map((f) => ({ ...f, id: 'forge', act: again })),
        );
      }
      const check = (id: string): void => {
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
            `late ${of}.${level} ${id}: ${owner.join(' < ')} | ${lines.join(' ').replace(/\s+/g, ' ').slice(0, 300)}`,
          );
        }
        had = now;
      };
      if (what === 'task') {
        // The guide never fights.
        for (const p of realm.packs) p.restore([]);
        world.dismiss(() => true);
        spots.length = 0;
        const done = () => realm.goals.tasks.every((t) => t.done >= t.of);
        let steps = 0;
        // One long walk: every pause would make the guide begin their jump anew.
        cd.bot(500, {
          guide: true,
          until: () => {
            if (++steps % 36 === 0) {
              // Nests open on the way.
              world.dismiss(() => true);
              cd.draw();
              check(`${Math.round(steps / 60)} s`);
            }
            return done();
          },
        });
        console.log(`late ${of}.${level} the task is ${done() ? 'done' : 'NOT done'}`);
      }
      if (what === 'clothes') {
        spots.length = 0;
        const { kit } = world.player;
        const shown = (id: string): void => {
          kit.version++;
          world.player.refresh();
          for (let k = 0; k < 3; k++) {
            cd.bot(0.1, { fight: false });
            cd.draw();
          }
          check(id);
        };
        for (let tier = 1; tier <= wardrobe.tiers; tier++)
          for (const hero of wardrobe.classes) {
            kit.hero = hero;
            for (const piece of wardrobe.pieces) kit.gear[piece] = { tier, rank: 5 };
            for (const helmet of [true, false]) {
              kit.look = { ...kit.look, helmet };
              shown(`${hero} ${tier}`);
            }
          }
        for (const [id, slot] of wardrobe.costumes) {
          kit.wears[slot] = id;
          shown(id);
        }
      }
      for (const s of spots) {
        await cd.go(s.x, s.z + (only ? 1 : 1.5));
        cd.draw();
        s.act?.();
        cd.bot(0.4, { fight: !only });
        cd.draw();
        check(s.id);
      }
      console.log(`late ${of}.${level} ${start} shaders, ${late} too late, ${spots.length} places`);
    }
  },
  [
    layer,
    levels,
    mode,
    {
      classes: CLASSES,
      pieces: PIECES,
      tiers: Math.min(5, layer),
      costumes: COSMETICS.map((id) => [id, COSMETIC[id].slot] as const),
    },
  ] as const,
);
await browser.close();
