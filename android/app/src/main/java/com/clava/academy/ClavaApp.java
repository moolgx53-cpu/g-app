package com.clava.academy;

import android.app.Application;
import android.content.Context;
import android.content.SharedPreferences;
import android.util.Log;
import androidx.annotation.Nullable;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import com.google.firebase.FirebaseApp;
import com.google.firebase.firestore.DocumentChange;
import com.google.firebase.firestore.DocumentSnapshot;
import com.google.firebase.firestore.EventListener;
import com.google.firebase.firestore.FirebaseFirestore;
import com.google.firebase.firestore.FirebaseFirestoreException;
import com.google.firebase.firestore.ListenerRegistration;
import com.google.firebase.firestore.QuerySnapshot;
import com.google.firebase.firestore.SetOptions;
import com.google.firebase.messaging.FirebaseMessaging;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

public class ClavaApp extends Application {

    private static final String TAG = "ClavaApp";
    private static final String WORK_NAME = "clava_notif_sync";

    private static ClavaApp instance;
    private ListenerRegistration notifListener;
    private String listeningForUserId;

    public static ClavaApp getInstance() {
        return instance;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        instance = this;
        try {
            FirebaseApp.initializeApp(this);
        } catch (Exception e) {
            Log.w(TAG, "FirebaseApp init skipped", e);
        }
        NotificationHelper.ensureChannel(this);
        startSyncIfLoggedIn();
    }

    public synchronized void startSyncIfLoggedIn() {
        SharedPreferences prefs = getSharedPreferences(NotificationHelper.PREFS_NAME, Context.MODE_PRIVATE);
        String userId = prefs.getString("user_id", null);
        String userRole = prefs.getString("user_role", null);
        String userBranch = prefs.getString("user_branch", "");
        if (userId != null && !userId.isEmpty()) {
            syncTokenToFirestore(userId);
            startRealtimeListener(userId, userRole, userBranch);
            schedulePeriodicWorker();
        }
    }

    public synchronized void updateUserContext(String userId, String role, String branch) {
        if (userId == null || userId.trim().isEmpty()) return;
        String cleanUserId = userId.trim();
        String cleanRole = role != null ? role.trim() : "";
        String cleanBranch = branch != null ? branch.trim() : "";

        SharedPreferences prefs = getSharedPreferences(NotificationHelper.PREFS_NAME, Context.MODE_PRIVATE);
        String prevUserId = prefs.getString("user_id", null);
        long lastSeenTs = prefs.getLong("last_seen_notif_ts", 0L);

        SharedPreferences.Editor editor = prefs.edit()
                .putString("user_id", cleanUserId)
                .putString("user_role", cleanRole)
                .putString("user_branch", cleanBranch);

        if (!cleanUserId.equals(prevUserId) || lastSeenTs == 0L) {
            editor.putLong("last_seen_notif_ts", System.currentTimeMillis() - 5000L);
        }
        editor.apply();

        syncTokenToFirestore(cleanUserId);

        if (!cleanUserId.equals(listeningForUserId) || notifListener == null) {
            startRealtimeListener(cleanUserId, cleanRole, cleanBranch);
        }
        schedulePeriodicWorker();
    }

    public void syncTokenToFirestore(final String userId) {
        if (userId == null || userId.trim().isEmpty()) return;
        try {
            FirebaseMessaging.getInstance().getToken()
                    .addOnCompleteListener(task -> {
                        if (!task.isSuccessful()) {
                            Log.w(TAG, "Fetching FCM token failed", task.getException());
                            return;
                        }
                        String token = task.getResult();
                        if (token == null || token.trim().isEmpty()) return;

                        SharedPreferences prefs = getSharedPreferences(NotificationHelper.PREFS_NAME, Context.MODE_PRIVATE);
                        prefs.edit().putString("fcm_token", token).apply();

                        Map<String, Object> data = new HashMap<>();
                        data.put("fcmToken", token);
                        data.put("platform", "android");
                        FirebaseFirestore.getInstance()
                                .collection("users")
                                .document(userId.trim())
                                .set(data, SetOptions.merge())
                                .addOnFailureListener(e -> Log.w(TAG, "Failed writing fcmToken to Firestore", e));
                    });
        } catch (Exception e) {
            Log.w(TAG, "syncTokenToFirestore error", e);
        }
    }

