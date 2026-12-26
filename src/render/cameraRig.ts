import { clamp, damp, dirX, dirZ, lerp } from '../shared/math.ts';
import { noise3 } from '../shared/noise.ts';
import { type Stage, TILT } from './stage.ts';

/** How the camera steps back for the hall of a large boss. */
interface Wide {
  zoom: number;
  /** How steep it looks down, in radians. */
  tilt: number;
  /** Share of the hero's way that it follows. */
  follows: number;
  /** Metres that its middle lies further up in the picture. */
  up: number;
}
export const WIDE = {
  /** A giant at the upper edge: seen from below, and the camera hardly moves. */
  giant: { zoom: 0.68, tilt: (44 * Math.PI) / 180, follows: 0.3, up: 4.3 },
  /** Something in the middle that the hero runs around: everything around it has to be seen. */
  middle: { zoom: 0.7, tilt: (60 * Math.PI) / 180, follows: 0.46, up: 1.5 },
} as const satisfies Record<string, Wide>;

/** On a ride: metres that the camera looks ahead, and how far it steps back. */
const AHEAD = { x: 7.6, z: 6.4, low: 0.6, zoom: 0.8 } as const;

/** Follows the hero, looks a little ahead to where the player aims, and shakes with every impact. */
export class CameraRig {
  /** 0 to 1, from the settings. */
  shakeScale = 1;
  zoom = 1;
  /** How steep the camera looks down, in radians. The opening scene comes closer to the ground. */
  tilt = TILT;
  /** A fixed view, used behind the title. Null follows the hero. */
  focus: { x: number; z: number } | null = null;
  /** Something so important that the camera looks at it as well. */
  drawn: { x: number; z: number } | null = null;
  /** A boss in the middle of a fight. The camera keeps it in the picture. */
  foe: { x: number; z: number } | null = null;
  /** The middle of a hall whose boss is so large that the camera steps back and looks up at it. */
  stand: { x: number; z: number; view: Wide } | null = null;
  private wide = 0;
  private lastStand: { x: number; z: number; view: Wide } = { x: 0, z: 0, view: WIDE.giant };
  private lean = 0;
  private lastFoe = { x: 0, z: 0 };
  private pull = 0;
  private last = { x: 0, z: 0 };
  /** Direction of a ride, and how much of it there is. The camera looks far ahead then. */
  lead: { x: number; z: number; on: number } | null = null;
  /** Small practice rooms keep the camera near their middle. */
  roomy = false;
  private x = 0;
  private z = 0;
  private trauma = 0;
  private kickX = 0;
  private kickZ = 0;
  private punch = 0;
  private time = 0;

  snap(x: number, z: number): void {
    this.x = this.focus?.x ?? this.clampX(x);
    this.z = this.focus?.z ?? this.clampZ(z);
    this.trauma = this.kickX = this.kickZ = this.punch = this.pull = this.lean = this.wide = 0;
  }

  shake(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  /** A short push in one direction, in metres. */
  kick(angle: number, amount: number): void {
    this.kickX += dirX(angle) * amount;
    this.kickZ += dirZ(angle) * amount;
  }

  /** Quick zoom towards the action. */
  hit(amount: number): void {
    this.punch = Math.max(this.punch, amount);
  }

  private clampX(x: number): number {
    return this.roomy ? x : clamp(x, -3.4, 3.4);
  }

  /** Far enough down that the hero never stands behind the bar at the bottom of the screen. */
  private clampZ(z: number): number {
    return this.roomy ? z : clamp(z, -2.4, 3.4);
  }

  update(stage: Stage, x: number, z: number, aimX: number, aimZ: number, dt: number): void {
    this.time += dt;
    const ahead = 0.16;
    const share = this.roomy ? 1 : 0.72;
    this.pull += ((this.drawn ? 0.55 : 0) - this.pull) * damp(2.2, dt);
    if (this.drawn) this.last = this.drawn;
    this.lean += ((this.foe ? 1 : 0) - this.lean) * damp(1.6, dt);
    if (this.foe) this.lastFoe = this.foe;
    if (this.lean > 0.001) {
      // Most of all upwards, where the bar of the boss covers the picture.
      const dx = clamp((this.lastFoe.x - x) * 0.3, -3, 3);
      const dz = this.lastFoe.z - z;
      x += dx * this.lean;
      z += clamp(dz * (dz < 0 ? 0.46 : 0.3), -3.4, 2) * this.lean;
    }
    const { last, pull } = this;
    x += (last.x - x) * pull;
    z += (last.z - z) * pull;
    let gx = this.focus?.x ?? this.clampX(x * share + clamp(aimX - x, -7, 7) * ahead);
    let gz = this.focus?.z ?? this.clampZ(z * share + clamp(aimZ - z, -5, 5) * ahead);
    this.wide += ((this.stand ? 1 : 0) - this.wide) * damp(1.5, dt);
    if (this.stand) this.lastStand = this.stand;
    const { x: mx, view } = this.lastStand;
    if (this.wide > 0.001) {
      const mz = this.lastStand.z - view.up;
      gx += (mx + (x - mx) * view.follows - gx) * this.wide;
      gz += (mz + (z - mz) * view.follows - gz) * this.wide;
    }
    const on = this.lead?.on ?? 0;
    if (this.lead && on > 0.001) {
      // Nobody aims on a ride. More is to be seen to the sides than above and below.
      gx = lerp(gx, x + this.lead.x * AHEAD.x, on);
      gz = lerp(gz, z + this.lead.z * AHEAD.z + AHEAD.low, on);
    }
    const k = damp(lerp(5.5, 9, on), dt);
    this.x += (gx - this.x) * k;
    this.z += (gz - this.z) * k;
    this.trauma = Math.max(0, this.trauma - dt * 1.9);
    const back = Math.exp(-13 * dt);
    this.kickX *= back;
    this.kickZ *= back;
    this.punch *= Math.exp(-9 * dt);
    const s = this.trauma * this.trauma * this.shakeScale;
    const t = this.time * 27;
    stage.aim(
      this.x + this.kickX * this.shakeScale,
      this.z + this.kickZ * this.shakeScale,
      this.zoom *
        (1 + this.punch * this.shakeScale + this.pull * 0.22) *
        lerp(1, view.zoom, this.wide) *
        lerp(1, AHEAD.zoom, on),
      noise3(t, 0, 3) * 0.75 * s,
      noise3(0, t, 9) * 0.6 * s,
      noise3(7, 2, t) * 0.03 * s,
      lerp(this.tilt, view.tilt, this.wide),
    );
  }
}
