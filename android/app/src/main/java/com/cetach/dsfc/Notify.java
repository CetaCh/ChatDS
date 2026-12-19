package com.cetach.dsfc;

import android.Manifest;
import android.app.Activity;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;

/**
 * 前台通知：请求进行中显示常量通知，让系统知道进程仍在工作，
 * 同时也让用户从通知栏看到请求状态。
 */
final class Notify {

    static final int REQ_NOTIFY = 2001;
    private static final String CHANNEL = "dsfc-status";
    private static final int ID = 0x1F01;
    private static final String PREFS = "dsfc_prefs";
    private static final String KEY_ASKED = "asked_notify";

    private Notify() {}

    static void createChannel(Context c) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL, "请求状态", NotificationManager.IMPORTANCE_LOW);
        ch.setDescription("显示正在进行的 API 请求状态");
        ch.setShowBadge(false);
        nm.createNotificationChannel(ch);
    }

    /** 首次启动申请通知权限（Android 13+），只申请一次。 */
    static void requestPermissions(Activity a) {
        if (Build.VERSION.SDK_INT < 33) return;
        SharedPreferences sp = a.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        if (sp.getBoolean(KEY_ASKED, false)) return;
        if (a.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) {
            markAsked(a);
            return;
        }
        a.requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIFY);
    }

    static void markAsked(Activity a) {
        a.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean(KEY_ASKED, true).apply();
    }

    private static boolean canPost(Context c) {
        if (Build.VERSION.SDK_INT < 33) {
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            return nm != null && nm.areNotificationsEnabled();
        }
        return c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
    }

    static void show(Context c, String title, String text, boolean ongoing) {
        if (!canPost(c)) return;
        try {
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            Intent i = new Intent(c, MainActivity.class);
            i.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_NEW_TASK);
            int piFlags = Build.VERSION.SDK_INT >= 23
                    ? PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                    : PendingIntent.FLAG_UPDATE_CURRENT;
            PendingIntent pi = PendingIntent.getActivity(c, 0, i, piFlags);
            Notification.Builder b = Build.VERSION.SDK_INT >= 26
                    ? new Notification.Builder(c, CHANNEL)
                    : new Notification.Builder(c);
            b.setSmallIcon(android.R.drawable.stat_sys_download)
                    .setContentTitle(title)
                    .setContentText(text)
                    .setContentIntent(pi)
                    .setAutoCancel(!ongoing)
                    .setOnlyAlertOnce(true);
            if (ongoing) b.setOngoing(true);
            if (Build.VERSION.SDK_INT >= 21) b.setCategory(Notification.CATEGORY_PROGRESS);
            if (Build.VERSION.SDK_INT < 26) b.setPriority(Notification.PRIORITY_LOW);
            nm.notify(ID, b.build());
        } catch (Exception ignored) {
            // 通知失败不影响功能
        }
    }

    static void clear(Context c) {
        try {
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.cancel(ID);
        } catch (Exception ignored) { }
    }
}
