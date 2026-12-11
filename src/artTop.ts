// The crossing from above: ice, banks, the team and wagon, the family and the company.
// Same gouache painter as the side view, seen from a bird's height.
import { BANK_E, BANK_W, PATCHES, WORLD_H, WORLD_W, trailY } from './crossing';
import { RGB, Rand, canvas, css, dab, hex, mix, paper, rng, vary } from './paint';

const S = 0.5;               // the ground is painted at half size and shown at 2x
export const CHUNK = 800;    // world pixels per ground chunk
const C = {
  ice: hex('#c9d8df'), iceLight: hex('#e8f0f2'), iceDark: hex('#8ea6b4'), snow: hex('#f3f5f3'), snowShade: hex('#c4d0da'),
  thin: hex('#4e6878'), water: hex('#22343f'), bank: hex('#e7ebe8'), reed: hex('#8d7a58'), rut: hex('#a9b8c2'),
  tree: hex('#3b3430'), coatT: hex('#2f3640'), dress: hex('#5b4a5e'), shawl: hex('#8c3b2e'), girl: hex('#6d7f6a'), coat2: hex('#4a3a35'),
  skin: hex('#e2b996'), cream: hex('#ece3cf'), wood: hex('#6b4a33'), woodDark: hex('#3e2a1e'), ox: hex('#8a5a3b'), oxLight: hex('#b98a62'), oxDark: hex('#4f3222'),
};

/** One ground chunk, world x from i*CHUNK. */
export function groundChunk(i: number) {
  const r = rng(100 + i);
  const w = CHUNK * S, h = WORLD_H * S;
  const [c, x] = canvas(w, h);
  const x0 = i * CHUNK;
  const W = (wx: number) => (wx - x0) * S, Y = (wy: number) => wy * S;
  x.fillStyle = css(C.ice); x.fillRect(0, 0, w, h);
  // the long wind streaks and drifted snow on the ice
  for (let k = 0; k < 900; k++) {
    const wx = x0 + r() * CHUNK, wy = r() * WORLD_H;
    dab(x, W(wx), Y(wy), (20 + r() * 70) * S, (1 + r() * 4) * S, -0.18 + (r() - 0.5) * 0.08,
      vary(r() < 0.55 ? C.iceLight : C.iceDark, r, 10), 0.12 + r() * 0.2);
  }
  for (let k = 0; k < 140; k++) {
    const wx = x0 + r() * CHUNK, wy = r() * WORLD_H, len = 40 + r() * 140;
    for (let j = 0; j < 12; j++) dab(x, W(wx + (r() - 0.5) * len), Y(wy + (r() - 0.5) * 14), (10 + r() * 22) * S, (3 + r() * 6) * S, -0.18, vary(C.snow, r, 6), 0.35);
  }
  // hazards: thin ice glints dark; open water is black with a ragged rim; ridges are jumbled slabs
  for (const p of PATCHES) {
    if (p.x + p.rx * 1.5 < x0 || p.x - p.rx * 1.5 > x0 + CHUNK) continue;
    x.save(); x.translate(W(p.x), Y(p.y)); x.rotate(p.rot);
    if (p.kind === 'ridge') {
      for (let j = 0; j < 70; j++) {
        const yy = (r() - 0.5) * 2 * p.ry, xx = (r() - 0.5) * p.rx * 1.4;
        x.fillStyle = css(vary(r() < 0.5 ? C.iceLight : C.iceDark, r, 14), 0.85);
        x.save(); x.translate(xx * S, yy * S); x.rotate(r() * 3); x.fillRect(-6 * S, -4 * S, (8 + r() * 14) * S, (5 + r() * 8) * S); x.restore();
      }
    } else {
      const base = p.kind === 'water' ? C.water : C.thin;
      for (let j = 0; j < 90; j++) {
        const a = r() * Math.PI * 2, d = Math.sqrt(r());
        dab(x, Math.cos(a) * d * p.rx * S, Math.sin(a) * d * p.ry * S, (14 + r() * 22) * S * (1.2 - d * 0.6), (8 + r() * 12) * S,
          r() * 3, vary(mix(base, C.ice, d * d * 0.7), r, 10), p.kind === 'water' ? 0.75 : 0.32);
      }
      if (p.kind === 'water') for (let j = 0; j < 60; j++) { const a = r() * Math.PI * 2; dab(x, Math.cos(a) * p.rx * S, Math.sin(a) * p.ry * S, 9 * S, 4 * S, a, C.iceLight, 0.8); }
      // a cold glint across the dark ice
      dab(x, -p.rx * 0.2 * S, -p.ry * 0.3 * S, p.rx * 0.5 * S, 2 * S, -0.18, hex('#ffffff'), 0.35);
    }
    x.restore();
  }
  // the ruts of the wagons that crossed before you
  for (let wx = x0 - 4; wx < x0 + CHUNK + 4; wx += 3) {
    const ty = trailY(wx);
    for (const off of [-22, 22]) dab(x, W(wx), Y(ty + off + (r() - 0.5) * 3), 3 * S, 3 * S, 0, vary(C.rut, r, 10), 0.32);
    if (r() < 0.12) dab(x, W(wx), Y(ty + (r() - 0.5) * 30), 4 * S, 2 * S, 0, vary(hex('#9a8f7c'), r, 12), 0.25); // hoofprints, straw
  }
  // the banks: snow, reeds and willows
  for (const [a, b] of [[0, BANK_E], [BANK_W, WORLD_W]]) {
    if (b < x0 || a > x0 + CHUNK) continue;
    for (let k = 0; k < 2600; k++) {
      const wx = a + r() * (b - a);
      if (wx < x0 - 20 || wx > x0 + CHUNK + 20) continue;
      const edge = a === 0 ? (b - wx) : (wx - a); // distance from the waterline
      const wy = r() * WORLD_H;
      dab(x, W(wx + Math.sin(wy / 60) * 30), Y(wy), (8 + r() * 26) * S, (5 + r() * 12) * S, r() * 3, vary(mix(C.snowShade, C.bank, Math.min(1, edge / 200)), r, 8), 0.5);
    }
    for (let k = 0; k < 220; k++) {
      const wx = (a === 0 ? b - r() * 60 : a + r() * 60), wy = r() * WORLD_H;
      if (wx < x0 - 10 || wx > x0 + CHUNK + 10) continue;
      for (let j = 0; j < 4; j++) dab(x, W(wx + (r() - 0.5) * 10), Y(wy + (r() - 0.5) * 10), 1.2 * S, 7 * S, r() * 3, vary(C.reed, r, 18), 0.7);
    }
  }
  paper(x, r, 0.05);
  return c;
}

