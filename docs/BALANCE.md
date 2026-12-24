# Balance

Start values and formulas. All of them live in `src/content`, never scattered through code. Every change from playtesting is logged in the table at the end.

## Difficulty

The GDD gives a factor `f` for each of ten floors and asks for a rising base per layer. Since 0.10 this is exactly what the game has: each layer has ten levels, and level n uses the factor of floor n. The tenth is the boss.

| Level |   1 |   2 |   3 |   4 |   5 |   6 |   7 |   8 |   9 |  10 |
| ----- | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: |
| `f`   | 1.0 | 1.2 | 1.4 | 1.6 | 1.8 | 2.0 | 2.2 | 2.4 | 2.7 | 3.2 |

**Problem:** using `f` directly on health and damage would make level 10 enemies more than three times as strong as level 1 enemies, then drop back at the next layer. **Solution:** `f` mainly controls _how many and which_ enemies appear, and each layer has its own base and rise. Every layer begins a little below the end of the one before, so the first steps in a new world feel lighter, and rises beyond it.

```
health(layer, level)  = base * (1 + rise * (f - 1))       STRENGTH in content/balance.ts
damage(layer, level)  = base * (1 + rise * (f - 1))
budget of a group     = 3.4 + 0.75 * level                LEVEL in content/levels/numbers.ts
                        times 1.4 + 0.07 * level in the open, 1.15 + 0.035 * level in special fights
                        times 0.7 around a strong one
```

| Layer | Health: base, rise | from level 1 to 10 | Damage: base, rise | from level 1 to 10 |
| ----: | ------------------ | ------------------ | ------------------ | ------------------ |
|     1 | 1.00, 1.25         | 1.00 to 3.75       | 1.15, 1.60         | 1.15 to 5.20       |
|     2 | 3.30, 0.67         | 3.30 to 8.16       | 4.50, 0.30         | 4.50 to 7.47       |
|     3 | 8.20, 0.34         | 8.20 to 14.33      | 6.90, 0.142        | 6.90 to 9.06       |
|     4 | 14.50, 0.255       | 14.50 to 22.63     | 9.30, 0.124        | 9.30 to 11.84      |
|     5 | 24.50, 0.24        | 24.50 to 37.44     | 13.20, 0.142       | 13.20 to 17.32     |
|     6 | 37.50, 0.25        | boss only          | 17.30, 0.15        | boss only          |

The ends are the same as in 0.9, so the bosses did not change. The beginnings are higher, because a hero now walks through ten levels before each boss and arrives stronger.

Groups with an elite spend the budget on one elite (normal cost times 3) plus an escort. In a special fight at most 11 enemies are active at once, the rest arrives in later waves.

## Levels

| Thing                    | Value                                                                                                    |
| ------------------------ | -------------------------------------------------------------------------------------------------------- |
| Caves                    | 5 in levels 1 and 2, then 6. The handmade places are among them                                          |
| Strong ones per level    | 2 in level 1, 3 in levels 2 and 3, 4 in levels 4 to 6, 5 from level 7 on. Champions count                |
| A strong one             | An elite with 1.45 to 2.8 times the health of an elite and 1.12 to 1.32 times its size. Light kinds gain more |
| Their kind               | By chance, the heavier the likelier, but never a rat, a frostling or somebody who only helps others      |
| Groups                   | 2 in each cave, 2 in a handmade place that visits the level                                              |
| Trader                   | At the beginning of every second level                                                                   |
| Time (automatic players) | 2 to 4 minutes for level 1 of a layer, 6 to 12 for level 9, about 50 for a layer without its boss        |

A traveller knows every way and never looks around, so a person needs clearly longer.

## Player power

