import android.util.ResourceTypes;
import java.io.*; import java.io.ByteArrayOutputStream;
import java.nio.*; import java.util.zip.*;

/** Prints the manifest tree with typed values and resource ids, for eyeballing a build. */
public class V {
    public static void main(String[] args) throws Exception {
        try (ZipFile z = new ZipFile(args[0])) {
            byte[] b;
            try (InputStream in = z.getInputStream(z.getEntry("AndroidManifest.xml"))) { b = in.readAllBytes(); }
            dump(new ResourceTypes(ByteBuffer.wrap(b)).parse(), 0);
        }
    }
    static String val(ResourceTypes.Attr a) {
        if (a.rawValue != null) return a.rawValue;
        if (a.stringValue != null) return a.stringValue;
        if (a.type == ResourceTypes.TYPE_REFERENCE) return "@0x" + Integer.toHexString(a.data);
        if (a.type == ResourceTypes.TYPE_INT_BOOLEAN) return a.data != 0 ? "true" : "false";
        if (a.type == ResourceTypes.TYPE_INT_DEC) return String.valueOf(a.data);
        return "0x" + Integer.toHexString(a.data) + "(t" + a.type + ")";
    }
    static void dump(ResourceTypes.Element e, int d) {
        StringBuilder sb = new StringBuilder("  ".repeat(d)).append('<').append(e.name);
        for (ResourceTypes.Attr a : e.attributes)
            sb.append(' ').append(a.name).append("=\"").append(val(a)).append("\" [0x").append(Integer.toHexString(a.resourceId)).append("]");
        System.out.println(sb);
        for (ResourceTypes.Element c : e.children) dump(c, d + 1);
    }
}