/** A bare winter tree from above: a dark tangle of branches with its shadow. */
export function treeTop(seed: number) {
  const r = rng(seed);
  const [c, x] = canvas(160, 160);
  dab(x, 92, 96, 56, 40, 0.3, hex('#7d8b98'), 0.25);
  const branch = (bx: number, by: number, a: number, len: number, w: number, d: number) => {
    if (d > 4 || len < 4) return;
    const ex = bx + Math.cos(a) * len, ey = by + Math.sin(a) * len;
    x.strokeStyle = css(vary(C.tree, r, 14), 0.85); x.lineWidth = w; x.lineCap = 'round';
    x.beginPath(); x.moveTo(bx, by); x.lineTo(ex, ey); x.stroke();
    const n = 2 + Math.floor(r() * 2);
    for (let i = 0; i < n; i++) branch(ex, ey, a + (r() - 0.5) * 1.4, len * (0.55 + r() * 0.2), w * 0.6, d + 1);
  };
  for (let i = 0; i < 7; i++) branch(80, 80, (i / 7) * Math.PI * 2 + r() * 0.4, 24 + r() * 14, 4, 0);
  return c;
}

/** The pair of oxen under one yoke, from above, facing right. Two frames for walking. */
export function teamTop(frame: number, tint = 0) {
  const r = rng(300 + tint * 7);
  const [c, x] = canvas(150, 96);
  const ox = (cy: number, tone: number) => {
    const base = mix(C.ox, C.oxLight, tone);
    // legs peek out as they step
    const f = frame ? 1 : -1;
    for (const [lx, side] of [[42, -1], [42, 1], [104, -1], [104, 1]] as const) dab(x, lx + f * side * 5, cy + side * 15, 6, 4, 0, C.oxDark, 0.9);
    dab(x, 74, cy + 4, 50, 17, 0, hex('#6f8090'), 0.25); // shadow
    dab(x, 72, cy, 46, 15, 0, base, 1);
    for (let i = 0; i < 60; i++) dab(x, 30 + r() * 84, cy + (r() - 0.5) * 22, 6, 3, 0, vary(mix(base, C.oxDark, r() * 0.5), r, 12), 0.3);
    dab(x, 124, cy, 13, 9, 0, mix(base, C.oxDark, 0.3), 1);       // head
    x.strokeStyle = css(C.cream); x.lineWidth = 3; x.lineCap = 'round';
    x.beginPath(); x.moveTo(124, cy - 8); x.quadraticCurveTo(130, cy - 18, 138, cy - 16); x.stroke();
    x.beginPath(); x.moveTo(124, cy + 8); x.quadraticCurveTo(130, cy + 18, 138, cy + 16); x.stroke();
    x.strokeStyle = css(C.oxDark); x.lineWidth = 2; x.beginPath(); x.moveTo(26, cy); x.lineTo(16, cy + (frame ? 4 : -4)); x.stroke(); // tail
  };
  ox(26, 0.4 + tint * 0.2); ox(70, 0);
  // the yoke and the chain back to the wagon tongue
  x.fillStyle = css(C.woodDark); x.fillRect(108, 14, 7, 68);
  x.strokeStyle = css(hex('#3a3633')); x.lineWidth = 2; x.beginPath(); x.moveTo(110, 48); x.lineTo(0, 48); x.stroke();
  return c;
}

