import { describe, expect, it } from 'vitest';
import { CameraRig } from '../../src/render/cameraRig.ts';
import type { Stage } from '../../src/render/stage.ts';
import { type ArtName, DRAWINGS } from '../../src/ui/forge/drawings.ts';
import { reticle } from '../../src/ui/forge/frames.ts';
import { unit, type V2 } from '../../src/ui/forge/metal.ts';
import { box, inset } from '../../src/ui/forge/solids.ts';

const names = Object.keys(DRAWINGS) as ArtName[];

describe('interface art', () => {
  it.each(names)('%s is a clean picture', (name) => {
    const code = DRAWINGS[name]();
    expect(code).toMatch(/^<svg [^>]*viewBox="[-\d. ]+"/);
    expect(code).not.toMatch(/NaN|undefined|Infinity/);
    expect((code.match(/<path|<circle|<rect/g) ?? []).length).toBeGreaterThan(0);
    // The same picture every time
    expect(DRAWINGS[name]()).toBe(code);
  });

  it('stays small', () => {
    const sizes = names.map((n) => DRAWINGS[n]().length);
    expect(Math.max(...sizes)).toBeLessThan(60_000);
    expect(sizes.reduce((a, b) => a + b)).toBeLessThan(500_000);
  });

  it('has a mouse pointer that every browser accepts', () => {
    // Browsers ignore pointers larger than 128 pixels, some already those above 32 near the edge.
    expect(reticle()).toContain('width="36" height="36"');
  });

  it('moves an outline inwards by the same distance on every side', () => {
    expect(inset(box(0, 0, 100, 60), 5)).toEqual([
      [5, 5],
      [95, 5],
      [95, 55],
      [5, 55],
    ] satisfies V2[]);
  });

  it('keeps a zero vector harmless', () => {
    expect(unit([0, 0, 0])).toEqual([0, 0, 0]);
  });
});

describe('camera', () => {
  it('goes far enough down that the bar at the bottom never hides the hero', () => {
    const rig = new CameraRig();
    let seen = 0;
    const stage = { look: (_x: number, z: number) => (seen = z) } as unknown as Stage;
    const lowest = 6.7;
    // Even while the player aims up, away from the bar.
    for (let i = 0; i < 300; i++) rig.update(stage, 0, lowest, 0, -6, 1 / 60);
    expect(lowest - seen).toBeLessThan(3.4);
  });
});
