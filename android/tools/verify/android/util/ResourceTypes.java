/*
 * Adapted for this build host from the Android Open Source Project's ResourceTypes.cpp
 * (frameworks/base/include/androidfw/ResourceTypes.h) - only the XML tree walker, so that the
 * manifest can be validated with the same rules the platform applies.
 */
package android.util;

import java.io.IOException;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;

public final class ResourceTypes {
    public static final int RES_STRING_POOL_TYPE = 0x0001;
    public static final int RES_XML_TYPE = 0x0003;
    public static final int RES_XML_FIRST_CHUNK_TYPE = 0x0100;
    public static final int RES_XML_START_NAMESPACE_TYPE = 0x0100;
    public static final int RES_XML_END_NAMESPACE_TYPE = 0x0101;
    public static final int RES_XML_START_ELEMENT_TYPE = 0x0102;
    public static final int RES_XML_END_ELEMENT_TYPE = 0x0103;
    public static final int RES_XML_CDATA_TYPE = 0x0104;
    public static final int RES_XML_RESOURCE_MAP_TYPE = 0x0180;

    public static final int TYPE_NULL = 0x00, TYPE_REFERENCE = 0x01, TYPE_ATTRIBUTE = 0x02,
            TYPE_STRING = 0x03, TYPE_FIRST_INT = 0x10, TYPE_INT_DEC = 0x10, TYPE_INT_HEX = 0x11,
            TYPE_INT_BOOLEAN = 0x12, TYPE_INT_COLOR_ARGB8 = 0x1c;

    public static final class NodeHeader {
        public String name;
        public String text;
    }

    public static final class Attr {
        public String namespace, name, rawValue, stringValue;
        public int resourceId;
        public int type, data;
        public String rawValueString;
    }

    public static final class Element {
        public String namespace, name;
        public final java.util.List<Attr> attributes = new java.util.ArrayList<>();
        public final java.util.List<Element> children = new java.util.ArrayList<>();
        public String text;
        @Override public String toString() { return "<" + name + " attrs=" + attributes.size() + ">"; }
    }

    public interface OnStartElement { void onStart(Element e, Element parent); }

    private final ByteBuffer mBuf;
    private int[] mOffsets;
    private int[] mResIds;
    private String[] mStrings;
    private int mStringPoolSize;

    public ResourceTypes(ByteBuffer buf) throws IOException {
        mBuf = buf.duplicate().order(ByteOrder.LITTLE_ENDIAN);
    }

    private static void check(boolean c, String m) throws IOException { if (!c) throw new IOException(m); }

    private int u16(int off) { return (mBuf.get(off) & 0xff) | ((mBuf.get(off + 1) & 0xff) << 8); }
    private long u32(int off) { return ((long) u16(off)) | (((long) u16(off + 2)) << 16); }

    /** Entry point used by the verifier: walks the compiled XML like Resources::parseXml. */
    public Element parse() throws IOException { return parseXml(); }

