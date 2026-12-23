# Audio

All sound is synthesised by our own code with the Web Audio API **[Q14]**. Nothing is downloaded or licensed.

**Honest limit:** synthesised effects, drones, bells, percussion and strings can sound very good. A real orchestra or a human voice cannot be matched. So the music is written for what synthesis does well: dark ambience, low strings, metal percussion, bells and choir-like pads. The player accepts normal audio files as well, so any track can be replaced later without code changes.

## Effects

- Built from layers: impact, body, tail. A sword hit is a click, a metal ring and a low thud.
- Every common sound has 4 to 6 versions plus small random pitch changes, so nothing sounds repeated.
- Sounds are placed left and right by position in the room. Each layer has its own echo.
- Every enemy attack and every trap has its own warning sound. A player should be able to dodge by ear. A test checks that no two attacks share a warning.
- Important sounds win: player hit, danger warning and boss cues lower everything else for a moment.

**In the code:** `parts.ts` has the building blocks, `sounds.ts`, `dangerSounds.ts`, `worldSounds.ts` and `lootSounds.ts` the recipes, `reactions.ts` decides which event makes which sound. They are made in about 3 seconds in the background.

**The open world:** sounds get quieter with distance and are silent after 21 m. Only gates and special fights are heard everywhere. Camps crackle, so they can be found by ear.

**Loot:** every rarity has its own sound when a piece falls. The better it is, the longer and brighter, so a legendary piece can be heard with closed eyes. Each weapon class has its own swing. Putting on metal sounds different from leather.

## Music

| Track            | Mood                                          |
| ---------------- | --------------------------------------------- |
| Title            | lonely bell, wind, low strings                |
| Old Mine         | hammer rhythm, creaking wood, deep drone      |
| Frost Caverns    | glass tones, slow choir, silence              |
| Lava Chambers    | heavy drums, distorted low brass              |
| Enchanted Jungle | wooden percussion, odd rhythm, flutes         |
| Origin           | the title melody, reversed and broken         |
| Five boss themes | one per boss, intensity rises with each phase |
| Ending           | the title melody, complete for the first time |

Each layer track has a calm and a combat version playing in sync. A pack that notices the hero fades in the combat version, and it fades out on the beat when the fight is over.

## Mixer

Sliders for master, music, effects, ambience and interface. Sound pauses when the browser tab is hidden. Browsers only allow sound after a click, so the title screen is silent until the first click or key.
