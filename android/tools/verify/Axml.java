import android.util.ResourceTypes;
import java.io.*; import java.nio.*; import java.util.zip.*;

/** Parses every binary XML in the APK with the platform's own reader (same rules as AssetManager). */
public class Axml {
    public static void main(String[] args) throws Exception {
        boolean ok = true;
        try (ZipFile z = new ZipFile(args[0])) {
            java.util.Enumeration<? extends ZipEntry> en = z.entries();
            while (en.hasMoreElements()) {
                ZipEntry e = en.nextElement();
                String n = e.getName();
                if (!(n.endsWith(".xml") || n.equals("AndroidManifest.xml"))) continue;
                byte[] b;
                try (InputStream in = z.getInputStream(e)) { b = in.readAllBytes(); }
                try {
                    ResourceTypes.Element root = new ResourceTypes(ByteBuffer.wrap(b)).parse();
                    System.out.println("OK   " + n + " (" + root.name + ")");
                } catch (Exception ex) {
                    ok = false;
                    System.out.println("FAIL " + n + " -> " + ex);
                }
            }
        }
        System.exit(ok ? 0 : 1);
    }
}
