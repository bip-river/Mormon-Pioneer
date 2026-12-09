import * as Phaser from 'phaser';
import { settings } from '../state';

export const VW = 1280, VH = 720, GROUND = 610;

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

/** The Pryor family, their wagon and two oxen, walking right (west). */
export class Caravan {
  parts: Part[] = [];
  wheels: { o: Phaser.GameObjects.Image; r: number }[] = [];
  people: Record<string, Phaser.GameObjects.Image> = {};
  private t = 0;
  constructor(scene: Phaser.Scene, x: number, g = GROUND) {
    const add = (key: string, px: number, py: number, depth: number, amp: number, freq: number, ph: number, ox = 0.5, oy = 1) => {
      const o = scene.add.image(px, py, key).setOrigin(ox, oy).setDepth(depth);
      this.parts.push({ o, y: py, amp, freq, ph });
      return o;
    };
    add('ox1', x + 285, g - 14, 10, 1.6, 4, 1.2, 0.5, 0.93).setTint(0xb8b0a8);
    add('wagon', x, g - 30, 11, 1, 8, 0);
    this.wheels.push({ o: scene.add.image(x - 85, g - 48, 'wheelBig').setDepth(12), r: 48 });
    this.wheels.push({ o: scene.add.image(x + 60, g - 39, 'wheelSmall').setDepth(12), r: 39 });
    add('ox0', x + 262, g - 2, 13, 1.8, 4, 0, 0.5, 0.93);
    this.people.thomas = add('man', x + 190, g + 22, 14, 3, 6.5, 0.3);
    this.people.hannah = add('woman', x + 15, g + 26, 14, 3, 6.3, 1.9);
    this.people.ellen = add('girl', x - 70, g + 24, 14, 3.2, 6.8, 3.1);
    this.people.samuel = add('boy', x - 125, g + 28, 14, 3.4, 7.4, 4.4);
  }
  update(dt: number, speed: number) {
    this.t += dt * Math.min(1.4, speed);
    const motion = settings.reducedMotion ? 0.4 : 1;
    for (const p of this.parts) p.o.y = p.y - Math.abs(Math.sin(this.t * p.freq + p.ph)) * p.amp * motion * Math.min(1, speed * 2);
    for (const w of this.wheels) w.o.rotation += (speed * 120 * dt) / w.r;
  }
}

/** A full-screen tint used for time of day. */
export function skyTint(scene: Phaser.Scene) {
  return scene.add.rectangle(0, 0, VW, VH, 0x2a2440, 0).setOrigin(0, 0).setDepth(40);
}
