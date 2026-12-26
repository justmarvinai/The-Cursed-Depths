import { STAGE } from '../realm.ts';

/**
 * The nine who took the golden seals. Each of them ran as far as they could, and each lies in another layer.
 * Nine keepsakes tell one life, from the first level of a layer to the ninth. Four more layers will follow
 * between the tombs and the origin, and with them the last four of the nine.
 */

export interface Miner {
  name: string;
  /** One line about who they were. */
  who: string;
  /** What became of them. Shown when all nine keepsakes of the layer have been found. */
  fate: string;
}

/** By number of the layer. */
export const MINERS: Readonly<Record<number, Miner>> = {
  [STAGE.mine]: {
    name: 'Konrad',
    who: 'the foreman',
    fate: 'Konrad got further than all the others. He had already seen daylight when he turned round to count them.',
  },
  [STAGE.jungle]: {
    name: 'Hanna',
    who: 'a miner in winter, the doctor of Ashfold for the rest of the year',
    fate: 'Hanna cut the forest back so that it would not follow the others up. She is still cutting. She is the forest now.',
  },
  [STAGE.frost]: {
    name: 'Mats',
    who: 'the water boy, twelve years old',
    fate: 'Mats ran until he was not cold any more. That is how the cold does it.',
  },
  [STAGE.lava]: {
    name: 'Bertil',
    who: 'the blaster, and his dog Cinder',
    fate: 'Bertil blew up the bridge behind the others, and he stayed on the wrong side of it. The dog could have crossed.',
  },
  [STAGE.tombs]: {
    name: 'Ivo',
    who: 'the tally keeper',
    fate: 'Ivo counted everything, and somebody down here liked that very much. The ninth grave is exactly as long as he was.',
  },
};

