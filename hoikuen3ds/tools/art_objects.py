"""小物・アイコン・演出用のドット絵"""
import math

from pixel import Cv, H, mul

W = H("#ffffff")
INK = H("#3a2430")


def fin(c, outline=True):
    if outline:
        c.outline()
    return c


# ===== 子どものマーク（持ち物の目じるし） =====
def mark_sun():
    c = Cv(16, 16)
    for i in range(8):
        a = i * math.pi / 4
        c.ell(7.5 + math.cos(a) * 4.8, 7.5 + math.sin(a) * 4.8, 2.2, 2.2, H("#ffd23a"))
    c.ell(7.5, 7.5, 3.4, 3.4, H("#8a5a2a"))
    c.px(6, 6, H("#b07a40"))
    return fin(c)


def mark_peach():
    c = Cv(16, 16)
    c.ell(7.5, 9, 5.5, 5, H("#ffa0b4"))
    c.ell(6, 8, 2.5, 2.5, H("#ffc8d4"))
    c.line(8, 4, 8, 12, H("#ff7a98"))
    c.ell(5, 3.5, 2.5, 1.5, H("#5cc45a"))
    c.ell(10.5, 3.5, 2.5, 1.5, H("#4aa84a"))
    return fin(c)


def mark_dino():
    c = Cv(16, 16)
    g = H("#5cc45a")
    c.ell(7, 10, 5, 3.5, g)
    c.ell(11.5, 5, 2.8, 2.5, g)
    c.rect(10, 6, 3, 4, g)
    c.poly([(2, 10), (-1, 12), (3, 12)], g)
    c.rect(4, 12, 2, 3, g); c.rect(9, 12, 2, 3, g)
    for x in (4, 7, 10):
        c.px(x, 6, H("#ffd23a"))
        c.px(x, 7, H("#ffd23a"))
    c.px(12, 4, INK)
    return fin(c)


def mark_chick():
    c = Cv(16, 16)
    y = H("#ffe04a")
    c.ell(8, 10, 5.5, 4.5, y)
    c.ell(8, 5.5, 3.5, 3.5, y)
    c.px(7, 5, INK); c.px(10, 5, INK)
    c.rect(8, 6, 2, 1, H("#ff8a2a"))
    c.ell(5, 10, 2, 1.5, H("#ffc82a"))
    c.px(8, 1, y); c.px(9, 1, y)
    return fin(c)


def mark_star():
    c = Cv(16, 16)
    pts = []
    for i in range(10):
        a = -math.pi / 2 + i * math.pi / 5
        r = 7 if i % 2 == 0 else 3
        pts.append((7.5 + math.cos(a) * r, 8.2 + math.sin(a) * r))
    c.poly(pts, H("#ffd23a"))
    c.px(6, 6, H("#fff7b0")); c.px(7, 6, H("#fff7b0"))
    return fin(c)


def mark_whale():
    c = Cv(16, 16)
    b = H("#4a9aff")
    c.ell(7, 9.5, 6, 4, b)
    c.ell(7, 11, 5, 2, H("#c8e4ff"))
    c.poly([(12, 8), (15, 5), (15, 11)], b)
    c.px(4, 8, INK)
    c.px(6, 3, H("#8ad4ff")); c.px(5, 2, H("#8ad4ff")); c.px(7, 2, H("#8ad4ff")); c.px(6, 4, H("#8ad4ff"))
    return fin(c)


# ===== 要求アイコン（16x16） =====
def ic_cup():
    c = Cv(16, 16)
    c.poly([(3, 4), (13, 4), (12, 14), (4, 14)], H("#dff2ff"))
    c.rect(4, 7, 8, 6, H("#5ab4ff"))
    c.rect(5, 7, 2, 1, H("#bfe6ff"))
    c.rect(4, 4, 9, 1, W)
    return fin(c)


def ic_tear():
    c = Cv(16, 16)
    c.poly([(8, 1), (13, 9), (3, 9)], H("#5ab4ff"))
    c.ell(8, 10, 5, 4.5, H("#5ab4ff"))
    c.rect(5, 8, 2, 3, H("#c8eaff"))
    return fin(c)


def ic_toy():
    c = mark_dino()
    return c


