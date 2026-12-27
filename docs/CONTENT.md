# Content Bible

Everything that is in the game. Rules are in [GAME_DESIGN.md](GAME_DESIGN.md), formulas in [BALANCE.md](BALANCE.md).

**Reading the numbers.** Health and damage are base values before layer and floor scaling, so enemies in different layers can be compared. A longsword light hit deals about 10. The player starts with 100 health. "Cost" is what the enemy uses up from the budget of a pack. "From" is the lowest depth (1 to 10) of a place where it lives.

## Totals of the five finished layers

| Content                                                  | Per layer |                Total |
| -------------------------------------------------------- | --------: | -------------------: |
| Enemy types                                              |   6 to 10 |                   34 |
| Bosses, with the one of the last layer                   |         1 |                    6 |
| Trap types                                               |    3 to 4 |                   17 |
| Handmade places, one for each level                      |        10 |     50, and the last |
| Levels with a task of their own                          |    6 or 7 |                   32 |
| Kinds of machines, riddles and dangers in them           |         - |             about 30 |
| Champions                                                |         8 |                   40 |
| Unique items                                             |   6 to 10 |                   41 |
| Weapon classes                                           |         - |                    7 |
| Armour families (each with 5 slots and 5 layer looks)    |         - |                    3 |
| Music tracks (calm and combat versions) plus boss themes |     1 + 1 | 5 + 6, title, ending |

Every layer also gets nine keepsakes, about 45 chests, a fire in every level and one more in half of them, a trader in every second level, shortcuts and secret chambers.

## How a level is made

`src/content/levels`. Every new game gets other levels, and one game always the same ones. The same number gives the same level again. What follows is about the 13 levels of caves. The bosses have halls made by hand. The 32 levels with a task are put together from rooms (`src/content/courses`), see [ARCHITECTURE.md](ARCHITECTURE.md).

1. A grid of cells of 60 x 44 metres. One cell is the beginning (the door that has fallen shut, a fire, no enemies), one the end (the door to the next level and those who guard it).
2. In between lies the handmade place that gives the level its name, sometimes mirrored, and one place that visits from a neighbouring level.
3. The other cells are caves of six kinds, dug from the seed. Tunnels connect all of them, usually in a circle, so there are two ways.
4. Lamps, crystals, debris, traps, packs, chests and sleepers follow, with the pieces of the layer. At the end `crowd.ts` measures the way from every corner to the next group, and small groups move into whatever is still too empty. When the level is finished, more small groups come and stand between all the others (`prowlers`), with luck of their own, so nothing else in the level changes its place. No gap of lava, water or void on the way is wider than a dash.
5. The keepsake lies at the far end of the place that gives the level its name or of the caves behind it. The leaders of the guard stand in front of the door and at the great places.

The tables "The ten places" below tell what the heart of each level looks like. What they call "seal" is a special fight for a strongbox. The levers and gates in them still open short ways.

**Sleepers** (`src/content/sleepers.ts`), three to six in a level:

| Layer | Who sleeps there                                                         |
| ----: | ------------------------------------------------------------------------ |
|     1 | Two kinds of graves of miners with a cross of planks, and heaps of earth |
|     2 | Somebody who sat down and was held by roots, and faces of stone          |
|     3 | Blocks of ice in the walls with somebody inside                          |
|     4 | Kneeling figures of ash and statues with horns                           |
|     5 | Open and closed graves, guards and mourners of stone                     |

6. Hidden rooms, veins, sidequests, altars, wells, gongs and small animals come last. They have their own random streams, so none of them changes the level itself. The names inside a level (`fire-2.4`) stay as they were.

| In one level, on average | Old Mine to Forgotten Tombs                                       |
| ------------------------ | ----------------------------------------------------------------- |
| Hidden room              | in 45 % of the levels                                             |
| Veins of gems            | 3 to 4                                                            |
| Sidequests               | 1 to 2                                                            |
| Cracked pillars          | 1 to 3 in each cell                                               |
| Small altar              | in 55 %, one of five blessings                                    |
| Wishing well, gong       | in 34 %, in 42 %                                                  |
| Animals                  | 8 to 11 holes: mice, snow hares, fire newts, frogs, grave beetles |

## Sidequests

`src/content/quests` has the rules, `src/content/text/tales.ts` the words, `src/content/text/stories.ts` the stories for the quest log, `src/sim/quests` what happens. `deal.ts` gives every tale of a layer a level. Most of the people are souls: pale blue, a little transparent, without a shadow. Runa and the mole are alive.

| Layer | Who                      | Kind    | What they ask for                                                                       |
| ----: | ------------------------ | ------- | --------------------------------------------------------------------------------------- |
|     1 | **Runa**, prospector     | mission | Her pickaxe. A strong miner carries it                                                  |
|     1 | Button, a mole           | rescue  | Wants to sit beside a fire. Digs out a few coins on the way                             |
|     1 | Oren, lamp boy           | race    | Somebody who is faster than the dark                                                    |
|     1 | Grete, winder            | defend  | Somebody beside the wheel while she winds up the pay of forty men                       |
|     1 | Tobias, carpenter        | search  | Three tin soldiers for his boy                                                          |
|     1 | Anselm, clerk            | letter  | His first letter, for Tilda at the pumps                                                |
|     1 | Hannes, gambler          | bet     | Somebody who still bets                                                                 |
|     2 | Fritz, a patient         | rescue  | He was told not to lie down. That was a long time ago                                   |
|     2 | Marthe, midwife          | defend  | A flower that opens once in a hundred years                                             |
|     2 | Ilse, gardener, nine     | search  | Three moon seeds                                                                        |
|     2 | Jonas, beekeeper         | song    | Somebody who answers the flowers                                                        |
|     2 | Klara, an apprentice     | pieces  | Three pages out of the herbal of Hanna Voss                                             |
|     2 | Vera, a mother           | letter  | Lorenz. He has her eyes                                                                 |
|     3 | Mila, the best at hiding | rescue  | Nobody has found her, not even the spring                                               |
|     3 | Jorunn, cook             | defend  | Eleven men may still see her fire                                                       |
|     3 | Rasmus, sled driver      | search  | Three bells, so his dogs find him                                                       |
|     3 | Sister Alma, organist    | song    | Somebody who plays the second part on her organ of ice                                  |
|     3 | Ansgar, bell ringer      | pieces  | The bell of the chapel                                                                  |
|     3 | Ingrid, skater           | bet     | A dance against the clock                                                               |
|     4 | Old Veit, blind stoker   | rescue  | Somebody has moved the stones                                                           |
|     4 | Ada, furnace girl        | defend  | One casting is still in the mould                                                       |
|     4 | Kilian, glass blower     | search  | Three birds that he has hidden too well                                                 |
|     4 | Master Brand, smith      | song    | An apprentice who can hold the beat, on four anvils                                     |
|     4 | Deacon Pell              | race    | Five fires for those who died                                                           |
|     4 | Captain Rook             | bet     | A decent fight to look at                                                               |
|     4 | Livia                    | letter  | Her brother Marek. It was about a clock                                                 |
|     5 | Ysolde, handmaid         | rescue  | She has seen nothing but stone for a thousand years                                     |
|     5 | Brother Malachai         | defend  | Time to finish one prayer                                                               |
|     5 | Nobody                   | search  | Three pieces of a name                                                                  |
|     5 | Albrecht, sexton         | race    | Five graves without a light, on his watch                                               |
|     5 | Sir Odrik, undefeated    | bet     | Somebody who may have his title                                                         |
|     5 | Minna the First, eight   | pieces  | Her crown. She was queen for four days                                                  |
|   all | The Magpie               | thief   | Nothing. He takes it. In the fifth layer he gives something away: a legendary accessory |

## The nine miners

Each of them took one golden seal from the grave and ran. Each fell in another depth, and what killed them has their seal now. Nine keepsakes in nine levels tell one life, in the order in which they are found. The page "The Nine" in the pause menu keeps all of them. Texts: `src/content/text/miners.ts`.

