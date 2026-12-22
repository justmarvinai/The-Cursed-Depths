# Changelog

All notable changes. Format based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions follow the milestones in [ROADMAP.md](ROADMAP.md).

## [Unreleased]

### Changed

- Holding the attack button plays the whole combo again and again. Clicking still works. The old option for it is gone
- Attacks no longer stop the hero. The legs keep running while the sword swings, in every direction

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
