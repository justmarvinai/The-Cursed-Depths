# Architecture

How the game is built and why. The rules agents must follow while coding are in [AGENTS.md](../AGENTS.md). Reasons for the bigger choices are in [DECISIONS.md](DECISIONS.md).

## Stack

| Part            | Choice                                    | Why                                                                       |
| --------------- | ----------------------------------------- | ------------------------------------------------------------------------- |
| Language        | TypeScript 7, strict                      | Catches content and refactoring mistakes across a large game              |
| Build           | Vite 8                                    | Fast dev server, small static output, works for Vercel and Electron alike |
| 3D              | three.js 0.187, `WebGLRenderer` (WebGL 2) | Mature, predictable, runs everywhere                                      |
| Post-processing | `postprocessing` 6.39, `n8ao` 2.1         | Bloom, ambient occlusion, colour grading in few passes                    |
| Interface       | React 19, Zustand 5, CSS Modules          | The hero, the forge and menus are real UI work                            |
| Physics         | Own 2D collision on the ground plane      | All gameplay is flat. No physics engine to download or fight with         |
| Audio           | Web Audio API, own synthesis              | All sounds are generated, nothing to download                             |
| Tests           | Vitest 5, Playwright 1.63                 | Logic tests, plus real browser checks and screenshots                     |
| Lint and format | Biome 2                                   | One fast tool                                                             |
| Hosting         | Vercel Hobby, static files only           | No server functions, so most Hobby limits never apply                     |

**Version pin:** `postprocessing` 6.39.6 supports three.js only below 0.188. Stay on three 0.187.x until it catches up.

No backend, no database, no accounts, no analytics. The game works offline once loaded.

## Layers of the code

```
src/
  sim/        Game rules. Pure TypeScript. No three.js, no DOM, no React.
    core/       fixed-step loop, seeded random streams, events, maths
    combat/     attacks, hitboxes, damage, status effects, poise
    entities/   player, enemies, elites
    room/       distance map, traps
    ai/         behaviours, attack tokens, steering, boss scripts
    realm/      a level of the world: packs, sleepers, ambushes, boss fights, camps, chests, the door, fog, state of a game
    quests/     sidequests: ten kinds of tales, the thief, thanks
    works/      machines, riddles, rides, waves, storm, rising lava: everything in the levels with a task
    village/    the night before the mine: talks, boards, collapse
    items/      class, looks and gear of the hero, their numbers, scraps, cores and patterns on the ground
    run/        encounter budget, practice waves
  content/    Data only: enemies, bosses, classes, gear, looks, balance, texts
    mine/       the Old Mine: ten places, written by hand. caverns, chambers, jungle and origin: the others
    levels/     digs one level from a number: cells, caves, tunnels, guests, traps, enemies, chests
    courses/    the levels with a task of their own, one file for each stage, and their rooms
    works/      what a machine is made of, and all numbers of machines, water, rides and waves
    rooms/      the six practice rooms, which are also parts of the mine
  render/     Shows the simulation. Reads it, never changes it.
    scene/      building the world in squares, camera, lights, camps, chests and gates
    characters/ skeletons, animation, bodies and builds, gear on the body
    fx/         particles, trails, decals, screen effects
    materials/  shaders and procedural textures
    village/    Ashfold: ground, houses, people, the opening scene
  audio/      sound recipes, which event makes which sound, surroundings, mixer
    music/      instruments, scores, player, conductor
  ui/         React: HUD, creator, hero, fire, forge, trader, menus, dialogs
    forge/      draws all ornaments of the interface as vector pictures
  input/      keyboard and mouse to actions, rebinding
  platform/   storage, fullscreen, quit. Browser now, Electron later.
  save/       settings, records, saved games and their migrations
  app/        start-up, screens, loading, passages, automatic saving, the test bot
art/          Asset generators (sculpts, skeletons, icons), run at build time
tests/        unit, simulation, browser
```

**Main rule:** `sim` imports nothing from `render`, `ui`, `audio` or `three`. A test enforces it. This gives us:

