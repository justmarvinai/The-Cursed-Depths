export type QualityLevel = 'low' | 'medium' | 'high' | 'ultra';

export interface Quality {
  /** Upper limit for the pixel density of the screen. */
  pixelRatio: number;
  /** Share of the full resolution that is really drawn. */
  resolution: number;
  sunShadow: number;
  lampShadow: number;
  shadowLamps: number;
  /** Lamps and crystals that shine at the same time. */
  lamps: number;
  occlusion: 'off' | 'half' | 'full';
  textures: number;
  particles: number;
  bloom: boolean;
}

export const QUALITY: Record<QualityLevel, Quality> = {
  low: {
    pixelRatio: 1,
    resolution: 0.75,
    sunShadow: 1024,
    lampShadow: 0,
    shadowLamps: 0,
    lamps: 8,
    occlusion: 'off',
    textures: 512,
    particles: 0.4,
    bloom: true,
  },
  medium: {
    pixelRatio: 1,
    resolution: 1,
    sunShadow: 2048,
    lampShadow: 512,
    shadowLamps: 1,
    lamps: 10,
    occlusion: 'half',
    textures: 1024,
    particles: 0.7,
    bloom: true,
  },
  high: {
    pixelRatio: 1.25,
    resolution: 1,
    sunShadow: 2048,
    lampShadow: 1024,
    shadowLamps: 3,
    lamps: 12,
    occlusion: 'half',
    textures: 1024,
    particles: 1,
    bloom: true,
  },
  ultra: {
    pixelRatio: 2,
    resolution: 1,
    sunShadow: 4096,
    lampShadow: 2048,
    shadowLamps: 3,
    lamps: 12,
    occlusion: 'full',
    textures: 2048,
    particles: 1.4,
    bloom: true,
  },
};
