// PLAYABLE TEST, act 1 scene 4: "The ice", lived rather than read. Dawn, 25 February 1846.
// Beats: the rule of the ice (poles ahead, wagons far apart, a boom on the first step); walking in the
// tracks (step off and the ice goes grey and cracks, Ruth cries, hold still to hush her); the squall
// (the children vanish; follow Samuel's prints before the snow fills them); the break (the Lunds' wagon
// drops, Jens in the water, cracks running at the children); the crawl (too fast and Hannah goes
// through: replay from the start of the crawl); the reach (too slow and Jens is lost, for good);
// the shore, without words. Words appear only as footprints, in the one quiet stretch on the bank.
import * as THREE from 'three';
import { audio } from '../src/audio';
import { settings } from '../src/state';
import { caption } from '../src/ui';
import { RIVER_E, height, nauvoo, pathZ, sky, stakes, terrain, trees } from './world';
import { Person, Ribbon, person, stride, wagon, walkTeam, Wagon } from './figures';
import { Painter } from './post';

const params = new URLSearchParams(location.search);
const ui = document.getElementById('ui')!;
const h = (tag: string, cls = '', html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
const FAST = params.has('fast');

// ---------- renderer, scene, dawn ----------
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
const DPR = Math.min(window.devicePixelRatio || 1, params.has('dpr') ? Number(params.get('dpr')) : 1.5);
renderer.setPixelRatio(DPR); renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
const fogClear = { near: 50, far: 460 };
const fog = new THREE.Fog(new THREE.Color('#c9c8cc'), fogClear.near, fogClear.far); scene.fog = fog;
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 1200);
const sunDir = new THREE.Vector3(1, 0.09, 0.35).normalize();
scene.add(new THREE.HemisphereLight('#b8c2d8', '#e8dccb', 1.6));
const sun = new THREE.DirectionalLight('#ffcf9e', 1.9);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 260 });
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target, sky(sunDir), terrain(), nauvoo(), stakes());
scene.add(trees(150, i => { const x = RIVER_E + 14 + (i * 37 % 140), z = -190 + (i * 53 % 380); return [x + Math.sin(i) * 6, z]; }));
scene.add(trees(60, i => { const x = -12 - (i * 29 % 70), z = -200 + (i * 71 % 400); return Math.abs(z + 18) < 30 && x < -60 ? null : (Math.abs(z - pathZ(x)) < 8 ? null : [x, z]); }));
const painter = new Painter(renderer, Math.floor(innerWidth * DPR), Math.floor(innerHeight * DPR));
const style = params.has('style') ? Number(params.get('style')) : 4;
const ground = (x: number, z: number) => height(x, z);

// ---------- people ----------
const hannah = person('woman', { coat: '#3d4a5c', accent: '#6a5a4a', baby: true });
const thomas = person('man', { coat: '#3a332e', accent: '#7a5a3a' });
const ellen = person('girl', { coat: '#6d5a7a', accent: '#c9a25a' });
const samuel = person('boy', { coat: '#5a6a4a', accent: '#a65a3a' });
const kirsten = person('woman', { coat: '#1f1d1d', accent: '#2a2626' });
const anna = person('girl', { coat: '#3a3436', accent: '#5a4a44' });
const jens = person('boy', { coat: '#4a4038', accent: '#6a5a44' });
const per = person('boy', { coat: '#5a5048', accent: '#7a6a58' }); per.g.scale.setScalar(0.75);
const poleMen = [person('man', { coat: '#2f3236', accent: '#444' }), person('man', { coat: '#4a3d33', accent: '#444' })];
const rescuer = person('man', { coat: '#3b4048', accent: '#555' });
[hannah, thomas, ellen, samuel, kirsten, anna, jens, per, rescuer, ...poleMen].forEach(p => scene.add(p.g));
poleMen.forEach(p => { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 3.2, 5), new THREE.MeshLambertMaterial({ color: '#4d3d2c' })); pole.rotation.x = 1.15; pole.position.set(0.25, 1.1, 1.1); p.g.add(pole); });
// Hannah's shawl corner; Kirsten wears Anders's blue scarf until she gives it
const shawlMat = new THREE.MeshLambertMaterial({ color: '#6a5a4a', side: THREE.DoubleSide });
let hRibbon = new Ribbon(5, 0.09, 0.24, shawlMat); scene.add(hRibbon.mesh);
const blueMat = new THREE.MeshLambertMaterial({ color: '#2e3a52', side: THREE.DoubleSide });
const kRibbon = new Ribbon(8, 0.1, 0.28, blueMat); scene.add(kRibbon.mesh);

const pryorWagon = wagon(0), lundWagon = wagon(1);
scene.add(pryorWagon.g, lundWagon.g);
// the rest of the company, fifty yards apart
const others: { w: Wagon; d: number; walker: Person }[] = [];
for (const d of [62, 108, -58]) { const w = wagon(1), walker = person('man', { coat: '#2f3236', accent: '#555' }); scene.add(w.g, walker.g); others.push({ w, d, walker }); }

// ---------- ice effects ----------
const holeMat = new THREE.MeshLambertMaterial({ color: '#10161c' });
const hole = new THREE.Mesh(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), holeMat); hole.visible = false; scene.add(hole);
const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.07, 5, 28).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#dfe6ee' })); hole.add(rim);
for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.25 + Math.random() * 0.2, 0.06, 0.15 + Math.random() * 0.1), new THREE.MeshLambertMaterial({ color: '#cfd9e4' })); const a = i / 7 * 6.28; m.position.set(Math.cos(a) * 0.97, 0.03, Math.sin(a) * 0.97); m.rotation.set(Math.random() * 0.6 - 0.3, Math.random() * 3, Math.random() * 0.5 - 0.25); hole.add(m); }
// grey wet ice under Hannah when she strays or presses too hard
const wetMat = new THREE.MeshLambertMaterial({ color: '#4d5864', transparent: true, opacity: 0, depthWrite: false });
const wet = new THREE.Mesh(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), wetMat); scene.add(wet);
const crackMat = new THREE.MeshLambertMaterial({ color: '#1b2026' });
const cracks: { m: THREE.Mesh; len: number; grow: number }[] = [];
function crackFrom(x: number, z: number, toX: number, toZ: number, n: number, speed: number, spread = 0.9) {
  for (let i = 0; i < n; i++) {
    const ang = Math.atan2(toX - x, toZ - z) + (Math.random() - 0.5) * spread;
    const len = Math.max(0.6, Math.hypot(toX - x, toZ - z) * (0.7 + Math.random() * 0.4));
    const g = new THREE.BoxGeometry(0.05, 0.02, 1); g.translate(0, 0, 0.5);
    const m = new THREE.Mesh(g, crackMat); m.position.set(x, ground(x, z) + 0.03, z); m.rotation.y = ang; m.scale.z = 0.01;
    scene.add(m); cracks.push({ m, len, grow: speed * (0.8 + Math.random() * 0.4) });
  }
}
function spider(x: number, z: number) { for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28 + Math.random() * 0.5; crackFrom(x, z, x + Math.sin(a) * 1.8, z + Math.cos(a) * 1.8, 1, 3, 0.2); } }
// Samuel's boot prints in the squall
const PR = 90;
const prints = new THREE.InstancedMesh(new THREE.CircleGeometry(0.08, 6).rotateX(-Math.PI / 2).scale(0.8, 1, 1.7), new THREE.MeshLambertMaterial({ color: '#2a2622' }), PR);
prints.count = 0; prints.frustumCulled = false; scene.add(prints);
const printPos: THREE.Vector3[] = [], printYaw: number[] = [];

