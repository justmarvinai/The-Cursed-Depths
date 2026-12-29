# Decision Log

Short records of choices that would be expensive to change. Add new ones at the end. Do not rewrite old ones; mark them as replaced.

## D1. WebGL 2 renderer instead of WebGPU

_Accepted, 2026-12-22._
three.js offers a newer WebGPU renderer. Users report it being slower than the WebGL renderer in scenes with many objects as late as r183, and its effects ecosystem is younger. WebGL 2 runs in every current browser and in Electron, and `postprocessing` and `n8ao` are built for it. Nothing in our design needs WebGPU. Custom shaders stay in few files, so a later switch remains possible.

## D2. three.js pinned to 0.187.x

_Accepted, 2026-12-22._
three 0.188 was released on 2026-12-21. `postprocessing` 6.39.6 declares support for versions below 0.188, and installation fails with it. Upgrade together, never one alone.

## D3. No game engine, no React Three Fiber

_Accepted, 2026-12-22._
Game rules run in their own fixed-step simulation. A React-based scene graph would mix rules, rendering and UI and add overhead per frame. React is used only for the interface.

## D4. Own 2D collision instead of a physics engine

_Accepted, 2026-12-22._
All gameplay happens on a flat plane. A physics engine adds a large download and makes exact dash distances and hit windows harder to control.

## D5. Models baked at build time, rooms built while loading

_Accepted, 2026-12-22._
The look test took about 8 s of CPU time for one scene, too long for players to wait for characters. Baking all 135 rooms with mirrored versions would make the download too large. So models are baked and rooms are generated in workers.

## D6. `localStorage` for saves

_Accepted, 2026-12-22._
Saves are small. IndexedDB writes may not finish while a page closes, which would lose progress or allow players to undo a death. `localStorage` writes immediately.

## D7. Difficulty factor controls encounters more than raw stats

_Accepted, 2026-12-22._
See [BALANCE.md](BALANCE.md). The GDD labels its factors as a concept. Used directly on stats they would cause big jumps between layers.

## D8. Static site only

_Accepted, 2026-12-22._
No server functions or database. This fits Vercel Hobby, works offline, and moves to Electron unchanged.

## D9. Everything generated, except fonts

_Accepted, 2026-12-22._
Requested by the owner: all models, characters, items and world art are made by us. Fonts are open source (SIL OFL), because drawing a full readable typeface adds nothing to the game.

## D10. English only

_Accepted, 2026-12-22, owner._
The game ships in English. Text stays in one place, so a translation can be added without touching the code.

## D11. An evil spirit is the origin of the curse

_Accepted, 2026-12-22, owner. Replaces the earlier proposal of an undying First Miner._
The villagers dug too deep and woke it. The goal is to put it to rest, so the final fight ends with a ritual and not with a killing blow. The boss keys are the four grave seals.

## D12. Looks before low-end performance

_Accepted, 2026-12-22, owner._
Desktop only, Full HD, High as the default quality. Weak laptops get lower quality levels but do not limit the design.

## D13. One pull request per milestone

_Accepted, 2026-12-22, owner._
The owner tests, merges and manages Vercel. Agents only push to GitHub.

## D14. meshoptimizer to simplify and order models

_Accepted, 2026-12-22._
Sculpting creates far more triangles than needed. meshoptimizer reduces them without losing the shape, and also makes the simple versions for shadows. It runs only at build time, so players never download it.

## D15. Pirata One and Manuale as fonts

_Accepted, 2026-12-23. Replaces Grenze Gotisch and Alegreya. Replaced by D18._
Both are open source (SIL OFL), come from the `@fontsource` packages and are served by us, so no request leaves our own address. They are the closest free match to the pictures behind D16. Pirata One is only for titles, because its digits and the letter v are hard to read quickly.

## D16. Interface in the "Dark Fantasy HUD" style, drawn by our own forge

_Accepted, 2026-12-23, owner. The forge stays, the style is replaced by D18._
The owner sent pictures of a commercial interface pack and asked for the same look, but only for elements this game needs. The pack itself is not used: D9 says that we make all art, and its files may not be copied. Instead `src/ui/forge` builds small low-poly solids and writes them as vector pictures when the page opens. This costs no download (about 270 KB of text, made in roughly 50 milliseconds), stays sharp at every size, and later screens can reuse every part.