def ic_call():
    c = Cv(16, 16)
    c.rect(6, 1, 4, 9, H("#ff5a5a"))
    c.rect(6, 12, 4, 3, H("#ff5a5a"))
    c.rect(7, 2, 1, 6, H("#ffb0a8"))
    return fin(c)


def ic_milk():
    c = Cv(16, 16)
    c.rect(4, 5, 8, 10, W)
    c.poly([(4, 5), (8, 1), (12, 5)], H("#e8eef8"))
    c.rect(4, 8, 8, 4, H("#5ab4ff"))
    c.rect(5, 9, 2, 1, W)
    return fin(c)


def ic_meal():
    c = Cv(16, 16)
    c.ell(8, 9, 6.5, 5, H("#e85a4a"))
    c.ell(8, 7, 6, 3, W)
    c.px(5, 6, H("#f0f0f0")); c.px(10, 5, H("#f0f0f0"))
    c.rect(4, 12, 8, 1, H("#b83a3a"))
    return fin(c)


def ic_okawari():
    c = ic_meal()
    c.rect(11, 0, 5, 1, H("#3ab44a")); c.rect(13, -2, 1, 5, H("#3ab44a"))
    return c


def ic_toilet():
    c = Cv(16, 16)
    c.rect(3, 1, 8, 5, H("#e8f0ff"))
    c.ell(8, 10, 5.5, 3.5, W)
    c.ell(8, 10, 3.5, 2, H("#9ad0ff"))
    c.rect(6, 12, 5, 3, W)
    return fin(c)


def ic_bag():
    c = Cv(16, 16)
    c.ring(8, 6, 4, 4, H("#c85a2a"), 1.2)
    c.rect(2, 6, 12, 9, H("#ffd23a"))
    c.rect(2, 6, 12, 2, H("#ffe88a"))
    c.rect(6, 9, 4, 3, H("#ff8a2a"))
    return fin(c)


def ic_shoe():
    c = Cv(16, 16)
    c.rect(2, 8, 12, 5, H("#ff5a5a"))
    c.rect(2, 5, 6, 4, H("#ff5a5a"))
    c.rect(2, 12, 13, 2, W)
    c.rect(4, 8, 3, 1, W)
    return fin(c)


def ic_hand():
    c = Cv(16, 16)
    sk = H("#ffd9b8")
    c.rect(4, 7, 8, 7, sk)
    for i, x in enumerate((4, 6, 8, 10)):
        c.rect(x, 2 + (i % 2), 2, 6, sk)
    c.rect(12, 8, 2, 3, sk)
    c.line(1, 3, 2, 5, H("#ffb03a")); c.line(14, 2, 13, 5, H("#ffb03a"))
    return fin(c)


def ic_futon():
    c = Cv(16, 16)
    c.rect(1, 4, 14, 10, H("#ffb4c8"))
    c.rect(1, 4, 14, 3, W)
    c.px(6, 9, W); c.px(11, 11, W); c.px(4, 12, W)
    return fin(c)


def ic_blanket():
    c = Cv(16, 16)
    c.poly([(1, 5), (14, 3), (15, 13), (2, 14)], H("#7ab8ff"))
    c.px(5, 8, W); c.px(10, 7, W); c.px(8, 11, W)
    return fin(c)


def ic_moon():
    c = Cv(16, 16)
    c.ell(8, 8, 6, 6, H("#ffe04a"))
    c.ell(11, 6, 5, 5, None)
    for y in range(16):
        for x in range(16):
            if ((x + 0.5 - 11) ** 2 + (y + 0.5 - 6) ** 2) <= 22:
                c.px(x, y, None)
    c.px(12, 11, H("#ffffff")); c.px(13, 2, H("#ffffff"))
    return fin(c)


def ic_bandage():
    c = Cv(16, 16)
    c.poly([(1, 10), (10, 1), (15, 6), (6, 15)], H("#f4c890"))
    c.poly([(5, 8), (8, 5), (11, 8), (8, 11)], H("#fff2e0"))
    c.px(7, 7, H("#e0b080")); c.px(9, 9, H("#e0b080"))
    return fin(c)


