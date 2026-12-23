# Content Bible

Everything that has to be built for 1.0. Rules are in [GAME_DESIGN.md](GAME_DESIGN.md), formulas in [BALANCE.md](BALANCE.md).

**Reading the numbers.** Health and damage are base values before layer and floor scaling, so enemies in different layers can be compared. A longsword light hit deals about 10. The player starts with 100 health. "Cost" is what the enemy uses up from the budget of a pack. "From" is the lowest depth (1 to 10) of a place where it lives.

## Totals for 1.0

| Content                                                  | Per layer |                Total |
| -------------------------------------------------------- | --------: | -------------------: |
| Enemy types                                              |         6 |                   30 |
| Bosses                                                   |         1 |                    5 |
| Trap types                                               |    3 to 4 |                   17 |
| Places of the open world                                 |   about 9 |             about 45 |
| Unique items                                             |    6 to 8 |                   38 |
| Weapon classes                                           |         - |                    6 |
| Armour families (each with 5 slots and 5 layer looks)    |         - |                    3 |
| Music tracks (calm and combat versions) plus boss themes |     1 + 1 | 5 + 5, title, ending |

Every layer also gets about five camps, twenty chests, three seals, nine keepsakes, shortcuts and secret chambers.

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

**Traps:** floor spikes (click, pause, strike), mine cart (rails hum, then a cart crosses the room), collapsing ceiling (dust falls first), powder kegs (explode when hit).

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

**Hordes.** Groups are 1.5 to 2 times as large as in 0.5. Only eight enemies stand around at once. The others lie in the ground and climb out during the fight, four at a time, as soon as half of the first ones are gone. The map stays open: whoever runs far enough gets away.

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

| Depth | Place            | Mood and special things                                                             |
| ----: | ---------------- | ----------------------------------------------------------------------------------- |
|     1 | Old Adit         | The collapsed entrance, warm lamps, first camp. A lever gate leads to it from below |
|     2 | Rail Hub         | The big crossing of the rails. Ways in all directions                               |
|     3 | Powder Store     | Kegs everywhere. Camp, **first seal**                                               |
|     4 | Spike Gallery    | Old traps in narrow halls, several ways around them                                 |
|     5 | Cart Crossing    | Carts still run here. Camp in the middle of the mine                                |
|     6 | Fallen Hall      | The ceiling comes down. **Second seal**, lever gate to the Old Adit                 |
|     7 | Drowned Quarters | The flooded home of the workers. Camp, Lantern Bearers                              |
|     8 | Deep Shaft       | The hole where the digging began to go wrong. **Third seal**, lever gate            |
|     9 | Crystal Vein     | The curse grows openly. Last camp, elites, the Foreman's Gate                       |
|    10 | Foreman's Hall   | Four wooden pillars, two pairs of rails, one man. The gate behind him leads down    |

**Keepsakes:** a lamp, a whistle, a pipe, a doll, boots, a ring, a letter, a pickaxe and a hammer. Each has a short text in `src/content/text/en.ts`.

**Before the mine: Ashfold** (`src/content/village`). A small village at night with three people: Odo, the tenth miner, who turned back; Karin, mother of Mats; and Lene, whose father promised to come up on Sunday. The boards in front of the mine take three blows or one heavy and one light blow. They say something else to a player who has been here before, and again after a victory.

**Boss: The Cursed Foreman.** 3400 health, which depth 10 turns into about 12750. Arena: the hall behind the Foreman's Gate with rails and four wooden pillars. He stands with his back to the door and still works. All numbers are in `src/content/foreman.ts`.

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

## Layer 2: Frost Caverns

Blue ice, soft light from below, breath in the air, frozen miners inside the walls.

| Enemy        | Role        | Health | Damage | Cost | From | Behaviour                                                            |
| ------------ | ----------- | -----: | -----: | ---: | ---: | -------------------------------------------------------------------- |
| Frostling    | swarm melee |     14 |      6 |    1 |    1 | Slides across ice into the player.                                   |
| Frozen Miner | melee       |     40 |     12 |    2 |    1 | Bursts into ice shards on death after a short warning.               |
| Frost Spider | assassin    |     24 |     10 |    2 |    2 | Shoots a slowing web, then jumps.                                    |
| Ice Hunter   | ranged      |     28 |     14 |  2.5 |    3 | Aimed icicle with a visible line. Moves after each shot.             |
| Ice Golem    | defender    |     95 |     18 |  4.5 |    6 | Armour plates must be broken by heavy attacks or fire.               |
| Frost Wraith | support     |     34 |      8 |  3.5 |    6 | Shields one ally with ice. The shield breaks when the wraith is hit. |

