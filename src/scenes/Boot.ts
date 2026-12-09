import * as Phaser from 'phaser';
import * as art from '../art';

/** Paints every texture once, in small steps so the page stays responsive. */
export class Boot extends Phaser.Scene {
  constructor() { super('Boot'); }
  async create() {
    const bar = document.getElementById('loading');
    const jobs: [string, () => HTMLCanvasElement][] = [
      ['sky', () => art.skyDay()],
      ['far', () => art.farBluffs()],
      ['mid', () => art.midTrees()],
      ['road', () => art.nearRoad()],
      ['ice', () => art.nearIce()],
      ['temple', () => art.templeOnBluff()],
      ['wagon', () => art.wagon()],
      ['wagonNight', () => art.wagon(true)],
      ['wheelBig', () => art.wheel(96)],
      ['wheelSmall', () => art.wheel(78)],
      ['wheelNight', () => art.wheel(96, true)],
      ['ox0', () => art.ox(9, 0)],
      ['ox1', () => art.ox(19, 0.4)],
      ['man', () => art.figure('man', 10)],
      ['woman', () => art.figure('woman', 11)],
      ['girl', () => art.figure('girl', 12)],
      ['boy', () => art.figure('boy', 13)],
      ['camp', () => art.campNight()],
      ['sitMan', () => art.seated('man', 21)],
      ['sitWoman', () => art.seated('woman', 22)],
      ['sitGirl', () => art.seated('girl', 23)],
      ['sitBoy', () => art.seated('boy', 24)],
      ['flame0', () => art.flame(31)],
      ['flame1', () => art.flame(32)],
      ['fireGlow', () => art.fireGlow()],
      ['flake', () => art.snowflake()],
    ];
    for (let i = 0; i < jobs.length; i++) {
      const [key, fn] = jobs[i];
      this.textures.addCanvas(key, fn());
      if (bar) bar.style.setProperty('--p', `${Math.round(((i + 1) / jobs.length) * 100)}%`);
      await new Promise(r => setTimeout(r, 0));
    }
    document.getElementById('loading')?.remove();
    this.scene.start('Title');
  }
}