## D17. One open world for each layer instead of random floors

_Accepted, 2026-12-23, owner and friend. Replaces the generated floors of the first plan and permadeath as the normal rule._
The friend found the game "too much roguelike" and wants a world that can be explored freely. The answers: large open areas, waking at the last camp after a death, and only special fights that lock the hero in. So each layer is one map made by hand. Permadeath, marked "Entscheidung" in the GDD, stays as the optional mode "One life". The random part is who lives where and what is found, which keeps a second game interesting without making the world a stranger again.

The map is data in `src/content/mine`. The rock around it is built in the browser in squares of 16 m, those near the hero first, so a layer of 180 x 132 m costs almost no download.

## D18. Calm interface again, with the parts of the forge that help

_Accepted, 2026-12-23, owner and friend. Replaces the style of D16 and the fonts of D15._
Feedback: "a little bit more like before again, but still looking good. The golden mouse pointer is great." Health is a slim bar again, panels are dark and quiet with fine gold lines. The forge still draws the frames, signs and the pointer. The fonts are Grenze Gotisch, Alegreya and Alegreya SC again (SIL OFL, from `@fontsource`).

## D19. The simulation world is one, practice rooms stay

_Accepted, 2026-12-23._
The waves of 0.1 and 0.2 are now "Practice" in the title menu. They use the same `World`, only without a realm. That keeps the approved rooms alive, gives bots and tests a small place, and lets the owner compare the feeling of combat between versions.

## D20. The first find is a weapon, and unknown weapons come more often

_Accepted, 2026-12-23._
With pure chance, a player can go through half of the mine without finding a second kind of weapon. But the goal of 0.4 is that finds change how you play. So the first chest always holds a weapon, and classes that were never found are 2.5 times as likely.

## D21. Points can be taken back for free at a campfire

_Accepted, 2026-12-23._
The GDD does not mention it. Without it, a player who finds a great spear at level 8 would be punished for the points spent before. There are no classes in this game, so nothing is lost by it.

## D22. Own format for models

_Accepted, 2026-12-23._
36 new models made the download 12.7 MB. meshoptimizer has a good format, but players would have to download its decoder as well. Our own format stores the difference of each number to a guess from its neighbours. It has less than 200 lines, needs no new dependency, and the models are 43 % smaller than before.

## D23. Music is played live by our own instruments

_Accepted, 2026-12-23._
Finished audio files would cost about 1 MB for each minute, and calm and combat versions would need several of them in exact sync. Instead the game makes 14 instruments in the background and plays short scores with them. This costs no download, layers always fit together, and a new phase of a boss is one more layer. The limit is known: it sounds like good synthesis, not like an orchestra. A recorded track could still take the place of one of ours later.

## D24. Villagers speak in short lines, and the game never stops for them

_Accepted, 2026-12-23._
The GDD asks for a simple story. Everything important can be heard in under a minute, nothing has to be read to go on, and walking away ends a talk. There are no portraits, no choices and no quests.

## D25. The Foreman drops his hammer, always

_Accepted, 2026-12-23._
The first boss is hard. A guaranteed reward makes sure that nobody wins after eight attempts and finds three things for another way of playing. The Foreman's Maul also shows in the hand what was beaten. The two other pieces are random, Rare or better.

## D26. Hordes come out of the ground

_Accepted, 2026-12-23. Feedback after 0.5: "you really have to fight through hordes"._
Twice as many enemies standing in a cave would call each other, end in one big heap at the first door and cost too much drawing time. So only eight of a group stand around, and the rest climbs out near the hero while the fight goes on. The picture never shows more than fourteen, every wave has its own warning, and running away still works. Crowds are drawn with simpler figures, which nobody notices from the height of the camera.

## D27. Champions instead of more bosses

_Accepted, 2026-12-23._
"Tough challenges in every corner" needs rewards for looking into corners. Eight named enemies with two powers use the models and powers we have, but fight in a way of their own. They stay dead, so beating one is progress, and they are never on the way, so nobody is stuck.

## D28. All layers are one saved game

_Accepted, 2026-12-23._
The hero can go back at any time, for a champion or a chest that was too hard before. So a layer is not a level that ends. Each has its own map and its own record of what is open, and only the one with the hero is computed. Fast travel connects all fires.