```
item base value = base * (1 + 0.075 * (itemLevel - 1))      itemLevel = depth, 10 * (layer - 1) + level
XP to next level = round(30 * charLevel ^ 1.28)
XP per kill      = 0.9 * cost * layerXP * (1 + 0.05 * (depth - 1))      layerXP = [1, 1.8, 2.2, 2.7, 3.2, 3.6]
                   elites 3 times, champions 14 times
XP for finding   = new place 12, keepsake 15, secret chamber 15, seal 60, boss 450
armour reduction = armour / (armour + 60 + 14 * depth)
total reduction  = capped at 60 %
critical hit     = 160 % damage
affix value      = from + (to - from) * ((itemLevel - 1) / 49) ^ 0.6, +-15 %, times 1.08 / 1.18 / 1.25 from Rare on
price            = 22 / 48 / 115 / 270 / 560 by rarity, +12 % per item level. Selling 25 %, breaking down 10 %
step at a fire   = 40 * step ^ 1.25, five steps in each layer: 40 gold for the first, 300 for the fifth, 2240 for number 25
```

Enemies give less than half of the experience of 0.9, because there are about four times as many of them.

| At the end of layer        |    1 |    2 |    3 |    4 |    5 |
| -------------------------- | ---: | ---: | ---: | ---: | ---: |
| Level of the hero, planned |   11 |   18 | 23.5 | 28.5 |   33 |

## Targets

| Measure                              | Target                                                          |
| ------------------------------------ | --------------------------------------------------------------- |
| Swarm enemy                          | 1 to 2 light hits                                               |
| Normal enemy                         | one full combo                                                  |
| Defender                             | 6 to 8 hits, or a heavy and a combo                             |
| Elite                                | 12 to 18 seconds                                                |
| Boss                                 | 2 to 3 minutes in layer 1, rising to 4 in layer 5               |
| Normal hit on the player             | 8 to 14 % of health                                             |
| Strongest announced attack           | at most 35 % of health                                          |
| First boss reached / beaten **[Q5]** | about run 2 to 3 / run 4 to 8 for a player used to action games |

Nothing kills a player with more than 40 % health in one hit.

## Traps and explosions

Before layer scaling. Warning is the time from the first sign to the damage.

| Danger            | Warning | Radius | Player | Enemy |
| ----------------- | ------: | -----: | -----: | ----: |
| Floor spikes      |   0.6 s |  plate |     14 |    24 |
| Mine cart         |   1.6 s | 0.95 m |     22 |    60 |
| Falling rock      |  1.25 s | 1.45 m |     18 |    34 |
| Powder keg        |     1 s |  2.7 m |     26 |    48 |
| Dynamite          |   1.4 s | 1.75 m |     16 |    30 |
| Dynamite returned |       - | 1.75 m |      - |    60 |
| Volatile charge   |   1.3 s |  1.6 m |     13 |    22 |
| Thrown into rock  |       - |      - |      - |     8 |

Explosions do 60 % of their damage at the rim. A lit keg that touches another lights it after 0.14 s.

## The Old Mine

All numbers are in `src/content/realm.ts`.

| Thing             | Value                                                                                                                                                                                        |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Packs             | 28 spots with about 200 enemies, and more in each special fight                                                                                                                              |
| Hordes            | At most 8 stand around, 14 fight at a time, groups of up to 4 climb out every 2.2 s                                                                                                          |
| Attackers at once | 2 up to depth 1, 3 up to 4, then 4. Throwers 2, from depth 6 on 3                                                                                                                            |
| Sight             | 9 m to the front, 4.2 m behind. A call reaches 8 m. 0.45 s until they run                                                                                                                    |
| Giving up         | 26 m from home, or 5 s without a way to the hero                                                                                                                                             |
| Gold from enemies | 40 % carry any: rat 1, bat 2, miner 4, Powder Man 5, guard and bearer 8. Elites 6 times                                                                                                      |
| Gold from chests  | 22 to 34, strongboxes 70 to 95. Each depth adds 12 %                                                                                                                                         |
| Lost with a death | 25 %                                                                                                                                                                                         |
| Blade and armour  | Five steps in each layer: 40, 80, 140, 220, 320, then 420, 560, 720, 900, 1100, then 1300, 1550, 1800, 2100, 2400, then 2800, 3200, 3600, 4100, 4600, then 5200, 5800, 6500, 7300, 8200 gold |
| Each step         | +6 % damage. -5 % damage taken in layer 1, -2.5 % in layer 2, -2 % in layer 3, -1.5 % in layer 4, -1.2 % in layer 5                                                                          |
| Keepsake          | +5 health                                                                                                                                                                                    |

