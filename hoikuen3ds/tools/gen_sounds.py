#!/usr/bin/env python3
"""効果音と BGM を合成して WAV で書き出す（すべてオリジナル）。

使い方: python tools/gen_sounds.py
出力: game/assets/sounds/*.wav, game/assets/bgm/*.wav
16bit モノラル。効果音は 22050Hz、BGM は容量を抑えるため 16000Hz。
"""
import math
import os
import random
import struct
import wave

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "game", "assets")
random.seed(20261201)


def write(path, samples, rate):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    peak = max(1e-6, max(abs(s) for s in samples))
    gain = min(1.0, 0.9 / peak)
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        frames = bytearray()
        for s in samples:
            v = int(max(-1.0, min(1.0, s * gain)) * 32767)
            frames += struct.pack("<h", v)
        w.writeframes(bytes(frames))


def env(i, n, a=0.005, r=0.3, rate=22050):
    t = i / rate
    total = n / rate
    if t < a:
        return t / a
    rel = total * r
    if t > total - rel:
        return max(0.0, (total - t) / rel)
    return 1.0


def osc(kind, phase):
    p = phase % 1.0
    if kind == "sine":
        return math.sin(2 * math.pi * p)
    if kind == "square":
        return 1.0 if p < 0.5 else -1.0
    if kind == "pulse":
        return 1.0 if p < 0.25 else -1.0
    if kind == "tri":
        return 4 * abs(p - 0.5) - 1
    if kind == "saw":
        return 2 * p - 1
    return 0.0


def tone(freq, dur, kind="square", vol=0.5, rate=22050, a=0.005, r=0.3, slide=None, vib=0.0):
    n = int(dur * rate)
    out = []
    ph = 0.0
    for i in range(n):
        f = freq if slide is None else freq + (slide - freq) * (i / n)
        if vib:
            f *= 1 + vib * math.sin(2 * math.pi * 6 * i / rate)
        ph += f / rate
        out.append(osc(kind, ph) * vol * env(i, n, a, r, rate))
    return out


def noise(dur, vol=0.5, rate=22050, a=0.001, r=0.8, lp=0.5):
    n = int(dur * rate)
    out = []
    y = 0.0
    for i in range(n):
        x = random.uniform(-1, 1)
        y = y + lp * (x - y)  # かんたんなローパス
        out.append(y * vol * env(i, n, a, r, rate))
    return out


def mix(*tracks):
    n = max(len(t) for t in tracks)
    out = [0.0] * n
    for t in tracks:
        for i, s in enumerate(t):
            out[i] += s
    return out


def seq(*parts):
    out = []
    for p in parts:
        out += p
    return out


def silence(dur, rate=22050):
    return [0.0] * int(dur * rate)


def note(name):
    names = {"C": -9, "D": -7, "E": -5, "F": -4, "G": -2, "A": 0, "B": 2}
    base = names[name[0]]
    rest = name[1:]
    if rest.startswith("#"):
        base += 1
        rest = rest[1:]
    octave = int(rest)
    return 440.0 * 2 ** ((base + (octave - 4) * 12) / 12)


