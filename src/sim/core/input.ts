/** What the player wants to do in one simulation step. */
export interface PlayerInput {
  /** Walking direction, length 0 to 1. */
  moveX: number;
  moveZ: number;
  /** Point on the ground the mouse is over. */
  aimX: number;
  aimZ: number;
  /** True only in the step in which the button went down. */
  attack: boolean;
  heavy: boolean;
  dash: boolean;
  potion: boolean;
  /** Use what stands in front: camp, chest, lever. */
  interact: boolean;
  /** The attack button is down. Holding it plays the whole combo again and again. */
  holdAttack: boolean;
  /** The heavy button is down. Only one blade cares. */
  holdHeavy: boolean;
}

export const idleInput = (): PlayerInput => ({
  moveX: 0,
  moveZ: 0,
  aimX: 0,
  aimZ: 0,
  attack: false,
  heavy: false,
  dash: false,
  potion: false,
  interact: false,
  holdAttack: false,
  holdHeavy: false,
});