def ic_hat():
    c = Cv(16, 16)
    c.ell(8, 9, 6, 5.5, H("#ffd23a"), only=lambda x, y: y <= 10)
    c.rect(1, 10, 14, 2, H("#ffc81a"))
    c.rect(5, 5, 3, 1, H("#ffee9a"))
    return fin(c)


def ic_glass():
    c = Cv(16, 16)
    c.ring(6, 6, 5, 5, H("#8a5a3a"), 1.6)
    c.ell(6, 6, 3.5, 3.5, H("#c8eaff"))
    c.px(5, 4, W)
    c.line(10, 10, 14, 14, H("#8a5a3a")); c.line(10, 11, 13, 14, H("#8a5a3a"))
    return fin(c)


def ic_fight():
    c = Cv(16, 16)
    c.ell(8, 8, 7, 6, H("#f0f0f0"))
    for i in range(6):
        a = i * math.pi / 3
        c.ell(8 + math.cos(a) * 5, 8 + math.sin(a) * 4.5, 2.5, 2.5, H("#f0f0f0"))
    c.poly([(8, 3), (6, 8), (9, 8), (7, 13), (11, 6), (8, 6), (10, 3)], H("#ffd23a"))
    return fin(c)


def ic_bucket():
    c = Cv(16, 16)
    c.poly([(2, 5), (14, 5), (12, 15), (4, 15)], H("#ff5a5a"))
    c.rect(2, 5, 13, 2, H("#ff8a8a"))
    c.ring(8, 5, 5, 4, H("#3a3a4a"), 1, )
    c.ell(8, 5, 5, 1.5, H("#e8c07a"))
    return fin(c)


def ic_soap():
    c = Cv(16, 16)
    c.ell(5, 9, 4, 4, H("#e8f8ff"))
    c.ell(11, 6, 3.5, 3.5, H("#e8f8ff"))
    c.ell(11, 12, 2.5, 2.5, H("#e8f8ff"))
    c.px(4, 7, W); c.px(10, 4, W)
    c.ring(5, 9, 4, 4, H("#9ad0ff"))
    c.ring(11, 6, 3.5, 3.5, H("#9ad0ff"))
    return fin(c)


def ic_dish():
    c = Cv(16, 16)
    c.ell(8, 10, 7, 4, H("#f4f4f4"))
    c.ell(8, 9, 4.5, 2.2, H("#dce4ee"))
    c.ell(8, 6, 6, 3.5, H("#f4f4f4"))
    c.ell(8, 5.5, 3.5, 1.6, H("#dce4ee"))
    return fin(c)


def ic_house():
    c = Cv(16, 16)
    c.poly([(0, 8), (8, 1), (16, 8)], H("#ff6a5a"))
    c.rect(3, 8, 10, 7, H("#fff0d0"))
    c.rect(7, 10, 3, 5, H("#a8683a"))
    return fin(c)


def ic_blocks():
    c = Cv(16, 16)
    c.rect(1, 9, 6, 6, H("#ff5a5a"))
    c.rect(8, 9, 6, 6, H("#4a9aff"))
    c.rect(4, 2, 6, 6, H("#ffd23a"))
    c.px(6, 4, W); c.px(3, 11, W); c.px(10, 11, W)
    return fin(c)


def ic_water():
    c = Cv(16, 16)
    c.rect(3, 3, 10, 3, H("#b0b8c8"))
    c.rect(10, 6, 3, 2, H("#b0b8c8"))
    for y in (9, 12):
        c.rect(10, y, 3, 2, H("#5ab4ff"))
    return fin(c)


# ===== 緊急度アイコン =====
def u_ok():
    c = Cv(12, 12)
    c.ell(6, 6, 5.5, 5.5, H("#5cd05a"))
    c.px(4, 4, W); c.px(7, 4, W)
    c.px(3, 7, W); c.rect(4, 8, 4, 1, W); c.px(8, 7, W)
    return fin(c)


def u_warn():
    c = Cv(12, 12)
    c.poly([(6, 0), (12, 11), (0, 11)], H("#ffc81a"))
    c.rect(5, 3, 2, 5, INK)
    c.rect(5, 9, 2, 1, INK)
    return fin(c)


