import * as THREE from 'three';
import { FORGE } from '../../content/forge.ts';
import type { SimEvent } from '../../sim/core/events.ts';
import type { Soul } from '../../sim/quests/quest.ts';
import type { World } from '../../sim/world.ts';
import { HumanPerson } from '../characters/personActor.ts';
import { createSculptMaterial } from '../materials/sculptMaterial.ts';
import type { ModelLibrary } from '../models/library.ts';
import { castSimpleShadow } from '../models/shadowRange.ts';

/** Nobody sees her from further away. */
const FAR = 22;

/** Runa at the anvil behind the hall. She comes when she has somebody to thank. */
export class SmithView {
  readonly group = new THREE.Group();
  /** The hammer meets the steel. */
  onStrike: (x: number, y: number, z: number) => void = () => undefined;
  private readonly runa: HumanPerson;
  private readonly state: { soul: Soul; home: number; said: number };
  private here = false;
  /** Seconds since the last blow. */
  private clock = 0;

  constructor(library: ModelLibrary, material: THREE.Material, detail: THREE.Texture) {
    const hammer = new THREE.Mesh(library.get('runaHammer').geometry, material);
    hammer.castShadow = true;
    castSimpleShadow(hammer);
    this.runa = new HumanPerson(library, 'runa', createSculptMaterial(detail, 0.25), hammer);
    this.state = {
      soul: { x: 0, z: 0, facing: 0, speed: 0, mood: 'works', seen: 1 },
      ...{ home: -1, said: 99 },
    };
    this.group.add(this.runa.group);
    this.group.name = 'smith';
  }

  handle(e: SimEvent): void {
    // The rules count the blows, so that everybody hears what they see.
    if (e.type === 'anvil') this.strike(e.x, e.z);
    else if (e.type === 'forged') this.clock = FORGE.beat;
  }

  private strike(x: number, z: number): void {
    this.clock = 0;
    this.onStrike(x, 1.12, z);
  }

  update(world: World, dt: number): void {
    const { realm, player: p } = world;
    const spot = realm?.forge ?? null;
    const near = spot !== null && p.pick && Math.hypot(spot.x - p.x, spot.z - p.z) < FAR;
    this.group.visible = near;
    if (!spot || !near) {
      this.here = false;
      return;
    }
    const { soul } = this.state;
    [soul.x, soul.z] = spot.smith;
    soul.facing = Math.atan2(spot.x - soul.x, spot.z - soul.z);
    if (!this.here) this.runa.begin(this.state);
    this.here = true;
    this.clock += dt;
    // While the window is open, the rules stand still. She does not.
    if (this.clock > FORGE.beat * 1.04) this.strike(spot.x, spot.z);
    this.runa.beat = (this.clock / FORGE.beat) % 1;
    this.runa.update(this.state, dt);
  }
}