**Automatic travellers, version 0.4** (`node tests/tools/balance.ts [skill] [seed] [style] [short]`): six styles with their own weapon, armour and attributes put on what they find and walk to 33 goals from the first fire to the shaft.

| Style       | Weapon     | Armour  | Attributes                     |
| ----------- | ---------- | ------- | ------------------------------ |
| sword       | longsword  | chain   | strength, vitality             |
| juggernaut  | hammer     | plate   | vitality, resistance, strength |
| shadow      | daggers    | leather | dexterity, agility, vitality   |
| lancer      | spear      | chain   | strength, agility              |
| duelist     | shortsword | leather | strength, dexterity, vitality  |
| executioner | greatsword | plate   | strength, vitality             |

**Version 0.6, after the wish for hordes.** Nine journeys. In 0.5 there was one death in 24 journeys, and the way took 7 to 8 minutes. A traveller knows every way and never looks around, so a person needs several times as long.

| Style       | Skill | Time     | Deaths on the way | Tries for the Foreman          |
| ----------- | ----: | -------- | ----------------: | ------------------------------ |
| lancer      |   0.4 | 12.3 min |                 0 | 1                              |
| sword       |   0.4 | 18.3 min |                 3 | 3                              |
| juggernaut  |   0.4 | -        |                 - | gave up after 25 minutes there |
| executioner |  0.65 | 12.7 min |                 0 | 1                              |
| juggernaut  |  0.65 | 15.3 min |                 0 | 1                              |
| shadow      |  0.65 | 27.8 min |                 0 | 10                             |
| sword       |  0.65 | 32.6 min |                 0 | 10                             |
| duelist     |  0.65 | -        |                 - | gave up after 25 minutes there |
| lancer      |  0.65 | -        |                 - | gave up after 25 minutes there |

**The Foreman** (`node tests/tools/boss.ts`): nine heroes who collected their equipment in the mine on their own fight him three times each. Skill is the chance to notice a danger in time.

| Skill | Won      | Time of a victory |
| ----: | -------- | ----------------- |
|   0.3 | 3 of 27  | 1:52              |
|   0.6 | 6 of 27  | 2:03              |
|   0.9 | 16 of 27 | 2:26              |

For comparison, version 0.5: 4 of 16 at skill 0.5 and 21 of 24 at skill 0.8, in about 73 seconds.

Most attempts end in the last phase. A person learns between two attempts and a bot does not, so an average player should need a handful of attempts. His strongest blow takes 18 % of the health of a hero with what lies around in the mine, a cart or a rock 31 %.

**Weapons compared** (`node tests/tools/weapons.ts`, practice waves without other equipment): all classes deal 39 to 44 damage per second on paper. The bot gets furthest with greatsword and spear (wave 17 to 22) and least far with hammer and daggers (wave 12 to 16), because it does not use a second of stillness or a thrown blade as well as a person can.

**Automatic traveller, version 0.3** (the longsword without any equipment): it walks to 33 goals from the first fire to the shaft. It knows every way, so it needs only 7 to 8 minutes. It finds about 1200 gold, enough for 9 of the 10 steps. A careless one falls below 30 % health at every seal, but it never died, because it drinks in time. People will die more often.

## The Frost Caverns

Ice and cold are in `src/content/frost.ts`, the enemies in `frostEnemies.ts`.

