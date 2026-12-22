import { useEffect, useState } from 'react';
import type { Game } from '../app/game.ts';
import { ELITE_MODIFIERS, type EliteModifier } from '../content/elites.ts';
import { ENEMIES, ENEMY_KINDS, type EnemyKind } from '../content/enemies.ts';
import { ELEMENTS } from '../content/hazards.ts';
import { ROOM_LIST } from '../content/rooms.ts';
import { TEXT } from '../content/text/en.ts';
import { useUi } from './store.ts';
import css from './ui.module.css';

/** Tools for testing. Not part of the finished game, so its words live here and not in the text file. */
export function DevMenu({ game }: { game: Game }) {
  const fps = useUi((s) => s.fps);
  const [, refresh] = useState(0);
  const [wave, setWave] = useState(5);
  const [seed, setSeed] = useState('');
  const [elite, setElite] = useState<EliteModifier | ''>('');
  useEffect(() => {
    const timer = setInterval(() => refresh((n) => n + 1), 250);
    return () => clearInterval(timer);
  }, []);
  const { world, view } = game;
  const info = view.stage.renderer.info;
  const cheat = (change: () => void) => () => {
    world.cheats.used = true;
    change();
    refresh((n) => n + 1);
  };
  const button = (label: string, action: () => void, on?: boolean) => (
    <button key={label} type="button" className={css.choice} aria-pressed={on} onClick={action}>
      {label}
    </button>
  );
  const spawn = (kind: EnemyKind, count: number) =>
    cheat(() => {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const d = 3.5 + Math.random() * 2;
        const x = world.player.x + Math.sin(a) * d;
        const z = world.player.z + Math.cos(a) * d;
        const at = world.field.distance(x, z) > 0.6 ? { x, z } : { x: 0, z: 0 };
        world.spawn(kind, at.x, at.z, elite ? { elite } : {});
      }
    });
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: only keeps clicks away from the game
    <div className={css.dev} onMouseDown={(e) => e.stopPropagation()}>
      <h3>Developer menu (F1)</h3>
      <dl>
        <dt>Frame rate</dt>
        <dd>{fps} fps</dd>
        <dt>Drawn</dt>
        <dd>
          {info.render.calls} calls, {(info.render.triangles / 1e6).toFixed(2)} M triangles
        </dd>
        <dt>Enemies</dt>
        <dd>
          {world.aliveCount} alive, {world.waves.remaining} coming
        </dd>
        <dt>Seed</dt>
        <dd>{world.seed}</dd>
      </dl>
      <div className={css.devRow}>
        {button(
          'God mode',
          cheat(() => {
            world.cheats.godMode = !world.cheats.godMode;
          }),
          world.cheats.godMode,
        )}
        {button(
          'One hit',
          cheat(() => {
            world.cheats.oneHitKills = !world.cheats.oneHitKills;
          }),
          world.cheats.oneHitKills,
        )}
        {button(
          'Heal',
          cheat(() => world.player.heal(world, 999)),
        )}
        {button(
          'Potions',
          cheat(() => {
            world.cheats.endlessPotions = !world.cheats.endlessPotions;
          }),
          world.cheats.endlessPotions,
        )}
      </div>
      <div className={css.devGrid}>
        {ENEMY_KINDS.map((k) => button(TEXT.enemy[k], spawn(k, elite ? 1 : ENEMIES[k].packSize)))}
      </div>
      <label className={css.devRow}>
        Spawn as
        <select value={elite} onChange={(e) => setElite(e.target.value as EliteModifier | '')}>
          <option value="">normal</option>
          {ELITE_MODIFIERS.map((m) => (
            <option key={m} value={m}>
              {TEXT.elite[m]} elite
            </option>
          ))}
        </select>
      </label>
      <label className={css.devRow}>
        Room
        <select value={world.template.id} onChange={(e) => cheat(() => game.visit(e.target.value))()}>
          {ROOM_LIST.map((r) => (
            <option key={r.id} value={r.id}>
              {TEXT.room[r.id]}
            </option>
          ))}
        </select>
      </label>
      <div className={css.devRow}>
        {ELEMENTS.map((el) =>
          button(
            el,
            cheat(() => {
              world.player.element = world.player.element === el ? null : el;
            }),
            world.player.element === el,
          ),
        )}
      </div>
      <div className={css.devRow}>
        {button(
          'Waves',
          cheat(() => {
            world.waves.enabled = !world.waves.enabled;
          }),
          world.waves.enabled,
        )}
        {button(
          'Clear room',
          cheat(() => {
            world.enemies.length = 0;
          }),
        )}
        {button(
          'Hitboxes',
          () => {
            view.debug.mesh.visible = !view.debug.mesh.visible;
          },
          view.debug.mesh.visible,
        )}
      </div>
      <div className={css.devRow}>
        <input
          type="number"
          min={1}
          max={99}
          value={wave}
          aria-label="Wave"
          onChange={(e) => setWave(Number(e.target.value))}
        />
        {button(
          'Jump to wave',
          cheat(() => {
            world.enemies.length = 0;
            world.waves.jumpTo(wave);
          }),
        )}
      </div>
      <div className={css.devRow}>
        <input
          type="number"
          value={seed}
          placeholder="Seed"
          aria-label="Seed"
          onChange={(e) => setSeed(e.target.value)}
        />
        {button('Start seed', () => game.start(Number(seed) || 1))}
      </div>
      <div className={css.devRow}>
        {[0.1, 0.25, 0.5, 1].map((t) =>
          button(
            `${t}×`,
            () => {
              game.timeScale = t;
              refresh((n) => n + 1);
            },
            game.timeScale === t,
          ),
        )}
      </div>
    </div>
  );
}
