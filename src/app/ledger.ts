import type { SaveStorage } from '../platform/storage.ts';
import { bestOf, type Records, updateRecords } from '../save/records.ts';
import type { World } from '../sim/world.ts';

/** Seconds between two notes of the playing time. */
const OFTEN = 15;
/** After a pause of the browser the first picture comes minutes later. Nobody has played in between. */
const LONGEST = 1;

/** Keeps the numbers that outlive a single game: how many were slain, how fast a boss fell. */
export class Ledger {
  private readonly storage: SaveStorage;
  /** What has already been written down of the game that is being played. */
  private kills = 0;
  private time = 0;
  /** Seconds in front of the screen that have not been written down yet. */
  private waiting = 0;

  constructor(storage: SaveStorage) {
    this.storage = storage;
  }

  /** A game begins or goes on. Everything before this moment has been counted. */
  open(world: World): void {
    this.kills = world.kills;
    this.time = world.time;
  }

  started(): Records {
    return updateRecords(this.storage, ({ games }) => ({ games: games + 1 }));
  }

  /** Somebody is playing, wherever the hero is and whatever they do. Written down now and then. */
  lives(seconds: number): Records | null {
    this.waiting += Math.min(seconds, LONGEST);
    return this.waiting < OFTEN ? null : this.remember();
  }

  /** Writes down the whole time that somebody has played. */
  remember(): Records | null {
    const { waiting } = this;
    if (waiting <= 0) return null;
    this.waiting = 0;
    return updateRecords(this.storage, ({ total }) => ({ total: total + waiting }));
  }

  /** Adds what has happened since the last time. Games with cheats do not count. */
  note(world: World, death = false): Records | null {
    if (!world.realm || world.cheats.used) return null;
    const kills = world.kills - this.kills;
    const time = world.time - this.time;
    if (kills <= 0 && time < 1 && !death) return null;
    this.open(world);
    const { charLevel } = world.player.growth;
    return updateRecords(this.storage, (old) => ({
      slain: old.slain + kills,
      played: old.played + time,
      deaths: old.deaths + (death ? 1 : 0),
      charLevel: Math.max(old.charLevel, charLevel),
    }));
  }

  beaten(world: World, boss: string): Records | null {
    const { realm } = world;
    const record = realm?.bosses.find((b) => b.spot.id === boss)?.record;
    if (!realm || !record || world.cheats.used) return null;
    const { deaths, hard } = realm;
    return updateRecords(this.storage, ({ bosses }) => ({
      bosses: {
        ...bosses,
        [boss]: bestOf(bosses[boss], { fight: record.time, time: world.time, deaths, hard }),
      },
    }));
  }
}
