import type { ChampionId } from '../champions.ts';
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
  /** `resets`: puts these stones back where they were. */
  | (Part & { kind: 'lever'; back?: number; keeps?: true; on?: true; resets?: readonly string[] })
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
  | (Part & { kind: 'captive'; who: number; when?: When })
  /** A heavy block. `slides`: on ice it only stops at the next obstacle. */
  /** `within`: it never leaves this board (left, top, right and bottom). */
  | (Part & { kind: 'stone'; slides?: true; within?: readonly [number, number, number, number] })
  /** Remembers that `when` was true once. */
  | (Part & { kind: 'latch'; when: When })
  /** Bells or tiles in the right order. A wrong one ruins it. Somebody who listens hears it from the `teller`. */
  | (Part & { kind: 'order'; of: readonly string[]; teller?: true })
  /** A slab on the wall or in the floor with small tiles. The bright ones tell what is right somewhere else. */
  | (Part & {
      kind: 'clue';
      cols: number;
      rows: number;
      shows: readonly number[];
      glyphs?: true;
      flat?: true;
    })
  /** Safe tiles of a floor. A wrong step is `on` for a moment. */
  | (Sized & { kind: 'path'; cols: number; rows: number; safe: readonly number[]; off?: When });

/** Something that moves by itself or when somebody has touched something. */
export type MachineSpot =
  /** Open while `when` is true. `w`: half of its width. */
  | (Part & { kind: 'gate'; w: number; when: When })
  /** Lies over a gap while `when` is true. Half width and half length. */
  | (Sized & { kind: 'bridge'; when: When })
  /** Goes from point to point and waits there. `ring`: round and round, `from`: this share of a round ahead. */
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
  /** Cold wind and snow over a whole hall. Fires keep it away, and `off` ends it for good. */
  | (Sized & { kind: 'storm'; off?: When })
  /** Lava that comes up a lane, from its place to `to`. Whoever it catches wakes at `from`. */
  | (Part & { kind: 'tide'; to: Spot; half: number; speed: number; from: Spot })
  /** Repeats every step of the hero inside this hall, `delay` seconds later. */
  | (Sized & { kind: 'echo'; delay: number })
  /** Two ladders that belong together. */
  | (Part & { kind: 'ladder'; to: Spot; when?: When })
  /** Enemies who come when `when` becomes true. */
  | (Part & { kind: 'brood'; when: When; kinds: readonly EnemyKind[]; budget: number; radius: number });

/** What hurts. `off`: harmless while this is true. `when`: sleeps until this is true. */
export type DangerSpot =
  /** `count`: bolts in one breath. `warn`: seconds before the first of them. */
  | (Part & {
      kind: 'dart';
      reach: number;
      count?: number;
      warn?: number;
      beat?: Beat;
      when?: When;
      off?: When;
    })
  | (Sized & { kind: 'crusher'; beat?: Beat; when?: When; off?: When })
  /** Swings from side to side. `reach`: metres from the middle. */
  | (Part & { kind: 'blade'; reach: number; beat: Beat; off?: When })
  | (Sized & { kind: 'spikes'; beat?: Beat; when?: When; off?: When })
  /** Rolls from one end of a lane to the other. */
  | (Part & { kind: 'boulder'; to: Spot; beat?: Beat; when?: When; off?: When });

/** What comes towards somebody who rides. `at`: metres from the start of its leg, `lane`: -1, 0 or 1. */
export type RideThing = { at: number; lane: number } & (
  | {
      /**
       * `block`: stands in the way. `crate`: breaks, and gold falls out. `fall`: comes down from the ceiling.
       * `beam`: across everything, whoever ducks gets below. `flyer`: comes towards the hero. `gold`: lies on the way.
       * `boarder`: jumps on from behind and bites until it is struck.
       */
      kind: 'block' | 'crate' | 'fall' | 'beam' | 'flyer' | 'gold' | 'boarder';
    }
  /** Boards across the whole way. They open if the target `before` them was struck. */
  | { kind: 'gate'; before: number }
  /** A crevice that the vehicle flies over, so many metres long. */
  | { kind: 'leap'; long: number }
  /** Two boards above a fork: what waits on the left and on the right. */
  | { kind: 'sign'; left: RideSign; right: RideSign }
);
export type RideSign = 'way' | 'gold' | 'end';

