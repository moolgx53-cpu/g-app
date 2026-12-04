package com.clava.academy;

import android.content.Context;
import android.content.SharedPreferences;
import android.util.Log;
import androidx.annotation.NonNull;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import com.google.android.gms.tasks.Tasks;
import com.google.firebase.firestore.DocumentSnapshot;
import com.google.firebase.firestore.FirebaseFirestore;
import com.google.firebase.firestore.QuerySnapshot;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.concurrent.TimeUnit;

public class NotificationSyncWorker extends Worker {

    private static final String TAG = "NotificationSyncWorker";

    public NotificationSyncWorker(@NonNull Context context, @NonNull WorkerParameters workerParams) {
        super(context, workerParams);
    }

    @NonNull
    @Override
    public Result doWork() {
        Context context = getApplicationContext();
        SharedPreferences prefs = context.getSharedPreferences(NotificationHelper.PREFS_NAME, Context.MODE_PRIVATE);
        String userId = prefs.getString("user_id", null);
        String userRole = prefs.getString("user_role", null);
        String userBranch = prefs.getString("user_branch", "");
        long lastSeenTs = prefs.getLong("last_seen_notif_ts", 0L);

        if (userId == null || userId.isEmpty()) {
            return Result.success();
        }

        try {
            QuerySnapshot snapshot = Tasks.await(
                    FirebaseFirestore.getInstance()
                            .collection("notifications")
                            .whereGreaterThan("timestamp", lastSeenTs)
                            .get(),
                    20,
                    TimeUnit.SECONDS
            );

            if (snapshot == null || snapshot.isEmpty()) {
                return Result.success();
            }

            List<DocumentSnapshot> docs = new ArrayList<>(snapshot.getDocuments());
            Collections.sort(docs, new Comparator<DocumentSnapshot>() {
                @Override
                public int compare(DocumentSnapshot a, DocumentSnapshot b) {
                    long tsA = extractTimestamp(a);
                    long tsB = extractTimestamp(b);
                    return Long.compare(tsA, tsB);
                }
            });

            long maxTs = lastSeenTs;
            for (DocumentSnapshot doc : docs) {
                long docTs = extractTimestamp(doc);
                if (docTs > maxTs) {
                    maxTs = docTs;
                }

                String target = doc.getString("target");
                if (!NotificationHelper.isTargetForUser(target, userId, userRole, userBranch)) {
                    continue;
                }

                Object readByObj = doc.get("readBy");
                if (readByObj instanceof List && ((List<?>) readByObj).contains(userId)) {
                    continue;
                }

                String title = doc.getString("title");
                String message = doc.getString("message");
                NotificationHelper.showNotification(context, title, message, doc.getId());
            }

            if (maxTs > lastSeenTs) {
                prefs.edit().putLong("last_seen_notif_ts", maxTs).apply();
            }

            return Result.success();
        } catch (Exception e) {
            Log.w(TAG, "Background notification sync failed", e);
            return Result.retry();
        }
    }

    private long extractTimestamp(DocumentSnapshot doc) {
        Object tsObj = doc.get("timestamp");
        return tsObj instanceof Number ? ((Number) tsObj).longValue() : 0L;
    }
}
