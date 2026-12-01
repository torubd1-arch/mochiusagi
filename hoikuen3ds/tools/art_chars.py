"""キャラクターのドット絵（保育士・子ども6人・おうちの人）。32x32 ドット。"""
from pixel import Cv, H, mul

SKIN = H("#ffd9b8")
SKIN_SH = H("#f2b48e")
EYE = H("#3a2430")
WHITE = H("#ffffff")
BLUSH = H("#ff9aa8")
MOUTH = H("#c2404e")
TONGUE = H("#ff7a8a")
TEAR = H("#7fd0ff")
TEAR_HI = H("#d8f4ff")

# 子ども6人の見た目（id は game/config.lua と同じ）
KIDS = {
    "haru": dict(hair=H("#4a2e22"), style="spiky", shirt=H("#ff8a2a"), pants=H("#34508e"), shoe=H("#e8342c"),
                 skin=H("#ffcfa6"), girl=False, extra="plaster"),
    "momo": dict(hair=H("#8a4a2e"), style="twin", shirt=H("#ff9cc4"), pants=H("#ff6fa8"), shoe=H("#ff5a8a"),
                 skin=SKIN, girl=True, ribbon=H("#ff4a7a")),
    "sota": dict(hair=H("#2a2230"), style="bowl", shirt=H("#5cc45a"), pants=H("#8a5a34"), shoe=H("#3a7a3a"),
                 skin=SKIN, girl=False, extra="dino"),
    "hina": dict(hair=H("#c88a4a"), style="bob", shirt=H("#ffd84a"), pants=H("#ffb02a"), shoe=H("#ff8a2a"),
                 skin=SKIN, girl=True, clip=H("#ff6a3a"), sleepy=True),
    "yu": dict(hair=H("#6a4228"), style="messy", shirt=H("#6ab4ff"), pants=H("#6a6a7a"), shoe=H("#2a5ab4"),
               skin=SKIN, girl=False, stripe=WHITE),
    "aoi": dict(hair=H("#1e1a2e"), style="pony", shirt=H("#a88aff"), pants=H("#7a5ad8"), shoe=H("#5a3ab4"),
                skin=SKIN, girl=True, ribbon=H("#4a8aff")),
}
KID_ORDER = ["haru", "momo", "sota", "hina", "yu", "aoi"]

TEACHER = dict(hair=H("#5a3424"), style="pony", shirt=H("#fffaf0"), apron=H("#ff8fb0"), pants=H("#3a4a7a"),
               shoe=H("#f4f4f4"), skin=SKIN, ribbon=H("#ffd84a"))

# おうちの人（子どもと同じ順番）
PARENTS = {
    "haru": dict(kind="dad", hair=H("#3a2a20"), shirt=H("#4a8ad8"), pants=H("#3a3a4a"), glasses=False),
    "momo": dict(kind="mom", hair=H("#8a4a2e"), shirt=H("#ff9a7a"), pants=H("#f0e0c8"), glasses=False),
    "sota": dict(kind="mom", hair=H("#2a2230"), shirt=H("#8ad87a"), pants=H("#4a5a8a"), glasses=True),
    "hina": dict(kind="grandma", hair=H("#d8d4dc"), shirt=H("#c88ad8"), pants=H("#6a5a7a"), glasses=True),
    "yu": dict(kind="dad", hair=H("#6a4228"), shirt=H("#d8d4c8"), pants=H("#4a6a5a"), glasses=True),
    "aoi": dict(kind="mom", hair=H("#1e1a2e"), shirt=H("#ffd84a"), pants=H("#5a4a8a"), glasses=False),
}


def shade(c):
    return mul(c, 0.82)


def light(c):
    return mul(c, 1.18)


# ===== 子ども =====
HCX, HCY = 15.5, 11.0  # 頭の中心


