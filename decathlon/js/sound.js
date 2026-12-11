// 音（Web Audio で その場で 作る ファミコンふうの 音。音の ファイルは つかわない）
let ctx = null;
let muted = false;
let unlocked = false;
let bgmName = null;
let bgmTimer = null;
let noiseBuf = null;

function getCtx() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function note(freq, type, dur, vol, t, c = getCtx()) {
  if (freq <= 0 || vol <= 0) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.connect(g);
  g.connect(c.destination);
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur * 0.9, 0.01));
  o.start(t);
  o.stop(t + dur + 0.03);
}

function seq(melody, type, vol, gap = 0) {
  const c = getCtx();
  let t = c.currentTime + 0.02;
  for (const [f, d] of melody) {
    note(f, type, d, vol, t, c);
    t += d + gap;
  }
}

/** ノイズ（ざわざわ・パーン・からから） */
function noise(dur, vol, { t = 0, freq = 1000, q = 0.8, type = 'bandpass', attack = 0.005, sweep = 0 } = {}) {
  const c = getCtx();
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = c.createGain();
  const t0 = c.currentTime + t;
  if (sweep) f.frequency.exponentialRampToValueAtTime(Math.max(50, freq + sweep), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f);
  f.connect(g);
  g.connect(c.destination);
  src.start(t0, Math.random());
  src.stop(t0 + dur + 0.05);
}

const SE = {
  tap: () => seq([[880, 0.05]], 'square', 0.08),
  /** サイコロが からから ころがる */
  dice() {
    for (let i = 0; i < 9; i++) noise(0.04, 0.35 - i * 0.03, { t: i * 0.07 + Math.random() * 0.03, freq: 2500 + Math.random() * 2500, q: 4 });
  },
  land: () => noise(0.08, 0.5, { freq: 900, q: 2 }),
  /** スタートの ピストル */
  pan() {
    noise(0.45, 0.9, { freq: 1800, q: 0.3, type: 'lowpass', attack: 0.002, sweep: -1500 });
  },
  /** ふえ ピッ ピッ ピー */
  whistle() {
    const c = getCtx();
    const t = c.currentTime + 0.02;
    [[0, 0.12], [0.2, 0.12], [0.4, 0.5]].forEach(([dt, d]) => {
      const o = c.createOscillator();
      const lfo = c.createOscillator();
      const lg = c.createGain();
      const g = c.createGain();
      o.frequency.value = 2900;
      lfo.frequency.value = 38;
      lg.gain.value = 90;
      lfo.connect(lg);
      lg.connect(o.frequency);
      o.connect(g);
      g.connect(c.destination);
      g.gain.setValueAtTime(0.0001, t + dt);
      g.gain.exponentialRampToValueAtTime(0.12, t + dt + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dt + d);
      o.start(t + dt);
      lfo.start(t + dt);
      o.stop(t + dt + d + 0.05);
      lfo.stop(t + dt + d + 0.05);
    });
  },
  /** かんせい（わーっ） */
  cheer() {
    noise(1.6, 0.25, { freq: 1100, q: 0.5, attack: 0.35 });
    noise(1.4, 0.18, { t: 0.1, freq: 2200, q: 0.7, attack: 0.3 });
  },
  step: () => noise(0.05, 0.25, { freq: 400, q: 1.5 }),
  hop: () => seq([[392, 0.06], [587, 0.06], [784, 0.1]], 'square', 0.12),
  ok: () => seq([[659, 0.07], [880, 0.07], [1175, 0.12]], 'square', 0.13),
  bad: () => seq([[392, 0.09], [330, 0.09], [262, 0.09], [196, 0.18]], 'square', 0.14),
  /** ころんだ */
  fall() {
    seq([[523, 0.06], [415, 0.06], [330, 0.06], [262, 0.06], [196, 0.14]], 'triangle', 0.2);
    noise(0.18, 0.4, { t: 0.32, freq: 300, q: 1 });
  },
  pop: () => seq([[1047, 0.04], [1568, 0.06]], 'square', 0.1),
  /** サイコロを えらんだ・もどした */
  keep: () => seq([[784, 0.05], [1175, 0.08]], 'square', 0.11),
  unkeep: () => seq([[1175, 0.05], [784, 0.08]], 'square', 0.09),
  no: () => seq([[220, 0.08], [196, 0.12]], 'square', 0.1),
  /** バーが おちる がしゃーん */
  clang() {
    seq([[1319, 0.05], [988, 0.05], [784, 0.08]], 'triangle', 0.16);
    noise(0.35, 0.35, { t: 0.12, freq: 3200, q: 2 });
  },
  /** ちからを ためる */
  power: (n = 1) => seq([[262 + n * 60, 0.06], [330 + n * 60, 0.06]], 'square', 0.1),
  whoosh: () => noise(0.5, 0.3, { freq: 500, q: 0.8, attack: 0.08, sweep: 3000 }),
  throw: () => noise(0.35, 0.3, { freq: 600, q: 1, attack: 0.05, sweep: 2400 }),
  boing: () => seq([[220, 0.08], [330, 0.08], [262, 0.12]], 'triangle', 0.18),
  count: (n = 1) => seq([[523 + Math.min(n, 20) * 22, 0.09]], 'square', 0.12),
  fanfare: () => seq([[523, 0.1], [659, 0.1], [784, 0.1], [1047, 0.3]], 'square', 0.18, 0.02),
  draw: () => seq([[523, 0.12], [523, 0.12], [659, 0.3]], 'triangle', 0.18),
  record: () => seq([[784, 0.08], [988, 0.08], [1175, 0.08], [1568, 0.25], [1175, 0.08], [1568, 0.35]], 'square', 0.15),
  victory() {
    seq([[523, 0.12], [659, 0.12], [784, 0.12], [659, 0.12], [784, 0.12], [1047, 0.12], [880, 0.12], [1047, 0.45]], 'square', 0.18);
    setTimeout(() => SE.cheer(), 300);
  },
  jingle: () =>
    seq([[784, 0.12], [784, 0.08], [784, 0.12], [659, 0.12], [784, 0.12], [1047, 0.25], [0, 0.12], [523, 0.1], [659, 0.1], [784, 0.1], [1047, 0.1], [880, 0.32]], 'square', 0.17),
};

