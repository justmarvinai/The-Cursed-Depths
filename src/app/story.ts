import { dangerOf } from '../content/balance.ts';
import type { VillagerId } from '../content/map.ts';
import { taleOf } from '../content/quests/tales.ts';
import { SEAL_COUNT } from '../content/realm.ts';
import { TEXT } from '../content/text/en.ts';
import { type Fame, VILLAGE_TEXT } from '../content/text/village.ts';
import { DRAINED, SIEGE_TEXT, TASK_TEXT } from '../content/text/works.ts';
import { doorFireOf, middleFireOf } from '../content/world/doorFire.ts';
import type { SimEvent } from '../sim/core/events.ts';
import { depthOfCamp, homeOf, keepsakesOf, levelsOf } from '../sim/realm/layers.ts';
import type { World } from '../sim/world.ts';
import { announce, hint, useUi } from '../ui/store.ts';
import { machine } from './machines.ts';

/** What the village knows about those who came before this hero. */
export function fame(games: number, bosses: Readonly<Record<string, unknown>>): Fame {
  if ('unquietOne' in bosses) return 'over';
  if (Object.keys(bosses).length > 0) return 'won';
  return games > 1 ? 'again' : 'first';
}

/** What somebody in the village says. The first line depends on what they have already seen. */
export function speech(who: VillagerId, line: number, fame: Fame): { text: string; more: boolean } {
  const own = VILLAGE_TEXT.talk[who];
  const lines = fame === 'first' ? own : [VILLAGE_TEXT.greeting[fame][who], ...own.slice(1)];
  const last = lines.length - 1;
  return { text: lines[Math.min(line, last)], more: line < last };
}

/** Fires of the handmade places have a name. The others are called after the level they burn in. */
export const campName = (camp: string): string => {
  const { layer, level } = depthOfCamp(camp);
  if (camp === doorFireOf(layer, level)) return TEXT.doorFire;
  if (camp === middleFireOf(layer, level)) return TEXT.middleFire;
  return TEXT.camps[camp] ?? (levelsOf(layer) > 1 ? TEXT.threshold(level) : TEXT.lastStairs);
};

/** The same in a list of all fires. There the name of the level tells more. */
export const fireName = (camp: string): string =>
  TEXT.camps[camp] ?? TEXT.places[homeOf(depthOfCamp(camp))] ?? campName(camp);

/** The fires of one level: where the hero comes in, the camp of those who were here before, and the last door. */
export interface LevelFires {
  level: number;
  start: string | null;
  camp: string | null;
  door: string | null;
}

/** All burning fires of a layer, one line for each level. */
export function firesOf(layer: number, fires: readonly string[]): LevelFires[] {
  const out: LevelFires[] = [];
  for (const id of fires) {
    const at = depthOfCamp(id);
    if (at.layer !== layer) continue;
    let line = out.find((l) => l.level === at.level);
    if (!line) {
      line = { level: at.level, start: null, camp: null, door: null };
      out.push(line);
    }
    const { level } = at;
    const middle = id in TEXT.camps || id === middleFireOf(layer, level);
    line[id === doorFireOf(layer, level) ? 'door' : middle ? 'camp' : 'start'] = id;
  }
  return out.sort((a, b) => a.level - b.level);
}

/** The last layer has only one level, and nobody has to count to one. */
export const levelName = (layer: number, level: number): string =>
  levelsOf(layer) > 1 ? TEXT.level(level) : '';

/** "Level 3 · Difficulty 4". */
export const levelLine = (layer: number, level: number): string =>
  [levelName(layer, level), TEXT.difficulty(dangerOf(layer, level))].filter(Boolean).join(' · ');

