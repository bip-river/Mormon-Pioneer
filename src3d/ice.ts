// PLAYABLE TEST, act 1 scene 4: "The ice". Dawn, 25 February 1846. Hannah crosses the frozen
// Mississippi on foot with Ruth on one arm. Behind her the Lunds' wagon breaks through and Jens is in
// the water; ahead, Ellen and Samuel stand on ice that is starting to crack. Nobody says what to do.
// Then the far shore: Kirsten's thanks, cut off, and Anders's scarf.
// Left thumb (WASD) walks, right thumb (mouse drag) looks; hold Reach (Space or E) when you are close.
import * as THREE from 'three';
import { audio } from '../src/audio';
import { settings } from '../src/state';
import { RIVER_E, height, nauvoo, pathZ, sky, stakes, terrain, trees } from './world';
import { Person, Ribbon, person, stride, wagon, walkTeam, Wagon } from './figures';
import { Painter } from './post';

const params = new URLSearchParams(location.search);
const ui = document.getElementById('ui')!;
const h = (tag: string, cls = '', html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
const FAST = params.has('fast');          // test switch: shorter walk

// ---------- renderer, scene, dawn light ----------
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
const DPR = Math.min(window.devicePixelRatio || 1, params.has('dpr') ? Number(params.get('dpr')) : 1.5);
renderer.setPixelRatio(DPR);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(new THREE.Color('#b4b4bc'), 50, 460);
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 1200);
const sunDir = new THREE.Vector3(1, 0.09, 0.35).normalize();       // dawn, low over Iowa ahead
scene.add(new THREE.HemisphereLight('#b8c2d8', '#e8dccb', 1.6));
const sun = new THREE.DirectionalLight('#ffcf9e', 1.9);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 260 });
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target, sky(sunDir), terrain(), nauvoo(), stakes());
scene.add(trees(150, i => { const x = RIVER_E + 14 + (i * 37 % 140), z = -190 + (i * 53 % 380); return [x + Math.sin(i) * 6, z]; }));
scene.add(trees(60, i => { const x = -12 - (i * 29 % 70), z = -200 + (i * 71 % 400); return Math.abs(z + 18) < 30 && x < -60 ? null : [x, z]; }));
const painter = new Painter(renderer, Math.floor(innerWidth * DPR), Math.floor(innerHeight * DPR));
const style = params.has('style') ? Number(params.get('style')) : 4;

// ---------- people ----------
const hannah = person('woman', { coat: '#3d4a5c', accent: '#6a5a4a', baby: true });
const thomas = person('man', { coat: '#3a332e', accent: '#7a5a3a' });
const ellen = person('girl', { coat: '#6d5a7a', accent: '#c9a25a' });
const samuel = person('boy', { coat: '#5a6a4a', accent: '#a65a3a' });
const kirsten = person('woman', { coat: '#1f1d1d', accent: '#2a2626' });      // widow's black
const anna = person('girl', { coat: '#3a3436', accent: '#5a4a44' });
const jens = person('boy', { coat: '#4a4038', accent: '#6a5a44' });
const per = person('boy', { coat: '#5a5048', accent: '#7a6a58' }); per.g.scale.setScalar(0.75);
const everyone = [hannah, thomas, ellen, samuel, kirsten, anna, jens, per];
everyone.forEach(p => scene.add(p.g));
// Hannah's own shawl corner; after the shore it is Anders's scarf, longer and darker
const scarfMat = new THREE.MeshLambertMaterial({ color: '#6a5a4a', side: THREE.DoubleSide });
let scarf = new Ribbon(5, 0.09, 0.24, scarfMat); scene.add(scarf.mesh);

const pryorWagon = wagon(0), lundWagon = wagon(1);
scene.add(pryorWagon.g, lundWagon.g);
const others: { w: Wagon; s: number; off: number; v: number; walker: Person }[] = [];
for (let i = 0; i < 4; i++) {
  const w = wagon(1), walker = person('man', { coat: ['#2f3236', '#4a3d33', '#3b4048'][i % 3], accent: '#555' });
  scene.add(w.g, walker.g);
  others.push({ w, s: 40 + i * 30, off: (i % 2 ? -1 : 1) * (16 + i * 4), v: 1.0 + (i % 3) * 0.08, walker });
}
const rescuer = others[1].walker;     // a brother from the camp, if Hannah doesn't go back