## D29. The second boss tests cover, not only dodging

_Accepted, 2026-12-23. Feedback after 0.5: "the first bossfight is way too easy"._
The Foreman taught to watch and to dash. The Frost Warden has attacks that a dash cannot solve: a beam over the whole lake and a storm. Both stop at pillars, and she breaks those pillars. A shield stops everybody who only hammers. Bots who learned nothing win one fight in 32, attentive ones two in three.

## D30. Three workers make the sound, deeper layers later

_Accepted, 2026-12-23._
With the ice there are 239 sounds and 17 instruments. Computing all of them before the title would keep players waiting for things they hear in an hour. Now three workers share the first part, and the rest follows behind the title. The same is true for models: nobody owns a unique piece in the first minute.

## D31. The pieces of the GDD stay, our own proposals changed

_Accepted, 2026-12-23._
The Frost Amulet and the Blade of the Gale are in the game as the GDD describes them. The other eight unique pieces of layer 2 replace our earlier proposals, because each of them now answers something in the ice: slipping, webs, cold, shields and hordes.

## D32. Ten levels in every layer, dug anew for each game

_Accepted, 2026-12-24. Feedback after 0.9. Replaces the one large world per layer from D17, but not its other half: nothing is lost after a death._
The friend wants levels with a clear goal: a keepsake, strong enemies, a door. Fully random caves would have thrown away fifty places that they called "incredible", and fully handmade ones would need fifty more. So the heart of each level is one of the places, and the caves around it come from the seed. A second place visits from a neighbouring level, so even the ninth game looks a little different. Within one game a level never changes, because whoever falls should know the way.

## D33. The door counts leaders, not everybody

_Accepted, 2026-12-24._
"Defeated all bigger enemies" could mean every elite. Then somebody would search a dark corner for the last one. The door only counts those who stand still at known places: the leaders of the guard, the leader at each great place, and the champion. Crystals on the door and a line below the minimap count them. Whoever tries the shut door finds everything that is still missing on the map, also where they have never been.

## D34. Nine miners, nine layers, and the last one below

_Accepted, 2026-12-24. Feedback after 0.9._
Every layer belongs to one of the nine who died. Each took a golden seal and ran, and the boss of each layer now holds the seal of the one he has killed. So the keepsakes tell one life instead of nine scraps, and the bosses get a reason. The Foreman is the first miner himself. The lamplighter comes ninth, because the last boss wears his body.

## D35. The shadow bites only where a player can see why

_Accepted, 2026-12-24. Feedback after 0.9: candles were "cool but a bit useless"._
Darkness everywhere that costs health would only make people hurry. So it happens in halls that are marked on the map, the lantern gives 17 seconds (26 since 0.12), and enough candles free the hall for good. The candles are never more than one lantern apart. The wandering clouds still only take the sight.

## D36. Gold and experience follow one curve for ten layers

_Accepted, 2026-12-24._
Ten levels have twice as many enemies as one large world. Instead of fewer enemies there is less in each of them. Prices of the steps are one formula, `40 x step ^ 1.25`, and a hero ends the first layer with level 11, the fifth with 33 and the last with 50. Every new layer only needs its own factor.

## D37. One more milestone before the sixth layer

_Accepted, 2026-12-25. Feedback after 0.10._
The wishes of this playtest change what every level is made of. Built first, the layers 6 to 9 get all of it for nothing: their people, their veins, their things that break. So "Living Depths" became 9.2, and the layers move by one. The release stays milestone 10.

## D38. Sidequests are ways of playing, not lists

_Accepted, 2026-12-25._
"Interesting, non-repetitive" does not come from more text. So there are ten rules that feel different under the fingers (lead, defend, search, race, song, bet, letter, pieces, thief, and the mission), and 36 small stories told with them. Each layer uses its people only once per game, and the seed decides who lives in which level. None of them can be lost for good, and no door waits for them: help that is demanded is work.

## D39. The forge belongs to every layer

_Accepted, 2026-12-25. The friend asked for it behind the first boss._
Gems lie in all layers, so they need a place in all layers where they are worth something. The weapon is made for the fourth level of the next layer: strong at its beginning, overtaken by good finds at its end. Otherwise nobody would look at weapons on the ground any more.

