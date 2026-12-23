# Roadmap to 1.0

**Status: milestone 2 is finished, now with the new interface look, and waits for your test. Milestone 3 starts after your approval.**

Each milestone ends with a playable version, a pull request and a stop. The next one begins only after the owner merges it or writes "Milestone approved". How testing works: [docs/TESTING.md](docs/TESTING.md).

|     # | Milestone           | Version | What you get                                      | Status        |
| ----: | ------------------- | ------- | ------------------------------------------------- | ------------- |
|     1 | First Blood         | 0.1     | One beautiful room, and combat that feels right   | done          |
|     2 | Dangers of the Mine | 0.2     | All enemies and traps of the first layer          | ready to test |
|     3 | Into the Deep       | 0.3     | Random floors, doors, map, saving                 | planned       |
|     4 | Loot and Power      | 0.4     | Equipment, inventory, levels, merchant            | planned       |
|     5 | The Foreman         | 0.5     | First boss, music, story, menus: layer 1 complete | planned       |
|     6 | Frost Caverns       | 0.6     | Layer 2 complete                                  | planned       |
|     7 | Lava Chambers       | 0.7     | Layer 3 complete                                  | planned       |
|     8 | Enchanted Jungle    | 0.8     | Layer 4 complete                                  | planned       |
|     9 | Origin of the Curse | 0.9     | Layer 5, final boss, ending: all content in       | planned       |
|    10 | Release             | 1.0     | Balance, polish, performance, launch              | planned       |
| later | Windows version     | -       | Electron. Not part of this plan                   | after 1.0     |

The first five milestones build the systems and finish layer 1 to final quality. The next four fill the game with content on that proven base. Combat comes first, because nothing else can save a game that does not feel good.

---

## Milestone 1: First Blood (0.1)

**Goal:** fighting in a single room is already fun.

- Project setup, automatic checks, a build that runs on Vercel without extra settings
- Fixed-step simulation, input with buffering, 2D collision
- Asset pipeline: sculpting, rigging, baking, procedural textures
- The hero with full animation, longsword with three-hit combo, heavy attack and dash
- One finished mine room: rock, timber, rails, lanterns, dust, shadows, post-processing
- Cursed Miner and Cave Rat with attack tokens and hit reactions
- Hit-stop, trails, sparks, damage numbers, camera shake, first sound effects
- Health display, death and quick restart, endless waves for practice
- Developer menu, quality settings

**Please test:** movement and dash. Does the combo have weight? Is every hit you take understandable? Do you like the look? Does it run smoothly on your PC?

**Done when:** 60 fps on the reference PC, all checks green, combat values approved by you.

## Milestone 2: Dangers of the Mine (0.2)

**Goal:** six enemy types force different tactics.

- Gloom Bat, Powder Man, Timber Guard, Lantern Bearer
- Elites with all eight modifiers
- Spikes, mine carts, collapsing ceiling, powder kegs, all usable against enemies
- Status effects, blocking and guard breaking, knockback into hazards
- Healing potions
- Encounter budget and waves, five more rooms, selectable in the developer menu

**Please test:** is it clear whom to attack first? Are traps fair? Are mixed groups readable or chaotic?

**Done when:** every enemy has a clear counter, and no attack comes without warning.

## Milestone 3: Into the Deep (0.3)

**Goal:** a real run through nine random floors.

- Floor generator with all 27 room templates of layer 1. This makes a level something to explore: 5 to 9 connected rooms with branches and secrets
- Doors, room transitions, exit shaft
- Normal, trap, elite, treasure and secret rooms, Cursed Altars, healing spring
- Minimap and map screen
- Floor plan and rising difficulty
- Automatic saving and resuming, permadeath, run summary
- Loading between floors in under 2 seconds

**Please test:** play several runs. Do floors feel different? Is the pace right? Close the browser in the middle of a run and come back.

**Done when:** 10,000 generated floors pass every check, and saving survives closing at any moment.

## Milestone 4: Loot and Power (0.4)

**Goal:** what you find changes how you play.

- Eight equipment slots, five rarities, all affixes, the eight layer 1 uniques
- Six weapon classes with their own combos and animations
- Armour visible on the hero
- Inventory, comparison tooltips, breaking down items
- XP, levels, attributes, character screen
- Chests, gold, loot beams and sounds, merchant

**Please test:** is finding loot exciting? Which weapon is your favourite, which one is bad? Is the inventory quick to use?

**Done when:** at least four clearly different playing styles can reach floor 9.

## Milestone 5: The Foreman (0.5)

**Goal:** layer 1 is finished to release quality, from the title screen to the first boss.

- The Cursed Foreman with arena, three phases, music and rewards
- Opening scene, mine entrance with villagers, first-run hints
- Title screen, settings, rebinding, records, pause, credits
- Complete sound: music with calm and combat versions, ambience, mixer

**Please test:** play from the start like a new player. Better still, let someone play who knows nothing about the game, and watch.

**Done when:** a new player understands the game without help. **This is the most important checkpoint:** everything after it repeats this quality four more times.

## Milestones 6, 7 and 8: Frost, Lava, Jungle (0.6 to 0.8)

**Goal for each:** a new world with its own way of fighting.

- Six enemies, three to four traps, one boss with arena and theme
- 27 room templates, own materials, light, effects and music
- Eight uniques and the layer's look for all armour
- Layer mechanics: ice and cover (6), lava and safe zones (7), roots and poison (8)
- Fixes and wishes from the previous milestone

**Please test:** does the layer feel new, or like the old one in other colours? Is the boss fair? Is the step up in difficulty right?

**Done when:** the whole game up to this point can be played in one run.

## Milestone 9: Origin of the Curse (0.9)

**Goal:** the game is complete from start to finish.

- Layer 5 with enemies, traps, rooms, six uniques and corrupted enemies from earlier layers
- The Unquiet One with three phases, the ritual that puts it to rest, the ending, the final summary
- Story notes and villager lines for the whole game

**Please test:** does the finale feel earned? Does the ending satisfy you?

**Done when:** all content from [CONTENT.md](docs/CONTENT.md) is in the game.

## Milestone 10: Release (1.0)

**Goal:** a finished game, not a finished feature list.

- Balance with thousands of simulated runs and your feedback
- Steady 60 fps at Full HD, long-session stability, all desktop browsers
- Accessibility, final text review, final sound mix
- Polish of every animation, effect and screen that is below the best ones
- Developer menu removed, page preview and icon, final documentation

**Please test:** play the complete game. Everything that bothers you counts.

**Done when:** no known serious bugs, all checks green, and you say it is ready.

---

## Risks

| Risk                                      | What we do                                                                                               |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Combat does not feel good                 | It is built and approved first                                                                           |
| Generated characters look stiff or simple | The look test proved the base. Milestone 1 brings the hero to final quality before 35 more models follow |
| Rooms repeat over 50 floors               | Template history, mirroring, random contents, more templates where testing shows repetition              |
| Rich graphics stutter on some PCs         | Budgets checked in every milestone, lower quality levels available                                       |
| Generated music disappoints               | First full tracks in milestone 5. Files can be swapped at any time                                       |
| Late deaths frustrate                     | Run length and mercy rules are tuned with your feedback                                                  |
