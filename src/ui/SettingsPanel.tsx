import { type CSSProperties, type ReactNode, useEffect, useState } from 'react';
import { TEXT } from '../content/text/en.ts';
import { isFullscreen, onFullscreenChange, toggleFullscreen } from '../platform/display.ts';
import { ACTIONS, type Action, KEY_PRESETS, type KeyPreset, type Settings } from '../save/settings.ts';
import { Art } from './art.tsx';
import { Embers, Panel } from './Ornaments.tsx';
import { useUi } from './store.ts';
import css from './ui.module.css';

type Tab = keyof typeof TEXT.tabs;
type NumberSetting = 'master' | 'music' | 'effects' | 'ambience' | 'interface' | 'shake' | 'flash';
type FlagSetting = 'damageNumbers' | 'showFps' | 'hints' | 'remarks';

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className={css.row}>
      <div>
        {label}
        {hint && <small>{hint}</small>}
      </div>
      {children}
    </div>
  );
}

function Slider({ name, label }: { name: NumberSetting; label: string }) {
  const value = useUi((s) => s.settings[name]);
  const change = useUi((s) => s.change);
  return (
    <Row label={label}>
      <div className={css.slider}>
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={Math.round(value * 100)}
          aria-label={label}
          style={{ '--fill': `${value * 100}%` } as CSSProperties}
          onChange={(e) => change({ [name]: Number(e.target.value) / 100 } as Partial<Settings>)}
        />
        <output>{Math.round(value * 100)} %</output>
      </div>
    </Row>
  );
}

