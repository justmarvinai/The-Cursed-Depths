# Changelog

All notable changes. Format based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions follow the milestones in [ROADMAP.md](ROADMAP.md).

## [0.12.0] - 2026-12-29

**Choose who goes down there.** Six classes, a hero of your own, gear that grows with every stage, and hordes. The fights are those of 0.11.5 again.

### Added

- **Six classes:** Knight (longsword), Assassin (twin daggers), Barbarian (greatsword), Viking (twin hammers), Lancer (spear) and Templar (war hammer). Each has its own armour, its own strengths and one thing that only this class can do
- **A character creator:** male or female, four builds, six faces, nine skins, ten hairstyles and hair colours, six beards, eyes, scars and paint. The helmet can be hidden
- **Gear that grows.** The hero has six pieces from the first minute and keeps them to the end
  - **At every campfire** scraps and cores make a piece better, five steps in each stage. Enemies, chests and crates drop them
  - **At Runa's forge** gem shards turn a piece into one for the next stage. The boss before it drops the pattern that is needed. The armour then looks like the stage it was made for: leaves, ice, embers, bone. The weapon is a new one each time, 24 new weapons in all
  - Every new stage of the weapon brings a power, and a whole set another
- **The difficulty has a number,** and it stands on the map and in the dark between two levels. The first stage goes from 1 to 9, the second from 2 to 10, the third from 3 to 11 and so on. The boss of each stage is one step more
- **Life steal:** every blow gives back a little of its damage as health. 2 % for one enemy, 3.5 % for two, 4 % for three, and never more than two and a half times the first number. The Viking begins with 3 %, the Lancer with 4 % and the Assassin with 5.5 %, because spear and daggers meet the fewest enemies at once
- **15 costumes at the trader** that do nothing at all: a hen for the head, tiny wings, a key for the back. A sixteenth one has to be earned

### Changed

- **The fights of 0.11.5 are back:** the damage of the weapons, light blows that stop enemies, shields, and potions at every fire. What every stage has for itself, the voice, the remarks and the harder traps stay
- **Many more enemies, and tougher ones.** The groups are about half as large again, up to 26 fight at the same time instead of 18, and three to six of them attack at once. Everybody has more health, and it grows with the difficulty
- **Whoever fails at a trap, a jump or a riddle begins that room again,** and its machines too. A fall costs 6 % of the health instead of 18 %
- **Whoever dies begins the level again,** not at the last fire. Everybody they had beaten stays beaten, locked fights go on with whoever was left, and a strong enemy keeps most of its wounds. So each try gets a step further
- **The forge stands in the first level of each stage** from the second one on, not behind the boss
- **The trader sells scraps, cores, potions and costumes,** no weapons and no armour
- Bosses drop their pattern, cores and a lot of scraps. Their health and their blows are measured anew for the six classes: a victory takes about three minutes in the mine and four to five further down, and from the second boss on they hit harder
- The grave lantern and the grave candles burn half as long again, because the fights with the hordes take longer
- Burning ground and burning clothes hurt a little less
- Twin daggers reach a little further and wider, and their last cut goes all around
- The shield of an elite comes back after 12 seconds instead of 6

### Removed

- The short sword
- All random weapons, armour, rings and amulets, with their rarities and bonuses, and the bag. The best powers of the old legendary pieces live on in the new gear
- The effects that 0.11.6 had given to every kind of weapon

### For old saved games

- Everything goes on. The weapon in the hand decides the class, whoever held a short sword becomes a Knight. Before the game continues it asks once how the hero looks, and there the class can still be changed
- The hero gets the gear of the stage in which they stand, and what they carried becomes scraps and cores. Level, attributes, gold, gems, keepsakes and fires are kept

## [0.11.6] - 2026-12-27

**Every stage has a secret of its own, every weapon a character, and the hero a voice.** The fights are slower and ask for the heavy attack, and the levels full of traps are no longer a walk.

### Added

- **Something that only one stage has.** All of them are dangers and tools at the same time, and the last levels of a stage already show the one of the next, without a word about it
  - **Old Mine:** caves full of firedamp. A canary sings as long as the air is good and panics when it is not. One spark, and a second later everything in there blows up, enemies too
  - **Enchanted Jungle:** blood blossoms that open when the hero feeds them a little health. Thorns that shoot at enemies, nectar that heals, or pollen that puts everybody to sleep. Nobody can see which one it is
  - **Frost Caverns:** thin ice over black water. A dash or a heavy blow cracks it, and whoever still stands there a moment later falls in
  - **Lava Chambers:** basins of white-hot iron. Hold the blade into one, and it burns everybody for 17 seconds, and takes a little health all the time
  - **Forgotten Tombs:** black mirrors. Behind them the world has no colours, nobody sees the hero, and lost souls wait there who heal and carry gold and gems. The first blow ends it, and it is a strong one
- **Every kind of weapon does something besides damage.** It stands on every weapon in the bag
  - Shortsword: slows. Longsword: wounds that bleed. Greatsword: fells whoever is nearly dead. Twin daggers: every blow gives back a little health. War hammer: breaks armour, so others do more damage too. Spear: the point hits harder than the shaft. Twin hammers: whoever was hit strikes softer
- **The hero has a voice:** small sounds for blows, heavy attacks, dashes, jumps, wounds, falls, coughing, shivering and more
- **The hero makes remarks:** when they get wet or cold, when moss or snow of the next stage appears, after a big fight, at traps, at strange things. 66 occasions, short, and never two in a row. They can be switched off in the settings
- **A panel with the keys** each time somebody gets into a mine cart, a raft, a sled or the boat of the souls
- **An animation for ducking** on all rides: down at once, one arm over the head, and up again

### Changed

