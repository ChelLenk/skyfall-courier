// audio.js — synthesised sound only: engine hum tied to throttle and speed,
// wind rush, gate chime, touchdown thump, stall warble and crash. No assets.

export class Sound {
  constructor() { this.ctx = null; this.muted = false; }
  ensure() {
    if (this.ctx || typeof AudioContext === 'undefined') return;
    const ctx = this.ctx = new AudioContext();
    this.master = ctx.createGain(); this.master.gain.value = 0.5;
    this.master.connect(ctx.destination);
    // Engine: two detuned saws through a lowpass, pitch follows the throttle.
    this.engineGain = ctx.createGain(); this.engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 640;
    this.oscA = ctx.createOscillator(); this.oscA.type = 'sawtooth';
    this.oscB = ctx.createOscillator(); this.oscB.type = 'square';
    this.oscA.connect(filter); this.oscB.connect(filter);
    filter.connect(this.engineGain); this.engineGain.connect(this.master);
    this.oscA.start(); this.oscB.start();
    // Wind: filtered noise, louder with airspeed.
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource(); noise.buffer = buf; noise.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.6;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
    noise.connect(bp); bp.connect(this.windGain); this.windGain.connect(this.master);
    noise.start();
  }
  update(f, flying) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rpm = flying ? 42 + f.throttle * 74 + (f.boost ? 22 : 0) : 0;
    this.oscA.frequency.setTargetAtTime(rpm, t, 0.08);
    this.oscB.frequency.setTargetAtTime(rpm * 0.5 + 2, t, 0.08);
    this.engineGain.gain.setTargetAtTime(this.muted || !flying ? 0 : 0.055 + f.throttle * 0.05, t, 0.1);
    this.windGain.gain.setTargetAtTime(this.muted || !flying ? 0 : Math.min(0.11, f.speed / 1600), t, 0.15);
  }
  blip(freq, dur = 0.16, type = 'sine', gain = 0.16, slide = 0) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  gate(clean) { this.blip(clean ? 1180 : 880, 0.22, 'sine', 0.18); setTimeout(() => this.blip(clean ? 1560 : 1170, 0.26, 'sine', 0.15), 90); }
  thump() { this.blip(74, 0.3, 'sine', 0.3, -34); }
  scrape() { this.blip(210, 0.18, 'sawtooth', 0.07, -90); }
  stall() { this.blip(620, 0.13, 'square', 0.045); }
  crash() { this.blip(120, 0.8, 'sawtooth', 0.26, -92); this.blip(58, 1, 'sine', 0.3, -26); }
  win() { [660, 880, 1100, 1320].forEach((n, i) => setTimeout(() => this.blip(n, 0.34, 'triangle', 0.16), i * 130)); }
}
