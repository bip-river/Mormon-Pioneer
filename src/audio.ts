// All sound is synthesized live with the Web Audio API: wind, rain, fire, wheels, mud, the ice,
// a brass band, and the hymn "All Is Well" on fiddle, reed organ and the family's voices.

import { ALL_IS_WELL, ALL_IS_WELL_CHORDS, Note, QUICKSTEP, QUICKSTEP_ROOTS } from './hymn';
import { caption } from './ui';

export type HymnMode = 'solo' | 'camp' | 'sing' | 'lament';
export interface HymnOpts { verses?: number; bpm?: number; onBar?: (verse: number, bar: number) => void }

const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

class Engine {
  ctx: AudioContext | null = null;
  master!: GainNode;
  verb!: ConvolverNode;
  verbIn!: GainNode;
  muted = false;
  private noise!: AudioBuffer;
  private windGain: GainNode | null = null;
  private fireTimer = 0;
  private hymnNodes: AudioScheduledSourceNode[] = [];
  private hymnEnd = 0;
  private hymnTimers: number[] = [];
  private voiceBus: GainNode | null = null;
  private crowdBus: GainNode | null = null;
  private rainGain: GainNode | null = null;

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      if (!AC) return;
      const c = (this.ctx = new AC());
      this.master = c.createGain();
      this.master.gain.value = this.muted ? 0 : 0.9;
      const comp = c.createDynamicsCompressor();
      this.master.connect(comp).connect(c.destination);
      // Open-air reverb: a long, soft noise tail.
      const len = c.sampleRate * 2.8;
      const ir = c.createBuffer(2, len, c.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
      }
      this.verb = c.createConvolver(); this.verb.buffer = ir;
      this.verbIn = c.createGain(); this.verbIn.gain.value = 0.35;
      this.verbIn.connect(this.verb).connect(this.master);
      this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      const nd = this.noise.getChannelData(0);
      for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    }
    this.ctx.resume().catch(() => {});
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.1);
  }

  private out(g: AudioNode, wet = 0.3) {
    g.connect(this.master);
    if (wet > 0) { const s = this.ctx!.createGain(); s.gain.value = wet; g.connect(s).connect(this.verbIn); }
  }

  private noiseSrc() {
    const s = this.ctx!.createBufferSource(); s.buffer = this.noise; s.loop = true; return s;
  }

  /** Steady winter wind, level 0..1. */
  wind(level: number) {
    if (!this.ctx) return;
    const c = this.ctx;
    if (!this.windGain) {
      const src = this.noiseSrc();
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 0.6;
      const lfo = c.createOscillator(); lfo.frequency.value = 0.09;
      const lg = c.createGain(); lg.gain.value = 260;
      lfo.connect(lg).connect(bp.frequency); lfo.start();
      this.windGain = c.createGain(); this.windGain.gain.value = 0;
      src.connect(bp).connect(this.windGain); this.out(this.windGain, 0.1); src.start();
    }
    this.windGain.gain.setTargetAtTime(level * 0.22, c.currentTime, 1.2);
    if (level > 0) caption('wind', 'Wind over the river');
  }

  /** Crackling fire for the night camp. */
  fire(on: boolean) {
    clearInterval(this.fireTimer);
    if (this.buffers.fire) { this.bed('fire', on ? 0.55 : 0); if (on) caption('fire', 'The campfire crackles'); return; }
    if (!on || !this.ctx) return;
    caption('fire', 'The campfire crackles');
    this.fireTimer = window.setInterval(() => {
      if (!this.ctx || Math.random() < 0.4) return;
      const c = this.ctx, t = c.currentTime;
      const s = this.noiseSrc(); const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1800 + Math.random() * 2500;
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05 + Math.random() * 0.08, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03 + Math.random() * 0.05);
      s.connect(hp).connect(g); this.out(g, 0.05); s.start(t, Math.random()); s.stop(t + 0.12);
    }, 70);
  }

  /** A wooden creak and thump from the wagon. */
  creak() {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime;
    const o = c.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(180 + Math.random() * 60, t); o.frequency.exponentialRampToValueAtTime(90, t + 0.25);
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 700; bp.Q.value = 6;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.03, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(bp).connect(g); this.out(g, 0.15); o.start(t); o.stop(t + 0.35);
  }

  /** The river ice groaning under weight: a deep boom and a high singing crack. */
  groan() {
    if (!this.ctx) { caption('ice', 'The ice groans'); return; }
    const c = this.ctx, t = c.currentTime;
    const o = c.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(32, t + 2.2);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
    o.connect(g); this.out(g, 0.5); o.start(t); o.stop(t + 2.5);
    // the eerie "pew" of ice under tension
    const p = c.createOscillator(); p.type = 'sine';
    p.frequency.setValueAtTime(2400, t + 0.1); p.frequency.exponentialRampToValueAtTime(300, t + 0.9);
    const pg = c.createGain(); pg.gain.setValueAtTime(0.0001, t); pg.gain.exponentialRampToValueAtTime(0.06, t + 0.12); pg.gain.exponentialRampToValueAtTime(0.0001, t + 1);
    p.connect(pg); this.out(pg, 0.8); p.start(t + 0.1); p.stop(t + 1.1);
    caption('ice', 'The ice groans');
  }

  /** Rain on canvas and mud, level 0..1. */
  rain(level: number) {
    if (!this.ctx) { if (level > 0) caption('rain', 'Rain'); return; }
    if (this.buffers.rain) { this.bed('rain', level * 0.6); if (level > 0) caption('rain', level > 0.6 ? 'Heavy rain' : 'Rain', 5000); return; }
    const c = this.ctx;
    if (!this.rainGain) {
      const src = this.noiseSrc();
      const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 700;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200;
      this.rainGain = c.createGain(); this.rainGain.gain.value = 0;
      src.connect(hp).connect(lp).connect(this.rainGain); this.out(this.rainGain, 0.15); src.start();
    }
    this.rainGain.gain.setTargetAtTime(level * 0.16, c.currentTime, 1.5);
    if (level > 0) caption('rain', level > 0.6 ? 'Heavy rain' : 'Rain', 5000);
  }

  /** A wet, sucking footstep or wheel in deep mud. */
  squelch() {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime;
    const s = this.noiseSrc(); const lp = c.createBiquadFilter(); lp.type = 'lowpass';
    lp.frequency.setValueAtTime(300, t); lp.frequency.exponentialRampToValueAtTime(1400, t + 0.12); lp.Q.value = 8;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    s.connect(lp).connect(g); this.out(g, 0.1); s.start(t, Math.random()); s.stop(t + 0.3);
    caption('mud', 'Mud sucks at the wheels', 2500);
  }

  /** Thomas calls the heave: a short shout, then a thud of the yoke taking weight. */
  heave(good: boolean) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime;
    const o = c.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(150, t); o.frequency.linearRampToValueAtTime(190, t + 0.1); o.frequency.exponentialRampToValueAtTime(120, t + 0.32);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
    [700, 1150, 2500].forEach((f, i) => { const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 7; const fg = c.createGain(); fg.gain.value = [3, 1.6, 0.6][i]; o.connect(bp).connect(fg).connect(g); });
    this.out(g, 0.3); o.start(t); o.stop(t + 0.4);
    const k = c.createOscillator(); k.type = 'sine'; k.frequency.setValueAtTime(good ? 90 : 60, t + 0.08); k.frequency.exponentialRampToValueAtTime(40, t + 0.35);
    const kg = c.createGain(); kg.gain.setValueAtTime(0.0001, t + 0.08); kg.gain.exponentialRampToValueAtTime(good ? 0.5 : 0.18, t + 0.1); kg.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
    k.connect(kg); this.out(kg, 0.2); k.start(t + 0.08); k.stop(t + 0.45);
    if (good) this.squelch();
  }

  /** A soft drum on the beat (the heave rhythm, the band's snare). */
  tick(at?: number, vol = 0.05) {
    if (!this.ctx) return;
    const c = this.ctx, t = at ?? c.currentTime;
    const s = this.noiseSrc(); const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = 1.2;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    s.connect(bp).connect(g); this.out(g, 0.2); s.start(t, Math.random()); s.stop(t + 0.12);
  }

  private brass(f: number, t: number, dur: number, vol: number, bright: number) {
    const c = this.ctx!;
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 2;
    lp.frequency.setValueAtTime(bright * 0.3, t); lp.frequency.exponentialRampToValueAtTime(bright, t + 0.06); lp.frequency.exponentialRampToValueAtTime(bright * 0.6, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.04);
    g.gain.setValueAtTime(vol, t + dur * 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.08);
    o.connect(lp).connect(g); this.out(g, 0.35); o.start(t); o.stop(t + dur + 0.1); this.hymnNodes.push(o);
  }

  // ---------- Recorded sounds (public domain / CC0; see public/audio/CREDITS.md) ----------
  private buffers: Record<string, AudioBuffer> = {};
  private violin: [number, string][] = [];
  private loops: Record<string, { src: AudioBufferSourceNode; g: GainNode }> = {};

  /** Fetch and decode the recordings. Safe to call more than once; resolves even if some fail. */
  async loadSamples(base = './audio/') {
    if (!this.ctx) return;
    const c = this.ctx;
    const get = async (name: string) => {
      if (this.buffers[name]) return;
      try { const r = await fetch(`${base}${name}.mp3`); this.buffers[name] = await c.decodeAudioData(await r.arrayBuffer()); } catch { /* play on without it */ }
    };
    let map: Record<string, number> = {};
    try { map = await (await fetch(`${base}violin.json`)).json(); } catch { /* none */ }
    this.violin = Object.entries(map).map(([k, v]) => [v as number, k] as [number, string]).sort((a, b) => a[0] - b[0]);
    await Promise.all(['fire', 'rain', 'ox1', 'ox2', 'creak1', 'creak2', ...this.violin.map(v => v[1])].map(get));
  }
  get samplesReady() { return this.violin.length > 0 && this.violin.every(([, k]) => this.buffers[k]); }

  /** Play a recording once. rate shifts pitch and speed together. */
  play(name: string, o: { vol?: number; rate?: number; at?: number; wet?: number; dur?: number } = {}) {
    const b = this.buffers[name];
    if (!this.ctx || !b) return;
    const c = this.ctx, t = o.at ?? c.currentTime;
    const src = c.createBufferSource(); src.buffer = b; src.playbackRate.value = o.rate ?? 1;
    const g = c.createGain(); g.gain.value = o.vol ?? 0.6;
    src.connect(g); this.out(g, o.wet ?? 0.2);
    if (o.dur) { g.gain.setValueAtTime(o.vol ?? 0.6, t + o.dur); g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur + 0.25); src.start(t); src.stop(t + o.dur + 0.3); }
    else src.start(t);
    return src;
  }

  /** A looping bed (fire, rain) faded to a level; 0 stops it. */
  bed(name: string, level: number) {
    const b = this.buffers[name];
    if (!this.ctx || !b) return;
    const c = this.ctx;
    let l = this.loops[name];
    if (!l && level > 0) {
      const src = c.createBufferSource(); src.buffer = b; src.loop = true;
      const g = c.createGain(); g.gain.value = 0;
      src.connect(g); this.out(g, 0.1); src.start();
      l = this.loops[name] = { src, g };
    }
    if (l) l.g.gain.setTargetAtTime(level, c.currentTime, 0.8);
  }

  /** The oxen low. */
  moo(vol = 0.5) { this.play(Math.random() < 0.5 ? 'ox1' : 'ox2', { vol, rate: 0.62 + Math.random() * 0.1, wet: 0.3 }); caption('ox', 'An ox lows'); }
  /** The wagon's wood working against itself. */
  woodCreak(vol = 0.25) {
    const n = Math.random() < 0.5 ? 'creak1' : 'creak2';
    if (!this.buffers[n]) { this.creak(); return; }
    this.play(n, { vol, rate: 0.7 + Math.random() * 0.35, dur: 0.6 + Math.random() * 0.8, wet: 0.15 });
  }

  /** A real violin: the nearest recorded note, retuned to the exact pitch. */
  private fiddleNote(m: number, t: number, dur: number, vol: number) {
    if (!this.violin.length) { this.fiddle(hz(m), t, dur, vol * 0.5); return; }
    let best = this.violin[0];
    for (const v of this.violin) if (Math.abs(v[0] - m) < Math.abs(best[0] - m)) best = v;
    const b = this.buffers[best[1]];
    if (!b || !this.ctx) return;
    const c = this.ctx;
    const src = c.createBufferSource(); src.buffer = b; src.playbackRate.value = Math.pow(2, (m - best[0]) / 12);
    const g = c.createGain(); const len = Math.min(dur + 0.15, b.duration - 0.1);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.05);
    g.gain.setValueAtTime(vol, t + len * 0.85); g.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.2);
    src.connect(g); this.out(g, 0.5); src.start(t, 0.03); src.stop(t + len + 0.3); this.hymnNodes.push(src);
  }

  /** "All Is Well" on a real fiddle, with a soft drone under it. Returns seconds. */
  fiddleHymn(o: { verses?: number; bpm?: number; low?: boolean; onBar?: (v: number, b: number) => void } = {}): number {
    this.stopHymn();
    const verses = o.verses ?? 1, beat = 60 / (o.bpm ?? 70), barLen = 4 * beat, lead = 0.2;
    const total = verses * ALL_IS_WELL.length * barLen;
    if (o.onBar) for (let v = 0; v < verses; v++) ALL_IS_WELL.forEach((_, b) => this.hymnTimers.push(window.setTimeout(() => o.onBar!(v, b), (lead + (v * 16 + b) * barLen) * 1000)));
    caption('music', 'A fiddler in the company plays “All Is Well”', 6000);
    if (!this.ctx) return total;
    let t = this.ctx.currentTime + lead;
    for (let v = 0; v < verses; v++) ALL_IS_WELL.forEach(bar => {
      for (const [m, b] of bar) { if (m) this.fiddleNote(m - (o.low ? 12 : 0), t, b * beat, 0.5); t += b * beat; }
    });
    this.hymnEnd = t;
    return total;
  }

  /** A teamster's call: "Gee!", "Haw!", "Whoa!", "Giddap!" — a short shout, captioned. */
  call(word: string) {
    caption('call', `Thomas: “${word}!”`, 1800);
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime;
    const o = c.createOscillator(); o.type = 'sawtooth';
    const p0 = word === 'Whoa' ? 160 : 190;
    o.frequency.setValueAtTime(p0, t); o.frequency.linearRampToValueAtTime(p0 * 1.15, t + 0.08); o.frequency.exponentialRampToValueAtTime(p0 * (word === 'Whoa' ? 0.7 : 0.85), t + 0.35);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
    const F = word === 'Whoa' ? [500, 850, 2400] : word === 'Gee' ? [300, 2300, 3000] : [700, 1200, 2500];
    F.forEach((f, i) => { const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 8; const fg = c.createGain(); fg.gain.value = [3, 1.6, 0.6][i]; o.connect(bp).connect(fg).connect(g); });
    this.out(g, 0.35); o.start(t); o.stop(t + 0.45);
  }

  /** A footstep crunching in snow. */
  crunch(vol = 0.06) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime;
    const s = this.noiseSrc(); const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1400 + Math.random() * 900; bp.Q.value = 0.9;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    s.connect(bp).connect(g); this.out(g, 0.05); s.start(t, Math.random()); s.stop(t + 0.16);
  }

  /** Thin ice complaining under weight: quick dry ticks and a rising whine. */
  crackle(level = 1) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime;
    for (let i = 0; i < 3 + level * 4; i++) {
      const s = this.noiseSrc(); const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2500;
      const g = c.createGain(); const tt = t + Math.random() * 0.4;
      g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(0.08 * level, tt + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.03);
      s.connect(hp).connect(g); this.out(g, 0.4); s.start(tt, Math.random()); s.stop(tt + 0.05);
    }
    caption('ice', 'The ice crackles underfoot', 1500);
  }

  get hymnPlaying() { return !!this.ctx && this.ctx.currentTime < this.hymnEnd; }

  /**
   * Play "All Is Well". solo: a lone fiddle. camp: fiddle, organ and the family in parts.
   * sing: the sing-along; the family's voices follow singLevel(), other fires follow crowdLevel().
   * lament: slow, low fiddle for a burial. Returns the length in seconds, even with sound off,
   * so lyrics and pacing still work silently. onBar fires as each bar begins.
   */
  hymn(mode: HymnMode, opts: HymnOpts = {}): number {
    this.stopHymn();
    const verses = opts.verses ?? 1;
    const bpm = opts.bpm ?? (mode === 'lament' ? 54 : mode === 'sing' ? 66 : 72);
    const beat = 60 / bpm, barLen = 4 * beat, lead = 0.15;
    const total = verses * ALL_IS_WELL.length * barLen;
    if (opts.onBar) {
      for (let v = 0; v < verses; v++) ALL_IS_WELL.forEach((_, b) => {
        this.hymnTimers.push(window.setTimeout(() => opts.onBar!(v, b), (lead + (v * ALL_IS_WELL.length + b) * barLen) * 1000));
      });
    }
    caption('music', mode === 'camp' || mode === 'sing' ? 'The family sings “All Is Well”' : mode === 'lament' ? 'A fiddle plays “All Is Well,” slowly' : 'A fiddle plays somewhere in the company', 5000);
    if (!this.ctx) return total;
    const c = this.ctx, t0 = c.currentTime + lead;
    if (mode === 'sing') {
      this.voiceBus = c.createGain(); this.voiceBus.gain.value = 0.0001; this.out(this.voiceBus, 0.5);
      this.crowdBus = c.createGain(); this.crowdBus.gain.value = 0.0001;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1600;
      this.crowdBus.connect(lp); this.out(lp, 0.9);
    }
    let t = t0;
    for (let v = 0; v < verses; v++) {
      ALL_IS_WELL.forEach((bar, bi) => {
        const bt = t;
        for (const [m, b] of bar) {
          const dur = b * beat;
          if (m) {
            if (mode === 'lament') this.fiddle(hz(m - 12), t, dur, 0.06);
            else this.fiddle(hz(m + (mode === 'solo' ? 0 : 12)), t, dur, mode === 'solo' ? 0.07 : mode === 'sing' ? 0.022 : 0.035);
            if (mode === 'camp') {
              this.voice(hz(m), t, dur, 0.06, [800, 1150, 2900]);        // women: melody
              this.voice(hz(m - 12), t, dur, 0.045, [600, 1040, 2250]);  // men: octave below
            }
            if (mode === 'sing') {
              this.voice(hz(m), t, dur, 0.07, [800, 1150, 2900], this.voiceBus!);
              this.voice(hz(m - 12), t, dur, 0.05, [600, 1040, 2250], this.voiceBus!);
              for (const d of [-9, 7]) this.voice(hz(m) * Math.pow(2, d / 1200), t + 0.03, dur, 0.035, [760, 1200, 2700], this.crowdBus!);
              this.voice(hz(m - 12), t + 0.05, dur, 0.03, [560, 1000, 2300], this.crowdBus!);
            }
          }
          t += dur;
        }
        const ch = ALL_IS_WELL_CHORDS[bi];
        if (mode === 'camp' || mode === 'sing') this.organ(ch.map(hz), bt, barLen, mode === 'sing' ? 0.018 : 0.025);
        if (mode === 'lament') this.organ([hz(ch[0] - 12)], bt, barLen, 0.02);
      });
    }
    this.hymnEnd = t;
    return total;
  }

  /** Sing-along: how loudly the family is singing, 0..1. */
  singLevel(v: number) { if (this.ctx && this.voiceBus) this.voiceBus.gain.setTargetAtTime(Math.max(0.0001, v), this.ctx.currentTime, 0.12); }
  /** Sing-along: how many other fires have joined in, 0..1. */
  crowdLevel(v: number) { if (this.ctx && this.crowdBus) this.crowdBus.gain.setTargetAtTime(Math.max(0.0001, v), this.ctx.currentTime, 1.5); }

  /** Pitt's Brass Band: an original quickstep on cornets, horns and an ophicleide-like bass. */
  band(): number {
    this.stopHymn();
    const bpm = 112, beat = 60 / bpm;
    const total = QUICKSTEP.reduce((a, n) => a + n[1], 0) * beat;
    caption('music', 'A brass band plays a quickstep', 6000);
    if (!this.ctx) return total;
    const c = this.ctx, t0 = c.currentTime + 0.15;
    let t = t0;
    for (const [m, b] of QUICKSTEP as Note[]) { this.brass(hz(m), t, b * beat * 0.92, 0.05, 2600); this.brass(hz(m - 5), t, b * beat * 0.92, 0.02, 1400); t += b * beat; }
    QUICKSTEP_ROOTS.forEach((root, i) => {
      for (let k = 0; k < 4; k++) {
        const bt = t0 + (i * 4 + k) * beat;
        this.brass(hz(k % 2 ? root + 7 : root), bt, beat * 0.5, 0.05, 700);
        this.tick(bt + beat * 0.5, k % 2 ? 0.05 : 0.03);
      }
    });
    this.hymnEnd = t;
    return total;
  }

  stopHymn() {
    this.hymnTimers.forEach(clearTimeout); this.hymnTimers = [];
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const n of this.hymnNodes) { try { n.stop(t + 0.05); } catch { /* already stopped */ } }
    this.hymnNodes = [];
    this.hymnEnd = 0;
    this.voiceBus = this.crowdBus = null;
  }

  private fiddle(f: number, t: number, dur: number, vol: number) {
    const c = this.ctx!;
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
    const vib = c.createOscillator(); vib.frequency.value = 5.4;
    const vg = c.createGain(); vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * 0.007, t + Math.min(0.4, dur * 0.6));
    vib.connect(vg).connect(o.frequency);
    const body = c.createBiquadFilter(); body.type = 'peaking'; body.frequency.value = 520; body.Q.value = 1.2; body.gain.value = 6;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200; lp.Q.value = 0.8;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.07);
    g.gain.setValueAtTime(vol, t + dur * 0.85); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.12);
    o.connect(body).connect(lp).connect(g); this.out(g, 0.45);
    o.start(t); o.stop(t + dur + 0.2); vib.start(t); vib.stop(t + dur + 0.2);
    this.hymnNodes.push(o, vib);
  }

  private voice(f: number, t: number, dur: number, vol: number, formants: number[], bus?: AudioNode) {
    const c = this.ctx!;
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
    o.detune.value = (Math.random() - 0.5) * 14;
    const vib = c.createOscillator(); vib.frequency.value = 4.8 + Math.random();
    const vg = c.createGain(); vg.gain.value = f * 0.005; vib.connect(vg).connect(o.frequency);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.12);
    g.gain.setValueAtTime(vol, t + dur * 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.2);
    formants.forEach((ff, i) => {
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = ff; bp.Q.value = 9;
      const fg = c.createGain(); fg.gain.value = [1, 0.5, 0.18][i] * 3;
      o.connect(bp).connect(fg).connect(g);
    });
    if (bus) g.connect(bus); else this.out(g, 0.6);
    o.start(t); o.stop(t + dur + 0.3); vib.start(t); vib.stop(t + dur + 0.3);
    this.hymnNodes.push(o, vib);
  }

  private organ(fs: number[], t: number, dur: number, vol = 0.025) {
    const c = this.ctx!;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.35);
    g.gain.setValueAtTime(vol, t + dur - 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.3);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1300;
    lp.connect(g); this.out(g, 0.5);
    for (const f of [...fs, fs[0] / 2]) {
      for (const d of [-6, 6]) {
        const o = c.createOscillator(); o.type = 'square'; o.frequency.value = f; o.detune.value = d;
        o.connect(lp); o.start(t); o.stop(t + dur + 0.4); this.hymnNodes.push(o);
      }
    }
  }
}

export const audio = new Engine();