|    Layer | Miner         | Who they were                                                       | Keepsakes in the order of the levels                                                                               |
| -------: | ------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
|        1 | Konrad        | The foreman. He saw daylight and turned round to count the others   | lamp, whistle, watch, portrait, shift book, wedding ring, letter, broken pick, his hammer                          |
|        2 | Hanna         | A miner in winter, the doctor of Ashfold for the rest of the year   | pressed seedling, herbs, shard of a mirror, spoon, mossy pillow, single boot, dry petal, broken oar, garden shears |
|        3 | Mats          | The water boy, twelve years old, son of Karin                       | red mitten, tin cup, bone skate, Lund's diary, harmonica, snow goggles, brass tag, compass, small boots            |
|        4 | Bertil        | The blaster, with his dog Cinder. He blew up the bridge behind them | burnt rope, clay pipe, dry flask, apron, melted coin, dog collar, black candle, clay mould, last fuse              |
|        5 | Ivo           | The tally keeper. Somebody down there likes people who count        | matches, chalk, dented helmet, roll of wick, shift bell, tally stick, abacus, plumb line, folding rule             |
|   6 to 9 | still to come | The last of them will be the lamplighter, the father of Lene        |                                                                                                                    |
| the last | nobody        |                                                                     | a straw doll that somebody promised to bring home                                                                  |

---

## Layer 1: Old Mine

Warm lantern light, wet rock, broken timber. Curse crystals break through the walls.

| Enemy          | Role        | Health | Damage | Cost | From | Behaviour                                                                     |
| -------------- | ----------- | -----: | -----: | ---: | ---: | ----------------------------------------------------------------------------- |
| Cave Rat       | swarm melee |     12 |      6 |    1 |    1 | Packs of three. Circles, then lunges.                                         |
| Cursed Miner   | melee       |     36 |     12 |    2 |    1 | Slow overhead pickaxe swing, then a quick side swing.                         |
| Gloom Bat      | assassin    |     14 |      7 |  1.5 |    2 | Flies over traps. Swoops in a straight line, then retreats.                   |
| Powder Man     | ranged      |     26 |     16 |  2.5 |    3 | Throws dynamite with a ground marker. A hit knocks it back at them.           |
| Timber Guard   | defender    |     70 |     14 |    4 |    6 | Blocks from the front with a mine door. A heavy attack breaks the block.      |
| Lantern Bearer | support     |     40 |      6 |  3.5 |    6 | Cursed light makes nearby enemies faster and stronger. Flees from the player. |
| Fuse Rat       | swarm melee |     10 |      8 | 1.25 |    2 | Runs up with a burning bundle on its back and blows up.                       |
| Shard Crawler  | assassin    |     21 |     10 | 1.75 |    2 | A spider of curse crystal. Leaps from afar, stabs when close.                 |
| Driller        | bruiser     |     46 |     13 | 2.75 |    4 | Charges behind a hand drill. Hits rock and is stuck for a moment.             |
| Dowser         | ranged      |     28 |     11 |  2.5 |    5 | Strikes the ground with a rod: crystals break out under the player.           |

**Traps:** floor spikes (click, pause, strike), mine cart (rails hum, then a cart comes out of a dark chamber and crosses the room), collapsing ceiling (dust falls first), powder kegs (explode when hit).

**How to beat them:**

| Enemy          | Warning                                      | Answer                                                                                   |
| -------------- | -------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Gloom Bat      | screech, red lane on the ground              | Step sideways. A bat that hits rock is stunned.                                          |
| Powder Man     | match and chuckle, red circle where it lands | Leave the circle, or hit the dynamite: it flies where you aim and does double damage.    |
| Timber Guard   | groaning wood, raised door                   | Heavy attack, explosion or trap breaks the guard for 3.2 s. Or get behind it.            |
| Lantern Bearer | backwards choir, red circle around it        | Kill it first. It is slower than you. Its circle of purple light shows whom it supports. |
| Fuse Rat       | hissing fuse, red circle                     | Kill it early: the bundle stays among its friends and hurts them too.                    |
| Shard Crawler  | clicking legs, red circle where it lands     | Leave the circle. After a leap it stands still for a moment.                             |
| Driller        | rising motor, long red lane                  | Step aside in front of a wall. It gets stuck there.                                      |
| Dowser         | humming rod, chain of circles on the ground  | Keep moving to the side, then get close. It can do nothing at close range.               |

**Hordes.** Groups are two to three times as large as in 0.5 **[feedback after 0.11: bigger groups]**. Up to eleven enemies stand around at once. The others lie in the ground and climb out during the fight, five at a time, as soon as half of the first ones are gone. Never more than 18 are after the hero because of reserves. The map stays open: whoever runs far enough gets away.

**Champions** (`src/content/champions.ts`). Eight enemies with a name live in corners of their own, marked with a skull on the map once they have been seen. They have two powers, call for help twice, guard good loot (Rare or better) and stay dead for the rest of the game.

| Champion      | Is a          | Powers               | Place            |
| ------------- | ------------- | -------------------- | ---------------- |
| Grettle       | Cave Rat      | Swift, Commanding    | Rail Hub         |
| Old Fuse      | Powder Man    | Volatile, Shielded   | Powder Store     |
| The Weaver    | Shard Crawler | Splitting, Swift     | Spike Gallery    |
| Brakeman Till | Driller       | Enraged, Vampiric    | Cart Crossing    |
| Hollow Anna   | Dowser        | Defiling, Shielded   | Fallen Hall      |
| Warden Krail  | Timber Guard  | Vampiric, Commanding | Drowned Quarters |
| Ashwing       | Gloom Bat     | Volatile, Swift      | Deep Shaft       |
| Jost          | Cursed Miner  | Enraged, Splitting   | Crystal Vein     |

**The ten places** (all in `src/content/mine`):

| Depth | Place            | Kind         | What is there                                                                                                                                                                                        |
| ----: | ---------------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|     1 | Old Adit         | Caves        | The collapsed entrance, warm lamps, first fire                                                                                                                                                       |
|     2 | Rail Hub         | Rescue       | Three miners are still alive: under stones, on the last beam of a scaffold, behind a wall of loose rock                                                                                              |
|     3 | Powder Store     | Caves        | Kegs everywhere. The lowest caves stand under water: wade or swim through them. **Seal**                                                                                                             |
|     4 | Spike Gallery    | Traps        | The old security system. Four of six kinds of trap halls and a lane with rolling stones. Every hall has a box that stops its traps                                                                   |
|     5 | Cart Crossing    | Ride         | A cart without brakes, twice: change the track, jump over gaps, duck under beams, hit the signal in front of a closed gate, choose a branch. The second time a boulder comes after the hero          |
|     6 | Fallen Hall      | Waves        | One huge hall. A horn hangs in its middle                                                                                                                                                            |
|     7 | Drowned Quarters | Water        | Two flooded halls: turn the valve on the island and wait for the water to run off, or dive through a side tunnel to a second lever. One tunnel can only be dived through, and one hall has a current |
|     8 | Deep Shaft       | Jump and run | A shaft without a floor: stones, lifts, loose slabs, a turning wheel                                                                                                                                 |
|     9 | Crystal Vein     | Caves        | The curse grows openly. The first green things: roots in the walls, moss, ferns between the rails. The door to the Foreman                                                                           |
|    10 | Foreman's Hall   | Boss         | Four wooden pillars, two pairs of rails, one man, and leaves on everything that he has not swept                                                                                                     |

**Before the mine: Ashfold** (`src/content/village`). A small village at night with three people: Odo, the tenth miner, who turned back; Karin, mother of Mats; and Lene, whose father promised to come up on Sunday. The boards in front of the mine take three blows or one heavy and one light blow. They say something else to a player who has been here before, and again after a victory.

**Boss: The Cursed Foreman.** 4250 health, which level 10 turns into about 15,500. Arena: the hall behind the Foreman's Gate with rails and four wooden pillars. He stands with his back to the door and still works. All numbers are in `src/content/foreman.ts`.

He never stands still for long. He runs after the hero, leaps at whoever keeps away or drinks, pushes away whoever stands too close, jumps back when he has lost much health, and joins blows to strings that differ from fight to fight. The openings are at the end of a string, after a leap, after a whirl and whenever he is dazed.