/** One stretch of a ride. */
export interface RideLeg {
  path: readonly Spot[];
  /** Where it goes on. Two of them are a fork: the first for whoever keeps left. Nothing is the end of the line. */
  next: readonly number[];
  things: readonly RideThing[];
  /** The way ends in the void. */
  broken?: true;
  /** Something large rolls behind. */
  chased?: true;
}

export type RideStyle = 'cart' | 'raft' | 'sled' | 'ferry';

/** A ride from one end to the other. `on` once somebody has come to its end. */
export type RideSpot = Part & {
  kind: 'ride';
  style: RideStyle;
  legs: readonly RideLeg[];
  /** Metres between two lanes, or how far it can be steered to each side. */
  span: number;
  /** Rails: it jumps from one to the next. Otherwise it is steered freely. */
  rails: boolean;
  /** Metres in a second. */
  speed: number;
  /** Where the hero gets off, and where they stand to get on again. */
  from: Spot;
  to: Spot;
};

export type PartSpot = SourceSpot | MachineSpot | DangerSpot | RideSpot;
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
  /** So wild that nobody can swim in it. It washes everybody back to the bank. */
  rapid?: true;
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
  /** The strong one with a name comes along, if the hall has one. */
  champion?: true;
}

/** One big hall, and everybody who lives behind its walls. */
export interface SiegeSpot extends Marked {
  hall: readonly [number, number, number, number];
  bars: readonly (readonly [number, number, number])[];
  spawns: readonly Spot[];
  waves: readonly WaveSpot[];
  champion?: ChampionId;
}

/** A step for those who play by themselves: where they go and what they do there. */
export type Step =
  | { go: Spot }
  /** The same through traps: looks for a moment in which nothing hurts, and hurries. `wide`: metres of room to both sides. */
  | { dash: Spot; via?: readonly Spot[]; wide?: number }
  /** Looks for a way around everything that must not be touched. */
  | { find: Spot }
  | { use: string }
  /** Pulls a lever until it stands like this. */
  | { set: string; on: boolean }
  /** Pulls this lever if one of the stones that it puts back is not where it was. */
  | { tidy: string }
  /** Over a gap. `still`: only while no wind blows. */
  | { leap: Spot; still?: true }
  | { push: string; dx: number; dz: number }
  | { wait: When }
  /** Breaks a wall of loose stone. */
  | { smash: string }
  /** Until the water has run off. */
  | { drained: true }
  /** Onto a platform (one of these) as soon as it is near, while the hero stands at `at`. */
  | { board: string; at: Spot }
  /** Leaves the platform when it is at `from`. */
  | { ashore: Spot; from: Spot }
  /** Onto something that throws, and all the way to where it throws. */
  | { fly: Spot }
  /** Stands still for so many seconds. */
  | { stay: number }
  /** Lights a candle with a blow. */
  | { light: Spot }
  /** Until nobody is left who fights. */
  | { calm: true }
  /** Rides to the end of the line. */
  | { ride: string }
  /** Only as long as this is not true yet. `again`: over and over until it is. */
  | { unless: When; steps: readonly Step[]; again?: true };

/** A room full of traps or riddles. Whoever fails in it begins it anew at the end where they came in. */
export interface TrialSpot {
  area: readonly [number, number, number, number];
  /** Firm ground in front of it and behind it. */
  ends: readonly [Spot, Spot];
}

/** Everything in a level that moves, asks or hurts. */
export interface WorksPlan {
  skin: Skin;
  trials?: readonly TrialSpot[];
  parts: readonly PartSpot[];
  basins?: readonly Basin[];
  tasks?: readonly TaskSpot[];
  siege?: SiegeSpot;
  guide?: readonly Step[];
}