- **Basic blows no longer stop anybody**, except for the very smallest. Only a heavy attack throws an enemy off balance
- **Shields break only from a heavy attack or from the last blow of a combo.** Everything else slides off. That is true for guards and for elites with a shield
- **All weapons do less damage:** basic blows about 15 % less, heavy attacks about a third less
- **Potions are rare.** A fire only makes sure that there is one on the belt, it no longer fills up all three. Enemies, chests and crates hardly ever hold one, and the trader has a single one for 60 gold instead of 25
- Enemies do 9 to 22 % less damage, depending on the stage, because they are no longer interrupted all the time
- The Ancient Root has 3100 health instead of 3500, or it would have become the longest fight of all. The effects of the weapons count half on every boss
- **Whoever falls does not have to fight the whole way back again.** Groups that are completely beaten stay beaten after a fall. In levels with a task, everybody who stands in one room with a strong enemy stays beaten one by one, as it already was in the caves. After a rest at a fire the other big groups come back as before
- **Levels with traps, jumps and machines are much harder.** Traps come in groups with short gaps, slabs fall after 0.65 seconds instead of 0.95, spikes stay up and hurt, stones roll faster, more lifts, wheels and lids. A fall costs 18 % of all health instead of 14 %
- **Plates with darts:** 0.3 seconds after the click instead of 0.45, the darts come from more than one side, and there are more plates with less room between them
- **Turning on rides is smooth.** Mine cart, raft, sled and boat follow a curve and turn softly into it. Before, they turned in jerks at every point of their way
- **Every picture costs less.** The minimap was painted anew in three versions for every step into the unknown, and the soft shadows in corners were calculated twice more for everything transparent
- The Last Word, a legendary greatsword, now works from 34 % of life downwards instead of 20 %

### Fixed

- **Maps that stayed empty.** Every level that is not a round number of metres wide had no map at all
- **Walls without collision in the Enchanted Jungle.** They were curtains of vines that hung in the open, and pieces of a barrier that were strewn around like gravel. Both are gone
- **The cape while swimming.** It lay on an invisible floor at the height of the ground. Now it floats behind the hero
- **Braces of wooden arches** that pointed away from their beam, and beams that ended in the air
- Some traps could not be passed without a hit at all, and two lifts in the shaft never met
- **Lifts that drifted apart.** Whoever stayed in such a level for more than about seven minutes could find two lifts that no longer came near each other, and then there was no way over the hole

### For old saved games

- Everything goes on. 16 levels were built anew: whoever stands in one of them begins at its first fire, and its chests, enemies and machines begin anew. Doors that are open stay open, and equipment, gold, keepsakes and fires are kept

## [0.11.5] - 2026-12-26

**No two levels are alike.** The friend found the game too repetitive, so most levels now ask for something else than fighting your way through caves. The jungle is the second stage, and every stage grows into the next one.

### Added

- **32 levels with a task of their own**, six or seven in every stage. The others are caves as before. Where the rooms lie, which ones come and what solves them is different in every new game
  - **Old Mine:** help three miners out of collapsed shafts (2), take the old security system apart (4), ride a mine cart without brakes (5), stand against waves in one huge hall (6), drain flooded halls or dive around them (7), jump and run in a shaft without a floor (8). Level 3 is partly under water
  - **Enchanted Jungle:** three offerings for an altar (2), riddles in overgrown ruins (3), mushrooms that throw you over holes (5), the traps of those who built the ruins (6), a raft on a wild river (8), waves (9)
  - **Frost Caverns:** a glacier full of teeth (2), stones that slide on a frozen lake (3), an expedition to thaw (4), waves (6), a blizzard in which only fires keep you warm (7), wind that carries you away (8), a sled through the glacier (9). Level 5 is a cave inside the glacier
  - **Lava Chambers:** an organ that wants to hear its melodies again (2), jumps over a lake of lava (3), a foundry with belts and presses (4), waves (6), a chapel with an altar and fires that burn only for a moment (7), a flight from rising lava (8)
  - **Forgotten Tombs:** names in the right order (2), the traps of the first watch (3), dark halls that have to be won back with candles (4), platforms over nothing (5), waves (6), a house in which somebody repeats all your steps (7), a boat on a river of souls (8)
- **Four rides:** mine cart, raft, sled and soul boat. Change the lane, jump over gaps, duck under beams, strike whoever jumps on, hit the signal before a closed gate, choose a branch. On some of them something large rolls behind you
- **Machines:** levers, pressure plates, valves, boxes to take apart, gates, bridges, lifts, turning wheels, trapdoors, belts, presses, stones to push, bells, runes, tiles of light, winches
- **Traps:** darts, falling blocks, swinging blades, rolling stones, floors that give way
- Rides, waves and the rising lava have the music of a fight
- **Deep water.** The hero swims, dives with one breath of nine seconds, and is carried away by currents. Valves drain whole halls
- **Jumping.** The dash key becomes a jump at the edge of a hole. A fall costs health and never kills
- **The stages grow into each other.** Moss, roots and ferns take over the last levels of the mine, snow falls at the end of the jungle, ash lies in the last snow, graves show in the last lava. The first levels of a stage still remember the one above. Most stages also have levels in a different stone: masonry in the jungle, a glacier, a mine under snow
- **You walk through the doors.** No loading picture between two levels any more, only a short moment of dark in the passage
- **A fire in the middle** of every special level. In every second one a ladder leads from there into a small cellar with a chest
- **A reward for every task:** gold for each step, two good pieces of equipment (one of them a weapon) and a potion at the end

### Changed

