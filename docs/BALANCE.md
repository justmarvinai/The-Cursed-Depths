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
budget of a group     = 3.6 + 0.65 * level                LEVEL in content/levels/numbers.ts
                        times 1.95 + 0.045 * level in the open, 1.42 + 0.025 * level in special fights
                        times 0.7 around a strong one
```

| Layer | Health: base, rise | from level 1 to 10 | Damage: base, rise | from level 1 to 10 |
| ----: | ------------------ | ------------------ | ------------------ | ------------------ |
|     1 | 1.00, 1.2          | 1.00 to 3.64       | 1.33, 1.18         | 1.33 to 4.78       |
|     2 | 3.30, 0.62         | 3.30 to 7.80       | 4.40, 0.15         | 4.40 to 5.85       |
|     3 | 10.60, 0.3         | 10.60 to 17.60     | 7.60, 0.06         | 7.60 to 8.60       |
|     4 | 14.20, 0.255       | 14.20 to 22.17     | 8.00, 0.06         | 8.00 to 9.06       |
|     5 | 24.50, 0.24        | 24.50 to 37.44     | 12.60, 0.035       | 12.60 to 13.57     |
|     6 | 37.50, 0.25        | boss only          | 16.60, 0.15        | boss only          |

The beginnings are higher than in 0.9, because a hero now walks through ten levels before each boss and arrives stronger. In 0.11.5 the jungle became the second layer and the ice and the fire moved one down. Strength belongs to the place in this order, not to the look, so each stage was fitted to its new place. Compared to the layer that stood there in 0.11.4, damage at level 1 and at level 10: layer 1 6 % more and 2 % less; layer 2 as much as before and 4 % less; layer 3 57 % more and 43 % more; layer 4 5 % less and 10 % less; layer 5 4 % less and 9 % less. A hero reaches the jungle earlier now and the ice and the fire later, so most of these numbers had to move. In 0.11.6 basic blows stopped interrupting enemies and the weapons became weaker, so the damage of the enemies went down again: layer 1 11 %, layer 2 19 %, layer 3 21 %, layer 4 22 %, layer 5 9 % less.

Groups with an elite spend the budget on one elite (normal cost times 3) plus an escort. In a special fight at most 13 enemies are active at once, the rest arrives in later waves.

## Levels

| Thing                       | Value                                                                                                                                                                 |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Caves                       | 5 in levels 1 and 2, then 6. The handmade places are among them                                                                                                       |
| Strong ones per level       | 2 in level 1, 3 in levels 2 and 3, 4 in levels 4 to 6, 5 from level 7 on. Champions count                                                                             |
| A strong one                | An elite with 1.15 to 2.8 times the health of an elite and 1.12 to 1.32 times its size. Light kinds gain more                                                         |
| Their kind                  | By chance, the heavier the likelier (whoever costs more than 5 counts as 5), but never a rat, a frostling or somebody who only helps others                           |
| Heavy kinds                 | Whoever costs 3.5 or more never becomes more in a crowd. Leaders call only kinds below 2.6 for help                                                                   |
| Groups                      | 2 in each cave, 2 in a handmade place that visits the level                                                                                                           |
| Small groups                | Until nobody walks farther than 17 - 0.4 \* level metres without meeting somebody, at most 24. 45 to 80 % of the usual budget. They stay beaten after a rest          |
| Those in between            | Since 0.11.4: until nobody walks farther than 11 m, at most 30 groups with 32 to 60 % of the usual budget, nobody heavy, 12.5 m from every fire. They stay beaten too |
| Calls                       | Small groups call nobody, and nobody calls them. Five of them became one fight otherwise                                                                              |
| Group beside a strong enemy | Nobody who costs 3.5 or more, and whoever is beaten stays beaten                                                                                                      |
| Trader                      | At the beginning of every second level                                                                                                                                |
| Time (automatic players)    | 2 to 6 minutes for level 1 of a layer, 8 to 35 for level 9, about 76 for a layer without its boss                                                                     |

A traveller knows every way and never looks around, so a person needs clearly longer.

## Player power

```
item base value = base * (1 + 0.075 * (itemLevel - 1))      itemLevel = depth, 10 * (layer - 1) + level
XP to next level = round(30 * charLevel ^ 1.28)
XP per kill      = 0.44 * cost * layerXP * (1 + 0.05 * (depth - 1))      layerXP = [1, 1.8, 2.2, 2.7, 3.2, 3.6]
                   elites 3 times, champions 14 times
