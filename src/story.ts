// Events and camp choices. Journal lines are Hannah Pryor's voice (fictional family).
// Each choice changes supplies and writes what Hannah would have written.
import { CHILDREN, G, apply, living, write, Delta, Person } from './state';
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
  blanket: {
    kicker: 'Sugar Creek, night',
    title: 'A child born in the snow',
    body: 'Word comes down the camp that a woman gave birth in the night, in a wagon with a torn cover. Her husband is going from fire to fire asking for blankets.',
    choices: () => [
      c('Give Ruth’s quilt', 'Ruth will feel it', { morale: 10, health: { ruth: -10 } },
        'I gave him Ruth’s quilt, the blue one. She sleeps between Thomas and me now. A baby born in the snow should have something blue.', () => { G.flags.quilt = true; }),
      c('Give Thomas’s greatcoat', 'Thomas will feel it', { morale: 8, health: { thomas: -12 } },
        'Thomas gave his greatcoat without being asked. He says he runs warm. He does not.'),
      c('Keep what you have', 'Your own come first', { morale: -6 },
        'I kept our blankets. Ruth is so small. I pray someone else had one to give, and I believe someone did.'),
    ],
  },
};

/** The child (or, failing that, anyone) in the worst health, if anyone is unwell. */
export function sickest(limit = 60): Person | undefined {
  const kids = living().filter(p => CHILDREN.includes(p.id) && p.health < limit).sort((a, b) => a.health - b.health);
  return kids[0];
}

/** Richardson's Point: days of rain. A fever for the sickest child, or soaked bedding if all are well. */
export function rainNightEvent() {
  const p = sickest(62);
  if (!p) return {
    kicker: 'Richardson’s Point, night', title: 'Everything is wet',
    body: 'It has rained for four days. The bedding is soaked through, the flour is caking in the sacks, and the fire smokes more than it burns.',
    choices: () => [
      c('Dry the bedding by the fire', 'A long, smoky night', { health: { all: 4 }, morale: -2 }, 'We held the quilts to the fire one at a time until midnight. They smell of smoke. They are dry. That is the whole of the news.'),
      c('Save the flour first', 'Spread it on the wagon cover under the bows', { food: 8 }, 'Saved most of the flour by spreading it under the bows. We slept damp. Thomas says flour is harder to come by than sleep. He is right, and I am tired.'),
      c('Sleep under the wagon with the neighbors', 'Six families, one dry patch', { morale: 6, health: { children: 2 } }, 'Six families under three wagons, children packed like spoons. Somebody snored and somebody laughed about it, and then all of us did.'),
    ],
  };
  const it = p.id === 'ruth' ? 'her' : p.id === 'ellen' ? 'her' : 'him';
  return {
    kicker: 'Richardson’s Point, night', title: `${p.name} has a fever`,
    body: `Four days of rain. Everything is wet, and ${p.name} is burning hot and will not settle. There is a settler’s farm eight miles back.`,
    choices: () => [
      c('Thomas walks to the farm for milk and a tonic', 'Sixteen miles in the rain, there and back', { food: -4, health: { [p.id]: 16, thomas: -10 } },
        `Thomas walked to the farm and back in the dark for milk and a bottle of tonic. He came in at dawn soaked to the skin. ${p.name} drank the milk and slept.`),
      c('Hannah sits up all night with a cool cloth', 'She will feel it tomorrow', { health: { [p.id]: 10, hannah: -10 } },
        `I sat up with ${p.name} all night, a wet cloth for the fever and my hand on ${it} for the breathing. Toward morning the fever broke a little. So did I.`),
      c('Give the last of the honey and let them sleep', 'Rest may be enough', { health: { [p.id]: -2 }, food: 2 },
        `I gave ${p.name} the last of the honey and let ${it} sleep. I lay awake and listened. I think rest will be enough. I have to think so.`),
    ],
  };
}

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

/** Sickness feeds on itself: the already ill get worse unless someone tends them. */
export function sickness(): string {
  const d: Delta = { health: {} };
  for (const p of living()) {
    if (CHILDREN.includes(p.id) && p.health < 40) d.health![p.id] = -8;
    else if (!CHILDREN.includes(p.id) && p.health < 30) d.health![p.id] = -4;
  }
  return Object.keys(d.health!).length ? apply(d) : '';
}

/** End of each night: food, the cold on the children, hunger, and sickness. Skip the cold if they were tended. */
export function nightCost(cold: number, tended: boolean): string {
  const d: Delta = { food: -7 };
  if (G.food < 20) d.health = { all: -6 };
  else if (G.wagon < 35) d.morale = -5;
  if (!tended && cold) d.health = { ...(d.health || {}), children: -cold };
  return [apply(d), sickness()].filter(Boolean).join(' · ');
}
