/** Where everything is in the face of the hero, in metres. The sculptor builds it there, and the shader paints it there. */
export const FACE = {
  eye: [0.0325, 1.7, 0.0755],
  /** Radius of an eyeball, and of what is coloured on it. */
  ball: 0.0165,
  iris: 0.0078,
  brow: 1.7215,
  mouth: 1.636,
  nose: [0, 1.672, 0.113],
  chin: 1.592,
} as const;
