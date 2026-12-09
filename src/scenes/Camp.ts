// Night camp (both loops): the fire, the family, and two choices before sleep.
import * as Phaser from 'phaser';
import { audio } from '../audio';
import { G, settings, write } from '../state';
import { ENTRY_CHOICES, EVENTS, campActions, nightCost } from '../story';
import { card, clear, hud, journalPage, narrate, toast, updateHud } from '../ui';

export class Camp extends Phaser.Scene {
  private night = 1;
  private flames: Phaser.GameObjects.Image[] = [];
  private glowImg!: Phaser.GameObjects.Image;
  private sitters: { o: Phaser.GameObjects.Image; y: number; ph: number }[] = [];
  private singing = 0;
  private t = 0;

  constructor() { super('Camp'); }
  init(d: { night: number }) { this.night = d.night ?? 1; this.flames = []; this.sitters = []; this.singing = 0; }

  create() {
    clear();
    this.add.image(0, 0, 'camp').setOrigin(0, 0);
    this.add.image(215, 600, 'wagonNight').setOrigin(0.5, 1).setScale(1.05);
    this.add.image(130, 602, 'wheelNight').setScale(1.05);
    this.glowImg = this.add.image(520, 590, 'fireGlow').setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.55).setScale(1.6);
    const seat = (key: string, x: number, y: number, flip: boolean) => {
      const o = this.add.image(x, y, key).setOrigin(0.5, 1).setFlipX(flip);
      this.sitters.push({ o, y, ph: Math.random() * 6 });
    };
    seat('sitMan', 380, 640, false);
    seat('sitWoman', 440, 668, false);
    seat('sitBoy', 640, 650, true);
    seat('sitGirl', 692, 670, true);
    // logs and fire
    const logs = this.add.graphics();
    logs.fillStyle(0x2a1d15, 1); logs.fillRoundedRect(480, 622, 84, 12, 5); logs.fillRoundedRect(492, 616, 60, 10, 5);
    for (let i = 0; i < 3; i++) this.flames.push(this.add.image(508 + i * 14, 626, `flame${i % 2}`).setOrigin(0.5, 1).setBlendMode(Phaser.BlendModes.ADD));
    this.add.particles(522, 600, 'flake', {
      lifespan: 2600, speedY: { min: -60, max: -25 }, speedX: { min: -12, max: 12 },
      scale: { min: 0.15, max: 0.35 }, alpha: { start: 0.9, end: 0 }, tint: 0xffb060,
      frequency: settings.reducedMotion ? 400 : 120, blendMode: Phaser.BlendModes.ADD,
    });
    this.cameras.main.fadeIn(1400, 12, 16, 28);
    hud(this.night === 1 ? 'The river landing, night' : 'Sugar Creek, Iowa, night');
    audio.wind(0.35);
    audio.fire(true);
    this.run();
  }

  private async run() {
    await wait(this, 600);
    narrate(this.night === 1
      ? 'Night on the Illinois bank. Across the water, the ice creaks as it thickens.'
      : 'Snow on the tents at Sugar Creek. Too many campfires to count.', 4200);
    await wait(this, 4200);
    if (this.night === 2) {
      const ev = EVENTS.blanket;
      await card(ev.title, ev.body, ev.choices(), { kicker: ev.kicker });
      updateHud();
      await wait(this, 1200);
    }
    const acts = campActions(() => this.sing(), () => {});
    const picks = G.loop === 'A' ? 2 : 1;
    for (let n = 0; n < picks; n++) {
      const avail = acts.filter(a => !(a as any).used);
      let chosen = '';
      await card(n === 0 ? 'Before sleep' : 'One more thing', picks === 2 ? 'Choose two things to do by the fire tonight.' : 'Choose one thing to do by the fire tonight.',
        avail.map(a => ({ label: a.label, hint: a.hint, run: () => { chosen = a.id; (a as any).used = true; } })),
        { kicker: `Evening · ${n + 1} of ${picks}`, side: true });
      const a = acts.find(x => x.id === chosen)!;
      if (a.id === 'write') {
        await card('The journal', 'Hannah opens the journal on her knee. What does she write tonight?',
          ENTRY_CHOICES.map(e => ({ label: e.label, run: () => write(e.text) })), { kicker: 'Writing', side: true });
        toast('Hannah writes by the fire.');
      } else {
        toast(a.run());
        const lines: Record<string, [string, string]> = {
          mend: ['Thomas mended the wagon by firelight with frozen fingers and a borrowed awl.', 'Thomas spent the evening on the wagon tongue, which the ice cracked. He says it will hold. He said the same of the ice.'],
          tend: ['Rubbed Ruth’s hands warm and gave Samuel the last of the honey for his cough.', 'Samuel’s cough is no worse. Ruth slept. Small mercies, counted twice.'],
          share: ['We shared supper with the Hales. Thin soup made thicker by company.', 'Supper with the family in the next wagon, eleven of us around one kettle.'],
          sing: ['Someone brought out a fiddle and the camp sang. For a few verses nobody was cold.', 'We sang again tonight, and the next camp took up the same hymn, and the next. I could hear it go down the creek, fire by fire.'],
        };
        if (lines[a.id]) write(lines[a.id][this.night === 1 ? 0 : 1]);
      }
      updateHud();
      await wait(this, a.id === 'sing' ? Math.min(40000, (this.singing || 4) * 1000) : 1800);
    }
    toast(nightCost());
    updateHud();
    narrate('The fire burns down. Morning comes early in February.', 3200);
    await wait(this, 3400);
    audio.stopHymn();
    if (G.loop === 'A' && this.night === 1) {
      this.cameras.main.fadeOut(1200, 230, 232, 236);
      await wait(this, 1250);
      audio.fire(false);
      this.scene.start('Travel', { day: 2 });
    } else {
      audio.fire(false);
      this.cameras.main.fadeOut(1000, 20, 18, 16);
      await wait(this, 1050);
      this.finish();
    }
  }

  private sing() {
    this.singing = audio.hymn('camp');
    if (!this.singing) { this.singing = 6; toast('(Sound is off. The family sings a hymn by the fire.)'); }
    const skip = document.createElement('button');
    skip.className = 'skip'; skip.textContent = 'Continue';
    skip.addEventListener('click', () => { audio.stopHymn(); this.singing = 0.1; this.resumeWait?.(); skip.remove(); });
    document.getElementById('ui')!.appendChild(skip);
    this.time.delayedCall(this.singing * 1000, () => skip.remove());
  }
  resumeWait?: () => void;

  private finish() {
    journalPage(`Hannah Pryor’s journal`, G.loop === 'A'
      ? 'Two days, a mile of ice, and nine miles of Iowa mud frozen hard. The trail ahead is more than a thousand miles.'
      : 'One mile of ice. More than a thousand miles to go.', [
      { label: G.loop === 'A' ? 'Try loop B: walk the ice' : 'Try loop A: day and camp', run: () => { clear(); this.scene.start('Title'); setTimeout(() => (document.getElementById(G.loop === 'A' ? 'loopB' : 'loopA') as HTMLButtonElement | null)?.focus(), 1200); } },
      { label: 'Back to the title', run: () => { clear(); this.scene.start('Title'); } },
    ]);
  }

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
function wait(scene: Camp, ms: number) {
  return new Promise<void>(res => {
    let done = false;
    const finish = () => { if (!done) { done = true; scene.resumeWait = undefined; res(); } };
    scene.resumeWait = finish;
    scene.time.delayedCall(ms, finish);
  });
}
