import { type CSSProperties, useEffect } from 'react';
import type { Game } from '../app/game.ts';
import { BOSS_PLANS } from '../content/bosses.ts';
import { CHAMPION, type ChampionId } from '../content/champions.ts';
import { POTION } from '../content/hazards.ts';
import type { Rarity } from '../content/items/types.ts';
import { readingTime } from '../content/quests/tales.ts';
import { TEXT } from '../content/text/en.ts';
import { AIR } from '../content/text/works.ts';
import { LANTERN } from '../content/tomb.ts';
import type { BlessingId } from '../content/wonders.ts';
import { Art } from './art.tsx';
import type { ArtName } from './forge/drawings.ts';
import css from './hud.module.css';
import { rarityStyle } from './Item.tsx';
import { nameOf } from './itemText.ts';
import { Minimap } from './Minimap.tsx';
import { Twig } from './Ornaments.tsx';
import shared from './ornaments.module.css';
import { Lesson, RideKeys, Talk } from './Scene.tsx';
import { type Banner, type Find, forget, type Toast, useUi } from './store.ts';
import { WideMap } from './WideMap.tsx';
import world from './world.module.css';

/** Passes a level to the styles: 0 is empty, 1 is full. */
const level = (share: number): CSSProperties => ({ '--share': share }) as CSSProperties;

function Health() {
  const health = useUi((s) => s.hud.health);
  const most = useUi((s) => s.hud.maxHealth);
  const venom = useUi((s) => s.hud.venom);
  const dread = useUi((s) => s.hud.dread > 0);
  const share = health / most;
  // Poison never takes the last bit of health.
  const ill = Math.min(venom, share);
  return (
    // biome-ignore lint/a11y/useSemanticElements: a real <meter> cannot be styled like this bar
    <div
      className={`${css.health} ${share < 0.35 ? css.low : ''}`}
      role="meter"
      aria-label={TEXT.health}
      aria-valuenow={health}
      aria-valuemin={0}
      aria-valuemax={most}
      style={{ ...level(share), '--ill': ill } as CSSProperties}
    >
      <div className={css.trough}>
        <i className={css.lag} />
        <i className={css.blood} />
        <i className={css.venom} data-ill={ill > 0} />
        <i className={css.dread} data-on={dread} />
        <i className={css.ticks} />
      </div>
      <span className={css.amount}>
        {health} / {most}
      </span>
    </div>
  );
}

/** Level and experience, in a thin line below the health. */
function Growth() {
  const charLevel = useUi((s) => s.hud.charLevel);
  const xp = useUi((s) => s.hud.xp);
  const points = useUi((s) => s.hud.points);
  const key = useUi((s) => s.settings.keys.inventory);
  return (
    <div className={css.growth}>
      <div className={css.xp} role="img" aria-label={TEXT.item.charLevel(charLevel)} style={level(xp)}>
        <i />
      </div>
      <span>{TEXT.item.charLevel(charLevel)}</span>
      {points > 0 && (
        <b className={css.points}>
          {TEXT.item.points(points)} <kbd className={shared.key}>{TEXT.keyName(key)}</kbd>
        </b>
      )}
    </div>
  );
}

/** Shows a message once: until its time is over, or until another screen or somebody who speaks takes its place. */
function useOnce(id: number, seconds: number): void {
  useEffect(() => {
    const timer = setTimeout(() => forget(id), seconds * 1000);
    return () => {
      clearTimeout(timer);
      forget(id);
    };
  }, [id, seconds]);
}

/** Seconds that a picked up piece stays on the screen. Better ones a little longer. */
const STAY: Readonly<Record<Rarity, number>> = {
  common: 2.6,
  uncommon: 3.2,
  rare: 4.2,
  epic: 5.5,
  legendary: 7,
};

function FindCard({ game, find }: { game: Game; find: Find }) {
  const { item, better } = find;
  const stay = STAY[item.rarity];
  useOnce(find.id, stay);
  return (
    <li
      style={{ ...rarityStyle(item.rarity), animationDuration: `${stay}s` }}
      className={item.rarity === 'legendary' ? css.legend : ''}
    >
      <span className={css.frame}>
        <img src={game.view.portraits.icon(item)} alt="" />
      </span>
      <strong>{nameOf(item)}</strong>
      <small>
        {TEXT.item.rarity[item.rarity]}
        {better && <b>{TEXT.item.better}</b>}
      </small>
    </li>
  );
}

/** The last pieces that were picked up. */
function Finds({ game }: { game: Game }) {
  const finds = useUi((s) => s.finds);
  return (
    <ul className={css.finds} aria-live="polite">
      {finds.map((f) => (
        <FindCard key={f.id} game={game} find={f} />
      ))}
    </ul>
  );
}