def u_alert():
    c = Cv(12, 12)
    c.ell(6, 6, 5.8, 5.8, H("#ff3a3a"))
    c.rect(3, 2, 2, 5, W); c.rect(7, 2, 2, 5, W)
    c.rect(3, 8, 2, 2, W); c.rect(7, 8, 2, 2, W)
    return fin(c)


# ===== 演出 =====
def fx_heart():
    c = Cv(12, 11)
    p = H("#ff5a8a")
    c.ell(3.5, 3.5, 3, 3, p); c.ell(8.5, 3.5, 3, 3, p)
    c.poly([(0.5, 4), (11.5, 4), (6, 10.5)], p)
    c.px(2, 2, H("#ffc0d4")); c.px(3, 2, H("#ffc0d4"))
    return fin(c)


def fx_star():
    c = Cv(12, 12)
    pts = []
    for i in range(10):
        a = -math.pi / 2 + i * math.pi / 5
        r = 5.5 if i % 2 == 0 else 2.4
        pts.append((6 + math.cos(a) * r, 6.4 + math.sin(a) * r))
    c.poly(pts, H("#ffe04a"))
    c.px(5, 4, W)
    return fin(c)


def fx_anger():
    c = Cv(12, 12)
    r = H("#ff3a4a")
    for (x0, y0, x1, y1) in ((1, 4, 4, 4), (4, 1, 4, 4), (7, 1, 7, 4), (7, 4, 10, 4),
                             (1, 7, 4, 7), (4, 7, 4, 10), (7, 7, 7, 10), (7, 7, 10, 7)):
        c.line(x0, y0, x1, y1, r)
    for (x, y) in ((3, 3), (8, 3), (3, 8), (8, 8)):
        c.px(x, y, r)
    return fin(c)


def fx_sweat():
    c = Cv(8, 10)
    c.poly([(4, 0), (7, 6), (1, 6)], H("#8ad8ff"))
    c.ell(4, 6, 3, 3, H("#8ad8ff"))
    c.px(3, 5, W)
    return fin(c)


def fx_tear():
    c = Cv(6, 8)
    c.poly([(3, 0), (5, 4), (1, 4)], H("#5ab4ff"))
    c.ell(3, 5, 2.2, 2.4, H("#5ab4ff"))
    c.px(2, 4, H("#d8f4ff"))
    return fin(c)


def fx_zzz():
    c = Cv(14, 14)
    b = H("#5a6ad8")
    for (ox, oy, s) in ((0, 7, 5), (6, 1, 6)):
        c.rect(ox, oy, s, 1, b)
        c.line(ox + s - 1, oy, ox, oy + s - 1, b)
        c.rect(ox, oy + s - 1, s, 1, b)
    return fin(c, True)


def fx_note():
    c = Cv(10, 12)
    b = H("#ff6a9a")
    c.ell(3, 9, 2.6, 2.2, b)
    c.rect(5, 1, 1, 9, b)
    c.rect(5, 1, 4, 2, b)
    return fin(c)


def fx_sparkle():
    c = Cv(9, 9)
    y = H("#fff7a8")
    c.rect(4, 0, 1, 9, y); c.rect(0, 4, 9, 1, y)
    c.rect(3, 3, 3, 3, W)
    return c


def fx_puff():
    c = Cv(14, 12)
    g = H("#f4ecd8")
    c.ell(5, 7, 4.5, 4, g); c.ell(9, 5, 4, 4, g); c.ell(10, 8, 3.5, 3, g)
    c.px(4, 5, W)
    return fin(c)


def arrow_down():
    c = Cv(12, 10)
    c.poly([(0, 0), (12, 0), (6, 9)], H("#ff5a8a"))
    c.poly([(2, 1), (6, 1), (5, 4)], H("#ffb0c8"))
    return fin(c)


# ===== 持ち物・道具（マップとミニゲームで使う） =====
def shoe_single(color, flip=False):
    c = Cv(16, 12)
    c.rect(1, 5, 13, 5, color)
    c.rect(1, 2, 7, 4, color)
    c.rect(1, 9, 14, 2, W)
    c.rect(3, 5, 3, 1, W)
    c.rect(2, 3, 5, 1, mul(color, 1.2))
    c = fin(c)
    if flip:
        f = Cv(c.w, c.h)
        f.blit(c, 0, 0, flip=True)
        return f
    return c


