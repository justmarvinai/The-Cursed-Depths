# CLAUDE.md

@AGENTS.md

## Extra notes for Claude

**Talking to the owner:** simple English, short, honest. Say what works, what does not and what was not tested. The owner's friend wrote the GDD in German and also decides on the design.

**Never skip a stop:** wait for the go-ahead before development, and for "Milestone approved" after each milestone.

**Cloud container facts** (measured while planning):

- No graphics card. Chromium renders WebGL 2 in software. Screenshots are reliable, frame rates are not. Never report a frame rate measured here as real performance.
- Playwright 1.63 and Chromium are installed. Do not install browsers. If the project's Playwright differs, use `executablePath: '/opt/pw-browsers/chromium'`.
- For heavy pages use `goto(url, { waitUntil: 'commit' })` and wait for a "ready" flag set by the game. The default waits for `load` and times out while assets are generated.
- One 1920x1080 frame of the look test took about 1 second here. Render single frames and run several screenshots at once.
- Pass `--trace off` to Playwright test runs.
- GitHub's machine draws even slower than this one. Browser tests about keys and menus use `?draw=5`, so the game clock runs at true speed. Imitate that machine with `taskset -c 0,1 npx playwright test --trace off --workers 2`.
- A browser test that fails only sometimes is not always a slow machine. Twice it was a real lost click. Look at the page snapshot in `test-results` first.
- `kill` on an `npx vite` process stops only the wrapper. Vite then refuses a second preview server. Stop the `node .../vite` process that you started.

**three.js facts learned so far:**

- `PCFSoftShadowMap` has been removed. Use `PCFShadowMap`.
- `postprocessing` 6.39.6 refuses three.js 0.188 or newer.
- When meshing distance fields, skip empty blocks. Displaced shapes need a larger safety margin or holes appear.
- Materials changed with `onBeforeCompile` need `customProgramCacheKey`, or variants share one shader.

- One invalid pixel (NaN) turns the whole screen black, because bloom spreads it. Never normalise a vector that can be zero and never take `pow` of a negative number in a shader. `DarkPass` in `darkPass.ts` is the safety net, not an excuse.
- Two sets of triangles can share one index buffer: `castSimpleShadow` draws only the simple set into shadow maps. This cut the load to a quarter.
- `MeshoptEncoder.reorderMesh` reports 0 for vertices that no triangle uses. Skip them.
- `n8ao` ships no types. Ours are in `src/`.
- Changing the quality or losing the graphics context needs a new canvas. `Game.rebuild` does both.
- After `reset()` the effects disappear with the next `tick`, not with the next `draw`.

- The first picture after a room change redraws the shadows of all lamps at once. Measure the load only after several pictures.
- A hidden mesh compiles its shader when it first appears, which stutters. `GameView.warmUp` draws everything once while loading, so new effects need no extra work as long as they are in the scene from the start.
- three.js has one shadow material for everything and does not notice when its `side` changes. Which shader it takes depends on what was drawn right before, so a hat could make the shader of the cape come too late. Something with two sides that casts a shadow gets a `customDepthMaterial` of its own. `node tests/tools/shaders.ts 1 1 clothes` finds this.
- An empty `BufferGeometry` is not drawn by `warmUp`, so its shader comes too late. Give such a mesh a shape from the start, with exactly the attributes of the real one (three.js prepares another shader with normals than without). The same happened to plants that only one far corner of a level has. The tool has to be tried with a level as the very first one, because later levels profit from the earlier ones. `node tests/tools/shaders.ts <layer>` finds this. Whatever new thing can be used or broken has to be added to its `things`.
- The browser empties the drawing buffer at every pause. Draw again before `readPixels` after an `await`.
- `play.ts`: `cd.play` draws, `cd.bot` only calculates. Use `cd.bot` in loops. `await cd.begin()` starts a new game, `await cd.go(x, z)` jumps in the open world, `await cd.visit(room)` opens a practice room, `cd.use()` presses F.
- After a jump, lamps must let go of their old source first, or they stay dark (`lights.ts`).
- Triangles do not depend on the picture size. Measure the load with a window of 480 x 270, that is ten times faster.

