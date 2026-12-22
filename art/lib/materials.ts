import type { DetailKind } from '../../src/shared/modelFormat.ts';
import { fbm } from '../../src/shared/noise.ts';
import { blend, hex, type Rgb } from './color.ts';

export interface Material {
  color: Rgb | ((x: number, y: number, z: number) => Rgb);
  rough: number;
  metal: number;
  glow: number;
  detail: DetailKind;
  /** Colour of worn edges, and how much of it shows. */
  edge: Rgb;
  wear: number;
  /** How dark creases get. */
  crease: number;
  /** Random light and dark patches. */
  vary: number;
  /** Axis along which wood grain or brushed metal runs. */
  grain: 'x' | 'y' | 'z';
}

export const material = (color: string | Material['color'], more: Partial<Material> = {}): Material => {
  const c = typeof color === 'string' ? hex(color) : color;
  const base: Rgb = typeof c === 'function' ? [0.5, 0.5, 0.5] : c;
  return {
    color: c,
    rough: 0.85,
    metal: 0,
    glow: 0,
    detail: 'none',
    edge: blend(base, [1, 1, 1], 0.25),
    wear: 0.3,
    crease: 0.5,
    vary: 0.25,
    grain: 'y',
    ...more,
  };
};

/** The shared material palette. One look for steel, leather and wood across the whole game. */
export const M = {
  steel: material('#9aa3ad', {
    rough: 0.36,
    metal: 0.62,
    detail: 'metal',
    edge: hex('#e9eef2'),
    wear: 0.6,
    crease: 0.75,
  }),
  darkSteel: material('#5f656f', {
    rough: 0.42,
    metal: 0.62,
    detail: 'metal',
    edge: hex('#b8bfc8'),
    wear: 0.6,
    crease: 0.8,
  }),
  blade: material('#c3ccd4', {
    rough: 0.24,
    metal: 0.6,
    detail: 'metal',
    edge: hex('#ffffff'),
    wear: 0.8,
    crease: 0.4,
    vary: 0.1,
  }),
  gold: material('#c08a35', {
    rough: 0.32,
    metal: 0.7,
    detail: 'metal',
    edge: hex('#ffe2a0'),
    wear: 0.6,
    crease: 0.8,
  }),
  brass: material('#94692f', {
    rough: 0.42,
    metal: 0.7,
    detail: 'metal',
    edge: hex('#e4bd77'),
    wear: 0.7,
    crease: 0.85,
    vary: 0.4,
  }),
  iron: material('#4f4b49', {
    rough: 0.55,
    metal: 0.6,
    detail: 'metal',
    edge: hex('#938c86'),
    wear: 0.55,
    crease: 0.7,
    vary: 0.35,
  }),
  rust: material(
    (x, y, z) => {
      const t = Math.max(0, Math.min(1, fbm(x * 7, y * 7, z * 7, 4) * 1.6 + 0.45));
      return blend(hex('#4d4540'), hex('#7a3d1c'), t);
    },
    { rough: 0.72, metal: 0.55, detail: 'metal', edge: hex('#a08c7c'), wear: 0.35, crease: 0.7 },
  ),
  redCloth: material('#7d1117', {
    rough: 0.94,
    detail: 'cloth',
    edge: hex('#b5302c'),
    wear: 0.3,
    crease: 0.7,
    vary: 0.3,
  }),
  darkCloth: material('#2b2a31', {
    rough: 0.95,
    detail: 'cloth',
    edge: hex('#54525e'),
    wear: 0.35,
    crease: 0.6,
  }),
  rags: material('#5d4a35', {
    rough: 0.97,
    detail: 'cloth',
    edge: hex('#8d7657'),
    wear: 0.35,
    crease: 0.75,
    vary: 0.55,
  }),
  ragsBlue: material('#37414a', {
    rough: 0.97,
    detail: 'cloth',
    edge: hex('#66747e'),
    wear: 0.35,
    crease: 0.75,
    vary: 0.55,
  }),
  sackcloth: material('#7c6544', {
    rough: 0.98,
    detail: 'cloth',
    edge: hex('#a98f68'),
    wear: 0.3,
    crease: 0.7,
    vary: 0.35,
  }),
  leather: material('#59331c', {
    rough: 0.62,
    detail: 'leather',
    edge: hex('#a2683f'),
    wear: 0.55,
    crease: 0.7,
    vary: 0.35,
  }),
  darkLeather: material('#2f1f17', {
    rough: 0.58,
    detail: 'leather',
    edge: hex('#6d4a35'),
    wear: 0.55,
    crease: 0.7,
    vary: 0.3,
  }),
  skin: material('#b98768', { rough: 0.6, detail: 'skin', wear: 0.15, crease: 0.6, vary: 0.12 }),
  deadSkin: material('#6f7a6d', {
    rough: 0.62,
    detail: 'skin',
    edge: hex('#b3bba8'),
    wear: 0.3,
    crease: 0.8,
    vary: 0.45,
  }),
  wood: material(
    (x, y, z) => {
      const g = fbm(x * 26, y * 2.2, z * 26, 3);
      return blend(hex('#5b3c22'), hex('#8c6540'), Math.max(0, Math.min(1, g * 1.5 + 0.4)));
    },
    { rough: 0.84, detail: 'wood', edge: hex('#b28d63'), wear: 0.45, crease: 0.75, vary: 0.3 },
  ),
  oldWood: material(
    (x, y, z) => {
      const g = fbm(x * 22, y * 1.8, z * 22, 3);
      return blend(hex('#3f2d1d'), hex('#6d5438'), Math.max(0, Math.min(1, g * 1.5 + 0.4)));
    },
    { rough: 0.9, detail: 'wood', edge: hex('#94795a'), wear: 0.5, crease: 0.8, vary: 0.35 },
  ),
  stone: material(
    (x, y, z) =>
      blend(hex('#4a4543'), hex('#6b635d'), Math.max(0, Math.min(1, fbm(x * 3, y * 3, z * 3, 4) + 0.5))),
    { rough: 0.93, detail: 'stone', edge: hex('#8f867e'), wear: 0.4, crease: 0.8, vary: 0.3 },
  ),
  bone: material('#c4b48f', {
    rough: 0.7,
    detail: 'skin',
    edge: hex('#e6dbc0'),
    wear: 0.3,
    crease: 0.85,
    vary: 0.3,
  }),
  crystal: material('#6a22cc', {
    rough: 0.16,
    glow: 1.0,
    wear: 0.8,
    edge: hex('#b264ff'),
    crease: 0,
    vary: 0.2,
  }),
  curseEye: material('#9238ff', { rough: 0.3, glow: 4, wear: 0, crease: 0, vary: 0 }),
  flame: material('#ff7a22', { rough: 0.5, glow: 7, wear: 0, crease: 0, vary: 0 }),
  black: material('#0a090b', { rough: 0.95, wear: 0, crease: 0, vary: 0 }),
} as const;

export const vary = (m: Material, more: Partial<Material>): Material => ({ ...m, ...more });