## D40. Runa is alive, and the pickaxe is never lost

_Accepted, 2026-12-25._
Everybody else down there is dead. One living person makes the first level kinder and gives the smithy a face. Whoever walks past her can come back at any time, and the first strong miner of the mine waits with the pickaxe until then.

## D41. Breaking things is a game of its own, not a duty

_Accepted, 2026-12-25._
If every crate paid well, everybody would have to break every crate. So most are empty, the average is small, and the great weapon is so rare that it becomes a story. What is broken stays broken, also after a rest, or somebody would break the same twenty crates forever.

## D42. A ghost may take equipment, but never for good

_Accepted, 2026-12-25._
The friend's idea was that the thief steals "gold, equipment or something else". Being robbed of a favourite ring hurts, so it comes back unchanged: what he has taken is part of the saved game, he waits for the hero with it, and three hits are enough. He never touches the weapon in the hand, because that would leave the hero helpless.

## D43. Corners stay clean

_Accepted, 2026-12-25._
With twice as many groups, an automatic player needed 17 minutes for a level that took 7 before, and most of that was fighting the same people again after every rest. "No empty rooms" was meant for somebody who sees a room for the first time. So the small groups of the corners stay beaten until the hero leaves the level. Now it is 9 minutes, and nothing is missing on the first visit.

The same goes for the group that shares a cave with a strong enemy. Two groups of giants fought there as one, and an automatic player with daggers fell up to 27 times in one level because each fall brought all of them back. Nobody heavy stands beside a strong enemy any more, and every single one who is beaten there stays beaten.

## D44. The log tells stories, the map gives orders

_Accepted, 2026-12-25._
The friend asked for a quest log with "the explanation or lore". A list of tasks would have been enough to answer "what was I doing?", but these people have more to say than what they want. So every page has a story, and an ending that can only be read by whoever has helped. That is a reason to help that costs no balance.

The line below the map stays, but only for what can be done here or further down. Before, a promise from level 2 was still there in level 8, and it looked as if something was broken.

## D45. A pushed cart never hurts the hero

_Accepted, 2026-12-25._
The friend asked for carts that can be used. A cart that also runs over whoever pushes it would be fair on paper, but nobody touches such a thing twice. So it pushes the hero aside, hits enemies as hard as the carts on the rails, and breaks after one ride. It is a present for whoever looks around before a fight.

## D46. One key for both maps

_Accepted, 2026-12-25._
The friend wanted the second map on a second press of the same key. A key of its own would be faster, but there would be one more to remember. The way back is the third press. Escape leaves the paper map without the clear one, so nobody gets a map that they did not ask for.

## D47. More enemies alone make a game easier

_Accepted, 2026-12-26._
The friend called the game a three to four out of ten and asked for a six, with more enemies in bigger groups. The first try had 60 % more enemies and nothing else, and the automatic players came through it without falling more often: every enemy also brings experience, gold and equipment, so they were two levels stronger. So the same amount is shared among more enemies now. What makes the game harder is that more of them attack at the same time, that the first levels of the mine and the ice hit a fifth harder, and that a fight lasts longer than one bottle. Late in the Lava Chambers and the Tombs a single enemy even became weaker: these places were hard before, and the hordes alone would have made them a wall. The measure was the health that travellers lose in each level, about 1.41 times as much as before. They fall about twice as often.

Small groups fight for themselves. They call nobody and nobody calls them. Otherwise one shout brought half of the level, and thirty enemies at once are no longer a fight that somebody can read.

## D48. No place in a boss hall is safe

_Accepted, 2026-12-26._
The Flame Colossus has only his hands, and they do not reach the bridge at the entrance. A wall that shuts behind the hero would have been simpler. But the bridge is the place where somebody drinks a bottle and looks at him for the first time, and it should stay a place. So he throws lava at whoever stays there. The first idea was that the bridge itself burns, but burning ground heals whoever wears the Salamander Hide.

## D49. The jungle comes second

_Accepted, 2026-12-26._
The order is mine, jungle, ice, lava, tombs (0.11.5). `layer` is only the position now, `look` says which stage it is. The strength of enemies, prices and finds belong to the position. Whoever has an old saved game and never saw the jungle continues there.

