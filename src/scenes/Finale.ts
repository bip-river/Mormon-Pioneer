// Locust Creek, Iowa, 15 April 1846. William Clayton hears his son was born in Nauvoo and writes
// new words to the tune "All Is Well." The family learns it. Hold to sing; let go to breathe.
import * as Phaser from 'phaser';
import { audio } from '../audio';
import { BREATH_BARS, VERSES } from '../hymn';
import { G, alive, apply, clearSave, reset, save, settings, write } from '../state';
import { card, clear, el, hud, journalPage, lyrics, narrate, toast, updateHud } from '../ui';
import { wait } from './Camp';
import { SPEED } from './common';

export class Finale extends Phaser.Scene {
  resumeWait?: () => void;
  private holding = false;
  private singing = false;
  private held = 0;
  private sung = 0;
  private breath = false;
  private crowd = 0;
  private t = 0;
  private flames: Phaser.GameObjects.Image[] = [];
  private sitters: { o: Phaser.GameObjects.Image; y: number; ph: number }[] = [];
  private far!: Phaser.GameObjects.Image;

  constructor() { super('Finale'); }

  create() {
    clear();
    this.time.timeScale = SPEED;
    Object.assign(this, { holding: false, singing: false, held: 0, sung: 0, crowd: 0, flames: [], sitters: [] });
    G.date = 'Wednesday, 15 April 1846';
    this.add.image(0, 0, 'campSpring').setOrigin(0, 0);
    // the whole creek warms as the other fires join in
    this.far = this.add.image(640, 470, 'fireGlow').setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setScale(3.2, 0.9);
    this.add.image(215, 600, 'wagonNight').setOrigin(0.5, 1).setScale(1.05);
    this.add.image(130, 602, 'wheelNight').setScale(1.05);
    this.add.image(520, 590, 'fireGlow').setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.55).setScale(1.6);
    const seat = (id: string, key: string, x: number, y: number, flip: boolean) => {
      if (!alive(id)) return;
      this.sitters.push({ o: this.add.image(x, y, key).setOrigin(0.5, 1).setFlipX(flip), y, ph: Math.random() * 6 });
    };
    seat('thomas', 'sitMan', 380, 640, false);
    seat('hannah', 'sitWoman', 440, 668, false);
    seat('samuel', 'sitBoy', 640, 650, true);
    seat('ellen', 'sitGirl', 692, 670, true);
    const logs = this.add.graphics();
    logs.fillStyle(0x2a1d15, 1); logs.fillRoundedRect(480, 622, 84, 12, 5);
    for (let i = 0; i < 3; i++) this.flames.push(this.add.image(508 + i * 14, 626, `flame${i % 2}`).setOrigin(0.5, 1).setBlendMode(Phaser.BlendModes.ADD));
    this.cameras.main.fadeIn(1800, 12, 16, 28);
    hud('Locust Creek, Iowa, night');
    audio.wind(0.15);
    audio.fire(true);

