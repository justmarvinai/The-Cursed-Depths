import type { AudioEngine } from '../audio/audioEngine.ts';
import type { SoundName } from '../audio/sounds.ts';
import { type Screen, useUi } from '../ui/store.ts';

const TOUCHABLE = 'button, input, [role="option"], [role="slider"], a';
/** Screens that open like a book and close again. */
const BOOKS: ReadonlySet<Screen> = new Set([
  'paused',
  'camp',
  'map',
  'quests',
  'hero',
  'trader',
  'forge',
  'found',
]);

/** Small sounds for every button, slider and page, without a word about it in the components. */
export function menuSounds(ui: HTMLElement, audio: AudioEngine): void {
  const play = (name: SoundName, gain = 1): void => audio.play(name, { menu: true, gain });
  const touched = (e: Event): Element | null => {
    const at = e.target instanceof Element ? e.target.closest(TOUCHABLE) : null;
    return at?.matches(':disabled') ? null : at;
  };
  let under: Element | null = null;
  ui.addEventListener('pointerover', (e) => {
    const at = touched(e);
    if (at && at !== under) play('menuMove');
    under = at;
  });
  ui.addEventListener('focusin', (e) => {
    const at = touched(e);
    if (at !== under && at?.matches(':focus-visible')) play('menuMove');
  });
  // Before the click does its work, because that may take the button away.
  ui.addEventListener('click', (e) => touched(e) && play('menuPick'), { capture: true });

  useUi.subscribe((now, before) => {
    const [is, was] = [BOOKS.has(now.screen), BOOKS.has(before.screen)];
    if (now.screen !== before.screen && (is || was)) {
      if (is) play('menuOpen');
      else if (now.screen === 'playing') play('menuClose');
    } else if (now.settingsOpen !== before.settingsOpen) play(now.settingsOpen ? 'menuOpen' : 'menuClose');
    // Whoever moves a slider wants to hear what it does.
    const [a, b] = [now.settings, before.settings];
    if (a === b) return;
    if (a.effects !== b.effects) audio.play('hit');
    if (a.interface !== b.interface) play('menuPick');
  });
}