| Thing           | Value                                                                                                        |
| --------------- | ------------------------------------------------------------------------------------------------------------ |
| Ice             | The hero needs 5 times as long to reach full speed and 9 times as long to stop. Whoever is thrown slides far |
| Cold            | Each blow adds 12 to 50 %. Up to 38 % slower. Begins to fade after 2.2 s                                     |
| Frozen          | At 100 % the hero stands still for 1.1 s. Every key press breaks off 0.16 s. Then 4.5 s safe from it         |
| Armour of ice   | Two plates. A heavy blow takes one, the end of a combo half of one, fire melts them. 30 % still gets through |
| Ice of a wraith | Holds everything off for 11 s. One hit on the wraith or one heavy blow breaks it                             |
| Frost vent      | Warns 0.95 s, blows 1.5 s over 5.4 m. Pushes with 3.4 m/s and freezes in a little over a second              |

**Who arrives here:** eight travellers who cleared the Old Mine came with level 10 to 11, 205 to 289 health, armour that holds off 36 to 51 %, and 116 to 186 damage per second. They left with level 16 to 19, 305 to 458 health and 254 to 457 damage per second.

| Style       | Skill | Time     | Deaths on the way | Tries for the Warden           |
| ----------- | ----: | -------- | ----------------: | ------------------------------ |
| sword       |   0.4 | 23.7 min |                 2 | 1                              |
| juggernaut  |   0.4 | 20.2 min |                 0 | 1                              |
| lancer      |   0.4 | -        |                 - | gave up after 25 minutes there |
| executioner |  0.65 | 16.7 min |                 0 | 1                              |
| sword       |  0.65 | 19.9 min |                 1 | 1                              |
| shadow      |  0.65 | 24.0 min |                 3 | 1                              |
| duelist     |  0.65 | 28.0 min |                 5 | 1                              |
| lancer      |  0.65 | 21.7 min |                 2 | 2                              |
| juggernaut  |  0.65 | -        |                 - | gave up after 25 minutes there |

These journeys were made with 9 damage for the Warden. She was easier than the Foreman, so she has 11.5 now.

**The Frost Warden** (`node tests/tools/boss.ts 0.3,0.6,0.9 4 2`): eight heroes with what they found on their own, four fights each.

| Skill | Won      | Time of a victory |
| ----: | -------- | ----------------- |
|   0.3 | 1 of 32  | 1:53              |
|   0.6 | 11 of 32 | 2:32              |
|   0.9 | 21 of 32 | 2:57              |

Nearly everybody who loses falls in the last phase. Her strongest blow takes 16 % of the health on average and 21 % at most.

## The Lava Chambers

Lava and fire are in `src/content/fire.ts`, the enemies in `lavaEnemies.ts`, the boss in `colossus.ts`. Damage is before layer scaling.

| Thing            | Value                                                                                              |
| ---------------- | -------------------------------------------------------------------------------------------------- |
| Lava             | 13 damage every 0.5 s, half speed. Enemies thrown in take 34 once and climb out                    |
| Burning ground   | 4 damage every 0.5 s, for 1 to 3.4 s. Harmless for the first 0.18 s                                |
| Burning clothes  | 2.4 damage a second for 2.2 s. A dash puts them out                                                |
| Flames of a wall | Every 3.9 s: warns 0.85 s, blows 1.15 s over 4.7 m, 13 damage. Enemies take 26                     |
| Geyser           | Rests 2.4 to 4.4 s, warns 1.2 s, then 17 damage within 1.5 m. Enemies take 40                      |
| Slab             | Holds 0.95 s after the first step, comes back after 4.5 s                                          |
| Twin hammers     | 14 damage, four blows. The whirl lasts 1 to 5 s by rarity, 1.9 turns a second, then a pause of 5 s |

**Who arrives here:** travellers who cleared the Frost Caverns come with level 16 to 18, 318 to 428 health and 330 to 515 damage per second. They reach the last fire with level 20 to 26, 335 to 620 health and 441 to 609 damage per second.

