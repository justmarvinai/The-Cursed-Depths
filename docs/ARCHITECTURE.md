# Architecture

How the game is built and why. The rules agents must follow while coding are in [AGENTS.md](../AGENTS.md). Reasons for the bigger choices are in [DECISIONS.md](DECISIONS.md).

## Stack

| Part            | Choice                                    | Why                                                                       |
| --------------- | ----------------------------------------- | ------------------------------------------------------------------------- |
| Language        | TypeScript 7, strict                      | Catches content and refactoring mistakes across a large game              |
| Build           | Vite 8                                    | Fast dev server, small static output, works for Vercel and Electron alike |
| 3D              | three.js 0.187, `WebGLRenderer` (WebGL 2) | Mature, predictable, runs everywhere                                      |
| Post-processing | `postprocessing` 6.39, `n8ao` 2.1         | Bloom, ambient occlusion, colour grading in few passes                    |
| Interface       | React 19, Zustand 5, CSS Modules          | Inventory, tooltips and menus are real UI work                            |
| Physics         | Own 2D collision on the ground plane      | All gameplay is flat. No physics engine to download or fight with         |
| Audio           | Web Audio API, own synthesis              | All sounds are generated, nothing to download                             |
| Tests           | Vitest 5, Playwright 1.63                 | Logic tests, plus real browser checks and screenshots                     |
| Lint and format | Biome 2                                   | One fast tool                                                             |
| Hosting         | Vercel Hobby, static files only           | No server functions, so most Hobby limits never apply                     |

**Version pin:** `postprocessing` 6.39.6 supports three.js only below 0.188. Stay on three 0.187.x until it catches up.

No backend, no database, no accounts, no analytics. The game works offline once loaded.

## Layers of the code

```
src/
  sim/        Game rules. Pure TypeScript. No three.js, no DOM, no React.
    core/       fixed-step loop, seeded random streams, events, maths
    combat/     attacks, hitboxes, damage, status effects, poise
    entities/   player, enemies, elites
    room/       distance map, traps
    ai/         behaviours, attack tokens, steering, boss scripts
    dungeon/    floor generator, templates, encounters, doors
    items/      item rolls, affixes, inventory, loot tables
    run/        waves, encounter budget, later run state and progression
  content/    Data only: enemies, bosses, items, rooms, layers, balance, texts
  render/     Shows the simulation. Reads it, never changes it.
    scene/      room building, camera, lights, layer looks
    characters/ skeletons, animation, equipment on the body
    fx/         particles, trails, decals, screen effects
    materials/  shaders and procedural textures
  audio/      sound recipes, which event makes which sound, mixer
  ui/         React: HUD, inventory, menus, dialogs
    forge/      draws all ornaments of the interface as vector pictures
  input/      keyboard and mouse to actions, rebinding
  platform/   storage, fullscreen, quit. Browser now, Electron later.
  app/        start-up, screens, loading, room changes, the test bot
art/          Asset generators (sculpts, skeletons, icons), run at build time
tests/        unit, simulation, browser
```

**Main rule:** `sim` imports nothing from `render`, `ui`, `audio` or `three`. A test enforces it. This gives us:

- combat and dungeon tests in milliseconds, without a browser
- a bot that plays thousands of runs for balancing
- saves that contain only plain data
- visuals that can change without breaking rules

### One frame

```
input -> actions -> sim.step() 0..n times at a fixed 60 Hz -> events
      -> render interpolates between the last two states
      -> events trigger effects, sounds and UI updates
```

- Fixed steps make dashes and hit windows identical at 60, 144 and 240 Hz.
- After a long stall at most 5 steps run, so the game slows down instead of jumping.
- React is not involved in per-frame work. Fast HUD values are written directly to the DOM.

### Randomness

One run seed feeds separate streams for dungeon, encounters, loot, AI and effects. A cosmetic change therefore never alters loot, and any bug can be replayed from its seed. `Math.random` is banned in `sim`.

### Collision

Characters are circles. Each room has one distance map with a cell size of 0.2 m that stores how far the nearest wall or prop is. Collision, navigation and the visible rock walls all read the same map, so what you see is what you bump into. Attacks are arcs, capsules and circles tested on the ground plane. Fast movement is split into small steps so nothing passes through walls. Height exists only visually, except for flying enemies, which ignore ground traps.

### Enemy AI

Each enemy is a small state machine: spawn, approach, position, wind-up, attack, recover, stagger, die. A room director hands out attack tokens and spreads enemies around the player. Navigation uses a flow field per room, updated a few times per second and shared by all enemies.

### Changing rooms

The simulation says `roomDone` and waits. The game builds the next room in the background in small pieces, so pictures keep coming. After 2.3 seconds, and only when the room is ready, the picture fades out, the room is exchanged and the picture fades in. Lights are moved, never added, and every shader was compiled while loading. A browser test plays through several rooms.

### Traps

`sim/room/hazards.ts` owns all traps of a room and tells everything through events: clicked, struck, lit, warned, fell. `render/scene/trapView.ts` shows them, `render/fx/hazardEffects.ts` adds markers and particles, `audio/reactions.ts` the sound. A new trap needs all four places and a warning in each.

