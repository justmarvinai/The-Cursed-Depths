# Game Design

The full design for version 1.0. It expands the friend's [GDD 0.4](gdd/GDD-0.4-original.de.md), which stays unedited as the source.

- Lines the GDD marks **"Entscheidung"** (decision) are fixed. Changing one needs the owner's approval.
- Numbers the GDD calls "zunächst" or "vorläufig" are starting values, tuned by playtesting.
- Choices marked **[Qn]** were confirmed by the owner in [USER_QUESTIONS.md](../USER_QUESTIONS.md).
- Enemies, bosses, items and rooms are in [CONTENT.md](CONTENT.md). Formulas and numbers are in [BALANCE.md](BALANCE.md).

## 1. The experience

You enter a cursed mine alone, and the way back collapses. From here it only goes down, level by level. Each one is a wide place that you explore freely: caves, side tunnels, shortcuts, camps, secrets, and somewhere a door to the next. You win by reading attacks, chaining your combo and dashing at the right moment. Who you are decides how you fight: six classes, each with a weapon and armour of its own that grow with you. It is a **hack & slash [feedback after 0.11.6]**: many enemies at once, fun first, fair at the beginning and a real challenge in the later stages. If you fall, you wake at the last campfire, and the mine keeps a part of your gold.

**The game is an exploring action RPG, not a roguelike [Q21].** The friend found the first plan "too much roguelike". The great places of each layer are built by hand. Since 0.10 the caves around them, the way through them, who lives where and what lies in the chests are different in every new game **[feedback after 0.9]**. Within one game nothing changes: whoever falls comes back to the same level.

Design pillars, in priority order. When two ideas conflict, the higher one wins.

1. **Combat feel.** Every input answers within a frame or two. Hits have weight: hit-stop, knockback, sparks, sound.
2. **Fair danger.** Every attack is announced. A death should make the player think "my mistake".
3. **Gear that changes how you play**, not only bigger numbers. Every new stage gives the weapon and the armour a new power.
4. **Atmosphere.** Dark, warm torchlight against cold curse-light. Each layer is instantly recognisable.
5. **Respect for time.** Close the page at any moment and go on later. Fast travel between camps, shortcuts, no filler rooms.

What we take from the three games the owner named **[Q7]**:

| Game                 | We take                                                                         | We leave out                    |
| -------------------- | ------------------------------------------------------------------------------- | ------------------------------- |
| Hades                | Instant response, dash as the core defence, clear enemy warnings                | Runs that start again from zero |
| Diablo               | Gothic mood, light in darkness, crowds that fall in heaps, a class of one's own | Clicking to move, skill trees   |
| The Binding of Isaac | Secret rooms, special fights that lock you in, powers that combine              | One-screen rooms, starting over |

## 2. Words we use

The GDD uses "Level" for both dungeon stages and character level, so code and docs use separate words.

| Concept                        | Code and docs | German GDD | In the game     |
| ------------------------------ | ------------- | ---------- | --------------- |
| One themed world               | `layer`       | Ebene      | Layer           |
| One of its ten maps            | `level`       | Level      | Level           |
| One named area of a level      | `place`       | -          | its own name    |
| A practice room with waves     | `room`        | Raum       | Room            |
| Character progress             | `charLevel`   | Stufe      | Character level |
| Number of a level from the top | `depth`       | Tiefe      | -               |
| How hard a level is, 1 to 15   | `danger`      | -          | Difficulty      |

## 3. Structure of the game

```
Title -> who goes down there? (class, body, face) -> opening scene -> the village Ashfold -> the entrance collapses
  -> Layer 1 Old Mine             nine levels, then the Cursed Foreman
  -> Layer 2 Enchanted Jungle     ... the Ancient Root
  -> Layer 3 Frost Caverns        ... the Frost Warden
  -> Layer 4 Lava Chambers        ... the Flame Colossus
  -> Layer 5 Forgotten Tombs      ... the Gravedigger
  -> (layers 6 to 9 are still to come)
  -> The last layer: Origin of the Curse, the burial chamber, the Unquiet One
  -> ending
A fall -> the beginning of the level. In a room full of traps or riddles: the beginning of that room.
```

- **Scope [feedback after 0.9]:** nine layers, one for each of the nine miners who died down there, and a tenth, the last one, where the curse is sealed. Five of the nine exist, and the last one with a single level. Until the others are built, the way leads from the Forgotten Tombs straight into the last layer.
- **Ten levels in each layer**, as the GDD planned it from the beginning. Nine to explore, the tenth belongs to the boss.
- **Length:** the times of automatic players are in [BALANCE.md](BALANCE.md): about an hour for each layer. People need longer. The first plan **[Q4]** was 2 to 3 hours for the whole game, the owner's new wish makes it clearly longer.

## 4. The world

### One layer

