# Game Design

The full design for version 1.0. It expands the friend's [GDD 0.4](gdd/GDD-0.4-original.de.md), which stays unedited as the source.

- Lines the GDD marks **"Entscheidung"** (decision) are fixed. Changing one needs the owner's approval.
- Numbers the GDD calls "zunächst" or "vorläufig" are starting values, tuned by playtesting.
- Choices marked **[Qn]** were confirmed by the owner in [USER_QUESTIONS.md](../USER_QUESTIONS.md).
- Enemies, bosses, items and rooms are in [CONTENT.md](CONTENT.md). Formulas and numbers are in [BALANCE.md](BALANCE.md).

## 1. The experience

You enter a cursed mine alone, and the way back collapses. Every room locks you in with whatever lives there. You win by reading attacks, chaining your combo and dashing at the right moment. What you find decides how you fight. If you die, everything is gone.

Design pillars, in priority order. When two ideas conflict, the higher one wins.

1. **Combat feel.** Every input answers within a frame or two. Hits have weight: hit-stop, knockback, sparks, sound.
2. **Fair danger.** Every attack is announced. A death should make the player think "my mistake".
3. **Loot that changes how you play**, not only bigger numbers.
4. **Atmosphere.** Dark, warm torchlight against cold curse-light. Each layer is instantly recognisable.
5. **Respect for time.** Fast restarts, resumable runs, no filler rooms.

What we take from the three games the owner named **[Q7]**:

| Game                 | We take                                                                                      | We leave out                    |
| -------------------- | -------------------------------------------------------------------------------------------- | ------------------------------- |
| Hades                | Instant response, dash as the core defence, clear enemy warnings, short stories between runs | Permanent upgrades              |
| Diablo               | Gothic mood, light in darkness, item rarities and affixes, the joy of a drop                 | Clicking to move, skill trees   |
| The Binding of Isaac | One screen per room, locking doors, secret rooms, items that combine in surprising ways      | Pixel humour, unexplained items |

## 2. Words we use

The GDD uses "Level" for both dungeon stages and character level, so code and docs use separate words.

| Concept                        | Code and docs  | German GDD | In the game     |
| ------------------------------ | -------------- | ---------- | --------------- |
| One themed region (10 stages)  | `layer`        | Ebene      | Layer           |
| One stage inside a layer       | `floor` (1-10) | Level      | Level           |
| One screen of a floor          | `room`         | Raum       | Room            |
| Character progress             | `charLevel`    | Stufe      | Character level |
| Total stages from the entrance | `depth` (1-50) | Tiefe      | Depth           |

## 3. Structure of a run

```
Title -> mine entrance (villagers, tutorial hints) -> entrance collapses
  -> Layer 1 Old Mine          floors 1-9, floor 10 = Cursed Foreman
  -> Layer 2 Frost Caverns     floors 1-9, floor 10 = Frost Warden
  -> Layer 3 Lava Chambers     floors 1-9, floor 10 = Flame Colossus
  -> Layer 4 Enchanted Jungle  floors 1-9, floor 10 = Ancient Root
  -> Layer 5 Origin of the Curse  floors 1-9, floor 10 = The Unquiet One
  -> ending, run summary
Death anywhere -> run summary -> title. The run save is deleted.
```

- **Scope [Q3]:** five layers, 50 floors. The GDD needs an ending ("find the origin of the curse"), so the Origin layer is part of 1.0. The Abandoned Temple and Shadow World are candidates for later updates.
- **Length [Q4]:** a winning run takes about 2.5 to 3.5 hours. A floor takes about 3 to 4 minutes, a layer about 30 to 40 minutes including its boss. This is an estimate until we can measure real runs. Runs can be paused and resumed at any time.

## 4. Floors and rooms

### Floor generation

1. Pick a room count from the floor's plan (table below).
2. Lay a critical path from start to exit on a logical grid using a seeded random walk.
3. Attach branches for treasure, trap, elite, merchant and secret rooms.
4. Pick a handmade template for each cell that matches its doors, type, layer and floor range. Never repeat a template within a floor, and avoid the last six used.
5. Mirror templates horizontally or vertically for variety.
6. Fill each template's anchors: enemies from the encounter budget, chests, traps, props.
7. Validate: every room reachable, every door matched, no anchor blocked. If a check fails, retry with the next sub-seed.

The same seed always produces the same floor. This makes bugs reproducible and saves small.

### Floor plan inside every layer

| Floor | GDD intent                | Rooms (total) | Special rule                               |
| ----: | ------------------------- | ------------: | ------------------------------------------ |
|     1 | Entry, simple enemies     |             5 | One chest, no traps                        |
|     2 | More enemies, first traps |             6 | Trap room can appear                       |
|     3 | Stronger enemies          |             7 | Third enemy type joins                     |
|     4 | Treasure or elite room    |             8 | Guaranteed treasure **or** elite room      |
|     5 | Harder section            |             8 | Two-wave encounters begin                  |
|     6 | New enemy types           |             8 | Support and defender types join            |
|     7 | Harder traps              |             8 | Traps inside combat rooms                  |
|     8 | Elites and valuable loot  |             9 | Guaranteed elite room with a special chest |
|     9 | Boss preparation          |             6 | Guaranteed healing spring before the exit  |
|    10 | Boss                      |             2 | Antechamber and arena                      |

