// Night camp: the fire, the family, what the night brings, and one thing to do before sleep.
import * as Phaser from 'phaser';
import { audio } from '../audio';
import { advance } from '../chapter';
import { G, alive, checkDeaths, settings, write } from '../state';
import { ENTRY_CHOICES, EVENTS, campActions, nightCost, rainNightEvent } from '../story';
import { card, clear, hud, narrate, toast, updateHud } from '../ui';
import { SPEED, weather } from './common';

interface Night {
  date: string; place: string; bg: string; rain?: boolean; snow?: boolean;
  open: string; close: string; cold: number;
  event?: () => { kicker: string; title: string; body: string; choices: () => { label: string; hint?: string; run: () => void }[] };
  lines: Record<string, string>;
}

const NIGHTS: Record<string, Night> = {
  landing: {
    date: 'Tuesday, 24 February 1846', place: 'The river landing, night', bg: 'camp', snow: true, cold: 7,
    open: 'Night on the Illinois bank. Across the water, the ice creaks as it thickens.',
    close: 'The fire burns down. Tomorrow, the river.',
    lines: {
      mend: 'Thomas mended the wagon by firelight with frozen fingers and a borrowed awl.',
      tend: 'Rubbed Ruth’s hands warm and gave Samuel the last of the honey for his cough.',
      share: 'We shared supper with the Hales. Thin soup made thicker by company.',
      sing: 'Someone brought out a fiddle and the camp sang. For a few verses nobody was cold.',
    },
  },
  sugar: {
    date: 'Wednesday, 25 February 1846', place: 'Sugar Creek, Iowa, night', bg: 'camp', snow: true, cold: 7,
    open: 'Snow on the tents at Sugar Creek. Too many campfires to count.',
    close: 'The fire burns down. You will wait here for the rest of the company, and for the weather.',
    event: () => EVENTS.blanket,
    lines: {
      mend: 'Thomas spent the evening on the wagon tongue, which the ice cracked. He says it will hold. He said the same of the ice.',
      tend: 'Samuel’s cough is no worse. Ruth slept. Small mercies, counted twice.',
      share: 'Supper with the family in the next wagon, eleven of us around one kettle.',
      sing: 'We sang again tonight, and the next camp took up the same hymn, and the next. I could hear it go down the creek, fire by fire.',
    },
  },
  richardson: {
    date: 'Saturday, 7 March 1846', place: 'Richardson’s Point, Iowa, night', bg: 'campRain', rain: true, cold: 8,
    open: 'Richardson’s Point. Rain on the canvas, rain in the fire. It will rain here for ten days.',
    close: 'The fire hisses out. The rain does not.',
    event: rainNightEvent,
    lines: {
      mend: 'Thomas re-set the wheel the mud loosened, by lantern, under the wagon, on his back in the water.',
      tend: 'Wrapped the children in everything dry we own, which is not much, and told them stories of Nauvoo until they slept.',
      share: 'The Hales had a rabbit and we had potatoes. A feast, said Brother Hale, and he said grace for a long time.',
      sing: 'We sang in the rain. A man two fires over had a voice like a church bell. I never learned his name.',
    },
  },
};

export class Camp extends Phaser.Scene {
  private n!: Night;
  private flames: Phaser.GameObjects.Image[] = [];
  private glowImg!: Phaser.GameObjects.Image;
  private sitters: { o: Phaser.GameObjects.Image; y: number; ph: number }[] = [];
  private singing = 0;
  private t = 0;

  constructor() { super('Camp'); }
  init(d: { night: string }) { this.n = NIGHTS[d.night] ?? NIGHTS.sugar; this.flames = []; this.sitters = []; this.singing = 0; }

