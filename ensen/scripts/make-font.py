#!/usr/bin/env python3
"""見出しとメニュー用の明朝体（assets/font/mincho.woff2）と、路線図用（mincho-map.woff2）を作り直す。
home.mjs・header.mjs・html.mjs の決まった言葉や、都道府県・鉄道会社の名前を変えたときに使う。
準備: pip install fonttools brotli ／ npm pack @fontsource/noto-serif-jp（Noto Serif JP、SIL OFL 1.1）
使い方: python3 scripts/make-font.py <noto-serif-jp-japanese-700-normal.woff2>
"""
import json, pathlib, sys
from fontTools import subset

root = pathlib.Path(__file__).resolve().parent.parent
text = "".join((root / "scripts/lib" / f).read_text("utf8") for f in ("home.mjs", "html.mjs", "header.mjs"))
text += (root / "data/meta/prefectures.json").read_text("utf8")
text += "".join(json.loads(p.read_text("utf8"))["company"] for p in (root / "data/railway_lines").glob("*.json"))
kana = {chr(c) for c in range(0x3041, 0x30FF)} | {"→"}
# 路線図のページだけで使う字：駅・城・史跡の名前、記事のキャッチコピー、旧国名
rows = [json.loads(p.read_text("utf8")) for d in ("stations", "castles", "historical_spots", "station_articles") for p in (root / "data" / d).glob("*.json")]
names = "路線図から探すどの駅ですか？" + "".join(str(r.get("name", "")) + str(r.get("catchcopy", "")) + str(r.get("old_province", "")) for r in rows)
names += "".join(json.loads(p.read_text("utf8"))["company"] + json.loads(p.read_text("utf8"))["name"] for p in (root / "data/railway_lines").glob("*.json"))


def make(name, text):
    chars = {c for c in text if ord(c) > 0x20} | kana
    opt = subset.Options(flavor="woff2", layout_features=["kern", "palt"])
    font = subset.load_font(sys.argv[1], opt)
    missing = "".join(sorted(chars - {chr(c) for c in font.getBestCmap()}))
    s = subset.Subsetter(opt)
    s.populate(unicodes=[ord(c) for c in chars])
    s.subset(font)
    out = root / "assets/font" / name
    subset.save_font(font, str(out), opt)
    print(f"{out.relative_to(root)} {out.stat().st_size // 1024}KB / 入っていない字: {missing or 'なし'}")


make("mincho.woff2", "".join(c for c in text if ord(c) > 0x3000))
make("mincho-map.woff2", names)