/** Things that lie on nine heaps of stones in every layer, in the order of the levels. */
export const KEEPSAKES: Readonly<Record<string, { name: string; note: string }>> = {
  // ---- Konrad, the foreman
  'keep-lamp': {
    name: 'Dead Lamp',
    note: '“Odo’s lamp. At the door he put it into my hand and went home. He was the only one of ten who asked me whether he may.”',
  },
  'keep-whistle': {
    name: 'Tin Whistle',
    note: '“Eleven years foreman, and I have whistled every shift back out into the light. All of them. It is the one thing I am proud of.”',
  },
  'keep-watch': {
    name: 'Gold Watch',
    note: '“From the village, for ten years without a death. It is always six minutes fast, so that nobody misses the sun.”',
  },
  'keep-portrait': {
    name: 'Small Portrait',
    note: '“Maren had it made so that I do not forget what I go home for. I look at it every day. Today I could not find her face in it.”',
  },
  'keep-book': {
    name: 'Shift Book',
    note: '“Ten names in the morning, ten in the evening. On the last page there are ten in the morning. After that, only one word, again and again.”',
  },
  'keep-ring': {
    name: 'Wedding Ring',
    note: '“The seal is warm. It wants to lie on bare skin. I have taken the ring off, only for tonight, so that they do not scratch each other.”',
  },
  'keep-letter': {
    name: 'Unsent Letter',
    note: '“Maren. I was almost out. I could see the daylight on the boards. Then I counted, and I was alone. You know me. I went back.”',
  },
  'keep-pick': {
    name: 'Broken Pick',
    note: '“I called nine names down the shaft. Eight of them answered. All eight said the same word, and it was the word in my book.”',
  },
  'keep-hammer': {
    name: 'Foreman’s Hammer',
    note: '“Between two strokes I still know who I am. It gets shorter. Whoever finds this: I will not stop by myself. You have to stop me.”',
  },
  // ---- The Frost Caverns: Mats, the water boy
  'keep-mitten': {
    name: 'Red Mitten',
    note: '“Mother knitted two. I have left one at home on purpose. Then I have to come back for it.”',
  },
  'keep-cup': {
    name: 'Tin Cup',
    note: '“I carry the water for all nine of them. Here it freezes in the bucket, so now I carry ice, and they suck on it and laugh.”',
  },
  'keep-skate': {
    name: 'Bone Skate',
    note: '“I have found a skate made of bone. Only one, but I came as far as the middle on one leg. Please do not tell Mother.”',
  },
  'keep-diary': {
    name: 'Lund’s Diary',
    note: '“Somebody called Lund was here a hundred years ago. On every page it gets colder. On the last one I have drawn him a dog.”',
  },
  'keep-harmonica': {
    name: 'Harmonica',
    note: '“Bertil taught me one song. When I play it, somebody further in plays it as well. He is better than me. He never breathes in.”',
  },
  'keep-goggles': {
    name: 'Snow Goggles',
    note: '“The Foreman put his goggles on me and said: run, and do not look round. I looked round.”',
  },
  'keep-tag': {
    name: 'Brass Tag',
    note: '“Number ten. It was Odo’s, he gave it to me at the door. He said it is the lucky one. It always goes home.”',
  },
  'keep-compass': {
    name: 'Compass',
    note: '“The needle only points down now. So the other way has to be up. I am not stupid. I am only tired.”',
  },
  'keep-boots': {
    name: 'Small Boots',
    note: '“It is not cold any more. I have put my boots next to each other, the way Mother likes it. I will only sit down for a moment.”',
  },
  // ---- The Lava Chambers: Bertil, the blaster
  'keep-rope': {
    name: 'Burnt Rope',
    note: '“Forty fathoms of my best rope, and half of it came back as smoke. I have burnt a lot of things in my life. Never by accident.”',
  },
  'keep-pipe': {
    name: 'Clay Pipe',
    note: '“For thirty years I have smoked next to the powder. People think I am brave. I just know exactly how far a spark flies.”',
  },
  'keep-flask': {
    name: 'Dry Flask',
    note: '“One flask for me, one for Cinder. She does not understand rationing. So I tell her that mine is still full.”',
  },
  'keep-apron': {
    name: 'Leather Apron',
    note: '“It hung beside the cold oven. Whoever wore it has been dead for four hundred years. It fits me. I do not like it that it fits me.”',
  },
  'keep-coin': {
    name: 'Melted Coin',
    note: '“Other dogs bring sticks. Mine brings gold. I throw it, she fetches it. We have never been so rich, or so thirsty.”',
  },
  'keep-collar': {
    name: 'Dog Collar',
    note: '“I tied her up at the top, twice, and twice she came after me. Now I have taken it off. She may go home if she wants to. She does not want to.”',
  },
  'keep-candle': {
    name: 'Black Candle',
    note: '“The priests let us sit with them. They pray that the fire stays awake. As long as it is awake, they say, the other one sleeps.”',
  },
  'keep-mould': {
    name: 'Clay Mould',
    note: '“Here they poured the seals. Mine still fits into its hollow. I put it in, and for a moment the whole mountain was quiet. Then I took it out again. I do not know why.”',
  },
  'keep-fuse': {
    name: 'Last Fuse',
    note: '“The bridge has to go, or it follows them up. A long fuse is for people who have somewhere to be. Cinder lies on my feet. It is nice and warm.”',
  },
  // ---- The Enchanted Jungle: Hanna, the doctor
  'keep-seedling': {
    name: 'Pressed Seedling',
    note: '“A green leaf, two hundred fathoms from the sun. I pressed it for my book. When I looked again, it had put out a root.”',
  },
  'keep-herbs': {
    name: 'Bundle of Herbs',
    note: '“Clear water helps against the green in the blood. Mint does not. I have tried a great deal of mint.”',
  },
  'keep-mirror': {
    name: 'Shard of a Mirror',
    note: '“In the pond we were all standing next to each other, all nine of us, and Mats waved. Up here I was alone.”',
  },
  'keep-spoon': {
    name: 'Carved Spoon',
    note: '“The people in the tree gave me soup. In the morning there were no people. There was still soup.”',
  },
  'keep-pillow': {
    name: 'Mossy Pillow',
    note: '“Lie down, it says. It says it the way my grandmother said it. I have sent hundreds of people to bed in that voice. I know what it is for.”',
  },
  'keep-boot': {
    name: 'Single Boot',
    note: '“It has the boot. It may keep the boot. I am a doctor, I know what one can do without.”',
  },
  'keep-petal': {
    name: 'Dry Petal',
    note: '“They only open when nobody is watching. I watched for three days. On the fourth there were petals. They were on me.”',
  },
  'keep-oar': {
    name: 'Broken Oar',
    note: '“It was a clean lake once. Then somebody down there had a bad dream. I know what to give a child that dreams badly. What do you give a forest?”',
  },
  'keep-shears': {
    name: 'Garden Shears',
    note: '“I cut it back every day, so that it does not follow the others. Today I cut my hand. It did not bleed, it bloomed. Somebody has to go on cutting.”',
  },
  // ---- The Forgotten Tombs: Ivo, the tally keeper
  'keep-matches': {
    name: 'Box of Matches',
    note: '“Nine matches, one for each of us, to see what we had found. I write everything down, so I wrote: nine went in.”',
  },
  'keep-chalk': {
    name: 'Piece of Chalk',
    note: '“All our names were on the wall when we came in. In my handwriting. The chalk was still wet.”',
  },
  'keep-helmet': {
    name: 'Dented Helmet',
    note: '“The statues have no faces. On the second night, one of them had mine. It held a pencil. Its columns were straighter than my own.”',
  },
  'keep-wick': {
    name: 'Roll of Wick',
    note: '“The lamplighter lights them, and behind him something puts them out. I keep the score. One hundred and four to one hundred and four.”',
  },
  'keep-bell': {
    name: 'Shift Bell',
    note: '“The bell rang for the end of the shift, and I was the only one who looked at the clock. The others are still hanging on their ropes.”',
  },
  'keep-tally': {
    name: 'Tally Stick',
    note: '“I count the skulls to stay awake. Yesterday there were nine too few. Today there are eight too few.”',
  },
  'keep-abacus': {
    name: 'Abacus',
    note: '“What we took on one side, what it took from us on the other. I have added it up eleven times. It wants the same number that I want: zero.”',
  },
  'keep-plumb': {
    name: 'Plumb Line',
    note: '“Four hundred fathoms, and no floor. Then something took hold of the other end and pulled twice. Politely. I wrote: two.”',
  },
  'keep-rule': {
    name: 'Folding Rule',
    note: '“The gravedigger asked for it with his hand. He measured me, wrote it down, and gave it back. I have never met anybody who works as carefully as I do.”',
  },
  // ---- Behind the last bars
  'keep-doll': {
    name: 'Straw Doll',
    note: '“For Lene, from her father. I will bring it up myself on Sunday.”',
  },
};
