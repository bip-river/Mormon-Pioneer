// PLAYABLE TEST: the ice crossing in Hannah's journal. The world is ink and wash on her page.
// When something matters, hold still and it is taken as a daguerreotype plate: a real long exposure,
// so anything that moves while the plate takes becomes a ghost. Thomas bought three plates in Nauvoo.
// Left thumb (or WASD) walks, right thumb (or mouse drag) looks, hold Sing (Space) to sing,
// hold "Hold still" (E) to take a plate.
import * as THREE from 'three';
import { audio } from '../src/audio';
import { settings } from '../src/state';
import { RIVER_E, height, nauvoo, pathZ, sky, stakes, terrain, thinIce, trees } from './world';
import { Person, Ribbon, person, stride, wagon, walkTeam, Wagon } from './figures';
import { Painter } from './post';

const params = new URLSearchParams(location.search);
const ui = document.getElementById('ui')!;
const h = (tag: string, cls = '', html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };

// ---------- renderer, scene, light ----------
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
const DPR = Math.min(window.devicePixelRatio || 1, params.has('dpr') ? Number(params.get('dpr')) : 1.5);
renderer.setPixelRatio(DPR);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(new THREE.Color('#9aa0b4'), 60, 520);
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 1200);

const sunDir = new THREE.Vector3(-1, 0.13, -0.25).normalize();     // low in the west, behind Nauvoo
scene.add(new THREE.HemisphereLight('#a9b8d8', '#e8dccb', 1.5));
const sun = new THREE.DirectionalLight('#ffc48e', 2.2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 260 });
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);
scene.add(sky(sunDir));
scene.add(terrain());
scene.add(nauvoo());
scene.add(stakes());
scene.add(trees(150, i => { const x = RIVER_E + 14 + (i * 37 % 140), z = -190 + (i * 53 % 380); return [x + Math.sin(i) * 6, z]; }));
scene.add(trees(60, i => { const x = -12 - (i * 29 % 70), z = -200 + (i * 71 % 400); return Math.abs(z + 18) < 30 && x < -60 ? null : [x, z]; }));

const painter = new Painter(renderer, Math.floor(innerWidth * DPR), Math.floor(innerHeight * DPR));
const INK = 4;                                    // the journal's ink and wash
let style = params.has('style') ? Number(params.get('style')) : INK;

// ---------- the Pryors ----------
const hannah = person('woman', { coat: '#3d4a5c', accent: '#9a3b2e', baby: true });
const thomas = person('man', { coat: '#3a332e', accent: '#7a5a3a' });
const ellen = person('girl', { coat: '#6d5a7a', accent: '#c9a25a' });
const samuel = person('boy', { coat: '#5a6a4a', accent: '#a65a3a' });
[hannah, thomas, ellen, samuel].forEach(p => scene.add(p.g));
const shawl = new Ribbon(6, 0.1, 0.26, new THREE.MeshLambertMaterial({ color: hannah.shawlMat!.color, side: THREE.DoubleSide }));   // the corner of her shawl
scene.add(shawl.mesh);

const ours = wagon(0);
scene.add(ours.g);
// the company crossing around you. The first is the Hales, who overtake the Pryors mid-river.
const company: { w: Wagon; s: number; off: number; v: number; walker: Person; hale?: boolean }[] = [];
for (let i = 0; i < 6; i++) {
  const w = wagon(1);
  const walker = person('man', { coat: ['#2f3236', '#4a3d33', '#3b4048'][i % 3], accent: '#555' });
  scene.add(w.g, walker.g);
  company.push(i === 0
    ? { w, s: 2, off: 6.5, v: 1.55, walker, hale: true }
    : { w, s: i < 3 ? 60 + i * 40 : -30 - (i - 3) * 30, off: (i % 2 ? -1 : 1) * (11 + i * 2), v: 1.05 + (i % 3) * 0.08, walker });
}

// ---------- state ----------
const S = {
  wagonS: 30, wagonV: 1.15, hx: 26, hz: pathZ(26) - 4, hvx: 0, hvz: 0, hFace: Math.PI / 2,
  yaw: Math.PI / 2, pitch: 0.2, lookIdle: 9, view: 0 as 0 | 1, singing: false, singT: 0,
  started: false, ended: false, t: 0, lastStep: 0, lineQ: [] as string[], sangOnce: false,
  groanUntil: 0, groanDone: false, groanMoved: false,
  expo: 0, expoN: 0, holding: false, plates: 3,
};
const kids = [{ p: ellen, x: 0, z: 0, off: [-1.4, 0.5] }, { p: samuel, x: 0, z: 0, off: [1.3, 0.9] }];
kids.forEach(k => { k.x = S.hx + k.off[1]; k.z = S.hz + k.off[0]; });