**Traps:** slippery ice (less grip for everyone), ice spears from floor and walls, frost vents that chill.

**Boss: The Frost Warden.** Arena: frozen lake with ice pillars.

1. _Duty._ Shield and spear. Blocks from the front, opens up after a thrust combo.
2. _Blizzard._ The floor freezes. A sweeping frost beam forces the player behind ice pillars, which break one by one.
3. _Shattered._ Throws the shield away. Fast leaps, no more blocking, takes more damage.

Teaches: guard breaking, cover, movement on ice. Key: Second Grave Seal.

## Layer 3: Lava Chambers

Black basalt, glowing cracks, heat shimmer, ash in the air.

| Enemy         | Role     | Health | Damage | Cost | From | Behaviour                                                             |
| ------------- | -------- | -----: | -----: | ---: | ---: | --------------------------------------------------------------------- |
| Magma Tick    | swarm    |     10 |     14 |  1.2 |    1 | Runs at the player, glows, explodes. Also hurts enemies.              |
| Salamander    | melee    |     38 |     12 |    2 |    1 | Bite and tail swing. Leaves a short fire trail.                       |
| Fire Demon    | ranged   |     30 |     14 |  2.5 |    2 | Three fireballs in a fan. Teleports when cornered.                    |
| Ash Hound     | assassin |     26 |     12 |  2.5 |    3 | Hunts in pairs from two sides.                                        |
| Lava Golem    | defender |    110 |     20 |    5 |    6 | Slow slams leave lava pools. Back is weak.                            |
| Cinder Priest | support  |     36 |      8 |  3.5 |    6 | Sets allies' weapons on fire. Revives one fallen enemy if left alone. |

**Traps:** fire jets in a rhythm, lava streams (dash across), eruption vents, crumbling basalt plates.

**Boss: The Flame Colossus.** Arena: platform above a lava lake. The colossus rises from the lake.

1. _Rising._ Hand slams and sweeps. A hand stays stuck after a slam, and that is when it can be hit.
2. _Tide._ Lava floods parts of the platform in a clear pattern. Fire rain.
3. _Meltdown._ Three cooling cores open on the body. Heavy attacks break them and end the fight early.

Teaches: patience, reading safe zones, target priority. Key: Third Grave Seal.

## Layer 4: Enchanted Jungle

An underground jungle. Glowing mushrooms, giant leaves, spores, water light.

| Enemy          | Role     | Health | Damage | Cost | From | Behaviour                                                                 |
| -------------- | -------- | -----: | -----: | ---: | ---: | ------------------------------------------------------------------------- |
| Thornling      | swarm    |     14 |      7 |    1 |    1 | Hides as a bush, attacks in groups.                                       |
| Rootwalker     | melee    |     44 |     13 |    2 |    1 | Long reach, arms whip in a wide arc.                                      |
| Spitting Bloom | ranged   |     32 |     12 |    2 |    2 | Rooted to one spot. Lobs poison that leaves puddles.                      |
| Blade Mantis   | assassin |     30 |     18 |    3 |    3 | Nearly invisible until it strikes. Rustling gives it away.                |
| Horned Beetle  | defender |    105 |     20 |    5 |    6 | Armoured front, charges in a line. Falls on its back when it hits a wall. |
| Spore Mother   | support  |     50 |      6 |    4 |    6 | Heals allies with spore clouds and spawns thornlings.                     |

**Traps:** grabbing vines (root in place, attack to break free), poison clouds, snapping plants.

**Boss: The Ancient Root.** Arena: circular clearing. The boss fills the centre and grows into the walls.

1. _Awakening._ Roots strike from below in lines and circles.
2. _Growth._ Root walls divide the arena. Three nodes feed the closed heart and must be destroyed.
3. _Bloom._ The heart opens. It throws seeds that grow into enemies unless crushed. Poison rises from the edges.