// snow, heavier in the squall
function flakeTex() { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d')!; const g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); }
const SN = 1600, snowGeo = new THREE.BufferGeometry(), snowPos = new Float32Array(SN * 3);
for (let i = 0; i < SN; i++) { snowPos[i * 3] = (Math.random() - 0.5) * 60; snowPos[i * 3 + 1] = Math.random() * 25; snowPos[i * 3 + 2] = (Math.random() - 0.5) * 60; }
snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
const snowMat = new THREE.PointsMaterial({ color: '#fff', size: 0.08, transparent: true, opacity: 0.8, depthWrite: false, map: flakeTex(), alphaTest: 0.05 });
const snow = new THREE.Points(snowGeo, snowMat); snow.frustumCulled = false; scene.add(snow);

// ---------- footprints that become words (the quiet stretch on the bank) ----------
const WORDS = ['Fifty yards apart,', 'Thomas says,', 'so the ice carries', 'one weight at a time.', 'I keep the children', 'closer than that.'];
const wordMeshes: { m: THREE.Mesh; born: number }[] = [];
let wordI = 0, wordLastX = -99, fontReady = false;
(document as any).fonts?.load('48px "Homemade Apple"').then(() => (fontReady = true)).catch(() => (fontReady = true));
setTimeout(() => (fontReady = true), 4000);
function stampWord(text: string, x: number, z: number, face: number) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 160;
  const g = c.getContext('2d')!; g.fillStyle = '#000'; g.font = '68px "Homemade Apple", cursive'; g.textBaseline = 'middle'; g.strokeStyle = '#000'; g.lineWidth = 3; g.strokeText(text, 20, 86); g.fillText(text, 20, 86);
  const tex = new THREE.CanvasTexture(c); tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.53).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false }));
  // the line lies across her path, so it reads left to right from behind her
  m.position.set(x, ground(x, z) + 0.04, z); m.rotation.y = face - Math.PI;
  scene.add(m); wordMeshes.push({ m, born: S.t });
}

// ---------- page frame, controls ----------
ui.appendChild(h('div', 'pageframe'));
ui.appendChild(h('div', 'pdate', 'Wednesday 25th February 1846.'));
const reachBtn = h('button', 'reach', 'Reach<small>hold</small><i></i>') as HTMLButtonElement; reachBtn.type = 'button'; ui.appendChild(reachBtn);
const hint = h('div', 'hint', matchMedia('(pointer: coarse)').matches ? 'Left thumb: walk · right thumb: look' : 'W A S D: walk · drag the mouse: look · hold Space to reach'); ui.appendChild(hint);
const stickEl = h('div', 'stick', '<i></i>'); ui.appendChild(stickEl);
const fade = h('div', 'fade'); ui.appendChild(fade);
const dark = h('div', 'fade'); dark.style.background = '#05070a'; ui.appendChild(dark);

// ---------- voices (Hannah only, synthesized, an experiment) and a heartbeat ----------
async function loadVoice(name: string) {
  const c = audio.ctx; if (!c) return;
  try { const r = await fetch(`./audio/${name}.mp3`); (audio as any).buffers[name] = await c.decodeAudioData(await r.arrayBuffer()); } catch { /* go on without */ }
}
function heartbeat(vol: number) {
  const c = audio.ctx; if (!c || !settings.sound) return;
  for (const [dt, f] of [[0, 62], [0.18, 52]] as [number, number][]) {
    const t = c.currentTime + dt, o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(30, t + 0.16);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + 0.25);
  }
}

// ---------- state ----------
type Phase = 'start' | 'bank' | 'cross' | 'squall' | 'cross2' | 'break' | 'through' | 'shore' | 'lost' | 'end';
const S = {
  phase: 'start' as Phase, t: 0, pt: 0, hx: -29, hz: pathZ(-29) - 1.2, hvx: 0, hvz: 0, hFace: Math.PI / 2,
  yaw: Math.PI / 2, pitch: 0.16, lookIdle: 9, shake: 0,
  crying: false, still: 0, strayCool: 0, strays: 0,
  kidsX: 0, kidsZ: 0,
  holeX: 0, holeZ: 0, holeR: 0, jensT: 0, dipped: false,
  stress: 0, crawling: false, check: null as null | { x: number; z: number; jensT: number },
  reach: 0, reaching: false, slipped: false, saved: '' as '' | 'hannah' | 'other' | 'lost',
  rescueT: -1, kneel: 0, beatIn: 0, wentToKids: false,
  pryorS: 0, lundS: -31, lundSink: 0, handShot: 0, priv: 0, throughs: 0,
};
(window as any).__ice = S; (window as any).__pathZ = pathZ;

