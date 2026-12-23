# Balance

Start values and formulas. All of them live in `src/content`, never scattered through code. Every change from playtesting is logged in the table at the end.

## Difficulty

The GDD gives a factor `f` for each of ten floors and asks for a rising base per layer. In the open world, a place has a depth from 1 to 10 instead of a floor: Old Adit 1, Rail Hub 2, Powder Store 3, Spike Gallery 4, Cart Crossing 5, Fallen Hall 6, Drowned Quarters 7, Deep Shaft 8, Crystal Vein 9, boss 10.

| Floor |   1 |   2 |   3 |   4 |   5 |   6 |   7 |   8 |   9 |  10 |
| ----- | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: |
| `f`   | 1.0 | 1.2 | 1.4 | 1.6 | 1.8 | 2.0 | 2.2 | 2.4 | 2.7 | 3.2 |

**Problem:** using `f` directly on health and damage would make floor 10 enemies more than three times as strong as floor 1 enemies, then drop back at the next layer. **Solution:** `f` mainly controls _how many and which_ enemies appear. Health and damage rise more gently.

```
health(layer, floor)  = layerHealth[layer] * (1 + 0.25 * (f - 1))
damage(layer, floor)  = layerDamage[layer] * (1 + 0.20 * (f - 1))
budget                = written at each pack, 3 at the entrance to 15 in the Crystal Vein

layerHealth = [1.00, 1.85, 3.00, 4.40, 6.20]
layerDamage = [1.00, 1.35, 1.75, 2.20, 2.70]
```

Packs with an elite spend the budget on one elite (normal cost times 3) plus an escort. In a special fight at most 9 enemies are active at once, the rest arrives in later waves.

## Player power

```
item base value = base * (1 + 0.075 * (itemLevel - 1))      itemLevel = depth, 1 to 50
XP to next level = round(30 * charLevel ^ 1.28)
XP per kill      = 3 * cost * layerXP * (1 + 0.05 * (depth - 1)), elites 3 times   layerXP = [1, 1.5, 2.1, 2.8, 3.6]
XP for finding   = new place 12, keepsake 15, secret chamber 15, seal 60
armour reduction = armour / (armour + 60 + 3 * depth)
total reduction  = capped at 60 %
critical hit     = 160 % damage
affix value      = from + (to - from) * ((itemLevel - 1) / 49) ^ 0.6, +-15 %, times 1.08 / 1.18 / 1.25 from Rare on
price            = 22 / 48 / 115 / 270 / 560 by rarity, +7 % per item level. Selling 25 %, breaking down 10 %
```

## Check of the curve

Quick model of a player with balanced attributes and typical equipment. "Kill time" compares with the very first room. "Hit" is the share of effective health lost to a normal 12-damage attack.

| Layer / floor | Enemy health | Enemy damage | Budget | Char level | Kill time |    Hit |
| ------------- | -----------: | -----------: | -----: | ---------: | --------: | -----: |
| 1 / 1         |         1.00 |         1.00 |    8.0 |          2 |      0.95 | 10.7 % |
| 1 / 10        |         1.35 |         1.20 |   13.3 |          9 |      0.66 |  8.3 % |
| 2 / 1         |         1.85 |         1.35 |    9.5 |          9 |      0.86 |  9.1 % |
| 2 / 10        |         2.50 |         1.62 |   15.8 |         13 |      0.74 |  9.0 % |
| 3 / 1         |         3.00 |         1.75 |   11.0 |         14 |      0.85 |  9.5 % |
| 3 / 10        |         4.06 |         2.10 |   18.3 |         18 |      0.81 |  9.9 % |
| 4 / 1         |         4.40 |         2.20 |   12.5 |         19 |      0.84 | 10.2 % |
| 4 / 10        |         5.95 |         2.64 |   20.8 |         24 |      0.84 | 10.8 % |
| 5 / 1         |         6.20 |         2.70 |   14.0 |         24 |      0.86 | 11.0 % |
| 5 / 10        |         8.38 |         3.23 |   23.2 |         29 |      0.89 | 11.8 % |

The curve holds: the player grows within a layer, meets resistance at the next one, and hits hurt slightly more over time. This is arithmetic, not a playtest. Milestone 10 replaces it with a simulator that plays thousands of runs with the real game code.

## Targets

| Measure                              | Target                                                          |
| ------------------------------------ | --------------------------------------------------------------- |
| Swarm enemy                          | 1 to 2 light hits                                               |
| Normal enemy                         | one full combo                                                  |
| Defender                             | 6 to 8 hits, or a heavy and a combo                             |
| Elite                                | 12 to 18 seconds                                                |
| Boss                                 | 90 s in layer 1, rising to 210 s in layer 5                     |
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

| Thing             | Value                                                                                   |
| ----------------- | --------------------------------------------------------------------------------------- |
| Packs             | 28 spots with about 125 enemies, and 20 to 25 more in each special fight                |
| Sight             | 9 m to the front, 4.2 m behind. A call reaches 8 m. 0.45 s until they run               |
| Giving up         | 26 m from home, or 5 s without a way to the hero                                        |
| Gold from enemies | 55 % carry any: rat 1, bat 2, miner 4, Powder Man 5, guard and bearer 8. Elites 6 times |
| Gold from chests  | 22 to 34, strongboxes 70 to 95. Each depth adds 12 %                                    |
| Lost with a death | 25 %                                                                                    |
| Blade and armour  | 40, 80, 140, 220, 320 gold for the five steps. +6 % damage, -5 % damage taken for each  |
| Keepsake          | +5 health                                                                               |

