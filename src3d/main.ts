// LOOK TEST: a Journey-style walk across the frozen Mississippi at dusk, 25 February 1846.
// You are Hannah, carrying Ruth. Thomas drives the team; Ellen and Samuel keep near you.
// Left thumb (or WASD) walks, right thumb (or mouse drag) looks, hold Sing (or Space) to sing.
import * as THREE from 'three';
import { audio } from '../src/audio';
import { settings } from '../src/state';
import { RIVER_E, height, nauvoo, pathZ, sky, stakes, terrain, thinIce, trees } from './world';
import { Person, Ribbon, person, stride, wagon, walkTeam, Wagon } from './figures';
import { Painter, STYLES } from './post';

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
const FOG = new THREE.Color('#9aa0b4');
scene.fog = new THREE.Fog(FOG, 60, 520);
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
let style = Math.max(0, Math.min(4, Number(params.get('style') ?? 0)));

// ---------- the Pryors ----------
const hannah = person('woman', { coat: '#3d4a5c', accent: '#9a3b2e', baby: true });
const thomas = person('man', { coat: '#3a332e', accent: '#7a5a3a' });
const ellen = person('girl', { coat: '#6d5a7a', accent: '#c9a25a' });
const samuel = person('boy', { coat: '#5a6a4a', accent: '#a65a3a' });
const fam = [hannah, thomas, ellen, samuel];
fam.forEach(p => scene.add(p.g));
const shawl = new Ribbon(14, 0.11, 0.2, hannah.shawlMat!.clone());
(shawl.mesh.material as THREE.MeshLambertMaterial).side = THREE.DoubleSide;
scene.add(shawl.mesh);
const scarves = [ellen, samuel, thomas].map(p => { const r = new Ribbon(7, 0.09, 0.09, new THREE.MeshLambertMaterial({ color: p.shawlMat!.color, side: THREE.DoubleSide })); scene.add(r.mesh); return { p, r }; });

const ours = wagon(0);
scene.add(ours.g);
// the rest of the company, strung out across the ice ahead and behind
const company: { w: Wagon; s: number; off: number; v: number; walker: Person }[] = [];
for (let i = 0; i < 6; i++) {
  const w = wagon(1);
  const walker = person('man', { coat: ['#2f3236', '#4a3d33', '#3b4048'][i % 3], accent: '#555' });
  scene.add(w.g, walker.g);
  company.push({ w, s: i < 3 ? 45 + i * 38 : -20 - (i - 3) * 30, off: (i % 2 ? -1 : 1) * (9 + i * 2), v: 1.05 + (i % 3) * 0.08, walker });
}

// ---------- state ----------
const S = {
  wagonS: 30, wagonV: 1.15, hx: 26, hz: pathZ(26) - 4, hvx: 0, hvz: 0, hFace: Math.PI / 2,
  yaw: Math.PI / 2, pitch: 0.2, lookIdle: 9, view: 0 as 0 | 1, singing: false, singT: 0, warmth: 0,
  started: false, ended: false, t: 0, lastStep: 0, lineQ: [] as string[], beat: 0,
};
const kids = [{ p: ellen, x: 0, z: 0, off: [-1.4, 0.5] }, { p: samuel, x: 0, z: 0, off: [1.3, 0.9] }];   // beside her, a step ahead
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
const SN = 2200;
const snowGeo = new THREE.BufferGeometry();
const snowPos = new Float32Array(SN * 3);
for (let i = 0; i < SN; i++) { snowPos[i * 3] = (Math.random() - 0.5) * 70; snowPos[i * 3 + 1] = Math.random() * 30; snowPos[i * 3 + 2] = (Math.random() - 0.5) * 70; }
snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: '#ffffff', size: 0.11, transparent: true, opacity: 0.9, depthWrite: false, map: flakeTex(), alphaTest: 0.05 }));
snow.frustumCulled = false;
scene.add(snow);

// singing: a warm light around Hannah, and rings of sound across the snow
const glow = new THREE.PointLight('#ffb870', 0, 14, 1.6);
scene.add(glow);
const rings: { m: THREE.Mesh; t: number; max: number }[] = [];
const ringGeo = new THREE.RingGeometry(0.965, 1, 64).rotateX(-Math.PI / 2);
function ring(x: number, z: number, max = 7, color = '#ffd9a0') {
  const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  m.position.set(x, height(x, z) + 0.06, z); scene.add(m); rings.push({ m, t: 0, max });
}