- combat and world tests in milliseconds, without a browser
- a traveller that plays whole layers for balancing
- saves that contain only plain data
- visuals that can change without breaking rules

### One frame

```
input -> actions -> sim.step() 0..n times at a fixed 60 Hz -> events
      -> render interpolates between the last two states
      -> events trigger effects, sounds and UI updates
```

- Fixed steps make dashes and hit windows identical at 60, 144 and 240 Hz.
- After a long stall at most 5 steps run, so the game slows down instead of jumping.
- React is not involved in per-frame work. Fast HUD values are written directly to the DOM.

### Randomness

The seed of a game feeds separate streams for packs, encounters, loot, AI and effects. A cosmetic change therefore never alters loot, and any bug can be replayed from its seed. `Math.random` is banned in `sim`.

### Collision

Characters are circles. Each map has one distance map with a cell size of 0.2 m that stores how far the nearest wall or prop is. Collision, navigation and the visible rock walls all read the same map, so what you see is what you bump into. Attacks are arcs, capsules and circles tested on the ground plane. Fast movement is split into small steps so nothing passes through walls. Height exists only visually, except for flying enemies, which ignore ground traps.

### Enemy AI

Each enemy is a small state machine: spawn, approach, position, wind-up, attack, recover, stagger, die. A room director hands out attack tokens and spreads enemies around the player. Navigation uses one flow field around the hero, updated a few times per second and shared by all enemies.

### Layers and levels

- **Three words.** `layer` is the position (1 to 6 today), `level` one of its maps (1 to 10), `look` the stage whose rock, light, people, music and models it has: 1 mine, 2 ice, 3 lava, 4 jungle, 5 tombs. Since 0.11.5 the two are different numbers, because the jungle comes second and the ice third. `STAGE` in `content/realm.ts` has the positions by name. Names of files, models and materials follow the look, names in saved games follow the position.
- **Hidden rooms.** `content/levels/hollows.ts` finds a place in solid rock. `RoomField.addHollow` keeps the distances to the rock with and without the room, and `setBuried` swaps them. `WorldMesh.dig` and `MapPainter.dig` build only the touched squares anew. Everything that stands in there exists from the start and is only not drawn.
- **Places by hand.** `content/mine/upper.ts`, `middle.ts` and `lower.ts` describe ten places: which shapes are carved out of the rock, and where packs, chests, camps and secrets are. A `LayerPlan` lists them, the last one belongs to the boss.
- **Digging.** `content/levels/level.ts` makes the map of one level from the seed of the game, in 0.1 to 0.7 seconds, in this order: `layout.ts` chooses the grid and the cells, `mirror.ts` turns places around, `caves.ts` digs, `arms.ts` joins everything with tunnels, `kits.ts` has the pieces of each layer, `settle.ts` puts enemies, chests and fires into it, then `shadows.ts` and `sleepers.ts`. Numbers are in `numbers.ts`. `node tests/tools/levels.ts` draws them.
- **Nobody gets stuck.** When everything stands in its place, `sim/realm/passable.ts` walks through the finished level: to the keepsake, every strong enemy, every fire, every lever, the door and every chest. If one way is narrower than 1.1 m, the level is dug again with other numbers. That takes one to four tries. The carts to push and the fire at the door come after that (`world/carts.ts`, `world/doorFire.ts`): each of them looks for a place where everything stays within reach, so they never change a level that a saved game knows.
- **One level at a time.** `sim/realm/layers.ts` opens it (`openLevel`). Everything else of the game is only a list of what is done, by names such as `fire-2.4` or `3.7.1-chest0`. So names must never change, or saved games forget.
- **The door.** `Realm.goals` counts keepsake and strong enemies. `door` opens with F, `descend` and `ascend` lead to the next and the previous level.
- **Shared.** `content/world` has what every layer shares: joining places, filling the space between, lookups.
- **Rules.** `sim/realm/realm.ts` holds everything that lasts: camps, chests, gates, seals, keepsakes, upgrades, explored ground. `packs.ts` wakes and puts to sleep the enemies around the hero, so 125 enemies cost no more than the few nearby. `ambush.ts` runs the special fights, `sleepers.ts` whoever lies in a grave or stands as a statue.
- **Picture.** `render/scene/worldMesh.ts` cuts the map into squares of 16 m. Web Workers build rock, floor and pebbles, always the square next that is closest to the hero. A finished square stays. The whole level is ready after a while in the background, and nobody ever waits except at the start and after fast travel.
- **Lights.** The pool moves to the lamps closest to the camera. Lights are never added.
- **Places** differ through data only: mood (light, fog, colours), a small texture with rock colour and curse for each place, and water. No new shader.