- Ten levels. Each is a map of its own, about 190 x 100 m or 130 x 140 m. A whole layer used to be 240 x 132 m. A door leads from one to the next, with a short dark picture in between.
- **Two or three of the first nine levels of a layer are caves, the other six or seven have a task of their own** (next chapter) **[feedback after 0.11]**.
- In the middle of each level of caves lies one handmade place with its own mood, colour of rock, water and curse. A second one visits from another level, smaller and turned around. Between them and around them are caves that the game digs anew for every new game.
- The start of a level is always calm: the door that fell shut behind the hero, a fire, and in every second level the trader.
- **The door to the next level** opens when the keepsake of the level is found, all of its strong enemies are beaten, and the task of a special level is done. These are the leaders who stand guard before the door and at the great places, and the champion if there is one. Crystals on the door and the lines below the minimap show what is still missing. Whoever tries the shut door sees on the map and on the rim of the minimap where to look.
- **A campfire burns in front of every door to the next level** **[feedback after 0.11]**, once it is lit: about 4.6 m from the door, beside the way. It is the last rest before the way down. The guards of the door stand at least 10 m away from it, and nobody rests while they are fighting. Behind a boss there is none, because the next layer begins with a fire.
- The way back up is always open. Whoever comes back finds everything as they left it.
- The tenth level is short: a fire, a trader, and the hall of the boss, which has not changed since it was built.
- The handmade places are in `src/content/mine`, `frost` and so on, the rules for the caves in `src/content/levels`. Everything random comes from the seed of the game.

### What there is to find

| Thing        | What it does                                                                                                                                                          |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Campfire     | Rest: health and potions come back, the game is saved, and the enemies return. Here scraps and cores make the gear stronger. Lit camps are connected by fast travel   |
| Chest        | Gold and scraps, sometimes a potion or a core. Strongboxes hold much more                                                                                             |
| Keepsake     | Belonged to the miner of this layer. A short story and 5 more health, for good. One in every level, and the door needs it                                             |
| Loose stones | A heavy attack breaks them. Behind them is a secret chamber or a shortcut. The map does not show them                                                                 |
| Lever gate   | Opens from one side only, and stays open. It turns a long way into a short one                                                                                        |
| Seal         | In some of the great places. Touching one starts a **special fight**: bars close the place until all enemies are gone. It brings a strongbox, and nobody has to do it |

### Hidden rooms **[feedback after 0.10]**

- About 45 % of all levels have one, never two, and never the level of a boss. It lies behind rock that looks exactly like all other rock, and the map does not know it.
- Three small signs: grit at the foot of the wall, grains that trickle down every few seconds while the hero is within 10 m, and a **hollow sound** when a blow lands on the wall. Once struck, it trickles more often.
- Three points of toughness, as with stones: a heavy attack or two or three quick blows. Then the wall falls, and it stays open for good.
- Inside there is always a strongbox, and sometimes something that nobody needs and everybody wants to wear. In two of three rooms it stands among things that break, in the third one two sleepers guard it.
- Nothing that the door of a level asks for is ever in there.

### Things that break **[feedback after 0.10]**