- **The Enchanted Jungle is the second stage**, before the Frost Caverns and the Lava Chambers. Its enemies, its boss, its finds and the strength of all stages have been fitted to that
- The strength of all stages has been measured and set again, because the order is new and the special levels have fewer enemies
- The strong enemies in front of the doors are a little less often golems, and golems in this place have a fifth less health. They had become walls
- **The bosses stand on the new strength of their stages.** The Foreman, the Frost Warden and the Flame Colossus have a little less health and strike a little softer, because the hero arrives with other equipment now. In the tests the six bosses together are a little harder to beat than in 0.11.4, but each of the four styles that were tested has beaten each of them

### For old saved games

- **The hero keeps everything:** level, equipment, bag, gold, gems, keepsakes, beaten bosses and champions, finished sidequests, and the fires at the beginning of all levels
- **The levels themselves are new**, so chests, enemies, secrets and open sidequests in them begin anew. Whatever a thief had taken lies in the bag again
- Whoever was in the ice or in the fire and has never seen the jungle finds themselves at its first fire. All fires that burned further down still do, so the way back is one journey

## [0.11.4] - 2026-12-26

A small update to "Living Depths" with four more wishes from the playtest. The game is clearly harder now.

### Added

- **The version number**, very small in the lower right corner of every screen, a little bigger in the title. Behind it stand the first seven letters of the commit, so everybody can see which state is live

### Changed

- **More enemies, in every level of all layers.** About half as many again. Between the groups that were there before, smaller ones stand around now, so hardly any corner is empty. Only the fires, the beginning of a level and the way to a boss stay calm
- **Bigger groups.** They have about a third more members in the first levels of a layer and a sixth more in the last ones. Up to eleven stand around instead of eight, five instead of four climb out of the ground at a time, and up to 18 fight at once
- **A harder game.** Three enemies attack at the same time in the first level and four from the second on, before it was two and three. Those who throw things come in threes from the fourth level on. In the Old Mine and the Frost Caverns blows cost up to a quarter more health, most of all in the first levels. Late in the Lava Chambers and the Tombs single enemies became a little weaker, because these places were hard already and the hordes there are much bigger now
- One enemy gives less experience, gold and equipment, because there are more of them. A hero leaves the first two layers as strong as before, and the deeper ones about one level lower
- The daggers do 7 % more damage. With more attackers at once, the shortest weapon had become the weakest
- Small groups fight for themselves. They call nobody for help, and nobody calls them. Otherwise one shout would bring half of the level
- Enemies far outside the picture are no longer drawn or moved in every picture, so bigger crowds cost little

### Fixed

- **The Flame Colossus reaches everybody.** On the bridge at the entrance nothing could hit the hero. Whoever stays there for more than a second gets lava thrown at them now, one piece after the other, from both sides. Every piece shows where it will land. A new test stands still in every corner of all six halls of the bosses: something hits everywhere
- **The two halves of the snapping plant no longer pass through each other.** They close like a shell now, and the teeth of one half fit between those of the other. The plant waits half open and gapes before it bites, and its roots no longer stick out through the open halves

### For old saved games

- They go on where they were. All levels, fires, chests and groups are where they have been. The new small groups are there from the next visit on

## [0.11.3] - 2026-12-26

A small update to "Living Depths" with three more wishes from the playtest.

### Added

- **A campfire in front of every door to the next level**, in all layers. It stands beside the way, a few steps before the door. Rest there before you go down, and wake up there if you fall. It has to be lit first, and nobody can rest while the guards of the door are still after them. The hall behind a boss has none, because the next layer begins with a fire
- **Time played** in the settings, at the bottom of every page: how long you have played this game altogether, over all saved games. It counts everything from the village to the menus of the hero, but not the title screen and not the pause. The time that you have already spent in the mine is included
- The list of fires has one line for each level now: the first fire, the camp and the fire at the door. All of them fit on the screen
- Whoever comes back up through a door wakes up at the fire beside it, if it burns
- A fire burns beside the hero on the title screen

### Fixed

- **The last message came back whenever the quest log was closed**, for example the one about the thief. The same happened after the map, the equipment, the camp and the trader, and with the cards of things that were picked up. Every message is shown once now
- The same with somebody who is saying thank you: after a menu they do not start again, and their reward lies there. Only a request that is not finished goes on

### For old saved games

- They go on where they were. All levels are the same as before, only the fires at the doors are new, and they are cold until you light them

## [0.11.2] - 2026-12-25

A small update to "Living Depths" with the wishes from the second playtest of 0.11.

### Added

- **A second map.** `M` opens the map as before. `M` again puts it away and lays a big, clear map over the lower middle of the screen. The game goes on, and it moves along with the hero: walls as thin bright lines, enemies as red dots, and all signs of the other maps. The third press takes it away. Nothing on it can be clicked, and it hides while somebody speaks
- **Mine carts that stand around can be pushed.** `F` beside a cart: the hero leans against it, and pale arrows on the ground show where it will go. It gets faster, runs over everybody in its way, breaks crates and cracked walls and falls apart at the end, with gold and sometimes a gem, a potion or a piece of equipment. Heavy blows and explosions send it off as well. On rails it follows the rails
- Every level of the Old Mine has at least two such carts now, every level of the Frost Caverns at least one, always with a free way in front of them. A small sign on all maps shows them. A cart that is broken stays broken
- The cart in the village can be searched

### Changed

- **Rails begin and end in the dark.** All rails of moving carts come out of a small black chamber in the rock and lead into another one, with a timber frame, a lamp and bars in front of it. Carts roll under the bars, the hero does not get in, and nobody sees a cart appear or vanish any more. Before, they came through bare rock
- The list of signs beside the map is more compact

### For old saved games

- They go on where they were. All levels look as before, only the chambers and the carts are new

## [0.11.1] - 2026-12-25

A small update to "Living Depths" with the wishes from the playtest of 0.11.

### Added

