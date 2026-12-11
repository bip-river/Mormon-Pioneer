// The family and their supplies. Values are 0..100. Saved to the device after every scene.

export interface Person { id: string; name: string; age: string; health: number; alive: boolean; diedOn?: string }

export const settings = {
  captions: true,
  sound: true,
  reducedMotion: typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches,
};

export interface State {
  step: number;       // index into the chapter's scene list
  date: string;       // the date Hannah writes at the top of each entry
  food: number;
  morale: number;
  wagon: number;
  ice: number;        // how solid the river ice still is (only on the river)
  family: Person[];
  journal: { date: string; text: string }[];
  toBury: string[];   // ids of family members who died and are not yet buried
  flags: Record<string, boolean>;
}

export const G: State = fresh();

function fresh(): State {
  return {
    step: 0, date: 'Tuesday, 24 February 1846', food: 64, morale: 58, wagon: 82, ice: 90,
    family: [
      { id: 'thomas', name: 'Thomas', age: '36', health: 82, alive: true },
      { id: 'hannah', name: 'Hannah', age: '33', health: 80, alive: true },
      { id: 'ellen', name: 'Ellen', age: '12', health: 84, alive: true },
      { id: 'samuel', name: 'Samuel', age: '8', health: 62, alive: true },
      { id: 'ruth', name: 'Ruth', age: '8 months', health: 74, alive: true },
    ],
    journal: [], toBury: [], flags: {},
  };
}

export function reset() { Object.assign(G, fresh()); }

// ---------- Saving ----------
const KEY = 'pryor-chapter1-v1';
export function save() { try { localStorage.setItem(KEY, JSON.stringify(G)); } catch { /* private mode: play on without saving */ } }
export function hasSave(): boolean { try { return !!localStorage.getItem(KEY); } catch { return false; } }
export function load(): boolean {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return false;
    Object.assign(G, fresh(), JSON.parse(raw));
    return true;
  } catch { return false; }
}
export function clearSave() { try { localStorage.removeItem(KEY); } catch { /* ignore */ } }

// ---------- Changes ----------
export type Delta = Partial<Record<'food' | 'morale' | 'wagon' | 'ice', number>> & { health?: Record<string, number> };

const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));
const LABEL: Record<string, string> = { food: 'Food', morale: 'Spirits', wagon: 'Wagon', ice: 'Ice' };
export const CHILDREN = ['ellen', 'samuel', 'ruth'];
// Chapter One spares the parents: Hannah keeps the journal, and the story needs Thomas on the road.
// Their health can sink low, with costs, but not to death.
const FLOOR: Record<string, number> = { thomas: 8, hannah: 8 };

export const living = () => G.family.filter(p => p.alive);
export const person = (id: string) => G.family.find(p => p.id === id)!;
export const alive = (id: string) => !!G.family.find(p => p.id === id && p.alive);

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
      const targets = id === 'all' ? living() : id === 'children' ? living().filter(p => CHILDREN.includes(p.id)) : living().filter(p => p.id === id);
      if (!targets.length || !v) continue;
      targets.forEach(p => (p.health = Math.max(FLOOR[p.id] ?? 0, clamp(p.health + v))));
      const who = id === 'all' ? 'Everyone' : id === 'children' ? 'The children' : targets[0].name;
      out.push(`${who} ${v > 0 ? 'stronger' : 'weaker'}`);
    }
  }
  return out.join(' · ');
}

/** Anyone whose health has reached nothing dies. Returns who. Permanent. */
export function checkDeaths(): Person[] {
  const died = living().filter(p => p.health <= 0);
  for (const p of died) { p.alive = false; p.diedOn = G.date; G.toBury.push(p.id); }
  return died;
}

/** How a person is doing, in words rather than numbers. */
export function condition(p: Person): string {
  if (!p.alive) return 'died';
  return p.health >= 70 ? 'well' : p.health >= 45 ? 'tired' : p.health >= 25 ? 'ill' : 'gravely ill';
}

export function write(text: string) { G.journal.push({ date: G.date, text }); }