### Room types

| Room     | What happens                                                                                    |
| -------- | ----------------------------------------------------------------------------------------------- |
| Normal   | Doors lock, one to three waves, doors open.                                                     |
| Treasure | One or two chests, sometimes guarded or cursed.                                                 |
| Trap     | A movement challenge with a chest at the end. Doors stay open.                                  |
| Elite    | One elite with an escort. Always drops equipment.                                               |
| Merchant | Safe room, 4 to 6 goods. Rare: about 7 % per floor from floor 2, never twice in one layer.      |
| Secret   | Hidden behind a cracked wall that a heavy attack breaks. A faint draught of dust gives it away. |
| Boss     | Unique arena per layer.                                                                         |

**Challenges.** The GDD awards XP for "completing challenges" without defining them. Some rooms hold a **Cursed Altar**. Accepting it adds a condition to the next combat room (for example no hits taken, 40 seconds, or enemies enraged) for bonus XP and a better chest.

### Doors

- The room locks once the player is clear of the doorway, so nobody is hit while still walking in.
- Enemies appear with a visible spawn effect and cannot attack for 0.6 seconds.
- After the last enemy dies, the doors open with a clear sound and light.
- Cleared rooms stay cleared. The player can walk back within a floor, but never up to an earlier floor.
- An exit shaft leads down. The boss drops a key item that opens the gate to the next layer.

## 5. Camera

- Perspective camera, fixed per room, tilted about 60 degrees **[Q1]**. It never follows the player and never zooms.
- Every room fits the 16:9 safe area. The playable maximum is 22 x 13 m. Wider or taller windows show more rock around the room, never less of the room.
- Moving between rooms slides the camera over in 0.45 seconds.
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
- These values are for the longsword. Every weapon class has its own timing and shape.

### Heavy attack

0.38 s wind-up, 220 % damage, strong knockback, wide arc, breaks guards and cracked walls. It can end a light combo. It cannot be cancelled except by dashing.

### Potions

- Start with 1, carry at most 3. Each restores 35 % of maximum health over the 0.9 s drink animation.
- Normal enemies drop one in 3 % of cases, elites in 20 %.
- The player moves at 40 % speed while drinking and can be hit. A hit does not cancel the potion. A dash does, and only the part already drunk counts.

### Controls [Q6]

| Action       | GDD proposal | Our default  |
| ------------ | ------------ | ------------ |
| Move         | WASD         | WASD         |
| Light attack | Left mouse   | Left mouse   |
| Dodge        | Right mouse  | Space        |
| Heavy attack | Space        | Right mouse  |
| Potion       | not defined  | Q            |
| Interact     | E            | E            |
| Inventory    | I            | I (also Tab) |
| Map          | not defined  | M            |
| Menu         | ESC          | ESC          |

All keys can be rebound, and the GDD layout is a one-click preset. Opening the inventory or menu pauses the game.

## 7. Combat rules

- **Telegraphs.** Every enemy attack has a wind-up pose, a sound, and for area attacks a ground marker. Minimum warning is 0.35 s for light attacks and 0.7 s for heavy ones.
- **Attack tokens.** At most 2 melee and 2 ranged enemies attack at once (3 and 2 from layer 3). The others circle. This keeps crowds readable.
- **Hit reactions.** Light hits flinch weak enemies. Strong enemies have poise, and heavies break it.
- **Hit-stop.** 40 ms on light hits, 90 ms on heavies, 140 ms on kills of elites. Only the two fighters freeze, not the room.
- **Mercy window.** After being hit, the player is invulnerable for 0.5 seconds.
- **Friendly fire.** Traps, explosives and mine carts hurt enemies too. Luring enemies into them is a real tactic.
- **Guarding.** A Timber Guard blocks everything light from the front (150 degrees). A heavy attack, an explosion or a trap breaks the guard for 3.2 seconds. During and after its own attack it is open.
- **Throwing.** An enemy thrown against rock takes extra damage and is dazed for a moment.
- **Elites** stagger for a shorter time, so they cannot be held down forever.

### Traps

| Trap         | Warning                                                   | Rule                                                                                     |
| ------------ | --------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Floor spikes | click, plate lights up red, 0.6 s                         | Triggered by the player or a thrown enemy. Whoever keeps walking is safe. Not for flyers |
| Mine cart    | rails glow and sing, a bell, 1.6 s                        | Crosses the room every 8 to 13 s while enemies are alive. Hits harder than anything else |
| Falling rock | dust and trickling stones, red circle, 1.25 s             | Only under cracked ceiling, and only during fights                                       |
| Powder keg   | hit: it rolls, hisses and glows for 1 s with a red circle | Never explodes at once. Lights other kegs. New kegs stand ready in every wave            |