- **Quest log.** `J` opens it: everybody who has asked for something, first the active sidequests, then the completed ones. It shows what to do and how it works, where it leads, how much is still missing, the story of that person, what was said, and in the end what became of them. The pause menu opens it as well, and the key can be changed in the settings
- 37 short stories with an ending, one for everybody down there
- **The mole is alive.** It walks on four paws, stops to dig things out with both hands, sniffs, scratches itself, stands up to listen, shakes itself, hides when somebody fights, turns around three times and lies down to sleep beside the fire. The mole in front of the trader's cart moves too, and is happy about every deal
- The heavy attack key calls the circling twin hammers back early. The pause begins at that moment

### Changed

- When a sidequest is done, nobody has to press a key any more: whoever is helped says thank you by themselves as soon as the hero is close. Before, a sidequest stayed open until somebody talked to them once more, and this is why the text below the map stayed
- Everybody stops talking after a while, long enough to read it without haste. Only one person speaks at a time
- The lines below the map show only what can be done in this level or further down. Everything else is in the quest log
- Whoever is led to a fire waits until it burns

### Fixed

- Words of a sidequest stayed on the screen after it was over, for example after the thief and the mole
- Boots stood still while the leg moved through them. The shaft follows the shin now, for all boots of all layers and for the miners
- The knees came through the red cloth in front of the legs when running
- The war hammer was carried with its side to the enemy. The hero now holds it in front of the body, and its face looks at whoever will be hit

## [0.11.0] - 2026-12-25

Milestone 9.2 "Living Depths". The wishes from the playtest of 0.10.

### Added

**Runa's pickaxe, gems and the forge**

- In the first level of the mine sits somebody who is still alive: Runa, a prospector with a broken leg. A strong miner carries her pickaxe on his back. Whoever brings it back may keep it
- Gems glitter in dead ends of every level, three or four veins in each. Three blows with the pickaxe break them out, and without it nobody gets them
- The shards have a pouch of their own in the equipment window. They need no space in the bag and survive every fall
- When a boss has fallen, a wall in his hall gives way, and behind it Runa hammers in an old smithy. She makes a weapon for the next layer out of gems. You choose the class, all seven of them, and Rare or Epic. Every layer has such a smithy, and there is no limit but the gems

**Sidequests**

- 36 small stories in five layers, one or two in every level, always others in a new game. The people have names, voices of their own and something to say afterwards
- They play differently: lead somebody to a fire, defend a circle of light, find lost things by ear, light five lamps before the first one dies, repeat a tune, win a bet against the sand glass
- Some lead through several levels: a letter for somebody further down, or a bell, a book and a crown in three pieces
- The Magpie, a ghost, creeps up from behind, takes gold, potions or a piece of armour and runs. Three hits, and he gives everything back. Whoever hears his bells in time and turns round loses nothing. In the fifth layer he has a present
- Nobody has to help, and nothing can be lost for good. A line below the minimap and signs on the map show what somebody waits for

**Levels that answer**

- Small altars give one of five blessings for a while: strength, wind, stone skin, luck with gold and gems, or health
- Wishing wells take gold and give something back. Mostly
- Gongs ring under a blow and daze everybody close by. And they wake up the neighbours
- Crystals, embers and flowers sing when a blade touches them, and others answer
- Mice, snow hares, fire newts, frogs and grave beetles run into their holes, and come back when it is quiet
- Ferns, leaves and grass bend under everybody who walks through them

**No empty rooms**

- About 80 % more enemies: half as many again in the first level of a layer, twice as many in the ninth. Small groups live in all the side rooms, tunnels and corners that were empty before, and nobody walks farther than 13 to 17 metres without meeting somebody. Only the beginning of a level, the fires and the way to a boss stay calm
- These small groups stay beaten after a rest, so nobody has to clear the same corner twice. The large ones come back as before
- A heavy strong enemy no longer has other giants beside it, and whoever stands beside a strong enemy stays beaten. Every try gets a step further

**Everything breaks**

- Crates, barrels, benches, tables, stones, ice, basalt, roots, mushrooms, ferns, urns and marble break under the blows of the hero, and so do they when a strong enemy crashes into them or a keg goes off. Each stuff has its own pieces, its own dust, its own sound and its own remains on the ground
- Crates and barrels sometimes hold gold, less often a weapon or a piece of armour, rarely a potion, and very rarely a hidden weapon that is better than anything the level gives otherwise
- Cracked pillars stand in all layers. Four quick blows or one heavy attack and one quick blow bring one down. It falls away from the blow and buries everybody below it
- What is broken stays broken, and saved games remember it

**Rooms that nobody has marked**

- Nearly every second level hides a room behind rock that looks whole. It is not on the map, and no crack shows it. A few grains trickle down the wall now and then, a little grit lies at its foot, and it sounds hollow when a blade meets it. The next blow brings it down
- Behind it stands a strongbox: among crates and barrels, or between two sleepers who watch over it. The Miner's Last Lamp shows these rooms on the map when they are near

### Changed

- **Twin hammers:** the heavy attack no longer turns the hero. Two copies made of pale light circle around them, both hammers stay in the hands, and the hero walks, strikes, drinks and dashes as always. A touch of a copy does less than half as much as before, and the pause is a second longer
- One enemy gives a quarter less experience and gold than before, because there are so many more of them. A hero leaves each layer about as strong as in 0.10
- The Foreman has 24 % more health and hurts 12 % more, the Ancient Root 21 % and 8 %. Heroes bring better weapons to them now, and both had become too easy

### Fixed

- The left shoulder swung wildly while the hero ran. The arm moves calmly now, with every weapon and in every direction

## [0.10.0] - 2026-12-24

Milestone 9.1 "Ten Levels Deep". The wishes from the playtest of 0.9: every layer has ten levels, each layer belongs to one dead miner, and the tombs have a boss of their own.

