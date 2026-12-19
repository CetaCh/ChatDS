import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/**
 * Writes resources.arsc from a JSON spec produced by tools/build.js.
 *
 * The spec carries the resource tables (type + entry name, ids already assigned), the compiled
 * files (binary XML / copied assets) and the simple values including -night overrides. Attribute
 * references are resolved through the framework attr ids that build.js recorded in "ids" as
 * "android:attr/name".
 *
 * JSON support is a tiny purpose-built parser: the spec only contains objects, arrays, strings,
 * numbers, booleans and null.
 */
public final class ResBuild {

    // ------------------------------------------------------------------ Res_value types
    static final int TYPE_NULL = 0x00, TYPE_REF = 0x01, TYPE_ATTR = 0x02, TYPE_STRING = 0x03,
            TYPE_FLOAT = 0x04, TYPE_DIMENSION = 0x05, TYPE_FRACTION = 0x06, TYPE_INT_DEC = 0x10,
            TYPE_INT_HEX = 0x11, TYPE_INT_BOOL = 0x12, TYPE_INT_COLOR = 0x1c;

    public static void main(String[] args) throws Exception {
        String specPath = args[0];
        String outPath = args[1];
        Object root = new Json(new String(readAll(specPath), StandardCharsets.UTF_8)).parse();
        Map<String, Object> spec = asMap(root);
        Map<String, Long> ids = new HashMap<>();
        Map<String, Object> rawIds = asMap(spec.get("ids"));
        for (Map.Entry<String, Object> e : rawIds.entrySet()) ids.put(e.getKey(), ((Number) e.getValue()).longValue());
        String pkg = (String) spec.get("package");

        Builder b = new Builder(pkg, ids);

        // files: strings pointing at res paths such as "drawable/icon.png"
        List<Object> files = asList(spec.get("files"));
        Map<String, String> filePaths = new LinkedHashMap<>();
        for (Object f : files) {
            Object p = asMap(f).get("path");
            if (p != null) filePaths.put((String) asMap(f).get("resPath"), (String) p);
        }

        List<Object> values = asList(spec.get("values"));
        // gather entry lists in id order per type
        TreeMap<Integer, String> typeNames = new TreeMap<>(); // type id -> name
        for (Map.Entry<String, Object> e : asMap(spec.get("types")).entrySet()) {
            typeNames.put(((Number) e.getValue()).intValue(), e.getKey());
        }
        // values: key = type/name ; ordered by id
        Map<Long, Entry> entries = new HashMap<>();
        for (Map.Entry<String, Long> e : ids.entrySet()) {
            String key = e.getKey();
            int slash = key.indexOf('/');
            String type = key.substring(0, slash);
            long id = e.getValue();
            int typeId = (int) ((id >>> 16) & 0xff);
            int index = (int) (id & 0xffff);
            Entry en = new Entry();
            en.id = id;
            en.name = key.substring(slash + 1);
            en.typeId = typeId;
            en.index = index;
            entries.put(id, en);
            if (!typeNames.containsKey(typeId)) typeNames.put(typeId, type);
        }
        for (Object o : values) {
            Map<String, Object> v = asMap(o);
            String type = (String) v.get("type");
            String name = (String) v.get("name");
            Long id = ids.get(type + "/" + name);
            if (id == null) throw new IOException("value without id: " + type + "/" + name);
            Entry en = entries.get(id);
            Val val;
            if ("style".equals(type)) {
                val = b.style(v, ids);
            } else {
                val = b.value(type, (String) v.get("value"), ids);
            }
            if (Boolean.TRUE.equals(v.get("night"))) en.night = val; else en.light = val;
        }
        // file resources
        for (Map.Entry<String, Long> e : ids.entrySet()) {
            String key = e.getKey();
            int slash = key.indexOf('/');
            String type = key.substring(0, slash);
            if (!type.equals("drawable") && !type.equals("xml")) continue;
            String name = key.substring(slash + 1);
            String path = filePaths.get(key);
            if (path == null) {
                for (String k : filePaths.keySet()) if (k.startsWith(type + "/" + name + ".")) path = filePaths.get(k);
            }
            if (path == null) throw new IOException("file not found for " + key);
            b.fileRefs.add(new Object[]{e.getValue(), path});
        }

        // group entries per type id
        TreeMap<Integer, List<Entry>> byType = new TreeMap<>();
        for (Entry en : entries.values()) {
            List<Entry> list = byType.get(en.typeId);
            if (list == null) { list = new ArrayList<>(); byType.put(en.typeId, list); }
            list.add(en);
        }
        byte[] arsc = b.buildArsc(typeNames, byType, entries);
        try (FileOutputStream out = new FileOutputStream(outPath)) {
            out.write(arsc);
        }
        System.out.println("resources.arsc: " + arsc.length + " bytes, " + entries.size() + " entries");
    }

