// The walk: hold to move the family west. Each leg of the chapter is one Walk.
// On the river, stand still when the ice speaks. In the mud, heave together on the call.
import * as Phaser from 'phaser';
import { audio } from '../audio';
import { advance } from '../chapter';
import { LEGS, Leg, WalkApi, legEnd } from '../legs';
import { G, apply, checkDeaths, settings, write } from '../state';
import { card, clear, el, hud, hudTrail, narrate, toast, updateHud } from '../ui';
import { Caravan, SPEED, VW, parallax, weather } from './common';

interface Moment { at: number; done?: boolean; run: (w: WalkApi) => void }

const BEAT = 1.25;       // seconds between heave calls
const WINDOW = 0.28;     // seconds either side of the call that count as "together"

export class Walk extends Phaser.Scene {
  private leg!: Leg;
  private layers: ReturnType<typeof parallax> = [];
  private caravan!: Caravan;
  private temple?: Phaser.GameObjects.Image;
  private crack!: Phaser.GameObjects.Graphics;
  private sky?: Phaser.GameObjects.Particles.ParticleEmitter;
  private spray!: Phaser.GameObjects.Particles.ParticleEmitter;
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
  private squelchIn = 0;
  private ended = false;
  private hint!: HTMLElement;
  private moments: Moment[] = [];
  // the mud pull
  private pulling = false;
  private pullDepth = 0;
  private pullGot = 0;
  private pullNeed = 5;
  private pullBeats = 0;
  private pullNext = 0;
  private pullTapBeat = -1;
  private pullUi?: HTMLElement;

  constructor() { super('Walk'); }
  init(d: { leg: string }) { this.leg = LEGS[d.leg] ?? LEGS.ice; }

  create() {
    clear();
    this.time.timeScale = SPEED;
    const L = this.leg;
    Object.assign(this, { holding: false, paused: true, speed: 0, mult: 1, boostUntil: 0, progress: 0, groanUntil: 0, ended: false, wroteStill: false, wroteHit: false, pulling: false, temple: undefined, sky: undefined });
    G.date = L.date;
    G.flags.onIce = !!L.ice;
    this.layers = parallax(this, L.layers);
    if (L.temple) this.temple = this.add.image(L.temple[0], L.temple[1], 'temple').setOrigin(0.5, 1).setScale(L.temple[2]);
    this.layers.push(...parallax(this, L.front));
    this.crack = this.add.graphics().setDepth(5);
    this.caravan = new Caravan(this, 470);
    this.setWeather(L.weather[0], L.weather[1]);
    this.spray = this.add.particles(0, 0, 'mud', {
      speedX: { min: -160, max: -40 }, speedY: { min: -220, max: -90 }, gravityY: 600, lifespan: 900,
      scale: { min: 0.3, max: 0.8 }, alpha: { start: 1, end: 0.2 }, emitting: false,
    }).setDepth(12.5);
    this.cameras.main.fadeIn(900, 20, 24, 32);
    hud(L.place);
    audio.wind(L.wind);
    audio.rain(L.rain ?? 0);

    hudTrail(L.from, L.to);
    this.hint = el('div', 'holdhint', 'Hold anywhere, or hold Space, to walk. Let go to stand still.');
    document.getElementById('ui')!.append(this.hint);

    const down = () => { if (this.pulling) this.heave(); else this.holding = true; };
    const up = () => { this.holding = false; };
    const gameEl = document.getElementById('game')!;
    gameEl.style.touchAction = 'none';
    gameEl.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    const kd = (e: KeyboardEvent) => { if ((e.code === 'Space' || e.code === 'ArrowRight') && !e.repeat) { e.preventDefault(); down(); } };
    const ku = (e: KeyboardEvent) => { if (e.code === 'Space' || e.code === 'ArrowRight') up(); };
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
    this.events.once('shutdown', () => {
      window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku);
      gameEl.removeEventListener('pointerdown', down); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      audio.rain(0);
    });