// the hole in the ice, and the cracks
const holeMat = new THREE.MeshLambertMaterial({ color: '#10161c' });
const hole = new THREE.Mesh(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), holeMat);
hole.visible = false; scene.add(hole);
const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.07, 5, 28).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#dfe6ee' }));
hole.add(rim);
const shards: THREE.Mesh[] = [];
for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.25 + Math.random() * 0.2, 0.06, 0.15 + Math.random() * 0.1), new THREE.MeshLambertMaterial({ color: '#cfd9e4' })); const a = i / 7 * 6.28; m.position.set(Math.cos(a) * 0.97, 0.03, Math.sin(a) * 0.97); m.rotation.set(Math.random() * 0.6 - 0.3, Math.random() * 3, Math.random() * 0.5 - 0.25); hole.add(m); shards.push(m); }
const crackMat = new THREE.MeshLambertMaterial({ color: '#1b2026' });
const cracks: { m: THREE.Mesh; len: number; grow: number }[] = [];
function crackFrom(x: number, z: number, toX: number, toZ: number, n: number, speed: number) {
  for (let i = 0; i < n; i++) {
    const ang = Math.atan2(toX - x, toZ - z) + (Math.random() - 0.5) * 0.9;
    const len = Math.hypot(toX - x, toZ - z) * (0.7 + Math.random() * 0.4);
    const g = new THREE.BoxGeometry(0.05, 0.02, 1); g.translate(0, 0, 0.5);
    const m = new THREE.Mesh(g, crackMat);
    m.position.set(x, height(x, z) + 0.02, z); m.rotation.y = ang; m.scale.z = 0.01;
    scene.add(m); cracks.push({ m, len, grow: speed * (0.8 + Math.random() * 0.4) });
  }
}

// falling snow
function flakeTex() { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d')!; const g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); }
const SN = 900, snowGeo = new THREE.BufferGeometry(), snowPos = new Float32Array(SN * 3);
for (let i = 0; i < SN; i++) { snowPos[i * 3] = (Math.random() - 0.5) * 70; snowPos[i * 3 + 1] = Math.random() * 30; snowPos[i * 3 + 2] = (Math.random() - 0.5) * 70; }
snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: '#fff', size: 0.08, transparent: true, opacity: 0.8, depthWrite: false, map: flakeTex(), alphaTest: 0.05 }));
snow.frustumCulled = false; scene.add(snow);

// ---------- the page ----------
ui.appendChild(h('div', 'pageframe'));
ui.appendChild(h('div', 'pdate', 'Wednesday 25th February 1846.'));
const line = h('div', 'line'); ui.appendChild(line);
let lineTimer = 0;
function say(text: string, ms = 6000) { line.textContent = text; line.classList.add('on'); clearTimeout(lineTimer); lineTimer = window.setTimeout(() => line.classList.remove('on'), ms); }
const count = h('div', 'count'); ui.appendChild(count);
const reachBtn = h('button', 'reach', 'Reach<small>hold</small><i></i>') as HTMLButtonElement; reachBtn.type = 'button'; ui.appendChild(reachBtn);
const hint = h('div', 'hint', matchMedia('(pointer: coarse)').matches ? 'Left thumb: walk · right thumb: look' : 'W A S D: walk · drag the mouse: look'); ui.appendChild(hint);
const stickEl = h('div', 'stick', '<i></i>'); ui.appendChild(stickEl);
const fade = h('div', 'fade'); fade.style.background = '#efe7d6'; ui.appendChild(fade);

// tap-to-continue lines for the important words (the game waits)
const cap = h('div', 'cap'); ui.appendChild(cap);
let capQueue: { who?: string; text: string }[] = [], capDone: (() => void) | null = null;
function lines(list: { who?: string; text: string }[], done: () => void) { capQueue = list.slice(); capDone = done; nextCap(); }
function nextCap() {
  const c = capQueue.shift();
  if (!c) { cap.classList.remove('on'); const d = capDone; capDone = null; d?.(); return; }
  cap.innerHTML = `${c.who ? `<b>${c.who}</b>` : ''}<span></span><small>TAP TO CONTINUE</small>`;
  cap.querySelector('span')!.textContent = c.text;
  cap.classList.add('on');
}
cap.addEventListener('click', () => nextCap());
addEventListener('keydown', e => { if (cap.classList.contains('on') && (e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); nextCap(); } });

