#!/usr/bin/env python3
"""LÖVE Potion の .3dsx に入っている SMDH（タイトル・アイコン）を差し替える。

使い方: python3 patch_smdh.py <元の.3dsx> <新しい.smdh> <出力.3dsx>
.3dsx の拡張ヘッダにある SMDH の位置と大きさ（0x36C0）を確かめてから、同じ大きさで上書きする。
コードや RomFS には触れない。
"""
import struct
import sys

SMDH_SIZE = 0x36C0


def main():
    src, smdh_path, out = sys.argv[1:4]
    data = bytearray(open(src, "rb").read())
    if data[:4] != b"3DSX":
        sys.exit("3DSX ではありません")
    header_size = struct.unpack_from("<H", data, 4)[0]
    if header_size <= 32:
        sys.exit("拡張ヘッダ（SMDH）がありません")
    off, size, _romfs = struct.unpack_from("<III", data, 32)
    if size != SMDH_SIZE or data[off:off + 4] != b"SMDH":
        sys.exit("SMDH の位置が想定とちがいます")
    smdh = open(smdh_path, "rb").read()
    if len(smdh) != SMDH_SIZE or smdh[:4] != b"SMDH":
        sys.exit("新しい SMDH の形式がちがいます")
    data[off:off + SMDH_SIZE] = smdh
    open(out, "wb").write(data)
    print("patched", out)


if __name__ == "__main__":
    main()
