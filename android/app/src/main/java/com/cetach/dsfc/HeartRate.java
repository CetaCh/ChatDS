package com.cetach.dsfc;

import android.Manifest;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothGatt;
import android.bluetooth.BluetoothGattCallback;
import android.bluetooth.BluetoothGattCharacteristic;
import android.bluetooth.BluetoothGattDescriptor;
import android.bluetooth.BluetoothGattService;
import android.bluetooth.BluetoothManager;
import android.bluetooth.le.BluetoothLeScanner;
import android.bluetooth.le.ScanCallback;
import android.bluetooth.le.ScanFilter;
import android.bluetooth.le.ScanResult;
import android.bluetooth.le.ScanSettings;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * App 管理的 BLE 心率设备：
 * - 扫描并绑定标准心率带（Heart Rate Service 0x180D / 0x2A37）
 * - 保持连接并持续把实时心率推给页面（window.__dsfcHeartRateLive）
 * - 下次进入自动重连到已绑定设备
 * - 支持解绑 / 重新扫描
 * 只读取心率数值，不做持久化身体数据。
 */
final class HeartRate {
    static final UUID HR_SERVICE = UUID.fromString("0000180d-0000-1000-8000-00805f9b34fb");
    private static final UUID HR_MEASUREMENT = UUID.fromString("00002a37-0000-1000-8000-00805f9b34fb");
    private static final UUID CCCD = UUID.fromString("00002902-0000-1000-8000-00805f9b34fb");
    private static final String PREFS = "chatds_health";
    private static final String KEY_BOUND = "heart_address";

    private static final Handler MAIN = new Handler(Looper.getMainLooper());
    private static BluetoothGatt gatt;
    private static String boundAddress;
    private static boolean connecting;
    private static boolean connected;
    private static final Map<String, String> scanResults = new LinkedHashMap<>();
    private static ScanCallback scanCallback;

    private HeartRate() {}

