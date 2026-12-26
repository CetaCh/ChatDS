#!/usr/bin/env python3
"""Checks resources.arsc against the APK: every file resource must point at an entry in the zip.

The platform opens @drawable/@xml/@string values through AssetManager, so a host build path in
the table (or a value that got truncated) shows up on device as Resources$NotFoundException.
"""
import struct, sys, zipfile


def pool_strings(d, base):
    t, h, size, count, sc, flags, ss, sts = struct.unpack('<HHIIIIII', d[base:base+28])
    assert t == 1, 'not a string pool at %d' % base
    offs = [struct.unpack('<I', d[base+28+i*4: base+32+i*4])[0] for i in range(count)]
    def get(i):
        if i == 0xffffffff:
            return None
        q = base + ss + offs[i]
        if flags & 0x100:
            ln = d[q]; r = q + 1
            if ln & 0x80:
                ln = ((ln & 0x7f) << 8) | d[q+1]; r = q + 2
            return d[r:r+ln].decode('utf-8', 'replace')
        ln = struct.unpack('<H', d[q:q+2])[0]
        return d[q+2:q+2+ln*2].decode('utf-16-le', 'replace')
    return get, size


def main(apk):
    z = zipfile.ZipFile(apk)
    names = set(z.namelist())
    d = z.read('resources.arsc')
    get, pool_size = pool_strings(d, 12)
    pkg = 12 + pool_size
    if struct.unpack('<H', d[pkg:pkg+2])[0] != 0x0200:
        print('no package chunk at', pkg)
        return 1
    types_at = pkg + struct.unpack('<I', d[pkg+268:pkg+272])[0]
    keys_at = pkg + struct.unpack('<I', d[pkg+276:pkg+280])[0]
    type_names, _ = pool_strings(d, types_at)
    pos = keys_at + struct.unpack('<I', d[keys_at+4:keys_at+8])[0]
    end = pkg + struct.unpack('<I', d[pkg+4:pkg+8])[0]
    problems = 0
    while pos < end:
        t, hh, sz, tid, fl, r1, count, estart = struct.unpack('<HHIBBHII', d[pos:pos+20])
        if t == 0x0201:
            if tid < 1 or tid > 30:
                pos += sz
                continue
            tname = type_names(tid - 1)
            for i in range(count):
                off = struct.unpack('<I', d[pos+20+64+i*4: pos+20+64+i*4+4])[0]
                if off == 0xffffffff:
                    continue
                e = pos + estart + off
                esz, efl, key = struct.unpack('<HHI', d[e:e+8])
                if esz != 8:
                    continue
                vt = d[e+11]; val = struct.unpack('<I', d[e+12:e+16])[0]
                if vt == 0x03 and tname in ('drawable', 'xml'):
                    path = get(val)
                    if path not in names:
                        print('MISSING %s/%d -> %r' % (tname, i, path))
                        problems += 1
        pos += sz
    app = get(0) if get is not None else None
    print('RESULT', 'OK' if problems == 0 else 'FAIL (%d file resources)' % problems)
    return 0 if problems == 0 else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv[1]))
