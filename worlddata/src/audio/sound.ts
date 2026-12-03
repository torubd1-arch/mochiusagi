// 効果音（Web Audio で合成。音声ファイルは使わない）
type Kind = 'tap' | 'select' | 'confirm' | 'flip' | 'win' | 'lose' | 'draw' | 'fanfare' | 'correct' | 'wrong' | 'tension';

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

  play(kind: Kind) {
    if (!this.ac()) return;
    switch (kind) {
      case 'tap': this.tone(660, 0, 0.06, 'triangle', 0.12); break;
      case 'select': this.tone(880, 0, 0.08, 'triangle', 0.15); break;
      case 'confirm': this.tone(523, 0, 0.1, 'triangle'); this.tone(784, 0.08, 0.14, 'triangle'); break;
      case 'flip': this.tone(300, 0, 0.08, 'square', 0.08); this.tone(450, 0.05, 0.08, 'square', 0.06); break;
      case 'tension': [0, 0.18, 0.36].forEach((t, i) => this.tone(220 + i * 30, t, 0.15, 'sawtooth', 0.06)); break;
      case 'win': [523, 659, 784].forEach((f, i) => this.tone(f, i * 0.09, 0.2, 'triangle')); break;
      case 'lose': [392, 330, 262].forEach((f, i) => this.tone(f, i * 0.12, 0.22, 'sine', 0.18)); break;
      case 'draw': this.tone(440, 0, 0.15, 'sine'); this.tone(440, 0.18, 0.15, 'sine'); break;
      case 'correct': this.tone(784, 0, 0.1, 'triangle'); this.tone(1047, 0.09, 0.18, 'triangle'); break;
      case 'wrong': this.tone(200, 0, 0.3, 'sawtooth', 0.12); break;
      case 'fanfare': [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, i * 0.12, 0.25, 'triangle', 0.22)); break;
    }
  }
}

export const sound = new Sound();
