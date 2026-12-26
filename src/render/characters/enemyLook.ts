import * as THREE from 'three';
import type { EliteModifier } from '../../content/elites.ts';
import { clamp, damp, smoothstep } from '../../shared/math.ts';
import { CORPSE_TIME, type Enemy } from '../../sim/entities/enemy.ts';
import { createSculptMaterial, type SculptMaterial } from '../materials/sculptMaterial.ts';
import type { WeaponSample } from './placement.ts';

/** What every enemy body can do, whatever its anatomy. */
export interface EnemyActor {
  readonly group: THREE.Group;
  readonly look: EnemyLook;
  readonly material: SculptMaterial;
  /** Path of a dangerous weapon, if it leaves a visible arc. */
  readonly trail?: WeaponSample;
  begin(e: Enemy): void;
  hit(angle: number, yaw: number, power: number): void;
  update(e: Enemy, alpha: number, dt: number): void;
}

/** Colour of the glow around an elite, as linear light. */
export const ELITE_COLOR: Record<EliteModifier, readonly [number, number, number]> = {
  enraged: [1.5, 0.16, 0.05],
  swift: [0.25, 1.05, 1.25],
  shielded: [0.2, 0.55, 1.7],
  vampiric: [1.3, 0.02, 0.16],
  volatile: [1.5, 0.6, 0.04],
  splitting: [1.3, 0.15, 0.95],
  commander: [0.52, 0.42, 0.95],
  cursedGround: [0.55, 0.12, 1.6],
};

const goal = new THREE.Color();

/** Parts all enemies share: flash when hit, glow when committed, elite light, ice, crumbling to dust. */
export class EnemyLook {
  readonly material: SculptMaterial;
  /** One of many: drawn with fewer triangles. */
  simple = false;
  /** Among so many others that nobody sees the shadow of a single tool. */
  throng = false;
  private flash = 0;
  private charge = 0;
  private time = Math.random() * 9;

  constructor(detail: THREE.Texture) {
    this.material = createSculptMaterial(detail, 1.15);
  }

  begin(e: Enemy): void {
    this.flash = this.charge = 0;
    const r = Math.sin(e.id * 12.9) * 0.5 + 0.5;
    const g = Math.sin(e.id * 7.3 + 2) * 0.5 + 0.5;
    const u = this.material.u;
    u.uTint.value.setRGB(1.02 + r * 0.32, 1.04 + g * 0.26, 1.04 + (1 - r) * 0.28);
    u.uAura.value.setRGB(0, 0, 0);
    u.uFrost.value = 0;
    u.uCurse.value = e.corrupt ? 1 : 0;
  }

  hit(): void {
    this.flash = 1;
  }

  /** Dust casts no shadow. */
  get solid(): boolean {
    return this.material.u.uDissolve.value < 0.3;
  }

  update(e: Enemy, t: number, dt: number): void {
    const u = this.material.u;
    this.time += dt;
    this.flash = Math.max(0, this.flash - dt * 9);
    // A big body that turns fully white hides its own attack, so it flashes less.
    u.uFlash.value = this.flash * clamp(1.3 - e.radius * 1.15, 0.3, 0.85);
    let charge = 0;
    if (e.state === 'windup')
      charge = 0.25 + smoothstep(0.3, 1, e.attackPhase(t)) * (e.attack?.heavy ? 1.1 : 0.6);
    else if (e.state === 'attack') charge = 0.7;
    this.charge += (charge - this.charge) * Math.min(1, dt * 16);
    u.uCharge.value = this.charge;
    const dead = e.state === 'dead';
    // Whoever is important takes longer to fall apart.
    const slow = e.corpseTime / CORPSE_TIME;
    u.uDissolve.value = dead ? smoothstep(slow > 1 ? slow : 0.42, e.corpseTime, t) : 0;
    u.uGlow.value = dead ? Math.max(0, 1 - (t * 2.4) / slow) : e.state === 'windup' ? 1 + this.charge : 1;

    // The strongest message wins: elite, then cursed light, then poison and shadow.
    goal.setRGB(0, 0, 0);
    const pulse = 0.75 + Math.sin(this.time * 4.2) * 0.25;
    if (!dead) {
      const s = e.status;
      if (e.elite) {
        const c = ELITE_COLOR[e.elite.modifiers[0]];
        const k = (e.elite.enraged ? 1.6 : 0.8) * pulse;
        goal.setRGB(c[0] * k, c[1] * k, c[2] * k);
      } else if (e.auraSpeed > 1 || e.auraDamage > 1) goal.setRGB(0.42 * pulse, 0.08, 1.15 * pulse);
      if (s.poison > 0) {
        goal.g += 0.1 + s.poison * 0.12;
        goal.r += s.poison * 0.05;
      }
      if (s.mark > 0) goal.setRGB(goal.r + 0.3, goal.g, goal.b + 0.55 * pulse);
    }
    u.uAura.value.lerp(goal, damp(9, dt));
    const frost = dead
      ? 0
      : e.status.frozen > 0
        ? 1
        : e.status.chillTime > 0
          ? 0.28 + e.status.chill * 0.35
          : 0;
    u.uFrost.value += (frost - u.uFrost.value) * damp(frost > u.uFrost.value ? 22 : 5, dt);
  }
}
