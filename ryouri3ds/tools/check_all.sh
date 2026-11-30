#!/usr/bin/env bash
# テスト一式をまとめて実行する（WSL の Ubuntu で実行）
#   wsl -d Ubuntu -u root -- bash /mnt/c/mycode/mochiusagi/ryouri3ds/tools/check_all.sh [プレビュー出力先]
set -euo pipefail
cd "$(dirname "$0")/.."

echo "== ロジック・通しプレイのテスト =="
lua5.1 tests/run.lua | tail -2

echo "== 文字のテスト =="
PYTHONIOENCODING=utf-8 python3 tests/check_text.py

if [ -f dist/sd/3ds/ryourimaster/ryourimaster.3dsx ]; then
  echo "== ビルド結果のテスト =="
  python3 - <<'EOF'
import struct
d = open('dist/sd/3ds/ryourimaster/ryourimaster.3dsx', 'rb').read()
assert d[:4] == b'3DSX'
so, ss, fo = struct.unpack_from('<III', d, 32)
title = d[so + 8:so + 8 + 0x80].decode('utf-16le').rstrip('\0')
print('タイトル:', title)
assert title == 'りょうりマスター'
EOF
fi

if [ -n "${1:-}" ]; then
  echo "== プレビュー用の描画命令を記録 =="
  rm -rf /tmp/rshots
  lua5.1 tools/preview/record.lua /tmp/rshots > /dev/null
  rm -rf "$1"
  cp -r /tmp/rshots "$1"
  echo "記録: $(ls "$1" | wc -l) 場面"
fi