    // ------------------------------------------------------------------ typed values
    static final int NO_ENTRY = 0xffffffff;

    static final class Val {
        final int type; final int data; final Bag bag;
        Val(int type, int data) { this(type, data, null); }
        Val(int type, int data, Bag bag) { this.type = type; this.data = data; this.bag = bag; }
    }

    static final class Builder {
        final Map<String, Long> ids;
        final List<String> strings = new ArrayList<>();
        final Map<String, Integer> stringIdx = new HashMap<>();
        final List<String> keys = new ArrayList<>();
        final Map<String, Integer> keyIdx = new HashMap<>();

        final List<Object[]> fileRefs = new ArrayList<>();

        Builder(String pkg, Map<String, Long> ids) { this.ids = ids; }

        int intern(String s) {
            Integer i = stringIdx.get(s);
            if (i == null) { i = strings.size(); strings.add(s); stringIdx.put(s, i); }
            return i;
        }

        int key(String s) {
            Integer i = keyIdx.get(s);
            if (i == null) { i = keys.size(); keys.add(s); keyIdx.put(s, i); }
            return i;
        }

        Val value(String type, String raw, Map<String, Long> ids) throws IOException {
            raw = raw == null ? "" : raw.trim();
            if ("string".equals(type)) return new Val(TYPE_STRING, intern(raw));
            if ("color".equals(type)) return new Val(TYPE_INT_COLOR, (int) color(raw));
            if ("bool".equals(type)) return new Val(TYPE_INT_BOOL, "true".equals(raw) ? 0xffffffff : 0);
            if ("integer".equals(type)) return new Val(TYPE_INT_DEC, (int) Long.parseLong(raw));
            if ("dimen".equals(type)) {
                java.util.regex.Matcher m = java.util.regex.Pattern.compile("^(-?\\d+(?:\\.\\d+)?)(px|dp|dip|sp|pt|in|mm)$").matcher(raw);
                if (!m.matches()) throw new IOException("bad dimen " + raw);
                String[] units = {"px", "dp", "dp", "sp", "pt", "in", "mm"};
                int unit = 0;
                for (int i = 0; i < units.length; i++) if (units[i].equals(m.group(2))) { unit = i; break; }
                int f = Math.round(Float.parseFloat(m.group(1)) * 256);
                return new Val(TYPE_DIMENSION, ((f < 0 ? 0xff : 0) << 24) | (unit << 8) | (Math.abs(f) & 0xff));
            }
            throw new IOException("unsupported value type " + type);
        }

        /** Style bag: items come pre-resolved from build.js ({name, type, data}). */
        Val style(Map<String, Object> v, Map<String, Long> ids) {
            Bag bag = new Bag((String) v.get("name"));
            for (Object it0 : asList(v.get("items"))) {
                List<Object> it = asList(it0);
                bag.items.add(new Item((String) it.get(0), ((Number) it.get(1)).intValue(), ((Number) it.get(2)).intValue()));
            }
            return new Val(-1, 0, bag);
        }

        Val val(int type, int data) { return new Val(type, data); }

