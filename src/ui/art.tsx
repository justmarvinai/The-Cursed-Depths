import { RARITY_COLOR } from '../content/items/look.ts';
import { type ArtName, DRAWINGS } from './forge/drawings.ts';
import { reticle } from './forge/frames.ts';

const urls = {} as Record<ArtName, string>;

/** Draws all pictures once. Styles reach them as `var(--art-name)`, components with `<Art>`. */
export function forgeArt(root: HTMLElement): void {
  for (const name of Object.keys(DRAWINGS) as ArtName[]) {
    const url = URL.createObjectURL(new Blob([DRAWINGS[name]()], { type: 'image/svg+xml' }));
    urls[name] = url;
    root.style.setProperty(`--art-${name}`, `url("${url}")`);
    // Loaded now, so that nothing pops in later.
    new Image().src = url;
  }
  for (const [rarity, color] of Object.entries(RARITY_COLOR))
    root.style.setProperty(`--${rarity}`, `#${color.toString(16).padStart(6, '0')}`);
  const pointer = `data:image/svg+xml,${encodeURIComponent(reticle())}`;
  root.style.setProperty('--art-reticle', `url("${pointer}")`);
}

/** One picture. It never carries meaning of its own: the element around it has the words. */
export function Art({ name, className }: { name: ArtName; className?: string }) {
  return <img src={urls[name]} alt="" draggable={false} className={className} />;
}
