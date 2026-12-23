import type { ReactNode } from 'react';
import { Art } from './art.tsx';
import css from './ornaments.module.css';

/** The long spear above a headline. */
export function Spear() {
  return (
    <div className={css.spear} aria-hidden="true">
      <Art name="spearEnd" />
      <i />
      <Art name="spearMiddle" />
      <i />
      <Art name="spearEnd" />
    </div>
  );
}

/** The short spear below a headline. */
export function Twig() {
  return (
    <div className={css.twig} aria-hidden="true">
      <Art name="twigEnd" />
      <i />
      <Art name="twigEnd" />
    </div>
  );
}

const EMBERS = Array.from({ length: 16 }, (_, i) => ({
  left: `${(i * 37 + 11) % 100}%`,
  animationDuration: `${7 + ((i * 5) % 8)}s`,
  animationDelay: `${-((i * 3.1) % 13)}s`,
  scale: String(0.5 + ((i * 7) % 5) * 0.22),
}));

/** Glowing specks that rise from the red bottom of the menus. */
export function Embers() {
  return (
    <div className={css.embers} aria-hidden="true">
      {EMBERS.map((style) => (
        <i key={style.left} style={style} />
      ))}
    </div>
  );
}

/** A window with a skull on top and its name on a plate. */
export function Panel({
  title,
  className,
  children,
  corner,
}: {
  title: string;
  className?: string;
  children: ReactNode;
  corner?: ReactNode;
}) {
  return (
    <section className={`${css.panel} ${className ?? ''}`} role="dialog" aria-label={title}>
      <Art name="crest" className={css.crest} />
      {corner}
      <h2 className={css.plaque}>{title}</h2>
      {children}
    </section>
  );
}
