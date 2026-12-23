# Testing

## Automatic checks

| Kind        | Tool       | What it covers                                                                             |
| ----------- | ---------- | ------------------------------------------------------------------------------------------ |
| Rules       | Vitest     | damage, combo timing, dash, status effects, loot odds, XP, inventory, saves and migrations |
| World       | Vitest     | every chest, camp and gate reachable, seals closed, no pack inside rock, packs and fog     |
| Content     | Vitest     | every enemy, item, place and text is complete, with no missing text                        |
| Boundaries  | Vitest     | `sim` imports no rendering code                                                            |
| Journey     | Vitest     | automatic travellers of several styles play the mine from the first fire to the shaft      |
| Browser     | Playwright | new game, camp, map, death, bag, trader, closing and continuing, practice, no errors       |
| Screenshots | Playwright | every place, enemy, boss and screen is rendered and looked at                              |

CI runs on every push. A milestone is not finished while anything is red.

`src/app/bot.ts` is the automatic player for unit tests, browser tests, pictures and balance runs. Its `skill` is the chance to notice a danger in time. `tests/tools/journey.ts` puts it on a journey through the open world.

Three measurements are separate commands:

- `node tests/tools/balance.ts 0.55 3 lancer`: health, gold and deaths at every goal for a player of that skill, seed and style (`styles.ts`). With `short` at the end it prints one line
- `node tests/tools/weapons.ts`: how far a bot gets with each of the six weapon classes
- `node tests/tools/load.ts`: triangles and draw calls in all nine places (needs the dev server on port 5199)

Keep the suites fast: independent groups run in parallel, and quick checks finish in about a minute. Long bot runs are a separate command.

**What cannot be tested automatically:** whether combat feels good, whether sound is pleasant, and real frame rates. The development container has no graphics card. That is what your playtests are for.

## Developer menu

Available in test builds, removed from the 1.0 release. Opens with `F1` in the game. It has: go to any place or to the trader, show the whole map, gold, levels, drop any piece in any rarity, break all seals, all enemies, elites with any modifier, weapon elements, god mode, one-hit kills, healing, endless potions, slow motion, hitboxes, frame rate and seed. In practice also wave and room. Later:

- jump to any layer or boss
- enter a seed to play the same game again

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
