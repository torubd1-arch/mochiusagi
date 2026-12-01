#!/usr/bin/env python3
"""ゲームの画像素材をすべて作る（外部ライブラリ不要）。

使い方: python tools/gen_art.py
出力:
  game/assets/img/atlas.png      … キャラクター・小物・アイコンをまとめた 512x512
  game/assets/img/bg_s1..s6.png  … ステージ背景（512x256 の左上 400x220）
  game/assets/img/title.png      … タイトルのイラスト（256x128 の左上 200x120）
  game/assets/atlas.lua          … アトラス内の位置
  game/stages/layouts.lua        … 歩ける範囲・家具・座席などの位置
  icon.png                       … ホームメニュー用 48x48
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pixel import Cv, H, save_png  # noqa: E402
import art_chars  # noqa: E402
import art_objects  # noqa: E402
import art_bg  # noqa: E402

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
GAME = os.path.join(ROOT, "game")


def pack(sprites, size=512):
    """棚づめ方式で詰める。すき間は 1 ドットあける"""
    items = sorted(sprites.items(), key=lambda kv: (-kv[1].h, -kv[1].w, kv[0]))
    atlas = Cv(size, size)
    pos = {}
    x = y = 0
    shelf = 0
    for name, sp in items:
        if x + sp.w + 1 > size:
            x = 0
            y += shelf + 1
            shelf = 0
        if y + sp.h > size:
            raise SystemExit("アトラスに入りきりません")
        atlas.blit(sp, x, y)
        pos[name] = (x, y, sp.w, sp.h)
        x += sp.w + 1
        shelf = max(shelf, sp.h)
    return atlas, pos, y + shelf


def lua_value(v, indent=""):
    if isinstance(v, dict):
        parts = []
        for k in sorted(v):
            parts.append("%s  %s = %s," % (indent, k, lua_value(v[k], indent + "  ")))
        return "{\n" + "\n".join(parts) + "\n" + indent + "}"
    if isinstance(v, (list, tuple)):
        return "{ " + ", ".join(lua_value(x, indent) for x in v) + " }"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return repr(v)
    return '"%s"' % v


def main():
    sprites = {}
    sprites.update(art_chars.all_sprites())
    sprites.update(art_objects.all_sprites())
    atlas, pos, used = pack(sprites)
    os.makedirs(os.path.join(GAME, "assets", "img"), exist_ok=True)
    save_png(os.path.join(GAME, "assets", "img", "atlas.png"), atlas)
    with open(os.path.join(GAME, "assets", "atlas.lua"), "w", encoding="utf-8", newline="\n") as f:
        f.write("-- tools/gen_art.py が作ったファイル（手で直さない）\n")
        f.write("return {\n  image = \"assets/img/atlas.png\", w = 512, h = 512,\n  q = {\n")
        for name in sorted(pos):
            x, y, w, h = pos[name]
            f.write("    %s = { %d, %d, %d, %d },\n" % (name, x, y, w, h))
        f.write("  },\n}\n")

    layouts = {}
    for sid, (bg, layout) in art_bg.all_stages().items():
        tex = Cv(512, 256)
        tex.blit(bg, 0, 0)
        save_png(os.path.join(GAME, "assets", "img", "bg_%s.png" % sid), tex)
        layouts[sid] = layout
    with open(os.path.join(GAME, "stages", "layouts.lua"), "w", encoding="utf-8", newline="\n") as f:
        f.write("-- tools/gen_art.py が作ったファイル（手で直さない）\n")
        f.write("-- 座標はマップ（上画面の HUD の下、400x220）の中の位置。\n")
        f.write("-- walk = 足もとが動ける範囲 {x1, y1, x2, y2}、obstacles = ぶつかる家具 {x, y, w, h}\n")
        f.write("-- fg = キャラクターより手前に描き直す背景の部分 {x, y, w, h, 奥行きの y}\n")
        f.write("return " + lua_value(layouts) + "\n")

    title = art_bg.title_art()
    tex = Cv(256, 128)
    tex.blit(title, 0, 0)
    save_png(os.path.join(GAME, "assets", "img", "title.png"), tex)

    # アイコン 48x48：先生と子ども2人
    icon = Cv(48, 48, H("#ffe8f0"))
    for y in range(48):
        for x in range(48):
            if y > 34:
                icon.px(x, y, H("#9ae07a"))
    icon.blit(sprites["k_momo_happy"], -6, 14)
    icon.blit(sprites["k_haru_happy"], 22, 14)
    icon.blit(sprites["t_front0"], 8, 8)
    icon.blit(sprites["fx_heart"], 34, 4)
    save_png(os.path.join(ROOT, "icon.png"), icon)
    print("sprites:", len(sprites), "atlas used height:", used)


if __name__ == "__main__":
    main()
