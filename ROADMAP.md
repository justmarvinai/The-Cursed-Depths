# Roadmap to 1.0

**Status: milestones 1 to 9.1 are done. Milestone 9.2 (more life in every level) is merged with all its updates up to 0.11.6. Version 0.12.0 (classes, a hero of your own, gear that grows, hordes, one line of difficulty) waits for your test. The next one starts after your approval.**

Each milestone ends with a playable version, a pull request and a stop. The next one begins only after the owner merges it or writes "Milestone approved". How testing works: [docs/TESTING.md](docs/TESTING.md).

|     # | Milestone           | Version | What you get                                        | Status        |
| ----: | ------------------- | ------- | --------------------------------------------------- | ------------- |
|     1 | First Blood         | 0.1     | One beautiful room, and combat that feels right     | done          |
|     2 | Dangers of the Mine | 0.2     | All enemies and traps of the first layer            | done          |
|     3 | Into the Deep       | 0.3     | A large open mine: camps, map, secrets, saving      | done          |
|     4 | Loot and Power      | 0.4     | Equipment, inventory, levels, merchant              | done          |
|     5 | The Foreman         | 0.5     | First boss, music, story, menus: layer 1 complete   | done          |
|     6 | Frost Caverns       | 0.6     | The ice complete, hordes and champions in layer 1   | done          |
|     7 | Lava Chambers       | 0.7     | The fire complete, twin hammers                     | done          |
|     8 | Enchanted Jungle    | 0.8     | The jungle complete (the second layer since 0.11.5) | done          |
|     9 | Origin of the Curse | 0.9     | Layer 5, final boss, ending                         | done          |
|   9.1 | Ten Levels Deep     | 0.10    | Ten levels in every layer, new boss of the tombs    | done          |
|   9.2 | Living Depths       | 0.11    | Sidequests, gems and a forge, things that break     | done          |
|  9.25 | Six Heroes          | 0.12    | Classes, character creator, gear that grows, hordes | ready to test |
|   9.3 | Layer 6             | 0.13    | Ten levels, a boss, the sixth miner                 | planned       |
|   9.4 | Layer 7             | 0.14    | Ten levels, a boss, the seventh miner               | planned       |
|   9.5 | Layer 8             | 0.15    | Ten levels, a boss, the eighth miner                | planned       |
|   9.6 | Layer 9             | 0.16    | Ten levels, a boss, the ninth miner                 | planned       |
|   9.7 | The Last Layer      | 0.17    | Layer 10: the way to the grave, the ending          | planned       |
|    10 | Release             | 1.0     | Balance, polish, performance, launch                | planned       |
| later | Windows version     | -       | Electron. Not part of this plan                     | after 1.0     |

The first five milestones build the systems and finish layer 1 to final quality. The others fill the game with content on that proven base. Combat comes first, because nothing else can save a game that does not feel good.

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

**Goal:** a mine that you want to explore.

Changed on request of your friend: no random floors with locked rooms and no lost progress after every death, but one large world that can be explored freely.

- The Old Mine as one connected world with nine places, each with its own mood
- Enemy packs that live there, notice you, call each other and give up when you run away
- Campfires: rest, save, travel, spend gold. You wake there after a death
- Chests, secret chambers behind loose stones, nine keepsakes of missing workers with short stories
- Shortcuts with levers, three seals with special fights, the last gate and the way down
- Minimap and map that show what you have seen
- Automatic saving, "Continue", and "One life" as an optional hard mode
- The interface goes back towards its first, calm look. The golden mouse pointer stays

**Please test:** do you want to know what is behind the next corner? Do you find your way? Is losing a quarter of your gold fair? Close the browser in the middle of a fight and come back.

**Done when:** the whole mine can be played from the first fire to the shaft, and saving survives closing at any moment.

## Milestone 4: Loot and Power (0.4)

**Goal:** what you find changes how you play.

- Eight equipment slots, five rarities, all affixes, the eight layer 1 uniques
- Six weapon classes with their own combos and animations
- Armour visible on the hero
- Inventory, comparison tooltips, breaking down items
- XP, levels, attributes, character screen
- Chests, gold, loot beams and sounds, merchant

**Please test:** is finding loot exciting? Which weapon is your favourite, which one is bad? Is the inventory quick to use?

**Done when:** at least four clearly different playing styles can reach the shaft.

## Milestone 5: The Foreman (0.5)

**Goal:** layer 1 is finished to release quality, from the title screen to the first boss.

- The Cursed Foreman with arena, three phases, music and rewards
- Opening scene, mine entrance with villagers, first-run hints
- Records and credits
- Complete sound: music with calm and combat versions, ambience, mixer

**Please test:** play from the start like a new player. Better still, let someone play who knows nothing about the game, and watch.

**Done when:** a new player understands the game without help. **This is the most important checkpoint:** everything after it repeats this quality four more times.

## Milestones 6, 7 and 8: Frost, Lava, Jungle (0.6 to 0.8)

