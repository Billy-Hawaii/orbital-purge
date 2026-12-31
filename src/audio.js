// ORBITAL PURGE — tiny procedural Web Audio soundscape. No audio files.

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.noiseBuffer = null;
    this.ambient = null;
    this.last = new Map();
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.46;
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -15; comp.knee.value = 18; comp.ratio.value = 4;
    comp.attack.value = 0.005; comp.release.value = 0.22;
    this.master.connect(comp).connect(this.ctx.destination);
    const length = Math.floor(this.ctx.sampleRate * 1.1);
    this.noiseBuffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    let brown = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      brown = (brown + 0.03 * white) / 1.03;
      data[i] = white * 0.55 + brown * 2.2;
    }
    this._ambient();
  }

  _ambient() {
    if (!this.ctx || this.ambient) return;
    const ctx = this.ctx;
    this.ambient = ctx.createGain();
    this.ambient.gain.value = 0.12;
    this.ambient.connect(this.master);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 170; filter.Q.value = 1.2;
    filter.connect(this.ambient);
    for (const [freq, gain, type] of [[41, 0.12, 'sawtooth'], [55, 0.08, 'sine'], [82.5, 0.026, 'triangle']]) {
      const osc = ctx.createOscillator(); osc.type = type; osc.frequency.value = freq;
      const g = ctx.createGain(); g.gain.value = gain;
      osc.connect(g).connect(filter); osc.start();
    }
    const lfo = ctx.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 0.09;
    const lg = ctx.createGain(); lg.gain.value = 46;
    lfo.connect(lg).connect(filter.frequency); lfo.start();
    const wind = ctx.createBufferSource(); wind.buffer = this.noiseBuffer; wind.loop = true;
    const wf = ctx.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 260; wf.Q.value = 0.6;
    const wg = ctx.createGain(); wg.gain.value = 0.036;
    wind.connect(wf).connect(wg).connect(this.ambient); wind.start();
    const pulse = ctx.createOscillator(); pulse.type = 'sine'; pulse.frequency.value = 0.72;
    const pg = ctx.createGain(); pg.gain.value = 0.022;
    pulse.connect(pg).connect(this.ambient); pulse.start();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.setTargetAtTime(muted ? 0 : 0.46, this.ctx.currentTime, 0.035);
  }

  toggleMuted() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  _tone({ freq = 440, to = freq, duration = 0.12, type = 'sine', gain = 0.07, delay = 0 }) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t);
    if (to !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + duration);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(g).connect(this.master); osc.start(t); osc.stop(t + duration + 0.02);
  }

  _noise({ duration = 0.12, gain = 0.07, type = 'lowpass', from = 1200, to = from, q = 0.8, delay = 0 }) {
    if (!this.ctx || this.muted || !this.noiseBuffer) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(Math.max(40, from), t);
    if (to !== from) f.frequency.exponentialRampToValueAtTime(Math.max(40, to), t + duration);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.007);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    src.connect(f).connect(g).connect(this.master); src.start(t); src.stop(t + duration + 0.03);
  }

  _throttle(key, gap) {
    const now = this.ctx?.currentTime ?? 0;
    const prev = this.last.get(key) ?? -999;
    if (now - prev < gap) return false;
    this.last.set(key, now);
    return true;
  }

  click() { this.init(); this._tone({ freq: 540, to: 740, duration: 0.045, type: 'triangle', gain: 0.032 }); }
  error() { this._tone({ freq: 180, to: 118, duration: 0.14, type: 'square', gain: 0.07 }); }

  handle(event) {
    if (!this.ctx) return;
    switch (event.type) {
      case 'shot':
        if (event.weapon === 'ripper') {
          if (!this._throttle('shot-ripper', 0.08)) break;
          this._noise({ duration: 0.2, gain: 0.19, type: 'lowpass', from: 2300, to: 160 });
          this._tone({ freq: 125, to: 42, duration: 0.22, type: 'sawtooth', gain: 0.13 });
          break;
        }
        if (event.weapon === 'grinder') {
          if (!this._throttle('shot-grinder', 0.035)) break;
          this._noise({ duration: 0.045, gain: 0.085, type: 'bandpass', from: 980, to: 480, q: 1.2 });
          this._tone({ freq: 155, to: 72, duration: 0.05, type: 'square', gain: 0.055 });
          break;
        }
        if (!this._throttle('shot', 0.048)) break;
        this._noise({ duration: 0.045, gain: 0.055, type: 'highpass', from: 1700, to: 1000 });
        this._tone({ freq: 190, to: 72, duration: 0.06, type: 'square', gain: 0.04 });
        break;
      case 'enemyHit':
        if (!this._throttle('hit', 0.045)) break;
        this._tone({ freq: 240, to: 120, duration: 0.045, type: 'triangle', gain: 0.028 });
        break;
      case 'enemyKilled':
        if (!this._throttle('kill', 0.04)) break;
        this._noise({ duration: 0.18, gain: 0.09, type: 'bandpass', from: 700, to: 260, q: 1.5 });
        this._tone({ freq: 150, to: 52, duration: 0.17, type: 'sine', gain: 0.07 });
        if (event.gibbed) {
          this._noise({ duration: 0.32, gain: 0.17, type: 'lowpass', from: 950, to: 110 });
          this._tone({ freq: 95, to: 34, duration: 0.28, type: 'sawtooth', gain: 0.11 });
          this._noise({ duration: 0.12, gain: 0.08, type: 'bandpass', from: 1600, to: 420, q: 2.2 });
        }
        break;
      case 'playerHurt':
        if (!this._throttle('hurt', 0.12)) break;
        this._tone({ freq: 130, to: 55, duration: 0.17, type: 'sawtooth', gain: 0.11 });
        this._noise({ duration: 0.12, gain: 0.085, type: 'lowpass', from: 900, to: 220 });
        break;
      case 'reloadStarted':
        this._tone({ freq: 260, to: 180, duration: 0.07, type: 'square', gain: 0.04 });
        break;
      case 'reloaded':
        this._tone({ freq: 190, duration: 0.045, type: 'square', gain: 0.05 });
        this._tone({ freq: 320, duration: 0.08, type: 'triangle', gain: 0.05, delay: 0.08 });
        break;
      case 'dryFire':
        if (!this._throttle('dry', 0.28)) break;
        this._tone({ freq: 720, duration: 0.026, type: 'square', gain: 0.035 });
        break;
      case 'weaponSwitched':
        this._tone({ freq: 190, to: 90, duration: 0.06, type: 'square', gain: 0.045 });
        this._tone({ freq: 330, duration: 0.05, type: 'triangle', gain: 0.045, delay: 0.06 });
        break;
      case 'dash':
        this._noise({ duration: 0.2, gain: 0.085, type: 'bandpass', from: 500, to: 1900, q: 1.1 });
        this._tone({ freq: 190, to: 360, duration: 0.13, type: 'triangle', gain: 0.045 });
        break;
      case 'stimUsed':
        this._noise({ duration: 0.22, gain: 0.06, type: 'highpass', from: 1900, to: 3600 });
        this._tone({ freq: 520, to: 820, duration: 0.22, type: 'sine', gain: 0.05 });
        break;
      case 'grenadeThrown':
        this._tone({ freq: 390, to: 210, duration: 0.09, type: 'triangle', gain: 0.04 });
        break;
      case 'grenadeExploded':
        this._noise({ duration: 0.55, gain: 0.2, type: 'lowpass', from: 1300, to: 70 });
        this._tone({ freq: 95, to: 31, duration: 0.5, type: 'sine', gain: 0.16 });
        break;
      case 'orbitalArmed':
        this._tone({ freq: 500, to: 900, duration: 0.16, type: 'triangle', gain: 0.055 });
        this._tone({ freq: 900, to: 1300, duration: 0.13, type: 'sine', gain: 0.04, delay: 0.13 });
        break;
      case 'orbitalCalled':
        this._tone({ freq: 230, to: 1200, duration: 0.85, type: 'sine', gain: 0.075 });
        this._tone({ freq: 460, to: 2400, duration: 0.85, type: 'triangle', gain: 0.038 });
        break;
      case 'orbitalImpact':
        this._noise({ duration: 0.9, gain: 0.25, type: 'lowpass', from: 1700, to: 60 });
        this._tone({ freq: 82, to: 27, duration: 0.9, type: 'sine', gain: 0.22 });
        this._tone({ freq: 1200, to: 180, duration: 0.34, type: 'sawtooth', gain: 0.055 });
        break;
      case 'stratagemDenied':
        this._tone({ freq: 190, to: 135, duration: 0.16, type: 'square', gain: 0.065 });
        break;
      case 'resupplyCalled':
        for (let i = 0; i < 3; i++) this._tone({ freq: 620 + i * 80, duration: 0.07, type: 'sine', gain: 0.038, delay: i * 0.08 });
        break;
      case 'resupplyLanded':
        this._noise({ duration: 0.2, gain: 0.1, type: 'lowpass', from: 500, to: 120 });
        this._tone({ freq: 130, to: 70, duration: 0.18, type: 'triangle', gain: 0.09 });
        this._tone({ freq: 520, duration: 0.16, type: 'sine', gain: 0.04, delay: 0.16 });
        break;
      case 'enemyAlerted':
        if (!this._throttle('alert', 0.5)) break;
        this._noise({ duration: 0.17, gain: 0.04, type: 'bandpass', from: 250, to: 700, q: 2 });
        break;
      case 'acidSpit':
        if (!this._throttle('spit', 0.1)) break;
        this._tone({ freq: 190, to: 95, duration: 0.11, type: 'sawtooth', gain: 0.045 });
        break;
      case 'bruteWindup':
        if (!this._throttle('brute', 0.25)) break;
        this._tone({ freq: 66, to: 118, duration: 0.48, type: 'sawtooth', gain: 0.085 });
        break;
      case 'bruteCharge':
        if (!this._throttle('charge', 0.25)) break;
        this._noise({ duration: 0.35, gain: 0.1, type: 'lowpass', from: 260, to: 900 });
        this._tone({ freq: 120, to: 62, duration: 0.3, type: 'sawtooth', gain: 0.08 });
        break;
      case 'sampleCollected':
        this._tone({ freq: 880, duration: 0.1, type: 'sine', gain: 0.045 });
        this._tone({ freq: 1320, duration: 0.14, type: 'sine', gain: 0.04, delay: 0.07 });
        break;
      case 'spireDestroyed':
        this._noise({ duration: 0.68, gain: 0.18, type: 'lowpass', from: 1100, to: 80 });
        this._tone({ freq: 98, to: 36, duration: 0.58, type: 'sine', gain: 0.16 });
        this._tone({ freq: 420, to: 140, duration: 0.38, type: 'triangle', gain: 0.055 });
        break;
      case 'extractionAvailable':
        this._tone({ freq: 523, duration: 0.22, type: 'triangle', gain: 0.055 });
        this._tone({ freq: 784, duration: 0.28, type: 'triangle', gain: 0.05, delay: 0.14 });
        this._tone({ freq: 1047, duration: 0.35, type: 'sine', gain: 0.04, delay: 0.28 });
        break;
      case 'extractionCalled':
        this._tone({ freq: 147, duration: 0.5, type: 'sawtooth', gain: 0.075 });
        this._tone({ freq: 196, duration: 0.5, type: 'sawtooth', gain: 0.055, delay: 0.42 });
        this._tone({ freq: 147, duration: 0.7, type: 'sawtooth', gain: 0.07, delay: 0.84 });
        break;
      case 'dropshipArrived':
        this._noise({ duration: 0.9, gain: 0.08, type: 'bandpass', from: 200, to: 500, q: 0.8 });
        this._tone({ freq: 392, duration: 0.3, type: 'triangle', gain: 0.055 });
        this._tone({ freq: 523, duration: 0.38, type: 'triangle', gain: 0.05, delay: 0.17 });
        break;
      default: break;
    }
  }

  stinger(result) {
    if (!this.ctx) return;
    if (result === 'victory') {
      for (const [i, f] of [392, 523, 659, 784, 1047].entries()) this._tone({ freq: f, duration: 0.62, type: 'triangle', gain: 0.068, delay: i * 0.13 });
    } else {
      for (const [i, f] of [196, 174, 147, 98].entries()) this._tone({ freq: f, duration: 0.58, type: 'sawtooth', gain: 0.075, delay: i * 0.19 });
    }
  }
}