/** The covered wagon from above, facing right: the canvas bonnet over the box, wheels at the sides. */
export function wagonTop(tint = 0) {
  const r = rng(400 + tint);
  const [c, x] = canvas(200, 110);
  dab(x, 104, 62, 92, 44, 0, hex('#6f8090'), 0.3); // shadow
  for (const [wx, wy] of [[40, 10], [40, 100], [150, 14], [150, 96]]) { x.fillStyle = css(C.woodDark); x.fillRect(wx - 18, wy - 4, 36, 8); }
  x.fillStyle = css(C.wood); x.fillRect(14, 20, 172, 70);
  x.strokeStyle = css(C.woodDark); x.lineWidth = 5; x.beginPath(); x.moveTo(186, 55); x.lineTo(200, 55); x.stroke();
  const cloth = mix(C.cream, hex('#d8c9a8'), tint * 0.3);
  x.fillStyle = css(cloth); x.beginPath(); x.ellipse(100, 55, 88, 40, 0, 0, Math.PI * 2); x.fill();
  for (let i = 0; i < 260; i++) dab(x, 100 + (r() - 0.5) * 160, 55 + (r() - 0.5) * 70, 7, 3, 0, vary(mix(cloth, hex('#b9a888'), r() * 0.5), r, 10), 0.25);
  x.strokeStyle = css(hex('#b7a684'), 0.9); x.lineWidth = 2.5;
  for (const bx of [42, 74, 106, 138, 162]) { x.beginPath(); x.moveTo(bx, 18); x.quadraticCurveTo(bx + 4, 55, bx, 92); x.stroke(); }
  x.fillStyle = css(hex('#3b3127'), 0.9); x.beginPath(); x.ellipse(15, 55, 6, 18, 0, 0, Math.PI * 2); x.fill();
  paper(x, r, 0.05);
  return c;
}