// footprints in the snow (instanced, a ring buffer)
const FP = 1400;
const prints = new THREE.InstancedMesh(new THREE.CircleGeometry(0.09, 6).rotateX(-Math.PI / 2).scale(0.8, 1, 1.5), new THREE.MeshLambertMaterial({ color: '#a8b4c4' }), FP);
prints.count = FP; prints.receiveShadow = true;
const hideM = new THREE.Matrix4().makeScale(0, 0, 0);
for (let i = 0; i < FP; i++) prints.setMatrixAt(i, hideM);
scene.add(prints);
let fpI = 0;
const stamp = (x: number, z: number, ang: number, size = 1) => {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, height(x, z) + 0.03, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ang), new THREE.Vector3(size, 1, size));
  prints.setMatrixAt(fpI, m); fpI = (fpI + 1) % FP; prints.instanceMatrix.needsUpdate = true;
};

// falling snow
function flakeTex() { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d')!; const g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); }
const SN = 1600;
const snowGeo = new THREE.BufferGeometry();
const snowPos = new Float32Array(SN * 3);
for (let i = 0; i < SN; i++) { snowPos[i * 3] = (Math.random() - 0.5) * 70; snowPos[i * 3 + 1] = Math.random() * 30; snowPos[i * 3 + 2] = (Math.random() - 0.5) * 70; }
snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: '#ffffff', size: 0.1, transparent: true, opacity: 0.9, depthWrite: false, map: flakeTex(), alphaTest: 0.05 }));
snow.frustumCulled = false;
scene.add(snow);

// ---------- the page and its text ----------
ui.appendChild(h('div', 'pageframe'));
ui.appendChild(h('div', 'pdate', 'Wednesday 25th February 1846.'));
const line = h('div', 'line'); ui.appendChild(line);
function say(text: string, ms = 6500) { S.lineQ.push(text); if (S.lineQ.length === 1) showNext(ms); }
function showNext(ms: number) {
  const t = S.lineQ[0]; if (!t) return;
  line.textContent = t; line.classList.add('on');
  setTimeout(() => { line.classList.remove('on'); setTimeout(() => { S.lineQ.shift(); showNext(ms); }, 1400); }, ms);
}
const tools = h('div', 'tools', `<button id="jb" type="button">Journal <b id="pc">· 3 plates left</b></button><button id="vw" type="button">View: <b>Over the shoulder</b></button>`);
ui.appendChild(tools);
const holdBtn = h('button', 'hold', '<span>Hold still</span><small>take a plate</small><i></i>') as HTMLButtonElement; holdBtn.type = 'button'; ui.appendChild(holdBtn);
const worth = h('div', 'worth'); ui.appendChild(worth);
const singBtn = h('button', 'sing', 'Sing') as HTMLButtonElement; singBtn.type = 'button'; ui.appendChild(singBtn);
const hint = h('div', 'hint', 'Left thumb: walk · right thumb: look · hold <b>Hold still</b> to take a plate · hold <b>Sing</b>'); ui.appendChild(hint);
const stickEl = h('div', 'stick', '<i></i>'); ui.appendChild(stickEl);
const fade = h('div', 'fade'); ui.appendChild(fade);
if (!matchMedia('(pointer: coarse)').matches) hint.innerHTML = 'W A S D: walk · drag the mouse: look · hold <b>E</b> to take a plate · hold <b>Space</b> to sing · V: view';

function setView(v: 0 | 1) { S.view = v; tools.querySelector('#vw b')!.textContent = v ? 'First person' : 'Over the shoulder'; hannah.g.visible = !v; shawl.mesh.visible = !v; }
tools.querySelector('#vw')!.addEventListener('click', () => setView(S.view ? 0 : 1));
tools.querySelector('#jb')!.addEventListener('click', () => openJournal(false));