    public Element parseXml() throws IOException {
        int size = mBuf.capacity();
        check(size >= 8, "Bad XML block: header size " + 8 + " or total size " + size + " is larger than data size " + size);
        int type = u16(0), hsize = u16(2);
        long total = u32(4);
        check(type == RES_XML_TYPE, "Bad XML block type");
        check(hsize >= 8, "Bad XML block header size");
        check(total <= size, "Bad XML block: header size " + hsize + " or total size " + total + " is larger than data size " + size);
        int off = (int) Math.max(hsize, 8);
        // string pool
        type = u16(off); hsize = u16(2); total = u32(off + 4);
        check(type == RES_STRING_POOL_TYPE, "Bad string block");
        int count = (int) u32(off + 8);
        int flags = (int) u32(off + 16);
        int stringsStart = (int) u32(off + 20); // ResStringPool_header: stringsStart is at offset 20
        mStringPoolSize = (int) total;
        mOffsets = new int[count];
        mStrings = new String[count];
        for (int i = 0; i < count; i++) mOffsets[i] = (int) u32(off + 28 + i * 4);
        mResIds = new int[0];
        int body = off + (int) total;
        // optional resource map
        if (body + 8 <= size && u16(body) == RES_XML_RESOURCE_MAP_TYPE) {
            int n = (int) ((u32(body + 4) - u16(body + 2)) / 4);
            mResIds = new int[n];
            for (int i = 0; i < n; i++) mResIds[i] = (int) u32(body + 8 + i * 4);
            check(count >= n, "Resource map too long");
            body += (int) u32(body + 4);
        }
        mStringPoolBase = off;
        mStringsStart = stringsStart;
        // nodes
        Element root = null;
        java.util.ArrayDeque<Element> stack = new java.util.ArrayDeque<>();
        while (body + 8 <= size) {
            type = u16(body); hsize = u16(body + 2); total = u32(body + 4);
            check(total >= 8 && body + total <= size, "Bad XML chunk at " + body);
            check(hsize >= 16, "Bad XML start block: node header size 0x" + Integer.toHexString(hsize) + ", size 0x" + Integer.toHexString((int) total));
            if (type == RES_XML_START_ELEMENT_TYPE) {
                int ext = (int) Math.max(hsize, 16);
                check(total >= ext + 20, "Bad XML start block size");
                int nsIdx = (int) u32(body + 16), nameIdx = (int) u32(body + 20);
                int attrStart = u16(body + 24), attrSize = u16(body + 26), attrCount = u16(body + 28);
                check(attrSize >= 20, "Bad attribute size");
                check(total >= ext + 20 + (long) attrCount * attrSize, "Bad attribute count");
                Element e = new Element();
                e.namespace = string(nsIdx);
                e.name = string(nameIdx);
                Element parent = stack.peek();
                for (int i = 0; i < attrCount; i++) {
                    int a = body + ext + attrStart + i * attrSize;
                    int ans = (int) u32(a), anm = (int) u32(a + 4), raw = (int) u32(a + 8);
                    int dtype = mBuf.get(a + 15) & 0xff, data = (int) u32(a + 16);
                    Attr at = new Attr();
                    at.namespace = string(ans);
                    at.name = string(anm);
                    at.resourceId = anm >= 0 && anm < mResIds.length ? mResIds[anm] : 0;
                    at.rawValue = string(raw);
                    at.type = dtype; at.data = data;
                    at.stringValue = dtype == TYPE_STRING ? string(data) : null;
                    at.rawValueString = at.rawValue;
                    e.attributes.add(at);
                }
                if (parent != null) parent.children.add(e); else if (root == null) root = e;
                stack.push(e);
            } else if (type == RES_XML_END_ELEMENT_TYPE) {
                check(!stack.isEmpty(), "End element without start");
                stack.pop();
            }
            body += (int) total;
        }
        check(stack.isEmpty(), "Unclosed elements");
        check(root != null, "No root element");
        return root;
    }

    private int mStringsStart;

    private String string(int idx) {
        if (idx == -1) return null;
        if (idx < 0 || idx >= mOffsets.length) throw new IndexOutOfBoundsException("string #" + idx + " past end");
        int sp = mStringPoolBase;
        int q = sp + mStringsStart + mOffsets[idx];
        if (q >= sp + mStringPoolSize) throw new IndexOutOfBoundsException("string #" + idx + " past end");
        int flags = (int) u32(sp + 16);
        if ((flags & 0x100) != 0) {
            int len = mBuf.get(q) & 0xff;
            int r = q + 1;
            if ((len & 0x80) != 0) { len = ((len & 0x7f) << 8) | (mBuf.get(q + 1) & 0xff); r = q + 2; }
            if (r + len > sp + mStringPoolSize) throw new IndexOutOfBoundsException("string #" + idx + " extends past end");
            byte[] b = new byte[len];
            for (int i = 0; i < len; i++) b[i] = mBuf.get(r + i);
            return new String(b, StandardCharsets.UTF_8);
        }
        int len = u16(q);
        if (len > 0x7fff) { len = ((len & 0x7fff) << 16) | u16(q + 2); }
        int r = q + 2;
        char[] c = new char[len];
        for (int i = 0; i < len; i++) c[i] = mBuf.getChar(r + i * 2);
        return new String(c);
    }

    private int mStringPoolBase;
}
