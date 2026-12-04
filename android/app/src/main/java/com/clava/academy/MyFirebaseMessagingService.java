package com.clava.academy;

import android.content.Context;
import android.content.SharedPreferences;
import android.util.Log;
import androidx.annotation.NonNull;
import com.google.firebase.firestore.FirebaseFirestore;
import com.google.firebase.firestore.SetOptions;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.util.HashMap;
import java.util.Map;

public class MyFirebaseMessagingService extends FirebaseMessagingService {

    private static final String TAG = "MyFirebaseMsgService";

    @Override
    public void onNewToken(@NonNull String token) {
        super.onNewToken(token);
        Log.d(TAG, "Refreshed token: " + token);

        SharedPreferences sharedPreferences = getSharedPreferences(NotificationHelper.PREFS_NAME, Context.MODE_PRIVATE);
        sharedPreferences.edit().putString("fcm_token", token).apply();

        String userId = sharedPreferences.getString("user_id", null);
        if (userId != null && !userId.trim().isEmpty()) {
            try {
                Map<String, Object> data = new HashMap<>();
                data.put("fcmToken", token);
                data.put("platform", "android");
                FirebaseFirestore.getInstance()
                        .collection("users")
                        .document(userId.trim())
                        .set(data, SetOptions.merge());
            } catch (Exception e) {
                Log.w(TAG, "Failed updating refreshed token in Firestore", e);
            }
        }
    }

    @Override
    public void onMessageReceived(@NonNull RemoteMessage remoteMessage) {
        super.onMessageReceived(remoteMessage);
        Log.d(TAG, "From: " + remoteMessage.getFrom());

        String title = null;
        String body = null;
        String notifId = null;

        if (remoteMessage.getNotification() != null) {
            title = remoteMessage.getNotification().getTitle();
            body = remoteMessage.getNotification().getBody();
        }

        if (!remoteMessage.getData().isEmpty()) {
            if (title == null) title = remoteMessage.getData().get("title");
            if (body == null) body = remoteMessage.getData().get("body");
            notifId = remoteMessage.getData().get("notifId");
        }

        NotificationHelper.showNotification(this, title, body, notifId);
    }
}
