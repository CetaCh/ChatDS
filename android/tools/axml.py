"""Binary XML (AXML) writer producing the exact aapt2 chunk layout.

A document is described as a tree:
    El(name, attrs=[(name, ns, normalized_value)])
Values are (type, data) tuples with Android Res_value types (0x01 ref, 0x03 string, 0x10 int dec,
0x11 int hex, 0x12 bool, 0x1c color, 0x05 dimension ...). String values carry their pool index.
"""
import struct

ANDROID_NS = "http://schemas.android.com/apk/res/android"
RES_STRING_POOL_TYPE = 0x0001
RES_XML_TYPE = 0x0003
RES_XML_START_NAMESPACE_TYPE = 0x0100
RES_XML_END_NAMESPACE_TYPE = 0x0101
RES_XML_START_ELEMENT_TYPE = 0x0102
RES_XML_END_ELEMENT_TYPE = 0x0103
RES_XML_CDATA_TYPE = 0x0104
RES_XML_RESOURCE_MAP_TYPE = 0x0180
NO_INDEX = 0xFFFFFFFF


class El:
    def __init__(self, name, attrs=None):
        self.name = name
        self.attrs = list(attrs or [])


def _u16(n):
    return struct.pack("<H", n & 0xFFFF)


def _u32(n):
    return struct.pack("<I", n & 0xFFFFFFFF)


def _pad4(b):
    return b + b"\x00" * ((4 - len(b) % 4) % 4)


def string_pool(strings, utf8=True):
    offsets, data = [], b""
    for s in strings:
        offsets.append(len(data))
        if utf8:
            raw = s.encode("utf-8")
            if len(raw) < 0x80:
                head = bytes([len(raw)])
            else:
                head = bytes([(len(raw) >> 8) | 0x80, len(raw) & 0xFF])
            data += _pad4(head + raw + b"\x00")
        else:
            raw = s.encode("utf-16-le")
            n = len(s)
            head = struct.pack("<H", n) if n < 0x8000 else struct.pack("<HH", (n >> 16) | 0x8000, n & 0xFFFF)
            data += _pad4(head + raw + b"\x00\x00")
    header = 28
    str_start = header + 4 * len(strings) if strings else 0
    total = header + 4 * len(strings) + len(data)
    return (struct.pack("<HHIIIIII", RES_STRING_POOL_TYPE, header, total, len(strings), 0,
                        0x100 if utf8 else 0, str_start, 0)
            + b"".join(_u32(o) for o in offsets) + data)


class Writer:
    def __init__(self):
        self.strings = []
        self.index = {}
        self.resmap = []

    def intern(self, s, res_id=None):
        if s not in self.index:
            self.index[s] = len(self.strings)
            self.strings.append(s)
            self.resmap.append(res_id or 0)
        elif res_id:
            self.resmap[self.index[s]] = res_id
        return self.index[s]

    def build(self, root):
        ns = self.intern(ANDROID_NS)
        chunks = []
        chunks.append(struct.pack("<HHIIII", RES_XML_START_NAMESPACE_TYPE, 16, 24, 1, NO_INDEX, ns)
                      + _u32(self.intern("android")))
        chunks.extend(self._element(root))
        chunks.append(struct.pack("<HHIIII", RES_XML_END_NAMESPACE_TYPE, 16, 24, 1, NO_INDEX, ns)
                      + _u32(self.intern("android")))
        body = b"".join(chunks)
        pool = string_pool(self.strings, utf8=True)
        resmap = struct.pack("<HHI", RES_XML_RESOURCE_MAP_TYPE, 8, 8 + 4 * len(self.resmap))
        resmap += b"".join(_u32(r) for r in self.resmap)
        total = 8 + len(pool) + len(resmap) + len(body)
        return struct.pack("<HHI", RES_XML_TYPE, 8, total) + pool + resmap + body

    def _element(self, el):
        out = []
        attrs = []
        for aname, ans, (vtype, vdata) in el.attrs:
            if vtype == 0x03:
                vdata = self.intern(vdata)
            attrs.append((self.intern(aname), struct.pack("<I", ans), struct.pack("<HBBI", 8, 0, vtype, vdata)))
        name_idx = self.intern(el.name)
        start = struct.pack("<HHIIIIIHHHHHH", RES_XML_START_ELEMENT_TYPE, 16, 16, 1, NO_INDEX, name_idx,
                            20, 20, len(attrs), 0, 0, 0)
        out.append(start)
        for name_i, ns_b, value in attrs:
            out.append(struct.pack("<I", NO_INDEX) + _u32(name_i) + _u32(NO_INDEX) + value)
        for child in getattr(el, "children", []):
            out.extend(self._element(child))
        out.append(struct.pack("<HHIIIII", RES_XML_END_ELEMENT_TYPE, 16, 16, 1, NO_INDEX, name_idx))
        return out