### Added

**Ten levels in every layer**

- Each layer is now ten levels instead of one large world. Nine are a little smaller and different in every new game: one great handmade place, a second one that visits from another level, and caves around them that are dug anew. The tenth is the boss, whose hall has not changed
- A door leads to the next level. It opens when the keepsake of the level is found and all of its strong enemies are beaten. Crystals on the door and two lines below the minimap show what is missing, and whoever tries the shut door sees on the map where to look
- A short dark picture between two levels, with the name of the next one. The way back up is always open, and everything there is as it was left
- The fire menu lists the levels of one layer at a time. The records have a line for every boss

**The nine miners**

- Every layer tells the life of one of the nine miners who died in it, with nine keepsakes in nine levels: Konrad the foreman, Mats the water boy, Bertil with his dog Cinder, Hanna the doctor and Ivo who counted everything
- A page "The Nine" in the pause menu keeps all notes. When the ninth is found it tells how the miner died
- Twenty-five new models of keepsakes, and new lines for the villagers and the opening scene

**The Forgotten Tombs**

- The fifth layer has a new name and a boss of its own: the Gravedigger. He digs graves that stay open, and falls into them himself if you stand behind one. In the end his lantern is the only light, and you have to stay close to him
- His greatsword, The Last Word, buries whoever has little life left
- The Unquiet One and the ending wait one layer deeper, in the Origin of the Curse. It asks for five seals now

**The shadow**

- Some halls of the tombs belong to the shadow. It bites whoever stands in the dark, until enough candles burn. Then it leaves the hall for good
- The grave lantern keeps the shadow away for a while. It fills up again in the light

**Sleepers**

- Enemies climb out of graves and break out of statues, blocks of ice, figures of ash and roots. Something stirs, the stone shakes in violet light, then they are there. Most statues stay statues

### Changed

- The void can be walked into. The hero totters at the edge for a moment, then falls
- Gaps on the way to a chest are never wider than a dash. Several could not be crossed before
- Enemies walk around gravity wells, lava, water and the void on their own. Before, black holes swallowed them before anybody could fight
- There is no last gate with three seals any more, so it can no longer open too early. Special fights now guard strongboxes
- Champions count for the door of their level
- The strong enemies at a door are of many kinds, each with its own power. Their group is a little smaller, and when they call for help, only small enemies come
- The kind of weapon in your hand is found more often
- The Foreman and the Flame Colossus are a little stronger, because heroes come to them stronger. The falling roots of the Ancient Root stop following you earlier, but hurt more
- Experience, gold, prices, loot and strength are new for ten levels. A hero leaves the first layer with level 11 to 12. Gold counts little in the first layer and more in each one below, and steps for blade and armour get dearer more evenly
- Games from version 0.9 go on: the hero keeps level, equipment, gold, fires and beaten bosses, and stands at the beginning of the layer they had reached

### Fixed

- The arrows in the lanes of mine carts, charges and beams move in the direction of the attack
- The war hammer, both twin hammers and the pickaxes hold their striking side forward. All weapons were checked in all blows
- All keepsakes of the jungle and the tombs looked like a lamp
- Bats without a target glided away across the whole map. Enemies who lose their way home dig themselves back
- The first click in the title answers at once. The loading screen now waits until the graphics card has finished
- The first mine cart, and the first plants in the tombs, made the picture stutter for a moment
- The names of strong enemies are not written across the map and the goals any more
- A champion that rested on a chest did not notice the hero beside it
- The walls of roots sink when the Ancient Root falls. Before, they could lock the hero in after the victory

## [0.9.0] - 2026-12-24

Milestone 9 "Origin of the Curse". The fifth and last layer, the last boss and the ending. The game can be played from start to finish.

### Added

**The Origin of the Curse**

- A fifth open world below the jungle: the tomb where everything began. Ten places with seven fires, twenty chests, nine keepsakes, three seals, two shortcuts, secret chambers, two traders and a map of its own
- Darkness that wanders through the halls. In it you see only as far as your lantern reaches, but warnings on the ground always stay visible
- Grave candles: a blow lights them. Darkness stays away from their light, and the dead are weaker in it
- The void: a blow or a dash can carry you over the edge. You wake on firm ground with a little less health. It works the same way for enemies
- Dread: a shadow on you that makes the next heavy blow worse, until light takes it away
- Six enemies: Grave Hand, Possessed Delver, Shade, Shard Caster, Tomb Guardian and Grave Singer, each with its own answer
- Enemies from all four layers above come back, taken by the curse. When they fall, a wisp leaves them and follows you
- Eight champions of the tomb, and new dangers: cracks that open under your feet and gravity wells that pull everybody in
- The Unquiet One, the last boss: first in a borrowed body that fights like you, then without one, calling echoes of the four bosses you have beaten, and at last as the darkness itself
- It cannot be killed. In the end you put it to rest yourself, with the four seals you have won
- Six unique pieces, among them the Hollow Mantle, whose dash carries you through enemies and over the void, the Gravebound Gauntlets that let the dead fight for you, and the Gravedigger's Pick that grows with your work
- The equipment has a fifth look: from item level 41 on, armour is pale like old bone, with burial cloth, candle wax and small bones, and has new names
- Music for the tomb, for the Unquiet One, for the four seals and for the morning, played by three new instruments, almost 110 new sounds, and surroundings for the tomb, the void and the last morning

**The ending**

- What happens when the last seal lies in its place, in the tomb, in the mine and in Ashfold. It takes about a minute and a half and can be skipped
- The names of those who made the game, and a page with the numbers of your journey
- Afterwards you can go down again and look for everything you have not found yet
- The nine keepsakes of the last layer tell the story of the nine miners to its end, and the villagers have new words after it