def sounds():
    R = 22050
    s = {}
    s["select"] = tone(1320, 0.06, "pulse", 0.4, r=0.6)
    s["tap"] = tone(1760, 0.05, "square", 0.3, r=0.7)
    s["pop"] = tone(600, 0.07, "square", 0.35, slide=1200, r=0.6)
    s["cancel"] = seq(tone(660, 0.06, "pulse", 0.3), tone(440, 0.1, "pulse", 0.3, r=0.6))
    # 要求が出た：「ぽろん」
    s["request"] = seq(tone(note("E6"), 0.06, "pulse", 0.3), tone(note("A6"), 0.12, "pulse", 0.3, r=0.7))
    # 緊急度が赤になった：「ピピッ」
    s["urgent"] = seq(tone(1568, 0.06, "square", 0.3), silence(0.04), tone(1568, 0.08, "square", 0.3, r=0.5))
    s["success"] = seq(tone(note("C6"), 0.07, "square", 0.32), tone(note("E6"), 0.07, "square", 0.32),
                       tone(note("G6"), 0.2, "square", 0.32, r=0.7))
    s["combo"] = seq(*[tone(note(n), 0.06, "pulse", 0.3) for n in ("C6", "E6", "G6", "C7")],
                     tone(note("E7"), 0.25, "sine", 0.45, r=0.8))
    # ハプニング：あわてた笛
    hp = []
    for k in range(4):
        hp += tone(1200 if k % 2 == 0 else 900, 0.09, "square", 0.32, r=0.2)
    s["happening"] = seq(hp, tone(400, 0.3, "saw", 0.3, slide=150, r=0.6))
    s["stage_end"] = seq(*[tone(note(n), 0.11, "square", 0.3) for n in ("G5", "C6", "E6")],
                         mix(tone(note("G6"), 0.6, "square", 0.25, r=0.6), tone(note("C5"), 0.6, "tri", 0.4, r=0.6)))
    s["newbest"] = seq(*[tone(note(n), 0.1, "square", 0.3) for n in ("G5", "A5", "B5")],
                       mix(tone(note("C6"), 0.8, "square", 0.25, r=0.6), tone(note("E6"), 0.8, "square", 0.2, r=0.6)))
    s["wrong"] = seq(tone(330, 0.1, "square", 0.3), tone(262, 0.16, "square", 0.3, r=0.6))
    s["fail"] = tone(700, 0.45, "sine", 0.5, slide=260, vib=0.04, r=0.4)
    s["wipe"] = noise(0.12, 0.45, lp=0.3, a=0.03, r=0.6)
    s["start"] = seq(tone(note("C6"), 0.05, "pulse", 0.3), tone(note("G6"), 0.1, "pulse", 0.3, r=0.6))
    for name, data in s.items():
        write(os.path.join(ROOT, "sounds", name + ".wav"), data, R)