## Assets: all generated from code

The look test (images in [concepts/](concepts/)) proved the method and gave real numbers: a full room with characters took about 8 seconds to generate on one CPU thread. That is fine for a build step and too slow for a loading screen, so work is split:

| Asset                                      | When                                      | How                                                                                       |
| ------------------------------------------ | ----------------------------------------- | ----------------------------------------------------------------------------------------- |
| Characters, bosses, weapons, armour, props | **Build time** (`npm run bake`)           | Sculpted as signed distance fields, meshed, given bones and ambient occlusion, compressed |
| Item icons                                 | Build time                                | Rendered from the same models, so icons always match                                      |
| Rock walls and floors                      | **While loading a floor**, in Web Workers | From the room template, so 135 rooms need no download                                     |
| Surface textures                           | At start, on the GPU                      | Shaders write colour, normal and roughness maps                                           |
| Sounds and music                           | At start, in the background               | Synthesised into memory                                                                   |

Baked files are not committed. The build creates them and caches by content hash, so unchanged models are skipped. Vercel Hobby builds allow 45 minutes on 2 CPU cores; our target is under 5.

Details on style and modelling: [ART_DIRECTION.md](ART_DIRECTION.md). Sound: [AUDIO.md](AUDIO.md).

## Performance budget

The game is built for desktop at Full HD **[Q19]**. Reference machine: a mid-range gaming PC at High, which is the default. The owner puts looks before performance, so if a budget and a clearly better picture conflict, the picture wins as long as the reference machine stays smooth. Lower quality levels exist for laptops but do not hold the design back.

**Measured in milestone 2** (High, wave 11, 11 to 13 enemies, all six rooms): 1.19 to 1.29 million triangles and 132 to 160 draw calls. One game step takes 0.04 ms on average in Node, 12 ms at worst in a single step. The download is 4.9 MB, 4.1 MB of it models. No shader is compiled after loading. Frame rates could not be measured, because the development container has no graphics card.

| Measure            | Budget                                                       |
| ------------------ | ------------------------------------------------------------ |
| Frame rate         | 60 fps, never below 50 in the busiest boss moment            |
| Simulation         | 2 ms per frame                                               |
| Draw calls         | 300 including shadows                                        |
| Triangles          | 1,400,000 including shadows (was 1,200,000 before 0.2)       |
| Lights             | fixed pool: 12 point lights, 3 with shadows                  |
| First download     | under 5 MB (was 3 before 0.2), later layers load during play |
| Full game download | under 25 MB                                                  |
| Floor loading      | under 2 s                                                    |
| Memory             | under 700 MB, stable after 50 floors                         |

Rules that keep it there:

- The number of lights never changes at runtime. In three.js that would recompile shaders and stutter. Unused lights are set to zero.
- All shaders are compiled behind the loading screen.
- Repeated props use instancing. Particles, decals, projectiles and damage numbers come from pools.
- Models carry a second, simple set of triangles for shadows, and lamps take turns redrawing theirs.
- Planned for milestone 10: the render scale adapts automatically on slow machines.
- Quality levels: Low, Medium, High, Ultra. They change resolution, shadows, ambient occlusion and particle count, never gameplay information.

## Saving

- One `SaveStorage` interface. In the browser it uses `localStorage`, because writes finish immediately even while the page is closing. In Electron it will write a file.
- Three separate records: run, records (statistics), settings. A broken run can never destroy the statistics.
- The run is written to two alternating slots with a checksum. If the newest is damaged, the previous one loads.
- Every save has a version, and each format change ships with a migration and a test.
- Expected size: under 50 KB.
- The browser is asked to keep the data permanently. Clearing browser data still deletes it, so settings offer export and import as a file.

**Saves belong to one web address.** A Vercel preview address and the production address have separate saves. Save tests should use the same address each time, not the one-off address of a single deployment.

## Vercel Hobby

The owner manages Vercel **[Q16]**. We push to GitHub and make sure the repository builds without manual settings.

| Limit          | Value                     | Our use                                                                                           |
| -------------- | ------------------------- | ------------------------------------------------------------------------------------------------- |
| Data transfer  | 100 GB per month          | At 25 MB per new player, about 4,000 full first downloads a month. Return visits load from cache. |
| Deployments    | 100 per day               | Far below                                                                                         |
| Build          | 45 min, 2 CPU cores, 8 GB | Target under 5 min                                                                                |
| Commercial use | **not allowed**           | The game is free **[Q15]**. Check again before any sale.                                          |

Hashed files are cached for a year. A content security policy allows only our own files. `robots` stays off until release.

## Electron later

Not part of 1.0, but nothing may block it:

- No absolute URLs, no server calls, all files relative and local.
- Everything platform-specific goes through `src/platform/`.
- Electron ships Chromium, so our browser tests already cover its engine.
- No copyrighted assets, so nothing has to be cleared for sale.

## Error handling

- Lost graphics context: pause, restore, continue.
- No WebGL 2: a clear message with help instead of a black screen.
- A crash inside the simulation saves the run, shows a friendly screen with seed and version, and offers to continue from the last room.
