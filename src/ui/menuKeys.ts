import { type RefObject, useEffect, useRef } from 'react';

/** Menus can be used with the arrow keys. The first button is ready from the start. */
export function useMenuKeys<T extends HTMLElement>(first = true): RefObject<T | null> {
  const ref = useRef<T | null>(null);
  useEffect(() => {
    const buttons = (): HTMLButtonElement[] => [
      ...(ref.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? []),
    ];
    if (first) buttons()[0]?.focus();
    const move = (e: KeyboardEvent): void => {
      const step =
        e.code === 'ArrowDown' || e.code === 'KeyS' ? 1 : e.code === 'ArrowUp' || e.code === 'KeyW' ? -1 : 0;
      if (step === 0) return;
      const all = buttons();
      if (all.length === 0) return;
      const now = all.indexOf(document.activeElement as HTMLButtonElement);
      all[now < 0 ? 0 : (now + step + all.length) % all.length].focus();
      e.preventDefault();
    };
    window.addEventListener('keydown', move);
    return () => window.removeEventListener('keydown', move);
  }, [first]);
  return ref;
}