| Style       | Skill | Time     | Deaths on the way | Tries for the Colossus         |
| ----------- | ----: | -------- | ----------------: | ------------------------------ |
| lancer      |   0.4 | 15.6 min |                 2 | gave up after 25 minutes there |
| sword       |   0.4 | 18.7 min |                 4 | gave up after 25 minutes there |
| juggernaut  |   0.4 | 21.9 min |                 7 | gave up after 25 minutes there |
| executioner |  0.65 | 12.7 min |                 0 | 8                              |
| sword       |  0.65 | 15.8 min |                 1 | gave up after 25 minutes there |
| lancer      |  0.65 | 16.1 min |                 3 | 3                              |
| duelist     |  0.65 | 17.9 min |                 1 | 1                              |
| juggernaut  |  0.65 | 25.0 min |                 7 | 1                              |
| shadow      |  0.65 | 54.7 min |                47 | gave up after 25 minutes there |

**Known problem:** the shadow with daggers and leather falls again and again from depth 8 on. A short reach means standing in the fire, and leather holds off a quarter less than chain at this depth. A person can dash behind a golem and throw the daggers, and the bot cannot. Watch this in the playtest before changing the class.

**The Flame Colossus** (`node tests/tools/boss.ts 0.3,0.6,0.9 4 3`): eight heroes with what they found on their own, four fights each.

| Skill | Won      | Time of a victory |
| ----: | -------- | ----------------- |
|   0.3 | 3 of 32  | 2:39              |
|   0.6 | 9 of 32  | 2:28              |
|   0.9 | 21 of 32 | 2:55              |

About as hard as the Warden. Most attempts end in the second phase, when the lake rises. A blow takes 5 to 6 % of the health on average and at most 10 %, but there are many of them, and fire and lava cost as much as the slams. The Salamander Hide makes this fight clearly easier, as it should.

## The Enchanted Jungle

Poison, roots and everything that grows are in `src/content/wild.ts`, the enemies in `jungleEnemies.ts`, the boss in `ancientRoot.ts`. Damage is before layer scaling.

| Thing          | Value                                                                                                                                   |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Poison         | Works for 6.5 s after the last dose, never more than 40 % of all health at once. Clear water takes off 60 % of all health in one second |
| Green water    | A dose of 3.4 every 0.5 s, 62 % speed. A dash carries over it                                                                           |
| Vines          | Warn 0.62 s. They hold for 3.2 s or two blows, each press of the dash tears off almost half of one. Then 2.4 s safe from it             |
| Snapping plant | Warns 0.78 s, then 20 damage within 1.55 m. Enemies take 62                                                                             |
| Puffball       | Warns 0.85 s, bursts at once when struck. The cloud stays 4.6 s                                                                         |
| Dew flower     | Takes all poison away and gives back 7 % health. Full again after 24 s                                                                  |
| Healing ring   | 5.5 % health a second for her friends, 1.2 % for champions, for 5 s                                                                     |
| Seeds          | Become thornlings after 3.4 s. One step crushes them                                                                                    |
| Hidden enemies | Fade within 0.55 s, a blow keeps them visible for 2.1 s, leaves rustle every 1.5 m                                                      |

**Who arrives here:** travellers who cleared the Lava Chambers come with level 21 to 22, 421 to 624 health and 470 to 576 damage per second. They reach the last fire with level 25 to 28, 430 to 814 health and 848 to 1113 damage per second. The shadow needed so many attempts in the layer above that it is five levels ahead.

| Style       | Skill | Time     | Deaths on the way | Tries for the Ancient Root     |
| ----------- | ----: | -------- | ----------------: | ------------------------------ |
| lancer      |   0.4 | 19.5 min |                 5 | gave up after 25 minutes there |
| sword       |   0.4 | 14.8 min |                 1 | 5                              |
| juggernaut  |   0.4 | 25.8 min |                 5 | 4                              |
| executioner |  0.65 | 13.2 min |                 0 | 4                              |
| sword       |  0.65 | 16.3 min |                 0 | 2                              |
| lancer      |  0.65 | 18.5 min |                 3 | gave up after 25 minutes there |
| duelist     |  0.65 | 19.3 min |                 1 | gave up after 25 minutes there |
| juggernaut  |  0.65 | 25.8 min |                 3 | 1                              |
| shadow      |  0.65 | 28.7 min |                 9 | 1                              |