def bag(color=H("#ffd23a")):
    c = Cv(20, 18)
    c.ring(10, 7, 6, 6, H("#c85a2a"), 1.5)
    c.rect(2, 6, 16, 11, color)
    c.rect(2, 6, 16, 3, mul(color, 1.12))
    c.rect(2, 15, 16, 2, mul(color, 0.85))
    c.rect(7, 10, 6, 4, W)  # 名札
    return fin(c)


def toy_ball():
    c = Cv(16, 16)
    c.ell(8, 8, 7, 7, H("#ff5a5a"))
    c.ell(8, 8, 7, 7, H("#ffffff"), only=lambda x, y: 6 <= y <= 9)
    c.ell(8, 8, 7, 7, H("#4a9aff"), only=lambda x, y: y >= 10)
    c.px(5, 4, W); c.px(6, 4, W); c.px(5, 5, W)
    return fin(c)


def toy_car():
    c = Cv(18, 14)
    c.rect(1, 6, 16, 5, H("#ff8a2a"))
    c.rect(4, 2, 9, 5, H("#ff8a2a"))
    c.rect(5, 3, 3, 3, H("#bfe6ff")); c.rect(9, 3, 3, 3, H("#bfe6ff"))
    c.ell(5, 11, 2.5, 2.5, H("#3a3a4a")); c.ell(13, 11, 2.5, 2.5, H("#3a3a4a"))
    c.px(5, 11, H("#b0b0c0")); c.px(13, 11, H("#b0b0c0"))
    return fin(c)


def toy_bear():
    c = Cv(16, 16)
    b = H("#c88a4a")
    c.ell(4, 3.5, 2.5, 2.5, b); c.ell(12, 3.5, 2.5, 2.5, b)
    c.ell(8, 6.5, 5, 4.5, b)
    c.ell(8, 12.5, 4.5, 3.5, b)
    c.ell(8, 8, 2, 1.5, H("#f4d8b0"))
    c.px(6, 6, INK); c.px(10, 6, INK); c.px(8, 8, INK)
    c.rect(6, 10, 5, 1, H("#ff5a5a"))
    return fin(c)


def toy_dino_big():
    c = Cv(20, 18)
    g = H("#5cc45a")
    c.ell(9, 11, 6.5, 4.5, g)
    c.ell(15, 4.5, 3.5, 3, g)
    c.rect(13, 5, 4, 6, g)
    c.poly([(3, 10), (-1, 14), (4, 13)], g)
    c.rect(5, 14, 3, 4, g); c.rect(11, 14, 3, 4, g)
    for x in (5, 8, 11):
        c.rect(x, 6, 2, 2, H("#ffd23a"))
    c.px(16, 3, INK)
    c.rect(16, 6, 2, 1, H("#2e8a3a"))
    return fin(c)


def toybox():
    c = Cv(32, 26)
    c.rect(1, 8, 30, 17, H("#ff8a5a"))
    c.rect(1, 8, 30, 3, H("#ffb08a"))
    c.rect(1, 22, 30, 3, H("#d8603a"))
    c.rect(1, 4, 30, 5, H("#ffd23a"))
    c.rect(1, 4, 30, 1, H("#fff08a"))
    for x in (6, 15, 24):
        c.ell(x + 1, 16, 2.5, 2.5, H("#fff0d8"))
    return fin(c)


def puddle():
    c = Cv(32, 16)
    w = H("#fbfbff")
    c.ell(15, 8, 12, 5.5, w)
    c.ell(7, 10, 5, 4, w)
    c.ell(24, 6, 5, 4, w)
    c.ell(27, 11, 3, 2, w)
    c.px(10, 6, H("#ffffff")); c.rect(13, 5, 4, 1, H("#ffffff"))
    c.ell(17, 9, 6, 2, H("#eef2fa"))
    return fin(c, True)


def milk_bottle():
    c = Cv(14, 18)
    c.rect(3, 5, 8, 12, W)
    c.rect(4, 1, 6, 4, H("#e8eef8"))
    c.rect(3, 9, 8, 4, H("#5ab4ff"))
    c.rect(4, 2, 6, 1, H("#ff5a5a"))
    c.rect(4, 6, 1, 3, H("#f0f6ff"))
    return fin(c)


