---
name: 3ds-lovepotion
description: ニンテンドー3DS の自作ソフトを LÖVE Potion 3.0.2（Lua 5.1）で作る・直すときの手順。本体とゲームを1ファイルにつなぐ fused .3dsx のビルド（WSL）、偽 love を使った自動テストと自動プレイヤー、描画命令を記録して PNG にする PC プレビュー、素材のスクリプト生成、実機で判明した落とし穴（PNG 不可→t3x、フォント1つ、lefty 反転、使えない文字）をまとめる。ryouri3ds・hoikuen3ds が実例。
---

# 3DS 自作ソフト（LÖVE Potion 3.0.2 / Lua）

実例：`ryouri3ds/`（タッチ中心の料理ゲーム）、`hoikuen3ds/`（移動＋ミニゲーム、ドット絵）。新作は hoikuen3ds の `tools/`・`tests/`・`game/core/` を手本にコピーして始める（`vendor/` と `dist/` は git 管理外）。

## 構成の型

```
<作品>3ds/
  game/        main.lua conf.lua core/（画像・音・入力・フォント・セーブ・シーン） scenes/ … これが .love になる
  tools/       build.sh patch_smdh.py check_all.sh gen_art.py gen_sounds.py preview/（record.lua render.py shots.lua）
  tests/       run.lua fake_love.lua bot.lua check_text.py
  icon.png     48x48（ホームメニュー用）
  docs/        TEST_REPORT.md DEVICE_CHECKLIST.md images/
```

## ビルド（WSL）

```
wsl -d Ubuntu -u root -- bash /mnt/c/mycode/mochiusagi/<フォルダ>/tools/build.sh
```

`build.sh` がやること：LÖVE Potion 3.0.2 の公式リリースを取得して SHA-256 を確認（`vendor/lovepotion.3dsx`）→ `game/` を zip（`.love`）→ `smdhtool` でタイトル・アイコンの SMDH を作り `.3dsx` の SMDH だけ差し替え（`patch_smdh.py`）→ `.3dsx` の後ろに `.love` を連結して `dist/sd/3ds/<名前>/<名前>.3dsx` を出す → zip に `main.lua`・`conf.lua` があるか確認。SD にはこの1ファイルを置くだけ。

**絵・音・コードを直したら、毎回 `build.sh` で作り直してから SD にコピーする**。`dist/` は git 管理外なので、修正をコミット・マージしても `.3dsx` は古いまま残り、`git status` にも出ない。`gen_art.py` で PNG を作り直しただけでは実機に反映されない（実機は `build.sh` が作る t3x を読む）。2026-12-04、hoikuen3ds で「タイトルの太陽をにっこりにしたのに実機で変わらない」の原因（`title.png` は 12/03、`.3dsx` は 12/01 のままだった）。実機で直らないときは、まず `dist/sd/.../<名前>.3dsx` の更新日時が修正より新しいかを確かめる。

## テスト

```
MSYS_NO_PATHCONV=1 wsl -d Ubuntu -u root -- bash /mnt/c/mycode/mochiusagi/<フォルダ>/tools/check_all.sh [プレビュー出力先]
```

- `tests/run.lua`：Lua 5.1 と偽の `love`（`fake_love.lua`、画面・音なしで描画命令を記録）でゲームを動かす。
- `tests/bot.lua`：自動プレイヤー（上手な人・何もしない人・中断する人・まちがえる人など）が実際の入力で通しプレイ。進行・得点の重複・セーブの復旧・長時間プレイ（粒子数・画像数が増え続けない）・NaN が出ないことを確かめる。
- `tests/check_text.py`：画面の文字が JIS X 0208 内か、禁止文字（NG_CHARS）が無いか、漢字が対象学年までか。
- ビルド結果の検査（タイトルが入っているか、zip の中身）。

## 見た目の確認（PC プレビュー）

`check_all.sh` に出力先を渡すと `tools/preview/shots.lua` の場面ごとに描画命令を記録する（`record.lua`）。PNG にするのは Pillow 入りの Python（スクラッチパッドの venv）：

```
python tools/preview/render.py <出力先> C:/Windows/Fonts/BIZ-UDGothicB.ttc
```

画像の描画（"I" 命令）にも対応済み。描画を変えたら必ず見る。PC 版 LÖVE の実行は許可されない前提。

## 素材

画像（ドット絵）・効果音・BGM は Python の標準ライブラリだけで生成する（`gen_art.py`＋`pixel.py`＋`art_*.py` でアトラス 512x512・背景 512x256・`layouts.lua`・`icon.png`、`gen_sounds.py` で wav）。他作品の素材は流用しない。

## 実機で分かった落とし穴（必ず守る）

1. **3DS 版は PNG を読めない**。画像読み込みは T3XHandler だけ → `build.sh` で `tex3ds -f rgba8888 -z auto -o x.t3x x.png` に変換して zip に入れ、`love._console` のときは `.t3x` を読む（PC では `.png`）。2026-12-01、hoikuen3ds で「足跡の影しか見えない」の原因。t3x にして実機で表示されることを 2026-12-03 に確認済み。
2. **フォントは1つだけ**作り、拡大率で大きさを変える。大きさごとに `love.graphics.newFont` を呼ぶと1つ約3MB の linear メモリを使い、data abort（An exception occurred）になる（ryouri3ds の実機クラッシュ）。
3. **使えない文字**：JIS X 0208 外（`①②` など）、波ダッシュ「〜」(U+301C) は実機で化けた →「ー」を使う（置き換えで解消したことを 2026-12-03 に実機で確認）。絵文字も不可。
4. **スティックの上下**：3DS 版 LÖVE Potion は lefty が上で正（PC と逆）→ 入力処理で 3DS のときだけ反転（2026-12-03 実機で確認済み）。
5. 時間はすべて経過時間（dt）で計算し、30fps でも同じ速さで遊べるようにする。HOME で中断したら `love.focus` で自動一時停止。
6. セーブは保存フォルダ内に本体とバックアップ（`.dat` / `.bak`）を置き、壊れていたらバックアップから復旧、保存失敗でも止まらない。

実機確認の手段が無いので、未確認の項目は `docs/DEVICE_CHECKLIST.md` と README に書き、報告でも伝える。実機から報告が来たら、原因と対策をこのスキルの「落とし穴」に追記する。