/** A move that needs a moment before it can be done again. Its ring fills until then. */
function Move({ id }: { id: 'dash' | 'heavy' }) {
  const share = useUi((s) => s.hud[id]);
  const key = useUi((s) => s.settings.keys[id]);
  const refused = useUi((s) => (id === 'heavy' ? s.tooEarly : 0));
  const ready = share >= 1;
  const sign = id === 'dash' ? (ready ? 'wingReady' : 'wingSpent') : ready ? 'blowReady' : 'blowSpent';
  return (
    <div
      key={refused}
      className={`${css.move} ${css[id]} ${ready ? css.ready : refused > 0 ? css.refuse : ''}`}
      role="img"
      aria-label={TEXT.action[id]}
      data-ready={ready}
      style={level(share)}
    >
      <Art name="medallion" />
      <Art name={sign} className={css.sign} />
      <kbd className={`${shared.key} ${css.moveKey}`}>{TEXT.keyName(key)}</kbd>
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
      <Lantern />
      <Candle />
      <Gift />
    </div>
  );
}

const GIFTS: Readonly<Record<BlessingId, { art: ArtName; ring: string }>> = {
  hammer: { art: 'giftHammer', ring: '#ff9a4a' },
  wind: { art: 'giftWind', ring: '#9fd8ff' },
  stone: { art: 'giftStone', ring: '#cfdcea' },
  vein: { art: 'giftVein', ring: '#ff9bd0' },
  hearth: { art: 'giftHearth', ring: '#ff8a5a' },
};

/** The gift of an altar. Its ring runs out. */
function Gift() {
  const id = useUi((s) => s.hud.gift);
  const left = useUi((s) => s.hud.giftLeft);
  const holds = useUi((s) => s.hud.giftHolds);
  if (!id) return null;
  const { art, ring } = GIFTS[id];
  return (
    <div
      key={id}
      className={`${css.move} ${css.gift}`}
      data-gift={id}
      role="img"
      aria-label={TEXT.gifts[id].name}
      style={{ ...level(left), ['--ring' as string]: ring }}
    >
      <Art name="medallion" />
      <Art name={art} className={css.sign} />
      {holds > 0 && <b className={css.holds}>{holds}</b>}
    </div>
  );
}

/** The lantern on the belt. Its glass empties in the dark. It is only shown where something could happen to it. */
function Lantern() {
  const oil = useUi((s) => s.hud.lantern);
  if (oil === null) return null;
  return (
    <svg
      className={css.lantern}
      data-low={oil < LANTERN.low}
      data-full={oil >= 1}
      viewBox="0 0 28 44"
      role="img"
      aria-label={TEXT.lantern(oil)}
    >
      <path className={css.ironwork} d="M9.5 8.5a4.5 5.5 0 0 1 9 0M14 3V.8" />
      <path className={css.iron} d="M7 9h14l2.4 5H4.6zM4.4 36h19.2v3.2H4.4zM6.8 39.2h14.4l1.4 3.4H5.4z" />
      <path className={css.glass} d="M6 14h16v22H6z" />
      <g style={{ clipPath: `inset(${(1 - oil) * 100}% 0 0)` }} className={css.oil}>
        <path d="M6.6 14.4h14.8v21.2H6.6z" />
      </g>
      <path
        className={css.wickfire}
        d="M14 18c3 4 4.2 6.6 4.2 9.2a4.2 4.2 0 0 1-8.4 0c0-2.6 1.4-4.8 4.2-9.2z"
        style={{ scale: `${oil === 0 ? 0 : 0.5 + oil * 0.5}` }}
      />
      <path className={css.ironwork} d="M6 14v22M22 14v22M10.6 14v22M17.4 14v22" />
    </svg>
  );
}

/** One breath under water: a bubble that empties. */
function Air() {
  const air = useUi((s) => s.hud.air);
  if (air === null) return null;
  return (
    <div className={css.air} data-low={air < 0.35} role="img" aria-label={AIR(air)}>
      <i style={{ scale: `${air} 1` }} />
    </div>
  );
}

/** Which wave it is, and how many still stand. */
function Siege() {
  const line = useUi((s) => s.hud.siege);
  if (!line) return null;
  const [wave, left] = line.split('\n');
  return (
    <div className={css.siege}>
      <strong>{wave}</strong>
      <span>{left}</span>
    </div>
  );
}

/** The candle of the Lanternbearer's Grace. */
function Candle() {
  const burns = useUi((s) => s.hud.grace);
  if (burns === null) return null;
  return (
    <svg
      className={css.candle}
      data-lit={burns}
      viewBox="0 0 24 40"
      role="img"
      aria-label={TEXT.grace(burns)}
    >
      <path
        className={css.wax}
        d="M7 19c0-1.6 10-1.6 10 0v15.5H7z M4.5 34.2h15c1 0 1 3.3-.4 3.3H4.9c-1.4 0-1.4-3.3-.4-3.3z"
      />
      <path
        className={css.drop}
        d="M9 20.5v6.2a1.2 1.2 0 0 0 2.4 0v-4.4a1.2 1.2 0 0 1 2.4 0v2.1a1.2 1.2 0 0 0 2.4 0v-4z"
      />
      <path className={css.wick} d="M12 18.4v-3.6" />
      <path
        className={css.flame}
        d="M12 2.5c3 4 4.3 6.2 4.3 8.6a4.3 4.3 0 0 1-8.6 0c0-2.4 1.6-4.4 4.3-8.6z"
      />
    </svg>
  );
}