1. _Shift start (100 to 70 %)._ Strings of two or three hammer blows, the leap with its shock ring, the broken ground, two bundles of dynamite.
2. _Overtime (70 to 38 %)._ Rings his bell: mine carts cross the arena on marked rails, and every second bell also calls the dead of his shift. A cart that hits him dazes him for 2.8 seconds. New: the whirl. The ground breaks in three lines, then in the two gaps between them.
3. _Cave-in (38 to 0 %)._ Charges across the arena up to three times in a row. If he hits a pillar he is dazed for 3.6 seconds, and part of the ceiling falls. Four pillars mean four chances. A bare wall stops him only for a moment.

| Attack        | Warning | Sign on the ground             | Answer                                                     |
| ------------- | ------: | ------------------------------ | ---------------------------------------------------------- |
| Hammer, right |  0.64 s | half circle                    | Dash through or step back                                  |
| Hammer, left  |  0.48 s | half circle                    | The same, right after the first                            |
| Hammer, slam  |  1.15 s | wedge, with a pause before     | Wait. The string is often over now                         |
| Haft          |  0.42 s | short wedge                    | Pushes away, hurts little. Do not stand on his feet        |
| Leap          |  0.78 s | circle where he lands          | Leave the circle, then dash through the ring that runs out |
| Whirl         |  0.85 s | circle around him              | Run away, he is slower. Afterwards he is dizzy             |
| Dynamite      |   0.7 s | circles where it lands         | Leave them, or knock a bundle back at him                  |
| Broken ground |  0.95 s | one lane, later a fan          | Step between the lanes, then back: the gaps break next     |
| Stomp         |   0.6 s | circle around him              | Do not stay behind him                                     |
| Jump back     |  0.36 s | none                           | Follow him. It does not hurt, but a leap comes next        |
| Bell          |   0.8 s | glowing rails                  | Leave the rails, let him stand on them                     |
| Charge        |  1.35 s | wide lane, 0.8 s when he turns | Stand in front of a pillar, then dash aside                |
| Roar          |   0.8 s | ring                           | Pushes away without damage                                 |

The ring of the leap stops at pillars. While he is dazed he takes 35 % more damage. Blows alone throw him off balance once every twelve seconds at most. Reward: the Foreman's Maul, two more pieces, 220 gold and the First Grave Seal, which opens the gate behind him. After a death the fight starts again from the beginning.

Teaches: delayed attacks, positioning, using the environment. Key: First Grave Seal.

## Layer 2: Enchanted Jungle

An underground jungle. Glowing mushrooms, giant leaves, spores, water light. In the game since 0.8.

**What is new here:** things that hold, things that poison, and things that are not what they look like. All numbers are in `src/content/wild.ts`.

- **Poison.** It takes the green part of the health bar in 6.5 seconds, never more than 40 % at once, and it never kills by itself. Clear water, a dewcup or a potion washes it out.
- **Roots and vines.** They hold the feet for up to 3.2 seconds. Every swing cuts them, and so does the dash key. Nothing can catch the hero again for 2.4 seconds.
- **The mire.** Green water that poisons and slows. A dash carries over a narrow part.
- **Ponds.** Clear water that glows from below. Whoever stands in it loses the poison.
- **Hiding.** Some bushes are thornlings, and a Blade Mantis is nearly invisible until it strikes. Leaves rustle under its feet. The first blow against somebody who still hides counts twice.

| Enemy          | Role     | Health | Damage | Cost | From | Behaviour                                                                                    |
| -------------- | -------- | -----: | -----: | ---: | ---: | -------------------------------------------------------------------------------------------- |
| Thornling      | swarm    |     13 |      8 |    1 |    1 | Sits there as a bush. Leaps when somebody comes near, and whole groups wake up together.     |
| Rootwalker     | melee    |     46 |     12 |  2.2 |    1 | Whips its arms in a wide arc four metres away, stamps when somebody is close, sends roots.   |
| Spitting Bloom | ranged   |     34 |     12 |  2.4 |    2 | Stands in one place and lobs three clumps of poison that leave puddles. Digs itself closer.  |
| Blade Mantis   | assassin |     31 |   14.5 |  2.8 |    3 | Nearly invisible. Shows itself for one long cut with both blades and is gone again.          |
| Horned Beetle  | defender |    100 |   17.5 |  5.6 |    6 | Hard from the front. Charges twelve metres, and falls on its back when it hits a wall.       |
| Spore Mother   | support  |     48 |      9 |  3.8 |    6 | Heals wounded friends with a ring of good spores and throws seeds that turn into thornlings. |

**How to beat them:**

| Enemy          | Warning                                      | Answer                                                                                   |
| -------------- | -------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Thornling      | a bush that breathes, short red lane         | Strike the bush first. That blow counts twice, and it usually is the only one needed.    |
| Rootwalker     | creaking wood, a red ring with a safe middle | Go close to it when it whips, away from it when it stamps.                               |
| Spitting Bloom | gulping, red circles where the clumps land   | Walk on, then go in. Up close it bursts, so watch for the circle around it.              |
| Blade Mantis   | rustling leaves, a flash, a red lane         | Listen. Dash sideways or through it, then strike: a blow keeps it visible for 2 seconds. |
| Horned Beetle  | stamping, a long red lane up to the wall     | Stand in front of a wall and step aside. On its back it takes 1.4 times the damage.      |
| Spore Mother   | hum, purple threads around her               | Lure her patient out of the ring. Step on the seeds before they hatch after 3.4 seconds. |

**Traps:** vines that close around a foot (they can be cut before), snapping plants (they wait half open, gape for 0.78 seconds, then their two shells shut and the teeth of one fit between those of the other), puffball mushrooms full of poison, and dewcups, which are good: a blow opens them, and they wash out the poison and heal 7 %. Snapping plants bite enemies three times as hard, and poison hurts everybody who is not a plant.

**The ten places** (all in `src/content/jungle`):

| Depth | Place               | Kind         | What is there                                                                                                                |
| ----: | ------------------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------- |
|     1 | The Green Gate      | Caves        | The last beams and rails of the mine, overgrown. Two ponds, loose stones                                                     |
|     2 | Fern Hollow         | Altar        | Three gifts out of seed, blossom, dew and flower, each of them guarded. The altar at the end wants all of them               |
|     3 | The Mirror Ponds    | Riddles      | Overgrown ruins: stones to push, runes in the right order, tiles of light, levers, plates, and a pool that has to be drained |
|     4 | The Hollow Tree     | Caves        | The stump of one tree with a village in it. Trader, lever gate, a hidden room                                                |
|     5 | The Mushroom Halls  | Jump and run | Mushrooms that throw the hero across the holes, and stones that crumble                                                      |
|     6 | The Snare Garden    | Traps        | Darts, a floor of which only some tiles hold, lids over holes, spikes and plates                                             |
|     7 | The Hanging Gardens | Caves        | Everything grows downwards. Somebody behind the loose stones                                                                 |
|     8 | The Green Mire      | Ride         | A raft on a wild river, twice: lean aside, jump over rapids, duck under branches, choose an arm                              |
|     9 | The Court of Thorns | Waves        | The court still sits here. Hoarfrost lies on the hedges, and the first leaves are frozen                                     |
|    10 | The Heartwood       | Boss         | A round clearing, and in its middle a tree that has never seen the sun. It snows                                             |

**Champions:**

| Champion        | Is a           | Powers               | Place               |
| --------------- | -------------- | -------------------- | ------------------- |
| Old Bristle     | Thornling      | Commanding, Swift    | Fern Hollow         |
| Mossback        | Rootwalker     | Shielded, Enraged    | The Mirror Ponds    |
| Lady Nettle     | Spitting Bloom | Defiling, Commanding | The Hollow Tree     |
| The Quiet One   | Blade Mantis   | Swift, Shielded      | The Mushroom Halls  |
| Ramhorn         | Horned Beetle  | Volatile, Commanding | The Snare Garden    |
| Granny Morel    | Spore Mother   | Commanding, Defiling | The Hanging Gardens |
| Sickle          | Blade Mantis   | Enraged, Splitting   | The Green Mire      |
| The Hollow King | Rootwalker     | Vampiric, Commanding | The Court of Thorns |