Teaches: area control, choosing between adds and boss. Key: Fourth Grave Seal.

## Layer 5: Origin of the Curse

The ancient tomb the miners broke into. Bone-white halls, black ghost light, candles that burn upwards and downwards, the miners' tools floating mid-swing.

| Enemy            | Role     | Health | Damage | Cost | From | Behaviour                                                                                    |
| ---------------- | -------- | -----: | -----: | ---: | ---: | -------------------------------------------------------------------------------------------- |
| Grave Hand       | swarm    |     14 |      8 |    1 |    1 | Crawling stone hands that hold the player's feet.                                            |
| Possessed Delver | melee    |     46 |     14 |  2.2 |    1 | The missing workers. The spirit moves them, and it has learned the player's three-hit combo. |
| Shade            | assassin |     28 |     16 |    3 |    2 | Steps through shadows and appears behind the player.                                         |
| Shard Caster     | ranged   |     34 |     14 |    3 |    3 | Orbiting crystals, fired one after another.                                                  |
| Tomb Guardian    | defender |    120 |     20 |  5.5 |    6 | Parries light combos. Heavy attacks or attacks from behind work.                             |
| Grave Singer     | support  |     44 |      8 |    4 |    6 | Links two enemies so they share damage.                                                      |

From depth 7, corrupted versions of enemies from earlier layers join.

**Traps:** void cracks, gravity wells, moving darkness that hides everything outside the lantern's light.

**Boss: The Unquiet One.** Arena: the burial chamber, with an open tomb in the middle and four empty places for the seals.

1. _Borrowed body._ The spirit wears a miner's body. Human-sized and fast, with a combo, a heavy attack and a dash, like the player.
2. _Borrowed servants._ It leaves the body and calls echoes of the four bosses, each with one signature attack.
3. _The dark._ It puts out the light. The player relights candles to see and to weaken it.
4. _Put to rest._ At zero health it does not die. The player carries out the ritual: four seals at four places, one after another, through its last and wildest attacks. A hit interrupts the current seal but never undoes finished ones. The last seal starts the ending.

Teaches: nothing new. It tests everything the player has learned.

---

## Elite modifiers

Elites are 25 % larger with 3.2 times health, 1.3 times damage, a name and a glow. One modifier in layers 1-2, two from layer 3.

| Modifier      | Effect                                  |
| ------------- | --------------------------------------- |
| Enraged       | Attacks faster below 50 % health        |
| Swift         | 35 % faster movement                    |
| Shielded      | Shield returns after 6 s without damage |
| Vampiric      | Heals from hits on the player           |
| Volatile      | Drops timed charges while moving        |
| Splitting     | Becomes two weaker copies on death      |
| Commander     | Nearby enemies deal more damage         |
| Cursed Ground | Leaves zones that slow the player       |

The name on screen tells the modifier: Enraged, Swift, Shielded, Vampiric, Volatile, Splitting, Commanding, Defiling. Each one also has its own glow, and every elite announces itself with a horn.

## Weapon classes

| Class        | Speed     | Reach      | Damage per hit | Signature                                                       |
| ------------ | --------- | ---------- | -------------- | --------------------------------------------------------------- |
| Shortsword   | fast      | short      | 8              | Four-hit combo. Heavy is a leap that ends behind a guard.       |
| Longsword    | medium    | medium     | 10             | The standard GDD combo of three blows.                          |
| Greatsword   | slow      | long       | 18             | Two-hit combo, wide arcs, staggers almost everybody.            |
| Twin Daggers | very fast | very short | 6              | Five-hit combo, +10 % crit. Heavy throws both, and they return. |
| War Hammer   | slow      | short      | 23             | Two-hit combo. Finisher and heavy shake the ground in a circle. |
| Spear        | medium    | very long  | 10             | Three narrow thrusts. Heavy sweeps in a full circle.            |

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

Uniques are Legendary, with one fixed effect plus three random affixes. The eight of layer 1 are in the game since 0.4, with their own models. **G** marks items from the GDD. **B** marks guaranteed-pool boss rewards.

