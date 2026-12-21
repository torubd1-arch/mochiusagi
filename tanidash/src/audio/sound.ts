// 効果音と BGM。すべて WebAudio でその場で合成する（オリジナル）。解説の 読み上げ（voice/）も ここの 出口を 使う
export type Se = 'tap' | 'correct' | 'wrong' | 'combo' | 'count' | 'go' | 'boss' | 'clear' | 'reward' | 'pour';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private seGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private voiceGain: GainNode | null = null;
  private ducked = false;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private nextTime = 0;
  private vol = { bgm: 0.5, se: 0.8, mute: false };
  private bgmWanted = false;

  /** 最初のタップで よぶ（iPad は ユーザー操作の中でしか 音を出せない） */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.seGain = this.ctx.createGain();
      this.bgmGain = this.ctx.createGain();
      this.voiceGain = this.ctx.createGain();
      this.seGain.connect(this.ctx.destination);
      this.bgmGain.connect(this.ctx.destination);
      this.voiceGain.connect(this.ctx.destination);
      this.apply();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    if (this.bgmWanted) this.startLoop();
  }

  setVolume(bgm: number, se: number, mute: boolean) {
    this.vol = { bgm, se, mute };
    this.apply();
  }

  private apply() {
    if (!this.ctx || !this.seGain || !this.bgmGain || !this.voiceGain) return;
    const t = this.ctx.currentTime;
    this.seGain.gain.setTargetAtTime(this.vol.mute ? 0 : this.vol.se * 0.5, t, 0.02);
    this.bgmGain.gain.setTargetAtTime(this.vol.mute ? 0 : this.vol.bgm * 0.16 * (this.ducked ? 0.3 : 1), t, 0.05);
    // 声は 効果音の 音量に あわせる（小さすぎると 聞こえないので 下限あり）
    this.voiceGain.gain.setTargetAtTime(this.vol.mute ? 0 : Math.max(0.35, this.vol.se), t, 0.02);
  }

  private tone(freq: number, start: number, dur: number, type: OscillatorType, gain: number, out: GainNode, slideTo?: number) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, start);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(gain, start + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g).connect(out);
    o.start(start);
    o.stop(start + dur + 0.02);
  }

  se(name: Se) {
    if (!this.ctx || !this.seGain || this.vol.mute || this.vol.se === 0) return;
    const t = this.ctx.currentTime + 0.005;
    const out = this.seGain;
    const n = (m: number) => 440 * 2 ** ((m - 69) / 12);
    switch (name) {
      case 'pour': this.tone(n(67), t, 0.28, 'sine', 0.28, out, n(79)); break; // こぽこぽ（上がる 音）
      case 'tap': this.tone(n(84), t, 0.05, 'square', 0.12, out); break;
      case 'count': this.tone(n(72), t, 0.12, 'square', 0.2, out); break;
      case 'go': this.tone(n(84), t, 0.25, 'square', 0.25, out); break;
      case 'correct': [76, 83].forEach((m, i) => this.tone(n(m), t + i * 0.07, 0.16, 'square', 0.22, out)); break;
      case 'wrong': this.tone(n(55), t, 0.22, 'triangle', 0.3, out, n(50)); break; // やさしい低い音（ばつの音は使わない）
      case 'combo': [72, 76, 79, 84].forEach((m, i) => this.tone(n(m), t + i * 0.06, 0.12, 'square', 0.2, out)); break;
      case 'boss': [60, 63, 67, 72].forEach((m, i) => this.tone(n(m), t + i * 0.09, 0.22, 'sawtooth', 0.15, out)); break;
      case 'clear': [72, 76, 79, 84, 79, 84].forEach((m, i) => this.tone(n(m), t + i * 0.1, 0.2, 'square', 0.2, out)); break;
      case 'reward': [88, 91, 96].forEach((m, i) => this.tone(n(m), t + i * 0.08, 0.18, 'triangle', 0.25, out)); break;
    }
  }

  // ---- BGM：オリジナルの短いループ（8小節）。先読みで予約する ----
  private static MELODY = [
    72, 0, 76, 79, 77, 76, 74, 0, 71, 0, 74, 77, 76, 74, 72, 0,
    69, 72, 76, 0, 74, 72, 71, 72, 74, 0, 79, 0, 77, 76, 74, 0,
  ];
  private static BASS = [48, 48, 55, 55, 53, 53, 55, 55];

  bgm(on: boolean) {
    this.bgmWanted = on;
    if (on) this.startLoop();
    else this.stopLoop();
  }

  private startLoop() {
    if (!this.ctx || this.bgmTimer != null) return;
    this.nextTime = this.ctx.currentTime + 0.1;
    this.bgmTimer = window.setInterval(() => this.schedule(), 60);
  }

  private stopLoop() {
    if (this.bgmTimer != null) window.clearInterval(this.bgmTimer);
    this.bgmTimer = null;
  }

  private schedule() {
    if (!this.ctx || !this.bgmGain) return;
    const stepDur = 0.16;
    const n = (m: number) => 440 * 2 ** ((m - 69) / 12);
    while (this.nextTime < this.ctx.currentTime + 0.3) {
      const i = this.bgmStep % SoundEngine.MELODY.length;
      const m = SoundEngine.MELODY[i];
      if (m) this.tone(n(m), this.nextTime, stepDur * 0.9, 'square', 0.35, this.bgmGain);
      if (i % 4 === 0) this.tone(n(SoundEngine.BASS[(i / 4) % 8]), this.nextTime, stepDur * 3.5, 'triangle', 0.6, this.bgmGain);
      this.nextTime += stepDur;
      this.bgmStep++;
    }
  }

  /** 読み上げ用の 出口（まだ 音が 使えなければ null） */
  voiceOut(): { ctx: AudioContext; out: GainNode } | null {
    return this.ctx && this.voiceGain && !this.vol.mute ? { ctx: this.ctx, out: this.voiceGain } : null;
  }

  /** 読み上げの あいだ BGM を 小さくする */
  duck(on: boolean) {
    this.ducked = on;
    this.apply();
  }

  /** バックグラウンドに いったら止める */
  suspend() {
    this.stopLoop();
    if (this.ctx && this.ctx.state === 'running') void this.ctx.suspend();
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
    if (this.bgmWanted) this.startLoop();
  }
}

export const sound = new SoundEngine();
