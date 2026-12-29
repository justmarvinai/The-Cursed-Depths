# Audio

All sound is synthesised by our own code with the Web Audio API **[Q14]**. Nothing is downloaded or licensed.

**Honest limit:** synthesised effects, drones, bells, percussion and strings can sound very good. A real orchestra or a human voice cannot be matched. So the music is written for what synthesis does well: dark ambience, low strings, metal percussion, bells and choir-like pads. If you ever want a recorded track, one new kind of layer in `player.ts` could play a file in the same place.

## Effects

- Built from layers: impact, body, tail. A sword hit is a click, a metal ring and a low thud.
- Every common sound has 4 to 6 versions plus small random pitch changes, so nothing sounds repeated.
- Sounds are placed left and right by position in the room. Each layer has its own echo.
- Every enemy attack and every trap has its own warning sound. A player should be able to dodge by ear. A test checks that no two attacks share a warning.
- Important sounds win: player hit, danger warning and boss cues lower everything else for a moment.

**In the code:** `parts.ts` has the building blocks. The files that end in `Sounds.ts` have the recipes. `reactions.ts` decides which event makes which sound. Everything is made in the background by three workers side by side (`synth.worker.ts`). The title appears as soon as everything for the first layer is ready. The sounds of the ice follow while the player is still up in the mine, and a saved game that stands below waits for them.

**The open world:** sounds get quieter with distance and are silent after 21 m. Only gates and special fights are heard everywhere. Camps crackle, so they can be found by ear.

**What the hero finds:** scraps click, a core rings like glass, and the pattern of a boss has the longest and brightest sound of all. Work at a fire is two short blows on metal that ring brighter with every step, work at the forge is a whole small scene. Each class has its own swing.

**The Foreman** has a voice for each of his thirteen attacks. His steps shake the ground, and before the fight his hammer can be heard from outside the hall.

**The Frost Warden** has sixteen attacks and a voice of glass and cold metal: her shield rings, the beam begins with four voices that climb to one note, and before it strikes there is a moment of silence.

**The Flame Colossus** has eleven attacks. Its voice is a large boiler, and its arms are rocks that strike each other. A bellows breathes in before it spits, and before all its heat breaks out, everything in it rattles faster and faster while one tone climbs.

**The Unquiet One** speaks with stolen voices: breath, bones and a choir whose tones are cut off. As long as it wears a body, its blows sound like those of the hero, only backwards. Its four echoes warn with the sounds of the bosses they were. When a seal lies, a bell rings forwards for the first time.

**The ending** has almost no music until the village. Glass tones fall when the light goes out, nine quiet voices hum one chord, and three knocks come from the other side of the stones.

**The people below** hum before they are seen, each kind of tale with a small tune when it begins and a longer one when it is done. The Magpie has bells on his shoes: they ring behind the hero before he grabs. Lost things rattle or ring, louder the closer the hero comes, so they can be found by ear. The four things of a song have four notes that sound well in any order.

**Things that break** have a sound for each of nine kinds of stuff, and one more when they only crack. Hidden rooms sound hollow. The pickaxe rings higher with every blow until the vein breaks. Runa's hammer can be heard through the wall from 17 m away. Crystals, embers and flowers sing a scale of five notes, and others nearby answer, quieter each time.

**Machines** say with one sound what happened: a lever ratchets, a valve hisses, a bridge falls into its place. In a riddle a right answer rings up by two notes, a wrong one falls, and the whole answer has a small tune. The bells of the riddles and the pipes of the organ have eight notes, none of which sounds wrong beside another. Traps warn first: darts click, presses groan, rolling stones rumble.

**Rides** have one ground for each vehicle: wheels over the joints of the rails, waves against wood, runners in snow, and voices under the boat of the souls. The faster it goes, the higher it sounds. A signal rings when it opens its gate, and whatever rolls behind the cart rumbles before it can be seen.

**Water** closes over everything: below the surface everything is as dull as after a death. The first breath afterwards is a gasp. When a hall is drained, the water can be heard leaving for several seconds.

**The storm** howls in two voices that slide through each other, and becomes quiet at a fire. **The rising lava** roars every five metres, so it can be heard how far away it is. **The one who repeats every step** can be heard as well: each of its steps is a thud with a breath in it.

**The hero has a voice** since 0.11.6 (`heroVoice.ts`), made like everything else: pulses of vocal cords and air, shaped by the three resonances of a throat that move from one vowel to the next. There are no words, only 17 kinds of sounds: a short breath with a blow, a deeper one with a heavy attack, air with a dash, a grunt or a cry with a wound, a gasp after diving, coughing, shivering, a hum, a chuckle, a sigh. `throat.ts` decides when the hero is quiet: only about every third blow is heard, more important sounds may interrupt others, and nobody shouts at every step. A synthesised throat stays recognisable as one, so these sounds are short and quiet on purpose.