/** The keys as a list, only in the first practice runs. In the mine they are explained one by one. */
function Hints() {
  const keys = useUi((s) => s.settings.keys);
  const learned = useUi((s) => s.records.runs > 2 || !s.settings.hints || s.hud.place !== '');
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
  items.push([[name(keys.inventory)], TEXT.action.inventory]);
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

function BigWords({ id, text, sub, kind }: Banner) {
  useOnce(id, 2.3);
  return (
    <div className={`${css.banner} ${kind === 'danger' ? css.danger : ''}`} role="status">
      <h2>{text}</h2>
      <Twig />
      {sub && <small>{sub}</small>}
    </div>
  );
}

function Line({ id, text }: Toast) {
  // As long as its animation in world.module.css
  useOnce(id, 3.6);
  return (
    <p className={world.toast} role="status">
      {text}
    </p>
  );
}

/** The first sentences about a new stage. They wait until its name is gone. */
function Tidings({ id, text }: Toast) {
  const stay = readingTime(text) + 2;
  useOnce(id, stay);
  return (
    <p className={world.tidings} role="status" style={{ animationDuration: `${stay}s` }}>
      {text}
    </p>
  );
}

/** What has just happened. While somebody speaks, news has to wait. */
function News() {
  const banner = useUi((s) => s.banner);
  const toast = useUi((s) => s.toast);
  const tidings = useUi((s) => s.tidings);
  const talking = useUi((s) => s.talk !== null);
  return (
    <>
      {banner && <BigWords key={banner.id} {...banner} />}
      {tidings && !talking && <Tidings key={tidings.id} {...tidings} />}
      {toast && !talking && <Line key={toast.id} {...toast} />}
    </>
  );
}

/** Where each boss changes, as a share of its life. */
const TURNS: Readonly<Record<string, readonly number[]>> = {
  foreman: BOSS_PLANS.foreman.phases,
  warden: BOSS_PLANS.frostWarden.phases,
  flameColossus: BOSS_PLANS.flameColossus.phases,
  ancientRoot: BOSS_PLANS.ancientRoot.phases,
  gravedigger: BOSS_PLANS.gravedigger.phases,
  unquietOne: BOSS_PLANS.unquietOne.phases,
};

/** The life of a boss, at the top of the screen. The marks show where he changes. */
function BossBar() {
  const boss = useUi((s) => s.hud.boss);
  const share = useUi((s) => s.hud.bossHealth);
  const open = useUi((s) => s.hud.bossOpen);
  if (!boss) return null;
  const champion = boss in TEXT.champion ? TEXT.champion[boss as ChampionId] : null;
  const name = champion?.name ?? TEXT.bosses[boss]?.name ?? '';
  return (
    <div key={boss} className={`${css.boss} ${champion ? css.champion : ''} ${open ? css.bossOpen : ''}`}>
      <h2>
        {name}
        {champion && <small>{champion.title}</small>}
      </h2>
      {/* biome-ignore lint/a11y/useSemanticElements: a real <meter> cannot be styled like this bar */}
      <div
        role="meter"
        aria-label={name}
        aria-valuenow={Math.round(share * 100)}
        aria-valuemin={0}
        aria-valuemax={100}
        style={level(share)}
      >
        <span>
          <i className={css.lag} />
          <i className={css.blood} />
        </span>
        {(champion ? CHAMPION.calls : (TURNS[boss] ?? [])).map((at) => (
          <b key={at} className={share <= at ? css.past : ''} style={{ left: `${at * 100}%` }} />
        ))}
      </div>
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

export function Hud({ game }: { game: Game }) {
  const open = useUi((s) => s.hud.place !== '');
  const showFps = useUi((s) => s.settings.showFps);
  const fps = useUi((s) => s.fps);
  return (
    <div className={css.hud}>
      {open && game.world.realm && <WideMap game={game} />}
      <div className={css.vitals}>
        <Move id="heavy" />
        <Move id="dash" />
        <div>
          <Health />
          <Growth />
        </div>
        <Potions />
      </div>
      {!open && <WaveCount />}
      <Siege />
      <Air />
      {open && game.world.realm && <Minimap game={game} />}
      <BossBar />
      {showFps && <div className={css.fps}>{fps} fps</div>}
      <News />
      <RideKeys />
      <Lesson />
      <Talk />
      <div className={css.right}>
        <Finds game={game} />
        <Hints />
      </div>
    </div>
  );
}