**Boss: The Ancient Root.** 3100 health, which level 10 turns into about 24,200. It stands in the middle of a round clearing and never moves, but its roots reach every corner. All numbers are in `src/content/ancientRoot.ts`.

1. _Awakening (100 to 68 %)._ Roots as thick as barrels fall on the hero, alone or two in a row. The last one of a string stays on the ground for 2.7 seconds, and that is the moment to hit: its bark takes 62 % of the damage, the end of a fallen root 150 %. Spears run away from the trunk, three rings strike one after the other, one arm wipes around the whole clearing.
2. _Growth (68 to 34 %)._ The heart closes. Walls of roots cut the clearing into three parts, and in each of them a node feeds the heart. Walls can be cut down. When all three nodes are gone, the heart lies open for 5.4 seconds.
3. _Bloom (34 to 0 %)._ It opens a huge blossom. Petals fly in spirals, seeds fall that turn into thornlings, and poison rises from the edges until only the middle is dry.

| Attack |       Warning | Sign on the ground              | Answer                                                          |
| ------ | ------------: | ------------------------------- | --------------------------------------------------------------- |
| Fall   |        0.95 s | circle that follows             | Keep walking, leave the circle when it stops. Then hit the root |
| Second |        0.72 s | circle that follows             | The same, a little faster                                       |
| Spears | 0.55 + 0.72 s | three to five lanes             | Stand between two of them                                       |
| Rings  | 0.55 + 0.85 s | rings, from the inside outwards | Step into the ring that has just struck                         |
| Sweep  |        1.15 s | an arm that lies down           | Dash through it. In the last phase it comes back                |
| Grip   |         0.9 s | circle under the feet           | Step aside. Whoever is held cuts the roots before the next blow |
| Walls  |  0.7 + 1.15 s | lanes from the trunk to the rim | Choose a side. Three light blows or one heavy cut a wall down   |
| Clumps |        0.75 s | circles                         | Do not wait: they come while the heart is closed                |
| Petals |        0.85 s | the blossom turns               | Walk with the spiral, or strike the petals with the blade       |
| Seeds  |         0.8 s | yellow circles                  | Step on them                                                    |
| Poison |   0.8 + 2.6 s | green edge that comes closer    | To the trunk. It goes back after 6.5 seconds                    |

Reward: Heart and Root, two more pieces, 420 gold and the Second Grave Seal.

Teaches: area control, choosing between adds and boss. Key: Second Grave Seal.

## Layer 3: Frost Caverns

Blue ice, soft light from below, breath in the air, frozen miners inside the walls. In the game since 0.6.

**What is new here:** ice under the feet, cold in the bones, and cover. All numbers are in `src/content/frost.ts`.

- **Ice.** Everybody slides, those who live here less than strangers. Whoever is hit on ice flies far and is hurt by the rock at the end of the way.
- **Cold.** Blows with frost make the hero slower and slower. The edge of the screen freezes over. At the end the hero stands still in a block of ice, and pressing any key breaks it. Fires and potions drive the cold out.
- **Cover.** Icicles, the Warden's beam and her storm stop at pillars and rocks.

| Enemy        | Role        | Health | Damage | Cost | From | Behaviour                                                                                |
| ------------ | ----------- | -----: | -----: | ---: | ---: | ---------------------------------------------------------------------------------------- |
| Frostling    | swarm melee |     14 |      6 |    1 |    1 | Slides across the ice into the player.                                                   |
| Frozen Miner | melee       |     40 |     12 |    2 |    1 | Two blows with an icy pickaxe. Bursts into ice a moment after his death.                 |
| Frost Spider | assassin    |     24 |     10 |    2 |    2 | Shoots a web that holds the legs, then jumps.                                            |
| Ice Hunter   | ranged      |     28 |     14 |  2.5 |    3 | Aims a long icicle along a visible line. Steps aside after each shot.                    |
| Ice Golem    | defender    |     95 |     18 |  4.5 |    7 | Two plates of ice. Without them it is faster, but every blow hurts. Splits the ground.   |
| Frost Wraith | support     |     34 |      8 |  3.5 |    5 | Puts ice around a friend that nothing gets through. Breathes out when somebody is close. |

**How to beat them:**

| Enemy        | Warning                                   | Answer                                                                                     |
| ------------ | ----------------------------------------- | ------------------------------------------------------------------------------------------ |
| Frostling    | chirp, short red lane                     | Step sideways. On ice it needs a long way to stop.                                         |
| Frozen Miner | groan, red cone. After death a red circle | Kill him and leave, or let his ice hit his friends.                                        |
| Frost Spider | hiss, red circle where web or body lands  | Leave the circle of the web, then dash away from the jump.                                 |
| Ice Hunter   | tense string, thin red line               | Stand behind a pillar, or dash as soon as the line stops moving.                           |
| Ice Golem    | grinding ice, red cone and lanes          | Heavy blows and the end of a combo break the plates, fire melts them. Then it is helpless. |
| Frost Wraith | singing glass, blue thread to its friend  | Hit the wraith itself: the ice breaks. Or one heavy blow at the ice.                       |

**Traps:** frost vents (hiss, then a jet of cold along the ground that pushes everybody) and ice spears (out of the ground, and out of walls as soon as somebody walks past). With the slippery ice these are the three dangers of the layer, and all of them work against enemies as well.

**The ten places** (all in `src/content/caverns`):

| Depth | Place             | Kind         | What is there                                                                                                                            |
| ----: | ----------------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
|     1 | The Landing       | Caves        | Ice over the last ferns. First ice, a crack in the wall                                                                                  |
|     2 | Icicle Gallery    | Traps        | A glacier full of teeth: spears, falling ice, a bridge with blades, rolling blocks                                                       |
|     3 | Mirror Lake       | Riddles      | Blocks slide on the lake until something stops them. In between levers, plates and fires                                                 |
|     4 | Lost Expedition   | Rescue       | Three of Lund's people stand in the ice. All fires around them have to burn at the same time                                             |
|     5 | Glass Tunnels     | Caves        | Caves in a glacier with walls that shine through, full of frostlings                                                                     |
|     6 | The White Web     | Waves        | The web hangs over one single hall                                                                                                       |
|     7 | The Frozen Shift  | Storm        | A blizzard. Only the light of a fire keeps the cold away, so the way leads from fire to fire. It stops for good when all of a field burn |
|     8 | Breathing Hall    | Jump and run | Wind comes and goes and carries away whoever is in the air                                                                               |
|     9 | Blue Quarry       | Ride         | A sled through a glacier, twice, the second time with an avalanche of ice behind it. The ice gets thinner, the rock below is warm        |
|    10 | The Warden's Lake | Boss         | Six pillars of ice in a round lake, one woman, and ash in the snow                                                                       |

**Champions:**

| Champion         | Is a         | Powers               | Place            |
| ---------------- | ------------ | -------------------- | ---------------- |
| Whitetooth       | Frostling    | Swift, Commanding    | Icicle Gallery   |
| One-Eyed Halvar  | Ice Hunter   | Shielded, Swift      | Lost Expedition  |
| The Gnawer       | Frostling    | Splitting, Volatile  | Glass Tunnels    |
| The Silk Mother  | Frost Spider | Commanding, Swift    | The White Web    |
| Brannok          | Frozen Miner | Enraged, Splitting   | The Frozen Shift |
| Surveyor Lund    | Ice Hunter   | Volatile, Commanding | The Frozen Shift |
| The Pale Sister  | Frost Wraith | Defiling, Shielded   | Breathing Hall   |
| The Old Colossus | Ice Golem    | Vampiric, Commanding | Blue Quarry      |

**Boss: The Frost Warden.** 3300 health, which level 10 turns into about 58,100. A tall woman in frozen armour with a spear and a shield of ice. She kept the second seal for so long that she forgot what for. All numbers are in `src/content/warden.ts`.