Most of them fall on the long way round to the lever of the Mirror Ponds, where Spitting Blooms stand in groups, and in the side room of the Mirror Ponds with the mossy rootwalker.

**The Ancient Root** (`node tests/tools/boss.ts 0.3,0.6,0.9 4 4`): eight heroes with what they found on their own, four fights each.

| Skill | Won      | Time of a victory |
| ----: | -------- | ----------------- |
|   0.3 | 3 of 32  | 2:27              |
|   0.6 | 5 of 32  | 2:42              |
|   0.9 | 25 of 32 | 3:45              |

Measured again in 0.9, because until then strong blows could push the tree away. As hard as the Colossus, but longer. Most attempts end in the second phase, when the green water rises. No blow takes more than 14 % of the health. Falling roots cost the most, above all heroes with daggers, who stand right beside the trunk: at skill 0.6 they lost all eight fights. Heroes with a hammer and plate win most often.

## The Origin of the Curse

Darkness, candles, the void, cracks and wells are in `src/content/tomb.ts`, the enemies in `tombEnemies.ts`, the boss in `unquietOne.ts`. Damage is before layer scaling.

| Thing        | Value                                                                                                                                          |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| The void     | A fall costs 14 % of all health and never kills. 1.1 s of mercy. Ordinary enemies are gone, elites lose 30 % and champions 7 %, then climb out |
| Crack        | Warns 0.8 s, stays open for 1.5 s, 21 damage. Enemies take 62                                                                                  |
| Gravity well | Warns 1 s, pulls for 2.3 s over 5 m, then 22 damage within 1.85 m. Enemies take 58. A run is just faster than its pull                         |
| Darkness     | Clouds that move with 1.5 m/s and rest 2.5 s at each end of their way                                                                          |
| Candle       | Burns 16 s. Light over 4.6 m. The dead take 1.25 times the damage in it                                                                        |
| Dread        | 6 s. The next heavy blow hurts 30 % more and uses it up                                                                                        |
| Wisp         | Leaves the bodies of the corrupted, 4.6 m/s, 8 damage, gone after 4.2 s. A blow puts it out                                                    |
| Bond         | Two enemies for 9 s. Each takes 40 % of a blow against one of them                                                                             |

**Who arrives here:** travellers who cleared the jungle come with level 26 to 32, 478 to 780 health and 823 to 1218 damage per second. They reach the last fire with level 30 to 36, 569 to 952 health and 1081 to 1834 damage per second.

| Style       | Skill | Time     | Deaths on the way | Tries for The Unquiet One      |
| ----------- | ----: | -------- | ----------------: | ------------------------------ |
| lancer      |   0.4 | 15.5 min |                 2 | gave up after 25 minutes there |
| sword       |   0.4 | 16.2 min |                 1 | gave up after 25 minutes there |
| executioner |   0.6 | 15.6 min |                 0 | 1                              |
| lancer      |   0.6 | 15.6 min |                 1 | 1                              |
| sword       |   0.6 | 16.1 min |                 0 | gave up after 25 minutes there |
| duelist     |   0.6 | 16.5 min |                 0 | 3                              |
| juggernaut  |   0.6 | 18.4 min |                 2 | 2                              |
| shadow      |   0.6 | 21.4 min |                 4 | gave up after 25 minutes there |

Most of them fall in the side room of the First Watch, against Bertil and his friends.

**The Unquiet One** (`node tests/tools/boss.ts 0.3,0.6,0.9 4 5`): eight heroes with what they found on their own, four fights each.

| Skill | Won      | Time of a victory |
| ----: | -------- | ----------------- |
|   0.3 | 4 of 32  | 3:06              |
|   0.6 | 6 of 32  | 3:16              |
|   0.9 | 26 of 32 | 4:09              |

