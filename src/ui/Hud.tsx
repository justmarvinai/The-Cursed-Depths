import { type CSSProperties, useEffect, useState } from 'react';
import { POTION } from '../content/hazards.ts';
import { TEXT } from '../content/text/en.ts';
import { Art } from './art.tsx';
import css from './hud.module.css';
import { Twig } from './Ornaments.tsx';
import shared from './ornaments.module.css';
import { useUi } from './store.ts';

/** Passes a level to the styles: 0 is empty, 1 is full. */
const level = (share: number): CSSProperties => ({ '--share': share }) as CSSProperties;

function Health() {
  const health = useUi((s) => s.hud.health);
  const most = useUi((s) => s.hud.maxHealth);
  const share = health / most;
  return (
    // biome-ignore lint/a11y/useSemanticElements: a real <meter> cannot be styled like this bar
    <div
      className={`${css.health} ${share < 0.35 ? css.low : ''}`}
      role="meter"
      aria-label={TEXT.health}
      aria-valuenow={health}
      aria-valuemin={0}
      aria-valuemax={most}
      style={level(share)}
    >
      <div className={css.trough}>
        <i className={css.lag} />
        <i className={css.blood} />
        <i className={css.ticks} />
      </div>
      <span className={css.amount}>
        {health} / {most}
      </span>
    </div>
  );
}

function Dash() {
  const share = useUi((s) => s.hud.dash);
  const key = useUi((s) => s.settings.keys.dash);
  const ready = share >= 1;
  return (
    <div
      className={`${css.dash} ${ready ? css.ready : ''}`}
      role="img"
      aria-label={TEXT.dash}
      data-ready={ready}
      style={level(share)}
    >
      <Art name="medallion" />
      <Art name={ready ? 'wingReady' : 'wingSpent'} className={css.wing} />
      <kbd className={`${shared.key} ${css.dashKey}`}>{TEXT.keyName(key)}</kbd>
    </div>
  );
}

const SLOTS = Array.from({ length: POTION.most }, (_, i) => i);

/** One flask for each potion on the belt. */
function Potions() {
  const potions = useUi((s) => s.hud.potions);
  const drinking = useUi((s) => s.hud.drinking);
  const empty = useUi((s) => s.emptyPotion);
  const key = useUi((s) => s.settings.keys.potion);
  return (
    <div className={css.potions} role="img" aria-label={TEXT.potions(potions)}>
      <div key={empty} className={empty > 0 ? css.refuse : ''}>
        {SLOTS.map((i) => {
          // While drinking, the flask that was just taken is still shown and runs empty.
          const now = i === potions && drinking >= 0;
          const fill = i < potions ? 1 : now ? 1 - drinking : 0;
          return (
            <span key={i} className={`${css.flask} ${now ? css.used : ''}`}>
              <Art name="flaskEmpty" />
              {fill > 0 && (
                <span style={{ clipPath: `inset(${(1 - fill) * 58 + (now ? 27 : 0)}% 0 0)` }}>
                  <Art name="flask" />
                </span>
              )}
            </span>
          );
        })}
      </div>
      <kbd className={shared.key}>{TEXT.keyName(key)}</kbd>
    </div>
  );
}

/** The keys as a list, only during the first runs. */
function Hints() {
  const keys = useUi((s) => s.settings.keys);
  const learned = useUi((s) => s.records.runs > 2);
  const kills = useUi((s) => s.hud.kills);
  const name = TEXT.keyName;
  if (learned) return null;
  const items: [string[], string][] = [
    [[keys.up, keys.left, keys.down, keys.right].map(name), TEXT.move],
    [[TEXT.mouse], TEXT.aim],
    [[name(keys.attack)], TEXT.action.attack],
    [[name(keys.heavy)], TEXT.action.heavy],
    [[name(keys.dash)], TEXT.action.dash],
  ];
  return (
    <section className={css.hints} style={{ opacity: kills > 7 ? 0 : 1 }}>
      <h3>{TEXT.controls}</h3>
      <ul>
        {items.map(([list, label]) => (
          <li key={label}>
            <span>{label}</span>
            {list.map((key) => (
              <kbd key={key} className={shared.key}>
                {key}
              </kbd>
            ))}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Banner() {
  const banner = useUi((s) => s.banner);
  const [gone, setGone] = useState(0);
  useEffect(() => {
    if (!banner) return;
    const timer = setTimeout(() => setGone(banner.id), 2300);
    return () => clearTimeout(timer);
  }, [banner]);
  if (!banner || gone === banner.id) return null;
  return (
    <div key={banner.id} className={css.banner} role="status">
      <h2>{banner.text}</h2>
      <Twig />
    </div>
  );
}

function WaveCount() {
  const wave = useUi((s) => s.hud.wave);
  const kills = useUi((s) => s.hud.kills);
  if (wave === 0) return null;
  return (
    <div className={css.count}>
      <strong>{TEXT.wave(wave)}</strong>
      <span>{TEXT.kills(kills)}</span>
    </div>
  );
}

export function Hud() {
  const showFps = useUi((s) => s.settings.showFps);
  const fps = useUi((s) => s.fps);
  return (
    <div className={css.hud}>
      <div className={css.vitals}>
        <Dash />
        <Health />
        <Potions />
      </div>
      <WaveCount />
      {showFps && <div className={css.fps}>{fps} fps</div>}
      <Banner />
      <Hints />
    </div>
  );
}
