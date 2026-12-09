// The paintings: winter landscapes, the family, the wagon and oxen, the night camp.
import { Ctx, RGB, Rand, bareTree, canvas, css, dab, glow, hex, mix, paintBand, paintSky, paper, ridge, rng, vary } from './paint';

export const W = 2560; // width of each tiling parallax layer
export const H = 720;

// Winter palette, February 1846
const P = {
  snow: hex('#eef1ef'), snowShade: hex('#b9c7d3'), snowDeep: hex('#93a6b8'),
  ice: hex('#c6d7df'), iceDark: hex('#7f98a8'), iceDeep: hex('#5d7686'),
  bluff: hex('#8193a3'), bluffDark: hex('#5e6f80'), bluffLight: hex('#a9b7c2'),
  tree: hex('#3f3a3d'), treeFar: hex('#6f7a86'),
  wood: hex('#6b4a33'), woodDark: hex('#3e2a1e'), canvasCloth: hex('#ece3cf'), clothShade: hex('#c7b99c'),
  ox: hex('#8a5a3b'), oxLight: hex('#b98a62'), oxDark: hex('#4f3222'), cream: hex('#e7dcc6'),
  coat: hex('#2f3640'), coat2: hex('#4a3a35'), dress: hex('#5b4a5e'), shawl: hex('#8c3b2e'), girl: hex('#6d7f6a'), skin: hex('#e2b996'),
  night: hex('#1a2233'), nightSnow: hex('#4b5a72'), fire: hex('#f2a24a'),
};

/** Fill a path with a matte base, then texture it with dabs clipped inside. */
function painted(ctx: Ctx, r: Rand, path: Path2D, base: RGB, light: RGB, dark: RGB, box: [number, number, number, number], n = 160, size = 6) {
  ctx.fillStyle = css(base);
  ctx.fill(path);
  ctx.save();
  ctx.clip(path);
  const [x0, y0, w, h] = box;
  for (let i = 0; i < n; i++) {
    const t = r();
    const y = y0 + t * h;
    dab(ctx, x0 + r() * w, y, size * (0.6 + r()), size * (0.25 + r() * 0.3), (r() - 0.5) * 0.8,
      vary(mix(light, dark, t * 0.8 + r() * 0.3), r, 12), 0.18 + r() * 0.25);
  }
  ctx.restore();
}

/** Grey-white rags of old snow lying on thawing ground. */
function snowPatches(x: Ctx, r: Rand, top: (x: number) => number, n: number, depth: number) {
  for (let i = 0; i < n; i++) {
    const px = r() * W, py = top(px) + 8 + r() * depth, pw = 20 + r() * 60;
    for (let k = 0; k < 8; k++) dab(x, px + (r() - 0.5) * pw, py + (r() - 0.5) * 5, pw * 0.25, 2 + r() * 3, (r() - 0.5) * 0.1, vary(hex('#dfe2de'), r, 8), 0.45);
  }
}

export type Season = 'winter' | 'thaw' | 'spring';
/** Land colors for each season: Nauvoo snow, March thaw, April rain on the Iowa prairie. */
const LAND = {
  winter: { bluff: P.bluff, bluffLight: P.bluffLight, bluffDark: P.bluffDark, treeFar: P.treeFar, ground: P.snowShade, groundLight: P.snow, groundDark: P.snowDeep,
    road: P.snow, roadLight: hex('#fbfbf8'), roadDark: P.snowShade, rut: P.snowDeep, grass: hex('#9a8a6a'), patches: 0, haze: 0 },
  thaw: { bluff: hex('#8a8778'), bluffLight: hex('#aca898'), bluffDark: hex('#615e53'), treeFar: hex('#6c6a62'), ground: hex('#857862'), groundLight: hex('#b3a993'), groundDark: hex('#5a4e3e'),
    road: hex('#6e5b45'), roadLight: hex('#9c8a70'), roadDark: hex('#43362a'), rut: hex('#8d969a'), grass: hex('#a08e68'), patches: 1, haze: 0 },
  spring: { bluff: hex('#7b8878'), bluffLight: hex('#9dab94'), bluffDark: hex('#545f4f'), treeFar: hex('#66705f'), ground: hex('#6c7a4e'), groundLight: hex('#98a96a'), groundDark: hex('#475335'),
    road: hex('#5e4a36'), roadLight: hex('#86715a'), roadDark: hex('#3a2d22'), rut: hex('#8c979c'), grass: hex('#7f9a52'), patches: 0, haze: 1 },
};

