"""ステージ背景（400x220、上画面のマップ部分）とレイアウト情報を作る。

背景は 512x256 の PNG の左上に描く（3DS のテクスチャは 2 のべき乗が安全なため）。
レイアウト（歩ける範囲・ぶつかる家具・座席・ふとんの位置など）は
game/stages/layouts.lua に書き出し、ゲーム側と絵がずれないようにする。
"""
import math
import random

from pixel import Cv, H, mul, mix

import art_objects as O
import art_chars as C

MW, MH = 400, 220
WALL = 48  # 壁の高さ
W = H("#ffffff")


def rnd(seed):
    return random.Random(seed)


# ===== 床・壁 =====
def floor_tile(c, y0, base=H("#f4e6c8"), alt=H("#ecd8b4"), grout=H("#d8c09a")):
    for y in range(y0, MH):
        for x in range(MW):
            tx, ty = x // 16, (y - y0) // 16
            col = base if (tx + ty) % 2 == 0 else alt
            if x % 16 == 0 or (y - y0) % 16 == 0:
                col = grout
            c.px(x, y, col)


def floor_wood(c, y0, base=H("#e8b878"), seed=1):
    r = rnd(seed)
    dark = mul(base, 0.86)
    line = mul(base, 0.72)
    for row in range(y0, MH, 10):
        off = r.randint(0, 60)
        shade = 1.0 + r.uniform(-0.04, 0.04)
        for y in range(row, min(MH, row + 10)):
            for x in range(MW):
                col = mul(base, shade)
                if y == row:
                    col = line
                elif (x + off) % 64 == 0:
                    col = line
                elif (x * 7 + y * 13 + off) % 37 == 0:
                    col = dark
                c.px(x, y, col)


def floor_carpet(c, y0, base, seed=2):
    r = rnd(seed)
    for y in range(y0, MH):
        for x in range(MW):
            col = base
            if (x + y) % 4 == 0:
                col = mul(base, 1.06)
            if r.random() < 0.02:
                col = mul(base, 0.92)
            c.px(x, y, col)


def floor_grass(c, y0, seed=3):
    r = rnd(seed)
    g1, g2, g3 = H("#7ed05a"), H("#6cc04a"), H("#94dc6a")
    for y in range(y0, MH):
        for x in range(MW):
            v = (math.sin(x * 0.07) + math.cos(y * 0.09 + x * 0.03)) * 0.5
            col = g1 if v > -0.3 else g2
            c.px(x, y, col)
    for _ in range(420):
        x, y = r.randint(0, MW - 1), r.randint(y0, MH - 1)
        c.px(x, y, g3); c.px(x + 1, y - 1, g3)
        c.px(x - 2, y, H("#58a83a"))
    for _ in range(30):
        x, y = r.randint(0, MW - 1), r.randint(y0 + 4, MH - 1)
        col = r.choice([H("#ffffff"), H("#fff07a"), H("#ffb0c8")])
        c.px(x, y, col); c.px(x - 1, y, col); c.px(x + 1, y, col); c.px(x, y - 1, col); c.px(x, y + 1, col)
        c.px(x, y, H("#ffd23a"))