// ---------- the moments worth a plate ----------
interface Plate { img: string; note: string; key: string }
const album: Plate[] = [];
const taken = new Set<string>();
const hales = company[0];
function moment(): { key: string; hint: string; note: () => string } | null {
  const hd = Math.hypot(hales.s - S.hx, pathZ(hales.s) + hales.off - S.hz);
  const lookWest = Math.sin(S.yaw) < -0.55;
  const kidsNear = kids.every(k => Math.hypot(k.x - S.hx, k.z - S.hz) < 2.6);
  const list = [
    { key: 'groan', on: S.t < S.groanUntil, hint: 'The ice is speaking. Everyone has stopped.', note: () => S.groanMoved ? 'The ice spoke and we all stood still, all but me. I am the only ghost in it.' : 'The ice spoke and we all stood still, even the oxen. The only plate where no one is a ghost.' },
    { key: 'hales', on: hd < 15, hint: 'The Hales are passing.', note: () => 'The Hales went by while it took. Only their shape stayed, the way they will stay with me: passing.' },
    { key: 'nauvoo', on: lookWest && S.hx < 260, hint: 'Nauvoo, behind you.', note: () => 'Nauvoo from the ice, the temple in the last of the sun. I wanted the children to remember it was beautiful. Thomas says do not look back. I looked.' },
    { key: 'children', on: S.singing && kidsNear, hint: 'Ellen and Samuel, close while you sing.', note: () => 'Ellen and Samuel, close beside me because I was singing. Samuel would not stop fidgeting, so he is a little blurred, which is exactly right.' },
    { key: 'iowa', on: S.wagonS > RIVER_E - 14, hint: 'The Iowa bank.', note: () => 'Thomas at the Iowa bank, laughing for the first time all day. The oxen did not hold still for it.' },
  ];
  return list.find(x => x.on && !taken.has(x.key)) ?? null;
}

// ---------- input ----------
const keys: Record<string, boolean> = {};
addEventListener('keydown', e => {
  if (e.repeat) return;
  keys[e.code] = true;
  if (e.code === 'Space') { e.preventDefault(); startSing(); }
  if (e.code === 'KeyE' || e.code === 'Enter') startHold();
  if (/^Digit[1-6]$/.test(e.code)) style = Number(e.code.slice(-1)) - 1;    // for comparing looks
  if (e.code === 'KeyV') setView(S.view ? 0 : 1);
});
addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'Space') stopSing(); if (e.code === 'KeyE' || e.code === 'Enter') endHold(false); });
const stick = { id: -1, ox: 0, oy: 0, x: 0, y: 0 };
const look = { id: -1, x: 0, y: 0 };
const cv = renderer.domElement;
cv.addEventListener('pointerdown', e => {
  if (!S.started) return;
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
    stick.x = dx / R; stick.y = dy / R;
    (stickEl.firstChild as HTMLElement).style.transform = `translate(${dx}px,${dy}px)`;
  } else if (e.pointerId === look.id && !S.holding) {
    S.yaw -= (e.clientX - look.x) * 0.0055; S.pitch = THREE.MathUtils.clamp(S.pitch + (e.clientY - look.y) * 0.004, -0.5, 1.1);
    look.x = e.clientX; look.y = e.clientY; S.lookIdle = 0;
  }
});
const up = (e: PointerEvent) => {
  if (e.pointerId === stick.id) { stick.id = -1; stick.x = stick.y = 0; stickEl.style.display = 'none'; (stickEl.firstChild as HTMLElement).style.transform = ''; }
  if (e.pointerId === look.id) look.id = -1;
};
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
const holdish = (b: HTMLElement, on: () => void, off: () => void) => {
  b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); on(); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => off());
  b.addEventListener('contextmenu', e => e.preventDefault());
};
holdish(singBtn, () => startSing(), () => stopSing());
holdish(holdBtn, () => startHold(), () => endHold(false));

let stopTimer = 0;
function startSing() {
  if (!S.started || S.singing) return;
  clearTimeout(stopTimer);
  S.singing = true; singBtn.classList.add('on');
  if (S.singT <= 0) { audio.fiddleHymn({ bpm: 70 }); S.singT = 1; }
  if (!S.sangOnce) { S.sangOnce = true; say('The children walk closer when I sing. Thomas hums along under his breath, though he says he cannot carry a tune.', 7000); }
}
function stopSing() {
  if (!S.singing) return;
  S.singing = false; singBtn.classList.remove('on');
  stopTimer = window.setTimeout(() => { if (!S.singing) { audio.stopHymn(); S.singT = 0; } }, 2500);
}

