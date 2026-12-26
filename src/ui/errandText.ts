import { wordsOf } from '../content/quests/tales.ts';
import { TEXT } from '../content/text/en.ts';
import { TALE_TEXT } from '../content/text/tales.ts';
import { SKIN_USE, WORK_USE } from '../content/text/works.ts';
import type { SimEvent } from '../sim/core/events.ts';
import type { Progress } from '../sim/quests/quest.ts';
import type { Target } from '../sim/realm/realm.ts';
import { wishPrice } from '../sim/realm/wonders.ts';
import type { World } from '../sim/world.ts';
import type { Speech } from './store.ts';

/** What somebody down there says. Part 1 of a letter is said by whoever waits for it. */
export function taleSpeech(e: Extract<SimEvent, { type: 'tell' }>): Speech {
  const text = TALE_TEXT[e.tale];
  const { name, role } = (e.part === 1 && text.other) || text;
  const key = `${e.tale}-${e.list}-${e.line}`;
  return { name, role, key, text: wordsOf(e.tale, e.part, e.list, e.line), more: e.more };
}

/** The line below the map, with what is still missing. */
export function errandLine({ tale, done, all, left, next }: Progress): string {
  const { errand } = TEXT;
  const count = all === 0 ? '' : all === 100 ? errand.percent(done) : errand.count(done, all);
  const { task, back } = TALE_TEXT[tale];
  if (next === 'back' && back) return back;
  if (next === 'light') return errand.light;
  return [task, count, left === null ? '' : errand.seconds(left)].filter(Boolean).join(' · ');
}

/** What the key does here. */
export function keyWords(world: World, near: Target): string {
  const { realm } = world;
  if (near.use === 'camp' && !realm?.camps.find((c) => c.spot.id === near.id)?.done) return TEXT.use.light;
  if (near.use === 'ore' && !world.player.pick) return TEXT.use.noPick;
  if (near.use === 'thing') {
    const tale = realm?.errands.of(near.id)?.tale.id ?? '';
    return TALE_TEXT[tale]?.thing ?? TEXT.use.thing;
  }
  if (near.use === 'well') return TEXT.wish(wishPrice(world.layer));
  const own = SKIN_USE[world.works.plan?.skin ?? '']?.[near.use];
  if (own) return own;
  return near.use in TEXT.use ? TEXT.use[near.use as keyof typeof TEXT.use] : WORK_USE[near.use];
}
