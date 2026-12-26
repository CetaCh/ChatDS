#!/usr/bin/env python3
"""模拟安卓加载图标时的校验：<vector> 的 width/height 解码后必须 > 0，
<adaptive-icon> 的每一层必须指向存在的 drawable。"""
import struct, sys, zipfile

DIM, UNIT_NAMES = 0x05, {0: 'px', 1: 'dp', 2: 'sp', 3: 'pt', 4: 'in', 5: 'mm'}


def pool_strings(d, base):
    t, h, size, cnt, sc, fl, ss, sts = struct.unpack('<HHIIIIII', d[base:base + 28])
    offs = [struct.unpack('<I', d[base + h + i * 4:base + h + i * 4 + 4])[0] for i in range(cnt)]
    out = []
    for i in range(cnt):
        q = base + ss + offs[i]
        if fl & 0x100:
            ln = d[q]; r = q + 1
            if ln & 0x80:
                ln = ((ln & 0x7f) << 8) | d[q + 1]; r = q + 2
            out.append(d[r:r + ln].decode('utf-8'))
        else:
            ln = struct.unpack('<H', d[q:q + 2])[0]
            out.append(d[q + 2:q + 2 + ln * 2].decode('utf-16-le'))
    return out


def elements(d):
    t, h, size, cnt, sc, fl, ss, sts = struct.unpack('<HHIIIIII', d[8:36])
    strs = pool_strings(d, 8)
    pos = 8 + size
    ty, hs, sz = struct.unpack('<HHI', d[pos:pos + 8])
    resmap = [struct.unpack('<I', d[pos + 8 + i * 4:pos + 12 + i * 4])[0] for i in range((sz - 8) // 4)]
    pos += sz
    out = []
    while pos + 8 <= len(d):
        ty, hs, s2 = struct.unpack('<HHI', d[pos:pos + 8])
        if ty == 0x0102:
            name = strs[struct.unpack('<I', d[pos + 20:pos + 24])[0]]
            a0, asz, ac = struct.unpack('<HHH', d[pos + 24:pos + 30])
            attrs = {}
            for i in range(ac):
                p = pos + 16 + a0 + i * asz
                anm = struct.unpack('<I', d[p + 4:p + 8])[0]
                dt = d[p + 15]
                data = struct.unpack('<I', d[p + 16:p + 20])[0]
                attrs[strs[anm]] = (dt, data)
            out.append((name, attrs))
        pos += s2
    return out


def main(apk):
    z = zipfile.ZipFile(apk)
    problems = 0
    for n in z.namelist():
        if not (n.endswith('.xml') and n.startswith('res/')):
            continue
        try:
            els = elements(z.read(n))
        except Exception as ex:
            print('BAD  %s unreadable: %s' % (n, ex)); problems += 1; continue
        if not els:
            continue
        root, attrs = els[0]
        if root == 'vector':
            for key in ('width', 'height'):
                if key not in attrs:
                    print('BAD  %s <vector> 缺 %s' % (n, key)); problems += 1; continue
                dt, data = attrs[key]
                val = ((data >> 8) & 0xffffff) / 256.0
                unit = UNIT_NAMES.get(data & 0xff, '?')
                if dt != DIM:
                    print('BAD  %s %s 类型 %#x 不是 dimension' % (n, key, dt)); problems += 1
                elif val <= 0:
                    print('BAD  %s %s=%s%s（必须是 >0，安卓会抛 height > 0）' % (n, key, val, unit)); problems += 1
            else:
                if problems == 0:
                    dt, data = attrs['width']; w = ((data >> 8) & 0xffffff) / 256.0
                    dt, data = attrs['height']; h = ((data >> 8) & 0xffffff) / 256.0
                    print('OK   %s (vector %gx%g dp)' % (n, w, h))
        elif root == 'adaptive-icon':
            layers = [e for e in els if e[0] in ('background', 'foreground', 'monochrome')]
            if not layers:
                print('BAD  %s adaptive-icon 没有 layer' % n); problems += 1
            for name, a in layers:
                ref = a.get('drawable')
                if not ref or ref[0] != 0x01:
                    print('BAD  %s <%s> 不是 drawable 引用' % (n, name)); problems += 1
            if layers and all(a.get('drawable') for _, a in layers):
                print('OK   %s (layers %s)' % (n, ', '.join(e[0] for e in layers)))
    print('RESULT', 'OK' if problems == 0 else 'FAIL (%d)' % problems)
    return 0 if problems == 0 else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv[1]))