The owner wanted it, and it makes the way down easier to believe: roots reach into the mine, snow falls into the green, ash on the snow. Names in saved games had to change once, so the format has a new version.

## D50. More than half of all levels ask for something else than fighting

_Accepted, 2026-12-26._
32 of fifty levels are put together from rooms with a task (0.11.5). The first level of a stage and one or two others are caves as before. Every stage has waves once, and one ride or one flight, and most tasks appear in only one or two stages, with other rules and another look.
The friend found the game too repetitive. Ten levels that differ only in their caves are one level ten times. Caves stay, because somebody who has just solved a riddle wants to swing a hammer again.

Not chosen: single special rooms inside the caves (nobody would remember a level for them), and random special rooms as in a roguelike (D17).

## D51. A riddle never closes the game

_Accepted, 2026-12-26._
No riddle can be lost for good. A wrong answer costs a moment, a few enemies or a little health. Stones can be put back. There is always a fire in the middle, and a ride that was finished once can be skipped. Falls cost a share of all health and never kill.
This is a game about fighting. Somebody who cannot find an answer must be able to try everything without fear.

## D52. A task pays

_Accepted, 2026-12-26._
The task of a level gives gold for every step, and two good pieces, one of them a weapon, at the end.
Special levels have fewer enemies, and enemies carry the gold and the pieces. In the first version travellers came out of them poorer and weaker than out of a cave, and died in the next one.

## D53. Waves go on where they stopped

_Accepted, 2026-12-26._
Whoever falls in the hall of waves begins one wave before the one that beat them, not at the first.
The waves are the longest fight outside of a boss hall. If the last one is a wall, nobody wants to win all the others again for each try.

## D54. No loading picture between levels

_Accepted, 2026-12-26._
The next level is dug and built while the hero walks to its door. They walk through a dark passage and come out on the other side.
It is a wish of the owner, and the stages only grow into each other if nobody tears them apart with a picture in between. The picture stays for journeys from fire to fire.

## D55. The heavy attack decides, not the fast click

_Taken back by D60, 2026-12-29._
Basic blows do less damage, stop nobody but the smallest, and slide off every shield. Only a heavy attack or the last blow of a combo opens a guard. In return each class of weapon has an effect of its own, and enemies strike a tenth softer (0.11.6).
The friend asked for it. Before, holding the left button kept a whole group from ever striking, so the best answer to every fight was the same. Stagger had also been a kind of armour. With these rules, rare potions and harder levels together the automatic players first fell more than twice as often as before. That is why the damage of the enemies had to come down as well.

## D56. A potion is something to keep

_Taken back by D60, 2026-12-29._
A fire gives back one potion instead of three, enemies hardly ever drop one, and the trader has a single one (0.11.6).
With three after every fire a potion was a second health bar. Now it is a decision. The belt still holds three, so whoever is careful arrives at a boss with a full one.

## D57. Each stage has one thing that exists nowhere else

_Accepted, 2026-12-27._
Firedamp, blood blossoms, thin ice, white-hot iron, black mirrors (0.11.6). Every one of them is a danger and a tool, and the last levels of a stage show the one of the next without explaining it.
The owner wanted players to wonder what comes in the next layer. A new enemy or another colour does not do that, a new rule does. The rules for the layers 6 to 9 have to bring one each.

## D58. The hero says little, and never explains

_Accepted, 2026-12-27._
Short remarks above the head and small sounds of a throat, no spoken words. At most one remark every 13 to 26 seconds, and a switch in the settings.
A hero who comments on everything is tiring after ten minutes. A synthesised voice that speaks would sound like a machine, one that breathes and grunts does not.

## D59. Whoever falls does not fight the whole way back again

_Accepted, 2026-12-27. Goes further since D68._
A group that is completely beaten stays beaten after a fall. If somebody chooses to rest at a fire, the big groups come back as before. Whoever left one enemy standing meets the whole group again, unless a strong one stands in the same room: there each beaten enemy counts, in the caves as in the levels with a task.
Since 0.11.6 the weapons do less, fast blows stop nobody and potions are rare, so every fight takes longer. With all groups back after each fall, single spots became walls: one automatic player fell more than 30 times in one level, on the way to the same enemy each time. The other answer was to make the enemies weaker, but the owner had just asked for harder fights, not for easier ones.