// ---------- UI ----------
const line = h('div', 'line'); ui.appendChild(line);
let lineUntil = 0;
function say(text: string, ms = 6500) { S.lineQ.push(text); if (S.lineQ.length === 1) showNext(ms); }
function showNext(ms: number) {
  const t = S.lineQ[0]; if (!t) return;
  line.textContent = t; line.classList.add('on'); lineUntil = performance.now() + ms;
  setTimeout(() => { line.classList.remove('on'); setTimeout(() => { S.lineQ.shift(); showNext(ms); }, 1700); }, ms);
}
const tools = h('div', 'tools', `<button id="sty" type="button">Style: <b>${STYLES[style] ?? 'Concept'}</b></button><button id="vw" type="button">View: <b>Over the shoulder</b></button>`);
ui.appendChild(tools);
const singBtn = h('button', 'sing', 'Sing') as HTMLButtonElement; singBtn.type = 'button'; ui.appendChild(singBtn);
const hint = h('div', 'hint', 'Left thumb: walk · right thumb: look around · hold <b>Sing</b>'); ui.appendChild(hint);
const stickEl = h('div', 'stick', '<i></i>'); ui.appendChild(stickEl);
const fade = h('div', 'fade'); ui.appendChild(fade);
if (!matchMedia('(pointer: coarse)').matches) hint.innerHTML = 'W A S D: walk · drag the mouse: look around · hold <b>Space</b> to sing · 1 2 3: styles · V: view';

function setStyle(n: number) { style = (n + 3) % 3; tools.querySelector('#sty b')!.textContent = STYLES[style] ?? 'Concept'; }
function setView(v: 0 | 1) { S.view = v; tools.querySelector('#vw b')!.textContent = v ? 'First person' : 'Over the shoulder'; hannah.g.visible = !v; shawl.mesh.visible = !v; }
tools.querySelector('#sty')!.addEventListener('click', () => setStyle(style + 1));
tools.querySelector('#vw')!.addEventListener('click', () => setView(S.view ? 0 : 1));

// ---------- input ----------
const keys: Record<string, boolean> = {};
addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'Space') { e.preventDefault(); startSing(); }
  if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3') setStyle(Number(e.code.slice(-1)) - 1);
  if (e.code === 'KeyV') setView(S.view ? 0 : 1);
});
addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'Space') stopSing(); });
const stick = { id: -1, ox: 0, oy: 0, x: 0, y: 0 };
const look = { id: -1, x: 0, y: 0 };
const cv = renderer.domElement;
cv.addEventListener('pointerdown', e => {
  if (!S.started) return;
  const coarse = e.pointerType === 'touch';
  if (coarse && e.clientX < innerWidth * 0.45 && stick.id < 0) {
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
  } else if (e.pointerId === look.id) {
    S.yaw -= (e.clientX - look.x) * 0.0055; S.pitch = THREE.MathUtils.clamp(S.pitch + (e.clientY - look.y) * 0.004, -0.5, 1.1);
    look.x = e.clientX; look.y = e.clientY; S.lookIdle = 0;
  }
});
const up = (e: PointerEvent) => {
  if (e.pointerId === stick.id) { stick.id = -1; stick.x = stick.y = 0; stickEl.style.display = 'none'; (stickEl.firstChild as HTMLElement).style.transform = ''; }
  if (e.pointerId === look.id) look.id = -1;
};
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
singBtn.addEventListener('pointerdown', e => { e.preventDefault(); singBtn.setPointerCapture(e.pointerId); startSing(); });
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) singBtn.addEventListener(ev, () => stopSing());
singBtn.addEventListener('contextmenu', e => e.preventDefault());

