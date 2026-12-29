import type { Stuff } from '../../content/breakables.ts';
import type { ChampionId } from '../../content/champions.ts';
import type { CosmeticId, WearSlot } from '../../content/cosmetics.ts';
import type { EliteModifier } from '../../content/elites.ts';
import type { EnemyKind } from '../../content/enemies.ts';
import type { Piece } from '../../content/gear.ts';
import type { Element } from '../../content/hazards.ts';
import type { VillagerId } from '../../content/map.ts';
import type { BudKind, MarvelKind } from '../../content/marvels.ts';
import type { PartKind as SparePart } from '../../content/parts.ts';
import type { Attribute } from '../../content/progress.ts';
import type { TaleList } from '../../content/quests/types.ts';
import type { Shell } from '../../content/sleepers.ts';
import type { EchoJob } from '../../content/unquietOne.ts';
import type { Cue } from '../../content/village/finale.ts';
import type { AttackWeight } from '../../content/weapons.ts';
import type { BlessingId, CritterKind, Voice, WishId } from '../../content/wonders.ts';
import type { PartKind } from '../../content/works/types.ts';
import type { SpearShape } from '../combat/spears.ts';
import type { MarvelWhat } from '../realm/marvels.ts';
import type { Failing } from '../works/trials.ts';

/** What lies on the ground in heaps. */
export type CoinKind = 'gold' | SparePart;

/** Who caused damage: the player's weapon, a trap or explosion, or a lasting effect. */
export type HitBy = 'player' | 'hazard' | 'status';
export type BlastKind = 'dynamite' | 'charge' | 'keg' | 'magma';

/** What burns the hero without throwing them back. */
export type Scorch = 'lava' | 'fire' | 'burn';

