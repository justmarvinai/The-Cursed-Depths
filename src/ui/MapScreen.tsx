import { useEffect, useRef } from 'react';
import type { Game } from '../app/game.ts';
import { levelName } from '../app/story.ts';
import { TEXT } from '../content/text/en.ts';
import { TASK_TEXT } from '../content/text/works.ts';
import type { PartKind } from '../content/works/types.ts';
import type { Realm } from '../sim/realm/realm.ts';
import type { World } from '../sim/world.ts';
import { lampOf, type MapMark, type MapPainter } from './mapPainter.ts';
import { Panel } from './Ornaments.tsx';
import shared from './ornaments.module.css';
import { useUi } from './store.ts';
import ui from './ui.module.css';
import css from './world.module.css';

const LEGEND: readonly MapMark[] = [
  'camp',
  'coldCamp',
  'trader',
  'forge',
  'chest',
  'keepsake',
  'gate',
  'crack',
  'strong',
  'candle',
  'flame',
  'boss',
  'door',
  'back',
  'exit',
  'soul',
  'errand',
  'ore',
  'cart',
  'shrine',
  'well',
  'gas',
  'bud',
  'ice',
  'basin',
  'mirror',
  'lever',
  'works',
  'buried',
  'relic',
  'riddle',
  'horn',
];

function Sign({ kind, painter }: { kind: MapMark; painter: MapPainter }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, 48, 48);
    painter.sign(ctx, kind, 24, 24, 16, 'dark');
  }, [kind, painter]);
  return <canvas ref={ref} width={48} height={48} />;
}

/** Signs that mean nothing in this level only take up room. */
function isHere(kind: MapMark, { data }: Realm, { gloom, carts, works }: World): boolean {
  const has = (...kinds: readonly PartKind[]): boolean =>
    works.parts.some((p) => kinds.includes(p.spot.kind));
  switch (kind) {
    case 'lever':
      return has('lever');
    case 'works':
      return has('valve', 'box');
    case 'buried':
      return has('captive');
    case 'relic':
      return has('relic');
    case 'riddle':
      return has('order', 'latch');
    case 'horn':
      return works.siege !== null;
    case 'boss':
      return data.bosses.length > 0;
    case 'gate':
      return data.gates.length > 0;
    case 'candle':
    case 'flame':
      return gloom.halls.length > 0 || has('brazier');
    case 'cart':
      return carts.list.some((c) => !c.stuck);
    case 'exit':
      return data.exit !== null;
    case 'door':
    case 'back':
      return data[kind] !== null;
    case 'trader':
      return data.traders.length > 0;
    case 'forge':
      return data.forges.length > 0;
    case 'strong':
    case 'keepsake':
      return data.door !== null;
    case 'crack':
      return data.cracks.length > 0;
    case 'soul':
    case 'errand':
      return data.quests.length > 0;
    case 'ore':
      return data.ores.length > 0;
    case 'shrine':
      return has('altar') || data.wonders.some((w) => w.kind === kind);
    case 'well':
      return data.wonders.some((w) => w.kind === kind);
    case 'gas':
    case 'bud':
    case 'ice':
    case 'basin':
    case 'mirror':
      return data.marvels.some((m) => m.kind === kind);
    default:
      return true;
  }
}

/** The whole level on one sheet of paper. The game stands still behind it. */
export function MapScreen({ game }: { game: Game }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const key = useUi((s) => s.settings.keys.map);
  const { realm, player } = game.world;
  const { painter } = game;
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !realm) return;
    const draw = (): void => {
      const ratio = Math.min(2, window.devicePixelRatio);
      canvas.width = Math.round(canvas.clientWidth * ratio);
      canvas.height = Math.round(canvas.clientHeight * ratio);
      // Levels are wide or tall. Each one lies in the middle of the sheet, as big as it fits.
      const k = Math.min(canvas.width / painter.width, canvas.height / painter.height);
      const [w, h] = [painter.width * k, painter.height * k];
      const [dx, dy] = [(canvas.width - w) / 2, (canvas.height - h) / 2];
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(painter.paper, 0, 0, canvas.width, canvas.height);
      ctx.drawImage(painter.view(realm, 'paper'), dx, dy, w, h);
      const size = canvas.width * 0.0095;
      for (const m of painter.marks(game.world, lampOf(player))) {
        const [x, y] = painter.at(m.x, m.z);
        painter.sign(ctx, m.kind, dx + x * k, dy + y * k, size, 'paper');
      }
      const [x, y] = painter.at(player.x, player.z);
      painter.arrow(ctx, dx + x * k, dy + y * k, player.facing, size * 1.25, 'paper');
    };
    draw();
    window.addEventListener('resize', draw);
    return () => window.removeEventListener('resize', draw);
  }, [painter, realm, player, game.world]);
  if (!realm) return null;
  const { goals } = realm;
  const count = (list: readonly { done: boolean }[]): number => list.filter((t) => t.done).length;
  return (
    <div className={`${ui.screen} ${ui.dusk}`}>
      <Panel title={TEXT.layers[game.world.layer] ?? ''} className={css.map}>
        <div className={css.sheet}>
          <h3>
            {[levelName(realm.layer, realm.level), TEXT.places[realm.place.id]].filter(Boolean).join(' · ')}
          </h3>
          <canvas ref={ref} role="img" aria-label={TEXT.map.title} />
        </div>
        <aside>
          <ul>
            {LEGEND.filter((kind) => isHere(kind, realm, game.world)).map((kind) => (
              <li key={kind}>
                <Sign kind={kind} painter={painter} />
                {TEXT.map[kind]}
              </li>
            ))}
          </ul>
          <p>
            {realm.door && (
              <>
                {goals.tasks.map(({ id, text, done, of }) => (
                  <span key={id}>
                    {TASK_TEXT[text].line} {of > 1 ? `${done} / ${of}` : done > 0 ? '✓' : ''}
                    <br />
                  </span>
                ))}
                {TEXT.map.strongOnes(goals.beaten, goals.foes)}
                <br />
                {TEXT.map.keepsakes(count(realm.keepsakes), realm.keepsakes.length)}
                <br />
              </>
            )}
            {TEXT.map.chests(count(realm.chests), realm.chests.length)}
          </p>
          <button type="button" className={ui.button} onClick={() => game.toggleMap()}>
            {TEXT.map.keep} <kbd className={shared.key}>{TEXT.keyName(key)}</kbd>
          </button>
          <button type="button" className={ui.button} onClick={() => game.resume()}>
            {TEXT.close} <kbd className={shared.key}>{TEXT.keyName('Escape')}</kbd>
          </button>
        </aside>
      </Panel>
    </div>
  );
}