1. _Duty (100 to 68 %)._ Strings of two or three thrusts and sweeps from behind her shield, always with the long lunge at the end. Then the spear is stuck, and the shield is far away. Hammering against the shield gets it back into the face. A heavy blow opens it.
2. _Blizzard (68 to 34 %)._ The wind sweeps the snow off the lake: only ice is left. A beam of cold turns over the whole lake, and a storm pushes everybody. Behind a pillar both cannot reach the hero, but the beam wears pillars out.
3. _Shattered (34 to 0 %)._ The shield bursts. She leaps, dances over the ice with the spear, runs from shore to shore up to three times, and takes 20 % more damage.

| Attack | Warning | Sign on the ground    | Answer                                                      |
| ------ | ------: | --------------------- | ----------------------------------------------------------- |
| Thrust |  0.52 s | narrow wedge          | One step to the side. The second one comes 0.4 s later      |
| Sweep  |  0.58 s | wide half circle      | Dash through her or step back                               |
| Lunge  |  0.98 s | long wedge            | Step aside, then hit her: this is the opening               |
| Bash   |   0.4 s | short half circle     | Do not beat against the shield three times in a row         |
| Run    |  0.95 s | lane over the lake    | Stand in front of a pillar, then dash aside. She hits it    |
| Spikes |   0.7 s | circles that follow   | Keep moving in one direction                                |
| Hail   |  0.62 s | fan of thin lines     | Between two lines, behind a pillar, or strike the splinters |
| Beam   |  1.35 s | long lane that turns  | Behind a pillar, or run with it close to her                |
| Storm  |  0.75 s | streaks of snow       | Behind a pillar, or walk against it                         |
| Leap   |  0.72 s | circle and five lines | Leave the circle, then stand between the cracks             |
| Dance  |  0.72 s | circle around her     | Run. She is dizzy afterwards                                |
| Skate  |  0.35 s | none                  | It does not hurt. Look where she stops                      |

A pillar that she runs into breaks, costs her 3 % of her health and dazes her for 2.6 seconds. Reward: Warden's Vigil, two more pieces, 260 gold and the Third Grave Seal.

Teaches: guard breaking, cover, movement on ice. Key: Third Grave Seal.

## Layer 4: Lava Chambers

Black basalt, glowing cracks, heat shimmer, ash in the air. In the game since 0.7.

**What is new here:** ground that kills, ground that is safe, and both of them change. All numbers are in `src/content/fire.ts`.

- **Lava.** It burns and slows. A dash carries over a stream. Thin dark crust at the edge still holds. Enemies who are thrown in take a lot of damage and climb out, those who are made of fire just wade through.
- **Burning ground.** Golems, geysers and salamanders leave it behind for two to three seconds. It never burns at once: it has to grow first.
- **Burning clothes.** Fire keeps burning on the hero for 2.2 seconds. The wind of a dash puts it out.
- **Slabs.** Basalt that floats on the lava. It carries for a second, sinks and comes up again.

| Enemy         | Role     | Health | Damage | Cost | From | Behaviour                                                                                 |
| ------------- | -------- | -----: | -----: | ---: | ---: | ----------------------------------------------------------------------------------------- |
| Magma Tick    | swarm    |     11 |     14 |  1.2 |    1 | Runs at the hero, swells and bursts. A dead one is a bomb that flies where it was hit.    |
| Salamander    | melee    |     40 |   10.6 |  2.3 |    1 | Darts in a line and leaves a burning trail. Strikes with its tail all around it.          |
| Fire Demon    | ranged   |     30 |     14 |  2.5 |    2 | Three fireballs in a fan. Cornered, it is gone in smoke and stands somewhere else.        |
| Ash Hound     | assassin |     26 |     12 |  2.4 |    3 | Hunts in pairs. They go to opposite sides, and when one leaps, the other does too.        |
| Lava Golem    | defender |     97 |   17.5 |  7.5 |    6 | Hard crust in front, open core in its back. Its fists leave pools, and it throws lava.    |
| Cinder Priest | support  |     36 |      9 |  3.5 |    6 | Sets the weapon of a friend on fire, and calls somebody back who has fallen not long ago. |

**How to beat them:**

| Enemy         | Warning                                      | Answer                                                                                |
| ------------- | -------------------------------------------- | ------------------------------------------------------------------------------------- |
| Magma Tick    | hiss that rises, red circle                  | Hit it towards its friends. It hurts them more than it hurts you.                     |
| Salamander    | crackling, red lane or red circle            | Step aside, away from the trail. The tail comes when somebody stands behind it.       |
| Fire Demon    | deep breath, three red lanes                 | Between two lanes, or strike the balls with the blade. Do not chase it into the pack. |
| Ash Hound     | growl from two sides, red lane               | Dash through one of them. Both land where you were.                                   |
| Lava Golem    | rumble, red cone, or a circle where it lands | Walk around it. From behind every blow counts 1.7 times, from the front about half.   |
| Cinder Priest | chant, orange ring, or a purple one          | Always first. Raising the dead takes 2.3 seconds, and any stagger ends it.            |

**Traps:** flames out of walls in a rhythm that runs like a wave (a good second of fire, then almost three seconds of peace), geysers (the ground swells for 1.2 seconds, then a column of lava), floating slabs, and lava itself. All of them work against enemies that are not made of fire.

**The ten places** (all in `src/content/chambers`):

| Depth | Place               | Kind         | What is there                                                                             |
| ----: | ------------------- | ------------ | ----------------------------------------------------------------------------------------- |
|     1 | The Scorched Stair  | Caves        | The last ice melts. First stream of lava, a crack in the wall                             |
|     2 | The Basalt Organ    | Riddles      | An organ of stone plays a melody, and somebody has to play it back                        |
|     3 | River of Embers     | Jump and run | Islands, loose slabs, lifts and geysers over a lake of lava                               |
|     4 | The Old Foundry     | Machines     | Belts that carry the hero away, presses at their ends. Three machines have to stand still |
|     5 | The Smoking Mouths  | Caves        | Geysers everywhere                                                                        |
|     6 | Ash Fields          | Waves        | Everything is grey and soft, and hounds hunt in it                                        |
|     7 | Cinder Chapel       | Altar        | Coal, candle and heart for the altar, and bowls of fire that burn only for a short time   |
|     8 | The Broken Causeway | Flight       | The lava rises behind the hero. Run, jump, do not look back. Twice                        |
|     9 | The Slag Works      | Caves        | The rock gets paler, the first bricks and graves show. **Seal**, the door to the Colossus |
|    10 | The Burning Lake    | Boss         | A platform of stone, and all around it something that is not only a lake                  |

**Champions:**

| Champion           | Is a          | Powers               | Place               |
| ------------------ | ------------- | -------------------- | ------------------- |
| Emberjaw           | Salamander    | Swift, Commanding    | The Basalt Organ    |
| Twotail            | Salamander    | Enraged, Splitting   | River of Embers     |
| Abel of the Embers | Fire Demon    | Shielded, Swift      | The Old Foundry     |
| Grey Vesna         | Ash Hound     | Commanding, Swift    | The Smoking Mouths  |
| Cinder             | Ash Hound     | Enraged, Splitting   | Ash Fields          |
| Mother Ash         | Cinder Priest | Defiling, Shielded   | Cinder Chapel       |
| Kilnheart          | Lava Golem    | Volatile, Commanding | The Broken Causeway |
| Slagfist           | Lava Golem    | Vampiric, Shielded   | The Slag Works      |

**Boss: The Flame Colossus.** 2650 health, which level 10 turns into about 58,700. It fills the lake behind the platform, and only its hands can be reached. All numbers are in `src/content/colossus.ts`.

1. _Rising (100 to 70 %)._ Slams and sweeps in strings of up to two, rain of lava, fans of fire. A hand that ends a string stays stuck in the rock for more than two seconds, and that is when it can be hit. When the hands have taken enough, the whole giant falls onto the platform for about four seconds.
2. _Tide (70 to 36 %)._ The lake rises over parts of the platform, always in a pattern that glows first for 2.2 seconds. Walls of fire run over it with two holes in them. The hands clap.
3. _Meltdown (36 to 0 %)._ It climbs up and burns everything around it. Then it lies there empty, with three open cores. A heavy blow puts one out, which costs it 7 % of its health. One core each time it lies there. The third one ends the fight.