def hairline_front(style):
    """前から見たとき、x=7..24 の列で髪が何行目まであるか（その行より上が髪）"""
    if style == "spiky":
        return [15, 13, 11, 10, 9, 10, 9, 9, 10, 9, 9, 10, 9, 10, 10, 11, 13, 15]
    if style == "twin":
        return [16, 14, 12, 10, 10, 9, 9, 9, 9, 9, 9, 9, 9, 10, 10, 12, 14, 16]
    if style == "bowl":
        return [15, 14, 11, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 11, 14, 15]
    if style == "bob":
        return [19, 18, 12, 10, 9, 9, 10, 10, 9, 9, 10, 10, 9, 9, 10, 12, 18, 19]
    if style == "messy":
        return [15, 13, 11, 9, 10, 9, 10, 9, 9, 10, 9, 10, 9, 9, 10, 11, 13, 15]
    if style == "pony":
        return [17, 15, 12, 10, 9, 9, 9, 9, 10, 10, 9, 9, 9, 9, 10, 12, 15, 17]
    return [15, 13, 11, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 11, 13, 15]


def draw_head(c, k, view, expr, cx=HCX, cy=HCY, rx=8.5, ry=8.0, small=False):
    hair = k["hair"]
    hl = light(hair)
    skin = k.get("skin", SKIN)
    style = k["style"]
    # 頭のうしろに出る髪（ツインテール・ポニーテール）
    if style == "twin" and view != "back":
        if view == "front":
            for sx in (-1, 1):
                tx = cx + sx * 10
                c.ell(tx, cy + 2, 3, 4.5, hair)
                c.px(tx - 1, cy - 1, hl)
                c.rect(int(tx) - 1, int(cy - 3), 3, 2, k["ribbon"])
        else:
            c.ell(cx - 8, cy + 2, 3, 4.5, hair)
            c.rect(int(cx - 9), int(cy - 3), 3, 2, k["ribbon"])
    if style == "pony" and view == "side":
        c.ell(cx - 9, cy + 1, 3, 5, hair)
        c.rect(int(cx - 8), int(cy - 4), 2, 3, k["ribbon"])
    # 髪のかたまり（頭より少し大きい）
    boyish = style in ("spiky", "bowl", "messy")
    c.ell(cx, cy - 1.5, rx + 1, ry - (0.5 if boyish else 0), hair)
    if style == "bob":
        c.ell(cx, cy + 1, rx + 1.5, ry, hair)
    # 顔
    if view == "back":
        c.ell(cx, cy, rx, ry, hair)
        c.rect(int(cx) - 3, int(cy + ry - 2), 7, 2, skin)  # 首すじ
        c.rect(int(cx) - 3, int(cy - 5), 5, 1, hl)
    else:
        if view == "front":
            c.ell(cx, cy + 0.5, rx - 0.5, ry - 0.5, skin)
            line = hairline_front(style)
            x0 = int(cx - 8.5)
            for i, hy in enumerate(line):
                x = x0 + i
                for y in range(int(cy - ry - 1), hy):
                    if c.get(x, y) is not None:
                        c.px(x, y, hair)
        else:  # 横向き（右向き）
            c.ell(cx + 1, cy + 0.5, rx - 0.5, ry - 0.5, skin)
            for x in range(int(cx - rx - 2), int(cx + rx + 3)):
                for y in range(int(cy - ry - 1), int(cy + ry + 1)):
                    if c.get(x, y) is None:
                        continue
                    back = x <= cx - 1 and y < cy + 5
                    top = y < cy - 2 + (1 if x > cx + 3 else 0)
                    if back or top:
                        c.px(x, y, hair)
            c.px(int(cx) - 1, int(cy + 1), shade(skin))  # 耳
            c.px(int(cx) - 1, int(cy + 2), shade(skin))
        # つや
        c.rect(int(cx) - 4, int(cy - ry + 1), 4, 1, hl)
        c.px(int(cx) - 5, int(cy - ry + 2), hl)
    # とんがり・はね毛
    if style == "spiky":
        for dx, h in ((-5, 3), (-1, 4), (3, 3)):
            c.poly([(cx + dx - 2, cy - ry + 2), (cx + dx + 0.5, cy - ry - h), (cx + dx + 3, cy - ry + 2)], hair)
    if style == "messy":
        c.px(int(cx) + 1, int(cy - ry - 1), hair)
        c.px(int(cx) + 2, int(cy - ry - 2), hair)
        c.px(int(cx) + 3, int(cy - ry - 2), hair)
    if style == "pony" and view == "back":
        c.rect(int(cx) - 2, int(cy - 3), 4, 2, k["ribbon"])
        c.ell(cx, cy + 5, 2.5, 5, hair)
    if style == "twin" and view == "back":
        for sx in (-1, 1):
            c.ell(cx + sx * 9, cy + 2, 3, 4.5, hair)
            c.rect(int(cx + sx * 9) - 1, int(cy - 3), 3, 2, k["ribbon"])
    if k.get("clip") and view != "back":
        c.rect(int(cx) + 3, int(cy - 4), 3, 2, k["clip"])
    if style == "pony" and view == "front" and k.get("ribbon"):
        c.rect(int(cx) + 5, int(cy - 7), 3, 2, k["ribbon"])
    if view == "back":
        return
    # 顔のパーツ
    if view == "front":
        lx, rx_ = int(cx) - 4, int(cx) + 3  # 目の左上 x
        ey = int(cy) + 1
        face_front(c, k, expr, lx, rx_, ey, int(cx))
    else:
        ex = int(cx) + 4
        ey = int(cy) + 1
        if expr == "sleep":
            c.rect(ex, ey + 1, 2, 1, EYE)
        else:
            c.rect(ex, ey, 2, 3, EYE)
            c.px(ex, ey, WHITE)
        c.rect(ex + 2, ey + 3, 2, 1, BLUSH)
        c.px(ex + 3, ey + 5, MOUTH)
        if k.get("extra") == "plaster":
            pass