### Levels with a task of their own

32 of the fifty levels are not dug by `content/levels`, but put together from rooms.

- **The plan.** `content/courses/<stage>.ts` has one `CoursePlan` for each of these levels: a list of rooms, and what its door asks for. A room (`courses/rooms/*.ts`) is a function that gets its own random stream and returns a `Chamber`: its size, where one comes in and goes out, what is carved, who stands there, and its machines. The hero always comes from the west. `course.ts` puts the rooms into rows, mirrors every second row, digs the tunnels, hangs lamps over the holes, and adds a cave for every sidequest and one with a fire in the middle. `riches.ts` puts gems, altars, sleepers and secret rooms into the quiet caves.
- **Machines are data.** `content/works/types.ts` lists every kind of part. A part has a name, a place and a condition: `when: 'lever-a & !plate-b | siege'`. So a riddle is a few lines of data, without code of its own. `sim/works/works.ts` owns them all, asks these conditions, and tells the rest of the game through events (`work`).
- **Parts:** `sources.ts` (whatever the hero can use, and riddles), `machines.ts` (whatever moves), `dangers.ts`, `stone.ts`, `moods.ts` (storm, rising lava, echo), `siege.ts` (waves), `ride.ts` (cart, raft, sled, boat), `brood.ts` (enemies behind a wall).
- **Ground that moves.** `sim/room/field.ts` knows holes (`chasm`), ground that covers them for a while (bridges, lifts, slabs), deep water with a level, and flows. The hero asks it before every step. A dash that would end over a hole becomes a jump. Whoever falls comes back at the last firm ground (`player.remember`).
- **The proof that a level can be solved.** Every room says in `guide` how somebody who knows the answer walks through it. `app/guide.ts` and `app/rider.ts` follow that with real input. The unit tests let them walk through every special level in several seeds, without help and almost without a hit. Travellers and picture tools use the same guide. A new room is not finished before the guide gets through it.
- **Saved:** only the names of what is done for good (`works` in the saved game), such as levers that stay, freed people and rides. Everything else starts again when the level is opened. A wave that beat the hero is remembered only as long as the level is open.
- **Picture.** `render/scene/works/worksView.ts` draws all machines with instanced models, tinted for each stage (`skins.ts`). `glyphs.ts` draws every sign in one call. `water.ts`, `melt.ts`, `flows.ts`, `blizzard.ts`, `echoes.ts`, `captives.ts` and `rideView.ts` are for one thing each.
- **A new kind of machine** needs a type, a class in `sim/works`, its picture in `worksView.ts`, sounds in `workReactions.ts`, a prompt in `text/works.ts` and its height in `ui/promptHeight.ts` if the hero uses it, and a step for the guide if it needs a new kind of answer.

### What only one stage has

`content/marvels.ts` has the numbers, `content/levels/marvels.ts` places them in finished levels with a random stream of its own, `sim/realm/marvels.ts` has the rules, `render/scene/marvelView.ts` and `render/fx/marvelEffects.ts` draw them. `MARVEL_OF` says which look has which, `OMEN_OF` what the last levels of a stage already have from the next one. A new stage needs one entry in each of the two tables, a rule, a picture, a sound, a lesson and something for the bot.

### Remarks and the voice