let stopTimer = 0;
function startSing() {
  if (!S.started || S.singing) return;
  clearTimeout(stopTimer);
  S.singing = true; singBtn.classList.add('on');
  if (S.singT <= 0) { audio.fiddleHymn({ bpm: 70 }); S.singT = 1; }
  if (!S.beat) { S.beat = 1; say('The children walk closer when I sing. Thomas hums along under his breath, though he says he cannot carry a tune.', 7000); }
}
function stopSing() {
  if (!S.singing) return;
  S.singing = false; singBtn.classList.remove('on');
  stopTimer = window.setTimeout(() => { if (!S.singing) { audio.stopHymn(); S.singT = 0; } }, 2500);   // a held note, then silence
}

// ---------- start screen ----------
const start = h('div', 'start', `<div class="card"><div class="k">3D look test · not the game yet</div><h1>Across the Ice</h1>
  <p>Wednesday, 25 February 1846, near sunset. You are Hannah Pryor, carrying Ruth. Walk the family across the frozen Mississippi.</p>
  <ul><li>Walk with your left thumb (W A S D), look around with your right (drag the mouse).</li><li>Hold <b>Sing</b> (Space) and the family draws close.</li><li>Try the three painterly styles (top right), and first-person view.</li></ul>
  <button class="btn" type="button">Begin</button></div>`);
ui.appendChild(start);
start.querySelector('button')!.addEventListener('click', () => {
  audio.unlock(); audio.setMuted(!settings.sound); audio.loadSamples(); audio.wind(0.55);
  start.remove(); S.started = true;
  say('Behind us, Nauvoo and the temple, catching the last of the sun. Ahead, a mile of ice and the Iowa shore going blue.', 7000);
  say('Thomas says keep to the track the wagons have beaten, and away from the dark ice.', 6000);
  setTimeout(() => hint.style.opacity = '0', 16000);
});

// ---------- the frame ----------
const tmp = new THREE.Vector3(), wind = new THREE.Vector3(1.6, 0, 1.2);
let last = performance.now(), wagonDist = 0, groanIn = 25, mooIn = 12, creakIn = 4, crackleIn = 0, fps = 60;
function place(o: THREE.Object3D, x: number, z: number, face: number) { o.position.set(x, height(x, z), z); o.rotation.y = face; }

