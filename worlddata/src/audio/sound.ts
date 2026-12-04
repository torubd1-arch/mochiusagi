// 効果音（Web Audio で合成。音声ファイルは使わない）
type Kind =
  | 'tap' | 'select' | 'deselect' | 'confirm' | 'flip' | 'win' | 'lose' | 'draw' | 'fanfare' | 'correct' | 'wrong' | 'tension'
  | 'opening' | 'deal' | 'roundIn' | 'clash' | 'count' | 'heart' | 'impact' | 'giant' | 'worldNo1' | 'overwhelm' | 'streak' | 'comeback' | 'perfect' | 'victory' | 'shine';

class Sound {
  private ctx: AudioContext | null = null;
  enabled = true;
  volume = 0.6;

  configure(enabled: boolean, volume: number) {
    this.enabled = enabled;
    this.volume = volume;
  }

  private ac(): AudioContext | null {
    if (!this.enabled || this.volume <= 0) return null;
    if (typeof window === 'undefined' || !('AudioContext' in window)) return null;
    if (!this.ctx) this.ctx = new AudioContext();
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  private tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', gain = 0.25) {
    const ac = this.ac();
    if (!ac) return;
    const t0 = ac.currentTime + start;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain * this.volume, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(ac.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  /** 短いノイズ（衝撃・火花の質感）。低域を強めに通す */
  private noise(dur: number, start = 0, gain = 0.2) {
    const ac = this.ac();
    if (!ac) return;
    const t0 = ac.currentTime + start;
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    const g = ac.createGain();
    g.gain.value = gain * this.volume;
    src.connect(lp).connect(g).connect(ac.destination);
    src.start(t0);
  }

  play(kind: Kind) {
    if (!this.ac()) return;
    switch (kind) {
      case 'tap': this.tone(660, 0, 0.06, 'triangle', 0.12); break;
      case 'select': this.tone(880, 0, 0.08, 'triangle', 0.15); break;
      case 'deselect': this.tone(560, 0, 0.07, 'triangle', 0.12); break;
      case 'confirm': this.tone(523, 0, 0.1, 'triangle'); this.tone(784, 0.08, 0.14, 'triangle'); break;
      case 'flip': this.tone(300, 0, 0.08, 'square', 0.08); this.tone(450, 0.05, 0.08, 'square', 0.06); break;
      case 'tension': [0, 0.18, 0.36].forEach((t, i) => this.tone(220 + i * 30, t, 0.15, 'sawtooth', 0.06)); break;
      case 'win': [523, 659, 784].forEach((f, i) => this.tone(f, i * 0.09, 0.2, 'triangle')); break;
      case 'lose': [392, 330, 262].forEach((f, i) => this.tone(f, i * 0.12, 0.22, 'sine', 0.18)); break;
      case 'draw': this.tone(440, 0, 0.15, 'sine'); this.tone(440, 0.18, 0.15, 'sine'); break;
      case 'correct': this.tone(784, 0, 0.1, 'triangle'); this.tone(1047, 0.09, 0.18, 'triangle'); break;
      case 'wrong': this.tone(200, 0, 0.3, 'sawtooth', 0.12); break;
      case 'opening': this.noise(0.5, 0, 0.35); this.tone(110, 0, 0.9, 'sine', 0.35); this.tone(220, 0.35, 0.6, 'sawtooth', 0.08); break;
      case 'deal': [0, 0.07, 0.14, 0.21].forEach((t) => this.noise(0.05, t, 0.08)); break;
      case 'roundIn': this.tone(392, 0, 0.12, 'square', 0.1); this.tone(587, 0.1, 0.18, 'square', 0.1); break;
      case 'clash': this.noise(0.45, 0, 0.5); this.tone(70, 0, 0.5, 'sine', 0.45); this.tone(1200, 0.02, 0.2, 'square', 0.05); break;
      case 'count': this.tone(1000 + Math.random() * 300, 0, 0.03, 'square', 0.03); break;
      case 'heart': this.tone(60, 0, 0.12, 'sine', 0.4); this.tone(60, 0.18, 0.12, 'sine', 0.3); break;
      case 'impact': this.noise(0.35, 0, 0.45); this.tone(90, 0, 0.35, 'sine', 0.4); break;
      case 'giant': [880, 1109, 1319, 1760, 2217].forEach((f, i) => this.tone(f, i * 0.06, 0.3, 'triangle', 0.14)); break;
      case 'worldNo1': [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => this.tone(f, i * 0.11, 0.35, 'triangle', 0.22)); break;
      case 'overwhelm': this.noise(0.5, 0, 0.6); [262, 330, 392, 523].forEach((f, i) => this.tone(f, 0.1 + i * 0.08, 0.3, 'sawtooth', 0.09)); break;
      case 'streak': [523, 587, 659, 784, 880, 1047].forEach((f, i) => this.tone(f, i * 0.06, 0.16, 'triangle', 0.16)); break;
      case 'comeback': [392, 523, 659, 523, 784, 1047].forEach((f, i) => this.tone(f, i * 0.1, 0.26, 'triangle', 0.2)); break;
      case 'perfect': [523, 659, 784, 1047, 784, 1047, 1319, 1568].forEach((f, i) => this.tone(f, i * 0.1, 0.4, 'triangle', 0.22)); this.noise(0.6, 0.5, 0.2); break;
      case 'victory': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, i * 0.14, 0.4, 'triangle', 0.22)); this.noise(0.4, 0.5, 0.15); break;
      case 'shine': [1319, 1760, 2349, 2637].forEach((f, i) => this.tone(f, i * 0.05, 0.25, 'sine', 0.12)); break;
      case 'fanfare': [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, i * 0.12, 0.25, 'triangle', 0.22)); break;
    }
  }
}

export const sound = new Sound();
