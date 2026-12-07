// 効果音（Web Audio で その場で 作る。音のファイルは つかわない）
// iPhone では、タップなどの 操作の あとでないと 音が 出ない。自動では 鳴らさない。
import { useCallback } from 'react';
import { useVillage } from '../store';

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** オルゴールのような 音を 1 つ */
function bell(ac: AudioContext, freq: number, at: number, dur = 0.9, gain = 0.18) {
  const o = ac.createOscillator();
  const o2 = ac.createOscillator();
  const g = ac.createGain();
  o.type = 'sine';
  o2.type = 'triangle';
  o.frequency.value = freq;
  o2.frequency.value = freq * 2;
  const g2 = ac.createGain();
  g2.gain.value = 0.25;
  o.connect(g);
  o2.connect(g2).connect(g);
  g.connect(ac.destination);
  const t = ac.currentTime + at;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.start(t);
  o2.start(t);
  o.stop(t + dur + 0.05);
  o2.stop(t + dur + 0.05);
}

const N: Record<string, number> = { C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880, B5: 987.77, C6: 1046.5, E6: 1318.5, G4: 392, A4: 440 };

export type SoundName = 'tick' | 'pop' | 'correct' | 'wrong' | 'fanfare' | 'celebrate';

export function playSound(name: SoundName, enabled: boolean) {
  if (!enabled) return;
  const ac = audio();
  if (!ac) return;
  try {
    switch (name) {
      case 'tick':
        bell(ac, N.A5, 0, 0.12, 0.08);
        break;
      case 'pop':
        bell(ac, N.E6, 0, 0.3, 0.12);
        break;
      case 'correct':
        bell(ac, N.C6, 0, 0.5);
        bell(ac, N.E6, 0.1, 0.7);
        break;
      case 'wrong':
        bell(ac, N.E5, 0, 0.35, 0.12);
        bell(ac, N.C5, 0.16, 0.5, 0.12);
        break;
      case 'fanfare':
        [N.C5, N.E5, N.G5, N.C6].forEach((f, i) => bell(ac, f, i * 0.12, 0.8));
        break;
      case 'celebrate':
        // 自作の みじかい おいわいの メロディ
        [
          [N.G4, 0], [N.C5, 0.18], [N.E5, 0.36], [N.G5, 0.54], [N.E5, 0.8], [N.G5, 0.98], [N.C6, 1.2],
        ].forEach(([f, t]) => bell(ac, f, t, 1.1));
        break;
    }
  } catch {
    /* 音が 出せなくても 先に すすむ */
  }
}

/** せっていの「効果音」に したがって 鳴らす */
export function useSound() {
  const { settings } = useVillage();
  return useCallback((name: SoundName) => playSound(name, settings.sound), [settings.sound]);
}
