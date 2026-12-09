import * as Phaser from 'phaser';
import { HIP, KIND_SCALE, Kind, OX_LEGS } from '../art';
import { alive, settings } from '../state';

export const VW = 1280, VH = 720, GROUND = 610;
/** Test switch: ?speed=6 runs scene clocks faster (for automated playthroughs). */
export const SPEED = Math.max(1, Number(new URLSearchParams(location.search).get('speed')) || 1);

/** Parallax layers: [textureKey, speed factor]. */
export function parallax(scene: Phaser.Scene, layers: [string, number][]) {
  return layers.map(([key, f]) => {
    const t = scene.add.tileSprite(0, 0, VW, VH, key).setOrigin(0, 0);
    return { t, f };
  });
}

export function snow(scene: Phaser.Scene, heavy = 1) {
  const n = settings.reducedMotion ? 0.35 : 1;
  return scene.add.particles(0, 0, 'flake', {
    x: { min: -100, max: VW + 300 }, y: -20,
    lifespan: 11000,
    speedY: { min: 28, max: 70 }, speedX: { min: -50, max: -8 },
    scale: { min: 0.25, max: 0.9 }, alpha: { min: 0.35, max: 0.85 },
    frequency: 90 / (heavy * n), quantity: 1,
  }).setDepth(50);
}

interface Part { o: Phaser.GameObjects.Image; y: number; amp: number; freq: number; ph: number }
interface Walker { body: Part; legs: Phaser.GameObjects.Image[]; dx: number[]; dy: number; ph: number; stride: number }

const PEOPLE: { id: string; kind: Kind; dx: number; dy: number; freq: number; ph: number }[] = [
  { id: 'thomas', kind: 'man', dx: 190, dy: 22, freq: 6.5, ph: 0.3 },
  { id: 'hannah', kind: 'woman', dx: 15, dy: 26, freq: 6.3, ph: 1.9 },
  { id: 'ellen', kind: 'girl', dx: -70, dy: 24, freq: 6.8, ph: 3.1 },
  { id: 'samuel', kind: 'boy', dx: -125, dy: 28, freq: 7.4, ph: 4.4 },
];

