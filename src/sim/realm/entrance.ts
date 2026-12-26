import type { DoorSpot } from '../../content/map.ts';
import { ENTRANCE } from '../../content/realm.ts';
import type { World } from '../world.ts';

/** The first steps behind a door. The hero comes out of the dark by themselves, and the door falls shut. */
export class Entrance {
  /** The hero still walks on their own. */
  walks = false;
  /** 1: the door behind the hero stands wide open, 0: it is shut. */
  open = 0;
  private door: DoorSpot | null = null;
  private shuts = false;
  private left = 0;

  /** `shuts`: nobody goes back through here without asking for it. */
  begin({ player, field }: World, door: DoorSpot, shuts: boolean): void {
    this.door = door;
    this.shuts = shuts;
    this.walks = true;
    this.left = ENTRANCE.most;
    this.open = 1;
    if (shuts) field.setClosed(door.id, false);
    player.place(door.x, door.z - ENTRANCE.behind);
  }

  step(world: World, dt: number): void {
    const { door } = this;
    if (!door) return;
    if (this.walks) {
      this.left -= dt;
      if (world.player.z < door.z + ENTRANCE.ahead && this.left > 0) return;
      this.walks = false;
      // Whatever held the hero up: they never stay behind the door.
      if (world.player.z < door.z + ENTRANCE.ahead) world.player.place(door.x, door.z + ENTRANCE.ahead);
      if (!this.shuts) {
        this.door = null;
        return;
      }
      world.field.setClosed(door.id, true);
      world.emit({ type: 'shutBehind', x: door.x, z: door.z });
    }
    this.open = Math.max(this.open - dt / ENTRANCE.shuts, 0);
    if (this.open === 0) this.door = null;
  }
}
