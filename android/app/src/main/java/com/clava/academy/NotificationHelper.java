package com.clava.academy;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.text.TextUtils;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

public final class NotificationHelper {

    public static final String CHANNEL_ID = "clava_alerts_v3";
    private static final String[] LEGACY_CHANNEL_IDS = new String[]{
            "clava_push_alerts_channel",
            "clava_alerts_v2"
    };
    public static final String PREFS_NAME = "ClavaPrefs";
    private static final String KEY_SHOWN_NOTIF_IDS = "shown_notif_ids";
    private static final int MAX_SHOWN_IDS = 80;
    private static final long[] VIBRATION_PATTERN = new long[]{0, 300, 150, 300};

    private NotificationHelper() {}

    public static Uri getNotificationSoundUri(Context context) {
        if (context != null) {
            try {
                return Uri.parse(
                        ContentResolver.SCHEME_ANDROID_RESOURCE
                                + "://"
                                + context.getPackageName()
                                + "/"
                                + R.raw.clava_notification
                );
            } catch (Exception ignored) {}
        }
        Uri ringtoneUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
        if (ringtoneUri != null) return ringtoneUri;
        return Settings.System.DEFAULT_NOTIFICATION_URI;
    }

    public static void ensureChannel(Context context) {
        if (context == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;

        NotificationManager notificationManager =
                (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (notificationManager == null) return;

        for (String legacyId : LEGACY_CHANNEL_IDS) {
            try {
                if (notificationManager.getNotificationChannel(legacyId) != null) {
                    notificationManager.deleteNotificationChannel(legacyId);
                }
            } catch (Exception ignored) {}
        }

        Uri soundUri = getNotificationSoundUri(context);
        AudioAttributes audioAttributes = new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build();

        NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "إشعارات أكاديمية ORIANA",
                NotificationManager.IMPORTANCE_HIGH
        );
        channel.setDescription("تنبيهات وإشعارات أكاديمية ORIANA للجمباز");
        channel.enableLights(true);
        channel.setLightColor(Color.MAGENTA);
        channel.enableVibration(true);
        channel.setVibrationPattern(VIBRATION_PATTERN);
        if (soundUri != null) {
            channel.setSound(soundUri, audioAttributes);
        }
        channel.setShowBadge(true);
        channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);

        notificationManager.createNotificationChannel(channel);
    }

    public static boolean isNotificationSoundEnabled(Context context) {
        if (context == null || !NotificationManagerCompat.from(context).areNotificationsEnabled()) {
            return false;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            ensureChannel(context);
            NotificationManager notificationManager =
                    (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (notificationManager == null) return false;
            NotificationChannel ch = notificationManager.getNotificationChannel(CHANNEL_ID);
            return ch != null
                    && ch.getImportance() >= NotificationManager.IMPORTANCE_DEFAULT
                    && ch.getSound() != null;
        }
        return true;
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

        Uri soundUri = getNotificationSoundUri(context);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_notification)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
                .setAutoCancel(true)
                .setSound(soundUri)
                .setDefaults(NotificationCompat.DEFAULT_LIGHTS)
                .setPriority(NotificationCompat.PRIORITY_MAX)
                .setCategory(NotificationCompat.CATEGORY_MESSAGE)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setVibrate(VIBRATION_PATTERN)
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
