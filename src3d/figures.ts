// The Pryors, their oxen and wagon, made from simple forms. Faceless, like figures in a painting:
// bonnets and hat brims shadow the faces. Forward is local +z.
import * as THREE from 'three';

const lam = (color: string, emissive = '#000000') => new THREE.MeshLambertMaterial({ color, emissive });
function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; return m;
}
/** A limb that swings from its top: returns the pivot. */
function limb(len: number, r0: number, r1: number, mat: THREE.Material, x: number, y: number, z = 0) {
  const pivot = new THREE.Group(); pivot.position.set(x, y, z);
  const g = new THREE.CylinderGeometry(r0, r1, len, 6); g.translate(0, -len / 2, 0);
  pivot.add(mesh(g, mat));
  return pivot;
}

export type Kind = 'woman' | 'man' | 'girl' | 'boy';
export interface Person {
  g: THREE.Group; kind: Kind; legs: THREE.Group[]; arms: THREE.Group[]; skirt?: THREE.Mesh; body: THREE.Group;
  phase: number; shawlAnchor?: THREE.Object3D; shawlMat?: THREE.MeshLambertMaterial; head: THREE.Object3D;
}

export function person(kind: Kind, o: { coat: string; accent: string; baby?: boolean }): Person {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const s = kind === 'girl' ? 0.82 : kind === 'boy' ? 0.7 : 1;
  body.scale.setScalar(s);
  const coat = lam(o.coat), accent = lam(o.accent), skin = lam('#b98f74'), dark = lam('#24201d');
  const legs: THREE.Group[] = [], arms: THREE.Group[] = [];
  let skirt: THREE.Mesh | undefined, shawlAnchor: THREE.Object3D | undefined, shawlMat: THREE.MeshLambertMaterial | undefined;
  const female = kind === 'woman' || kind === 'girl';
  if (female) {
    const prof = [new THREE.Vector2(0.15, 0.98), new THREE.Vector2(0.22, 0.7), new THREE.Vector2(0.3, 0.3), new THREE.Vector2(0.36, 0.04), new THREE.Vector2(0.0, 0.04)];
    skirt = mesh(new THREE.LatheGeometry(prof, 10), coat); body.add(skirt);
    body.add(mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.42, 8), coat, 0, 1.18));
    shawlMat = lam(o.accent);
    body.add(mesh(new THREE.ConeGeometry(0.3, 0.34, 9, 1, true), shawlMat, 0, 1.25));      // shawl over the shoulders
    // bonnet: a deep cream hood with a brim; the face stays in its shadow
    const cream = lam('#efe6d4');
    const bonnet = mesh(new THREE.SphereGeometry(0.13, 12, 9), cream, 0, 1.49, -0.02); bonnet.scale.set(1, 1.05, 1.15); body.add(bonnet);
    const brim = mesh(new THREE.TorusGeometry(0.115, 0.035, 6, 14), cream, 0, 1.5, 0.08); body.add(brim);
    body.add(mesh(new THREE.CircleGeometry(0.1, 12), lam('#3a2f2a'), 0, 1.49, 0.1));   // the shadowed face
    shawlAnchor = new THREE.Object3D(); shawlAnchor.position.set(0, 1.32, -0.2); body.add(shawlAnchor);
    // legs hidden under the skirt still move the hem
  } else {
    body.add(mesh(new THREE.CylinderGeometry(0.19, 0.25, 0.75, 8), coat, 0, 1.12));       // coat
    body.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 8), accent, 0, 1.0));       // belt or sash
    body.add(mesh(new THREE.SphereGeometry(0.1, 8, 6), skin, 0, 1.6));
    const brim = mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.02, 12), dark, 0, 1.68); body.add(brim);
    body.add(mesh(new THREE.CylinderGeometry(kind === 'boy' ? 0.1 : 0.11, 0.12, kind === 'boy' ? 0.1 : 0.17, 10), kind === 'boy' ? lam('#4a3a2c') : dark, 0, 1.75));
    for (const x of [-0.09, 0.09]) { const l = limb(0.78, 0.065, 0.05, lam('#3b3631'), x, 0.8); legs.push(l); body.add(l); }
    shawlAnchor = new THREE.Object3D(); shawlAnchor.position.set(0, 1.45, -0.15); body.add(shawlAnchor);   // a scarf
    shawlMat = lam(o.accent);
  }
  for (const x of [-0.2, 0.2]) { const a = limb(0.55, 0.05, 0.04, coat, x * (female ? 0.9 : 1.1), 1.38); arms.push(a); body.add(a); }
  if (o.baby) {
    const ruth = mesh(new THREE.SphereGeometry(0.15, 10, 8), lam('#f1e9da'), 0.02, 1.16, 0.2); ruth.scale.set(0.9, 1.25, 0.8); body.add(ruth);
    body.add(mesh(new THREE.SphereGeometry(0.06, 8, 6), lam('#e3b9a0'), 0.03, 1.3, 0.24));
    arms.forEach(a => { a.rotation.x = -1.0; a.rotation.z = a.position.x > 0 ? -0.5 : 0.5; });
  }
  const head = new THREE.Object3D(); head.position.set(0, 1.55 * s, 0); g.add(head);
  return { g, kind, legs, arms, skirt, body, phase: Math.random() * 6, shawlAnchor, shawlMat, head };
}

