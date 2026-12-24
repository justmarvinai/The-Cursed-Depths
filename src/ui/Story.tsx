import type { Game } from '../app/game.ts';
import { KEEPSAKE } from '../content/realm.ts';
import { TEXT } from '../content/text/en.ts';
import { useMenuKeys } from './menuKeys.ts';
import { Twig } from './Ornaments.tsx';
import shared from './ornaments.module.css';
import { useUi } from './store.ts';
import ui from './ui.module.css';
import css from './world.module.css';

/** A keepsake and what it tells about its owner, or the seal that a boss guarded. */
export function Found({ game }: { game: Game }) {
  const found = useUi((s) => s.found);
  const key = useUi((s) => s.settings.keys.interact);
  const ref = useMenuKeys<HTMLDivElement>();
  const seal = found && TEXT.graveSeals[found.id];
  const words = seal ?? (found && TEXT.keepsakes[found.id]);
  if (!found || !words) return null;
  const miner = seal ? null : TEXT.miners[found.layer];
  return (
    <div className={`${ui.screen} ${css.found}`} ref={ref}>
      <div role="dialog" aria-label={words.name}>
        {miner && (
          <small>
            {miner.name}, {miner.who}
          </small>
        )}
        <h2>{words.name}</h2>
        <Twig />
        <p>{words.note}</p>
        {miner && found.count === found.all && <p className={css.fate}>{miner.fate}</p>}
        <span>
          {seal
            ? TEXT.sealGain(found.count, found.all, seal.gain)
            : TEXT.keepsakeGain(KEEPSAKE.health, found.count, found.all)}
        </span>
        <button type="button" className={ui.button} onClick={() => game.resume()}>
          {TEXT.use.keepsake} <kbd className={shared.key}>{TEXT.keyName(key)}</kbd>
        </button>
      </div>
    </div>
  );
}
