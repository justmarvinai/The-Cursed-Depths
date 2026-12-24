import { useState } from 'react';
import type { Game } from '../app/game.ts';
import { TEXT } from '../content/text/en.ts';
import { keepsakesOf } from '../sim/realm/layers.ts';
import { useMenuKeys } from './menuKeys.ts';
import css from './nine.module.css';
import { Panel } from './Ornaments.tsx';
import ui from './ui.module.css';

const LAYERS = Object.keys(TEXT.miners).map(Number);

/** Everything that was found out about the nine miners, one page for each of them. */
export function Nine({ game, back }: { game: Game; back: () => void }) {
  const realm = game.world.realm;
  const [layer, open] = useState(() => Math.min(realm?.layer ?? 1, LAYERS[LAYERS.length - 1]));
  const ref = useMenuKeys<HTMLDivElement>();
  const found = new Set(realm?.found);
  const known = (l: number): number => keepsakesOf(l).filter((id) => found.has(id)).length;
  const all = keepsakesOf(layer);
  const miner = TEXT.miners[layer];
  const count = known(layer);
  const { nine: t } = TEXT;
  return (
    <div className={`${ui.screen} ${ui.dusk}`} ref={ref} data-whole>
      <Panel title={t.title} className={css.nine}>
        <p className={css.lead}>{t.lead}</p>
        <div className={css.names} role="tablist">
          {LAYERS.map((l) => (
            <button
              key={l}
              type="button"
              role="tab"
              aria-selected={l === layer}
              className={css.name}
              onClick={() => open(l)}
            >
              {known(l) > 0 ? TEXT.miners[l].name : '…'}
              <small>{TEXT.layers[l]}</small>
            </button>
          ))}
        </div>
        <h3>
          {count > 0 ? miner.who : t.unknown}
          <small>{t.found(count, all.length)}</small>
        </h3>
        <ol className={css.things}>
          {all.map((id, i) => {
            const it = found.has(id) ? TEXT.keepsakes[id] : null;
            return (
              <li key={id} className={it ? '' : css.missing}>
                <h4>{it ? it.name : TEXT.level(i + 1)}</h4>
                <p>{it ? it.note : t.missing}</p>
              </li>
            );
          })}
        </ol>
        <p className={css.fate}>{count === all.length ? miner.fate : ''}</p>
        <div className={ui.panelFoot}>
          <button type="button" className={ui.button} onClick={back}>
            {TEXT.back}
          </button>
        </div>
      </Panel>
    </div>
  );
}