// ---------- taking a plate ----------
const EXPOSE = 3.2;   // seconds of holding still
let pending: ReturnType<typeof moment> = null;   // the moment is fixed when the cap comes off
function startHold() {
  if (!S.started || S.ended || S.holding || paused) return;
  if (S.plates <= 0) { say('No plates left. Thomas bought three in Nauvoo, and I have used them all.', 4500); return; }
  S.hvx *= 0.2; S.hvz *= 0.2;
  S.holding = true; S.expoN = 0; S.expo = 0.0001;
  pending = moment();
  holdBtn.classList.add('on'); ui.classList.add('exposing');
  audio.woodCreak(0.12);    // the lens cap comes off
}
function endHold(done: boolean) {
  if (!S.holding) return;
  S.holding = false; holdBtn.classList.remove('on'); ui.classList.remove('exposing');
  (holdBtn.querySelector('i') as HTMLElement).style.transform = 'scaleX(0)';
  if (!done && S.expo > 0.15) say('I moved before it took. The plate is still good; try again.', 3500);
  S.expo = 0;
}
function plateTaken() {
  const m = pending && !taken.has(pending.key) ? pending : null; pending = null;
  const key = m ? m.key : 'plain' + album.length;
  const note = m ? m.note() : ['Only the ice, and the light going. I do not know why I wanted it. I wanted it.', 'Nothing happened here. That is what I wanted to keep.'][album.length % 2];
  if (m) taken.add(m.key);
  // the finished plate: draw the silver once, straight to the screen, and keep it
  painter.render(scene, camera, 5, S.t, 0, 0, 0);
  const img = renderer.domElement.toDataURL('image/jpeg', 0.82);
  album.push({ img, note, key });
  S.plates--;
  tools.querySelector('#pc')!.textContent = S.plates ? `· ${S.plates} plate${S.plates > 1 ? 's' : ''} left` : '· no plates left';
  audio.tick(undefined, 0.12);
  endHold(true);
  // the plate develops on screen, then tucks into the journal
  const card = h('div', 'devplate', `<div class="mat"><img alt="The plate you just took"></div><p></p>`);
  (card.querySelector('img') as HTMLImageElement).src = img;
  card.querySelector('p')!.textContent = note;
  ui.appendChild(card);
  requestAnimationFrame(() => requestAnimationFrame(() => card.classList.add('in')));
  setTimeout(() => card.classList.add('away'), 6500);
  setTimeout(() => { card.remove(); const jb = tools.querySelector('#jb')!; jb.classList.add('ping'); setTimeout(() => jb.classList.remove('ping'), 900); }, 7600);
}

let paused = false;
function openJournal(final: boolean) {
  const j = h('div', 'journal', `<div class="pg"><div class="hd">Wednesday 25th February 1846.</div>
    <div class="plates">${album.map(p => `<figure><div class="mat"><img src="${p.img}" alt=""></div><figcaption></figcaption></figure>`).join('') || '<p class="none">No plates yet. When something matters, hold still.</p>'}</div>
    ${final ? '<p class="close"></p>' : ''}<div class="row">${final ? '<button class="btn" id="again" type="button">Cross again</button>' : ''}<button class="btn ghost" id="shut" type="button">${final ? 'Keep wandering' : 'Close the journal'}</button></div></div>`);
  j.querySelectorAll('figcaption').forEach((f, i) => { f.textContent = album[i].note; });
  if (final) {
    const left = S.plates;
    j.querySelector('.close')!.textContent = left === 3 ? 'Iowa. I never took a plate. I suppose I wanted to keep it all in my head, where it still moves.'
      : left ? `Iowa. ${left} plate${left > 1 ? 's' : ''} left. Thomas says save ${left > 1 ? 'them' : 'it'} for Ruth's first birthday, if she has one. He did not mean it how it sounded.`
      : 'Iowa. Three plates, three things kept. Everything else I will have to remember the ordinary way.';
  }
  ui.appendChild(j);
  paused = true;
  j.querySelector('#shut')!.addEventListener('click', () => { j.remove(); paused = false; if (final) { fade.style.opacity = '0'; S.ended = false; S.wagonS = RIVER_E + 30; S.wagonV = 0; } });
  j.querySelector('#again')?.addEventListener('click', () => location.reload());
}