## D60. The old fights are back

_Accepted, 2026-12-29._
Damage, stagger, shields and potions are those of 0.11.5 again. The effects of the weapon classes from 0.11.6 are gone. What each stage has for itself (D57), the remarks and the harder traps stay.
The owner played both and wrote that the original felt much better. A game of this kind has to be fun with the left mouse button first. Pressure now comes from more enemies, not from blows that do nothing.

## D61. One line of difficulty through the whole game

_Accepted, 2026-12-29._
Stage n goes from difficulty n to n + 8, its boss is one more, the last chamber is 15 (`dangerOf`). Enemies are the measured growth of a hero times a factor for the difficulty. The same number also decides how large groups are and how many attack at once. The passage and the map show it.
Before, each stage had numbers of its own, and some later levels were easier than earlier ones. With the growth of real heroes in the formula, better gear is always felt, and still every level is a step harder than the one before. A unit test compares the table with heroes of all classes, so it cannot drift away when gear changes.

## D62. A class instead of loot

_Accepted, 2026-12-29._
Six classes, each with one weapon and one armour for the whole game. No bag, no rarities, no random bonuses, no accessories, no short sword. The powers of the old unique items became the powers that each stage of the gear brings.
The owner wants a hack & slash without comparing numbers after every fight. It also makes balance possible: before, one lucky piece could be worth more than ten levels. What is lost is the surprise of a drop. Scraps, cores, patterns and costumes have to carry that joy now.

## D63. Two ways to get stronger, at two places

_Accepted, 2026-12-29._
Scraps and cores from enemies make a piece better at every campfire. Gems from veins, and the pattern of a boss, turn it into one for the next stage at Runa's forge, which now stands in the first level of each stage. Gold buys parts, potions and costumes.
Each material has one purpose, so nobody has to wonder what to save. The forge moved because a boss hall is a place to leave, and because new gear is most fun when there is a whole stage ahead to try it.

## D64. Life steal gives less for each further enemy

_Accepted, 2026-12-29._
2 % for one enemy, 3.5 % for two, 4 % for three, 5 % at most. Assassin and Viking have more, because they stand closest to their enemies.
The owner gave the first three numbers. The curve after that is flat on purpose: with a fixed share for each enemy hit, a greatsword in a crowd of twenty would be a fountain of health, and larger groups would make the game easier.

## D65. Groups that live close together share their numbers

_Accepted, 2026-12-29._
All groups within 14 m of each other count as one, and together they have a limit (`HORDE.together`).
With half as many enemies again, single caves with three groups became walls: 57 enemies at once in level 9 of the first stage, and automatic players fell more than 20 times there. The limit takes the peaks away without making the levels empty.

## D66. A room of traps begins anew at its door

_Accepted, 2026-12-29._
Whoever falls, is killed by a trap or answers a riddle wrong stands at the entrance of that room again, and its machines begin anew. Whoever is beaten by enemies wakes at the beginning of the level. In the mode with one life a deadly trap stays deadly.
The owner asked for it. A mistake in a jump is not the same as a lost fight, and walking back through a whole level for one is only time.

## D67. The hero is somebody the player makes

_Accepted, 2026-12-29._
Body, build, face, skin, hair, beard, eyes and marks, chosen on one screen together with the class. This replaces the answer to Q9 (one fixed look).
All bodies wear the same armour: one model for each piece, bent to the body by a smooth map of its resting pose. Separate models for every build would have been eight times the download.

## D68. Whoever was beaten before a fall stays beaten

_Accepted, 2026-12-29._
A fall brings nobody back, not even one enemy out of a group. Only a rest at a fire does, and that is a choice.
The hero now wakes at the beginning of the level and not at the last fire, and the groups are twice as large. With the rule of D59 one enemy left standing meant the whole crowd again, and single caves became walls: one automatic player fell 18 times in level 9 of the first stage, always at the same spot. Now each try gets a step further. The same is true for locked fights and waves, which go on with whoever was left, and a strong enemy keeps most of its wounds. The price of a fall is the way back and a quarter of the gold. The other answer was fewer enemies, but the owner had asked for many more.
