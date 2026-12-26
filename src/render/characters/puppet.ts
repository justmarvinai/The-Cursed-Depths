import type * as THREE from 'three';
import type { EnemyKind } from '../../content/enemies.ts';
import { Enemy, type EnemyState } from '../../sim/entities/enemy.ts';
import type { World } from '../../sim/world.ts';
import type { ModelLibrary } from '../models/library.ts';
import { groundHeight } from '../scene/ground.ts';
import { createEnemyActor } from './enemyActors.ts';
import type { EnemyActor } from './enemyLook.ts';

/** Everything that a body asks the world for when it is made. The real world must not notice puppets. */
const STAGE = {
  layer: 1,
  floor: 0,
  look: 1,
  player: { x: 0, z: 0 },
  aiRng: { range: (a: number, b: number) => (a + b) / 2, sign: () => 1 },
  emit: () => {},
} as unknown as World;

/** The body of an enemy without a life of its own. Rides show those who only fly past in this way. */
export class Puppet {
  readonly actor: EnemyActor;
  private readonly body: Enemy;
  private shown = false;

  constructor(kind: EnemyKind, library: ModelLibrary, detail: THREE.Texture, parent: THREE.Group) {
    this.body = new Enemy(STAGE, 7, kind, 0, 0);
    this.body.cooldown = 99;
    this.actor = createEnemyActor(kind, library, detail);
    this.actor.group.visible = false;
    parent.add(this.actor.group);
  }

  hide(): void {
    this.shown = false;
    this.actor.group.visible = false;
  }

  /** `speed`: how fast it seems to move. `since`: seconds since it has died, or nothing. */
  show(
    at: { x: number; z: number; angle: number },
    height: number,
    speed: number,
    since: number | null,
    dt: number,
  ): void {
    const e = this.body;
    const state: EnemyState = since === null ? 'approach' : 'dead';
    if (!this.shown) {
      e.enter('approach');
      e.pfacing = e.facing = at.angle;
      this.actor.begin(e);
    }
    if (e.state !== state) {
      e.enter(state);
      this.actor.hit(at.angle, e.facing, 12);
    }
    this.shown = true;
    e.t = e.pt = since ?? e.t + dt;
    e.x = e.px = at.x;
    e.z = e.pz = at.z;
    e.facing = e.pfacing = at.angle;
    e.vx = Math.sin(at.angle) * speed;
    e.vz = Math.cos(at.angle) * speed;
    const { group } = this.actor;
    group.visible = true;
    // The body stands on the ground by itself. Whoever rides stands higher.
    group.position.y = height - groundHeight(at.x, at.z);
    this.actor.update(e, 1, dt);
  }
}
