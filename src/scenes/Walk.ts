// Loop B: one continuous crossing. Hold to walk; stand still when the ice speaks.
import * as Phaser from 'phaser';
import { audio } from '../audio';
import { G, apply, settings, write } from '../state';
import { card, clear, el, hud, narrate, toast, updateHud } from '../ui';
import { Caravan, VW, parallax, snow } from './common';

const CROSSING = 95; // seconds of walking at full pace

interface Moment { at: number; done?: boolean; run: () => void }

export class Walk extends Phaser.Scene {
  private layers: ReturnType<typeof parallax> = [];
  private caravan!: Caravan;
  private temple!: Phaser.GameObjects.Image;
  private crack!: Phaser.GameObjects.Graphics;
  private holding = false;
  private paused = true;
  private speed = 0;
  private mult = 1;
  private boostUntil = 0;
  private progress = 0;
  private groanUntil = 0;
  private groanStart = 0;
  private groanHit = false;
  private wroteStill = false;
  private wroteHit = false;
  private creakIn = 2;
  private ended = false;
  private hint!: HTMLElement;
  private moments: Moment[] = [];

  constructor() { super('Walk'); }

  create() {
    clear();
    Object.assign(this, { holding: false, paused: true, speed: 0, mult: 1, boostUntil: 0, progress: 0, groanUntil: 0, ended: false, wroteStill: false, wroteHit: false });
    G.day = 2;
    this.layers = parallax(this, [['sky', 0.03], ['far', 0.12]]);
    this.temple = this.add.image(330, 560, 'temple').setOrigin(0.5, 1);
    this.layers.push(...parallax(this, [['mid', 0.35], ['ice', 1]]));
    this.crack = this.add.graphics().setDepth(5);
    this.caravan = new Caravan(this, 470);
    snow(this, 1.3);
    this.cameras.main.fadeIn(900, 20, 24, 32);
    hud('Crossing the Mississippi on the ice');
    audio.wind(0.9);

    const trail = el('div', 'trail', `<i><em id="prog"></em></i><span>Nauvoo</span><span>Iowa shore</span>`);
    this.hint = el('div', 'holdhint', 'Hold anywhere, or hold Space, to walk. Let go to stand still.');
    document.getElementById('ui')!.append(trail, this.hint);

    const down = () => { this.holding = true; };
    const up = () => { this.holding = false; };
    const gameEl = document.getElementById('game')!;
    gameEl.style.touchAction = 'none';
    gameEl.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    const kd = (e: KeyboardEvent) => { if (e.code === 'Space' || e.code === 'ArrowRight') { e.preventDefault(); down(); } };
    const ku = (e: KeyboardEvent) => { if (e.code === 'Space' || e.code === 'ArrowRight') up(); };
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
    this.events.once('shutdown', () => {
      window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku);
      gameEl.removeEventListener('pointerdown', down); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
    });