def face_front(c, k, expr, lx, rx_, ey, cx):
    sleepy = k.get("sleepy")
    if expr in ("normal", "walk"):
        for x in (lx, rx_):
            if sleepy:
                c.rect(x, ey + 1, 2, 1, EYE)
                c.rect(x, ey + 2, 2, 1, EYE)
                c.px(x, ey + 1, H("#8a5a5a"))
            else:
                c.rect(x, ey, 2, 3, EYE)
                c.px(x, ey, WHITE)
        c.px(cx - 1, ey + 4, MOUTH)
        c.px(cx, ey + 5, MOUTH)
        c.px(cx + 1, ey + 5, MOUTH)
        c.px(cx + 2, ey + 4, MOUTH)
    elif expr == "happy":
        for x in (lx, rx_):
            c.px(x - 1, ey + 2, EYE)
            c.px(x, ey + 1, EYE)
            c.px(x + 1, ey + 1, EYE)
            c.px(x + 2, ey + 2, EYE)
        c.rect(cx - 1, ey + 4, 4, 1, EYE)
        c.rect(cx - 1, ey + 5, 4, 1, MOUTH)
        c.rect(cx, ey + 6, 2, 1, TONGUE)
    elif expr == "cry":
        for x in (lx, rx_):
            c.px(x - 1, ey, EYE)
            c.px(x, ey + 1, EYE)
            c.px(x + 1, ey + 1, EYE)
            c.px(x + 2, ey, EYE)
            c.rect(x, ey + 2, 2, 4, TEAR)
            c.px(x, ey + 2, TEAR_HI)
        c.rect(cx - 1, ey + 4, 4, 1, EYE)
        c.rect(cx - 2, ey + 5, 6, 1, MOUTH)
        c.rect(cx - 1, ey + 6, 4, 1, TONGUE)
        return
    elif expr == "angry":
        for i, x in enumerate((lx, rx_)):
            c.rect(x, ey + 1, 2, 2, EYE)
            if i == 0:
                c.px(x - 1, ey - 2, EYE); c.px(x, ey - 1, EYE); c.px(x + 1, ey - 1, EYE); c.px(x + 2, ey, EYE)
            else:
                c.px(x + 2, ey - 2, EYE); c.px(x + 1, ey - 1, EYE); c.px(x, ey - 1, EYE); c.px(x - 1, ey, EYE)
        c.px(cx - 1, ey + 5, MOUTH)
        c.px(cx, ey + 4, MOUTH)
        c.px(cx + 1, ey + 4, MOUTH)
        c.px(cx + 2, ey + 5, MOUTH)
        c.rect(lx - 2, ey + 3, 3, 1, H("#ff6a7a"))
        c.rect(rx_ + 1, ey + 3, 3, 1, H("#ff6a7a"))
        return
    elif expr == "sleep":
        for x in (lx, rx_):
            c.px(x - 1, ey + 1, EYE)
            c.px(x, ey + 2, EYE)
            c.px(x + 1, ey + 2, EYE)
            c.px(x + 2, ey + 1, EYE)
        c.px(cx, ey + 5, MOUTH)
    # ほっぺ
    c.rect(lx - 2, ey + 3, 2, 1, BLUSH)
    c.rect(rx_ + 2, ey + 3, 2, 1, BLUSH)
    if k.get("extra") == "plaster":
        c.rect(rx_ + 1, ey + 3, 3, 2, H("#f4c890"))
        c.px(rx_ + 2, ey + 3, H("#d89a6a"))