export function skyDay(seed = 1, season: Season | 'rain' = 'winter') {
  const r = rng(seed);
  const [c, x] = canvas(W, H);
  const stops: Record<string, [number, string][]> = {
    winter: [[0, '#aebfcd'], [0.45, '#d5dde2'], [0.75, '#efe8dc']],
    thaw: [[0, '#9aa5ab'], [0.45, '#c3c7c4'], [0.75, '#dcd8cc']],
    spring: [[0, '#a9bcc4'], [0.45, '#d3dbd6'], [0.75, '#ece6d4']],
    rain: [[0, '#5f6a73'], [0.45, '#848e93'], [0.75, '#a7aca7']],
  };
  paintSky(x, r, W, H, stops[season], hex(season === 'rain' ? '#c9cdcc' : '#f6f3ee'), season === 'rain' ? 420 : 260);
  return c;
}

export function farBluffs(seed = 2, season: Season = 'winter') {
  const r = rng(seed);
  const L = LAND[season];
  const [c, x] = canvas(W, H);
  const top = ridge(W, 400, [[28, 2, 0.4], [14, 5, 1.7], [6, 13, 0.2], [3, 29, 2.2]]);
  // Fuzzy line of bare woods on the bluff top
  for (let i = 0; i < 2600; i++) {
    const xx = r() * W, y = top(xx);
    const hh = 6 + r() * 18;
    dab(x, xx, y - hh / 2, 0.8 + r() * 1.2, hh / 2, (r() - 0.5) * 0.2, vary(L.treeFar, r, 12), 0.25 + r() * 0.35);
  }
  paintBand(x, r, W, top, { base: L.bluff, light: L.bluffLight, dark: L.bluffDark, density: 1.4, strokeLen: 22, wrap: true, rim: season === 'winter', bottom: 560 });
  if (L.patches) snowPatches(x, r, top, 140, 60);
  paper(x, r);
  return c;
}

export function midTrees(seed = 3, season: Season = 'winter') {
  const r = rng(seed);
  const L = LAND[season];
  const [c, x] = canvas(W, H);
  const top = ridge(W, 488, [[10, 3, 1.1], [5, 7, 0.3], [2, 19, 2]]);
  for (let i = 0; i < 26; i++) {
    const tx = 120 + r() * (W - 240);
    const th = 90 + r() * 120;
    bareTree(x, r, tx, top(tx) + 6, th, vary(mix(P.tree, L.treeFar, 0.35), r, 10), 0.85);
    // April: the first green haze in the crowns
    if (L.haze) for (let k = 0; k < 60; k++) dab(x, tx + (r() - 0.5) * th * 0.6, top(tx) - th * (0.45 + r() * 0.5), 3 + r() * 5, 2 + r() * 3, r() * 3, vary(hex('#a3b56e'), r, 14), 0.22);
  }
  paintBand(x, r, W, top, { base: L.ground, light: L.groundLight, dark: L.groundDark, density: 2, strokeLen: 18, wrap: true, rim: season === 'winter', bottom: 600 });
  if (L.patches) snowPatches(x, r, top, 90, 110);
  paper(x, r);
  return c;
}

