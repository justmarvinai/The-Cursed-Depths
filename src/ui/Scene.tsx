import type { Game } from '../app/game.ts';
import { TEXT } from '../content/text/en.ts';
import { LESSON_TEXT, VILLAGE_TEXT } from '../content/text/village.ts';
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
  const { names, roles, next } = VILLAGE_TEXT;
  return (
    <div className={css.talk} role="status">
      <h3>
        {names[talk.who]} <small>{roles[talk.who]}</small>
      </h3>
      <p key={`${talk.who}${talk.line}`}>{talk.text}</p>
      {talk.more && (
        <span>
          {next} <kbd className={shared.key}>{TEXT.keyName(key)}</kbd>
        </span>
      )}
    </div>
  );
}

/** One thing to learn, with its keys. */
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
