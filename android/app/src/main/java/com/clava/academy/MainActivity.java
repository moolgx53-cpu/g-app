package com.clava.academy;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.util.Log;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.annotation.NonNull;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.app.ActivityCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;
import com.google.firebase.messaging.FirebaseMessaging;
import java.util.concurrent.Executor;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {

    private WebView webView;
    private boolean bridgeAttached = false;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Check OTA crash rollback BEFORE Capacitor Bridge initializes WebView
        AppUpdater.checkAndRollbackIfNeeded(this);

        // Register plugin BEFORE super.onCreate() so its load() attaches window.Android before loadWebView()
        registerPlugin(ClavaBridgePlugin.class);
        super.onCreate(savedInstanceState);

        // Create High-Priority Notification Channel with default ringtone
        NotificationHelper.ensureChannel(this);

        // Request runtime permission for notifications on Android 13+
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                ActivityCompat.requestPermissions(this, new String[]{Manifest.permission.POST_NOTIFICATIONS}, 101);
            }
        }

        // Fallback check in case ClavaBridgePlugin.load() did not attach yet
        if (!bridgeAttached && getBridge() != null && getBridge().getWebView() != null) {
            WebView fallbackWebView = getBridge().getWebView();
            attachWebViewBridge(fallbackWebView);
            fallbackWebView.reload();
        }

        // Sync FCM token to WebView after a short delay to ensure page is loaded
        new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(this::syncFCMToken, 2000);
    }

    @Override
    public void onResume() {
        super.onResume();
        AppUpdater.resumePendingApkInstall(this);
    }

    void attachWebViewBridge(WebView wv) {
        if (wv == null) return;
        this.webView = wv;
        if (bridgeAttached) return;
        bridgeAttached = true;

        WebSettings settings = wv.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        wv.addJavascriptInterface(new WebAppInterface(), "Android");
    }

    void dispatchUpdateProgress(int percent, String status) {
        String quotedStatus = JSONObject.quote(status != null ? status : "");
        runOnUiThread(() -> {
            if (webView != null) {
                webView.evaluateJavascript(
                        "if (window.onAppUpdateProgress) { window.onAppUpdateProgress(" + percent + ", " + quotedStatus + "); }",
                        null
                );
            }
        });
    }

    void dispatchUpdateError(String message) {
        String quotedMsg = JSONObject.quote(message != null ? message : "حدث خطأ أثناء التحديث");
        runOnUiThread(() -> {
            if (webView != null) {
                webView.evaluateJavascript(
                        "if (window.onAppUpdateError) { window.onAppUpdateError(" + quotedMsg + "); }",
                        null
                );
            }
        });
    }

    private void dispatchTokenToWebView(String token) {
        if (token == null || token.isEmpty()) return;
        String quotedToken = JSONObject.quote(token);
        runOnUiThread(() -> {
            if (webView != null) {
                webView.evaluateJavascript("if (window.setAndroidToken) { window.setAndroidToken(" + quotedToken + "); }", null);
            }
        });
    }

    private void dispatchBiometricError(String message) {
        String quotedMsg = JSONObject.quote(message);
        runOnUiThread(() -> {
            if (webView != null) {
                webView.evaluateJavascript("if (window.onBiometricError) { window.onBiometricError(" + quotedMsg + "); }", null);
            }
        });
    }

    private void syncFCMToken() {
        try {
            android.content.SharedPreferences sharedPreferences =
                    getSharedPreferences(NotificationHelper.PREFS_NAME, android.content.Context.MODE_PRIVATE);
            String cachedToken = sharedPreferences.getString("fcm_token", null);
            if (cachedToken != null) {
                Log.d("MainActivity", "Found cached FCM token");
                dispatchTokenToWebView(cachedToken);
            }

            FirebaseMessaging.getInstance().getToken()
                .addOnCompleteListener(task -> {
                    if (!task.isSuccessful()) {
                        Log.w("MainActivity", "Fetching FCM registration token failed", task.getException());
                        return;
                    }
                    String token = task.getResult();
                    if (token != null && !token.isEmpty()) {
                        sharedPreferences.edit().putString("fcm_token", token).apply();
                        dispatchTokenToWebView(token);
                    }
                });
        } catch (Exception e) {
            Log.e("MainActivity", "Error syncing FCM token", e);
        }
    }

    private class WebAppInterface {
        @JavascriptInterface
        public void requestBiometricAuth() {
            runOnUiThread(() -> {
                int authenticators = BiometricManager.Authenticators.BIOMETRIC_WEAK
                        | BiometricManager.Authenticators.DEVICE_CREDENTIAL;

                BiometricManager biometricManager = BiometricManager.from(MainActivity.this);
                int canAuth = biometricManager.canAuthenticate(authenticators);
                if (canAuth != BiometricManager.BIOMETRIC_SUCCESS) {
                    dispatchBiometricError("البصمة أو قفل الشاشة غير مفعل على هذا الجهاز");
                    return;
                }

                Executor executor = ContextCompat.getMainExecutor(MainActivity.this);

                BiometricPrompt.PromptInfo promptInfo = new BiometricPrompt.PromptInfo.Builder()
                        .setTitle("تسجيل الدخول بالبصمة أو رمز الهاتف")
                        .setSubtitle("استخدم بصمة الإصبع، الباترن أو الرمز السري")
                        .setAllowedAuthenticators(authenticators)
                        .build();

                BiometricPrompt biometricPrompt = new BiometricPrompt(MainActivity.this, executor,
                        new BiometricPrompt.AuthenticationCallback() {
                            @Override
                            public void onAuthenticationSucceeded(@NonNull BiometricPrompt.AuthenticationResult result) {
                                super.onAuthenticationSucceeded(result);
                                runOnUiThread(() -> {
                                    if (webView != null) {
                                        webView.evaluateJavascript("if (window.onBiometricSuccess) { window.onBiometricSuccess(); }", null);
                                    }
                                });
                            }

                            @Override
                            public void onAuthenticationError(int errorCode, @NonNull CharSequence errString) {
                                super.onAuthenticationError(errorCode, errString);
                                if (errorCode == BiometricPrompt.ERROR_USER_CANCELED
                                        || errorCode == BiometricPrompt.ERROR_NEGATIVE_BUTTON
                                        || errorCode == BiometricPrompt.ERROR_CANCELED) {
                                    return;
                                }
                                dispatchBiometricError("تعذر التحقق بالبصمة: " + errString);
                            }

                            @Override
                            public void onAuthenticationFailed() {
                                super.onAuthenticationFailed();
                                dispatchBiometricError("البصمة غير متطابقة، حاول مرة أخرى.");
                            }
                        });

                biometricPrompt.authenticate(promptInfo);
            });
        }

        @JavascriptInterface
        public void getFCMToken() {
            syncFCMToken();
        }

        @JavascriptInterface
        public void showNotification(String title, String body, String notifId) {
            NotificationHelper.showNotification(MainActivity.this, title, body, notifId);
        }

        @JavascriptInterface
        public void setUserContext(String userId, String role, String branch) {
            ClavaApp app = ClavaApp.getInstance();
            if (app != null) {
                app.updateUserContext(userId, role, branch);
            }
        }

        @JavascriptInterface
        public void clearUserContext() {
            ClavaApp app = ClavaApp.getInstance();
            if (app != null) {
                app.clearUserContext();
            }
        }

        @JavascriptInterface
        public boolean areNotificationsEnabled() {
            return NotificationManagerCompat.from(MainActivity.this).areNotificationsEnabled();
        }

        @JavascriptInterface
        public boolean isNotificationSoundEnabled() {
            return NotificationHelper.isNotificationSoundEnabled(MainActivity.this);
        }

        @JavascriptInterface
        public void openNotificationChannelSettings() {
            runOnUiThread(() -> {
                try {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        NotificationHelper.ensureChannel(MainActivity.this);
                        Intent intent = new Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS)
                                .putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName())
                                .putExtra(Settings.EXTRA_CHANNEL_ID, NotificationHelper.CHANNEL_ID);
                        startActivity(intent);
                    } else {
                        openNotificationSettings();
                    }
                } catch (Exception e) {
                    Log.w("MainActivity", "Unable to open channel notification settings", e);
                    openNotificationSettings();
                }
            });
        }

        @JavascriptInterface
        public void openNotificationSettings() {
            runOnUiThread(() -> {
                try {
                    Intent intent;
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                                .putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName());
                    } else {
                        intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS)
                                .setData(Uri.fromParts("package", getPackageName(), null));
                    }
                    startActivity(intent);
                } catch (Exception e) {
                    Log.w("MainActivity", "Unable to open notification settings", e);
                }
            });
        }

        @JavascriptInterface
        public String getAppVersionInfo() {
            return AppUpdater.getVersionInfoJson(MainActivity.this);
        }

        @JavascriptInterface
        public void confirmOtaLoaded() {
            AppUpdater.confirmOtaLoaded(MainActivity.this);
        }

        @JavascriptInterface
        public void startOtaUpdate(String zipUrl, String version) {
            AppUpdater.downloadAndApplyOta(MainActivity.this, zipUrl, version);
        }

        @JavascriptInterface
        public void startApkUpdate(String apkUrl, String version) {
            AppUpdater.downloadAndInstallApk(MainActivity.this, apkUrl, version);
        }
    }
}
