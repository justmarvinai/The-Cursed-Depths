import type * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { WeaponClass } from '../../src/content/weapons.ts';
import { HERO_STYLES } from '../../src/render/characters/heroStyles.ts';
import { HumanAnimator, type HumanInput } from '../../src/render/characters/humanAnimator.ts';

const [CHEST, ARM_R, ARM_L] = [2, 4, 7];

/** How far each upper arm swings against the chest while the hero runs, and the most it turns in one step. */
function swing(weapon: WeaponClass, heading: number): { wide: number; jump: number }[] {
  const body = new HumanAnimator(HERO_STYLES[weapon]);
  const [sin, cos] = [Math.sin(heading) * 5, Math.cos(heading) * 5];
  const input: HumanInput = {
    ...{ x: 0, z: 0, yaw: 0, vx: sin, vz: cos, clip: null, phase: 0, key: '', fade: 0.1 },
    ...{ tremble: 0, striding: false },
  };
  const seen: THREE.Quaternion[][] = [[], []];
  for (let i = 0; i < 130; i++) {
    input.x += sin / 60;
    input.z += cos / 60;
    body.update(input, 1 / 60);
    if (i < 80) continue;
    const { rotations } = body.solver;
    [ARM_R, ARM_L].forEach((arm, k) => {
      seen[k].push(rotations[CHEST].clone().invert().multiply(rotations[arm]));
    });
  }
  return seen.map((list) => ({
    wide: Math.max(...list.flatMap((a) => list.map((b) => a.angleTo(b)))) * (180 / Math.PI),
    jump: Math.max(...list.slice(1).map((a, i) => a.angleTo(list[i]))) * (180 / Math.PI),
  }));
}

describe('running', () => {
  it.each(Object.keys(HERO_STYLES) as WeaponClass[])('%s: both shoulders stay calm', (weapon) => {
    for (const heading of [0, 0.8, -0.8, 1.57, -1.57, Math.PI])
      for (const { wide, jump } of swing(weapon, heading)) {
        // Plates on the shoulders are fixed to the arms. More than this, and they flap.
        expect(wide, `${weapon} ${heading}`).toBeLessThan(80);
        expect(jump, `${weapon} ${heading}`).toBeLessThan(12);
      }
  });
});
