package com.cetach.dsfc;

import android.os.Handler;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * 大文件下载：直接写进应用私有目录，不经过 JS 字符串通道。
 * 导入对话的导出包可能有几百 MB，走 base64 传给 WebView 会直接爆内存。
 */
public final class FileDown {
    private FileDown() {}

    public static void run(final MainActivity act, final Handler main, final String id,
                           final String url, final String fileName) {
        HttpURLConnection conn = null;
        try {
            URL u = new URL(url);
            conn = (HttpURLConnection) u.openConnection();
            conn.setRequestMethod("GET");
            conn.setConnectTimeout(30000);
            conn.setReadTimeout(120000);
            conn.setInstanceFollowRedirects(true);
            conn.setRequestProperty("User-Agent", "ChatDS/Android");
            int status = conn.getResponseCode();
            if (status < 200 || status >= 300) {
                main.post(() -> act.downloadFail(id, "HTTP " + status));
                return;
            }
            final long total = conn.getContentLengthLong();
            File dir = new File(act.getCacheDir(), "imports");
            if (!dir.exists()) dir.mkdirs();
            // 文件名来自导出包的 Content-Disposition，不能允许 ../ 或绝对路径逃出缓存目录
            String safeName = fileName == null ? "import.zip" : fileName;
            safeName = safeName.replaceAll("[\\/\u0000-\u001f]", "_");
            safeName = safeName.replace("..", "_");
            if (safeName.trim().isEmpty()) safeName = "import.zip";
            File out = new File(dir, safeName);
            FileOutputStream fos = new FileOutputStream(out);
            InputStream in = conn.getInputStream();
            byte[] buf = new byte[65536];
            long got = 0;
            int lastPct = -1;
            long lastPush = 0;
            int n;
            while ((n = in.read(buf)) > 0) {
                fos.write(buf, 0, n);
                got += n;
                long now = System.currentTimeMillis();
                if (now - lastPush > 200) {
                    lastPush = now;
                    final int pct = total > 0 ? (int) (got * 100 / total) : -1;
                    if (pct != lastPct) {
                        lastPct = pct;
                        final long g = got, t = total;
                        main.post(() -> act.downloadProgress(id, g, t));
                    }
                }
            }
            fos.flush();
            fos.close();
            in.close();
            final String absPath = out.getAbsolutePath();
            final long size = out.length();
            main.post(() -> act.downloadDone(id, absPath, size));
        } catch (Exception e) {
            final String msg = e.getMessage() == null ? e.toString() : e.getMessage();
            main.post(() -> act.downloadFail(id, msg));
        } finally {
            if (conn != null) { try { conn.disconnect(); } catch (Exception ignored) { } }
        }
    }
}