`app/remarks.ts` listens to the events of the simulation and decides whether the hero has something to say. `content/remarks.ts` has the rules (how often, how long until the next time, also in a fight?), `content/text/remarks.ts` the words. What has been said is remembered in a record of its own, so that no line comes twice before all others had their turn. The simulation knows nothing about it.

### One stage grows into the next

- `content/turns.ts` says for every level what grows over it (`growth`), which plants and things of another stage stand in it (`sprouts`), and whose stone it is made of. `low` and `high` are the shares at the first and at the last door, so a level changes while one walks through it.
- The shader of the ground mixes the second surface in with the same sum as `growthAt` in `content/growth.ts`. Things on the ground, the colour of the air and the sound of the steps ask that function. No new light, no new material: the second surface is one more picture in the same shader.
- The models that the next level needs are loaded in the background while the hero is still in this one (`Library.needFor`).

### Sidequests

- **Data.** `content/quests/tales.ts` lists all tales (kind, layer, whose body, which thing), `rules.ts` the numbers of each kind, `deal.ts` decides from the seed which tale happens in which level. `content/levels/errands.ts` finds the places for it: with the ways along the ground (`ways.ts`), not as the crow flies.
- **Rules.** `sim/quests/quest.ts` is the base: a soul that appears, talks, waits and says thank you. `walks.ts` (rescue, letter), `finds.ts` (search, pieces, the pickaxe), `games.ts` (defend, race, song, bet) and `thief.ts` are the kinds. `errands.ts` keeps all of one level. They only talk to the rest through a few methods: `offers` (what can be used), `strike`, `step`, `marks` (signs on the map) and `progress` (the line below the minimap).
- **Speech.** Every word goes through `Quest.say`. It closes by itself after `readingTime`, and `Errands.use` silences everybody else first. Thanks start in `thank()` as soon as the hero is near.
- **The log.** `Errands.log` lists every promise of the whole game with the level it leads to. Levels come from the seed, so nothing new is saved. `ui/QuestLog.tsx` shows it, with the words from `text/stories.ts`.
- **Saved** is a `QuestRecord` for each tale: new, open or done, which parts are found, and what a thief has in his pockets. Everything else starts again when a level is opened.
- **Picture.** `render/scene/questView.ts` owns the people (`personActor.ts`: any body, as a soul or alive) and the things, `questEffects.ts` the rings, sparks and lights.
- **A new tale** needs a line in `tales.ts`, its words in `text/tales.ts`, its story in `text/stories.ts` and, if it is about a thing, a model. A new kind also needs a class, a place in `errands.ts`, a line in `errandText.ts`, an explanation in `HOW` and a sign in `QuestLog.tsx`.

### Things that break, ring and give

- `content/breakables.ts` says what a prop is made of and what it can take. `sim/realm/breakables.ts` owns the state, `RoomField.setGone` takes the obstacle out of the distance map (only the few cells around it are worked out anew), `propField.ts` hides the instance, and `debris.ts` throws the pieces from one shared pool.
- `Realm.strike` is the only door for blows against things. It asks everybody in turn: cracked walls, hidden rooms, sleepers, veins, thieves and tunes, gongs, crystals, then whatever breaks.
- `veins.ts`, `wonders.ts` (altars, wells, gongs), `chimes.ts`, `critters.ts` and `forge.ts` are small and independent. Their places come from `content/levels/ores.ts`, `wonders.ts` and `smithy.ts`, always after everything else and with their own random streams, so an old saved game keeps its level.
- The smithy stands in the open in the first level of every stage from the second one on. It is placed like a fire, with its own random stream, and nobody lives near it.
- Plants bend in the vertex shader. `sculptMaterial.ts` gets the feet of the hero and the nearest enemies in one uniform, the same for all plants.

### The boss