/** The road: packed snow in winter, churned mud with standing water after the thaw. */
export function nearRoad(seed = 4, season: Season = 'winter') {
  const r = rng(seed);
  const L = LAND[season];
  const [c, x] = canvas(W, H);
  const top = ridge(W, 548, [[5, 4, 0.2], [3, 11, 1.4]]);
  paintBand(x, r, W, top, { base: L.road, light: L.roadLight, dark: L.roadDark, density: 2.4, strokeLen: 20, wrap: true, rim: false });
  for (const [y0, w] of [[628, 5], [668, 6]] as const) {
    for (let xx = 0; xx < W; xx += 3) {
      dab(x, xx, y0 + Math.sin(xx / 90) * 2 + (r() - 0.5) * 2, 4 + r() * 6, w * (0.5 + r() * 0.5) / 2, 0, vary(L.rut, r, 14), season === 'winter' ? 0.25 : 0.4);
    }
  }
  if (season !== 'winter') {
    // puddles holding the grey sky
    for (let i = 0; i < 26; i++) {
      const px = r() * W, py = 600 + r() * 100, pw = 30 + r() * 80;
      for (let k = 0; k < 14; k++) dab(x, px + (r() - 0.5) * pw, py + (r() - 0.5) * 6, pw * 0.3, 2 + r() * 3, 0, vary(hex('#a9b3b6'), r, 10), 0.35);
      dab(x, px, py - 3, pw * 0.5, 1.2, 0, L.roadDark, 0.4);
    }
    if (L.patches) snowPatches(x, r, top, 40, 40);
  }
  // Dry grass poking through
  for (let i = 0; i < 700; i++) {
    const xx = 10 + r() * (W - 20), y = top(xx) + 6 + r() * 150;
    if (y > 615 && y < 680) continue;
    for (let k = 0; k < 4; k++) dab(x, xx + k * 2, y - 5, 0.8, 5 + r() * 5, (r() - 0.5) * 0.6, vary(L.grass, r, 20), 0.55);
  }
  paper(x, r);
  return c;
}

/** The frozen Mississippi: pale ice, long wind streaks, snow drifts. */
export function nearIce(seed = 5) {
  const r = rng(seed);
  const [c, x] = canvas(W, H);
  const top = ridge(W, 540, [[3, 4, 0.2], [2, 9, 1]]);
  paintBand(x, r, W, top, { base: P.ice, light: hex('#e4edf0'), dark: P.iceDark, density: 1.4, strokeLen: 40, wrap: true });
  for (let i = 0; i < 520; i++) {
    const xx = r() * W, y = 560 + r() * 160;
    dab(x, xx, y, 60 + r() * 160, 1 + r() * 2.5, (r() - 0.5) * 0.03, vary(r() < 0.5 ? P.iceDark : hex('#eef4f6'), r, 10), 0.12 + r() * 0.2);
  }
  for (let i = 0; i < 40; i++) {
    const xx = 100 + r() * (W - 200), y = 570 + r() * 140;
    for (let k = 0; k < 30; k++) dab(x, xx + (r() - 0.5) * 90, y + (r() - 0.5) * 10, 10 + r() * 20, 3 + r() * 5, 0, vary(P.snow, r, 8), 0.4);
  }
  paper(x, r);
  return c;
}

