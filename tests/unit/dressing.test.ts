import { describe, expect, it } from 'vitest';
import type { PropPlacement } from '../../src/content/rooms/types.ts';
import { ROOMS } from '../../src/content/rooms.ts';
import { backed } from '../../src/content/world/furnish.ts';
import { openLevel } from '../../src/sim/realm/layers.ts';

const RAD = Math.PI / 180;
const LEVELS = [1, 2, 3, 4, 5].flatMap((layer) => [
  [layer, 1, 5],
  [layer, 6, 10],
]);

/** How far the nearest post is from a point so many metres along a beam or a brace. */
function toPost(p: PropPlacement, along: number, posts: readonly PropPlacement[]): number {
  const a = (p.turn ?? 0) * RAD;
  return Math.min(
    ...posts.map((o) => Math.hypot(o.x - p.x - Math.cos(a) * along, o.z - p.z + Math.sin(a) * along)),
    99,
  );
}

function hangs(props: readonly PropPlacement[]): string[] {
  const posts = props.filter((p) => p.kind === 'post');
  const out: string[] = [];
  for (const p of props) {
    const at = `${p.kind} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`;
    // The lower end of the model is the right one. It has to lean against the post, not reach into the way.
    if (p.kind === 'brace' && toPost(p, 0.56, posts) > Math.min(0.7, toPost(p, -0.56, posts)))
      out.push(`${at} faces the wrong way or has no post`);
    if (p.kind !== 'beam' || (p.y ?? 0) < 2.5) continue;
    const reach = ((p.stretch?.[0] ?? 1) / 0.3 - 0.35) / 2;
    if (Math.max(toPost(p, reach, posts), toPost(p, -reach, posts)) > 0.8) out.push(`${at} rests on nothing`);
  }
  return out;
}

describe('what stands and hangs in a level', () => {
  it.each(LEVELS)('has a reason to be there: layer %i, levels %i to %i', (layer, from, to) => {
    for (let level = from; level <= to; level++) {
      const { map, field } = openLevel(4, layer, level);
      const wrong = hangs(map.props);
      for (const p of map.props) {
        const at = `${p.kind} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`;
        // Walls of stone are for secret ways only. As decoration somebody would walk right through them.
        if (p.kind === 'rubble') wrong.push(at);
        if (p.kind === 'jungleVines' && !backed(field, p.x, p.z, p.turn ?? 0, 1.4))
          wrong.push(`${at} hangs in the air`);
      }
      expect(wrong, `level ${layer}.${level}`).toEqual([]);
    }
  });

  it('is built the right way in the practice rooms too', () => {
    for (const room of ROOMS.values()) expect(hangs(room.props), room.id).toEqual([]);
  });
});