    this.moments = L.moments.map(m => ({ ...m }));
    narrate(L.opening, 3600);
    this.time.delayedCall(2400, () => { this.paused = false; });
  }

  // ---------- The API that leg moments use ----------
  private api: WalkApi = {
    ask: (kicker, title, body, choices) => {
      this.paused = true;
      this.holding = false;
      card(title, body, choices, { kicker }).then(() => { updateHud(); this.paused = false; });
    },
    groan: () => this.groan(),
    pull: depth => this.startPull(depth),
    singAcross: () => {
      toast(apply({ morale: 10 }));
      write('The oxen would not go on, so we sang to them, all five of us, Ruth too in her way. They walked. I do not say it was a miracle. I do not say it was not.');
      const len = audio.hymn('camp');
      this.boostUntil = this.time.now + Math.max(12, len) * 1000;
    },
    setWeather: (kind, heavy = 1) => this.setWeather(kind, heavy),
    slow: m => { this.mult = m; },
  };

  private setWeather(kind: 'snow' | 'sleet' | 'rain' | 'none', heavy = 1) {
    if (this.sky) { const old = this.sky; old.stop(); this.time.delayedCall(3500, () => old.destroy()); }
    this.sky = kind === 'none' ? undefined : weather(this, kind, heavy);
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
    let x = VW * 0.74 + Math.random() * 120, y = 590;
    g.beginPath(); g.moveTo(x, y);
    while (y < 720) { x += (Math.random() - 0.3) * 40; y += 8 + Math.random() * 16; g.lineTo(x, y); }
    g.strokePath();
    g.x = 0;
  }

  // ---------- The mud pull: heave together on Thomas's call ----------
  private startPull(depth: number) {
    this.paused = true;
    this.holding = false;
    this.pulling = true;
    this.pullDepth = depth;
    this.pullGot = 0;
    this.pullNeed = Math.round(4 + depth * 3);
    this.pullBeats = 0;
    this.pullTapBeat = -1;
    this.pullNext = this.time.now + 3200;
    this.tweens.add({ targets: this.caravan, sink: 1, duration: 900, ease: 'Sine.easeOut' });
    audio.squelch();
    narrate(depth > 0.7 ? 'The wagon is in to the hubs. Everyone out and pushing.' : 'The wheels sink and stop. Stuck fast.', 2800);
    const ui = el('div', 'pull');
    ui.innerHTML = `<div class="ring"><b>Heave!</b></div><p>Tap when Thomas calls “Heave!”, all together.</p><div class="bar"><em></em></div><button class="btn" type="button">Heave</button>`;
    ui.querySelector('button')!.addEventListener('pointerdown', e => { e.stopPropagation(); this.heave(); });
    document.getElementById('ui')!.appendChild(ui);
    this.pullUi = ui;
  }

  private heave() {
    if (!this.pulling) return;
    const now = this.time.now;
    const prev = this.pullNext - BEAT * 1000;
    // which call is this tap answering, and how close to it?
    const toNext = (this.pullNext - now) / 1000, sincePrev = (now - prev) / 1000;
    const beat = this.pullBeats > 0 && sincePrev < toNext ? this.pullBeats : this.pullBeats + 1;
    if (beat === this.pullTapBeat) return; // one heave per call
    this.pullTapBeat = beat;
    const good = Math.min(toNext, this.pullBeats > 0 ? sincePrev : 99) < WINDOW;
    audio.heave(good);
    if (good) {
      this.pullGot++;
      this.caravan.lurch = 1;
      this.spray.explode(10, this.caravan.wheels[0].o.x, this.caravan.wheels[0].o.y + 30);
      this.pullUi?.classList.add('hit');
      setTimeout(() => this.pullUi?.classList.remove('hit'), 250);
    } else {
      this.pullUi?.classList.add('miss');
      setTimeout(() => this.pullUi?.classList.remove('miss'), 250);
    }
    const p = Math.min(1, this.pullGot / this.pullNeed);
    (this.pullUi?.querySelector('.bar em') as HTMLElement).style.width = `${p * 100}%`;
    this.caravan.sink = Math.max(0.15, 1 - p * 0.85);
    if (this.pullGot >= this.pullNeed) this.endPull(false);
  }

  private pullBeat() {
    this.pullBeats++;
    audio.tick(undefined, 0.09);
    const ring = this.pullUi?.querySelector('.ring');
    ring?.classList.remove('beat'); void (ring as HTMLElement | undefined)?.offsetWidth; ring?.classList.add('beat');
    if (this.pullBeats > this.pullNeed + 12) this.endPull(true);
  }

  private endPull(helped: boolean) {
    this.pulling = false;
    this.pullUi?.classList.add('out');
    const ui = this.pullUi; setTimeout(() => ui?.remove(), 600);
    this.tweens.add({ targets: this.caravan, sink: 0, duration: 700, ease: 'Sine.easeOut' });
    const extra = Math.max(0, this.pullBeats - this.pullNeed - 2);
    let msg: string;
    if (helped) {
      msg = apply({ morale: 4, wagon: -8, health: { thomas: -4 } });
      narrate('Brother Hale brings his yoke and doubles the team. Out she comes.', 3200);
      write('We could not get the wagon out alone. Brother Hale brought his oxen and doubled our team, and we owe the Hales again. I have stopped keeping count. So have they.');
    } else if (extra === 0) {
      msg = apply({ morale: 4, wagon: -2 });
      narrate('Together, on the call. The wheels come free with a sound like a cork.', 3000);
      write(this.pullDepth > 0.7 ? 'Mired to the hubs and out again in a dozen heaves, the children pushing with their whole weight. Samuel says he did it himself.' : 'The wagon sank at a low place and we heaved it out together on Thomas’s call. Mud to the knees, every one of us, and laughing.');
    } else {
      msg = apply({ wagon: -Math.min(14, 4 + extra * 2), health: { thomas: -Math.min(10, 2 + extra) } });
      narrate('The wagon comes free at last, and so does a spoke.', 3000);
      write('An hour in the mud getting the wagon out. Thomas wrenched his shoulder and a spoke went. We are out. That is the news.');
    }
    toast(msg);
    updateHud();
    this.time.delayedCall(1400, () => { this.paused = false; });
  }

  update(time: number, dms: number) {
    const dt = Math.min(0.05, dms / 1000) * SPEED;
    const L = this.leg;
    const boost = time < this.boostUntil ? 1.12 : 1;
    const inMud = !!L.mud?.some(([a, b]) => this.progress >= a && this.progress <= b);
    const target = !this.paused && this.holding ? this.mult * boost * (inMud ? 0.55 : 1) : 0;
    this.speed += (target - this.speed) * Math.min(1, dt * (target > this.speed ? 1.6 : 3.5));
    const px = this.speed * 120 * dt;
    for (const l of this.layers) l.t.tilePositionX += l.f * px;
    if (this.temple) this.temple.x -= 0.12 * px;
    this.crack.x -= px;
    this.caravan.update(dt, this.speed);

    if (this.pulling) {
      if (time >= this.pullNext) { this.pullNext += BEAT * 1000; this.pullBeat(); }
      return;
    }
    if (this.ended) return;

    if (this.holding && this.hint.isConnected) this.hint.classList.add('out');
    this.progress += (this.speed * dt) / L.secs;
    (document.getElementById('prog') as HTMLElement).style.width = `${Math.min(100, this.progress * 100)}%`;
    if (this.speed > 0.3 && (this.creakIn -= dt) < 0) { audio.creak(); this.creakIn = 1.8 + Math.random() * 2.5; }
    if (inMud && this.speed > 0.15 && (this.squelchIn -= dt) < 0) {
      audio.squelch(); this.squelchIn = 0.9 + Math.random() * 0.9;
      this.spray.explode(3, this.caravan.wheels[0].o.x, this.caravan.wheels[0].o.y + 40);
    }

    // The ice is speaking: walking through it costs you
    if (L.ice) {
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
    }

    for (const m of this.moments) if (!m.done && this.progress >= m.at) { m.done = true; m.run(this.api); break; }

    if (this.progress >= 1) {
      this.ended = true;
      this.holding = false;
      narrate(L.closing, 4000);
      this.time.delayedCall(3800, () => {
        toast(legEnd(L));
        G.flags.onIce = false;
        const died = checkDeaths();
        updateHud();
        this.time.delayedCall(died.length ? 600 : 1200, () => advance(this, [12, 16, 28], 1400));
      });
    }
  }
}
