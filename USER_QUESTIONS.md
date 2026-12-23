# Questions and Answers

**Status: questions 1 to 20 were answered on 2026-12-22 by the owner and their friend. Question 21 is new and open.** The plan is updated to match. These answers outrank the design documents if the two ever disagree.

---

## Part A: The big ones

### 1. Camera angle

The GDD says top-down and that the whole room is visible. The angle is still open. It affects everything we build, so it is expensive to change later.

![Three camera angles](docs/concepts/camera-angles.jpg)

- **A)** 90 degrees, straight down. Best overview, but you mostly see heads and shoulders.
- **B)** About 60 degrees. Clear overview, and you still see characters, armour and walls.
- **C)** About 45 degrees. Most impressive models, but distances are harder to judge and rooms must be smaller.

**Recommended: B.**

**Your answer:** **B**, about 60 degrees.

### 2. Art style

Both images come from a quick test I made with code only. The finished game will be more detailed than this.

![Two art styles](docs/concepts/art-styles.jpg)

- **A)** Sculpted, dark, with realistic materials and light.
- **B)** Low-poly with flat, faceted surfaces.

**Recommended: A.** It fits the dark setting and looks more impressive.

**Your answer:** **A**, sculpted, dark, detailed.

### 3. How many layers are in version 1.0?

The GDD fully describes four layers and lists three more as possible. The story's goal is to find the origin of the curse, so a game with only four layers would have no real ending.

- **A)** Four layers, plus a short finale with only a final boss.
- **B)** Five layers: the four planned ones plus "Origin of the Curse" with 10 levels and the final boss. 50 levels in total.
- **C)** All seven layers, 70 levels. Much more work, and a winning run becomes very long.

**Recommended: B.** The Temple and Shadow World can follow as updates.

**Your answer:** **B**, five layers.

### 4. How long should a winning run take?

With permadeath, a death near the end costs the whole run. The game always saves, so a run can be spread over several days.

- **A)** About 1 hour, with 3 to 4 rooms per level.
- **B)** About 2 to 2.5 hours, with 5 to 8 rooms per level.
- **C)** 4 hours or more, with large levels.

**Recommended: B.**

**Your answer:** **B**, about 2 to 3 hours, maybe more.

### 5. How hard should it be?

- **A)** Relaxed. Most players beat the first boss within one or two runs.
- **B)** Hard but fair. The first boss falls after about 4 to 8 runs, and winning takes many attempts.
- **C)** Brutal. Only for experts.

**Recommended: B.** There is one difficulty for everyone, as the GDD describes.

**Your answer:** **B**, hard but fair.

### 6. Controls

The GDD _suggests_ right mouse for dodging and Space for the heavy attack. Most action games do it the other way round, because the thumb on Space reacts fastest and both attacks then sit on the mouse. The GDD also has no key for healing potions.

- **A)** Space dodges, right mouse is the heavy attack, `Q` drinks a potion.
- **B)** Exactly as in the GDD, with `Q` for potions.

**Recommended: A.** All keys can be changed in the settings, and the GDD layout is one click away.

**Your answer:** **A**, Space dodges.

### 7. Which games should it feel like?

Name games you and your friend love, and what you love about them. This helps me more than any other answer.

**Recommended:** fast, precise fights like _Hades_, loot and mood like _Diablo_, room structure like _The Binding of Isaac_.

**Your answer:** A mix of _Hades_, _Diablo_ and _The Binding of Isaac_.

---

## Part B: Content and taste

### 8. Languages

- **A)** German and English, chosen by the browser and changeable in the settings.
- **B)** German only.
- **C)** English only.

**Recommended: A.** Easy now, expensive later.

**Your answer:** **C**, English only.

### 9. The hero

- **A)** One fixed, nameless hero with a hood and red cloth. Equipment is visible on the body.
- **B)** Choose between a male and a female hero.
- **C)** A named hero with a face and personality. Please tell me who.

**Recommended: A.** The GDD asks for one main character, and the equipment gives them their look.

**Your answer:** **A**, one fixed look, changed through equipment.

### 10. The village

- **A)** A short opening scene, then a small playable area at the mine entrance with two or three villagers who comment on your last run.
- **B)** Opening scene only, then straight into the mine.
- **C)** A larger village to walk around in.

**Recommended: A.** It matches "the player starts again at the mine entrance" and stays skippable.

**Your answer:** **A**, short opening.

### 11. What is the origin of the curse?

The GDD leaves this open. My suggestion:

> The village's founder, the **First Miner**, found something under the mountain and made a bargain: the ore never runs out as long as someone keeps digging. The founder never stopped. Now the mountain calls others to join. Each of the four bosses guards one piece of the founder's broken lantern, and all four pieces open the way to the Origin.

**Recommended:** use this. If you or your friend have your own idea, a few sentences are enough.

**Your answer:** Own idea: _"The villagers dug too deep. They awakened an evil spirit that haunts the mines. Put it to rest to clear the mines."_

### 12. Weapons

The GDD names shortsword, longsword and greatsword as examples.

- **A)** Six classes: those three plus twin daggers, war hammer and spear. Each has its own combo.
- **B)** Only the three swords.
- **C)** Six classes plus a bow or magic for the player.

**Recommended: A.** Variety without weakening the focus on close combat.

**Your answer:** **A**, six classes: short-, long- and greatsword, twin daggers, war hammer, spear.

### 13. Violence

