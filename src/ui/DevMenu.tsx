import { useEffect, useState } from 'react';
import type { Game } from '../app/game.ts';
import { readyFor } from '../app/readyHero.ts';
import { campName } from '../app/story.ts';
import { ELITE_MODIFIERS, type EliteModifier } from '../content/elites.ts';
import { ENEMIES, ENEMY_KINDS, type EnemyKind } from '../content/enemies.ts';
import { ELEMENTS } from '../content/hazards.ts';
import { BASES } from '../content/items/bases.ts';
import { type BaseId, RARITIES, type Rarity, type UniqueId } from '../content/items/types.ts';
import { UNIQUES } from '../content/items/uniques.ts';
import { LAYERS } from '../content/realm.ts';
import { ROOM_LIST } from '../content/rooms.ts';
import { TEXT } from '../content/text/en.ts';
import { Rng } from '../shared/rng.ts';
import { gainXp } from '../sim/items/actions.ts';
import { makeUnique, rollItem } from '../sim/items/roll.ts';
import { levelsOf } from '../sim/realm/layers.ts';
import css from './dev.module.css';
import { useUi } from './store.ts';

/** Tools for testing. Not part of the finished game, so its words live here and not in the text file. */
export function DevMenu({ game }: { game: Game }) {
  const fps = useUi((s) => s.fps);
  const [, refresh] = useState(0);
  const [wave, setWave] = useState(5);
  const [seed, setSeed] = useState('');
  const [elite, setElite] = useState<EliteModifier | ''>('');
  const [base, setBase] = useState('');
  const [rarity, setRarity] = useState<Rarity>('rare');
  const [itemLevel, setItemLevel] = useState(5);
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
    <button key={label} type="button" aria-pressed={on} onClick={action}>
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
  const give = () => {
    const rng = new Rng(Math.floor(Math.random() * 1e9), 3);
    const id = world.loot.nextId++;
    const level = Math.max(1, itemLevel);
    const { x, z, facing } = world.player;
    const options = { rarity, ...(base && { base: base as BaseId }) };
    const item = UNIQUES.some((u) => u.id === base)
      ? makeUnique(rng, id, base as UniqueId, level)
      : rollItem(rng, id, level, 'rich', options);
    world.loot.drop(world, item, x + Math.sin(facing) * 2, z + Math.cos(facing) * 2);
  };
  const { realm } = world;
  const spots: [string, string][] = realm
    ? [
        ...realm.bosses.map((b): [string, string] => [b.spot.id, `Boss: ${TEXT.enemy[b.spot.kind]}`]),
        ...realm.camps.map((c): [string, string] => [c.spot.id, campName(c.spot.id)]),
        ...realm.gates.map((g): [string, string] => [g.spot.id, g.spot.id]),
        ...realm.ambushes.map((a): [string, string] => [a.spot.id, a.spot.id]),
        ...realm.packs
          .filter((p) => p.strong)
          .map((p): [string, string] => [p.spot.id, `Strong: ${p.spot.id}`]),
        ...realm.keepsakes.map((k): [string, string] => [k.spot.id, `Keepsake: ${k.spot.id}`]),
        ...(realm.door ? [[realm.door.spot.id, 'Door'] as [string, string]] : []),
      ]
    : [];
  const goTo = (id: string): void => {
    if (!realm) return;
    const all = [
      ...[...realm.camps, ...realm.gates, ...realm.ambushes, ...realm.packs, ...realm.keepsakes],
      ...(realm.door ? [realm.door] : []),
    ].map((t) => t.spot);
    const boss = realm.bosses.find((b) => b.spot.id === id)?.spot.bars[0];
    const at = all.find((t) => t.id === id) ?? (boss && { x: boss[0], z: boss[1] });
    if (at) game.teleport(at.x, at.z + 3);
  };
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
      <div className={css.row}>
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
      <div className={css.grid}>
        {ENEMY_KINDS.map((k) => button(TEXT.enemy[k], spawn(k, elite ? 1 : ENEMIES[k].packSize)))}
      </div>
      <label className={css.row}>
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
      <div className={css.row}>
        {button('Opening', () => game.stage('opening'))}
        {button('Ending', () => game.stage('ending'))}
        {button('Village', () => game.stage('village'))}
      </div>
      {realm ? (
        <>
          <label className={css.row}>
            Go to
            <select value="" onChange={(e) => cheat(() => goTo(e.target.value))()}>
              <option value="">choose…</option>
              {spots.map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <div className={css.row}>
            {Array.from({ length: LAYERS }, (_, i) =>
              button(
                `${i + 1}. ${TEXT.layers[i + 1]}`,
                cheat(() => game.visitLevel(i + 1, realm.level)),
                world.layer === i + 1,
              ),
            )}
          </div>
          <div className={css.row}>
            {Array.from({ length: levelsOf(world.layer) }, (_, i) =>
              button(
                `Level ${i + 1}`,
                cheat(() => game.visitLevel(world.layer, i + 1)),
                realm.level === i + 1,
              ),
            )}
          </div>
          <div className={css.row}>
            {button(
              'Equipment for this place',
              cheat(() => readyFor(world, world.depth)),
            )}
          </div>
          <div className={css.row}>
            {button(
              'Whole map',
              cheat(() => realm.fog.revealAll()),
            )}
            {button(
              '+100 gold',
              cheat(() => {
                world.player.gold += 100;
              }),
            )}
            {button(
              'Break seals',
              cheat(() => {
                for (const a of realm.ambushes) if (a.spot.heart) a.phase = 'won';
              }),
            )}
          </div>
        </>
      ) : (
        <label className={css.row}>
          Room
          <select value={world.map.id} onChange={(e) => cheat(() => game.visit(e.target.value))()}>
            {ROOM_LIST.map((r) => (
              <option key={r.id} value={r.id}>
                {TEXT.room[r.id]}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className={css.row}>
        <select value={base} aria-label="Piece" onChange={(e) => setBase(e.target.value)}>
          <option value="">any piece</option>
          {[...BASES.keys()].map((id) => (
            <option key={id} value={id}>
              {TEXT.item.base[id as BaseId]}
            </option>
          ))}
          {UNIQUES.map(({ id }) => (
            <option key={id} value={id}>
              ★ {TEXT.item.unique[id].name}
            </option>
          ))}
        </select>
        <select value={rarity} aria-label="Rarity" onChange={(e) => setRarity(e.target.value as Rarity)}>
          {RARITIES.map((r) => (
            <option key={r} value={r}>
              {TEXT.item.rarity[r]}
            </option>
          ))}
        </select>
        <input
          type="number"
          min={1}
          max={50}
          value={itemLevel}
          aria-label="Level of the piece"
          onChange={(e) => setItemLevel(Number(e.target.value))}
        />
        {button('Drop', cheat(give))}
      </div>
      <div className={css.row}>
        {button(
          '+1 level',
          cheat(() => gainXp(world, world.player.growth.needed)),
        )}
        {button(
          'To the trader',
          cheat(() => {
            const spot = realm?.trader?.spot;
            if (spot) game.teleport(spot.x, spot.z + 2);
          }),
        )}
      </div>
      <div className={css.row}>
        {ELEMENTS.map((el) =>
          button(
            el,
            cheat(() => {
              const { elements } = world.player.stats;
              elements[el] = elements[el] > 0 ? 0 : 0.1;
            }),
            world.player.stats.elements[el] > 0,
          ),
        )}
      </div>
      <div className={css.row}>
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
      <div className={css.row}>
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
      <div className={css.row}>
        <input
          type="number"
          value={seed}
          placeholder="Seed"
          aria-label="Seed"
          onChange={(e) => setSeed(e.target.value)}
        />
        {button('Start seed', () => game.practice({ seed: Number(seed) || 1 }))}
      </div>
      <div className={css.row}>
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
