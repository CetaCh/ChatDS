package com.cetach.dsfc;

import android.os.Handler;
import android.util.Base64;

import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Iterator;
import java.util.zip.GZIPInputStream;

/** 原生 HTTP 转发：绕开 WebView 的跨域限制，流式响应也一次性读完再回传。 */
final class Net {

    private static final int CONNECT_TIMEOUT = 20000;
    private static final int READ_TIMEOUT = 300000;

    private Net() {}

    /** 当前在途请求（用于“开始新请求前先取消全部旧请求”） */
    private static final java.util.Set<HttpURLConnection> LIVE =
            java.util.Collections.synchronizedSet(new java.util.HashSet<HttpURLConnection>());

    /** 主动断开所有在途连接，避免界面停掉后后台还在耗额度 */
    static void cancelAll() {
        java.util.List<HttpURLConnection> copy;
        synchronized (LIVE) { copy = new java.util.ArrayList<HttpURLConnection>(LIVE); }
        for (HttpURLConnection c : copy) {
            try { c.disconnect(); } catch (Exception ignored) { }
        }
        LIVE.clear();
    }

    static void doRequest(final MainActivity act, final Handler main, final String id,
                          final String method, final String url, final String headersJson,
                          final String body, final boolean binary) {
        HttpURLConnection conn = null;
        try {
            URL u = new URL(url);
            String protocol = u.getProtocol();
            if (!"http".equalsIgnoreCase(protocol) && !"https".equalsIgnoreCase(protocol)) {
                fail(act, id, "只支持 http/https 地址");
                return;
            }
            conn = (HttpURLConnection) u.openConnection();
            LIVE.add(conn);
            conn.setConnectTimeout(CONNECT_TIMEOUT);
            conn.setReadTimeout(READ_TIMEOUT);
            conn.setInstanceFollowRedirects(true);
            conn.setRequestMethod(method == null || method.length() == 0 ? "GET" : method);
            conn.setRequestProperty("Accept-Encoding", "identity");

            if (headersJson != null && headersJson.length() > 2) {
                JSONObject h = new JSONObject(headersJson);
                Iterator<String> it = h.keys();
                while (it.hasNext()) {
                    String k = it.next();
                    // WebView 与 HttpURLConnection 都不允许改这几个头，跳过
                    if ("accept-encoding".equalsIgnoreCase(k) || "content-length".equalsIgnoreCase(k)
                            || "host".equalsIgnoreCase(k) || "connection".equalsIgnoreCase(k)) continue;
                    conn.setRequestProperty(k, h.optString(k));
                }
            }

            if (body != null && body.length() > 0 && !"GET".equalsIgnoreCase(method)) {
                conn.setDoOutput(true);
                byte[] payload = body.getBytes("UTF-8");
                conn.setFixedLengthStreamingMode(payload.length);
                OutputStream os = conn.getOutputStream();
                os.write(payload);
                os.flush();
                os.close();
            }

            int status = conn.getResponseCode();
            InputStream in;
            try {
                in = conn.getInputStream();
            } catch (Exception e) {
                in = conn.getErrorStream();
            }
            // 流式响应（SSE）：边读边把分块推给网页，实现真正的打字机输出
            String ct0 = conn.getContentType();
            // 不只看 Content-Type：请求体里带 "stream":true 时也按流式处理，
            // 避免某些网关把 text/event-stream 改写成 application/json 导致退化成一次性返回
            // 用正则判断 "stream":true（允许空格），避免被前面的其他 true 干扰
            boolean bodyWantsStream = body != null
                    && java.util.regex.Pattern.compile("\"stream\"\\s*:\\s*true").matcher(body).find();
            // 只有 SSE 才是流式：audio/wav 虽然也带 "stream" 字样，但需要完整数据
            boolean streaming = bodyWantsStream
                    || (ct0 != null && ct0.contains("text/event-stream"));
            if (streaming && in != null) {
                act.logDiag("stream start id=" + id + " ct=" + ct0 + " status=" + status);
                streamToJs(act, main, id, status, ct0, in);
                return;
            }
            act.logDiag("non-stream id=" + id + " ct=" + ct0 + " wants=" + bodyWantsStream);
            byte[] data = in == null ? new byte[0] : readAll(in);

            StringBuilder hj = new StringBuilder("{");
            String ct = conn.getContentType();
            if (ct != null) hj.append(jsKey("content-type")).append(':').append(jsVal(ct)).append(',');
            String ce = conn.getContentEncoding();
            if (ce != null && "gzip".equalsIgnoreCase(ce)) {
                data = gunzip(data);
            }
            hj.append(jsKey("x-dsfc-native")).append(":\"1\"}");
            final String hjson = hj.toString();
            final byte[] out = data;
            final int st = status;
            main.post(new Runnable() {
                @Override
                public void run() {
                    act.deliver(id, st, hjson, Base64.encodeToString(out, Base64.NO_WRAP), binary);
                }
            });
        } catch (final Exception e) {
            fail(act, id, e.getClass().getSimpleName() + ": " + e.getMessage());
        } finally {
            if (conn != null) {
                LIVE.remove(conn);
                conn.disconnect();
            }
        }
    }

