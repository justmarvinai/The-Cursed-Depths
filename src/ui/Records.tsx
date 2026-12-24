import { TEXT } from '../content/text/en.ts';
import type { BossBest } from '../save/records.ts';
import { Art } from './art.tsx';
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
const BOSSES = ['foreman', 'warden', 'flameColossus', 'ancientRoot', 'gravedigger', 'unquietOne'] as const;

function Boss({ best }: { best: BossBest | undefined }) {
  const { records: t } = TEXT;
  if (!best) return <p>{t.unbeaten}</p>;
  return (
    <>
      <dl>
        <Line label={t.wins} value={best.wins} />
        <Line label={t.fight} value={clock(best.fight)} />
        <Line label={t.time} value={clock(best.time)} />
        <Line label={t.fewest} value={best.deaths} />
      </dl>
      {best.hard && (
        <p className={css.badge}>
          <Art name="crest" />
          {t.oneLife}
        </p>
      )}
    </>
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
          {BOSSES.map((id) => (
            <section key={id} className={css.boss}>
              <h3>{r.bosses[id] ? TEXT.bosses[id].name : TEXT.map.boss}</h3>
              <Boss best={r.bosses[id]} />
            </section>
          ))}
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
        <div className={ui.panelFoot}>
          <button type="button" className={ui.button} onClick={back}>
            {TEXT.back}
          </button>
        </div>
      </Panel>
    </div>
  );
}
