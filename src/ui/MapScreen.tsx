import { useEffect, useRef } from 'react';
import type { Game } from '../app/game.ts';
import { TEXT } from '../content/text/en.ts';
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
  'chest',
  'keepsake',
  'gate',
  'crack',
  'seal',
  'boss',
  'champion',
  'exit',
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

/** The whole mine on one sheet of paper. The game stands still behind it. */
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
      const k = canvas.width / painter.width;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(painter.paper, 0, 0, canvas.width, canvas.height);
      ctx.drawImage(painter.view(realm, 'paper'), 0, 0, canvas.width, canvas.height);
      const size = canvas.width * 0.0095;
      for (const m of painter.marks(realm, lampOf(player))) {
        const [x, y] = painter.at(m.x, m.z);
        painter.sign(ctx, m.kind, x * k, y * k, size, 'paper');
      }
      const [x, y] = painter.at(player.x, player.z);
      painter.arrow(ctx, x * k, y * k, player.facing, size * 1.25, 'paper');
    };
    draw();
    window.addEventListener('resize', draw);
    return () => window.removeEventListener('resize', draw);
  }, [painter, realm, player]);
  if (!realm) return null;
  const [x0, z0, x1, z1] = game.mine.map.bounds;
  const champions = realm.packs.filter((p) => p.spot.champion).length;
  const count = (list: readonly { done: boolean }[]): number => list.filter((t) => t.done).length;
  return (
    <div className={`${ui.screen} ${ui.dusk}`}>
      <Panel title={TEXT.layers[game.world.layer] ?? ''} className={css.map}>
        <div className={css.sheet}>
          <canvas ref={ref} role="img" aria-label={TEXT.map.title} />
          {realm.data.places
            .filter((p) => realm.visited.has(p.id))
            .map((p) => (
              <span
                key={p.id}
                style={{
                  left: `${(((p.area[0] + p.area[2]) / 2 - x0) / (x1 - x0)) * 100}%`,
                  top: `${((p.area[1] + 1.4 - z0) / (z1 - z0)) * 100}%`,
                }}
              >
                {TEXT.places[p.id]}
              </span>
            ))}
        </div>
        <aside>
          <ul>
            {LEGEND.map((kind) => (
              <li key={kind}>
                <Sign kind={kind} painter={painter} />
                {TEXT.map[kind]}
              </li>
            ))}
          </ul>
          <p>
            {TEXT.map.seals(realm.sealsLeft)}
            <br />
            {TEXT.map.champions(champions - realm.championsLeft, champions)}
            <br />
            {TEXT.map.keepsakes(count(realm.keepsakes), realm.keepsakes.length)}
            <br />
            {TEXT.map.chests(count(realm.chests), realm.chests.length)}
          </p>
          <button type="button" className={ui.button} onClick={() => game.resume()}>
            {TEXT.close} <kbd className={shared.key}>{TEXT.keyName(key)}</kbd>
          </button>
        </aside>
      </Panel>
    </div>
  );
}