/** Walk cycle: legs, a hem that swings, a body that bobs. speed in m/s. */
export function stride(p: Person, dt: number, speed: number, carrying = false) {
  p.phase += dt * (2.2 + speed * 2.4);
  const a = Math.min(1, speed / 1.2);
  const sw = Math.sin(p.phase);
  p.legs.forEach((l, i) => { l.rotation.x = sw * 0.55 * a * (i ? -1 : 1); });
  if (!carrying) p.arms.forEach((l, i) => { l.rotation.x = -sw * 0.4 * a * (i ? -1 : 1); });
  if (p.skirt) { p.skirt.rotation.z = sw * 0.05 * a; p.skirt.rotation.x = Math.abs(sw) * 0.04 * a; }
  p.body.position.y = Math.abs(Math.cos(p.phase)) * 0.04 * a;
}

/** A ribbon of cloth (Hannah's shawl tail) that streams in the wind and glows when she sings. */
export class Ribbon {
  pts: THREE.Vector3[] = []; prev: THREE.Vector3[] = [];
  geo: THREE.BufferGeometry; mesh: THREE.Mesh;
  constructor(public n: number, public seg: number, public width: number, mat: THREE.Material) {
    for (let i = 0; i < n; i++) { this.pts.push(new THREE.Vector3()); this.prev.push(new THREE.Vector3()); }
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 2 * 3), 3));
    const idx: number[] = [];
    for (let i = 0; i < n - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    this.geo.setIndex(idx);
    this.mesh = new THREE.Mesh(this.geo, mat); this.mesh.frustumCulled = false; this.mesh.castShadow = true;
  }
  reset(at: THREE.Vector3) { this.pts.forEach((p, i) => { p.copy(at); p.y -= i * this.seg; this.prev[i].copy(p); }); }
  update(anchor: THREE.Vector3, wind: THREE.Vector3, dt: number, t: number) {
    this.pts[0].copy(anchor);
    const g = new THREE.Vector3();
    for (let i = 1; i < this.n; i++) {
      const p = this.pts[i], q = this.prev[i];
      const flutter = Math.sin(t * 7 + i * 0.9) * 0.6;
      g.set(wind.x, -6 + flutter, wind.z + flutter * 0.5).multiplyScalar(dt * dt);
      const nx = p.x * 2 - q.x + g.x, ny = p.y * 2 - q.y + g.y, nz = p.z * 2 - q.z + g.z;
      q.copy(p); p.set(nx, ny, nz);
      p.lerp(q, 0.04);   // damping
    }
    for (let k = 0; k < 3; k++) for (let i = 1; i < this.n; i++) {
      const a = this.pts[i - 1], b = this.pts[i];
      const d = b.clone().sub(a), len = d.length() || 1e-4;
      b.copy(a).addScaledVector(d, this.seg / len);
    }
    const pos = this.geo.attributes.position as THREE.BufferAttribute;
    const side = new THREE.Vector3();
    for (let i = 0; i < this.n; i++) {
      const a = this.pts[Math.max(0, i - 1)], b = this.pts[Math.min(this.n - 1, i + 1)];
      side.subVectors(b, a).cross(new THREE.Vector3(0, 1, 0)).normalize().multiplyScalar(this.width * (1 - i / this.n * 0.5) / 2);
      if (!isFinite(side.x)) side.set(this.width / 2, 0, 0);
      const p = this.pts[i];
      pos.setXYZ(i * 2, p.x - side.x, p.y - side.y, p.z - side.z);
      pos.setXYZ(i * 2 + 1, p.x + side.x, p.y + side.y + 0.02, p.z + side.z);
    }
    pos.needsUpdate = true; this.geo.computeVertexNormals(); this.geo.computeBoundingSphere();
  }
}