The longest fight of the game. Careless players fall in the second phase, when they watch the spirit and not the floor. No blow takes more than 25 % of the health. At skill 0.6 only plate, hammers and spears win. Whoever watches wins with every weapon.

## Practice waves

Small rooms with endless waves, in the title menu.

- Budget `3.5 + 1.6 * wave`, at most 10 enemies at once. Waves 3, 4, 6 and 7 introduce bat, Powder Man, guard and Lantern Bearer.
- From wave 5 every second wave brings an elite, unless a new enemy is introduced.
- Limits in one wave: 4 bats, 3 Powder Men, 2 guards, 1 Lantern Bearer.
- The strength of enemies rises by one depth every five waves.
- 10 % health after each wave. After every fourth wave one potion and the next room.

## Loot

| Source        |      Equipment | Common / Uncommon / Rare / Epic / Legendary | Also                          |
| ------------- | -------------: | ------------------------------------------- | ----------------------------- |
| Normal enemy  |            5 % | 60 / 25 / 10 / 4 / 1 (GDD)                  | gold 45 %, potion 3 %         |
| Normal chest  |           70 % | 60 / 25 / 10 / 4 / 1 (GDD)                  | gold always, potion 35 %      |
| Elite enemy   |          100 % | 25 / 38 / 25 / 10 / 2                       | gold always, potion 20 %      |
| Special chest | 100 %, 2 items | 0 / 35 / 40 / 20 / 5                        | gold always, potion 40 %      |
| Boss          | 100 %, 3 items | 0 / 0 / 35 / 45 / 20                        | one from the boss reward pool |
| Merchant      |        5 goods | 10 / 35 / 35 / 17 / 3, one at least Epic    | up to 2 potions, 25 gold each |

- About one fifth of rolls on Rare and better favour the current layer's element.
- Bad-luck protection: after 12 pieces without a Rare or better, the next one is at least Rare.
- The first chest always holds a weapon. Weapon classes that were never found are 2.5 times as likely, so everybody can try them all.
- Weapons are found 1.7 times and accessories 1.3 times as often as a piece of armour for one slot.
- Prices are set so that a full layer of gold buys one Epic, or two Rares and a potion.

## Contradictions found in the GDD

| Topic                    | Problem                                                             | Solution                                                                               |
| ------------------------ | ------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Health on crit           | The random affix (+5) is stronger than the unique Ring of Blood (2) | Affix rolls 1 to 5 by depth. The ring doubles below half health and adds to the affix. |
| Movement speed           | The random affix equals the unique Boots of the Wind (+15 %)        | Affix stops at +8 %. The boots keep +15 % and gain an effect.                          |
| One stat point per level | Too few levels would make attributes pointless                      | About 29 points in a winning run, with clear value per point                           |

## Change log