**What only one stage has** (`marvelSounds.ts`): a canary that sings and then panics, gas that hisses and goes up with a deep blow, buds that open with a wet sound, ice that cracks in runs before it breaks, iron that hisses around the blade, and a mirror behind which everything sounds as if from far away.

**Weapons** leave a sound behind when they do more than damage (`edgeSounds.ts`): a wound, armour that cracks, a last blow that ends somebody.

**Ashfold:** somebody works behind the nailed boards. Three dull blows, then a rest. The boards tremble with every blow.

## Surroundings

Every place has its own air (`surroundings.ts`): endless backgrounds that fade into each other, and calls from far away every 7 to 17 seconds. In a fight nobody calls.

| Background | Where                                    |
| ---------- | ---------------------------------------- |
| Cave       | the Old Mine                             |
| Frost      | everywhere in the Frost Caverns          |
| Wind       | Ashfold and the title                    |
| Water      | Drowned Quarters, a little in Deep Shaft |
| Crystals   | Crystal Vein, a little in the last hall  |
| Lava       | wherever it flows in the Lava Chambers   |
| Forge      | foundry, slag works and chapel           |
| Jungle     | everywhere in the Enchanted Jungle       |
| Bog        | the Green Mire                           |
| Tomb       | Forgotten Tombs and Origin of the Curse  |
| Abyss      | wherever the floor is missing            |
| Morning    | Ashfold after the end of the story       |

Calls: a pick, falling stones, creaking timber, a voice without words, in the village an owl and two crickets, and below the ice under tension that sings through the whole lake. In the jungle birds that nobody has ever seen, frogs, a branch that breaks, and very deep the groan of the Ancient Root. In the tomb stone lids that move, bones, whispers, a bell heard backwards, and somebody who hums. In the House of Echoes calls from all four layers above. On the last morning a blackbird, a dove and a brook.

## Music

| Track            | Mood                                                  | State |
| ---------------- | ----------------------------------------------------- | ----- |
| Title            | lonely bell, wind, low strings                        | done  |
| Old Mine         | hammer rhythm, creaking wood, deep drone              | done  |
| The Foreman      | drums, low brass, his hammer on one and three         | done  |
| Frost Caverns    | glass tones, slow choir, silence                      | done  |
| The Frost Warden | glass, choir and drums, colder in each phase          | done  |
| Lava Chambers    | heavy drums, distorted low brass                      | done  |
| Flame Colossus   | organ, gongs and drums, one voice each phase          | done  |
| Enchanted Jungle | wooden percussion, odd rhythm, flutes                 | done  |
| The Ancient Root | log drums, deep strings, a choir at the end           | done  |
| The tombs        | the title melody, reversed and broken                 | done  |
| The Gravedigger  | a spade as the beat, low bells, more in each phase    | done  |
| The Unquiet One  | bones, low strings and breath, a layer for each phase | done  |
| The seals        | a slow heart, and one voice more for each seal        | done  |
| Ending           | the title melody, complete for the first time         | done  |

**One melody holds the game together.** `SEALS` in `scores.ts` is the melody of the four grave seals. The title plays it on a bell, somebody hums pieces of it in the mine, and the last phase of the Foreman sings it with a full choir. In the tomb it runs backwards. Each seal in the last fight gives it back one of its voices. In the ending Lene hums it once more in minor, and when the sun comes up, it goes on in major and is played to its end for the first time.

**How it works.** There are no audio files. The game plays its own scores live (`src/audio/music`):

- `instruments.ts`: 27 instruments, each a recipe. Strings, choir and drone are held notes that run in a circle. Only every fifth note is really made, the ones between are played a little faster or slower. All of it takes about four seconds in the background, the surroundings nearly as long, both next to each other. All notes together stay below 190 seconds of sound, a test watches that.
- `scores.ts`: tempo, chords, melodies and beats as short text, for example `D5:3 A4:1` or `X..x..x.`.
- `player.ts`: prepares the next half second. Each track has layers with their own volume.
- `conductor.ts`: watches the game and decides which layers are heard.

**Calm and combat** are layers of the same piece, so they always fit. A pack that notices the hero brings the combat layer on the next beat. So do a ride, waves of enemies and lava that climbs. Three seconds after the fight it leaves at the end of a bar. The boss theme has three layers, one more for each phase. After a boss there are eleven seconds without music.

**Adding a track:** write it in `scores.ts`, name it in `conductor.ts`, and look at it with `node tests/tools/music.ts folder name:seconds`. This writes a WAV file and a picture of all tones, and prints how loud it is and where the energy lies. A test checks that every note fits into its bar and its instrument.

## Mixer

Five sliders: everything, music, effects, surroundings and menus. The menus have their own way to the speakers, so they stay clear while everything else is dull during a pause. After a death everything sounds dull. Danger warnings, hits on the player and boss cues push the surroundings down for a moment, and the music half as much.

Sound stops completely when the browser tab is hidden. Browsers only allow sound after a click, so the title screen is silent until the first click or key.

**Not tested by ear:** the development container has no speakers. Loudness and tones were measured, but whether the music is pleasant is a question for the playtest.
