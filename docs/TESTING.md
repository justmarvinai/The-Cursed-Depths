# Testing

## Automatic checks

| Kind           | Tool       | What it covers                                                                                                        |
| -------------- | ---------- | --------------------------------------------------------------------------------------------------------------------- |
| Rules          | Vitest     | damage, combo timing, dash, status effects, classes, gear, powers, XP, saves and migrations                           |
| World          | Vitest     | every chest, camp and gate reachable, seals closed, no pack inside rock, packs and fog                                |
| Content        | Vitest     | every enemy, item, place and text is complete, with no missing text                                                   |
| Sidequests     | Vitest     | every kind from the request to the thanks, saving in between, a place for each in many seeds                          |
| Special levels | Vitest     | the guide gets through every one of them in three seeds, with at most two hits, and through every room alone          |
| Machines       | Vitest     | levers, plates, bridges, lifts, traps, riddles, water, storm, echo, rising lava, waves, rides, saving                 |
| Boundaries     | Vitest     | `sim` imports no rendering code                                                                                       |
| Difficulty     | Vitest     | every level is harder than the one before, and the table of growth fits real heroes of all classes                    |
| Rooms anew     | Vitest     | falls, traps and wrong answers lead to the entrance of the room, in every level with a task                           |
| Journey        | Vitest     | automatic travellers of several classes play the mine from the first fire to the shaft                                |
| Boss           | Vitest     | phases, pillars, carts, starting again after a death, reward, saving in every state                                   |
| Village        | Vitest     | everybody can be reached, talks, boards, collapse, lessons, records and old formats                                   |
| Ending         | Vitest     | time to read every line, ways of the nine souls, sunrise, skipping, words afterwards                                  |
| Sound          | Vitest     | every sound and instrument is clean, every note fits its bar, music follows the game                                  |
| Browser        | Playwright | opening, ending, village, camp, map, boss, records, death, creator, gear, forge, trader, closing, practice, no errors |
| Screenshots    | Playwright | every place, enemy, boss and screen is rendered and looked at                                                         |

CI runs on every push. A milestone is not finished while anything is red.

`src/app/bot.ts` is the automatic player for unit tests, browser tests, pictures and balance runs. Its `skill` is the chance to notice a danger in time. `tests/tools/journey.ts` puts it on a journey through the open world.

These tools are separate commands:

- `node tests/tools/balance.ts 0.55 3 lancer`: health, gold and deaths at every goal for a player of that skill, seed and class (`knight`, `assassin`, `barbarian`, `viking`, `lancer`, `templar`). With `short` after the style it prints one line. A number from `2` to `5` after that plays the Enchanted Jungle, the Frost Caverns, the Lava Chambers or the Forgotten Tombs, with a hero who really walked through everything before (`heroes.ts` keeps these heroes)
- `node tests/tools/weapons.ts`: how far a bot gets with each of the six classes
- `node tests/tools/deaths.ts lancer 2 0.6 3`: who kills a traveller, and where. The last number is the layer
- `node tests/tools/hurts.ts lancer 2 0.6 3`: what costs a traveller their health, in the same way
- `node tests/tools/boss.ts 0.3,0.6,0.9 4 2`: how often travellers with the gear they have beat a boss, for several skills. The last number is the layer
- `node tests/tools/trips.ts lancer 2 1 5`: one walk through several layers, with deaths, health lost, kills and level for each level. The best view of how hard the whole game is. The heroes are remembered for `boss.ts`
- `node tests/tools/remarks.ts knight 2 1 9`: what the hero says on such a walk, and when. The arguments are class, seed, layer and the last level
- `node tests/tools/levels.ts 3 1,5,9 7,8 out.png`: digs levels of a layer for some seeds, counts what is in them and draws them as a map
- `node tests/tools/load.ts`: triangles and draw calls in the village and at three places in each of the ten levels (needs the dev server on port 5199). The second argument is one level, or `""` for all, the third is the layer
- `node tests/shots/tales.ts folder 7 runa grete+`: pictures of sidequests in the game with seed 7. A name alone is the request, a name with `+` is what comes after it (needs the dev server)
- `node tests/shots/works.ts out 1 5 3 1600x900 ride:1*>6`: pictures of machines and rides in one level: folder and name, layer, level, seed, size, then what to show. `list` prints everything that can be named (needs the dev server)
- `node tests/shots/looks.ts out.png 1800x1000 "knight,hair:swept;assassin,body:female,tier:3" "close=1&columns=3"`: pictures of heroes side by side, with any look, gear and costume. `"icons=weapon"` shows the pictures of all weapons (needs the dev server)
- `node tests/tools/music.ts folder title:20 foreman-all:27`: renders music into WAV files and pictures of all tones (needs the dev server)

Keep the suites fast: independent groups run in parallel, and quick checks finish in about a minute. Long bot runs are a separate command.

**What cannot be tested automatically:** whether combat feels good, whether sound is pleasant, and real frame rates. The development container has no graphics card. That is what your playtests are for.

## Developer menu

Available in test builds, removed from the 1.0 release. Opens with `F1` in the game. It has: the opening, the ending, the village, **go to any layer, gear for this place** (a level and gear as somebody would have who played up to here, `app/readyHero.ts`), go to any place, to the boss or to the trader, show the whole map, gold, levels, gear of any stage and with all its steps, every costume, scraps, cores and gems, break all seals, all enemies, elites with any modifier, weapon elements, god mode, one-hit kills, healing, endless potions, slow motion, hitboxes, frame rate and seed. In practice also wave, room and seed. A game with cheats does not count for the records.

## Playtest after each milestone

1. Claude announces the milestone with a pull request, a list of new things, what to pay attention to, and known issues.
2. You play. There is no time limit.
3. You send feedback in any form. This is enough:

```
Works well:
Annoying or broken:
Feels too easy / too hard / too slow:
Looks or sounds wrong:
Place, and seed (F1, for bugs):
```

4. Claude fixes and adjusts, and logs balance changes in BALANCE.md.
5. You merge the pull request or say "Milestone approved". Only then does the next one start.