XP for finding   = new place 12, keepsake 15, secret chamber 15, seal 60, boss 450
armour reduction = armour / (armour + 60 + 14 * depth)
total reduction  = capped at 60 %
critical hit     = 160 % damage
affix value      = from + (to - from) * ((itemLevel - 1) / 49) ^ 0.6, +-15 %, times 1.08 / 1.18 / 1.25 from Rare on
price            = 22 / 48 / 115 / 270 / 560 by rarity, +12 % per item level. Selling 25 %, breaking down 10 %
step at a fire   = 40 * step ^ 1.25, five steps in each layer: 40 gold for the first, 300 for the fifth, 2240 for number 25
```

Enemies give a third of the experience of 0.9, because there are about six times as many of them.

| At the end of layer        |   1 |   2 |    3 |    4 |   5 |
| -------------------------- | --: | --: | ---: | ---: | --: |
| Level of the hero, planned |  11 |  18 | 23.5 | 28.5 |  33 |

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
| Cart, pushed      |       - | 0.95 m |      - |    60 |
| Falling rock      |  1.25 s | 1.45 m |     18 |    34 |
| Powder keg        |     1 s |  2.7 m |     26 |    48 |
| Dynamite          |   1.4 s | 1.75 m |     16 |    30 |
| Dynamite returned |       - | 1.75 m |      - |    60 |
| Volatile charge   |   1.3 s |  1.6 m |     13 |    22 |
| Thrown into rock  |       - |      - |      - |     8 |

A pushed cart starts with 3 m a second, reaches at most 11 and tips over below 3.2. It holds 6 to 13 gold, in 30 % of all cases a gem, in 12 % a piece of equipment and in 3 % a potion.

Explosions do 60 % of their damage at the rim. A lit keg that touches another lights it after 0.14 s.

## Travellers

Eight automatic players walk through all 45 levels (`node tests/tools/balance.ts 0.6 1 sword long 5`). They put on what they find, spend their points and their gold. Skill is the chance to notice a danger in time.

| Style       | Weapon     | Armour  | Attributes                     |
| ----------- | ---------- | ------- | ------------------------------ |
| sword       | longsword  | chain   | strength, vitality             |
| juggernaut  | hammer     | plate   | vitality, resistance, strength |
| shadow      | daggers    | leather | dexterity, agility, vitality   |
| lancer      | spear      | chain   | strength, agility              |
| duelist     | shortsword | leather | strength, dexterity, vitality  |
| executioner | greatsword | plate   | strength, vitality             |

**Version 0.11.6 at skill 0.6**, minutes and deaths in each layer without its boss:

| Traveller    | Old Mine | Jungle  | Frost Caverns | Lava Chambers | Tombs    | together    |
| ------------ | -------- | ------- | ------------- | ------------- | -------- | ----------- |
| sword 1      | 63 / 1   | 60 / 1  | 78 / 1        | 62 / 0        | 70 / 6   | 5:32 h / 9  |
| sword 2      | 66 / 5   | 77 / 15 | 76 / 0        | 89 / 11       | 85 / 16  | 6:33 h / 47 |
| juggernaut 1 | 67 / 7   | 80 / 9  | 100 / 4       | 95 / 21       | 100 / 27 | 7:23 h / 68 |
| juggernaut 2 | 66 / 1   | 72 / 9  | 106 / 11      | 80 / 8        | 99 / 21  | 7:03 h / 50 |
| shadow 1     | 67 / 9   | 75 / 4  | 87 / 0        | 78 / 2        | 84 / 14  | 6:30 h / 29 |
| shadow 2     | 67 / 10  | 79 / 15 | 78 / 0        | 91 / 22       | 68 / 8   | 6:23 h / 55 |
| lancer 1     | 64 / 6   | 66 / 4  | 77 / 3        | 63 / 1        | 56 / 3   | 5:28 h / 17 |
| lancer 2     | 63 / 5   | 87 / 24 | 89 / 9        | 65 / 8        | 59 / 5   | 6:03 h / 51 |

- They need 5:28 to 7:23 hours and fall 326 times together, 9 to 68 times each. In version 0.11.5 it was 299 times.
- Falls in the five layers: 44, 81, 28, 73 and 100. In 0.11.5: 28, 54, 38, 64 and 115. Health lost, counted in whole bars for each traveller: 35, 34, 39, 44 and 50, before 30, 35, 39, 46 and 57.
- A level with a task takes 8.4 minutes and costs 3.6 bars of health and 0.72 falls. A level of caves takes 8.8 minutes, 6.6 bars and 1.37 falls.
- The hardest corners: level 9 of layer 5 (41 falls), level 9 of layer 4 (28 falls), level 9 of layer 1 (25 falls) and level 6 of layer 5 (25). The most falls of one traveller in one level: 12.
- They leave the layers with level 11, 17 to 18, 22 to 23, 27 and 31 to 32.
- They do no sidequests, dig for no gems and use no altars, wells or forges. Whoever does is stronger, and needs longer.
- 146 of the 326 falls happen in the levels 8 and 9 of a layer. A corner can become a wall for one hero. So nobody heavy stands beside a strong enemy, and whoever was beaten before a fall stays beaten (D59). A person changes the plan after the third time, a bot never does.
- A traveller knows every way and the answer to every riddle, and never looks around. A person needs clearly longer.

The bosses are measured with these eight heroes, four fights each. A person learns between two attempts and a bot does not, so an average player should need a handful of attempts.

## Levels with a task of their own

Everything is in `src/content/works/numbers.ts`. Damage is before layer scaling, like that of an enemy.

| Thing            | Value                                                                                                                                                                                                                                             |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Groups           | 1.28 times the usual budget each, because there are fewer of them. The small ones have nobody heavy. Nobody in the rooms with riddles and jumps, except where somebody lies in wait                                                               |
| Fires            | one in the middle and one at the door                                                                                                                                                                                                             |
| Reward           | 170 experience and 320 gold for the whole task, shared among its steps. At the end two pieces (one of them a weapon): 10 % Uncommon, 52 % Rare, 31 % Epic, 7 % Legendary                                                                          |
| Working          | Valve 1.6 s, box 1.8 s, somebody under stones or in ice 2.4 s. Moving or striking stops it                                                                                                                                                        |
| Jump             | 3.7 m in 0.4 s. A fall costs 18 % of all health and never kills                                                                                                                                                                                   |
| Mushroom, geyser | Flies 0.85 s, rests 0.5 s                                                                                                                                                                                                                         |
| Slab that falls  | Holds 0.65 s, comes back after 3 s                                                                                                                                                                                                                |
| Trapdoor         | Shakes 0.45 s, then open for 38 % of its round                                                                                                                                                                                                    |
| Darts            | Warn 0.45 s, or 0.3 s when somebody steps on a plate. Three of them, 12 damage each. Enemies take 26                                                                                                                                              |
| Press            | Warns 0.5 s, 24 damage. Enemies take 90                                                                                                                                                                                                           |
| Swinging blade   | 17 damage. Enemies take 55                                                                                                                                                                                                                        |
| Spikes           | Warn 0.45 s, hurt as long as they are up (0.7 s), 15 damage. Enemies take 34                                                                                                                                                                      |
| Rolling stone    | Warns 1 s, 8.5 m/s, 23 damage. Enemies take 110                                                                                                                                                                                                   |
| Deep water       | Swimming 62 % of the speed, wading 80 %. One breath lasts 9 s, then every second costs 9 % of all health. A hall is empty after 7 s                                                                                                               |
| Blizzard         | 11.5 % cold a second, so nobody lasts longer than 9 s between two fires. A coat of ice costs 8 % of all health. Warm within 5 m of a fire                                                                                                         |
| Rising lava      | Waits 1.5 s, then as fast as its hall says. Hurries 1.7 times when the hero is 17 m ahead. Costs a fall and 6 % more                                                                                                                              |
| Echo             | Repeats every step after 3.6 s. A touch costs 12 % of all health, at most once in 1.5 s                                                                                                                                                           |
| Waves            | 6 in level 6, 7 in level 9. The budget of a group times the crowd of a special fight, times 0.8 in the first wave and 1.4 in the last one. At most 22 enemies at once. A potion after every fourth one. After a death it goes on one wave earlier |
| Rides            | Rock 17, stone from above 18, beam 16, flyer 11, closed gate 19, whatever rolls behind 21 damage. The end of a broken line costs 18 % of all health. A crash halves the speed                                                                     |
| Boarder          | Bites after 1.3 s and then every 1.1 s, 5 % of all health each                                                                                                                                                                                    |

A test walks through each of these levels with somebody who knows the answers: at most two hits in a whole level. So nothing in them is a matter of luck.

## The Old Mine

All numbers are in `src/content/realm.ts`.

| Thing               | Value                                                                                                               |
| ------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Hordes              | At most 11 stand around, 18 fight at a time, groups of up to 5 climb out every 2 s                                  |
| Attackers at once   | 3 in level 1 of a layer, then 4. Throwers 2, from level 4 on 3. 0.2 s between two of them                           |
| Sight               | 9 m to the front, 4.2 m behind. A call reaches 8 m. 0.45 s until they run                                           |
| Giving up           | 26 m from home, or 5 s without a way to the hero                                                                    |
| Lost with a death   | 25 %                                                                                                                |
| Each step at a fire | +6 % damage. -5 % damage taken in layer 1, -2.5 % in layer 2, -2 % in layer 3, -1.5 % in layer 4, -1.2 % in layer 5 |
| Keepsake            | +5 health                                                                                                           |

**The Foreman** (`node tests/tools/boss.ts 0.3,0.6,0.9 4 1`):

| Skill | Won      | Time of a victory |
| ----: | -------- | ----------------- |
|   0.3 | 1 of 32  | 1:40              |
|   0.6 | 5 of 32  | 2:12              |
|   0.9 | 16 of 32 | 2:43              |

Careless players fall in the second phase, everybody else in the last one.

**Weapons compared** (`node tests/tools/weapons.ts`, practice waves without other equipment): all classes deal 33 to 39 damage per second on paper (39 to 44 before 0.11.6). At skill 0.95 the bot gets furthest with greatsword and daggers (wave 17 to 18) and least far with twin hammers and longsword (wave 12 to 14). Fights in a small room with a crowd suit whoever hits many at once or drinks blood, so this list says little about the way through a layer.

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

**The Ancient Root** (`node tests/tools/boss.ts 0.3,0.6,0.9 4 2`):

| Skill | Won      | Time of a victory |
| ----: | -------- | ----------------- |
|   0.3 | 0 of 32  | -                 |
|   0.6 | 9 of 32  | 3:51              |
|   0.9 | 21 of 32 | 4:21              |

Careless players fall in the second phase, when the green water rises, and everybody else in the last one. Falling roots cost the most. Since 0.10 they stop following a little earlier, so that everybody can walk out from under them without a dash. For that its blows are 12 % harder. No blow takes more than 13 % of the health.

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

**The Frost Warden** (`node tests/tools/boss.ts 0.3,0.6,0.9 4 3`):

| Skill | Won      | Time of a victory |
| ----: | -------- | ----------------- |
|   0.3 | 8 of 32  | 2:32              |
|   0.6 | 7 of 32  | 2:58              |
|   0.9 | 22 of 32 | 3:25              |

Nearly everybody who loses falls in the last phase.

## The Lava Chambers

Lava and fire are in `src/content/fire.ts`, the enemies in `lavaEnemies.ts`, the boss in `colossus.ts`. Damage is before layer scaling.

| Thing            | Value                                                                                                                                                                                                    |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lava             | 13 damage every 0.5 s, half speed. Enemies thrown in take 34 once and climb out                                                                                                                          |
| Burning ground   | 3.4 damage every 0.5 s, for 1 to 3.4 s. Harmless for the first 0.18 s                                                                                                                                    |
| Burning clothes  | 2.4 damage a second for 2.2 s. A dash puts them out                                                                                                                                                      |
| Flames of a wall | Every 3.9 s: warns 0.85 s, blows 1.15 s over 4.7 m, 13 damage. Enemies take 26                                                                                                                           |
| Geyser           | Rests 2.4 to 4.4 s, warns 1.2 s, then 17 damage within 1.5 m. Enemies take 40                                                                                                                            |
| Slab             | Holds 0.95 s after the first step, comes back after 4.5 s                                                                                                                                                |
| Twin hammers     | 14 damage, four blows. Two copies circle for 1 to 5 s by rarity: 1.5 turns a second, a third of a blow for every touch (before 0.11 two thirds, and the hero could do nothing else), then a pause of 6 s |

**The Flame Colossus** (`node tests/tools/boss.ts 0.3,0.6,0.9 4 4`):

| Skill | Won      | Time of a victory |
| ----: | -------- | ----------------- |
|   0.3 | 3 of 32  | 2:16              |
|   0.6 | 13 of 32 | 2:42              |
|   0.9 | 25 of 32 | 2:52              |

Most attempts end in the second phase, when the lake rises. Since 0.11.4 he throws lava at whoever stands on the bridge at the entrance. Fire and lava cost as much as the slams. The Salamander Hide makes this fight clearly easier, as it should.

## The Forgotten Tombs

Darkness, shadow, candles, the void, cracks and wells are in `src/content/tomb.ts`, the enemies in `tombEnemies.ts`, the boss in `gravedigger.ts`. Damage is before layer scaling.

| Thing         | Value                                                                                                                                                                                          |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The void      | Whoever walks on at its edge falls after 0.2 s. A fall costs 18 % of all health and never kills. 1.1 s of mercy. Ordinary enemies are gone, elites lose 30 % and champions 7 %, then climb out |
| Crack         | Warns 0.8 s, stays open for 1.5 s, 21 damage. Enemies take 62                                                                                                                                  |
| Gravity well  | Warns 1 s, pulls for 2.3 s over 5 m, then 22 damage within 1.85 m. Enemies take 58. A run is just faster than its pull. Enemies who stand on their feet walk around it                         |
| Darkness      | Clouds that move with 1.5 m/s and rest 2.5 s at each end of their way                                                                                                                          |
| Candle        | Burns 16 s. Light over 4.6 m. The dead take 1.25 times the damage in it                                                                                                                        |
| Shadowed hall | Leaves for good when 3 candles burn at once, 4 from level 5 on. Candles in it burn 38 s over 5.8 m. 1 hall in levels 1 and 2, 2 up to level 6, then 3                                          |
| Lantern       | Burns 17 s in the dark, full again after 5 s elsewhere and 1.5 s at a light. Empty: 1.1 s of mercy, then 5 % of all health every 0.8 s                                                         |
| Dread         | 6 s. The next heavy blow hurts 30 % more and uses it up                                                                                                                                        |
| Wisp          | Leaves the bodies of the corrupted, 4.6 m/s, 8 damage, gone after 4.2 s. A blow puts it out                                                                                                    |
| Bond          | Two enemies for 9 s. Each takes 40 % of a blow against one of them                                                                                                                             |

**The Gravedigger** (`node tests/tools/boss.ts 0.3,0.6,0.9 4 5`):

| Skill | Won      | Time of a victory |
| ----: | -------- | ----------------- |
|   0.3 | 5 of 32  | 4:04              |
|   0.6 | 8 of 32  | 4:09              |
|   0.9 | 18 of 32 | 4:10              |

Careless players fall into open graves and stay too far from his lantern. Whoever watches lets him fall into his own graves eight times in a fight.

## The Origin of the Curse

One hall and one boss so far. The numbers of the boss are in `unquietOne.ts`.

**The Unquiet One** (`node tests/tools/boss.ts 0.3,0.6,0.9 4 6`):

| Skill | Won      | Time of a victory |
| ----: | -------- | ----------------- |
|   0.3 | 0 of 32  | -                 |
|   0.6 | 5 of 32  | 4:03              |
|   0.9 | 22 of 32 | 4:39              |

Careless players fall in the second phase, when they watch the spirit and not the floor. No blow takes more than 19 % of the health.

## Practice waves

Small rooms with endless waves, in the title menu.

- Budget `3.5 + 1.6 * wave`, at most 10 enemies at once. Waves 3, 4, 6 and 7 introduce bat, Powder Man, guard and Lantern Bearer.
- From wave 5 every second wave brings an elite, unless a new enemy is introduced.
- Limits in one wave: 4 bats, 3 Powder Men, 2 guards, 1 Lantern Bearer.
- The strength of enemies rises by one depth every five waves.
- 10 % health after each wave. After every fourth wave one potion and the next room.

## Loot

| Source          |      Equipment | Common / Uncommon / Rare / Epic / Legendary | Also                                                     |
| --------------- | -------------: | ------------------------------------------- | -------------------------------------------------------- |
| Normal enemy    |            1 % | 60 / 25 / 10 / 4 / 1 (GDD)                  | gold 17 %, potion 0.4 %                                  |
| Normal chest    |           60 % | 60 / 25 / 10 / 4 / 1 (GDD)                  | gold always, potion 7 %                                  |
| Elite enemy     |           50 % | 25 / 38 / 25 / 10 / 2                       | gold always, potion 5 %, those who hold a door shut 20 % |
| Champion        | 100 %, 2 items | 0 / 0 / 74 / 20 / 6                         | gold always, potion 50 %                                 |
| Special chest   | 100 %, 2 items | 0 / 43 / 42 / 12 / 3                        | gold always, potion 30 %                                 |
| Task of a level | 100 %, 2 items | 0 / 10 / 52 / 31 / 7                        | gold always, potion 30 %                                 |
| Boss            | 100 %, 3 items | 0 / 0 / 35 / 45 / 20                        | one from the boss reward pool, a potion                  |
| Merchant        |        5 goods | 10 / 35 / 35 / 17 / 3, one at least Epic    | one potion, 60 gold                                      |

| What breaks   | Gold         | Equipment | Potion | Hidden weapon |
| ------------- | ------------ | --------: | -----: | ------------: |
| Crate, barrel | 26 %, 2 to 6 |     5.5 % |  0.6 % |        0.45 % |
| Urn, mushroom | 20 %, 2 to 5 |     2.8 % |  0.3 % |        0.25 % |
| Stone, basalt | 3 %, 2 to 5  |         - |      - |             - |

- A level has about 40 crates and barrels in the mine and 60 urns in the tomb. The hidden weapon is Epic, 12 % Legendary, and two places ahead of where it lies. It turns up about once in six levels.
- A falling pillar does 34 damage at the first depth, which grows like a weapon does, over 2.9 m.
- Enemies and chests give less than in 0.9, because a layer has about four times as many of them. An automatic player finds 90 to 110 pieces in each layer.
- About one fifth of rolls on Rare and better favour the current layer's element.
- Bad-luck protection: after 12 pieces without a Rare or better, the next one is at least Rare.
- The first chest always holds a weapon. Weapon classes that were never found are 2.5 times as likely, so everybody can try them all.
- The kind of weapon in the hero's hand is 4 times as likely. Without this, somebody with a hammer carried the hammer of the first layer through the whole second one.
- Weapons are found 1.7 times and accessories 1.3 times as often as a piece of armour for one slot.
- Gold: rat 1, bat 2, miner 4, Powder Man 5, guard and bearer 8, elites 5 times, champions 18 times. Chests 22 to 34, strongboxes 70 to 95. Each depth adds 12 %, and each layer multiplies: 0.45, 1, 1.5, 2, 2.5, 3.
- An automatic player has all five steps of a layer at the fires by its last level, and 1000 to 6000 gold left for the trader.

## Gems and the forge

`src/content/ores.ts` and `forge.ts`.

| Thing               | Value                                                                                                          |
| ------------------- | -------------------------------------------------------------------------------------------------------------- |
| Veins               | 3 in a level, 4 in its deeper half, each in a corner that costs a detour of 24 m or more, 14 m from each other |
| One vein            | 4 to 6 shards, three blows of 0.62 s                                                                           |
| Sidequests          | 6 to 16 shards each. A wish in a well sometimes gives 3 to 5                                                   |
| Rare weapon         | 45 shards, 36 with Runa. Two bonuses                                                                           |
| Epic weapon         | 100 shards, 80 with Runa. Three bonuses                                                                        |
| Level of the weapon | Level 4 of the next layer                                                                                      |

Whoever digs out everything and helps nobody has about 150 shards at the end of a layer: one Epic and one Rare weapon, or four Rare ones. Whoever only takes what lies on the way still gets one Rare weapon.

## Sidequests

`src/content/quests/rules.ts`. Gold and experience grow with layer and level like everything else.

| Kind   | Rule                                                                                                                     | Experience | Gold | Shards | Also         |
| ------ | ------------------------------------------------------------------------------------------------------------------------ | ---------: | ---: | -----: | ------------ |
| Rescue | 34 to 95 m to the fire. Enemies at 30 and 68 % of the way                                                                |         30 |   40 |      6 | chest        |
| Defend | 34 s inside 4.3 m, four waves. Outside backwards at 0.6 of the speed, after 9 s it starts again                          |         30 |   70 |      6 | chest        |
| Search | 3 things, at least 20 m apart, heard from 9 m                                                                            |         24 |   40 |      8 | chest        |
| Race   | 5 lamps, 9 to 17 m apart. 4 s plus 0.29 s for each metre. The hero runs a metre in 0.19 s                                |         24 |   45 |      8 | chest        |
| Song   | 3 rounds with 3, 4 and 5 notes                                                                                           |         22 |   30 |     12 | chest        |
| Bet    | 7 + 0.7 \* level enemies in 40 s, within 7 m, six at once                                                                |         26 |   90 |      6 |              |
| Letter | 2 to 4 levels further down                                                                                               |         24 |   60 |     10 | chest        |
| Pieces | 3 pieces in 3 levels, a group around each                                                                                |         45 |   80 |     16 | strongbox    |
| Thief  | Takes 40 % of the gold, all potions or a piece that is worn. Runs 6.3 m/s and gets slower, the hero runs 5.4. Three hits |         26 |   45 |      6 | what he took |

## Altars, wells and gongs

`src/content/wonders.ts`.

| Thing  | Value                                                                                                                                                                                                                                                                        |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Altars | in 55 % of the levels. Once: 25 % more damage for 50 s, or 18 % faster feet and half the pause between dashes for 50 s, or three blows that do nothing within 90 s, or twice the gold and gems from one enemy in five for 80 s, or full health and 2 % every second for 24 s |
| Wells  | in 34 %. 24 gold, times the layer. Three wishes: nothing 26 %, gems 20 %, three times the gold 17 %, health 15 %, a blessing 12 %, somebody climbs out 10 %                                                                                                                  |
| Gongs  | in 42 %. Daze everybody within 8.5 m for 2.2 s, wake everybody within 13 m. Quiet for 22 s                                                                                                                                                                                   |

A well gives back less than it takes on average, if only gold counts: 0.51 times.

## Contradictions found in the GDD

| Topic                    | Problem                                                             | Solution                                                                               |
| ------------------------ | ------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Health on crit           | The random affix (+5) is stronger than the unique Ring of Blood (2) | Affix rolls 1 to 5 by depth. The ring doubles below half health and adds to the affix. |
| Movement speed           | The random affix equals the unique Boots of the Wind (+15 %)        | Affix stops at +8 %. The boots keep +15 % and gain an effect.                          |
| One stat point per level | Too few levels would make attributes pointless                      | About 29 points in a winning run, with clear value per point                           |

## Change log

| Version | Change                                                                                                                                                                    | Why                                                                                                                                                              |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Plan    | Start values                                                                                                                                                              | GDD 0.4 and the model above                                                                                                                                      |
| 0.1     | Finisher hit-stop 65 ms, between light and heavy                                                                                                                          | The end of a combo should feel stronger than its parts                                                                                                           |
| 0.1     | From 40 % of its wind-up on, only a finisher or heavy attack stops a miner                                                                                                | Otherwise fast clicking kept every miner from ever attacking                                                                                                     |
| 0.1     | Pause between attacks: miner 0.5 to 1.3 s, rat 0.7 to 1.7 s, and 0.28 s between two attackers                                                                             | Constant pressure without two hits at the same moment                                                                                                            |
| 0.1     | An attack pressed during a dash waits for its end instead of being forgotten                                                                                              | Dash and attack at once did nothing                                                                                                                              |
| 0.2     | Attacks keep 55 to 80 % of the running speed. Before, the hero almost stopped                                                                                             | Feedback: fighting should flow while walking                                                                                                                     |
| 0.2     | Bat damage 8 to 7, at most 4 bats per wave instead of 6                                                                                                                   | Bats caused 31 to 39 % of all damage to the test bots, now 22 to 27 %                                                                                            |
| 0.3     | Enemy health per depth 16 to 25 %, damage 9 to 20 %                                                                                                                       | Blade, armour and full healing at camps make the hero stronger                                                                                                   |
| 0.3     | Potions are filled at camps, three instead of one at the start                                                                                                            | Distances between camps are longer than one room                                                                                                                 |
| 0.1     | Practice waves: budget 3.5 + 2 per wave, 10 % health back between waves                                                                                                   | Careless test bots reach about wave 12, good ones about wave 19                                                                                                  |
| 0.4     | Leather 60 % armour with speed and critical chance, plate 200 % with a slower dash                                                                                        | Chain was the best choice for everybody                                                                                                                          |
| 0.4     | Practice: enemies grow by one depth per room of four waves, before every second wave                                                                                      | A better player no longer got further than a careless one                                                                                                        |
| 0.4     | An enemy without a way to the hero digs itself in and comes up near them                                                                                                  | Some got stuck in narrow gaps, and a wave never ended                                                                                                            |
| 0.5     | Boss phases at 68 and 36 % instead of 65 and 30 %                                                                                                                         | The last phase was over before all pillars mattered                                                                                                              |
| 0.5     | A boss can be thrown off balance only every 9 seconds                                                                                                                     | Hammers and bombs kept him helpless                                                                                                                              |
| 0.6     | Heavy attacks: 220 to 270 % damage (longsword), but 2.6 to 4.6 s until the next one                                                                                       | Feedback: right click should have a cooldown                                                                                                                     |
| 0.6     | Health per depth +25 to 125 % of `f`, damage up to 160 %, armour counts less in the depths                                                                                | Feedback: enemies die too fast with a few good pieces                                                                                                            |
| 0.6     | Groups 1.5 to 2 times larger, reserves climb out of the ground, up to 4 attackers at once                                                                                 | Feedback: "you really have to fight through hordes"                                                                                                              |
| 0.6     | From his second visit on the merchant brings a weapon of the kind the hero carries                                                                                        | A hero with an old greatsword lost to the Foreman ten times in a row                                                                                             |
| 0.6     | The Foreman: 12750 health instead of 6600, five new moves, strings, phases at 70 and 38 %                                                                                 | Feedback: beaten at the first try within two minutes                                                                                                             |
| 0.6     | Champions call only small helpers, and those leave when the champion is left alone                                                                                        | The Colossus called ice golems. 44 deaths of one traveller in one corner                                                                                         |
| 0.6     | The Frost Warden: damage 9 to 11.5                                                                                                                                        | Travellers beat her three times as often as the Foreman                                                                                                          |
| 0.7     | Burning clothes 3.4 to 2.4 damage a second, burning ground 6 to 4, pools a second shorter                                                                                 | Fire took almost half of all lost health. Blows should decide a fight                                                                                            |
| 0.7     | Lava Chambers: damage 6.5 to 6.1, smaller groups in the Slag Works, a seventh fire before it                                                                              | Travellers fell there up to eight times in a row                                                                                                                 |
| 0.7     | The Colossus: health 3300 to 2700, damage 7.7 to 5.9, his slam no longer sets the hero on fire                                                                            | Only heroes with the Salamander Hide could beat him                                                                                                              |
| 0.7     | Only one core goes out each time the Colossus lies there                                                                                                                  | A whirl of the twin hammers could have ended the last phase at once                                                                                              |
| 0.8     | Poison ends after 6.5 s and never holds more than 40 % of all health                                                                                                      | It should hurry the hero to clear water, not decide a fight alone                                                                                                |
| 0.8     | A Spitting Bloom digs itself closer from 10 m on instead of 12.5                                                                                                          | Between the two it was never allowed to attack and could be shot for free                                                                                        |
| 0.9     | The Unquiet One: health 3000 to 4200, damage 7.6 to 6.9 on top of a stronger layer                                                                                        | He fell after two minutes. Four was the plan. With damage 8.5 he became a wall                                                                                   |
| 0.9     | Layer 5: health 22.6 to 23.5 and damage 11.8 to 12.6 at its beginning, both rise faster                                                                                   | The way through it was no harder than the jungle                                                                                                                 |
| 0.9     | The Ancient Root stays where it is                                                                                                                                        | Strong blows pushed the whole tree away                                                                                                                          |
| 0.8     | The Ancient Root: damage 6 to 7.5                                                                                                                                         | Travellers beat it more often than the Colossus, though it lies a layer deeper                                                                                   |
| 0.10    | Ten levels in each layer instead of one world. Strength begins higher and rises more slowly                                                                               | A hero arrives stronger, and level 1 must not feel empty                                                                                                         |
| 0.10    | Experience, gold and loot of one enemy about half, prices rise more evenly                                                                                                | A layer has about four times as many enemies                                                                                                                     |
| 0.10    | The kind of weapon in the hand is found 4 times as often                                                                                                                  | A hero carried the hammer of layer 1 through all of layer 2                                                                                                      |
| 0.10    | Strong ones at the door are of many kinds, their escort is 30 % smaller                                                                                                   | Three golems in one group were a wall for heroes with a short reach                                                                                              |
| 0.10    | Leaders call only small enemies, heavy ones do not become more in a crowd                                                                                                 | A Tomb Guardian called six more. 25 deaths of one traveller at one door                                                                                          |
| 0.10    | Lava Chambers: burning ground 4 to 3.4, golems 8 % weaker and dearer, salamanders too                                                                                     | Fire took more health than all blows together                                                                                                                    |
| 0.10    | The Gravedigger: health 11200 to 7000, damage 12.4 to 7.6 before he was ever released                                                                                     | Nobody beat him, and one blow took 41 % of the health                                                                                                            |
| 0.10    | The Ancient Root: roots stop following after 60 % of the wind-up instead of 66 %, damage 7.5 to 8.4                                                                       | Who had no dash ready could hardly get out. Everybody can now, so mistakes may cost more                                                                         |
| 0.10    | The Foreman: health 3400 to 3800, damage 7.3 to 8.6. The Colossus: 2700 to 3000, 5.9 to 6.8                                                                               | Heroes come to them stronger than before                                                                                                                         |
| 0.11    | About 80 % more enemies, small groups in every corner, which stay beaten after a rest                                                                                     | Feedback: "way too many empty rooms". With all of them back after each rest a level took twice as long                                                           |
| 0.11    | Experience 0.9 to 0.68 for each point, gold 35 to 27 %, equipment 2 to 1.5 %                                                                                              | Heroes would have left the tombs with level 37 instead of 32                                                                                                     |
| 0.11    | Twin hammers: a touch does 32 % of a blow instead of two thirds, pause 5 to 6 s                                                                                           | Feedback: a little too much damage. The hero can fight on now while the copies circle                                                                            |
| 0.11    | The Foreman: health 3800 to 4700, damage 8.6 to 9.6. The Ancient Root: 2900 to 3500, 8.4 to 9.1                                                                           | Heroes who meet more enemies find better weapons, and beat these two too often                                                                                   |
| 0.11.4  | About half as many enemies again: more groups in between, larger crowds, 11 standing instead of 8                                                                         | Feedback: more enemies, bigger groups, more scattered around                                                                                                     |
| 0.11.4  | Three attack at once in level 1 and four afterwards, before two and three                                                                                                 | Feedback: three to four out of ten, it should be a six. More enemies alone made it easier (D47)                                                                  |
| 0.11.4  | Damage at the beginning of layers 1 and 2 a fifth higher, late in layer 3 a sixth lower, late in layer 5 a little                                                         | The first levels were a walk, the last ones already hard. With old strength and new numbers, travellers fell up to 50 times in the Lava Chambers                 |
| 0.11.4  | Experience 0.68 to 0.44 for each point, gold 27 to 17 %, equipment 1.5 to 1 %, potions 3 to 2 %                                                                           | A layer should still be left with the same level and as many pieces                                                                                              |
| 0.11.4  | The Flame Colossus: damage 6.8 to 6.9. The Frost Warden: 11.5 to 12.3                                                                                                     | His layer became weaker, he should not. She was beaten more often than the Foreman                                                                               |
| 0.11.4  | Daggers: 6 to 6.4 damage                                                                                                                                                  | With four around the hero the shortest weapon fell twice as often as the others                                                                                  |
| 0.11.5  | The jungle is the second layer, the ice the third, the fire the fourth. New strength for all of them                                                                      | Wish of the owner. The numbers stand under "Difficulty"                                                                                                          |
| 0.11.5  | The Foreman: health 4700 to 4250, damage 9.6 to 8.6. The Frost Warden: 4200 to 3300, 12.3 to 9.6. The Flame Colossus: 3000 to 2650, 6.9 to 5.5                            | They stand on the strength of their layer, and that has changed. Measured again, see the tables above                                                            |
| 0.11.5  | 32 levels with a task. Their groups are 1.28 times as big, and the task itself pays 170 experience, 320 gold and two pieces                                               | Fewer enemies carry less, and without a reward travellers came out weaker than out of a cave                                                                     |
| 0.11.5  | Nobody heavy in the small groups of these levels, and very heavy leaders are chosen less often                                                                            | A golem in front of a door and two more beside it: 18 falls of one traveller in the Chapel                                                                       |
| 0.11.5  | Heavy guards of a door: 1.15 instead of 1.45 times the health of an elite                                                                                                 | 22 falls of one traveller at a lava golem that lived too long                                                                                                    |
| 0.11.6  | All weapons: basic blows about 15 % weaker, heavy attacks about a third. Daggers 6.4 to 5.3                                                                               | Wish of the owner: fights should last longer                                                                                                                     |
| 0.11.6  | Basic blows stagger only the smallest. A shield breaks from a heavy attack or the last blow of a combo                                                                    | Wish of the owner. The heavy attack was only more damage before                                                                                                  |
| 0.11.6  | Every class leaves something: slow, bleeding, felling below 18 %, blood, broken armour, weak arms, the point. Bosses feel half of it                                      | Wish of the owner. The numbers are in `EDGE` in `content/weapons.ts`                                                                                             |
| 0.11.6  | Potions: enemies 2 to 0.4 %, elites 20 to 5 %, chests 35 to 7 %, crates 3 to 0.6 %. A fire fills the belt up to one. The trader has one for 60 gold instead of two for 25 | Wish of the owner. A potion was no decision before                                                                                                               |
| 0.11.6  | Damage of the enemies: 1.5 to 1.33, 5.4 to 4.4, 9.6 to 7.6, 10.2 to 8, 13.8 to 12.6                                                                                       | Stagger was also armour. With the old numbers travellers fell more than twice as often                                                                           |
| 0.11.6  | The frozen miner: damage 12 to 11, rests 0.4 to 1.2 s before, now 0.55 to 1.5 s                                                                                           | Fast blows had always stopped him. Without that he took more health than anybody else in the ice                                                                 |
| 0.11.6  | Whoever falls finds groups they had beaten completely still beaten (D59). In the rooms of levels with a task, everybody beside a strong enemy stays beaten one by one     | Two travellers fell more than 20 times in one level. They fought the whole way again each time                                                                   |
| 0.11.6  | A fall costs 18 % instead of 14 %, slabs hold 0.65 s instead of 0.95 s, plates warn 0.3 s instead of 0.45 s, the traps got faster and closer                              | Wish of the owner: the levels full of traps were too easy                                                                                                        |
| 0.11.6  | The Ancient Root: health 3500 to 3100                                                                                                                                     | It never moves and has no smaller fights around it, so weaker weapons made it the longest fight of all. Before, 17 of 32 good attempts won, now 21               |
| 0.11.6  | Daggers: 0.4 % of all health for a blow and 1.2 % for the last one, first planned were 0.25 and 0.8 %. Half of it on bosses                                               | One of the two dagger heroes fell 59 times in the tombs. With the higher number both dagger heroes won every fight against the Gravedigger, so bosses count half |

**Test bots, version 0.2** (5 runs each through all rooms): a careless bot reaches wave 13 on average, a middling one 19, an attentive one 22. In 0.1 the numbers were 12 and 19. Bots do not feel stress and do not enjoy anything, so this only shows that skill pays off and that no single danger dominates.
