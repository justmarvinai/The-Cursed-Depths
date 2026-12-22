import { useEffect, useState } from 'react';
import { TEXT } from '../content/text/en.ts';
import { useUi } from './store.ts';
import css from './ui.module.css';

const RING = 2 * Math.PI * 30;

function DashIcon({ share }: { share: number }) {
  const ready = share >= 1;
  return (
    <div
      className={`${css.dash} ${ready ? css.dashReady : ''}`}
      role="img"
      aria-label={TEXT.dash}
      data-ready={ready}
    >
      <svg viewBox="0 0 80 80" aria-hidden="true">
        <defs>
          <linearGradient id="iron" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#8a7f78" />
            <stop offset=".45" stopColor="#3b3533" />
            <stop offset="1" stopColor="#151110" />
          </linearGradient>
          <radialGradient id="well">
            <stop offset="0" stopColor="#2c2224" />
            <stop offset="1" stopColor="#0c0809" />
          </radialGradient>
        </defs>
        <path
          d="M40 1l9 8 12-2 3 12 12 4-4 11 7 10-9 8 1 12-12 2-5 11-12-4-10 7-8-9-12 1-2-12-11-5 4-12L-4 40l8-9-1-12 12-2 5-11 12 4z"
          transform="translate(2.4 2.6) scale(.94)"
          fill="url(#iron)"
          stroke="#080606"
          strokeWidth="2"
        />
        <circle cx="40" cy="40" r="26.5" fill="url(#well)" stroke="#080606" strokeWidth="2" />
        <circle cx="40" cy="40" r="30" fill="none" stroke="#1a1413" strokeWidth="4" />
        <circle
          cx="40"
          cy="40"
          r="30"
          fill="none"
          stroke={ready ? '#b9cdf5' : '#7d8cab'}
          strokeWidth="4"
          strokeDasharray={RING}
          strokeDashoffset={RING * (1 - share)}
          transform="rotate(-90 40 40)"
        />
        {/* A winged boot */}
        <g fill={ready ? '#eadfc8' : '#6c625a'} stroke="#080606" strokeWidth="1.2" strokeLinejoin="round">
          <path d="M35 23h13l-1 19c4 5 10 6 13 9v6H33l-2-6z" />
          <path d="M33 27L17 24c1 4 4 6 7 7l-7 1c2 4 5 5 8 6l-6 2c3 4 9 5 13 3z" />
        </g>
      </svg>
    </div>
  );
}

function Hints() {
  const keys = useUi((s) => s.settings.keys);
  const learned = useUi((s) => s.records.runs > 2);
  const kills = useUi((s) => s.hud.kills);
  const name = TEXT.keyName;
  if (learned) return null;
  const items: [string, string][] = [
    [[keys.up, keys.left, keys.down, keys.right].map(name).join(' '), TEXT.move],
    [TEXT.mouse, TEXT.aim],
    [name(keys.attack), TEXT.action.attack],
    [name(keys.heavy), TEXT.action.heavy],
    [name(keys.dash), TEXT.action.dash],
  ];
  return (
    <div className={css.hints} style={{ opacity: kills > 7 ? 0 : 1 }}>
      {items.map(([key, label]) => (
        <span key={label}>
          <kbd className={css.key}>{key}</kbd>
          {label}
        </span>
      ))}
    </div>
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
    <div
      key={banner.id}
      className={`${css.banner} ${banner.kind === 'cleared' ? css.bannerCleared : ''}`}
      role="status"
    >
      <h2>{banner.text}</h2>
      <svg className={css.rule} viewBox="0 0 270 14" aria-hidden="true">
        <path d="M0 7h112M158 7h112" stroke="#b9a586" strokeWidth="1.5" />
        <path d="M135 0l7 7-7 7-7-7zM119 4l3 3-3 3-3-3zM151 4l3 3-3 3-3-3z" fill="#d9c7a3" />
      </svg>
    </div>
  );
}

export function Hud() {
  const hud = useUi((s) => s.hud);
  const showFps = useUi((s) => s.settings.showFps);
  const fps = useUi((s) => s.fps);
  const share = hud.health / hud.maxHealth;
  return (
    <div className={css.hud}>
      <div className={css.vitals}>
        <DashIcon share={hud.dash} />
        {/* biome-ignore lint/a11y/useSemanticElements: a real <meter> cannot be styled like this bar */}
        <div
          className={`${css.health} ${share < 0.35 ? css.low : ''}`}
          role="meter"
          aria-label={TEXT.health}
          aria-valuenow={hud.health}
          aria-valuemin={0}
          aria-valuemax={hud.maxHealth}
        >
          <div className={css.trough}>
            <i className={css.lag} style={{ transform: `scaleX(${share})` }} />
            <i className={css.blood} style={{ transform: `scaleX(${share})` }} />
            <i className={css.ticks} />
            <span className={css.amount}>
              {hud.health} / {hud.maxHealth}
            </span>
          </div>
        </div>
      </div>
      {hud.wave > 0 && (
        <div className={css.count}>
          <strong>{TEXT.wave(hud.wave)}</strong>
          <span>{TEXT.kills(hud.kills)}</span>
        </div>
      )}
      {showFps && <div className={css.fps}>{fps} fps</div>}
      <Banner />
      <Hints />
    </div>
  );
}