    this.moments = [
      { at: 0.05, run: () => narrate('Behind you, the temple on the bluff. Ahead, a mile of ice.', 4200) },
      { at: 0.13, run: () => this.ask('Nauvoo', 'Look back', 'The temple catches the morning light. You helped plaster its walls. You will likely never see it again.', [
        { label: 'Stop and look a while', run: () => { toast(apply({ morale: 4 })); write('I stopped and looked back at the temple until Ellen pulled my sleeve. Then I turned around and did not look again.'); } },
        { label: 'Keep your eyes west', run: () => write('I did not look back. Thomas did, I think, when he thought I could not see.') },
      ]) },
      { at: 0.3, run: () => this.groan() },
      { at: 0.42, run: () => this.ask('Mid-river', 'Samuel slips', 'Samuel goes down hard on the ice and comes up crying, his mittens soaked through.', [
        { label: 'Thomas carries him', hint: 'Slower, but Samuel stays dry', run: () => { this.mult = 0.85; toast(apply({ health: { samuel: 4, thomas: -5 } })); write('Thomas carried Samuel on his shoulders the rest of the way. Samuel says he could see Iowa first.'); } },
        { label: 'Help him up and keep on', hint: 'Keep the pace', run: () => { toast(apply({ health: { samuel: -8 } })); write('Samuel fell and we kept on. His hands were white by the shore. I rubbed them until he cried again, which I am told is the good kind of crying.'); } },
      ]) },
      { at: 0.55, run: () => this.groan() },
      { at: 0.66, run: () => this.ask('Near the Iowa side', 'The oxen balk', 'A dark patch of ice ahead, and the oxen will not go on. Their breath smokes. The whole family stands waiting.', [
        { label: 'Sing to them', hint: 'Slow and steady, the way they know', run: () => this.singAcross() },
        { label: 'Goad them on', hint: 'Fast, and rough on the wagon', run: () => { toast(apply({ wagon: -6, morale: -4 })); write('The oxen balked at a dark patch and Thomas had to goad them hard. I hate that sound more than the ice.'); } },
      ]) },
      { at: 0.82, run: () => this.groan() },
    ];
    narrate('Wednesday, 25 February 1846. The river has held for three days.', 3600);
    this.time.delayedCall(2400, () => { this.paused = false; });
  }

  private ask(kicker: string, title: string, body: string, choices: { label: string; hint?: string; run: () => void }[]) {
    this.paused = true;
    this.holding = false;
    card(title, body, choices, { kicker }).then(() => { updateHud(); this.paused = false; });
  }

  private singAcross() {
    toast(apply({ morale: 10 }));
    write('The oxen would not go on, so we sang to them, all five of us, Ruth too in her way. They walked. I do not say it was a miracle. I do not say it was not.');
    const len = audio.hymn('camp');
    this.boostUntil = this.time.now + Math.max(12, len) * 1000;
  }

  private groan() {
    this.groanStart = this.time.now;
    this.groanUntil = this.time.now + 2800;
    this.groanHit = false;
    audio.groan();
    narrate('The ice speaks. Stand still.', 2200);
    if (!settings.reducedMotion) this.cameras.main.shake(900, 0.004);
    // A crack races across the ice ahead
    const g = this.crack; g.clear(); g.lineStyle(2.5, 0x3e5666, 0.85);
    let x = VW * 0.62 + Math.random() * 120, y = 590;
    g.beginPath(); g.moveTo(x, y);
    while (y < 720) { x += (Math.random() - 0.3) * 40; y += 8 + Math.random() * 16; g.lineTo(x, y); }
    g.strokePath();
    g.x = 0;
  }

  update(time: number, dms: number) {
    const dt = Math.min(0.05, dms / 1000);
    const boost = time < this.boostUntil ? 1.12 : 1;
    const target = !this.paused && this.holding ? this.mult * boost : 0;
    this.speed += (target - this.speed) * Math.min(1, dt * (target > this.speed ? 1.6 : 3.5));
    const px = this.speed * 120 * dt;
    for (const l of this.layers) l.t.tilePositionX += l.f * px;
    this.temple.x -= 0.12 * px;
    this.crack.x -= px;
    this.caravan.update(dt, this.speed);
    if (this.ended) return;

    if (this.holding && this.hint.isConnected) this.hint.classList.add('out');
    this.progress += (this.speed * dt) / CROSSING;
    (document.getElementById('prog') as HTMLElement).style.width = `${Math.min(100, this.progress * 100)}%`;
    if (this.speed > 0.3 && (this.creakIn -= dt) < 0) { audio.creak(); this.creakIn = 1.8 + Math.random() * 2.5; }

    // The ice is speaking: walking through it costs you
    if (time < this.groanUntil) {
      if (!this.groanHit && time - this.groanStart > 700 && this.speed > 0.3) {
        this.groanHit = true;
        toast(apply({ wagon: -14, morale: -8 }));
        narrate('A wheel breaks through the crust. Thomas hauls it free.', 3000);
        if (!this.wroteHit) { this.wroteHit = true; write('We did not stop when the ice spoke, and a wheel went through. Thomas and the oxen pulled it out together. I have never prayed so fast.'); }
        updateHud();
      }
    } else if (this.groanUntil && !this.groanHit) {
      this.groanUntil = 0;
      toast('The ice holds.', 1800);
      if (!this.wroteStill) { this.wroteStill = true; write('Thomas taught the children to stand still when the ice speaks. Samuel thinks it is a game. Let him.'); toast(apply({ morale: 2 }), 1800); }
    }

    for (const m of this.moments) if (!m.done && this.progress >= m.at) { m.done = true; m.run(); break; }

    if (this.progress >= 1) {
      this.ended = true;
      this.holding = false;
      narrate('The Iowa shore. Sugar Creek is nine miles on. You will make camp in the snow.', 4000);
      this.time.delayedCall(3800, () => {
        this.cameras.main.fadeOut(1400, 12, 16, 28);
        this.time.delayedCall(1450, () => { audio.stopHymn(); this.scene.start('Camp', { night: 2 }); });
      });
    }
  }
}