- **Data:** `content/foreman.ts` and `content/warden.ts`. All their attacks and numbers.
- **Rules:** `sim/entities/boss.ts` is a subclass of `Enemy` with everything bosses share: phases, strings of attacks, pillars. `foreman.ts` and `warden.ts` choose the attacks. `sim/room/cold.ts` holds the beam, the storm and all other cold. `sim/realm/bossFight.ts` owns the fight: waiting, intro, fight, victory, treasure, seal, and starting again after a death. Its record is part of the saved game.
- **Picture:** `render/characters` for the body, `render/scene/bossView.ts` for pillars and carts, `render/fx/bossEffects.ts` for warnings and impacts.
- A new boss needs these files, a place with a `boss` spot, a theme in `audio/music/scores.ts` and texts.

### The village and the opening

The village is a small map of its own with the same field, light pool and materials as the mine. `sim/village/prologue.ts` holds its few rules. The opening (`app/opening.ts`) moves the camera through four shots of the running village and gives the hero his steps. A new game is written before the scene begins, with `entered: false`, so "Continue" leads back to the village.

**The ending** works the same way: `content/village/finale.ts` is the script (pictures, ways of the nine souls, moments), `app/finale.ts` plays one of its three parts, and `game.ts` brings the player from the tomb to the mine and to the village. The game is written with `finished: false` before it and with `finished: true` after it, so whoever closes the page sees it again. `render/fx/procession.ts` shows the souls, `lights.setDawn` lets the sun rise.

### Darkness

`sim/room/gloom.ts` knows where it is dark, which candles burn, which halls belong to the shadow, and how much oil is left in the lantern. `render/darkPass.ts` is the last step before the colours are finished: it works out the place of every pixel from the depth picture and takes the light away there. It keeps bright, red and violet pixels. It also removes invalid pixels (NaN), which was the task of the former pass `cleanPixels`. In layers without darkness it only does that.

### Lessons and records

`app/lessons.ts` watches the world and shows one lesson at the moment it is needed. What was learned is stored once for all games. `app/ledger.ts` adds up kills, time and deaths for the records page. Games with cheats do not count. The whole playing time is measured in `Game.frame` with the real clock, in every screen except title, pause and loading.

### Who the hero is, and the gear

- Everything about a hero is one small object, `Kit` (`sim/items/kit.ts`): class, looks, six pieces with `tier` and `rank`, scraps, cores, patterns and costumes. It is written into the saved game as it is.
- `items/stats.ts` adds up class, gear, attributes and keepsakes into one `Stats` object. Combat only reads that object.
- `items/actions.ts` and `items/parts.ts` have everything a player can do: work on a piece at a fire, forge, buy, wear, spend points. The interface calls these rules through `game.act`, never changes anything itself, and the tests use the same functions.
- **Powers:** numbers in `content/powers.ts`, which class gets which in `content/classes.ts`, effects where they happen in `sim`.
- **One armour for all bodies.** `render/characters/bodyShape.ts` bends every vertex of a model by a smooth map from the usual body to the chosen one, in the resting pose, when the model is loaded. Skeleton and weights stay the same. So a new piece has to be made once, and a new build needs no models at all.
- `render/characters/outfit.ts` dresses the hero: body, hair, beard, armour of the class, trims of the stage and costumes. All parts share one skeleton. `render/portraits.ts` is a small second scene for the creator, the hero screen and the pictures of pieces and costumes.

### Difficulty

`dangerOf` in `content/balance.ts` is the only place that knows how hard a level is. `world.danger` goes to health and damage of the enemies, the size of groups and waves and the number of those who attack at once. Nothing else may look at the layer to find out how hard something should be.

### Rooms that begin anew

`sim/works/trials.ts`. Every room of a level with a task knows its entrance. Whoever falls, is killed by a trap or answers a riddle wrong comes back there after a short darkness, and all machines, plates and stones of that room are set back. `player.attempts` counts it, so guides and bots notice. Beaten enemies stay beaten, open gates behind the hero stay open.

### Finding a way

Enemies follow one field of directions around the hero (`sim/ai/flow.ts`, 42 x 36 m, 0.65 ms, six times a second). Narrow gaps cost extra, so nobody squeezes through where they could get stuck. Whoever finds no way for 4 seconds digs in and comes up near the hero.

