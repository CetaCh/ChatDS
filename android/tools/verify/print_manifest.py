#!/usr/bin/env python3
"""Executable check for the binary manifest: attribute ids, typed values and resource references.

Mirrors the fields the platform's PackageParser reads (minSdkVersion, versionCode, exported,
launchMode, ...) so a missing framework attribute id shows up here instead of on a device.
"""
import struct, sys, zipfile

ANDROID = 'http://schemas.android.com/apk/res/android'

def read_pool(m, base):
    t, h, size, count, style_count, flags, strings_start, styles_start = struct.unpack('<HHIIIIII', m[base:base+28])
    assert t == 1, 'bad pool'
    offs = [struct.unpack('<I', m[base+28+i*4: base+32+i*4])[0] for i in range(count)]
    def s(i):
        if i == 0xffffffff: return None
        q = base + strings_start + offs[i]
        if flags & 0x100:
            ln = m[q]; r = q + 1
            if ln & 0x80:
                ln = ((ln & 0x7f) << 8) | m[q+1]; r = q + 2
            return m[r:r+ln].decode('utf-8', 'replace')
        ln = struct.unpack('<H', m[q:q+2])[0]
        return m[q+2:q+2+ln*2].decode('utf-16-le', 'replace')
    return s, size

def parse(m):
    t, h, total = struct.unpack('<HHI', m[:8])
    assert t == 3, 'not a binary xml'
    s, pool_size = read_pool(m, 8)
    pos = 8 + pool_size
    resmap = []
    if struct.unpack('<H', m[pos:pos+2])[0] == 0x0180:
        sz = struct.unpack('<I', m[pos+4:pos+8])[0]
        resmap = [struct.unpack('<I', m[pos+8+i*4:pos+12+i*4])[0] for i in range((sz-8)//4)]
        pos += sz
    elems, stack = [], []
    while pos + 8 <= len(m):
        t, hs, sz = struct.unpack('<HHI', m[pos:pos+8])
        if sz < 8 or pos + sz > len(m): raise ValueError('bad chunk at %d' % pos)
        if t == 0x0102:
            ns, nm = struct.unpack('<II', m[pos+16:pos+24])
            a0, asz, ac = struct.unpack('<HHH', m[pos+24:pos+30])
            attrs = {}
            for i in range(ac):
                p = pos + 16 + a0 + i * asz
                ans, anm, raw, vsz, r0, dt, data = struct.unpack('<IIIHBBI', m[p:p+20])
                name = s(anm)
                res = resmap[anm] if anm < len(resmap) else 0
                val = s(data) if dt == 3 else data
                attrs[name] = {'ns': s(ans) if ans != 0xffffffff else None, 'res': res, 'type': dt,
                               'value': val, 'raw': s(raw)}
            elems.append({'name': s(nm), 'attrs': attrs, 'stack': len(stack)})
            stack.append(nm)
        elif t == 0x0103:
            stack.pop()
        pos += sz
    return elems

REQUIRED = {
    'manifest': {'package': None, 'versionCode': 0x0101021b, 'versionName': 0x0101021c},
    'uses-sdk': {'minSdkVersion': 0x0101020c, 'targetSdkVersion': 0x01010270},
    'application': {'icon': 0x01010002, 'label': 0x01010001, 'theme': 0x01010000, 'allowBackup': 0x01010280},
    'activity': {'name': 0x01010003, 'exported': 0x01010010, 'launchMode': 0x0101001d,
                 'configChanges': 0x0101001f, 'windowSoftInputMode': 0x0101022b},
    'service': {'name': 0x01010003, 'exported': 0x01010010, 'foregroundServiceType': 0x01010599},
    'receiver': {'name': 0x01010003, 'exported': 0x01010010},
}

def check_pool(data):
    """每个字符串偏移都必须能完整解出自己的长度，否则安卓 nativeGetString 会越界。"""
    t, h, size, cnt, sc, fl, ss, sts = struct.unpack_from('<HHIIIIII', data, 8)
    utf8 = bool(fl & 0x100)
    end = 8 + size
    offs = [struct.unpack_from('<I', data, 8 + h + i * 4)[0] for i in range(cnt)]
    problems = []
    for i, off in enumerate(offs):
        q = 8 + ss + off
        if off % 4:
            problems.append((i, 'unaligned offset'))
            continue
        if utf8:
            ln = data[q]
            r = q + 1
            if ln & 0x80:
                ln = ((ln & 0x7f) << 8) | data[q + 1]
                r = q + 2
            if r + ln + 1 > end:
                problems.append((i, 'runs past pool end'))
        else:
            ln = struct.unpack_from('<H', data, q)[0]
            if q + 2 + ln * 2 + 2 > end:
                problems.append((i, 'runs past pool end'))
    return problems


def check_element_names(data):
    """用和安卓相同的池游走方式解出每个元素的 getName，模拟 Validator 的读取。"""
    t, h, size, cnt, sc, fl, ss, sts = struct.unpack_from('<HHIIIIII', data, 8)
    utf8 = bool(fl & 0x100)
    offs = [struct.unpack_from('<I', data, 8 + h + i * 4)[0] for i in range(cnt)]
    def get(i):
        if i == 0xffffffff:
            return None
        q = 8 + ss + offs[i]
        if utf8:
            ln = data[q]
            r = q + 1
            if ln & 0x80:
                ln = ((ln & 0x7f) << 8) | data[q + 1]
                r = q + 2
            return data[r:r + ln].decode('utf-8')
        ln = struct.unpack_from('<H', data, q)[0]
        return data[q + 2:q + 2 + ln * 2].decode('utf-16-le')
    problems = []
    pos = 8 + size
    while pos + 8 <= len(data):
        ty, hs, sz = struct.unpack_from('<HHI', data, pos)
        if ty == 0x0102:
            name = struct.unpack_from('<I', data, pos + 20)[0]
            try:
                get(name)
            except Exception as e:
                problems.append((pos, repr(e)))
        pos += sz
    return problems


def main(apk):
    m = zipfile.ZipFile(apk).read('AndroidManifest.xml')
    elems = parse(m)
    problems = 0
    for posn, why in check_element_names(m):
        print('BAD  element at %d: %s' % (posn, why))
        problems += 1
    for idx, why in check_pool(m):
        print('BAD  string pool entry %d: %s' % (idx, why))
        problems += 1
    for e in elems:
        for name, want in REQUIRED.get(e['name'], {}).items():
            a = e['attrs'].get(name)
            if a is None:
                continue
            if want and a['res'] != want:
                print('BAD  <%s %s> id 0x%08x, expected 0x%08x' % (e['name'], name, a['res'], want))
                problems += 1
            if a['ns'] != ANDROID and want and name not in ('package',):
                print('WARN <%s %s> has no android namespace' % (e['name'], name))
        # versionCode / minSdkVersion / targetSdkVersion must be int; exported must be bool;
        # launchMode an enum (int), configChanges / windowSoftInputMode flag sets (hex)
        INT = (0x10, 0x11)
        for name, want in (('versionCode', INT), ('minSdkVersion', INT), ('targetSdkVersion', INT),
                           ('exported', (0x12,)), ('launchMode', INT),
                           ('configChanges', (0x11,)), ('windowSoftInputMode', (0x11,))):
            a = e['attrs'].get(name)
            if a is not None and a['type'] not in want:
                print('BAD  <%s %s> has type 0x%x, expected %s' % (e['name'], name, a['type'], want))
                problems += 1
        if 'exported' in e['attrs'] and e['attrs']['exported']['type'] != 0x12:
            print('BAD  <%s exported> is not a boolean (type 0x%x)' % (e['name'], e['attrs']['exported']['type']))
            problems += 1
    root = elems[0]
    print('root', root['name'], '| elements', len(elems),
          '| package', root['attrs']['package']['value'],
          '| minSdk', elems[[e['name'] for e in elems].index('uses-sdk')]['attrs']['minSdkVersion']['value'],
          '| versionCode', root['attrs']['versionCode']['value'])
    print('RESULT', 'OK' if problems == 0 else 'FAIL (%d)' % problems)
    return 0 if problems == 0 else 1

if __name__ == '__main__':
    sys.exit(main(sys.argv[1]))
