# Testing

## Automatic checks

| Kind        | Tool       | What it covers                                                                             |
| ----------- | ---------- | ------------------------------------------------------------------------------------------ |
| Rules       | Vitest     | damage, combo timing, dash, status effects, loot odds, XP, inventory, saves and migrations |
| Dungeon     | Vitest     | thousands of seeds: every floor reachable, doors match, no blocked anchors, no repeats     |
| Content     | Vitest     | every enemy, item, room and text is complete, with no missing text                         |
| Boundaries  | Vitest     | `sim` imports no rendering code                                                            |
| Bot runs    | Vitest     | a bot plays full runs without errors or endless loops                                      |
| Browser     | Playwright | game starts, a room can be played, save and resume works, no console errors                |
| Screenshots | Playwright | every room, enemy, boss and screen is rendered and looked at                               |

CI runs on every push. A milestone is not finished while anything is red.

`src/app/bot.ts` is the automatic player for unit tests, browser tests, pictures and balance runs. Its `skill` is the chance to notice a danger in time.

Keep the suites fast: independent groups run in parallel, and quick checks finish in about a minute. Long bot runs are a separate command.

**What cannot be tested automatically:** whether combat feels good, whether sound is pleasant, and real frame rates. The development container has no graphics card. That is what your playtests are for.

## Developer menu

Available in test builds, removed from the 1.0 release. Opens with `F1` during a fight. In 0.2 it has: wave, room, all enemies, elites with any modifier, weapon elements, god mode, one-hit kills, healing, endless potions, slow motion, hitboxes, frame rate and seed. The full list for later milestones:

- jump to any layer, floor, room type or boss
- god mode, one-hit kills, full potions
- give any item or gold, set the character level
- show hitboxes, frame time and seed
- enter a seed to replay an exact run

Runs that used it do not count towards the records.

## Playtest after each milestone

1. Claude announces the milestone with a pull request, a list of new things, what to pay attention to, and known issues.
2. You play. There is no time limit.
3. You send feedback in any form. This is enough:

```
Works well:
Annoying or broken:
Feels too easy / too hard / too slow:
Looks or sounds wrong:
Seed (F1, for bugs):
```

4. Claude fixes and adjusts, and logs balance changes in BALANCE.md.
5. You merge the pull request or say "Milestone approved". Only then does the next one start.
