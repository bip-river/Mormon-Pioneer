import * as Phaser from 'phaser';
import { audio } from '../audio';
import { startCurrent } from '../chapter';
import { clearSave, hasSave, load, reset, settings } from '../state';
import { clear, el } from '../ui';
import { Caravan, parallax, snow } from './common';

export class Title extends Phaser.Scene {
  private layers: ReturnType<typeof parallax> = [];
  constructor() { super('Title'); }

  create() {
    clear();
    audio.stopHymn();
    audio.fire(false);
    this.layers = parallax(this, [['sky', 0.03], ['far', 0.12]]);
    this.add.image(330, 560, 'temple').setOrigin(0.5, 1);
    this.layers.push(...parallax(this, [['mid', 0.35], ['ice', 1]]));
    new Caravan(this, 760);
    snow(this, 0.8);
    this.cameras.main.fadeIn(900, 20, 24, 32);

    const panel = el('div', 'title');
    const saved = hasSave();
    panel.innerHTML = `
      <div class="kicker">Chapter One · working title</div>
      <h1>Across the Ice</h1>
      <p>Nauvoo, February 1846. The Mississippi has frozen hard enough to carry a wagon. The Pryors mean to cross before it thaws, and walk on into Iowa’s spring mud.</p>
      <p class="sub">Hold to walk. Stand still when the ice speaks. About 20 to 30 minutes. Progress saves on this device.</p>
      <div class="loops">
        <button class="loop new" id="drive"><b>The ice crossing <em>new test</em></b><span>Drive the team across the frozen Mississippi, seen from above. About 10 minutes.</span></button>
        ${saved ? `<button class="loop" id="cont"><b>Continue</b><span>Pick up where you left off.</span></button>` : ''}
        <button class="loop" id="begin"><b>${saved ? 'Begin again' : 'Begin'}</b><span>${saved ? 'Start Chapter One over from Nauvoo. Your saved journey will be replaced.' : 'Nauvoo to Locust Creek, February to April 1846.'}</span></button>
      </div>
      <div class="toggles">
        <button class="tog" id="snd" aria-pressed="${settings.sound}">Sound ${settings.sound ? 'on' : 'off'}</button>
        <button class="tog" id="cap" aria-pressed="${settings.captions}">Captions ${settings.captions ? 'on' : 'off'}</button>
        <span class="hp">Headphones recommended</span>
      </div>`;
    document.getElementById('ui')!.appendChild(panel);

    const go = (fresh: boolean) => {
      audio.unlock();
      audio.setMuted(!settings.sound);
      audio.loadSamples();
      if (fresh || !load()) { clearSave(); reset(); }
      panel.remove();
      this.cameras.main.fadeOut(700, 20, 24, 32);
      this.time.delayedCall(720, () => startCurrent(this));
    };
    panel.querySelector('#drive')!.addEventListener('click', () => {
      audio.unlock(); audio.setMuted(!settings.sound); audio.loadSamples();
      reset(); panel.remove();
      this.cameras.main.fadeOut(700, 230, 234, 238);
      this.time.delayedCall(720, () => this.scene.start('Drive'));
    });
    panel.querySelector('#begin')!.addEventListener('click', () => go(true));
    panel.querySelector('#cont')?.addEventListener('click', () => go(false));
    const snd = panel.querySelector<HTMLButtonElement>('#snd')!;
    snd.addEventListener('click', () => {
      settings.sound = !settings.sound; snd.textContent = `Sound ${settings.sound ? 'on' : 'off'}`; snd.setAttribute('aria-pressed', String(settings.sound));
      audio.unlock(); audio.setMuted(!settings.sound);
    });
    const cap = panel.querySelector<HTMLButtonElement>('#cap')!;
    cap.addEventListener('click', () => {
      settings.captions = !settings.captions; cap.textContent = `Captions ${settings.captions ? 'on' : 'off'}`; cap.setAttribute('aria-pressed', String(settings.captions));
    });
  }

  update(_t: number, dms: number) {
    // A slow drift so the title painting breathes.
    for (const l of this.layers) l.t.tilePositionX += l.f * 6 * (dms / 1000);
  }
}