| Attack      | Warning | Sign on the ground            | Answer                                                          |
| ----------- | ------: | ----------------------------- | --------------------------------------------------------------- |
| Slam        |     1 s | circle that follows           | Keep walking, leave the circle when it stops. Then hit the hand |
| Second slam |  0.74 s | circle that follows           | The same, a little faster                                       |
| Sweep       |     1 s | band over the whole platform  | Dash through the hand, or stand in front of or behind the band  |
| Clap        |  1.15 s | two lanes that meet           | Away from the middle. A ring of fire follows                    |
| Rain        |   0.7 s | circles                       | Walk in one direction                                           |
| Spit        |   0.8 s | a deep breath, then balls     | Between two balls, or strike them                               |
| Wall        |  1.05 s | burning line with two holes   | Through a hole, or dash through the flames                      |
| Tide        |     3 s | glowing parts of the platform | To the dark parts                                               |
| Nova        |   1.9 s | circle around the Colossus    | Run south. Then come back and use the heavy attack              |

**The bridge** at the entrance is too far away for the hands. Whoever stays there for more than a second gets lava thrown at them, a piece every 0.7 seconds and from both sides in turn. Every second piece flies to where the hero is going. Circles show where they land **[feedback after 0.11]**. In every hall of a boss something hits every place: `tests/unit/bossHalls.test.ts` stands still in all corners.

Reward: Colossus' Fists, two more pieces, 320 gold and the Fourth Grave Seal.

Teaches: patience, reading safe zones, target priority. Key: Fourth Grave Seal.

## Layer 5: The Forgotten Tombs

The ancient tomb the miners broke into. Bone-white halls, black ghost light, candles, and the miners' tools floating mid-swing. Numbers are in `src/content/tomb.ts`, `tombEnemies.ts` and `unquietOne.ts`.

**What is different here:**

- **Darkness.** Clouds of it wander through the halls. In them everybody sees only as far as the lantern reaches. Marks on the ground, eyes and the hero stay visible.
- **Candles.** A blow lights one for 16 seconds. Darkness keeps 4.6 metres away from it, and everybody who belongs to the tomb takes 1.25 times the damage in its light.
- **Dread.** Some blows leave a shadow on the hero for 6 seconds: the next heavy blow hurts 30 % more. Candlelight takes it away.
- **The void.** Nobody walks over an edge, but blows and dashes can carry them over. The hero wakes on firm ground with 18 % less health, never dead. Ordinary enemies are gone, those with a name climb out again.
- **The corrupted.** From the House of Echoes on, enemies from the four other layers join in black and violet, 10 % faster. When they fall, a wisp leaves them that follows the hero for four seconds.

| Enemy            | Role     | Health | Damage | Cost | From | Behaviour                                                                                    |
| ---------------- | -------- | -----: | -----: | ---: | ---: | -------------------------------------------------------------------------------------------- |
| Grave Hand       | swarm    |     14 |      8 |    1 |    1 | A stone hand. Lies there like a broken statue, leaps, and holds the feet.                    |
| Possessed Delver | melee    |     46 |   12.5 |  2.2 |    1 | One of the missing. Has learned the three-hit combo, and steps aside when a heavy blow comes |
| Shade            | assassin |     28 |   14.5 |  2.9 |    2 | Sinks into the floor, runs as a shadow and gets up behind the hero.                          |
| Shard Caster     | ranged   |     34 |   12.5 |  2.9 |    3 | Four crystals circle around it and fly one after another. Then it has none for a while.      |
| Tomb Guardian    | defender |    112 |   17.5 |  5.5 |    6 | Turns light blows from the front against whoever struck.                                     |
| Grave Singer     | support  |     45 |      9 |    4 |    6 | Ties two others together. Each takes a share of what the other suffers, and little of it.    |

**How to beat them:**

| Enemy            | Warning                                      | Answer                                                                                       |
| ---------------- | -------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Grave Hand       | twitching fingers, short red circle          | Strike it while it lies there. Whoever is held strikes it or presses dash to get free        |
| Possessed Delver | the hero's own movements, last blow 0.72 s   | Wait for the third blow. Light blows first, the heavy one when it cannot step aside any more |
| Shade            | a shadow on the floor, a red half circle     | Keep moving and turn around. In candlelight it lies open for 1.7 seconds                     |
| Shard Caster     | crystals line up, four thin lanes            | Count to four, then go in. Up close a ring of splinters bursts out                           |
| Tomb Guardian    | a raised shield that shines, long lanes      | Heavy blows, or blows from behind. Never light ones from the front                           |
| Grave Singer     | a thread of violet light between two enemies | Beat her first. Her wail pushes away whoever stands too close                                |

**Traps:** cracks that tear open under the feet (0.8 seconds of warning), gravity wells that pull everybody in for 2.3 seconds and then burst, and the wandering darkness. All of them hurt enemies much more than the hero.

**The ten places** (all in `src/content/origin`):

| Depth | Place               | Kind         | What is there                                                                                    |
| ----: | ------------------- | ------------ | ------------------------------------------------------------------------------------------------ |
|     1 | The Broken Door     | Caves        | In front of the wall is the miners' tunnel with ash on the floor, behind it something much older |
|     2 | Hall of Names       | Riddles      | The names have to be touched in the order that a slab shows                                      |
|     3 | The First Watch     | Traps        | Five of six trap halls. The guards never sleep                                                   |
|     4 | The Candle Gallery  | Darkness     | Three halls without light. Candles bring them back, and the dark bites whoever stays in it       |
|     5 | The Hanging Shift   | Jump and run | Platforms on chains over nothing, a wheel, a bridge with blades                                  |
|     6 | The Ossuary         | Waves        | They have been waiting for somebody who gives the sign                                           |
|     7 | House of Echoes     | Echoes       | 3.6 seconds later somebody repeats every step of the hero. Plates and gates need both of them    |
|     8 | The Bottomless Nave | Ride         | A boat on a river of souls, twice                                                                |
|     9 | The Nine Graves     | Caves        | All nine were dug before anybody was dead. **Seal**, last door                                   |
|    10 | The Last Acre       | Boss         | Last fire, trader, a square hall that is one large graveyard, and somebody still digs            |

**Champions:**

| Champion        | Is a             | Place               |
| --------------- | ---------------- | ------------------- |
| The Left Hand   | Grave Hand       | Hall of Names       |
| Gunnar          | Possessed Delver | The First Watch     |
| The Hushed      | Shade            | The Candle Gallery  |
| The Lapidary    | Shard Caster     | The Hanging Shift   |
| The Doorkeeper  | Tomb Guardian    | The Ossuary         |
| The First Voice | Grave Singer     | House of Echoes     |
| Nobody          | Shade            | The Bottomless Nave |
| The Sexton      | Tomb Guardian    | The Nine Graves     |

**Boss: The Gravedigger.** 7000 health, which level 10 turns into about 262,000. A giant in a coat of burial cloth with a spade and a lantern. He has a grave for everybody, and the hero's is open already. Arena: the Last Acre, a square hall with candles along its walls. All numbers are in `src/content/gravedigger.ts`.

**What the fight is about:** every grave that he digs stays open for 34 seconds, up to four at a time. They are holes for the hero, and the only thing that stops him. Whoever stands behind a grave when he leaps or ploughs through the hall lets him fall into his own work, where he lies dazed for 3.4 seconds.

1. _Work (100 to 67 %)._ Strings with the spade. The third blow gets stuck in the floor. Now and then the ground gives way under the hero.
2. _Company (67 to 35 %)._ He knocks on the floor three times, and whoever lies in an open grave gets up. Rows of gravestones grow out of the ground, and he ploughs from wall to wall.
3. _Last light (35 to 0 %)._ He puts out all candles. His lantern is the only light, and the shadow bites whoever is too far away from it. He leaps twice in a row, spins with the spade, and covers his lantern for a moment.

