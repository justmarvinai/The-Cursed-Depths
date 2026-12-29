# Balance

Start values and formulas. All of them live in `src/content`, never scattered through code. Every change from playtesting is logged in the table at the end.

## Difficulty

One line runs through the whole game **[feedback after 0.11.6]**: `dangerOf(layer, level) = layer + level - 1` in `content/balance.ts`. The passage between two levels and the map show it.

| Stage         |   1 |   2 |   3 |   4 |   5 |   6 |   7 |   8 |   9 | Boss |
| ------------- | --: | --: | --: | --: | --: | --: | --: | --: | --: | ---: |
| Old Mine      |   1 |   2 |   3 |   4 |   5 |   6 |   7 |   8 |   9 |   10 |
| Jungle        |   2 |   3 |   4 |   5 |   6 |   7 |   8 |   9 |  10 |   11 |
| Frost Caverns |   3 |   4 |   5 |   6 |   7 |   8 |   9 |  10 |  11 |   12 |
| Lava Chambers |   4 |   5 |   6 |   7 |   8 |   9 |  10 |  11 |  12 |   13 |
| Tombs         |   5 |   6 |   7 |   8 |   9 |  10 |  11 |  12 |  13 |   14 |

The last chamber has 15.

```
health of an enemy = base * strength(layer, level)  * (1.15 + 0.13 * (difficulty - 1)) * kinds
damage of an enemy = base * toughness(layer, level) * (1.1 + 0.063 * (difficulty - 1)) * kinds
```

**Strength and toughness** are how much a hero has grown since the first step, measured with real travellers of all classes at the first and at the last level of each stage (`GROWTH`). So better gear is always felt, and still every level is harder than the one before. `tests/unit/danger.test.ts` compares the table with real heroes and fails when it is more than 14 % off. **Whoever changes gear or experience has to measure again.** **Kinds** is what no number of an enemy says: those of the jungle heal and hide, those of the ice only stand in the way.

| Stage         | Strength, level 1 to 10 | Toughness, level 1 to 10 | Kinds: health, damage | Health at 1, 5, 9 | Damage at 1, 5, 9 |
| ------------- | ----------------------- | ------------------------ | --------------------- | ----------------- | ----------------- |
| Old Mine      | 1.00 to 1.43            | 1.00 to 1.90             | 1, 1                  | 1.1, 2.0, 3.0     | 1.1, 1.9, 2.9     |
| Jungle        | 2.09 to 2.93            | 2.64 to 3.75             | 0.95, 0.9             | 2.5, 4.2, 6.3     | 2.8, 4.0, 5.4     |
| Frost Caverns | 3.65 to 5.02            | 4.48 to 5.40             | 1.12, 1.2             | 5.8, 9.2, 13.4    | 6.6, 8.7, 11.0    |
| Lava Chambers | 6.30 to 8.52            | 6.29 to 7.26             | 1.05, 1.04            | 10.2, 15.8, 22.4  | 8.4, 10.8, 13.3   |
| Tombs         | 10.60 to 14.50          | 8.18 to 9.54             | 1.05, 1               | 18.6, 28.4, 40.0  | 11.1, 14.1, 17.4  |

**The difficulty also decides how many there are:**

| Difficulty                                                   |    1 |    5 |    9 |   13 |
| ------------------------------------------------------------ | ---: | ---: | ---: | ---: |
| Every group in the open is so many times as large as planned | 3.08 | 3.20 | 3.32 | 3.44 |
| The same in special fights and waves                         | 2.17 | 2.45 | 2.73 | 3.01 |
| Attack at once with their hands                              |    3 |    4 |    5 |    6 |
| Attack at once from afar                                     |    2 |    3 |    3 |    4 |

A group costs 4.9 + 0.05 \* level, in levels with a task 7.4 + 0.42 \* level, because there are fewer of them. All groups within 14 m of each other fight as one, so together they never cost more than 15.5 (D65). 12 stand around at most, 26 fight at a time, and up to 7 climb out every 1.7 s. In 0.11.6 it was 11, 18 and 5.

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
| Time (automatic players)    | 3 to 8 minutes for level 1 of a layer, 15 to 35 for level 9                                                                                                           |

A traveller knows every way and never looks around, so a person needs clearly longer.

## Player power

```
one step of a weapon  = 5 % harder, a new stage counts as 4 steps
armour of a whole set = 18 + 8.2 * steps, times the class
XP to next level      = round(30 * charLevel ^ 1.28)
XP per kill           = 0.27 * cost * layerXP * (1 + 0.05 * (depth - 1)), elites 3 times, champions 14 times
armour reduction      = armour / (armour + 60 + 14 * depth)
total reduction       = capped at 60 %
critical hit          = 160 % damage
```

`depth` counts levels from the top, `10 * (layer - 1) + level`.

| At the end of layer        |   1 |   2 |    3 |    4 |   5 |
| -------------------------- | --: | --: | ---: | ---: | --: |
| Level of the hero, planned |  11 |  18 | 23.5 | 28.5 |  33 |

### Classes

| Class     | Health | Armour | Life steal, one enemy | Besides                                                                             |
| --------- | -----: | -----: | --------------------: | ----------------------------------------------------------------------------------- |
| Knight    |  108 % |  130 % |                   2 % | -                                                                                   |
| Assassin  |  115 % |  130 % |                 5.5 % | +6 % speed, +5 % critical chance, +20 % last blow of a combo, dash back 12 % sooner |
| Barbarian |  115 % |   85 % |                   2 % | +10 % heavy attack                                                                  |
| Viking    |  110 % |  115 % |                   3 % | +10 % last blow of a combo                                                          |
| Lancer    |  110 % |  120 % |                   4 % | dash back 10 % sooner                                                               |
| Templar   |  110 % |  135 % |                   2 % | -3 % speed                                                                          |