// ---------- the team ----------
export interface Ox { g: THREE.Group; legs: THREE.Group[]; head: THREE.Group; phase: number }
function ox(color: string): Ox {
  const g = new THREE.Group();
  const hide = lam(color), dark = lam('#2c2420'), horn = lam('#e6dcc4');
  const body = mesh(new THREE.SphereGeometry(0.5, 12, 9), hide, 0, 1.12, 0); body.scale.set(0.95, 1.05, 2.2); g.add(body);
  g.add(mesh(new THREE.SphereGeometry(0.34, 10, 8), hide, 0, 1.3, 0.75));                      // shoulders
  const head = new THREE.Group(); head.position.set(0, 1.18, 1.18); g.add(head);
  const skull = mesh(new THREE.BoxGeometry(0.34, 0.36, 0.55), hide, 0, -0.05, 0.22); skull.rotation.x = 0.5; head.add(skull);
  head.add(mesh(new THREE.BoxGeometry(0.26, 0.2, 0.16), dark, 0, -0.24, 0.48));
  for (const sx of [-1, 1]) {
    const h = mesh(new THREE.ConeGeometry(0.045, 0.42, 6), horn, sx * 0.25, 0.12, 0.08); h.rotation.z = -sx * 1.15; h.rotation.x = -0.4; head.add(h);
    head.add(mesh(new THREE.SphereGeometry(0.06, 6, 4), hide, sx * 0.2, 0.02, 0.1));
  }
  const legs: THREE.Group[] = [];
  for (const [x, z] of [[-0.24, 0.62], [0.24, 0.62], [-0.24, -0.72], [0.24, -0.72]]) { const l = limb(0.84, 0.09, 0.07, hide, x, 0.86, z); legs.push(l); g.add(l); l.children[0].add(mesh(new THREE.CylinderGeometry(0.075, 0.08, 0.08, 6), dark, 0, -0.84, 0)); }
  const tail = limb(0.7, 0.03, 0.02, hide, 0, 1.25, -1.05); tail.rotation.x = 0.15; g.add(tail);
  g.traverse(o => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
  return { g, legs, head, phase: Math.random() * 6 };
}

export interface Wagon { g: THREE.Group; oxen: Ox[]; wheels: { m: THREE.Group; r: number }[]; team: THREE.Group; bonnet: THREE.Mesh }
export function wagon(tint = 0): Wagon {
  const g = new THREE.Group();
  const wood = lam(tint ? '#6a4a33' : '#7a5636'), iron = lam('#2e2a27'), canvas = lam(tint ? '#e5dccb' : '#eee5d3');
  g.add(mesh(new THREE.BoxGeometry(1.25, 0.55, 3.3), wood, 0, 1.05, 0));
  const bg = new THREE.CylinderGeometry(0.82, 0.82, 3.1, 14, 1, true, Math.PI / 2, Math.PI); bg.rotateX(Math.PI / 2);
  const bonnet = mesh(bg, new THREE.MeshLambertMaterial({ color: canvas.color, side: THREE.DoubleSide }), 0, 1.3, 0); bonnet.scale.set(0.82, 1.25, 1); g.add(bonnet);
  for (const z of [-1.2, -0.4, 0.4, 1.2]) { const hoop = mesh(new THREE.TorusGeometry(0.69, 0.025, 4, 14, Math.PI), wood, 0, 1.3, z); hoop.scale.set(0.98, 1.27, 1); g.add(hoop); }
  // the bundles and a chair lashed at the back
  g.add(mesh(new THREE.BoxGeometry(0.5, 0.4, 0.3), lam('#5d4a3a'), 0.2, 1.5, -1.75));
  const wheels: Wagon['wheels'] = [];
  for (const [z, r] of [[1.1, 0.52], [-1.15, 0.7]] as [number, number][]) for (const x of [-0.72, 0.72]) {
    const w = new THREE.Group(); w.position.set(x, r, z);
    const rim = mesh(new THREE.TorusGeometry(r, 0.045, 5, 18), iron); rim.rotation.y = Math.PI / 2; w.add(rim);
    for (let k = 0; k < 6; k++) { const sp = mesh(new THREE.BoxGeometry(0.03, r * 2, 0.04), wood); sp.rotation.x = (k / 6) * Math.PI; w.add(sp); }
    w.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.16, 8), wood).rotateZ(Math.PI / 2));
    g.add(w); wheels.push({ m: w, r });
  }
  const tongue = mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.6, 5), wood, 0, 0.85, 2.9); tongue.rotation.x = Math.PI / 2 - 0.08; g.add(tongue);
  // two yoke of oxen ahead of the wagon
  const team = new THREE.Group(); g.add(team);
  const oxen: Ox[] = [];
  const hides = tint ? ['#5a4636', '#7d6550', '#3f3129', '#6b5444'] : ['#7c5a3e', '#9a7656', '#6a4b34', '#8b6b4f'];
  [[4.3, 0], [7.4, 2]].forEach(([z, k]) => {
    for (const x of [-0.55, 0.55]) { const o = ox(hides[k + (x > 0 ? 1 : 0)]); o.g.position.set(x, 0, z); team.add(o.g); oxen.push(o); }
    const yoke = mesh(new THREE.BoxGeometry(1.7, 0.1, 0.12), wood, 0, 1.45, z + 0.95); team.add(yoke);
    const chain = mesh(new THREE.CylinderGeometry(0.015, 0.015, 2.7, 4), iron, 0, 1.0, z - 1.0); chain.rotation.x = Math.PI / 2; team.add(chain);
  });
  g.traverse(o => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { g, oxen, wheels, team, bonnet };
}

export function walkTeam(w: Wagon, dt: number, speed: number, dist: number) {
  for (const o of w.oxen) {
    o.phase += dt * (1.4 + speed * 2.2);
    const a = Math.min(1, speed / 0.8);
    o.legs.forEach((l, i) => { l.rotation.x = Math.sin(o.phase + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.42 * a; });
    o.head.rotation.x = Math.sin(o.phase * 2) * 0.05 * a + 0.1;
    o.g.position.y = Math.abs(Math.sin(o.phase)) * 0.03 * a;
  }
  for (const wh of w.wheels) wh.m.rotation.x = dist / wh.r;
}
