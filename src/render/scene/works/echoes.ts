import * as THREE from 'three';
import { clamp, lerp } from '../../../shared/math.ts';
import type { Soul } from '../../../sim/quests/quest.ts';
import type { World } from '../../../sim/world.ts';
import { HumanPerson } from '../../characters/personActor.ts';
import type { ModelLibrary } from '../../models/library.ts';
import { groundHeight } from '../ground.ts';
import { GLYPH, type GlyphField } from './glyphs.ts';

const VIOLET = new THREE.Color(0xb06cff);
/** So many steps of the way can be seen: where the echo will walk next. */
const STEPS = 14;

/** Somebody who walks where the hero walked a moment ago. */
export class EchoView {
  readonly group = new THREE.Group();
  /** Its light: place and strength. */
  readonly lamp = new THREE.Vector4(0, -50, 0, 0);
  private readonly person: HumanPerson;
  private readonly soul = {
    ...{ x: 0, z: 0, px: 0, pz: 0, facing: 0, speed: 0 },
    ...{ mood: 'walks', seen: 0 },
  } as Soul;
  private shown = '';

  constructor(library: ModelLibrary) {
    this.person = new HumanPerson(library, 'miner', undefined, undefined, VIOLET);
    this.group.add(this.person.group);
    this.person.group.visible = false;
    this.person.shine = 1.5;
  }

  update({ works }: World, alpha: number, dt: number, glyphs: GlyphField): void {
    const echo = works.echoes.find((e) => e.on || e.amount > 0.02);
    this.lamp.w = 0;
    this.person.group.visible = echo !== undefined;
    if (!echo) {
      this.shown = '';
      return;
    }
    const { soul } = this;
    soul.x = lerp(echo.px, echo.x, alpha);
    soul.z = lerp(echo.pz, echo.z, alpha);
    soul.facing = echo.facing;
    soul.speed = echo.speed;
    soul.mood = echo.speed > 0.3 ? 'walks' : 'stands';
    soul.seen = clamp(echo.amount * 1.15, 0, 1);
    const state = { soul, home: -1, said: 99 };
    if (this.shown !== echo.id) this.person.begin(state);
    this.shown = echo.id;
    this.person.update(state, dt);
    this.lamp.copy(this.person.light);
    glyphs.put(
      GLYPH.ring,
      soul.x,
      groundHeight(soul.x, soul.z) + 0.04,
      soul.z,
      0.62,
      0,
      Math.PI / 2,
      [1.05, 0.45, 2.1],
      echo.amount * 0.75,
    );
    // Its next steps lie on the ground like footprints.
    for (let i = 1; i <= STEPS; i++) {
      const at = echo.ahead(i / STEPS);
      if (!at) continue;
      const fade = (1 - i / (STEPS + 1)) * echo.amount;
      glyphs.put(
        GLYPH.full,
        at[0],
        groundHeight(at[0], at[1]) + 0.03,
        at[1],
        0.075,
        0,
        Math.PI / 2,
        [1.1, 0.5, 2.4],
        fade * 0.5,
      );
    }
  }
}