// ---------- start screen ----------
const start = h('div', 'start', `<div class="card"><div class="k">Playable test · not the game yet</div><h1>Across the Ice</h1>
  <p>Wednesday, 25 February 1846, near sunset. You are Hannah Pryor, carrying Ruth, and this is her journal. Walk the family across the frozen Mississippi.</p>
  <ul><li>Walk with your left thumb (W A S D) and look with your right (drag the mouse).</li>
  <li>When something matters, <b>hold still</b> (E) and it is taken as a daguerreotype plate. Anything that moves while it takes becomes a ghost.</li>
  <li>Thomas bought <b>three plates</b> in Nauvoo. There are more moments than plates.</li>
  <li>Hold <b>Sing</b> (Space), and the children walk closer.</li></ul>
  <button class="btn" type="button">Begin</button></div>`);
ui.appendChild(start);
start.querySelector('button')!.addEventListener('click', () => {
  audio.unlock(); audio.setMuted(!settings.sound); audio.loadSamples(); audio.wind(0.55);
  start.remove(); S.started = true;
  say('Behind us, Nauvoo and the temple, catching the last of the sun. Ahead, a mile of ice and the Iowa shore going blue.', 7000);
  say('Thomas traded the plow for a camera and three plates. Three, for the whole of the way west.', 6500);
  setTimeout(() => hint.style.opacity = '0', 20000);
});

// ---------- the frame ----------
const tmp = new THREE.Vector3(), wind = new THREE.Vector3(1.6, 0, 1.2);
let last = performance.now(), wagonDist = 0, mooIn = 12, creakIn = 4, crackleIn = 0, fps = 60;
function place(o: THREE.Object3D, x: number, z: number, face: number) { o.position.set(x, height(x, z), z); o.rotation.y = face; }