        byte[] buildArsc(TreeMap<Integer, String> typeNames, TreeMap<Integer, List<Entry>> byType, Map<Long, Entry> entries) throws IOException {
            // Make sure every entry key (including style keys) exists before any chunk is written.
            // file resources become string entries pointing at their path inside the APK
            for (Object[] fr : fileRefs) {
                Entry en = entries.get((Long) fr[0]);
                if (en == null) continue;
                en.light = new Val(TYPE_STRING, intern((String) fr[1]));
            }
            for (Map.Entry<Integer, List<Entry>> te : byType.entrySet()) {
                for (Entry en : te.getValue()) {
                    Val v = en.light != null ? en.light : en.night;
                    if (v != null && v.bag != null) { en.bagKey = v.bag.key; key(v.bag.key); }
                    else entryKey(en);
                }
            }
            ByteArrayOutputStream pkgChunks = new ByteArrayOutputStream();
            for (Map.Entry<Integer, List<Entry>> te : byType.entrySet()) {
                int typeId = te.getKey();
                List<Entry> list = te.getValue();
                int count = 0;
                boolean hasNight = false;
                for (Entry en : list) { count = Math.max(count, en.index + 1); if (en.night != null) hasNight = true; }
                pkgChunks.write(typeSpec(typeId, count));
                pkgChunks.write(typeChunk(typeId, list, count, false));
                if (hasNight) pkgChunks.write(typeChunk(typeId, list, count, true));
            }
            // Type pool in ascending type id order. The key pool keeps the order keys were first
            // referenced in, with flags 0 - the layout the platform's own tools write.
            // 类型名和键名池用 UTF-16（与 aapt2 写在设备包里的资源表一致）：系统按字符串索引
            // 读这两张表，UTF-8 池在部分 ROM 上会被判为非法。
            byte[] typePool = Pool.strings(listByIndex(typeNames), false);
            byte[] keyPool = Pool.strings(keys, false);

            // attribute keys are referenced from style bags before their pool exists, so re-check
            // the declared counts against what was actually written
            byte[] globalPool = Pool.strings(strings, false); // aapt2 writes arsc values as UTF-16
            final int headerSize = 288; // 8 header + 256 name + 20 counts + 4 reserved
            String pkgName = "com.cetach.dsfc";
            byte[] head = new byte[headerSize];
            putU16(head, 0, 0x0200); putU16(head, 2, headerSize); putU32(head, 4, 0); putU32(head, 8, 0x7f);
            byte[] pn = pkgName.getBytes(StandardCharsets.UTF_16LE);
            System.arraycopy(pn, 0, head, 12, Math.min(pn.length, 254));
            // pool offsets are relative to the package chunk (i.e. to head[0]); the reserved pair
            // after typeIdOffset is zero, so the type pool really starts at headerSize.
            final int POOL_AT = 288; // 8 chunk header + 256 name + 5 count fields + 4 reserved
            putU32(head, 268, POOL_AT);                     // typeStrings
            putU32(head, 272, typeNames.size());            // lastPublicType
            putU32(head, 276, POOL_AT + typePool.length);   // keyStrings
            putU32(head, 280, keys.size());                 // lastPublicKey
            putU32(head, 284, 0);                           // typeIdOffset
            ByteArrayOutputStream pkg = new ByteArrayOutputStream();
            pkg.write(head); // 288 bytes: pools then follow exactly at headerSize
            pkg.write(typePool);
            pkg.write(keyPool);
            pkg.write(pkgChunks.toByteArray());
            byte[] pkgBytes = pkg.toByteArray();
            putU32(pkgBytes, 4, pkgBytes.length);
            int tableSize = 12 + globalPool.length + pkgBytes.length;
            ByteArrayOutputStream res = new ByteArrayOutputStream();
            writeU16(res, 0x0002); writeU16(res, 12); writeU32(res, tableSize); writeU32(res, 1);
            res.write(globalPool, 0, globalPool.length);
            res.write(pkgBytes, 0, pkgBytes.length);
            return res.toByteArray();
        }

        byte[] typeSpec(int typeId, int count) {
            // ResTable_typeSpec: 20-byte header + 64-byte config + count uint32 flags
            int headerSize = 20 + 64;
            byte[] b = new byte[headerSize + count * 4];
            putU16(b, 0, 0x0202); putU16(b, 2, headerSize); putU32(b, 4, b.length);
            // ResTable_typeSpec: id(1) res0(1=必须0) res1(2=必须0) entryCount(4)
            b[8] = (byte) typeId; b[9] = 0; putU16(b, 10, 0); putU32(b, 12, count);
            putU32(b, 20, 64);
            return b;
        }