**Goal for each:** a new world with its own way of fighting.

- Six enemies, three to four traps, one boss with arena and theme
- An open world with about nine places, own materials, light, effects and music
- Eight uniques and the layer's look for all armour
- Layer mechanics: ice and cover (6), lava and safe zones (7), roots and poison (8)
- Fixes and wishes from the previous milestone

**Please test:** does the layer feel new, or like the old one in other colours? Is the boss fair? Is the step up in difficulty right?

**Done when:** the whole game up to this point can be played without a break.

## Milestone 9: Origin of the Curse (0.9)

**Goal:** the game is complete from start to finish.

- Layer 5 with enemies, traps, places, six uniques and corrupted enemies from earlier layers
- The Unquiet One with three phases, the ritual that puts it to rest, the ending
- Story notes and villager lines for the whole game

**Please test:** does the finale feel earned? Does the ending satisfy you?

**Done when:** all content from [CONTENT.md](docs/CONTENT.md) is in the game.

## Milestone 9.1: Ten Levels Deep (0.10)

**Goal:** the wishes from the playtest of 0.9, and the shape that the whole game will have.

- Every layer has ten levels instead of one large world. Nine of them are a little smaller and a little different in every game, the tenth is the boss, whose arena has not changed
- One keepsake in each level, and a door to the next one. It opens when the keepsake is found and all strong enemies are beaten
- Each layer belongs to one of the nine miners who died in it. The nine keepsakes tell one life
- The Forgotten Tombs have a boss of their own, the Gravedigger. The Unquiet One waits below, in the last layer
- The void can be walked into. All gaps can be crossed. Enemies keep away from gravity wells
- Halls that the shadow has taken: it bites whoever stands in the dark, until enough candles burn. The grave lantern keeps it away for a while
- Enemies climb out of graves and break out of statues, ice and roots
- Arrows on the ground point the right way, and the hero holds all weapons the right way round

**Please test:** is a level too long or too short? Do you always know what the door still wants? Is the shadow fair? Is the Gravedigger a worthy boss for the fifth layer?

**Done when:** the way from the first door to the last grave can be played without a break.

## Milestone 9.2: Living Depths (0.11)

**Goal:** the wishes from the playtest of 0.10. Every corner of a level has something in it.

- About 80 % more enemies, no empty rooms
- The first mission: bring Runa her pickaxe back. With it the hero digs gems out of the rock, and behind every beaten boss a smithy makes a weapon out of them
- 36 sidequests of ten kinds, one or two in every level, and some that lead through several levels. One of them is a thief who has to be caught
- Crates, barrels, stones, statues and cracked pillars break. Sometimes there is something in them
- Rooms behind rock that nobody has marked
- Altars, wishing wells, gongs, crystals that sing, small animals, plants that bend
- The twin hammers send out copies made of light instead of turning the hero, and hit a little less hard
- The left shoulder no longer swings while the hero runs

**Please test:** do you want to help the people down there, or do you walk past? Which kind of sidequest is boring, which one unfair? Is there too much going on in one level now? Do you collect enough gems for a weapon at the forge, and is that weapon worth it?

**Done when:** no room is empty, and every sidequest can be finished in every level where it can happen.

### Update 0.11.1

The wishes from the playtest of 0.11: a quest log on `J` with a story for everybody, thanks that come by themselves, words that disappear, a mole that moves, boots that bend with the leg, a war hammer that is held the right way, and twin hammers that come back when they are called.

**Please test:** do the words disappear when they should, and is there enough time to read them? Does the quest log answer your questions? Does the hammer look right in a fight?

### Update 0.11.2

The wishes from the second playtest of 0.11: a clear map over the game with a second press of `M`, dark chambers behind bars at both ends of the rails, and mine carts that can be pushed.

**Please test:** can you still see your enemies through the clear map, and is it big enough? Do you notice the carts, and is it worth pushing them? Do the ends of the rails look right?

### Update 0.11.3

Three more wishes: a campfire in front of every door to the next level, the whole time that somebody has played in the settings, and no old messages any more after a menu was closed.

**Please test:** does the fire at the door help, or does it make a level too easy? Do you find the time in the settings? Does any old text still come back?

### Update 0.11.4

Four wishes: the version number on every screen, a Flame Colossus who also reaches the bridge at the entrance, snapping plants whose halves fit together, and a clearly harder game with more and bigger groups everywhere.

**Please test:** is it a six out of ten now? Which level is too hard, which is still too easy, and with which weapon? Does the game stay fluent in the biggest fights?

### Update 0.11.5

**The game was too repetitive.** 32 levels got a task of their own (rescue, traps, rides, waves, water, jump and run, riddles, altars, storm, machines, flight, darkness, echoes), the jungle became the second stage, the stages grow into each other, and nobody sees a loading picture between two levels any more. All fifty levels are listed in [CONTENT.md](docs/CONTENT.md).

**Please test:**