// ---------- input ----------
const keys: Record<string, boolean> = {};
addEventListener('keydown', e => { if (e.repeat) return; keys[e.code] = true; if (e.code === 'Space' || e.code === 'KeyE') { e.preventDefault(); startReach(); } });
addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'Space' || e.code === 'KeyE') stopReach(); });
const stick = { id: -1, ox: 0, oy: 0, x: 0, y: 0 }, look = { id: -1, x: 0, y: 0 };
const cv = renderer.domElement;
cv.addEventListener('pointerdown', e => {
  if (e.pointerType === 'touch' && e.clientX < innerWidth * 0.45 && stick.id < 0) {
    Object.assign(stick, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 });
    stickEl.style.display = 'block'; stickEl.style.left = `${e.clientX}px`; stickEl.style.top = `${e.clientY}px`;
  } else if (look.id < 0) Object.assign(look, { id: e.pointerId, x: e.clientX, y: e.clientY });
  cv.setPointerCapture(e.pointerId);
});
cv.addEventListener('pointermove', e => {
  if (e.pointerId === stick.id) {
    let dx = e.clientX - stick.ox, dy = e.clientY - stick.oy; const d = Math.hypot(dx, dy), R = 50;
    if (d > R) { dx *= R / d; dy *= R / d; }
    stick.x = dx / R; stick.y = dy / R; (stickEl.firstChild as HTMLElement).style.transform = `translate(${dx}px,${dy}px)`;
  } else if (e.pointerId === look.id) {
    S.yaw -= (e.clientX - look.x) * 0.0055; S.pitch = THREE.MathUtils.clamp(S.pitch + (e.clientY - look.y) * 0.004, -0.4, 1.1);
    look.x = e.clientX; look.y = e.clientY; S.lookIdle = 0;
  }
});
const up = (e: PointerEvent) => {
  if (e.pointerId === stick.id) { stick.id = -1; stick.x = stick.y = 0; stickEl.style.display = 'none'; (stickEl.firstChild as HTMLElement).style.transform = ''; }
  if (e.pointerId === look.id) look.id = -1;
};
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
reachBtn.addEventListener('pointerdown', e => { e.preventDefault(); reachBtn.setPointerCapture(e.pointerId); startReach(); });
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) reachBtn.addEventListener(ev, () => stopReach());
reachBtn.addEventListener('contextmenu', e => e.preventDefault());

const holeDist = () => Math.hypot(S.hx - S.holeX, S.hz - S.holeZ) - S.holeR;
const canReach = () => S.phase === 'break' && !S.saved && holeDist() < 2.3;
function startReach() { if (canReach()) { S.reaching = true; reachBtn.classList.add('on'); } }
function stopReach() { if (S.reaching) { S.reaching = false; reachBtn.classList.remove('on'); } }

// ---------- start ----------
const start = h('div', 'start', `<div class="card"><div class="k">Playable test · act 1, scene 4</div><h1>The Ice</h1>
  <p>Dawn, 25 February 1846. You are Hannah Pryor, with Ruth on one arm.</p>
  <ul><li>Walk with your left thumb (W A S D). Look with your right (drag the mouse).</li><li>Sound on, if you can. About five minutes.</li></ul>
  <button class="btn" type="button">Begin</button></div>`);
ui.appendChild(start);
start.querySelector('button')!.addEventListener('click', () => {
  audio.unlock(); audio.setMuted(!settings.sound); audio.loadSamples(); audio.wind(0.3);
  loadVoice('h_count'); loadVoice('h_hush');
  start.remove(); S.phase = 'bank'; S.pt = 0;
  setTimeout(() => (hint.style.opacity = '0'), 14000);
});

// ---------- beats ----------
function boom(big = 1) { audio.groan(); S.shake = Math.max(S.shake, 0.35 * big); }
function startSquall() {
  S.phase = 'squall'; S.pt = 0; audio.wind(0.95); caption('wind', 'Wind and snow, sideways', 4000);
  // the children are gone in the white; Samuel's prints lead to them, filling with snow
  const fromX = ellen.g.position.x, fromZ = ellen.g.position.z;
  S.kidsX = S.hx + 26; S.kidsZ = pathZ(S.kidsX) + 5.5;          // they drifted off the ruts, downwind
  printPos.length = 0; printYaw.length = 0;
  const dx = S.kidsX - fromX, dz = S.kidsZ - fromZ, n = Math.min(PR, Math.floor(Math.hypot(dx, dz) / 0.42)), yaw = Math.atan2(dx, dz);
  for (let i = 0; i < n; i++) {
    const k = i / n, side = i % 2 ? 0.13 : -0.13;
    const x = fromX + dx * k + Math.sin(i * 0.37) * 0.6 + Math.cos(yaw) * side, z = fromZ + dz * k - Math.sin(yaw) * side;
    printPos.push(new THREE.Vector3(x, ground(x, z) + 0.035, z)); printYaw.push(yaw + Math.sin(i * 0.37) * 0.3);
  }
  prints.count = printPos.length;
  place(ellen.g, S.kidsX, S.kidsZ + 0.5, -Math.PI / 2); place(samuel.g, S.kidsX + 0.3, S.kidsZ - 0.5, -Math.PI / 2);
}
function endSquall() { S.phase = 'cross2'; S.pt = 0; audio.wind(0.35); }

function breakThrough() {
  S.phase = 'break'; S.pt = 0; S.jensT = 0;
  S.holeX = S.lundS - 1.4; S.holeZ = pathZ(S.lundS) - 5.5 + 2.2; S.holeR = 0.2;
  hole.position.set(S.holeX, ground(S.holeX, S.holeZ) + 0.07, S.holeZ); hole.visible = true;
  boom(2.5); audio.crackle(2.4); setTimeout(() => audio.crackle(2.6), 450); setTimeout(() => audio.moo(0.9), 300); setTimeout(() => audio.moo(0.8), 1400); setTimeout(() => audio.woodCreak(0.8), 200);
  caption('break', 'A crack like a gunshot behind you', 3500);
  setTimeout(() => caption('kirsten', 'Kirsten screams Jens’s name', 4000), 700);
  const fx = new THREE.Vector3(Math.sin(S.hFace), 0, Math.cos(S.hFace));
  S.kidsX = S.hx + fx.x * 7; S.kidsZ = S.hz + fx.z * 7;
  crackFrom(S.holeX, S.holeZ, S.hx, S.hz, 3, 1.4);
  setTimeout(() => { crackFrom(S.hx + fx.x * 1.5, S.hz + fx.z * 1.5, S.kidsX, S.kidsZ, 4, 0.6); audio.crackle(1.6); }, 1200);
  setTimeout(() => { if (S.phase === 'break') { audio.play('h_count', { vol: 0.9, wet: 0.05 }); caption('hannah', 'Hannah counts under her breath', 3500); } }, 2600);
  place(rescuer.g, S.holeX - 16, S.holeZ + 5, Math.PI / 2);
  turnTo = 1.8;
}

function goThrough() {
  // too fast on sagging ice: she goes in with Ruth. Then back to the start of the crawl.
  S.phase = 'through'; S.throughs++; S.reaching = false; reachBtn.classList.remove('on', 'show');
  boom(2); audio.crackle(3); caption('ice', 'The ice gives way under you', 2500);
  dark.style.transition = 'opacity .25s'; dark.style.opacity = '1';
  setTimeout(() => {
    const c = S.check!;
    S.hx = c.x; S.hz = c.z; S.jensT = c.jensT; S.stress = 0; S.kneel = 0; S.hvx = S.hvz = 0; S.reach = 0;
    S.phase = 'break'; S.yaw = Math.atan2(S.holeX - S.hx, S.holeZ - S.hz);
    dark.style.transition = 'opacity 1.4s'; dark.style.opacity = '0';
  }, 2600);
}

