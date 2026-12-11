// The four walking legs of Chapter One. Each leg: where and when, what it looks like,
// the weather, the mud, and the moments that interrupt the walk.
import { audio } from './audio';
import { EVENTS, sickest, sickness } from './story';
import { Delta, apply, write } from './state';
import { narrate, toast } from './ui';

export interface WalkApi {
  ask(kicker: string, title: string, body: string, choices: { label: string; hint?: string; run: () => void }[]): void;
  groan(): void;
  pull(depth: number): void;
  singAcross(): void;
  setWeather(kind: 'snow' | 'sleet' | 'rain' | 'none', heavy?: number): void;
  slow(mult: number): void;
}

export interface Moment { at: number; run: (w: WalkApi) => void }

export interface Leg {
  date: string;
  place: string;
  from: string;
  to: string;
  secs: number;               // seconds of walking at full pace
  layers: [string, number][]; // back to front, behind the temple
  front: [string, number][];  // in front of the temple
  temple?: [x: number, y: number, scale: number];
  weather: ['snow' | 'sleet' | 'rain' | 'none', number];
  wind: number;
  rain?: number;
  mud?: [number, number][];   // stretches of the leg where the mud slows you
  ice?: boolean;              // the river crossing: the ice speaks
  opening: string;
  closing: string;
  endCost?: Delta;            // the cost of the road itself (cold, wet, exposure)
  moments: Moment[];
}

const c = (label: string, hint: string, d: Delta, journal: string) => ({
  label, hint, run: () => { toast(apply(d)); if (journal) write(journal); },
});