// ---------- state ----------
type Phase = 'start' | 'walk' | 'break' | 'shore' | 'end';
const S = {
  phase: 'start' as Phase, t: 0, pt: 0, hx: 22, hz: pathZ(22) - 2.5, hvx: 0, hvz: 0, hFace: Math.PI / 2,
  yaw: Math.PI / 2, pitch: 0.18, lookIdle: 9, frozen: false,
  holeX: 0, holeZ: 0, holeR: 0, reach: 0, reaching: false, saved: '' as '' | 'hannah' | 'other',
  wentToKids: false, kidsX: 0, kidsZ: 0, rescueT: -1, kneel: 0, slipSaid: 0,
  pryorS: 40, lundS: 8, lundSink: 0, private: false,
};
(window as any).__ice = S;

// ---------- input ----------
const keys: Record<string, boolean> = {};
addEventListener('keydown', e => { if (e.repeat) return; keys[e.code] = true; if (e.code === 'Space' || e.code === 'KeyE') { if (!cap.classList.contains('on')) startReach(); } });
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

function canReach() { return S.phase === 'break' && !S.saved && Math.hypot(S.hx - S.holeX, S.hz - S.holeZ) < S.holeR + 3.0; }
function startReach() { if (!canReach()) return; S.reaching = true; reachBtn.classList.add('on'); }
function stopReach() {
  if (!S.reaching) return;
  S.reaching = false; reachBtn.classList.remove('on');
  if (!S.saved && S.reach > 0.15 && S.t - S.slipSaid > 4) { S.slipSaid = S.t; say('His fingers slide out of mine. Again. Again.', 2600); audio.crackle(1.4); }
}

// ---------- the story beats ----------
const start = h('div', 'start', `<div class="card"><div class="k">Playable test · act 1, scene 4</div><h1>The Ice</h1>
  <p>Dawn, Wednesday 25 February 1846. In the night the Mississippi froze hard enough to walk on. You are Hannah Pryor, carrying Ruth.</p>
  <ul><li>Walk with your left thumb (W A S D); look with your right (drag the mouse).</li>
  <li>Tap the words to go on when they wait for you.</li>
  <li>About five minutes. Sound on.</li></ul>
  <button class="btn" type="button">Begin</button></div>`);
ui.appendChild(start);
start.querySelector('button')!.addEventListener('click', () => {
  audio.unlock(); audio.setMuted(!settings.sound); audio.loadSamples(); audio.wind(0.35);
  start.remove();
  lines([
    { text: 'The river is white and still. Nobody speaks on the ice. Even the oxen walk as if they know.' },
    { text: 'Thomas goes ahead with the team. The children walk in front of me, where I can see them. Ruth is asleep on my arm. I have one hand free.' },
  ], () => { S.phase = 'walk'; S.pt = 0; setTimeout(() => (hint.style.opacity = '0'), 15000); });
});

function breakThrough() {
  S.phase = 'break'; S.pt = 0;
  S.holeX = S.lundS - 1.4; S.holeZ = pathZ(S.lundS) - 5.5 + 2.2; S.holeR = 0.2;
  hole.position.set(S.holeX, height(S.holeX, S.holeZ) + 0.07, S.holeZ); hole.visible = true;
  audio.groan(); audio.crackle(2.2); setTimeout(() => audio.crackle(2.4), 500); setTimeout(() => audio.moo(0.7), 400); setTimeout(() => audio.woodCreak(0.6), 300);
  // the children ahead stop on ice that is starting to go
  const fx = new THREE.Vector3(Math.sin(S.hFace), 0, Math.cos(S.hFace));
  S.kidsX = S.hx + fx.x * 7; S.kidsZ = S.hz + fx.z * 7;
  setTimeout(() => crackFrom(S.hx + fx.x * 2.5, S.hz + fx.z * 2.5, S.kidsX, S.kidsZ, 4, 0.45), 1400);
  crackFrom(S.holeX, S.holeZ, S.hx, S.hz, 3, 1.2);
  // Brother Abbott, walking behind the Lunds
  place(rescuer.g, S.holeX - 13, S.holeZ + 4, Math.PI / 2); S.rescueT = -1;
  say('Behind me, a sound like a gun. Kirsten screams her boy’s name.', 4200);
  turnTo = 1.6;
  setTimeout(() => { if (S.phase === 'break') { count.textContent = 'one, two, three, four…'; count.classList.add('on'); setTimeout(() => count.classList.remove('on'), 3500); } }, 4400);
  setTimeout(() => { if (S.phase === 'break' && !S.saved) say('Jens is in the water. Ahead of me the ice under Ellen and Samuel has started to sing.', 5000); }, 8500);
}