    public synchronized void clearUserContext() {
        if (notifListener != null) {
            notifListener.remove();
            notifListener = null;
        }
        listeningForUserId = null;

        try {
            WorkManager.getInstance(this).cancelUniqueWork(WORK_NAME);
        } catch (Exception e) {
            Log.w(TAG, "Failed to cancel WorkManager task", e);
        }

        SharedPreferences prefs = getSharedPreferences(NotificationHelper.PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit()
                .remove("user_id")
                .remove("user_role")
                .remove("user_branch")
                .apply();
    }

    private void schedulePeriodicWorker() {
        try {
            Constraints constraints = new Constraints.Builder()
                    .setRequiredNetworkType(NetworkType.CONNECTED)
                    .build();

            PeriodicWorkRequest request = new PeriodicWorkRequest.Builder(
                    NotificationSyncWorker.class,
                    15,
                    TimeUnit.MINUTES
            )
                    .setConstraints(constraints)
                    .build();

            WorkManager.getInstance(this).enqueueUniquePeriodicWork(
                    WORK_NAME,
                    ExistingPeriodicWorkPolicy.KEEP,
                    request
            );
        } catch (Exception e) {
            Log.w(TAG, "Failed to schedule periodic notification worker", e);
        }
    }

    private void startRealtimeListener(final String userId, final String role, final String branch) {
        if (notifListener != null) {
            notifListener.remove();
            notifListener = null;
        }
        listeningForUserId = userId;

        SharedPreferences prefs = getSharedPreferences(NotificationHelper.PREFS_NAME, Context.MODE_PRIVATE);
        long baselineTs = prefs.getLong("last_seen_notif_ts", System.currentTimeMillis() - 5000L);
        final AtomicBoolean isInitialSnapshot = new AtomicBoolean(true);

        try {
            notifListener = FirebaseFirestore.getInstance()
                    .collection("notifications")
                    .whereGreaterThan("timestamp", baselineTs)
                    .addSnapshotListener(new EventListener<QuerySnapshot>() {
                        @Override
                        public void onEvent(@Nullable QuerySnapshot snapshots, @Nullable FirebaseFirestoreException e) {
                            if (e != null || snapshots == null) {
                                if (e != null) Log.w(TAG, "Firestore listener error", e);
                                return;
                            }

                            SharedPreferences sp = getSharedPreferences(NotificationHelper.PREFS_NAME, Context.MODE_PRIVATE);
                            long currentMaxTs = sp.getLong("last_seen_notif_ts", 0L);

                            if (isInitialSnapshot.getAndSet(false)) {
                                for (DocumentSnapshot doc : snapshots.getDocuments()) {
                                    Object tsObj = doc.get("timestamp");
                                    long docTs = tsObj instanceof Number ? ((Number) tsObj).longValue() : 0L;
                                    if (docTs > currentMaxTs) {
                                        currentMaxTs = docTs;
                                    }
                                }
                                if (currentMaxTs > sp.getLong("last_seen_notif_ts", 0L)) {
                                    sp.edit().putLong("last_seen_notif_ts", currentMaxTs).apply();
                                }
                                return;
                            }

                            for (DocumentChange dc : snapshots.getDocumentChanges()) {
                                if (dc.getType() != DocumentChange.Type.ADDED) continue;
                                DocumentSnapshot doc = dc.getDocument();

                                Object tsObj = doc.get("timestamp");
                                long docTs = tsObj instanceof Number ? ((Number) tsObj).longValue() : 0L;
                                if (docTs > currentMaxTs) {
                                    currentMaxTs = docTs;
                                }

                                String target = doc.getString("target");
                                if (!NotificationHelper.isTargetForUser(target, userId, role, branch)) {
                                    continue;
                                }

                                Object readByObj = doc.get("readBy");
                                if (readByObj instanceof List && ((List<?>) readByObj).contains(userId)) {
                                    continue;
                                }

                                String title = doc.getString("title");
                                String message = doc.getString("message");
                                NotificationHelper.showNotification(getApplicationContext(), title, message, doc.getId());
                            }

                            if (currentMaxTs > sp.getLong("last_seen_notif_ts", 0L)) {
                                sp.edit().putLong("last_seen_notif_ts", currentMaxTs).apply();
                            }
                        }
                    });
        } catch (Exception e) {
            Log.e(TAG, "Failed to start Firestore notifications listener", e);
        }
    }
}