- The first shadows of a new scene are drawn with another shader than the later ones. Warm up twice.
- The way-finding map around the hero is 42 x 36 m. Enemies further away walk straight ahead.
- The machine has 4 cores. At most three picture runs or eight pages at once, or a page needs over a minute to open. For pictures of a finished state build a copy into the scratchpad and serve that, then the dev server may reload as it likes.
- The first download has to stay under 10 MB (9.1 in version 0.12.0, so the next big thing for the first level has to replace something). Count only what comes before the title: the group `LOOKS` (faces, hair, armour) starts right after it. `deepShaft` moved to the group of the machines for that. `groupOf` in `library.ts` decides what comes later. Nothing that a constructor asks for may be in a later group (the Foreman holds the Foreman's Maul). Only the finished build shows such a mistake.
- Browser tests that start in a deeper layer with `cd.begin` do not test how the page opens there. A saved game in layer 2 or 3 crashed for two versions (keys of `fogs` are names of maps, not numbers). Every new layer belongs into the test "a saved game in the ... goes on" of `world.spec.ts`.
- Shafts of boots and greaves belong to the shin (`knee…`), only the shoe to the foot. A whole boot on the foot stands still while the leg walks through it. Cloth in front of the legs needs softer weights than trousers (`legWeights` in `armour.ts`), or the knees come through.
- Look at how a weapon is held from the side and from the front, while standing, walking and carrying (`heroStyles.ts`). From above alone nobody noticed for five versions that the war hammer showed its side to the enemy.
- Everything that somebody says closes by itself after `readingTime`. A way around `Quest.say` leaves words on the screen for good. Test with a hero who presses nothing at all.
- Many balls of fire at the same moment are one white blob. Fewer and smaller ones show more.
- Whatever follows a list of points turns in jerks, also at 144 pictures a second. Use a curve (`Line` in `ride.ts`) and damp the direction.
- White effects cannot be seen on snow. Draw wind and cold in blue, and look at every effect in both layers.
- `npm run build` bakes again, and the dev server then reloads all its pages. Do not build while pictures are taken.
- Models are stored as differences (`modelFormat.ts`). Vertices must be stored in the order in which the triangles use them. After a change of the format, run `npm run bake` before taking pictures: old files in the new reader give wild colours, not an error.

- Never empty a list (enemies, fires, bombs) in the middle of a step. A boss that fell once did, and the loop that had just struck him crashed. The victory is now handled in `BossFight.step`, at the end of the step.
- A special attack of a weapon has to be tried against everything: walls that break, shields, cores. The whirl of the twin hammers first counted as a light blow and could not open secret chambers.
- Look at every single attack of a new enemy as a picture. The slam of the lava golem had no mark on the ground, and no test noticed.
- In `?manual` mode the ground is still built in real time. A picture right after a jump can show holes that no player sees. Draw a few pictures with short pauses until `missing` of the `WorldMesh` is empty.
- Fire that hurts a little adds up to more than all blows together. `hurts.ts` and `boss.ts` show what really costs health.
- Before a release, ask what a field of an old saved game meant in the version before. `finished` once stood for "behind the last boss there was", and nobody with an old game would have seen the ending.
- If attentive bots win no more often than careless ones, the bot cannot see or leave something. Compare the hits of each attack between two skills. The bot once ran into the rock behind it, and only a doorway had hidden that for two versions.
- What a boss has built (walls, graves, fire) must go when the boss falls. Test the way out after the victory, not only the fight.
- A tool that stops with an error has found an error of the game. `boss.ts` once ended early for the shadow: whoever stood behind the last boss for a second in the last phase crashed the game.
- Look at each hero of `boss.ts`, not only at the sum. One piece (the Salamander Hide) won nearly all fights and hid that the others had no chance.

- The names of models are unique over all files in `art/models`. Parts that touch when modelled but move apart later need a `piece` of their own, or they are welded together.
- Enemies far outside the picture have no figure (`FIGURE` in `gameView.ts`). Whoever asks for the actor of an enemy may get nothing.
- Flashes of light only fade while pictures are drawn. After many steps without pictures the first one is far too bright.
- `fight.body` of a boss stays after the victory. Ask for `phase`, not for the body.
- A lane on the ground gets `until`, then it is measured again while the enemy turns (`freeWay` in `groundMarks.ts`).
- Dark plants become black holes on the screen. A glow of 0.1 in their own colour is enough.
- The dev server reloads its pages after every change of a source file. A film that runs then breaks. Wait two seconds, and delete the old picture first: a failed film leaves it lying there.
- Flat things seen from above need to lean towards the camera (the disc of the gong, signs above altars), or only their edge is visible.
- A lamp close to a white glowing thing makes it a white blot. Hang it higher and in front, with half the strength.
- A strong blow moves everybody without `rooted`. The Ancient Root wandered through its clearing for one version, and no test noticed.
- In scenes the hero is somewhere else. Everything that is only drawn or heard near the hero (villagers, sounds) must get the place of the camera.
- A scene that has ended still holds the picture. Whoever leaves it needs a passage, and `stepScene` must not fight against its darkness. The buttons after the ending did nothing for that reason.
- Nothing that only waits for its shader may lie "far below" the level: under the void of a boss hall everybody sees it. `visible = false` is enough, `warmUp` draws it anyway.
- Several three.js figures that glow through each other look like fog. Draw their depth first (`veil` in `procession.ts`).

**Interface facts learned so far:**

- `z-index: -1` children cover the `border-image` of their parent. Put the background on the parent itself.
- Vector pictures keep their proportions inside a stretched box. The forge writes `preserveAspectRatio="none"`, or frames get gaps.
- Browser tests use a window of 640 x 360. If a click fails with "outside of the viewport", the layout does not fit small windows.
- Setting `ui` and reading styles in the same script shows the old screen. Wait a moment first. Closing and opening a screen in one script does not open a new one.
- Biome treats class methods called `use...` as React hooks. Choose another name.
- Banners disappear after 2.3 seconds of real time. Photograph them in a step of their own.

- Screens that must be visible as a whole carry `data-whole`. The size of all text then follows the window (`base.css`).
- Every menu takes the whole HUD away and builds it again afterwards. Whatever the store still holds is then shown once more, with its animation. A new kind of message needs `useOnce` in `Hud.tsx`, and somebody who speaks needs `interrupt` in `quest.ts`.
- The equipment screen repaints when `changes` in the store grows. Always change pieces through `game.act`.

**Test facts learned so far:**

- Travellers need a long time for two layers. `heroes.ts` remembers heroes in `node_modules/.cache/cursed-heroes`. Delete that folder after changes to items or enemies.
- GitHub's machine needs about twice as long for unit tests. Split loops over all enemies with `it.each`.
- Both checks of a pull request run the same tests twice. If only one is red, the test depends on luck or on time.
- A hero with random pieces can be twice as tough as another. Compare several seeds before changing a number.
- Vitest hides `console.log` of passing tests. Write results to a file in the scratchpad.
- The hero starts with 106 health, because the first equipment adds some. Tests compare with `maxHealth`.
- The Knight's armour holds off the first blow completely. A test that hits the hero once has to take that away first (`plain(w)`).
- `new World(...)` starts as a Knight in the gear of the first stage. `madeOf(world, tier, rank)` dresses the hero for a deeper one, or a fight in the tombs says nothing.

- Names inside a level (`fire-2.4`, `3.7.1-chest0`) are written into saved games. Whoever changes how `content/levels` counts them makes old games forget.
- A generator has to be tried with many seeds, not with one. A tunnel of 0.82 m passed the check with 0.80, but the hero is 0.84 m wide, and the door of that level could never open. Check with everything solid that stands there: chests, sleepers, closed gates. `tests/tools/levels.ts` digs and draws them, `levelChecks.ts` has the checks for the unit tests.
- Look at every menu with the longest list it can have (17 fires, 6 bosses, 9 keepsakes), not with the first save.
- A traveller of one style can be ten times weaker than another only because no weapon of its kind was found. Look at the level of the weapon in the saved hero before changing enemies.
- Do not run balance tools next to browser tests. Six of them failed only because the machine was busy.
- A traveller who stands still for minutes has found an error of the game more often than one of the tool: a champion bat asleep on a chest, walls of roots that stayed after the victory, a bat that glided across the whole level. Every one of them kept the door of a level shut. Since 0.10 a lost strong enemy blocks the whole game.
- When one traveller falls ten times at one place, look at who stands there (`deaths.ts`), not at the numbers of the layer. A leader whose group had only heavy members called three more of them for help.
- Heroes of `readyAt` (the word `ready` for `boss.ts`) are clearly weaker than those who walked. Good for a first look at a new boss, not for its final numbers.
- Travellers must cross everything on their own. A helper that carries them over obstacles hides real mistakes, here an enemy that never attacked. If one stands still for minutes, look at what its enemies do.
- After changes in layer 4 the files `4.*` in `cursed-heroes` have to go, and those of all deeper layers.

- The files in `cursed-heroes` are complete saved games. Before you delete them for a new version, keep a copy: 40 real games of the old version, loaded through `loadRun` with the old number, are the best test of a migration.
- If a level suddenly takes twice as long, count the kills before you look for a mistake. Every rest brought all groups back, and with twice as many groups a traveller fought 560 enemies in one level. `packs.ts` lets small groups stay beaten.
- Two groups in one cave fight as one. When a traveller falls again and again at a strong enemy, print the survivors of all groups nearby at each fall. That showed at once that the second group came back whole every time.
- Whoever carries something for a tale needs hands. Look at the kind of enemy that a seed gives it (`bearer` in `PackSpot`), once it was a rat with a pickaxe.
- `node tests/shots/tales.ts` photographs whoever asks for something, in the level where the seed has put them. Look at one tale of each kind in each layer after a change.
- Unit tests and pages with pictures never at the same time: both run into their time limits. One page beside three travellers works.
- More enemies alone make a game easier: they bring experience, gold and equipment. Compare `trips.ts` of two versions (a worktree of the old one), and look at the health lost in each level, not only at the deaths.
- Eight travellers through five layers need 20 minutes here when nothing else runs, and hours beside other work. Measure alone, with an empty `cursed-heroes`. The runs of one style can differ by a factor of five, so look at the sum of all eight.
- A group at the edge of the peace around a fire gives up and comes back for ever when the hero steps back into it. The traveller once walked in circles there until the tool stopped.
- Burning ground heals whoever wears the Salamander Hide. A place that shall be dangerous needs blows, not flames.
- `node tests/tools/trips.ts` imports the game at its start. Numbers that are changed afterwards only count for travellers that start later.
- Where many attack already, more enemies of the old strength become a wall (layers 3 and 5 in 0.11.4: 50 falls). Single enemies there had to become weaker.
- Never type a measured number into a document by hand. "1.7 times as much health" in 0.11.4 had no measurement behind it, the real value was 1.4. Let a script read the logs and write the sentence.
- When a traveller stands still, prove with real input that a player gets out (`p.place` hides it), then repair the tool: calm plants at a fire, islands in the poison and caves behind lava all stopped it in 0.11.4, and the game was right each time.
- Text that a browser test looks for after a walk may already be gone on a slow machine. Start waiting for it before the walk (`story.spec.ts`).
- Everything that is added to a finished level needs its own random stream and comes after everything else (`settle.ts`). Otherwise all old saved games get other levels.
- Things placed along a wall are asked with `site.foot` or a cheap search of their own. Asking for much free ground around them places almost nothing. Count how many a level really has, for several seeds and all layers.

- Something that is placed in a finished level can make `passable` fail, and then the whole level is thrown away for another one. Place it after that check and give it up if it closes a way (`parkCarts` in `layers.ts`). To see such a change, compare `realm`, traps and start of many seeds with a worktree of the released version.
- `clearings` also keeps the ground before the doors free. Whoever wants to stand exactly there asks with `door: null` (`doorFire.ts`), or it lands 8 m away.
- A fire at a door is called `fire-1.3-door`. `camp-door` is a handmade camp of the tombs, so ask with `doorFireOf`, not with the ending of the name.
- Delete the old result files before levels are compared. A tool that stopped with an error left the old ones lying there, and two levels seemed to have changed.
- The village has no `realm`. Whatever starts with `if (!realm) return` does nothing there.
- Never edit files in `src` while a tool like `shaders.ts` runs against the dev server: the page reloads and the tool ends without a word.
- `cd.play` draws every step. A loop until something happens needs `cd.bot(seconds, { until })`, or it takes minutes.

- `layer` is the position, `look` the stage. The jungle is layer 2 and look 4. Files, models, materials and `cd.begin(hard, seed, layer, level)` are easy to mix up: only the last one counts positions. The remembered heroes `4.*` are those of the lava.
- A level with a task is proven by its guide (`app/guide.ts`), who really walks. If one gets stuck, print its steps first. Three times out of four the tool was wrong (it pressed F beside a boat and was carried back, or had been thrown past a machine), but the fourth time the hall could really not be left.
- Machines close their gates with the first `world.step`. Whoever asks the field before that finds every way open.
- Lifts that meet need the same period, or somebody waits for minutes for a gap that only comes now and then.
- Levels with a task have fewer enemies, and enemies carry gold, experience and pieces. Without a reward of its own for the task, travellers came out weaker than out of a cave and died one level later.
- Everything new that is used with F needs a prompt height (`ui/promptHeight.ts`), or its words hang inside of it. A test counts them.
- Compare the travellers in a worktree of a commit, not in the folder where somebody works. Commit first: the tool runs what is committed. All eight need about 15 minutes through five layers when four run at once.
- A few per cent more strength can double the falls of one stage, because fighters close to the enemy live just above the edge. Always look at all eight travellers, never at the first four that are finished.
- A kind of machine that no level uses is easy to forget. Ladders were finished, drawn and had a sound for days before somebody noticed that nobody could find one. Count each kind over some seeds.

- Look at whoever draws a thing before it is put somewhere else. Deep water belonged to the picture of the machines, and a cave without machines had a pool that nobody saw: the hero swam in dry air for days.
- A shape for water, void or lava may reach further than the cave. Whatever is drawn from it is cut with `field.walls`, or it lies in the dark behind the rock. The camera looks over the near edge of every room: what is hidden from inside is seen from there (`lids` and `normal` in `chunkMesher.ts`, `surface` in `water.ts`).
- `cd.bot` with `guide` begins its jump anew after every pause. Whoever wants to look at each half second of a way does it in `until`, not in many short calls.
- The guide never fights. Beat the strong enemies first and send the others away, or a crowd pushes them around (`world.spec.ts`).
- A stone that is pushed needs free ground behind it for whoever pushes, also where the rock is crooked.
- After changes to rooms run all unit tests, not only those of the levels. 17 of 2085 fell because a helper knew no ladders.
- Bosses: look at each hero of the strongest skill. The Frost Warden was beaten by 16 of 32, but three of the eight heroes never won once.
- Before work goes on, ask GitHub whether the last pull request has been merged. 0.11.4 went live in the middle of this work, so it became 0.11.5.

- A list that is new in `Realm` has to be added to every hand-built level of the tests (`marvels: []` in `hall.ts`, `ride.test.ts`), or whole files fail.
- `takeHit` counts as a blow of the hero unless `by` says something else. Bleeding, gas and traps need their own word there, or they break shields and give health.
- An elite whose shield holds against everything has to let hazards through, or nobody can burn or drown it.
- Stagger is also armour. When basic blows no longer stopped anybody and potions became rare, travellers fell more than twice as often until the damage of the enemies came down.
- A new trait of a class can make a power of the gear pointless. Read `powers.ts` after every change of a class.
- Traps are proven with the guide, not with a formula. Two patterns looked fair and could never be passed. The guide keeps `SPARE` room and time around everything, and `JITTER` around the moment of a jump.
- Lifts that were set to another size or another way no longer meet. Let a test ride them.
- `rubble` is a barrier with collision in the plan of a level, not gravel. Things that hang (curtains, icicles) ask `backed` whether there is rock behind them.
- The size of a canvas has to be a whole number. Half a pixel, and the map of a level stays empty without an error.
- Put real saved games through `settled` before looking at their positions, like the game does.
- All worktrees share `node_modules/.cache/cursed-heroes` through the link. Set `HEROES=<folder>` for each version, or two versions mix their heroes.
- A test that puts the hero onto something that falls has to put them somewhere else afterwards. Without firm ground to return to they fall for ever.

- Whatever has to stay in step for longer than a minute is calculated from the time (`timetable.ts`, `beatOf`), never added up step by step. Two lifts lost each other after seven minutes that way, and only a traveller who had fallen before found out.
- A guide that lights candles has to begin again when they go out during a fight (`again` in a step of a room).
- When travellers fall ten times and more in one level, count what they fight again on the way. A rule about who returns (D59) did more than weaker enemies.
- Compare falls and lost health. Same health but more falls: potions or groups that return. More health in one layer only: one kind of enemy (the frozen miner, once basic blows no longer stopped it).
- `HEROES` is the folder of the remembered heroes in all tools. `boss.ts` once used the same word for a filter and would have found nobody. The filter is `ONLY` now.
- Levels inside a layer end at 10. `spawn(kind, x, z, { floor: 20 })` gives an enemy whose damage is NaN.
- Life that a blow gives back has to be tried on bosses, too. At first both dagger heroes won every fight against the Gravedigger.
- Balance since 0.12: the strength of the enemies is `GROWTH` (measured heroes) times `DANGER` (the wish). After a change of gear, classes or levels measure `GROWTH` again, `danger.test.ts` tells when it is wrong. Make a stage harder or easier with `DANGER`, never in the enemies.
- Groups within 14 m of each other fight as one. Before a number goes down because of one wall, count who stands there together: it was three groups with 57 enemies.
- What brings enemies back after a fall decides more about walls than their strength. With the rule of D68 the same level went from 18 falls to 3 without touching a single number.
- Compare narrow and wide weapons in the same level. In a crowd the arc of a blow is worth more than its damage: the daggers lost twice as much health as the others until their arcs grew.
- All bodies wear the same armour. `src/render/characters/bodyShape.ts` bends it to the build. Look at each new piece on the lean woman and on the stout man, there it comes through first.
- Green rings mean healing, also when a stage has green as its colour. Rewards are gold, and only their sparks have the colour of the stage.
- A guide that is stuck after a fall may only have a long way back. `longest` in `guide.ts` allows for that.
- For pictures of a feature switch the hints off: `cd.ui.getState().change({ hints: false })`, or a line of help lies over the picture.

- A power that changes the dash has to be tried on slabs that fall. The step through the shadow kept its long cooldown over a gap, and one level could not be finished with that armour.
- Slabs that nearly touch stop the feet at the seam. Leave a clear gap of 0.6 m, or none at all.
- One strong enemy alone against each class (`Bot`, `summon`, 8 fights) shows a wall faster than a whole level. A shell and a shield on the same enemy count twice.
- When fights get longer, everything that burns down in the meantime has to last longer too (lantern, candles, blessings). After the hordes the lantern went out in every fight, and the dark took a fifth of all health in one level.
- Bosses share the scales of all enemies. After a change of `DANGER` or `GROWTH` look at the time of a victory (`boss.ts`), too: it went from three minutes to seven without anybody touching a boss. A tool that stops each fight after 400 seconds hid that and only said "fell".
- One class loses nearly every fight against one boss: look first at what the armour of the others can do there. The Knight in fireproof armour never burnt, the Lancer burnt all the time.
- The armour of a stage holds off 40 % of its own element. Whoever calculates a blow has to give `reductionOf` the element of the attack, or it looks twice as strong as it is.
- Tests with typed health of a hero ("370 to 550") are wrong after the next change of the gear. Dress real heroes instead (`statsAt` in `danger.test.ts`).
- The Knight's armour holds off the first blow also in browser tests. Use another class there, or two blows.
- A power that grows with every group (`pick`) was full after three levels and gave more than all other powers together. Look at such numbers at the end of a stage, not at its beginning (`dps` of the remembered heroes).
- Parts of a face that are separate layers over the skin (lids, lips) leave a dark line around them that looks like glasses. Melt them into the head in the distance field (`MELTS` in `faces.ts`), only the upper lids stay apart, or the eyes stare.
- The hero in the menus is drawn twice as large and averaged (`fine` in `portraits.ts`). The edges of small pictures without it look torn, also with SMAA.
- A key that a button shows needs a listener. "Enter" stood on the button of the creator, and nothing happened (`useEnter`).

**Sound facts learned so far:**

- `cd.begin(hard, seed, layer, level)` starts in the mine. `cd.village()` starts in Ashfold, `cd.village(true)` with the opening scene. A new game through the menu always begins with the scene.
- There are no speakers here. Judge music with `node tests/tools/music.ts`: loudness for every second, share of deep and high tones, and a picture of all tones. Small speakers play nothing below 90 Hz, so the energy must not only lie there.
- This machine's sound card runs at 44100 Hz, most others at 48000. Browser tests use 48000 (`soundCard` in `helpers.ts`). The buffer of a `ConvolverNode` must have exactly the rate of the context.
- An `OfflineAudioContext` can play the real music code: call `suspend(t)` for many times and `follow` in each.
- Pages of the dev server that do not exist return the game itself. Tools that only need modules open an empty page with `page.route`.
- A test that lets the clock run after `?manual` sets `drawEvery` as well. Otherwise this machine draws without a pause and clicks take longer than 15 seconds.
- `readPixels` (pictures of items) waits until the graphics card has done everything it was given before. After heavy drawing, `await stage.settled()` first, while a loading screen is up. That is how the first click in the title once stood still for 15 seconds on GitHub.
- Changing the quality takes 20 seconds without a graphics card, in 0.9 as in 0.10. A click that starts such work needs a longer limit of its own.
- To compare with an older version, use `git worktree` in the scratchpad and start its preview server from there. Vite allows one per project.
- The browser tests of the release: rebuild first, or they test the old `dist`.

- Pages open slowly here: one alone takes 30 seconds, two at once 55, and a third runs into the time limit. Put many pictures of one place into one page.
- `passable` throws away every level with something that nobody can reach. Whoever hides something has to tell it how to open it, or no level can be built at all.
- Doors, fires and people do nothing for somebody who is hunted (`realm.threatened`). A browser test that jumps there with `cd.go` has to fight first.
- Whether a cave can be reached has to be asked with leaps (last argument of `reachable`), or everything behind a river of lava counts as unreachable and stays empty.

Add to these lists when you learn something that would cost the next session time.
