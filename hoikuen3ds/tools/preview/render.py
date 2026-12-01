#!/usr/bin/env python3
"""record.lua が書き出した描画命令を PNG にする（Pillow が必要）。

使い方: python tools/preview/render.py <命令のフォルダ> [フォント.ttc]
2倍の大きさで描いてから縮小し、なめらかにする。
"""
import glob
import os
import sys

from PIL import Image, ImageDraw, ImageFont

SS = 2  # 拡大率
W, H = 400, 480
FONT = sys.argv[2] if len(sys.argv) > 2 else "C:/Windows/Fonts/BIZ-UDGothicB.ttc"
_fonts = {}
_images = {}
GAME = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "game")


def image(path):
    if path not in _images:
        _images[path] = Image.open(os.path.join(GAME, path)).convert("RGBA")
    return _images[path]


def font(size):
    key = max(6, int(round(size * SS * 0.95)))
    if key not in _fonts:
        _fonts[key] = ImageFont.truetype(FONT, key)
    return _fonts[key]


def col(r, g, b, a):
    c = lambda v: max(0, min(255, int(round(float(v) * 255))))
    return (c(r), c(g), c(b), c(a))


def clip_box(box, sc):
    x0, y0, x1, y1 = box
    x0, y0 = max(0, int(x0)), max(0, int(y0))
    x1, y1 = min(W * SS, int(x1) + 1), min(H * SS, int(y1) + 1)
    if sc is not None:
        sx, sy, sw, sh = sc
        x0, y0 = max(x0, sx * SS), max(y0, sy * SS)
        x1, y1 = min(x1, (sx + sw) * SS), min(y1, (sy + sh) * SS)
    if x1 <= x0 or y1 <= y0:
        return None
    return x0, y0, x1, y1


def render(path):
    img = Image.new("RGBA", (W * SS, H * SS), (255, 237, 199, 255))
    with open(path, encoding="utf-8") as f:
        lines = f.read().split("\n")
    for line in lines:
        if not line:
            continue
        p = line.split(" ")
        kind = p[0]
        rgba = col(*p[1:5])
        if rgba[3] == 0:
            continue
        sx, sy, sw, sh = (int(float(v)) for v in p[5:9])
        sc = None if sx < 0 else (sx, sy, sw, sh)
        if kind == "I":
            imgpath = p[9]
            qx, qy, qw, qh = (int(v) for v in p[10:14])
            a, b, c2, d, e, f = (float(v) for v in p[14:20])
            src = image(imgpath).crop((qx, qy, qx + qw, qy + qh))
            if rgba != (255, 255, 255, 255):
                r_, g_, b_, a_ = src.split()
                r_ = r_.point(lambda v: v * rgba[0] // 255)
                g_ = g_.point(lambda v: v * rgba[1] // 255)
                b_ = b_.point(lambda v: v * rgba[2] // 255)
                a_ = a_.point(lambda v: v * rgba[3] // 255)
                src = Image.merge("RGBA", (r_, g_, b_, a_))
            # 出力（SS 倍）での変換：dst = SS * (M * src)
            A = [a * SS, c2 * SS, e * SS, b * SS, d * SS, f * SS]
            corners = [(0, 0), (qw, 0), (0, qh), (qw, qh)]
            xs = [A[0] * u + A[1] * v + A[2] for u, v in corners]
            ys = [A[3] * u + A[4] * v + A[5] for u, v in corners]
            box = clip_box((min(xs), min(ys), max(xs), max(ys)), sc)
            if not box:
                continue
            det = A[0] * A[4] - A[1] * A[3]
            if abs(det) < 1e-9:
                continue
            ia, ib = A[4] / det, -A[1] / det
            ic, id_ = -A[3] / det, A[0] / det
            tx, ty = A[2] - box[0], A[5] - box[1]
            data = (ia, ib, -(ia * tx + ib * ty), ic, id_, -(ic * tx + id_ * ty))
            layer = src.transform((box[2] - box[0], box[3] - box[1]), Image.AFFINE, data, resample=Image.NEAREST)
            img.alpha_composite(layer, dest=(box[0], box[1]))
            continue
        if kind == "T":
            size = float(p[9])
            x, y = float(p[10]) * SS, float(p[11]) * SS
            text = line.split(" ", 12)[12] if len(p) > 12 else ""
            fnt = font(size)
            l, t, r, b = fnt.getbbox(text)
            box = clip_box((x + l - 2, y + t - 2, x + r + 2, y + b + 2), sc)
            if not box:
                continue
            layer = Image.new("RGBA", (box[2] - box[0], box[3] - box[1]), (0, 0, 0, 0))
            ImageDraw.Draw(layer).text((x - box[0], y - box[1]), text, font=fnt, fill=rgba)
        else:
            extra = float(p[9])
            nums = [float(v) * SS for v in p[10:]]
            pts = list(zip(nums[0::2], nums[1::2]))
            if len(pts) < 2:
                continue
            m = extra * SS + 2
            xs, ys = [q[0] for q in pts], [q[1] for q in pts]
            box = clip_box((min(xs) - m, min(ys) - m, max(xs) + m, max(ys) + m), sc)
            if not box:
                continue
            layer = Image.new("RGBA", (box[2] - box[0], box[3] - box[1]), (0, 0, 0, 0))
            d = ImageDraw.Draw(layer)
            local = [(q[0] - box[0], q[1] - box[1]) for q in pts]
            if kind == "F":
                if len(local) >= 3:
                    d.polygon(local, fill=rgba)
            else:
                wd = max(1, int(round(extra * SS)))
                d.line(local, fill=rgba, width=wd, joint="curve")
        img.alpha_composite(layer, dest=(box[0], box[1]))
    out = os.path.splitext(path)[0] + ".png"
    img.resize((W, H), Image.LANCZOS).convert("RGB").save(out)
    return out


def main():
    folder = sys.argv[1]
    for path in sorted(glob.glob(os.path.join(folder, "*.txt"))):
        print(render(path))


if __name__ == "__main__":
    main()