/** Everything the simulation tells the outside world. Effects, sound and interface react to these. */
export type SimEvent =
  // The player
  | { type: 'swing'; attack: string; weight: AttackWeight; x: number; z: number; facing: number }
  | { type: 'heavyWindup'; x: number; z: number; duration: number }
  | { type: 'dash'; x: number; z: number; angle: number; hollow: boolean }
  | { type: 'dodge'; x: number; z: number }
  /** Over a gap, or thrown by a mushroom or by steam. */
  | { type: 'heroLeaps'; x: number; z: number; angle: number; high: boolean }
  | { type: 'heroLands'; x: number; z: number; hard: boolean }
  | { type: 'climbed'; x: number; z: number }
  | { type: 'water'; x: number; z: number; what: 'in' | 'out' | 'under' | 'up' }
  /** A machine moves, a trap warns or strikes, a riddle answers. */
  | { type: 'work'; part: string; kind: PartKind; what: string; x: number; z: number; angle: number }
  | { type: 'drained'; basin: string; x: number; z: number }
  | { type: 'task'; task: string; text: string; done: number; of: number; x: number; z: number }
  | {
      type: 'siege';
      siege: string;
      what: 'begins' | 'wave' | 'cleared' | 'won' | 'reset';
      wave: number;
      of: number;
      x: number;
      z: number;
    }
  | {
      type: 'playerHurt';
      amount: number;
      x: number;
      z: number;
      angle: number;
      heavy: boolean;
      killed: boolean;
    }
  | { type: 'heal'; amount: number; x: number; z: number }
  | { type: 'drink'; x: number; z: number; duration: number }
  | { type: 'noPotion' }
  | { type: 'heavyNotReady' }
  | { type: 'heavyReady'; x: number; z: number }
  /** The ground shakes under a blow of the player. */
  /** `ice`: spikes of ice instead of dust. */
  | { type: 'quake'; x: number; z: number; radius: number; heavy: boolean; ice: boolean }
  /** Copies of the hammers leave the hands, make another half turn, and are gone. */
  | { type: 'orbit'; x: number; z: number; duration: number }
  | { type: 'whirl'; x: number; z: number; half: number }
  | { type: 'orbitEnds'; x: number; z: number; angle: number }
  | { type: 'throwBlade'; blade: number; x: number; z: number; angle: number }
  | { type: 'bladeGone'; blade: number; x: number; z: number }
  | { type: 'windBlade'; blade: number; x: number; z: number; angle: number }
  | { type: 'windBladeGone'; blade: number; x: number; z: number; angle: number }
  /** The helm holds off one blow. */
  | { type: 'guardian'; x: number; z: number; angle: number }
  /** The Winterheart freezes everybody around. */
  | { type: 'heartbeat'; x: number; z: number; radius: number }
  /** The Ember Flask burns everybody around. */
  | { type: 'emberRing'; x: number; z: number; radius: number }
  /** The ice on the Colossus Plate has taken a part of the blow, or is back. */
  | { type: 'plateBreaks'; x: number; z: number; angle: number }
  | { type: 'plateGrows'; x: number; z: number }
  /** Everything except the player moves slowly for a moment. */
  | { type: 'slow'; duration: number }
  // Growing stronger
  | { type: 'xp'; amount: number }
  | { type: 'levelUp'; charLevel: number; x: number; z: number }
  /** Raised by one, or `null` when all points were taken back. */
  | { type: 'attribute'; attribute: Attribute | null }
  /** Blows have given back so much health. */
  | { type: 'steal'; amount: number; x: number; z: number }
  /** Scraps or cores in the pouch. */
  | { type: 'parts'; kind: SparePart; amount: number; x: number; z: number }
  /** A piece was worked on at a fire. */
  | { type: 'worked'; piece: Piece; rank: number }
  /** A boss had the pattern for the gear of the next stage. */
  | { type: 'pattern'; tier: number; x: number; z: number }
  | { type: 'dressed'; slot: WearSlot; id: CosmeticId | null }
  /** Something without any use, for the first time. */
  | { type: 'wearFound'; id: CosmeticId; x: number; z: number }
  | { type: 'trader'; x: number; z: number; first: boolean }
  /** `lends`: she gives the hero a pickaxe. */
  | { type: 'forge'; x: number; z: number; lends: boolean }
  | { type: 'anvil'; x: number; z: number }
  | { type: 'shrine'; x: number; z: number; gift: BlessingId }
  | { type: 'blessing'; id: BlessingId; phase: 'begins' | 'ends'; x: number; z: number }
  /** A blow that did nothing. `left`: how many more. */
  | { type: 'warded'; x: number; z: number; angle: number; left: number }
  | {
      type: 'wish';
      phase: 'poor' | 'coin' | 'answers';
      x: number;
      z: number;
      wish: WishId | null;
      /** Gold or gems. */
      amount: number;
    }
  /** `what` depends on the kind, see `sim/realm/marvels.ts`. */
  | {
      type: 'marvel';
      marvel: string;
      kind: MarvelKind;
      what: MarvelWhat;
      x: number;
      z: number;
      r: number;
      bud: BudKind | null;
      duration: number;
    }
  | { type: 'gong'; x: number; z: number; loud: boolean }
  | { type: 'chime'; x: number; z: number; voice: Voice; note: number; prop: number; loud: number }
  | { type: 'critter'; kind: CritterKind; x: number; z: number }
  | { type: 'forged'; x: number; z: number; piece: Piece; tier: number }
  | { type: 'bought'; price: number; what: 'potion' | 'scrap' | 'core' | 'wear' }
  // Enemies
  | {
      type: 'hit';
      enemy: number;
      kind: EnemyKind;
      x: number;
      z: number;
      angle: number;
      amount: number;
      crit: boolean;
      weight: AttackWeight;
      killed: boolean;
      elite: boolean;
      by: HitBy;
      element: Element | null;
      /** The elite's shield took it. */
      shielded: boolean;
    }
  | {
      type: 'spawn';
      enemy: number;
      kind: EnemyKind;
      x: number;
      z: number;
      duration: number;
      elite: EliteModifier | null;
    }
  | {
      type: 'windup';
      enemy: number;
      kind: EnemyKind;
      attack: string;
      x: number;
      z: number;
      duration: number;
      heavy: boolean;
    }
  | {
      type: 'strike';
      enemy: number;
      kind: EnemyKind;
      attack: string;
      x: number;
      z: number;
      facing: number;
      heavy: boolean;
    }
  | { type: 'stagger'; enemy: number; kind: EnemyKind; x: number; z: number }
  | { type: 'block'; enemy: number; x: number; z: number; angle: number }
  | { type: 'guardBreak'; enemy: number; x: number; z: number; angle: number; duration: number }
  | { type: 'wallSlam'; enemy: number; kind: EnemyKind; x: number; z: number; angle: number }
  | { type: 'shield'; enemy: number; x: number; z: number; up: boolean }
  | { type: 'enrage'; enemy: number; x: number; z: number }
  /** A champion shouts for help. */
  | { type: 'call'; enemy: number; kind: EnemyKind; x: number; z: number }
  /** A champion is dead. `left` others still live in this layer. */
  | { type: 'champion'; champion: ChampionId; x: number; z: number; left: number }
  | { type: 'enemyHeal'; enemy: number; x: number; z: number; amount: number }
  | { type: 'split'; x: number; z: number }
  | { type: 'status'; enemy: number; element: Element; x: number; z: number; frozen: boolean }
  | { type: 'shadowBurst'; enemy: number; x: number; z: number }
  // Explosives and traps
  | {
      type: 'bombThrown';
      bomb: number;
      x: number;
      z: number;
      toX: number;
      toZ: number;
      radius: number;
      duration: number;
    }
  | { type: 'bombReturned'; bomb: number; x: number; z: number; angle: number }
  | {
      type: 'chargeDropped';
      bomb: number;
      x: number;
      z: number;
      radius: number;
      duration: number;
      own: boolean;
    }
  | { type: 'bombGone'; bomb: number }
  | { type: 'kegLit'; keg: number; x: number; z: number; radius: number; duration: number }
  | { type: 'blast'; kind: BlastKind; x: number; z: number; radius: number; own: boolean }
  | { type: 'spikes'; trap: number; x: number; z: number; phase: 'click' | 'strike' | 'down' }
  | { type: 'cartWarn'; duration: number; x: number; z: number }
  | { type: 'cartHit'; x: number; z: number; angle: number }
  /** A cart that stood around. `cart` is its place in the list of all things of the map. */
  | {
      type: 'cart';
      phase: 'rings' | 'rolls' | 'crashes' | 'searched';
      cart: number;
      x: number;
      z: number;
      angle: number;
    }
  | { type: 'rockWarn'; rock: number; x: number; z: number; radius: number; duration: number }
  | { type: 'rockFall'; rock: number; x: number; z: number; radius: number }
  | { type: 'mire'; x: number; z: number; radius: number; duration: number }
  // Ice and cold
  /** The hero stands still in the ice, breaks a piece off, and is free again. */
  | { type: 'heroFrozen'; x: number; z: number }
  | { type: 'struggle'; x: number; z: number }
  | { type: 'heroThawed'; x: number; z: number }
  | { type: 'shot'; shot: number; x: number; z: number; angle: number; fire: boolean; dark: boolean }
  /** `broken` by the hero's blade. */
  | {
      type: 'shotEnd';
      shot: number;
      x: number;
      z: number;
      angle: number;
      broken: boolean;
      fire: boolean;
      petal: boolean;
      dark: boolean;
    }
  | {
      type: 'web';
      web: number;
      x: number;
      z: number;
      fromX: number;
      fromZ: number;
      radius: number;
      duration: number;
    }
  | { type: 'webLands'; web: number; x: number; z: number }
  | { type: 'iceWarn'; nova: number; x: number; z: number; radius: number; duration: number; spikes: boolean }
  | { type: 'bareIce'; x: number; z: number }
  | { type: 'gale'; x: number; z: number; angle: number; duration: number }
  | { type: 'iceBurst'; x: number; z: number; radius: number; spikes: boolean }
  | {
      type: 'vent';
      vent: number;
      x: number;
      z: number;
      angle: number;
      phase: 'warn' | 'blow';
      duration: number;
    }
  | { type: 'sheet'; x: number; z: number; radius: number; duration: number }
  /** A plate of ice armour breaks. With none left, the body is open. */
  | { type: 'plate'; enemy: number; x: number; z: number; angle: number; left: number }
  | { type: 'ward'; enemy: number; by: number; x: number; z: number; up: boolean }
  /** Somebody jumps aside. */
  | { type: 'skip'; enemy: number; kind: EnemyKind; x: number; z: number; angle: number }
  // Lava and fire
  /** A small burn without a push: from lava, from burning ground or from the hero's own clothes. */
  | { type: 'scorch'; x: number; z: number; amount: number; from: Scorch }
  /** The clothes of the hero catch fire, and a dash puts it out. */
  | { type: 'heroBurns'; x: number; z: number }
  | { type: 'heroDoused'; x: number; z: number }
  /** Somebody steps or falls into the lava. 0 is the hero. */
  | { type: 'lavaHiss'; x: number; z: number; enemy: number }
  | {
      type: 'fire';
      fire: number;
      x: number;
      z: number;
      radius: number;
      duration: number;
      pool: boolean;
      own: boolean;
    }
  | {
      type: 'jet';
      jet: number;
      x: number;
      z: number;
      angle: number;
      phase: 'warn' | 'blow';
      duration: number;
    }
  | {
      type: 'geyser';
      geyser: number;
      x: number;
      z: number;
      radius: number;
      phase: 'warn' | 'blow';
      duration: number;
    }
  | { type: 'slab'; slab: number; x: number; z: number; phase: 'crack' | 'sink' | 'rise' }
  | {
      type: 'lump';
      lump: number;
      x: number;
      z: number;
      fromX: number;
      fromZ: number;
      radius: number;
      duration: number;
    }
  | { type: 'lumpLands'; lump: number; x: number; z: number; radius: number }
  /** A dead tick is about to burst. */
  | { type: 'tickLit'; enemy: number; x: number; z: number; radius: number; duration: number }
  | {
      type: 'blink';
      enemy: number;
      x: number;
      z: number;
      toX: number;
      toZ: number;
      duration: number;
    }
  | { type: 'kindle'; enemy: number; by: number; x: number; z: number; up: boolean }
  /** Somebody who can be called back has fallen, and somebody is back. */
  | { type: 'raised'; enemy: number; by: number; x: number; z: number }
  /** A golem was hit: into the glowing opening, or only on its shell. */
  | { type: 'core'; enemy: number; x: number; z: number; angle: number; weak: boolean }
  // Pieces of the Lava Chambers
  /** The blade grows hotter while the hero waits: 1, 2 or 3. */
  | { type: 'charge'; x: number; z: number; step: number }
  /** Embers in a body go off together. */
  | { type: 'emberBurst'; x: number; z: number; radius: number; count: number }
  /** Gold has touched the ring. */
  /** The crust of slag is complete, or broken. */
  | { type: 'slag'; x: number; z: number; up: boolean }
  // Poison, roots and clear water
  /** Poison gets into the blood of the hero, takes some health, or is washed out again. */
  | { type: 'heroPoisoned'; x: number; z: number }
  | { type: 'wither'; x: number; z: number; amount: number }
  | { type: 'heroCleansed'; x: number; z: number }
  /** The hero steps into clear water with poison in the blood. */
  | { type: 'wash'; x: number; z: number }
  | { type: 'bogStep'; x: number; z: number }
  /** Roots hold the hero, a blow has cut some of them, and the legs are free again. `left` is the share that still holds. */
  | { type: 'heroHeld'; x: number; z: number }
  | { type: 'rootCut'; x: number; z: number; left: number }
  | { type: 'heroFreed'; x: number; z: number }
  | {
      type: 'patch';
      patch: number;
      kind: 'puddle' | 'cloud' | 'mend';
      x: number;
      z: number;
      radius: number;
      duration: number;
      own: boolean;
    }
  | {
      type: 'toss';
      toss: number;
      x: number;
      z: number;
      fromX: number;
      fromZ: number;
      radius: number;
      duration: number;
      seed: boolean;
    }
  | { type: 'tossLands'; toss: number; x: number; z: number; seed: boolean }
  /** A seed is crushed, or it hatches. */
  | { type: 'seed'; seed: number; x: number; z: number; crushed: boolean }
  | {
      type: 'vine';
      vine: number;
      x: number;
      z: number;
      phase: 'warn' | 'close' | 'hurt' | 'cut' | 'grow';
      duration: number;
    }
  | {
      type: 'snapper';
      snapper: number;
      x: number;
      z: number;
      phase: 'warn' | 'bite' | 'open';
      duration: number;
    }
  | {
      type: 'puff';
      puff: number;
      x: number;
      z: number;
      phase: 'swell' | 'burst' | 'grow';
      radius: number;
      duration: number;
    }
  /** A dewcup has opened under a blow, or it is full again. */
  | { type: 'dewcup'; cup: number; x: number; z: number; radius: number; open: boolean }
  /** Leaves move where somebody walks who cannot be seen, and somebody appears out of nothing. */
  | { type: 'rustle'; enemy: number; x: number; z: number }
  | { type: 'unveil'; enemy: number; x: number; z: number }
  /** A bush was none. */
  | { type: 'bush'; enemy: number; x: number; z: number }
  /** Roots come out of the ground below the hero. */
  | { type: 'grasp'; x: number; z: number; radius: number; caught: boolean }
  /** Somebody with roots goes down to come up somewhere else. */
  | { type: 'burrow'; enemy: number; kind: EnemyKind; x: number; z: number }
  /** The ground breaks open, and then roots come out of it. */
  | { type: 'spears'; spears: number; shape: SpearShape; duration: number; dark: boolean }
  | { type: 'spearsUp'; spears: number; shape: SpearShape; x: number; z: number; dark: boolean }
  /** A wall of roots grows, loses a piece, or falls apart. */
  | {
      type: 'fence';
      fence: number;
      x: number;
      z: number;
      turn: number;
      half: number;
      phase: 'grow' | 'hurt' | 'cut' | 'sink';
    }
  /** A node that feeds the heart dies. How many are left? */
  | { type: 'nodeGone'; x: number; z: number; left: number }
  /** Its heart closes, or lies open. */
  | { type: 'heart'; x: number; z: number; open: boolean }
  /** A long root has fallen, or it gets up again. */
  | { type: 'club'; part: number; x: number; z: number; phase: 'land' | 'lift'; duration: number }
  /** Poison rises from the edges of a clearing, and goes down again. */
  | { type: 'swamp'; x: number; z: number; rises: boolean }
  /** Roots of the hero hold somebody. The hero fades from sight. Thorns, thunder and a flower. */
  | { type: 'snared'; enemy: number; x: number; z: number; duration: number }
  | { type: 'faded'; x: number; z: number }
  | { type: 'thorns'; x: number; z: number; angle: number }
  | { type: 'thunder'; x: number; z: number; radius: number }
  | { type: 'secondBlade'; enemy: number; x: number; z: number; angle: number }
  | { type: 'heroBlink'; x: number; z: number; tx: number; tz: number }
  | {
      type: 'shadowBlow';
      phase: 'stand' | 'strike';
      x: number;
      z: number;
      facing: number;
      attack: string;
      duration: number;
    }
  | { type: 'ally'; x: number; z: number; phase: 'rise' | 'strike' | 'sink' }
  | { type: 'grace'; x: number; z: number; radius: number }
  | { type: 'pickGrows'; x: number; z: number; packs: number }
  | { type: 'flower'; flower: number; x: number; z: number; phase: 'grow' | 'taken' | 'gone' }
  /** A beetle falls on its back. */
  | { type: 'tipped'; enemy: number; x: number; z: number; angle: number; duration: number }
  // The void, darkness and light
  /** One more step, and there is no ground. */
  | { type: 'brink'; x: number; z: number; angle: number }
  /** The hero falls into the void, and is back on firm ground. */
  | { type: 'heroFalls'; x: number; z: number }
  /** `again`: at the entrance of a room full of traps or riddles. */
  | { type: 'heroReturns'; x: number; z: number; again: boolean }
  /** A trap or a wrong answer ends this attempt. The room begins anew in a moment. */
  | { type: 'trialFails'; why: Failing; x: number; z: number }
  /** Somebody else falls. `back`: they will climb out again. */
  | { type: 'plunge'; enemy: number; kind: EnemyKind; x: number; z: number; back: boolean }
  | {
      type: 'rift';
      rift: number;
      x: number;
      z: number;
      angle: number;
      half: number;
      phase: 'warn' | 'open' | 'shut';
      duration: number;
      /** Torn open by somebody. It does not come back. */
      once: boolean;
    }
  | {
      type: 'well';
      well: number;
      x: number;
      z: number;
      phase: 'warn' | 'pull' | 'burst';
      radius: number;
      duration: number;
    }
  | { type: 'candle'; candle: number; x: number; z: number; radius: number; lit: boolean }
  /** The lantern of the hero gets low, goes out, or burns again. */
  | { type: 'lantern'; x: number; z: number; now: 'low' | 'out' | 'back' }
  /** The shadow bites whoever has no light. */
  | { type: 'gnaw'; x: number; z: number; amount: number }
  /** Enough candles burn: the shadow leaves this hall for good. The place is that of the last candle. */
  | { type: 'dawn'; hall: string; x: number; z: number }
  /** The curse leaves a body and looks for another one. */
  | { type: 'wisp'; wisp: number; x: number; z: number; wait: number }
  | { type: 'wispEnd'; wisp: number; x: number; z: number; how: 'cut' | 'hit' | 'fades' }
  /** A shadow lies on the hero, a heavy blow has used it up, or it is gone. */
  | { type: 'heroMarked'; x: number; z: number }
  | { type: 'dreadBurst'; x: number; z: number }
  | { type: 'heroUnmarked'; x: number; z: number }
  /** A shade becomes a shadow on the ground, or gets up again. */
  | { type: 'sink'; enemy: number; x: number; z: number; down: boolean }
  /** Two enemies share every wound, or they no longer do. */
  | { type: 'bond'; enemy: number; other: number; by: number; x: number; z: number; up: boolean }
  /** A guardian turns a light blow around. */
  | { type: 'parry'; enemy: number; x: number; z: number; angle: number }
  // Bosses
  | {
      type: 'boss';
      boss: string;
      x: number;
      z: number;
      event: 'start' | 'phase' | 'cart' | 'won';
      /** 0, 1 or 2. */
      phase: number;
    }
  /** A hand of the Colossus has hit the rock and is stuck in it, or it goes up again. */
  | {
      type: 'hand';
      hand: number;
      x: number;
      z: number;
      phase: 'land' | 'lift';
      job: 'slam' | 'swipe' | 'clap';
      duration: number;
    }
  /** The lake is about to rise, it rises, and it goes back. */
  | { type: 'tide'; phase: 'warn' | 'rise' | 'ebb'; duration: number }
  /** A wall of flames is on its way. */
  | { type: 'fireWall'; wall: number; x: number; z: number; duration: number }
  /** Everything around the Colossus burns at once. */
  | { type: 'nova'; x: number; z: number; radius: number }
  /** One of its cores has gone out. */
  | { type: 'coreOut'; core: number; x: number; z: number; left: number }
  /** The ground breaks open in a line. */
  | { type: 'shock'; shock: number; x: number; z: number; angle: number; big: boolean }
  /** Somebody comes down after a jump. */
  | { type: 'land'; enemy: number; kind: EnemyKind; x: number; z: number; facing: number; radius: number }
  /** A ring runs away from where the Foreman came down. */
  | { type: 'ring'; x: number; z: number }
  | { type: 'shockEnd'; shock: number; x: number; z: number; big: boolean }
  | { type: 'pillar'; pillar: number; x: number; z: number; angle: number }
  | { type: 'pillarWorn'; pillar: number; x: number; z: number }
  /** A grave of the Gravedigger: the floor sinks, it is open, it fills up again, or he lies in it himself. */
  | {
      type: 'grave';
      grave: number;
      x: number;
      z: number;
      angle: number;
      phase: 'warn' | 'open' | 'fills' | 'his';
      duration: number;
    }
  /** He knocks on the floor, the third time somebody answers. */
  | { type: 'knock'; x: number; z: number; n: number }
  /** He throws off what he has carried for so long. */
  | { type: 'coffin'; x: number; z: number; facing: number }
  /** He covers his lantern, or takes his hand away again. */
  | { type: 'lamp'; x: number; z: number; on: boolean }
  /** The Last Word: somebody goes into the ground without dying first. */
  | { type: 'interred'; x: number; z: number; size: number }
  /** The spirit leaves the body it has borrowed. */
  | { type: 'husk'; x: number; z: number; facing: number }
  /** Somebody who has already lost comes back for one blow: about to strike, and standing there afterwards. */
  | {
      type: 'echo';
      echo: number;
      job: EchoJob;
      x: number;
      z: number;
      phase: 'aim' | 'land';
      duration: number;
    }
  | { type: 'echoGone'; x: number; z: number; job: EchoJob; left: number }
  /** The seals around the tomb: it begins, somebody touches a place, a blow has undone it, a seal is set. */
  | {
      type: 'ritual';
      x: number;
      z: number;
      phase: 'begin' | 'touch' | 'broken' | 'set';
      seat: number;
      left: number;
    }
  /** The curse is over. */
  | { type: 'peace' }
  | { type: 'graveSeal'; boss: string; x: number; z: number }
  // The open world
  | { type: 'notice'; enemy: number; kind: EnemyKind; x: number; z: number; first: boolean }
  | { type: 'giveUp'; enemy: number; x: number; z: number }
  | { type: 'place'; place: string; first: boolean }
  | { type: 'camp'; camp: string; x: number; z: number; lit: boolean }
  | { type: 'rest'; camp: string; x: number; z: number }
  | { type: 'travel'; camp: string }
  | { type: 'chest'; chest: string; x: number; z: number; gold: number; rich: boolean }
  | { type: 'coins'; kind: CoinKind; x: number; z: number; amount: number }
  | { type: 'gold'; x: number; z: number; amount: number }
  | { type: 'lever'; gate: string; x: number; z: number }
  | { type: 'gate'; gate: string; x: number; z: number; open: boolean }
  /** A gate is still shut: it has a lever on the other side, or the grave seal of a boss is missing. */
  | { type: 'sealed'; gate: string; x: number; z: number; boss?: string }
  /** The door to the next level: what it still waits for, or that it opens. */
  | {
      type: 'shut';
      door: string;
      x: number;
      z: number;
      keepsake: boolean;
      foes: number;
      tasks: readonly string[];
    }
  | { type: 'door'; door: string; x: number; z: number }
  /** Everything the door asks for is done. */
  | { type: 'ready' }
  /** A strong one that kept the door shut has fallen. */
  | { type: 'foe'; pack: string; x: number; z: number; left: number }
  /** The player goes on into the next level, or back into the one before. */
  | { type: 'descend' }
  /** The door behind the hero falls shut. */
  | { type: 'shutBehind'; x: number; z: number }
  | { type: 'ascend' }
  | { type: 'locked'; x: number; z: number }
  | { type: 'crack'; crack: string; x: number; z: number; angle: number; broken: boolean }
  /** A crate, a barrel, a stone or a pillar is struck. `riders` stood on it. Both are numbers in the list of props. */
  | {
      type: 'smash';
      prop: number;
      riders: readonly number[];
      stuff: Stuff;
      x: number;
      z: number;
      angle: number;
      size: number;
      broken: boolean;
      falls: boolean;
    }
  /** A pillar has reached the ground. */
  /** A wall with a hidden room behind it. The angle leads from the wall into the cave. */
  | {
      type: 'hollow';
      phase: 'trickles' | 'cracks' | 'falls' | 'opens';
      hollow: string;
      x: number;
      z: number;
      angle: number;
    }
  | { type: 'toppled'; x: number; z: number; angle: number }
  /** Somebody had hidden a great weapon. */
  | { type: 'treasure'; x: number; z: number }
  /** Somebody in a grave or a statue: a small sign, then it shakes, then it is open. */
  | {
      type: 'sleeper';
      sleeper: string;
      kind: EnemyKind;
      shell: Shell;
      x: number;
      z: number;
      turn: number;
      phase: 'murmurs' | 'stirs' | 'opens';
    }
  | { type: 'keepsake'; keepsake: string; x: number; z: number; found: number }
  | { type: 'ambush'; ambush: string; x: number; z: number; phase: 'start' | 'won' | 'reset' }
  | { type: 'upgrade'; upgrade: 'blade' | 'armour'; step: number }
  // Errands
  /** Somebody says one line of their tale. */
  | {
      type: 'tell';
      tale: string;
      part: number;
      list: TaleList;
      line: number;
      more: boolean;
      x: number;
      z: number;
    }
  | { type: 'quest'; phase: 'begins' | 'hunted' | 'ready' | 'done'; tale: string; x: number; z: number }
  | { type: 'soulFeels'; tale: string; x: number; z: number; afraid: boolean }
  | { type: 'soulDigs'; x: number; z: number }
  | { type: 'hold'; phase: 'starts' | 'wave' | 'won' | 'lost'; tale: string; x: number; z: number }
  | { type: 'thing'; phase: 'hums' | 'taken' | 'falls'; tale: string; x: number; z: number }
  /** `n` lamps burn now. */
  | { type: 'soulLamp'; phase: 'lit' | 'out'; x: number; z: number; n: number }
  | { type: 'note'; x: number; z: number; voice: number; thing: string; own: boolean }
  | { type: 'melody'; right: boolean; x: number; z: number }
  | { type: 'wager'; phase: 'starts' | 'won' | 'lost'; tale: string; x: number; z: number }
  | {
      type: 'thief';
      phase: 'comes' | 'gives-up' | 'laughs' | 'bolts' | 'loses' | 'hit' | 'caught';
      x: number;
      z: number;
      left: number;
    }
  | { type: 'stolen'; tale: string; x: number; z: number; gold: number; potions: number; scraps: number }
  /** An enemy that came because of an errand leaves with it. */
  | { type: 'mobGone'; x: number; z: number; size: number }
  // Gems
  | {
      type: 'ore';
      phase: 'needs' | 'clinks' | 'hit' | 'breaks';
      ore: string;
      x: number;
      z: number;
      left: number;
    }
  | { type: 'shards'; amount: number; x: number; z: number }
  // The village
  | { type: 'talk'; who: VillagerId; line: number; x: number; z: number }
  | { type: 'talkEnd' }
  /** A blow against the boards in front of the mine. With none left they break. */
  | { type: 'boards'; x: number; z: number; angle: number; left: number }
  | { type: 'enterMine'; x: number; z: number }
  | { type: 'collapse'; x: number; z: number }
  /** Nothing but dust: time to go on inside the mine. */
  | { type: 'swallowed' }
  // The end of the story
  | { type: 'finale'; what: Cue['what']; x: number; z: number }
  // The run
  | { type: 'drop'; pickup: number; x: number; z: number }
  | { type: 'pickup'; pickup: number; x: number; z: number }
  | { type: 'waveStart'; wave: number }
  | { type: 'waveCleared'; wave: number }
  | { type: 'roomDone'; next: string }
  | { type: 'gameOver'; wave: number; kills: number; time: number };