function frame(now: number) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now; fps = fps * 0.95 + (1 / Math.max(dt, 1e-3)) * 0.05;
  S.t += dt;
  const go = S.started && !S.ended;

  // --- the wagon follows the track; it waits a little if Hannah falls far behind ---
  const gap = S.wagonS - S.hx;
  const wv = go ? S.wagonV * (gap > 26 ? 0.25 : gap < -8 ? 1.5 : 1) : 0;
  S.wagonS += wv * dt; wagonDist += wv * dt;
  const wx = S.wagonS, wz = pathZ(wx), wFace = Math.atan2(1, (pathZ(wx + 1) - wz)) ;
  place(ours.g, wx, wz, Math.atan2(1, pathZ(wx + 1) - wz));
  ours.g.rotation.y = Math.atan2(1, pathZ(wx + 1) - wz) + 0 * wFace;
  walkTeam(ours, dt, wv, wagonDist);
  // Thomas walks at the near (left) ox's shoulder, whip over his shoulder
  const fwd = new THREE.Vector3(Math.sin(ours.g.rotation.y), 0, Math.cos(ours.g.rotation.y));
  const left = new THREE.Vector3(fwd.z, 0, -fwd.x);
  const tx = wx + fwd.x * 5.6 + left.x * 1.35, tz = wz + fwd.z * 5.6 + left.z * 1.35;
  place(thomas.g, tx, tz, ours.g.rotation.y); stride(thomas, dt, wv);

  for (const c of company) {
    c.s += (go ? c.v : 0) * dt;
    if (c.s > RIVER_E + 60) c.s = -40;
    const z = pathZ(c.s) + c.off * (0.6 + 0.4 * Math.sin(c.s / 60));
    const face = Math.atan2(1, (pathZ(c.s + 1) - pathZ(c.s)));
    place(c.w.g, c.s, z, face); walkTeam(c.w, dt, go ? c.v : 0, c.s);
    place(c.walker.g, c.s + 5.6, z - 1.35, face); stride(c.walker, dt, go ? c.v : 0);
  }

  // --- Hannah ---
  let ix = 0, iz = 0;
  if (keys.KeyW || keys.ArrowUp) iz += 1; if (keys.KeyS || keys.ArrowDown) iz -= 1;
  if (keys.KeyA || keys.ArrowLeft) ix -= 1; if (keys.KeyD || keys.ArrowRight) ix += 1;
  if (stick.id >= 0) { ix += stick.x; iz -= stick.y; }
  const il = Math.hypot(ix, iz); if (il > 1) { ix /= il; iz /= il; }
  if (!go) { ix = iz = 0; }
  // input is relative to where the camera looks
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
  // dark ice under her feet
  if (go && thinIce(S.hx, S.hz) > 0.5 && (crackleIn -= dt) < 0) { audio.crackle(1.2); crackleIn = 1.2; if (!S.lineQ.length && performance.now() > lineUntil) say('The ice is dark here. It sings under my feet, a high thin sound. Back to the track.', 5000); }

  // --- Ellen and Samuel keep near her; closer when she sings ---
  const hf = new THREE.Vector3(Math.sin(S.hFace), 0, Math.cos(S.hFace)), hl = new THREE.Vector3(hf.z, 0, -hf.x);
  kids.forEach((k, i) => {
    const near = S.singing ? 0.55 : 1;
    const gx = S.hx + (hl.x * k.off[0] + hf.x * k.off[1]) * near, gz = S.hz + (hl.z * k.off[0] + hf.z * k.off[1]) * near;
    const dx = gx - k.x, dz = gz - k.z, d = Math.hypot(dx, dz);
    const sp = d > 0.2 ? Math.min(3.2, d * 1.4) : 0;
    if (d > 0.01) { k.x += (dx / d) * sp * dt; k.z += (dz / d) * sp * dt; }
    const face = sp > 0.2 ? Math.atan2(dx, dz) : S.hFace;
    let cur = k.p.g.rotation.y, df = face - cur; df = Math.atan2(Math.sin(df), Math.cos(df));
    place(k.p.g, k.x, k.z, cur + df * Math.min(1, dt * 6)); stride(k.p, dt, sp);
    if (sp > 0.4 && Math.random() < dt * sp * 1.6) stamp(k.x, k.z, k.p.g.rotation.y, 0.8);
    if (S.singing && Math.random() < dt * 0.4) setTimeout(() => ring(k.x, k.z, 3.5, '#ffe9c4'), 300 + i * 400);   // they answer
  });
  // wagon ruts
  if (wv > 0.1 && Math.random() < dt * 6) { for (const sx of [-0.72, 0.72]) stamp(wx + left.x * sx - fwd.x * 1.15, wz + left.z * sx - fwd.z * 1.15, ours.g.rotation.y, 1.4); }

  // --- singing ---
  S.warmth += ((S.singing ? 0.35 : 0) - S.warmth) * Math.min(1, dt * 1.5);
  glow.intensity = S.warmth * 40; glow.position.set(S.hx, height(S.hx, S.hz) + 1.6, S.hz);
  const sm = shawl.mesh.material as THREE.MeshLambertMaterial; sm.emissive.setRGB(S.warmth * 1.4, S.warmth * 0.7, S.warmth * 0.2);
  if (S.singing && (S.beat += dt) > 0.86) { S.beat = 0.001; ring(S.hx, S.hz, 9); }
  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i]; r.t += dt; const k = r.t / 2.6;
    r.m.scale.setScalar(0.3 + k * r.max); (r.m.material as THREE.MeshBasicMaterial).opacity = 0.3 * (1 - k) * Math.min(1, r.t * 4);
    if (k >= 1) { scene.remove(r.m); (r.m.material as THREE.Material).dispose(); rings.splice(i, 1); }
  }

  // --- cloth in the wind ---
  const gust = 1 + Math.sin(S.t * 0.7) * 0.5 + Math.sin(S.t * 2.3) * 0.25;
  wind.set(1.8 * gust - S.hvx * 2.5, 0, 1.0 * gust - S.hvz * 2.5);
  hannah.g.updateMatrixWorld(); hannah.shawlAnchor!.getWorldPosition(tmp);
  if (S.t < 0.1 || shawl.pts[0].distanceTo(tmp) > 3) shawl.reset(tmp);
  shawl.update(tmp, wind, dt, S.t);
  for (const sc of scarves) { sc.p.g.updateMatrixWorld(); sc.p.shawlAnchor!.getWorldPosition(tmp); if (S.t < 0.1 || sc.r.pts[0].distanceTo(tmp) > 3) sc.r.reset(tmp); sc.r.update(tmp, wind, dt, S.t + 3); }

  // --- snow ---
  const sp = snowGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < SN; i++) {
    let x = sp.getX(i) + (wind.x * 0.6 + Math.sin(S.t + i) * 0.3) * dt, y = sp.getY(i) - 1.1 * dt, z = sp.getZ(i) + wind.z * 0.6 * dt;
    if (y < 0) y += 30; if (x > 35) x -= 70; if (x < -35) x += 70; if (z > 35) z -= 70; if (z < -35) z += 70;
    sp.setXYZ(i, x, y, z);
  }
  sp.needsUpdate = true;
  snow.position.set(Math.floor(S.hx / 70) * 70, height(S.hx, S.hz) - 2, Math.floor(S.hz / 70) * 70);

  // --- ambient sound ---
  if (go) {
    if ((groanIn -= dt) < 0) { audio.groan(); groanIn = 30 + Math.random() * 30; }
    if ((mooIn -= dt) < 0) { audio.moo(0.25); mooIn = 16 + Math.random() * 20; }
    if ((creakIn -= dt) < 0) { audio.woodCreak(0.15); creakIn = 3 + Math.random() * 4; }
  }

  // --- camera ---
  S.lookIdle += dt;
  if (S.lookIdle > 2.2 && hs > 0.4 && S.view === 0) { let d = S.hFace - S.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); S.yaw += d * Math.min(1, dt * 0.9); S.pitch += (0.2 - S.pitch) * dt; }
  const head = new THREE.Vector3(S.hx, height(S.hx, S.hz) + 1.55, S.hz);
  const dir = new THREE.Vector3(Math.sin(S.yaw) * Math.cos(S.pitch), -Math.sin(S.pitch), Math.cos(S.yaw) * Math.cos(S.pitch));
  if (S.view === 0) {
    const shoulder = new THREE.Vector3(-dir.z, 0, dir.x).normalize().multiplyScalar(0.55);
    const want = head.clone().add(shoulder).addScaledVector(dir, -5.2);
    want.y = Math.max(want.y, height(want.x, want.z) + 0.6);
    camera.position.lerp(want, Math.min(1, dt * 6));
    camera.lookAt(head.clone().add(shoulder).addScaledVector(dir, 4));
  } else {
    camera.position.copy(head).addScaledVector(dir, 0.1);
    camera.lookAt(camera.position.clone().add(dir));
  }

  // the sun's shadow box follows Hannah
  sun.position.copy(head).addScaledVector(sunDir, 120); sun.target.position.copy(head);

  // --- arriving ---
  if (go && S.wagonS > RIVER_E + 12) {
    S.ended = true;
    say('Iowa. Thomas turns the team up the bank, and for the first time all day he laughs.', 6000);
    setTimeout(() => { fade.style.opacity = '0.85'; }, 5000);
    setTimeout(() => {
      const end = h('div', 'end', `<div class="card"><h2>That was the look test</h2><p>Hannah's walk across the ice, about four minutes. Which style felt most like the game? Did walking and singing feel like enough to do between moments?</p><div class="row"><button class="btn" type="button" id="again">Walk it again</button><button class="btn ghost" type="button" id="free">Keep wandering</button></div></div>`);
      ui.appendChild(end);
      end.querySelector('#again')!.addEventListener('click', () => location.reload());
      end.querySelector('#free')!.addEventListener('click', () => { end.remove(); fade.style.opacity = '0'; S.ended = false; S.wagonS = RIVER_E + 30; S.wagonV = 0; });
    }, 8000);
  }

  painter.render(scene, camera, style, S.t, S.warmth);
  (window as any).__look = { S, fps: Math.round(fps), hannah: hannah.g, cam: camera };
}
requestAnimationFrame(frame);

addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  painter.setSize(Math.floor(innerWidth * DPR), Math.floor(innerHeight * DPR));
});