| Layer | Item                       | Slot         | Effect                                                           |
| ----: | -------------------------- | ------------ | ---------------------------------------------------------------- |
|     1 | Boots of the Wind **G**    | boots        | +15 % movement speed. The first hit after a dash deals +25 %.    |
|     1 | Ring of Blood **G**        | accessory    | Critical hits heal 2, doubled below half health.                 |
|     1 | Gloves of Rage **G**       | gloves       | +15 % attack speed, rising to +30 % during an unbroken combo.    |
|     1 | Helm of the Guardian **G** | helmet       | 10 % less damage taken. Blocks one hit completely every 20 s.    |
|     1 | Foreman's Maul **B**       | war hammer   | +20 % heavy damage. The ground shakes a second time.             |
|     1 | Canary's Cage              | accessory    | A last-moment dash slows everything else for 0.6 s.              |
|     1 | Miner's Last Lamp          | accessory    | +25 % gold. The map shows secrets and chests within 40 m.        |
|     1 | Powderman's Trousers       | trousers     | Explosions do not hurt you. Finishers leave a small charge.      |
|     2 | Frost Amulet **G**         | accessory    | Attacks chill enemies.                                           |
|     2 | Blade of the Gale **G**    | longsword    | Lower base damage. Every third attack sends out a wind blade.    |
|     2 | Warden's Spear **B**       | spear        | Thrusts leave ice spikes behind the target.                      |
|     2 | Icebreaker                 | war hammer   | Frozen enemies shatter for triple damage and hurt others nearby. |
|     2 | Skaters                    | boots        | No slipping. Dashes go 40 % further and leave frost.             |
|     2 | Spider-Silk Gloves         | gloves       | Every finisher roots the target for 1 s.                         |
|     2 | Hoarfrost Coat             | chest        | Being hit releases a freezing nova. 8 s cooldown.                |
|     2 | Cold Heart                 | accessory    | After 1 s without attacking, the next hit is critical.           |
|     3 | Colossus' Fists **B**      | gloves       | Heavy attacks open a line of lava.                               |
|     3 | Salamander Hide            | chest        | Ground fire heals instead of hurting.                            |
|     3 | Ember Twins                | twin daggers | Hits stack burn. The finisher detonates all stacks.              |
|     3 | Ashwalkers                 | boots        | Dashes leave a burning trail.                                    |
|     3 | Crown of Cinders           | helmet       | Up to +50 % damage as health falls.                              |
|     3 | Smelter's Ring             | accessory    | Picking up gold gives +20 % damage for 8 s.                      |
|     3 | Furnace Blade              | greatsword   | Hold the heavy attack for up to triple damage.                   |
|     3 | Slag Greaves               | trousers     | Standing still builds armour.                                    |
|     4 | Rootheart **B**            | accessory    | Heal 1 health per second during fights while above half health.  |
|     4 | Thornmail                  | chest        | Returns 60 % of melee damage taken.                              |
|     4 | Mantis Sickles             | twin daggers | Dashing through an enemy makes the next hit critical.            |
|     4 | Spore Mask                 | helmet       | Poison heals you slowly instead of hurting.                      |
|     4 | Vinelash                   | spear        | Heavy attacks pull enemies in.                                   |
|     4 | Queen's Brooch             | accessory    | Critical hits release stinging insects.                          |
|     4 | Ambusher's Boots           | boots        | The first hit on every enemy deals +60 %.                        |
|     4 | Serpent Ring               | accessory    | Poison stacks up to 10 times.                                    |
|     5 | Shadow Blade **G**         | shortsword   | 20 % chance for extra shadow damage.                             |
|     5 | Hollow Mantle              | chest        | The dash becomes a teleport through enemies.                     |
|     5 | Echo Ring                  | accessory    | Every fifth attack is repeated by a shadow.                      |
|     5 | Gravebound Gauntlets       | gloves       | Kills call a shade that fights for 6 s.                          |
|     5 | Lanternbearer's Grace      | accessory    | Survive one deadly hit with 1 health. Returns at a camp.         |
|     5 | Gravedigger's Pick         | war hammer   | Damage grows with every pack beaten since you found it.          |

The final boss has no equipment reward because the game ends there. Its reward is the ending. Layer 5 uniques drop from its special chests and elites.

Uniques from the current layer are three times as likely. All others can still drop, as the GDD asks.