### Changed

- The developer menu has a button for the ending
- The pages after the first four bosses no longer say that the way ends there
- Games from version 0.8 that stopped behind the Ancient Root go on in the last layer

### Fixed

- The Ancient Root can no longer be pushed away. Strong blows moved the whole tree through its clearing
- In the opening scene Lene stands at her grave again. Villagers far away from the hero were not drawn

## [0.8.0] - 2026-12-24

Milestone 8 "Enchanted Jungle". The fourth of five layers is complete.

### Added

**The Enchanted Jungle**

- A fourth open world below the fire: ten places with seven fires, twenty chests, nine keepsakes, three seals, two shortcuts, secret chambers, a trader and a map of its own
- Poison takes the green part of your health bar slowly. It never kills by itself, and clear water, a dewcup or a potion washes it out
- Roots and vines hold your feet. Strike or press the dash key to get free
- Things that hide: bushes that are none, and hunters that nobody sees. Leaves rustle under their feet, and the first blow against them counts twice
- Six enemies: Thornling, Rootwalker, Spitting Bloom, Blade Mantis, Horned Beetle and Spore Mother, each with its own answer
- Eight champions of the jungle, and new dangers: grabbing vines, snapping plants, puffballs and a lake of poison with islands in it. One plant is on your side
- The Ancient Root, the fourth boss: a tree that never moves and still reaches every corner of its clearing. Walls of roots divide the ground, three nodes feed its closed heart, and in the end poison rises from the edges while it blooms
- Eight unique pieces, among them Whisper, which hides you until you strike, Heart and Root, whose roots hold everybody you hit, and the Gardener's Ring that lets flowers grow where enemies fall
- The equipment has a fourth look: from item level 31 on, all fifteen pieces of armour are grown over with bark, thorns, leaves and glowing mushrooms, and have new names
- Music for the jungle and for the Ancient Root, played by four new instruments, almost 80 new sounds, and surroundings for each place
- Five more steps for weapon and armour at the fires

### Changed

- The map and the minimap show lava, ice, green water and ponds
- The ending page tells what happened in the first four layers

### Fixed

- The red lane of a charge or a shot follows an enemy that still turns, and always ends at the wall in front of it. Before, it could stay very short
- The ground around the hero is put in place first after a jump, and slow computers no longer wait long for the rest

## [0.7.1] - 2026-12-23

### Fixed

- The game opens again for everybody whose saved game stands in the Frost Caverns or in the Lava Chambers. It stopped with `Unknown model "frostSled"` (or `"lavaAltar"`) before the title appeared. The saved games themselves are not damaged and go on where they stopped
- Whoever went back up to a higher layer sees the unique pieces from below on the hero from the first picture on

## [0.7.0] - 2026-12-23

Milestone 7 "Lava Chambers". The third of five layers is complete, and four wishes from the last playtest are in.

### Added

**Your wishes**

- A new kind of weapon: twin hammers, one in each hand. Quicker than a greatsword, slower than shortsword and daggers. Right click lets both hammers spin around you for 1 to 5 seconds: one second for common hammers, five for legendary ones
- The pauses of the heavy attack and the dash are also shown around the hero, as two thin arcs that fill up and shine when the move is ready
- A minimap that is a quarter larger and shows a little more

**The Lava Chambers**

- A third open world below the ice: ten places with seven fires, twenty chests, nine keepsakes, three seals, two shortcuts, secret chambers, a trader and a map of its own
- Lava that burns and slows. A dash carries over a stream. Slabs of basalt float in it and sink under your feet after a second
- Fire on the ground and fire on your clothes. The wind of a dash puts it out
- Six enemies: Magma Tick, Salamander, Fire Demon, Ash Hound, Lava Golem and Cinder Priest, each with its own answer
- Eight champions of the fire, and new dangers: flames out of walls that run like a wave, geysers and sinking slabs
- The Flame Colossus, the third boss: a giant in a burning lake whose hands have to be beaten before it falls. The lake rises over parts of the platform, walls of fire run over it, and in the end three cores in its chest have to be put out
- Eight unique pieces, among them the Colossus' Fists that open a line of lava, the Furnace Blade that gets hotter while you hold the attack, and the Salamander Hide that turns burning ground into health
- The equipment has a third look: from item level 21 on, all fifteen pieces of armour are burnt black, with volcanic glass, iron and basalt on them, and have new names
- Music for the chambers and for the Colossus, played by three new instruments, sounds for everything in the fire, and surroundings for each place
- Five more steps for weapon and armour at the fires

### Changed

- E opens the equipment. F is the key for everything you can use: traders, fires, chests, levers. If you had chosen keys of your own, they stay
- The ending page tells what happened in the first three layers
- A heavy attack that a hard blow breaks off before it lands no longer costs the whole pause, only 0.8 seconds

### Fixed

- The game could stop when a boss fell at the same moment as something else around him. This was rare, but possible with all three bosses

## [0.6.0] - 2026-12-23

Milestone 6 "Frost Caverns". The second of five layers is complete, and the Old Mine became harder and richer after the first playtest.

### Added

**The Frost Caverns**

- A second open world below the shaft: ten places with six fires, twenty chests, nine keepsakes, three seals, two shortcuts, secret chambers, a trader and a map of its own
- Ice: everybody slides, and whoever is hit flies far. Cold: blows make the hero slower until the hero stands still in ice. Any key breaks it
- Six enemies: Frostling, Frozen Miner, Frost Spider, Ice Hunter, Ice Golem and Frost Wraith, each with its own answer
- Eight champions of the ice, and new dangers: frost vents and spears of ice out of the ground and out of walls
- The Frost Warden, the second boss: a shield that has to be opened, a beam and a storm that only pillars stop, and a last phase without a shield. She drops her spear, always
- Ten unique pieces, two of them from the first design document: the Frost Amulet and the Blade of the Gale, which sends a wind through everybody with every third blow
- The equipment has a second look: from item level 11 on, all fifteen pieces of armour carry fur and ice and have new names
- Music for the caverns and for the Warden, played by three new instruments, sounds for everything in the ice, and surroundings for each place
- All layers belong to one game. From any fire you can travel to every other fire that burns. The fires of each layer have their own page
- Hints for the ice, the cold and the cover, each shown once