- **A)** Dark but restrained: some dark blood, enemies crumble to dust. Blood can be switched off.
- **B)** No blood at all.
- **C)** Very bloody.

**Recommended: A.**

**Your answer:** **A**, dark but restrained.

### 14. Music and sound

- **A)** I generate everything by code, like the graphics. Good for dark ambience, percussion, bells and effects. It will not sound like a recorded orchestra.
- **B)** Effects by code, music from free libraries.
- **C)** You or someone you know makes the music.

**Recommended: A.** Tracks can be replaced later without changing the game.

**Your answer:** **A**, Claude generates sounds and music.

---

## Part C: Practical things

### 15. Will you ever earn money with the game?

**Important:** the free Vercel Hobby plan is only for personal, non-commercial projects. Ads or a paid version would need the Pro plan or another host.

- **A)** Free and non-commercial for now. We decide again before a Windows release.
- **B)** It will be sold later. The free web version then becomes a demo or moves to another host.

**Recommended: A.**

**Your answer:** **A**, free version.

### 16. Testing on Vercel

You need to connect the project once. **Not yet:** Vercel builds immediately, and there is no game to build. I will remind you when Milestone 1 is ready. It takes a few minutes:

1. Sign in at vercel.com with your GitHub account.
2. Choose **Add New, Project** and import `The-Cursed-Depths`.
3. Click **Deploy**. The project brings its own settings.

After that, every version I upload gets a test address automatically. Test addresses normally ask for a Vercel login. If your friend should test as well, send them a shareable link, or use the public main address.

- **A)** You connect Vercel, and we test there.
- **B)** You run the game on your own PC with Node.js, and we connect Vercel later.

**Recommended: A.**

**Your answer:** The owner manages Vercel. Claude only pushes to GitHub.

### 17. How do finished milestones reach the main version?

The repository was empty, so it has no `main` branch yet. Everything is on my working branch. With either answer I would create `main` from the approved plan first.

- **A)** I open one pull request per milestone. You test, approve and merge it.
- **B)** I merge it myself after you write "Milestone approved".

**Recommended: A.** You keep full control of the public version.

**Your answer:** **A**, one pull request per milestone.

### 18. Gamepad

- **A)** Keyboard and mouse only in 1.0, as in the GDD. The code is prepared for a gamepad.
- **B)** Full gamepad support in 1.0.

**Recommended: A.** A gamepad is a good addition for the Windows version.

**Your answer:** **A**, keyboard and mouse.

### 19. Your PC

Which graphics card and processor do you have, which screen resolution, and which browser? What about your friend?

**Recommended assumption:** Full HD at 60 fps on a mid-range gaming PC, and lower settings on laptops without a graphics card. Chrome, Edge and Firefox.

**Your answer:** Optimised for desktop, Full HD by default. Do not worry about performance. Otherwise as recommended.

### 20. How strictly should I follow the GDD?

- **A)** Everything marked "Entscheidung" is fixed. I may tune numbers and fill gaps, and I record every change.
- **B)** Follow it word for word and ask about every difference.
- **C)** Complete freedom, as long as the game gets better.

**Recommended: A.**

**Your answer:** **A**, "Entscheidung" is fixed. Tune, fix and fill everything else freely.

---

## Part D: New since version 0.1

### 21. How free should the world be?

Your friend found the plan "too much roguelike" and wants a world that can be explored more freely. I asked three questions before milestone 3:

| Question                 | Answer                                                                                                                                    |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| How is the world built?  | **Big open areas.** Each layer is one connected map that can be explored in any order, instead of random floors with small rooms          |
| What happens at a death? | **Wake at the last camp.** Level, equipment and map stay, a part of the gold is lost, enemies return. Permadeath is an optional hard mode |
| When do doors close?     | **Only in special fights**, for example at the seals. You can run away from everything else                                               |

This replaces the answers to question 4 about runs. The length of the whole game stays the same.

### 22. The look of the interface

**Your answer:** a little more like before again, but still looking good. The golden mouse pointer is great and stays. See D18 in [DECISIONS.md](docs/DECISIONS.md).

---

## What I will do unless you object

These are smaller gaps in the GDD. Nobody objected, so they are part of the plan. They can still be changed at any time.

| Topic                   | Plan                                                                                             |
| ----------------------- | ------------------------------------------------------------------------------------------------ |
| Aiming                  | The hero looks and attacks towards the mouse cursor                                              |
| Combo                   | A click is one attack, holding the button plays the whole combo (your feedback after 0.1)        |
| Inventory               | 24 spaces. The game pauses while it is open                                                      |
| Unwanted items          | Can be broken down for a little gold, or sold to a merchant for more                             |
| Going back              | Always possible, everywhere in the mine                                                          |
| Quitting during a fight | You continue where you stood, with the same health. Beaten enemies stay beaten                   |
| Potions                 | Three, filled up at every camp                                                                   |
| Secret rooms            | Behind loose stones that a heavy attack breaks                                                   |
| Status effects          | Frost slows and freezes, fire burns, poison stacks, shadow marks                                 |
| Camera shake            | Short and light, can be switched off                                                             |
| Too strong GDD values   | Two random item bonuses were stronger than the special items, so I lowered them (see BALANCE.md) |
| Online features         | None: no accounts, no leaderboards. Everything is stored on the player's PC                      |
| After winning           | Ending and credits. No New Game Plus in 1.0                                                      |