function errand(e: Extract<SimEvent, { type: 'quest' }>): Consequence {
  if (e.phase === 'begins') hint(TEXT.errand.begins);
  if (e.phase === 'hunted') hint(TEXT.errand.hunted);
  if (e.phase === 'done') {
    // The first tool of the game is worth more than a line.
    if (taleOf(e.tale).kind === 'pickaxe') announce(TEXT.pick.title, 'cleared', TEXT.pick.sub);
    else hint(TEXT.errand.done);
  }
  return e.phase === 'hunted' ? null : 'save';
}

/** What the game has to do after an event, beyond showing a message. */
export type Consequence =
  | 'camp'
  | 'trader'
  | 'forge'
  | 'found'
  | 'descend'
  | 'ascend'
  | 'save'
  | 'victory'
  | 'triumph'
  | 'peace'
  | null;

/** Turns what happens in the open world into words for the player. */
export function tell(e: SimEvent, world: World): Consequence {
  const { realm } = world;
  // The village has no realm, only a cart that everybody has forgotten.
  if (world.prologue && e.type === 'cart' && e.phase === 'searched') hint(TEXT.lastLoad);
  if (!realm) return null;
  switch (e.type) {
    case 'place':
      if (e.first) announce(TEXT.places[e.place] ?? '', 'place', TEXT.newPlace);
      return 'save';
    case 'camp':
      hint(TEXT.campLit);
      return 'save';
    case 'rest':
      return 'camp';
    case 'trader':
      return 'trader';
    case 'forge':
      return 'forge';
    case 'forged':
      return 'save';
    case 'pattern':
      hint(TEXT.hero.gear.patternFound(e.tier));
      return 'save';
    case 'wearFound':
      announce(TEXT.hero.wears[e.id].name, 'cleared', TEXT.hero.gear.wearFound);
      return 'save';
    case 'levelUp':
    case 'bought':
    case 'worked':
    case 'dressed':
      return 'save';
    case 'travel':
      announce(campName(e.camp), 'place', TEXT.places[realm.place.id] ?? '');
      return 'save';
    case 'chest':
      return 'save';
    case 'gate':
      hint(TEXT.gateOpen);
      return 'save';
    case 'sealed':
      hint(e.boss ? TEXT.guarded : TEXT.sealed);
      return null;
    case 'locked': {
      const use = realm.near?.use;
      hint(use === 'camp' ? TEXT.locked.camp : use === 'chest' ? TEXT.locked.chest : TEXT.locked.door);
      return null;
    }
    case 'shut':
      hint(TEXT.doorShut(e.keepsake, e.foes, e.tasks));
      return null;
    case 'task':
      if (e.done >= e.of) hint(TASK_TEXT[e.text].done);
      else hint(`${TASK_TEXT[e.text].line} ${e.done} / ${e.of}`);
      return 'save';
    case 'drained':
      hint(DRAINED);
      return 'save';
    case 'siege':
      if (e.what === 'begins') announce(SIEGE_TEXT.begins, 'danger');
      else if (e.what === 'wave') announce(SIEGE_TEXT.wave(e.wave, e.of), 'wave');
      else if (e.what === 'cleared') announce(TEXT.waveCleared, 'cleared', SIEGE_TEXT.next);
      if (e.what !== 'won') return null;
      announce(SIEGE_TEXT.won, 'cleared', SIEGE_TEXT.wonSub);
      return 'victory';
    case 'work':
      return machine(e, world);
    case 'ready':
      hint(TEXT.doorReady);
      return 'save';
    case 'door':
      return 'save';
    case 'foe':
      hint(TEXT.strongLeft(e.left));
      return 'save';
    case 'crack':
      if (!e.broken) hint(TEXT.crack);
      return e.broken ? 'save' : null;
    case 'keepsake': {
      const all = keepsakesOf(realm.layer);
      const count = realm.found.filter((k) => all.includes(k)).length;
      useUi.getState().set({ found: { id: e.keepsake, layer: realm.layer, count, all: all.length } });
      return 'found';
    }
    case 'dawn':
      announce(TEXT.dawn, 'cleared', TEXT.dawnSub);
      return null;
    case 'ambush': {
      if (e.phase === 'start') announce(TEXT.ambush, 'danger');
      if (e.phase !== 'won') return null;
      announce(TEXT.ambushWon, 'cleared');
      return 'victory';
    }
    case 'boss': {
      const text = TEXT.bosses[e.boss];
      if (e.event === 'cart') hint(text.open);
      if (e.event === 'cart') return null;
      if (e.event === 'won') {
        announce(text.won, 'cleared', text.wonSub);
        return 'triumph';
      }
      announce(e.phase === 0 ? text.name : text.phase[e.phase - 1], 'danger', text.line[e.phase]);
      return null;
    }
    case 'pillar':
      hint(TEXT.bosses[realm.bosses.find((b) => b.active)?.spot.id ?? '']?.pillar ?? '');
      return null;
    case 'heart': {
      const text = TEXT.bosses.ancientRoot;
      hint(e.open ? text.open : text.pillar);
      return null;
    }
    case 'grave':
      // Said once in every fight, when the first hole is there.
      if (e.phase === 'open' && e.grave === 1) hint(TEXT.bosses.gravedigger.pillar);
      return null;
    case 'echoGone':
      if (e.left > 0) hint(TEXT.bosses.unquietOne.pillar);
      return null;
    case 'ritual':
      if (e.phase === 'set') hint(TEXT.ritual.set[Math.min(e.left, TEXT.ritual.set.length - 1)]);
      else if (e.phase === 'broken') hint(TEXT.ritual.broken);
      return null;
    case 'graveSeal':
      useUi
        .getState()
        .set({ found: { id: e.boss, layer: world.layer, count: world.layer, all: SEAL_COUNT } });
      return 'found';
    case 'descend':
    case 'ascend':
      return e.type;
    case 'peace':
      return 'peace';
    case 'quest':
      return errand(e);
    case 'hold':
      if (e.phase === 'lost') hint(TEXT.errand.holdLost);
      return null;
    case 'soulFeels':
      if (e.afraid) hint(TEXT.errand.afraid);
      return null;
    case 'melody':
      hint(e.right ? TEXT.errand.right : TEXT.errand.wrong);
      return null;
    case 'wager':
      if (e.phase === 'lost') hint(TEXT.errand.betLost);
      return null;
    case 'thing':
      return e.phase === 'taken' ? 'save' : null;
    case 'stolen':
      announce(
        TEXT.errand.thief,
        'danger',
        e.scraps > 0
          ? TEXT.errand.stolenScraps(e.scraps)
          : e.gold > 0
            ? TEXT.errand.stolenGold(e.gold)
            : TEXT.errand.stolenPotions,
      );
      return 'save';
    case 'thief':
      if (e.phase === 'hit') hint(TEXT.errand.thiefLeft(e.left));
      if (e.phase === 'caught') hint(TEXT.errand.thiefCaught);
      return e.phase === 'caught' ? 'save' : null;
    case 'ore':
      if (e.phase === 'needs') hint(TEXT.noPick);
      if (e.phase === 'clinks') hint(TEXT.clinks);
      return e.phase === 'breaks' ? 'save' : null;
    case 'shrine':
      return 'save';
    case 'blessing':
      if (e.phase === 'begins') hint(`${TEXT.gifts[e.id].name}. ${TEXT.gifts[e.id].what}.`);
      return null;
    case 'wish':
      if (e.phase === 'poor') hint(TEXT.tooPoor(e.amount));
      // What an altar gives speaks for itself.
      if (e.phase === 'answers' && e.wish && e.wish !== 'blesses') hint(TEXT.wishes[e.wish]);
      return e.phase === 'answers' ? 'save' : null;
    case 'upgrade': {
      const { set, changes } = useUi.getState();
      set({ changes: changes + 1 });
      return 'save';
    }
    default:
      return null;
  }
}
