/** What somebody can choose about the body of the hero. The models have the same names. Texts: `text/hero.ts` */
export const BODIES = ['male', 'female'] as const;
export const BUILDS = ['lean', 'strong', 'broad', 'stout'] as const;
export const FACES = 6;
/** From light to dark, and three for those who were down here for too long. As colours of the surface. */
export const SKINS = [
  0xf0c9ab, 0xe0ab84, 0xc98d63, 0xa86d45, 0x7f4c2f, 0x55311f, 0x9fa9ad, 0x86a07c, 0xa68fb4,
] as const;
export const HAIRS = [
  'none',
  'cropped',
  'swept',
  'long',
  'tail',
  'braids',
  'mohawk',
  'curls',
  'bun',
  'wild',
] as const;
export const BEARDS = ['none', 'stubble', 'moustache', 'goatee', 'full', 'braided'] as const;
export const HAIR_COLOURS = [
  0x1b1613, 0x3d2618, 0x6b4023, 0x9c5a24, 0xb8371c, 0xcfa257, 0xd9d3c7, 0x5c6b78, 0x2f5a4c, 0x6a2f58,
] as const;
export const EYES = [0x5b3a1e, 0x3f6d8c, 0x4d7a46, 0x8a8f93, 0xb8862a, 0x8d2f2a] as const;
/** On the skin of the face. */
export const MARKS = ['none', 'scar', 'claw', 'stripes', 'soot', 'runes'] as const;

export type Body = (typeof BODIES)[number];
export type Build = (typeof BUILDS)[number];
export type Hair = (typeof HAIRS)[number];
export type Beard = (typeof BEARDS)[number];
export type Mark = (typeof MARKS)[number];

export interface Appearance {
  body: Body;
  build: Build;
  /** 0 to 5, another one for each body. */
  face: number;
  /** Places in the lists of colours. */
  skin: number;
  hair: Hair;
  hairColour: number;
  beard: Beard;
  eyes: number;
  mark: Mark;
  /** Is the helmet drawn? It protects either way. */
  helmet: boolean;
}

export const PLAIN_LOOK: Appearance = {
  body: 'male',
  build: 'strong',
  face: 0,
  skin: 1,
  hair: 'swept',
  hairColour: 1,
  beard: 'stubble',
  eyes: 0,
  mark: 'none',
  helmet: true,
};
