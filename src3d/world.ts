// The frozen Mississippi at dusk, built from simple forms: Nauvoo's bluff behind (west),
// a mile of snow-dusted ice, and the Iowa shore ahead (east). World units are metres; +x is east.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const RIVER_W = 0, RIVER_E = 420;          // the ice runs from x 0 to x 420
export const pathZ = (x: number) => 5 * Math.sin(x / 47) + 2.5 * Math.sin(x / 19 + 1);

// ---------- noise ----------
const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function vnoise(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export const fbm = (x: number, y: number) => vnoise(x, y) * 0.55 + vnoise(x * 2.1, y * 2.1) * 0.28 + vnoise(x * 4.3, y * 4.3) * 0.17;
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Snow drift depth on the ice (0..1). */
export const drift = (x: number, z: number) => smooth(0.42, 0.75, fbm(x / 22 + 3, z / 9));
/** Dark, thin, wind-scoured ice (0..1): keep the family off it. */
export const thinIce = (x: number, z: number) => (x > 30 && x < RIVER_E - 30 ? smooth(0.68, 0.74, fbm(x / 30 + 11, z / 24 - 5)) * smooth(6, 14, Math.abs(z - pathZ(x))) : 0);

export function height(x: number, z: number) {
  const west = smooth(0, -70, x), east = smooth(RIVER_E, RIVER_E + 60, x);
  let h = drift(x, z) * 0.35;
  h += west * (26 + fbm(z / 40, 1) * 14) + smooth(-5, -25, x) * fbm(x / 9, z / 9) * 2;
  h += east * (5 + fbm(z / 30, 4) * 9) + east * fbm(x / 12, z / 12) * 1.5;
  h += smooth(150, 260, Math.abs(z)) * 8 * fbm(x / 50, z / 50);   // far river banks closing in
  return h;
}

const C = {
  ice: new THREE.Color('#8ea6bb'), iceDark: new THREE.Color('#41586e'), snow: new THREE.Color('#eef1f5'),
  snowWarm: new THREE.Color('#f6eee4'), grass: new THREE.Color('#8a7a62'), rock: new THREE.Color('#6d6258'),
};

export function terrain() {
  const W = 1100, D = 640;
  const g = new THREE.PlaneGeometry(W, D, 260, 150);
  g.rotateX(-Math.PI / 2);
  g.translate(RIVER_E / 2, 0, 0);
  const p = g.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const h = height(x, z);
    p.setY(i, h);
    const onRiver = x > -4 && x < RIVER_E + 4 && Math.abs(z) < 230;
    if (onRiver) {
      c.copy(C.ice).lerp(C.snow, Math.min(1, drift(x, z) * 1.1 + fbm(x / 3, z / 3) * 0.25));
      c.lerp(C.iceDark, thinIce(x, z) * 0.85);
      const rut = Math.abs(z - pathZ(x));
      if (rut < 3) c.lerp(new THREE.Color('#9aa5b0'), (1 - rut / 3) * 0.35);   // the company's beaten track
    } else {
      const slope = fbm(x / 6, z / 6);
      c.copy(C.snow).lerp(C.snowWarm, 0.4);
      if (slope > 0.58) c.lerp(C.grass, (slope - 0.58) * 2.2);
      if (slope > 0.7) c.lerp(C.rock, 0.4);
    }
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
  m.receiveShadow = true;
  return m;
}

/** Sky dome: sunset glow low in the west behind Nauvoo, dusk blue ahead in the east. */
export function sky(sunDir: THREE.Vector3) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { sun: { value: sunDir.clone().normalize() } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }`,
    fragmentShader: `uniform vec3 sun; varying vec3 vDir;
      void main(){
        float h = clamp(vDir.y, -0.1, 1.0);
        vec3 zen = vec3(0.16,0.22,0.40), mid = vec3(0.47,0.52,0.66), hor = vec3(0.86,0.72,0.66);
        vec3 col = mix(hor, mid, smoothstep(0.0, 0.18, h));
        col = mix(col, zen, smoothstep(0.18, 0.75, h));
        float s = max(dot(normalize(vDir), sun), 0.0);
        col += vec3(1.0,0.62,0.32) * pow(s, 6.0) * 0.55 * (1.0 - smoothstep(0.0,0.5,h));
        col += vec3(1.0,0.85,0.6) * pow(s, 300.0) * 1.6;
        // a few brush-like cloud bands
        float band = sin(vDir.x*7.0 + vDir.z*3.0 + sin(vDir.z*11.0)*0.6) * 0.5 + 0.5;
        col = mix(col, col*0.86 + vec3(0.05,0.03,0.06), smoothstep(0.6,0.95,band) * smoothstep(0.05,0.12,h) * (1.0-smoothstep(0.3,0.5,h)) * 0.6);
        gl_FragColor = vec4(pow(col, vec3(2.2)), 1.0);   // to linear: the painter converts back
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), mat);
  m.frustumCulled = false;
  m.renderOrder = -1;
  return m;
}

