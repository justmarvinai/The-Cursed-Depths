# Changelog

All notable changes. Format based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions follow the milestones in [ROADMAP.md](ROADMAP.md).

## [Unreleased]

### Changed

The whole interface has a new look, following pictures chosen by the owner: carved iron and bone, red light from below, skulls, thorns and spears.

- Health and dash are two glass orbs in the middle of the bottom edge. The skull below the health orb opens red eyes when health is low
- Each potion on the belt has its own slot with a golden flask, which runs empty while drinking
- The wave number sits in a red diamond with a horned skull, the slain enemies stand below
- Banners hang between two spears. Elites have an iron bar with a skull mark
- Title, loading, pause, settings, death, error and developer screens are rebuilt in the same style
- New fonts: Pirata One for titles, Manuale for text
- The interface grows with the window, also above Full HD, and shrinks in very small windows so that every button stays in reach
- The camera goes a little further down, so the bar never hides the hero
- The mouse pointer in a fight is a golden mark

### Added

- The forge (`src/ui/forge`): draws all ornaments as low-poly vector art when the page opens. `node tests/shots/sheet.ts` shows them on one sheet
- A round button closes the settings

### Fixed

- The pictures in the README were missing on GitHub, because the folder was ignored by git

## [0.2.0] - 2026-12-23

### Added

Milestone 2 "Dangers of the Mine":

- Four new enemies: Gloom Bat (dives in a straight line), Powder Man (throws dynamite that can be knocked back), Timber Guard (blocks from the front), Lantern Bearer (makes others faster and stronger)
- Elites: bigger, named, with one of eight modifiers. Enraged, Swift, Shielded, Vampiric, Volatile, Splitting, Commanding, Defiling
- Traps that hurt both sides: floor spikes, mine carts, falling rock, powder kegs. Enemies can be lured or thrown into them, and thrown against walls
- Frost, fire, poison and shadow effects. Until there is equipment in milestone 4, they are switched on in the developer menu
- Healing potions (Q): start with one, carry up to three. Enemies sometimes drop one, and every cleared room gives one
- Five new rooms: Powder Store, Spike Gallery, Cart Crossing, Fallen Hall, Deep Shaft. After four waves the way to the next room opens
- Waves are bought from a budget that mixes roles, and every new enemy introduces itself in its own wave
- 37 new sounds. Every attack and every trap has its own warning
- Developer menu: all enemies, elites, rooms, elements and endless potions

### Changed

- Holding the attack button plays the whole combo again and again. Clicking still works. The old option for it is gone
- Attacks no longer stop the hero. The legs keep running while the sword swings, in every direction
- Big enemies flash less when hit, so their own attacks stay visible
- Settings saved by version 0.1 are kept and get a key for the potion

## [0.1.0] - 2026-12-22

### Added

Milestone 1 "First Blood":

- Playable fight in the Rail Hub, the first finished mine room, with endless waves that grow harder
- The hero: sculpted model, cloth cape, animations for walking, combo, heavy attack, dash, hits and death
- Longsword with a three-hit combo and a heavy attack. Presses shortly before the end of a move still count
- Dash with a short time of invulnerability. A dodge at the last moment slows time for an instant
- Cursed Miner with an overhead swing and a side swing, Cave Rat packs that circle and leap. At most two attack at once
- Clear warnings: wind-up pose, sound, glow, and a red ground marker for heavy attacks
- Hit-stop, sword trails, sparks, crystal splinters, damage numbers, camera shake, enemies that crumble to dust
- 25 generated sound effects with variations, cave echo and ambience
- Title, pause, settings and death screens. Best wave, kills and time are saved
- Settings for four quality levels, volumes, shake, flashes, damage numbers, hold-to-attack and all keys
- Developer menu (F1): choose the wave, spawn enemies, god mode, one-hit kills, slow motion, hitboxes, seed
- If the graphics driver restarts, the game pauses and builds the picture again
- Pipeline that generates all 28 models in about 9 seconds, unit tests, browser tests and automatic checks on GitHub

### Changed

- Collision uses one distance map per room instead of line segments
- Plan updated with the owner's answers: new origin story with an evil spirit that must be put to rest, new final boss, English only, longer runs with one more room on most floors, visuals before low-end performance

Planning:

- Complete plan: game design, content, balance, architecture, art direction, audio, testing, decision log and roadmap
- 20 questions for the owner, each with a recommended default
- Concept images from a code-only look test: Old Mine room, three camera angles, two art styles
- Guides for coding agents
- Original GDD 0.4, unchanged