def draw_kid_body(c, k, view, frame, expr):
    shirt, pants, shoe = k["shirt"], k["pants"], k["shoe"]
    skin = k.get("skin", SKIN)
    girl = k["girl"]
    ss = shade(shirt)
    if view in ("front", "back"):
        lift = {0: (0, 0), 1: (1, 0), 2: (0, 1)}[frame]
        for side, lx in ((0, 12), (1, 17)):
            up = lift[side]
            leg = skin if girl else skin
            c.rect(lx, 26 - up, 3, 3, leg)
            c.rect(lx + (0 if side == 0 else 0), 27 - up, 3, 1, WHITE if girl else skin)  # くつした
            c.rect(lx - 1 if side == 0 else lx, 29 - up, 4, 2, shoe)
            c.px(lx if side == 0 else lx + 2, 29 - up, light(shoe))
        # 胴
        c.rect(12, 19, 8, 1, shirt)
        c.rect(11, 20, 10, 5, shirt)
        c.rect(19, 20, 2, 5, ss)
        if k.get("stripe"):
            for y in (21, 23):
                c.rect(11, y, 10, 1, k["stripe"])
        if k.get("extra") == "dino" and view == "front":
            c.rect(14, 21, 4, 2, H("#2e8a3a"))
            c.px(17, 20, H("#2e8a3a"))
            c.px(15, 21, WHITE)
        if view == "front":
            c.rect(14, 19, 4, 1, WHITE)  # えり
        # 下
        if girl:
            c.rect(10, 24, 12, 3, pants)
            c.rect(11, 23, 10, 1, pants)
            c.rect(10, 26, 12, 1, shade(pants))
        else:
            c.rect(11, 24, 10, 2, pants)
            c.rect(11, 26, 4, 1, pants)
            c.rect(17, 26, 4, 1, pants)
        # うで
        if expr == "happy":
            for ax, hx in ((9, 7), (21, 23)):
                c.rect(ax, 17, 2, 3, shirt)
                c.rect(hx, 14, 2, 3, skin)
                c.rect(ax if ax < 16 else ax, 15, 2, 2, shirt)
        elif expr == "angry":
            c.rect(9, 20, 2, 2, shirt); c.rect(8, 22, 2, 2, shirt); c.rect(10, 23, 2, 2, skin)
            c.rect(21, 20, 2, 2, shirt); c.rect(22, 22, 2, 2, shirt); c.rect(20, 23, 2, 2, skin)
        elif expr == "cry":
            c.rect(9, 20, 2, 3, shirt); c.rect(21, 20, 2, 3, shirt)
            c.rect(9, 23, 2, 2, skin); c.rect(21, 23, 2, 2, skin)
        else:
            sw = {0: (0, 0), 1: (1, -1), 2: (-1, 1)}[frame]
            for (ax, s) in ((9, sw[0]), (21, sw[1])):
                c.rect(ax, 20 + max(0, s), 2, 3, shirt)
                c.rect(ax, 23 + s, 2, 2, skin)
    else:  # 横（右向き）
        if frame == 0:
            c.rect(14, 26, 3, 3, skin)
            c.rect(14, 29, 5, 2, shoe)
        else:
            fx, bx = (17, 12) if frame == 1 else (15, 14)
            if frame == 1:
                c.rect(12, 26, 3, 3, mul(skin, 0.9)); c.rect(11, 29, 4, 2, shade(shoe))
                c.rect(17, 26, 3, 3, skin); c.rect(17, 29, 5, 2, shoe)
            else:
                c.rect(13, 26, 3, 3, mul(skin, 0.9)); c.rect(13, 29, 4, 2, shade(shoe))
                c.rect(15, 26, 3, 3, skin); c.rect(15, 28, 5, 2, shoe)
        c.rect(12, 19, 8, 1, shirt)
        c.rect(12, 20, 8, 5, shirt)
        if k.get("stripe"):
            for y in (21, 23):
                c.rect(12, y, 8, 1, k["stripe"])
        if girl:
            c.rect(11, 23, 10, 4, pants)
        else:
            c.rect(12, 24, 8, 2, pants)
        ax = {0: 15, 1: 17, 2: 13}[frame]
        c.rect(ax, 20, 2, 3, ss)
        c.rect(ax, 23, 2, 2, skin)


