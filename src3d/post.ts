// Three painterly looks, applied over the rendered 3D scene:
//  0 Gouache: a Kuwahara filter flattens forms into brush-like patches, with pigment edges and paper.
//  1 Soft light: clean, glowing, Journey-like; a little bloom, grain and vignette.
//  2 Ink and wash: ink lines from depth and tone, a limited wash of color, paper.
import * as THREE from 'three';

export const STYLES = ['Gouache', 'Soft light', 'Ink and wash'];

export class Painter {
  rt: THREE.WebGLRenderTarget;
  acc: THREE.WebGLRenderTarget[]; accI = 0;
  mist = new THREE.Vector3(0, 1, 0);
  mat: THREE.ShaderMaterial; blend: THREE.ShaderMaterial; blendScene = new THREE.Scene();
  quad: THREE.Mesh; cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); scene = new THREE.Scene();
  constructor(private renderer: THREE.WebGLRenderer, w: number, h: number) {
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(w, h), samples: 0 });
    const mk = () => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false });
    this.acc = [mk(), mk()];
    this.blend = new THREE.ShaderMaterial({
      uniforms: { tPrev: { value: null }, tCur: { value: this.rt.texture }, w: { value: 1 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: `uniform sampler2D tPrev, tCur; uniform float w; varying vec2 vUv;
        void main(){ gl_FragColor = vec4(mix(texture2D(tPrev, vUv).rgb, texture2D(tCur, vUv).rgb, w), 1.0); }`,
      depthTest: false, depthWrite: false,
    });
    const bq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.blend); bq.frustumCulled = false; this.blendScene.add(bq);
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        tCol: { value: this.rt.texture }, tDepth: { value: this.rt.depthTexture }, res: { value: new THREE.Vector2(w, h) },
        mode: { value: 0 }, time: { value: 0 }, near: { value: 0.1 }, far: { value: 1200 }, warmth: { value: 0 },
        tAcc: { value: null }, expo: { value: 0 }, mist: { value: new THREE.Vector3(0, 1, 0) },
      },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: FRAG,
      depthTest: false, depthWrite: false,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }
  setSize(w: number, h: number) { this.rt.setSize(w, h); this.acc.forEach(a => a.setSize(w, h)); (this.mat.uniforms.res.value as THREE.Vector2).set(w, h); }
  /** accW > 0 folds this frame into the long exposure (1 starts a new plate); expo fades the silver in. */
  render(scene: THREE.Scene, cam: THREE.PerspectiveCamera, mode: number, t: number, warmth: number, accW = 0, expo = 0) {
    const u = this.mat.uniforms;
    u.mode.value = mode; u.time.value = t; (u.mist.value as THREE.Vector3).copy(this.mist); u.near.value = cam.near; u.far.value = cam.far; u.warmth.value = warmth;
    this.renderer.setRenderTarget(this.rt);
    this.renderer.render(scene, cam);
    if (accW > 0) {
      const prev = this.acc[this.accI], next = this.acc[1 - this.accI];
      this.blend.uniforms.tPrev.value = prev.texture; this.blend.uniforms.w.value = accW;
      this.renderer.setRenderTarget(next); this.renderer.render(this.blendScene, this.cam);
      this.accI = 1 - this.accI;
    }
    u.tAcc.value = this.acc[this.accI].texture; u.expo.value = expo;
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.scene, this.cam);
  }
}