export const LEGS: Record<string, Leg> = {
  nauvoo: {
    date: 'Tuesday, 24 February 1846', place: 'Parley Street, Nauvoo', from: 'Home', to: 'The landing', secs: 48,
    layers: [['sky', 0.03], ['far', 0.12]], front: [['houses', 0.5], ['road', 1]], temple: [260, 470, 1.25],
    weather: ['snow', 0.6], wind: 0.45,
    opening: 'Tuesday, 24 February 1846. Nauvoo.',
    closing: 'The landing. The river is white from bank to bank. Tomorrow, if it holds, you cross.',
    moments: [
      { at: 0.05, run: () => narrate('Parley Street. Every house on it is someone’s leaving.', 4200) },
      { at: 0.16, run: w => { const e = EVENTS.chair; w.ask(e.kicker, e.title, e.body, e.choices()); } },
      { at: 0.5, run: w => w.ask('Parley Street', 'Sister Pell stays behind', 'Old Sister Pell is too frail for the road. She waits at her gate in her husband’s coat and presses a jar of plum preserves into Ellen’s hands.', [
        c('Take it, with thanks', 'Something sweet for the road', { food: 4, morale: 4 }, 'Sister Pell gave Ellen a jar of plums from her own tree. Ellen has wrapped it in her shawl like a baby. We will open it on a hard day.'),
        c('Ask her to keep it for her own winter', 'She has less than you', { morale: 2 }, 'Sister Pell tried to give us her plums. I made her keep them. She is staying, and someone should have something sweet in Nauvoo this winter.'),
        c('Promise to write to her', 'And mean it', { morale: 6 }, 'I promised Sister Pell a letter from wherever we stop. Ellen made me write it down so I would not forget. As if I could.'),
      ]) },
      { at: 0.82, run: () => narrate('The flatboats are frozen in. The river is a road now.', 3600) },
    ],
  },

  ice: {
    date: 'Wednesday, 25 February 1846', place: 'Crossing the Mississippi on the ice', from: 'Nauvoo', to: 'Iowa shore', secs: 95,
    layers: [['sky', 0.03], ['far', 0.12]], front: [['mid', 0.35], ['ice', 1]], temple: [330, 560, 1],
    weather: ['snow', 1.3], wind: 0.9, ice: true,
    opening: 'Wednesday, 25 February 1846. The river has held for three days.',
    closing: 'The Iowa shore. Sugar Creek is nine miles on. You will make camp in the snow.',
    moments: [
      { at: 0.05, run: () => narrate('Behind you, the temple on the bluff. Ahead, a mile of ice.', 4200) },
      { at: 0.13, run: w => w.ask('Nauvoo', 'Look back', 'The temple catches the morning light. You helped plaster its walls. You will likely never see it again.', [
        { label: 'Stop and look a while', run: () => { toast(apply({ morale: 4 })); write('I stopped and looked back at the temple until Ellen pulled my sleeve. Then I turned around and did not look again.'); } },
        { label: 'Keep your eyes west', run: () => write('I did not look back. Thomas did, I think, when he thought I could not see.') },
      ]) },
      { at: 0.3, run: w => w.groan() },
      { at: 0.42, run: w => w.ask('Mid-river', 'Samuel slips', 'Samuel goes down hard on the ice and comes up crying, his mittens soaked through.', [
        { label: 'Thomas carries him', hint: 'Slower, but Samuel stays dry', run: () => { w.slow(0.85); toast(apply({ health: { samuel: 4, thomas: -5 } })); write('Thomas carried Samuel on his shoulders the rest of the way. Samuel says he could see Iowa first.'); } },
        { label: 'Help him up and keep on', hint: 'Keep the pace', run: () => { toast(apply({ health: { samuel: -8 } })); write('Samuel fell and we kept on. His hands were white by the shore. I rubbed them until he cried again, which I am told is the good kind of crying.'); } },
      ]) },
      { at: 0.55, run: w => w.groan() },
      { at: 0.66, run: w => w.ask('Near the Iowa side', 'The oxen balk', 'A dark patch of ice ahead, and the oxen will not go on. Their breath smokes. The whole family stands waiting.', [
        { label: 'Sing to them', hint: 'Slow and steady, the way they know', run: () => w.singAcross() },
        { label: 'Goad them on', hint: 'Fast, and rough on the wagon', run: () => { toast(apply({ wagon: -6, morale: -4 })); write('The oxen balked at a dark patch and Thomas had to goad them hard. I hate that sound more than the ice.'); } },
      ]) },
      { at: 0.82, run: w => w.groan() },
    ],
  },

  thaw: {
    date: 'Sunday, 1 March 1846', place: 'Leaving Sugar Creek', from: 'Sugar Creek', to: 'Richardson’s Point', secs: 90,
    layers: [['skyThaw', 0.03], ['farThaw', 0.12]], front: [['midThaw', 0.35], ['roadThaw', 1]],
    weather: ['sleet', 0.8], wind: 0.6, mud: [[0.2, 0.36], [0.6, 0.74]],
    opening: 'Sunday, 1 March 1846. The camp breaks at Sugar Creek, five hundred wagons strong.',
    closing: 'Richardson’s Point. Then the rain begins, and does not stop.',
    endCost: { health: { children: -4 }, food: -4 },
    moments: [
      { at: 0.05, run: () => narrate('March. The ground that held like iron now gives like porridge.', 4200) },
      { at: 0.21, run: () => narrate('Mud to the axles. You can still walk, slowly.', 3200) },
      { at: 0.31, run: w => w.pull(0.5) },
      { at: 0.46, run: w => w.setWeather('none') },
      { at: 0.5, run: w => w.ask('Near Farmington, Iowa', 'The band plays for the town', 'Captain Pitt’s brass band has struck up in the Farmington square. The settlers have come out to listen, and they are paying in corn, coin and bacon.', [
        { label: 'Stop and listen', hint: 'The children have never heard a band', run: () => { audio.band(); toast(apply({ morale: 10 })); write('A brass band played for the Iowa people in Farmington, our own Brother Pitt’s, and they paid in bacon. Samuel marched in the mud. For a quarter hour nobody in Iowa hated us.'); } },
        c('Thomas hires out to split rails', 'A farmer is paying in corn', { food: 14, health: { thomas: -6 } }, 'Thomas split rails for a farmer outside Farmington all afternoon. Two bushels of corn. His hands are raw. He whistled the band’s tune the whole time.'),
        c('Trade Hannah’s good dishes', 'Corn for china', { food: 10, morale: -4 }, 'I traded my mother’s dishes for corn. The farmer’s wife held one up to the light. I hope she uses them.'),
      ]) },
      { at: 0.86, run: () => narrate('Six days on, the company stops at Richardson’s Point.', 3600) },
    ],
  },

  rain: {
    date: 'Monday, 23 March 1846', place: 'Toward Locust Creek', from: 'Richardson’s Point', to: 'Locust Creek', secs: 100,
    layers: [['skyRain', 0.03], ['farSpring', 0.12]], front: [['midSpring', 0.35], ['roadSpring', 1]],
    weather: ['rain', 1.1], wind: 0.5, rain: 0.9, mud: [[0.12, 0.28], [0.4, 0.55], [0.7, 0.82]],
    opening: 'March into April, 1846. Rain on most days. Some days the company makes a mile.',
    closing: 'Locust Creek. The rain stops. Somewhere in camp, someone is tuning a fiddle.',
    endCost: { health: { children: -7 }, food: -6 },
    moments: [
      { at: 0.05, run: () => narrate('Rain on the wagon cover, rain in the bedding, rain in the bread.', 4200) },
      { at: 0.3, run: w => w.ask('The Chariton River', 'High water', 'The Chariton runs high and brown with the rain. Some wagons are fording. Some are waiting. Some men are felling trees to build a crossing.', [
        c('Ford it now', 'Fast, wet and rough', { wagon: -10, health: { children: -6 } }, 'We forded the Chariton with the water at the wagon bed. Everything we own is wet. The children are wet. I am writing on the one dry page.'),
        c('Wait for the water to fall', 'Two days of food, sitting still', { food: -8, morale: -4 }, 'Two days waiting at the Chariton for the water to go down. We ate and waited. The water did not care.'),
        c('Help the company build a crossing', 'Thomas works in the cold water', { morale: 8, food: -4, health: { thomas: -8 } }, 'Thomas and thirty men built a crossing over the Chariton. When our wagon went over it I heard him tell Samuel, “I put that log there.”'),
      ]) },
      { at: 0.47, run: w => w.pull(1) },
      { at: 0.64, run: w => {
        const p = sickest();
        if (!p) { narrate('A dry hour under a farmer’s barn eaves. Small mercies.', 3600); toast(apply({ morale: 3 })); return; }
        w.ask('In the rain', `${p.name} will not stop coughing`, p.id === 'ruth'
          ? 'Ruth is hot to the touch and coughing in the wet. Hannah has nothing dry to wrap her in.'
          : `${p.name} is coughing and shaking with cold, and keeps falling behind the wagon.`, [
          c('Keep them in the wagon, out of the rain', 'Hannah walks beside in the mud', { health: { [p.id]: 10, hannah: -8 } }, `I put ${p.name} under the cover on the flour sacks and walked alongside in the mud all day. Every hour I put my hand in to feel the breathing.`),
          c('Stop for a fire, though it costs the day', 'Dry clothes, hot water', { health: { [p.id]: 14 }, food: -6, morale: -3 }, `We stopped in the rain and Thomas got a fire going under the wagon bed. Hot water and dry stockings for ${p.name}. We lost the day. I do not count it lost.`),
          c('Keep moving, and pray', 'The company will not wait', { health: { [p.id]: -6 } }, `We kept moving. I held ${p.name} close and prayed under my breath with every step, and the rain came down on both of us.`),
        ]);
      } },
      { at: 0.88, run: w => { w.setWeather('rain', 0.4); audio.rain(0.3); } },
    ],
  },
};

/** The cost of a leg's weather, plus sickness feeding on itself, at the end of the leg. */
export function legEnd(leg: Leg): string {
  const parts: string[] = [];
  if (leg.endCost) parts.push(apply(leg.endCost));
  parts.push(sickness());
  return parts.filter(Boolean).join(' · ');
}

