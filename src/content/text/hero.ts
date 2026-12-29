import type { Beard, Body, Build, Hair, Mark } from '../appearance.ts';
import type { HeroClass } from '../classes.ts';
import type { CosmeticId, WearSlot } from '../cosmetics.ts';
import type { Piece } from '../gear.ts';
import type { PowerId } from '../powers.ts';

/** Every word about who the hero is, what they wear and what it can do. */
export const HERO_TEXT = {
  classes: {
    knight: {
      name: 'Knight',
      line: 'Longsword and plate',
      about:
        'Steady blows, wide enough for a small group, and the heaviest metal in the village. Forgives mistakes.',
    },
    assassin: {
      name: 'Assassin',
      line: 'Twin daggers and leather',
      about:
        'The fastest hands down here, and the shortest reach. In, out, and gone before anybody turns around.',
    },
    barbarian: {
      name: 'Barbarian',
      line: 'Greatsword and furs',
      about: 'One blow for a whole room. Every blow takes its time, and so does every wound.',
    },
    viking: {
      name: 'Viking',
      line: 'Twin hammers and scales',
      about:
        'A hammer in each hand, and a storm of them when it gets crowded. The worse it looks, the better.',
    },
    lancer: {
      name: 'Lancer',
      line: 'Spear and mail',
      about:
        'Keeps everybody at arm’s length, and then one more. Whoever dodges at the last moment owns the fight.',
    },
    templar: {
      name: 'Templar',
      line: 'War hammer and vows',
      about: 'Slow, holy and hard to move. The ground shakes, shields break, and nobody asks twice.',
    },
  } satisfies Record<HeroClass, { name: string; line: string; about: string }>,

  pieces: {
    weapon: 'Weapon',
    helmet: 'Head',
    chest: 'Chest',
    gloves: 'Hands',
    trousers: 'Legs',
    boots: 'Feet',
  } satisfies Record<Piece, string>,

  /** What the pieces of each class are called. */
  armour: {
    knight: ['Helm', 'Breastplate', 'Gauntlets', 'Tassets', 'Greaves'],
    assassin: ['Hood', 'Jerkin', 'Gloves', 'Trousers', 'Boots'],
    barbarian: ['Skull Cap', 'War Harness', 'Bracers', 'Kilt', 'Fur Boots'],
    viking: ['Horned Helm', 'Scale Coat', 'Arm Rings', 'Leg Wraps', 'Sea Boots'],
    lancer: ['Coif', 'Mail Shirt', 'Mittens', 'Leggings', 'Riveted Boots'],
    templar: ['Great Helm', 'Tabard', 'Fists', 'Mail Skirt', 'Sabatons'],
  } satisfies Record<HeroClass, readonly [string, string, string, string, string]>,
  /** The word before it, for each stage: what they brought along, and what Runa has made of it since. */
  made: {
    knight: ['Old', 'Heartwood', 'Glacier', 'Basalt', 'Bonewrought'],
    assassin: ['Worn', 'Barkhide', 'Sealskin', 'Salamander', 'Shroud'],
    barbarian: ['Moth-Eaten', 'Mossback', 'Snowbear', 'Cinderwolf', 'Grave Bear'],
    viking: ['Rusty', 'Thornwood', 'Rimed', 'Firebrand', 'Barrow'],
    lancer: ['Patched', 'Vinewoven', 'Frostwoven', 'Soot-Black', 'Mourner’s'],
    templar: ['Humble', 'Greenvow', 'Whitevow', 'Ashvow', 'Lastvow'],
  } satisfies Record<HeroClass, readonly [string, string, string, string, string]>,
  weapons: {
    knight: [
      {
        name: 'Father’s Longsword',
        story: 'It hung above the fireplace for thirty years. The fireplace was not amused.',
      },
      {
        name: 'Heart and Root',
        story: 'Grown around a blade that somebody lost in the oldest tree. It still beats, once every hour.',
      },
      { name: 'Blade of the Gale', story: 'The holes were not made by a smith. The wind wanted out.' },
      { name: 'Blackpowder Oath', story: 'The powder is in the groove. The oath was a loud one.' },
      { name: 'Shadow Blade', story: 'It casts no shadow. It is one.' },
    ],
    assassin: [
      { name: 'Kitchen Knives', story: 'Both of them know how to cut. Nobody asked them what.' },
      { name: 'The Whispers', story: 'Two leaves, folded once. The green one never saw them either.' },
      {
        name: 'Pale Sisters',
        story: 'They were cold before the ice came. They finish each other’s sentences.',
      },
      { name: 'Ember Twins', story: 'Struck from one bar, on one day. They hate to be apart.' },
      {
        name: 'Word and Echo',
        story: 'The left one says it. The right one says it again, a little later, and not quite the same.',
      },
    ],
    barbarian: [
      { name: 'Barn Door', story: 'That is not its name. It is what everybody says when they see it.' },
      { name: 'Mooncap Cleaver', story: 'The mushrooms were there first. The blade came later.' },
      { name: 'Halvar’s Avalanche', story: 'First the silence. Then the mountain.' },
      { name: 'Furnace Blade', story: 'It was never finished. It is still in the fire.' },
      { name: 'The Last Word', story: 'He never said much at a funeral. He let the spade finish.' },
    ],
    viking: [
      { name: 'Boat Hammers', story: 'They built nine ships. None of them ever came this far down.' },
      {
        name: 'Thunderhorn',
        story: 'Both halves of one horn. The beetle is said to be still looking for them.',
      },
      { name: 'Winter and Winter', story: 'Up there, that is also what they call the two seasons.' },
      { name: 'Colossus’ Fists', story: 'They are still warm on the inside.' },
      { name: 'Barrow Bells', story: 'They ring for the dead. The dead have learned to come.' },
    ],
    lancer: [
      { name: 'Hay Fork, Improved', story: 'Two of the three prongs were in the way.' },
      { name: 'Sporethorn', story: 'Do not breathe in while you hold it. Do not breathe out either.' },
      { name: 'Warden’s Vigil', story: 'She never let go of it. Not to eat, not to sleep, not to die.' },
      { name: 'Riverlighter', story: 'Dipped once into the burning river. The river followed.' },
      {
        name: 'Gravecaller',
        story: 'The dead dig out whoever carries it. So far they have always known whom.',
      },
    ],
    templar: [
      { name: 'Chapel Hammer', story: 'It was for the bell. The bell is still sorry.' },
      { name: 'Rootsworn', story: 'He planted his word in the ground and came back when it had grown.' },
      { name: 'Winterheart', story: 'It beats. Slowly, about once each winter.' },
      {
        name: 'Judgement',
        story: 'Cast from the bells of the Lava Chambers. It has heard every confession.',
      },
      { name: 'Gravedigger’s Pick', story: 'One notch in the haft for every grave. There is still room.' },
    ],
  } satisfies Record<HeroClass, readonly { name: string; story: string }[]>,

  /** What the elements of the stages do on a blade. */
  element: {
    frost: 'Hits chill',
    fire: 'Hits burn',
    poison: 'Hits poison',
    shadow: 'Hits mark',
  },

  powers: {
    wind: { name: 'Quick Step', effect: 'The first hit after a dash deals 25% more damage.' },
    blood: {
      name: 'Blood for Blood',
      effect: 'Critical hits give back 0.6% of your health, twice as much below half health.',
    },
    rage: { name: 'Rage', effect: 'An unbroken combo adds up to 15% more attack speed.' },
    guardian: {
      name: 'Shieldbearer',
      effect: 'Your armour holds off one blow completely, every 20 seconds.',
    },
    maul: { name: 'Aftershock', effect: 'Heavy attacks shake the ground a second time.' },
    canary: {
      name: 'Held Breath',
      effect: 'A dash at the last moment slows everything else for 0.6 seconds.',
    },
    powder: {
      name: 'Blackpowder',
      effect: 'Explosions do nothing to you. The last blow of a combo leaves a small charge.',
    },
    vigil: { name: 'Vigil', effect: 'Heavy attacks send a row of ice through the ground ahead.' },
    heart: {
      name: 'Cold Heart',
      effect: 'The cold cannot freeze you. It freezes everybody around you instead, every 12 seconds.',
    },
    pale: {
      name: 'Shatter',
      effect: 'Enemies that die cold burst into ice and hurt everybody next to them.',
    },
    avalanche: { name: 'Avalanche', effect: 'Deals 35% more damage to enemies that are dazed or frozen.' },
    ember: {
      name: 'Fire Within',
      effect:
        'Drinking a potion sets everybody around you on fire and drives out the cold. Flames hurt you only half as much.',
    },
    silk: {
      name: 'Silken Step',
      effect: 'Webs and mire do not hold you. Whoever you dash past is chilled.',
    },
    colossus: {
      name: 'Coat of Ice',
      effect:
        'Whoever hits you is chilled. Every 15 seconds ice grows on you and takes half of the next blow.',
    },
    winter: {
      name: 'Deep Winter',
      effect: 'Your blows slow enemies. The cold bites deeper and stays twice as long.',
    },
    gale: { name: 'Gale', effect: 'Every third blow sends a wind through everybody in its way.' },
    fists: {
      name: 'Open Ground',
      effect: 'Heavy attacks open the ground: a line of lava runs away from you.',
    },
    hide: {
      name: 'Fireproof',
      effect: 'You cannot catch fire. Burning ground heals you. The lava itself does not.',
    },
    twins: {
      name: 'Embers',
      effect: 'Every light hit leaves an ember. The last blow of a combo sets all of them off.',
    },
    ashwalkers: {
      name: 'Trail of Ash',
      effect: 'Your dashes leave burning ground behind, and flames hurt you only half as much.',
    },
    crown: {
      name: 'Berserk',
      effect: 'The less health you have, the harder you hit: up to 50% more damage.',
    },
    furnace: {
      name: 'Furnace',
      effect: 'Hold the heavy attack to heat the blade. The blow deals up to three times the damage.',
    },
    slag: {
      name: 'Slag',
      effect: 'Standing still covers you in slag that holds off up to 35% of every blow. Walking breaks it.',
    },
    firm: {
      name: 'Deep Roots',
      effect: 'Nothing can hold you, slow you down in the mire, push you back or throw you off balance.',
    },
    root: {
      name: 'Grasping Roots',
      effect: 'Your heavy attack lets roots hold everybody it hits for 1.8 seconds.',
    },
    mooncap: {
      name: 'Mooncap',
      effect: 'Poison cannot hurt you. Every poisoned enemy that dies gives back 3% of your health.',
    },
    whisper: {
      name: 'Unseen',
      effect:
        'You fade from sight if you do not strike for 1.6 seconds. The first blow out of hiding deals 120% more damage.',
    },
    thorns: {
      name: 'Thorns',
      effect: 'Whoever strikes you with their own hands takes 130% of your normal hit.',
    },
    garden: {
      name: 'Garden',
      effect: 'Every ninth enemy you defeat leaves a flower. It restores 14% of your health.',
    },
    spores: {
      name: 'Spores',
      effect: 'When you are hurt, a cloud of spores poisons everybody around you. Every 5 seconds.',
    },
    thunder: {
      name: 'Thunder',
      effect: 'When your circling hammers fade, a clap of thunder throws everybody around you off balance.',
    },
    shadowBlade: {
      name: 'Second Blade',
      effect: 'One blow in five is struck by a second blade of shadow, for 80% of your normal hit.',
    },
    hollow: {
      name: 'Hollow Step',
      effect:
        'Your dash becomes a teleport: through enemies, over the void. Whoever stands in its way is hurt and marked.',
    },
    echo: { name: 'Echo', effect: 'Every fifth blow is repeated by your shadow, for 80% of its damage.' },
    gravebound: {
      name: 'Gravebound',
      effect:
        'Whoever you defeat frees one of the dead. They fight for you for 6 seconds, up to three at once.',
    },
    grace: {
      name: 'Grace',
      effect:
        'A deadly blow leaves you with 1 health and stuns everybody around you. Lit again at every fire.',
    },
    pick: {
      name: 'Notches',
      effect: 'Grows with your work: 1% more damage for every group of enemies beaten with it, up to 25%.',
    },
    lastWord: {
      name: 'Last Word',
      effect:
        'A heavy blow buries whoever has less than 34% of their life left. Every one you put in the ground heals 4.',
    },
  } satisfies Record<PowerId, { name: string; effect: string }>,
  graves: (packs: number, gain: string): string =>
    packs === 0
      ? 'No groups beaten yet'
      : `${packs} ${packs === 1 ? 'group' : 'groups'} so far: ${gain} damage`,

  /** The first screen of a new game. */
  creator: {
    title: 'Who goes down there?',
    returning: 'The Depths have changed. Who are you now?',
    returningHint:
      'Your old equipment has been melted down into scraps and cores. The way and your level stay yours.',
    who: 'Calling',
    looks: 'Looks',
    body: 'Body',
    build: 'Build',
    face: 'Face',
    skin: 'Skin',
    hair: 'Hair',
    hairColour: 'Hair colour',
    beard: 'Beard',
    eyes: 'Eyes',
    mark: 'Marks',
    helmet: 'Show the helmet',
    chance: 'Surprise me',
    turn: 'Drag to turn',
    begin: 'Go down',
    goOn: 'Go on',
    before: 'the one before',
    after: 'the next one',
    near: 'Look at the face',
    far: 'See everything',
    trait: 'From the first day',
    demands: ['Easy to learn', 'Takes some practice', 'For quick hands'],
    face_: (n: number): string => `Face ${n + 1}`,
    bodies: { male: 'Male', female: 'Female' } satisfies Record<Body, string>,
    builds: { lean: 'Lean', strong: 'Strong', broad: 'Broad', stout: 'Stout' } satisfies Record<
      Build,
      string
    >,
    skins: [
      'Porcelain',
      'Fair',
      'Tanned',
      'Bronze',
      'Brown',
      'Ebony',
      'Grave-pale',
      'Moss-touched',
      'Dusk-touched',
    ],
    hairs: {
      none: 'None',
      cropped: 'Cropped',
      swept: 'Swept back',
      long: 'Long',
      tail: 'Tail',
      braids: 'Braids',
      mohawk: 'Crest',
      curls: 'Curls',
      bun: 'Bun',
      wild: 'Wild',
    } satisfies Record<Hair, string>,
    hairColours: ['Soot', 'Umber', 'Chestnut', 'Copper', 'Ember', 'Straw', 'Ash', 'Slate', 'Pine', 'Wine'],
    beards: {
      none: 'None',
      stubble: 'Stubble',
      moustache: 'Moustache',
      goatee: 'Goatee',
      full: 'Full beard',
      braided: 'Braided beard',
    } satisfies Record<Beard, string>,
    eyeColours: ['Brown', 'Blue', 'Green', 'Grey', 'Amber', 'Red'],
    marks: {
      none: 'None',
      scar: 'Scar',
      claw: 'Claw marks',
      stripes: 'War paint',
      soot: 'Soot',
      runes: 'Runes',
    } satisfies Record<Mark, string>,
  },

  gear: {
    stage: ['From home', 'Enchanted Jungle', 'Frost Caverns', 'Lava Chambers', 'Forgotten Tombs'],
    rank: (rank: number, most: number): string => `Step ${rank} of ${most}`,
    powers: 'What you can do',
    trait: 'Your calling',
    byWeapon: 'Your weapon',
    bySet: 'Your whole armour',
    later: 'Runa’s next work on it will teach it something.',
    laterSet: 'Once all five pieces are made for a deeper stage.',
    wears: 'Costumes',
    wearsHint: 'They do nothing at all. They do it with style.',
    noWears: 'The trader has things that nobody needs.',
    helmet: 'Show the helmet',
    pouch: 'Pouch',
    scraps: (n: number): string => (n === 1 ? '1 scrap' : `${n} scraps`),
    cores: (n: number): string => (n === 1 ? '1 core' : `${n} cores`),
    scrapHint: 'Scraps make your gear stronger, at any fire. Everybody down here drops them.',
    coreHint: 'Cores are for the last steps. Only the strong ones carry them.',
    gemHint: 'Runa needs gems to remake a piece at her forge. Dig them out of the rock.',
    armour: (n: number): string => `${n} armour`,
    next: 'Next step',
    pick: 'Choose a piece to see everything about it.',
    patternFound: (tier: number): string =>
      `You have found a pattern: ${['', '', 'Enchanted Jungle', 'Frost Caverns', 'Lava Chambers', 'Forgotten Tombs'][tier]}. Runa will know what to do with it.`,
    wearFound: 'It does nothing. It does it very well.',
    parts: (n: number, core: boolean): string =>
      core ? `+${n} ${n === 1 ? 'core' : 'cores'}` : `+${n} ${n === 1 ? 'scrap' : 'scraps'}`,
    needScraps: (n: number): string => `${n} more ${n === 1 ? 'scrap' : 'scraps'} needed`,
    needCores: (n: number): string => `${n} more ${n === 1 ? 'core' : 'cores'} needed`,
    steal: (share: string): string =>
      `Your blows give back ${share} of their damage as health, and a little more against a group.`,
    calling: 'Calling',
    gives: {
      hit: (n: string): string => `+${n} damage`,
      armour: (n: string): string => `+${n} armour`,
      critChance: (n: string): string => `+${n} critical chance`,
      health: (n: string): string => `+${n} health`,
      attackSpeed: (n: string): string => `+${n} attack speed`,
      guard: (n: string): string => `${n} less damage taken`,
      moveSpeed: (n: string): string => `+${n} movement speed`,
      dashCooldown: (n: string): string => `${n} faster dash recovery`,
      element: (n: string, what: string): string => `+${n} ${what} damage`,
      resist: (n: string, what: string): string => `+${n} ${what} resistance`,
    },
    elements: { frost: 'frost', fire: 'fire', poison: 'poison', shadow: 'shadow' },
  },

  wears: {
    partyHat: { name: 'Party Hat', story: 'Somebody down here has a birthday. Nobody remembers who.' },
    cookHat: { name: 'Camp Cook’s Hat', story: 'He put the mushrooms into the soup. All of them.' },
    henHat: { name: 'Hen', story: 'She is not a hat. She has agreed to sit there.' },
    candleHat: { name: 'Candle Hat', story: 'The wax runs into the eyes. The light is lovely.' },
    capHat: { name: 'Toadstool', story: 'Picked with permission.' },
    pumpkinHat: { name: 'Pumpkin', story: 'It was dinner. Then it was winter.' },
    potHat: { name: 'Soup Pot', story: 'Holds three litres, or one idea.' },
    fishHat: { name: 'Herring', story: 'Fresh, says the trader. He did not say when.' },
    noseGlasses: {
      name: 'False Nose',
      story: 'The perfect disguise. The dead have never seen a nose like that.',
    },
    redNose: { name: 'Red Nose', story: 'It squeaks. You will find out when.' },
    eyePatch: { name: 'Eye Patch', story: 'Both of your eyes are fine. That is not the point.' },
    magpieMask: {
      name: 'Magpie Mask',
      story: 'He left it behind. It still looks at everything that shines.',
    },
    tinyWings: { name: 'Tiny Wings', story: 'They work very hard. You will never fly.' },
    keyBack: { name: 'Wind-Up Key', story: 'Turn it three times before every fight. Nothing will happen.' },
    moleBack: {
      name: 'Sleeping Mole',
      story: 'A cousin of the one with the cart. He was told this is a bed.',
    },
    shellBack: {
      name: 'Snail Shell',
      story: 'There is still a letter in it for whoever lived there before.',
    },
  } satisfies Record<CosmeticId, { name: string; story: string }>,
  wearSlot: { hat: 'Head', face: 'Face', back: 'Back' } satisfies Record<WearSlot, string>,
} as const;
