// TEST: the ice crossing, seen from above. Drive the team as Thomas did (gee, haw, giddap, whoa),
// step down as Hannah to act, and live with what the ice does to the people you bring across.
import * as Phaser from 'phaser';
import { audio } from '../audio';
import { BANK_E, BANK_W, PATCHES, SPOTS, WORLD_H, WORLD_W, iceAt, trailY } from '../crossing';
import { CHUNK } from '../artTop';
import { G, apply, condition, person, settings, write } from '../state';
import { clear, el, journalPage } from '../ui';
import { SPEED } from './common';

type Mode = 'drive' | 'foot';
interface Follower { id: string; o: Phaser.GameObjects.Image; key: string; x: number; y: number; ph: number; wet?: boolean; free?: boolean }

const GEARS = [0, 40, 64];

export class Drive extends Phaser.Scene {
  // the team (front) and the wagon that trails it
  private px = 300; private py = 0; private th = 0; private v = 0; private gear = 0;
  private wx = 0; private wy = 0; private wth = 0;
  private turn = 0; private turnKeys = { l: false, r: false };
  private team!: Phaser.GameObjects.Image; private wagon!: Phaser.GameObjects.Image;
  private fam: Record<string, Follower> = {};
  private company: { team: Phaser.GameObjects.Image; wagon: Phaser.GameObjects.Image; x: number; y: number; v: number; off: number; target?: { x: number; y: number }; follow?: boolean }[] = [];
  private mode: Mode = 'drive';
  private paused = false;
  private t = 0; private frameT = 0; private frame = 0;
  private thin = 0; private crackleIn = 0; private creakIn = 2; private stepIn = 0; private mooIn = 8;
  private safe: { x: number; y: number; th: number }[] = [];
  private cracks!: Phaser.GameObjects.Graphics;
  private focus!: Phaser.GameObjects.Zone;
  private ui!: HTMLElement;
  private sayBox?: HTMLElement;
  private sayDone?: () => void;
  private flags: Record<string, boolean | number> = {};
  private groanUntil = 0; private groanAt = 0; private groanFirst = true;
  private balk = false; private singUntil = 0;
  private footTarget?: { x: number; y: number };
  private hat?: Phaser.GameObjects.Image;
  private hales?: { sledge: Phaser.GameObjects.Image; people: Phaser.GameObjects.Image[]; ring: Phaser.GameObjects.Image };
  private heave?: { got: number; need: number; next: number; beats: number; tapped: number; ui: HTMLElement };
  private ended = false;

  constructor() { super('Drive'); }

  create() {
    clear();
    this.time.timeScale = SPEED;
    Object.assign(this, { px: 380, th: 0, v: 0, gear: 0, mode: 'drive', paused: false, thin: 0, flags: {}, balk: false, singUntil: 0, groanUntil: 0, groanFirst: true, ended: false, company: [], fam: {}, safe: [], heave: undefined, footTarget: undefined });
    this.py = trailY(this.px) - 10;
    G.date = 'Wednesday, 25 February 1846';
    this.cameras.main.setBounds(0, 0, WORLD_W, WORLD_H);
    this.cameras.main.setZoom(0.92);
    for (let i = 0; i * CHUNK < WORLD_W; i++) this.add.image(i * CHUNK, 0, `ground${i}`).setOrigin(0, 0).setScale(2).setDepth(0);
    this.cracks = this.add.graphics().setDepth(1);
    this.decorate();

    // the Pryors' team and wagon
    this.wx = this.px - 185; this.wy = this.py; this.wth = 0;
    this.wagon = this.add.image(this.wx, this.wy, 'wagonTop').setDepth(10);
    this.team = this.add.image(this.px, this.py, 'team0').setDepth(10);
    const add = (id: string, key: string) => {
      const o = this.add.image(this.px, this.py, `${key}0`).setDepth(12).setScale(1.6);
      this.fam[id] = { id, o, key, x: this.px, y: this.py, ph: Math.random() * 6 };
    };
    add('thomas', 'p_man'); add('hannah', 'p_hannah'); add('ellen', 'p_girl'); add('samuel', 'p_boy');
    this.placeFamily(1);

    // the rest of the company, crossing on either side of you
    for (let i = 0; i < 9; i++) {
      const x = i < 4 ? 80 + i * 120 : BANK_E + 300 + i * 620 + Math.random() * 200;
      const off = (i % 2 ? -1 : 1) * (140 + Math.random() * 120);
      const team = this.add.image(x, 0, i % 3 ? 'team0' : 'teamB0').setDepth(9).setScale(0.92);
      const wagon = this.add.image(x - 175, 0, 'wagonTopB').setDepth(9).setScale(0.92);
      this.company.push({ team, wagon, x, y: trailY(x) + off, v: i < 4 ? 0 : 30 + Math.random() * 14, off });
    }

    this.focus = this.add.zone(this.px, this.py, 1, 1);
    this.cameras.main.startFollow(this.focus, true, 0.06, 0.06, -200, 0);
    this.cameras.main.fadeIn(1200, 230, 234, 238);

    this.buildUi();
    if ((window as any).__G) (window as any).__drive = this; // for automated playthroughs
    audio.wind(0.7);
    audio.loadSamples().then(() => { /* recordings arrive in the background */ });
    this.say('Wednesday, 25 February 1846. The Mississippi has frozen from Nauvoo to the Iowa shore. You drive the team, as Thomas did: walking at the near ox’s shoulder, calling the turns.', true).then(() =>
      this.say('“Giddap” to go, “Whoa” to stop. “Haw” turns them left, “Gee” turns them right. Keep to the ruts the other wagons made: the dark ice is thin.', true));
  }