**Automatic travellers, version 0.4** (`node tests/tools/balance.ts [skill] [seed] [style] [short]`): six styles with their own weapon, armour and attributes put on what they find and walk to 33 goals from the first fire to the shaft.

| Style       | Weapon     | Armour  | Attributes                     |
| ----------- | ---------- | ------- | ------------------------------ |
| sword       | longsword  | chain   | strength, vitality             |
| juggernaut  | hammer     | plate   | vitality, resistance, strength |
| shadow      | daggers    | leather | dexterity, agility, vitality   |
| lancer      | spear      | chain   | strength, agility              |
| duelist     | shortsword | leather | strength, dexterity, vitality  |
| executioner | greatsword | plate   | strength, vitality             |

All six reach the shaft at every skill from 0 to 0.8. They need about 7 to 8 minutes, because they know every way, and arrive at level 8 with 22 to 28 pieces found: about 12 common, 7 uncommon, 3 rare, 3 epic and 0 to 2 legendary. In 24 of the latest journeys there was one death, but the lowest health was mostly between 20 and 40 %. This may be too gentle for people who are used to action games, so the playtest decides.

**The Foreman** (`node tests/tools/boss.ts`): four travellers collect their equipment in the mine on their own and then fight him several times. Skill is the chance to notice a danger in time.

| Skill | Won      |
| ----: | -------- |
|   0.2 | 3 of 24  |
|   0.5 | 4 of 16  |
|   0.8 | 21 of 24 |

A victory takes about 73 seconds, a little less than the target of 90. A person learns between two attempts and a bot does not, so an average player should win after about four attempts. That is the goal **[Q5]**. His strongest blow takes less than 35 % of the health of a hero at the expected level.

**Weapons compared** (`node tests/tools/weapons.ts`, practice waves without other equipment): all classes deal 39 to 44 damage per second on paper. The bot gets furthest with greatsword and spear (wave 17 to 22) and least far with hammer and daggers (wave 12 to 16), because it does not use a second of stillness or a thrown blade as well as a person can.

**Automatic traveller, version 0.3** (the longsword without any equipment): it walks to 33 goals from the first fire to the shaft. It knows every way, so it needs only 7 to 8 minutes. It finds about 1200 gold, enough for 9 of the 10 steps. A careless one falls below 30 % health at every seal, but it never died, because it drinks in time. People will die more often.

## Practice waves

Small rooms with endless waves, in the title menu.

- Budget `3.5 + 2 * wave`, at most 10 enemies at once. Waves 3, 4, 6 and 7 introduce bat, Powder Man, guard and Lantern Bearer.
- From wave 5 every second wave brings an elite, unless a new enemy is introduced.
- Limits in one wave: 4 bats, 3 Powder Men, 2 guards, 1 Lantern Bearer.
- The strength of enemies rises by one depth every four waves.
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

| Version | Change                                                                                        | Why                                                                   |
| ------- | --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Plan    | Start values                                                                                  | GDD 0.4 and the model above                                           |
| 0.1     | Finisher hit-stop 65 ms, between light and heavy                                              | The end of a combo should feel stronger than its parts                |
| 0.1     | From 40 % of its wind-up on, only a finisher or heavy attack stops a miner                    | Otherwise fast clicking kept every miner from ever attacking          |
| 0.1     | Pause between attacks: miner 0.5 to 1.3 s, rat 0.7 to 1.7 s, and 0.28 s between two attackers | Constant pressure without two hits at the same moment                 |
| 0.1     | An attack pressed during a dash waits for its end instead of being forgotten                  | Dash and attack at once did nothing                                   |
| 0.2     | Attacks keep 55 to 80 % of the running speed. Before, the hero almost stopped                 | Feedback: fighting should flow while walking                          |
| 0.2     | Bat damage 8 to 7, at most 4 bats per wave instead of 6                                       | Bats caused 31 to 39 % of all damage to the test bots, now 22 to 27 % |
| 0.3     | Enemy health per depth 16 to 25 %, damage 9 to 20 %                                           | Blade, armour and full healing at camps make the hero stronger        |
| 0.3     | Potions are filled at camps, three instead of one at the start                                | Distances between camps are longer than one room                      |
| 0.1     | Practice waves: budget 3.5 + 2 per wave, 10 % health back between waves                       | Careless test bots reach about wave 12, good ones about wave 19       |
| 0.4     | Leather 60 % armour with speed and critical chance, plate 200 % with a slower dash            | Chain was the best choice for everybody                               |
| 0.4     | Practice: enemies grow by one depth per room of four waves, before every second wave          | A better player no longer got further than a careless one             |
| 0.4     | An enemy without a way to the hero digs itself in and comes up near them                      | Some got stuck in narrow gaps, and a wave never ended                 |
| 0.5     | Boss phases at 68 and 36 % instead of 65 and 30 %                                             | The last phase was over before all pillars mattered                   |
| 0.5     | A boss can be thrown off balance only every 9 seconds                                         | Hammers and bombs kept him helpless                                   |

**Test bots, version 0.2** (5 runs each through all rooms): a careless bot reaches wave 13 on average, a middling one 19, an attentive one 22. In 0.1 the numbers were 12 and 19. Bots do not feel stress and do not enjoy anything, so this only shows that skill pays off and that no single danger dominates.