/** The Nauvoo temple on its bluff, seen across the river, in distance blue. */
export function templeOnBluff(seed = 6) {
  const r = rng(seed);
  const [c, x] = canvas(520, 330);
  const blue = hex('#73879a'), dark = hex('#5c6f82'), light = hex('#9aabba');
  const hill = new Path2D('M0,330 L0,250 C80,230 140,210 230,205 C320,200 420,225 520,250 L520,330 Z');
  painted(x, r, hill, P.bluff, P.bluffLight, P.bluffDark, [0, 200, 520, 130], 260, 10);
  // Temple body, roof, tiered tower and spire
  const t = new Path2D();
  t.rect(180, 140, 150, 68);
  t.moveTo(172, 142); t.lineTo(255, 112); t.lineTo(338, 142); t.closePath();
  t.rect(236, 82, 38, 40); t.rect(241, 56, 28, 28); t.rect(246, 38, 18, 20);
  t.moveTo(246, 40); t.lineTo(255, 4); t.lineTo(264, 40); t.closePath();
  painted(x, r, t, blue, light, dark, [170, 0, 170, 210], 220, 5);
  x.fillStyle = css(dark, 0.7);
  for (let i = 0; i < 6; i++) { x.fillRect(190 + i * 23, 158, 7, 14); x.fillRect(190 + i * 23, 182, 7, 14); }
  // Houses of the town below
  for (let i = 0; i < 14; i++) {
    const hx = 20 + r() * 470, hy = 225 + r() * 30, w = 16 + r() * 18;
    const p = new Path2D(); p.rect(hx, hy, w, 12); p.moveTo(hx - 2, hy); p.lineTo(hx + w / 2, hy - 8); p.lineTo(hx + w + 2, hy); p.closePath();
    painted(x, r, p, vary(blue, r, 18), light, dark, [hx, hy - 8, w, 20], 12, 3);
  }
  paper(x, r);
  return c;
}

/** Covered wagon box and bonnet, facing right; wheels are separate sprites. */
export function wagon(night = false, seed = 7) {
  const r = rng(seed);
  const [c, x] = canvas(330, 210);
  const dim = (k: RGB) => (night ? mix(k, P.night, 0.55) : k);
  const box = new Path2D('M40,120 L262,120 L256,160 L46,160 Z');
  painted(x, r, box, dim(P.wood), dim(mix(P.wood, P.cream, 0.25)), dim(P.woodDark), [40, 120, 222, 40], 140, 7);
  // tongue toward the oxen
  x.strokeStyle = css(dim(P.woodDark)); x.lineWidth = 5; x.beginPath(); x.moveTo(250, 150); x.lineTo(328, 158); x.stroke();
  const bonnet = new Path2D('M48,122 C40,70 52,34 76,24 C120,14 190,14 236,24 C262,32 270,70 256,122 Z');
  painted(x, r, bonnet, dim(P.canvasCloth), dim(hex('#fbf6ea')), dim(P.clothShade), [40, 14, 232, 110], 420, 8);
  x.strokeStyle = css(dim(P.clothShade), 0.8); x.lineWidth = 2;
  for (const bx of [88, 128, 168, 208]) { x.beginPath(); x.moveTo(bx, 120); x.quadraticCurveTo(bx - 4, 60, bx, 20); x.stroke(); }
  // puckered rear opening
  x.fillStyle = css(dim(hex('#3b3127')), 0.9); x.beginPath(); x.ellipse(56, 70, 9, 30, 0.05, 0, Math.PI * 2); x.fill();
  paper(x, r, 0.06);
  return c;
}

export function wheel(size: number, night = false, seed = 8) {
  const r = rng(seed);
  const [c, x] = canvas(size, size);
  const col = night ? mix(P.woodDark, P.night, 0.4) : P.woodDark;
  const R = size / 2 - 3;
  x.translate(size / 2, size / 2);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    dab(x, Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5, R * 0.5, 1.8, a, vary(col, r, 14), 0.95);
  }
  x.strokeStyle = css(col); x.lineWidth = 6; x.beginPath(); x.arc(0, 0, R - 3, 0, Math.PI * 2); x.stroke();
  x.strokeStyle = css(mix(col, hex('#000000'), 0.4)); x.lineWidth = 2; x.beginPath(); x.arc(0, 0, R, 0, Math.PI * 2); x.stroke();
  x.fillStyle = css(col); x.beginPath(); x.arc(0, 0, size * 0.09, 0, Math.PI * 2); x.fill();
  return c;
}