    private static Context ctx(MainActivity act) {
        return act.getApplicationContext();
    }

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    /** 扫描到的设备列表回调 */
    static void scan(final MainActivity act, final String cbId) {
        final Context c = ctx(act);
        if (!hasPermissions(c)) {
            finish(act, cbId, false, "需要蓝牙权限才能扫描心率带");
            return;
        }
        final BluetoothAdapter adapter = adapter(c);
        if (adapter == null || !adapter.isEnabled()) {
            finish(act, cbId, false, "蓝牙未开启");
            return;
        }
        final BluetoothLeScanner scanner = adapter.getBluetoothLeScanner();
        if (scanner == null) {
            finish(act, cbId, false, "无法启动蓝牙扫描");
            return;
        }
        synchronized (scanResults) { scanResults.clear(); }
        final boolean[] done = new boolean[1];
        final Runnable timeout = new Runnable() {
            @Override public void run() {
                if (done[0]) return;
                done[0] = true;
                try { if (scanCallback != null) scanner.stopScan(scanCallback); } catch (Throwable ignored) { }
                scanCallback = null;
                finishScan(act, cbId);
            }
        };
        MAIN.postDelayed(timeout, 12000);
        scanCallback = new ScanCallback() {
            @Override public void onScanResult(int callbackType, ScanResult result) {
                if (done[0]) return;
                try {
                    BluetoothDevice d = result.getDevice();
                    String addr = d.getAddress();
                    String name = d.getName() == null || d.getName().isEmpty() ? "心率设备" : d.getName();
                    synchronized (scanResults) { scanResults.put(addr, name); }
                } catch (Throwable ignored) { }
            }
            @Override public void onScanFailed(int errorCode) {
                if (done[0]) return;
                done[0] = true;
                MAIN.removeCallbacks(timeout);
                scanCallback = null;
                finish(act, cbId, false, "蓝牙扫描失败（" + errorCode + "）");
            }
        };
        try {
            ScanSettings settings = new ScanSettings.Builder()
                    .setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY)
                    .build();
            ScanFilter filter = new ScanFilter.Builder()
                    .setServiceUuid(new android.os.ParcelUuid(HR_SERVICE))
                    .build();
            scanner.startScan(Collections.singletonList(filter), settings, scanCallback);
        } catch (Throwable t) {
            finish(act, cbId, false, "无法启动心率扫描");
        }
    }

    private static void finishScan(final MainActivity act, final String cbId) {
        JSONArray arr = new JSONArray();
        synchronized (scanResults) {
            for (Map.Entry<String, String> e : scanResults.entrySet()) {
                try {
                    JSONObject o = new JSONObject();
                    o.put("address", e.getKey());
                    o.put("name", e.getValue());
                    arr.put(o);
                } catch (Throwable ignored) { }
            }
        }
        finish(act, cbId, true, arr.toString());
    }

    /** 绑定并连接设备（保存地址以便下次自动重连），连接后持续推送心率 */
    static void bind(final MainActivity act, final String cbId, final String address, final String name) {
        final Context c = ctx(act);
        if (!hasPermissions(c)) {
            finish(act, cbId, false, "需要蓝牙权限才能连接心率带");
            return;
        }
        if (address == null || address.isEmpty()) {
            finish(act, cbId, false, "无效的设备地址");
            return;
        }
        final BluetoothAdapter adapter = adapter(c);
        if (adapter == null || !adapter.isEnabled()) {
            finish(act, cbId, false, "蓝牙未开启");
            return;
        }
        prefs(c).edit().putString(KEY_BOUND, address).apply();
        prefs(c).edit().putString("heart_name", name == null ? "" : name).apply();
        boundAddress = address;
        disconnectInternal();
        connect(act, address);
        finish(act, cbId, true, "正在连接…");
    }

    /** 解绑并断开 */
    static void unbind(MainActivity act, String cbId) {
        final Context c = ctx(act);
        prefs(c).edit().remove(KEY_BOUND).remove("heart_name").apply();
        boundAddress = null;
        disconnectInternal();
        finish(act, cbId, true, "已解绑");
    }

    /** 返回当前状态 JSON：connected / connecting / bound */
    static String statusJson(final MainActivity act) {
        final Context c = ctx(act);
        String addr = boundAddress != null ? boundAddress : prefs(c).getString(KEY_BOUND, "");
        try {
            org.json.JSONObject o = new org.json.JSONObject();
            o.put("connected", connected);
            o.put("connecting", connecting);
            o.put("address", addr == null ? "" : addr);
            o.put("lastBpm", lastBpm);
            return o.toString();
        } catch (Throwable t) {
            return "{}";
        }
    }

    /** 进入健康页时：若有已绑定设备且未连接，自动重连 */
    static void reconnectIfBound(final MainActivity act) {
        final Context c = ctx(act);
        if (!hasPermissions(c)) return;
        if (connected) {
            String a = boundAddress != null ? boundAddress : prefs(c).getString(KEY_BOUND, "");
            notifyState(act, true, a == null ? "" : a);
            return;
        }
        if (connecting) return;
        String addr = boundAddress != null ? boundAddress : prefs(c).getString(KEY_BOUND, null);
        if (addr == null || addr.isEmpty()) return;
        boundAddress = addr;
        connect(act, addr);
    }

    /**
     * 直接读取一次心率：
     * 1) 已保存/已关联的设备直接连
     * 2) 否则从系统已配对设备里找心率带（常见手环/心率带已配对）
     * 3) 仍找不到再提示，不强迫走配对弹窗
     */
    static void read(final MainActivity act, final String cbId) {
        final Context c = ctx(act);
        if (!hasPermissions(c)) {
            finish(act, cbId, false, "需要蓝牙权限才能读取心率");
            return;
        }
        if (connected) {
            finish(act, cbId, true, String.valueOf(lastBpm));
            return;
        }
        String addr = boundAddress != null ? boundAddress : prefs(c).getString(KEY_BOUND, null);
        if (addr == null || addr.isEmpty()) {
            addr = findKnownHeartDevice(c);
            if (addr != null) {
                prefs(c).edit().putString(KEY_BOUND, addr).apply();
            }
        }
        if (addr == null || addr.isEmpty()) {
            finish(act, cbId, false, "没有找到已配对的心率设备，请先在系统蓝牙里配对手环或心率带");
            return;
        }
        boundAddress = addr;
        if (!connecting) connect(act, addr);
        pendingRead = new PendingRead(act, cbId);
    }

    /** 从系统已配对设备里挑选最像心率设备的地址（常见名称：HR、Polar、Garmin、手环等） */
    private static String findKnownHeartDevice(final Context c) {
        try {
            final BluetoothAdapter adapter = adapter(c);
            if (adapter == null) return null;
            java.util.Set<BluetoothDevice> bonded = adapter.getBondedDevices();
            if (bonded == null) return null;
            String best = null;
            for (BluetoothDevice d : bonded) {
                String name = "";
                try { name = d.getName(); } catch (Throwable ignored) { }
                if (name == null) name = "";
                String low = name.toLowerCase();
                boolean heartLike = low.contains("hr") || low.contains("heart")
                        || low.contains("polar") || low.contains("garmin")
                        || low.contains("band") || low.contains("watch")
                        || name.contains("心率") || name.contains("手环");
                if (heartLike) { best = d.getAddress(); break; }
            }
            return best;
        } catch (Throwable t) {
            return null;
        }
    }

    private static final class PendingRead {
        final MainActivity act; final String cbId;
        PendingRead(MainActivity act, String cbId) { this.act = act; this.cbId = cbId; }
    }
    private static PendingRead pendingRead;
    private static int lastBpm;

    /** 连接已绑定设备并保持订阅 */
    private static void connect(final MainActivity act, final String address) {
        final Context c = ctx(act);
        final BluetoothAdapter adapter = adapter(c);
        if (adapter == null) return;
        final BluetoothDevice device;
        try { device = adapter.getRemoteDevice(address); } catch (Throwable t) { return; }
        connecting = true;
        try {
            gatt = device.connectGatt(c, false, new BluetoothGattCallback() {
                @Override public void onConnectionStateChange(BluetoothGatt g, int status, int newState) {
                    if (newState == BluetoothGatt.STATE_CONNECTED) {
                        connected = true;
                        connecting = false;
                        try { g.discoverServices(); } catch (Throwable ignored) { }
                        notifyState(act, true, address);
                    } else if (newState == BluetoothGatt.STATE_DISCONNECTED) {
                        connected = false;
                        connecting = false;
                        try { g.close(); } catch (Throwable ignored) { }
                        if (gatt == g) gatt = null;
                        notifyState(act, false, address);
                    }
                }

                @Override public void onServicesDiscovered(BluetoothGatt g, int status) {
                    try {
                        BluetoothGattService svc = g.getService(HR_SERVICE);
                        BluetoothGattCharacteristic ch = svc == null ? null : svc.getCharacteristic(HR_MEASUREMENT);
                        if (ch == null) return;
                        g.setCharacteristicNotification(ch, true);
                        BluetoothGattDescriptor d = ch.getDescriptor(CCCD);
                        if (d != null) {
                            d.setValue(BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE);
                            g.writeDescriptor(d);
                        }
                    } catch (Throwable ignored) { }
                }

                @Override public void onCharacteristicChanged(BluetoothGatt g, BluetoothGattCharacteristic ch) {
                    try {
                        byte[] v = ch.getValue();
                        if (v == null || v.length < 2) return;
                        int flags = v[0] & 0xFF;
                        int bpm;
                        if ((flags & 0x01) != 0) {
                            bpm = (v.length >= 3) ? ((v[1] & 0xFF) | ((v[2] & 0xFF) << 8)) : 0;
                        } else {
                            bpm = v[1] & 0xFF;
                        }
                        if (bpm <= 0) return;
                        lastBpm = bpm;
                        notifyLive(act, bpm);
                        if (pendingRead != null) {
                            PendingRead p = pendingRead;
                            pendingRead = null;
                            finish(p.act, p.cbId, true, String.valueOf(bpm));
                        }
                    } catch (Throwable ignored) { }
                }
            });
        } catch (Throwable t) {
            connecting = false;
        }
    }

    private static void disconnectInternal() {
        connected = false;
        connecting = false;
        try { if (gatt != null) { gatt.disconnect(); gatt.close(); } } catch (Throwable ignored) { }
        gatt = null;
    }

    private static void notifyLive(final MainActivity act, final int bpm) {
        act.evalJs("window.__dsfcHeartRateLive&&window.__dsfcHeartRateLive(" + bpm + ")");
    }

    private static void notifyState(final MainActivity act, final boolean connected, final String address) {
        act.evalJs("window.__dsfcHeartRateState&&window.__dsfcHeartRateState(" + connected + "," + org.json.JSONObject.quote(address == null ? "" : address) + ")");
    }

    private static BluetoothAdapter adapter(Context c) {
        BluetoothManager bm = (BluetoothManager) c.getSystemService(Context.BLUETOOTH_SERVICE);
        return bm == null ? null : bm.getAdapter();
    }

    private static boolean hasPermissions(Context c) {
        if (Build.VERSION.SDK_INT < 31) {
            return c.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
        }
        return c.checkSelfPermission(Manifest.permission.BLUETOOTH_SCAN) == PackageManager.PERMISSION_GRANTED
                && c.checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) == PackageManager.PERMISSION_GRANTED;
    }

    private static void finish(final MainActivity act, final String cbId,
                               final boolean ok, final String data) {
        MAIN.post(() -> act.heartRateDone(cbId, ok, data));
    }
}
