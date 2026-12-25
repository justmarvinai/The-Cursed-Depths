import type { Lines } from './village.ts';

/** What somebody down there has to say. */
export interface TaleText {
  name: string;
  role: string;
  /** Told line after line. After the last one it begins. */
  ask: Lines;
  /** Whoever comes back too early hears this. */
  wait: string;
  /** The line below the map. */
  task: string;
  /** The same once the hero only has to bring it back. */
  back?: string;
  thanks: Lines;
  /** Those who are alive stay, and still have something to say. */
  after?: string;
  /** The person who waits for a letter in another level. */
  other?: { name: string; role: string; wait: string };
  /** What is lost, for the line at the bottom of the screen. */
  thing?: string;
}

export const TALE_TEXT: Readonly<Record<string, TaleText>> = {
  // ---- The Old Mine
  runa: {
    name: 'Runa',
    role: 'prospector, and still breathing',
    ask: [
      'Easy. I am not one of them. My leg is broken, and so is my evening.',
      'I came for the gems, after everybody else had run. Then a gang of the dead took my pickaxe. The big one carries it around like a trophy.',
      'Bring it back, and I will show you where this mine still keeps something worth having.',
    ],
    wait: 'The big one has my pickaxe. He is somewhere on this level, and he does not walk alone.',
    task: 'Find Runa’s pickaxe',
    back: 'Bring Runa her pickaxe',
    thanks: [
      'That is her. Twenty years, and not one crack.',
      'Keep her. I cannot swing her with this leg. Where you see gems in the rock, strike three times. Look at the dead ends, that is where the diggers gave up.',
      'There is a vein right beside me. And save the shards: once I can walk, I know what to do with them.',
    ],
    after: 'Three strikes, and look at the dead ends. I will find you once my leg carries me again.',
    thing: 'Take Runa’s pickaxe',
  },
  button: {
    name: 'Button',
    role: 'a mole that has run away',
    ask: [
      'The mole sniffs at your glove. On its collar hangs a tag: “Button. Belongs to the trader. Bites only the rude.”',
      'It pushes its nose against your knee. It wants to sit beside a fire again.',
    ],
    wait: 'Button sniffs at the ground and waits for you.',
    task: 'Lead Button to a fire',
    thanks: [
      'Button turns around three times and lies down beside the fire. Somebody will come and look for him.',
    ],
    after: 'Button sleeps. One paw digs in a dream.',
  },
  oren: {
    name: 'Oren',
    role: 'lamp boy',
    ask: [
      'Five lamps hang here. Nine steps, a light. Nine steps, a light. That was my work.',
      'They burn for a short while only. I was fast, but one evening the dark was faster.',
      'Show me that somebody can be faster than the dark. Start with any lamp you like.',
    ],
    wait: 'All five have to burn at the same time. Run!',
    task: 'Light all five lamps before the first one dies',
    thanks: [
      'All five. You run like somebody who has something to lose.',
      'Now I can see the way. It was there all the time.',
    ],
  },
  grete: {
    name: 'Grete',
    role: 'winder',
    ask: [
      'The cage hangs in the shaft, and in it lies the pay of forty men.',
      'I can still turn the wheel, but only while somebody stands beside me. And it screams. They will hear it.',
      'Stay close to the wheel. I wind, you do the rest.',
    ],
    wait: 'Come closer to the wheel, and we begin again.',
    task: 'Stay beside the wheel',
    thanks: [
      'There she comes. Forty wages, and nobody left to ask for them.',
      'Take it. I only wanted to finish my shift.',
    ],
  },
  tobias: {
    name: 'Tobias',
    role: 'carpenter',
    ask: [
      'I carved three soldiers for my boy. Tin caps and painted coats.',
      'I lost them one after the other when the roof came down. When somebody walks past, I can hear them rattle.',
      'He must be a grown man by now. Still.',
    ],
    wait: 'Listen for them. They rattle when you are close.',
    task: 'Find the three tin soldiers',
    thanks: [
      'All three. The drummer has lost an arm, but I have time now.',
      'I will put them on his windowsill. He does not have to know how.',
    ],
    thing: 'Pick up the tin soldier',
  },
  anselm: {
    name: 'Anselm',
    role: 'clerk of the mine',
    ask: [
      'I have written forty thousand numbers in my life, and one letter.',
      'It is for Tilda. She keeps the pumps, a few levels further down. I never had the courage.',
      'You are going that way. Would you?',
    ],
    wait: 'Is it still dry? Please keep it dry.',
    task: 'Bring the letter to Tilda, further down',
    thanks: [
      'A letter? Nobody has ever written to me.',
      '“Dear Tilda. The pumps will hold for one evening without you. Come dancing with me. Anselm, from the counting house.”',
      'That fool. Three years he said good morning to me, and nothing else. I would have said yes.',
    ],
    other: {
      name: 'Tilda',
      role: 'keeper of the pumps',
      wait: 'The pumps have to run. If they stop, somebody might notice that I am still here.',
    },
  },
  hannes: {
    name: 'Hannes',
    role: 'gambler',
    ask: [
      'Nobody bets any more. No money, no nerve, no pulse.',
      'I say you cannot put that many of them down before the sand has run through. If you can, my purse is yours.',
      'Say the word, and I turn the glass.',
    ],
    wait: 'Too slow! The glass is full again whenever you are.',
    task: 'Win the bet',
    thanks: ['I have lost against the mine, against the bottle, and now against you.', 'You I do not mind.'],
  },
  magpie1: {
    name: 'The Magpie',
    role: 'a thief, dead for some time',
    ask: ['Much obliged!'],
    wait: 'Catch me, slowpoke!',
    task: 'Catch the thief',
    thanks: [
      'All right, all right! I only wanted to feel something heavy in my hand again.',
      'We will meet again. You have such nice pockets.',
    ],
  },
  // ---- The Frost Caverns
  mila: {
    name: 'Mila',
    role: 'the best at hiding',
    ask: [
      'Shh. We are playing. I am so well hidden that nobody has found me. Not even the spring.',
      'Is there a fire somewhere? I have forgotten what warm is like.',
    ],
    wait: 'Not so fast. My boots are too big.',
    task: 'Lead Mila to a fire',
    thanks: [
      'Oh! It is warm, and it does not even hurt.',
      'You can tell the others that they may stop looking. I have won.',
    ],
  },
  jorunn: {
    name: 'Jorunn',
    role: 'cook of the expedition',
    ask: [
      'One pot, one fire, eleven men. As long as it burns, one of them may still find the way back.',
      'The wood is wet and needs a while. And the cold does not like it. It sends somebody every time.',
      'Stand beside me until it has caught.',
    ],
    wait: 'Come here into the warmth, and we try it once more.',
    task: 'Stay beside the fire',
    thanks: [
      'Do you smell that? Barley and salt.',
      'I can hear them on the path. Eleven pairs of boots! And one bowl for you.',
    ],
  },
  rasmus: {
    name: 'Rasmus',
    role: 'driver of the dog sled',
    ask: [
      'My sled had three bells. Dogs do not run home to a man. They run home to the bells.',
      'They were torn off when the ice broke. Bring them back, and my girls will find me.',
    ],
    wait: 'You can hear them ring in the draught. Go after your ears.',
    task: 'Find the three sled bells',
    thanks: [
      'Be quiet for a moment. There. Do you hear them bark?',
      'Good girls. Good girls. Go on, take what is on the sled.',
    ],
    thing: 'Pick up the sled bell',
  },
  alma: {
    name: 'Sister Alma',
    role: 'organist',
    ask: [
      'They had no organ in Ashfold, so I built one down here. Four voices, all of ice.',
      'It has never been played by two people. I begin, and you answer me.',
      'Strike the crystals in the same order as I do.',
    ],
    wait: 'Once more from the beginning. Listen first, then strike.',
    task: 'Play what Sister Alma plays',
    thanks: ['On Midwinter’s Eve the whole mountain hummed along.', 'Thank you. That was the last verse.'],
    thing: 'Play',
  },
  ansgar: {
    name: 'Ansgar',
    role: 'bell ringer',
    ask: [
      'The bell of the chapel broke when the ice came. Into three pieces, and each fell further down than the one before.',
      'Something sits beside every one of them. They like the metal. It still remembers warmth.',
      'If you find them, I will know. I always know when somebody touches my bell.',
    ],
    wait: 'Three pieces, each on another level below us.',
    task: 'Find the pieces of the bell',
    thanks: [
      'All three! I can feel it in my teeth.',
      'Hold your ears. This is for everybody who has not found the way home in the snow.',
    ],
    thing: 'Take the piece of the bell',
  },
  ingrid: {
    name: 'Ingrid',
    role: 'never touched on the ice',
    ask: [
      'I was a skater. Nobody ever laid a hand on me. Can you say that of yourself?',
      'They will come from all sides, and there is not much time. Dance with them. The faster, the better.',
    ],
    wait: 'You were too slow. Again?',
    task: 'Win against Ingrid’s clock',
    thanks: [
      'Good feet! You would have looked awful in a costume.',
      'Here. I had put it aside for somebody who beats me.',
    ],
  },
  magpie2: {
    name: 'The Magpie',
    role: 'your old friend',
    ask: ['Shiny, shiny, mine!'],
    wait: 'My fingers are frozen, and I am still faster than you!',
    task: 'Catch the thief',
    thanks: [
      'Ouch! In my time one shook hands after a good chase.',
      'Until the next time. Buy yourself something nice, so that it is worth my while.',
    ],
  },
  // ---- The Lava Chambers
  veit: {
    name: 'Old Veit',
    role: 'blind stoker',
    ask: [
      'I know every stone between the ovens. But somebody has moved the stones.',
      'My eyes went first, thirty years ago. Walk slowly and keep talking, and I will find the fire.',
    ],
    wait: 'I can hear your boots. The left one squeaks.',
    task: 'Lead Old Veit to a fire',
    thanks: [
      'This one I know. A good fire. It does not talk behind your back.',
      'Go on. I will put some wood on it for you.',
    ],
  },
  ada: {
    name: 'Ada',
    role: 'furnace girl',
    ask: [
      'There is one casting left in the mould. If it cools down now, it breaks, and the master shouts.',
      'It needs heat for as long as forty breaths. And whenever I blow up the fire, they come.',
      'I do the bellows. You do them.',
    ],
    wait: 'Not fast enough! Come here, I will blow it up again.',
    task: 'Stay beside the furnace',
    thanks: [
      'It holds! Look, no crack at all.',
      'I have never been allowed to keep one. Now I would not know where to put it. You take it.',
    ],
  },
  kilian: {
    name: 'Kilian',
    role: 'glass blower',
    ask: [
      'Glass, out of the sand of this mountain! I blew three birds. When the wind is right, they sing.',
      'I hid them from the priests. So well that I have never found them again.',
    ],
    wait: 'They sing when somebody walks past. You have to be close.',
    task: 'Find the three glass birds',
    thanks: [
      'Red, yellow, blue. They have survived everything. I have not.',
      'Careful with them. No, wait. Let them fly.',
    ],
    thing: 'Pick up the glass bird',
  },
  brand: {
    name: 'Master Brand',
    role: 'smith',
    ask: [
      'Four anvils, four voices. My boys learnt the song before they were allowed to touch the hammer.',
      'I have had many apprentices. Not one of them could hold the beat.',
      'I strike, then you strike. In the same order. Show me what you have learnt.',
    ],
    wait: 'No, no, no. From the beginning. Open your ears.',
    task: 'Play what Master Brand plays',
    thanks: ['Hm.', 'That was not bad. Do not tell anybody that I have said so.'],
    thing: 'Strike the anvil',
  },
  pell: {
    name: 'Deacon Pell',
    role: 'who no longer prays to the fire',
    ask: [
      'Five fires for the five hours of the night. We let them burn for the wrong one.',
      'I want to light them once more, for those who died here. But my hands go through the torch.',
      'Be quick. Down here even fire is afraid, and goes out soon.',
    ],
    wait: 'All five at the same time. That is how a mass is held.',
    task: 'Light all five fires before the first one dies',
    thanks: ['Matins, Lauds, Prime. I had nearly forgotten the names.', 'This time it was for them.'],
  },
  rook: {
    name: 'Captain Rook',
    role: 'of the gate guard',
    ask: [
      'I was paid to hold the gate. I held it until it melted.',
      'I miss a decent fight. Give me one to look at. Many of them, and quickly.',
    ],
    wait: 'I have seen better. Mostly from myself. Once more!',
    task: 'Show Captain Rook a good fight',
    thanks: ['Ha! Left, right, and out of the way. Like that!', 'My last pay. I could never spend it.'],
  },
  livia: {
    name: 'Livia',
    role: 'who counted the ingots',
    ask: [
      'My brother and I have not spoken since father died. It was about a clock. A clock!',
      'I have written down everything that I wanted to tell him. Marek stands guard a few levels further down.',
      'Tell him nothing. Just give it to him.',
    ],
    wait: 'He has a scar on his chin. That was me, with a shovel. We were six.',
    task: 'Bring the letter to Marek, further down',
    thanks: [
      'From Livia? She has written? She?',
      '“You can have the clock. It has never been right anyway. Your sister.”',
      'I sold it in the first week. I never dared to tell her.',
    ],
    other: {
      name: 'Marek',
      role: 'on guard since that day',
      wait: 'Halt! Ah, one of the living. Go on, go on. Nobody ever comes for me.',
    },
  },
  magpie3: {
    name: 'The Magpie',
    role: 'he again',
    ask: ['Hot goods! Hot goods!'],
    wait: 'Mind the lava! I speak from experience!',
    task: 'Catch the thief',
    thanks: [
      'You are getting faster. Or am I getting older? Can I get older?',
      'The next time I will put in more effort. Promised.',
    ],
  },
  // ---- The Enchanted Jungle
  fritz: {
    name: 'Fritz',
    role: 'patient of Hanna Voss',
    ask: [
      'The doctor said: whatever you do, do not lie down. So I did not lie down.',
      'That was a long time ago. I believe that I may sit now. Beside a fire, if that is possible.',
    ],
    wait: 'One foot, then the other foot. That is what she said.',
    task: 'Lead Fritz to a fire',
    thanks: ['Ahh.', 'Forty years on my feet. Tell the doctor that I did everything she said.'],
  },
  marthe: {
    name: 'Marthe',
    role: 'midwife',
    ask: [
      'This flower opens once in a hundred years, for the length of a few breaths. Whoever holds its seed will not be ill any more.',
      'I have waited for it, and I was one day short.',
      'It is afraid of the noise. Keep them away from it, and it will open.',
    ],
    wait: 'It has closed again. Stay close to it, then it is brave.',
    task: 'Watch over the flower',
    thanks: [
      'There. Look at it. Look at it!',
      'I have helped so many into the world. This one was the most beautiful.',
    ],
  },
  ilse: {
    name: 'Ilse',
    role: 'gardener, nine years old',
    ask: [
      'I had three moon seeds. You put them into the ground, and then they shine, and then nobody has to be afraid.',
      'The big plants have taken them. That is theft!',
    ],
    wait: 'They hum. Like bees, but round.',
    task: 'Find the three moon seeds',
    thanks: [
      'One here, one there, and one for you.',
      'In the summer you have to come back and look. Promise?',
    ],
    thing: 'Pick up the moon seed',
  },
  jonas: {
    name: 'Jonas',
    role: 'beekeeper',
    ask: [
      'My bees are gone, but the flowers are still calling them. Can you hear it? Every one has a note of its own.',
      'It always goes the same way: first the flowers, then the bees. So answer them.',
      'Touch the flowers in the same order as they sing.',
    ],
    wait: 'They are patient. They will start again.',
    task: 'Answer the flowers',
    thanks: [
      'Did you see that? There was one! There, on the blue one!',
      'Take some honey. It never goes bad. That is the trick with honey.',
    ],
    thing: 'Touch the flower',
  },
  klara: {
    name: 'Klara',
    role: 'apprentice of Hanna Voss',
    ask: [
      'The doctor wrote down every plant in this jungle. What heals, what kills, and what does both.',
      'When the vines came through the door they tore three pages out of her book. The most important ones, of course.',
      'I will come as soon as you have the last one. I can smell that ink through a mountain.',
    ],
    wait: 'Three pages, each on another level below us.',
    task: 'Find the pages of the herbal',
    thanks: [
      'Feverbell. Mooncap. And … oh. The third one is a drawing of me, asleep at the table.',
      'She never told me that she could draw. Here, this is for you. I only need this.',
    ],
    thing: 'Take the page',
  },
  vera: {
    name: 'Vera',
    role: 'mother of a digger',
    ask: [
      'I came down with bread for my son, and then the plants closed the path behind me.',
      'The bread is gone. But I have written down everything he needs to know. Lorenz is somewhere further down.',
      'He has my eyes. You will know him.',
    ],
    wait: 'He always forgets his scarf. Tell him about the scarf.',
    task: 'Bring the letter to Lorenz, further down',
    thanks: [
      'That is mother’s hand. She came down here? For me?',
      '“Lorenz. The goat is well. The roof is mended. You are not to blame for anything. Put on your scarf.”',
      'I … I have to put on my scarf.',
    ],
    other: {
      name: 'Lorenz',
      role: 'digger',
      wait: 'I am the reason that they dug here. I said: a little further. Leave me alone.',
    },
  },
  magpie4: {
    name: 'The Magpie',
    role: 'he does not learn',
    ask: ['Finders keepers!'],
    wait: 'I have got leaves in my shirt! Worth it!',
    task: 'Catch the thief',
    thanks: [
      'Do you know what? This is the best that has happened to me since I died.',
      'Do not tell anybody. I have a reputation.',
    ],
  },
  // ---- The Forgotten Tombs
  ysolde: {
    name: 'Ysolde',
    role: 'handmaid of a queen',
    ask: [
      'They buried me with her, so that she would have somebody to do her hair. I was twenty.',
      'I have seen nothing but this stone for a thousand years. Is it true that the living make fire, and just sit around it?',
    ],
    wait: 'I have to practise. Nobody walks much in a tomb.',
    task: 'Lead Ysolde to a fire',
    thanks: [
      'So that is what it looks like. It never stays the same for a moment.',
      'A thousand years I have done her hair. Today she can do it herself.',
    ],
  },
  malachai: {
    name: 'Brother Malachai',
    role: 'who keeps the vigil',
    ask: [
      'There is one prayer for those who have no grave. It is long, and nobody has ever finished it down here.',
      'They hear it, and they come. They believe that it is meant for them. It is.',
      'Stand beside me until I have said Amen.',
    ],
    wait: 'I have lost the thread. Come, we begin again.',
    task: 'Stay beside Brother Malachai',
    thanks: ['Amen.', 'How quiet it is. So that is what comes after it.'],
  },
  nameless: {
    name: 'Nobody',
    role: 'he does not remember',
    ask: [
      'I had a name. It stood on the door of my tomb, in three pieces, because it was a long one.',
      'Somebody has broken it off. Since then I do not know whom I should mourn for.',
    ],
    wait: 'I believe that there was an A in it.',
    task: 'Find the three pieces of the name',
    thanks: ['Give it to me. I … Alexandrian. Alexandrian!', 'What an awful name. I am so happy.'],
    thing: 'Pick up the piece of the name',
  },
  albrecht: {
    name: 'Albrecht',
    role: 'sexton',
    ask: [
      'Five graves without a light. On my watch! That has never happened before.',
      'The flames do not last long down here. The dark licks them off like honey.',
      'If all five burn at once, it gives up. It is lazy, you know.',
    ],
    wait: 'All five at once, or it does not count.',
    task: 'Light all five graves before the first one goes dark',
    thanks: ['Now everything is as it should be.', 'I will just stand here for a moment and look at it.'],
  },
  odrik: {
    name: 'Sir Odrik',
    role: 'undefeated',
    ask: [
      'Three hundred duels, and never lost one. I choked on a fish bone. Do not laugh.',
      'I look for somebody who may have my title. Show me what you can do, before the sand has run through.',
    ],
    wait: 'My grandmother was faster, and she had a wooden leg. Again!',
    task: 'Win the title of Sir Odrik',
    thanks: [
      'So be it. You are now undefeated. It is a burden.',
      'One piece of advice from me: chew properly.',
    ],
  },
  minna: {
    name: 'Minna the First',
    role: 'queen, eight years old',
    ask: [
      'Kneel! No, you do not have to. Nobody does it any more.',
      'I was queen for four days, then I had a fever. Robbers have broken my crown into three pieces. That is forbidden!',
      'Bring them to me. When you have the last one, I will graciously appear.',
    ],
    wait: 'Three pieces, each on another level below us. I am waiting. I am good at that.',
    task: 'Find the pieces of the crown',
    thanks: [
      'It is much smaller than I remember it. Or I have grown.',
      'You are now a knight of my kingdom. It is not big, but it is quiet.',
    ],
    thing: 'Take the piece of the crown',
  },
  magpie5: {
    name: 'The Magpie',
    role: 'one last time',
    ask: ['For old times’ sake!'],
    wait: 'I nearly let you catch me! Nearly!',
    task: 'Catch the thief',
    thanks: [
      'Enough. I have robbed kings, bishops and one mole. Nobody else ever ran after me so far down.',
      'Here, you have it all back. And this I did not steal. I was given it. By my mother. Look after it.',
    ],
  },
};