/** Leg positions on the ox canvas (x of each leg, top at y 96). Legs are separate sprites so they can walk. */
export const OX_LEGS = [52, 70, 140, 158];
export function ox(seed = 9, tone = 0, legs = false) {
  const r = rng(seed);
  const [c, x] = canvas(220, 150);
  const base = mix(P.ox, P.oxLight, tone), dark = P.oxDark, light = mix(P.oxLight, P.cream, 0.4);
  if (legs) for (const lx of OX_LEGS) dab(x, lx, 118, 5, 22, 0.05 * (r() - 0.5), vary(dark, r, 10), 1);
  const body = new Path2D('M30,60 C34,36 70,30 110,34 C150,36 170,42 176,58 C186,62 196,70 200,84 C204,96 196,104 186,102 C176,100 172,96 168,94 C160,108 140,110 100,108 C60,108 34,100 30,82 Z');
  painted(x, r, body, base, light, dark, [26, 30, 180, 82], 380, 8);
  // horns and tail
  x.strokeStyle = css(P.cream); x.lineWidth = 4; x.lineCap = 'round';
  x.beginPath(); x.moveTo(184, 66); x.quadraticCurveTo(196, 52, 206, 50); x.stroke();
  x.strokeStyle = css(dark); x.lineWidth = 3;
  x.beginPath(); x.moveTo(32, 64); x.quadraticCurveTo(18, 84, 22, 108); x.stroke();
  x.fillStyle = css(hex('#1b1410')); x.beginPath(); x.arc(190, 80, 2.5, 0, Math.PI * 2); x.fill();
  paper(x, r, 0.06);
  return c;
}

/** One ox leg, hung from the top: 12 x 50. */
export function oxLeg(seed = 40) {
  const r = rng(seed);
  const [c, x] = canvas(12, 50);
  dab(x, 6, 22, 5, 21, 0, vary(P.oxDark, r, 8), 1);
  dab(x, 6, 45, 4.5, 3, 0, hex('#2a1d15'), 1);
  return c;
}

export type Kind = 'man' | 'woman' | 'girl' | 'boy';
/** Scale of each figure kind relative to a grown man. */
export const KIND_SCALE: Record<Kind, number> = { man: 1, woman: 1, girl: 0.78, boy: 0.66 };
/** Hip height on the unscaled 80 x 170 figure canvas: legs hang from here. */
export const HIP: Record<Kind, number> = { man: 136, woman: 150, girl: 150, boy: 136 };

/** A leg and boot for walking figures: trousers for men and boys, a boot under the hem for skirts. */
export function leg(kind: Kind, seed = 41) {
  const r = rng(seed);
  const len = 170 - HIP[kind];
  const [c, x] = canvas(14, len + 2);
  const boot = hex('#231d1a');
  if (kind === 'man' || kind === 'boy') {
    const trouser = kind === 'man' ? hex('#2a2f36') : hex('#3e322b');
    dab(x, 7, len * 0.42, 5, len * 0.42, 0, vary(trouser, r, 8), 1);
  }
  dab(x, 7, len - 5, 4, 6, 0, boot, 1);
  dab(x, 10, len - 2, 5, 2.5, 0, boot, 1);
  return c;
}