def song(path, bpm, melody, bass, rate=16000, swing=False, lead="pulse", hats=True):
    """melody/bass: [(音名 or None, 拍数), ...]"""
    beat = 60.0 / bpm

    def render(notes, kind, vol, r):
        out = []
        for n, beats in notes:
            d = beats * beat
            if n is None:
                out += silence(d, rate)
            else:
                out += tone(note(n), d, kind, vol, rate=rate, a=0.004, r=r)
        return out

    lead_t = render(melody, lead, 0.22, 0.35)
    bass_t = render(bass, "tri", 0.45, 0.2)
    n = max(len(lead_t), len(bass_t))
    # ハイハット
    hat_t = [0.0] * n
    step = int(beat / 2 * rate)
    for k in range(0, n if hats else 0, step):
        h = noise(0.03, 0.12 if (k // step) % 2 else 0.2, rate=rate, lp=1.0, r=0.9)
        for i, v in enumerate(h):
            if k + i < n:
                hat_t[k + i] += v
    write(path, mix(lead_t, bass_t, hat_t), rate)


def bgm():
    out = os.path.join(ROOT, "bgm")
    # タイトル：明るく、はずむ感じ（オリジナル曲）
    mel = [
        ("G5", 0.5), ("E5", 0.5), ("G5", 0.5), ("C6", 0.5), ("B5", 0.5), ("G5", 0.5), ("A5", 1),
        ("F5", 0.5), ("A5", 0.5), ("C6", 0.5), ("A5", 0.5), ("G5", 1), (None, 1),
        ("E5", 0.5), ("G5", 0.5), ("A5", 0.5), ("G5", 0.5), ("F5", 0.5), ("E5", 0.5), ("D5", 1),
        ("E5", 0.5), ("F5", 0.5), ("G5", 0.5), ("B4", 0.5), ("C5", 1.5), (None, 0.5),
    ]
    bass = []
    for root in ("C3", "F3", "C3", "G3", "C3", "F3", "G3", "C3"):
        bass += [(root, 1), (None, 0.5), (root, 0.5)]
    song(os.path.join(out, "title.wav"), 120, mel, bass)
    # 通常ステージ：せわしなく、たのしい
    mel2 = [
        ("C5", 0.5), ("D5", 0.5), ("E5", 0.5), ("G5", 0.5), ("E5", 0.5), ("D5", 0.5), ("C5", 1),
        ("D5", 0.5), ("E5", 0.5), ("F5", 0.5), ("A5", 0.5), ("G5", 1), (None, 1),
        ("A5", 0.5), ("G5", 0.5), ("E5", 0.5), ("G5", 0.5), ("A5", 0.5), ("C6", 0.5), ("D6", 1),
        ("C6", 0.5), ("A5", 0.5), ("G5", 0.5), ("E5", 0.5), ("D5", 1), (None, 1),
        ("C5", 0.5), ("E5", 0.5), ("G5", 0.5), ("C6", 0.5), ("B5", 0.5), ("G5", 0.5), ("A5", 1),
        ("F5", 0.5), ("E5", 0.5), ("D5", 0.5), ("B4", 0.5), ("C5", 1.5), (None, 0.5),
    ]
    bass2 = []
    for root in ("C3", "F3", "A2", "G3", "F3", "C3", "F3", "G3", "A2", "D3", "G3", "C3"):
        bass2 += [(root, 0.5), (None, 0.5), (root, 0.5), (root, 0.5)]
    song(os.path.join(out, "stage.wav"), 140, mel2, bass2)
    # おひるね：ゆっくり、しずか（子守歌ふう）
    mel3 = [
        ("E5", 1.5), ("D5", 0.5), ("C5", 1), ("G4", 1), ("A4", 1.5), ("C5", 0.5), ("G4", 2),
        ("E5", 1.5), ("F5", 0.5), ("G5", 1), ("E5", 1), ("D5", 3), (None, 1),
        ("C5", 1.5), ("D5", 0.5), ("E5", 1), ("C5", 1), ("A4", 1.5), ("G4", 0.5), ("E4", 2),
        ("F4", 1), ("A4", 1), ("D5", 1), ("B4", 1), ("C5", 3), (None, 1),
    ]
    bass3 = []
    for root in ("C3", "F3", "C3", "G3", "A2", "F3", "G3", "C3"):
        bass3 += [(root, 2), (None, 2)]
    song(os.path.join(out, "nap.wav"), 72, mel3, bass3, lead="sine", hats=False)
    # ハプニング：あわただしい
    mel4 = [
        ("A5", 0.25), ("G#5", 0.25), ("A5", 0.25), ("E5", 0.25), ("A5", 0.25), ("G#5", 0.25), ("A5", 0.5),
        ("B5", 0.25), ("A5", 0.25), ("B5", 0.25), ("E5", 0.25), ("B5", 0.25), ("A5", 0.25), ("B5", 0.5),
        ("C6", 0.25), ("B5", 0.25), ("A5", 0.25), ("G#5", 0.25), ("A5", 0.25), ("B5", 0.25), ("C6", 0.5),
        ("D6", 0.25), ("C6", 0.25), ("B5", 0.25), ("G#5", 0.25), ("A5", 1),
    ]
    bass4 = []
    for root in ("A2", "E3", "A2", "E3", "F3", "E3", "D3", "E3"):
        bass4 += [(root, 0.25), (None, 0.25), (root, 0.25), (root, 0.25)]
    song(os.path.join(out, "happening.wav"), 160, mel4 * 2, bass4 * 2)


if __name__ == "__main__":
    sounds()
    bgm()
    total = 0
    for d, _, files in os.walk(ROOT):
        for f in files:
            total += os.path.getsize(os.path.join(d, f))
    print("ok, bytes =", total)
