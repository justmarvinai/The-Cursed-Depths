import { HORDE } from '../../content/realm.ts';
import { planEncounter } from '../run/encounter.ts';
import type { World } from '../world.ts';
import { Part } from './part.ts';
import type { Works } from './works.ts';

/** Somebody waits behind the wall for a wrong step, or for the treasure to be taken. */
export class Brood extends Part<'brood'> {
  override get lasts(): boolean {
    return true;
  }

  override get rests(): boolean {
    return false;
  }

  override step(world: World, works: Works, dt: number): void {
    super.step(world, works, dt);
    if (this.on || !works.is(this.spot.when)) return;
    this.on = true;
    this.since = 0;
    const { kinds, budget, radius } = this.spot;
    const crowd = HORDE.waves(world.danger);
    const groups = planEncounter(world.encounterRng, { budget: budget * crowd, crowd, kinds, elite: false });
    let n = 0;
    for (const g of groups)
      for (let i = 0; i < g.count; i++) {
        const a = n++ * 2.4;
        const r = radius * (0.35 + 0.65 * ((n * 0.37) % 1));
        const at = { x: this.x + Math.sin(a) * r, z: this.z + Math.cos(a) * r };
        world.field.resolve(at, 0.6, false, true);
        world.spawn(g.kind, at.x, at.z, { floor: world.floor });
      }
    this.say(world, 'comes');
  }
}
