import { BACK_AGAIN, CARRIES, EMPTY_HANDS, SIEGE_TEXT } from '../content/text/works.ts';
import type { SimEvent } from '../sim/core/events.ts';
import type { World } from '../sim/world.ts';
import { hint } from '../ui/store.ts';

/** Which wave it is and how many still stand, one line each. */
export function siegeLine({ works: { siege } }: World): string {
  if (!siege?.active) return '';
  const { waves } = siege.spot;
  const rest = siege.phase === 'intro' ? SIEGE_TEXT.next : SIEGE_TEXT.left(Math.max(1, siege.left));
  return `${SIEGE_TEXT.wave(Math.min(siege.wave + 1, waves.length), waves.length)}\n${rest}`;
}

/** Machines that have something to say. Those that change a level for good are saved at once. */
export function machine(e: Extract<SimEvent, { type: 'work' }>, world: World): 'save' | null {
  const { kind, what, part } = e;
  if (kind === 'relic' && what === 'taken') {
    const altar = world.works.parts.find((p) => p.spot.kind === 'altar' && p.spot.needs.includes(part))?.spot;
    if (altar?.kind === 'altar')
      hint(CARRIES(altar.needs.filter((id) => world.works.solved(id)).length, altar.needs.length));
    return 'save';
  }
  if (kind === 'altar' && what === 'empty') hint(EMPTY_HANDS);
  else if (kind === 'lever' && what === 'on') {
    const spot = world.works.parts.find((p) => p.id === part)?.spot;
    if (spot?.kind === 'lever' && spot.resets) hint(BACK_AGAIN);
  }
  return what === 'done' || what === 'solved' ? 'save' : null;
}