**Life steal** is a share of the damage of a blow. It depends on how many it meets **[feedback after 0.11.6]**:

| Enemies hit by one blow   |   1 |     2 |   3 |     4 |     5 |     6 | 7 and more |
| ------------------------- | --: | ----: | --: | ----: | ----: | ----: | ---------: |
| Share with a steal of 2 % | 2 % | 3.5 % | 4 % | 4.4 % | 4.7 % | 4.9 % |        5 % |

What is healed is that share of the damage of **one** enemy, not of all of them. More than the enemy had left does not count.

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

A pushed cart starts with 3 m a second, reaches at most 11 and tips over below 3.2. It holds 6 to 13 gold, in 30 % of all cases a gem, in 12 % scraps and in 3 % a potion.

Explosions do 60 % of their damage at the rim. A lit keg that touches another lights it after 0.14 s.

## Travellers

Automatic players of all six classes walk through all 45 levels (`node tests/tools/trips.ts knight 1 1 5`). They work on their gear at every fire, dig for gems and have Runa forge them, spend their points and buy from the trader. Skill is the chance to notice a danger in time.

**Version 0.12.0 at skill 0.6**, minutes and deaths in each stage without its boss:

| Class     | Old Mine | Jungle  | Frost Caverns | Lava Chambers | Tombs    | together    |
| --------- | -------- | ------- | ------------- | ------------- | -------- | ----------- |
| Knight    | 76 / 6   | 88 / 6  | 84 / 3        | 90 / 2        | 98 / 10  | 7:18 h / 27 |
| Assassin  | 68 / 3   | 80 / 8  | 102 / 3       | 107 / 11      | 112 / 15 | 7:50 h / 40 |
| Barbarian | 70 / 2   | 65 / 0  | 75 / 1        | 86 / 5        | 87 / 9   | 6:23 h / 17 |
| Viking    | 80 / 4   | 79 / 1  | 89 / 2        | 106 / 10      | 77 / 2   | 7:12 h / 19 |
| Lancer    | 73 / 4   | 91 / 5  | 95 / 1        | 87 / 5        | 93 / 10  | 7:18 h / 25 |
| Templar   | 75 / 2   | 97 / 12 | 106 / 4       | 109 / 14      | 99 / 12  | 8:06 h / 44 |

Health lost in one level, counted in whole bars, and falls, on average over all classes:

| Difficulty |   1 |   2 |   3 |   4 |   5 |   6 |   7 |   8 |   9 |  10 |  11 |   12 |   13 |
| ---------- | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | ---: | ---: |
| Bars       | 1.7 | 2.1 | 3.1 | 2.4 | 3.2 | 2.7 | 3.8 | 6.0 | 8.0 | 7.8 | 5.6 | 13.2 | 20.9 |
| Falls      | 0.0 | 0.0 | 0.0 | 0.3 | 0.1 | 0.1 | 0.4 | 0.4 | 1.2 | 1.2 | 0.9 |  2.4 |  4.8 |

- They fall 172 times together, 17 to 44 times each, and defeat 189 enemies in a level.
- Hardest levels: 5.9 (29 falls), 4.9 (18 falls), 2.9 (14 falls), 4.6 (13 falls), 1.9 (12 falls). The most falls of one of them in one level: 7.
- They leave the stages with level 11, 17, 22, 25 to 26, 29 to 30.
- They do no sidequests and use no altars and wells. Whoever does is stronger, and needs longer.
- Some levels lie above the line and some below, because a ride costs less health than a hall full of waves. The line is what enemies are made of, not a promise.
- A bot never changes its plan. Whoever has fallen twice at the same place does, so a person falls less often in the hardest corners, and more often at traps that a bot already knows.

## Levels with a task of their own

Everything is in `src/content/works/numbers.ts`. Damage is before layer scaling, like that of an enemy.

