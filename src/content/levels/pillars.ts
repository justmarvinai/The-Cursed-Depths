import type { PropPlacement } from '../rooms/types.ts';
import type { Kit } from './kits.ts';
import { LEVEL } from './numbers.ts';
import type { Site } from './site.ts';

/**
 * Cracked pillars that a heavy blow brings down. They stand in the open, where enemies come together, with
 * room on all sides.
 */
export function raise(site: Site, kit: Kit, props: PropPlacement[]): void {
  const { rng } = site;
  const [least, most] = LEVEL.pillars;
  for (let n = rng.int(least, most); n > 0; n--) {
    const at = site.ground(1.75, 1.5);
    if (!at) return;
    site.take(...at, 1.5);
    props.push({
      kind: kit.pillar,
      x: at[0],
      z: at[1],
      turn: rng.range(0, 360),
      scale: rng.range(0.94, 1.08),
    });
  }
}
