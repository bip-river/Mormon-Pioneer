// The family and their supplies. Values are 0..100.

export interface Person { id: string; name: string; age: string; health: number }

export const settings = {
  captions: true,
  sound: true,
  reducedMotion: typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches,
};

export interface State {
  loop: 'A' | 'B';
  day: number;
  food: number;
  morale: number;
  wagon: number;
  ice: number; // how solid the river ice still is: the season clock
  family: Person[];
  journal: { date: string; text: string }[];
}

export const G: State = fresh('A');

function fresh(loop: 'A' | 'B'): State {
  return {
    loop, day: 1, food: 64, morale: 58, wagon: 82, ice: 90,
    family: [
      { id: 'thomas', name: 'Thomas', age: '36', health: 82 },
      { id: 'hannah', name: 'Hannah', age: '33', health: 80 },
      { id: 'ellen', name: 'Ellen', age: '12', health: 84 },
      { id: 'samuel', name: 'Samuel', age: '8', health: 62 },
      { id: 'ruth', name: 'Ruth', age: '8 months', health: 74 },
    ],
    journal: [],
  };
}

export function reset(loop: 'A' | 'B') { Object.assign(G, fresh(loop)); }

export const DATES = ['', 'Tuesday, 24 February 1846', 'Wednesday, 25 February 1846', 'Thursday, 26 February 1846'];

export type Delta = Partial<Record<'food' | 'morale' | 'wagon' | 'ice', number>> & { health?: Record<string, number> };

const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));
const LABEL: Record<string, string> = { food: 'Food', morale: 'Spirits', wagon: 'Wagon', ice: 'Ice' };

/** Apply a change and return a short readable summary like "Food +10 · Spirits −6". */
export function apply(d: Delta): string {
  const out: string[] = [];
  for (const k of ['food', 'morale', 'wagon', 'ice'] as const) {
    const v = d[k];
    if (!v) continue;
    G[k] = clamp(G[k] + v);
    out.push(`${LABEL[k]} ${v > 0 ? '+' : '−'}${Math.abs(v)}`);
  }
  if (d.health) {
    for (const [id, v] of Object.entries(d.health)) {
      const targets = id === 'all' ? G.family : id === 'children' ? G.family.filter(p => ['ellen', 'samuel', 'ruth'].includes(p.id)) : G.family.filter(p => p.id === id);
      targets.forEach(p => (p.health = clamp(p.health + v)));
      const who = id === 'all' ? 'Everyone' : id === 'children' ? 'The children' : targets[0]?.name;
      out.push(`${who} ${v > 0 ? 'stronger' : 'weaker'}`);
    }
  }
  return out.join(' · ');
}

export function write(text: string) { G.journal.push({ date: DATES[G.day] || DATES[3], text }); }