def tray_meal():
    c = Cv(28, 20)
    c.rect(1, 2, 26, 16, H("#ffb84a"))
    c.rect(2, 3, 24, 14, H("#ffc86a"))
    c.ell(8, 8, 4.5, 3.5, W)          # ごはん
    c.ell(19, 7, 4.5, 3.5, H("#e8a05a"))  # おかず
    c.ell(19, 6.5, 3, 2, H("#ffd08a"))
    c.ell(9, 14, 4, 2.5, H("#8a4a2a"))   # しる
    c.ell(9, 13.5, 3, 1.6, H("#c8783a"))
    c.ell(20, 14, 3.5, 2.5, H("#5ab4ff"))  # のみもの
    return fin(c)


def rice_bowl():
    c = Cv(16, 14)
    c.ell(8, 6, 6, 3.5, W)
    c.ell(8, 8, 7, 4, H("#4a7ad8"), only=lambda x, y: y >= 7)
    c.rect(4, 11, 8, 2, H("#3a5ab4"))
    c.px(6, 4, H("#f0f0f0")); c.px(9, 5, H("#f0f0f0"))
    return fin(c)


def bowl_empty():
    c = Cv(16, 12)
    c.ell(8, 4, 7, 2.5, H("#dce4ee"))
    c.ell(8, 5, 7, 5, H("#4a7ad8"), only=lambda x, y: y >= 5)
    c.rect(4, 10, 8, 1, H("#3a5ab4"))
    return fin(c)


def cup_full():
    c = Cv(12, 14)
    c.poly([(1, 2), (11, 2), (10, 13), (2, 13)], H("#ff8ab0"))
    c.rect(2, 2, 8, 2, H("#ffd08a"))
    c.rect(3, 5, 2, 6, H("#ffb4cc"))
    return fin(c)


def plate_dirty():
    c = Cv(18, 12)
    c.ell(9, 6, 8, 4.5, W)
    c.ell(9, 6, 5, 2.5, H("#e4ecf4"))
    c.px(6, 6, H("#e8a05a")); c.px(11, 5, H("#c8783a")); c.px(9, 7, H("#e8a05a"))
    return fin(c)


def bin_box(color=H("#4a9aff")):
    c = Cv(30, 22)
    c.poly([(1, 4), (29, 4), (26, 21), (4, 21)], color)
    c.rect(1, 4, 29, 3, mul(color, 1.2))
    c.rect(5, 10, 20, 1, mul(color, 0.8))
    c.rect(6, 15, 18, 1, mul(color, 0.8))
    return fin(c)


def futon_roll():
    c = Cv(28, 16)
    c.ell(14, 8, 13, 7, H("#ffb4c8"))
    c.ell(5, 8, 4, 6.5, H("#ffd8e4"))
    c.ring(5, 8, 3, 5, H("#ff8ab0"))
    c.px(14, 4, W); c.px(20, 11, W); c.px(10, 12, W)
    return fin(c)


def futon_flat():
    c = Cv(28, 32)
    c.rect(1, 1, 26, 30, H("#ffc8d8"))
    c.rect(1, 1, 26, 2, H("#ffe0ea"))
    c.rect(1, 29, 26, 2, H("#f0a0bc"))
    for (x, y) in ((6, 8), (18, 14), (10, 22), (22, 25), (5, 18)):
        c.px(x, y, W); c.px(x + 1, y, W)
    return fin(c)


def futon_h():
    """ひるね用の横長ふとん（44x28）。頭は左"""
    c = Cv(44, 28)
    c.rect(1, 1, 42, 26, H("#ffc8d8"))
    c.rect(1, 1, 42, 2, H("#ffe0ea"))
    c.rect(1, 25, 42, 2, H("#f0a0bc"))
    for (x, y) in ((14, 8), (30, 18), (22, 22), (36, 6), (10, 18)):
        c.px(x, y, W); c.px(x + 1, y, W)
    return fin(c)


def pillow():
    c = Cv(18, 11)
    c.ell(9, 5.5, 8.5, 5, W)
    c.rect(2, 7, 14, 2, H("#dfe6f4"))
    return fin(c)


