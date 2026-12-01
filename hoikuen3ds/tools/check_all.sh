#!/usr/bin/env bash
# テスト一式をまとめて実行する（WSL の Ubuntu で実行）
#   wsl -d Ubuntu -u root -- bash /mnt/c/mycode/mochiusagi/hoikuen3ds/tools/check_all.sh [プレビュー出力先]
set -euo pipefail
cd "$(dirname "$0")/.."

echo "== ロジック・通しプレイのテスト =="
lua5.1 tests/run.lua

echo "== 文字のテスト =="
PYTHONIOENCODING=utf-8 python3 tests/check_text.py

if [ -f dist/sd/3ds/hoikuen/hoikuen.3dsx ]; then
  echo "== ビルド結果のテスト =="
  python3 - <<'PY'
import struct, zipfile
p = 'dist/sd/3ds/hoikuen/hoikuen.3dsx'
d = open(p, 'rb').read()
assert d[:4] == b'3DSX'
so, ss, fo = struct.unpack_from('<III', d, 32)
title = d[so + 8:so + 8 + 0x80].decode('utf-16le').rstrip('\0')
print('タイトル:', title)
assert title == 'わくわく！ほいくえん'
z = zipfile.ZipFile(p)
names = set(z.namelist())
for need in ('main.lua', 'conf.lua', 'assets/img/atlas.png', 'assets/img/bg_s1.png', 'assets/bgm/stage.wav', 'stages/init.lua'):
    assert need in names, need
print('zip の中身:', len(names), 'ファイル')
PY
fi

if [ -n "${1:-}" ]; then
  echo "== プレビュー用の描画命令を記録 =="
  rm -rf /tmp/hshots
  lua5.1 tools/preview/record.lua /tmp/hshots > /dev/null
  rm -rf "$1"
  cp -r /tmp/hshots "$1"
  echo "記録: $(ls "$1" | wc -l) 場面"
fi
