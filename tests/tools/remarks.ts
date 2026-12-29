/** What the hero says on the way through a layer, up to a level: node tests/tools/remarks.ts knight 2 1 9 */
import { Remarks } from '../../src/app/remarks.ts';
import { STEP } from '../../src/sim/world.ts';
import { walk } from './heroes.ts';

const [, , name = 'knight', seed = '2', layer = '1', to = '3'] = process.argv;
const kept = new Map<string, string>();
const remarks = new Remarks({
  read: (k) => kept.get(k) ?? null,
  write: (k, v) => void kept.set(k, v),
  remove: (k) => void kept.delete(k),
});
let [said, time] = [0, 0];
walk({
  name: name as never,
  seed: Number(seed),
  skill: 0.6,
  layer: Number(layer),
  to: Number(to),
  enter(world, t) {
    remarks.clear();
    let deaths = world.realm?.deaths ?? 0;
    t.onStep = (w) => {
      for (const e of w.peekEvents()) remarks.handle(e, w);
      if (w.realm && w.realm.deaths > deaths) {
        deaths = w.realm.deaths;
        remarks.woke();
      }
      const s = remarks.update(w, STEP, 'plenty');
      if (!s) return;
      said++;
      console.log(
        `${w.map.id} ${(w.time / 60).toFixed(1).padStart(5)} min  ${s.id.padEnd(10)} ${s.text}  [${s.sound ?? 'heroHums'}]`,
      );
    };
  },
  leave({ time: t }) {
    time = t;
  },
});
console.log(`${said} remarks in ${(time / 60).toFixed(0)} minutes`);