  create() {
    clear();
    this.time.timeScale = SPEED;
    const n = this.n;
    G.date = n.date;
    this.add.image(0, 0, n.bg).setOrigin(0, 0);
    this.add.image(215, 600, 'wagonNight').setOrigin(0.5, 1).setScale(1.05);
    this.add.image(130, 602, 'wheelNight').setScale(1.05);
    this.glowImg = this.add.image(520, 590, 'fireGlow').setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.55).setScale(1.6);
    const seat = (id: string, key: string, x: number, y: number, flip: boolean) => {
      if (!alive(id)) return;
      const o = this.add.image(x, y, key).setOrigin(0.5, 1).setFlipX(flip);
      this.sitters.push({ o, y, ph: Math.random() * 6 });
    };
    seat('thomas', 'sitMan', 380, 640, false);
    seat('hannah', 'sitWoman', 440, 668, false);
    seat('samuel', 'sitBoy', 640, 650, true);
    seat('ellen', 'sitGirl', 692, 670, true);
    const logs = this.add.graphics();
    logs.fillStyle(0x2a1d15, 1); logs.fillRoundedRect(480, 622, 84, 12, 5); logs.fillRoundedRect(492, 616, 60, 10, 5);
    for (let i = 0; i < 3; i++) this.flames.push(this.add.image(508 + i * 14, 626, `flame${i % 2}`).setOrigin(0.5, 1).setBlendMode(Phaser.BlendModes.ADD).setScale(n.rain ? 0.8 : 1));
    this.add.particles(522, 600, 'flake', {
      lifespan: 2600, speedY: { min: -60, max: -25 }, speedX: { min: -12, max: 12 },
      scale: { min: 0.15, max: 0.35 }, alpha: { start: 0.9, end: 0 }, tint: 0xffb060,
      frequency: settings.reducedMotion ? 400 : n.rain ? 260 : 120, blendMode: Phaser.BlendModes.ADD,
    });
    if (n.rain) weather(this, 'rain', 0.7);
    else if (n.snow) weather(this, 'snow', 0.35);
    this.cameras.main.fadeIn(1400, 12, 16, 28);
    hud(n.place);
    audio.wind(n.rain ? 0.2 : 0.35);
    audio.rain(n.rain ? 0.7 : 0);
    audio.fire(true);
    this.events.once('shutdown', () => { audio.fire(false); audio.rain(0); });
    this.run();
  }

  private async run() {
    const n = this.n;
    await wait(this, 600);
    narrate(n.open, 4200);
    await wait(this, 4200);
    if (n.event) {
      const ev = n.event();
      await card(ev.title, ev.body, ev.choices(), { kicker: ev.kicker });
      updateHud();
      await wait(this, 1200);
    }
    const acts = campActions(() => this.sing(), () => {});
    let chosen = '';
    await card('Before sleep', 'Choose one thing to do by the fire tonight.',
      acts.map(a => ({ label: a.label, hint: a.hint, run: () => { chosen = a.id; } })),
      { kicker: 'Evening', side: true });
    const a = acts.find(x => x.id === chosen)!;
    if (a.id === 'write') {
      await card('The journal', 'Hannah opens the journal on her knee. What does she write tonight?',
        ENTRY_CHOICES.map(e => ({ label: e.label, run: () => write(e.text) })), { kicker: 'Writing', side: true });
      toast('Hannah writes by the fire.');
    } else {
      toast(a.run());
      if (n.lines[a.id]) write(n.lines[a.id]);
    }
    updateHud();
    await wait(this, a.id === 'sing' ? Math.min(60000, (this.singing || 4) * 1000) : 1800);
    toast(nightCost(n.cold, a.id === 'tend'));
    const died = checkDeaths();
    updateHud();
    if (died.length) {
      narrate(`In the night, ${died.map(p => p.name).join(' and ')} stopped breathing.`, 5200);
      audio.stopHymn();
      await wait(this, 5600);
    } else {
      narrate(n.close, 3400);
      await wait(this, 3600);
    }
    audio.stopHymn();
    advance(this, died.length ? [8, 8, 10] : [20, 18, 16], 1400);
  }

  private sing() {
    this.singing = audio.hymn('camp');
    if (!audio.ctx || audio.muted) toast('(Sound is off. The family sings “All Is Well” by the fire.)');
    const skip = document.createElement('button');
    skip.className = 'skip'; skip.textContent = 'Continue';
    skip.addEventListener('click', () => { audio.stopHymn(); this.singing = 0.1; this.resumeWait?.(); skip.remove(); });
    document.getElementById('ui')!.appendChild(skip);
    this.time.delayedCall(this.singing * 1000, () => skip.remove());
  }
  resumeWait?: () => void;

  update(_t: number, dms: number) {
    const dt = dms / 1000;
    this.t += dt;
    const m = settings.reducedMotion ? 0.3 : 1;
    this.flames.forEach((f, i) => {
      f.scaleY = 1 + Math.sin(this.t * (9 + i * 2.3) + i) * 0.12 * m + (Math.random() - 0.5) * 0.08 * m;
      f.scaleX = 1 + Math.sin(this.t * (6 + i)) * 0.06 * m;
    });
    this.glowImg.alpha = 0.5 + Math.sin(this.t * 7.3) * 0.04 * m + (Math.random() - 0.5) * 0.04 * m;
    const sway = audio.hymnPlaying ? 1 : 0;
    for (const s of this.sitters) s.o.y = s.y - Math.abs(Math.sin(this.t * 1.15 + s.ph)) * 2.5 * sway * m;
  }
}

/** Wait that a "Continue" button can cut short (used while the family sings). */
export function wait(scene: Phaser.Scene & { resumeWait?: () => void }, ms: number) {
  return new Promise<void>(res => {
    let done = false;
    const finish = () => { if (!done) { done = true; scene.resumeWait = undefined; res(); } };
    scene.resumeWait = finish;
    scene.time.delayedCall(ms, finish);
  });
}