function frame(now: number) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000); last = now; fps = fps * 0.95 + (1 / Math.max(dt, 1e-3)) * 0.05;
  if (paused) dt = 0;
  S.t += dt;
  const go = S.started && !S.ended && !paused;

  // --- the ice speaks once, mid-river: everyone stands still until it quiets ---
  if (go && !S.groanDone && S.wagonS > 95) {
    S.groanDone = true; S.groanUntil = S.t + 6;
    audio.groan(); setTimeout(() => audio.groan(), 2600);
    say('The ice speaks, a long low groan under all of us. Thomas’s rule: when the ice speaks, stand still until it quiets.', 6000);
  }
  const groaning = S.t < S.groanUntil;

  // --- the wagon follows the track; it waits if Hannah falls far behind, and stops while the ice speaks ---
  const gap = S.wagonS - S.hx;
  const wv = go && !groaning ? S.wagonV * (gap > 26 ? 0.25 : gap < -8 ? 1.5 : 1) : 0;
  S.wagonS += wv * dt; wagonDist += wv * dt;
  const wx = S.wagonS, wz = pathZ(wx);
  place(ours.g, wx, wz, Math.atan2(1, pathZ(wx + 1) - wz));
  walkTeam(ours, dt, wv, wagonDist);
  const fwd = new THREE.Vector3(Math.sin(ours.g.rotation.y), 0, Math.cos(ours.g.rotation.y));
  const left = new THREE.Vector3(fwd.z, 0, -fwd.x);
  place(thomas.g, wx + fwd.x * 5.6 + left.x * 1.35, wz + fwd.z * 5.6 + left.z * 1.35, ours.g.rotation.y); stride(thomas, dt, wv);

  for (const c of company) {
    const v = go && !groaning ? c.v : 0;
    c.s += v * dt;
    if (c.s > RIVER_E + 60 && !c.hale) c.s = -40;
    const z = pathZ(c.s) + c.off * (c.hale ? 1 : 0.6 + 0.4 * Math.sin(c.s / 60));
    const face = Math.atan2(1, (pathZ(c.s + 1) - pathZ(c.s)));
    place(c.w.g, c.s, z, face); walkTeam(c.w, dt, v, c.s);
    place(c.walker.g, c.s + 5.6, z - 1.35, face); stride(c.walker, dt, v);
  }

  // --- Hannah ---
  let ix = 0, iz = 0;
  if (keys.KeyW || keys.ArrowUp) iz += 1; if (keys.KeyS || keys.ArrowDown) iz -= 1;
  if (keys.KeyA || keys.ArrowLeft) ix -= 1; if (keys.KeyD || keys.ArrowRight) ix += 1;
  if (stick.id >= 0) { ix += stick.x; iz -= stick.y; }
  const il = Math.hypot(ix, iz); if (il > 1) { ix /= il; iz /= il; }
  if (!go) { ix = iz = 0; }
  if (S.holding && il > 0.25) endHold(false);                     // moving spoils the exposure
  if (groaning && il > 0.25 && !S.groanMoved) { S.groanMoved = true; audio.crackle(1.6); say('Thomas, low: “Still, Hannah.”', 3000); }
  const cf = new THREE.Vector3(Math.sin(S.yaw), 0, Math.cos(S.yaw)), cr = new THREE.Vector3(-cf.z, 0, cf.x);
  const want = cf.clone().multiplyScalar(iz).addScaledVector(cr, ix).multiplyScalar(S.singing ? 1.6 : 2.4);
  S.hvx += (want.x - S.hvx) * Math.min(1, dt * 4); S.hvz += (want.z - S.hvz) * Math.min(1, dt * 4);
  S.hx += S.hvx * dt; S.hz += S.hvz * dt;
  S.hx = THREE.MathUtils.clamp(S.hx, -25, RIVER_E + 80); S.hz = THREE.MathUtils.clamp(S.hz, -140, 140);
  const hs = Math.hypot(S.hvx, S.hvz);
  if (hs > 0.15) { const target = Math.atan2(S.hvx, S.hvz); let d = target - S.hFace; d = Math.atan2(Math.sin(d), Math.cos(d)); S.hFace += d * Math.min(1, dt * 8); }
  place(hannah.g, S.hx, S.hz, S.hFace); stride(hannah, dt, hs, true);
  if (hs > 0.3 && S.t - S.lastStep > 0.62 / Math.max(hs, 0.8) * 1.4) {
    S.lastStep = S.t; const side = (Math.floor(S.t * 10) % 2 ? 1 : -1) * 0.12;
    stamp(S.hx + Math.cos(S.hFace) * side, S.hz - Math.sin(S.hFace) * side, S.hFace);
    audio.crunch(0.04 + Math.random() * 0.02);
  }
  if (go && thinIce(S.hx, S.hz) > 0.5 && (crackleIn -= dt) < 0) { audio.crackle(1.2); crackleIn = 1.2; if (!S.lineQ.length) say('The ice is dark here. It sings under my feet, a high thin sound. Back to the track.', 5000); }

  // --- Ellen and Samuel keep near her; closer when she sings; still while the ice speaks ---
  const hf = new THREE.Vector3(Math.sin(S.hFace), 0, Math.cos(S.hFace)), hl = new THREE.Vector3(hf.z, 0, -hf.x);
  kids.forEach(k => {
    const near = S.singing ? 0.55 : 1;
    const gx = S.hx + (hl.x * k.off[0] + hf.x * k.off[1]) * near, gz = S.hz + (hl.z * k.off[0] + hf.z * k.off[1]) * near;
    const dx = gx - k.x, dz = gz - k.z, d = Math.hypot(dx, dz);
    const sp = groaning ? 0 : d > 0.2 ? Math.min(3.2, d * 1.4) : 0;
    if (d > 0.01) { k.x += (dx / d) * sp * dt; k.z += (dz / d) * sp * dt; }
    const face = sp > 0.2 ? Math.atan2(dx, dz) : S.hFace;
    const cur = k.p.g.rotation.y; let df = face - cur; df = Math.atan2(Math.sin(df), Math.cos(df));
    place(k.p.g, k.x, k.z, cur + df * Math.min(1, dt * 6)); stride(k.p, dt, sp);
    if (sp > 0.4 && Math.random() < dt * sp * 1.6) stamp(k.x, k.z, k.p.g.rotation.y, 0.8);
  });
  if (wv > 0.1 && Math.random() < dt * 6) { for (const sx of [-0.72, 0.72]) stamp(wx + left.x * sx - fwd.x * 1.15, wz + left.z * sx - fwd.z * 1.15, ours.g.rotation.y, 1.4); }

  // --- a moment worth a plate? ---
  const m = go && S.plates > 0 && !S.holding ? moment() : null;
  worth.textContent = m ? m.hint : ''; worth.classList.toggle('on', !!m); holdBtn.classList.toggle('breathe', !!m);
  holdBtn.classList.toggle('empty', S.plates <= 0);

  // --- the shawl corner in the wind ---
  const gust = 1 + Math.sin(S.t * 0.7) * 0.5 + Math.sin(S.t * 2.3) * 0.25;
  wind.set(1.8 * gust - S.hvx * 2.5, 0, 1.0 * gust - S.hvz * 2.5);
  hannah.g.updateMatrixWorld(); hannah.shawlAnchor!.getWorldPosition(tmp);
  if (S.t < 0.1 || shawl.pts[0].distanceTo(tmp) > 3) shawl.reset(tmp);
  if (dt > 0) shawl.update(tmp, wind, dt, S.t);

  // --- snow ---
  const sp = snowGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < SN; i++) {
    let x = sp.getX(i) + (wind.x * 0.6 + Math.sin(S.t + i) * 0.3) * dt, y = sp.getY(i) - 1.1 * dt, z = sp.getZ(i) + wind.z * 0.6 * dt;
    if (y < 0) y += 30; if (x > 35) x -= 70; if (x < -35) x += 70; if (z > 35) z -= 70; if (z < -35) z += 70;
    sp.setXYZ(i, x, y, z);
  }
  sp.needsUpdate = true;
  snow.position.set(Math.floor(S.hx / 70) * 70, height(S.hx, S.hz) - 2, Math.floor(S.hz / 70) * 70);

  if (go) {
    if ((mooIn -= dt) < 0) { audio.moo(0.25); mooIn = 16 + Math.random() * 20; }
    if ((creakIn -= dt) < 0 && wv > 0) { audio.woodCreak(0.15); creakIn = 3 + Math.random() * 4; }
  }

  // --- camera: free look; it holds perfectly still while a plate takes ---
  S.lookIdle += dt;
  if (!S.holding && S.lookIdle > 2.2 && hs > 0.4 && S.view === 0) { let d = S.hFace - S.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); S.yaw += d * Math.min(1, dt * 0.9); S.pitch += (0.2 - S.pitch) * dt; }
  const head = new THREE.Vector3(S.hx, height(S.hx, S.hz) + 1.55, S.hz);
  const dir = new THREE.Vector3(Math.sin(S.yaw) * Math.cos(S.pitch), -Math.sin(S.pitch), Math.cos(S.yaw) * Math.cos(S.pitch));
  if (!S.holding) {
    if (S.view === 0) {
      const shoulder = new THREE.Vector3(-dir.z, 0, dir.x).normalize().multiplyScalar(0.55);
      const wantC = head.clone().add(shoulder).addScaledVector(dir, -5.2);
      wantC.y = Math.max(wantC.y, height(wantC.x, wantC.z) + 0.6);
      camera.position.lerp(wantC, Math.min(1, dt * 6));
      camera.lookAt(head.clone().add(shoulder).addScaledVector(dir, 4));
    } else {
      camera.position.copy(head).addScaledVector(dir, 0.1);
      camera.lookAt(camera.position.clone().add(dir));
    }
  }
  sun.position.copy(head).addScaledVector(sunDir, 120); sun.target.position.copy(head);

  // --- arriving ---
  if (go && S.wagonS > RIVER_E + 12) {
    S.ended = true;
    say('Iowa. Thomas turns the team up the bank.', 5000);
    setTimeout(() => { fade.style.opacity = '0.6'; }, 3500);
    setTimeout(() => openJournal(true), 6000);
  }

  // --- exposure: fold frames into the plate; the silver comes up as it takes ---
  let accW = 0, expo = 0;
  if (S.holding && dt > 0) {
    S.expoN++; accW = 1 / S.expoN;
    S.expo += dt / EXPOSE;
    expo = Math.min(0.9, S.expo * 2.2);
    (holdBtn.querySelector('i') as HTMLElement).style.transform = `scaleX(${Math.min(1, S.expo)})`;
  } else if (S.holding) expo = Math.min(0.9, S.expo * 2.2);
  painter.render(scene, camera, style, S.t, 0, accW, expo);
  if (S.holding && S.expo >= 1) plateTaken();
  (window as any).__look = { S, fps: Math.round(fps), album, hannah: hannah.g, cam: camera };
}
requestAnimationFrame(frame);

addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  painter.setSize(Math.floor(innerWidth * DPR), Math.floor(innerHeight * DPR));
});
