#!/usr/bin/env python3
"""HOME メニュー／Homebrew Launcher 用のアイコン（48x48）を描く。Pillow が必要。

使い方: python tools/make_icon.py  → icon.png
"""
import os

from PIL import Image, ImageDraw

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "icon.png")
S = 8  # 拡大して描いてから縮小
W = 48 * S
OUTLINE = (69, 41, 31, 255)

img = Image.new("RGBA", (W, W), (0, 0, 0, 0))
d = ImageDraw.Draw(img)


def ell(cx, cy, rx, ry, fill, ow=2.5):
    o = ow * S
    d.ellipse((cx * S - rx * S - o, cy * S - ry * S - o, cx * S + rx * S + o, cy * S + ry * S + o), fill=OUTLINE)
    d.ellipse((cx * S - rx * S, cy * S - ry * S, cx * S + rx * S, cy * S + ry * S), fill=fill)


# 背景（まるい角の四角）
d.rounded_rectangle((0, 0, W - 1, W - 1), radius=10 * S, fill=(255, 214, 120, 255))
# お皿
ell(24, 33, 21, 11, (255, 255, 255, 255))
d.ellipse((7 * S, 26 * S, 41 * S, 41 * S), outline=(110, 170, 240, 255), width=2 * S)
# オムライス
ell(24, 30, 15, 8.5, (255, 214, 56, 255))
d.ellipse((14 * S, 25 * S, 22 * S, 28 * S), fill=(255, 255, 255, 150))
# ケチャップのハート
hx, hy, hs = 24, 30, 3.2
d.ellipse(((hx - hs * 1.05) * S, (hy - hs * 0.9) * S, (hx + 0.1) * S, (hy + 0.2) * S), fill=(220, 30, 25, 255))
d.ellipse(((hx - 0.1) * S, (hy - hs * 0.9) * S, (hx + hs * 1.05) * S, (hy + 0.2) * S), fill=(220, 30, 25, 255))
d.polygon([((hx - hs) * S, (hy - 0.2) * S), ((hx + hs) * S, (hy - 0.2) * S), (hx * S, (hy + hs * 1.2) * S)], fill=(220, 30, 25, 255))
# コック帽
ell(16, 11, 6, 6, (255, 255, 255, 255))
ell(32, 11, 6, 6, (255, 255, 255, 255))
ell(24, 8, 7.5, 7, (255, 255, 255, 255))
d.ellipse((10 * S, 5 * S, 22 * S, 17 * S), fill=(255, 255, 255, 255))
d.ellipse((26 * S, 5 * S, 38 * S, 17 * S), fill=(255, 255, 255, 255))
d.rounded_rectangle((14 * S, 12 * S, 34 * S, 19 * S), radius=2 * S, fill=OUTLINE)
d.rounded_rectangle((15 * S, 12 * S, 33 * S, 18 * S), radius=2 * S, fill=(255, 255, 255, 255))

img = img.resize((48, 48), Image.LANCZOS)
img.save(OUT)
print("saved", OUT)