function Choices<T extends string>({
  value,
  options,
  onPick,
}: {
  value: T;
  options: readonly (readonly [T, string])[];
  onPick: (v: T) => void;
}) {
  return (
    <div className={css.choices}>
      {options.map(([id, label]) => (
        <button
          key={id}
          type="button"
          className={css.choice}
          aria-pressed={id === value}
          onClick={() => onPick(id)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

const ON_OFF = [
  ['on', TEXT.on],
  ['off', TEXT.off],
] as const;

function Flag({ name, label, hint }: { name: FlagSetting; label: string; hint?: string }) {
  const value = useUi((s) => s.settings[name]);
  const change = useUi((s) => s.change);
  return (
    <Row label={label} hint={hint}>
      <Choices
        value={value ? 'on' : 'off'}
        options={ON_OFF}
        onPick={(v) => change({ [name]: v === 'on' } as Partial<Settings>)}
      />
    </Row>
  );
}

function Picture() {
  const quality = useUi((s) => s.settings.quality);
  const change = useUi((s) => s.change);
  const [full, setFull] = useState(isFullscreen());
  useEffect(() => onFullscreenChange(() => setFull(isFullscreen())), []);
  return (
    <>
      <Row label={TEXT.quality} hint={TEXT.qualityHint}>
        <Choices
          value={quality}
          options={(['low', 'medium', 'high', 'ultra'] as const).map(
            (q) => [q, TEXT.qualityName[q]] as const,
          )}
          onPick={(q) => change({ quality: q })}
        />
      </Row>
      <Row label={TEXT.fullscreen}>
        <Choices
          value={full ? 'on' : 'off'}
          options={ON_OFF}
          onPick={(v) => (v === 'on') !== full && void toggleFullscreen()}
        />
      </Row>
      <Slider name="flash" label={TEXT.flash} />
      <Flag name="showFps" label={TEXT.fps} />
    </>
  );
}

/** The click that chose a mouse button must not press what lies under it. The next one counts again. */
function swallowClick(): void {
  const swallow = (e: Event): void => {
    e.preventDefault();
    e.stopImmediatePropagation();
    stop();
  };
  const stop = (): void => {
    window.removeEventListener('click', swallow, true);
    window.removeEventListener('mousedown', stop, true);
    window.removeEventListener('keydown', stop, true);
  };
  window.addEventListener('click', swallow, true);
  window.addEventListener('mousedown', stop, true);
  window.addEventListener('keydown', stop, true);
}

function Keys() {
  const keys = useUi((s) => s.settings.keys);
  const change = useUi((s) => s.change);
  const [waiting, setWaiting] = useState<Action | null>(null);
  useEffect(() => {
    if (!waiting) return;
    const take = (code: string, e: Event): void => {
      e.preventDefault();
      e.stopImmediatePropagation();
      setWaiting(null);
      if (code === 'Escape') return;
      const next = { ...keys, [waiting]: code };
      // Two actions never share a key: the other one gets the old key.
      for (const a of ACTIONS) if (a !== waiting && keys[a] === code) next[a] = keys[waiting];
      change({ keys: next });
    };
    const key = (e: KeyboardEvent): void => take(e.code, e);
    const mouse = (e: MouseEvent): void => {
      take(`Mouse${e.button}`, e);
      swallowClick();
    };
    window.addEventListener('keydown', key, true);
    window.addEventListener('mousedown', mouse, true);
    return () => {
      window.removeEventListener('keydown', key, true);
      window.removeEventListener('mousedown', mouse, true);
    };
  }, [waiting, keys, change]);
  const preset = (Object.keys(KEY_PRESETS) as KeyPreset[]).find((p) =>
    ACTIONS.every((a) => KEY_PRESETS[p][a] === keys[a]),
  );
  return (
    <>
      <div className={css.choices}>
        {(Object.keys(KEY_PRESETS) as KeyPreset[]).map((p) => (
          <button
            key={p}
            type="button"
            className={css.choice}
            aria-pressed={p === preset}
            onClick={() => change({ keys: KEY_PRESETS[p] })}
          >
            {TEXT.preset[p]}
          </button>
        ))}
      </div>
      {ACTIONS.filter((a) => a !== 'pause').map((a) => (
        <Row key={a} label={TEXT.action[a]}>
          <button type="button" className={css.choice} onClick={() => setWaiting(a)}>
            {waiting === a ? TEXT.pressKey : TEXT.keyName(keys[a])}
          </button>
        </Row>
      ))}
    </>
  );
}

/** All games together, from the first day on. */
function Playtime() {
  const total = useUi((s) => s.records.total);
  return (
    <p className={css.playtime}>
      {TEXT.playtime} <b>{TEXT.playtimeOf(total)}</b>
    </p>
  );
}

export function SettingsPanel() {
  const set = useUi((s) => s.set);
  const [tab, setTab] = useState<Tab>('picture');
  const close = (): void => set({ settingsOpen: false });
  return (
    <div className={`${css.screen} ${css.dusk}`}>
      <Embers />
      <Panel
        title={TEXT.settings}
        className={css.settings}
        corner={
          <button type="button" className={css.closer} aria-label={TEXT.close} onClick={close}>
            <Art name="closer" />
          </button>
        }
      >
        <div className={css.tabs} role="tablist">
          {(Object.keys(TEXT.tabs) as Tab[]).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              className={css.tab}
              aria-selected={t === tab}
              onClick={() => setTab(t)}
            >
              {TEXT.tabs[t]}
            </button>
          ))}
        </div>
        <hr className={css.divider} />
        <div className={css.rows}>
          {tab === 'picture' && <Picture />}
          {tab === 'sound' && (
            <>
              <Slider name="master" label={TEXT.master} />
              <Slider name="music" label={TEXT.music} />
              <Slider name="effects" label={TEXT.effects} />
              <Slider name="ambience" label={TEXT.ambience} />
              <Slider name="interface" label={TEXT.interface} />
            </>
          )}
          {tab === 'play' && (
            <>
              <Slider name="shake" label={TEXT.shake} />
              <Flag name="damageNumbers" label={TEXT.numbers} />
              <Flag name="hints" label={TEXT.hints} hint={TEXT.hintsHint} />
              <Flag name="remarks" label={TEXT.remarks} hint={TEXT.remarksHint} />
            </>
          )}
          {tab === 'keys' && <Keys />}
        </div>
        <div className={`${css.panelFoot} ${css.withTime}`}>
          <button type="button" className={css.button} onClick={close}>
            {TEXT.back}
          </button>
          <Playtime />
        </div>
      </Panel>
    </div>
  );
}
