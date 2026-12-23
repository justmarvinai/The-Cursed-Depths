# Decision Log

Short records of choices that would be expensive to change. Add new ones at the end. Do not rewrite old ones; mark them as replaced.

## D1. WebGL 2 renderer instead of WebGPU

_Accepted, 2026-12-22._
three.js offers a newer WebGPU renderer. Users report it being slower than the WebGL renderer in scenes with many objects as late as r183, and its effects ecosystem is younger. WebGL 2 runs in every current browser and in Electron, and `postprocessing` and `n8ao` are built for it. Nothing in our design needs WebGPU. Custom shaders stay in few files, so a later switch remains possible.

## D2. three.js pinned to 0.187.x

_Accepted, 2026-12-22._
three 0.188 was released on 2026-12-21. `postprocessing` 6.39.6 declares support for versions below 0.188, and installation fails with it. Upgrade together, never one alone.

## D3. No game engine, no React Three Fiber

_Accepted, 2026-12-22._
Game rules run in their own fixed-step simulation. A React-based scene graph would mix rules, rendering and UI and add overhead per frame. React is used only for the interface.

## D4. Own 2D collision instead of a physics engine

_Accepted, 2026-12-22._
All gameplay happens on a flat plane. A physics engine adds a large download and makes exact dash distances and hit windows harder to control.

## D5. Models baked at build time, rooms built while loading

_Accepted, 2026-12-22._
The look test took about 8 s of CPU time for one scene, too long for players to wait for characters. Baking all 135 rooms with mirrored versions would make the download too large. So models are baked and rooms are generated in workers.

## D6. `localStorage` for saves

_Accepted, 2026-12-22._
Saves are small. IndexedDB writes may not finish while a page closes, which would lose progress or allow players to undo a death. `localStorage` writes immediately.

## D7. Difficulty factor controls encounters more than raw stats

_Accepted, 2026-12-22._
See [BALANCE.md](BALANCE.md). The GDD labels its factors as a concept. Used directly on stats they would cause big jumps between layers.

## D8. Static site only

_Accepted, 2026-12-22._
No server functions or database. This fits Vercel Hobby, works offline, and moves to Electron unchanged.

## D9. Everything generated, except fonts

_Accepted, 2026-12-22._
Requested by the owner: all models, characters, items and world art are made by us. Fonts are open source (SIL OFL), because drawing a full readable typeface adds nothing to the game.

## D10. English only

_Accepted, 2026-12-22, owner._
The game ships in English. Text stays in one place, so a translation can be added without touching the code.

## D11. An evil spirit is the origin of the curse

_Accepted, 2026-12-22, owner. Replaces the earlier proposal of an undying First Miner._
The villagers dug too deep and woke it. The goal is to put it to rest, so the final fight ends with a ritual and not with a killing blow. The boss keys are the four grave seals.

## D12. Looks before low-end performance

_Accepted, 2026-12-22, owner._
Desktop only, Full HD, High as the default quality. Weak laptops get lower quality levels but do not limit the design.

## D13. One pull request per milestone

_Accepted, 2026-12-22, owner._
The owner tests, merges and manages Vercel. Agents only push to GitHub.

## D14. meshoptimizer to simplify and order models

_Accepted, 2026-12-22._
Sculpting creates far more triangles than needed. meshoptimizer reduces them without losing the shape, and also makes the simple versions for shadows. It runs only at build time, so players never download it.

## D15. Pirata One and Manuale as fonts

_Accepted, 2026-12-23. Replaces Grenze Gotisch and Alegreya._
Both are open source (SIL OFL), come from the `@fontsource` packages and are served by us, so no request leaves our own address. They are the closest free match to the pictures behind D16. Pirata One is only for titles, because its digits and the letter v are hard to read quickly.

## D16. Interface in the "Dark Fantasy HUD" style, drawn by our own forge

_Accepted, 2026-12-23, owner._
The owner sent pictures of a commercial interface pack and asked for the same look, but only for elements this game needs. The pack itself is not used: D9 says that we make all art, and its files may not be copied. Instead `src/ui/forge` builds small low-poly solids and writes them as vector pictures when the page opens. This costs no download (about 270 KB of text, made in roughly 50 milliseconds), stays sharp at every size, and later screens can reuse every part.