| Thing            | Value                                                                                                                                                                                                                                                                                |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Groups           | Larger than in caves, because there are fewer of them (see "Difficulty"). The small ones have nobody heavy. Nobody in the rooms with riddles and jumps, except where somebody lies in wait                                                                                           |
| Fires            | one in the middle and one at the door                                                                                                                                                                                                                                                |
| Reward           | 170 experience and 240 gold for the whole task, shared among its steps. At the end 20 to 26 scraps and 2 or 3 cores                                                                                                                                                                  |
| Working          | Valve 1.6 s, box 1.8 s, somebody under stones or in ice 2.4 s. Moving or striking stops it                                                                                                                                                                                           |
| Jump             | 3.7 m in 0.4 s. A fall costs 6 % of all health, never kills, and leads to the entrance of the room                                                                                                                                                                                   |
| Mushroom, geyser | Flies 0.85 s, rests 0.5 s                                                                                                                                                                                                                                                            |
| Slab that falls  | Holds 0.65 s, comes back after 3 s                                                                                                                                                                                                                                                   |
| Trapdoor         | Shakes 0.45 s, then open for 38 % of its round                                                                                                                                                                                                                                       |
| Darts            | Warn 0.45 s, or 0.3 s when somebody steps on a plate. Three of them, 12 damage each. Enemies take 26                                                                                                                                                                                 |
| Press            | Warns 0.5 s, 24 damage. Enemies take 90                                                                                                                                                                                                                                              |
| Swinging blade   | 17 damage. Enemies take 55                                                                                                                                                                                                                                                           |
| Spikes           | Warn 0.45 s, hurt as long as they are up (0.7 s), 15 damage. Enemies take 34                                                                                                                                                                                                         |
| Rolling stone    | Warns 1 s, 8.5 m/s, 23 damage. Enemies take 110                                                                                                                                                                                                                                      |
| Deep water       | Swimming 62 % of the speed, wading 80 %. One breath lasts 9 s, then every second costs 9 % of all health. A hall is empty after 7 s                                                                                                                                                  |
| Blizzard         | 11.5 % cold a second, so nobody lasts longer than 9 s between two fires. A coat of ice costs 8 % of all health. Warm within 5 m of a fire                                                                                                                                            |
| Rising lava      | Waits 1.5 s, then as fast as its hall says. Hurries 1.7 times when the hero is 17 m ahead. Costs a fall and 6 % more                                                                                                                                                                 |
| Echo             | Repeats every step after 3.6 s. A touch costs 12 % of all health, at most once in 1.5 s                                                                                                                                                                                              |
| Waves            | 6 in level 6, 7 in level 9. The budget of a group times the crowd of a special fight, times 0.8 in the first wave and 1.4 in the last one. At most 24 enemies at once. A potion after every second one. After a death it goes on with whoever was left of the wave that was too much |
| Rides            | Rock 17, stone from above 18, beam 16, flyer 11, closed gate 19, whatever rolls behind 21 damage. The end of a broken line costs 6 % of all health. A crash halves the speed                                                                                                         |
| Boarder          | Bites after 1.3 s and then every 1.1 s, 5 % of all health each                                                                                                                                                                                                                       |

A test walks through each of these levels with somebody who knows the answers: at most two hits in a whole level. So nothing in them is a matter of luck.

## The Old Mine

All numbers are in `src/content/realm.ts`.

| Thing             | Value                                                                     |
| ----------------- | ------------------------------------------------------------------------- |
| Hordes            | See "Difficulty"                                                          |
| Attackers at once | See "Difficulty". 0.2 s between two of them                               |
| Sight             | 9 m to the front, 4.2 m behind. A call reaches 8 m. 0.45 s until they run |
| Giving up         | 26 m from home, or 5 s without a way to the hero                          |
| Lost with a death | 25 %                                                                      |
| Keepsake          | +5 health                                                                 |

**The Foreman** (`node tests/tools/boss.ts 0.3,0.6,0.9 4 1`):

| Skill | Won      | Time of a victory |
| ----: | -------- | ----------------- |
|   0.3 | 4 of 48  | 2:08              |
|   0.6 | 13 of 48 | 2:31              |
|   0.9 | 43 of 48 | 2:49              |

Careless players fall in every phase, everybody else in the last one. No blow takes more than 23 % of the health.

**Weapons compared** (`node tests/tools/weapons.ts`, practice waves in the first gear): on paper the classes deal 38 (Barbarian) to 57 (Assassin) damage per second to a single enemy. The Assassin has the shortest reach and hits the fewest at once, so more damage on paper is only fair. An attentive bot gets furthest with the Barbarian (wave 24) and least far with the Viking (wave 19), a careless one reaches wave 15 to 20.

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
|   0.3 | 0 of 48  | -                 |
|   0.6 | 15 of 48 | 3:27              |
|   0.9 | 46 of 48 | 4:08              |

Careless players fall in the second phase, when the green water rises, and everybody else in the last one. Falling roots cost the most. Since 0.10 they stop following a little earlier, so that everybody can walk out from under them without a dash. For that its blows are 12 % harder. No blow takes more than 20 % of the health.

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
|   0.3 | 4 of 48  | 2:16              |
|   0.6 | 24 of 48 | 2:41              |
|   0.9 | 42 of 48 | 3:32              |

Nearly everybody who loses falls in the last phase. No blow takes more than 18 % of the health.

## The Lava Chambers

Lava and fire are in `src/content/fire.ts`, the enemies in `lavaEnemies.ts`, the boss in `colossus.ts`. Damage is before layer scaling.

| Thing            | Value                                                                                                                                                                                                                            |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lava             | 13 damage every 0.5 s, half speed. Enemies thrown in take 34 once and climb out                                                                                                                                                  |
| Burning ground   | 2.9 damage every 0.5 s, for 1 to 3.4 s. Harmless for the first 0.18 s                                                                                                                                                            |
| Burning clothes  | 2.1 damage a second for 2.2 s. A dash puts them out                                                                                                                                                                              |
| Flames of a wall | Every 3.9 s: warns 0.85 s, blows 1.15 s over 4.7 m, 13 damage. Enemies take 26                                                                                                                                                   |
| Geyser           | Rests 2.4 to 4.4 s, warns 1.2 s, then 17 damage within 1.5 m. Enemies take 40                                                                                                                                                    |
| Slab             | Holds 0.95 s after the first step, comes back after 4.5 s                                                                                                                                                                        |
| Twin hammers     | 14 damage, four blows. Two copies circle for 1 to 5 s, a second longer with every stage: 1.5 turns a second, a third of a blow for every touch (before 0.11 two thirds, and the hero could do nothing else), then a pause of 6 s |

**The Flame Colossus** (`node tests/tools/boss.ts 0.3,0.6,0.9 4 4`):

| Skill | Won      | Time of a victory |
| ----: | -------- | ----------------- |
|   0.3 | 8 of 48  | 3:30              |
|   0.6 | 21 of 48 | 3:39              |
|   0.9 | 37 of 48 | 4:11              |