**The Old Mine**

- Four new enemies: the Fuse Rat with a burning bundle on its back, the Shard Crawler that leaps, the Driller that charges and gets stuck in walls, and the Dowser who lets crystals break out of the ground
- Eight champions: enemies with a name, two powers and good loot, each in a corner of its own. The map counts them, and they stay dead
- Hordes: groups are up to twice as large, and reserves climb out of the ground during the fight

**For testing**

- The developer menu (F1) goes to any layer and gives the equipment that fits the place

### Changed

- The Foreman is a real first challenge. He runs, leaps with a shock ring, whirls, throws dynamite, pushes away, jumps back, punishes drinking, joins his blows to changing strings, calls his dead shift and charges up to three times in a row. He has about twice the health
- Enemies grow faster with the depth, so a few good pieces of equipment no longer end every fight
- The heavy attack of every weapon has a pause of 2.6 to 4.6 seconds, shown next to the health. It hits harder for that
- From his second visit on, the merchant always brings a weapon of the kind you carry
- Weapon and armour can be improved at the fires in ten steps, five for each layer
- The title appears sooner: what is only needed later is loaded and computed behind it
- Saved games of version 0.5 go on where they stopped

### Fixed

- The hero no longer disappears in the equipment window after some time
- The hero can no longer get stuck in a gap between two rocks

## [0.5.1] - 2026-12-23

### Fixed

- No sound and no way to start a game on computers whose sound card does not run at 44100 Hz, which is most of them
- A problem with the sound can no longer stop the game from starting

## [0.5.0] - 2026-12-23

Milestone 5 "The Foreman". The first layer is complete: from the title through the village and the mine to the first boss.

### Added

- The Cursed Foreman: the first boss, in his own hall with four wooden pillars and rails. Three phases, eight attacks, each with its own warning and sound. Mine carts and pillars can be used against him
- The Foreman's Hall as the tenth place, with a sixth camp and one more chest in front of its door. The map is 240 x 132 m now
- His rewards: the Foreman's Maul, two more pieces, gold and the First Grave Seal, which opens the way down
- Opening scene: four pictures of the village at night, skippable
- Ashfold: a small village in front of the mine with houses, graves, a fire and three people who tell what happened. The boards in front of the mine teach the first blows, then the way in collapses
- Lessons for new players: one line at the moment it is needed, nine in all. The first big blow comes in slow motion. They can be switched off or started again
- Music, played live by 14 instruments that our own code makes: the title, the Old Mine with a calm and a combat version, and a boss theme that grows with each phase
- Every place has its own air: wind in the village, water in the Drowned Quarters, singing crystals, and sounds from far away
- Sounds for all menus, the village, the boss and the collapse. 39 new sounds in all
- Mixer with five sliders: everything, music, effects, surroundings, menus
- Records: time, games, slain, deaths, highest level, and the best victories over the boss
- Credits, with the licences of all open software and fonts in one file
- An ending for the first layer that sums up the journey
- Map marks for the boss and the last hall. Developer menu: opening, village, boss
- Automatic heroes fight the boss again and again to measure how hard he is

### Changed

- A new game begins in the village. Old saved games continue in the mine as before
- The way down is behind the Foreman now
- The title menu has a small row for records, settings and credits
- Model files are 6 % smaller without any visible loss: numbers that follow from others are no longer stored
- Everything sounds dull during a pause and after a death, and stops completely in a hidden tab
- The title screen has sound from the first click or key

## [0.4.0] - 2026-12-23

Milestone 4 "Loot and Power". What you find changes how you fight and how you look.

### Added

- Equipment: eight slots, five rarities, 25 kinds of random bonuses. Every piece can be seen on the hero, in any mix of leather, chain and plate
- Five new weapon classes beside the longsword: shortsword, greatsword, twin daggers, war hammer and spear. Each has its own stance, combo, heavy attack and sounds. Daggers fly and come back, the hammer shakes the ground
- Eight unique pieces with their own models and effects, for example a hammer that shakes the ground twice and a helmet that stops one blow completely
- Loot lies on the ground with a beam, a ring, its name and its own sound. Chests, elites and the special fights drop it, other enemies sometimes
- Equipment screen (I): the hero turns in the middle, bag for 24 pieces, tooltips that compare with what you wear, a green arrow on pieces that are probably better, sorting, breaking down for gold
- Experience and levels. Each level gives one point for strength, vitality, agility, dexterity or resistance. Points can be taken back at a fire for free
- The trader: a hooded figure with a cart and a mole in front of it. Five goods, one of them special, and two potions. Buys what you do not need. Moves on after three rests
- 21 new sounds, and marks for the trader on the map
- Practice: choose one of the six weapons before you start
- Developer menu: drop any piece, one more level, go to the trader
- Six automatic travellers with different weapons, armour and attributes test the whole mine

### Changed

- The key for using things (E) still counts when pressed at the end of a swing
- Practice waves get stronger more slowly
- Models are packed much tighter. The download is 7.6 MB, although there are 36 new models
- Old saves continue with the first equipment

### Fixed

- Enemies could get stuck in narrow gaps, so a practice wave never ended. They avoid such gaps now, and whoever finds no way digs in and comes up near you
- Enemies stood still when the hero was in a very tight corner

