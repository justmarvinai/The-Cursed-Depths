import { TEXT } from '../content/text/en.ts';
import type { BossBest } from '../save/records.ts';
import { clock } from './format.ts';
import { useMenuKeys } from './menuKeys.ts';
import { Panel } from './Ornaments.tsx';
import css from './pages.module.css';
import { useUi } from './store.ts';
import ui from './ui.module.css';

function Line({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

/** Whoever waits at the end of each layer, from top to bottom. */
const BOSSES = ['foreman', 'ancientRoot', 'warden', 'flameColossus', 'gravedigger', 'unquietOne'] as const;

/** One line for each of them. Nobody learns a name before the first victory. */
function Boss({ id, best }: { id: (typeof BOSSES)[number]; best: BossBest | undefined }) {
  const { records: t } = TEXT;
  if (!best)
    return (
      <tr className={css.unknown}>
        <th scope="row">{TEXT.map.boss}</th>
        {['wins', 'fight', 'time', 'deaths'].map((k) => (
          <td key={k}>–</td>
        ))}
      </tr>
    );
  return (
    <tr>
      <th scope="row">
        {TEXT.bosses[id].name}
        {best.hard && <small>{t.oneLife}</small>}
      </th>
      <td>{best.wins}</td>
      <td>{clock(best.fight)}</td>
      <td>{clock(best.time)}</td>
      <td>{best.deaths}</td>
    </tr>
  );
}

/** Everything that outlives a single game. */
export function Records({ back }: { back: () => void }) {
  const r = useUi((s) => s.records);
  const ref = useMenuKeys<HTMLDivElement>();
  const { records: t } = TEXT;
  return (
    <div className={css.page} ref={ref}>
      <Panel title={t.title} className={css.records}>
        <div className={css.columns}>
          <section>
            <h3>{t.all}</h3>
            <dl>
              <Line label={t.played} value={clock(r.played)} />
              <Line label={t.games} value={r.games} />
              <Line label={t.slain} value={r.slain} />
              <Line label={t.deaths} value={r.deaths} />
              <Line label={t.charLevel} value={r.charLevel || '–'} />
            </dl>
          </section>
          <section>
            <h3>{TEXT.menu.practice}</h3>
            <dl>
              <Line label={t.wave} value={r.bestWave || '–'} />
              <Line label={t.kills} value={r.bestKills || '–'} />
              <Line label={t.longest} value={r.bestTime ? clock(r.bestTime) : '–'} />
              <Line label={t.runs} value={r.runs} />
            </dl>
          </section>
        </div>
        <h3>{t.bosses}</h3>
        <table className={css.bosses}>
          <thead>
            <tr>
              <td />
              {[t.wins, t.fight, t.time, t.fewest].map((head) => (
                <th key={head} scope="col">
                  {head}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {BOSSES.map((id) => (
              <Boss key={id} id={id} best={r.bosses[id]} />
            ))}
          </tbody>
        </table>
        <div className={ui.panelFoot}>
          <button type="button" className={ui.button} onClick={back}>
            {TEXT.back}
          </button>
        </div>
      </Panel>
    </div>
  );
}
