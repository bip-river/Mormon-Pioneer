// The frozen Mississippi seen from above: the shape of the crossing, shared by the
// painter (what you see) and the driving scene (what the ice does to you).
// The family travels left to right: Nauvoo, Illinois, to Montrose, Iowa.

export const WORLD_W = 6400;
export const WORLD_H = 1000;
export const BANK_E = 620;        // where the Illinois bank gives way to ice
export const BANK_W = 5820;       // where the ice meets the Iowa bank

/** The line the earlier wagons took: packed ruts, safest ice. */
export function trailY(x: number) {
  return 500 + 120 * Math.sin(x / 900) + 55 * Math.sin(x / 370 + 1);
}

export interface Patch { x: number; y: number; rx: number; ry: number; rot: number; kind: 'thin' | 'water' | 'ridge'; band?: boolean }

/** Dark thin ice, open water, and pressure ridges. Fixed, so the painting and the rules agree. */
export const PATCHES: Patch[] = (() => {
  const P: Patch[] = [];
  let s = 7;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  // scattered thin patches, kept off the trail
  for (let i = 0; i < 34; i++) {
    const x = BANK_E + 200 + r() * (BANK_W - BANK_E - 400);
    const side = r() < 0.5 ? -1 : 1;
    const y = trailY(x) + side * (150 + r() * 260);
    if (y < 60 || y > WORLD_H - 60) continue;
    P.push({ x, y, rx: 60 + r() * 120, ry: 30 + r() * 60, rot: (r() - 0.5) * 0.6, kind: 'thin' });
  }
  // pressure ridges across the trail: slow and jolting, not dangerous
  for (const x of [1250, 2050, 3150, 4150, 5200]) P.push({ x, y: trailY(x) + 20, rx: 30, ry: 230, rot: 0.25, kind: 'ridge' });
  // the open lead where the Hales went through
  P.push({ x: 3640, y: trailY(3640) + 230, rx: 120, ry: 50, rot: -0.2, kind: 'water' });
  // Samuel's dark patch, close to the trail
  P.push({ x: 2560, y: trailY(2560) - 210, rx: 110, ry: 55, rot: 0.1, kind: 'thin' });
  // the black band the oxen balk at: across the trail, with a way around at the top
  for (let y = 230; y < WORLD_H; y += 90) P.push({ x: 4700 + (y % 180 ? 18 : -18), y, rx: 46, ry: 60, rot: 0, kind: 'thin', band: true });
  return P;
})();

/** What kind of ice is at a point: 0 good, or the patch you are on. */
export function iceAt(x: number, y: number): Patch | null {
  for (const p of PATCHES) {
    const c = Math.cos(-p.rot), s = Math.sin(-p.rot);
    const dx = x - p.x, dy = y - p.y;
    const u = (dx * c - dy * s) / p.rx, v = (dx * s + dy * c) / p.ry;
    if (u * u + v * v < 1) return p;
  }
  return null;
}

/** Points of interest along the way (x positions). */
export const SPOTS = {
  groan1: 1500,
  hat: 2380,
  hales: 3480,
  groan2: 4250,
  balk: 4560,
  arrive: 5900,
};