/** A walking figure in profile, facing right. Legs are drawn separately unless legs = true. */
export function figure(kind: Kind, seed = 10, night = false, legs = false, baby = true) {
  const r = rng(seed);
  const [c, x] = canvas(80, 170);
  const s = kind === 'girl' ? 0.78 : kind === 'boy' ? 0.66 : 1;
  const dim = (k: RGB) => (night ? mix(k, P.night, 0.55) : k);
  x.translate(40, 170); x.scale(s, s); x.translate(-40, -170);
  const coat = dim(kind === 'man' ? P.coat : kind === 'woman' ? P.dress : kind === 'girl' ? P.girl : P.coat2);
  const dark = mix(coat, hex('#000000'), 0.35), light = mix(coat, hex('#ffffff'), 0.25);
  if (legs) { dab(x, 34, 158, 4, 12, 0.1, dim(hex('#231d1a')), 1); dab(x, 46, 158, 4, 12, -0.1, dim(hex('#231d1a')), 1); }
  const long = kind === 'woman' || kind === 'girl';
  const body = new Path2D(long
    ? 'M28,62 C24,90 18,130 14,160 L66,160 C60,128 56,92 52,62 C46,56 34,56 28,62 Z'
    : 'M28,62 C24,84 24,110 26,138 L54,138 C56,110 56,84 52,62 C46,56 34,56 28,62 Z');
  painted(x, r, body, coat, light, dark, [14, 56, 54, 106], 150, 6);
  if (kind === 'woman') {
    const shawl = new Path2D('M24,64 C34,54 50,54 56,64 L60,96 C48,90 34,92 22,98 Z');
    painted(x, r, shawl, dim(P.shawl), dim(mix(P.shawl, P.cream, 0.3)), dim(mix(P.shawl, hex('#000000'), 0.3)), [20, 54, 42, 44], 60, 5);
    // baby bundle
    if (baby) dab(x, 56, 82, 9, 7, 0.4, dim(P.cream), 1);
  }
  if (kind === 'girl') dab(x, 40, 70, 13, 5, 0, dim(P.shawl), 0.9);
  // arm
  dab(x, 46, 88, 5, 18, -0.35, dark, 0.9);
  // head
  dab(x, 42, 44, 9, 10, 0, dim(P.skin), 1);
  if (kind === 'man') { dab(x, 41, 34, 15, 3, 0, dim(hex('#1d1d22')), 1); dab(x, 41, 28, 9, 7, 0, dim(hex('#1d1d22')), 1); }
  else if (kind === 'boy') { dab(x, 40, 35, 11, 5, -0.1, dim(hex('#3a3029')), 1); dab(x, 50, 38, 6, 2, 0, dim(hex('#3a3029')), 1); }
  else { const b = new Path2D('M30,48 C26,30 40,26 52,32 C56,38 54,46 52,50 C46,42 38,42 30,48 Z'); painted(x, r, b, dim(P.cream), dim(hex('#fffaf0')), dim(P.clothShade), [26, 26, 30, 24], 30, 3); }
  if (kind === 'man') { x.strokeStyle = css(dim(P.woodDark)); x.lineWidth = 2.5; x.beginPath(); x.moveTo(52, 96); x.lineTo(78, 40); x.stroke(); }
  return c;
}

/** The night camp as one still painting (the fire is animated separately).
 *  snow: February. rain: an overcast March night in the mud. spring: Locust Creek in April, clear after rain. */
