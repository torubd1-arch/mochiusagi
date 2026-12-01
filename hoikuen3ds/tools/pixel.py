"""ドット絵を描くための小さな道具（外部ライブラリ不要）。

Cv … 透明つきのキャンバス。点・四角・だ円・線・ふちどり・貼りつけができる。
save_png … Cv を PNG ファイルに書き出す（zlib と struct だけで書く）。
"""
import struct
import zlib


def H(s, a=255):
    """'#rrggbb' → (r, g, b, a)"""
    s = s.lstrip("#")
    return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16), a)


def mul(c, f, a=None):
    """色を明るく／暗くする"""
    r, g, b = (max(0, min(255, int(v * f))) for v in c[:3])
    return (r, g, b, c[3] if a is None else a)


def mix(c1, c2, t):
    return tuple(int(c1[i] + (c2[i] - c1[i]) * t) for i in range(4))


def outline_of(c):
    """ふちどりの色：元の色を暗くして少し紫寄りにする（スーパーファミコン風）"""
    r, g, b = c[:3]
    return (int(r * 0.32 + 22), int(g * 0.26 + 12), int(b * 0.30 + 30), 255)


class Cv:
    def __init__(self, w, h, fill=None):
        self.w, self.h = w, h
        self.p = [fill] * (w * h)

    # ===== 基本 =====
    def px(self, x, y, c):
        x, y = int(x), int(y)
        if 0 <= x < self.w and 0 <= y < self.h:
            if c is not None and len(c) == 4 and c[3] < 255 and self.p[y * self.w + x] is not None:
                c = mix(self.p[y * self.w + x], (c[0], c[1], c[2], 255), c[3] / 255)
            self.p[y * self.w + x] = c

    def get(self, x, y):
        if 0 <= x < self.w and 0 <= y < self.h:
            return self.p[y * self.w + x]
        return None

    def rect(self, x, y, w, h, c):
        for yy in range(int(y), int(y + h)):
            for xx in range(int(x), int(x + w)):
                self.px(xx, yy, c)

    def frame(self, x, y, w, h, c):
        self.rect(x, y, w, 1, c)
        self.rect(x, y + h - 1, w, 1, c)
        self.rect(x, y, 1, h, c)
        self.rect(x + w - 1, y, 1, h, c)

    def ell(self, cx, cy, rx, ry, c, only=None):
        """だ円をぬる。only(x, y) が偽の点はぬらない"""
        for y in range(int(cy - ry - 1), int(cy + ry + 2)):
            for x in range(int(cx - rx - 1), int(cx + rx + 2)):
                dx = (x + 0.5 - cx) / max(rx, 0.01)
                dy = (y + 0.5 - cy) / max(ry, 0.01)
                if dx * dx + dy * dy <= 1.0 and (only is None or only(x, y)):
                    self.px(x, y, c)

    def ring(self, cx, cy, rx, ry, c, t=1.0):
        for y in range(int(cy - ry - 1), int(cy + ry + 2)):
            for x in range(int(cx - rx - 1), int(cx + rx + 2)):
                dx = (x + 0.5 - cx) / max(rx, 0.01)
                dy = (y + 0.5 - cy) / max(ry, 0.01)
                d = dx * dx + dy * dy
                inner = ((rx - t) / rx) ** 2 if rx > t else 0
                if inner < d <= 1.0:
                    self.px(x, y, c)

    def line(self, x0, y0, x1, y1, c):
        x0, y0, x1, y1 = int(x0), int(y0), int(x1), int(y1)
        dx, dy = abs(x1 - x0), -abs(y1 - y0)
        sx = 1 if x0 < x1 else -1
        sy = 1 if y0 < y1 else -1
        err = dx + dy
        while True:
            self.px(x0, y0, c)
            if x0 == x1 and y0 == y1:
                break
            e2 = 2 * err
            if e2 >= dy:
                err += dy
                x0 += sx
            if e2 <= dx:
                err += dx
                y0 += sy

    def poly(self, pts, c):
        """多角形をぬる（偶奇ルール）"""
        ys = [p[1] for p in pts]
        for y in range(int(min(ys)), int(max(ys)) + 1):
            yc = y + 0.5
            xs = []
            n = len(pts)
            for i in range(n):
                x0, y0 = pts[i]
                x1, y1 = pts[(i + 1) % n]
                if (y0 <= yc < y1) or (y1 <= yc < y0):
                    xs.append(x0 + (yc - y0) * (x1 - x0) / (y1 - y0))
            xs.sort()
            for i in range(0, len(xs) - 1, 2):
                for x in range(int(round(xs[i])), int(round(xs[i + 1]))):
                    self.px(x, y, c)

    def recolor(self, frm, to):
        for i, v in enumerate(self.p):
            if v == frm:
                self.p[i] = to

    # ===== ふちどり =====
    def outline(self, color=None, diag=False):
        """不透明な点のまわりの透明な点に、ふちの色を置く"""
        src = list(self.p)
        w, h = self.w, self.h
        nb = [(1, 0), (-1, 0), (0, 1), (0, -1)]
        if diag:
            nb += [(1, 1), (-1, -1), (1, -1), (-1, 1)]
        for y in range(h):
            for x in range(w):
                if src[y * w + x] is not None:
                    continue
                best = None
                for dx, dy in nb:
                    xx, yy = x + dx, y + dy
                    if 0 <= xx < w and 0 <= yy < h:
                        v = src[yy * w + xx]
                        if v is not None and v[3] > 200:
                            best = v
                            break
                if best is not None:
                    self.p[y * w + x] = color or outline_of(best)

    def inner_outline(self, color_of=None):
        """不透明部分のいちばん外側の点を暗くする（はみ出さないふちどり）"""
        src = list(self.p)
        w, h = self.w, self.h
        for y in range(h):
            for x in range(w):
                v = src[y * w + x]
                if v is None:
                    continue
                edge = False
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    xx, yy = x + dx, y + dy
                    if not (0 <= xx < w and 0 <= yy < h) or src[yy * w + xx] is None:
                        edge = True
                        break
                if edge:
                    self.p[y * w + x] = (color_of or outline_of)(v)

    # ===== 合成 =====
    def blit(self, src, dx, dy, flip=False, alpha=None):
        for y in range(src.h):
            for x in range(src.w):
                v = src.p[y * src.w + (src.w - 1 - x if flip else x)]
                if v is not None:
                    if alpha is not None:
                        v = (v[0], v[1], v[2], int(v[3] * alpha))
                    self.px(dx + x, dy + y, v)

    def crop(self, x, y, w, h):
        c = Cv(w, h)
        for yy in range(h):
            for xx in range(w):
                c.p[yy * w + xx] = self.get(x + xx, y + yy)
        return c

    def scaled(self, k):
        c = Cv(self.w * k, self.h * k)
        for y in range(c.h):
            for x in range(c.w):
                c.p[y * c.w + x] = self.p[(y // k) * self.w + (x // k)]
        return c

    def tinted(self, fn):
        c = Cv(self.w, self.h)
        c.p = [fn(v) if v is not None else None for v in self.p]
        return c


def save_png(path, cv):
    raw = bytearray()
    for y in range(cv.h):
        raw.append(0)
        for x in range(cv.w):
            v = cv.p[y * cv.w + x]
            if v is None:
                raw += b"\0\0\0\0"
            else:
                raw += bytes((v[0], v[1], v[2], v[3] if len(v) > 3 else 255))

    def chunk(t, d):
        c = struct.pack(">I", len(d)) + t + d
        return c + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)

    png = b"\x89PNG\r\n\x1a\n"
    png += chunk(b"IHDR", struct.pack(">IIBBBBB", cv.w, cv.h, 8, 6, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(bytes(raw), 9))
    png += chunk(b"IEND", b"")
    with open(path, "wb") as f:
        f.write(png)


def load_png(path):
    """save_png で書いた形式（RGBA 8bit、フィルタなし）だけ読める"""
    data = open(path, "rb").read()
    pos = 8
    idat = b""
    w = h = 0
    while pos < len(data):
        n = struct.unpack(">I", data[pos:pos + 4])[0]
        t = data[pos + 4:pos + 8]
        d = data[pos + 8:pos + 8 + n]
        if t == b"IHDR":
            w, h = struct.unpack(">II", d[:8])
        elif t == b"IDAT":
            idat += d
        pos += 12 + n
    raw = zlib.decompress(idat)
    cv = Cv(w, h)
    stride = w * 4 + 1
    for y in range(h):
        row = raw[y * stride + 1:(y + 1) * stride]
        for x in range(w):
            r, g, b, a = row[x * 4:x * 4 + 4]
            cv.p[y * w + x] = (r, g, b, a) if a else None
    return cv
