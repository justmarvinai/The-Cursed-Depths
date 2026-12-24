import { PLAYER } from '../../content/balance.ts';
import type { Element } from '../../content/hazards.ts';
import { angleOf, dirX, dirZ } from '../../shared/math.ts';
import type { World } from '../world.ts';

/** Where roots come out of the ground: a ring around a point, a circle, or a lane that begins somewhere. */
export type SpearShape =
  | { kind: 'ring'; x: number; z: number; from: number; to: number }
  | { kind: 'spot'; x: number; z: number; radius: number }
  | { kind: 'lane'; x: number; z: number; angle: number; length: number; half: number };

export interface Spears {
  id: number;
  shape: SpearShape;
  /** Seconds until they come, and how many it was in the beginning. */
  wait: number;
  warn: number;
  damage: number;
  /** Strong enough to throw somebody over. */
  heavy: boolean;
  /** Roots by default. The last boss tears the floor with something else. */
  element: Element | null;
}

/** Is this point inside, seen by somebody this thick? */
export function inSpears(s: SpearShape, x: number, z: number, thick: number): boolean {
  const dx = x - s.x;
  const dz = z - s.z;
  switch (s.kind) {
    case 'ring': {
      const d = Math.hypot(dx, dz);
      return d > s.from - thick && d < s.to + thick;
    }
    case 'spot':
      return Math.hypot(dx, dz) < s.radius + thick;
    case 'lane': {
      const along = dx * dirX(s.angle) + dz * dirZ(s.angle);
      const across = Math.abs(dx * dirZ(s.angle) - dz * dirX(s.angle));
      return along > -thick && along < s.length + thick && across < s.half + thick;
    }
  }
}

/** Roots that strike from below. The ground breaks open first, so everybody can see where. */
export class SpearField {
  readonly list: Spears[] = [];
  private nextId = 1;

  call(
    world: World,
    shape: SpearShape,
    warn: number,
    damage: number,
    heavy = false,
    element: Element | null = null,
  ): void {
    const s: Spears = { id: this.nextId++, shape, wait: warn, warn, damage, heavy, element };
    this.list.push(s);
    world.emit({ type: 'spears', spears: s.id, shape, duration: warn, dark: element === 'shadow' });
  }

  step(world: World, dt: number): void {
    const p = world.player;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const s = this.list[i];
      s.wait -= dt;
      if (s.wait > 0) continue;
      this.list.splice(i, 1);
      const { shape, element } = s;
      const dark = element === 'shadow';
      world.emit({ type: 'spearsUp', spears: s.id, shape, x: shape.x, z: shape.z, dark });
      if (p.state === 'dead' || !inSpears(s.shape, p.x, p.z, PLAYER.radius * 0.35)) continue;
      const lane = s.shape.kind === 'lane';
      const d = Math.hypot(p.x - s.shape.x, p.z - s.shape.z);
      const angle = !lane && d > 0.1 ? angleOf(p.x - s.shape.x, p.z - s.shape.z) : p.facing + Math.PI;
      p.takeHit(world, s.damage, angle, s.heavy, element ? { element } : undefined);
    }
  }

  clear(): void {
    this.list.length = 0;
  }
}