- Is it a six out of ten now? Which level is too hard, which is still too easy, and with which weapon?
- Which kinds of level are fun, and which one would you rather skip? Is there a riddle that nobody can understand?
- The rides: are they too fast, too slow, too long? Do you see in time what comes?
- Jumping with the dash key at an edge: does it do what you want?
- Does the way from one stage to the next feel like one world?
- Does the game stay fluent in the biggest fights?

### Update 0.11.6

**Something new in every stage, and fights that ask for more than one button.** Firedamp, blood blossoms, thin ice, white-hot iron and black mirrors, one for each stage. Every kind of weapon has an effect, only heavy blows stop enemies and break shields, potions are rare. The levels with traps and jumps are much harder. The hero has a voice and makes remarks. Rides turn smoothly, tell their keys, and the hero ducks. Maps, walls in the jungle, the cape in the water and the braces of the arches are repaired.

**Please test:**

- The new fights: is it more fun to choose between fast and heavy blows, or does it only take longer? Which weapon is too strong now, which one too weak?
- One potion at each fire: too few, or right?
- The levels with traps (1.4, 1.8, 2.5, 2.6, 3.2, 3.8, 4.3, 4.4, 5.3, 5.5): hard and fair, or only annoying? Where exactly?
- Do you understand the canary, the blossoms, the thin ice, the basin and the mirror without help? Do you use them?
- The voice of the hero could not be listened to here. Is it good, too loud, too often?
- Is turning in the mine cart and on the raft smooth on your machine now?
- Does every level have a map?

## Version 0.12.0: Six Heroes

Everything from the playtest of 0.11.6. It is large enough for a number of its own, so the next layers move one number further.

- The fights of 0.11.5 are back
- One line of difficulty: 1 to 9 in the first stage, 2 to 10 in the second, and so on, with many more and tougher enemies
- Six classes, each with one weapon and one armour. No short sword, no random loot
- A character creator: body, build, face, skin, hair, beard, eyes, marks
- Gear grows with scraps and cores at every campfire, and with gems and the pattern of a boss at Runa's forge, now in the first level of each stage
- The trader sells parts, potions and silly costumes
- Life steal that gives less for each further enemy
- Whoever fails in a room of traps or riddles begins that room again. Whoever dies begins the level again

**Please test:**

- The fights: do they feel like before again?
- Every class for at least three levels. Which one is the most fun, which one is too weak or too strong?
- The difficulty: does each level feel a little harder than the one before? Where is a wall, where is it boring?
- The hordes: fun, or too many? Does the game stay fluent in the biggest fights on your machine?
- Do you feel the life steal without becoming careless?
- Scraps, cores, gems: do you always know what they are for? Can you afford about one step in each level?
- The new gear of each stage: is it worth the way to the forge? Does it look like its stage?
- The creator: which face, hair or build looks wrong?
- An old saved game: does it go on, and is the class right?

## Milestones 9.3 to 9.6: four more layers (0.13 to 0.16)

**Goal for each:** a new world with its own way of fighting, like frost, lava and jungle before.

- Ten levels: nine handmade places with random caves around them, and a boss with arena, music and reward
- One thing that exists only there, like the firedamp of the mine
- Six enemies, three to four traps, champions, a weapon for each class and the look of the layer for all armour
- One of the nine miners, whose life is told by nine keepsakes
- Seven sidequests with their people, and what breaks, sings and lives there

Nothing is decided yet. The Abandoned Temple and the Shadow World come from the friend's first design, the other two are suggestions:

| Layer | Name                 | What is new there                                                        | Whose layer                           |
| ----: | -------------------- | ------------------------------------------------------------------------ | ------------------------------------- |
|     6 | The Abandoned Temple | Gods of stone that watch, pressure plates, blessings with a price        | the singer, who was heard to the last |
|     7 | The Iron Works       | Machines of the founders: belts, presses, steam                          | Veit, the smith                       |
|     8 | The Sunken City      | Water that rises and falls, currents, bells under water                  | the youngest woman, who drew the maps |
|     9 | The Shadow World     | The village once more, upside down and without light. Everything listens | the lamplighter, the father of Lene   |

## Milestone 9.7: The Last Layer (0.17)

**Goal:** the curse is sealed where it began.

- Layer 10 leads to the burial chamber with the Unquiet One and the ending. Both are already in the game, today directly below the Forgotten Tombs
- The nine seals of the nine bosses lie down in their places, and the nine miners go home

**To decide before it starts:** does the last layer have ten levels as well, or only the way to the grave?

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
| Building ten worlds by hand takes long    | One place is about 70 lines of data. Caves, lamps, crystals and debris in between are placed by rules    |
| Rich graphics stutter on some PCs         | Budgets checked in every milestone, lower quality levels available                                       |
| Generated music disappoints               | First full tracks in milestone 5. Files can be swapped at any time                                       |
| Players get lost or miss the way          | Map, minimap, lights and names lead. Tuned with your feedback                                            |
