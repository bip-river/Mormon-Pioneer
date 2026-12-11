// Chapter One, in order. Each step is a scene; the game saves before each one starts,
// so "Continue" on the title resumes at the start of the scene you were in.
import type * as Phaser from 'phaser';
import { audio } from './audio';
import { G, save } from './state';

export interface Step { scene: string; data: Record<string, unknown> }

export const CHAPTER: Step[] = [
  { scene: 'Walk', data: { leg: 'nauvoo' } },      // Tue 24 Feb 1846: down Parley Street to the river
  { scene: 'Camp', data: { night: 'landing' } },   // that night, on the Illinois bank
  { scene: 'Walk', data: { leg: 'ice' } },         // Wed 25 Feb: across the frozen Mississippi
  { scene: 'Camp', data: { night: 'sugar' } },     // Sugar Creek, Iowa, in the snow
  { scene: 'Walk', data: { leg: 'thaw' } },        // early March: the thaw, the mud, Pitt's band
  { scene: 'Camp', data: { night: 'richardson' } },// Richardson's Point: rain for days
  { scene: 'Walk', data: { leg: 'rain' } },        // April: rain, a swollen creek, deeper mud
  { scene: 'Finale', data: {} },                   // Locust Creek, mid-April: a new song
];

/** Start the current step, or a burial first if someone has died and has not been laid to rest. */
export function startCurrent(scene: Phaser.Scene) {
  save();
  if (G.toBury.length) { scene.scene.start('Burial', { id: G.toBury[0] }); return; }
  const s = CHAPTER[Math.min(G.step, CHAPTER.length - 1)];
  scene.scene.start(s.scene, s.data);
}

/** Move to the next step of the chapter, with a fade. */
export function advance(scene: Phaser.Scene, fade: [number, number, number] = [16, 18, 22], ms = 1200) {
  G.step++;
  save();
  scene.cameras.main.fadeOut(ms, ...fade);
  scene.time.delayedCall(ms + 50, () => { audio.stopHymn(); startCurrent(scene); });
}