### Passages

Fast travel, waking up, practice rooms and "Continue" all use one way: fade out, exchange or move, wait until the surroundings are built, fade in. See `pass` in `app/game.ts`. A browser test walks through all places.

**Doors between levels** show no loading picture. As soon as the hero comes near a door, the level behind it is dug in small steps. When nothing holds the door shut any more, its first squares are built in the background as well (`Game.lookAhead`). When it opens, the hero walks into the dark, both levels are exchanged, and they walk out on the other side (`Realm.comeIn`). In the container here this takes about half a second of darkness. If the ground is not ready yet, the darkness lasts longer, and after a while the name of the place appears in it.

### Traps

`sim/room/hazards.ts` owns all traps of a map and tells everything through events: clicked, struck, lit, warned, fell. `render/scene/trapView.ts` shows them, `render/fx/hazardEffects.ts` adds markers and particles, `audio/reactions.ts` the sound. A new trap needs all four places and a warning in each.

**Dark chambers** (`content/world/dens.ts`) are dug at both ends of every track after the level is finished: a tunnel, a room, a timber frame, a lamp and bars. `sim/realm/layers.ts` closes the bars for everybody but carts. `darkPass.ts` paints the inside black. Props in the way are moved, never taken away, because saved games count them.

**Carts that stand around** (`content/world/carts.ts`) are the very last thing in a level, after the check that everything can be reached. Whoever closes a way looks for another place. Before that rule, two of 120 levels were thrown away because of a cart, and old saved games would have found another level. `sim/room/carts.ts` rolls them, `render/scene/rollingCarts.ts` draws at most four that move or lie broken near the hero.

## Assets: all generated from code

The look test (images in [concepts/](concepts/)) proved the method and gave real numbers: a full room with characters took about 8 seconds to generate on one CPU thread. That is fine for a build step and too slow for a loading screen, so work is split:

| Asset                                      | When                              | How                                                                                       |
| ------------------------------------------ | --------------------------------- | ----------------------------------------------------------------------------------------- |
| Characters, bosses, weapons, armour, props | **Build time** (`npm run bake`)   | Sculpted as signed distance fields, meshed, given bones and ambient occlusion, compressed |
| Item icons                                 | In the background after the start | Photographed from the same models (`portraits.ts`), so icons always match                 |
| Rock walls and floors                      | **While playing**, in Web Workers | From the map data, so whole worlds need no download                                       |
| Surface textures                           | At start, on the GPU              | Shaders write colour, normal and roughness maps                                           |
| Sounds and music                           | At start, in the background       | Synthesised into memory                                                                   |

A model file stores only the difference of every number to a guess from its neighbours, and gzip packs the rest (`shared/modelFormat.ts`). That made the models 43 % smaller without any loss.

Baked files are not committed. The build creates them and caches by content hash, so unchanged models are skipped. Vercel Hobby builds allow 45 minutes on 2 CPU cores; our target is under 5.

Details on style and modelling: [ART_DIRECTION.md](ART_DIRECTION.md). Sound: [AUDIO.md](AUDIO.md).

## Performance budget

The game is built for desktop at Full HD **[Q19]**. Reference machine: a mid-range gaming PC at High, which is the default. The owner puts looks before performance, so if a budget and a clearly better picture conflict, the picture wins as long as the reference machine stays smooth. Lower quality levels exist for laptops but do not hold the design back.