  // ---------- painting the world ----------
  private decorate() {
    this.add.image(250, 150, 'templeSmall').setDepth(3).setScale(1.2);
    let s = 3;
    const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 26; i++) { const x = r() * (BANK_E - 120); const y = r() * WORLD_H; if (Math.abs(y - trailY(x)) > 140) this.add.image(x, y, 'treeTop').setDepth(14).setScale(0.8 + r() * 0.6).setRotation(r() * 6); }
    for (let i = 0; i < 40; i++) { const x = BANK_W + 120 + r() * (WORLD_W - BANK_W - 120); const y = r() * WORLD_H; if (Math.abs(y - trailY(x)) > 150) this.add.image(x, y, 'treeTop').setDepth(14).setScale(0.8 + r() * 0.7).setRotation(r() * 6); }
    // brush stakes marking the safe way
    for (let x = BANK_E + 120; x < BANK_W; x += 260) this.add.image(x, trailY(x) + (x % 520 ? 60 : -60), 'stakeTop').setDepth(2);
    // the Hales' sledge, through the ice off the trail
    const w = PATCHES.find(p => p.kind === 'water')!;
    const sledge = this.add.image(w.x - 20, w.y - 10, 'sledgeTop').setDepth(4).setAlpha(0.95);
    const people = [this.add.image(w.x - 60, w.y - 70, 'p_stranger0'), this.add.image(w.x - 20, w.y - 78, 'p_strangerW0'), this.add.image(w.x + 10, w.y - 70, 'p_boy0')];
    people.forEach(p => p.setDepth(12).setScale(1.6).setRotation(Math.PI / 2));
    const ring = this.add.image(w.x - 60, w.y - 70, 'ring').setDepth(13).setAlpha(0);
    this.hales = { sledge, people, ring };
  }

  // ---------- on-screen controls ----------
  private buildUi() {
    const ui = (this.ui = el('div', 'drive'));
    ui.innerHTML = `
      <div class="chip">Crossing the Mississippi<span>Nauvoo → Iowa shore</span></div>
      <button class="famb" type="button" aria-label="The family">Family</button>
      <div class="pad l"><button data-c="haw" type="button">Haw<small>turn left</small></button><button data-c="gee" type="button">Gee<small>turn right</small></button></div>
      <div class="pad r"><button data-c="whoa" type="button">Whoa<small>slow, stop</small></button><button data-c="giddap" type="button">Giddap<small>go, faster</small></button></div>
      <div class="mid"><button class="act" data-c="step" type="button" hidden>Step down as Hannah</button><button class="act" data-c="sing" type="button" hidden>Sing to the oxen</button><button class="act" data-c="back" type="button" hidden>Back to the wagon</button></div>
      <div class="gear" aria-live="polite"></div>`;
    document.getElementById('ui')!.appendChild(ui);
    setTimeout(() => ui.querySelector('.chip')?.classList.add('out'), 6000);
    const hold = (b: HTMLElement, on: () => void, off: () => void) => {
      b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); on(); });
      for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => off());
    };
    hold(ui.querySelector('[data-c=haw]')!, () => this.steer('l', true), () => this.steer('l', false));
    hold(ui.querySelector('[data-c=gee]')!, () => this.steer('r', true), () => this.steer('r', false));
    const tap = (c: string, fn: () => void) => ui.querySelector(`[data-c=${c}]`)!.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); fn(); });
    tap('giddap', () => this.setGear(this.gear + 1));
    tap('whoa', () => this.setGear(this.gear - 1));
    tap('step', () => this.stepDown());
    tap('sing', () => this.sing());
    tap('back', () => this.climbBack());
    ui.querySelector('.famb')!.addEventListener('click', e => { e.stopPropagation(); this.familyPanel(); });

    const kd = (e: KeyboardEvent) => {
      if (this.sayDone && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); this.sayDone(); return; }
      if (e.repeat) return;
      const k = e.code;
      if (this.heave && (k === 'Space' || k === 'Enter')) { e.preventDefault(); this.heaveTap(); return; }
      if (this.mode === 'drive') {
        if (k === 'KeyA' || k === 'ArrowLeft') this.steer('l', true);
        if (k === 'KeyD' || k === 'ArrowRight') this.steer('r', true);
        if (k === 'KeyW' || k === 'ArrowUp') this.setGear(this.gear + 1);
        if (k === 'KeyS' || k === 'ArrowDown') this.setGear(this.gear - 1);
        if (k === 'KeyE') this.stepDown();
      } else {
        this.footKeys[k] = true;
        if (k === 'KeyE') this.climbBack();
      }
    };
    const ku = (e: KeyboardEvent) => {
      const k = e.code;
      if (k === 'KeyA' || k === 'ArrowLeft') this.steer('l', false);
      if (k === 'KeyD' || k === 'ArrowRight') this.steer('r', false);
      this.footKeys[k] = false;
    };
    const gameEl = document.getElementById('game')!;
    gameEl.style.touchAction = 'none';
    const pd = (e: PointerEvent) => {
      if (this.sayDone) { this.sayDone(); return; }
      if (this.heave) { this.heaveTap(); return; }
      if (this.mode === 'foot') {
        const r = gameEl.querySelector('canvas')!.getBoundingClientRect();
        const sx = ((e.clientX - r.left) / r.width) * 1280, sy = ((e.clientY - r.top) / r.height) * 720;
        const p = this.cameras.main.getWorldPoint(sx, sy);
        this.footTarget = { x: p.x, y: p.y };
      }
    };
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku); gameEl.addEventListener('pointerdown', pd);
    this.events.once('shutdown', () => { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); gameEl.removeEventListener('pointerdown', pd); audio.stopHymn(); });
    this.updateGear();
  }
  private footKeys: Record<string, boolean> = {};

  private steer(side: 'l' | 'r', on: boolean) {
    if (on && this.turnKeys[side] === false && this.mode === 'drive' && !this.paused) audio.call(side === 'l' ? 'Haw' : 'Gee');
    this.turnKeys[side] = on;
    this.turn = (this.turnKeys.r ? 1 : 0) - (this.turnKeys.l ? 1 : 0);
  }
  private setGear(g: number) {
    if (this.mode !== 'drive' || this.paused) return;
    const n = Phaser.Math.Clamp(g, 0, 2);
    if (n === this.gear) return;
    audio.call(n > this.gear ? 'Giddap' : 'Whoa');
    this.gear = n;
    this.updateGear();
  }
  private updateGear() {
    const label = ['Stopped', 'Walking', 'Pushing on'][this.gear];
    this.ui.querySelector('.gear')!.textContent = this.mode === 'foot' ? 'On foot as Hannah. Tap where to walk.' : label;
    const step = this.ui.querySelector<HTMLElement>('[data-c=step]')!;
    step.hidden = !(this.mode === 'drive' && this.gear === 0 && this.v < 6 && !this.ended);
    this.ui.querySelector<HTMLElement>('[data-c=back]')!.hidden = this.mode !== 'foot' || !!this.heave;
    this.ui.querySelector<HTMLElement>('[data-c=sing]')!.hidden = !(this.balk && this.mode === 'drive' && this.time.now > this.singUntil);
    this.ui.classList.toggle('foot', this.mode === 'foot');
  }

  // ---------- story text: important lines wait for a tap; small ones float by people ----------
  private say(text: string, important = false, ms = 4200): Promise<void> {
    this.sayBox?.remove(); this.sayDone = undefined;
    const box = el('div', 'say' + (important ? ' imp' : ''));
    box.innerHTML = `<p></p>${important ? '<span class="tap">Tap to continue ▸</span>' : ''}`;
    box.querySelector('p')!.textContent = text;
    this.ui.appendChild(box); this.sayBox = box;
    if (!important) { setTimeout(() => { box.classList.add('out'); setTimeout(() => box.remove(), 700); }, ms); return Promise.resolve(); }
    this.paused = true;
    return new Promise(res => {
      const done = () => { if (this.sayDone !== done) return; this.sayDone = undefined; box.classList.add('out'); setTimeout(() => box.remove(), 400); this.paused = false; this.time.delayedCall(80, res); };
      box.addEventListener('pointerdown', e => { e.stopPropagation(); done(); });
      this.time.delayedCall(400, () => { this.sayDone = done; });
    });
  }
  private float(text: string, at: Phaser.GameObjects.Image, ms = 3800, color = '#fff7e6') {
    const t = this.add.text(at.x, at.y - 34, text, { fontFamily: 'Source Sans 3, sans-serif', fontSize: '20px', color, stroke: '#1d2228', strokeThickness: 5, fontStyle: '600' }).setOrigin(0.5, 1).setDepth(40);
    this.tweens.add({ targets: t, y: t.y - 30, alpha: { from: 1, to: 0 }, delay: ms * 0.7, duration: ms * 0.3, onComplete: () => t.destroy() });
    const follow = this.time.addEvent({ delay: 16, loop: true, callback: () => { if (t.active) t.x = at.x; } });
    this.time.delayedCall(ms, () => follow.remove());
  }

  private familyPanel() {
    const box = el('div', 'fampanel');
    const notes: Record<string, string> = {};
    if (this.fam.samuel?.wet) notes.samuel = 'soaked through, shivering';
    if (this.fam.thomas?.wet) notes.thomas = 'wet to the knees';
    if (this.fam.hannah?.wet) notes.hannah = 'skirts frozen stiff';
    box.innerHTML = `<h2>The Pryors</h2><ul>${G.family.map(p => `<li><b>${p.name}</b>, ${p.age}: ${notes[p.id] || condition(p)}${p.id === 'ruth' ? ' (carried by Hannah)' : ''}</li>`).join('')}</ul>
      <p>Wagon: ${G.wagon >= 70 ? 'sound' : G.wagon >= 45 ? 'strained' : 'badly damaged'} · Spirits: ${G.morale >= 60 ? 'steady' : G.morale >= 35 ? 'low' : 'very low'}</p><button class="btn" type="button">Close</button>`;
    box.querySelector('button')!.addEventListener('click', () => { box.remove(); this.paused = false; });
    this.paused = true;
    this.ui.appendChild(box);
  }

  // ---------- stepping down ----------
  private stepDown() {
    if (this.mode !== 'drive' || this.gear !== 0 || this.v > 6 || this.paused) return;
    this.mode = 'foot';
    const h = this.fam.hannah; h.free = true;
    this.cameras.main.startFollow(h.o, true, 0.08, 0.08, 0, 0);
    this.updateGear();
    this.float('Hannah steps down', h.o, 2000);
  }
  private climbBack() {
    if (this.mode !== 'foot' || this.heave) return;
    const h = this.fam.hannah;
    if (Phaser.Math.Distance.Between(h.x, h.y, this.wx, this.wy) > 140) { this.footTarget = { x: this.wx, y: this.wy + 60 }; this.float('Walking back to the wagon', h.o, 1800); this.flags.returning = true; return; }
    this.mode = 'drive'; h.free = false; this.flags.returning = false;
    if (this.fam.samuel.free && this.flags.caught) this.fam.samuel.free = false;
    this.cameras.main.startFollow(this.focus, true, 0.06, 0.06, -200, 0);
    this.updateGear();
  }

  // ---------- events ----------
  private groan() {
    audio.groan();
    if (!settings.reducedMotion) this.cameras.main.shake(800, 0.003);
    const g = this.cracks; g.lineStyle(3, 0x3e5666, 0.8);
    let x = this.px + 220, y = 0; g.beginPath(); g.moveTo(x, y);
    while (y < WORLD_H) { x += (Math.random() - 0.5) * 50; y += 20 + Math.random() * 30; g.lineTo(x, y); }
    g.strokePath();
    const start = () => { this.groanAt = this.time.now; this.groanUntil = this.time.now + 3200; };
    if (this.groanFirst) { this.groanFirst = false; this.say('The ice speaks: a long, low groan under everyone’s feet. Thomas’s rule: when the ice speaks, whoa, and stand still until it quiets.', true).then(start); }
    else { this.say('The ice speaks again.', false, 2500); start(); }
  }

  private hatBlows() {
    const sam = this.fam.samuel;
    this.flags.hat = 1;
    const spot = PATCHES.find(p => p.kind === 'thin' && p.x === 2560)!;
    const hx = spot.x - 30, hy = spot.y + spot.ry * 0.7;
    this.hat = this.add.image(sam.x, sam.y, 'hatTop').setDepth(13);
    this.tweens.add({ targets: this.hat, x: hx, y: hy, rotation: 9, duration: 2200, ease: 'Cubic.easeOut' });
    audio.wind(1); this.time.delayedCall(2500, () => audio.wind(0.7));
    sam.free = true; this.flags.samRun = 1;
    this.flags.samTarget = 1;
    (this as any).samGoal = { x: hx, y: hy - 10 };
    this.float('“My hat!”', sam.o, 2500);
    this.say('A gust takes Samuel’s cap toward the black ice, and Samuel runs after it. Whoa, step down, and catch him.', false, 6000);
  }

  private samuelThrough() {
    const sam = this.fam.samuel;
    this.flags.samRun = 0; this.flags.samWet = 1; sam.wet = true; sam.key = 'p_boyWet';
    audio.crackle(2); audio.groan();
    this.splash(sam.x, sam.y);
    apply({ health: { samuel: -22, thomas: -6 } });
    this.fam.thomas.wet = true; this.fam.thomas.key = 'p_manWet';
    write('Samuel ran after his cap and went through at the edge of the black ice, to his chest. Thomas had him out before I could scream. He is wrapped in everything we own and still he shakes.');
    this.say('The ice gives. Samuel is through to his chest. Thomas is there in four strides and hauls him out by the coat. Samuel is soaked, and it is fifteen degrees.', true).then(() => {
      sam.free = false; this.flags.caught = 1;
      if (this.mode === 'foot') this.say('Walk back to the wagon. The family will follow.', false);
    });
  }

  private catchSamuel() {
    this.flags.samRun = 0; this.flags.caught = 1;
    write('A gust took Samuel’s cap toward the black ice and he ran after it. I caught him by the collar ten steps short. I could not stop shaking afterward, though he was perfectly dry.');
    this.say('You catch Samuel by the collar, ten steps short of the black ice. His cap lies at the edge of it. It is the only cap he has.', true).then(() =>
      this.say('Fetch the cap if you dare, or walk back to the wagon.', false, 4000));
  }

  private splash(x: number, y: number) {
    const e = this.add.particles(x, y, 'flake', { speed: { min: 60, max: 160 }, lifespan: 700, scale: { start: 0.8, end: 0.2 }, tint: 0x9fc0d8, emitting: false }).setDepth(30);
    e.explode(26); this.time.delayedCall(1200, () => e.destroy());
    if (!settings.reducedMotion) this.cameras.main.shake(400, 0.005);
  }

  private breakThrough(water: boolean) {
    this.v = 0; this.gear = 0; this.thin = 0; this.updateGear();
    this.splash(this.wx - 40, this.wy + 30);
    audio.groan(); audio.crackle(2); audio.moo(0.6);
    this.fam.thomas.wet = true; this.fam.thomas.key = 'p_manWet';
    const n = (this.flags.breaks = Number(this.flags.breaks || 0) + 1);
    const lost = n > 1 ? 'nothing more, this time' : water ? 'a sack of meal and the plow' : 'a sack of meal';
    apply(n > 1 ? { wagon: -8, morale: -4, health: { thomas: -4 } } : { wagon: -16, food: water ? -12 : -6, morale: -8, health: { thomas: -8 } });
    if (n === 1) write(`The rear wheel went through ${water ? 'into open water' : 'where the ice was dark'}. Thomas was in to his knees getting the oxen to pull it out. We lost ${lost} to the river.`);
    if (n === 2) write('The wheel went through a second time. Thomas did not say a word to me, which was worse than shouting.');
    if (n > 1) { this.say('Through again! Thomas hauls the wheel out, soaked and silent. Keep to the pale, rutted ice.', false, 5000); this.backToSafe(); return; }
    this.say(`The rear wheel breaks through! The wagon lurches back. Thomas wades in to his knees and the oxen haul it out, but ${lost} goes into the river.`, true).then(() => this.backToSafe());
  }
  /** Back the team onto the last good ice, facing along the ruts. */
  private backToSafe() {
    const s = this.safe[Math.max(0, this.safe.length - 12)];
    if (!s) return;
    this.px = s.x; this.py = s.y; this.th = Math.atan2(trailY(s.x + 200) - s.y, 200);
    this.wx = s.x - 185 * Math.cos(this.th); this.wy = s.y - 185 * Math.sin(this.th); this.wth = this.th;
    this.safe.length = Math.max(0, this.safe.length - 12);
  }

  private sing() {
    if (this.time.now < this.singUntil) return;
    const len = audio.fiddleHymn({ bpm: 74 });
    this.singUntil = this.time.now + Math.max(14, Math.min(len, 40)) * 1000;
    if (this.flags.sang) { this.float('The family sings again', this.fam.hannah.o, 2500); this.updateGear(); return; }
    this.flags.sang = 1;
    G.morale = Math.min(100, G.morale + 6);
    write('The oxen would not step onto the black ice, so a fiddler from the next wagon played and we all sang “All Is Well,” and the team walked through it slow and steady, the way they know. I do not say it was a miracle. I do not say it was not.');
    this.float('The family sings', this.fam.hannah.o, 3000);
    this.updateGear();
  }

  private startHeave() {
    this.paused = false;
    const ui = el('div', 'pull');
    ui.innerHTML = `<div class="ring"><b>Heave!</b></div><p>Tap when Brother Hale calls “Heave!”</p><div class="bar"><em></em></div><button class="btn" type="button">Heave</button>`;
    ui.querySelector('button')!.addEventListener('pointerdown', e => { e.stopPropagation(); this.heaveTap(); });
    this.ui.appendChild(ui);
    this.heave = { got: 0, need: 5, next: this.time.now + 2200, beats: 0, tapped: -1, ui };
    this.updateGear();
  }
  private heaveTap() {
    const h = this.heave; if (!h) return;
    const now = this.time.now, prev = h.next - 1250;
    const toNext = (h.next - now) / 1000, since = (now - prev) / 1000;
    const beat = h.beats > 0 && since < toNext ? h.beats : h.beats + 1;
    if (beat === h.tapped) return; h.tapped = beat;
    const good = Math.min(toNext, h.beats > 0 ? since : 99) < 0.3;
    audio.heave(good);
    if (good) { h.got++; this.hales!.sledge.x += 14; this.hales!.sledge.y -= 6; }
    h.ui.classList.add(good ? 'hit' : 'miss'); setTimeout(() => h.ui.classList.remove('hit', 'miss'), 250);
    (h.ui.querySelector('.bar em') as HTMLElement).style.width = `${(h.got / h.need) * 100}%`;
    if (h.got >= h.need) this.endHeave();
  }
  private endHeave() {
    const h = this.heave!; h.ui.classList.add('out'); setTimeout(() => h.ui.remove(), 600);
    this.heave = undefined;
    this.flags.helped = 1;
    this.fam.hannah.wet = true; this.fam.hannah.key = 'p_hannahWet';
    apply({ morale: 12, health: { hannah: -5 } });
    write('The Hales’ sledge went through off the trail. I stepped down and took a rope with Brother Hale, and on his call we heaved it out, Ellen pulling on my skirt behind me. My hem froze stiff as a board. The Hales will cross the rest of the way behind us.');
    this.hales!.ring.setAlpha(0);
    this.say('On the fifth heave the runners come up out of the water and onto good ice. Sister Hale is crying and laughing. Your hem is frozen stiff. The Hales will follow your wagon the rest of the way.', true).then(() => {
      // the Hales join the crossing behind you: you will see them for the rest of it
      const w = PATCHES.find(p => p.kind === 'water')!;
      this.hales!.sledge.setVisible(false); this.hales!.people.forEach(p => p.setVisible(false));
      const team = this.add.image(w.x, w.y - 80, 'teamB0').setDepth(9).setScale(0.85);
      const wagon = this.add.image(w.x - 160, w.y - 80, 'sledgeTop').setDepth(9).setScale(1.2);
      this.company.push({ team, wagon, x: w.x, y: w.y - 80, v: 0, off: 0, follow: true });
      this.say('Walk back to the wagon.', false);
    });
  }

  private arrive() {
    this.ended = true; this.gear = 0; this.updateGear();
    const sam = this.flags.samWet;
    if (sam) this.time.delayedCall(1500, () => this.float('Samuel is coughing', this.fam.samuel.o, 4000, '#ffd2c2'));
    write(this.flags.helped ? 'Iowa at last, and the Hales behind us. Brother Hale shook Thomas’s hand on the bank and did not let go for a long time.' : 'Iowa at last. I looked back for the Hales and could not find them among the wagons. Thomas says someone surely stopped. I keep looking back.');
    this.say(`The Iowa shore. Behind you, a mile of ice and the temple small on its bluff. ${sam ? 'Samuel has not stopped shivering.' : 'Everyone you brought onto the ice is with you, dry or nearly.'}`, true).then(() => {
      this.cameras.main.fadeOut(1400, 240, 238, 232);
      this.time.delayedCall(1450, () => {
        this.ui.remove();
        journalPage('Hannah Pryor’s journal', 'One mile of ice. This was a test of driving the team, stepping down, and living with what the ice does.', [
          { label: 'Drive it again', run: () => { clear(); G.journal = []; resetFamily(); this.scene.restart(); } },
          { label: 'Back to the title', run: () => { clear(); this.scene.start('Title'); } },
        ], 'Test build. Sounds: violin from the University of Iowa Musical Instrument Samples; oxen, fire, rain and wood from Wikimedia Commons (public domain and CC0). Wind and ice are still synthesized.');
      });
    });
  }

  // ---------- the frame ----------
  update(_time: number, dms: number) {
    const dt = Math.min(0.05, dms / 1000) * SPEED;
    this.t += dt;
    if (this.paused) { this.animate(0); return; }
    const now = this.time.now;

    // --- the team ---
    if (this.mode === 'drive' && !this.ended) {
      const under = iceAt(this.px, this.py) || iceAt(this.wx, this.wy);
      // the oxen balk at dark ice just ahead unless they're sung across
      const ax = this.px + Math.cos(this.th) * 90, ay = this.py + Math.sin(this.th) * 90;
      const ahead = iceAt(ax, ay);
      const singing = now < this.singUntil;
      const wasBalk = this.balk;
      this.balk = !!ahead && (ahead.band || ahead.kind === 'water') && this.gear > 0 && !singing && !(under && under.kind !== 'ridge');
      if (this.balk && !wasBalk) {
        audio.moo(0.6);
        if (!this.flags.balked) { this.flags.balked = 1; this.say('The oxen stop dead at the edge of the black ice and will not take another step. Whoa, then haw or gee to find a way around, or sing to them.', true); }
        else this.float('The oxen balk', this.team, 1800);
        this.updateGear();
      }
      if (!this.balk && wasBalk) this.updateGear();
      let target = this.balk ? 0 : GEARS[this.gear];
      if (singing) target = Math.min(target || 30, 30);
      if (under?.kind === 'ridge') target *= 0.45;
      this.v += (target - this.v) * Math.min(1, dt * (target > this.v ? 0.7 : 1.6));
      const turnRate = 0.5 * Math.max(0.35, Math.min(1, this.v / 40));
      this.th = Phaser.Math.Clamp(this.th + this.turn * turnRate * dt, -1.2, 1.2);
      this.px += Math.cos(this.th) * this.v * dt;
      this.py = Phaser.Math.Clamp(this.py + Math.sin(this.th) * this.v * dt, 70, WORLD_H - 70);
      // the wagon trails the team on its tongue
      const hx = this.px - Math.cos(this.th) * 70, hy = this.py - Math.sin(this.th) * 70;
      const dx = hx - this.wx, dy = hy - this.wy, d = Math.hypot(dx, dy) || 1;
      this.wx = hx - (dx / d) * 115; this.wy = hy - (dy / d) * 115; this.wth = Math.atan2(dy, dx);

      // the ice under you
      if (under && under.kind !== 'ridge' && this.v > 6 && !(singing && under.band)) {   // sung across slow and steady, the band holds
        this.thin += dt * (this.gear === 2 ? 2 : 1) * (singing ? 0.35 : 1) * (under.kind === 'water' ? 3 : 1);
        if ((this.crackleIn -= dt) < 0) { audio.crackle(Math.min(2, 0.5 + this.thin)); this.crackleIn = 0.45; this.drawStress(this.wx, this.wy); }
        if (this.thin > 1.6) this.breakThrough(under.kind === 'water');
      } else {
        this.thin = Math.max(0, this.thin - dt * 0.8);
        if (!under && now % 500 < 20) { this.safe.push({ x: this.px, y: this.py, th: this.th }); if (this.safe.length > 200) this.safe.shift(); }
      }
      if (under?.kind === 'ridge' && this.v > 10 && (this.creakIn -= dt * 3) < 0) { audio.woodCreak(0.35); this.creakIn = 0.8; }

      // the ice speaks: moving while it groans costs you
      if (now < this.groanUntil && now - this.groanAt > 1200 && this.v > 12 && !this.flags[`gh${this.groanAt}`]) {
        this.flags[`gh${this.groanAt}`] = 1;
        this.fam.thomas.wet = true; this.fam.thomas.key = 'p_manWet';
        apply({ wagon: -8, morale: -6, health: { thomas: -4 } });
        audio.crackle(2); this.splash(this.wx, this.wy + 30);
        this.say('You kept moving while the ice spoke. The crust breaks under the near wheel. Thomas is in to the knees hauling it free.', false, 5000);
        if (!this.flags.wroteGroan) { this.flags.wroteGroan = 1; write('We did not stand still when the ice spoke, and a wheel broke the crust. Thomas was wet to the knees the rest of the way.'); }
      } else if (this.groanUntil && now > this.groanUntil) {
        if (!this.flags[`gh${this.groanAt}`]) { this.float('The ice holds', this.fam.thomas.o, 2200); if (!this.flags.wroteStill) { this.flags.wroteStill = 1; G.morale += 3; write('Thomas taught the children to stand still when the ice speaks. Samuel thinks it is a game. Let him.'); } }
        this.groanUntil = 0;
      }
    } else if (this.mode === 'foot') {
      this.v += (0 - this.v) * Math.min(1, dt * 2);
    }

    // --- story beats by distance ---
    if (!this.flags.g1 && this.px > SPOTS.groan1) { this.flags.g1 = 1; this.groan(); }
    if (!this.flags.hat && this.px > SPOTS.hat) this.hatBlows();
    if (!this.flags.halesSeen && this.px > SPOTS.hales) { this.flags.halesSeen = 1; this.hales!.ring.setAlpha(1); this.tweens.add({ targets: this.hales!.ring, scale: 1.25, yoyo: true, repeat: -1, duration: 700 }); this.say('Off to the right, a sledge has gone through near open water. Brother Hale is waving his hat at you.', false, 6000); }
    if (!this.flags.halesGone && !this.flags.helped && this.px > SPOTS.hales + 520) {
      this.flags.halesGone = 1; this.hales!.ring.setAlpha(0);
      this.say('You drive on past the Hales. Behind you, another wagon turns off toward them.', false, 5000);
      const c = this.company.find(k => k.x < this.px - 300 && k.v > 0); if (c) c.target = { x: SPOTS.hales + 140, y: trailY(SPOTS.hales) + 140 };
    }
    if (!this.flags.g2 && this.px > SPOTS.groan2) { this.flags.g2 = 1; this.groan(); }
    if (!this.ended && this.px > SPOTS.arrive) this.arrive();

    // --- Samuel running for his hat ---
    const sam = this.fam.samuel;
    if (this.flags.samRun) {
      const goal = (this as any).samGoal as { x: number; y: number };
      const d = Phaser.Math.Distance.Between(sam.x, sam.y, goal.x, goal.y);
      if (d > 4) { sam.x += ((goal.x - sam.x) / d) * 17 * dt; sam.y += ((goal.y - sam.y) / d) * 17 * dt; }
      const p = iceAt(sam.x, sam.y);
      if (p && p.kind === 'thin') this.samuelThrough();
      else if (this.mode === 'foot' && Phaser.Math.Distance.Between(sam.x, sam.y, this.fam.hannah.x, this.fam.hannah.y) < 30) this.catchSamuel();
    }

    // --- Hannah on foot ---
    if (this.mode === 'foot' && !this.heave) {
      const h = this.fam.hannah;
      let mx = 0, my = 0;
      const k = this.footKeys;
      if (k.KeyA || k.ArrowLeft) mx--; if (k.KeyD || k.ArrowRight) mx++; if (k.KeyW || k.ArrowUp) my--; if (k.KeyS || k.ArrowDown) my++;
      if (mx || my) this.footTarget = { x: h.x + mx * 40, y: h.y + my * 40 };
      if (this.footTarget) {
        const d = Phaser.Math.Distance.Between(h.x, h.y, this.footTarget.x, this.footTarget.y);
        if (d > 4) { h.x += ((this.footTarget.x - h.x) / d) * 95 * dt; h.y += ((this.footTarget.y - h.y) / d) * 95 * dt; if ((this.stepIn -= dt) < 0) { audio.crunch(); this.stepIn = 0.36; } }
        else this.footTarget = undefined;
      }
      h.y = Phaser.Math.Clamp(h.y, 30, WORLD_H - 30);
      // stepping onto thin ice on foot
      const under = iceAt(h.x, h.y);
      if (under && under.kind !== 'ridge' && !h.wet) { h.wet = true; h.key = 'p_hannahWet'; audio.crackle(1.5); apply({ health: { hannah: -4 } }); this.float('Hannah’s feet go through. Cold to the shins.', h.o, 3000, '#ffd2c2'); }
      // the cap
      if (this.hat?.visible && this.flags.caught && Phaser.Math.Distance.Between(h.x, h.y, this.hat.x, this.hat.y) < 26) {
        this.hat.setVisible(false); this.flags.gotHat = 1; this.float('Samuel’s cap, rescued', h.o, 2500);
        write(this.fam.samuel.wet ? 'I went back for Samuel’s cap. A wet boy needs a dry cap.' : 'I fetched Samuel’s cap from the edge of the black ice myself, with Thomas shouting at me the whole way. Samuel says I am braver than Thomas. I am not. I am his mother.');
      }
      // the Hales
      if (this.flags.halesSeen && !this.flags.helped && !this.flags.halesGone && Phaser.Math.Distance.Between(h.x, h.y, this.hales!.ring.x, this.hales!.ring.y) < 46) {
        this.footTarget = undefined;
        this.say('Brother Hale: “The runners are under and we can’t get purchase. If you’ll take the rope with me, on my call—”', true).then(() => this.startHeave());
      }
      if (this.flags.returning && Phaser.Math.Distance.Between(h.x, h.y, this.wx, this.wy) < 140) this.climbBack();
    }
    if (this.heave) {
      if (now >= this.heave.next) {
        this.heave.next += 1250; this.heave.beats++;
        audio.tick(undefined, 0.09);
        const ring = this.heave.ui.querySelector('.ring'); ring?.classList.remove('beat'); void (ring as HTMLElement)?.offsetWidth; ring?.classList.add('beat');
        if (this.heave.beats > 18) { this.heave.got = this.heave.need; this.endHeave(); }
      }
    }

    // --- the company crossing around you ---
    for (const c of this.company) {
      if (c.follow) { c.target = { x: this.wx - 260, y: this.wy + 60 }; }
      if (c.target) {
        const d = Phaser.Math.Distance.Between(c.x, c.y, c.target.x, c.target.y);
        const sp = c.follow ? Math.min(60, d * 0.6) : 30;
        if (d > 6) { c.x += ((c.target.x - c.x) / d) * sp * dt; c.y += ((c.target.y - c.y) / d) * sp * dt; }
      } else if (c.v) { c.x += c.v * dt; c.y += (trailY(c.x) + c.off - c.y) * dt * 0.5; if (c.x > WORLD_W + 300) c.x = BANK_E - 200; }
      const a = c.target ? Math.atan2(c.target.y - c.y, c.target.x - c.x) : Math.atan2(trailY(c.x + 40) + c.off - c.y, 40);
      c.team.setPosition(c.x, c.y).setRotation(a);
      c.wagon.setPosition(c.x - Math.cos(a) * 175, c.y - Math.sin(a) * 175).setRotation(a);
    }

    this.animate(dt);
    if (now % 300 < 20) this.updateGear();
  }

  private drawStress(x: number, y: number) {
    const g = this.cracks; g.lineStyle(1.5, 0x30495a, 0.6);
    for (let i = 0; i < 3; i++) { const a = Math.random() * 6.28; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * (20 + Math.random() * 40), y + Math.sin(a) * (20 + Math.random() * 40)); g.strokePath(); }
  }

  /** Move the sprites to where the simulation says, and swap walking frames. */
  private animate(dt: number) {
    this.frameT += dt * (0.6 + this.v / 30);
    if (this.frameT > 0.42) { this.frameT = 0; this.frame ^= 1; }
    const moving = this.v > 4;
    this.team.setPosition(this.px, this.py).setRotation(this.th).setTexture(moving ? `team${this.frame}` : 'team0');
    this.wagon.setPosition(this.wx, this.wy).setRotation(this.wth + (this.thin > 0.6 && !settings.reducedMotion ? Math.sin(this.t * 40) * 0.01 : 0));
    this.focus.setPosition(this.px, this.py);
    if (moving && (this.creakIn -= dt) < 0) { audio.woodCreak(0.18); this.creakIn = 2 + Math.random() * 3; }
    if ((this.mooIn -= dt) < 0) { audio.moo(0.25); this.mooIn = 14 + Math.random() * 20; }
    this.placeFamily(dt);
  }

  private placeFamily(dt: number) {
    const c = Math.cos(this.th), s = Math.sin(this.th), wc = Math.cos(this.wth), ws = Math.sin(this.wth);
    const spots: Record<string, [number, number]> = {
      thomas: [this.px - 10 * c + 62 * s, this.py - 10 * s - 62 * c],           // at the near ox's shoulder (left)
      hannah: [this.wx + 10 * wc + 70 * ws, this.wy + 10 * ws - 70 * wc],       // beside the wagon, carrying Ruth
      ellen: [this.wx - 120 * wc + 28 * ws, this.wy - 120 * ws - 28 * wc],
      samuel: [this.wx - 112 * wc - 30 * ws, this.wy - 112 * ws + 30 * wc],
    };
    for (const f of Object.values(this.fam)) {
      const px = f.x, py = f.y;
      if (!f.free) { const [tx, ty] = spots[f.id]; const k = dt >= 1 ? 1 : Math.min(1, dt * 3); f.x += (tx - f.x) * k; f.y += (ty - f.y) * k; }
      const mv = Math.hypot(f.x - px, f.y - py);
      const shiver = f.wet && f.id === 'samuel' && !settings.reducedMotion ? Math.sin(this.t * 50) * 0.8 : 0;
      f.o.setPosition(f.x + shiver, f.y);
      if (mv > 0.05) f.o.setRotation(Math.atan2(f.y - py, f.x - px));
      f.o.setTexture(`${f.key}${mv > 0.05 ? this.frame : 0}`);
    }
  }
}

function resetFamily() {
  const fresh = { thomas: 82, hannah: 80, ellen: 84, samuel: 62, ruth: 74 } as Record<string, number>;
  for (const p of G.family) { p.health = fresh[p.id]; p.alive = true; }
  G.wagon = 82; G.morale = 58; G.food = 64;
  void person;
}