| Attack         | Warning | Sign on the ground         | Answer                                                       |
| -------------- | ------: | -------------------------- | ------------------------------------------------------------ |
| Spade, right   |   0.6 s | wide half circle           | Dash through or step back                                    |
| Spade, left    |  0.44 s | wide half circle           | The same, right after the first                              |
| Spade, edge    |  1.05 s | narrow wedge               | Step aside. The spade is stuck for 1.35 seconds              |
| Flat of it     |  0.42 s | short half circle          | Pushes away, often towards a grave. Do not stand on his feet |
| Whirl          |   0.8 s | circle around him          | Run away. Afterwards he is dizzy                             |
| Leap           |   0.8 s | circle where he lands      | Stand behind a grave: he lands in it                         |
| Plough         |  0.95 s | lane through the hall      | The same. Otherwise step out of the lane                     |
| Digging        |  0.62 s | a rectangle under the hero | Leave it. What opens there stays open                        |
| Rows of stones |  0.85 s | lanes                      | Stand between them                                           |
| Three knocks   |     1 s | light in the graves        | Strike the first who climbs out, or be somewhere else        |
| No light       |   0.6 s | it gets dark               | Listen, and dash when his steps stop                         |

Whoever falls into a grave loses some health and climbs out again. Reward: The Last Word, two more pieces, 420 gold and the Fifth Grave Seal.

Teaches: watching the ground, and using the enemy's own work against him.

## The last layer: Origin of the Curse

One level so far: the burial chamber below the graves. Trader and fire at the beginning, one keepsake, the straw doll. Milestone 9.7 builds the way there.

**Boss: The Unquiet One.** Arena: the burial chamber, with an open tomb in the middle, eight candles around it and empty places for the seals.

1. _Borrowed body (100 to 64 %)._ The spirit wears the body of the lamplighter. Human-sized and fast: three quick cuts, a heavy blow, a dash through the hero that tears the floor open, and splinters. It steps aside when a heavy blow comes.
2. _Borrowed servants (64 to 33 %)._ It leaves the body and floats out of reach. It calls echoes of the bosses above, each for one blow: the Foreman's hammer, the lance of the Frost Warden, the fist of the Colossus and the root. Whoever strikes the echoes while they stand there hurts the spirit. After three of them it falls down and lies open.
3. _The dark (33 % to the ritual)._ It puts out the light. In the dark steel hardly touches it, in the light of a candle it takes everything. It sinks into the floor, claws, reaps in a circle, and puts candles out again.
4. _Put to rest._ It does not die. Five signs glow in the floor, one for each seal that the hero has brought. The hero stands on each of them until the seal lies, while the spirit sends its last attacks. A hit undoes the sign in progress, never a finished seal. Every seal gives the title melody one of its voices back.

| Attack       |      Warning | Sign on the ground            | Answer                                                         |
| ------------ | -----------: | ----------------------------- | -------------------------------------------------------------- |
| Three cuts   |       0.46 s | red fan                       | Back off or dash through. After the third it stands for 0.75 s |
| Heavy blow   |       0.92 s | narrow red fan                | Step to the side, then strike: 1.15 s are free                 |
| Dash through |       0.72 s | lane right through the hero   | Out of the lane, and away from the crack it leaves             |
| Splinters    |       0.62 s | thin lanes                    | Stand between two of them                                      |
| Echo         | 0.7 + 0.85 s | the sign of that boss         | Leave it, turn around, strike the echo                         |
| Volley       |        0.7 s | thin lanes, one after another | Walk on in a circle                                            |
| Gravity well |        0.7 s | violet circle                 | Walk against it, dash out before it bursts                     |
| Claw         |       0.55 s | red fan, twice                | Back off, or dash through                                      |
| Reap         |       0.95 s | red circle around it          | Out of the circle. Then 1.35 s are free                        |
| Sink         | 0.5 + 0.76 s | a shadow on the floor         | Turn around, stand in the light                                |
| Wisps        |        0.7 s | violet lights                 | They get tired after four seconds, a blow puts them out        |
| Snuff        |       0.95 s | circle around a candle        | Leave it. Light the next one                                   |
| Tear         |        0.7 s | cracks                        | Stand between them                                             |

Reward: the ending. There is no equipment, because the story is over.

Teaches: nothing new. It tests everything the player has learned.

**The ending** (`src/content/village/finale.ts`, about 84 seconds, can be skipped): the purple light goes out from the tomb upwards, nine souls get up and walk home through the mine. In Ashfold the lamplighter stands in front of Lene, Mats in front of Karin, the others at their graves. When the sun rises for the only time in this game, they go with it. Then somebody knocks from inside, three times and a rest, the stones give way, and the hero comes out. After the names and the numbers the player can go down again: the game goes on in the burial chamber.

---

## Elite modifiers

Elites are 25 % larger with 3.2 times health, 1.3 times damage, a name and a glow. One modifier in layers 1-2, two from layer 3. Champions always have two.

| Modifier      | Effect                                                                                                                                   |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Enraged       | Attacks faster below 50 % health                                                                                                         |
| Swift         | 35 % faster movement                                                                                                                     |
| Shielded      | Holds against all basic blows, breaks from one strong blow (a heavy attack or the last one of a combo), returns after 6 s without damage |
| Vampiric      | Heals from hits on the player                                                                                                            |
| Volatile      | Drops timed charges while moving                                                                                                         |
| Splitting     | Becomes two weaker copies on death                                                                                                       |
| Commander     | Nearby enemies deal more damage                                                                                                          |
| Cursed Ground | Leaves zones that slow the player                                                                                                        |

The name on screen tells the modifier: Enraged, Swift, Shielded, Vampiric, Volatile, Splitting, Commanding, Defiling. Each one also has its own glow, and every elite announces itself with a horn.

## Weapon classes

| Class        | Speed     | Reach      | Damage per hit | Signature                                                                                                                                                                                                  |
| ------------ | --------- | ---------- | -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shortsword   | fast      | short      | 6.8            | Four-hit combo. Heavy is a leap that ends behind a guard.                                                                                                                                                  |
| Longsword    | medium    | medium     | 8.5            | The standard GDD combo of three blows.                                                                                                                                                                     |
| Greatsword   | slow      | long       | 15.3           | Two-hit combo, wide arcs.                                                                                                                                                                                  |
| Twin Daggers | very fast | very short | 5.3            | Five-hit combo, +10 % crit. Heavy throws both, and they return.                                                                                                                                            |
| War Hammer   | slow      | short      | 19.5           | Two-hit combo. Finisher and heavy shake the ground in a circle.                                                                                                                                            |
| Spear        | medium    | very long  | 8.5            | Three narrow thrusts. Heavy sweeps in a full circle.                                                                                                                                                       |
| Twin Hammers | medium    | short      | 11.8           | Four blows, the last one with both. Heavy: two copies made of pale light circle around the hero for 1 to 5 seconds, a second more for each rarity. Both hammers stay in the hands, and the hero fights on. |

**What each class does besides damage [feedback after 0.11.5]** (`EDGE` in `content/weapons.ts`). Basic blows stop nobody but the smallest, so every weapon has another way through a crowd. It stands on every weapon in the bag. Bosses feel half of it.

| Class        | Name          | Effect                                                                                                                                         |
| ------------ | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Shortsword   | Hamstring     | Slows for 2.2 s: 32 % on foot, 18 % in every blow                                                                                              |
| Longsword    | Open wounds   | Up to three wounds bleed for 4 s, each 12 % of a normal hit per second                                                                         |
| Greatsword   | Reaper        | Whoever has less than 18 % of their life left after a blow falls at once. Elites below 9 %, bosses never                                       |
| Twin Daggers | Bloodthirst   | Every blow gives back 0.4 % of the hero's health, the last one of a combo 1.2 %. Others who are hit in the same moment count 40 %, a boss half |
| War Hammer   | Broken armour | Whoever was hit takes 16 % more damage from everything for 5 s                                                                                 |
| Spear        | The point     | Whoever is hit by the last 40 % of its length takes 35 % more                                                                                  |
| Twin Hammers | Numb arms     | Whoever was hit deals 20 % less damage for 4 s                                                                                                 |

