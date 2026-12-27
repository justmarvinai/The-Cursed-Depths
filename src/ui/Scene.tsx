import type { Game } from '../app/game.ts';
import { TEXT } from '../content/text/en.ts';
import { LESSON_TEXT, VILLAGE_TEXT } from '../content/text/village.ts';
import { RIDE_DOES, RIDE_KEYS } from '../content/text/works.ts';
import shared from './ornaments.module.css';
import css from './scene.module.css';
import { useUi } from './store.ts';

/** Black bars and one line for every picture of the opening. */
export function Scene({ game }: { game: Game }) {
  const scene = useUi((s) => s.scene);
  const set = useUi((s) => s.set);
  if (!scene) return null;
  return (
    <div
      className={`${css.scene} ${scene.out ? css.out : ''}`}
      onAnimationEnd={(e) => {
        if (scene.out && e.target === e.currentTarget) set({ scene: null });
      }}
    >
      <p key={scene.line} role="status">
        {scene.line}
      </p>
      {!scene.out && (
        <button type="button" onClick={() => game.skipScene()}>
          {VILLAGE_TEXT.skip} <kbd className={shared.key}>{TEXT.keyName('Space')}</kbd>
        </button>
      )}
    </div>
  );
}

/** What somebody says, at the bottom of the screen. The game goes on, and walking away ends it. */
export function Talk() {
  const talk = useUi((s) => s.talk);
  const key = useUi((s) => s.settings.keys.interact);
  if (!talk) return null;
  return (
    <div className={css.talk} role="status">
      <h3>
        {talk.name} <small>{talk.role}</small>
      </h3>
      <p key={talk.key}>{talk.text}</p>
      {talk.more && (
        <span>
          {VILLAGE_TEXT.next} <kbd className={shared.key}>{TEXT.keyName(key)}</kbd>
        </span>
      )}
    </div>
  );
}

/** One thing to learn, with its keys. */
/** Every vehicle says which key does what, each time somebody climbs on. */
export function RideKeys() {
  const ride = useUi((s) => s.hud.ride);
  const keys = useUi((s) => s.settings.keys);
  if (!ride) return null;
  const { name, steer } = RIDE_KEYS[ride];
  const key = TEXT.keyName;
  const does: [string[], string][] = [
    [[keys.up, keys.left, keys.down, keys.right].map(key), steer],
    [[key(keys.dash)], RIDE_DOES.duck],
    [[key(keys.attack)], RIDE_DOES.strike],
  ];
  return (
    <div key={ride} className={css.rideKeys} role="status" data-ride={ride}>
      <strong>{name}</strong>
      <ul>
        {does.map(([list, what]) => (
          <li key={what}>
            {list.map((k) => (
              <kbd key={k} className={shared.key}>
                {k}
              </kbd>
            ))}
            {what}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Lesson() {
  const lesson = useUi((s) => s.lesson);
  const talking = useUi((s) => s.talk !== null);
  const keys = useUi((s) => s.settings.keys);
  if (!lesson || talking) return null;
  return (
    <div key={lesson.id} className={css.lesson} role="status" data-lesson={lesson.id}>
      <span>
        {lesson.keys.map((k) => (
          <kbd key={k} className={shared.key}>
            {TEXT.keyName(keys[k])}
          </kbd>
        ))}
      </span>
      {LESSON_TEXT[lesson.id]}
    </div>
  );
}