def kid_sprite(name, view, frame, expr="normal"):
    k = KIDS[name]
    c = Cv(32, 32)
    draw_kid_body(c, k, view, frame, expr)
    draw_head(c, k, view, expr)
    if expr == "cry":
        # 目をこする手
        pass
    c.outline()
    return c


def kid_sleep(name, blanket=True):
    """ふとんで寝ているところ（横長）。頭が左"""
    k = KIDS[name]
    c = Cv(32, 32)
    # まくら
    c.rect(1, 12, 12, 9, H("#ffffff"))
    c.rect(1, 19, 12, 2, H("#dfe6f4"))
    # からだ
    if blanket:
        c.rect(11, 11, 19, 12, H("#7ab8ff"))
        c.rect(11, 11, 19, 2, H("#a8d4ff"))
        for x, y in ((14, 15), (20, 18), (25, 14), (17, 20), (27, 20)):
            c.px(x, y, H("#ffffff"))
            c.px(x + 1, y, H("#fff7a8"))
        c.rect(11, 21, 19, 2, H("#5a98e8"))
    else:
        c.rect(12, 13, 12, 8, k["shirt"])
        c.rect(23, 14, 6, 3, k["pants"]); c.rect(23, 18, 6, 3, k["pants"])
        c.rect(29, 14, 2, 3, SKIN); c.rect(29, 18, 2, 3, SKIN)
        c.rect(14, 21, 3, 2, SKIN)
    # 頭（横から見た寝顔を少し小さく）
    sub = Cv(32, 32)
    draw_head(sub, k, "front", "sleep", cx=15.5, cy=11.0)
    sub = sub.crop(5, 1, 22, 20)
    # 頭を左にずらして貼る
    c.blit(sub, -4, 5)
    c.outline()
    return c


