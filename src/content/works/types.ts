import type { EnemyKind } from '../enemies.ts';
import type { Carve, Marked, Spot } from '../map.ts';

/**
 * What a machine waits for: names of parts. `!` turns one around, `&` binds stronger than `|`.
 * `gate-a & !lamp` is true while the first is on and the second is not.
 */
export type When = string;

/** How a trap keeps its time: seconds for one round, and where in the round it begins. */
export interface Beat {
  every: number;
  from?: number;
}

/** What something is made of. Every stage dresses the same machine in its own stone, wood or ice. */
export type Skin = 'mine' | 'frost' | 'lava' | 'wild' | 'tomb';

interface Part extends Marked {
  turn?: number;
  /** The riddle it belongs to is solved while this is true: from then on it stays as it is. */
  done?: When;
}
type Sized = Part & { w: number; d: number };

/** Something the hero can do something with. */
export type SourceSpot =
  /** `back`: springs back after so many seconds. `keeps`: moves only once. */
  | (Part & { kind: 'lever'; back?: number; keeps?: true; on?: true })
  /** `stones`: only a heavy stone is enough. `keeps`: stays down. */
  | (Part & { kind: 'plate'; stones?: true; keeps?: true })
  /** Struck with a weapon or touched by hand. `tone`: 0 is the deepest. */
  | (Part & { kind: 'bell'; tone: number })
  /** Takes a while. Whoever is hit has to begin again. */
  | (Part & { kind: 'valve' | 'box' })
  | (Part & { kind: 'brazier'; burns?: number; lit?: true })
  /** A tile in the floor. Stepping on it turns it and its neighbours. `glyph`: what is carved into it. */
  | (Part & { kind: 'rune'; glyph: number; lit?: true; turns?: readonly string[] })
  /** Takes what was found elsewhere. */
  | (Part & { kind: 'altar'; needs: readonly string[] })
  | (Part & { kind: 'relic'; look: string })
  /** Somebody lies under stones or stands in ice. `who`: which figure and which words. */
  | (Part & { kind: 'captive'; who: number })
  /** A heavy block. `slides`: on ice it only stops at the next obstacle. */
  | (Part & { kind: 'stone'; slides?: true })
  /** Remembers that `when` was true once. */
  | (Part & { kind: 'latch'; when: When })
  /** Bells or tiles in the right order. A wrong one ruins it. Somebody who listens hears it from the `teller`. */
  | (Part & { kind: 'order'; of: readonly string[]; teller?: true })
  /** Safe tiles of a floor. A wrong step is `on` for a moment. */
  | (Sized & { kind: 'path'; cols: number; rows: number; safe: readonly number[]; off?: When });

/** Something that moves by itself or when somebody has touched something. */
export type MachineSpot =
  /** Open while `when` is true. `w`: half of its width. */
  | (Part & { kind: 'gate'; w: number; when: When })
  /** Lies over a gap while `when` is true. Half width and half length. */
  | (Sized & { kind: 'bridge'; when: When })
  /** Goes from point to point and waits there. `ring`: round and round. */
  | (Sized & {
      kind: 'mover';
      path: readonly Spot[];
      speed: number;
      wait: number;
      ring?: true;
      when?: When;
      from?: number;
    })
  /** Carries for a moment, then it falls, and later it is there again. */
  | (Sized & { kind: 'crumble' })
  /** A lid over a hole. With a beat it opens by itself, otherwise while `when` is true. */
  | (Sized & { kind: 'hatch'; beat?: Beat; when?: When })
  /** Throws the hero to `to`. */
  | (Part & { kind: 'pad'; to: Spot })
  /** Moves everybody who stands on it. */
  | (Sized & { kind: 'flow'; style: 'belt' | 'wind' | 'water'; speed: number; beat?: Beat; when?: When })
  /** Two ladders that belong together. */
  | (Part & { kind: 'ladder'; to: Spot; when?: When })
  /** Enemies who come when `when` becomes true. */
  | (Part & { kind: 'brood'; when: When; kinds: readonly EnemyKind[]; budget: number; radius: number });

/** What hurts. `off`: harmless while this is true. `when`: sleeps until this is true. */
export type DangerSpot =
  | (Part & { kind: 'dart'; reach: number; beat?: Beat; when?: When; off?: When })
  | (Sized & { kind: 'crusher'; beat?: Beat; when?: When; off?: When })
  /** Swings from side to side. `reach`: metres from the middle. */
  | (Part & { kind: 'blade'; reach: number; beat: Beat; off?: When })
  | (Sized & { kind: 'spikes'; beat?: Beat; when?: When; off?: When })
  /** Rolls from one end of a lane to the other. */
  | (Part & { kind: 'boulder'; to: Spot; beat?: Beat; when?: When; off?: When });

export type PartSpot = SourceSpot | MachineSpot | DangerSpot;
export type PartKind = PartSpot['kind'];
export type SpotOf<K extends PartKind> = Extract<PartSpot, { kind: K }>;

/** Deep water. It stands `depth` metres high until `drained` is true. */
export interface Basin {
  id: string;
  shape: readonly Carve[];
  depth: number;
  /** Metres that the ground falls for each metre from the edge. */
  slope: number;
  drained?: When;
  /** How much of the water is still there afterwards, 0 to 1. */
  left?: number;
  /** Here the ceiling hangs down into the water. */
  dives?: readonly Carve[];
}

/** What somebody has to do before the door opens. `text`: which words, `when`: done while this is true. */
export interface TaskSpot extends Marked {
  text: string;
  when: When;
  /** Several of a kind count together. */
  of?: readonly When[];
}

/** One wave of a siege. */
export interface WaveSpot {
  kinds: readonly EnemyKind[];
  budget: number;
  /** `ring`: all around at once, `rush`: from one side, `stream`: one after the other, `rain`: stones fall as well. */
  style: 'ring' | 'rush' | 'stream' | 'rain';
  elite?: true;
  /** The strong one with a name comes along. */
  champion?: true;
}

/** One big hall, and everybody who lives behind its walls. */
export interface SiegeSpot extends Marked {
  hall: readonly [number, number, number, number];
  bars: readonly (readonly [number, number, number])[];
  spawns: readonly Spot[];
  waves: readonly WaveSpot[];
}

/** A step for those who play by themselves: where they go and what they do there. */
export type Step =
  | { go: Spot }
  | { use: string }
  | { hit: string }
  | { leap: Spot }
  | { push: string; to: string }
  | { wait: When }
  /** Gets on a platform while it is near. */
  | { board: string; at: Spot }
  | { fight: string };

/** Everything in a level that moves, asks or hurts. */
export interface WorksPlan {
  skin: Skin;
  parts: readonly PartSpot[];
  basins?: readonly Basin[];
  tasks?: readonly TaskSpot[];
  siege?: SiegeSpot;
  guide?: readonly Step[];
}