// デカスロンの テーマ（まえの はんの メロディーを ひきつぐ）
const BGM = {
  play: {
    vol: 0.045,
    melody: [
      [523, 0.18], [659, 0.18], [784, 0.18], [659, 0.18], [523, 0.18], [523, 0.18], [523, 0.36],
      [698, 0.18], [784, 0.18], [880, 0.18], [784, 0.18], [698, 0.18], [698, 0.18], [698, 0.36],
      [784, 0.18], [880, 0.18], [1047, 0.36], [880, 0.18], [784, 0.36], [659, 0.36],
      [523, 0.18], [659, 0.18], [784, 0.18], [659, 0.18], [523, 0.36], [523, 0.18], [659, 0.18], [523, 0.54], [0, 0.18],
      [440, 0.18], [523, 0.18], [587, 0.18], [659, 0.18], [698, 0.18], [784, 0.36], [698, 0.18], [659, 0.18],
      [587, 0.18], [523, 0.36], [440, 0.18], [392, 0.18], [349, 0.54], [0, 0.18],
    ],
  },
  ending: {
    vol: 0.07,
    melody: [
      [392, 0.15], [523, 0.15], [659, 0.15], [784, 0.45], [0, 0.15], [659, 0.15], [784, 0.6], [0, 0.3],
      [698, 0.15], [659, 0.15], [587, 0.15], [659, 0.3], [523, 0.3], [587, 0.15], [659, 0.15], [698, 0.15], [784, 0.6], [0, 0.3],
      [880, 0.15], [784, 0.15], [698, 0.15], [659, 0.15], [587, 0.15], [659, 0.15], [523, 0.8], [0, 0.6],
    ],
  },
};

function loop() {
  clearTimeout(bgmTimer);
  if (!bgmName || muted || !unlocked) return;
  const b = BGM[bgmName];
  const c = getCtx();
  let t = c.currentTime + 0.05;
  for (const [f, d] of b.melody) {
    note(f, 'square', d * 0.82, b.vol, t, c);
    t += d;
  }
  bgmTimer = setTimeout(loop, b.melody.reduce((a, [, d]) => a + d, 0) * 1000 - 100);
}

export const Sound = {
  unlock() {
    try {
      getCtx();
      unlocked = true;
    } catch {
      /* 音が つかえない たんまつ */
    }
  },
  play(name, ...args) {
    if (muted || !unlocked) return;
    try {
      SE[name]?.(...args);
    } catch {
      /* 音の しっぱいで ゲームは 止めない */
    }
  },
  bgm(name) {
    if (bgmName === name) return;
    bgmName = name;
    loop();
  },
  stopBgm() {
    bgmName = null;
    clearTimeout(bgmTimer);
  },
  setMuted(m) {
    muted = !!m;
    if (muted) clearTimeout(bgmTimer);
    else loop();
  },
  get muted() {
    return muted;
  },
};
