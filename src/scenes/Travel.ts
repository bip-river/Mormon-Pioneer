// Loop A, by day: travel with a chosen pace, one event on the road, race the daylight.
import * as Phaser from 'phaser';
import { audio } from '../audio';
import { G, apply } from '../state';
import { EVENTS } from '../story';
import { card, clear, el, hud, narrate, toast, updateHud } from '../ui';
import { Caravan, parallax, skyTint, snow } from './common';

const DAY_LEN = 50; // seconds of daylight
const SPEED = { steady: 1, push: 1.45, rest: 0 } as const;
type Pace = keyof typeof SPEED;

export class Travel extends Phaser.Scene {
  private layers: ReturnType<typeof parallax> = [];
  private caravan!: Caravan;
  private temple?: Phaser.GameObjects.Image;
  private tint!: Phaser.GameObjects.Rectangle;
  private pace: Pace = 'steady';
  private speed = 0;
  private progress = 0;
  private dayT = 0;
  private paused = true;
  private eventAt = 0.45;
  private eventDone = false;
  private restLeft = 0;
  private creakIn = 2;
  private pushCost = 0;
  private ended = false;
  private paceBar!: HTMLElement;

  constructor() { super('Travel'); }

  init(data: { day: number }) {
    G.day = data.day ?? 1;
    Object.assign(this, { pace: 'steady', speed: 0, progress: 0, dayT: 0, paused: true, eventDone: false, restLeft: 0, ended: false, pushCost: 0 });
    this.eventAt = G.day === 1 ? 0.4 : 0.5;
  }

  create() {
    clear();
    const onIce = G.day === 2;
    this.layers = parallax(this, [['sky', 0.03], ['far', 0.12]]);
    if (G.day === 1) this.temple = this.add.image(330, 560, 'temple').setOrigin(0.5, 1);
    this.layers.push(...parallax(this, [['mid', 0.35], [onIce ? 'ice' : 'road', 1]]));
    this.caravan = new Caravan(this, 470);
    snow(this, G.day === 2 ? 1.4 : 0.8);
    this.tint = skyTint(this);
    this.cameras.main.fadeIn(900, 20, 24, 32);
    hud(G.day === 1 ? 'Nauvoo to the river' : 'Across the Mississippi to Sugar Creek');
    audio.wind(onIce ? 0.9 : 0.6);

    // Trail strip and pace controls
    const trail = el('div', 'trail', `<i><em id="prog"></em></i><span>${G.day === 1 ? 'Nauvoo' : 'Illinois shore'}</span><span>${G.day === 1 ? 'River landing' : 'Sugar Creek'}</span>`);
    this.paceBar = el('div', 'pace');
    this.paceBar.innerHTML = (['steady', 'push', 'rest'] as Pace[]).map(p =>
      `<button data-p="${p}" aria-pressed="${p === 'steady'}">${{ steady: 'Steady pace', push: 'Push the oxen', rest: 'Rest a while' }[p]}<small>${{ steady: 'Arrive by dusk', push: 'Faster; wears on everyone', rest: 'Recover; costs daylight' }[p]}</small></button>`).join('');
    this.paceBar.addEventListener('click', e => {
      const b = (e.target as HTMLElement).closest('button'); if (!b) return;
      this.setPace(b.dataset.p as Pace);
    });
    document.getElementById('ui')!.append(trail, this.paceBar);

    const intro = G.day === 1
      ? 'Tuesday, 24 February 1846. The wagon is loaded. The ice on the river is said to be thick enough at last.'
      : 'Wednesday, 25 February. A mile of ice between Illinois and Iowa, and the whole company on it.';
    narrate(intro, 4800);
    this.time.delayedCall(2600, () => { this.paused = false; });
  }

  private setPace(p: Pace) {
    this.pace = p;
    this.paceBar.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.p === p)));
    if (p === 'rest') { this.restLeft = 4; toast('The family rests. The light moves on without you.'); }
  }

  update(_t: number, dms: number) {
    const dt = Math.min(0.05, dms / 1000);
    const target = this.paused ? 0 : SPEED[this.pace];
    this.speed += (target - this.speed) * Math.min(1, dt * 2.2);
    for (const l of this.layers) l.t.tilePositionX += l.f * this.speed * 120 * dt;
    if (this.temple) this.temple.x -= 0.12 * this.speed * 120 * dt;
    this.caravan.update(dt, this.speed);
    if (this.paused || this.ended) return;

    this.dayT += dt / DAY_LEN;
    this.progress += (this.speed * dt) / (DAY_LEN * 0.88);
    (document.getElementById('prog') as HTMLElement).style.width = `${Math.min(100, this.progress * 100)}%`;
    // Daylight: clear midday, then dusk gathers
    this.tint.fillColor = 0x3a2b4a;
    this.tint.fillAlpha = Math.max(0, (this.dayT - 0.6) / 0.4) * 0.5;

    if (this.speed > 0.3 && (this.creakIn -= dt) < 0) { audio.creak(); this.creakIn = 1.6 + Math.random() * 2.5; }

    if (this.pace === 'push') {
      this.pushCost += dt;
      if (this.pushCost > 6) { this.pushCost = 0; toast(apply({ wagon: -3, morale: -2, health: { samuel: -3 } }), 2000); updateHud(); }
    }
    if (this.pace === 'rest') {
      this.restLeft -= dt;
      if (this.restLeft <= 0) { toast(apply({ morale: 4, ice: -4, health: { all: 3 } })); updateHud(); this.setPace('steady'); }
    }

    if (!this.eventDone && this.progress >= this.eventAt) {
      this.eventDone = true;
      this.paused = true;
      const ev = G.day === 1 ? EVENTS.chair : EVENTS.ice;
      if (G.day === 2) audio.groan();
      card(ev.title, ev.body, ev.choices(), { kicker: ev.kicker }).then(() => { updateHud(); this.paused = false; });
    }

    if (this.progress >= 1) this.arrive(false);
    else if (this.dayT >= 1) this.arrive(true);
  }

  private arrive(short: boolean) {
    this.ended = true;
    this.paused = true;
    if (short) {
      toast(apply({ ice: -12, morale: -4 }));
      narrate('Dusk catches you short of camp. You stop where you are. The thaw comes a day closer.', 4000);
    } else {
      narrate(G.day === 1 ? 'The river landing. Hundreds of wagons wait along the bank.' : 'The Iowa shore, and nine miles on, the camp at Sugar Creek.', 4000);
    }
    updateHud();
    this.time.delayedCall(3600, () => {
      this.cameras.main.fadeOut(1200, 12, 16, 28);
      this.time.delayedCall(1250, () => this.scene.start('Camp', { night: G.day }));
    });
  }
}
