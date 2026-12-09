// Events and camp choices. Journal lines are Hannah Pryor's voice (fictional family).
// Each choice changes supplies and writes what Hannah would have written.
import { G, apply, write, Delta } from './state';
import { Choice, toast } from './ui';

const c = (label: string, hint: string, d: Delta, journal: string, after?: () => void): Choice => ({
  label, hint,
  run: () => { toast(apply(d)); if (journal) write(journal); after?.(); },
});

export const EVENTS = {
  chair: {
    kicker: 'Nauvoo, morning',
    title: 'The rocking chair',
    body: 'Thomas built the rocking chair the winter Ellen was born. The wagon is already packed to the bows, and the oxen are thin.',
    choices: () => [
      c('Lash it to the back of the wagon', 'Keep something of home', { wagon: -8, morale: 6 },
        'We have kept the rocking chair. Thomas says the oxen will not notice one chair. I think they will, and I do not care.'),
      c('Leave it by the hearth', 'For whoever lives here next', { morale: -6 },
        'I left the chair by the hearth for whoever comes. I did not look back at it. Ellen did, for both of us.'),
      c('Trade it at the landing for flour', 'Half a sack, maybe', { food: 10, morale: -3 },
        'A man at the landing gave us half a sack of flour for the chair. Samuel cried. Flour will matter more than chairs by spring.'),
    ],
  },
  ice: {
    kicker: 'On the river',
    title: 'The ice answers',
    body: 'Halfway across, the ice answers each step of the oxen with a long, low sound. Ahead, the Hale family’s sledge sits crooked where the crust gave way.',
    choices: () => [
      c('Stop and help the Hales', 'It will cost time', { wagon: -5, morale: 10, ice: -8, health: { thomas: -8 } },
        'We stopped for the Hales. Thomas and Brother Hale were wet to the waist hauling the sledge free. Nobody spoke of the cold afterward. We prayed together on the ice, which I had never thought to do.'),
      c('Spread out and keep moving', 'Faster, if the ice holds', G.ice < 70
        ? { wagon: -18, food: -10, morale: -6 } : { morale: -4 },
        G.ice < 70
          ? 'The ice was softer than it looked. A wheel went through and we lost a sack of meal into the river before Thomas got the oxen to pull. We left the Hales behind. I will remember that.'
          : 'We kept moving and the ice held. We left the Hales behind. Others were stopping for them, Thomas said. I hope he is right.'),
      c('Unhitch and lead the oxen over one by one', 'Slow and safe', { ice: -10, morale: 2 },
        'Thomas led the oxen over one at a time while I held Ruth and counted the steps. Forty steps between every groan of the ice. I will not forget the number.'),
    ],
  },
  blanket: {
    kicker: 'Sugar Creek, night',
    title: 'A child born in the snow',
    body: 'Word comes down the camp that a woman gave birth in the night, in a wagon with a torn cover. Her husband is going from fire to fire asking for blankets.',
    choices: () => [
      c('Give Ruth’s quilt', 'Ruth will feel it', { morale: 10, health: { ruth: -10 } },
        'I gave him Ruth’s quilt, the blue one. She sleeps between Thomas and me now. A baby born in the snow should have something blue.'),
      c('Give Thomas’s greatcoat', 'Thomas will feel it', { morale: 8, health: { thomas: -12 } },
        'Thomas gave his greatcoat without being asked. He says he runs warm. He does not.'),
      c('Keep what you have', 'Your own come first', { morale: -6 },
        'I kept our blankets. Ruth is so small. I pray someone else had one to give, and I believe someone did.'),
    ],
  },
};

export interface CampAction { id: string; label: string; hint: string; run: () => string }

/** Night camp: choose two. Singing is the music mechanic; writing is the journal mechanic. */
export function campActions(sing: () => void, writeEntry: () => void): CampAction[] {
  return [
    { id: 'sing', label: 'Sing with the camp', hint: 'Lifts spirits; the hymn carries to other fires', run: () => { sing(); return apply({ morale: 12 }); } },
    { id: 'mend', label: 'Mend the wagon', hint: 'Wagon +, by firelight', run: () => apply({ wagon: 12 }) },
    { id: 'tend', label: 'Tend the children', hint: 'Samuel’s cough, Ruth’s cold hands', run: () => apply({ health: { children: 8 } }) },
    { id: 'share', label: 'Share supper with neighbors', hint: 'Less food, more fellowship', run: () => apply({ food: -8, morale: 8, health: { all: 2 } }) },
    { id: 'write', label: 'Write in the journal', hint: 'Choose what Hannah writes', run: () => { writeEntry(); return ''; } },
  ];
}

export const ENTRY_CHOICES = [
  { label: 'What I am afraid of', text: 'I am afraid of the river, and of the prairie past it, and of the cough Samuel has had since Tuesday. I asked the Lord to take the fear or take me through it. I think He has chosen through.' },
  { label: 'What I am grateful for', text: 'Grateful tonight for dry stockings, for Ellen’s patience with the baby, and for Thomas, who sings badly and loudly so the children will sing too.' },
  { label: 'What I want the children to remember', text: 'I want them to remember that we chose this. Not the cold. The choosing.' },
];

/** End of each night: the cost of the cold. */
export function nightCost(): string {
  const d: Delta = { food: -7 };
  if (G.food < 25) d.health = { all: -6 };
  else if (G.wagon < 35) d.morale = -5;
  if (G.family.find(p => p.id === 'samuel')!.health < 55) d.health = { ...(d.health || {}), samuel: -4 };
  return apply(d);
}
