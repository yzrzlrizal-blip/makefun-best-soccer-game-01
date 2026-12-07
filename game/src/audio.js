// Senja Kickoff — every sound is synthesised with WebAudio: no audio files,
// no network. A whistle, a kick thump, a crowd cheer and a UI click.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
  }

  // The context can only start after a user gesture; call from input handlers.
  ensure() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.5;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    } catch (_e) {
      // No audio on this browser: the game plays silent, never crashes.
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  // A short burst of filtered noise, used for kicks and crowd swells.
  noiseBurst({ seconds, freq, q, gain, when = 0 }) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const dur = seconds;
    const buffer = this.ctx.createBuffer(1, Math.ceil(this.ctx.sampleRate * dur), this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter).connect(g).connect(this.master);
    src.start(t0);
    src.stop(t0 + dur);
  }

  // A pitched blip: oscillator with a quick pitch slide and decay.
  blip({ freq, endFreq, seconds, type, gain, when = 0 }) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + seconds);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  // A boot meeting the ball: low thump plus a touch of noise.
  kick(power = 1) {
    this.blip({ freq: 150, endFreq: 55, seconds: 0.12, type: 'sine', gain: 0.5 * power });
    this.noiseBurst({ seconds: 0.06, freq: 900, q: 1, gain: 0.25 * power });
  }

  // The referee's whistle: two peeps, the second longer.
  whistle(times = 2) {
    for (let i = 0; i < times; i++) {
      const dur = i === times - 1 ? 0.55 : 0.28;
      this.blip({ freq: 2350, endFreq: 2250, seconds: dur, type: 'square', gain: 0.12, when: i * 0.4 });
    }
  }

  // The crowd rising as one: a noise swell that holds, then falls away.
  cheer(seconds = 1.8) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const buffer = this.ctx.createBuffer(1, Math.ceil(this.ctx.sampleRate * seconds), this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 800;
    filter.Q.value = 0.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t0);
    g.gain.exponentialRampToValueAtTime(0.4, t0 + 0.25);
    g.gain.setValueAtTime(0.4, t0 + seconds * 0.55);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    src.connect(filter).connect(g).connect(this.master);
    src.start(t0);
    src.stop(t0 + seconds);
  }

  // A soft UI click for menus.
  click() {
    this.blip({ freq: 660, endFreq: 520, seconds: 0.07, type: 'triangle', gain: 0.18 });
  }
}
