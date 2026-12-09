import * as Phaser from 'phaser';
import * as art from '../art';
import { boot, step } from '../diag';
import { canvas } from '../paint';
import * as top from '../artTop';

/** Paints every texture once, in small steps so the page stays responsive. */
export class Boot extends Phaser.Scene {
  constructor() { super('Boot'); }
  async create() {
    step('preparing to paint');
    const bar = document.getElementById('loading');
    const jobs: [string, () => HTMLCanvasElement][] = [
      ['sky', () => art.skyDay()],
      ['far', () => art.farBluffs()],
      ['mid', () => art.midTrees()],
      ['road', () => art.nearRoad()],
      ['ice', () => art.nearIce()],
      ['houses', () => art.nauvooHouses()],
      ['temple', () => art.templeOnBluff()],
      ['wagon', () => art.wagon()],
      ['wagonNight', () => art.wagon(true)],
      ['wheelBig', () => art.wheel(96)],
      ['wheelSmall', () => art.wheel(78)],
      ['wheelNight', () => art.wheel(96, true)],
      ['ox0', () => art.ox(9, 0)],
      ['ox1', () => art.ox(19, 0.4)],
      ['oxLeg', () => art.oxLeg()],
      ['man', () => art.figure('man', 10)],
      ['woman', () => art.figure('woman', 11)],
      ['womanAlone', () => art.figure('woman', 11, false, false, false)],
      ['girl', () => art.figure('girl', 12)],
      ['boy', () => art.figure('boy', 13)],
      ['leg_man', () => art.leg('man')],
      ['leg_woman', () => art.leg('woman')],
      ['leg_girl', () => art.leg('girl')],
      ['leg_boy', () => art.leg('boy')],
      ['camp', () => art.campNight()],
      ['sitMan', () => art.seated('man', 21)],
      ['sitWoman', () => art.seated('woman', 22)],
      ['sitGirl', () => art.seated('girl', 23)],
      ['sitBoy', () => art.seated('boy', 24)],
      ['flame0', () => art.flame(31)],
      ['flame1', () => art.flame(32)],
      ['fireGlow', () => art.fireGlow()],
      ['flake', () => art.snowflake()],
      ['drop', () => art.raindrop()],
      ['mud', () => art.mudClod()],
      ['grave', () => art.grave()],
      // Later in the chapter: the March thaw and the April rain
      ['skyThaw', () => art.skyDay(1, 'thaw')],
      ['farThaw', () => art.farBluffs(2, 'thaw')],
      ['midThaw', () => art.midTrees(3, 'thaw')],
      ['roadThaw', () => art.nearRoad(4, 'thaw')],
      ['skyRain', () => art.skyDay(1, 'rain')],
      ['farSpring', () => art.farBluffs(12, 'spring')],
      ['midSpring', () => art.midTrees(13, 'spring')],
      ['roadSpring', () => art.nearRoad(14, 'spring')],
      ['campRain', () => art.campNight(15, 'rain')],
      ['campSpring', () => art.campNight(16, 'spring')],
    ];
    // the ice crossing, seen from above
    for (let i = 0; i * top.CHUNK < top.WORLD_W; i++) jobs.push([`ground${i}`, () => top.groundChunk(i)]);
    jobs.push(['treeTop', () => top.treeTop(5)], ['wagonTop', () => top.wagonTop(0)], ['wagonTopB', () => top.wagonTop(1)],
      ['team0', () => top.teamTop(0)], ['team1', () => top.teamTop(1)], ['teamB0', () => top.teamTop(0, 1)],
      ['sledgeTop', () => top.sledgeTop()], ['hatTop', () => top.hatTop()], ['stakeTop', () => top.stakeTop()],
      ['templeSmall', () => top.templeSmall()], ['ring', () => top.ring()]);
    const people: [string, top.TopKind, { baby?: boolean; wet?: boolean }][] = [
      ['p_man', 'man', {}], ['p_manWet', 'man', { wet: true }], ['p_hannah', 'woman', { baby: true }], ['p_hannahWet', 'woman', { baby: true, wet: true }],
      ['p_girl', 'girl', {}], ['p_boy', 'boy', {}], ['p_boyWet', 'boy', { wet: true }], ['p_stranger', 'stranger', {}], ['p_strangerW', 'strangerW', {}]];
    for (const [k, kind, o] of people) for (const f of [0, 1]) jobs.push([`${k}${f}`, () => top.personTop(kind, f, o)]);

    for (let i = 0; i < jobs.length; i++) {
      const [key, fn] = jobs[i];
      step(`painting ${key} (${i + 1} of ${jobs.length})`);
      let c: HTMLCanvasElement;
      try { c = fn(); } catch (e) {
        console.error(`Painting ${key} failed`, e);
        [c] = canvas(8, 8); // keep going with a blank texture rather than freezing
      }
      step(`uploading ${key} (${i + 1} of ${jobs.length})`);
      this.textures.addCanvas(key, c);
      if (bar) bar.style.setProperty('--p', `${Math.round(((i + 1) / jobs.length) * 100)}%`);
      await new Promise(r => setTimeout(r, 0));
    }
    boot.done = true;
    (window as any).__gameStarted = 'done';
    document.getElementById('loading')?.remove();
    this.scene.start('Title');
  }
}