Most attempts end in the second phase, when the lake rises. Since 0.11.4 he throws lava at whoever stands on the bridge at the entrance. Fire and lava cost as much as the slams. No blow takes more than 9 % of the health.

## The Forgotten Tombs

Darkness, shadow, candles, the void, cracks and wells are in `src/content/tomb.ts`, the enemies in `tombEnemies.ts`, the boss in `gravedigger.ts`. Damage is before layer scaling.

| Thing         | Value                                                                                                                                                                                         |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The void      | Whoever walks on at its edge falls after 0.2 s. A fall costs 6 % of all health and never kills. 1.1 s of mercy. Ordinary enemies are gone, elites lose 30 % and champions 7 %, then climb out |
| Crack         | Warns 0.8 s, stays open for 1.5 s, 21 damage. Enemies take 62                                                                                                                                 |
| Gravity well  | Warns 1 s, pulls for 2.3 s over 5 m, then 22 damage within 1.85 m. Enemies take 58. A run is just faster than its pull. Enemies who stand on their feet walk around it                        |
| Darkness      | Clouds that move with 1.5 m/s and rest 2.5 s at each end of their way                                                                                                                         |
| Candle        | Burns 24 s. Light over 4.6 m. The dead take 1.25 times the damage in it                                                                                                                       |
| Shadowed hall | Leaves for good when 3 candles burn at once, 4 from level 5 on. Candles in it burn 38 s over 5.8 m. 1 hall in levels 1 and 2, 2 up to level 6, then 3                                         |
| Lantern       | Burns 26 s in the dark, full again after 5 s elsewhere and 1.5 s at a light. Empty: 1.1 s of mercy, then 5 % of all health every 0.8 s                                                        |
| Dread         | 6 s. The next heavy blow hurts 30 % more and uses it up                                                                                                                                       |
| Wisp          | Leaves the bodies of the corrupted, 4.6 m/s, 8 damage, gone after 4.2 s. A blow puts it out                                                                                                   |
| Bond          | Two enemies for 9 s. Each takes 40 % of a blow against one of them                                                                                                                            |

**The Gravedigger** (`node tests/tools/boss.ts 0.3,0.6,0.9 4 5`):

| Skill | Won      | Time of a victory |
| ----: | -------- | ----------------- |
|   0.3 | 10 of 48 | 4:03              |
|   0.6 | 21 of 48 | 3:55              |
|   0.9 | 39 of 48 | 4:26              |

Careless players fall into open graves and stay too far from his lantern. Whoever watches lets him fall into his own graves eight times in a fight. No blow takes more than 22 % of the health.

## The Origin of the Curse

One hall and one boss so far. The numbers of the boss are in `unquietOne.ts`.

**The Unquiet One** (`node tests/tools/boss.ts 0.3,0.6,0.9 4 6`):

| Skill | Won      | Time of a victory |
| ----: | -------- | ----------------- |
|   0.3 | 3 of 48  | 3:16              |
|   0.6 | 18 of 48 | 4:15              |
|   0.9 | 28 of 48 | 5:18              |

Careless players fall in the second phase, when they watch the spirit and not the floor. No blow takes more than 28 % of the health.

## Practice waves

Small rooms with endless waves, in the title menu.

- Budget `3.5 + 1.6 * wave`, at most 10 enemies at once. Waves 3, 4, 6 and 7 introduce bat, Powder Man, guard and Lantern Bearer.
- From wave 5 every second wave brings an elite, unless a new enemy is introduced.
- Limits in one wave: 4 bats, 3 Powder Men, 2 guards, 1 Lantern Bearer.
- The strength of enemies rises by one depth every five waves.
- 10 % health after each wave. After every fourth wave one potion and the next room.

## Loot

There is no equipment among it since 0.12. `src/content/parts.ts`.

| Source                         | Scraps       | Cores                | Also                                           |
| ------------------------------ | ------------ | -------------------- | ---------------------------------------------- |
| Normal enemy                   | 9 %: 1 to 2  | -                    | gold 11 %, potion 1.5 %                        |
| Heavy enemy (cost 2.4 or more) | 28 %: 1 to 3 | -                    | the same                                       |
| Elite                          | 3 to 5       | 34 %                 | gold always, potion 20 %                       |
| Champion                       | 9 to 12      | 2                    | gold always, potion 50 %                       |
| Chest                          | 5 to 8       | 25 %                 | gold always, potion 35 %                       |
| Strongbox                      | 9 to 13      | 1, 35 % for one more | gold always                                    |
| Task of a level                | 20 to 26     | 2, 50 % for one more | gold with every step                           |
| Boss                           | 28 to 34     | 5                    | the pattern for the next stage, gold, a potion |
| Crate with something in it     | 1 to 3       | -                    |                                                |

| What breaks   | Gold         | Scraps | Potion | Costume |
| ------------- | ------------ | -----: | -----: | ------: |
| Crate, barrel | 26 %, 2 to 6 |  5.5 % |    3 % |  0.45 % |
| Urn, mushroom | 20 %, 2 to 5 |  2.8 % |  1.4 % |  0.25 % |
| Stone, basalt | 3 %, 2 to 5  |      - |      - |       - |

