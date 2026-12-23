import { type CSSProperties, useEffect, useState } from 'react';
import { POTION } from '../content/hazards.ts';
import { TEXT } from '../content/text/en.ts';
import { Art } from './art.tsx';
import type { ArtName } from './forge/drawings.ts';
import css from './hud.module.css';
import { Spear, Twig } from './Ornaments.tsx';
import shared from './ornaments.module.css';
import { useUi } from './store.ts';

/** Passes the level of an orb to the styles: 0 is empty, 1 is full. */
const level = (share: number): CSSProperties => ({ '--share': share }) as CSSProperties;

function HealthOrb() {
  const health = useUi((s) => s.hud.health);
  const most = useUi((s) => s.hud.maxHealth);
  const share = health / most;
  const low = share < 0.35;
  return (
    // biome-ignore lint/a11y/useSemanticElements: a real <meter> cannot be styled like this orb
    <div
      className={`${css.orb} ${low ? css.low : ''}`}
      role="meter"
      aria-label={TEXT.health}
      aria-valuenow={health}
      aria-valuemin={0}
      aria-valuemax={most}
      style={level(share)}
    >
      <Art name="orbBack" />
      <Art name="orbLost" className={`${css.liquid} ${css.lag}`} />
      <Art name="orbHealth" className={`${css.liquid} ${css.blood}`} />
      <Art name="orbRing" />
      <Art name={low ? 'orbSkullAngry' : 'orbSkull'} className={css.orbSkull} />
      <span className={css.amount}>
        <b>{health}</b> / {most}
      </span>
    </div>
  );
}

function DashOrb() {
  const share = useUi((s) => s.hud.dash);
  const key = useUi((s) => s.settings.keys.dash);
  const ready = share >= 1;
  return (
    <div
      className={`${css.orb} ${ready ? css.ready : ''}`}
      role="img"
      aria-label={TEXT.dash}
      data-ready={ready}
      style={level(share)}
    >
      <Art name="orbBack" />
      <Art name="orbDash" className={css.liquid} />
      <Art name="orbRing" />
      <Art name={ready ? 'wingReady' : 'wingSpent'} className={css.wing} />
      <Art name="orbSkull" className={css.orbSkull} />
      <kbd className={`${css.tag} ${css.orbKey}`}>{TEXT.keyName(key)}</kbd>
    </div>
  );
}

const SLOTS = Array.from({ length: POTION.most }, (_, i) => i);

/** One slot for each flask on the belt. The key hangs below the middle one. */
function Potions() {
  const potions = useUi((s) => s.hud.potions);
  const drinking = useUi((s) => s.hud.drinking);
  const empty = useUi((s) => s.emptyPotion);
  const key = useUi((s) => s.settings.keys.potion);
  return (
    <div className={css.plate} role="img" aria-label={TEXT.potions(potions)}>
      <Art name="barPlate" className={css.plateBack} />
      <div key={empty} className={`${css.slots} ${empty > 0 ? css.refuse : ''}`}>
        {SLOTS.map((i) => {
          // While drinking, the flask that was just taken is still shown and runs empty.
          const now = i === potions && drinking >= 0;
          const fill = i < potions ? 1 : now ? 1 - drinking : 0;
          return (
            <div key={i} className={`${css.slot} ${now ? css.used : ''}`}>
              <Art name="slot" />
              <Art name="flaskEmpty" className={css.flask} />
              {fill > 0 && (
                <span
                  className={css.flask}
                  style={{ clipPath: `inset(${(1 - fill) * 58 + (now ? 27 : 0)}% 0 0)` }}
                >
                  <Art name="flask" />
                </span>
              )}
            </div>
          );
        })}
      </div>
      <kbd className={`${css.tag} ${css.plateKey}`}>{TEXT.keyName(key)}</kbd>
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
      <Twig />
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
      <Spear />
      <h2>{banner.text}</h2>
      <Twig />
    </div>
  );
}

function WaveEmblem() {
  const wave = useUi((s) => s.hud.wave);
  const kills = useUi((s) => s.hud.kills);
  if (wave === 0) return null;
  return (
    <div className={css.emblem}>
      <Art name="emblem" />
      <strong aria-hidden="true" className={wave > 99 ? css.long : undefined}>
        {wave}
      </strong>
      <span className={css.spoken}>{TEXT.wave(wave)}</span>
      <Counter icon="skullGold">{TEXT.kills(kills)}</Counter>
    </div>
  );
}

function Counter({ icon, children }: { icon: ArtName; children: string }) {
  return (
    <p className={css.counter}>
      <Art name={icon} />
      {children}
    </p>
  );
}

export function Hud() {
  const showFps = useUi((s) => s.settings.showFps);
  const fps = useUi((s) => s.fps);
  return (
    <div className={css.hud}>
      <div className={css.bar}>
        <HealthOrb />
        <Potions />
        <DashOrb />
      </div>
      <WaveEmblem />
      {showFps && <div className={css.fps}>{fps} fps</div>}
      <Banner />
      <Hints />
    </div>
  );
}
