import type { QuestKind } from '../quests/types.ts';

/** What the quest log knows about somebody: who they were, and how it ended. */
export interface Story {
  lore: string;
  /** Shown once the promise is kept. */
  end: string;
}

/** By the name of the tale, like `TALE_TEXT`. */
export const STORIES: Readonly<Record<string, Story>> = {
  // ---- The Old Mine
  runa: {
    lore: 'Everybody else ran out of this mine. Runa climbed in, because that is when the good veins are free. She has dug in eleven mines, always alone and always with the same pickaxe. Now she sits in the dark with a broken leg, and a gang of the dead carries her pickaxe around.',
    end: 'The pickaxe is yours now. Runa’s leg will heal, and she already knows what can be done with gem shards. You will meet her again.',
  },
  button: {
    lore: 'The trader’s cart is drawn by moles, and Button was meant to learn the trade. But a mole follows its nose, and the nose of Button had smelt a beetle. Since then he has dug his way through half the mine. He does not like to sleep alone.',
    end: 'Button sleeps beside the fire. The trader says that he was never worried, and says it three times.',
  },
  oren: {
    lore: 'Oren walked ahead of every shift and lit the lamps, nine steps apart. He was proud that nobody in Ashfold ever had to walk in the dark because of him. One evening the lamps went out behind him faster than he could light them.',
    end: 'For a moment all five lamps burned at once, as on any working day. Oren walked past them, one after the other, and out at the far end.',
  },
  grete: {
    lore: 'Grete wound the cage up and down, forty men in the morning and forty in the evening. On her last day she sent the men up first and their pay afterwards. The rope stopped halfway. She stayed, because a shift is over when the cage is up.',
    end: 'The cage came up, and her shift was over. There was nobody left to be paid, so she paid you.',
  },
  tobias: {
    lore: 'Tobias shored up the tunnels, and in his breaks he carved toys out of what was left of the timber. The three soldiers were meant for his son’s seventh birthday. The roof came down two days before it.',
    end: 'Three soldiers stand on a windowsill in Ashfold. An old man found them there in the morning, and he knew at once who had carved them.',
  },
  anselm: {
    lore: 'Anselm wrote down every cart and every hour of this mine. On his way to the counting house he walked past the pumps and said good morning to Tilda. For three years he carried a letter to her in his pocket.',
    end: 'Tilda would have said yes. Some levels further up, somebody is looking for his good shoes.',
  },
  hannes: {
    lore: 'Hannes bet on everything: on cards, on beetles, on the weather. He lost his house to the cook and won it back on the next evening. The last time, he bet that the timber would hold.',
    end: 'You have won. Hannes says that he let you, and neither of you believes it.',
  },
  magpie1: {
    lore: 'Nobody knows his real name. He stole from the pay office, from the chapel and from the trader. One night he hid so well that nobody ever found him again. Being dead has not cured him.',
    end: 'You have everything back. He waved when he left.',
  },
  // ---- The Frost Caverns
  mila: {
    lore: 'The children of the winter camp played hide and seek between the tents. Mila found the best place of all, deep in the ice, where nobody would ever look. Nobody did.',
    end: 'Mila sat by the fire until her hands were warm. Then she went home to tell everybody that she had won.',
  },
  jorunn: {
    lore: 'An expedition went into the ice, eleven men and one cook. Every evening Jorunn set out twelve bowls, and every evening more of them stayed empty. She never let the fire go out, as long as there was wood.',
    end: 'Eleven men came to the pot that evening. There was enough for everybody, and there was some left.',
  },
  rasmus: {
    lore: 'Rasmus drove the sled that brought flour and letters to the camps in the ice. In eight winters he never came late. Then the ice broke on a quiet day, and he cut the lines so that the dogs could run.',
    end: 'The dogs had heard their bells. All of them were there, and the sled left on time.',
  },
  alma: {
    lore: 'Sister Alma came to pray for the expedition, and she stayed because of the sound. Ice sings when it is cold enough. She tuned four pillars of it, with a small hammer and a kettle of hot water, and wrote a hymn that needs two people.',
    end: 'The hymn has been played to the end. When the wind comes from below, the ice still hums it.',
  },
  ansgar: {
    lore: 'There was a chapel in the ice, with a bell, so that people could find it in the snow. When the great cold came, Ansgar rang it for three days without sleep. On the third evening the bell broke, and he did not notice it for a while.',
    end: 'The bell rang once more, and it could be heard in every cave. Some who had been lost for a very long time turned round.',
  },
  ingrid: {
    lore: 'Ingrid danced on the lakes below the mountain, and people came down with lanterns to see it. Nobody ever caught her, and she never fell. One evening she went out once more, alone, when the ice was already thin.',
    end: 'You were faster than she was. She asked for your name, so that she can say who it was.',
  },
  magpie2: {
    lore: 'The Magpie has followed the smell of gold into the ice. His fingers are frozen, but they still know the way into every pocket. He laughs before he steals. It is his only mistake.',
    end: 'You have everything back. He wanted to know whether your gloves are new.',
  },
  // ---- The Lava Chambers
  veit: {
    lore: 'Old Veit fed the ovens. When the light left his eyes he simply went on, because he knew every stone on his way, and every flame by its voice. Then the mountain moved, and the stones were not where he had left them.',
    end: 'Veit sits beside the fire and listens to it. He says that it has a good voice.',
  },
  ada: {
    lore: 'Ada worked the bellows, from the day on which she was tall enough to reach them. When the lava came, everybody ran. One casting was still in the mould, and nobody had told her that she may go.',
    end: 'It did not break. Nobody has shouted, and Ada has let go of the bellows.',
  },
  kilian: {
    lore: 'By day Kilian blew glass for the priests: bowls, and eyes for their statues. By night he blew birds. When the priests heard something singing in the walls they went to look for it, and he hid the birds as well as he could.',
    end: 'Three birds flew up through a crack in the rock. On quiet evenings somebody in Ashfold hears them and does not know what it is.',
  },
  brand: {
    lore: 'Nobody spoke in Master Brand’s smithy, because nobody would have heard it. They talked with their hammers: four anvils, four voices, and one song that everybody had to know. For a very long time he has waited for somebody who can keep the beat.',
    end: 'Four anvils have sounded once more, without a mistake. He said that it was not bad. He has never said more than that to anybody.',
  },
  pell: {
    lore: 'The priests believed that something sleeps for as long as their fires are awake. Deacon Pell lit five of them, every night of his life. When he understood what they were praying to, it was too late for everybody who lived here.',
    end: 'Five fires burned, and this time they burned for the people. Pell read out every name that he could remember.',
  },
  rook: {
    lore: 'Captain Rook was hired for one summer to guard the gate of the smithy. The pay was good, the food was not. When the gate began to melt, the others threw away their shields. He picked one up and stood behind it.',
    end: 'He has seen a decent fight. He saluted, and he has not done that for any king.',
  },
  livia: {
    lore: 'Livia counted the ingots, and Marek stood guard. They were brother and sister, and after a quarrel about a clock each of them took the longer way so as not to meet the other. She wrote the letter on the evening before the fire came.',
    end: 'Marek had sold the clock long ago. He has begun to write an answer, and it is already four pages long.',
  },
  magpie3: {
    lore: 'There he is again, this time with singed eyebrows. He says that gold feels lighter down here, and that it is better off with somebody who can run.',
    end: 'You have everything back. His coat was smoking, and he was in a very good mood.',
  },
  // ---- The Enchanted Jungle
  fritz: {
    lore: 'Whoever sleeps on the ground of this jungle is grown over by the morning. So Hanna Voss told every patient the same thing: do not lie down. Fritz was a good patient. He is still walking up and down.',
    end: 'Fritz has sat down. He was asleep before he had finished his sentence, and nothing grew over him.',
  },
  marthe: {
    lore: 'Marthe has brought half of Ashfold into the world. When a child fell ill and nothing helped, she went down to find the flower that opens once in a hundred years. She sat beside it for as long as she could.',
    end: 'The flower has opened, and it was as beautiful as people say. Marthe held your hand while it did. She has done that for so many.',
  },
  ilse: {
    lore: 'Ilse had a garden behind her parents’ house, two steps long and two steps wide. When she heard of seeds that shine in the dark she went to fetch some, for everybody who is afraid at night. She is not afraid herself. She says that quite often.',
    end: 'One seed is here, and one is there. It is a little less dark in that place now.',
  },
  jonas: {
    lore: 'Jonas carried his hives down into the jungle, because the flowers bloom here in winter as well. It was the best honey that anybody had ever tasted. Then the vines closed the way. The bees found a gap, but it was too small for him.',
    end: 'First there was one bee, and then there were more. Jonas stood very still, so that they could sit down on him.',
  },
  klara: {
    lore: 'Klara wanted to become a doctor, and Hanna Voss was a strict teacher. Together they drew every plant of this jungle, page after page, while it grew in through the door. Klara remembers all the pages but one. The doctor had never shown her that one.',
    end: 'It shows Klara, asleep at the table, with ink on her nose. The doctor has written one word below it: “Good.”',
  },
  vera: {
    lore: 'Vera and her son parted in anger. Three days later she baked a loaf of bread and went after him. She never found him, but she never ran out of things to tell him.',
    end: 'Lorenz has read the letter four times. He is wearing the scarf.',
  },
  magpie4: {
    lore: 'He has leaves in his hair and a new plan. It is the old plan: grab, laugh, run. One could almost think that he does not care about the gold.',
    end: 'You have everything back. He asked when you will come past here again.',
  },
  // ---- The Forgotten Tombs
  ysolde: {
    lore: 'When the queen died they closed the tomb, and her handmaid was still inside. Ysolde had a comb, a lamp and a little oil. She has done the queen’s hair every day since then, because nobody has told her to stop.',
    end: 'Ysolde watched the fire until only embers were left. She said that it was better than people had told her.',
  },
  malachai: {
    lore: 'The prayer for those who have no grave takes a whole night. Brother Malachai began it alone, in these halls. Whenever he comes near the end, the dead come closer to hear it, and he forgets where he was.',
    end: 'He has said Amen. For the rest of that night, nobody knocked on the walls.',
  },
  nameless: {
    lore: 'Down here a name is worth more than gold. Nobody mourns for somebody who has none. Robbers broke this one from the door, and since then its owner sits there and tries out names. None of them has fitted so far.',
    end: 'His name is Alexandrian. He has carved it into the door again, and it is a little crooked.',
  },
  albrecht: {
    lore: 'Albrecht looked after eight hundred graves, and he knew the birthday of everybody who lay in them. Every grave had a light. In all his years not one of them went out, and then he died himself.',
    end: 'Five lights burned at once, and the dark gave up. Albrecht stood there for a long time, with his hat in his hand.',
  },
  odrik: {
    lore: 'Sir Odrik fought three hundred duels: for honour, for money, and once because of a hat. He never lost. The fish bone is not mentioned on his gravestone, and he would be grateful if you did not mention it either.',
    end: 'You are undefeated now. So far it does not feel any different.',
  },
  minna: {
    lore: 'Minna was crowned when she was eight, and four days later she died of a fever. In those four days she forbade the rain, let everybody out of the dungeon and gave the cooks more money. No other queen in these halls has as many flowers on her grave.',
    end: 'The crown is whole again. You are a knight of her kingdom, and she has put that in writing.',
  },
  magpie5: {
    lore: 'Even a ghost gets tired. He has robbed everybody in this mountain at least once, and hardly anybody ever turned round. You did, every time.',
    end: 'You have everything back, and one thing that he never stole. He walked away slowly. You had not seen him do that before.',
  },
};

/** What has to be done, one explanation for every kind. */
export const HOW: Readonly<Record<QuestKind, string>> = {
  pickaxe:
    'One of the strong ones in that level carries it, and he does not walk alone. Beat him, take it, and bring it back.',
  thief:
    'He waits in a hiding place in that level, with everything he took. Run after him. Three hits, and he gives it back.',
  lead: 'They walk behind you and wait whenever somebody fights. On the way the curse sends enemies after them. The fire has to burn.',
  hold: 'Stand inside the golden ring until it is done. The enemies come in four waves. Outside of the ring everything runs backwards.',
  search:
    'Three small things lie somewhere in that level. You hear them when you come close, and louder the closer you are.',
  lamps:
    'Walk past a lamp to light it. Each one burns only for a while, and all five have to burn at the same time.',
  melody: 'Listen first, then strike them in the same order. Three rounds, and each one is a note longer.',
  wager:
    'Beat enough enemies inside the ring before the sand has run through. You can try as often as you like.',
  letter: 'Whoever it is for waits two to four levels further down. Just talk to them.',
  parts:
    'Each piece lies in another level, and somebody sits beside it. Once you have the last one, its owner comes to you.',
};