const FRAG = /* glsl */`
precision highp float;
uniform sampler2D tCol; uniform sampler2D tDepth; uniform sampler2D tAcc; uniform vec2 res; uniform int mode; uniform float time, near, far, warmth, expo; uniform vec3 mist;
varying vec2 vUv;

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y); }
float fbm(vec2 p){ return noise(p)*0.5 + noise(p*2.03)*0.3 + noise(p*4.1)*0.2; }
float paper(vec2 px){ return fbm(px/3.0)*0.6 + fbm(px/40.0)*0.4; }
vec3 col(vec2 uv){ return texture2D(tCol, uv).rgb; }
float lum(vec3 c){ return dot(c, vec3(0.299,0.587,0.114)); }
float lin(float d){ float z = d*2.0-1.0; return (2.0*near*far)/(far+near - z*(far-near)); }

vec3 kuwahara(vec2 uv, float r){
  vec2 px = 1.0/res;
  vec3 m[4]; vec3 s[4];
  for (int k=0;k<4;k++){ m[k]=vec3(0.0); s[k]=vec3(0.0); }
  for (int j=0;j<=3;j++) for (int i=0;i<=3;i++){
    vec2 o = vec2(float(i), float(j)) * r / 3.0 * px;
    vec3 c0 = col(uv + vec2(-o.x,-o.y)); m[0]+=c0; s[0]+=c0*c0;
    vec3 c1 = col(uv + vec2( o.x,-o.y)); m[1]+=c1; s[1]+=c1*c1;
    vec3 c2 = col(uv + vec2(-o.x, o.y)); m[2]+=c2; s[2]+=c2*c2;
    vec3 c3 = col(uv + vec2( o.x, o.y)); m[3]+=c3; s[3]+=c3*c3;
  }
  float best = 1e9; vec3 outc = vec3(0.0);
  for (int k=0;k<4;k++){
    vec3 mu = m[k]/16.0; vec3 v = abs(s[k]/16.0 - mu*mu);
    float sv = v.r+v.g+v.b;
    if (sv < best){ best = sv; outc = mu; }
  }
  return outc;
}

vec3 dagOf(vec3 base, vec2 uv, vec2 fc){
  float l = lum(base);
  float lp = pow(l, 1.0/2.2); float sil = smoothstep(0.12, 0.85, lp); sil = sil*sil*(3.0-2.0*sil);
  vec3 silverP = mix(vec3(0.06,0.065,0.07), vec3(0.93,0.93,0.9), sil);
  float sat = max(base.r, max(base.g, base.b)) - min(base.r, min(base.g, base.b));
  silverP = mix(silverP, silverP*vec3(1.3,0.8,0.72), smoothstep(0.05, 0.2, sat) * step(base.b, base.r) * 0.7 * step(lin(texture2D(tDepth, uv).r), 80.0));
  silverP *= 1.0 + smoothstep(0.9, 0.0, length(uv - vec2(0.35, 0.3))) * 0.08;
  silverP *= 0.94 + 0.08*noise(fc*0.7);
  silverP -= smoothstep(0.985, 1.0, noise(fc/2.0 + 31.0)) * 0.2;
  return pow(max(silverP, 0.0), vec3(2.2));
}

void main(){
  vec2 uv = vUv; vec2 px = 1.0/res; vec2 fc = uv*res;
  float pap = paper(fc);
  vec3 c;
  if (mode == 0) {
    // brush wobble: nudge the lookup by low-frequency noise so edges aren't machine-straight
    vec2 wob = (vec2(fbm(fc/18.0), fbm(fc/18.0+7.3)) - 0.5) * 3.0 * px;
    float d = lin(texture2D(tDepth, uv).r);
    float r = mix(5.0, 2.5, smoothstep(10.0, 80.0, d));
    c = kuwahara(uv + wob, r);
    // pigment pooling at the edges of patches
    float e = length(vec2(lum(col(uv+vec2(px.x*2.0,0.0)))-lum(col(uv-vec2(px.x*2.0,0.0))), lum(col(uv+vec2(0.0,px.y*2.0)))-lum(col(uv-vec2(0.0,px.y*2.0)))));
    c *= 1.0 - smoothstep(0.03, 0.25, e) * 0.22;
    c = mix(c, floor(c*14.0+0.5)/14.0, 0.35);
    c *= 0.9 + 0.12*pap;
    c = mix(c, c*vec3(1.04,1.0,0.94), 0.6);
  } else if (mode == 1) {
    c = col(uv);
    vec3 b = vec3(0.0);
    for (int i=0;i<8;i++){ float a = float(i)*0.785; vec2 o = vec2(cos(a), sin(a))*px*9.0; vec3 s = col(uv+o); b += max(s-0.62, 0.0); }
    c += b/8.0*0.9;
    c *= 0.96 + 0.06*noise(fc*0.9 + time*40.0);
  } else if (mode == 3 || mode == 5) {
    c = dagOf(mode == 5 ? texture2D(tAcc, uv).rgb : col(uv), uv, fc);
  } else if (mode == 4) {
    // journal: ink line from depth edges and folds of tone, sepia wash only in shadows, on the page
    float d0 = lin(texture2D(tDepth, uv).r);
    // second difference: flat ground at a grazing angle has a steady depth slope and gets no line,
    // only real breaks (silhouettes, creases) do
    float dx = lin(texture2D(tDepth, uv+vec2(px.x,0.0)).r) + lin(texture2D(tDepth, uv-vec2(px.x,0.0)).r) - 2.0*d0;
    float dy = lin(texture2D(tDepth, uv+vec2(0.0,px.y)).r) + lin(texture2D(tDepth, uv-vec2(0.0,px.y)).r) - 2.0*d0;
    float de = length(vec2(dx,dy)) / (d0*d0*0.002 + 0.03);
    float ink = smoothstep(0.45, 1.0, de * (0.7 + 0.6*noise(fc/3.0)));
    float l = pow(lum(col(uv)), 1.0/2.2);
    float hatch = step(0.6, fract((fc.x + fc.y) / 6.0)) * smoothstep(0.36, 0.2, l) * 0.45 * step(d0, 90.0);
    vec3 pageC = vec3(0.93,0.88,0.78) * (0.92 + 0.1*pap);
    vec3 wash = mix(pageC, vec3(0.62,0.5,0.38), smoothstep(0.75, 0.35, l) * 0.45 * step(d0, 150.0));
    float sat = max(col(uv).r, max(col(uv).g, col(uv).b)) - min(col(uv).r, min(col(uv).g, col(uv).b));
    wash = mix(wash, wash*vec3(1.0,0.72,0.62), smoothstep(0.15,0.35,sat)*0.6);
    c = mix(wash, vec3(0.17,0.13,0.11), max(max(ink, hatch*0.6), smoothstep(0.12, 0.05, l) * step(d0, 120.0)));   // the darkest things are laid in solid ink
    // snow-blind: the page itself swallows whatever is far (mist = near, far, amount)
    if (mist.z > 0.0) c = mix(c, pageC * 1.03, smoothstep(mist.x, mist.y, d0) * mist.z);
    c = pow(c, vec3(2.2));
    if (expo > 0.0) c = mix(c, dagOf(texture2D(tAcc, uv).rgb, uv, fc), expo);
  } else {
    float d0 = lin(texture2D(tDepth, uv).r);
    float dx = lin(texture2D(tDepth, uv+vec2(px.x,0.0)).r) - lin(texture2D(tDepth, uv-vec2(px.x,0.0)).r);
    float dy = lin(texture2D(tDepth, uv+vec2(0.0,px.y)).r) - lin(texture2D(tDepth, uv-vec2(0.0,px.y)).r);
    float de = length(vec2(dx,dy)) / max(d0*0.035, 0.05);
    float lx = lum(col(uv+vec2(px.x,0.0)))-lum(col(uv-vec2(px.x,0.0)));
    float ly = lum(col(uv+vec2(0.0,px.y)))-lum(col(uv-vec2(0.0,px.y)));
    float le = length(vec2(lx,ly))*4.0;
    float ink = smoothstep(0.25, 0.75, max(de, le) * (0.8 + 0.4*noise(fc/4.0)));
    vec3 base = col(uv);
    float l = lum(base);
    vec3 wash = mix(vec3(l), base, 0.55);
    wash = floor(wash*5.0+0.5)/5.0*0.5 + wash*0.5;
    vec3 paperC = vec3(0.95,0.92,0.86);
    c = mix(paperC, wash*1.05, smoothstep(0.0, 0.9, 1.0-l*0.5));
    c *= 0.92 + 0.1*pap;
    c = mix(c, vec3(0.13,0.12,0.13), ink*0.85);
  }
  // singing warms the whole picture a little
  c = mix(c, c*vec3(1.12,1.02,0.86) + vec3(0.03,0.015,0.0), warmth);
  float vig = smoothstep(1.25, 0.35, length((uv-0.5)*vec2(res.x/res.y, 1.0)));
  c *= mix(0.72, 1.0, vig);
  c = pow(max(c, 0.0), vec3(1.0/2.2));
  gl_FragColor = vec4(c, 1.0);
}`;