function toShore() {
  S.phase = 'shore'; S.frozen = true; fade.style.transition = 'opacity 1.6s'; fade.style.opacity = '1';
  reachBtn.classList.remove('show');
  setTimeout(() => {
    // the Iowa bank, the wagons drawn up, everyone soaked or shaking
    hole.visible = false; cracks.forEach(c => (c.m.visible = false));
    S.pryorS = RIVER_E + 30; S.lundS = RIVER_E + 24; S.lundSink = 0;
    S.hx = RIVER_E + 16; S.hz = pathZ(RIVER_E) - 1; S.hFace = Math.PI / 2 + 0.6; S.yaw = S.hFace - 0.9; S.pitch = 0.05;
    S.kneel = 0; hannah.g.rotation.x = 0;
    place(kirsten.g, S.hx + 1.5, S.hz + 1.2, -1); kirsten.body.rotation.x = 0;
    camera.position.set(S.hx - 3, height(S.hx, S.hz) + 1.6, S.hz - 3.5);
    fade.style.opacity = '0';
    setTimeout(shoreTalk, 1800);
  }, 1800);
}

let handShot = 0, turnTo = 0;     // >0 while the camera holds on the two hands
function shoreTalk() {
  if (S.saved === 'hannah') {
    lines([
      { text: 'The Iowa shore. Someone has a fire going, and Jens is wrapped in three blankets beside it, blue and alive.' },
      { text: 'Kirsten comes to me soaked to the knees. She is shaking so hard her teeth knock. She takes my free hand.' },
    ], () => {
      handShot = 1;
      lines([
        { who: 'Kirsten', text: 'I don’t know how I’ll ever—' },
        { text: 'She can’t finish it. I can’t let her.' },
      ], () => {
        scarfMat.color.set('#2e3a52');
        scene.remove(scarf.mesh); scarf = new Ribbon(9, 0.1, 0.3, scarfMat); scene.add(scarf.mesh);
        lines([
          { text: 'She unwinds the scarf from her own neck and wraps it round mine. Blue wool, darned at both ends.' },
          { who: 'Kirsten', text: 'It was Anders’s. He would want it on someone brave.' },
        ], () => { handShot = 0; afterThanks(); });
      });
    });
  } else {
    lines([
      { text: 'The Iowa shore. Brother Abbott pulled Jens out with a wagon chain. He is by the fire in three blankets, blue and alive.' },
      { text: 'I had Ellen and Samuel by their collars before Thomas reached us. Anyone would have gone to their own. I keep telling myself anyone would have.' },
      { text: 'Kirsten thanks Brother Abbott with both hands. She passes me on her way back to the fire and says nothing at all.' },
    ], () => afterThanks());
  }
}
function afterThanks() {
  S.frozen = false; S.private = false;
  say(S.saved === 'hannah' ? 'Kirsten has gone behind her wagon.' : 'Kirsten has gone behind her wagon. I could leave her be.', 6000);
  S.pt = 0;
}
function privateMoment() {
  S.private = true; S.frozen = true;
  lines([
    { text: 'She is behind the wagon, bent over, both hands pressed over her mouth so the children won’t hear. Her shoulders heave without a sound.' },
    { text: 'She hasn’t seen me. I should go. I don’t.' },
    { text: 'Then she straightens, wipes her face on her sleeve, and walks back to the fire. When she gets there her eyes are dry, and she tells Per to stop pulling at the blanket.' },
  ], () => ending());
}
function ending() {
  S.phase = 'end'; S.frozen = true;
  const card = h('div', 'end', `<div class="card"><h2>End of the ice</h2>
    <p>${S.saved === 'hannah' ? 'You went back for Jens.' : 'You went to your own children. Someone else went back for Jens.'} ${S.private ? 'You saw Kirsten when she thought no one could.' : 'You left Kirsten her privacy.'}</p>
    <p style="font-size:15px;color:#555">The game would remember both. In act 6, tonight’s nightmare shows you why her thanks was so hard to hear.</p>
    <div class="row"><button class="btn" id="again" type="button">Cross again</button><button class="btn ghost" id="stay" type="button">Stay on the shore</button></div></div>`);
  ui.appendChild(card);
  card.querySelector('#again')!.addEventListener('click', () => location.reload());
  card.querySelector('#stay')!.addEventListener('click', () => { card.remove(); S.frozen = false; });
}