**Measured in milestone 9.2** (High, at three places in each of the ten levels of every layer, `node tests/tools/load.ts "" "" <layer>`), in millions of triangles: the Old Mine 0.70 to 1.49 on average and 1.63 at most, the Frost Caverns 0.61 to 1.30 on average and 1.48 at most, the Lava Chambers 0.57 to 1.24 on average and 1.34 at most, the Enchanted Jungle 0.70 to 1.29 on average and 1.42 at most, the Forgotten Tombs 0.63 to 1.19 on average and 1.40 at most, the village 1.40. The bot of this tool cannot die and hardly kills anybody, so up to 28 enemies stand in the picture at once, more than a player has around them. In that state one place out of 150 is 2 % above the limit (the Deep Shaft), and four have more than 300 draw calls, 349 at most (the Breathing Hall). The fights of the bosses were measured in milestones 5 to 9.1 and have not changed since: the Gravedigger has up to 0.94 million, the Flame Colossus is the heaviest with up to 1.60. No shader is prepared while somebody plays: `node tests/tools/shaders.ts <layer>` visits every group, chest and fire of all levels. The first download is 9.3 MB, measured in the browser until the title appears. The unique pieces and the models of the ice, the fire, the jungle and the tomb follow quietly (`groupOf` in `render/models/library.ts`). Frame rates could not be measured, because the development container has no graphics card.

**Measured in 0.11.4**, in the three biggest groups of level 9 of each layer: up to 1.70 million triangles and 335 draw calls in the Old Mine with 23 enemies in the picture, 1.46 and 304 in the ice, 1.29 and 311 in the lava, 1.52 and 326 in the jungle, 1.30 and 303 in the tombs. In 0.11 the worst place of all had 1.63 and 349. So the biggest hordes are a little above the budget for a moment, on purpose.

**Measured in 0.11.5** (High, at three places in each of the ten levels of every layer), in millions of triangles: the Old Mine 0.59 to 1.72 on average and 1.88 at most, the Enchanted Jungle 0.76 to 1.75 on average and 1.89 at most, the Frost Caverns 0.82 to 1.49 on average and 1.67 at most, the Lava Chambers 0.85 to 1.53 on average and 1.65 at most, the Forgotten Tombs 0.65 to 1.40 on average and 1.62 at most. The highest was level 2.8 with 33 enemies awake and 308 draw calls; 13 of 150 places were above the budget of 1.6. The bot of this tool can neither die nor win, so crowds gather that a player would have beaten.

**Measured in 0.11.6** in the same way: the Old Mine 0.67 to 1.69 on average and 1.75 at most, the Enchanted Jungle 0.76 to 1.55 on average and 1.71 at most, the Frost Caverns 0.81 to 1.49 on average and 1.55 at most, the Lava Chambers 0.85 to 1.51 on average and 1.62 at most, the Forgotten Tombs 0.65 to 1.49 on average and 1.53 at most. The highest was level 1.9 with 42 enemies awake and 347 draw calls; 6 of 150 places were above the budget of 1.6. The most draw calls anywhere were 347.

**Measured in 0.12.0** in the same way, with the hordes: the Old Mine 0.85 to 1.80 on average and 1.86 at most, the Enchanted Jungle 0.75 to 1.67 on average and 1.74 at most, the Frost Caverns 0.90 to 1.60 on average and 1.63 at most, the Lava Chambers 0.90 to 1.58 on average and 1.68 at most, the Forgotten Tombs 0.68 to 1.74 on average and 1.79 at most. The highest was level 1.8 with 38 enemies awake and 375 draw calls; 14 of 150 places were above the budget of 1.6. The most draw calls anywhere were 375.

| Measure            | Budget                                                                                                                                      |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Frame rate         | 60 fps, never below 50 in the busiest boss moment                                                                                           |
| Simulation         | 2 ms per frame                                                                                                                              |
| Draw calls         | 300 including shadows                                                                                                                       |
| Triangles          | 1,600,000 including shadows (was 1,400,000 before 0.3)                                                                                      |
| Lights             | fixed pool: 12 point lights, 3 with shadows                                                                                                 |
| First download     | under 10 MB until the title (9.1 in 0.12.0). Faces, hair and armour for the creator (3.7) follow behind the title, later layers during play |
| Full game download | under 35 MB (33.8 in 0.12.0; the limit was 30 before the machines of 0.11.5)                                                                |
| Fast travel        | under 2 s                                                                                                                                   |
| Memory             | under 900 MB, stable after hours                                                                                                            |

Rules that keep it there:

- The number of lights never changes at runtime. In three.js that would recompile shaders and stutter. Unused lights are set to zero.
- All shaders are compiled behind the loading screen.
- Repeated props use instancing. Particles, decals, projectiles and damage numbers come from pools.
- Only enemies near the picture have a figure (`FIGURE` in `gameView.ts`), and those just outside move eight times a second. With more than 14 figures in the picture their tools cast no shadow. So a level with 250 enemies costs no more than one with 100.
- Models carry a second, simple set of triangles for shadows, and lamps take turns redrawing theirs. The rock has one as well (`simplify` in `chunkMesher.ts`), which saves a quarter of all triangles.
- Planned for milestone 10: the render scale adapts automatically on slow machines.
- Quality levels: Low, Medium, High, Ultra. They change resolution, shadows, ambient occlusion and particle count, never gameplay information.

## Saving

- One `SaveStorage` interface. In the browser it uses `localStorage`, because writes finish immediately even while the page is closing. In Electron it will write a file.
- Four separate records: game, records, lessons, settings. A broken game can never destroy the others.
- The game (`save/run.ts`) is written to two alternating slots with a checksum. If the newest is damaged, the previous one loads.
- `app/saver.ts` saves every 20 seconds, soon after important things, and when the page is hidden or closed. A death is written before the death screen appears.
- Every save has a version, and each format change ships with a migration and a test. Version 6 came with the levels: a game from 0.9 keeps the hero, all fires and finds above, and begins its layer anew. Version 7 knows tales, the pickaxe, shards, veins and altars. Broken things and hidden rooms are lists of names. Version 8 adds the carts that are broken. Version 9 moved the jungle up. Version 10 (0.11.6) forgets what was opened, dug and beaten in the 16 levels that were built anew (`REBUILT`), and nothing else. 246 real games of 0.11.5 were loaded and continued as a test. Version 11 (0.12) turns every old hero into one of the six classes: the weapon in the hand decides which, short swords become knights. Old pieces become gear of the same stage with as many steps as they had, bags become scraps, cores and gold, and the next start of the game asks once who that hero is. 408 real games of 0.11.6 were loaded and continued as a test. When the layers 6 to 9 are built, the last layer moves from 6 to 10, and that needs the next step.
- Size: 2 to 3 KB for the world, less than 1 KB for the hero. The explored ground is stored as bits.
- The browser is asked to keep the data permanently. Clearing browser data still deletes it, so settings offer export and import as a file.

**Saves belong to one web address.** A Vercel preview address and the production address have separate saves. Save tests should use the same address each time, not the one-off address of a single deployment.

## Vercel Hobby

The owner manages Vercel **[Q16]**. We push to GitHub and make sure the repository builds without manual settings.

The version on the screen comes from `package.json` and the commit, which Vercel hands over as `VERCEL_GIT_COMMIT_SHA` (`versionOf` in `vite.config.ts`). A new version only needs a new number in `package.json` and its lock file.

| Limit          | Value                     | Our use                                                                                                           |
| -------------- | ------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Data transfer  | 100 GB per month          | At 31 MB for a new player who sees everything, about 3,200 full downloads a month. Return visits load from cache. |
| Deployments    | 100 per day               | Far below                                                                                                         |
| Build          | 45 min, 2 CPU cores, 8 GB | Target under 5 min                                                                                                |
| Commercial use | **not allowed**           | The game is free **[Q15]**. Check again before any sale.                                                          |

Hashed files are cached for a year. A content security policy allows only our own files. `robots` stays off until release.

## Electron later

Not part of 1.0, but nothing may block it:

- No absolute URLs, no server calls, all files relative and local.
- Everything platform-specific goes through `src/platform/`.
- Electron ships Chromium, so our browser tests already cover its engine.
- No copyrighted assets, so nothing has to be cleared for sale.

## Error handling

- Lost graphics context: pause, restore, continue.
- No WebGL 2: a clear message with help instead of a black screen.
- A crash inside the simulation shows a friendly screen with the message, and the last automatic save stays.