    /** 把流式响应按块推给网页：__dsfcBridgeChunk(id, b64)；结束时再回调 __dsfcBridgeDone。 */
    private static void streamToJs(final MainActivity act, final Handler main, final String id,
                                   final int status, String contentType, InputStream in) throws Exception {
        StringBuilder hj = new StringBuilder("{");
        hj.append(jsKey("content-type")).append(':').append(jsVal(contentType)).append(',');
        hj.append(jsKey("x-dsfc-stream")).append(":\"1\"}");
        final String hjson = hj.toString();
        // 先告诉页面状态码和响应头，让 fetch 的 response 能立刻带上正确信息
        main.post(new Runnable() {
            @Override
            public void run() { act.deliverHead(id, status, hjson); }
        });
        byte[] buf = new byte[4096];
        int n;
        java.io.ByteArrayOutputStream all = new java.io.ByteArrayOutputStream();
        int pushCount = 0;
        try {
            while ((n = in.read(buf)) > 0) {
                all.write(buf, 0, n);
                final String chunk = Base64.encodeToString(buf, 0, n, Base64.NO_WRAP);
                // 分批推送：每 24ms 一批，避免所有数据在同一帧涌入，页面才有逐字效果
                final long sendAt = android.os.SystemClock.uptimeMillis() + (pushCount * 24L);
                pushCount++;
                main.postAtTime(new Runnable() {
                    @Override
                    public void run() { act.deliverChunk(id, chunk); }
                }, sendAt);
            }
        } catch (Exception readErr) {
            // 用户点了停止 / 连接被断开：正常收尾，不当作错误
        }
        try { in.close(); } catch (Exception ignored) { }
        // 把完整内容也回传（桥按行切块喂给页面解析）
        final String wholeB64 = Base64.encodeToString(all.toByteArray(), Base64.NO_WRAP);
        // 关键：等所有排队的分块都送达后再收尾，否则末尾会被截断
        main.postAtTime(new Runnable() {
            @Override
            public void run() { act.deliver(id, status, hjson, wholeB64, false); }
        }, android.os.SystemClock.uptimeMillis() + (pushCount * 24L) + 40L);
    }

    /** 查询账户余额：只认 /user/balance 返回的 is_available 与 balance_infos */
    static void balance(final MainActivity act, final Handler main, final String id,
                        final String endpoint, final String apiKey) {
        HttpURLConnection conn = null;
        try {
            String url = endpoint.replaceAll("/+$", "") + "/user/balance";
            conn = (HttpURLConnection) new URL(url).openConnection();
            LIVE.add(conn);
            conn.setConnectTimeout(CONNECT_TIMEOUT);
            conn.setReadTimeout(20000);
            conn.setRequestMethod("GET");
            conn.setRequestProperty("Accept", "application/json");
            if (apiKey != null && apiKey.length() > 0) conn.setRequestProperty("Authorization", "Bearer " + apiKey);
            int status = conn.getResponseCode();
            InputStream in;
            try { in = conn.getInputStream(); } catch (Exception e) { in = conn.getErrorStream(); }
            byte[] data = in == null ? new byte[0] : readAll(in);
            if (status != 200) {
                act.balanceDone(id, "");
                return;
            }
            final String json = new String(data, "UTF-8");
            main.post(new Runnable() {
                @Override
                public void run() { act.balanceDone(id, json); }
            });
        } catch (Exception e) {
            act.balanceDone(id, "");
        } finally {
            if (conn != null) { LIVE.remove(conn); conn.disconnect(); }
        }
    }

    private static void fail(final MainActivity act, final String id, final String msg) {
        act.deliverLater(new Runnable() {
            @Override
            public void run() {
                act.deliver(id, -1, "{}", Base64.encodeToString(("NETERR|" + msg).getBytes(), Base64.NO_WRAP), false);
            }
        });
    }

    private static byte[] readAll(InputStream raw) throws Exception {
        InputStream in = new BufferedInputStream(raw);
        ByteArrayOutputStream bos = new ByteArrayOutputStream(16384);
        byte[] buf = new byte[8192];
        int n;
        while ((n = in.read(buf)) > 0) bos.write(buf, 0, n);
        in.close();
        return bos.toByteArray();
    }

    private static byte[] gunzip(byte[] in) throws Exception {
        GZIPInputStream gz = new GZIPInputStream(new java.io.ByteArrayInputStream(in));
        return readAll(gz);
    }

    private static String jsKey(String k) {
        return "\"" + k + "\"";
    }

    private static String jsVal(String v) {
        return org.json.JSONObject.quote(v);
    }
}