# ===== 保育士 =====
def teacher_sprite(view, frame):
    t = TEACHER
    c = Cv(32, 32)
    skin = t["skin"]
    hair = t["hair"]
    shirt, apron, pants, shoe = t["shirt"], t["apron"], t["pants"], t["shoe"]
    cx, cy = 15.5, 8.5
    if view in ("front", "back"):
        lift = {0: (0, 0), 1: (1, 0), 2: (0, 1)}[frame]
        for side, lx in ((0, 12), (1, 17)):
            up = lift[side]
            c.rect(lx, 24 - up, 3, 5, pants)
            c.rect(lx - 1 if side == 0 else lx, 29 - up, 4, 2, shoe)
        c.rect(12, 15, 8, 1, shirt)
        c.rect(11, 16, 10, 8, shirt)
        if view == "front":
            # エプロン
            c.rect(12, 17, 8, 8, apron)
            c.rect(13, 15, 1, 2, apron); c.rect(18, 15, 1, 2, apron)
            c.rect(14, 20, 4, 3, light(apron))
            c.rect(14, 20, 4, 1, shade(apron))
            c.px(15, 21, H("#ff5a8a"))  # ポケットのししゅう
        else:
            c.rect(15, 18, 2, 2, apron)  # うしろのリボン
            c.rect(13, 18, 2, 1, apron); c.rect(17, 18, 2, 1, apron)
        sw = {0: (0, 0), 1: (1, -1), 2: (-1, 1)}[frame]
        for ax, s in ((9, sw[0]), (21, sw[1])):
            c.rect(ax, 16 + max(0, s), 2, 4, shirt)
            c.rect(ax, 20 + s, 2, 2, skin)
    else:
        if frame == 0:
            c.rect(14, 24, 4, 5, pants); c.rect(14, 29, 5, 2, shoe)
        elif frame == 1:
            c.rect(12, 24, 3, 5, shade(pants)); c.rect(11, 29, 4, 2, shade(shoe))
            c.rect(17, 24, 3, 5, pants); c.rect(17, 29, 5, 2, shoe)
        else:
            c.rect(13, 24, 3, 5, shade(pants)); c.rect(13, 29, 4, 2, shade(shoe))
            c.rect(15, 24, 3, 5, pants); c.rect(15, 28, 5, 2, shoe)
        c.rect(12, 15, 8, 9, shirt)
        c.rect(16, 17, 4, 8, apron)
        c.rect(19, 16, 1, 1, apron)
        ax = {0: 15, 1: 17, 2: 13}[frame]
        c.rect(ax, 16, 2, 5, shade(shirt))
        c.rect(ax, 21, 2, 2, skin)
    # 頭（子どもより小さめ）
    rx, ry = 6.5, 6.5
    if view == "side":
        c.ell(cx - 7, cy + 2, 2.5, 4, hair)  # ポニーテール
        c.rect(int(cx - 6), int(cy - 1), 2, 2, t["ribbon"])
    c.ell(cx, cy - 1, rx + 1, ry, hair)
    hl = light(hair)
    if view == "back":
        c.ell(cx, cy, rx, ry, hair)
        c.ell(cx, cy + 4, 2, 4, hair)
        c.rect(int(cx) - 1, int(cy - 2), 3, 2, t["ribbon"])
        c.rect(int(cx) - 3, int(cy - 5), 4, 1, hl)
    elif view == "front":
        c.ell(cx, cy + 0.5, rx - 0.5, ry - 0.5, skin)
        line = [12, 10, 9, 8, 7, 7, 8, 7, 7, 7, 8, 9, 10, 12]
        x0 = int(cx - 6.5)
        for i, hy in enumerate(line):
            for y in range(0, hy):
                if c.get(x0 + i, y) is not None:
                    c.px(x0 + i, y, hair)
        c.rect(int(cx) - 3, 2, 4, 1, hl)
        # 目と口
        for x in (12, 18):
            c.rect(x, 9, 2, 2, EYE)
            c.px(x, 9, WHITE)
        c.rect(10, 11, 2, 1, BLUSH); c.rect(20, 11, 2, 1, BLUSH)
        c.px(15, 12, MOUTH); c.px(16, 12, MOUTH)
    else:
        c.ell(cx + 1, cy + 0.5, rx - 0.5, ry - 0.5, skin)
        for x in range(0, 32):
            for y in range(0, 16):
                if c.get(x, y) is None or c.get(x, y) in (shirt, apron, shade(shirt)):
                    continue
                if (x <= cx - 1 and y < cy + 4) or y < cy - 2:
                    if c.get(x, y) == skin:
                        c.px(x, y, hair)
        c.rect(int(cx) + 3, 9, 2, 2, EYE)
        c.px(int(cx) + 3, 9, WHITE)
        c.rect(int(cx) + 5, 11, 2, 1, BLUSH)
        c.px(int(cx) + 5, 12, MOUTH)
        c.rect(int(cx) - 2, 3, 4, 1, hl)
    c.outline()
    return c


