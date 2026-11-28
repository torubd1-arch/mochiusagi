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
random.seed(20261128)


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
    s["correct"] = seq(tone(note("C6"), 0.08, "square", 0.35), tone(note("G6"), 0.2, "square", 0.35, r=0.7))
    s["wrong"] = seq(tone(220, 0.14, "square", 0.4), tone(165, 0.24, "square", 0.4, r=0.6))
    s["chop"] = mix(noise(0.07, 0.8, lp=0.9, r=0.9), tone(140, 0.07, "sine", 0.8, slide=60, r=0.9))
    s["crack"] = seq(mix(noise(0.03, 0.9, lp=1.0), tone(1800, 0.03, "square", 0.3)), noise(0.12, 0.5, lp=0.7, r=0.9))
    sw = noise(0.22, 0.6, lp=0.25, a=0.08, r=0.6)
    s["mix"] = sw
    sz = []
    for i in range(int(0.9 * R)):
        v = random.uniform(-1, 1) * 0.25
        if random.random() < 0.004:
            v += random.uniform(-1, 1) * 0.9
        sz.append(v * env(i, int(0.9 * R), 0.05, 0.3))
    s["sizzle"] = sz
    s["ketchup"] = mix(noise(0.18, 0.6, lp=0.12, a=0.02, r=0.5), tone(90, 0.18, "saw", 0.3, slide=60))
    pops = silence(0.35)
    for k in range(6):
        p = tone(random.uniform(500, 1100), 0.04, "square", 0.4, slide=200, r=0.9)
        off = int(random.uniform(0, 0.3) * R)
        for i, v in enumerate(p):
            if off + i < len(pops):
                pops[off + i] += v
    s["scatter"] = pops
    s["fail"] = tone(1000, 0.7, "sine", 0.6, slide=180, vib=0.05, r=0.3)
    # 先生の声っぽい「ホッホー」
    s["chef"] = seq(tone(330, 0.12, "saw", 0.35, vib=0.02, r=0.4), tone(440, 0.2, "saw", 0.35, vib=0.03, r=0.5, slide=380))
    fan = seq(tone(note("C5"), 0.12, "square", 0.3), tone(note("E5"), 0.12, "square", 0.3), tone(note("G5"), 0.12, "square", 0.3),
              tone(note("C6"), 0.3, "square", 0.3, r=0.2))
    chord = mix(tone(note("C5"), 0.9, "square", 0.18, r=0.6), tone(note("E5"), 0.9, "square", 0.18, r=0.6),
                tone(note("G5"), 0.9, "square", 0.18, r=0.6), tone(note("C4"), 0.9, "tri", 0.4, r=0.6))
    s["fanfare"] = seq(fan, chord)
    s["title"] = seq(*[tone(note(n), 0.07, "pulse", 0.3) for n in ("C6", "E6", "G6", "C7", "E7", "G7")],
                     tone(note("C7"), 0.6, "sine", 0.5, r=0.8))
    s["newbest"] = seq(*[tone(note(n), 0.1, "square", 0.3) for n in ("G5", "A5", "B5")],
                       mix(tone(note("C6"), 0.8, "square", 0.25, r=0.6), tone(note("E6"), 0.8, "square", 0.2, r=0.6)))
    for name, data in s.items():
        write(os.path.join(ROOT, "sounds", name + ".wav"), data, R)


def song(path, bpm, melody, bass, rate=16000, swing=False, lead="pulse"):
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
    hats = [0.0] * n
    step = int(beat / 2 * rate)
    for k in range(0, n, step):
        h = noise(0.03, 0.12 if (k // step) % 2 else 0.2, rate=rate, lp=1.0, r=0.9)
        for i, v in enumerate(h):
            if k + i < n:
                hats[k + i] += v
    write(path, mix(lead_t, bass_t, hats), rate)


def bgm():
    # キッチン：明るく軽快（オリジナル曲）
    mel = [
        ("C5", 0.5), ("E5", 0.5), ("G5", 0.5), ("E5", 0.5), ("F5", 0.5), ("A5", 0.5), ("G5", 1),
        ("E5", 0.5), ("G5", 0.5), ("C6", 0.5), ("G5", 0.5), ("A5", 0.5), ("G5", 0.5), ("E5", 1),
        ("F5", 0.5), ("E5", 0.5), ("D5", 0.5), ("E5", 0.5), ("F5", 0.5), ("G5", 0.5), ("A5", 1),
        ("G5", 0.5), ("F5", 0.5), ("E5", 0.5), ("D5", 0.5), ("C5", 1), (None, 1),
        ("E5", 0.5), ("G5", 0.5), ("A5", 0.5), ("G5", 0.5), ("E5", 0.5), ("C5", 0.5), ("D5", 1),
        ("F5", 0.5), ("A5", 0.5), ("C6", 0.5), ("A5", 0.5), ("G5", 0.5), ("E5", 0.5), ("G5", 1),
        ("A5", 0.5), ("G5", 0.5), ("F5", 0.5), ("E5", 0.5), ("D5", 0.5), ("E5", 0.5), ("F5", 1),
        ("E5", 0.5), ("D5", 0.5), ("B4", 0.5), ("D5", 0.5), ("C5", 1.5), (None, 0.5),
    ]
    bass = []
    for root in ("C3", "F3", "C3", "G3", "A3", "F3", "D3", "G3"):
        bass += [(root, 1), (None, 0.5), (root, 0.5), (root, 1), (None, 1)]
    song(os.path.join(ROOT, "bgm", "kitchen.wav"), 132, mel, bass)
    # メニュー：のんびり
    mel2 = [
        ("G4", 1), ("C5", 1), ("E5", 1), ("D5", 1), ("C5", 1), ("A4", 1), ("G4", 2),
        ("A4", 1), ("C5", 1), ("F5", 1), ("E5", 1), ("D5", 2), (None, 2),
        ("E5", 1), ("G5", 1), ("E5", 1), ("C5", 1), ("D5", 1), ("E5", 1), ("F5", 2),
        ("E5", 1), ("D5", 1), ("B4", 1), ("D5", 1), ("C5", 3), (None, 1),
    ]
    bass2 = []
    for root in ("C3", "F3", "F3", "G3", "C3", "D3", "G3", "C3"):
        bass2 += [(root, 2), (root, 1), (None, 1)]
    song(os.path.join(ROOT, "bgm", "menu.wav"), 104, mel2, bass2, lead="tri")


if __name__ == "__main__":
    sounds()
    bgm()
    total = 0
    for d, _, files in os.walk(ROOT):
        for f in files:
            total += os.path.getsize(os.path.join(d, f))
    print("ok, bytes =", total)