def wall(c, base, wains=H("#c8945a"), h=WALL):
    for y in range(0, h):
        for x in range(MW):
            col = base
            if (x // 2 + y // 2) % 2 == 0 and y < h - 16:
                col = mul(base, 0.97)
            c.px(x, y, col)
    c.rect(0, h - 16, MW, 14, wains)
    c.rect(0, h - 16, MW, 1, mul(wains, 1.2))
    for x in range(0, MW, 12):
        c.rect(x, h - 15, 1, 13, mul(wains, 0.85))
    c.rect(0, h - 2, MW, 2, mul(wains, 0.6))


def window(c, x, y, w, h, sky=H("#9ad8ff"), night=False, evening=False):
    c.rect(x - 2, y - 2, w + 4, h + 4, H("#f8f8f8"))
    for yy in range(y, y + h):
        t = (yy - y) / max(1, h - 1)
        if night:
            col = mix(H("#2a3a7a"), H("#4a5a9a"), t)
        elif evening:
            col = mix(H("#ff9a6a"), H("#ffd08a"), t)
        else:
            col = mix(sky, mul(sky, 1.15), t)
        c.rect(x, yy, w, 1, col)
    if not night:
        c.ell(x + w * 0.3, y + h * 0.4, 5, 2.5, H("#ffffff", 230))
        c.ell(x + w * 0.3 + 4, y + h * 0.4 - 1, 3, 2.5, H("#ffffff", 230))
    else:
        c.px(x + 4, y + 3, W); c.px(x + w - 6, y + 6, H("#fff7a8"))
    c.rect(x + w // 2 - 1, y, 2, h, H("#f8f8f8"))
    c.rect(x, y + h // 2, w, 1, H("#f0f0f0"))
    c.rect(x - 2, y + h + 2, w + 4, 2, H("#d8d0c8"))


def curtain(c, x, y, w, h, col):
    for xx in range(x, x + w):
        f = 0.85 + 0.15 * math.sin((xx - x) * 0.9)
        c.rect(xx, y, 1, h, mul(col, f))
    c.rect(x, y, w, 2, mul(col, 0.7))


def clock(c, x, y):
    c.ell(x, y, 7, 7, H("#ff8a5a"))
    c.ell(x, y, 5.5, 5.5, W)
    c.line(x, y, x, y - 4, H("#3a2430"))
    c.line(x, y, x + 3, y, H("#3a2430"))


def bunting(c, x0, x1, y, seed=5):
    r = rnd(seed)
    cols = [H("#ff6a6a"), H("#ffd23a"), H("#5ab4ff"), H("#7ed05a"), H("#ff9ac4")]
    for x in range(x0, x1):
        sag = int(3 * math.sin((x - x0) / (x1 - x0) * math.pi))
        c.px(x, y + sag, H("#8a5a3a"))
    i = 0
    for x in range(x0 + 4, x1 - 8, 12):
        sag = int(3 * math.sin((x + 4 - x0) / (x1 - x0) * math.pi))
        c.poly([(x, y + sag + 1), (x + 9, y + sag + 1), (x + 4.5, y + sag + 9)], cols[i % len(cols)])
        i += 1


def drawing(c, x, y, seed):
    r = rnd(seed)
    c.rect(x, y, 16, 12, W)
    c.frame(x, y, 16, 12, H("#d8d0c0"))
    col = r.choice([H("#ff6a6a"), H("#5ab4ff"), H("#7ed05a"), H("#ffb03a")])
    c.ell(x + 8, y + 5, 3, 3, col)
    c.rect(x + 3, y + 9, 10, 1, H("#7ed05a"))
    c.px(x + 7, y + 4, H("#3a2430")); c.px(x + 9, y + 4, H("#3a2430"))
    c.px(x + 8, y - 1, H("#ff5a5a"))  # ピン


def plant(c, x, y):
    c.rect(x - 6, y - 8, 12, 9, H("#d8703a"))
    c.rect(x - 7, y - 9, 14, 2, H("#e8905a"))
    g = H("#4ab44a")
    for (dx, dy, rx, ry) in ((-5, -16, 5, 4), (5, -17, 5, 4), (0, -22, 5, 5), (-3, -12, 4, 3), (4, -12, 4, 3)):
        c.ell(x + dx, y + dy, rx, ry, g)
    c.px(x - 2, y - 23, H("#8ae07a")); c.px(x + 4, y - 18, H("#8ae07a"))


def shadow(c, x, y, w, h=4):
    c.ell(x + w / 2, y, w / 2, h, (0, 0, 0, 40))


def box3d(c, x, y, w, h, top_h, top, front):
    """3/4 見下ろしの箱（天板 + 前面）"""
    c.rect(x, y, w, top_h, top)
    c.rect(x, y + top_h, w, h - top_h, front)
    c.rect(x, y, w, 1, mul(top, 1.1))
    c.rect(x, y + top_h, w, 1, mul(front, 0.8))
    c.frame(x - 1, y - 1, w + 2, h + 2, mul(front, 0.5))


def shoe_shelf(c, x, y, cols=5, rows=3, seed=9, cw=22, ch=13):
    w, h = cols * cw + 4, rows * ch + 4
    shadow(c, x, y + h + 2, w, 3)
    c.rect(x, y, w, h, H("#b07840"))
    c.frame(x - 1, y - 1, w + 2, h + 2, H("#5a3a1e"))
    c.rect(x, y, w, 3, H("#d09858"))
    r = rnd(seed)
    shoes = [H("#ff5a5a"), H("#5ab4ff"), H("#ffd23a"), H("#7ed05a"), H("#ff9ac4"), H("#a88aff")]
    for j in range(rows):
        for i in range(cols):
            cx, cy = x + 2 + i * cw, y + 3 + j * ch
            c.rect(cx + 1, cy + 1, cw - 2, ch - 2, H("#6a4424"))
            c.rect(cx + 1, cy + 1, cw - 2, 2, H("#4a2e18"))
            if r.random() < 0.45:
                col = r.choice(shoes)
                c.rect(cx + 3, cy + ch - 6, 7, 4, col); c.rect(cx + 11, cy + ch - 6, 7, 4, col)
                c.rect(cx + 3, cy + ch - 3, 7, 1, W); c.rect(cx + 11, cy + ch - 3, 7, 1, W)


def lockers(c, x, y, marks, cw=24, h=40):
    """持ち物ロッカー。子どものマークを貼る"""
    w = len(marks) * cw + 4
    shadow(c, x, y + h + 2, w, 3)
    c.rect(x, y, w, h, H("#f0c890"))
    c.frame(x - 1, y - 1, w + 2, h + 2, H("#7a5030"))
    for i, mk in enumerate(marks):
        cx = x + 2 + i * cw
        c.rect(cx + 1, y + 3, cw - 2, h - 6, H("#c89a60"))
        c.rect(cx + 2, y + 4, cw - 4, h - 8, H("#e8b878"))
        c.rect(cx + cw // 2 - 1, y + 16, 2, 2, H("#8a8a9a"))  # フック
        c.blit(mk, cx + (cw - 16) // 2, y + 2)
        c.rect(cx + 1, y + h - 4, cw - 2, 1, H("#a87848"))


def sliding_door(c, x, y, w, h, outside, evening=False):
    c.rect(x - 3, y - 3, w + 6, h + 3, H("#8a8a9a"))
    for yy in range(y, y + h):
        t = (yy - y) / h
        c.rect(x, yy, w, 1, mix(outside[0], outside[1], t))
    if not evening:
        c.ell(x + w * 0.7, y + 8, 6, 3, H("#ffffff", 220))
    c.rect(x + w // 2 - 1, y, 2, h, H("#a8a8b8"))
    c.rect(x + 4, y + 4, 2, h - 8, H("#ffffff", 120))
    c.rect(x + w // 2 + 4, y + 4, 2, h - 8, H("#ffffff", 120))


def mat(c, x, y, w, h, col):
    c.rect(x, y, w, h, col)
    c.frame(x, y, w, h, mul(col, 0.75))
    for xx in range(x + 3, x + w - 3, 4):
        c.rect(xx, y + 3, 2, h - 6, mul(col, 1.1))


def bookshelf(c, x, y, w=60, h=40, seed=11):
    shadow(c, x, y + h + 2, w, 3)
    c.rect(x, y, w, h, H("#a86a3a"))
    c.frame(x - 1, y - 1, w + 2, h + 2, H("#5a3a1e"))
    r = rnd(seed)
    for row in range(3):
        sy = y + 3 + row * 12
        c.rect(x + 2, sy, w - 4, 10, H("#6a4424"))
        xx = x + 3
        while xx < x + w - 6:
            bw = r.randint(3, 5)
            bh = r.randint(6, 9)
            col = r.choice([H("#ff6a6a"), H("#5ab4ff"), H("#ffd23a"), H("#7ed05a"), H("#ff9ac4"), H("#ffffff")])
            c.rect(xx, sy + 10 - bh, bw, bh, col)
            c.px(xx, sy + 10 - bh, mul(col, 1.2))
            xx += bw + 1


def piano(c, x, y):
    shadow(c, x, y + 36, 50, 3)
    c.rect(x, y, 50, 34, H("#3a2a3a"))
    c.rect(x + 2, y + 2, 46, 3, H("#5a4a5a"))
    c.rect(x + 3, y + 20, 44, 6, W)
    for k in range(4, 47, 4):
        c.rect(x + k, y + 20, 1, 6, H("#9a9aaa"))
        if k % 12 != 0:
            c.rect(x + k - 1, y + 20, 2, 3, H("#1a1a2a"))
    c.rect(x + 18, y + 6, 14, 10, W)  # がくふ
    c.rect(x + 20, y + 8, 10, 1, H("#3a2430")); c.rect(x + 20, y + 11, 10, 1, H("#3a2430"))


def rug(c, cx, cy, rx, ry):
    cols = [H("#ffb0b0"), H("#fff0a0"), H("#b0e0ff"), H("#c8f0b0")]
    for i, col in enumerate(cols):
        c.ell(cx, cy, rx - i * 9, ry - i * 5, col)
    c.ring(cx, cy, rx, ry, H("#e88a8a"))


def table_top(c, x, y, w, h, legs=True):
    """見下ろしの長机：天板 (h) + 前の板 6px"""
    shadow(c, x, y + h + 8, w, 4)
    c.rect(x, y, w, h, H("#f8d8a0"))
    c.rect(x, y, w, 2, H("#fff0c8"))
    for xx in range(x + 10, x + w, 23):
        c.rect(xx, y + 4, 8, 1, H("#ecc888"))
    c.rect(x, y + h, w, 6, H("#d8a060"))
    c.rect(x, y + h + 5, w, 1, H("#a87040"))
    c.frame(x - 1, y - 1, w + 2, h + 8, H("#7a5030"))
    if legs:
        c.rect(x + 2, y + h + 6, 3, 3, H("#a87040"))
        c.rect(x + w - 5, y + h + 6, 3, 3, H("#a87040"))


def chair(c, x, y, col):
    c.rect(x, y, 14, 4, mul(col, 1.15))
    c.rect(x, y + 4, 14, 6, col)
    c.frame(x - 1, y - 1, 16, 12, mul(col, 0.5))
    c.rect(x + 1, y + 10, 2, 3, H("#8a8a9a")); c.rect(x + 11, y + 10, 2, 3, H("#8a8a9a"))


def sink_row(c, x, y, n=3):
    w = n * 30 + 4
    shadow(c, x, y + 30, w, 3)
    c.rect(x, y + 12, w, 16, H("#e8eef4"))
    c.rect(x, y + 12, w, 2, W)
    c.frame(x - 1, y + 11, w + 2, 18, H("#7a8a9a"))
    for i in range(n):
        sx = x + 6 + i * 30
        c.ell(sx + 11, y + 20, 10, 4, H("#b8c8d8"))
        c.ell(sx + 11, y + 20, 8, 3, H("#d8e8f4"))
        c.rect(sx + 9, y + 4, 4, 10, H("#c8d0dc"))
        c.rect(sx + 9, y + 4, 8, 3, H("#c8d0dc"))
        c.px(sx + 10, y + 5, W)
    # せっけん
    c.ell(x + w - 8, y + 9, 4, 2.5, H("#ffb0c8"))


def hatch(c, x, y, w, h):
    """給食室の配ぜん口"""
    c.rect(x - 3, y - 3, w + 6, h + 6, H("#f8f8f8"))
    c.rect(x, y, w, h, H("#ffe8c0"))
    c.rect(x, y + h - 6, w, 6, H("#c8d0dc"))
    c.ell(x + 16, y + h - 8, 9, 5, H("#8a8a9a"))  # おなべ
    c.ell(x + 16, y + h - 10, 7, 2, H("#ffb84a"))
    for i in range(3):
        c.px(x + 12 + i * 4, y + 4 + (i % 2), H("#ffffff"))
        c.px(x + 12 + i * 4, y + 2 + (i % 2), H("#ffffff"))
    c.ell(x + w - 16, y + h - 7, 7, 4, H("#f4f4f4"))
    c.rect(x - 3, y - 6, w + 6, 4, H("#ff8a5a"))


def wagon(c, x, y):
    shadow(c, x, y + 26, 34, 3)
    c.rect(x, y + 8, 34, 14, H("#c8d0dc"))
    c.frame(x - 1, y + 7, 36, 16, H("#5a6a7a"))
    c.ell(x + 10, y + 6, 8, 5, H("#9aa4b4"))
    c.ell(x + 10, y + 4, 6, 2, H("#ffb84a"))
    c.rect(x + 20, y + 2, 12, 6, H("#f4f4f4"))
    c.ell(x + 4, y + 24, 2.5, 2.5, H("#3a3a4a")); c.ell(x + 30, y + 24, 2.5, 2.5, H("#3a3a4a"))


def night_lamp(c, x, y):
    c.ell(x, y, 10, 10, H("#fff0a0", 60))
    c.ell(x, y, 6, 6, H("#fff0a0", 90))
    c.ell(x, y, 4, 4, H("#ffe070"))
    c.rect(x - 3, y + 4, 6, 3, H("#a87848"))


def sandbox(c, x, y, w, h, seed=21):
    r = rnd(seed)
    c.rect(x - 4, y - 4, w + 8, h + 8, H("#b07840"))
    c.rect(x - 4, y - 4, w + 8, 3, H("#d09858"))
    c.frame(x - 5, y - 5, w + 10, h + 10, H("#5a3a1e"))
    for yy in range(y, y + h):
        for xx in range(x, x + w):
            col = H("#f0d08a")
            v = r.random()
            if v < 0.08:
                col = H("#e0bc70")
            elif v < 0.12:
                col = H("#fae0a8")
            c.px(xx, yy, col)
    c.ell(x + w * 0.3, y + h * 0.5, 9, 5, H("#e0bc70"))
    c.ell(x + w * 0.3, y + h * 0.45, 7, 3, H("#f8dca0"))


def slide(c, x, y):
    """すべり台（左にはしご、右へすべる）"""
    shadow(c, x, y + 50, 70, 4)
    # はしご
    c.rect(x, y, 3, 48, H("#ff8a2a")); c.rect(x + 14, y, 3, 48, H("#ff8a2a"))
    for yy in range(y + 6, y + 48, 7):
        c.rect(x + 3, yy, 11, 2, H("#ffb06a"))
    # 上の台
    c.rect(x - 2, y - 4, 22, 6, H("#ffd23a"))
    c.frame(x - 3, y - 5, 24, 8, H("#a87010"))
    # すべる面
    for i in range(48):
        yy = y + 1 + int(i * 0.9)
        c.rect(x + 18 + i, yy, 1, 9, H("#5ab4ff"))
        c.px(x + 18 + i, yy, H("#bfe6ff"))
        c.px(x + 18 + i, yy + 8, H("#2a6ab4"))
    c.rect(x + 64, y + 42, 4, 8, H("#ff8a2a"))


def swing(c, x, y):
    shadow(c, x, y + 46, 64, 4)
    col = H("#ff5a5a")
    c.rect(x, y, 64, 4, col)
    c.rect(x, y, 64, 1, H("#ff9a9a"))
    c.rect(x + 2, y + 4, 3, 42, mul(col, 0.85)); c.rect(x + 59, y + 4, 3, 42, mul(col, 0.85))
    for sx in (x + 16, x + 38):
        c.rect(sx, y + 4, 1, 28, H("#8a8a9a")); c.rect(sx + 10, y + 4, 1, 28, H("#8a8a9a"))
        c.rect(sx - 1, y + 32, 13, 4, H("#ffd23a"))
        c.frame(sx - 2, y + 31, 15, 6, H("#a87010"))


def tree(c, x, y, seed=31):
    """x,y は幹の根元"""
    shadow(c, x - 22, y + 2, 44, 5)
    c.rect(x - 4, y - 26, 8, 28, H("#9a6a3a"))
    c.rect(x - 4, y - 26, 2, 28, H("#b88a5a"))
    r = rnd(seed)
    g = H("#4ab44a")
    for (dx, dy, rr) in ((-14, -34, 13), (12, -36, 13), (0, -48, 15), (-8, -54, 10), (10, -52, 10), (0, -30, 12)):
        c.ell(x + dx, y + dy, rr, rr * 0.9, g)
    for (dx, dy, rr) in ((-10, -50, 5), (4, -56, 4), (-16, -38, 4)):
        c.ell(x + dx, y + dy, rr, rr * 0.8, H("#7ad86a"))
    for _ in range(6):
        c.px(x + r.randint(-18, 18), y + r.randint(-56, -28), H("#ff6a6a"))


def fence(c, y):
    for x in range(0, MW, 10):
        c.rect(x + 2, y, 5, 18, H("#fff8f0"))
        c.poly([(x + 2, y), (x + 4.5, y - 3), (x + 7, y)], H("#fff8f0"))
        c.rect(x + 6, y, 1, 18, H("#d8d0c8"))
    c.rect(0, y + 4, MW, 3, H("#f0e8e0")); c.rect(0, y + 12, MW, 3, H("#f0e8e0"))


def flowerbed(c, x, y, w, seed=41):
    r = rnd(seed)
    c.rect(x, y, w, 12, H("#a8683a"))
    c.frame(x - 1, y - 1, w + 2, 14, H("#7a4a28"))
    for xx in range(x + 4, x + w - 3, 8):
        col = r.choice([H("#ff5a5a"), H("#ffd23a"), H("#ff9ac4"), H("#ffffff")])
        c.rect(xx, y - 4, 1, 8, H("#3a9a3a"))
        c.ell(xx + 0.5, y - 5, 2.5, 2.5, col)
        c.px(xx, y - 5, H("#ffe07a"))


def fountain(c, x, y):
    shadow(c, x - 2, y + 20, 22, 3)
    c.rect(x, y, 18, 18, H("#b8c0cc"))
    c.rect(x, y, 18, 3, H("#d8e0ea"))
    c.frame(x - 1, y - 1, 20, 20, H("#5a6a7a"))
    c.rect(x + 7, y - 6, 3, 6, H("#9aa4b4"))
    c.ell(x + 9, y + 6, 5, 2, H("#7ac8ff"))


def building_top(c, evening=False):
    """園庭の上にある園舎の壁"""
    for y in range(0, 40):
        c.rect(0, y, MW, 1, H("#fff0e0") if y < 34 else H("#e8d0b8"))
    c.rect(0, 0, MW, 6, H("#ff8a7a"))
    c.rect(0, 6, MW, 2, H("#d8604a"))
    for wx in range(20, MW - 30, 70):
        window(c, wx, 12, 34, 18)
    c.rect(0, 38, MW, 2, H("#c8b098"))


# ===== ステージ別 =====
KID_MARKS = None


def marks():
    sp = O.all_sprites()
    return [sp["mk_" + k] for k in C.KID_ORDER]


def tint(c, fn):
    for i, v in enumerate(c.p):
        if v is not None:
            c.p[i] = fn(v)


def stage_entrance(evening=False):
    c = Cv(MW, MH)
    wall(c, H("#fff4dc") if not evening else H("#ffe8c8"))
    floor_tile(c, WALL)
    # とびら（右寄り）
    outside = (H("#9ad8ff"), H("#c8f0b0")) if not evening else (H("#ff9a6a"), H("#ffd08a"))
    sliding_door(c, 296, 6, 64, 42, outside, evening)
    mat(c, 296, 50, 64, 20, H("#7ab45a"))
    bunting(c, 10, 280, 4)
    window(c, 368, 10, 22, 24, evening=evening)
    # くつばこ（左の壁ぎわ）
    shoe_shelf(c, 14, 30, cols=5, rows=3)
    # ロッカー（真ん中の壁ぎわ）
    lockers(c, 140, 26, marks())
    # 植木・かさ立て
    plant(c, 372, 210)
    plant(c, 24, 212)
    ux, uy = 372, 60
    c.rect(ux, uy, 14, 16, H("#5ab4ff"))
    c.frame(ux - 1, uy - 1, 16, 18, H("#2a5a8a"))
    c.line(ux + 3, uy - 16, ux + 4, uy, H("#ff5a5a")); c.line(ux + 9, uy - 14, ux + 8, uy, H("#ffd23a"))
    c.ell(ux + 3, uy - 16, 3, 2, H("#ff5a5a")); c.ell(ux + 9, uy - 14, 3, 2, H("#ffd23a"))
    # ベンチ
    box3d(c, 40, 150, 56, 14, 6, H("#e8b878"), H("#b07840"))
    # 掲示板
    c.rect(20, 6, 80, 18, H("#c8a070"))
    for i in range(4):
        drawing(c, 24 + i * 19, 9, 100 + i)
    if evening:
        tint(c, lambda v: (min(255, int(v[0] * 1.02 + 8)), int(v[1] * 0.9 + 4), int(v[2] * 0.78), v[3]))
    layout = {
        "walk": [12, 74, 388, 214],
        "obstacles": [[12, 26, 116, 50], [138, 22, 150, 50], [368, 56, 22, 24], [36, 146, 64, 24],
                      [358, 186, 30, 30], [10, 188, 30, 30]],
        "fg": [],
        "spots": {"door": [328, 72], "shelf": [66, 82], "locker": [214, 80], "bench": [68, 176]},
        "scatter": [[130, 120], [220, 130], [300, 160], [160, 190], [250, 200], [110, 160]],
    }
    return c, layout


def stage_playroom():
    c = Cv(MW, MH)
    wall(c, H("#e8f4ff"), wains=H("#a8d070"))
    floor_wood(c, WALL, seed=7)
    window(c, 130, 8, 48, 26)
    window(c, 200, 8, 48, 26)
    clock(c, 270, 18)
    for i in range(3):
        drawing(c, 290 + i * 20, 10, 200 + i)
    bunting(c, 120, 260, 2, seed=6)
    bookshelf(c, 14, 20, 64, 40)
    # トイレのとびら（右の壁）
    c.rect(352, 6, 36, 42, H("#c88a4a"))
    c.rect(355, 9, 30, 39, H("#8ad0ff"))
    c.blit(O.ic_toilet(), 362, 14)
    rug(c, 210, 140, 84, 46)
    # ピアノ（左下）
    piano(c, 20, 150)
    # つみき
    for (x, y, col) in ((178, 130, H("#ff5a5a")), (186, 130, H("#5ab4ff")), (182, 124, H("#ffd23a")),
                        (240, 150, H("#7ed05a"))):
        c.rect(x, y, 7, 6, col)
        c.frame(x - 1, y - 1, 9, 8, mul(col, 0.5))
    plant(c, 380, 212)
    layout = {
        "walk": [12, 74, 388, 214],
        "obstacles": [[12, 18, 68, 46], [18, 146, 54, 40], [366, 188, 26, 26]],
        "fg": [],
        "spots": {"toybox": [110, 84], "toilet": [370, 70]},
        "scatter": [[150, 110], [260, 120], [310, 170], [140, 186], [220, 196], [330, 100], [100, 120], [280, 200]],
    }
    return c, layout


def stage_lunch():
    c = Cv(MW, MH)
    wall(c, H("#fff8e0"), wains=H("#ffb07a"))
    floor_wood(c, WALL, base=H("#f0c890"), seed=9)
    hatch(c, 150, 6, 100, 32)
    sink_row(c, 12, 10, 3)
    window(c, 300, 8, 40, 26)
    clock(c, 362, 20)
    wagon(c, 350, 64)
    seats = []
    tables = []
    for (ty) in (92, 160):
        x0, w = 86, 228
        table_top(c, x0, ty, w, 20)
        tables.append([x0, ty, w, 26])
        for i, sx in enumerate((120, 200, 280)):
            chair(c, sx - 7, ty - 10, [H("#ff8a8a"), H("#8ac8ff"), H("#ffd86a")][i])
            seats.append([sx, ty + 3])
    # 机の上の食器
    for (ty) in (92, 160):
        for sx in (120, 200, 280):
            c.ell(sx, ty + 13, 6, 3, H("#ffffff"))
            c.ell(sx, ty + 13, 4, 2, H("#e8eef4"))
    plant(c, 380, 212)
    layout = {
        "walk": [12, 74, 388, 214],
        "obstacles": [[t[0], t[1] - 4, t[2], t[3] + 6] for t in tables] + [[10, 18, 98, 40], [348, 62, 40, 32], [366, 188, 26, 26]],
        "fg": [[t[0] - 1, t[1] + 2, t[2] + 2, t[3] + 3, t[1] + 12] for t in tables],
        "seats": seats,
        "spots": {"sink": [56, 72], "hatch": [200, 70]},
    }
    return c, layout


def stage_nap():
    c = Cv(MW, MH)
    wall(c, H("#e0e4f8"), wains=H("#a8a0d8"))
    floor_carpet(c, WALL, H("#b8c8e8"))
    curtain(c, 60, 4, 90, 34, H("#8a7ad8"))
    curtain(c, 250, 4, 90, 34, H("#8a7ad8"))
    window(c, 175, 8, 40, 24, night=True)
    night_lamp(c, 370, 30)
    futons = []
    for row, fy in enumerate((92, 162)):
        for fx in (70, 175, 280):
            futons.append([fx, fy])
    plant(c, 24, 212)
    # すこし暗くする
    tint(c, lambda v: (int(v[0] * 0.78), int(v[1] * 0.8), min(255, int(v[2] * 0.92 + 10)), v[3]))
    layout = {
        "walk": [12, 74, 388, 214],
        # ふとんの上は歩かない（寝ている子をふまない）
        "obstacles": [[f[0] - 4, f[1] - 4, 52, 34] for f in futons] + [[10, 188, 30, 30]],
        "fg": [],
        "futons": futons,  # ふとんの左上（44x28）
        "spots": {"shelf": [370, 80]},
    }
    return c, layout


def stage_yard():
    c = Cv(MW, MH)
    floor_grass(c, 0)
    building_top(c)
    fence(c, 40)
    sandbox(c, 36, 128, 120, 70)
    slide(c, 270, 66)
    swing(c, 170, 56)
    tree(c, 360, 204)
    flowerbed(c, 190, 206, 110)
    fountain(c, 14, 70)
    layout = {
        "walk": [12, 74, 388, 214],
        "obstacles": [[266, 104, 26, 16], [330, 106, 10, 12], [168, 96, 10, 10], [228, 96, 10, 10],
                      [348, 184, 24, 22], [188, 200, 116, 20], [12, 68, 22, 22]],
        "fg": [[316, 150, 76, 58, 206]],
        "spots": {"sandbox": [96, 160], "fountain": [24, 100], "slide": [320, 128]},
        "scatter": [[60, 150], [130, 140], [100, 186], [70, 190], [140, 180], [110, 140]],
    }
    return c, layout


def title_art():
    """タイトル画面のイラスト（200x120、ゲーム内で2倍に拡大）"""
    c = Cv(200, 120)
    for y in range(120):
        t = y / 70
        c.rect(0, y, 200, 1, mix(H("#7ac8ff"), H("#d8f4ff"), min(1, t)))
    # 雲
    for (x, y) in ((30, 16), (150, 10), (110, 26)):
        c.ell(x, y, 10, 4, W); c.ell(x + 7, y - 3, 7, 4, W); c.ell(x - 7, y + 1, 6, 3, W)
    # 太陽（にっこり笑顔）
    sx, sy = 186, 20
    for i in range(12):
        a = i * math.pi / 6
        c.line(sx + math.cos(a) * 13, sy + math.sin(a) * 13, sx + math.cos(a) * 17, sy + math.sin(a) * 17, H("#ffc81a"))
    c.ell(sx, sy, 11, 11, H("#ffe04a"))
    c.ell(sx - 2, sy - 3, 5, 4, H("#fff2a0"))
    ink = H("#3a2430")
    # 目：にっこり（へ の字）
    for ex in (sx - 5, sx + 3):
        c.px(ex - 1, sy - 1, ink); c.px(ex, sy - 2, ink); c.px(ex + 1, sy - 2, ink); c.px(ex + 2, sy - 1, ink)
    # ほっぺ
    c.rect(sx - 8, sy + 1, 3, 2, H("#ff9a8a")); c.rect(sx + 6, sy + 1, 3, 2, H("#ff9a8a"))
    # 大きな口
    c.poly([(sx - 5, sy + 2), (sx + 6, sy + 2), (sx + 4, sy + 6), (sx + 2, sy + 8), (sx - 1, sy + 8), (sx - 3, sy + 6)], H("#c2404e"))
    c.rect(sx - 1, sy + 6, 3, 2, H("#ff7a8a"))
    # 丘
    c.ell(40, 100, 80, 30, H("#8ad86a"))
    c.ell(170, 104, 80, 30, H("#7ed05a"))
    # マンション（左おく）
    mx, my, mw, mh = 2, 22, 30, 72
    c.rect(mx, my, mw, mh, H("#e8e2f4"))
    c.rect(mx + mw - 6, my, 6, mh, H("#d2c8e6"))
    c.frame(mx - 1, my - 1, mw + 2, mh + 2, H("#8a7aa8"))
    c.rect(mx - 1, my - 3, mw + 2, 3, H("#8a7aa8"))
    for fy in range(my + 4, my + mh - 12, 10):
        for wx in (mx + 3, mx + 12):
            c.rect(wx, fy, 7, 5, H("#9ad8ff"))
            c.rect(wx, fy, 7, 1, H("#d8f4ff"))
        c.rect(mx + 1, fy + 6, mw - 8, 1, H("#b0a4cc"))  # ベランダ
    c.rect(mx + 9, my + mh - 10, 8, 10, H("#a8683a"))
    c.rect(mx + 10, my + mh - 9, 6, 9, H("#c8884a"))
    # 家（右）
    hx, hy, hw, hh = 166, 62, 30, 26
    c.rect(hx, hy, hw, hh, H("#fff0c8"))
    c.frame(hx - 1, hy - 1, hw + 2, hh + 2, H("#b08a6a"))
    c.poly([(hx - 5, hy + 1), (hx + hw / 2, hy - 15), (hx + hw + 5, hy + 1)], H("#5aa0e0"))
    c.poly([(hx - 5, hy + 1), (hx + hw / 2, hy - 15), (hx + hw + 5, hy + 1), (hx + hw + 5, hy + 3), (hx + hw / 2, hy - 13), (hx - 5, hy + 3)], H("#3a70b8"))
    c.rect(hx + 22, hy - 12, 4, 8, H("#c26a4a"))  # えんとつ
    c.rect(hx + 3, hy + 6, 9, 8, H("#9ad8ff")); c.frame(hx + 2, hy + 5, 11, 10, W); c.rect(hx + 7, hy + 6, 1, 8, W)
    c.rect(hx + 17, hy + 10, 9, 16, H("#ff9a6a")); c.frame(hx + 16, hy + 9, 11, 17, H("#a8683a"))
    c.px(hx + 24, hy + 18, H("#8a4a2a"))
    # 園舎（大きく、2かい建て）
    bx, by, bw, bh = 36, 46, 128, 46
    c.rect(bx, by, bw, bh, H("#fff4e4"))
    c.frame(bx - 1, by - 1, bw + 2, bh + 2, H("#b08a6a"))
    c.rect(bx, by + 21, bw, 2, H("#ffd0d8"))  # 1かいと2かいの さかい
    c.poly([(bx - 8, by + 2), (bx + 10, by - 12), (bx + bw - 10, by - 12), (bx + bw + 8, by + 2)], H("#ff7a8a"))
    c.poly([(bx - 8, by + 2), (bx + 10, by - 12), (bx + bw - 10, by - 12), (bx + bw + 8, by + 2),
            (bx + bw + 8, by + 5), (bx + bw - 10, by - 9), (bx + 10, by - 9), (bx - 8, by + 5)], H("#d84a6a"))
    # 2かいの まど
    for wx in range(bx + 6, bx + bw - 10, 20):
        c.rect(wx, by + 5, 12, 11, H("#9ad8ff"))
        c.frame(wx - 1, by + 4, 14, 13, W)
        c.rect(wx + 6, by + 5, 1, 11, W)
    # 1かいの まど
    for wx in (bx + 6, bx + 28, bx + bw - 46, bx + bw - 24):
        c.rect(wx, by + 27, 16, 12, H("#9ad8ff"))
        c.frame(wx - 1, by + 26, 18, 14, W)
        c.rect(wx + 8, by + 27, 1, 12, W)
    # 入口
    dx = bx + bw // 2 - 11
    c.rect(dx, by + 24, 22, 22, H("#ffb84a"))
    c.frame(dx - 1, by + 23, 24, 23, H("#a8683a"))
    c.rect(dx + 11, by + 24, 1, 22, H("#a8683a"))
    c.px(dx + 9, by + 35, H("#8a4a2a")); c.px(dx + 13, by + 35, H("#8a4a2a"))
    # 花
    r = rnd(77)
    for _ in range(40):
        x, y = r.randint(0, 199), r.randint(92, 119)
        col = r.choice([H("#ff5a5a"), H("#ffd23a"), H("#ff9ac4"), W])
        c.px(x, y, col); c.px(x + 1, y, col); c.px(x, y + 1, col); c.px(x + 1, y + 1, col)
        c.px(x, y + 2, H("#3a9a3a"))
    # チューリップの列
    for x in range(6, 200, 14):
        if 28 < x < 172:
            continue
        col = r.choice([H("#ff5a5a"), H("#ffd23a"), H("#ff9ac4")])
        c.rect(x + 2, 86, 1, 8, H("#3a9a3a"))
        c.ell(x + 2.5, 85, 3, 3, col)
        c.px(x + 1, 82, col); c.px(x + 4, 82, col)
    return c


def all_stages():
    return {
        "s1": stage_entrance(False),
        "s2": stage_playroom(),
        "s3": stage_lunch(),
        "s4": stage_nap(),
        "s5": stage_yard(),
        "s6": stage_entrance(True),
    }