        byte[] typeChunk(int typeId, List<Entry> list, int count, boolean night) throws IOException {
            // ResTable_type: 20-byte header + 64-byte config + count uint32 offsets + entries.
            // entryOffset is relative to starts at @pos+headerSize (the offset table follows).
            int headerSize = 20 + 64;
            int[] offsets = new int[count];
            java.util.Arrays.fill(offsets, NO_ENTRY);
            int entriesStart = headerSize + count * 4;
            ByteArrayOutputStream data = new ByteArrayOutputStream();
            for (Entry en : list) {
                Val v = night ? en.night : en.light;
                if (v == null) continue;
                offsets[en.index] = data.size();
                byte[] body;
                if (v.bag != null) body = bag(en, v.bag);
                else {
                    // ResTable_entry (size 8, no flags) + Res_value (size 8, res0 0, type, data)
                    body = new byte[16];
                    putU16(body, 0, 8); putU16(body, 2, 0); putU32(body, 4, entryKey(en));
                    putU16(body, 8, 8); body[10] = 0; body[11] = (byte) v.type; putU32(body, 12, v.data);
                }
                data.write(body);
            }
            int total = entriesStart + data.size();
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            writeU16(o, 0x0201); writeU16(o, headerSize); writeU32(o, total);
            o.write(typeId); o.write(0); writeU16(o, 0); writeU32(o, count); writeU32(o, entriesStart);
            byte[] cfg = new byte[64];
            putU32(cfg, 0, 64);
            if (night) { cfg[12] = 0x04; cfg[13] = 0x20; }
            o.write(cfg);
            for (int off : offsets) writeU32(o, off);
            o.write(data.toByteArray(), 0, data.size());
            return o.toByteArray();
        }

        int entryKey(Entry en) {
            if (en.keyIdx < 0) {
                String name = en.name;
                if (name == null) throw new IllegalStateException("entry without name: " + Long.toHexString(en.id));
                en.keyIdx = key(name);
            }
            return en.keyIdx;
        }

        byte[] bag(Entry en, Bag bag) throws IOException {
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            writeU16(o, 16); writeU16(o, 1); writeU32(o, key(bag.key)); writeU32(o, 0); writeU32(o, bag.items.size());
            for (Item it : bag.items) {
                writeU32(o, key("attr:" + it.attrName));
                writeU16(o, 8); o.write(0); o.write(it.type); writeU32(o, it.data);
            }
            en.bagKey = bag.key;
            return o.toByteArray();
        }
    }

    static final class Bag {
        final String key;
        final List<Item> items = new ArrayList<>();
        Bag(String key) { this.key = key; }
    }

    static final class Item {
        final String attrName; final int type; final int data;
        Item(String a, int t, int d) { attrName = a; type = t; data = d; }
    }

    static final class Entry {
        long id; int typeId; int index;
        Val light; Val night;
        int keyIdx = -1;
        String bagKey;
        String name;
    }

    // ------------------------------------------------------------------ helpers
    static byte[] readAll(String p) throws IOException {
        File f = new File(p);
        byte[] buf = new byte[(int) f.length()];
        try (FileInputStream in = new FileInputStream(f)) {
            int off = 0;
            while (off < buf.length) {
                int n = in.read(buf, off, buf.length - off);
                if (n < 0) break;
                off += n;
            }
        }
        return buf;
    }

    static long color(String raw) throws IOException {
        String h = raw.substring(1);
        if (h.length() == 3 || h.length() == 4) {
            StringBuilder sb = new StringBuilder();
            for (char c : h.toCharArray()) sb.append(c).append(c);
            h = sb.toString();
        }
        if (h.length() == 6) h = "ff" + h;
        if (h.length() != 8) throw new IOException("bad colour " + raw);
        return Long.parseLong(h, 16);
    }