def blanket():
    c = Cv(24, 18)
    c.poly([(1, 3), (22, 1), (23, 15), (2, 17)], H("#7ab8ff"))
    c.poly([(1, 3), (22, 1), (22, 4), (1, 6)], H("#a8d4ff"))
    for (x, y) in ((6, 9), (13, 7), (18, 12), (9, 13)):
        c.px(x, y, W); c.px(x + 1, y, H("#fff7a8"))
    return fin(c)


def hat(mark=None):
    c = Cv(20, 16)
    c.ell(10, 10, 8, 8, H("#ffd23a"), only=lambda x, y: y <= 10)
    c.rect(1, 10, 18, 3, H("#ffc81a"))
    c.rect(1, 12, 18, 1, H("#e8a80a"))
    c.rect(6, 4, 4, 1, H("#ffee9a"))
    c.rect(3, 9, 14, 1, H("#ff8a2a"))
    return fin(c)


def bucket(color=H("#ff5a5a")):
    c = Cv(18, 18)
    c.poly([(2, 5), (16, 5), (14, 17), (4, 17)], color)
    c.rect(2, 5, 15, 2, mul(color, 1.25))
    c.ell(9, 5, 7, 1.6, H("#e8c07a"))
    c.ring(9, 5, 6, 5, H("#3a3a4a"))
    for y in range(6, 18):
        for x in range(18):
            if c.get(x, y) == H("#3a3a4a"):
                c.px(x, y, None)
    return fin(c)


def shovel(color=H("#4a9aff")):
    c = Cv(10, 20)
    c.rect(4, 0, 2, 10, H("#c88a4a"))
    c.rect(2, 0, 6, 2, H("#c88a4a"))
    c.poly([(1, 10), (9, 10), (8, 17), (5, 19), (2, 17)], color)
    c.px(3, 11, mul(color, 1.3))
    return fin(c)


def sand_castle():
    c = Cv(26, 22)
    s = H("#e8c07a")
    c.rect(2, 12, 22, 9, s)
    c.rect(8, 5, 10, 8, s)
    for x in (2, 6, 10, 14, 18, 22):
        if x < 24:
            c.rect(x, 10, 2, 2, s)
    for x in (8, 12, 16):
        c.rect(x, 3, 2, 2, s)
    c.rect(11, 15, 4, 6, H("#a8783a"))
    c.rect(12, 0, 1, 4, H("#8a5a2a")); c.rect(13, 0, 3, 2, H("#ff5a5a"))
    c.rect(2, 12, 22, 1, H("#f4d8a0"))
    return fin(c)


def bandage_big():
    c = Cv(28, 12)
    c.rect(2, 2, 24, 8, H("#f4c890"))
    c.ell(2.5, 6, 2.5, 4, H("#f4c890")); c.ell(25.5, 6, 2.5, 4, H("#f4c890"))
    c.rect(10, 2, 8, 8, H("#fff2e0"))
    for (x, y) in ((4, 4), (6, 7), (21, 4), (23, 7)):
        c.px(x, y, H("#e0b080"))
    return fin(c)


def cotton():
    c = Cv(14, 12)
    c.ell(7, 6, 6, 5, W)
    c.ell(5, 5, 2, 2, H("#f0f6ff"))
    c.ell(9, 8, 3, 2, H("#bfe6ff"))
    return fin(c)


def bottle(color=H("#4a9aff")):
    c = Cv(12, 20)
    c.rect(2, 5, 8, 14, color)
    c.rect(3, 1, 6, 4, H("#f4f4f4"))
    c.rect(3, 2, 6, 1, H("#d8d8d8"))
    c.rect(3, 7, 2, 8, mul(color, 1.3))
    c.rect(4, 10, 4, 5, W)
    return fin(c)


def towel(color=H("#ff9ac4")):
    c = Cv(18, 14)
    c.rect(1, 1, 16, 12, color)
    c.rect(1, 3, 16, 1, W); c.rect(1, 10, 16, 1, W)
    c.rect(1, 1, 2, 12, mul(color, 1.15))
    return fin(c)