/** The Pryor family, their wagon and two oxen, walking right (west). Only the living walk. */
export class Caravan {
  parts: Part[] = [];
  wheels: { o: Phaser.GameObjects.Image; r: number; y: number }[] = [];
  people: Record<string, Phaser.GameObjects.Image> = {};
  private walkers: Walker[] = [];
  private oxLegs: { o: Phaser.GameObjects.Image; body: Part; dx: number; dy: number; ph: number }[] = [];
  private wagonParts: Part[] = [];
  private t = 0;
  /** 0..1: how deep the wagon is mired (the mud pull). */
  sink = 0;
  /** A forward lurch from a good heave, decays by itself. */
  lurch = 0;
  constructor(scene: Phaser.Scene, x: number, g = GROUND) {
    const add = (key: string, px: number, py: number, depth: number, amp: number, freq: number, ph: number, ox = 0.5, oy = 1) => {
      const o = scene.add.image(px, py, key).setOrigin(ox, oy).setDepth(depth);
      const part = { o, y: py, amp, freq, ph };
      this.parts.push(part);
      return part;
    };
    const oxen = (key: string, px: number, py: number, depth: number, ph: number, tint?: number) => {
      const body = add(key, px, py, depth, 1.7, 4, ph, 0.5, 0.93);
      OX_LEGS.forEach((lx, i) => {
        const o = scene.add.image(px - 110 + lx, py - 139.5 + 97, 'oxLeg').setOrigin(0.5, 0).setDepth(depth - 0.1);
        if (tint) o.setTint(tint);
        // diagonal pairs move together: near-front with far-back
        this.oxLegs.push({ o, body, dx: -110 + lx, dy: -139.5 + 97, ph: ph + (i === 0 || i === 3 ? 0 : Math.PI) });
      });
      if (tint) body.o.setTint(tint);
    };
    oxen('ox1', x + 285, g - 14, 10, 1.2, 0xb8b0a8);
    this.wagonParts.push(add('wagon', x, g - 30, 11, 1, 8, 0));
    this.wheels.push({ o: scene.add.image(x - 85, g - 48, 'wheelBig').setDepth(12), r: 48, y: g - 48 });
    this.wheels.push({ o: scene.add.image(x + 60, g - 39, 'wheelSmall').setDepth(12), r: 39, y: g - 39 });
    oxen('ox0', x + 262, g - 2, 13, 0);
    for (const p of PEOPLE) {
      if (!alive(p.id)) continue;
      const key = p.id === 'hannah' && !alive('ruth') ? 'womanAlone' : p.kind;
      const body = add(key, x + p.dx, g + p.dy, 14, 3, p.freq, p.ph);
      this.people[p.id] = body.o;
      const s = KIND_SCALE[p.kind];
      const hipDy = -(170 - HIP[p.kind]) * s;
      const legKey = `leg_${p.kind}`;
      const legs = [-5, 5].map(d => scene.add.image(x + p.dx + d * s, g + p.dy + hipDy, legKey).setOrigin(0.5, 0).setScale(s).setDepth(13.9));
      this.walkers.push({ body, legs, dx: [-5 * s, 5 * s], dy: hipDy, ph: p.ph, stride: p.kind === 'man' || p.kind === 'boy' ? 0.42 : 0.26 });
    }
  }
  update(dt: number, speed: number) {
    this.t += dt * Math.min(1.4, speed);
    const motion = settings.reducedMotion ? 0.4 : 1;
    const walk = Math.min(1, speed * 2);
    for (const p of this.parts) p.o.y = p.y - Math.abs(Math.sin(this.t * p.freq + p.ph)) * p.amp * motion * walk;
    // mired: the wagon sits low and tips back; a heave rocks it forward
    this.lurch = Math.max(0, this.lurch - dt * 2.5);
    const sinkY = this.sink * 26;
    for (const w of this.wagonParts) { w.o.y += sinkY; w.o.rotation = (-this.sink * 0.06 + this.lurch * 0.05) * motion; }
    for (const w of this.wheels) { w.o.y = w.y + sinkY; w.o.rotation += (speed * 120 * dt) / w.r + this.lurch * dt * 0.8; }
    // legs: a stride phase shared with the body bob, so feet land on the bob's low point
    for (const wk of this.walkers) {
      const ph = this.t * wk.body.freq * 0.5 + wk.ph;
      wk.legs.forEach((l, i) => {
        l.x = wk.body.o.x + wk.dx[i];
        l.y = wk.body.o.y + wk.dy;
        l.rotation = Math.sin(ph + i * Math.PI) * wk.stride * walk * motion;
      });
    }
    for (const l of this.oxLegs) {
      l.o.x = l.body.o.x + l.dx; l.o.y = l.body.o.y + l.dy;
      l.o.rotation = Math.sin(this.t * 2 + l.ph) * 0.32 * walk * motion;
    }
  }
}

/** Falling weather: snow, sleet, or rain. Returns the emitter so a scene can change it. */
export function weather(scene: Phaser.Scene, kind: 'snow' | 'sleet' | 'rain', heavy = 1) {
  if (kind === 'snow') return snow(scene, heavy);
  const n = settings.reducedMotion ? 0.35 : 1;
  const rain = kind === 'rain';
  return scene.add.particles(0, 0, rain ? 'drop' : 'flake', {
    x: { min: -100, max: VW + 400 }, y: -40,
    lifespan: rain ? 1400 : 3000,
    speedY: rain ? { min: 700, max: 900 } : { min: 260, max: 380 }, speedX: rain ? { min: -220, max: -160 } : { min: -160, max: -90 },
    rotate: rain ? 13 : 0,
    scale: rain ? { min: 0.6, max: 1.1 } : { min: 0.2, max: 0.5 }, alpha: { min: 0.3, max: 0.7 },
    frequency: (rain ? 9 : 30) / (heavy * n), quantity: rain ? 2 : 1,
  }).setDepth(50);
}

/** A full-screen tint used for time of day. */
export function skyTint(scene: Phaser.Scene) {
  return scene.add.rectangle(0, 0, VW, VH, 0x2a2440, 0).setOrigin(0, 0).setDepth(40);
}