# ===== おうちの人 =====
def parent_sprite(name):
    p = PARENTS[name]
    c = Cv(32, 32)
    skin = SKIN
    hair, shirt, pants = p["hair"], p["shirt"], p["pants"]
    cx, cy = 15.5, 7.5
    if p["kind"] == "mom":
        c.ell(cx, cy + 4, 7.5, 8, hair)  # 長い髪
    c.rect(12, 24, 3, 5, pants); c.rect(17, 24, 3, 5, pants)
    c.rect(11, 29, 4, 2, H("#4a3a3a")); c.rect(17, 29, 4, 2, H("#4a3a3a"))
    c.rect(11, 14, 10, 10, shirt)
    c.rect(19, 14, 2, 10, shade(shirt))
    if p["kind"] == "mom":
        c.rect(10, 21, 12, 4, pants)
    c.rect(9, 15, 2, 6, shirt); c.rect(21, 15, 2, 6, shirt)
    c.rect(9, 21, 2, 2, skin); c.rect(21, 21, 2, 2, skin)
    c.rect(14, 14, 4, 1, WHITE)
    c.ell(cx, cy - 1, 7, 6, hair)
    c.ell(cx, cy + 0.5, 6, 5.8, skin)
    if p["kind"] == "dad":
        for x in range(9, 23):
            for y in range(0, 6):
                if c.get(x, y) == skin:
                    c.px(x, y, hair)
    elif p["kind"] == "grandma":
        c.ell(cx, cy - 7, 3, 2.5, hair)  # おだんご
        for x in range(9, 23):
            for y in range(0, 5):
                if c.get(x, y) == skin:
                    c.px(x, y, hair)
    else:
        line = [11, 9, 7, 6, 6, 5, 6, 6, 6, 7, 9, 11]
        for i, hy in enumerate(line):
            for y in range(0, hy):
                if c.get(10 + i, y) == skin:
                    c.px(10 + i, y, hair)
    for x in (12, 18):
        c.rect(x, 8, 2, 2, EYE)
        c.px(x, 8, WHITE)
    if p["glasses"]:
        c.frame(11, 7, 4, 4, H("#6a4a3a"))
        c.frame(17, 7, 4, 4, H("#6a4a3a"))
        c.px(15, 8, H("#6a4a3a")); c.px(16, 8, H("#6a4a3a"))
    c.rect(10, 10, 2, 1, BLUSH); c.rect(20, 10, 2, 1, BLUSH)
    c.px(15, 11, MOUTH); c.px(16, 11, MOUTH)
    c.outline()
    return c


def all_sprites():
    out = {}
    for name in KID_ORDER:
        for view in ("front", "side", "back"):
            for f in range(3):
                out["k_%s_%s%d" % (name, view, f)] = kid_sprite(name, view, f, "walk")
        for expr in ("happy", "cry", "angry"):
            out["k_%s_%s" % (name, expr)] = kid_sprite(name, "front", 0, expr)
        out["k_%s_sleep" % name] = kid_sleep(name, True)
        out["k_%s_sleepnb" % name] = kid_sleep(name, False)
        out["p_%s" % name] = parent_sprite(name)
    for view in ("front", "side", "back"):
        for f in range(3):
            out["t_%s%d" % (view, f)] = teacher_sprite(view, f)
    return out