// ---------- the frame ----------
const tmp = new THREE.Vector3(), wind = new THREE.Vector3();
let last = performance.now(), fps = 60, creakIn = 3, pryorDist = 0, lundDist = 0, othersDist = 0;
function place(o: THREE.Object3D, x: number, z: number, face: number, sink = 0) { o.position.set(x, height(x, z) - sink, z); o.rotation.y = face; }
const faceTo = (p: Person, x: number, z: number, dt: number, rate = 6) => {
  const want = Math.atan2(x - p.g.position.x, z - p.g.position.z); let d = want - p.g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); p.g.rotation.y += d * Math.min(1, dt * rate);
};
/** Move a person toward a point at up to `speed`; returns the distance left. */
function walkTo(p: Person, x: number, z: number, speed: number, dt: number) {
  const px = p.g.position.x, pz = p.g.position.z, dx = x - px, dz = z - pz, d = Math.hypot(dx, dz);
  const sp = d > 0.25 ? Math.min(speed, d * 1.5) : 0;
  if (d > 0.01) { const nx = px + (dx / d) * sp * dt, nz = pz + (dz / d) * sp * dt; p.g.position.set(nx, height(nx, nz), nz); }
  if (sp > 0.2) faceTo(p, x, z, dt);
  stride(p, dt, sp);
  return d;
}
// starting places
const putAt = (p: Person, x: number, z: number) => place(p.g, x, z, Math.PI / 2);
putAt(ellen, S.hx + 6, S.hz + 1); putAt(samuel, S.hx + 6.5, S.hz - 0.6);
putAt(kirsten, S.lundS + 4, pathZ(S.lundS) - 2); putAt(anna, S.lundS + 3, pathZ(S.lundS) - 3); putAt(per, S.lundS + 3.5, pathZ(S.lundS) - 2.4);
putAt(jens, S.lundS + 6, pathZ(S.lundS) - 1.2);