| Version | Change                                                                                         | Why                                                                            |
| ------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Plan    | Start values                                                                                   | GDD 0.4 and the model above                                                    |
| 0.1     | Finisher hit-stop 65 ms, between light and heavy                                               | The end of a combo should feel stronger than its parts                         |
| 0.1     | From 40 % of its wind-up on, only a finisher or heavy attack stops a miner                     | Otherwise fast clicking kept every miner from ever attacking                   |
| 0.1     | Pause between attacks: miner 0.5 to 1.3 s, rat 0.7 to 1.7 s, and 0.28 s between two attackers  | Constant pressure without two hits at the same moment                          |
| 0.1     | An attack pressed during a dash waits for its end instead of being forgotten                   | Dash and attack at once did nothing                                            |
| 0.2     | Attacks keep 55 to 80 % of the running speed. Before, the hero almost stopped                  | Feedback: fighting should flow while walking                                   |
| 0.2     | Bat damage 8 to 7, at most 4 bats per wave instead of 6                                        | Bats caused 31 to 39 % of all damage to the test bots, now 22 to 27 %          |
| 0.3     | Enemy health per depth 16 to 25 %, damage 9 to 20 %                                            | Blade, armour and full healing at camps make the hero stronger                 |
| 0.3     | Potions are filled at camps, three instead of one at the start                                 | Distances between camps are longer than one room                               |
| 0.1     | Practice waves: budget 3.5 + 2 per wave, 10 % health back between waves                        | Careless test bots reach about wave 12, good ones about wave 19                |
| 0.4     | Leather 60 % armour with speed and critical chance, plate 200 % with a slower dash             | Chain was the best choice for everybody                                        |
| 0.4     | Practice: enemies grow by one depth per room of four waves, before every second wave           | A better player no longer got further than a careless one                      |
| 0.4     | An enemy without a way to the hero digs itself in and comes up near them                       | Some got stuck in narrow gaps, and a wave never ended                          |
| 0.5     | Boss phases at 68 and 36 % instead of 65 and 30 %                                              | The last phase was over before all pillars mattered                            |
| 0.5     | A boss can be thrown off balance only every 9 seconds                                          | Hammers and bombs kept him helpless                                            |
| 0.6     | Heavy attacks: 220 to 270 % damage (longsword), but 2.6 to 4.6 s until the next one            | Feedback: right click should have a cooldown                                   |
| 0.6     | Health per depth +25 to 125 % of `f`, damage up to 160 %, armour counts less in the depths     | Feedback: enemies die too fast with a few good pieces                          |
| 0.6     | Groups 1.5 to 2 times larger, reserves climb out of the ground, up to 4 attackers at once      | Feedback: "you really have to fight through hordes"                            |
| 0.6     | From his second visit on the merchant brings a weapon of the kind the hero carries             | A hero with an old greatsword lost to the Foreman ten times in a row           |
| 0.6     | The Foreman: 12750 health instead of 6600, five new moves, strings, phases at 70 and 38 %      | Feedback: beaten at the first try within two minutes                           |
| 0.6     | Champions call only small helpers, and those leave when the champion is left alone             | The Colossus called ice golems. 44 deaths of one traveller in one corner       |
| 0.6     | The Frost Warden: damage 9 to 11.5                                                             | Travellers beat her three times as often as the Foreman                        |
| 0.7     | Burning clothes 3.4 to 2.4 damage a second, burning ground 6 to 4, pools a second shorter      | Fire took almost half of all lost health. Blows should decide a fight          |
| 0.7     | Lava Chambers: damage 6.5 to 6.1, smaller groups in the Slag Works, a seventh fire before it   | Travellers fell there up to eight times in a row                               |
| 0.7     | The Colossus: health 3300 to 2700, damage 7.7 to 5.9, his slam no longer sets the hero on fire | Only heroes with the Salamander Hide could beat him                            |
| 0.7     | Only one core goes out each time the Colossus lies there                                       | A whirl of the twin hammers could have ended the last phase at once            |
| 0.8     | Poison ends after 6.5 s and never holds more than 40 % of all health                           | It should hurry the hero to clear water, not decide a fight alone              |
| 0.8     | A Spitting Bloom digs itself closer from 10 m on instead of 12.5                               | Between the two it was never allowed to attack and could be shot for free      |
| 0.9     | The Unquiet One: health 3000 to 4200, damage 7.6 to 6.9 on top of a stronger layer             | He fell after two minutes. Four was the plan. With damage 8.5 he became a wall |
| 0.9     | Layer 5: health 22.6 to 23.5 and damage 11.8 to 12.6 at its beginning, both rise faster        | The way through it was no harder than the jungle                               |
| 0.9     | The Ancient Root stays where it is                                                             | Strong blows pushed the whole tree away                                        |
| 0.8     | The Ancient Root: damage 6 to 7.5                                                              | Travellers beat it more often than the Colossus, though it lies a layer deeper |

**Test bots, version 0.2** (5 runs each through all rooms): a careless bot reaches wave 13 on average, a middling one 19, an attentive one 22. In 0.1 the numbers were 12 and 19. Bots do not feel stress and do not enjoy anything, so this only shows that skill pays off and that no single danger dominates.
