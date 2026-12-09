// A burial by the trail. No choice here changes the numbers much. It is here so a death is felt,
// written down, and carried: the family walks on with one fewer, for the rest of the game.
import * as Phaser from 'phaser';
import { HIP, KIND_SCALE, Kind } from '../art';
import { audio } from '../audio';
import { startCurrent } from '../chapter';
import { G, alive, apply, person, write } from '../state';
import { card, clear, el, hud, narrate, toast, updateHud } from '../ui';
import { GROUND, SPEED, parallax, weather } from './common';
import { wait } from './Camp';

const KINDS: Record<string, Kind> = { thomas: 'man', hannah: 'woman', ellen: 'girl', samuel: 'boy' };

export class Burial extends Phaser.Scene {
  private id = '';
  resumeWait?: () => void;
  constructor() { super('Burial'); }
  init(d: { id: string }) { this.id = d.id; }

  create() {
    clear();
    this.time.timeScale = SPEED;
    const p = person(this.id);
    const month = /March/.test(G.date) ? 'thaw' : /April/.test(G.date) ? 'spring' : 'winter';
    const set = month === 'winter' ? ['sky', 'far', 'mid', 'road'] : month === 'thaw' ? ['skyThaw', 'farThaw', 'midThaw', 'roadThaw'] : ['skyRain', 'farSpring', 'midSpring', 'roadSpring'];
    parallax(this, [[set[0], 0], [set[1], 0], [set[2], 0], [set[3], 0]]).forEach((l, i) => (l.t.tilePositionX = 300 + i * 410));
    this.add.rectangle(0, 0, 1280, 720, 0x3a4048, 0.28).setOrigin(0, 0).setDepth(30);
    this.add.image(800, GROUND + 40, 'grave').setOrigin(0.5, 1).setDepth(8);
    // The family stands together at the graveside, facing it
    let x = 360;
    for (const id of ['thomas', 'hannah', 'ellen', 'samuel']) {
      if (!alive(id)) continue;
      const kind = KINDS[id], s = KIND_SCALE[kind];
      const key = id === 'hannah' && !alive('ruth') ? 'womanAlone' : kind;
      const y = GROUND + 26;
      this.add.image(x, y, key).setOrigin(0.5, 1).setDepth(14);
      for (const d of [-4, 4]) this.add.image(x + d * s, y - (170 - HIP[kind]) * s, `leg_${kind}`).setOrigin(0.5, 0).setScale(s).setDepth(13.9);
      x += id === 'hannah' ? 70 : 62;
    }
    if (month === 'winter') weather(this, 'snow', 0.4);
    else if (month === 'spring') weather(this, 'rain', 0.5);
    this.cameras.main.fadeIn(2200, 8, 8, 10);
    hud(`Beside the trail`);
    audio.wind(0.3);
    audio.rain(month === 'spring' ? 0.4 : 0);
    this.events.once('shutdown', () => audio.rain(0));
    // the board: name, age, date, cut with Thomas's knife
    const board = el('div', 'marker', `<b>${p.name.toUpperCase()} PRYOR</b><span>${p.age}</span><span>${(G.date || '').replace(/^\w+, /, '')}</span>`);
    board.setAttribute('aria-label', `Grave marker: ${p.name} Pryor, ${p.age}`);
    document.getElementById('ui')!.appendChild(board);
    this.run(p.id, p.name);
  }

  private async run(id: string, name: string) {
    await wait(this, 1800);
    audio.hymn('lament');
    toast(apply({ morale: -20 }));
    updateHud();
    narrate(`We buried ${name} beside the trail.`, 5000);
    await wait(this, 5600);
    const leave = id === 'ruth'
      ? [
        G.flags.quilt
          ? { label: 'Hannah’s red shawl', text: 'We wrapped Ruth in my red shawl, since the blue quilt went to the baby born in the snow. I do not regret the quilt. I want that written down. I do not regret it.' }
          : { label: 'Her blue quilt', text: 'We wrapped Ruth in her blue quilt. Thomas made the box from the tailboard of the wagon. She was eight months old and had four teeth and a laugh like her father’s.' },
        { label: 'A lock of Hannah’s hair', text: 'I cut a lock of my hair and put it in Ruth’s hand, so she would not be alone. Thomas says that is not how it works. He let me.' },
        { label: 'Only her name, cut deep', text: 'Thomas cut her name into the board as deep as the knife would go, so the rain would not take it. Ruth Pryor. I made him cut it twice.' },
      ]
      : id === 'samuel'
        ? [
          { label: 'His whittled ox', text: 'We buried Samuel with the wooden ox Thomas carved for him at Sugar Creek. He named it Brother Hale, to tease. I laughed then. I will again someday.' },
          { label: 'Thomas’s pocketknife', text: 'Thomas put his own pocketknife in Samuel’s hand. Samuel had asked for it every day since Nauvoo. He was eight.' },
          { label: 'Only his name, cut deep', text: 'Samuel Pryor, eight years. Thomas cut it into the board and then sat by it until the company was out of sight, and I sat with him.' },
        ]
        : [
          { label: 'Her shawl', text: 'We buried Ellen in her shawl. She carried Ruth in it across the ice. She was twelve, and she carried everyone.' },
          { label: 'Sister Pell’s letter, unsent', text: 'Ellen had written to Sister Pell at every camp and had nowhere to post it. I put the letters in with her. Someone should read them.' },
          { label: 'Only her name, cut deep', text: 'Ellen Pryor, twelve years. Samuel asked to cut the first letter himself. It is crooked. We left it crooked.' },
        ];
    await card(`What do you leave with ${name}?`, 'The company cannot wait long. Thomas has made the marker from a board of the wagon.',
      leave.map(l => ({ label: l.label, run: () => write(l.text) })), { kicker: 'Beside the trail' });
    await wait(this, 2200);
    narrate('The company is moving. You go on, one fewer.', 4200);
    await wait(this, 4600);
    document.querySelector('.marker')?.remove();
    G.toBury.shift();
    this.cameras.main.fadeOut(1800, 8, 8, 10);
    await wait(this, 1850);
    audio.stopHymn();
    startCurrent(this);
  }
}
