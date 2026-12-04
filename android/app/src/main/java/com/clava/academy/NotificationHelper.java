package com.clava.academy;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.text.TextUtils;
import androidx.core.app.NotificationCompat;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

public final class NotificationHelper {

    public static final String CHANNEL_ID = "clava_alerts_v2";
    public static final String LEGACY_CHANNEL_ID = "clava_push_alerts_channel";
    public static final String PREFS_NAME = "ClavaPrefs";
    private static final String KEY_SHOWN_NOTIF_IDS = "shown_notif_ids";
    private static final int MAX_SHOWN_IDS = 80;
    private static final long[] VIBRATION_PATTERN = new long[]{0, 300, 150, 300};

    private NotificationHelper() {}

    public static void ensureChannel(Context context) {
        if (context == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;

        NotificationManager notificationManager =
                (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (notificationManager == null) return;

        try {
            if (notificationManager.getNotificationChannel(LEGACY_CHANNEL_ID) != null) {
                notificationManager.deleteNotificationChannel(LEGACY_CHANNEL_ID);
            }
        } catch (Exception ignored) {}

        NotificationChannel existing = notificationManager.getNotificationChannel(CHANNEL_ID);
        if (existing != null) return;

        Uri soundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
        AudioAttributes audioAttributes = new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build();

        NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "إشعارات أكاديمية CLAVA",
                NotificationManager.IMPORTANCE_HIGH
        );
        channel.setDescription("تنبيهات وإشعارات أكاديمية CLAVA للجمباز");
        channel.enableLights(true);
        channel.setLightColor(Color.MAGENTA);
        channel.enableVibration(true);
        channel.setVibrationPattern(VIBRATION_PATTERN);
        channel.setSound(soundUri, audioAttributes);
        channel.setShowBadge(true);
        channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);

        notificationManager.createNotificationChannel(channel);
    }

    public static synchronized boolean markShownIfNew(Context context, String notifId) {
        if (context == null || notifId == null || notifId.trim().isEmpty()) return true;
        String cleanId = notifId.trim();

        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String raw = prefs.getString(KEY_SHOWN_NOTIF_IDS, "");
        List<String> ids = new ArrayList<>();
        if (!raw.isEmpty()) {
            ids.addAll(Arrays.asList(raw.split("\n")));
        }
        if (ids.contains(cleanId)) {
            return false;
        }
        ids.add(cleanId);
        while (ids.size() > MAX_SHOWN_IDS) {
            ids.remove(0);
        }
        prefs.edit().putString(KEY_SHOWN_NOTIF_IDS, TextUtils.join("\n", ids)).apply();
        return true;
    }

    public static void showNotification(Context context, String title, String body, String notifId) {
        if (context == null) return;
        if (title == null || title.trim().isEmpty() || body == null || body.trim().isEmpty()) return;

        ensureChannel(context);

        if (notifId != null && !notifId.trim().isEmpty()) {
            if (!markShownIfNew(context, notifId)) {
                return;
            }
        }

        Intent intent = new Intent(context, MainActivity.class);
        intent.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);

        PendingIntent pendingIntent = PendingIntent.getActivity(
                context,
                0,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Uri defaultSoundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_notification)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
                .setAutoCancel(true)
                .setSound(defaultSoundUri)
                .setDefaults(NotificationCompat.DEFAULT_ALL)
                .setPriority(NotificationCompat.PRIORITY_MAX)
                .setCategory(NotificationCompat.CATEGORY_MESSAGE)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setVibrate(VIBRATION_PATTERN)
                .setOnlyAlertOnce(true)
                .setContentIntent(pendingIntent);

        NotificationManager notificationManager =
                (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (notificationManager != null) {
            if (notifId != null && !notifId.trim().isEmpty()) {
                notificationManager.notify(notifId.trim(), 0, builder.build());
            } else {
                int notificationKey = (int) (System.currentTimeMillis() & 0x7fffffff);
                notificationManager.notify(notificationKey, builder.build());
            }
        }
    }

    public static boolean isTargetForUser(String target, String userId, String role, String branch) {
        if (target == null || userId == null) return false;
        if ("ALL".equals(target)) return true;
        if (userId.equals(target)) return true;
        if (role != null && role.equals(target)) return true;
        return branch != null && !branch.isEmpty() && branch.equals(target);
    }
}
