package com.cetach.dsfc;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.graphics.Color;
import android.net.Uri;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.IntentFilter;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.os.BatteryManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Base64;
import android.view.Gravity;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;

import org.json.JSONObject;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

/**
 * ChatDS 外壳：全屏 WebView 载入内置网页。
 *
 * 只为跨域访问 API 做一层转发：网页里的 fetch 由内置代理脚本改写，
 * 通过 DsfcBridge.http() 在原生层用 HttpURLConnection 发出请求，再把结果返回给网页。
 * 这样网页代码不需要知道外壳存在，浏览器里直接打开仍能正常工作。
 */
public class MainActivity extends Activity {

    private WebView web;
    private FrameLayout rootView;
    private LinearLayout errorView;
    final Handler main = new Handler(Looper.getMainLooper());
    private ValueCallback<Uri[]> fileCallback;
    private static final int REQ_FILE = 1001;
    private static final int REQ_MIC = 1002;
    private android.webkit.PermissionRequest pendingPermissionRequest;
    private static final String HOME = "file:///android_asset/www/index.html";
    /** 外壳专用：改写 fetch 走原生转发，网页版不会加载它 */
    private static final String BRIDGE_JS = "assets/www/android-bridge.js";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        applyWindowTheme();
        super.onCreate(savedInstanceState);
        registerBack();
        try {
            buildUi();
        } catch (Throwable t) {
            log("onCreate failed: " + android.util.Log.getStackTraceString(t));
            showLoadError(String.valueOf(t));
        }
        registerStatusBarReceiver();
        // 窗口 attach 之后才能拿到 InsetsController，这里再进一次全屏
        goFullscreen();
        getWindow().getDecorView().post(this::goFullscreen);
    }

    /** 供网络层写诊断日志 */
    void logDiag(String line) { log(line); }

    /** 启动异常写进 files/startup-error.log，方便排查 */
    private void log(String line) {
        try {
            java.io.File f = new java.io.File(getFilesDir(), "startup-error.log");
            java.io.FileWriter w = new java.io.FileWriter(f, true);
            w.write(new java.text.SimpleDateFormat("yyyy-MM-dd HH:mm:ss").format(new java.util.Date()) + " " + line + "\n");
            w.close();
        } catch (Throwable ignored) { }
    }

    /** 无标题栏 + 深浅色跟随系统：状态栏/导航栏配色和图标颜色都在这里定。 */
    private void applyWindowTheme() {
        boolean light = !isNightMode();
        try {
            if (light) setTheme(R.style.ChatDS_Light);
            else setTheme(R.style.ChatDS_Dark);
        } catch (Throwable ignored) { }
        // 首帧之前先铺上页面底色，消掉启动白屏。
        // setTheme 之后主题里的 windowBackground 会被这个覆盖。
        try {
            int splash = light ? 0xFFFFFFFF : 0xFF151517;
            getWindow().setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(splash));
        } catch (Throwable ignored) { }
        try {
            Window w = getWindow();
            w.requestFeature(android.view.Window.FEATURE_NO_TITLE);
        } catch (Throwable ignored) { }
        try {
            getWindow().setNavigationBarColor(light ? 0xFFFFFFFF : 0xFF151517);
        } catch (Throwable ignored) { }
    }

    /**
     * 全屏：让 WebView 铺满整个窗口，系统状态栏自然隐去。
     * 只做一件事（setDecorFitsSystemWindows(false) + hide(statusBars)），
     * 其余花活都不要；窗口重新拿到焦点时再调用一次，避免系统把它放回来。
     */
    /**
     * 状态栏 / 导航栏统一同步：图标深浅 + 底色 + 窗口/根容器背景。
     * 页面 WebView 铺满全屏（内容延伸到系统栏下方），状态栏区域露出页面自身背景；
     * 内容安全区由页面 CSS 变量 --safe-top/--safe-bottom 控制（不额外画色块）。
     */
    /** 状态栏调试日志：最近 120 行，同时输出 logcat（tag DSFC_STATUS），供设置 → 关于 → 调试日志查看 */
    private final java.util.ArrayDeque<String> statusLog = new java.util.ArrayDeque<>();
    private static final int STATUS_LOG_MAX = 120;

    void slog(String line) {
        try {
            String t = new java.text.SimpleDateFormat("HH:mm:ss.SSS", java.util.Locale.US)
                    .format(new java.util.Date());
            String entry = t + " " + line;
            synchronized (statusLog) {
                statusLog.addLast(entry);
                while (statusLog.size() > STATUS_LOG_MAX) statusLog.pollFirst();
            }
            android.util.Log.i("DSFC_STATUS", entry);
        } catch (Throwable ignored) { }
    }

    String statusLogDump() {
        synchronized (statusLog) {
            StringBuilder sb = new StringBuilder();
            for (String l : statusLog) sb.append(l).append('\n');
            return sb.toString();
        }
    }

    private int currentBarBg = 0xFFFFFFFF;
    private boolean decorFits = true;
    private boolean currentBarDark = false;

    private void applySystemBarTheme(boolean dark) {
        applySystemBarTheme(dark, dark ? 0xFF151517 : 0xFFFFFFFF);
    }

    private void applySystemBarTheme(boolean dark, int bg) {
        currentBarDark = dark;
        currentBarBg = bg;
        try {
            Window w = getWindow();
            slog("applySystemBarTheme dark=" + dark + " bg=#" + Integer.toHexString(bg)
                    + " sdk=" + Build.VERSION.SDK_INT + " decorFits=" + decorFits);
            // 状态栏透明：页面背景延伸到状态栏下方（内容靠 --safe-top 留白）
            w.setStatusBarColor(Color.TRANSPARENT);
            w.setNavigationBarColor(bg);
            try {
                slog("setStatusBarColor(TRANSPARENT) after set=0x"
                        + Integer.toHexString(w.getStatusBarColor()));
            } catch (Throwable ignored) { }
            if (Build.VERSION.SDK_INT >= 30) {
                WindowInsetsController c = w.getInsetsController();
                if (c != null) {
                    int mask = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                            | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                    c.setSystemBarsAppearance(dark ? 0 : mask, mask);
                }
            } else {
                View dv = w.getDecorView();
                int flags = dv.getSystemUiVisibility();
                if (dark) {
                    flags &= ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                    if (Build.VERSION.SDK_INT >= 26) flags &= ~View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                } else {
                    flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                    if (Build.VERSION.SDK_INT >= 26) flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                }
                dv.setSystemUiVisibility(flags);
            }
            // edge-to-edge 下 setStatusBarColor 可能被忽略：同时把窗口/根容器/状态栏带填成同色
            try {
                w.getDecorView().setBackgroundColor(bg);
                if (rootView != null) rootView.setBackgroundColor(bg);
                if (web != null) web.setBackgroundColor(bg);
            } catch (Throwable ignored) { }
        } catch (Throwable ignored) { }
    }

    private void goFullscreen() {
        try {
            Window w = getWindow();
            boolean light = !isNightMode();
            slog("goFullscreen light=" + light + " sdk=" + Build.VERSION.SDK_INT);
            if (Build.VERSION.SDK_INT >= 30) {
                // 状态栏透明，页面内容延伸到系统栏下方（安全区由页面 env(safe-area-inset-*) 处理）
                w.setDecorFitsSystemWindows(false);
                decorFits = false;
                slog("setDecorFitsSystemWindows(false)");
                WindowInsetsController c = w.getInsetsController();
                if (c != null) {
                    // 浅色模式用深色图标，深色模式用白色图标
                    int mask = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                            | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                    c.setSystemBarsAppearance(light ? mask : 0, mask);
                }
            } else {
                View dv = w.getDecorView();
                int flags = dv.getSystemUiVisibility();
                if (light) {
                    flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                    if (Build.VERSION.SDK_INT >= 26) flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                } else {
                    flags &= ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                    if (Build.VERSION.SDK_INT >= 26) flags &= ~View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                }
                dv.setSystemUiVisibility(flags);
            }
            // 状态栏透明（页面背景延伸其下），导航栏跟随页面底色
            int bg2 = light ? 0xFFFFFFFF : 0xFF151517;
            w.setStatusBarColor(Color.TRANSPARENT);
            w.setNavigationBarColor(bg2);
        } catch (Throwable ignored) { }
    }

    private void buildUi() {

        boolean dark = isNightMode();

        // 键盘弹出时窗口需要能 resize，ADJUST_RESIZE 配合 IME inset 一起用
        getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE
                | WindowManager.LayoutParams.SOFT_INPUT_STATE_UNSPECIFIED);

        // 隐藏系统状态栏后露出的那条区域显示的是窗口/WebView 底色；
        // 在 Window 真正可用之后再设，并且和网页背景同色，避免出现黑边。
        int pageBg = dark ? 0xFF151517 : 0xFFFFFFFF;
        try {
            getWindow().setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(pageBg));
            View decor = getWindow().getDecorView();
            decor.setBackgroundColor(pageBg);
        } catch (Throwable ignored) { }

        rootView = new FrameLayout(this);
        rootView.setBackgroundColor(dark ? 0xFF151517 : 0xFFFFFFFF);
        // 关键：让 contentView 自己忽略系统栏 inset（顶部不留状态栏高度），
        // 只把导航栏留出来。否则 hide(statusBars) 后 WebView 仍会被推下来，
        // 页面里的 position:fixed/top:0 也就跟着下移，把顶栏压住。
        rootView.setOnApplyWindowInsetsListener((v, insets) -> {
            // 状态栏透明 + 内容延伸到系统栏下方：把安全区高度通过 CSS 变量交给页面，
            // 页面用 env(safe-area-inset-*) 或 --safe-top 留白，不再在原生侧留实色条。
            int topInset, navBottom, imeBottom, leftInset, rightInset;
            if (Build.VERSION.SDK_INT >= 30) {
                topInset = insets.getInsets(WindowInsets.Type.statusBars()).top;
                navBottom = insets.getInsets(WindowInsets.Type.navigationBars()).bottom;
                imeBottom = insets.getInsets(WindowInsets.Type.ime()).bottom;
                leftInset = insets.getInsets(WindowInsets.Type.systemBars()).left;
                rightInset = insets.getInsets(WindowInsets.Type.systemBars()).right;
                // 某些 ROM 在 edge-to-edge 下 getInsets(statusBars) 返回 0：退回 ignoring-visibility 版本
                if (topInset == 0) {
                    topInset = insets.getInsetsIgnoringVisibility(WindowInsets.Type.statusBars()).top;
                }
            } else {
                topInset = insets.getSystemWindowInsetTop();
                navBottom = insets.getSystemWindowInsetBottom();
                imeBottom = 0;
                leftInset = insets.getSystemWindowInsetLeft();
                rightInset = insets.getSystemWindowInsetRight();
            }
            try {
                // 安全区只反映状态栏/导航栏。键盘高度单独传给页面（--ime-bottom），
                // 否则 --safe-bottom 会被撑到键盘高度，页面里所有 padding-bottom 一起被顶上去，
                // 和 WebView 的 ADJUST_RESIZE 叠加后整页错乱。
                float density = getResources().getDisplayMetrics().density;
                slog("insets top=" + topInset + " nav=" + navBottom + " ime=" + imeBottom
                        + " density=" + density);
                insetsTop = topInset / density;
                insetsBottom = navBottom / density;
                insetsLeft = leftInset / density;
                insetsRight = rightInset / density;
                insetsIme = imeBottom / density;
                insetsKnown = true;
                pushInsets();
            } catch (Throwable ignored) { }
            return insets;
        });

        web = new WebView(this);
        web.setBackgroundColor(dark ? 0xFF151517 : 0xFFFFFFFF);
        // backdrop-filter（毛玻璃）需要 WebView 走硬件合成层，否则整页是软件绘制的，模糊不生效
        try { web.setLayerType(View.LAYER_TYPE_HARDWARE, null); } catch (Throwable ignored) { }
        web.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        rootView.addView(web);
        // 让 DecorView 不再为系统栏预留空间：内容从屏幕最顶端开始
        try {
            android.view.View decorView = getWindow().getDecorView();
            decorView.setFitsSystemWindows(false);
        } catch (Throwable ignored) { }
        setContentView(rootView);

        configureWebView();
        // 诊断：把 WebView 在屏幕上的实际位置和 webview 视口高度写进日志
        web.postDelayed(() -> {
            try {
                int[] loc = new int[2];
                web.getLocationOnScreen(loc);
                int statusTop = 0;
                android.graphics.Rect r = new android.graphics.Rect();
                getWindow().getDecorView().getWindowVisibleDisplayFrame(r);
                log("geom web.y=" + loc[1] + " web.h=" + web.getHeight()
                        + " root.padTop=" + rootView.getPaddingTop()
                        + " root.padBottom=" + rootView.getPaddingBottom()
                        + " visibleFrame.top=" + r.top
                        + " decor.h=" + getWindow().getDecorView().getHeight());
            } catch (Throwable t) { log("geom fail " + t); }
        }, 2500);
        web.loadUrl(HOME);
        handleSharedText(getIntent());
        Notify.createChannel(this);
        Notify.requestPermissions(this);
    }

    private boolean isNightMode() {
        int mode = getResources().getConfiguration().uiMode & android.content.res.Configuration.UI_MODE_NIGHT_MASK;
        return mode == android.content.res.Configuration.UI_MODE_NIGHT_YES;
    }

    /** 按扩展名给本地资源定 MIME，模块脚本必须是 application/javascript */
    private static String mimeOf(String path) {
        String p = path.toLowerCase();
        if (p.endsWith(".js") || p.endsWith(".mjs")) return "application/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".html") || p.endsWith(".htm")) return "text/html";
        if (p.endsWith(".json")) return "application/json";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".jpg") || p.endsWith(".jpeg")) return "image/jpeg";
        if (p.endsWith(".webp")) return "image/webp";
        if (p.endsWith(".gif")) return "image/gif";
        if (p.endsWith(".woff2")) return "font/woff2";
        if (p.endsWith(".woff")) return "font/woff";
        if (p.endsWith(".ttf")) return "font/ttf";
        if (p.endsWith(".mp3")) return "audio/mpeg";
        if (p.endsWith(".wav")) return "audio/wav";
        if (p.endsWith(".map")) return "application/json";
        return "application/octet-stream";
    }

    @SuppressWarnings("SetJavaScriptEnabled")
    private void configureWebView() {
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        // IndexedDB（对话与附件都存这里）依赖这个开关；
        // 不开的话部分 WebView 版本不持久化，覆盖安装后就空了
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        // 本地页面要能加载同目录的 js/css/字体（file:// 同源访问）
        try {
            s.setAllowFileAccessFromFileURLs(true);
            s.setAllowUniversalAccessFromFileURLs(true);
        } catch (Throwable ignored) { }
        s.setAllowContentAccess(true);
        s.setJavaScriptCanOpenWindowsAutomatically(true);
        s.setSupportMultipleWindows(false);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setTextZoom(100);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        s.setUserAgentString(s.getUserAgentString() + " DSFCApp/1.0");
        // 关掉 WebView 的边缘拉伸回弹（橡皮筋）
        try {
            web.setOverScrollMode(View.OVER_SCROLL_NEVER);
            web.setVerticalScrollBarEnabled(false);
            web.setHorizontalScrollBarEnabled(false);
            web.setNestedScrollingEnabled(false);
        } catch (Throwable ignored) { }

        if (Build.VERSION.SDK_INT >= 19) {
            WebView.setWebContentsDebuggingEnabled(isDebugBuild());
        }
        web.addJavascriptInterface(new Bridge(), "DSFC_NATIVE");

        
        web.setFocusableInTouchMode(true);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return handleUrl(request.getUrl().toString());
            }

            @Override
            @SuppressWarnings("deprecation")
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return handleUrl(url);
            }

            /**
             * file:// 下 WebView 对 type="module" 与 fetch 有 CORS 限制，
             * 这里自己读取 assets 并带上正确的 MIME，等同于本地静态服务器。
             */
            @Override
            public android.webkit.WebResourceResponse shouldInterceptRequest(
                    WebView view, android.webkit.WebResourceRequest request) {
                try {
                    String url = request.getUrl().toString();
                    String prefix = "file:///android_asset/www/";
                    if (url.startsWith(prefix)) {
                        String rel = url.substring(prefix.length());
                        int q = rel.indexOf('?');
                        if (q >= 0) rel = rel.substring(0, q);
                        int h = rel.indexOf('#');
                        if (h >= 0) rel = rel.substring(0, h);
                        if (!rel.contains("..")) {
                            java.io.InputStream in = getAssets().open("www/" + rel);
                            String mime = mimeOf(rel);
                            android.webkit.WebResourceResponse resp =
                                    new android.webkit.WebResourceResponse(mime, "UTF-8", in);
                            try {
                                java.util.Map<String, String> headers = new java.util.HashMap<>();
                                headers.put("Access-Control-Allow-Origin", "*");
                                headers.put("Cache-Control", "no-cache");
                                resp.setResponseHeaders(headers);
                                resp.setStatusCodeAndReasonPhrase(200, "OK");
                            } catch (Throwable ignored) { }
                            return resp;
                        }
                    }
                } catch (Throwable ignored) { }
                return null;
            }

            @Override
            public void onPageCommitVisible(WebView view, String url) {
                // 页面已可见：确保根节点底色和窗口一致，避免首帧闪白
                try {
                    view.setBackgroundColor(isNightMode() ? 0xFF151517 : 0xFFFFFFFF);
                } catch (Throwable ignored) { }
                injectBridge(view);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                // 页面首帧完成后，按页面实际主题刷新系统栏，避免浅色下状态栏仍是深色
                view.evaluateJavascript(
                        "(function(){try{var d=document.body&&document.body.hasAttribute('data-ds-dark-theme');" +
                        "return d?'1':'0';}catch(e){return '0';}})()",
                        value -> {
                            boolean dark = value != null && value.contains("1");
                            applySystemBarTheme(dark);
                        });
                injectBridge(view);
                pushInsets();
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            // 麦克风授权：WebView 的 getUserMedia 需要原生同意，否则语音输入永远失败
            @Override
            public void onPermissionRequest(final android.webkit.PermissionRequest request) {
                runOnUiThread(() -> {
                    try {
                        boolean needAudio = false;
                        for (String r : request.getResources()) {
                            if (android.webkit.PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r)) needAudio = true;
                        }
                        if (!needAudio) { request.deny(); return; }
                        if (checkSelfPermission(android.Manifest.permission.RECORD_AUDIO)
                                == android.content.pm.PackageManager.PERMISSION_GRANTED) {
                            request.grant(new String[]{android.webkit.PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                        } else {
                            pendingPermissionRequest = request;
                            requestPermissions(new String[]{android.Manifest.permission.RECORD_AUDIO}, REQ_MIC);
                        }
                    } catch (Throwable t) {
                        try { request.deny(); } catch (Throwable ignored) { }
                    }
                });
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                             FileChooserParams params) {
                fileCallback = callback;
                try {
                    Intent i = params.createIntent();
                    i.addCategory(Intent.CATEGORY_OPENABLE);
                    startActivityForResult(i, REQ_FILE);
                    return true;
                } catch (ActivityNotFoundException e) {
                    fileCallback = null;
                    return false;
                }
            }

            @Override
            public boolean onConsoleMessage(android.webkit.ConsoleMessage msg) {
                if (msg != null && msg.messageLevel() == android.webkit.ConsoleMessage.MessageLevel.ERROR) {
                    android.util.Log.e("DSFC-WEB", msg.message() + " @" + msg.lineNumber());
                }
                return true;
            }
        });
    }

    /** 页面一开始解析就注入转发脚本，早于应用自己发起任何请求。 */
    private boolean bridgeInjected = false;

    private void injectBridge(WebView view) {
        if (bridgeInjected) return;
        try {
            java.io.InputStream in = getAssets().open(BRIDGE_JS);
            java.io.ByteArrayOutputStream bos = new java.io.ByteArrayOutputStream();
            byte[] buf = new byte[4096];
            int n;
            while ((n = in.read(buf)) > 0) bos.write(buf, 0, n);
            in.close();
            String js = new String(bos.toByteArray(), "UTF-8");
            view.evaluateJavascript(js, new ValueCallback<String>() {
                @Override
                public void onReceiveValue(String value) {
                    android.util.Log.i("DSFC", "bridge injected: " + value);
                }
            });
            bridgeInjected = true;
        } catch (Exception e) {
            android.util.Log.e("DSFC", "bridge inject failed", e);
        }
    }

    private boolean isDebugBuild() {
        return (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
    }

    /** 页面内链接：外部网站交给系统浏览器，其余在应用内打开。 */
    private boolean handleUrl(String url) {
        if (url == null) return false;
        if (url.startsWith("file:///android_asset/")) return false;
        try {
            if (!url.startsWith("http://") && !url.startsWith("https://")) {
                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                return true;
            }
            Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(i);
        } catch (Exception ignored) {
            // 无法处理的链接直接忽略
        }
        return true;
    }

    private void handleSharedText(Intent intent) {
        if (intent == null) return;
        String type = intent.getType();
        String text = intent.getStringExtra(Intent.EXTRA_TEXT);
        if (text == null || type == null || !type.startsWith("text/")) return;
        final String payload = text;
        main.postDelayed(new Runnable() {
            @Override
            public void run() {
                String js = "try{var t=document.getElementById('input');if(t){t.value=" + jsStr(payload) +
                        ";t.dispatchEvent(new Event('input'));t.focus();}}catch(e){}";
                web.evaluateJavascript(js, null);
            }
        }, 1200);
    }

    private static String jsStr(String s) {
        StringBuilder b = new StringBuilder("'");
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == '\'' || c == '\\') b.append('\\').append(c);
            else if (c == '\n') b.append("\\n");
            else if (c == '\r') b.append("\\r");
            else if (c < 0x20) b.append(' ');
            else b.append(c);
        }
        return b.append('\'').toString();
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == REQ_FILE) {
            if (fileCallback != null) {
                fileCallback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data));
                fileCallback = null;
            }
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == Notify.REQ_NOTIFY) {
            Notify.markAsked(this);
        }
        if (requestCode == REQ_MIC) {
            boolean ok = grantResults.length > 0
                    && grantResults[0] == android.content.pm.PackageManager.PERMISSION_GRANTED;
            android.webkit.PermissionRequest r = pendingPermissionRequest;
            pendingPermissionRequest = null;
            if (r != null) {
                try {
                    if (ok) r.grant(new String[]{android.webkit.PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                    else r.deny();
                } catch (Throwable ignored) { }
            }
            if (!ok) Toast.makeText(this, "未授予麦克风权限，语音输入不可用", Toast.LENGTH_SHORT).show();
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleSharedText(intent);
    }

    /**
     * 同步执行的返回逻辑（evaluateJavascript 直接拿返回值）：
     * 弹窗 → 菜单 → 模型浮层 → 侧边栏 → 回到列表 → exit。
     * 不依赖 shell.js 是否注入成功，DOM 层自己兜底。
     */
    private static final String BACK_JS =
            "(function(){try{return window.__dsfcBack?window.__dsfcBack():'exit';}catch(e){return 'exit';}})()";

    /** 双击返回键退出的时间窗口 */
    private static final long EXIT_WINDOW = 2000;
    private long lastBackAt = 0;
    /** 上一次派发返回键的时间，用于连按去抖 */
    private long lastDispatchAt = 0;
    private boolean atHome = false;
    /** 最近一次安全区（dp），页面加载完成后补推一次，避免网页还没注册回调时丢掉 */
    private float insetsTop = 0, insetsBottom = 0, insetsLeft = 0, insetsRight = 0, insetsIme = 0;
    private boolean insetsKnown = false;

    /**
     * 返回顺序：先关二级界面（弹窗 / 菜单 / 侧边栏），
     * 再回到对话列表页；在主页再按一次返回，需要 2 秒内连按两次才退出。
     */
    /** 返回键统一入口：Android 13+ 走预测式返回回调，其余走 onBackPressed。 */
    private void registerBack() {
        if (Build.VERSION.SDK_INT >= 33) {
            try {
                getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                        android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,
                        new android.window.OnBackInvokedCallback() {
                            @Override public void onBackInvoked() { dispatchBack(); }
                        });
            } catch (Throwable ignored) { }
        }
    }

    @Override
    public void onBackPressed() {
        dispatchBack();
    }

    /** 兜底：目标 SDK 34 时 onBackPressed 可能不被调用，直接在按键上截一次返回。 */
    @Override
    public boolean onKeyDown(int keyCode, android.view.KeyEvent event) {
        if (keyCode == android.view.KeyEvent.KEYCODE_BACK) {
            dispatchBack();
            return true;
        }
        return super.onKeyDown(keyCode, event);
    }

    /** 把最近一次安全区推给页面（页面加载完成后补推，避免丢回调） */
    private void pushInsets() {
        try {
            if (!insetsKnown || web == null) return;
            String js = "window.__dsfcInsets&&window.__dsfcInsets(" + insetsTop + "," + insetsBottom + "," +
                    insetsLeft + "," + insetsRight + "," + insetsIme + ")";
            slog("pushInsets " + insetsTop + "," + insetsBottom + "," + insetsLeft + "," + insetsRight
                    + " ime=" + insetsIme);
            web.evaluateJavascript(js, null);
        } catch (Throwable ignored) { }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) goFullscreen();
    }

    /**
     * 返回键：先让页面处理（关弹窗 / 关侧边栏 / 回列表），
     * 页面说处理不了（返回 "exit"）才走"再按一次退出"。
     */
    private void dispatchBack() {
        if (web == null) { finish(); return; }
        // 连按保护：上一次还没回话就不再触发退出判断
        long nowMs = System.currentTimeMillis();
        if (nowMs - lastDispatchAt < 350) return;
        lastDispatchAt = nowMs;
        web.evaluateJavascript(
                "(function(){try{return window.__dsfcBack?window.__dsfcBack():'exit';}catch(e){return 'exit';}})()",
                value -> {
                    String v = value == null ? "" : value.replace("\"", "").trim();
                    // 页面说不处理（"exit" / null / 空）才算交回原生；其余都视为已消费
                    boolean handled = !(v.isEmpty() || v.equals("exit") || v.equals("null"));
                    if (handled) {
                        lastBackAt = 0;
                        return;
                    }
                    long now = System.currentTimeMillis();
                    if (now - lastBackAt < EXIT_WINDOW) {
                        finish();
                    } else {
                        lastBackAt = now;
                        Toast.makeText(MainActivity.this,
                                "再按一次返回键退出 ChatDS", Toast.LENGTH_SHORT).show();
                    }
                });
    }

    /** 页面路由变化（进入对话）时同步给外壳 */
    void routeChanged(final boolean home) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() { atHome = home; }
        });
    }

    @Override
    protected void onPause() {
        super.onPause();
        web.onPause();
        web.pauseTimers();
    }

    @Override
    protected void onResume() {
        super.onResume();
        goFullscreen();
        web.resumeTimers();
        web.onResume();
        web.evaluateJavascript("window.DSFC&&DSFC.isHome&&DSFC.isHome()", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String value) {
                atHome = value != null && value.contains("true");
            }
        });
    }

    @Override
    public void onConfigurationChanged(android.content.res.Configuration cfg) {
        super.onConfigurationChanged(cfg);
        boolean dark = isNightMode();
        int bg = dark ? 0xFF151517 : 0xFFFFFFFF;
        // 状态栏透明，页面背景延伸其下
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(bg);
        // 切深浅色后系统可能把状态栏放回来，重新隐藏
        applyWindowTheme();
    }

    @Override
    protected void onDestroy() {
        if (sbReceiver != null) {
            try { unregisterReceiver(sbReceiver); } catch (Throwable ignored) { }
            sbReceiver = null;
        }
        Net.cancelAll();
        Notify.clear(this);
        if (web != null) {
            web.loadUrl("about:blank");
            web.destroy();
        }
        super.onDestroy();
    }

    private void showLoadError(final String detail) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (errorView != null) {
                    ((TextView) errorView.getChildAt(1)).setText("网页资源加载失败\n" + detail);
                    return;
                }
                errorView = new LinearLayout(MainActivity.this);
                errorView.setOrientation(LinearLayout.VERTICAL);
                errorView.setGravity(Gravity.CENTER);
                errorView.setPadding(dp(24), dp(24), dp(24), dp(24));
                errorView.setBackgroundColor(0xFFFFFFFF);
                TextView title = new TextView(MainActivity.this);
                title.setText("ChatDS");
                title.setTextSize(22);
                title.setTextColor(0xFF151517);
                TextView msg = new TextView(MainActivity.this);
                msg.setText("网页资源加载失败\n" + detail);
                msg.setTextSize(13);
                msg.setTextColor(0xFF61666b);
                msg.setGravity(Gravity.CENTER);
                errorView.addView(title);
                errorView.addView(msg);
                rootView.addView(errorView, new FrameLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            }
        });
    }

    private int dp(int v) {
        return Math.round(getResources().getDisplayMetrics().density * v);
    }

    private void toast(final String msg) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                Toast.makeText(MainActivity.this, msg, Toast.LENGTH_SHORT).show();
            }
        });
    }

    /* ------------------------------------------------------------------ 网络桥 */

    /** 供网页调用的原生接口。全部方法在后台线程执行，结果回到主线程。 */
    /**
     * 自绘状态栏的数据源（沿用 CeSur）：电量优先粘性广播，失败退回 BatteryManager；
     * 网络按传输类型给出 WiFi / 移动网络 / 5G / 离线。
     */
    private JSONObject statusBarInfo() {
        JSONObject o = new JSONObject();
        Integer pct = null;
        try {
            Intent bs = registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
            if (bs != null) {
                int level = bs.getIntExtra(BatteryManager.EXTRA_LEVEL, -1);
                int scale = bs.getIntExtra(BatteryManager.EXTRA_SCALE, -1);
                if (level >= 0 && scale > 0) pct = (int) Math.round(level * 100.0 / scale);
            }
        } catch (Throwable ignored) { }
        if (pct == null && Build.VERSION.SDK_INT >= 21) {
            try {
                BatteryManager bm = (BatteryManager) getSystemService(Context.BATTERY_SERVICE);
                if (bm != null) {
                    int v = bm.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY);
                    if (v >= 0 && v <= 100) pct = v;
                }
            } catch (Throwable ignored) { }
        }
        if (pct != null) {
            try { o.put("battery", pct); } catch (Throwable ignored) { }
        }
        String net = "离线";
        String icon = "none";
        try {
            ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
            android.net.Network n = cm == null ? null : cm.getActiveNetwork();
            NetworkCapabilities nc = n == null || cm == null ? null : cm.getNetworkCapabilities(n);
            if (nc != null) {
                if (nc.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) { net = "WiFi"; icon = "wifi"; }
                else if (nc.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR)) {
                    boolean fiveG = false;
                    try {
                        if (Build.VERSION.SDK_INT >= 29) fiveG = nc.hasCapability(NetworkCapabilities.NET_CAPABILITY_PRIORITIZE_LATENCY);
                    } catch (Throwable ignored) { }
                    net = fiveG ? "5G" : "移动网络";
                    icon = fiveG ? "5g" : "cell";
                } else if (nc.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)) { net = "以太网"; icon = "cell"; }
            }
        } catch (Throwable ignored) { }
        try {
            o.put("net", net);
            o.put("netIcon", icon);
            o.put("time", System.currentTimeMillis());
        } catch (Throwable ignored) { }
        return o;
    }

    /** 电量/网络变化时主动推给页面（页面也有 15 秒轮询兜底）。 */
    private BroadcastReceiver sbReceiver;
    private long sbLastPush;

    private void registerStatusBarReceiver() {
        if (sbReceiver != null) return;
        sbReceiver = new BroadcastReceiver() {
            @Override public void onReceive(Context c, Intent i) { pushStatus(); }
        };
        try {
            IntentFilter f = new IntentFilter();
            f.addAction(Intent.ACTION_BATTERY_CHANGED);
            f.addAction(ConnectivityManager.CONNECTIVITY_ACTION);
            registerReceiver(sbReceiver, f);
        } catch (Throwable ignored) {
            sbReceiver = null;
        }
    }

    private void pushStatus() {
        long now = System.currentTimeMillis();
        if (now - sbLastPush < 800) return;
        sbLastPush = now;
        final String json = statusBarInfo().toString();
        if (web != null) {
            web.evaluateJavascript("window.DSFC_statusChanged&&DSFC_statusChanged(" +
                    org.json.JSONObject.quote(json) + ")", null);
        }
    }

    private class Bridge {
        /** 页面主题变化：dark=true 深色，false 浅色 */
        @JavascriptInterface
        public void setSystemBars(final boolean dark) {
            runOnUiThread(() -> applySystemBarTheme(dark));
        }

        /** 用系统浏览器打开外部链接（网页里 window.open 在 WebView 中不可靠） */
        @JavascriptInterface
        public void openUrl(final String url) {
            runOnUiThread(() -> {
                try {
                    if (url == null || url.isEmpty()) return;
                    Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                    i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(i);
                } catch (Throwable ignored) { }
            });
        }

        /**
         * 系统级触感反馈：由 ROM 调校过的 HapticFeedback（非振动器），清脆不嗡嗡。
         * kind: 'tick'（轻触）、'click'（确认/按钮）、'long'（长按）、'strong'（重要操作）
         */
        @JavascriptInterface
        public void haptic(final String kind) {
            runOnUiThread(() -> {
                try {
                    View v = rootView != null ? rootView : getWindow().getDecorView();
                    int effect;
                    switch (kind == null ? "tick" : kind) {
                        case "click":
                            effect = HapticFeedbackConstants.VIRTUAL_KEY;
                            break;
                        case "long":
                            effect = HapticFeedbackConstants.LONG_PRESS;
                            break;
                        case "strong":
                            effect = HapticFeedbackConstants.CONFIRM;
                            break;
                        default:
                            effect = HapticFeedbackConstants.KEYBOARD_TAP;
                    }
                    v.performHapticFeedback(effect, HapticFeedbackConstants.FLAG_IGNORE_GLOBAL_SETTING);
                } catch (Throwable ignored) { }
            });
        }

        /**
         * 页面主题 + 实际背景色（0xRRGGBB）。
         * 皮肤改背景时把真实颜色告诉原生，窗口、状态栏、导航栏一起同步，
         * 避免状态栏和页面之间出现色差。
         */
        @JavascriptInterface
        public void setSystemBarsColor(final boolean dark, final int rgb) {
            runOnUiThread(() -> {
                applySystemBarTheme(dark);
                int color = 0xFF000000 | (rgb & 0xFFFFFF);
                try {
                    // 状态栏透明，露出页面背景（具体颜色由窗口/根容器兜底）
                    getWindow().setStatusBarColor(Color.TRANSPARENT);
                    getWindow().setNavigationBarColor(color);
                    getWindow().setBackgroundDrawable(
                            new android.graphics.drawable.ColorDrawable(color));
                    getWindow().getDecorView().setBackgroundColor(color);
                    if (rootView != null) rootView.setBackgroundColor(color);
                } catch (Throwable ignored) { }
            });
        }

        /** 调试：顶栏几何 */
        @JavascriptInterface
        public void debugTopbar() {
            runOnUiThread(() -> {
                if (web == null) return;
                web.evaluateJavascript(
                    "(function(){var t=document.querySelector('.topbar');" +
                    "if(!t)return 'no .topbar';" +
                    "var r=t.getBoundingClientRect();var cs=getComputedStyle(t);" +
                    "return 'top='+Math.round(r.top)+' h='+Math.round(r.height)+' disp='+cs.display" +
                    "+' pos='+cs.position+' z='+cs.zIndex+' vis='+cs.visibility+' op='+cs.opacity;" +
                    "})()", value -> Toast.makeText(MainActivity.this, String.valueOf(value), Toast.LENGTH_LONG).show());
            });
        }

        /** 调试：把 WebView 几何信息弹出来，不需要读文件 */
        /** 状态栏调试日志（最近 120 行，logcat tag DSFC_STATUS） */
        @JavascriptInterface
        public String statusLog() {
            return MainActivity.this.statusLogDump();
        }

        @JavascriptInterface
        public void debugGeom() {
            runOnUiThread(() -> {
                try {
                    int[] loc = new int[2];
                    web.getLocationOnScreen(loc);
                    android.graphics.Rect r = new android.graphics.Rect();
                    getWindow().getDecorView().getWindowVisibleDisplayFrame(r);
                    String msg = "webY=" + loc[1] + " webH=" + web.getHeight()
                            + " padT=" + rootView.getPaddingTop()
                            + " vfT=" + r.top
                            + " decorH=" + getWindow().getDecorView().getHeight();
                    Toast.makeText(MainActivity.this, msg, Toast.LENGTH_LONG).show();
                } catch (Throwable t) {
                    Toast.makeText(MainActivity.this, "geom err " + t, Toast.LENGTH_LONG).show();
                }
            });
        }

        @JavascriptInterface
        public String statusBarInfo() {
            return MainActivity.this.statusBarInfo().toString();
        }

        @JavascriptInterface
        public void http(final String id, final String method, final String url,
                         final String headersJson, final String body, final boolean binary) {
            new Thread(new Runnable() {
                @Override
                public void run() {
                    Net.doRequest(MainActivity.this, main, id, method, url, headersJson, body, binary);
                }
            }, "dsfc-net").start();
        }

        /** 大文件下载到私有目录（导入对话导出包用） */
        @JavascriptInterface
        public void downloadToFile(final String id, final String url, final String fileName) {
            new Thread(() -> FileDown.run(MainActivity.this, main, id, url, fileName),
                    "dsfc-download").start();
        }

        /**
         * 单次最多返回 48KB 原始字节（base64 后约 64KB）。
         * evaluateJavascript 传大字符串会被截断/丢弃，页面回调就永远不来。
         */
        static final int MAX_RANGE = 48 * 1024;

        /**
         * 常开的文件句柄 + 大块预读缓存。
         * 原来每次读取都新建线程、重开文件，1066 个条目要几千次往返，
         * 单次 0.3~1.5 秒，整个导入要跑一小时。这里改成:
         * 首次访问时一次读入 8MB 窗口，命中缓存直接返回。
         */
        private final Object rangeLock = new Object();
        private String rangePath;
        private java.io.RandomAccessFile rangeFile;
        private byte[] rangeCache;
        private long rangeCacheStart = -1;
        private static final int READ_WINDOW = 8 * 1024 * 1024;

        /** 始终保持一个执行线程，避免每次读都起线程 */
        private java.util.concurrent.ExecutorService rangeExec;

        private java.util.concurrent.ExecutorService rangeExecutor() {
            if (rangeExec == null) {
                // 4 线程并发读：解析器会并发发起多个 slice，
                // 单线程会把它们排成队列，白白拉长总耗时
                rangeExec = java.util.concurrent.Executors.newFixedThreadPool(4, r -> {
                    Thread t = new Thread(r, "dsfc-range");
                    t.setPriority(Thread.NORM_PRIORITY);
                    return t;
                });
            }
            return rangeExec;
        }

        private void ensureRangeFile(String path) throws Exception {
            if (rangeFile != null && path.equals(rangePath)) return;
            closeRangeFile();
            rangeFile = new java.io.RandomAccessFile(path, "r");
            rangePath = path;
        }

        private void closeRangeFile() {
            try { if (rangeFile != null) rangeFile.close(); } catch (Throwable ignored) { }
            rangeFile = null;
            rangePath = null;
            rangeCache = null;
            rangeCacheStart = -1;
        }

        /** 按区间读取已下载文件（模拟 File.slice），返回 base64 */
        @JavascriptInterface
        public void readRange(final String cbId, final String path, final long start, final long end) {
            rangeExecutor().execute(() -> {
                try {
                    String b64;
                    synchronized (rangeLock) {
                        ensureRangeFile(path);
                        long fileLen = rangeFile.length();
                        long want = Math.max(0, Math.min(end, fileLen) - start);
                        long len = Math.min(want, MAX_RANGE);
                        if (len <= 0) {
                            b64 = "";
                        } else {
                            // 命中缓存就直接切片
                            if (rangeCache != null
                                    && start >= rangeCacheStart
                                    && start + len <= rangeCacheStart + rangeCache.length) {
                                int off = (int) (start - rangeCacheStart);
                                b64 = android.util.Base64.encodeToString(
                                        rangeCache, off, (int) len, android.util.Base64.NO_WRAP);
                            } else {
                                // 未命中：以 start 为起点预读 8MB
                                int win = (int) Math.min(READ_WINDOW, fileLen - start);
                                byte[] buf = new byte[win];
                                rangeFile.seek(start);
                                int got = 0, n;
                                while (got < win && (n = rangeFile.read(buf, got, win - got)) > 0) got += n;
                                if (got < win) buf = java.util.Arrays.copyOf(buf, got);
                                rangeCache = buf;
                                rangeCacheStart = start;
                                int use = (int) Math.min(len, buf.length);
                                b64 = android.util.Base64.encodeToString(
                                        buf, 0, use, android.util.Base64.NO_WRAP);
                            }
                        }
                    }
                    evalOnUi("window.__dsfcRange&&window.__dsfcRange("
                            + jsStr(cbId) + "," + jsStr(b64) + ")");
                } catch (Throwable t) {
                    downloadFail(cbId, t.toString());
                }
            });
        }

        /** 删除下载缓存（导入完成后调用），返回释放的字节数 */
        @JavascriptInterface
        public long clearDownloadCache() {
            synchronized (rangeLock) { closeRangeFile(); }
            long freed = 0;
            try {
                java.io.File dir = new java.io.File(getCacheDir(), "imports");
                java.io.File[] files = dir.listFiles();
                if (files != null) {
                    for (java.io.File f : files) {
                        freed += f.length();
                        //noinspection ResultOfMethodCallIgnored
                        f.delete();
                    }
                }
            } catch (Throwable ignored) { }
            return freed;
        }

        /** 下载缓存当前占用字节数 */
        @JavascriptInterface
        public long downloadCacheSize() {
            long size = 0;
            try {
                java.io.File dir = new java.io.File(getCacheDir(), "imports");
                java.io.File[] files = dir.listFiles();
                if (files != null) for (java.io.File f : files) size += f.length();
            } catch (Throwable ignored) { }
            return size;
        }

        /** 已下载文件的大小 */
        @JavascriptInterface
        public long fileSize(final String path) {
            try {
                java.io.File f = new java.io.File(path);
                return f.exists() ? f.length() : 0;
            } catch (Throwable t) {
                return 0;
            }
        }

        /** 读取已下载文件：返回 base64 */
        @JavascriptInterface
        public void readDownloaded(final String cbId, final String path, final long offset) {
            new Thread(() -> readDownloadedFile(path, cbId, offset), "dsfc-read").start();
        }

        /** 页面准备发起一次 API 请求：先断开所有在途请求，只保留唯一的一个 */
        @JavascriptInterface
        public void cancelAll() {
            Net.cancelAll();
        }

        /** 显示“正在请求”通知，进程被回收时用户能看到状态 */
        @JavascriptInterface
        public void notify(final String title, final String text, final boolean ongoing) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    Notify.show(MainActivity.this, title, text, ongoing);
                }
            });
        }

        /** 首页余额：返回 JSON，失败返回空字符串 */
        @JavascriptInterface
        public void balance(final String id, final String endpoint, final String apiKey) {
            new Thread(new Runnable() {
                @Override
                public void run() {
                    Net.balance(MainActivity.this, main, id, endpoint, apiKey);
                }
            }, "dsfc-balance").start();
        }

        @JavascriptInterface
        public void route(final boolean home) {
            routeChanged(home);
        }

        /** 申请通知权限（Android 13+ 需要运行时授权） */
        @JavascriptInterface
        public void requestNotify() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (Build.VERSION.SDK_INT >= 33) {
                        requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS}, Notify.REQ_NOTIFY);
                    } else {
                        Toast.makeText(MainActivity.this, "系统已允许通知", Toast.LENGTH_SHORT).show();
                    }
                }
            });
        }

        /** 打开系统设置页：通知 / 自启动 / 应用详情 / 电池优化 */
        @JavascriptInterface
        public void openSetting(final String which) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    openSystemSetting(which);
                }
            });
        }

        /**
         * 把附件原始数据（dataURL 或 base64）保存到手机下载目录。
         * 优先用 MediaStore（无需权限，Android 10+），低版本退回外部存储目录。
         */
        @JavascriptInterface
        public void saveFile(final String fileName, final String dataUrl) {
            new Thread(new Runnable() {
                @Override public void run() {
                    try {
                        String name = fileName == null || fileName.isEmpty() ? "attachment" : fileName;
                        String b64 = dataUrl == null ? "" : dataUrl;
                        String mime = "application/octet-stream";
                        int comma = b64.indexOf(',');
                        if (b64.startsWith("data:") && comma > 0) {
                            String head = b64.substring(5, comma);
                            int semi = head.indexOf(';');
                            if (semi > 0) mime = head.substring(0, semi);
                            b64 = b64.substring(comma + 1);
                        }
                        byte[] bytes = Base64.decode(b64, Base64.DEFAULT);
                        java.io.OutputStream out;
                        if (Build.VERSION.SDK_INT >= 29) {
                            android.content.ContentValues cv = new android.content.ContentValues();
                            cv.put(android.provider.MediaStore.MediaColumns.DISPLAY_NAME, name);
                            cv.put(android.provider.MediaStore.MediaColumns.MIME_TYPE, mime);
                            cv.put(android.provider.MediaStore.MediaColumns.RELATIVE_PATH, "Download/ChatDS");
                            android.net.Uri uri = getContentResolver()
                                    .insert(android.provider.MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                            if (uri == null) throw new java.io.IOException("无法创建下载条目");
                            out = getContentResolver().openOutputStream(uri);
                        } else {
                            java.io.File dir = new java.io.File(
                                    android.os.Environment.getExternalStoragePublicDirectory(
                                            android.os.Environment.DIRECTORY_DOWNLOADS), "ChatDS");
                            if (!dir.exists()) dir.mkdirs();
                            out = new java.io.FileOutputStream(new java.io.File(dir, name));
                        }
                        if (out == null) throw new java.io.IOException("无法写入");
                        out.write(bytes);
                        out.flush();
                        out.close();
                        runOnUiThread(new Runnable() {
                            @Override public void run() {
                                Toast.makeText(MainActivity.this, "已保存到 下载/ChatDS", Toast.LENGTH_SHORT).show();
                            }
                        });
                    } catch (final Throwable t) {
                        runOnUiThread(new Runnable() {
                            @Override public void run() {
                                Toast.makeText(MainActivity.this, "保存失败：" + t.getMessage(), Toast.LENGTH_LONG).show();
                            }
                        });
                    }
                }
            }, "dsfc-save").start();
        }

        public String info() {
            String ver = "1.0", code = "1";
            try {
                android.content.pm.PackageInfo pi = getPackageManager().getPackageInfo(getPackageName(), 0);
                if (pi.versionName != null) ver = pi.versionName;
                code = String.valueOf(Build.VERSION.SDK_INT >= 28 ? pi.getLongVersionCode() : pi.versionCode);
            } catch (Throwable ignored) { }
            float fontScale = 1f;
            try { fontScale = getResources().getConfiguration().fontScale; } catch (Throwable ignored) { }
            return "{\"version\":\"" + ver + "\",\"versionCode\":\"" + code
                    + "\",\"platform\":\"android\",\"sdk\":" + Build.VERSION.SDK_INT
                    + ",\"fontScale\":" + fontScale + "}";
        }
    }

    /** 各厂商的“自启动 / 受保护应用”设置页，找不到就退回应用详情 */
    private void openSystemSetting(String which) {
        String pkg = getPackageName();
        java.util.List<Intent> tries = new java.util.ArrayList<Intent>();
        Intent app = new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", pkg, null));
        if ("notifications".equals(which)) {
            Intent i = new Intent();
            i.setAction(Build.VERSION.SDK_INT >= 26 ? android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS
                    : "android.settings.APP_NOTIFICATION_SETTINGS");
            i.putExtra(Build.VERSION.SDK_INT >= 26 ? android.provider.Settings.EXTRA_APP_PACKAGE : "app_package", pkg);
            if (Build.VERSION.SDK_INT < 26) i.putExtra("app_uid", getApplicationInfo().uid);
            tries.add(i);
        } else if ("battery".equals(which)) {
            if (Build.VERSION.SDK_INT >= 23) {
                tries.add(new Intent(android.provider.Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
                        Uri.parse("package:" + pkg)));
            }
            tries.add(new Intent(android.provider.Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS));
        } else if ("battery_settings".equals(which)) {
            tries.add(new Intent(android.provider.Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS));
        } else if ("autostart".equals(which)) {
            String[][] vendors = {
                    {"com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity"},
                    {"com.huawei.systemmanager", "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity"},
                    {"com.huawei.systemmanager", "com.huawei.systemmanager.optimize.process.ProtectActivity"},
                    {"com.coloros.safecenter", "com.coloros.safecenter.permission.startup.StartupAppListActivity"},
                    {"com.oppo.safe", "com.oppo.safe.permission.startup.StartupAppListActivity"},
                    {"com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.BgStartUpManagerActivity"},
                    {"com.iqoo.secure", "com.iqoo.secure.ui.phoneoptimize.BgStartUpManager"},
                    {"com.samsung.android.lool", "com.samsung.android.sm.ui.battery.BatteryActivity"},
                    {"com.letv.android.letvsafe", "com.letv.android.letvsafe.AutobootManageActivity"},
                    {"com.meizu.safe", "com.meizu.safe.permission.SmartBGActivity"},
            };
            for (String[] v : vendors) {
                Intent i = new Intent();
                i.setClassName(v[0], v[1]);
                tries.add(i);
            }
        } else {
            tries.add(app);
            tries.add(new Intent(android.provider.Settings.ACTION_SETTINGS));
        }
        tries.add(app);
        for (Intent i : tries) {
            try {
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(i);
                return;
            } catch (Exception ignored) {
                // 换下一个
            }
        }
        Toast.makeText(this, "无法打开系统设置页，请手动在系统设置中调整", Toast.LENGTH_LONG).show();
    }

    void balanceDone(final String id, final String json) {
        web.evaluateJavascript("window.__dsfcBalance&&window.__dsfcBalance(" + jsStr(id) + "," + jsStr(json) + ")", null);
    }

    void deliverLater(Runnable r) {
        main.post(r);
    }

    /** 流式开始：先把状态码与响应头交给页面，让 response 立刻可用 */
    void deliverHead(final String id, final int status, final String headersJson) {
        if (web == null) return;
        String js = "window.__dsfcBridgeHead&&window.__dsfcBridgeHead(" + jsStr(id) + "," + status + "," + jsStr(headersJson) + ")";
        web.evaluateJavascript(js, null);
    }

    /** 统一切回主线程调 JS：WebView 的方法只能在主线程执行 */
    private void evalOnUi(final String js) {
        runOnUiThread(() -> {
            try {
                if (web != null) web.evaluateJavascript(js, null);
            } catch (Throwable ignored) { }
        });
    }

    void downloadProgress(final String id, final long loaded, final long total) {
        evalOnUi("window.__dsfcDownloadProgress&&window.__dsfcDownloadProgress("
                + jsStr(id) + "," + loaded + "," + total + ")");
    }

    void downloadDone(final String id, final String path, final long size) {
        evalOnUi("window.__dsfcDownloadDone&&window.__dsfcDownloadDone("
                + jsStr(id) + "," + jsStr(path) + "," + size + ")");
    }

    void downloadFail(final String id, final String message) {
        evalOnUi("window.__dsfcDownloadFail&&window.__dsfcDownloadFail("
                + jsStr(id) + "," + jsStr(message) + ")");
    }

    /** 分块读取已下载文件：每次 4MB，避免一次性构造几百 MB 的字符串 */
    private static final int READ_CHUNK = 4 * 1024 * 1024;

    private void readDownloadedFile(String path, String cbId, long offset) {
        try {
            java.io.File f = new java.io.File(path);
            if (!f.exists()) { downloadFail(cbId, "文件不存在"); return; }
            long total = f.length();
            if (offset >= total) {
                evalOnUi("window.__dsfcFileReadEnd&&window.__dsfcFileReadEnd("
                        + jsStr(cbId) + ")");
                return;
            }
            int len = (int) Math.min(READ_CHUNK, total - offset);
            byte[] data = new byte[len];
            java.io.RandomAccessFile raf = new java.io.RandomAccessFile(f, "r");
            raf.seek(offset);
            int read = 0, n;
            while (read < len && (n = raf.read(data, read, len - read)) > 0) read += n;
            raf.close();
            if (read < len) { data = java.util.Arrays.copyOf(data, read); }
            String b64 = android.util.Base64.encodeToString(data, android.util.Base64.NO_WRAP);
            evalOnUi("window.__dsfcFileChunk&&window.__dsfcFileChunk("
                    + jsStr(cbId) + "," + jsStr(b64) + ");"
                    + "window.__dsfcFileRead&&window.__dsfcFileRead("
                    + jsStr(cbId) + "," + offset + ")");
        } catch (Throwable t) {
            downloadFail(cbId, t.toString());
        }
    }

    /** 下载进度：已收字节 / 总字节（总字节未知时为 -1） */
    void deliverProgress(final String id, final long loaded, final long total) {
        if (web == null) return;
        String js = "window.__dsfcBridgeProgress&&window.__dsfcBridgeProgress("
                + jsStr(id) + "," + loaded + "," + total + ")";
        web.evaluateJavascript(js, null);
    }

    void deliverChunk(final String id, final String b64) {
        chunkCount++;
        if (web == null) return;
        String js = "window.__dsfcBridgeChunk&&window.__dsfcBridgeChunk(" + jsStr(id) + "," + jsStr(b64) + ")";
        web.evaluateJavascript(js, null);
    }

    private int chunkCount = 0;

    void deliver(final String id, final int status, final String headersJson,
                 final String bodyB64, final boolean binary) {
        String js = "window.__dsfcBridgeDone(" + jsStr(id) + "," + status + "," +
                jsStr(headersJson) + "," + jsStr(bodyB64 == null ? "" : bodyB64) + "," + binary + ")";
        web.evaluateJavascript(js, null);
    }
}
