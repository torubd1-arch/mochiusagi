#!/usr/bin/env python3
"""路線図の地形（data/meta/terrain.json）を作り直す。海岸線・湖・主な川を、同じ1つのデータから取り出す。
もと: 国土数値情報「土地利用細分メッシュデータ（令和3年）」CC BY 4.0（約100mの升目に、海・川や湖・陸の区分がある）
  https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-L03-b-2021.html
準備: pip install numpy scipy scikit-image ／ 世界測地系の zip を1つのフォルダに「4けたの番号.zip」で置く
使い方: python3 scripts/make-terrain.py <zipのフォルダ> [確認用の画像.png]
路線が今の範囲の外へのびたら、下の ROWS・COLS を広げて、足りない番号の zip を足す。
"""
import json, pathlib, struct, sys, zipfile
from multiprocessing import Pool
import numpy as np
from scipy import ndimage as nd
from skimage.measure import approximate_polygon, find_contours
from skimage.morphology import disk, skeletonize

ROWS, COLS = range(46, 58), range(32, 38)  # 1次メッシュ。緯度=行/1.5、経度=列+100
N, WATER, SEA = 800, 1100, 1500
src = pathlib.Path(sys.argv[1])


def read(code):
    f = src / f"{code}.zip"
    if not f.exists():
        return np.full((N, N), SEA, np.int16)  # 海だけの所は、配られていない
    z = zipfile.ZipFile(f)
    d = z.read(next(n for n in z.namelist() if n.endswith(".dbf")))
    count, head, rec = struct.unpack("<IHH", d[4:12])
    a = np.frombuffer(d, np.uint8, count * rec, head).reshape(count, rec)
    mesh = a[:, 1:11].copy().view("S10").ravel().astype(int)
    kind = a[:, 11:15].copy().view("S4").ravel().astype(int)
    q = lambda k: mesh // 10**k % 10
    g = np.full((N, N), SEA, np.int16)
    g[q(5) * 100 + q(3) * 10 + q(1), q(4) * 100 + q(2) * 10 + q(0)] = kind
    return g


def lnglat(p, off=0.5):  # 行（南から）・列 → 経度・緯度
    return [[round(COLS[0] + 100 + (c + off) / N, 4), round((ROWS[0] + (r + off) / N) / 1.5, 4)] for r, c in p]


def rings(mask, tol):
    out = []
    for c in find_contours(np.pad(mask, 1).astype(float), 0.5):
        s = approximate_polygon(c - 1, tol)
        if len(s) > 3:
            out.append(lnglat(s))
    return out


def drop_small(mask, cells):
    lab, n = nd.label(mask, np.ones((3, 3)))
    size = np.bincount(lab.ravel())
    size[0] = 0
    return (size >= cells)[lab]


def trace(sk):  # 骨組みの点を、分かれ目から分かれ目までの線にする
    pts = set(map(tuple, np.argwhere(sk)))
    near = lambda p: [q for q in ((p[0] + a, p[1] + b) for a, b in ((0, 1), (1, 0), (0, -1), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1))) if q in pts]
    deg = {p: len(near(p)) for p in pts}
    used, out = set(), []
    for start in [p for p in pts if deg[p] != 2]:
        for q in near(start):
            if (start, q) in used:
                continue
            line = [start, q]
            used.update({(start, q), (q, start)})
            while deg[line[-1]] == 2:
                n = next((m for m in near(line[-1]) if m != line[-2]), None)
                if n is None or (line[-1], n) in used:
                    break
                used.update({(line[-1], n), (n, line[-1])})
                line.append(n)
            out.append((line, deg[line[0]] == 1 or deg[line[-1]] == 1))
    return out


if __name__ == "__main__":
    codes = [f"{r}{c}" for r in ROWS for c in COLS]
    with Pool(4) as p:
        parts = p.map(read, codes)
    G = np.vstack([np.hstack(parts[i:i + len(COLS)]) for i in range(0, len(parts), len(COLS))])
    land = drop_small(G != SEA, 30)
    land = ~drop_small(~land, 30)
    water = G == WATER
    lakes = drop_small(nd.binary_opening(water, disk(6)), 350)
    lakes = nd.binary_dilation(lakes, disk(4)) & water
    # 川: とぎれをつなぎ、短いものや、ため池の集まりを除く
    r = nd.binary_dilation(water & ~nd.binary_dilation(lakes, disk(1)), disk(1))
    r = drop_small(r, 500)
    sk = skeletonize(r)
    for _ in range(3):  # ひげのような短い枝を落とす
        for line, tip in trace(sk):
            if tip and len(line) < 22:
                for p in line[:-1] if len(line) > 2 else line:
                    sk[p] = False
        sk = skeletonize(sk)
    sk &= drop_small(sk, 130)
    half = nd.distance_transform_edt(water)
    rivers = []
    for line, _ in trace(sk):
        if len(line) < 3:
            continue
        a = np.array(line, float)
        w = float(np.mean([half[p] for p in line]))
        a[1:-1] = (a[:-2] + 2 * a[1:-1] + a[2:]) / 4
        rivers.append({"w": round(max(1, w * 2) / 10, 2), "p": lnglat(approximate_polygon(a, 0.7))})
    out = {
        "source": "「国土数値情報（土地利用細分メッシュデータ 令和3年）」（国土交通省）https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-L03-b-2021.html を加工（CC BY 4.0。海岸線・湖・主な川の線を取り出した。いまの地形で、戦国時代のものではない）",
        "bounds": [COLS[0] + 100, ROWS[0] / 1.5, COLS[-1] + 101, (ROWS[-1] + 1) / 1.5],
        "land": rings(land, 0.7), "lakes": rings(lakes, 0.7), "rivers": rivers,
    }
    out["bounds"] = [round(v, 4) for v in out["bounds"]]
    f = pathlib.Path(__file__).resolve().parent.parent / "data/meta/terrain.json"
    f.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n", "utf8")
    print({k: (len(out[k]), sum(len(x["p"] if k == "rivers" else x) for x in out[k])) for k in ("land", "lakes", "rivers")}, f.stat().st_size // 1024, "KB")
    if len(sys.argv) > 2:
        from PIL import Image, ImageDraw
        k, (w, s, e, n) = 500, out["bounds"]
        xy = lambda q: [((x - w) * k * .82, (n - y) * k) for x, y in q]
        im = Image.new("RGB", (int((e - w) * k * .82), int((n - s) * k)), "#b9d5d8")
        d = ImageDraw.Draw(im)
        for q in out["land"]: d.polygon(xy(q), fill="#f5efdd", outline="#7aa")
        for q in out["lakes"]: d.polygon(xy(q), fill="#8fc", outline="#7aa")
        for q in rivers: d.line(xy(q["p"]), fill="#26a", width=2 if q["w"] > .25 else 1)
        im.save(sys.argv[2])