    const down = () => { if (this.singing) this.holding = true; };
    const up = () => { this.holding = false; };
    const gameEl = document.getElementById('game')!;
    gameEl.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    const kd = (e: KeyboardEvent) => { if (e.code === 'Space') { e.preventDefault(); down(); } };
    const ku = (e: KeyboardEvent) => { if (e.code === 'Space') up(); };
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
    this.events.once('shutdown', () => {
      gameEl.removeEventListener('pointerdown', down); window.removeEventListener('pointerup', up);
      window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku);
      audio.fire(false);
    });
    this.run();
  }

  private async run() {
    await wait(this, 1000);
    narrate('Locust Creek. The first clear night in weeks.', 4000);
    await wait(this, 4400);
    await card('A new song', 'Word goes from fire to fire. Brother William Clayton, who keeps the camp’s records and plays in the band, had a letter today: his wife, left behind in Nauvoo, has given birth to a healthy son. This morning he sat down and wrote new words to an old English tune, “All Is Well.” Someone has copied them out by firelight.',
      [{ label: 'Learn it with the family', hint: 'Hold to sing. Let go to breathe at the end of a line.', run: () => {} }], { kicker: 'Locust Creek, Iowa' });
    await wait(this, 800);

    const ly = lyrics();
    const hint = el('div', 'holdhint', 'Hold to sing. Let go to breathe.');
    document.getElementById('ui')!.appendChild(hint);
    const skip = el('button', 'skip', 'Continue');
    document.getElementById('ui')!.appendChild(skip);
    const lost = G.family.filter(p => !p.alive);
    const len = audio.hymn('sing', {
      verses: 2,
      onBar: (v, b) => {
        this.breath = BREATH_BARS.has(b);
        if (b % 2 === 0) ly.show(VERSES[v][b / 2], VERSES[v][b / 2 + 1] ?? (v === 0 ? VERSES[1][0] : ''));
        if (b === 4 && v === 0) hint.classList.add('out');
        if (v === 1) this.crowd = Math.min(1, (b + 1) / 8);
        if (v === 1 && b === 0 && lost.length) narrate(`(${lost.map(p => p.name).join(' and ')})`, 3000);
      },
    });
    this.singing = true;
    await new Promise<void>(res => {
      const end = () => { this.resumeWait = undefined; res(); };
      this.resumeWait = end;
      this.time.delayedCall(len * 1000 + 800, end);
      skip.addEventListener('click', () => { audio.stopHymn(); end(); });
    });
    this.singing = false;
    this.holding = false;
    ly.remove(); skip.remove(); hint.remove();
    audio.stopHymn();

    const frac = this.sung ? this.held / this.sung : 0;
    toast(apply({ morale: Math.round(6 + 12 * frac) }));
    updateHud();
    write(lost.length
      ? `Brother Clayton’s new hymn went round the camp tonight. When we came to “And should we die before our journey’s through,” I could not sing it. Thomas sang it for both of us, and Ellen held my hand. ${lost.map(p => p.name).join(' and ')} would have learned it by morning. I will learn it for ${lost.length > 1 ? 'them' : lost[0].id === 'samuel' ? 'him' : 'her'}.`
      : frac > 0.5
        ? 'Brother Clayton has written a new hymn to the old tune “All Is Well,” for joy at his son. We sang it until the fires burned down, the whole creek singing. Samuel knows every word already. So, I find, do I.'
        : 'Brother Clayton wrote a new hymn today, for joy at his son born in Nauvoo. I mostly listened. It is a good thing to hear a whole camp sing “all is well” in the mud and very nearly mean it.');
    narrate('All is well.', 3600);
    await wait(this, 4200);
    this.cameras.main.fadeOut(1800, 18, 16, 14);
    await wait(this, 1850);
    save();
    this.end();
  }

  private end() {
    const lost = G.family.filter(p => !p.alive);
    journalPage('Hannah Pryor’s journal · Chapter One', lost.length
      ? `From Nauvoo to Locust Creek: the ice, the mud, the rain, and ${lost.map(p => p.name).join(' and ')}, left beside the trail. A thousand miles still to go.`
      : 'From Nauvoo to Locust Creek: the ice, the mud and the rain, and all of us still together. A thousand miles still to go.', [
      { label: 'Play Chapter One again', run: () => { clearSave(); reset(); clear(); this.scene.start('Title'); } },
      { label: 'Back to the title', run: () => { clear(); this.scene.start('Title'); } },
    ], 'Chapter Two (Garden Grove, Mount Pisgah, and the Missouri) is not built yet. The Pryor family is fictional. William Clayton, Pitt’s Brass Band, and the dates and places of the 1846 Iowa crossing are from the record. Clayton’s words (1846) and the tune “All Is Well” (1840s) are in the public domain.');
  }

  update(_t: number, dms: number) {
    const dt = dms / 1000;
    this.t += dt;
    const m = settings.reducedMotion ? 0.3 : 1;
    this.flames.forEach((f, i) => { f.scaleY = 1 + Math.sin(this.t * (9 + i * 2.3) + i) * 0.12 * m; });
    if (this.singing) {
      const on = this.holding && !this.breath;
      audio.singLevel(on ? 1 : 0);
      audio.crowdLevel(this.crowd);
      if (!this.breath) { this.sung += dt; if (this.holding) this.held += dt; }
      document.querySelector('.lyrics')?.classList.toggle('on', on);
      this.far.alpha += ((0.15 + this.crowd * 0.45) - this.far.alpha) * dt;
    }
    const sway = this.singing && this.holding ? 1 : 0.2;
    for (const s of this.sitters) s.o.y = s.y - Math.abs(Math.sin(this.t * 1.1 + s.ph)) * 3 * sway * m;
  }
}
