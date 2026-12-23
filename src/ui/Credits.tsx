import { TEXT } from '../content/text/en.ts';
import { useMenuKeys } from './menuKeys.ts';
import { Panel, Twig } from './Ornaments.tsx';
import css from './pages.module.css';
import ui from './ui.module.css';

export function Credits({ back }: { back: () => void }) {
  const ref = useMenuKeys<HTMLDivElement>();
  const { credits: t } = TEXT;
  return (
    <div className={css.page} ref={ref}>
      <Panel title={t.title} className={css.credits}>
        {t.groups.map(({ head, lines }) => (
          <section key={head}>
            <h3>{head}</h3>
            {lines.map((l) => (
              <p key={l}>{l}</p>
            ))}
          </section>
        ))}
        <Twig />
        <p className={css.thanks}>{t.thanks}</p>
        <div className={ui.panelFoot}>
          <button type="button" className={ui.button} onClick={back}>
            {TEXT.back}
          </button>
          <a className={ui.button} href="./licenses.txt" target="_blank" rel="noreferrer">
            {t.licences}
          </a>
        </div>
      </Panel>
    </div>
  );
}
