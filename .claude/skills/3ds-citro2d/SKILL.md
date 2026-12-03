---
name: 3ds-citro2d
description: ニンテンドー3DS の自作ソフト（.3dsx、C + libctru + citro2d）を作る・直す・Web 版から移植するときの手順。WSL Ubuntu の devkitPro でのビルド、PC でのロジックテスト、実機なしで見た目を確かめる PC プレビュー（偽の 3ds.h/citro2d.h → PPM → PNG）、セーブデータ、文字・音の制約をまとめる。choco3ds・fishing3ds が実例。
---

# 3DS 自作ソフト（C + citro2d）

実例：`choco3ds/`（Web 版 `choco/` の移植）、`fishing3ds/`（新作）。新しく作るときはどちらかの `Makefile`・`source/draw.c`・`source/save.c`・`tests/`・`tools/preview/` を手本にコピーして始める。

## 構成の型

| ファイル | 役割 |
|---|---|
| `source/main.c` | 状態管理・更新・描画・入力（上画面 400x240 にゲーム、下画面 320x240 にスコアやタッチボタン） |
| `source/draw.c` | Canvas 2D 感覚の描画関数（citro2d の三角形で円・角丸などを描く） |
| `source/audio.c` | 矩形波・三角波の合成で BGM・効果音（ndsp。`/3ds/dspfirm.cdc` が無いと無音だが遊べるようにする） |
| `source/save.c` | SD の `sdmc:/3ds/<名前>/` に保存。版番号を付け、古い版から引き継ぐ。tmp に書いてから置き換える |
| `tests/` | ゲームロジック・セーブを PC の gcc で検証（`make -C tests`） |
| `tools/preview/` | 描画の PC プレビュー |
| `README.md` / `docs/TEST_REPORT.md` / `docs/DEVICE_CHECKLIST.md` | 遊び方・テスト結果・実機で確かめること |

## ビルド（必ず WSL）

```powershell
wsl -d Ubuntu -u root -- bash -c "source /etc/profile.d/devkit-env.sh && cd /mnt/c/mycode/mochiusagi/<フォルダ> && make"
```

- 作り直しは `make clean` してから。**警告ゼロ**を保つ。
- Windows 側の devkitPro（MSYS2）はスマートアプリコントロールに止められるので使わない。devkitPro のサーバーは curl/wget を 403 にすることがある（apt の署名鍵は導入済み）。

## テスト

```powershell
wsl -d Ubuntu -u root -- bash -c "cd /mnt/c/mycode/mochiusagi/<フォルダ> && make -C tests"
```

ロジック（得点・判定・セーブの並び・旧版からの引き継ぎ・壊れたデータ）を描画から切り離して関数にし、テストから呼ぶ。

## 見た目の確認（PC プレビュー）

この PC には 3DS 実機もエミュレータも無い。描画を変えたら必ずプレビューで目視する。

```powershell
wsl -d Ubuntu -u root -- bash -c "cd /mnt/c/mycode/mochiusagi/<フォルダ>/tools/preview && make && ./preview"
python tools/preview/compose.py tools/preview/out   # Pillow 入りの Python（スクラッチパッドの venv）で
```

- 偽の `3ds.h` / `citro2d.h` で `main.c` の描画処理をそのまま PC で動かし、場面ごとに PPM と文字一覧を出す → `compose.py` が PNG に合成。文字は PC フォントで代用するので実機と完全には一致しない。
- できた画像は `docs/images/` に入れて README に貼る。

## 守ること・はまりどころ

- 3DS 本体フォントに無い文字は化ける：**絵文字は使わない**（図形や ★☆ で描く）。JIS X 0208 の範囲の文字だけにし、`①②` や波ダッシュ「〜」は使わない（「ー」にする）。
- プレイ中に SD へ書き込まない（止まる）。保存はゲーム開始・終了・アプリ終了時に。
- Web 版から移植するときは、画面サイズの違いを論理座標で吸収し、落下速度などは体感が同じになるよう補正する。Web 版と変えた点は README に表で残す。
- 実機で未確認の点は README と報告にはっきり書く。

## 遊び方（README に書く内容）

CFW（Luma3DS など）＋Homebrew Launcher の3DSで、`<名前>.3dsx` を SD の `/3ds/` に置いて起動。