export function campNight(seed = 11, kind: 'snow' | 'rain' | 'spring' = 'snow') {
  const r = rng(seed);
  const [c, x] = canvas(1280, 720);
  paintSky(x, r, 1280, 720, kind === 'rain' ? [[0, '#0d1118'], [0.5, '#1a2029'], [0.72, '#2c333b']] : [[0, '#0f1526'], [0.5, '#1f2b45'], [0.72, '#3c4a66']],
    hex(kind === 'rain' ? '#2a3038' : '#3a4763'), kind === 'rain' ? 200 : 90, false);
  for (let i = 0; i < (kind === 'rain' ? 0 : 380); i++) {
    const sx = r() * 1280, sy = Math.pow(r(), 1.4) * 380, s = r();
    x.fillStyle = `rgba(240,240,255,${0.25 + s * 0.6})`;
    x.beginPath(); x.arc(sx, sy, 0.5 + s * 1.3, 0, Math.PI * 2); x.fill();
  }
  const hz = ridge(1280, 452, [[10, 2, 0.6], [6, 5, 2], [3, 11, 1]]);
  for (let i = 0; i < 40; i++) { const tx = r() * 1280; bareTree(x, r, tx, hz(tx) + 4, 70 + r() * 110, hex('#141a26'), 0.95); }
  const ground = kind === 'snow' ? [P.nightSnow, hex('#6c7d98'), hex('#2b3549')] : kind === 'rain' ? [hex('#2c2a28'), hex('#4a4640'), hex('#171513')] : [hex('#26302a'), hex('#3d4a3c'), hex('#141a16')];
  paintBand(x, r, 1280, hz, { base: ground[0], light: ground[1], dark: ground[2], density: 1.6, strokeLen: 20 });
  // The rest of the camp: distant fires, too many to count
  for (let i = 0; i < (kind === 'rain' ? 34 : 70); i++) {
    const fx = r() * 1280, fy = hz(fx) + 10 + r() * 50;
    const s = 0.5 + (fy - hz(fx)) / 60; // nearer fires sit lower and larger
    if (r() < 0.5) dab(x, fx + 10 * s, fy - 6 * s, 9 * s, 6 * s, 0, hex('#c9c2b4'), 0.35); // a wagon cover catching the light
    const g = glow(Math.round(34 * s + r() * 10), P.fire, 0.18);
    x.globalAlpha = 0.6 + r() * 0.4; x.drawImage(g, fx - g.width / 2, fy - g.height / 2); x.globalAlpha = 1;
    dab(x, fx, fy, 1.6 * s, 2.2 * s, 0, hex('#ffe2a0'), 0.95);
  }
  // Firelight on the snow in front
  const fl = x.createRadialGradient(520, 610, 10, 520, 610, 420);
  fl.addColorStop(0, 'rgba(242,162,74,0.55)'); fl.addColorStop(0.5, 'rgba(242,162,74,0.16)'); fl.addColorStop(1, 'rgba(242,162,74,0)');
  x.fillStyle = fl; x.fillRect(0, 380, 1280, 340);
  // Tent at left
  const tent = new Path2D('M880,570 L990,420 L1110,570 Z');
  painted(x, r, tent, hex('#6e6658'), hex('#a88f6c'), hex('#3c3934'), [880, 420, 230, 150], 220, 8);
  x.fillStyle = 'rgba(30,24,20,.9)'; x.beginPath(); x.moveTo(962, 570); x.lineTo(978, 480); x.lineTo(1000, 570); x.fill();
  paper(x, r, 0.06);
  return c;
}

/** A seated figure by the fire, lit from the front-right. */
export function seated(kind: Kind, seed: number) {
  const r = rng(seed);
  const [c, x] = canvas(90, 120);
  const base = kind === 'man' ? hex('#3a3434') : kind === 'woman' ? hex('#4d3a48') : kind === 'girl' ? hex('#475544') : hex('#43372f');
  const lit = mix(base, P.fire, 0.45);
  const body = new Path2D('M20,118 C14,86 22,58 44,52 C64,58 74,86 70,118 Z');
  painted(x, r, body, base, lit, mix(base, hex('#000000'), 0.4), [14, 52, 60, 66], 120, 6);
  dab(x, 46, 40, 11, 12, 0, mix(P.skin, P.fire, 0.3), 1);
  if (kind === 'woman' || kind === 'girl') dab(x, 44, 33, 13, 9, 0, mix(P.cream, P.fire, 0.2), 1);
  else dab(x, 46, 29, 12, 6, 0, hex('#1b1a1d'), 1);
  return c;
}

export function flame(seed: number) {
  const r = rng(seed);
  const [c, x] = canvas(60, 110);
  for (const [col, w, h, y] of [['#e2582a', 26, 50, 70], ['#f2a24a', 18, 38, 76], ['#ffe2a0', 9, 22, 86]] as const) {
    for (let i = 0; i < 10; i++) dab(x, 30 + (r() - 0.5) * 6, y - r() * 10, w * (0.6 + r() * 0.4) / 2, h * (0.6 + r() * 0.5) / 2, (r() - 0.5) * 0.3, hex(col), 0.35);
  }
  return c;
}

export const fireGlow = () => glow(512, P.fire, 0.35);
export function snowflake() { return glow(12, hex('#ffffff'), 0.5); }