/** Bare winter trees as one instanced mesh. */
export function trees(count: number, place: (i: number) => [number, number] | null) {
  const parts: THREE.BufferGeometry[] = [];
  const trunk = new THREE.CylinderGeometry(0.12, 0.28, 7, 5); trunk.translate(0, 3.5, 0); parts.push(trunk);
  let s = 9;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 9; i++) {
    const len = 2 + r() * 2.5;
    const b = new THREE.CylinderGeometry(0.03, 0.09, len, 4); b.translate(0, len / 2, 0);
    b.rotateZ(0.5 + r() * 0.6); b.rotateY(r() * Math.PI * 2); b.translate(0, 2.4 + i * 0.5, 0);
    parts.push(b);
  }
  const geo = mergeGeometries(parts.map(p => p.toNonIndexed()));
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: '#4a3f38' }), count);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  let n = 0;
  for (let i = 0; i < count; i++) {
    const at = place(i); if (!at) continue;
    const [x, z] = at; const sc = 0.7 + hash(x, z) * 0.8;
    q.setFromEuler(e.set((hash(z, x) - 0.5) * 0.1, hash(x + 1, z) * 6.3, 0));
    m.compose(new THREE.Vector3(x, height(x, z) - 0.2, z), q, new THREE.Vector3(sc, sc * (0.8 + hash(x, 3) * 0.5), sc));
    mesh.setMatrixAt(n++, m);
  }
  mesh.count = n;
  mesh.castShadow = true;
  return mesh;
}

/** Nauvoo on its bluff: plain houses, and the temple pale against the sunset. */
export function nauvoo() {
  const g = new THREE.Group();
  const wall = new THREE.MeshLambertMaterial({ color: '#b9a48c' }), roof = new THREE.MeshLambertMaterial({ color: '#5b5250' });
  const brick = new THREE.MeshLambertMaterial({ color: '#a26a52' });
  for (let i = 0; i < 34; i++) {
    const x = -30 - hash(i, 1) * 80, z = -140 + i * 8.5 + hash(i, 2) * 4;
    const y = height(x, z);
    const w = 5 + hash(i, 3) * 4, d = 6 + hash(i, 4) * 3, h = 3.5 + hash(i, 5) * 2.5;
    const house = new THREE.Mesh(new THREE.BoxGeometry(d, h, w), i % 3 ? wall : brick); house.position.set(x, y + h / 2 - 0.5, z);
    const rf = new THREE.Mesh(new THREE.CylinderGeometry(0.01, w * 0.62, 2.4, 4, 1), roof);
    rf.rotation.set(0, Math.PI / 4, 0); rf.scale.set(d / w, 1, 1); rf.position.set(x, y + h + 0.6, z);
    g.add(house, rf);
  }
  // the temple: limestone body, stepped tower, a spire
  const stone = new THREE.MeshLambertMaterial({ color: '#e7dfd0' });
  const tx = -95, tz = -18, ty = height(tx, tz);
  const body = new THREE.Mesh(new THREE.BoxGeometry(38, 18, 26), stone); body.position.set(tx, ty + 9, tz);
  const roofT = new THREE.Mesh(new THREE.BoxGeometry(38, 3, 22), new THREE.MeshLambertMaterial({ color: '#8f8a84' })); roofT.position.set(tx, ty + 19.5, tz);
  const t1 = new THREE.Mesh(new THREE.BoxGeometry(8, 8, 8), stone); t1.position.set(tx + 15, ty + 24, tz);
  const t2 = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.6, 7, 8), stone); t2.position.set(tx + 15, ty + 31, tz);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(3.1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#c9b46a' })); dome.position.set(tx + 15, ty + 34.5, tz);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.5, 6, 6), new THREE.MeshLambertMaterial({ color: '#c9b46a' })); spire.position.set(tx + 15, ty + 40, tz);
  g.add(body, roofT, t1, t2, dome, spire);
  g.traverse(o => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

/** Brush stakes the company set along the safe way. */
export function stakes() {
  const geo = mergeGeometries([0, 1, 2, 3].map(i => { const b = new THREE.CylinderGeometry(0.02, 0.04, 1.6, 3); b.rotateZ((i - 1.5) * 0.18); b.translate(0, 0.7, 0); return b.toNonIndexed(); }));
  const n = 60, mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: '#4d3d2c' }), n);
  const m = new THREE.Matrix4();
  for (let i = 0; i < n; i++) {
    const x = 10 + i * 7, side = i % 2 ? 1 : -1, z = pathZ(x) + side * 4.2;
    m.makeTranslation(x, height(x, z) - 0.1, z); mesh.setMatrixAt(i, m);
  }
  mesh.castShadow = true;
  return mesh;
}
