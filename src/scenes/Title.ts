import * as Phaser from 'phaser';
import { audio } from '../audio';
import { reset, settings } from '../state';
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
    panel.innerHTML = `
      <div class="kicker">Look-and-loop test · working title</div>
      <h1>Across the Ice</h1>
      <p>Nauvoo, February 1846. The Mississippi has frozen hard enough to carry a wagon. The Pryors mean to cross before it thaws.</p>
      <p class="sub">Two ways to play the same stretch of trail. Try both, about five minutes each, then tell me which felt right.</p>
      <div class="loops">
        <button class="loop" id="loopA"><b>A · Day and camp</b><span>Travel by day, choose your pace, face what the road brings. At night, choose two things to do by the fire.</span></button>
        <button class="loop" id="loopB"><b>B · Walk the ice</b><span>Hold to walk the family across the river. Stand still when the ice speaks. Moments to act along the way.</span></button>
      </div>
      <div class="toggles">
        <button class="tog" id="snd" aria-pressed="${settings.sound}">Sound ${settings.sound ? 'on' : 'off'}</button>
        <button class="tog" id="cap" aria-pressed="${settings.captions}">Captions ${settings.captions ? 'on' : 'off'}</button>
        <span class="hp">Headphones recommended</span>
      </div>`;
    document.getElementById('ui')!.appendChild(panel);

    const go = (loop: 'A' | 'B') => {
      audio.unlock();
      audio.setMuted(!settings.sound);
      reset(loop);
      panel.remove();
      this.cameras.main.fadeOut(700, 20, 24, 32);
      this.time.delayedCall(720, () => this.scene.start(loop === 'A' ? 'Travel' : 'Walk', { day: loop === 'A' ? 1 : 2 }));
    };
    panel.querySelector('#loopA')!.addEventListener('click', () => go('A'));
    panel.querySelector('#loopB')!.addEventListener('click', () => go('B'));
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