- A level has about 40 crates and barrels in the mine and 60 urns in the tomb. A costume turns up about once in six levels. Whoever has all of them gets cores instead.
- A falling pillar does 34 damage at the first depth, which grows like a weapon does, over 2.9 m.
- Gold: rat 1, bat 2, miner 4, Powder Man 5, guard and bearer 8, elites 5 times, champions 18 times. Chests 22 to 34, strongboxes 70 to 95. Each depth adds 12 %, and each layer multiplies: 0.6, 0.8, 1, 1.2, 1.4, 1.6.

### What gear costs

Steps at a campfire (`content/gear.ts`), scraps + cores:

| Piece             |   1 |   2 |   3 |      4 |      5 |
| ----------------- | --: | --: | --: | -----: | -----: |
| Weapon            |  12 |  20 |  30 | 42 + 2 | 60 + 3 |
| Every other piece |   8 |  13 |  20 | 28 + 1 | 40 + 2 |
| Chest             |  10 |  16 |  25 | 35 + 1 | 50 + 2 |

Each stage makes scraps 12 % dearer than in the first one. Everything together: 736 scraps and 20 cores in stage 1, 1088 and 20 in stage 5. Automatic players have it all around level 8 or 9 of a stage.

### Merchant

Up to 2 potions for 25 gold, 5 bundles of 5 scraps for 16, 2 cores for 85, and 3 costumes for 60 to 320. Every stage makes the parts and potions 35 % dearer. New goods after 3 rests.

## Gems and the forge

`src/content/ores.ts`, `forge.ts` and `gear.ts`.

| Thing                      | Value                                                                                                                                    |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Veins                      | 3 in a level, 4 in its deeper half, each in a corner that costs a detour of 24 m or more, 14 m from each other                           |
| One vein                   | 4 to 6 shards, three blows of 0.62 s                                                                                                     |
| Sidequests                 | 6 to 16 shards each. A wish in a well sometimes gives 3 to 5                                                                             |
| A piece for the next stage | weapon 34, helmet 16, chest 24, gloves 14, trousers 18, boots 14. Together 120                                                           |
| What it needs besides      | The pattern of the boss, and Runa's forge in level 1 of the stage                                                                        |
| What it gives              | As much as 4 steps, the look, the element (+10 % damage, 8 % resistance for each piece) and with the weapon or the whole set a new power |

Whoever digs out everything has about 109 shards at the end of a stage, a few sidequests or wells bring the rest. Whoever only takes what lies on the way changes the weapon and two or three pieces, and gets the others one stage later. An old piece with all its steps is one step weaker than a new one without any.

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

| Topic                    | Problem                                                | Solution                                                     |
| ------------------------ | ------------------------------------------------------ | ------------------------------------------------------------ |
| Random bonuses           | Two of them were as strong as unique items or stronger | There are no random bonuses any more (D62)                   |
| One stat point per level | Too few levels would make attributes pointless         | About 29 points in a winning run, with clear value per point |

## Change log