function toShore() {
  S.phase = 'shore'; fade.style.transition = 'opacity 1.6s'; fade.style.opacity = '1';
  reachBtn.classList.remove('show');
  setTimeout(() => {
    hole.visible = false; wet.visible = false; cracks.forEach(c => (c.m.visible = false)); prints.count = 0;
    S.pryorS = RIVER_E + 30; S.lundS = RIVER_E + 24; S.lundSink = 0; S.kneel = 0; S.stress = 0;
    lundWagon.g.rotation.set(0, 0, 0);
    S.hx = RIVER_E + 16; S.hz = pathZ(RIVER_E) - 1; S.hFace = Math.PI / 2 + 0.6; S.yaw = S.hFace - 0.9; S.pitch = 0.05;
    hannah.g.rotation.x = 0; kirsten.g.rotation.x = 0; kirsten.body.rotation.x = 0;
    place(kirsten.g, S.hx + 1.5, S.hz + 1.2, -1);
    camera.position.set(S.hx - 3, ground(S.hx, S.hz) + 1.6, S.hz - 3.5);
    fade.style.opacity = '0'; S.pt = 0; audio.wind(0.25);
    if (S.saved === 'hannah') { S.handShot = 1; setTimeout(giveScarf, 3200); setTimeout(() => { S.handShot = 0; S.pt = 0; S.priv = 0; }, 6500); }
  }, 1800);
}
function giveScarf() {
  kRibbon.mesh.visible = false;
  scene.remove(hRibbon.mesh); hRibbon = new Ribbon(9, 0.1, 0.3, blueMat); scene.add(hRibbon.mesh);
}
function ending() {
  if (S.phase === 'end') return;
  S.phase = 'end';
  const lines = { hannah: 'Jens lived.', other: 'Jens lived. Someone else reached him.', lost: 'Jens Lund, 1836–1846.' } as Record<string, string>;
  const card = h('div', 'end', `<div class="card"><h2>${lines[S.saved] || ''}</h2>
    <p style="font-size:15px;color:#555">${S.throughs ? `The ice took you ${S.throughs > 1 ? `${S.throughs} times` : 'once'}. ` : ''}${S.priv >= 2 ? 'You saw Kirsten when she thought no one could.' : ''}</p>
    <div class="row"><button class="btn" id="again" type="button">Cross again</button><button class="btn ghost" id="stay" type="button">Stay</button></div></div>`);
  ui.appendChild(card);
  card.querySelector('#again')!.addEventListener('click', () => location.reload());
  card.querySelector('#stay')!.addEventListener('click', () => card.remove());
}

// ---------- the frame ----------
const tmp = new THREE.Vector3(), wind = new THREE.Vector3(), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), SC = new THREE.Vector3();
let last = performance.now(), fps = 60, creakIn = 3, pryorDist = 0, lundDist = 0, turnTo = 0;
function place(o: THREE.Object3D, x: number, z: number, face: number, sink = 0) { o.position.set(x, ground(x, z) - sink, z); o.rotation.y = face; }
const faceTo = (p: Person, x: number, z: number, dt: number, rate = 6) => { const want = Math.atan2(x - p.g.position.x, z - p.g.position.z); let d = want - p.g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); p.g.rotation.y += d * Math.min(1, dt * rate); };
function walkTo(p: Person, x: number, z: number, speed: number, dt: number) {
  const px = p.g.position.x, pz = p.g.position.z, dx = x - px, dz = z - pz, d = Math.hypot(dx, dz);
  const sp = d > 0.25 ? Math.min(speed, d * 1.5) : 0;
  if (d > 0.01) { const nx = px + (dx / d) * sp * dt, nz = pz + (dz / d) * sp * dt; p.g.position.set(nx, ground(nx, nz), nz); }
  if (sp > 0.2) faceTo(p, x, z, dt); stride(p, dt, sp); return d;
}
// starting places
place(ellen.g, S.hx + 6, S.hz + 1, Math.PI / 2); place(samuel.g, S.hx + 6.5, S.hz - 0.6, Math.PI / 2);
place(thomas.g, 8, pathZ(8) - 1.3, Math.PI / 2);
place(kirsten.g, S.lundS + 4, pathZ(S.lundS) - 7, Math.PI / 2); place(anna.g, S.lundS + 3, pathZ(S.lundS) - 8, Math.PI / 2);
place(per.g, S.lundS + 3.5, pathZ(S.lundS) - 7.5, Math.PI / 2); place(jens.g, S.lundS - 1.2, pathZ(S.lundS) - 3.9, Math.PI / 2);
poleMen.forEach((p, i) => place(p.g, 24 + i * 3, pathZ(24) + (i ? 1.6 : -1.6), Math.PI / 2));
place(rescuer.g, -40, pathZ(-40) - 6, Math.PI / 2);

