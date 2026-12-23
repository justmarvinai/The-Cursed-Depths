/** Numbers of the village scene. */
export const BOARDS = {
  /** Blows until the way is free. A heavy blow counts twice. */
  blows: 3,
  heavy: 2,
} as const;

export const TALK = {
  reach: 2.3,
  /** Whoever walks this far away has stopped listening. */
  leave: 3.8,
} as const;

/** What happens after the hero has stepped into the mine, in seconds. */
export const COLLAPSE = {
  /** The first stones fall. */
  stones: 0.55,
  /** Dust everywhere: the picture goes dark. */
  dark: 2.3,
} as const;
