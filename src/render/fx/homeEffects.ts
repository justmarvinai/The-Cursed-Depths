import type { PartId } from '../../content/village/finale.ts';
import { FINALE } from '../../content/village/finale.ts';
import type { SimEvent } from '../../sim/core/events.ts';
import type { ModelLibrary } from '../models/library.ts';
import { DUST, type Emitter, PALE, type Rgb, r } from './emitter.ts';
import { Procession } from './procession.ts';

/** What the picture has to know about the end of the story. */
export interface FinalScene {
  part: PartId;
  /** Seconds since this part began. */
  t: number;
  /** How far the purple light has gone out, in metres. */
  calm: number;
  /** 0 is night, 1 is morning. */
  dawn: number;
  /** The hero is not in the picture. */
  alone: boolean;
}

const DAY: Rgb = [3.2, 1.9, 0.7];

/** The last scene: nine souls who go home, the light that goes out behind them, and the stones that let go. */
export class HomeEffects {
  readonly procession: Procession;
  private readonly fx: Emitter;

  constructor(fx: Emitter, library: ModelLibrary) {
    this.fx = fx;
    this.procession = new Procession(library);
  }

  handle(e: SimEvent): boolean {
    if (e.type !== 'finale') return false;
    this.scene(e);
    return true;
  }

  private scene({ what, x, z }: Extract<SimEvent, { type: 'finale' }>): void {
    const { fx } = this;
    const { lights, camera } = fx;
    switch (what) {
      case 'dark':
        lights.flash(x, 2.4, z, 0xd8e4ff, 34, 1.6);
        fx.motes(x, 0.5, z, 50, 2.4, 1.4, PALE, 2.6, 0.06);
        break;
      case 'souls':
        fx.motes(x, 0.2, z, 60, 4.5, 1.1, PALE, 2.8, 0.06);
        break;
      case 'home':
        fx.motes(x, 0.8, z, 30, 0.8, 0.7, DAY, 2.6, 0.05);
        break;
      case 'sunrise':
        break;
      case 'knock':
        camera.shake(0.12);
        fx.dust(x, 1.5, z + 0.4, 6, 1.3, 0.5, 0.45, DUST, 0.45, 1.3);
        break;
      case 'stones':
        camera.shake(0.55);
        for (let i = 0; i < 6; i++) {
          const ox = r(-1.5, 1.5);
          fx.dust(x + ox, r(0.1, 1.6), z + 0.5, 16, 1, 3, 0.85, DUST, 0.6, 2.2);
          fx.chunks(fx.debris, x + ox, r(0.4, 1.8), z + 0.3, 0, 9, 4.4, 1.4);
        }
        break;
    }
  }

  update(scene: FinalScene | null, dt: number): void {
    const { procession, fx } = this;
    if (!scene) {
      procession.hide();
      return;
    }
    procession.update(FINALE[scene.part].walks, scene.t, scene.dawn, dt);
    const color = scene.dawn > 0.4 ? DAY : PALE;
    for (const { x, y, z, w } of procession.at) {
      if (w < 0.05) continue;
      // Whoever goes with the sun leaves a lot of light behind.
      const going = scene.dawn > 0 && w < 0.95 ? 42 : 7;
      if (Math.random() < dt * going) fx.motes(x, y + r(0.2, 1.6), z, 1, 0.32, 0.6, color, 1.6, 0.045);
    }
    const { lamp } = procession;
    if (lamp.w > 0.05) fx.flare(lamp.x, lamp.y, lamp.z, 0.26, [2.2, 1.4, 0.6], 0.05, 0.4 * lamp.w);
  }
}