function frame(now: number) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now; fps = fps * 0.95 + (1 / Math.max(dt, 1e-3)) * 0.05;
  S.t += dt; S.pt += dt;
  const P = S.phase, onIce = P === 'cross' || P === 'squall' || P === 'cross2';

  // --- input ---
  let ix = 0, iz = 0;
  if (keys.KeyW || keys.ArrowUp) iz += 1; if (keys.KeyS || keys.ArrowDown) iz -= 1;
  if (keys.KeyA || keys.ArrowLeft) ix -= 1; if (keys.KeyD || keys.ArrowRight) ix += 1;
  if (stick.id >= 0) { ix += stick.x; iz -= stick.y; }
  let il = Math.hypot(ix, iz); if (il > 1) { ix /= il; iz /= il; il = 1; }
  const free = P === 'bank' || onIce || P === 'break' || (P === 'shore' && !S.handShot) || P === 'end';
  if (!free || S.reaching) { ix = iz = 0; il = 0; }

  // --- wagons keep their distance: Thomas ahead, the Lunds behind ---
  const moving = P === 'bank' || onIce;
  const pv = moving ? THREE.MathUtils.clamp((Math.max(S.hx, 0) + 16 - S.pryorS) * 0.6, 0, 1.8) : 0;
  S.pryorS += pv * dt; pryorDist += pv * dt;
  const pz = pathZ(S.pryorS) + 1.2;
  place(pryorWagon.g, S.pryorS, pz, Math.atan2(1, pathZ(S.pryorS + 1) - pathZ(S.pryorS))); walkTeam(pryorWagon, dt, pv, pryorDist);
  const lv = moving ? THREE.MathUtils.clamp((S.hx - 13 - S.lundS) * 0.6, 0, 1.8) : 0;
  S.lundS += lv * dt; lundDist += lv * dt;
  const onShore = P === 'shore' || (P === 'end' && S.saved !== 'lost');
  const lz = pathZ(S.lundS) - (onShore ? 0.6 : 5.5);
  if (P === 'break' || P === 'through' || P === 'lost') S.lundSink = Math.min(0.55, S.lundSink + dt * 0.3);
  place(lundWagon.g, S.lundS, lz, Math.atan2(1, pathZ(S.lundS + 1) - pathZ(S.lundS)), S.lundSink);
  if (!onShore) { lundWagon.g.rotation.z = (S.lundSink / 0.55) * 0.22; lundWagon.g.rotation.x = -(S.lundSink / 0.55) * 0.14; }
  // the Lunds' oxen thrash while the wagon drags at them
  walkTeam(lundWagon, dt, P === 'break' && !S.saved ? 3.5 : lv, lundDist + (P === 'break' ? S.t * 2 : 0));
  for (const o of others) {
    const s = S.pryorS + o.d, z = pathZ(s) + (o.d > 0 ? 1.2 : -0.6), f = Math.atan2(1, pathZ(s + 1) - pathZ(s));
    place(o.w.g, s, z, f); walkTeam(o.w, dt, pv, pryorDist); place(o.walker.g, s + 5.6, z - 1.35, f); stride(o.walker, dt, pv);
  }
  poleMen.forEach((p, i) => { if (moving) { const tx = Math.max(24, S.pryorS + 18) + i * 3; walkTo(p, tx, pathZ(tx) + (i ? 1.6 : -1.6), 1.6, dt); p.body.rotation.x = 0.15 + Math.max(0, Math.sin(S.t * 2.2 + i)) * 0.12; } });
  if (moving && P !== 'bank') walkTo(thomas, S.pryorS + 5.6, pz - 1.35, 2.2, dt);
  // on the bank Thomas waits at the edge with one hand up: wait, and keep apart
  if (P === 'bank') { faceTo(thomas, S.hx, S.hz, dt); thomas.arms[1].rotation.x += (-2.6 - thomas.arms[1].rotation.x) * Math.min(1, dt * 4); }
  else thomas.arms[1].rotation.x += (0 - thomas.arms[1].rotation.x) * Math.min(1, dt * 4);

  // --- Hannah ---
  const hd = P === 'break' ? holeDist() : 99;
  const crawl = P === 'break' && hd < 5 && !S.saved;
  if (crawl && !S.crawling) { S.crawling = true; if (!S.check) { S.check = { x: S.hx, z: S.hz, jensT: S.jensT }; audio.crackle(1.4); caption('ice', 'The ice creaks and sags under you', 3000); } }
  if (!crawl) S.crawling = false;
  const strayDist = onIce ? Math.abs(S.hz - pathZ(S.hx)) : 0;
  const heavy = S.crying ? 0.25 : 1;
  const speed = (crawl ? 0.75 : P === 'break' ? 2.2 : P === 'squall' ? 1.5 : P === 'bank' ? 1.3 : 1.8) * heavy;
  const cf = new THREE.Vector3(Math.sin(S.yaw), 0, Math.cos(S.yaw)), cr = new THREE.Vector3(-cf.z, 0, cf.x);
  const want = cf.clone().multiplyScalar(iz).addScaledVector(cr, ix).multiplyScalar(speed);
  S.hvx += (want.x - S.hvx) * Math.min(1, dt * 4); S.hvz += (want.z - S.hvz) * Math.min(1, dt * 4);
  let nx = S.hx + S.hvx * dt, nz = S.hz + S.hvz * dt;
  if (P === 'break' && Math.hypot(nx - S.holeX, nz - S.holeZ) < S.holeR + 0.6) { nx = S.hx; nz = S.hz; }
  // the bank: Thomas holds her back until the wagon ahead is well out
  if (P === 'bank' && S.pryorS < 14) nx = Math.min(nx, 0.2);
  S.hx = THREE.MathUtils.clamp(nx, -30, RIVER_E + 80); S.hz = THREE.MathUtils.clamp(nz, -140, 140);
  const hs = Math.hypot(S.hvx, S.hvz);
  if (hs > 0.15) { const target = Math.atan2(S.hvx, S.hvz); let d = target - S.hFace; d = Math.atan2(Math.sin(d), Math.cos(d)); S.hFace += d * Math.min(1, dt * 8); }
  if (crawl && hd < 3) { const tf = Math.atan2(S.holeX - S.hx, S.holeZ - S.hz); let d = tf - S.hFace; d = Math.atan2(Math.sin(d), Math.cos(d)); S.hFace += d * Math.min(1, dt * 4); }
  S.kneel += ((crawl ? 1 : 0) - S.kneel) * Math.min(1, dt * 3);
  place(hannah.g, S.hx, S.hz, S.hFace, S.kneel * 0.12); hannah.g.rotation.x = S.kneel * 1.3;
  stride(hannah, dt, hs * (1 - S.kneel * 0.6), true);
  const freeArm = hannah.arms[1];
  freeArm.rotation.x += ((S.reaching ? -2.7 : -1.0) - freeArm.rotation.x) * Math.min(1, dt * 6);
  freeArm.rotation.z += ((S.reaching ? 0 : -0.5) - freeArm.rotation.z) * Math.min(1, dt * 6);
  if (hs > 0.3 && Math.random() < dt * 2.2) audio.crunch(0.04);

  // --- the bank: one quiet stretch, and footprints become words ---
  if (P === 'bank') {
    if (fontReady && wordI < WORDS.length && hs > 0.5 && S.hx - wordLastX > 3.0 && S.hx < -1) {
      const back = 1.0; stampWord(WORDS[wordI++], S.hx - Math.sin(S.hFace) * back, S.hz - Math.cos(S.hFace) * back, S.hFace); wordLastX = S.hx;
    }
    if (S.hx > 0.15 && S.pryorS >= 14) { S.phase = 'cross'; S.pt = 0; boom(1); caption('ice', 'The ice booms under your first step', 3500); }
  }
  for (const w of wordMeshes) { const a = S.t - w.born; (w.m.material as THREE.MeshBasicMaterial).opacity = Math.min(1, a / 0.8) * (a > 14 ? Math.max(0, 1 - (a - 14) / 3) : 1); }

  // --- walking in the tracks ---
  S.strayCool -= dt;
  if (onIce && P !== 'squall' && !(P === 'cross2' && S.pt < 8) && !S.crying && strayDist > 3.2 && S.strayCool < 0) {
    S.crying = true; S.still = 0; S.strays++; spider(S.hx, S.hz); audio.crackle(2); boom(1);
    wet.visible = true; wet.position.set(S.hx, ground(S.hx, S.hz) + 0.02, S.hz); wet.scale.setScalar(1.6); wetMat.opacity = 0.75;
    caption('ice', 'The ice cracks around your feet', 3000);
    setTimeout(() => caption('ruth', 'Ruth wakes and screams', 3500), 500);
  }
  if (S.crying) {
    S.still = il < 0.1 ? S.still + dt : 0;
    if (Math.random() < dt * 0.4) caption('ruth', 'Ruth cries', 2500);
    if (S.still > 2.2) { S.crying = false; S.strayCool = 4; audio.play('h_hush', { vol: 0.9, wet: 0.05 }); caption('hannah', 'Hannah hushes Ruth', 3000); }
  }
  if (!S.crying && P !== 'break') wetMat.opacity = Math.max(0, wetMat.opacity - dt * 0.08);

  // --- the children ahead, until the squall takes them ---
  if (P === 'bank' || P === 'cross' || P === 'cross2') {
    walkTo(ellen, S.hx + 5, S.hz + 1.1, 2.4, dt); walkTo(samuel, S.hx + 5.6, S.hz - 0.7, 2.6, dt);
  }
  if (P === 'cross' && (S.hx > (FAST ? 14 : 52) || S.pt > 70)) startSquall();
  if (P === 'squall') {
    const k = Math.min(1, S.pt / 2);
    fog.near = THREE.MathUtils.lerp(fogClear.near, 1, k); fog.far = THREE.MathUtils.lerp(fogClear.far, 18, k); painter.mist.set(3, 24, k * 0.97);
    // the prints fill with snow, the oldest first
    for (let i = 0; i < printPos.length; i++) {
      const life = 1 - THREE.MathUtils.clamp((S.pt - 6 - (i / printPos.length) * 16) / 6, 0, 1);
      Q.setFromAxisAngle(UP, printYaw[i]); SC.set(Math.max(0.001, life), 1, Math.max(0.001, life));
      M4.compose(printPos[i], Q, SC); prints.setMatrixAt(i, M4);
    }
    prints.instanceMatrix.needsUpdate = true;
    faceTo(ellen, S.hx, S.hz, dt); faceTo(samuel, S.hx, S.hz, dt);
    if (Math.random() < dt * 0.2) audio.crackle(1.2);
    if (S.pt > 5 && Math.random() < dt * 0.15) caption('ellen', 'Somewhere ahead, Ellen calls “Mama?”', 2500);
    if (Math.hypot(S.hx - S.kidsX, S.hz - S.kidsZ) < 2.8) endSquall();
  }
  if (P === 'cross2') {
    const k = Math.min(1, S.pt / 6); fog.near = THREE.MathUtils.lerp(1, fogClear.near, k); fog.far = THREE.MathUtils.lerp(18, fogClear.far, k); painter.mist.set(3 + k * 200, 24 + k * 300, 0.97 * (1 - k));
    if (S.pt > 1) prints.count = 0;
    if (S.pt > (FAST ? 4 : 16) && S.hx > S.lundS + 8) breakThrough();
  }
  if (onIce || P === 'bank') {
    walkTo(kirsten, S.lundS + 4.5, lz - 2.2, 2.2, dt); walkTo(anna, S.lundS + 3.4, lz - 3.1, 2.2, dt);
    walkTo(per, S.lundS + 3.8, lz - 2.6, 2.2, dt); walkTo(jens, S.lundS - 1.2, lz + 1.6, 2.2, dt);
    if (onIce && (creakIn -= dt) < 0) { if (Math.random() < 0.5) boom(0.6); else audio.woodCreak(0.12); creakIn = 5 + Math.random() * 6; }
  }

  // --- the break ---
  if (P === 'break' || P === 'through' || P === 'lost') {
    S.holeR = Math.min(2.3, S.holeR + dt * 1.5); hole.scale.setScalar(S.holeR);
    cracks.forEach(c => { c.m.scale.z = Math.min(c.len, c.m.scale.z + c.grow * dt); });
    const LIMIT = 46;                 // seconds before the current takes him under the ice
    if (!S.saved && P === 'break') S.jensT += dt;
    if (!S.saved) {
      // the current drags him from the middle toward the far edge, lower and lower
      const k = Math.min(1, S.jensT / LIMIT);
      const dip = S.jensT > 20 && S.jensT < 21.6 ? 0.6 : 0;
      if (dip && !S.dipped) { S.dipped = true; caption('jens', 'Jens goes under, and comes up', 2500); }
      const bob = Math.sin(S.t * 3) * 0.07;
      jens.g.position.set(S.holeX - k * S.holeR * 0.6, ground(S.holeX, S.holeZ) - 0.55 - k * 0.35 - dip + bob, S.holeZ - k * S.holeR * 0.3);
      jens.arms.forEach((a, i) => { a.rotation.x = -2.8 + Math.sin(S.t * 5 + i) * 0.5 * (1 - k * 0.6); });
      if (S.jensT >= LIMIT && P === 'break') {
        S.saved = 'lost'; S.phase = 'lost'; S.pt = 0; jens.g.visible = false; reachBtn.classList.remove('show', 'on'); S.reaching = false;
        caption('jens', 'Jens is gone under the ice', 5000);
      }
    }
    if (P === 'break') {
      // Kirsten at the far edge, held back by Anna; Per behind them
      if (!S.slipped) { walkTo(kirsten, S.holeX - S.holeR - 1.3, S.holeZ - 1.4, 2.5, dt); faceTo(kirsten, S.holeX, S.holeZ, dt); kirsten.arms.forEach(a => (a.rotation.x = -1.6)); }
      walkTo(anna, S.holeX - S.holeR - 2.0, S.holeZ - 2.2, 2.5, dt); faceTo(anna, S.holeX, S.holeZ, dt);
      walkTo(per, S.holeX - S.holeR - 3.6, S.holeZ - 3.4, 1.5, dt);
      // ahead, Ellen has Samuel by the collar and is looking back at you
      walkTo(ellen, S.kidsX, S.kidsZ + 0.4, 0.4, dt); faceTo(ellen, S.hx, S.hz, dt);
      walkTo(samuel, S.kidsX + 0.2, S.kidsZ - 0.1, 0.4, dt); faceTo(samuel, S.hx, S.hz, dt);
      ellen.arms[1].rotation.x = -1.3;
      if (S.pt > 10) walkTo(thomas, S.kidsX + 1.2, S.kidsZ, 3.2, dt);
      if (!S.wentToKids && Math.hypot(S.hx - S.kidsX, S.hz - S.kidsZ) < 2.4) S.wentToKids = true;
      // the crawl: press too hard and the ice sags, water comes up, and then it gives
      if (crawl) {
        const push = il * (hs / 0.75);
        S.stress = THREE.MathUtils.clamp(S.stress + (push > 0.6 ? (push - 0.45) * dt * 0.75 : -dt * 0.3) + (S.reaching ? dt * 0.03 : 0), 0, 1);
        wet.visible = true; wet.position.set(S.hx, ground(S.hx, S.hz) + 0.02, S.hz); wet.scale.setScalar(0.8 + S.stress * 1.6);
        wetMat.opacity = 0.2 + S.stress * 0.65;
        if (S.stress > 0.5 && Math.random() < dt * S.stress * 3) audio.crackle(1 + S.stress);
        if (S.stress >= 1) goThrough();
      } else wetMat.opacity = Math.max(0, wetMat.opacity - dt * 0.5);
      if ((S.beatIn -= dt) < 0 && hd < 8) { heartbeat(0.25 + S.stress * 0.35); S.beatIn = 0.95 - S.stress * 0.45; }
      // the reach
      const r = canReach(); reachBtn.classList.toggle('show', r && !S.saved);
      if (S.reaching && r) {
        S.reach += dt / (S.slipped ? 3.0 : 3.6);
        if (!S.slipped && S.reach > 0.5) {
          S.slipped = true; S.reach = 0.18; audio.crackle(2.2); S.stress = Math.min(0.85, S.stress + 0.25);
          caption('jens', 'His sleeve slides through your fingers', 2600);
          // Kirsten throws herself flat behind Hannah and takes her ankles
          const bk = new THREE.Vector3(Math.sin(S.hFace), 0, Math.cos(S.hFace));
          place(kirsten.g, S.hx - bk.x * 1.7, S.hz - bk.z * 1.7, S.hFace, 0.85); kirsten.g.rotation.x = 1.25;
          setTimeout(() => caption('kirsten', 'Kirsten has your ankles', 2600), 700);
        }
        if (S.reach >= 1) {
          S.saved = 'hannah'; S.reaching = false; reachBtn.classList.remove('on', 'show');
          boom(1); caption('jens', 'Jens, out of the water, coughing', 3500);
          setTimeout(toShore, 5200);
        }
      } else if (!S.reaching) S.reach = Math.max(0, S.reach - dt * 0.15);
      (reachBtn.querySelector('i') as HTMLElement).style.transform = `scaleX(${Math.min(1, S.reach)})`;
      // if she isn't coming, someone else goes
      if (!S.saved && S.rescueT < 0 && hd > 8 && S.pt > (S.wentToKids ? 10 : 22)) S.rescueT = 0;
      if (S.rescueT >= 0 && !S.saved) {
        if (hd < 6) S.rescueT = -1;                                  // she came after all
        else {
          S.rescueT += dt;
          const d = walkTo(rescuer, S.holeX + S.holeR + 0.6, S.holeZ + 1.2, 3.6, dt);
          if (d < 0.8 && S.rescueT > 2) { S.saved = 'other'; caption('jens', 'A man from the next wagon has Jens', 3500); setTimeout(toShore, 5200); }
        }
      }
      if (S.saved === 'hannah' || S.saved === 'other') { jens.g.position.set(S.holeX + S.holeR + 0.9, ground(S.holeX, S.holeZ), S.holeZ + 0.4); jens.g.rotation.x = -1.4; }
    }
    if (P === 'lost') {
      // Kirsten on her knees at the edge. Nobody moves for a long time.
      place(kirsten.g, S.holeX - S.holeR - 0.6, S.holeZ - 0.6, Math.atan2(0.6 + S.holeR, 0.6), 0.45);
      kirsten.g.rotation.x = 0.4; kirsten.body.rotation.x = 0.3; kirsten.arms.forEach(a => (a.rotation.x = -0.4));
      if (S.pt > 13 && fade.style.opacity !== '1') { fade.style.transition = 'opacity 3s'; fade.style.opacity = '1'; setTimeout(ending, 3200); }
    }
  }

  // --- the shore, without words ---
  if (P === 'shore' || (P === 'end' && S.saved !== 'lost')) {
    const fireX = RIVER_E + 20, fireZ = pathZ(RIVER_E) + 3;
    if (S.handShot) {
      place(kirsten.g, S.hx + Math.sin(S.hFace) * 0.9, S.hz + Math.cos(S.hFace) * 0.9, S.hFace + Math.PI);
      kirsten.arms[1].rotation.x = -1.2; freeArm.rotation.x = -1.2;
      kirsten.body.rotation.z = Math.sin(S.t * 14) * 0.015;      // shaking
    } else if (P === 'shore' && S.pt > 0.5 && S.saved) {
      if (S.saved === 'other' && S.pt < 7) {
        // she thanks the man from the next wagon with both hands, then walks past Hannah without stopping
        place(rescuer.g, fireX + 2.2, fireZ - 0.2, -1.5);
        walkTo(kirsten, fireX + 1.6, fireZ - 0.2, 1.6, dt); kirsten.arms.forEach(a => (a.rotation.x = -1.1));
      } else {
        kirsten.arms.forEach(a => (a.rotation.x *= 0.9));
        const bx = S.lundS - 3.2, bz = pathZ(S.lundS) - 1.0;
        const kd = walkTo(kirsten, bx, bz, 1.3, dt);
        if (kd < 0.6) {
          // behind the wagon: bent double, hands over her mouth, shoulders heaving without a sound
          if (S.priv === 0) S.priv = 1;
          const heave = Math.max(0, Math.sin(S.t * 5));
          kirsten.body.rotation.x = 0.45 + heave * 0.08; kirsten.arms.forEach(a => (a.rotation.x = -2.2));
          if (Math.hypot(S.hx - bx, S.hz - bz) < 3.4 && S.priv === 1) { S.priv = 2; S.pt = 30; }
        }
        if (S.pt > 44 || (S.priv === 2 && S.pt > 38)) ending();
      }
    }
    jens.g.rotation.x = 0;
    place(jens.g, fireX + 0.8, fireZ, -1.2); place(anna.g, fireX + 1.4, fireZ + 0.8, -1.8); place(per.g, fireX + 1.1, fireZ - 0.9, -0.9);
    place(ellen.g, fireX - 1.2, fireZ + 0.4, 1.4); place(samuel.g, fireX - 1.0, fireZ - 0.7, 1.0); place(thomas.g, fireX - 1.8, fireZ + 1.4, 1.8);
  }

  // --- cloth in the wind ---
  const gust = (P === 'squall' ? 3 : 1) * (1 + Math.sin(S.t * 0.7) * 0.5);
  wind.set(1.4 * gust - S.hvx * 2.5, 0, 0.8 * gust - S.hvz * 2.5);
  hannah.g.updateMatrixWorld(); hannah.shawlAnchor!.getWorldPosition(tmp);
  if (S.t < 0.1 || hRibbon.pts[0].distanceTo(tmp) > 3 || hRibbon.pts[1].lengthSq() === 0) hRibbon.reset(tmp);
  hRibbon.update(tmp, wind, Math.max(dt, 1e-4), S.t);
  if (kRibbon.mesh.visible) {
    kirsten.g.updateMatrixWorld(); kirsten.shawlAnchor!.getWorldPosition(tmp);
    if (S.t < 0.1 || kRibbon.pts[0].distanceTo(tmp) > 3 || kRibbon.pts[1].lengthSq() === 0) kRibbon.reset(tmp);
    kRibbon.update(tmp, wind, Math.max(dt, 1e-4), S.t);
  }

  // --- snow ---
  const sq = P === 'squall' ? 1 : 0;
  snowMat.size = 0.08 + sq * 0.06;
  const sp = snowGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < SN; i++) {
    let x = sp.getX(i) + wind.x * (0.5 + sq * 3) * dt, y = sp.getY(i) - (0.9 + sq * 1.5) * dt, z = sp.getZ(i) + wind.z * (0.5 + sq * 3) * dt;
    if (y < 0) y += 25; if (x > 30) x -= 60; if (x < -30) x += 60; if (z > 30) z -= 60; if (z < -30) z += 60;
    sp.setXYZ(i, x, y, z);
  }
  sp.needsUpdate = true;
  snow.position.set(S.hx, ground(S.hx, S.hz) - 2, S.hz);

  // --- camera ---
  S.lookIdle += dt; S.shake = Math.max(0, S.shake - dt * 0.6);
  const head = new THREE.Vector3(S.hx, ground(S.hx, S.hz) + 1.55 - S.kneel * 0.6, S.hz);
  if (S.handShot) {
    const mid = new THREE.Vector3(S.hx + Math.sin(S.hFace) * 0.45, ground(S.hx, S.hz) + 1.05, S.hz + Math.cos(S.hFace) * 0.45);
    const side = new THREE.Vector3(Math.cos(S.hFace), 0, -Math.sin(S.hFace));
    camera.position.lerp(mid.clone().addScaledVector(side, 1.6).add(new THREE.Vector3(0, 0.15, 0)), Math.min(1, dt * 3));
    camera.lookAt(mid);
  } else if (P === 'lost') {
    const k = Math.min(1, S.pt / 13);
    camera.position.lerp(new THREE.Vector3(S.holeX + 6 + k * 8, ground(S.holeX, S.holeZ) + 2.2 + k * 6, S.holeZ + 5 + k * 6), Math.min(1, dt * 1.2));
    camera.lookAt(S.holeX, ground(S.holeX, S.holeZ) + 0.5, S.holeZ);
  } else {
    if (turnTo > 0) { turnTo -= dt; const tf = Math.atan2(S.holeX - S.hx, S.holeZ - S.hz); let d = tf - S.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); S.yaw += d * Math.min(1, dt * 2.5); S.lookIdle = 0; }
    if (S.lookIdle > 2.2 && hs > 0.4) { let d = S.hFace - S.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); S.yaw += d * Math.min(1, dt * 0.9); S.pitch += (0.16 - S.pitch) * dt; }
    const dir = new THREE.Vector3(Math.sin(S.yaw) * Math.cos(S.pitch), -Math.sin(S.pitch), Math.cos(S.yaw) * Math.cos(S.pitch));
    const shoulder = new THREE.Vector3(-dir.z, 0, dir.x).normalize().multiplyScalar(0.55);
    const back = P === 'break' ? 4.2 : P === 'squall' ? 3.4 : 5.0;
    const wantC = head.clone().add(shoulder).addScaledVector(dir, -back);
    wantC.y = Math.max(wantC.y, ground(wantC.x, wantC.z) + 0.6);
    let lookAt = head.clone().add(shoulder).addScaledVector(dir, 4);
    if (P === 'bank' && wordI > 0 && wordI <= WORDS.length && S.t - wordMeshes[wordMeshes.length - 1].born < 8) {
      // in the quiet stretch the camera tips down to the words in the snow
      const k = 0.8; const over = head.clone().add(new THREE.Vector3(0, 2.6, 0)).addScaledVector(new THREE.Vector3(Math.sin(S.hFace), 0, Math.cos(S.hFace)), -3.0);
      wantC.lerp(over, k); lookAt = lookAt.lerp(new THREE.Vector3(S.hx, ground(S.hx, S.hz), S.hz).addScaledVector(new THREE.Vector3(Math.sin(S.hFace), 0, Math.cos(S.hFace)), -0.2), k);
    }
    if (P === 'break' && hd < 4.5) {
      const k = THREE.MathUtils.clamp((4.5 - hd) / 2, 0, 1);
      const over = new THREE.Vector3(S.hx, ground(S.hx, S.hz) + 3.4, S.hz).addScaledVector(new THREE.Vector3(S.holeX - S.hx, 0, S.holeZ - S.hz).normalize(), -2.2);
      wantC.lerp(over, k); lookAt = lookAt.lerp(new THREE.Vector3(S.holeX, ground(S.holeX, S.holeZ), S.holeZ), k);
    }
    camera.position.lerp(wantC, Math.min(1, dt * 5));
    camera.lookAt(lookAt);
  }
  if (S.shake > 0) { camera.position.x += (Math.random() - 0.5) * S.shake * 0.4; camera.position.y += (Math.random() - 0.5) * S.shake * 0.4; }
  sun.position.copy(head).addScaledVector(sunDir, 120); sun.target.position.copy(head);

  painter.render(scene, camera, style, S.t, 0, 0, 0);
  (window as any).__look = { S, fps: Math.round(fps), cam: camera };
}
requestAnimationFrame(frame);

addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  painter.setSize(Math.floor(innerWidth * DPR), Math.floor(innerHeight * DPR));
});
