import type { PropPlacement } from '../rooms/types.ts';

const RAD = Math.PI / 180;

/** Does this beam or brace rest on this post? */
const restsOn = (p: PropPlacement, post: PropPlacement): boolean => {
  const a = (p.turn ?? 0) * RAD;
  const reach = p.kind === 'beam' ? 1.6 * (p.stretch?.[0] ?? 1) : 0.6;
  return [-1, 1].some(
    (k) => Math.hypot(p.x + Math.cos(a) * reach * k - post.x, p.z - Math.sin(a) * reach * k - post.z) < 0.7,
  );
};

/** A beam needs both of its posts, and a brace its own. These hang in the air once the posts in `gone` are gone. */
export const fallen = (
  props: readonly PropPlacement[],
  gone: readonly PropPlacement[],
): readonly PropPlacement[] => {
  const posts = gone.filter((p) => p.kind === 'post');
  if (posts.length === 0) return [];
  return props.filter((p) => (p.kind === 'beam' || p.kind === 'brace') && posts.some((o) => restsOn(p, o)));
};