function frame(now: number) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now; fps = fps * 0.95 + (1 / Math.max(dt, 1e-3)) * 0.05;
  S.t += dt; S.pt += dt;
  const walking = S.phase === 'walk';

  // --- wagons ---
  // the wagons keep pace with Hannah: Thomas ahead, the Lunds behind
  const pv = walking ? THREE.MathUtils.clamp((S.hx + 16 - S.pryorS) * 0.6, 0, 2.2) : 0;
  S.pryorS += pv * dt; pryorDist += pv * dt;
  const pz = pathZ(S.pryorS) + 2.2;
  place(pryorWagon.g, S.pryorS, pz, Math.atan2(1, pathZ(S.pryorS + 1) - pathZ(S.pryorS)));
  walkTeam(pryorWagon, dt, pv, pryorDist);
  const lv = walking ? THREE.MathUtils.clamp((S.hx - 11 - S.lundS) * 0.6, 0, 2.2) : 0;
  S.lundS += lv * dt; lundDist += lv * dt;
  if (S.phase === 'break') { S.lundSink = Math.min(0.45, S.lundSink + dt * 0.2); }
  const lz = pathZ(S.lundS) - (S.phase === 'shore' || S.phase === 'end' ? 0.6 : 5.5);
  place(lundWagon.g, S.lundS, lz, Math.atan2(1, pathZ(S.lundS + 1) - pathZ(S.lundS)), S.lundSink);
  lundWagon.g.rotation.z = S.phase === 'break' ? 0.2 * (S.lundSink / 0.45) : 0;
  lundWagon.g.rotation.x = S.phase === 'break' ? -0.1 * (S.lundSink / 0.45) : 0;
  walkTeam(lundWagon, dt, lv, lundDist);
  const ov = S.phase === 'walk' || S.phase === 'start' ? 1 : S.phase === 'break' ? 0.0 : 0;
  othersDist += ov * dt;
  for (const c of others) {
    c.s += c.v * ov * dt; const z = pathZ(c.s) + c.off, f = Math.atan2(1, pathZ(c.s + 1) - pathZ(c.s));
    place(c.w.g, c.s, z, f); walkTeam(c.w, dt, c.v * ov, othersDist);
    if (c.walker !== rescuer || S.phase === 'walk' || S.phase === 'start') { place(c.walker.g, c.s + 5.6, z - 1.35, f); stride(c.walker, dt, c.v * ov); }
  }

  // --- Hannah ---
  let ix = 0, iz = 0;
  if (keys.KeyW || keys.ArrowUp) iz += 1; if (keys.KeyS || keys.ArrowDown) iz -= 1;
  if (keys.KeyA || keys.ArrowLeft) ix -= 1; if (keys.KeyD || keys.ArrowRight) ix += 1;
  if (stick.id >= 0) { ix += stick.x; iz -= stick.y; }
  const il = Math.hypot(ix, iz); if (il > 1) { ix /= il; iz /= il; }
  const canMove = (walking || S.phase === 'break' || S.phase === 'shore' || S.phase === 'end') && !S.frozen && !S.reaching && !cap.classList.contains('on');
  if (!canMove) { ix = iz = 0; }
  const nearHole = S.phase === 'break' ? Math.hypot(S.hx - S.holeX, S.hz - S.holeZ) - S.holeR : 99;
  const cf = new THREE.Vector3(Math.sin(S.yaw), 0, Math.cos(S.yaw)), cr = new THREE.Vector3(-cf.z, 0, cf.x);
  // on bad ice you can only creep: the controls carry it
  const speed = nearHole < 4 ? 0.7 : S.phase === 'break' ? 1.9 : 2.0;
  const want = cf.clone().multiplyScalar(iz).addScaledVector(cr, ix).multiplyScalar(speed);
  S.hvx += (want.x - S.hvx) * Math.min(1, dt * 4); S.hvz += (want.z - S.hvz) * Math.min(1, dt * 4);
  let nx = S.hx + S.hvx * dt, nz = S.hz + S.hvz * dt;
  if (S.phase === 'break' && Math.hypot(nx - S.holeX, nz - S.holeZ) < S.holeR + 0.7) { nx = S.hx; nz = S.hz; }   // the edge
  S.hx = THREE.MathUtils.clamp(nx, -25, RIVER_E + 80); S.hz = THREE.MathUtils.clamp(nz, -140, 140);
  const hs = Math.hypot(S.hvx, S.hvz);
  if (hs > 0.15) { const target = Math.atan2(S.hvx, S.hvz); let d = target - S.hFace; d = Math.atan2(Math.sin(d), Math.cos(d)); S.hFace += d * Math.min(1, dt * 8); }
  // close to the hole she goes down flat to spread her weight, facing it
  if (nearHole < 2.6) { const tf = Math.atan2(S.holeX - S.hx, S.holeZ - S.hz); let d = tf - S.hFace; d = Math.atan2(Math.sin(d), Math.cos(d)); S.hFace += d * Math.min(1, dt * 4); }
  S.kneel += ((nearHole < 2.6 ? 1 : 0) - S.kneel) * Math.min(1, dt * 3);
  place(hannah.g, S.hx, S.hz, S.hFace, S.kneel * 0.9);
  hannah.g.rotation.x = S.kneel * 1.15;
  stride(hannah, dt, hs * (1 - S.kneel), true);
  // the free arm reaches
  const freeArm = hannah.arms[1];
  freeArm.rotation.x += ((S.reaching ? -2.6 : -1.0) - freeArm.rotation.x) * Math.min(1, dt * 6);
  freeArm.rotation.z += ((S.reaching ? 0 : -0.5) - freeArm.rotation.z) * Math.min(1, dt * 6);
  if (hs > 0.3 && Math.random() < dt * 2.2) audio.crunch(0.04);

  // --- the walk: children ahead, Lunds behind ---
  if (walking) {
    walkTo(ellen, S.hx + 6, S.hz + 1.1, 2.4, dt);
    walkTo(samuel, S.hx + 6.6, S.hz - 0.7, 2.6, dt);
    walkTo(thomas, S.pryorS + 5.6, pz - 1.35, 2.2, dt);
    walkTo(kirsten, S.lundS + 4.5, lz - 2.2, 2.2, dt);
    walkTo(anna, S.lundS + 3.4, lz - 3.1, 2.2, dt);
    walkTo(per, S.lundS + 3.8, lz - 2.6, 2.2, dt);
    walkTo(jens, S.lundS - 1.2, lz + 1.6, 2.2, dt);      // beside the wagon, by the back wheel, on the track side
    if ((S.pt > (FAST ? 8 : 40) || S.hx > (FAST ? 40 : 105)) && S.hx > S.lundS + 6) breakThrough();
    if ((creakIn -= dt) < 0) { audio.woodCreak(0.12); creakIn = 4 + Math.random() * 5; }
  }

  // --- the break ---
  if (S.phase === 'break') {
    S.holeR = Math.min(2.3, S.holeR + dt * 1.5); hole.scale.setScalar(S.holeR);
    cracks.forEach(c => { c.m.scale.z = Math.min(c.len, c.m.scale.z + c.grow * dt); });
    // Jens in the water, only his head and shoulders, bobbing
    if (!S.saved) {
      const bob = Math.sin(S.t * 3) * 0.08;
      jens.g.position.set(S.holeX + 0.3, height(S.holeX, S.holeZ) - 0.62 + bob, S.holeZ - 0.2);
      jens.arms.forEach((a, i) => { a.rotation.x = -2.8 + Math.sin(S.t * 5 + i) * 0.5; });
    }
    // Kirsten at the edge, Anna holding her back; Per behind
    walkTo(kirsten, S.holeX - S.holeR - 1.3, S.holeZ - 1.4, 2.5, dt); faceTo(kirsten, S.holeX, S.holeZ, dt);
    walkTo(anna, S.holeX - S.holeR - 2.0, S.holeZ - 2.2, 2.5, dt); faceTo(anna, S.holeX, S.holeZ, dt);
    walkTo(per, S.holeX - S.holeR - 3.6, S.holeZ - 3.4, 1.5, dt);
    // the children ahead stand frozen; Thomas runs back to them after a while
    walkTo(ellen, S.kidsX, S.kidsZ + 0.6, 0.3, dt); faceTo(ellen, S.holeX, S.holeZ, dt);
    walkTo(samuel, S.kidsX + 0.3, S.kidsZ - 0.6, 0.3, dt); faceTo(samuel, S.holeX, S.holeZ, dt);
    if (S.pt > 9) walkTo(thomas, S.kidsX + 1.2, S.kidsZ, 3.4, dt);
    // did Hannah go to her own?
    if (!S.wentToKids && Math.hypot(S.hx - S.kidsX, S.hz - S.kidsZ) < 2.4) { S.wentToKids = true; say('I have them by their collars. I am not letting go.', 4000); }
    // reaching for Jens
    const r = canReach();
    reachBtn.classList.toggle('show', r);
    if (S.reaching && r) {
      S.reach += dt / 3.4;
      (reachBtn.querySelector('i') as HTMLElement).style.transform = `scaleX(${Math.min(1, S.reach)})`;
      if (Math.random() < dt * 1.5) audio.crackle(1.3);
      if (S.reach >= 1) {
        S.saved = 'hannah'; S.reaching = false; reachBtn.classList.remove('on', 'show');
        say('I have his wrist. Kirsten has my ankles. Anna has hers. We pull, and the river lets him go.', 5000);
        audio.groan();
        setTimeout(toShore, 5200);
      }
    } else if (!S.reaching) { S.reach = Math.max(0, S.reach - dt * 0.15); (reachBtn.querySelector('i') as HTMLElement).style.transform = `scaleX(${Math.min(1, S.reach)})`; }
    // if she doesn't go back, someone else does
    if (!S.saved && S.rescueT < 0 && (S.wentToKids ? S.pt > 10 : S.pt > 24)) S.rescueT = 0;
    if (S.rescueT >= 0 && !S.saved) {
      S.rescueT += dt;
      const d = walkTo(rescuer, S.holeX + S.holeR + 0.6, S.holeZ + 1.2, 3.6, dt);
      if (d < 0.8 && S.rescueT > 2) {
        S.saved = 'other';
        say('A man from the next wagon, flat on the ice with a chain. He has Jens. He has him.', 5000);
        setTimeout(toShore, 5200);
      }
    }
    if (S.saved) {   // Jens out on the ice
      jens.g.position.set(S.holeX + S.holeR + 0.9, height(S.holeX, S.holeZ), S.holeZ + 0.4); jens.g.rotation.x = -1.4;
    }
  } else jens.g.rotation.x = 0;

  // --- the shore ---
  if (S.phase === 'shore' || S.phase === 'end') {
    const fireX = RIVER_E + 20, fireZ = pathZ(RIVER_E) + 3;
    if (handShot) {
      // Kirsten in front of Hannah; the camera holds on the hands
      place(kirsten.g, S.hx + Math.sin(S.hFace) * 0.9, S.hz + Math.cos(S.hFace) * 0.9, S.hFace + Math.PI);
      kirsten.arms[1].rotation.x = -1.2; freeArm.rotation.x = -1.2;
    } else if (S.phase === 'shore' && !S.private && S.pt > 0.5 && !cap.classList.contains('on')) {
      // Kirsten goes behind her wagon. Will Hannah follow?
      const bx = S.lundS - 3.2, bz = pathZ(S.lundS) - 0.6 - 0.4;
      walkTo(kirsten, bx, bz, 1.4, dt);
      kirsten.body.rotation.x = Math.hypot(kirsten.g.position.x - bx, kirsten.g.position.z - bz) < 0.5 ? 0.35 : 0;
      if (Math.hypot(S.hx - bx, S.hz - bz) < 3.2 && Math.hypot(kirsten.g.position.x - bx, kirsten.g.position.z - bz) < 0.6) privateMoment();
      if (S.pt > 45) ending();
    }
    jens.g.rotation.x = 0;
    place(jens.g, fireX + 0.8, fireZ, -1.2); place(anna.g, fireX + 1.4, fireZ + 0.8, -1.8); place(per.g, fireX + 1.1, fireZ - 0.9, -0.9);
    place(ellen.g, fireX - 1.2, fireZ + 0.4, 1.4); place(samuel.g, fireX - 1.0, fireZ - 0.7, 1.0); place(thomas.g, fireX - 1.8, fireZ + 1.4, 1.8);
    if (rescuer && S.saved === 'other') place(rescuer.g, fireX + 2.2, fireZ - 0.2, -1.5);
  }

  // --- scarf in the wind ---
  const gust = 1 + Math.sin(S.t * 0.7) * 0.5;
  wind.set(1.4 * gust - S.hvx * 2.5, 0, 0.8 * gust - S.hvz * 2.5);
  hannah.g.updateMatrixWorld(); hannah.shawlAnchor!.getWorldPosition(tmp);
  if (S.t < 0.1 || scarf.pts[0].distanceTo(tmp) > 3 || scarf.pts[1].lengthSq() === 0) scarf.reset(tmp);
  if (dt > 0) scarf.update(tmp, wind, dt, S.t);

  // --- snow ---
  const sp = snowGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < SN; i++) {
    let x = sp.getX(i) + wind.x * 0.5 * dt, y = sp.getY(i) - 0.9 * dt, z = sp.getZ(i) + wind.z * 0.5 * dt;
    if (y < 0) y += 30; if (x > 35) x -= 70; if (x < -35) x += 70; if (z > 35) z -= 70; if (z < -35) z += 70;
    sp.setXYZ(i, x, y, z);
  }
  sp.needsUpdate = true;
  snow.position.set(Math.floor(S.hx / 70) * 70, height(S.hx, S.hz) - 2, Math.floor(S.hz / 70) * 70);

  // --- camera ---
  S.lookIdle += dt;
  const head = new THREE.Vector3(S.hx, height(S.hx, S.hz) + 1.55 - S.kneel * 0.6, S.hz);
  if (handShot) {
    // a close, low shot across the two hands
    const mid = new THREE.Vector3(S.hx + Math.sin(S.hFace) * 0.45, height(S.hx, S.hz) + 1.05, S.hz + Math.cos(S.hFace) * 0.45);
    const side = new THREE.Vector3(Math.cos(S.hFace), 0, -Math.sin(S.hFace));
    camera.position.lerp(mid.clone().addScaledVector(side, 1.6).add(new THREE.Vector3(0, 0.15, 0)), Math.min(1, dt * 3));
    camera.lookAt(mid);
  } else {
    if (turnTo > 0) { turnTo -= dt; const tf = Math.atan2(S.holeX - S.hx, S.holeZ - S.hz); let d = tf - S.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); S.yaw += d * Math.min(1, dt * 2.5); S.lookIdle = 0; }
    if (S.lookIdle > 2.2 && hs > 0.4) { let d = S.hFace - S.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); S.yaw += d * Math.min(1, dt * 0.9); S.pitch += (0.18 - S.pitch) * dt; }
    const dir = new THREE.Vector3(Math.sin(S.yaw) * Math.cos(S.pitch), -Math.sin(S.pitch), Math.cos(S.yaw) * Math.cos(S.pitch));
    const shoulder = new THREE.Vector3(-dir.z, 0, dir.x).normalize().multiplyScalar(0.55);
    const back = S.phase === 'break' ? 4.2 : 5.2;
    const wantC = head.clone().add(shoulder).addScaledVector(dir, -back);
    if (nearHole < 4.5) {   // at the edge, look down over her shoulder into the hole
      const k = THREE.MathUtils.clamp((4.5 - nearHole) / 2, 0, 1);
      const over = new THREE.Vector3(S.hx, height(S.hx, S.hz) + 3.4, S.hz).addScaledVector(new THREE.Vector3(S.holeX - S.hx, 0, S.holeZ - S.hz).normalize(), -2.2);
      wantC.lerp(over, k);
      camera.position.lerp(wantC, Math.min(1, dt * 4));
      const tgt = head.clone().add(shoulder).addScaledVector(dir, 4).lerp(new THREE.Vector3(S.holeX, height(S.holeX, S.holeZ), S.holeZ), k);
      camera.lookAt(tgt);
    } else {
    wantC.y = Math.max(wantC.y, height(wantC.x, wantC.z) + 0.6);
    camera.position.lerp(wantC, Math.min(1, dt * 6));
    camera.lookAt(head.clone().add(shoulder).addScaledVector(dir, 4));
    }
  }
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