## [0.3.0] - 2026-12-23

Milestone 3 "Into the Deep". On request of the owner's friend, the game is no longer a roguelike with random rooms, but an action RPG with an open world.

### Added

- The Old Mine: one connected world of 180 x 132 m with nine places. Everything can be reached on foot without loading. Each place has its own colours, fog, lamps, water and amount of curse
- Enemies live in packs. They notice you when you come into their sight, call each other, and give up when you run far enough
- Five campfires: rest, save, refill potions, sharpen the blade, mend the armour, travel to other camps
- After a death you wake at the last fire. You keep everything except a quarter of your gold. "One life" is an optional hard mode without a second chance
- Twenty chests, gold, secret chambers behind loose stones, nine keepsakes of missing workers with short stories and 5 health each
- Two gates with levers that open shortcuts, three seals with special fights, the Foreman's Gate and the way down
- Minimap and map (M). Both show only what you have seen
- Automatic saving, also when the page closes in the middle of a fight. "Continue" in the title menu
- Title menu with Continue, New game, Practice and Settings. The waves of the earlier versions are now "Practice"
- Keys for using things (E) and for the map (M). Both can be changed
- 18 new sounds, sounds that get quieter with distance, crackling fires
- 14 new models: campfire, chests, strongbox, gates, levers, rubble, seals, cairn, keepsakes, the deep shaft and more
- An automatic traveller plays the whole mine as a test

### Changed

- The interface is calm and dark again, close to the first version: a slim health bar instead of glass orbs, quiet panels, fine gold lines, the old fonts. The golden mouse pointer stays
- The camera follows the hero
- Three potions instead of one, filled up at camps
- Enemies grow more with depth: 25 % more health and 20 % more damage per step of the GDD factor
- The rock casts its shadow with fewer triangles, which saves a quarter of the drawing work

### Fixed

- After a jump to another place, some lamps stayed dark
- The pictures in the README were missing on GitHub, because the folder was ignored by git

## [0.2.1] - 2026-12-23

### Changed

- New interface in the style of pictures chosen by the owner: carved iron and bone, red light from below. Replaced by a calmer look in 0.3
- The interface grows with the window, also above Full HD, and shrinks in very small windows so that every button stays in reach
- The mouse pointer in a fight is a golden mark

### Added

- The forge (`src/ui/forge`): draws all ornaments as vector art when the page opens. `node tests/shots/sheet.ts` shows them on one sheet

## [0.2.0] - 2026-12-23

### Added

Milestone 2 "Dangers of the Mine":

- Four new enemies: Gloom Bat (dives in a straight line), Powder Man (throws dynamite that can be knocked back), Timber Guard (blocks from the front), Lantern Bearer (makes others faster and stronger)
- Elites: bigger, named, with one of eight modifiers. Enraged, Swift, Shielded, Vampiric, Volatile, Splitting, Commanding, Defiling
- Traps that hurt both sides: floor spikes, mine carts, falling rock, powder kegs. Enemies can be lured or thrown into them, and thrown against walls
- Frost, fire, poison and shadow effects. Until there is equipment in milestone 4, they are switched on in the developer menu
- Healing potions (Q): start with one, carry up to three. Enemies sometimes drop one, and every cleared room gives one
- Five new rooms: Powder Store, Spike Gallery, Cart Crossing, Fallen Hall, Deep Shaft. After four waves the way to the next room opens
- Waves are bought from a budget that mixes roles, and every new enemy introduces itself in its own wave
- 37 new sounds. Every attack and every trap has its own warning
- Developer menu: all enemies, elites, rooms, elements and endless potions

### Changed

- Holding the attack button plays the whole combo again and again. Clicking still works. The old option for it is gone
- Attacks no longer stop the hero. The legs keep running while the sword swings, in every direction
- Big enemies flash less when hit, so their own attacks stay visible
- Settings saved by version 0.1 are kept and get a key for the potion

## [0.1.0] - 2026-12-22

### Added

Milestone 1 "First Blood":

- Playable fight in the Rail Hub, the first finished mine room, with endless waves that grow harder
- The hero: sculpted model, cloth cape, animations for walking, combo, heavy attack, dash, hits and death
- Longsword with a three-hit combo and a heavy attack. Presses shortly before the end of a move still count
- Dash with a short time of invulnerability. A dodge at the last moment slows time for an instant
- Cursed Miner with an overhead swing and a side swing, Cave Rat packs that circle and leap. At most two attack at once
- Clear warnings: wind-up pose, sound, glow, and a red ground marker for heavy attacks
- Hit-stop, sword trails, sparks, crystal splinters, damage numbers, camera shake, enemies that crumble to dust
- 25 generated sound effects with variations, cave echo and ambience
- Title, pause, settings and death screens. Best wave, kills and time are saved
- Settings for four quality levels, volumes, shake, flashes, damage numbers, hold-to-attack and all keys
- Developer menu (F1): choose the wave, spawn enemies, god mode, one-hit kills, slow motion, hitboxes, seed
- If the graphics driver restarts, the game pauses and builds the picture again
- Pipeline that generates all 28 models in about 9 seconds, unit tests, browser tests and automatic checks on GitHub

### Changed

- Collision uses one distance map per room instead of line segments
- Plan updated with the owner's answers: new origin story with an evil spirit that must be put to rest, new final boss, English only, longer runs with one more room on most floors, visuals before low-end performance

Planning:

- Complete plan: game design, content, balance, architecture, art direction, audio, testing, decision log and roadmap
- 20 questions for the owner, each with a recommended default
- Concept images from a code-only look test: Old Mine room, three camera angles, two art styles
- Guides for coding agents
- Original GDD 0.4, unchanged