## Armour and accessories

| Family  | Armour                        | Comes with                                  |
| ------- | ----------------------------- | ------------------------------------------- |
| Leather | 60 %                          | +1.5 % movement speed, +2 % critical chance |
| Chain   | 100 % (4, 7, 3, 5, 3 by slot) | +3 health                                   |
| Plate   | 200 %                         | the dash returns 3 % later                  |

The numbers count for each piece. Accessories: ring +8 % critical damage, amulet +10 health, charm +8 % gold found.

## Affixes

| Group   | Affix                                    | Range (depth 1 to 50) |
| ------- | ---------------------------------------- | --------------------- |
| Offence | Attack speed                             | +3 to +12 %           |
|         | Critical chance                          | +2 to +8 %            |
|         | Critical damage                          | +8 to +30 %           |
|         | Physical damage                          | +4 to +18 %           |
|         | Frost, fire, poison or shadow damage     | +4 to +15 %           |
|         | Heavy attack damage                      | +6 to +25 %           |
|         | Finisher damage                          | +6 to +25 %           |
|         | Damage to elites and bosses              | +4 to +15 %           |
| Defence | Maximum health                           | +5 to +60             |
|         | Armour                                   | +4 to +50             |
|         | Frost, fire, poison or shadow resistance | +5 to +25 %           |
|         | Damage reduction below 30 % health       | +5 to +15 %           |
| Utility | Movement speed                           | +2 to +8 %            |
|         | Dash cooldown                            | -3 to -12 %           |
|         | Potion strength                          | +5 to +20 %           |
|         | Gold found                               | +6 to +25 %           |
|         | XP gained                                | +3 to +10 %           |
|         | Health on critical hit                   | +1 to +5              |
|         | Health on kill                           | +1 to +6              |

A piece of level 1 has the lower number, one of level 50 the upper one, and the first levels bring the biggest steps. Rare, Epic and Legendary pieces roll 8, 18 and 25 % stronger bonuses. Resistance to frost appears from layer 2 on, to poison from layer 4 on. Two words of the name come from the bonuses: "Sharp Longsword of the Hare" has damage and movement speed.

## Unique items

Uniques are Legendary, with one fixed effect plus three random affixes. The eight of the mine are in the game since 0.4, the ten of the ice since 0.6, the eight of the fire since 0.7, the eight of the jungle since 0.8, the six of the tombs since 0.9 and the seventh since 0.10, all with their own models. **G** marks items from the GDD. **B** marks guaranteed-pool boss rewards.

| Layer | Item                       | Slot         | Effect                                                                                                        |
| ----: | -------------------------- | ------------ | ------------------------------------------------------------------------------------------------------------- |
|     1 | Boots of the Wind **G**    | boots        | +15 % movement speed. The first hit after a dash deals +25 %.                                                 |
|     1 | Ring of Blood **G**        | accessory    | Critical hits heal 2, doubled below half health.                                                              |
|     1 | Gloves of Rage **G**       | gloves       | +15 % attack speed, rising to +30 % during an unbroken combo.                                                 |
|     1 | Helm of the Guardian **G** | helmet       | 10 % less damage taken. Blocks one hit completely every 20 s.                                                 |
|     1 | Foreman's Maul **B**       | war hammer   | +20 % heavy damage. The ground shakes a second time.                                                          |
|     1 | Canary's Cage              | accessory    | A last-moment dash slows everything else for 0.6 s.                                                           |
|     1 | Miner's Last Lamp          | accessory    | +25 % gold. The map shows secrets and chests within 40 m.                                                     |
|     1 | Powderman's Trousers       | trousers     | Explosions do not hurt you. Finishers leave a small charge.                                                   |
|     2 | Heart and Root **B**       | accessory    | Heavy attacks let roots hold everybody they hit for 1.8 s.                                                    |
|     2 | Mooncap Hood               | helmet       | Poison cannot hurt you. Poisoned enemies that die give back 3 % of your health.                               |
|     2 | Rootwalker’s Boots         | boots        | Nothing can hold you, slow you in the mire, push you back or stagger you.                                     |
|     2 | Whisper                    | shortsword   | Hidden after 1.6 s without a blow. The first blow out of hiding deals +120 %.                                 |
|     2 | Thornmail                  | chest        | Whoever strikes you by hand takes 130 % of your normal hit.                                                   |
|     2 | Gardener’s Ring            | accessory    | Every ninth fallen enemy leaves a flower that restores 14 % of your health.                                   |
|     2 | Spore Heart                | accessory    | When you are hurt, a cloud poisons everybody around you. Every 5 s.                                           |
|     2 | Thunderhorn                | twin hammers | When the copies fade, thunder throws everybody off balance.                                                   |
|     3 | Frost Amulet **G**         | accessory    | Blows slow enemies. The cold bites deeper and stays twice as long.                                            |
|     3 | Blade of the Gale **G**    | longsword    | 18 % less damage. Every third blow sends a blade of wind through everybody in its way.                        |
|     3 | Warden's Vigil **B**       | spear        | Heavy attacks send a row of ice through the ground ahead.                                                     |
|     3 | Winterheart                | accessory    | You cannot be frozen. Every 12 s it freezes everybody around you.                                             |
|     3 | Lund's Cleats              | boots        | No slipping on ice, and cold does not slow you down.                                                          |
|     3 | Pale Gloves                | gloves       | Enemies that die cold burst into ice and hurt others.                                                         |
|     3 | Halvar's Avalanche         | greatsword   | 35 % more damage to dazed and frozen enemies.                                                                 |
|     3 | Ember Flask                | accessory    | Potions burn everybody around you and drive out the cold.                                                     |
|     3 | Silkwalkers                | trousers     | Webs and mire do not hold you. Dashing past somebody chills them.                                             |
|     3 | Colossus Plate             | chest        | Whoever hits you is chilled. Every 15 s ice takes half of the next blow.                                      |
|     4 | Colossus' Fists **B**      | gloves       | Heavy attacks open a line of lava.                                                                            |
|     4 | Salamander Hide            | chest        | Ground fire heals instead of hurting.                                                                         |
|     4 | Ember Twins                | twin daggers | Hits stack burn. The finisher detonates all stacks.                                                           |
|     4 | Ashwalkers                 | boots        | Dashes leave a burning trail.                                                                                 |
|     4 | Crown of Cinders           | helmet       | Up to +50 % damage as health falls.                                                                           |
|     4 | Smelter's Ring             | accessory    | Picking up gold gives +20 % damage for 8 s.                                                                   |
|     4 | Furnace Blade              | greatsword   | Hold the heavy attack for up to triple damage.                                                                |
|     4 | Slag Greaves               | trousers     | Standing still builds armour.                                                                                 |
|     5 | Shadow Blade **G**         | shortsword   | One blow in five is struck a second time by a blade of shadow, for 80 % of your normal hit.                   |
|     5 | Hollow Mantle              | chest        | The dash becomes a teleport, through enemies and over the void. Whoever stands in its way is hurt and marked. |
|     5 | Echo Ring                  | accessory    | Every fifth blow is repeated by your shadow, for 80 % of its damage.                                          |
|     5 | Gravebound Gauntlets       | gloves       | Whoever you defeat frees one of the dead. They fight for you for 6 s, up to three at once.                    |
|     5 | Lanternbearer's Grace      | accessory    | A deadly blow leaves you with 1 health and stuns everybody around you. Lit again at every fire.               |
|     5 | Gravedigger's Pick         | war hammer   | 1.2 % more damage for every group of enemies beaten since you found it, up to 60 %.                           |
|     5 | The Last Word **B**        | greatsword   | A heavy blow buries whoever has less than 34 % of their health left. Every one of them heals 4.               |

The final boss has no equipment reward because the game ends there. Its reward is the ending. Layer 5 uniques drop from its special chests and elites.

Uniques from the current layer are three times as likely. All others can still drop, as the GDD asks.
