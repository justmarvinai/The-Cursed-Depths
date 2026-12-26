import * as THREE from 'three';
import type { Skin } from '../../../content/works/types.ts';
import { smoothstep } from '../../../shared/math.ts';
import type { Soul } from '../../../sim/quests/quest.ts';
import type { AnyPart, Works } from '../../../sim/works/works.ts';
import { HumanPerson } from '../../characters/personActor.ts';
import type { PersonBody } from '../../characters/personStyles.ts';
import type { ModelLibrary } from '../../models/library.ts';
import { castSimpleShadow } from '../../models/shadowRange.ts';
import { groundHeight } from '../ground.ts';

/** What holds somebody, in each stage. `sinks`: metres it goes down while somebody digs. */
const HOLDS: Readonly<Record<Skin, { models: readonly string[]; sinks: number; melts: number }>> = {
  mine: { models: ['workHeap', 'workBeams'], sinks: 1.15, melts: 0 },
  wild: { models: ['workRoots'], sinks: 2.2, melts: 0 },
  frost: { models: ['workIce'], sinks: 0, melts: 1 },
  lava: { models: ['workHeap'], sinks: 1.15, melts: 0 },
  tomb: { models: ['workShackles'], sinks: 0, melts: 0 },
};
const BODIES: readonly PersonBody[] = ['miner', 'woman', 'elder', 'boy', 'granny', 'child'];
/** Seconds that somebody stays to say thanks, and until they have gone home. */
const STAYS = 3.4;
const GOES = 2.6;
const FAR = 26;

interface Captive {
  part: AnyPart;
  covers: THREE.Mesh[];
  person: HumanPerson;
  soul: Soul;
}

/** Miners who have been under the stones, in the ice or among the roots since the curse came. */
export class Captives {
  readonly group = new THREE.Group();
  /** The light of the closest one: place and strength. */
  readonly lamp = new THREE.Vector4(0, -50, 0, 0);
  private readonly library: ModelLibrary;
  private readonly material: THREE.Material;
  private readonly pool = new Map<PersonBody, HumanPerson[]>();
  private list: Captive[] = [];
  private look = HOLDS.mine;

  constructor(library: ModelLibrary, material: THREE.Material) {
    this.library = library;
    this.material = material;
    // One is there from the start, so nothing has to be prepared later.
    this.give('miner', this.take('miner'));
  }

  private take(body: PersonBody): HumanPerson {
    const free = this.pool.get(body)?.pop();
    if (free) return free;
    const made = new HumanPerson(this.library, body);
    made.group.visible = false;
    this.group.add(made.group);
    return made;
  }

  private give(body: PersonBody, person: HumanPerson): void {
    person.group.visible = false;
    this.pool.set(body, [...(this.pool.get(body) ?? []), person]);
  }

  place(works: Works, skin: Skin): void {
    for (const { covers, person, part } of this.list) {
      for (const mesh of covers) this.group.remove(mesh);
      this.give(bodyOf(part), person);
    }
    this.look = HOLDS[skin];
    this.list = works.parts
      .filter((p) => p.spot.kind === 'captive')
      .map((part) => {
        const covers = this.look.models.map((name) => {
          const mesh = new THREE.Mesh(this.library.get(name).geometry, this.material);
          mesh.castShadow = mesh.receiveShadow = true;
          castSimpleShadow(mesh);
          mesh.rotation.y = part.angle + part.x;
          this.group.add(mesh);
          return mesh;
        });
        const soul: Soul = {
          ...{ x: part.x, z: part.z, px: part.x, pz: part.z, facing: part.angle, speed: 0 },
          ...{ mood: 'cowers', seen: 0.85 },
        } as Soul;
        const person = this.take(bodyOf(part));
        person.begin({ soul, home: -1, said: 99 });
        return { part, covers, person, soul };
      });
  }

  update(works: Works, x: number, z: number, dt: number): void {
    this.lamp.w = 0;
    let near = 14;
    for (const { part, covers, person, soul } of this.list) {
      const gone = part.on ? part.since : 0;
      const close = Math.hypot(part.x - x, part.z - z) < FAR;
      const k = part.on ? 1 : part.amount;
      covers.forEach((mesh, i) => {
        const { sinks, melts } = this.look;
        mesh.visible = close && (sinks > 0 || melts > 0 ? k < 1 : true);
        const shake = k > 0 && k < 1 ? Math.sin(works.clock * 60 + i) * 0.012 : 0;
        mesh.position.set(part.x + shake, groundHeight(part.x, part.z) - k * sinks, part.z);
        mesh.scale.set(1 - k * melts * 0.4, Math.max(0.02, 1 - k * melts), 1 - k * melts * 0.4);
      });
      const there = close && gone < STAYS + GOES;
      person.group.visible = there;
      if (!there) continue;
      // They turn to whoever has dug them out, thank them, and go home.
      if (part.on) soul.facing = Math.atan2(x - part.x, z - part.z);
      soul.mood = part.on ? 'stands' : 'cowers';
      soul.seen = 1 - smoothstep(STAYS, STAYS + GOES, gone);
      person.update({ soul, home: gone > STAYS ? gone - STAYS : -1, said: part.on ? gone : 99 }, dt);
      const d = Math.hypot(part.x - x, part.z - z);
      if (d < near) {
        near = d;
        this.lamp.copy(person.light);
      }
    }
  }
}

function bodyOf({ spot }: AnyPart): PersonBody {
  return BODIES[(spot.kind === 'captive' ? spot.who : 0) % BODIES.length];
}