| Version | Change                                                                                                                                                                    | Why                                                                                                                                                                    |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Plan    | Start values                                                                                                                                                              | GDD 0.4 and the model above                                                                                                                                            |
| 0.1     | Finisher hit-stop 65 ms, between light and heavy                                                                                                                          | The end of a combo should feel stronger than its parts                                                                                                                 |
| 0.1     | From 40 % of its wind-up on, only a finisher or heavy attack stops a miner                                                                                                | Otherwise fast clicking kept every miner from ever attacking                                                                                                           |
| 0.1     | Pause between attacks: miner 0.5 to 1.3 s, rat 0.7 to 1.7 s, and 0.28 s between two attackers                                                                             | Constant pressure without two hits at the same moment                                                                                                                  |
| 0.1     | An attack pressed during a dash waits for its end instead of being forgotten                                                                                              | Dash and attack at once did nothing                                                                                                                                    |
| 0.2     | Attacks keep 55 to 80 % of the running speed. Before, the hero almost stopped                                                                                             | Feedback: fighting should flow while walking                                                                                                                           |
| 0.2     | Bat damage 8 to 7, at most 4 bats per wave instead of 6                                                                                                                   | Bats caused 31 to 39 % of all damage to the test bots, now 22 to 27 %                                                                                                  |
| 0.3     | Enemy health per depth 16 to 25 %, damage 9 to 20 %                                                                                                                       | Blade, armour and full healing at camps make the hero stronger                                                                                                         |
| 0.3     | Potions are filled at camps, three instead of one at the start                                                                                                            | Distances between camps are longer than one room                                                                                                                       |
| 0.1     | Practice waves: budget 3.5 + 2 per wave, 10 % health back between waves                                                                                                   | Careless test bots reach about wave 12, good ones about wave 19                                                                                                        |
| 0.4     | Leather 60 % armour with speed and critical chance, plate 200 % with a slower dash                                                                                        | Chain was the best choice for everybody                                                                                                                                |
| 0.4     | Practice: enemies grow by one depth per room of four waves, before every second wave                                                                                      | A better player no longer got further than a careless one                                                                                                              |
| 0.4     | An enemy without a way to the hero digs itself in and comes up near them                                                                                                  | Some got stuck in narrow gaps, and a wave never ended                                                                                                                  |
| 0.5     | Boss phases at 68 and 36 % instead of 65 and 30 %                                                                                                                         | The last phase was over before all pillars mattered                                                                                                                    |
| 0.5     | A boss can be thrown off balance only every 9 seconds                                                                                                                     | Hammers and bombs kept him helpless                                                                                                                                    |
| 0.6     | Heavy attacks: 220 to 270 % damage (longsword), but 2.6 to 4.6 s until the next one                                                                                       | Feedback: right click should have a cooldown                                                                                                                           |
| 0.6     | Health per depth +25 to 125 % of `f`, damage up to 160 %, armour counts less in the depths                                                                                | Feedback: enemies die too fast with a few good pieces                                                                                                                  |
| 0.6     | Groups 1.5 to 2 times larger, reserves climb out of the ground, up to 4 attackers at once                                                                                 | Feedback: "you really have to fight through hordes"                                                                                                                    |
| 0.6     | From his second visit on the merchant brings a weapon of the kind the hero carries                                                                                        | A hero with an old greatsword lost to the Foreman ten times in a row                                                                                                   |
| 0.6     | The Foreman: 12750 health instead of 6600, five new moves, strings, phases at 70 and 38 %                                                                                 | Feedback: beaten at the first try within two minutes                                                                                                                   |
| 0.6     | Champions call only small helpers, and those leave when the champion is left alone                                                                                        | The Colossus called ice golems. 44 deaths of one traveller in one corner                                                                                               |
| 0.6     | The Frost Warden: damage 9 to 11.5                                                                                                                                        | Travellers beat her three times as often as the Foreman                                                                                                                |
| 0.7     | Burning clothes 3.4 to 2.4 damage a second, burning ground 6 to 4, pools a second shorter                                                                                 | Fire took almost half of all lost health. Blows should decide a fight                                                                                                  |
| 0.7     | Lava Chambers: damage 6.5 to 6.1, smaller groups in the Slag Works, a seventh fire before it                                                                              | Travellers fell there up to eight times in a row                                                                                                                       |
| 0.7     | The Colossus: health 3300 to 2700, damage 7.7 to 5.9, his slam no longer sets the hero on fire                                                                            | Only heroes with the Salamander Hide could beat him                                                                                                                    |
| 0.7     | Only one core goes out each time the Colossus lies there                                                                                                                  | A whirl of the twin hammers could have ended the last phase at once                                                                                                    |
| 0.8     | Poison ends after 6.5 s and never holds more than 40 % of all health                                                                                                      | It should hurry the hero to clear water, not decide a fight alone                                                                                                      |
| 0.8     | A Spitting Bloom digs itself closer from 10 m on instead of 12.5                                                                                                          | Between the two it was never allowed to attack and could be shot for free                                                                                              |
| 0.9     | The Unquiet One: health 3000 to 4200, damage 7.6 to 6.9 on top of a stronger layer                                                                                        | He fell after two minutes. Four was the plan. With damage 8.5 he became a wall                                                                                         |
| 0.9     | Layer 5: health 22.6 to 23.5 and damage 11.8 to 12.6 at its beginning, both rise faster                                                                                   | The way through it was no harder than the jungle                                                                                                                       |
| 0.9     | The Ancient Root stays where it is                                                                                                                                        | Strong blows pushed the whole tree away                                                                                                                                |
| 0.8     | The Ancient Root: damage 6 to 7.5                                                                                                                                         | Travellers beat it more often than the Colossus, though it lies a layer deeper                                                                                         |
| 0.10    | Ten levels in each layer instead of one world. Strength begins higher and rises more slowly                                                                               | A hero arrives stronger, and level 1 must not feel empty                                                                                                               |
| 0.10    | Experience, gold and loot of one enemy about half, prices rise more evenly                                                                                                | A layer has about four times as many enemies                                                                                                                           |
| 0.10    | The kind of weapon in the hand is found 4 times as often                                                                                                                  | A hero carried the hammer of layer 1 through all of layer 2                                                                                                            |
| 0.10    | Strong ones at the door are of many kinds, their escort is 30 % smaller                                                                                                   | Three golems in one group were a wall for heroes with a short reach                                                                                                    |
| 0.10    | Leaders call only small enemies, heavy ones do not become more in a crowd                                                                                                 | A Tomb Guardian called six more. 25 deaths of one traveller at one door                                                                                                |
| 0.10    | Lava Chambers: burning ground 4 to 3.4, golems 8 % weaker and dearer, salamanders too                                                                                     | Fire took more health than all blows together                                                                                                                          |
| 0.10    | The Gravedigger: health 11200 to 7000, damage 12.4 to 7.6 before he was ever released                                                                                     | Nobody beat him, and one blow took 41 % of the health                                                                                                                  |
| 0.10    | The Ancient Root: roots stop following after 60 % of the wind-up instead of 66 %, damage 7.5 to 8.4                                                                       | Who had no dash ready could hardly get out. Everybody can now, so mistakes may cost more                                                                               |
| 0.10    | The Foreman: health 3400 to 3800, damage 7.3 to 8.6. The Colossus: 2700 to 3000, 5.9 to 6.8                                                                               | Heroes come to them stronger than before                                                                                                                               |
| 0.11    | About 80 % more enemies, small groups in every corner, which stay beaten after a rest                                                                                     | Feedback: "way too many empty rooms". With all of them back after each rest a level took twice as long                                                                 |
| 0.11    | Experience 0.9 to 0.68 for each point, gold 35 to 27 %, equipment 2 to 1.5 %                                                                                              | Heroes would have left the tombs with level 37 instead of 32                                                                                                           |
| 0.11    | Twin hammers: a touch does 32 % of a blow instead of two thirds, pause 5 to 6 s                                                                                           | Feedback: a little too much damage. The hero can fight on now while the copies circle                                                                                  |
| 0.11    | The Foreman: health 3800 to 4700, damage 8.6 to 9.6. The Ancient Root: 2900 to 3500, 8.4 to 9.1                                                                           | Heroes who meet more enemies find better weapons, and beat these two too often                                                                                         |
| 0.11.4  | About half as many enemies again: more groups in between, larger crowds, 11 standing instead of 8                                                                         | Feedback: more enemies, bigger groups, more scattered around                                                                                                           |
| 0.11.4  | Three attack at once in level 1 and four afterwards, before two and three                                                                                                 | Feedback: three to four out of ten, it should be a six. More enemies alone made it easier (D47)                                                                        |
| 0.11.4  | Damage at the beginning of layers 1 and 2 a fifth higher, late in layer 3 a sixth lower, late in layer 5 a little                                                         | The first levels were a walk, the last ones already hard. With old strength and new numbers, travellers fell up to 50 times in the Lava Chambers                       |
| 0.11.4  | Experience 0.68 to 0.44 for each point, gold 27 to 17 %, equipment 1.5 to 1 %, potions 3 to 2 %                                                                           | A layer should still be left with the same level and as many pieces                                                                                                    |
| 0.11.4  | The Flame Colossus: damage 6.8 to 6.9. The Frost Warden: 11.5 to 12.3                                                                                                     | His layer became weaker, he should not. She was beaten more often than the Foreman                                                                                     |
| 0.11.4  | Daggers: 6 to 6.4 damage                                                                                                                                                  | With four around the hero the shortest weapon fell twice as often as the others                                                                                        |
| 0.11.5  | The jungle is the second layer, the ice the third, the fire the fourth. New strength for all of them                                                                      | Wish of the owner. The numbers stand under "Difficulty"                                                                                                                |
| 0.11.5  | The Foreman: health 4700 to 4250, damage 9.6 to 8.6. The Frost Warden: 4200 to 3300, 12.3 to 9.6. The Flame Colossus: 3000 to 2650, 6.9 to 5.5                            | They stand on the strength of their layer, and that has changed. Measured again, see the tables above                                                                  |
| 0.11.5  | 32 levels with a task. Their groups are 1.28 times as big, and the task itself pays 170 experience, 320 gold and two pieces                                               | Fewer enemies carry less, and without a reward travellers came out weaker than out of a cave                                                                           |
| 0.11.5  | Nobody heavy in the small groups of these levels, and very heavy leaders are chosen less often                                                                            | A golem in front of a door and two more beside it: 18 falls of one traveller in the Chapel                                                                             |
| 0.11.5  | Heavy guards of a door: 1.15 instead of 1.45 times the health of an elite                                                                                                 | 22 falls of one traveller at a lava golem that lived too long                                                                                                          |
| 0.11.6  | All weapons: basic blows about 15 % weaker, heavy attacks about a third. Daggers 6.4 to 5.3                                                                               | Wish of the owner: fights should last longer                                                                                                                           |
| 0.11.6  | Basic blows stagger only the smallest. A shield breaks from a heavy attack or the last blow of a combo                                                                    | Wish of the owner. The heavy attack was only more damage before                                                                                                        |
| 0.11.6  | Every class leaves something: slow, bleeding, felling below 18 %, blood, broken armour, weak arms, the point. Bosses feel half of it                                      | Wish of the owner. The numbers are in `EDGE` in `content/weapons.ts`                                                                                                   |
| 0.11.6  | Potions: enemies 2 to 0.4 %, elites 20 to 5 %, chests 35 to 7 %, crates 3 to 0.6 %. A fire fills the belt up to one. The trader has one for 60 gold instead of two for 25 | Wish of the owner. A potion was no decision before                                                                                                                     |
| 0.11.6  | Damage of the enemies: 1.5 to 1.33, 5.4 to 4.4, 9.6 to 7.6, 10.2 to 8, 13.8 to 12.6                                                                                       | Stagger was also armour. With the old numbers travellers fell more than twice as often                                                                                 |
| 0.11.6  | The frozen miner: damage 12 to 11, rests 0.4 to 1.2 s before, now 0.55 to 1.5 s                                                                                           | Fast blows had always stopped him. Without that he took more health than anybody else in the ice                                                                       |
| 0.11.6  | Whoever falls finds groups they had beaten completely still beaten (D59). In the rooms of levels with a task, everybody beside a strong enemy stays beaten one by one     | Two travellers fell more than 20 times in one level. They fought the whole way again each time                                                                         |
| 0.11.6  | A fall costs 18 % instead of 14 %, slabs hold 0.65 s instead of 0.95 s, plates warn 0.3 s instead of 0.45 s, the traps got faster and closer                              | Wish of the owner: the levels full of traps were too easy                                                                                                              |
| 0.11.6  | The Ancient Root: health 3500 to 3100                                                                                                                                     | It never moves and has no smaller fights around it, so weaker weapons made it the longest fight of all. Before, 17 of 32 good attempts won, now 21                     |
| 0.11.6  | Daggers: 0.4 % of all health for a blow and 1.2 % for the last one, first planned were 0.25 and 0.8 %. Half of it on bosses                                               | One of the two dagger heroes fell 59 times in the tombs. With the higher number both dagger heroes won every fight against the Gravedigger, so bosses count half       |
| 0.12    | The fights of 0.11.5 are back: light blows 18 % and heavy attacks 51 % harder than in 0.11.6, light blows stagger, no effects of the classes, old shields and potions     | Wish of the owner: "the original one felt much better" (D60)                                                                                                           |
| 0.12    | One line of difficulty: 1 to 9 in the first stage, 2 to 10 in the second and so on. Strength of the enemies is the measured growth of a hero times this difficulty        | Wish of the owner. Before, some stages began easier than the one before had ended (D61)                                                                                |
| 0.12    | Crowds: 1.95 to 2.4 times as large as planned, now 3 to 3.5 times. Up to 26 fight at once instead of 18, three to six of them attack                                      | Wish of the owner: "increase the enemy count by a lot"                                                                                                                 |
| 0.12    | Health of the enemies: 1.15 times what a hero needs at difficulty 1, 2.2 times at 9, 2.7 times at 13                                                                      | Wish of the owner: "so you cant just nuke them"                                                                                                                        |
| 0.12    | Life steal: 2 % of the damage for one enemy, 3.5 % for two, 4 % for three, at most 5 %. Viking 3 %, Assassin 5.5 % for one                                                | Wish of the owner. Both stand closest to the crowd, and both fell twice as often as the others before                                                                  |
| 0.12    | Neighbouring groups share their numbers, together they never cost more than 15.5                                                                                          | 57 enemies at once in level 9 of the first stage, and 18 falls of one traveller                                                                                        |
| 0.12    | Experience 0.44 to 0.27 for each point, gold 17 to 11 %, potions 2 to 1.5 %                                                                                               | More enemies carry more. A stage should still be left with the same level, and the trader should stay interesting                                                      |
| 0.12    | No more equipment. Six pieces with five steps in each stage, scraps, cores, gems and patterns                                                                             | Wish of the owner (D62, D63)                                                                                                                                           |
| 0.12    | A fall costs 6 % instead of 18 %, but leads back to the entrance of the room                                                                                              | Wish of the owner. Both together would have been too much (D66)                                                                                                        |
| 0.12    | Waves go on with the one that was too much, not with the one before it                                                                                                    | Whoever falls now wakes at the beginning of the level, and that way is long enough                                                                                     |
| 0.12    | The Rootwalker: damage 12 to 10.5, cost 2.2 to 2.5, rests a little longer                                                                                                 | A third to a half of all health lost in the jungle, with a reach of 4 m and many of them at once                                                                       |
| 0.12    | Whoever was beaten before a fall stays beaten, one by one. Only a rest brings groups back                                                                                 | One traveller fell 18 times at one spot, because one enemy left standing meant the whole crowd again (D68)                                                             |
| 0.12    | Waves and locked fights go on with whoever was left. A strong enemy keeps 70 % of its wounds after a fall                                                                 | The same thought as D68. One traveller fell 16 times at the same strong enemy, another 16 times in the same locked fight                                               |
| 0.12    | Slagfist: 4.6 to 1.9 times the health of a golem. The shield of an elite: 28 to 25 % of its health, back after 12 s instead of 6                                          | A shell and a shield together: 0 of 8 single fights won by the Viking, and 11 falls                                                                                    |
| 0.12    | Twin daggers: 6.4 to 6.5 damage, the last cut 2.6 times (was 2) and all around. Assassin: health 15 %, armour 30 %, Lancer: health 10 %, armour 20 %, life steal 4 %      | The last classes that fell ten times and more in the levels 9 of the lower stages                                                                                      |
| 0.12    | Tomb Guardian: damage 17.5 to 16, cost 5.5 to 6. Damage: 1.1 + 0.063 for each step of the difficulty (was 0.07), in the lava 1.04 (was 1.08), in the tombs 1 (was 1.1)    | The last levels of the two lowest stages cost some travellers more than ten falls. A quarter of the health went to the guardians, always two or three of them together |
| 0.12    | Health of the bosses: Foreman 4250 to 2100, Root 3100 to 1550, Warden 3300 to 1450, Colossus 2650 to 1550, Gravedigger 7000 to 3650, Unquiet One 4200 to 2350             | It grows with the difficulty now, like that of everybody else. Without this change a victory took six to seven minutes instead of three to four                        |
| 0.12    | Blows of the bosses: Root 9.1 to 12.8, Warden 9.6 to 13.4, Gravedigger 7.6 to 11.3, Unquiet One 6.9 to 17.5, Colossus 5.5 to 5                                            | Shorter fights and life steal had made them too easy. The Colossus burns whoever stands still, that is enough                                                          |
| 0.12    | Lancer: life steal 3 to 4 %                                                                                                                                               | They won 37 of 96 fights against bosses, the others 46 to 75. Now it is 43                                                                                             |
| 0.12    | Burning ground 3.4 to 2.9, burning clothes 2.4 to 2.1. Trail of Ash and Fire Within: flames only hurt half as much                                                        | A quarter of all health lost in the lava. The Lancer won 1 of 16 fights against the Colossus, the Knight in fireproof armour nearly all                                |
| 0.12    | Lantern: 17 to 26 s. Grave candle: 16 to 24 s                                                                                                                             | The fights last twice as long with the new hordes, so the light went out in the middle of nearly all of them. The dark took a fifth of all health in the Nine Graves   |
| 0.12    | Notches (Templar): 1.2 % for each group up to 60 %, now 1 % up to 25 %                                                                                                    | With twice as many groups it was full after three levels, and the Templar did half as much damage again as everybody else                                              |
| 0.12    | Twin daggers: arcs of 90° to 120°, the last blow 160° to 210°, 0.2 m more reach. Assassin: more armour                                                                    | The narrow blows met one enemy where every other class met four. The Assassin lost twice as much health as everybody else                                              |

**Test bots, version 0.2** (5 runs each through all rooms): a careless bot reaches wave 13 on average, a middling one 19, an attentive one 22. In 0.1 the numbers were 12 and 19. Bots do not feel stress and do not enjoy anything, so this only shows that skill pays off and that no single danger dominates.