/** Brick houses of Nauvoo along Parley Street, shuttered and left behind. A tiling layer. */
export function nauvooHouses(seed = 50) {
  const r = rng(seed);
  const [c, x] = canvas(W, H);
  const brick = hex('#8c5a46'), brickLight = hex('#b07a62'), brickDark = hex('#5c3a2e'), roof = hex('#5a5560');
  let hx = 40;
  while (hx < W - 260) {
    const w = 150 + r() * 110, h = 90 + r() * 70, base = 560;
    const body = new Path2D(); body.rect(hx, base - h, w, h);
    painted(x, r, body, vary(brick, r, 12), brickLight, brickDark, [hx, base - h, w, h], 240, 6);
    const rf = new Path2D(); rf.moveTo(hx - 8, base - h); rf.lineTo(hx + w / 2, base - h - 46 - r() * 20); rf.lineTo(hx + w + 8, base - h); rf.closePath();
    painted(x, r, rf, roof, P.snow, mix(roof, hex('#000000'), 0.3), [hx - 8, base - h - 70, w + 16, 70], 120, 6);
    // snow on the roof ridge, chimneys, shuttered windows
    for (let k = 0; k < 40; k++) dab(x, hx + r() * w, base - h - 4 - r() * 18, 8 + r() * 10, 2, -0.1, vary(P.snow, r, 6), 0.6);
    x.fillStyle = css(brickDark); x.fillRect(hx + w * 0.75, base - h - 52, 14, 34);
    for (let k = 0; k < Math.floor(w / 50); k++) {
      x.fillStyle = css(hex('#3a3430'), 0.9); x.fillRect(hx + 18 + k * 50, base - h + 22, 18, 26);
      x.fillStyle = css(hex('#4e5a4a'), 0.9); x.fillRect(hx + 12 + k * 50, base - h + 22, 6, 26); x.fillRect(hx + 36 + k * 50, base - h + 22, 6, 26);
    }
    hx += w + 90 + r() * 160;
  }
  // snowbank along the street
  const top = ridge(W, 560, [[4, 6, 0.4], [2, 15, 1]]);
  paintBand(x, r, W, top, { base: P.snowShade, light: P.snow, dark: P.snowDeep, density: 2, strokeLen: 16, wrap: true, rim: true, bottom: 620 });
  paper(x, r);
  return c;
}

/** A small prairie grave: raw earth mound and a split-board marker. */
export function grave(seed = 60) {
  const r = rng(seed);
  const [c, x] = canvas(260, 160);
  const mound = new Path2D('M10,150 C40,112 210,108 250,150 Z');
  painted(x, r, mound, hex('#5b4634'), hex('#7d6650'), hex('#36281d'), [10, 108, 240, 42], 220, 7);
  const board = new Path2D('M150,140 L152,40 L172,38 L170,140 Z');
  painted(x, r, board, hex('#9a8466'), hex('#c4b08e'), hex('#6a5640'), [150, 38, 22, 102], 60, 4);
  x.strokeStyle = css(hex('#4a3a2a')); x.lineWidth = 1.4;
  for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(155, 56 + i * 10); x.lineTo(167, 56 + i * 10 + (r() - 0.5)); x.stroke(); }
  // a few early flowers someone has laid down
  for (let i = 0; i < 9; i++) dab(x, 60 + r() * 70, 124 + r() * 10, 3, 2.4, 0, vary(hex('#d9d2ea'), r, 16), 0.9);
  paper(x, r, 0.06);
  return c;
}

/** A rain streak for the particle emitter. */
export function raindrop() {
  const [c, x] = canvas(4, 34);
  const g = x.createLinearGradient(0, 0, 0, 34);
  g.addColorStop(0, 'rgba(220,228,235,0)'); g.addColorStop(1, 'rgba(220,228,235,0.75)');
  x.fillStyle = g; x.fillRect(1, 0, 2, 34);
  return c;
}

/** A clod of thrown mud. */
export function mudClod(seed = 70) { const r = rng(seed); const [c, x] = canvas(14, 14); dab(x, 7, 7, 6, 5, r(), hex('#4a3a2a'), 1); return c; }