def renraku():  # れんらくちょう
    c = Cv(16, 18)
    c.rect(1, 1, 14, 16, H("#5ab45a"))
    c.rect(3, 3, 10, 6, W)
    c.rect(1, 1, 2, 16, H("#3a8a3a"))
    return fin(c)


def faucet():
    c = Cv(24, 20)
    m = H("#c8d0dc")
    c.rect(2, 2, 18, 5, m)
    c.rect(16, 2, 5, 10, m)
    c.rect(2, 2, 18, 1, W)
    c.ell(8, 2, 3, 2, H("#5ab4ff"))
    c.rect(15, 12, 7, 2, H("#9aa4b4"))
    return fin(c)


def door(kind):
    """ミニゲーム（トイレへ案内）で使う、とびらのアイコン 24x32"""
    c = Cv(24, 32)
    col = {"toilet": H("#8ad0ff"), "kitchen": H("#ffb08a"), "book": H("#c8a8ff"), "out": H("#8ae08a")}[kind]
    c.rect(1, 1, 22, 30, H("#c88a4a"))
    c.rect(3, 3, 18, 28, H("#e8b07a"))
    c.rect(4, 5, 16, 11, col)
    c.px(18, 20, H("#ffd23a")); c.px(18, 21, H("#ffd23a"))
    return fin(c)


def all_sprites():
    out = {
        "mk_haru": mark_sun(), "mk_momo": mark_peach(), "mk_sota": mark_dino(),
        "mk_hina": mark_chick(), "mk_yu": mark_star(), "mk_aoi": mark_whale(),
        "ic_cup": ic_cup(), "ic_tear": ic_tear(), "ic_toy": ic_toy(), "ic_call": ic_call(), "ic_milk": ic_milk(),
        "ic_meal": ic_meal(), "ic_okawari": ic_okawari(), "ic_toilet": ic_toilet(), "ic_bag": ic_bag(),
        "ic_shoe": ic_shoe(), "ic_hand": ic_hand(), "ic_futon": ic_futon(), "ic_blanket": ic_blanket(),
        "ic_moon": ic_moon(), "ic_bandage": ic_bandage(), "ic_hat": ic_hat(), "ic_glass": ic_glass(),
        "ic_fight": ic_fight(), "ic_bucket": ic_bucket(), "ic_soap": ic_soap(), "ic_dish": ic_dish(),
        "ic_house": ic_house(), "ic_blocks": ic_blocks(), "ic_water": ic_water(),
        "u_ok": u_ok(), "u_warn": u_warn(), "u_alert": u_alert(),
        "fx_heart": fx_heart(), "fx_star": fx_star(), "fx_anger": fx_anger(), "fx_sweat": fx_sweat(),
        "fx_tear": fx_tear(), "fx_zzz": fx_zzz(), "fx_note": fx_note(), "fx_sparkle": fx_sparkle(),
        "fx_puff": fx_puff(), "arrow": arrow_down(),
        "o_shoe_l": shoe_single(H("#ff5a5a")), "o_shoe_r": shoe_single(H("#ff5a5a"), True),
        "o_bag": bag(), "o_ball": toy_ball(), "o_car": toy_car(), "o_bear": toy_bear(), "o_dino": toy_dino_big(),
        "o_blocks": ic_blocks(), "o_toybox": toybox(), "o_puddle": puddle(), "o_milk": milk_bottle(),
        "o_tray": tray_meal(), "o_rice": rice_bowl(), "o_bowl": bowl_empty(), "o_cup": cup_full(),
        "o_plate": plate_dirty(), "o_bin": bin_box(), "o_futonroll": futon_roll(), "o_futon": futon_flat(), "o_futon_h": futon_h(),
        "o_pillow": pillow(), "o_blanket": blanket(), "o_hat": hat(), "o_bucket": bucket(),
        "o_shovel": shovel(), "o_castle": sand_castle(), "o_bandage": bandage_big(), "o_cotton": cotton(),
        "o_bottle": bottle(), "o_towel": towel(), "o_renraku": renraku(), "o_faucet": faucet(),
        "o_door_toilet": door("toilet"), "o_door_kitchen": door("kitchen"), "o_door_book": door("book"),
        "o_door_out": door("out"),
    }
    return out