Enemies take roughly twice the damage the player takes from the same trap.

### Status effects

| Element | Effect                                                                   |
| ------- | ------------------------------------------------------------------------ |
| Frost   | Chill slows by 30 %. At full build-up the target freezes for 1.2 s.      |
| Fire    | Burn deals damage over 3 s and spreads if a burning enemy dies.          |
| Poison  | Stacks up to 5 times. Slow, but ignores armour.                          |
| Shadow  | Marks the target. The next heavy hit consumes the mark for burst damage. |

## 8. Equipment and inventory

- Slots: weapon, helmet, chest, gloves, trousers, boots, accessory 1, accessory 2.
- Worn equipment is visible on the character.
- Weapon classes **[Q12]**: shortsword, longsword, greatsword (GDD), plus twin daggers, war hammer and spear. Each has its own combo.
- Armour weights: leather (speed, crit), chain (balanced), heavy (armour, slower dash recovery).
- Affixes by rarity: Common 0, Uncommon 1, Rare 2, Epic 3, Legendary 3 plus a unique effect.
- The bag holds 24 items. Potions, gold and keys do not use space.
- Tooltips compare with the equipped item and show the change in damage and survivability.
- Unwanted items can be broken down for a little gold anywhere, or sold to a merchant for more.
- Rarity is shown by colour **and** by border shape and name, so it works for colour-blind players.

## 9. Progression

- XP comes from enemies, bosses, first visits to special rooms, and challenges. Levelling up gives 1 stat point and heals 15 %.
- A typical winning run ends around character level 29.

| Attribute  | Per point               | Soft limit                    |
| ---------- | ----------------------- | ----------------------------- |
| Strength   | +3 % physical damage    | half effect after 20          |
| Vitality   | +5 % maximum health     | half effect after 20          |
| Agility    | +0.8 % movement speed   | +20 % total                   |
| Dexterity  | +0.6 % critical chance  | 60 % critical chance in total |
| Resistance | +0.6 % damage reduction | 60 % reduction in total       |

There are no classes and no skill tree. Abilities come from equipment.

## 10. Merchant

A rare, memorable encounter: a hooded trader with a mole-drawn cart. Nobody knows how they got in. They sell equipment, accessories, one special item and up to 2 potions, and buy items for gold. Prices make the player choose one good thing, not everything.

## 11. Death, records and saving

- Permadeath: a death deletes the run save at once, before the death animation finishes.
- The summary shows depth, time, killer, best item and character level. "New run" starts in under 3 seconds.
- Permanent statistics (GDD): deepest layer, bosses defeated, total play time, number of runs, highest character level. We add enemies killed, wins, fastest win and deaths by enemy type.
- Permanent progress never makes the player stronger.
- The run saves on entering and clearing a room, on every inventory change, and when the page closes. Quitting in the middle of a fight resumes at that room's entrance with the current health and potions, and the fight restarts. Quitting is therefore never a way out of damage.

## 12. Story [Q10, Q11]

> The villagers dug too deep. They awakened an evil spirit that haunts the mines. Put it to rest to clear the mines.

The story stays this simple. It is told through the opening, a few villagers' lines, short notes in the mine, and the bosses.

- **Opening:** a short, skippable in-engine scene. A village at night, a light in the old mine, missing workers. The hero volunteers.
- **Mine entrance:** a small playable area with two or three villagers. Their lines change with the player's records. The entrance collapses when the hero steps in.
- **What happened:** the miners followed a rich vein and broke into an ancient tomb. Four **grave seals** kept the spirit inside asleep. The miners took them. The spirit woke, and now it haunts everything in the mountain. The purple crystals are its presence growing through the rock.
- **Bosses:** the spirit's strongest servants. Each guards one grave seal. A seal opens the way to the next layer, and all four are needed at the tomb.
- **The Unquiet One:** the spirit itself. It cannot be killed, only put to rest. When its strength is broken, the player sets the four seals back into the tomb while it lashes out one last time.
- **Ending:** the last seal closes. The purple light goes out layer by layer, the workers' souls leave the mine, and morning comes to the village. One ending, about a minute long.

The spirit is evil. There is no twist that excuses it.

## 13. Interface

- HUD: health, potions, dash cooldown, gold, XP, minimap, depth, boss health bar. Health, potions and dash are in the middle of the bottom edge, the rest stays in the corners. The camera keeps the hero above the bar.
- Screens: title, settings, inventory and character, map, merchant, pause, records, run summary, credits.
- Style: carved iron and bone with red light from below, see ART_DIRECTION.md. Every text is readable at 1280 x 720.
- Language: English only **[Q8]**. All text still lives in one place, so a translation stays possible.
- Accessibility: key rebinding, shake and flash sliders, text size, high-contrast telegraphs, separate volume sliders.

## 14. Not in 1.0

Multiplayer, accounts, cloud saves, leaderboards, permanent upgrades, skill trees, mobile and touch, gamepad **[Q18]**, and the Electron build, which follows after 1.0.
