import type { VillagerId } from '../content/map.ts';
import { TEXT } from '../content/text/en.ts';
import { type Fame, VILLAGE_TEXT } from '../content/text/village.ts';
import type { SimEvent } from '../sim/core/events.ts';
import type { World } from '../sim/world.ts';
import { announce, hint, useUi } from '../ui/store.ts';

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

/** What the game has to do after an event, beyond showing a message. */
export type Consequence =
  'camp' | 'trader' | 'found' | 'descend' | 'save' | 'victory' | 'triumph' | 'peace' | null;

/** Turns what happens in the open world into words for the player. */
export function tell(e: SimEvent, world: World): Consequence {
  const { realm } = world;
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
    case 'lootTaken':
    case 'levelUp':
    case 'bought':
    case 'sold':
      return 'save';
    case 'travel':
      announce(TEXT.camps[e.camp] ?? '', 'place', TEXT.places[realm.place.id] ?? '');
      return 'save';
    case 'chest':
      return 'save';
    case 'gate':
      hint(TEXT.gateOpen);
      return 'save';
    case 'sealed':
      hint(e.boss ? TEXT.guarded : TEXT.sealed(e.left));
      return null;
    case 'locked':
      hint(realm.near?.use === 'camp' ? TEXT.locked.camp : TEXT.locked.chest);
      return null;
    case 'crack':
      if (!e.broken) hint(TEXT.crack);
      return e.broken ? 'save' : null;
    case 'keepsake':
      useUi.getState().set({ found: { id: e.keepsake, count: e.found, all: realm.keepsakes.length } });
      return 'found';
    case 'ambush': {
      if (e.phase === 'start') announce(TEXT.ambush, 'danger');
      if (e.phase !== 'won') return null;
      const seal = realm.ambushes.find((a) => a.spot.id === e.ambush)?.spot.seal ?? false;
      announce(TEXT.ambushWon, 'cleared', seal ? TEXT.sealBroken(realm.sealsLeft) : '');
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
    case 'echoGone':
      if (e.left > 0) hint(TEXT.bosses.unquietOne.pillar);
      return null;
    case 'ritual':
      if (e.phase === 'set') hint(TEXT.ritual.set[e.left] ?? '');
      else if (e.phase === 'broken') hint(TEXT.ritual.broken);
      return null;
    case 'graveSeal':
      useUi.getState().set({ found: { id: e.boss, count: 1, all: 4 } });
      return 'found';
    case 'descend':
      return 'descend';
    case 'peace':
      return 'peace';
    case 'upgrade': {
      const { set, changes } = useUi.getState();
      set({ changes: changes + 1 });
      return 'save';
    }
    default:
      return null;
  }
}
