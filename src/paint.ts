// Procedural "gouache" painter. Everything visual in the prototype is painted here,
// in code, onto offscreen canvases that Phaser then uses as textures.
// The look comes from three things: flat matte base shapes, many small
// low-alpha brush dabs for texture, and a paper grain laid over painted pixels.

export type Ctx = CanvasRenderingContext2D;
export type RGB = [number, number, number];
export type Rand = () => number;

export function rng(seed: number): Rand {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function canvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')!];
}

export const hex = (h: string): RGB => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
export const mix = (a: RGB, b: RGB, t: number): RGB =>
  [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const css = (c: RGB, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
export const vary = (c: RGB, r: Rand, amt: number): RGB => {
  const d = (r() - 0.5) * amt;
  return [c[0] + d, c[1] + d, c[2] + d * 1.1];
};

/** A periodic ridge line: tiles seamlessly across width W. */
export function ridge(W: number, base: number, waves: [amp: number, k: number, phase: number][]) {
  return (x: number) => waves.reduce((y, [a, k, p]) => y + a * Math.sin((2 * Math.PI * k * x) / W + p), base);
}

/** One gouache dab: a rotated, slightly lumpy ellipse. */
export function dab(ctx: Ctx, x: number, y: number, rx: number, ry: number, ang: number, color: RGB, alpha: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.fillStyle = css(color, alpha);
  ctx.beginPath();
  ctx.ellipse(0, 0, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Draw fn at x, and again shifted by ±W near the edges, so textures tile. */
function wrapDraw(W: number, x: number, margin: number, fn: (x: number) => void) {
  fn(x);
  if (x < margin) fn(x + W);
  if (x > W - margin) fn(x - W);
}

export interface ShapeOpts {
  base: RGB; light: RGB; dark: RGB;
  density?: number;      // dabs per 1000 px²
  strokeLen?: number;    // horizontal stroke length
  rim?: boolean;         // light edge along the top
  wrap?: boolean;
  bottom?: number;
}

/** Fill everything below a top line with painted texture. */
export function paintBand(ctx: Ctx, r: Rand, W: number, top: (x: number) => number, o: ShapeOpts) {
  const H = o.bottom ?? ctx.canvas.height;
  ctx.fillStyle = css(o.base);
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 4) ctx.lineTo(x, top(x));
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();

  const len = o.strokeLen ?? 14;
  let area = 0;
  for (let x = 0; x < W; x += 16) area += Math.max(0, H - top(x)) * 16;
  const n = Math.floor((area / 1000) * (o.density ?? 2.2));
  for (let i = 0; i < n; i++) {
    const x = r() * W;
    const t = top(x);
    const d = r();
    const y = t + d * (H - t);
    const c = vary(mix(o.light, o.dark, Math.min(1, d * 1.2 + (r() - 0.5) * 0.5)), r, 14);
    const draw = (xx: number) => dab(ctx, xx, y, len * (0.5 + r()), len * (0.12 + r() * 0.16), (r() - 0.5) * 0.25, c, 0.1 + r() * 0.22);
    o.wrap ? wrapDraw(W, x, len * 2, draw) : draw(x);
  }
  // Break up the edge so it reads as a brush line, not a vector path.
  for (let x = 0; x < W; x += 3) {
    const y = top(x);
    const draw = (xx: number) => dab(ctx, xx, y + (r() - 0.3) * 3, 2 + r() * 4, 1 + r() * 2, r() * 3, vary(o.base, r, 10), 0.8);
    o.wrap ? wrapDraw(W, x, 8, draw) : draw(x);
    if (o.rim && r() < 0.7) {
      const dd = (xx: number) => dab(ctx, xx, y + 2 + r() * 5, 3 + r() * 7, 1 + r() * 1.5, (r() - 0.5) * 0.3, vary(o.light, r, 8), 0.35 + r() * 0.3);
      o.wrap ? wrapDraw(W, x, 10, dd) : dd(x);
    }
  }
}

/** Vertical sky gradient with brushy horizontal cloud bands. */
export function paintSky(ctx: Ctx, r: Rand, W: number, H: number, stops: [number, string][], cloud: RGB, clouds = 260, wrap = true) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  stops.forEach(([t, c]) => g.addColorStop(t, c));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < clouds; i++) {
    const x = r() * W, y = Math.pow(r(), 1.6) * H * 0.55;
    const draw = (xx: number) => dab(ctx, xx, y, 40 + r() * 120, 4 + r() * 10, (r() - 0.5) * 0.06, vary(cloud, r, 16), 0.05 + r() * 0.1);
    wrap ? wrapDraw(W, x, 160, draw) : draw(x);
  }
}

/** A bare winter tree, built from tapering brush strokes. */
export function bareTree(ctx: Ctx, r: Rand, x: number, y: number, h: number, color: RGB, alpha = 1) {
  const branch = (bx: number, by: number, len: number, ang: number, w: number, depth: number) => {
    const steps = Math.max(3, Math.floor(len / 4));
    let cx = bx, cy = by, a = ang;
    for (let i = 0; i < steps; i++) {
      a += (r() - 0.5) * 0.18;
      const nx = cx + Math.cos(a) * (len / steps), ny = cy + Math.sin(a) * (len / steps);
      const ww = w * (1 - (i / steps) * 0.6);
      dab(ctx, (cx + nx) / 2, (cy + ny) / 2, len / steps * 0.7, Math.max(0.5, ww / 2), a, vary(color, r, 10), alpha);
      cx = nx; cy = ny;
      if (depth > 0 && i > steps * 0.3 && r() < 0.22) {
        branch(cx, cy, len * (0.35 + r() * 0.3), a + (r() < 0.5 ? -1 : 1) * (0.4 + r() * 0.6), ww * 0.6, depth - 1);
      }
    }
    if (depth > 0) {
      branch(cx, cy, len * 0.5, a - 0.4 - r() * 0.3, w * 0.4, depth - 1);
      branch(cx, cy, len * 0.5, a + 0.4 + r() * 0.3, w * 0.4, depth - 1);
    }
  };
  branch(x, y, h * 0.55, -Math.PI / 2 + (r() - 0.5) * 0.15, Math.max(2, h * 0.05), 3);
}

/** Grain over painted pixels only (keeps transparency clean). */
export function paper(ctx: Ctx, r: Rand, strength = 0.07) {
  const { width: W, height: H } = ctx.canvas;
  const [g, gx] = canvas(256, 256);
  const img = gx.createImageData(256, 256);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = r() < 0.5 ? 0 : 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = r() * 255 * strength;
  }
  gx.putImageData(img, 0, 0);
  // Fibres
  for (let i = 0; i < 90; i++) {
    gx.strokeStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${0.03 + r() * 0.04})`;
    gx.lineWidth = 0.6;
    gx.beginPath();
    const x = r() * 256, y = r() * 256;
    gx.moveTo(x, y);
    gx.quadraticCurveTo(x + (r() - 0.5) * 30, y + (r() - 0.5) * 30, x + (r() - 0.5) * 50, y + (r() - 0.5) * 50);
    gx.stroke();
  }
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  for (let y = 0; y < H; y += 256) for (let x = 0; x < W; x += 256) ctx.drawImage(g, x, y);
  ctx.restore();
}

/** Soft radial glow, for firelight and the sun. */
export function glow(size: number, color: RGB, falloff = 0.5): HTMLCanvasElement {
  const [c, x] = canvas(size, size);
  const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, css(color, 1));
  g.addColorStop(falloff, css(color, 0.25));
  g.addColorStop(1, css(color, 0));
  x.fillStyle = g;
  x.fillRect(0, 0, size, size);
  return c;
}
