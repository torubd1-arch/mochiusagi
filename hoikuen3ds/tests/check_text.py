#!/usr/bin/env python3
"""ゲーム内の文字列を検査する。

1. すべての文字が JIS X 0208（Shift_JIS）で表せるか
   … 3DS 本体のシステムフォントで文字化け（豆腐）しないための目安
2. 漢字が小学2年生までに習うものだけか

使い方: python tests/check_text.py   （hoikuen3ds フォルダで実行）
"""
import os
import re
import sys

GRADE1 = "一右雨円王音下火花貝学気九休玉金空月犬見五口校左三山子四糸字耳七車手十出女小上森人水正生青夕石赤千川先早草足村大男竹中虫町天田土二日入年白八百文木本名目立力林六"
GRADE2 = ("引羽雲園遠何科夏家歌画回会海絵外角楽活間丸岩顔汽記帰弓牛魚京強教近兄形計元言原戸古午後語工公広交光考行高黄合谷国黒今才細作算止市矢姉思紙寺自時室社弱首秋週春書少場色食心新親図数西声星晴切雪船線前組走多太体台地池知茶昼長鳥朝直通弟店点電刀冬当東答頭同道読内南肉馬売買麦半番父風分聞米歩母方北毎妹万明鳴毛門夜野友用曜来里理話")
ALLOWED = set(GRADE1 + GRADE2)
# Shift_JIS では表せても、3DS 本体のフォントで化ける文字（実機で確認）
NG_CHARS = {"〜": "波ダッシュ。「ー」を使う"}

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "game")
STR_RE = re.compile(r'"((?:[^"\\\n]|\\.)*)"')


def is_kanji(ch):
    return "一" <= ch <= "鿿" or ch == "々"


def main():
    problems = []
    count = 0
    for d, _, files in os.walk(ROOT):
        for f in files:
            if not f.endswith(".lua"):
                continue
            path = os.path.join(d, f)
            rel = os.path.relpath(path, ROOT)
            with open(path, encoding="utf-8") as fp:
                for no, line in enumerate(fp, 1):
                    code = line.split("--", 1)[0] if not line.lstrip().startswith("--") else ""
                    for m in STR_RE.finditer(code):
                        s = m.group(1)
                        if all(ord(c) < 128 for c in s):
                            continue
                        count += 1
                        try:
                            s.encode("shift_jis")
                        except UnicodeEncodeError as e:
                            problems.append(f"{rel}:{no} JIS X 0208 に無い文字 {s[e.start]!r}: {s}")
                        for ch in s:
                            if ch in NG_CHARS:
                                problems.append(f"{rel}:{no} 3DS で文字化けする文字 {ch!r}（{NG_CHARS[ch]}）: {s}")
                            if is_kanji(ch) and ch not in ALLOWED and rel != "conf.lua":
                                problems.append(f"{rel}:{no} 小2までに習わない漢字 {ch!r}: {s}")
    print(f"日本語の文字列 {count} 個を検査")
    for p in problems:
        print("NG  " + p)
    if problems:
        print(f"結果: NG {len(problems)} 件")
        sys.exit(1)
    print("結果: OK（すべて JIS X 0208 内・漢字は小2まで）")


if __name__ == "__main__":
    main()