export type TopKind = 'man' | 'woman' | 'girl' | 'boy' | 'stranger' | 'strangerW';
/** A person from above, facing right, in two walking frames. Hannah carries Ruth. */
export function personTop(kind: TopKind, frame: number, opts: { baby?: boolean; wet?: boolean } = {}) {
  const r = rng(500 + kind.length * 13 + frame);
  const s = kind === 'girl' ? 0.86 : kind === 'boy' ? 0.76 : 1;
  const [c, x] = canvas(48, 48);
  x.translate(24, 24); x.scale(s, s);
  let coat: RGB = kind === 'man' ? C.coatT : kind === 'woman' ? C.dress : kind === 'girl' ? C.girl : kind === 'boy' ? C.coat2 : kind === 'stranger' ? hex('#3d3a36') : hex('#4a5560');
  if (opts.wet) coat = mix(coat, hex('#1b2733'), 0.55);
  dab(x, 3, 5, 15, 9, 0, hex('#6f8090'), 0.3);                        // shadow
  const f = frame ? 1 : -1;
  dab(x, 4 * f, -7, 5, 3, 0, hex('#231d1a'), 1); dab(x, -4 * f, 7, 5, 3, 0, hex('#231d1a'), 1); // feet stepping
  dab(x, 0, 0, 9, 13, 0, coat, 1);                                     // shoulders and coat
  for (let i = 0; i < 14; i++) dab(x, (r() - 0.5) * 12, (r() - 0.5) * 18, 3, 2, 0, vary(coat, r, 16), 0.4);
  if (kind === 'woman') dab(x, 1, 0, 8, 12, 0, C.shawl, 0.85);
  if (opts.baby) { dab(x, 8, 2, 6, 5, 0.3, C.cream, 1); dab(x, 10, 1, 2, 2, 0, C.skin, 1); }
  const hat = kind === 'man' || kind === 'stranger' ? hex('#1d1d22') : kind === 'boy' ? hex('#3a3029') : C.cream;
  dab(x, 1, 0, kind === 'man' || kind === 'stranger' ? 8 : 6.5, kind === 'man' || kind === 'stranger' ? 8 : 6.5, 0, hat, 1); // hat or bonnet
  if (kind === 'man' || kind === 'stranger') dab(x, 1, 0, 4.5, 4.5, 0, mix(hat, hex('#555'), 0.3), 1);
  return c;
}

/** The Hales' sledge, tipped into the water. */
export function sledgeTop() {
  const [c, x] = canvas(110, 70);
  const r: Rand = rng(600);
  x.save(); x.translate(55, 35); x.rotate(-0.35);
  x.fillStyle = css(C.wood); x.fillRect(-42, -20, 84, 40);
  for (let i = 0; i < 6; i++) dab(x, -30 + i * 12, (r() - 0.5) * 16, 7, 6, 0, vary(hex('#9a8466'), r, 20), 1); // bundles
  x.strokeStyle = css(C.woodDark); x.lineWidth = 3; x.strokeRect(-42, -20, 84, 40);
  x.restore();
  return c;
}

export function hatTop() { const [c, x] = canvas(20, 20); dab(x, 10, 10, 7, 6, 0, hex('#3a3029'), 1); dab(x, 10, 10, 4, 3.5, 0, hex('#2a2219'), 1); return c; }
export function stakeTop() { const r = rng(700); const [c, x] = canvas(30, 30); for (let i = 0; i < 9; i++) dab(x, 15 + (r() - 0.5) * 10, 15 + (r() - 0.5) * 10, 1.2, 9, r() * 3, hex('#4a3c2c'), 0.9); return c; }

/** The Nauvoo temple on its bluff, as a small three-quarter landmark at the top of the Illinois bank. */
export function templeSmall() {
  const r = rng(800);
  const [c, x] = canvas(150, 150);
  const blue = hex('#8193a3');
  dab(x, 80, 130, 64, 16, 0, hex('#9fb0bd'), 0.6);
  x.fillStyle = css(blue); x.fillRect(35, 70, 80, 50);
  x.beginPath(); x.moveTo(30, 72); x.lineTo(75, 52); x.lineTo(120, 72); x.closePath(); x.fill();
  x.fillRect(65, 28, 20, 28); x.beginPath(); x.moveTo(67, 30); x.lineTo(75, 4); x.lineTo(83, 30); x.fill();
  x.fillStyle = css(hex('#5c6f82')); for (let i = 0; i < 5; i++) x.fillRect(42 + i * 15, 84, 5, 10);
  paper(x, r, 0.06);
  return c;
}

/** A soft ring that marks something you can do. */
export function ring() { const [c, x] = canvas(64, 64); x.strokeStyle = 'rgba(255,236,170,.95)'; x.lineWidth = 3; x.beginPath(); x.arc(32, 32, 26, 0, Math.PI * 2); x.stroke(); return c; }

export { WORLD_W };
