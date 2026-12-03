#!/usr/bin/env bash
# わくわく！ほいくえん の 3DS 用ファイルを作る（WSL の Ubuntu で実行）
#   wsl -d Ubuntu -u root -- bash /mnt/c/mycode/mochiusagi/hoikuen3ds/tools/build.sh
# 出力:
#   dist/hoikuen.love                      … ゲーム本体（zip）
#   dist/sd/3ds/hoikuen/hoikuen.3dsx  … SD カードにそのまま置くファイル
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/.." && pwd)"
VENDOR="$ROOT/vendor"
DIST="$ROOT/dist"

LP_VERSION="3.0.2"
LP_ZIP_URL="https://github.com/lovebrew/lovepotion/releases/download/3.0.2/Nintendo.3DS-8c7140b.zip"
LP_ZIP_SHA256="eb25e6f8d6e7a40bfee29a619f07faab4f7296a4bdbdaa8f14d7a8aa0912b132"
LP_3DSX_SHA256="2ea6697a73e379d7ff7bdfa45bd82b04416a904d73f73f7c1f62b72f743e335c"

source /etc/profile.d/devkit-env.sh 2>/dev/null || true
SMDHTOOL="${DEVKITPRO:-/opt/devkitpro}/tools/bin/smdhtool"

# 1. LÖVE Potion 本体（無ければ公式リリースから取得し、ハッシュを確認）
mkdir -p "$VENDOR"
if [ ! -f "$VENDOR/lovepotion.3dsx" ]; then
  echo "LÖVE Potion $LP_VERSION を取得します"
  TMP="$(mktemp -d)"
  curl -sSL -o "$TMP/lp.zip" "$LP_ZIP_URL"
  echo "$LP_ZIP_SHA256  $TMP/lp.zip" | sha256sum -c -
  unzip -q -o "$TMP/lp.zip" lovepotion.3dsx -d "$VENDOR"
  rm -rf "$TMP"
fi
echo "$LP_3DSX_SHA256  $VENDOR/lovepotion.3dsx" | sha256sum -c -

# 2. ゲームの zip（.love）
#   3DS の LÖVE Potion 3.0.2 は PNG を読めないので、画像は tex3ds で t3x に変換して入れる
#   （本家の nogame 画像と同じ -f rgba8888 -z auto）。3DS 用には PNG は入れない。
TEX3DS="${DEVKITPRO:-/opt/devkitpro}/tools/bin/tex3ds"
rm -rf "$DIST"
mkdir -p "$DIST/sd/3ds/hoikuen" "$DIST/stage"
cp -r "$ROOT/game/." "$DIST/stage/"
for png in "$DIST"/stage/assets/img/*.png; do
  "$TEX3DS" -f rgba8888 -z auto -o "${png%.png}.t3x" "$png"
  rm -f "$png"
done
(cd "$DIST/stage" && zip -q -9 -r -X "$DIST/hoikuen.love" . -x "*.DS_Store")
rm -rf "$DIST/stage"

# 3. タイトルとアイコン（SMDH）を差し替えた LÖVE Potion
"$SMDHTOOL" --create "わくわく！ほいくえん" "ドタバタせんせいの1にち" "hoikuen3ds" "$ROOT/icon.png" "$DIST/hoikuen.smdh"
python3 "$HERE/patch_smdh.py" "$VENDOR/lovepotion.3dsx" "$DIST/hoikuen.smdh" "$DIST/potion_patched.3dsx"

# 4. 本体の後ろにゲームの zip をつなげる（fused 形式）
cat "$DIST/potion_patched.3dsx" "$DIST/hoikuen.love" > "$DIST/sd/3ds/hoikuen/hoikuen.3dsx"
rm -f "$DIST/potion_patched.3dsx"

# 5. つなげた zip が読めるか確認
#   （前に本体がつながっているので unzip は「先頭に余分なバイト」と警告するが、それは想定どおり）
LIST="$( (unzip -l "$DIST/sd/3ds/hoikuen/hoikuen.3dsx" 2>/dev/null || true) )"
echo "$LIST" | grep -q " main.lua$" || { echo "main.lua が見つかりません"; exit 1; }
echo "$LIST" | grep -q " conf.lua$" || { echo "conf.lua が見つかりません"; exit 1; }
for img in atlas title bg_s1 bg_s2 bg_s3 bg_s4 bg_s5 bg_s6; do
  echo "$LIST" | grep -q " assets/img/$img.t3x$" || { echo "$img.t3x が見つかりません"; exit 1; }
done
if echo "$LIST" | grep -q "\.png$"; then echo "PNG が残っています（3DS では読めない）"; exit 1; fi
(unzip -tq "$DIST/sd/3ds/hoikuen/hoikuen.3dsx" 2>/dev/null || true) | tail -1
ls -l "$DIST/sd/3ds/hoikuen/hoikuen.3dsx" "$DIST/hoikuen.love"
echo "ビルド完了: dist/sd/3ds/hoikuen/hoikuen.3dsx"