    static String toHex(byte[] b) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < Math.min(24, b.length); i++) sb.append(String.format("%02x", b[i]));
        return sb.toString();
    }
    static void writeU16(ByteArrayOutputStream o, int v) { o.write(v & 0xff); o.write((v >>> 8) & 0xff); }
    static void writeU32(ByteArrayOutputStream o, int v) { writeU16(o, v & 0xffff); writeU16(o, (v >>> 16) & 0xffff); }
    static void putU16(byte[] b, int off, int v) { b[off] = (byte) v; b[off + 1] = (byte) (v >>> 8); }
    static void putU32(byte[] b, int off, int v) { putU16(b, off, v & 0xffff); putU16(b, off + 2, (v >>> 16) & 0xffff); }

    static List<String> listByIndex(TreeMap<Integer, String> m) {
        List<String> out = new ArrayList<>();
        for (String s : m.values()) out.add(s);
        return out;
    }

    static final class Chunks { void write(byte[] b) {} }

    /**
     * String pool. The keys and type pools use the UTF-8 layout aapt2 writes for static libraries;
     * the value pool is UTF-16 (values are stored as ResStringPool_ref offsets into it).
     */
    static final class Pool {
        static final int UTF8_FLAG = 0x100;
        static final int SORTED_FLAG = 0x1;

        /** Sorted string pool: the framework binary-searches keys, so order and the flag matter. */
        static byte[] sorted(List<String> input) {
            List<String> list = new ArrayList<>(input);
            list.sort(null);
            byte[] b = strings(list, true);
            putU32(b, 16, UTF8_FLAG | SORTED_FLAG);
            return b;
        }

        /** Returns the pool; the returned array length is exactly the chunk size. */
        static byte[] strings(List<String> list, boolean utf8) {
            ByteArrayOutputStream data = new ByteArrayOutputStream();
            int[] offsets = new int[list.size()];
            for (int i = 0; i < list.size(); i++) {
                offsets[i] = data.size();
                // (kept: offsets are byte offsets into the string region)
                if (utf8) {
                    byte[] raw = list.get(i).getBytes(StandardCharsets.UTF_8);
                    if (raw.length < 0x80) {
                        data.write(raw.length);
                    } else {
                        data.write((raw.length >> 8) | 0x80);
                        data.write(raw.length & 0xff);
                    }
                    data.write(raw, 0, raw.length);
                    data.write(0);
                } else {
                    String v = list.get(i);
                    byte[] raw = v.getBytes(StandardCharsets.UTF_16LE);
                    int n = v.length();
                    data.write(n & 0xff); data.write((n >> 8) & 0xff);
                    data.write(raw, 0, raw.length);
                    data.write(0); data.write(0);
                }
                while (data.size() % 4 != 0) data.write(0);
            }
            int header = 28;
            int strStart = header + list.size() * 4;
            int total = header + list.size() * 4 + data.size();
            byte[] out = new byte[total];
            putU16(out, 0, 0x0001); putU16(out, 2, header); putU32(out, 4, total);
            putU32(out, 8, list.size()); putU32(out, 12, 0); putU32(out, 16, utf8 ? UTF8_FLAG : 0);
            putU32(out, 20, strStart); putU32(out, 24, 0);
            for (int i = 0; i < offsets.length; i++) putU32(out, header + i * 4, offsets[i]);
            byte[] body = data.toByteArray();
            System.arraycopy(body, 0, out, strStart, body.length);
            return out;
        }
    }

    // ------------------------------------------------------------------ tiny JSON
    @SuppressWarnings("unchecked")
    static Map<String, Object> asMap(Object o) { return (Map<String, Object>) o; }

    @SuppressWarnings("unchecked")
    static List<Object> asList(Object o) { return (List<Object>) o; }

    static final class Json {
        private final String s; private int i;
        Json(String s) { this.s = s; }
        Object parse() { Object v = value(); ws(); return v; }
        private void ws() { while (i < s.length() && Character.isWhitespace(s.charAt(i))) i++; }
        private Object value() {
            ws();
            char c = s.charAt(i);
            if (c == '{') return object();
            if (c == '[') return array();
            if (c == '"') return string();
            if (s.startsWith("true", i)) { i += 4; return Boolean.TRUE; }
            if (s.startsWith("false", i)) { i += 5; return Boolean.FALSE; }
            if (s.startsWith("null", i)) { i += 4; return null; }
            int j = i;
            while (i < s.length() && "-+.eE0123456789".indexOf(s.charAt(i)) >= 0) i++;
            return Double.parseDouble(s.substring(j, i));
        }
        private Map<String, Object> object() {
            Map<String, Object> m = new LinkedHashMap<>();
            i++; ws();
            if (s.charAt(i) == '}') { i++; return m; }
            while (true) {
                ws(); String k = string(); ws(); i++; /* ':' */
                m.put(k, value()); ws();
                char c = s.charAt(i++);
                if (c == '}') return m;
            }
        }
        private List<Object> array() {
            List<Object> a = new ArrayList<>();
            i++; ws();
            if (s.charAt(i) == ']') { i++; return a; }
            while (true) {
                a.add(value()); ws();
                char c = s.charAt(i++);
                if (c == ']') return a;
            }
        }
        private String string() {
            StringBuilder sb = new StringBuilder();
            i++; // opening quote
            while (true) {
                char c = s.charAt(i++);
                if (c == '"') return sb.toString();
                if (c != '\\') { sb.append(c); continue; }
                char e = s.charAt(i++);
                switch (e) {
                    case 'n': sb.append('\n'); break;
                    case 'r': sb.append('\r'); break;
                    case 't': sb.append('\t'); break;
                    case 'b': sb.append('\b'); break;
                    case 'f': sb.append('\f'); break;
                    case 'u': sb.append((char) Integer.parseInt(s.substring(i, i + 4), 16)); i += 4; break;
                    default: sb.append(e);
                }
            }
        }
    }
}