- Nearly everything that stands around breaks: wood under one or two quick blows, stones and ice under one heavy attack or three quick ones. Whatever carries a lamp or holds up the roof stays.
- Crates, barrels and urns may hold something. Most are empty, so nobody has to break them all. The chances are in [BALANCE.md](BALANCE.md#loot).
- **Cracked pillars** are a weapon: they fall away from the blow onto whoever stands there. The hero is never hurt by them.
- Broken things open the way for everybody, enemies included, and offer no cover any more. They stay broken for good, so nobody can collect the same gold twice.

### Gems, a pickaxe and the forge **[feedback after 0.10]**

- **The mission.** Runa, a prospector who is still alive, sits near the first fire of the first level with a broken leg. A gang of the dead has taken her pickaxe, and a strong miner carries it on his back. Whoever beats him and brings it back may keep it. A vein right beside her is the first lesson.
- **Veins** glitter in dead ends, three or four in a level. Without the pickaxe the hero can only look at them. Three blows break one out, any damage interrupts the work, and the vein is empty for good.
- **The pouch.** Shards have a place of their own in the equipment window. They cannot be sold and are not lost after a fall.
- **The forge [feedback after 0.11.6].** Runa goes ahead: in the first level of every stage from the second one on she has set up her anvil in the open. There she turns a piece of gear into one for this stage. It costs gem shards, and she needs the **pattern** that the boss before has left behind. The gems of one stage are just enough for all six pieces.
- Whoever never helped her finds her at the forge anyway. She lends them a pickaxe, because without gems there is nothing to do for her.

### Sidequests **[feedback after 0.10]**

36 small stories with people, seven in each layer and the thief in all of them. One or two happen in each level, always others in every new game. Who asks for what is in [CONTENT.md](CONTENT.md#sidequests).

| Kind   | What the player does                                                                                                                                  |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rescue | Lead somebody to a burning fire. They follow, stop when somebody fights, and twice the curse sends enemies after them                                 |
| Defend | Stand in a circle of light for 34 seconds, in four waves. Outside of it everything runs backwards                                                     |
| Search | Three small things lie somewhere. Each rattles or rings, louder the closer the hero comes                                                             |
| Race   | Light five lamps before the first one goes out again                                                                                                  |
| Song   | Repeat a tune of 3, 4 and 5 notes on four things that ring. A wrong note only starts the round again                                                  |
| Bet    | Beat a number of enemies within 40 seconds, inside a ring                                                                                             |
| Letter | Carry a letter to somebody who is two to four levels deeper                                                                                           |
| Pieces | Something is broken in three. Each piece lies in another level, and somebody sits beside it                                                           |
| Thief  | He comes out of the wall behind the hero, takes gold, all potions or something the hero wears (never the weapon), and runs. Three hits bring him down |

- **Nobody has to.** The door of a level never waits for a sidequest. Whoever walks past loses nothing.
- **Nobody can fail for good.** What went wrong can be tried again at once. Nobody who is led home can die.
- A small line below the minimap tells what somebody has asked for, a sign on the map shows where. Only what can be done in this level or further down stands there.
- **The quest log [feedback after 0.11]** opens with `J` or from the pause menu. It keeps every promise of the game: the active ones first, then the completed ones. Each page has the task with an explanation, the place, the story of the person, what was said, and at the end what became of them.
- **Thanks come by themselves [feedback after 0.11].** When everything is done, nobody has to press a key: whoever is close to the hero says thank you. If the hero is far away, they come. Words disappear after the time that somebody needs to read them (1.6 seconds and 0.055 for every letter), and only one person speaks at a time.
- The thief comes only when nobody fights. He can be heard: small bells and quick steps from behind. Whoever turns round in time and strikes him loses nothing. What he takes is saved, and he waits with it in his hiding place even after a fall.
- The thanks are gold, experience, gem shards and usually a chest full of loot.

### Things that answer **[feedback after 0.10]**

- **Small altars** give one of five blessings, once: more damage, faster feet, a skin that three blows cannot hurt, double gold and gems from enemies, or health. A sign beside the health bar shows how long it lasts.
- **Wishing wells** take gold and give something back. Or nothing. Or somebody climbs out.
- **Gongs** ring under any blow. Whoever stands close by is dazed for 2.2 seconds, and everybody a little further away wakes up.
- **Crystals, embers and flowers** sing under a blade, and others nearby answer.
- **Small animals** run from the hero into cracks: mice, hares, newts, frogs and beetles. Nobody can hurt them.
- **Plants** bend under everybody who walks through them.

### Enemies in the world

- Packs live at fixed spots. They wake up before they come into the picture and wait until they notice the hero: they see to the front, and hear what is close.
- Whoever notices the hero calls the others nearby. It takes a moment until they run, marked by a sound and a sign above the head.
- No room is empty **[feedback after 0.10]**. Nobody walks farther than 9 to 11 m without meeting somebody **[feedback after 0.11: "more scattered around"]**. Only the beginning of a level, the fires and the way to a boss stay calm.
- A group is larger than it looks. Reserves climb out of the ground while the fight goes on **[feedback after 0.5]**.
- They give up when the hero is far from their home, walk back and recover.
- **Champions** are enemies with a name, two powers and good loot, about one in a level. They stay dead once they are beaten, and the door to the next level waits for it.
- **Sleepers** lie in graves, stand as statues or hang in ice and roots **[feedback after 0.9]**. Whoever comes near hears something, then the stone shakes for 1.2 seconds in violet light, then somebody climbs out. Most statues are only statues. After a rest a broken one stays broken.
- Enemies walk around lava, water, the void and gravity wells on their own. Only blows can carry them into it **[feedback after 0.9]**.
- Resting brings the packs back (falling only those that were not completely beaten, D59), except for the strong ones that the door has counted, and except for the small groups that only fill a corner: once beaten, they stay away until the hero leaves the level. The same is true for everybody who stands beside a strong enemy: each try gets a step further **[feedback after 0.10]**. The new pack at the same spot is not the same as before.

### Levels with a task of their own **[feedback after 0.11]**

The friend found the game too repetitive. So about two of three levels are no longer caves full of enemies but ask for something else. [CONTENT.md](CONTENT.md) lists all fifty.

| Kind         | What it asks for                                                                                                                                                                       |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rescue       | Three people are buried or frozen. Dig, turn a winch, break a wall, or let all fires around them burn at the same time                                                                 |
| Traps        | Halls full of spikes, darts, plates, blades, lids over holes, blocks from the ceiling, rolling stones. In each of them a box stops everything for good                                 |
| Ride         | A mine cart, a raft, a sled, a boat. Change the lane, jump, duck, strike, choose a branch. Twice in a level                                                                            |
| Waves        | One huge hall and a horn. Whoever blows it stands against six or seven waves, and each of them comes in another way. After a fall it goes on one wave before the one that was too much |
| Water        | Drain a hall with a valve, or dive through a side tunnel to a lever. One breath lasts nine seconds                                                                                     |
| Jump and run | Holes without a ground: stones, lifts, loose slabs, turning wheels, mushrooms that throw, wind                                                                                         |
| Riddles      | Stones on plates (on ice they slide), runes in the right order, tiles of light, levers after a slab, melodies, fires that burn only for a moment                                       |
| Altar        | Three offerings, each with somebody who guards it, and an altar that opens the way                                                                                                     |
| Storm        | Cold everywhere except beside a fire. The way leads from fire to fire. When all of them burn, the storm is over                                                                        |
| Machines     | Belts, presses and boxes. Everything has to stand still                                                                                                                                |
| Flight       | Lava rises behind the hero. Whoever stops is caught                                                                                                                                    |
| Darkness     | Halls of the shadow that have to be won back with candles                                                                                                                              |
| Echoes       | 3.6 seconds later somebody repeats every step of the hero. Two of them can stand on two plates                                                                                         |

- **Between two rooms with a task there are always fights.** Nobody goes through a level without their weapon.
- **One fire more in the middle** of each special level, besides the one at the beginning and the one at the door.
- **Everything is fair:** each danger has a warning, a fall into a hole costs health but never kills, and whatever was solved stays solved. `tests/unit/courses.test.ts` walks through every one of these levels with somebody who knows the way: machines and rides may hit them twice at most in a whole level.
- **Each task pays** gold for every step, and scraps, cores and a potion at the end. There are fewer enemies who could carry something.
- The rooms of a level, their order and their solutions come from the seed. Every new game asks other riddles, in the same game they stay the same.
- **Jumping needs no new key.** The dash key becomes a jump as soon as the hero runs towards an edge, up to 3.7 m far. The landing is always on firm ground if there is any in reach. Whoever only walks stops at the edge.

- **They are meant to be hard [feedback after 0.11.5].** Traps come in groups with only a short gap between them, slabs fall after two thirds of a second, and holes with moving ground are the rule. Whoever steps on a plate hears it click and has 0.3 seconds until the darts come, and they come from more than one side. Hurrying costs clearly more health than watching first.
- **On every ride a small panel tells the keys** for a few seconds, each time somebody gets in: change the lane, duck, strike. The hero throws themselves down for low beams and comes up again to look ahead.

### What only one stage has **[feedback after 0.11.5]**

Each stage has one thing that exists nowhere else, and nobody can know it from the stage before. All of them are dangers and tools at the same time.

| Stage            | What it is                                                                                                                                                                                                                                                         |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Old Mine         | **Firedamp.** Some caves hold their breath. A canary in a cage sings as long as the air is good and panics when somebody walks in. One spark, from a heavy blow or an explosion, and one second later the whole cave blows up. The gas seeps out of the rock again |
| Enchanted Jungle | **Blood blossoms.** Closed buds that open when the hero feeds them 7 % of their health. Nobody can see which one it is: thorns that shoot at enemies, nectar that heals more than it took, or pollen that puts everybody around to sleep                           |
| Frost Caverns    | **Thin ice** over black water. It carries light feet. A heavy blow, a dash or something heavy cracks it, and a moment later whoever still stands there is in the water. It freezes over again                                                                      |
| Lava Chambers    | **White-hot iron.** The hero holds the blade into a basin of molten metal. For 17 seconds it burns everybody it hits, and it takes a little health all the time                                                                                                    |
| Forgotten Tombs  | **Black mirrors.** Whoever steps through sees the world from the other side for 16 seconds: colourless, nobody sees the hero, and lost souls wait there that heal and carry gold and gems. The first blow ends it, and it is a strong one                          |

- In the last levels of a stage the first one of the **next** stage already stands somewhere. Nobody explains it there. The hero only wonders.
- The first time each of them gets one line of explanation, with the key.
- The map shows them as soon as they have been seen.

### Doors

Only special fights lock the hero in **[Q21]**. Everything else can be left at any time.

### From layer to layer

The grave seal of the boss opens the way down behind him. **One layer grows into the next [feedback after 0.11].** The last levels of the mine turn green: moss, roots through the walls, ferns between the rails. The jungle begins between the last beams of the mine and ends under hoarfrost and snow. In the first caves of ice there are still frozen ferns, at the end ash lies in the snow. The lava begins under melting ice, and at its end bricks and graves show in the rock. The hero walks through the door and down the next passage. There is no loading picture in between, only a short moment of dark.

All layers belong to the same saved game: from any fire the hero can travel to every other fire that burns, in all layers. The title screen shows the world where the last game stopped.

### Ground that fights along

- **Ice** (layer 3): everybody slides, strangers more than those who live there. Whoever is hit flies far.
- **Lava** (layer 4): it burns, and it slows down. A dash carries over a stream. Whoever is thrown in takes a lot of damage, except for those who are made of fire.
- **Burning ground** (layer 4): grows for a moment before it hurts, and is gone after two to three seconds.
- **Safe ground that changes** (layer 4): slabs in the lava sink under the hero after a second, and the lake of the fourth boss rises over parts of the platform. What will drown glows long before.
- **Poison** (layer 2): it takes the green part of the health bar slowly, never kills by itself, and can be washed out: in clear ponds, with a dewcup or with a potion. Green water and puddles poison whoever stands in them.
- **Ground that holds** (layer 2): vines and roots grab the feet. Every swing and every press of the dash key tears at them. For a short time afterwards nothing can catch the hero again.
- **Things that hide** (layer 2): bushes, plants with teeth and hunters that nobody sees. All of them give themselves away, and whoever strikes them first gets a stronger blow.
- **Halls of the shadow** (layer 5) **[feedback after 0.9]**: some halls belong to the shadow. In the dark it bites after one second, and then again and again, 5 % of all health each time. Every candle that burns is a safe place, and when enough of them burn the hall is free for good. A line below the minimap tells how many are missing. The hero carries a **grave lantern** that keeps the shadow away for 17 seconds. The less oil is left, the smaller its light. In the light and outside of these halls it fills up again.
- **Darkness** (layer 5): it wanders, and in it everybody sees only as far as their lantern reaches. Marks on the ground stay visible. A blow lights a candle, and candlelight keeps the dark away and makes the dead weaker.
- **The void** (layer 5): whoever is not careful walks over its edge **[feedback after 0.9]**. The hero first totters for a moment and can still step back. A fall costs 6 % of health, and the hero stands at the entrance of the room again. Nobody dies by falling. Every gap on the way to a chest is narrow enough for a dash.
- **Dread** (layer 5): a shadow on the hero that makes the next heavy blow worse, until it is used up or the light takes it.
- **Cover:** some attacks stop at pillars and rocks. The Frost Warden and the Flame Colossus have such attacks, and their hall has something to hide behind.

## 5. Camera

- Perspective camera, tilted about 60 degrees **[Q1]**. It follows the hero softly and leans a little towards the mouse.
- It never zooms. Wider windows show more.
- Camera shake is short, scaled by impact, and has a slider down to zero.

## 6. Player

### Movement and dash

| Value                    | Start value                                         | Source |
| ------------------------ | --------------------------------------------------- | ------ |
| Run speed                | 5.2 m/s, near-instant acceleration (0.06 s)         | ours   |
| Dash distance / duration | 2.5 m / 0.2 s                                       | GDD    |
| Dash invulnerability     | 0.15 s                                              | GDD    |
| Dash cooldown            | 1.2 s, counted from dash start                      | GDD    |
| Dash direction           | movement keys, or facing direction if none are held | ours   |

The character faces the mouse cursor, and attacks go towards it. A dash interrupts any attack or potion at any moment.

### Light combo

| Hit | GDD description        | Start-up / active / recovery |                 Damage | Arc         |
| --- | ---------------------- | ---------------------------- | ---------------------: | ----------- |
| 1   | Fast horizontal slash  | 0.09 / 0.08 / 0.17 s         |                  100 % | 120 degrees |
| 2   | Diagonal counter-slash | 0.10 / 0.08 / 0.19 s         |                  110 % | 110 degrees |
| 3   | Stronger finisher      | 0.17 / 0.10 / 0.30 s         | 170 %, small knockback | 150 degrees |

- The combo resets 0.65 seconds after the last hit's recovery.
- Presses up to 0.15 seconds early are buffered, so fast clicking never drops inputs. An attack pressed during a dash always follows right after it.
- One click is one attack. Holding the button plays the whole combo again and again **[feedback after 0.1]**.
- Attacks never stop the player **[feedback after 0.1]**. The hero keeps 80 % of the running speed during light hits, 68 % during the finisher and 55 % during a heavy attack. Standing still, each hit takes a step forward.
- **Light blows throw small enemies off balance.** Strong ones have poise, and only a heavy attack breaks it. This was different in 0.11.6 for a few days. The old fights felt better, so they are back **[feedback after 0.11.6]**.
- These values are for the longsword. Every weapon class has its own timing and shape.

### Heavy attack

0.38 s wind-up, 270 % damage, strong knockback, wide arc, breaks guards and cracked walls. It can end a light combo. It cannot be cancelled except by dashing.

Afterwards it needs a pause **[feedback after 0.5]**: 3.2 seconds for the longsword, 2.6 to 5 for the others. Attack speed does not shorten it. If a hard blow breaks the attack off before it lands, the pause is only 0.8 seconds.

**Both pauses are shown around the hero [feedback after 0.6]:** two thin arcs, the heavy attack on the left in warm orange, the dash on the right in pale blue. They fill up from below, shine for a moment when they are ready, and disappear after the fight. The symbols next to the health show the same.

### Potions

- Three on the belt, filled up at every camp. Each restores 35 % of maximum health over the 0.9 s drink animation.
- Enemies rarely drop one, elites in 20 % of cases. All chances are in [BALANCE.md](BALANCE.md#loot).
- The player moves at 40 % speed while drinking and can be hit. A hit does not cancel the potion. A dash does, and only the part already drunk counts.

### Controls [Q6]

| Action       | GDD proposal | Our default |
| ------------ | ------------ | ----------- |
| Move         | WASD         | WASD        |
| Light attack | Left mouse   | Left mouse  |
| Dodge        | Right mouse  | Space       |
| Heavy attack | Space        | Right mouse |
| Potion       | not defined  | Q           |
| Interact     | E            | F           |
| Inventory    | I            | E           |
| Map          | not defined  | M           |
| Quest log    | not defined  | J           |
| Menu         | ESC          | ESC         |

E for the equipment and F for traders, camps, chests and levers is the owner's wish from milestone 7. All keys can be rebound, and the GDD layout for mouse and space bar is a one-click preset. Opening the inventory or menu pauses the game.

## 7. Combat rules

- **Telegraphs.** Every enemy attack has a wind-up pose, a sound, and for area attacks a ground marker. Minimum warning is 0.35 s for light attacks and 0.7 s for heavy ones.
- **Attack tokens.** Only so many enemies attack at once: 3 at the beginning and up to 6 at the end of the game, together with 2 to 4 who throw. The others circle. This keeps crowds readable. The number follows the difficulty of the level.
- **Hit reactions.** Light hits flinch weak enemies. Strong enemies have poise, and heavies break it.
- **Hit-stop.** 40 ms on light hits, 90 ms on heavies, 140 ms on kills of elites. Only the two fighters freeze, not the room.
- **Mercy window.** After being hit, the player is invulnerable for 0.5 seconds.
- **Friendly fire.** Traps, explosives and mine carts hurt enemies too. Luring enemies into them is a real tactic.
- **Guarding.** A Timber Guard blocks everything light from the front (150 degrees). A heavy attack, an explosion or a trap breaks the guard for 3.2 seconds. During and after its own attack it is open.
- **Life steal [feedback after 0.11.6].** Every blow gives back a small share of its damage as health: 2 % for one enemy, 3.5 % for two, 4 % for three, and less and less for each one after that, 5 % at most. A small green number shows it. So a crowd helps a hero who fights on, but nobody heals to full in the middle of one. The exact shares of each class are in [BALANCE.md](BALANCE.md#classes).
- **Throwing.** An enemy thrown against rock takes extra damage and is dazed for a moment.
- **Elites** stagger for a shorter time, so they cannot be held down forever.

### Carts that stand around

**[feedback after 0.11]** They are a weapon that everybody can use once.

- `F` or a heavy blow or an explosion sends one off. Light blows only make it ring. Before that, pale arrows on the ground show its way.
- It rolls away from whoever pushes it, straight ahead or along its rails, and never against a wall right behind it. It runs over enemies like the carts that move on their own. The hero is only pushed aside.
- At the end it falls apart. There is always a little gold in it, sometimes a gem, a potion or scraps. What is in it does not change by loading the game again. A cart that is broken stays broken.
- Two or more in every level of the Old Mine, one or more in the Frost Caverns, none in the levels of bosses. They stand where they have at least 7 m of free way, if possible with a group at its end, and never close a way.
- A tilted cart, and the one in the village, can only be searched.

### Traps

| Trap         | Warning                                                   | Rule                                                                                                                                                          |
| ------------ | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Floor spikes | click, plate lights up red, 0.6 s                         | Triggered by the player or a thrown enemy. Whoever keeps walking is safe. Not for flyers                                                                      |
| Mine cart    | rails glow and sing, a bell, 1.6 s                        | Crosses the room every 8 to 13 s while enemies are alive. Hits harder than anything else. Comes out of a dark chamber behind bars and vanishes in another one |
| Falling rock | dust and trickling stones, red circle, 1.25 s             | Only under cracked ceiling, and only during fights                                                                                                            |
| Powder keg   | hit: it rolls, hisses and glows for 1 s with a red circle | Never explodes at once. Lights other kegs. New kegs stand ready in every wave                                                                                 |

Enemies take roughly twice the damage the player takes from the same trap.

### Status effects

| Element | Effect                                                                   |
| ------- | ------------------------------------------------------------------------ |
| Frost   | Chill slows by 30 %. At full build-up the target freezes for 1.2 s.      |
| Fire    | Burn deals damage over 3 s and spreads if a burning enemy dies.          |
| Poison  | Stacks up to 5 times. Slow, but ignores armour.                          |
| Shadow  | Marks the target. The next heavy hit consumes the mark for burst damage. |

The hero suffers from them as well. Cold is the first: every icy blow makes the hero slower, by up to 38 %. At the end the hero stands still in ice for 1.1 s. Pressing keys breaks out sooner, and afterwards nothing can freeze the hero for 4.5 s. Fires and potions drive the cold out. Fire is the second: burning clothes hurt for 2.2 seconds, and the wind of a dash puts them out.

## 8. The hero

### Who goes down there **[feedback after 0.11.6]**

A new game begins with one screen for everything: a class on the left, the hero in the middle, body and face on the right. "Surprise me" chooses at random, and whoever has no wishes simply goes down as the one who stands there. The earlier answer to **[Q9]**, one fixed hero, no longer counts.

- **Body:** male or female, and four builds (lean, strong, broad, stout). They are looks only, nobody is stronger for it.
- **Face:** six faces for each body, nine skins (three of them not quite from this world), ten hairstyles, ten hair colours, six beards for everybody, eyes, and marks like scars or paint.
- The helmet can be hidden. The red hood and cape always stay, so nobody loses sight of the hero.

### Classes

| Class     | Weapon       | Armour  | From the first day on                                           | Demands             |
| --------- | ------------ | ------- | --------------------------------------------------------------- | ------------------- |
| Knight    | Longsword    | Plate   | The armour holds off one blow completely, every 20 seconds      | Easy to learn       |
| Templar   | War hammer   | Vows    | Heavy attacks shake the ground a second time                    | Easy to learn       |
| Barbarian | Greatsword   | Furs    | An unbroken combo gets faster and faster                        | Takes some practice |
| Viking    | Twin hammers | Scales  | The less health is left, the harder the blows                   | Takes some practice |
| Assassin  | Twin daggers | Leather | The first hit after a dash is stronger, and the most life steal | For quick hands     |
| Lancer    | Spear        | Mail    | A dash at the last moment slows everything else                 | For quick hands     |

- The class stays for the whole game. Each has its own stance, combo and heavy attack. The heavy attack of the Viking sends copies of light around the hero for 1 to 5 seconds, longer with every stage. The same key again calls them back **[feedback after 0.11]**.
- **The short sword is gone.** Six weapons are left, one for each class.

### Gear

**There is no random loot [feedback after 0.11.6].** No bag, no rarities, nothing to compare. The hero has six pieces, wears them from the first minute to the last, and makes them better in two ways:

| What               | Where                                      | Costs                                          | Gives                                                                                 |
| ------------------ | ------------------------------------------ | ---------------------------------------------- | ------------------------------------------------------------------------------------- |
| A **step**, 1 to 5 | At every campfire                          | Scraps, and cores for the last two steps       | A little more of everything. The metal gets brighter                                  |
| A new **stage**    | At Runa's forge, first level of each stage | Gem shards, and the pattern of the boss before | A new look for this stage, a new power, and its element. Counts as much as four steps |

- **Scraps** come from everybody, chests and crates. **Cores** come from elites, champions, special levels and bosses.
- **The first set is what the hero brought along.** After the Foreman it becomes one of the jungle, after the Ancient Root one of the ice, and so on. The armour takes on what grows there: leaves, ice, embers, bone. The weapon becomes a new one each time.
- **Powers.** Every new stage of the weapon brings one, and every new stage of the whole armour another. The earlier ones stay. All 24 weapons and all powers are in [CONTENT.md](CONTENT.md#classes-and-gear).
- `E` opens the hero: six pieces with their steps, attributes, and costumes. It pauses the game.
- **Costumes** are for fun and do nothing: a hen on the head, tiny wings, a key in the back. They come from the trader and from hidden places, lie over the armour and can be taken off at any time.

## 9. Progression

- XP comes from enemies, bosses, seals, secrets and new places. Since 0.12 there are more enemies, so each one brings less. Levelling up gives 1 stat point and heals 15 %.
- At a campfire all points can be taken back for free, so nobody is punished for trying things.
- A hero leaves the first layer with level 11 and the fifth with about level 33. The highest level is 50, for the end of all ten layers.

| Attribute  | Per point               | Soft limit                    |
| ---------- | ----------------------- | ----------------------------- |
| Strength   | +3 % physical damage    | half effect after 20          |
| Vitality   | +5 % maximum health     | half effect after 20          |
| Agility    | +0.8 % movement speed   | +20 % total                   |
| Dexterity  | +0.6 % critical chance  | 60 % critical chance in total |
| Resistance | +0.6 % damage reduction | 60 % reduction in total       |

There is no skill tree. Abilities come from the class and from its gear.

## 10. Merchant

A rare, memorable encounter: a hooded trader with a mole-drawn cart. Nobody knows how they got in. **They sell no weapons and no armour [feedback after 0.11.6]**, only scraps, cores, up to 2 potions, and three costumes that nobody needs. This is what gold is for.

The first meeting is always near the entrance, later in every second level. After three rests the trader is somewhere else with new goods. A teal cart on the map shows the place, once the hero has been there. Enemies do not follow the hero to the cart, as at a burning fire.

## 11. Death, gold and saving

- **Wanderer** is the normal game **[Q21]**. Two kinds of failing **[feedback after 0.11.6]**:
  - **Beaten by enemies:** the hero wakes at the beginning of the level. Level, gear, map, chests and broken seals stay. The mine keeps a quarter of the gold, and groups with somebody left return.
  - **Failed at a trap, a jump or a riddle:** the hero stands at the entrance of that room again, and its machines are as they were in the beginning. A fall costs 6 % of health, a deadly trap leaves at least half of it, a wrong answer costs nothing. Nothing else is lost.
- **One life** is the hard mode for players who want the original rule of the GDD: a death ends the game and deletes the save. There a deadly trap is deadly.
- Gold buys scraps, cores, potions and costumes from the trader. Nothing else.
- There is one game at a time, and "Continue" in the title menu. The game saves every 20 seconds, after everything important and when the page closes. Nobody has to think about it. Enemies that were beaten stay beaten.
- Closing the page on the death screen does not avoid the loss.

## 12. Story [Q10, Q11]

> The villagers dug too deep. They awakened an evil spirit that haunts the mines. Put it to rest to clear the mines.

The story stays this simple. It is told through the opening, a few villagers' lines, short notes in the mine, and the bosses.

- **Opening:** four pictures of the village at night, 26 seconds, skippable at any time. It shows the houses, the graves, the nailed boards of the mine, and the hero who comes up the road.
- **Mine entrance:** the village Ashfold, a small playable area. Three villagers tell what they know, one sentence at a time. Breaking the boards teaches the first blows. The entrance collapses when the hero steps in.
- **What happened:** nine miners followed a rich vein and broke into an ancient tomb. Golden **grave seals** kept the spirit inside asleep. Each of the nine took one and ran. The spirit woke, and now it haunts everything in the mountain. The purple crystals are its presence growing through the rock. Every one of the nine died in another layer.
- **One layer, one miner.** The nine keepsakes of a layer belong to the miner who died there: things that person owned, in the order of a life. They answer who this was, why they took the seal, and how it ended. The page "The Nine" in the menu keeps them all.
- **Bosses:** each boss has killed the miner of its layer and keeps their seal. The seal opens the last gate of the layer, and all of them are needed at the tomb. The first miner is the Foreman himself.
- **The Unquiet One:** the spirit itself. It cannot be killed, only put to rest. When its strength is broken, the player sets the seals back into the tomb while it lashes out one last time. Today there are five seals for five layers. With each new layer the tomb gets one more place, until there are nine.
- **Ending:** the last seal closes. The purple light goes out layer by layer, the workers' souls leave the mine, and morning comes to the village. One ending, 84 seconds long, skippable at any time. It is the only morning in the game. Afterwards the names of those who made the game pass by, then the page with the numbers.
- **After the ending** the saved game goes on in the last chamber, for everything that is still undiscovered. Violet light and enemies are there again, because the game needs them, and a line says so: not everybody down there has heard of it yet. In a new game the three villagers have dreamt of the end.

The spirit is evil. There is no twist that excuses it.

## 13. Interface

- HUD: health, dash, potions and the grave lantern in the lower left corner, minimap with the name of the place, the level, what its door still wants, and gold in the upper right corner. A thin line under the health shows the way to the next character level. Elites and bosses have a bar at the top.
- Minimap and map show only what the hero has seen.
- **The map key has three steps** **[feedback after 0.11]**: the sheet of paper with all signs explained, while the game waits. Then a big clear map in the lower middle of the screen, while the game goes on. Then nothing. The clear map moves along with the hero, shows about 140 m from left to right, takes no clicks and hides while somebody speaks. Escape closes the sheet without the clear map.
- **Lessons:** nothing is explained before it is needed. A lesson is one line with the right keys, one at a time: walk, attack, heavy attack, dash, breaking a guard, potion, camp, map, quest log, gear, starting a room again. It disappears when the player has done it, and is never shown again. The first big blow of a miner comes in slow motion, so there is time to read. Lessons can be switched off or started again in the settings.
- **Records** in the title menu: time, games, slain, deaths and highest level over all games, the best victories over each boss, and practice.
- **Time played** at the bottom of the settings **[feedback after 0.11]**: everything over all games, with the village and the menus of the hero, without the title and the pause. The records show the time in the mine, which stands still in every menu.
- **Every message is shown once** **[feedback after 0.11]**. When another screen covers it, it is gone. That is also true for somebody who says thank you: their reward stays there. Only a request that is not finished goes on afterwards.
- **The hero has a voice [feedback after 0.11.5].** Small sounds for blows, dashes, wounds, falls and landing, and now and then a short remark above the head: when they get wet or cold, when moss or snow of the next stage shows up, after a big fight, at a trap that nearly got them. There are 66 occasions with several lines each, at most one every 13 to 26 seconds, never in the way of somebody who has a request. Remarks can be switched off in the settings.
- **The Nine** in the pause menu: every miner with the keepsakes that were found, and grey places for those that are missing.
- **After each boss** a page sums up the journey. After the last one comes the ending.
- **Between two levels** the picture turns black for two to four seconds and tells the name of the layer and the number of the level.
- Screens: title, opening, settings, records, The Nine, credits, camp, map, passage, found keepsake, inventory and character, merchant, pause, death, ending.
- Style: dark, calm and warm, see ART_DIRECTION.md. Every text is readable at 1280 x 720.
- Language: English only **[Q8]**. All text still lives in one place, so a translation stays possible.
- Accessibility: key rebinding, shake and flash sliders, text size, high-contrast telegraphs, separate volume sliders.

## 14. Not in 1.0

Multiplayer, accounts, cloud saves, leaderboards, skill trees, mobile and touch, gamepad **[Q18]**, and the Electron build, which follows after 1.0.
