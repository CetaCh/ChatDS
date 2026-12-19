#!/usr/bin/env python3
"""把 dex 合进 aapt2 产出的 APK，并按 zipalign 规则做 4 字节对齐。

用纯 Python 实现，因为本机只带 x86 的 zipalign 二进制，在 arm64 上跑不了。
对齐规则与 zipalign 一致：STORED 条目的数据起点必须是 4 的倍数
（resources.arsc 与图片必须 STORED，否则 Android 11+ 拒绝安装）。
"""
import io
import os
import shutil
import struct
import sys
import zipfile
import zlib


def build(base_apk: str, dex_path: str, out_path: str, assets_dir: str = None) -> None:
    zin = zipfile.ZipFile(base_apk)
    entries = [(i.filename, zin.read(i.filename), i.compress_type) for i in zin.infolist()]
    # classes.dex 必须排在资源之前（且不能压缩）
    if not any(n == 'classes.dex' for n, _, _ in entries):
        entries.append(('classes.dex', open(dex_path, 'rb').read(), zipfile.ZIP_STORED))
    # 合并 assets/（网页、图标等），按原路径 assets/xxx 入包
    if assets_dir:
        for dirpath, dirnames, filenames in os.walk(assets_dir):
            dirnames.sort()
            for f in sorted(filenames):
                full = os.path.join(dirpath, f)
                rel = os.path.relpath(full, assets_dir).replace(os.sep, '/')
                entries.append(('assets/' + rel, open(full, 'rb').read(), zipfile.ZIP_STORED if f.lower().endswith(('.png', '.webp', '.jpg')) else zipfile.ZIP_DEFLATED))

    order = {'AndroidManifest.xml': 0, 'classes.dex': 1, 'resources.arsc': 2}
    entries.sort(key=lambda e: (order.get(e[0], 5), e[0]))

    buf = io.BytesIO()
    central = []
    for name, data, ctype in entries:
        # 图片与 arsc 不压缩；其余 deflate
        if name == 'resources.arsc' or name.endswith(('.png', '.webp', '.jpg')):
            ctype = zipfile.ZIP_STORED
        name_b = name.encode('utf-8')
        crc = zlib.crc32(data) & 0xFFFFFFFF
        offset = buf.tell()

        if ctype == zipfile.ZIP_STORED:
            pad = (4 - ((offset + 30 + len(name_b)) % 4)) % 4
            if pad in (1, 2, 3):
                pad += 4  # 扩展字段至少 4 字节（4 字节头）
            extra = b''
            if pad:
                extra = struct.pack('<HH', 0xD935, pad - 4) + b'\x00' * (pad - 4)
            buf.write(struct.pack('<IHHHHHIIIHH', 0x04034B50, 20, 0x0800, ctype, 0, 0,
                                  crc, len(data), len(data), len(name_b), len(extra)))
            buf.write(name_b)
            buf.write(extra)
            buf.write(data)
            csz = usz = len(data)
        else:
            co = zlib.compressobj(9, zlib.DEFLATED, -15)
            comp = co.compress(data) + co.flush()
            buf.write(struct.pack('<IHHHHHIIIHH', 0x04034B50, 20, 0x0800, ctype, 0, 0,
                                  crc, len(comp), len(data), len(name_b), 0))
            buf.write(name_b)
            buf.write(comp)
            csz, usz = len(comp), len(data)

        central.append((name_b, crc, csz, usz, ctype, offset))

    cd_off = buf.tell()
    for name_b, crc, csz, usz, ctype, offset in central:
        buf.write(struct.pack('<IHHHHHHIIIHHHHHII', 0x02014B50, 20, 20, 0x0800, ctype,
                              0, 0, crc, csz, usz, len(name_b), 0, 0, 0, 0, 0, offset))
        buf.write(name_b)
    cd_size = buf.tell() - cd_off
    buf.write(struct.pack('<IHHHHIIH', 0x06054B50, 0, 0, len(central), len(central),
                          cd_size, cd_off, 0))

    with open(out_path, 'wb') as f:
        f.write(buf.getvalue())

    # 自检：能打开、条目可读、关键条目 4 字节对齐
    z = zipfile.ZipFile(out_path)
    assert z.testzip() is None, 'zip 损坏'
    raw = open(out_path, 'rb').read()
    i = raw.rfind(b'PK\x05\x06')
    n = struct.unpack_from('<H', raw, i + 10)[0]
    p = struct.unpack_from('<I', raw, i + 16)[0]
    for _ in range(n):
        f = struct.unpack_from('<IHHHHHHIIIHHHHHII', raw, p)
        # 字段: sig,verMade,verNeed,flags,method,mtime,mdate,crc,csize,usize,nlen,elen,clen,...
        method, nl, el, cl, lho = f[4], f[10], f[11], f[12], f[16]
        name = raw[p + 46:p + 46 + nl].decode()
        lnl, lel = struct.unpack_from('<HH', raw, lho + 26)
        off = lho + 30 + lnl + lel
        if name == 'resources.arsc':
            assert method == 0, 'resources.arsc 必须 STORED'
            assert off % 4 == 0, 'resources.arsc 未 4 字节对齐'
        p += 46 + nl + el + cl
    print('[align] ok ->', out_path, os.path.getsize(out_path), 'bytes')


if __name__ == '__main__':
    build(sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4] if len(sys.argv) > 4 else None)
