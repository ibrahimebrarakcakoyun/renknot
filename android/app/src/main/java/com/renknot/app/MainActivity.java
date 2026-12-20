package com.renknot.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlarmManager;
import android.app.Dialog;
import android.app.PendingIntent;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.Message;
import android.provider.Settings;
import android.speech.RecognizerIntent;
import android.view.Gravity;
import android.util.Base64;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.lang.ref.WeakReference;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;
import org.json.JSONArray;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {

    private static final String ALARM_PREFS_NAME = "renknot_alarm_prefs";
    private static final String ALARM_IDS_KEY = "scheduled_alarm_ids";
    private static final int REQ_POST_NOTIFICATIONS = 9001;
    private static volatile WeakReference<MainActivity> activeInstanceRef = null;

    public static void notifyBgVoiceQueued() {
        MainActivity inst = activeInstanceRef != null ? activeInstanceRef.get() : null;
        if (inst == null || inst.bridge == null || inst.bridge.getWebView() == null) {
            return;
        }
        inst.bridge.getWebView().post(() ->
            inst.bridge.getWebView().evaluateJavascript(
                "window.dispatchEvent(new CustomEvent('renknot:bg-voice-queued'));",
                null
            )
        );
    }

    private String cleanUserAgent = "";
    private Dialog activeAuthDialog = null;
    private volatile String pendingLaunchJson = null;
    private volatile File pendingUpdateApkFile = null;
    private final AtomicBoolean updateDownloadActive = new AtomicBoolean(false);
    private final ConcurrentHashMap<String, FileOutputStream> attachmentStreams = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, File> attachmentFiles = new ConcurrentHashMap<>();

    private final ActivityResultLauncher<Intent> speechLauncher = registerForActivityResult(
        new ActivityResultContracts.StartActivityForResult(),
        result -> {
            if (result.getResultCode() == Activity.RESULT_OK && result.getData() != null) {
                ArrayList<String> matches = result.getData().getStringArrayListExtra(
                    RecognizerIntent.EXTRA_RESULTS
                );
                String text = (matches != null && !matches.isEmpty() && matches.get(0) != null)
                    ? matches.get(0).trim()
                    : "";
                deliverSpeechResult(text, null);
            } else if (result.getResultCode() == Activity.RESULT_CANCELED) {
                deliverSpeechResult(null, "Sesli yazdırma iptal edildi.");
            } else {
                deliverSpeechResult(null, "Konuşma tanınamadı.");
            }
        }
    );

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        activeInstanceRef = new WeakReference<>(this);

        ReminderAlarmReceiver.ensureChannel(this);
        QuickVoiceBackgroundService.ensureChannel(this);
        captureLaunchIntent(getIntent(), false);

        boolean initialDark =
            (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) ==
            Configuration.UI_MODE_NIGHT_YES;
        applySystemBarTheme(initialDark);

        View contentView = findViewById(android.R.id.content);
        if (contentView != null) {
            ViewCompat.setOnApplyWindowInsetsListener(contentView, (v, windowInsets) -> {
                int mask =
                    WindowInsetsCompat.Type.systemBars() |
                    WindowInsetsCompat.Type.displayCutout();
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    mask |= WindowInsetsCompat.Type.ime();
                }
                Insets bars = windowInsets.getInsets(mask);
                v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return WindowInsetsCompat.CONSUMED;
            });
            ViewCompat.requestApplyInsets(contentView);
        }

        if (this.bridge == null || this.bridge.getWebView() == null) {
            return;
        }

        WebView mainWebView = this.bridge.getWebView();
        WebSettings settings = mainWebView.getSettings();
        settings.setSupportMultipleWindows(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(true);

        // Strip WebView "; wv" token so Google's own sign-in screen opens cleanly inside the app
        cleanUserAgent = sanitizeUserAgent(settings.getUserAgentString());
        settings.setUserAgentString(cleanUserAgent);

        CookieManager cookieManager = CookieManager.getInstance();
        cookieManager.setAcceptCookie(true);
        cookieManager.setAcceptThirdPartyCookies(mainWebView, true);

        mainWebView.addJavascriptInterface(new AndroidOAuthBridge(), "RenkNotAndroidAuth");
        mainWebView.addJavascriptInterface(new AndroidSpeechBridge(), "RenkNotAndroidSpeech");
        mainWebView.addJavascriptInterface(new AndroidLaunchBridge(), "RenkNotAndroidLaunch");
        mainWebView.addJavascriptInterface(new AndroidAlarmBridge(), "RenkNotAndroidAlarm");
        mainWebView.addJavascriptInterface(new AndroidSystemBridge(), "RenkNotAndroidSystem");
        mainWebView.addJavascriptInterface(new AndroidUpdaterBridge(), "RenkNotAndroidUpdater");

        mainWebView.setWebChromeClient(new BridgeWebChromeClient(this.bridge) {
            @Override
            public boolean onCreateWindow(
                WebView view,
                boolean isDialog,
                boolean isUserGesture,
                Message resultMsg
            ) {
                if (resultMsg == null || !(resultMsg.obj instanceof WebView.WebViewTransport)) {
                    return false;
                }

                Dialog dialog = createAuthDialog("Google Hesabı Bağla", null);
                WebView popupWebView = (WebView) dialog.findViewById(android.R.id.custom);
                if (popupWebView == null) {
                    return false;
                }

                popupWebView.setWebViewClient(new WebViewClient() {
                    @Override
                    public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest request) {
                        Uri uri = request != null ? request.getUrl() : null;
                        String target = uri != null ? uri.toString() : "";
                        String host = uri != null && uri.getHost() != null
                            ? uri.getHost().toLowerCase()
                            : "";
                        boolean isAuthHost =
                            host.equals("accounts.google.com") ||
                            host.endsWith(".google.com") ||
                            host.endsWith(".firebaseapp.com") ||
                            host.endsWith(".web.app");
                        if (!target.isEmpty() && !isAuthHost) {
                            openUrlExternally(target);
                            if (dialog.isShowing()) {
                                dialog.dismiss();
                            }
                            return true;
                        }
                        return false;
                    }
                });

                popupWebView.setWebChromeClient(new WebChromeClient() {
                    @Override
                    public void onCloseWindow(WebView window) {
                        if (dialog.isShowing()) {
                            dialog.dismiss();
                        }
                    }
                });

                WebView.WebViewTransport transport = (WebView.WebViewTransport) resultMsg.obj;
                transport.setWebView(popupWebView);
                resultMsg.sendToTarget();

                dialog.show();
                return true;
            }
        });

        getOnBackPressedDispatcher().addCallback(
            this,
            new OnBackPressedCallback(true) {
                @Override
                public void handleOnBackPressed() {
                    if (bridge == null || bridge.getWebView() == null) {
                        setEnabled(false);
                        getOnBackPressedDispatcher().onBackPressed();
                        setEnabled(true);
                        return;
                    }
                    bridge.getWebView().evaluateJavascript(
                        "(function(){ try { return window.__renknotHandleAndroidBack ? Boolean(window.__renknotHandleAndroidBack()) : false; } catch(e) { return false; } })()",
                        value -> {
                            if ("true".equals(value)) {
                                return;
                            }
                            setEnabled(false);
                            getOnBackPressedDispatcher().onBackPressed();
                            setEnabled(true);
                        }
                    );
                }
            }
        );
    }

    @Override
    public void onResume() {
        super.onResume();
        activeInstanceRef = new WeakReference<>(this);
        if (pendingUpdateApkFile != null && pendingUpdateApkFile.exists()) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || getPackageManager().canRequestPackageInstalls()) {
                File readyFile = pendingUpdateApkFile;
                pendingUpdateApkFile = null;
                launchApkInstaller(readyFile);
            }
        }
        if (this.bridge != null && this.bridge.getWebView() != null) {
            this.bridge.getWebView().post(() -> {
                if (this.bridge != null && this.bridge.getWebView() != null) {
                    this.bridge.getWebView().evaluateJavascript(
                        "window.dispatchEvent(new Event('renknot:app-resume'));",
                        null
                    );
                }
            });
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private Dialog createAuthDialog(String headerTitle, Runnable onUserCancel) {
        Dialog authDialog = new Dialog(
            MainActivity.this,
            android.R.style.Theme_DeviceDefault_Light_NoActionBar
        );

        LinearLayout root = new LinearLayout(MainActivity.this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.parseColor("#FAF8F5"));
        root.setLayoutParams(new ViewGroup.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        ));

        // Respect status bar and navigation bar insets so header/footer never collide with system bars
        ViewCompat.setOnApplyWindowInsetsListener(root, (v, insets) -> {
            Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars());
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            return insets;
        });

        LinearLayout topBar = new LinearLayout(MainActivity.this);
        topBar.setOrientation(LinearLayout.HORIZONTAL);
        topBar.setGravity(Gravity.CENTER_VERTICAL);
        topBar.setBackgroundColor(Color.parseColor("#FAF8F5"));
        int padH = (int) (16 * getResources().getDisplayMetrics().density);
        int padV = (int) (10 * getResources().getDisplayMetrics().density);
        topBar.setPadding(padH, padV, padH, padV);

        TextView titleView = new TextView(MainActivity.this);
        titleView.setText(headerTitle);
        titleView.setTextColor(Color.parseColor("#1C1917"));
        titleView.setTextSize(15);
        LinearLayout.LayoutParams titleParams = new LinearLayout.LayoutParams(
            0,
            ViewGroup.LayoutParams.WRAP_CONTENT,
            1f
        );
        topBar.addView(titleView, titleParams);

        Button closeBtn = new Button(MainActivity.this);
        closeBtn.setText("Kapat");
        closeBtn.setAllCaps(false);
        closeBtn.setOnClickListener(v -> {
            if (onUserCancel != null) {
                onUserCancel.run();
            }
            if (authDialog.isShowing()) {
                authDialog.dismiss();
            }
        });
        topBar.addView(closeBtn);

        WebView popupWebView = new WebView(MainActivity.this);
        popupWebView.setId(android.R.id.custom);
        WebSettings popupSettings = popupWebView.getSettings();
        popupSettings.setJavaScriptEnabled(true);
        popupSettings.setDomStorageEnabled(true);
        popupSettings.setDatabaseEnabled(true);
        popupSettings.setJavaScriptCanOpenWindowsAutomatically(true);
        popupSettings.setSupportMultipleWindows(false);
        popupSettings.setUserAgentString(cleanUserAgent);

        CookieManager.getInstance().setAcceptThirdPartyCookies(popupWebView, true);

        LinearLayout.LayoutParams webParams = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            0,
            1f
        );
        root.addView(topBar);
        root.addView(popupWebView, webParams);
        authDialog.setContentView(root);

        Window dialogWindow = authDialog.getWindow();
        if (dialogWindow != null) {
            int dialogBarColor = Color.parseColor(
                Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? "#FAF8F5" : "#1C1917"
            );
            int dialogNavColor = Color.parseColor(
                Build.VERSION.SDK_INT >= Build.VERSION_CODES.O ? "#FAF8F5" : "#1C1917"
            );
            dialogWindow.setStatusBarColor(dialogBarColor);
            dialogWindow.setNavigationBarColor(dialogNavColor);
            WindowInsetsControllerCompat dialogCtrl = WindowCompat.getInsetsController(
                dialogWindow,
                dialogWindow.getDecorView()
            );
            if (dialogCtrl != null) {
                dialogCtrl.setAppearanceLightStatusBars(Build.VERSION.SDK_INT >= Build.VERSION_CODES.M);
                dialogCtrl.setAppearanceLightNavigationBars(Build.VERSION.SDK_INT >= Build.VERSION_CODES.O);
            }
        }

        authDialog.setOnCancelListener(d -> {
            if (onUserCancel != null) {
                onUserCancel.run();
            }
        });

        authDialog.setOnDismissListener(d -> {
            if (activeAuthDialog == authDialog) {
                activeAuthDialog = null;
            }
            popupWebView.stopLoading();
            popupWebView.destroy();
        });

        activeAuthDialog = authDialog;
        return authDialog;
    }

    private Integer parseExpiresIn(String raw) {
        if (raw == null || raw.isEmpty()) return 3600;
        try {
            int val = Integer.parseInt(raw);
            return val > 0 ? val : 3600;
        } catch (NumberFormatException ignored) {
            return 3600;
        }
    }

    private class AndroidOAuthBridge {

        @JavascriptInterface
        public void startGoogleSignIn(
            final String authUrl,
            final String redirectPrefix,
            final String expectedState
        ) {
            runOnUiThread(() -> {
                if (activeAuthDialog != null && activeAuthDialog.isShowing()) {
                    activeAuthDialog.dismiss();
                }

                final AtomicBoolean handled = new AtomicBoolean(false);

                Runnable sendCancel = () -> {
                    if (handled.compareAndSet(false, true)) {
                        deliverAuthResult(null, null, "Google giriş penceresi kapatıldı.");
                    }
                };

                final Dialog authDialog = createAuthDialog("Google Hesabı Bağla", sendCancel);
                final WebView popupWebView = authDialog.findViewById(android.R.id.custom);
                if (popupWebView == null) {
                    sendCancel.run();
                    return;
                }

                popupWebView.setWebViewClient(new WebViewClient() {
                    private boolean inspectUrl(String targetUrl) {
                        if (targetUrl == null || !targetUrl.startsWith(redirectPrefix)) {
                            return false;
                        }
                        if (!handled.compareAndSet(false, true)) {
                            return true;
                        }

                        try {
                            String queryPart = "";
                            int hashIdx = targetUrl.indexOf('#');
                            int qIdx = targetUrl.indexOf('?');
                            if (hashIdx >= 0 && hashIdx + 1 < targetUrl.length()) {
                                queryPart = targetUrl.substring(hashIdx + 1);
                            } else if (qIdx >= 0 && qIdx + 1 < targetUrl.length()) {
                                queryPart = targetUrl.substring(qIdx + 1);
                            }

                            Uri parsed = Uri.parse("https://localhost/?" + queryPart);
                            String returnedState = parsed.getQueryParameter("state");
                            String accessToken = parsed.getQueryParameter("access_token");
                            Integer expiresIn = parseExpiresIn(parsed.getQueryParameter("expires_in"));
                            String oauthError = parsed.getQueryParameter("error");

                            if (expectedState != null && !expectedState.equals(returnedState)) {
                                deliverAuthResult(null, null, "Güvenlik doğrulaması başarısız oldu. Lütfen tekrar deneyin.");
                            } else if (oauthError != null && !oauthError.isEmpty()) {
                                String msg = "access_denied".equals(oauthError)
                                    ? "Google hesap izni verilmedi."
                                    : "Google oturum hatası: " + oauthError;
                                deliverAuthResult(null, null, msg);
                            } else if (accessToken == null || accessToken.isEmpty()) {
                                deliverAuthResult(null, null, "Google erişim anahtarı alınamadı.");
                            } else {
                                deliverAuthResult(accessToken, expiresIn, null);
                            }
                        } catch (Exception ex) {
                            deliverAuthResult(null, null, "Google oturum yanıtı çözümlenemedi.");
                        }

                        if (authDialog.isShowing()) {
                            authDialog.dismiss();
                        }
                        return true;
                    }

                    @Override
                    public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                        Uri url = request != null ? request.getUrl() : null;
                        return inspectUrl(url != null ? url.toString() : null);
                    }

                    @Override
                    public void onPageStarted(WebView view, String url, Bitmap favicon) {
                        if (inspectUrl(url)) {
                            view.stopLoading();
                        }
                    }
                });

                popupWebView.setWebChromeClient(new WebChromeClient() {
                    @Override
                    public void onCloseWindow(WebView window) {
                        sendCancel.run();
                        if (authDialog.isShowing()) {
                            authDialog.dismiss();
                        }
                    }
                });

                popupWebView.loadUrl(authUrl);
                authDialog.show();
            });
        }

        @JavascriptInterface
        @SuppressLint("SetJavaScriptEnabled")
        public void trySilentGoogleSignIn(
            final String authUrl,
            final String redirectPrefix,
            final String expectedState
        ) {
            runOnUiThread(() -> {
                final AtomicBoolean handled = new AtomicBoolean(false);
                final WebView silentWebView = new WebView(MainActivity.this);
                WebSettings ws = silentWebView.getSettings();
                ws.setJavaScriptEnabled(true);
                ws.setDomStorageEnabled(true);
                ws.setDatabaseEnabled(true);
                ws.setUserAgentString(cleanUserAgent);
                CookieManager.getInstance().setAcceptThirdPartyCookies(silentWebView, true);

                final Runnable cleanup = () -> {
                    silentWebView.stopLoading();
                    silentWebView.destroy();
                };

                final Handler timeoutHandler = new Handler(Looper.getMainLooper());
                final Runnable timeoutTask = () -> {
                    if (handled.compareAndSet(false, true)) {
                        deliverAuthResult(null, null, "Sessiz oturum yenileme zaman aşımına uğradı.");
                        cleanup.run();
                    }
                };
                timeoutHandler.postDelayed(timeoutTask, 10_000L);

                silentWebView.setWebViewClient(new WebViewClient() {
                    private boolean inspectUrl(String targetUrl) {
                        if (targetUrl == null || !targetUrl.startsWith(redirectPrefix)) {
                            return false;
                        }
                        if (!handled.compareAndSet(false, true)) {
                            return true;
                        }
                        timeoutHandler.removeCallbacks(timeoutTask);

                        try {
                            String queryPart = "";
                            int hashIdx = targetUrl.indexOf('#');
                            int qIdx = targetUrl.indexOf('?');
                            if (hashIdx >= 0 && hashIdx + 1 < targetUrl.length()) {
                                queryPart = targetUrl.substring(hashIdx + 1);
                            } else if (qIdx >= 0 && qIdx + 1 < targetUrl.length()) {
                                queryPart = targetUrl.substring(qIdx + 1);
                            }

                            Uri parsed = Uri.parse("https://localhost/?" + queryPart);
                            String returnedState = parsed.getQueryParameter("state");
                            String accessToken = parsed.getQueryParameter("access_token");
                            Integer expiresIn = parseExpiresIn(parsed.getQueryParameter("expires_in"));
                            String oauthError = parsed.getQueryParameter("error");

                            if (expectedState != null && !expectedState.equals(returnedState)) {
                                deliverAuthResult(null, null, "Güvenlik doğrulaması başarısız.");
                            } else if (oauthError != null && !oauthError.isEmpty()) {
                                deliverAuthResult(null, null, "Google oturum hatası: " + oauthError);
                            } else if (accessToken == null || accessToken.isEmpty()) {
                                deliverAuthResult(null, null, "Google erişim anahtarı alınamadı.");
                            } else {
                                deliverAuthResult(accessToken, expiresIn, null);
                            }
                        } catch (Exception ex) {
                            deliverAuthResult(null, null, "Google oturum yanıtı çözümlenemedi.");
                        }

                        cleanup.run();
                        return true;
                    }

                    @Override
                    public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                        Uri url = request != null ? request.getUrl() : null;
                        return inspectUrl(url != null ? url.toString() : null);
                    }

                    @Override
                    public void onPageStarted(WebView view, String url, Bitmap favicon) {
                        if (inspectUrl(url)) {
                            view.stopLoading();
                        }
                    }
                });

                silentWebView.loadUrl(authUrl);
            });
        }
    }

    private void deliverAuthResult(String accessToken, Integer expiresIn, String errorMessage) {
        if (this.bridge == null || this.bridge.getWebView() == null) {
            return;
        }
        try {
            JSONObject payload = new JSONObject();
            if (accessToken != null) {
                payload.put("accessToken", accessToken);
            }
            if (expiresIn != null) {
                payload.put("expiresIn", expiresIn);
            }
            if (errorMessage != null) {
                payload.put("error", errorMessage);
            }
            final String js =
                "window.__renknotAndroidAuthCallback && window.__renknotAndroidAuthCallback(" +
                JSONObject.quote(payload.toString()) +
                ");";
            this.bridge.getWebView().post(() ->
                this.bridge.getWebView().evaluateJavascript(js, null)
            );
        } catch (Exception ignored) {
            // ignore JSON/WebView delivery error
        }
    }

    private class AndroidSpeechBridge {

        @JavascriptInterface
        public void startDictation() {
            runOnUiThread(() -> {
                Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                intent.putExtra(
                    RecognizerIntent.EXTRA_LANGUAGE_MODEL,
                    RecognizerIntent.LANGUAGE_MODEL_FREE_FORM
                );
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "tr-TR");
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, "tr-TR");
                intent.putExtra(
                    RecognizerIntent.EXTRA_PROMPT,
                    "Notunuza eklemek için konuşun..."
                );
                try {
                    speechLauncher.launch(intent);
                } catch (ActivityNotFoundException ex) {
                    deliverSpeechResult(
                        null,
                        "Bu cihazda Google Sesle Yazma hizmeti bulunamadı."
                    );
                }
            });
        }
    }

    private void deliverSpeechResult(String text, String errorMessage) {
        if (this.bridge == null || this.bridge.getWebView() == null) {
            return;
        }
        try {
            JSONObject payload = new JSONObject();
            if (text != null) {
                payload.put("text", text);
            }
            if (errorMessage != null) {
                payload.put("error", errorMessage);
            }
            final String js =
                "window.__renknotAndroidSpeechCallback && window.__renknotAndroidSpeechCallback(" +
                JSONObject.quote(payload.toString()) +
                ");";
            this.bridge.getWebView().post(() ->
                this.bridge.getWebView().evaluateJavascript(js, null)
            );
        } catch (Exception ignored) {
            // ignore JSON/WebView delivery error
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        captureLaunchIntent(intent, true);
    }

    private void captureLaunchIntent(Intent intent, boolean notifyWebView) {
        if (intent == null) return;
        boolean quickVoice = intent.getBooleanExtra(RenkNotQuickWidget.EXTRA_QUICK_VOICE, false);
        String preset = intent.getStringExtra(RenkNotQuickWidget.EXTRA_QUICK_PRESET);
        String openNoteId = intent.getStringExtra(RenkNotQuickWidget.EXTRA_OPEN_NOTE_ID);

        if (!quickVoice && preset == null && openNoteId == null) {
            return;
        }

        try {
            JSONObject payload = new JSONObject();
            payload.put("quickVoice", quickVoice);
            if (preset != null) {
                payload.put("preset", preset);
            }
            if (openNoteId != null) {
                payload.put("openNoteId", openNoteId);
            }
            pendingLaunchJson = payload.toString();

            if (notifyWebView && this.bridge != null && this.bridge.getWebView() != null) {
                final String js =
                    "window.__renknotPendingLaunch = " +
                    JSONObject.quote(pendingLaunchJson) +
                    "; window.dispatchEvent(new CustomEvent('renknot:native-launch'));";
                this.bridge.getWebView().post(() ->
                    this.bridge.getWebView().evaluateJavascript(js, null)
                );
            }
        } catch (Exception ignored) {
            // ignore JSON error
        }
    }

    private class AndroidLaunchBridge {

        @JavascriptInterface
        public String consumePendingLaunch() {
            String value = pendingLaunchJson;
            pendingLaunchJson = null;
            return value != null ? value : "";
        }

        @JavascriptInterface
        public String consumePendingBackgroundVoices() {
            return QuickVoiceBackgroundService.consumePendingQueueAsJson(MainActivity.this);
        }

        @JavascriptInterface
        public boolean isBackgroundVoiceRecording() {
            return QuickVoiceBackgroundService.isRecording(MainActivity.this);
        }

        @JavascriptInterface
        public void startBackgroundVoiceRecording() {
            runOnUiThread(() -> QuickVoiceBackgroundService.triggerStart(MainActivity.this));
        }

        @JavascriptInterface
        public void stopBackgroundVoiceRecording() {
            runOnUiThread(() -> {
                Intent stopIntent = new Intent(MainActivity.this, QuickVoiceBackgroundService.class);
                stopIntent.setAction(QuickVoiceBackgroundService.ACTION_STOP_AND_SAVE);
                startService(stopIntent);
            });
        }
    }

    private class AndroidAlarmBridge {

        @JavascriptInterface
        public void requestNotificationPermission() {
            if (Build.VERSION.SDK_INT >= 33) {
                runOnUiThread(() -> {
                    if (
                        ContextCompat.checkSelfPermission(
                            MainActivity.this,
                            Manifest.permission.POST_NOTIFICATIONS
                        ) != PackageManager.PERMISSION_GRANTED
                    ) {
                        ActivityCompat.requestPermissions(
                            MainActivity.this,
                            new String[] { Manifest.permission.POST_NOTIFICATIONS },
                            REQ_POST_NOTIFICATIONS
                        );
                    }
                });
            }
        }

        @JavascriptInterface
        public void syncAlarms(final String alarmsJson) {
            AlarmManager alarmManager = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
            if (alarmManager == null) return;

            SharedPreferences prefs = getSharedPreferences(ALARM_PREFS_NAME, Context.MODE_PRIVATE);
            Set<String> prevIds = prefs.getStringSet(ALARM_IDS_KEY, new HashSet<>());
            int baseFlags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                baseFlags |= PendingIntent.FLAG_IMMUTABLE;
            }

            if (prevIds != null) {
                for (String idStr : prevIds) {
                    try {
                        int reqCode = Integer.parseInt(idStr);
                        Intent cancelIntent = new Intent(MainActivity.this, ReminderAlarmReceiver.class);
                        PendingIntent pi = PendingIntent.getBroadcast(
                            MainActivity.this,
                            reqCode,
                            cancelIntent,
                            baseFlags
                        );
                        if (pi != null) {
                            alarmManager.cancel(pi);
                            pi.cancel();
                        }
                    } catch (Exception ignored) {
                        // ignore cancel failure
                    }
                }
            }

            Set<String> nextIds = new HashSet<>();
            try {
                JSONArray array = new JSONArray(alarmsJson != null ? alarmsJson : "[]");
                long nowMs = System.currentTimeMillis();

                for (int i = 0; i < array.length(); i++) {
                    JSONObject item = array.optJSONObject(i);
                    if (item == null) continue;

                    String noteId = item.optString("noteId", "");
                    String title = item.optString("title", "Sesli Hatırlatmanız Var");
                    String body = item.optString("body", "RenkNot hatırlatıcısı");
                    long triggerAtMs = item.optLong("triggerAtMs", 0L);
                    boolean soundEnabled = item.optBoolean("soundEnabled", true);

                    if (noteId.isEmpty() || triggerAtMs <= nowMs - 60_000L) {
                        continue;
                    }

                    long safeTriggerAtMs = Math.max(nowMs + 1_000L, triggerAtMs);
                    int reqCode = (noteId.hashCode() & 0x7fffffff);
                    if (reqCode == 0) reqCode = i + 500;
                    nextIds.add(String.valueOf(reqCode));

                    Intent alarmIntent = new Intent(MainActivity.this, ReminderAlarmReceiver.class);
                    alarmIntent.putExtra(ReminderAlarmReceiver.EXTRA_NOTE_ID, noteId);
                    alarmIntent.putExtra(ReminderAlarmReceiver.EXTRA_TITLE, title);
                    alarmIntent.putExtra(ReminderAlarmReceiver.EXTRA_BODY, body);
                    alarmIntent.putExtra(ReminderAlarmReceiver.EXTRA_SOUND, soundEnabled);
                    alarmIntent.putExtra(ReminderAlarmReceiver.EXTRA_NOTIFICATION_ID, reqCode);

                    PendingIntent pi = PendingIntent.getBroadcast(
                        MainActivity.this,
                        reqCode,
                        alarmIntent,
                        baseFlags
                    );

                    boolean canExact = true;
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                        canExact = alarmManager.canScheduleExactAlarms();
                    }

                    try {
                        if (canExact && Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                            alarmManager.setExactAndAllowWhileIdle(
                                AlarmManager.RTC_WAKEUP,
                                safeTriggerAtMs,
                                pi
                            );
                        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                            alarmManager.setAndAllowWhileIdle(
                                AlarmManager.RTC_WAKEUP,
                                safeTriggerAtMs,
                                pi
                            );
                        } else {
                            alarmManager.setExact(AlarmManager.RTC_WAKEUP, safeTriggerAtMs, pi);
                        }
                    } catch (SecurityException secEx) {
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                            alarmManager.setAndAllowWhileIdle(
                                AlarmManager.RTC_WAKEUP,
                                safeTriggerAtMs,
                                pi
                            );
                        }
                    }
                }
            } catch (Exception ignored) {
                // ignore JSON errors
            }

            prefs.edit().putStringSet(ALARM_IDS_KEY, nextIds).apply();
        }
    }

    private void applySystemBarTheme(boolean isDark) {
        Window window = getWindow();
        if (window == null) return;

        // Android 5.1 (API 22) always renders white status bar icons; Android 6-7 (API 23-25)
        // always render white navigation bar buttons. Use dark bar backgrounds where light
        // icon appearance is unsupported so system icons never turn invisible.
        boolean supportsLightStatus = Build.VERSION.SDK_INT >= Build.VERSION_CODES.M;
        boolean supportsLightNav = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O;

        int statusColor = Color.parseColor(
            isDark ? "#000000" : (supportsLightStatus ? "#FAFAF9" : "#1C1917")
        );
        int navColor = Color.parseColor(
            isDark ? "#000000" : (supportsLightNav ? "#FAFAF9" : "#1C1917")
        );
        int rootBgColor = Color.parseColor(isDark ? "#000000" : "#FAFAF9");

        View decorView = window.getDecorView();
        decorView.setBackgroundColor(rootBgColor);

        View contentView = findViewById(android.R.id.content);
        if (contentView != null) {
            contentView.setBackgroundColor(rootBgColor);
        }

        window.setStatusBarColor(statusColor);
        window.setNavigationBarColor(navColor);

        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, decorView);
        if (controller != null) {
            controller.setAppearanceLightStatusBars(!isDark && supportsLightStatus);
            controller.setAppearanceLightNavigationBars(!isDark && supportsLightNav);
        }
    }

    private void openUrlExternally(String url) {
        if (url == null || (!url.startsWith("https://") && !url.startsWith("http://"))) {
            return;
        }
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(intent);
        } catch (Exception ignored) {
            // ignore external URL launch failure
        }
    }

    private void launchAttachmentFile(File outFile, String safeName, String mimeType) {
        if (outFile == null || !outFile.exists()) return;
        try {
            Uri uri = FileProvider.getUriForFile(
                MainActivity.this,
                getPackageName() + ".fileprovider",
                outFile
            );
            String resolvedMime = (mimeType != null && !mimeType.trim().isEmpty())
                ? mimeType.trim()
                : "*/*";

            Intent viewIntent = new Intent(Intent.ACTION_VIEW);
            viewIntent.setDataAndType(uri, resolvedMime);
            viewIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivity(Intent.createChooser(viewIntent, safeName));
        } catch (Exception ignored) {
            try {
                Uri uri = FileProvider.getUriForFile(
                    MainActivity.this,
                    getPackageName() + ".fileprovider",
                    outFile
                );
                Intent fallback = new Intent(Intent.ACTION_VIEW);
                fallback.setDataAndType(uri, "*/*");
                fallback.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                startActivity(Intent.createChooser(fallback, safeName));
            } catch (Exception ignoredInner) {
                // ignore if no app can open file
            }
        }
    }

    private void openAttachmentFile(String fileName, String mimeType, String dataUrl) {
        if (dataUrl == null || dataUrl.isEmpty()) return;
        try {
            String base64Part = dataUrl;
            int commaIdx = dataUrl.indexOf(',');
            if (commaIdx >= 0 && commaIdx + 1 < dataUrl.length()) {
                base64Part = dataUrl.substring(commaIdx + 1);
            }
            byte[] bytes = Base64.decode(base64Part, Base64.DEFAULT);

            String safeName = (fileName != null && !fileName.trim().isEmpty())
                ? fileName.trim().replaceAll("[^a-zA-Z0-9._-]", "_")
                : ("renknot_dosya_" + System.currentTimeMillis());

            File dir = new File(getCacheDir(), "attachments");
            if (!dir.exists()) {
                //noinspection ResultOfMethodCallIgnored
                dir.mkdirs();
            }
            File outFile = new File(dir, safeName);
            try (FileOutputStream fos = new FileOutputStream(outFile)) {
                fos.write(bytes);
                fos.flush();
            }

            launchAttachmentFile(outFile, safeName, mimeType);
        } catch (Exception ignored) {
            // ignore write error
        }
    }

    private class AndroidSystemBridge {

        @JavascriptInterface
        public void setTheme(final boolean isDark) {
            runOnUiThread(() -> applySystemBarTheme(isDark));
        }

        @JavascriptInterface
        public void openExternalUrl(final String url) {
            runOnUiThread(() -> openUrlExternally(url));
        }

        @JavascriptInterface
        public void openAttachment(
            final String fileName,
            final String mimeType,
            final String dataUrl
        ) {
            runOnUiThread(() -> openAttachmentFile(fileName, mimeType, dataUrl));
        }

        @JavascriptInterface
        public String beginAttachmentWrite(final String fileName) {
            try {
                String safeName = (fileName != null && !fileName.trim().isEmpty())
                    ? fileName.trim().replaceAll("[^a-zA-Z0-9._-]", "_")
                    : ("renknot_dosya_" + System.currentTimeMillis());
                File dir = new File(getCacheDir(), "attachments");
                if (!dir.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    dir.mkdirs();
                }
                File outFile = new File(dir, safeName);
                FileOutputStream fos = new FileOutputStream(outFile);
                String handle = UUID.randomUUID().toString();
                attachmentStreams.put(handle, fos);
                attachmentFiles.put(handle, outFile);
                return handle;
            } catch (Exception ex) {
                return "";
            }
        }

        @JavascriptInterface
        public boolean appendAttachmentChunk(final String handle, final String base64Chunk) {
            FileOutputStream fos = handle != null ? attachmentStreams.get(handle) : null;
            if (fos == null || base64Chunk == null) return false;
            try {
                byte[] bytes = Base64.decode(base64Chunk, Base64.DEFAULT);
                fos.write(bytes);
                return true;
            } catch (Exception ex) {
                return false;
            }
        }

        @JavascriptInterface
        public void finishAttachmentOpen(
            final String handle,
            final String fileName,
            final String mimeType
        ) {
            if (handle == null) return;
            FileOutputStream fos = attachmentStreams.remove(handle);
            File outFile = attachmentFiles.remove(handle);
            if (fos != null) {
                try {
                    fos.flush();
                    fos.close();
                } catch (Exception ignored) {
                    // ignore close error
                }
            }
            if (outFile != null && outFile.exists()) {
                String safeName = (fileName != null && !fileName.trim().isEmpty())
                    ? fileName.trim().replaceAll("[^a-zA-Z0-9._-]", "_")
                    : outFile.getName();
                runOnUiThread(() -> launchAttachmentFile(outFile, safeName, mimeType));
            }
        }
    }

    private void deliverUpdateProgress(
        String status,
        int percent,
        long downloadedBytes,
        long totalBytes,
        String message
    ) {
        if (this.bridge == null || this.bridge.getWebView() == null) return;
        try {
            JSONObject payload = new JSONObject();
            payload.put("status", status);
            payload.put("percent", percent);
            payload.put("downloadedBytes", downloadedBytes);
            payload.put("totalBytes", totalBytes);
            if (message != null) {
                payload.put("message", message);
            }
            final String js =
                "window.__renknotUpdateProgress && window.__renknotUpdateProgress(" +
                JSONObject.quote(payload.toString()) +
                ");";
            this.bridge.getWebView().post(() ->
                this.bridge.getWebView().evaluateJavascript(js, null)
            );
        } catch (Exception ignored) {
            // ignore WebView JS callback error
        }
    }

    private void launchApkInstaller(File apkFile) {
        if (apkFile == null || !apkFile.exists()) return;
        try {
            Uri uri = FileProvider.getUriForFile(
                MainActivity.this,
                getPackageName() + ".fileprovider",
                apkFile
            );
            Intent installIntent = new Intent(Intent.ACTION_VIEW);
            installIntent.setDataAndType(uri, "application/vnd.android.package-archive");
            installIntent.addFlags(
                Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK
            );
            startActivity(installIntent);
            deliverUpdateProgress(
                "installing",
                100,
                apkFile.length(),
                apkFile.length(),
                "APK kurulum ekranı açıldı."
            );
        } catch (Exception ex) {
            deliverUpdateProgress(
                "error",
                0,
                0,
                0,
                "APK kurulum ekranı açılamadı: " + ex.getMessage()
            );
        }
    }

    private void installOrRequestApkPermission(File apkFile) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !getPackageManager().canRequestPackageInstalls()) {
            pendingUpdateApkFile = apkFile;
            deliverUpdateProgress(
                "permission_required",
                100,
                apkFile.length(),
                apkFile.length(),
                "APK kurulumu için 'Bu kaynaktan uygulamalara izin ver' ayarını açın; geri döndüğünüzde kurulum başlayacaktır."
            );
            try {
                Intent permIntent = new Intent(
                    Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:" + getPackageName())
                );
                permIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(permIntent);
            } catch (Exception ex) {
                deliverUpdateProgress(
                    "error",
                    0,
                    0,
                    0,
                    "Bilinmeyen kaynak izni ekranı açılamadı."
                );
            }
            return;
        }
        launchApkInstaller(apkFile);
    }

    private static boolean isAllowedGitHubDownloadUrl(String rawUrl) {
        if (rawUrl == null || !rawUrl.startsWith("https://")) return false;
        try {
            String host = Uri.parse(rawUrl).getHost();
            if (host == null) return false;
            String lower = host.toLowerCase();
            return (
                lower.equals("github.com") ||
                lower.endsWith(".github.com") ||
                lower.endsWith(".githubusercontent.com")
            );
        } catch (Exception ex) {
            return false;
        }
    }

    private class AndroidUpdaterBridge {

        @JavascriptInterface
        public String getAppVersion() {
            try {
                PackageInfo info = getPackageManager().getPackageInfo(getPackageName(), 0);
                long code = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                    ? info.getLongVersionCode()
                    : info.versionCode;
                JSONObject obj = new JSONObject();
                obj.put("versionName", info.versionName != null ? info.versionName : "1.0.0");
                obj.put("versionCode", code);
                return obj.toString();
            } catch (Exception ex) {
                return "{\"versionName\":\"1.0.0\",\"versionCode\":1}";
            }
        }

        @JavascriptInterface
        public void downloadAndInstallApk(final String apkUrl, final String fileName) {
            if (!isAllowedGitHubDownloadUrl(apkUrl)) {
                deliverUpdateProgress("error", 0, 0, 0, "Geçersiz GitHub indirme adresi.");
                return;
            }
            if (!updateDownloadActive.compareAndSet(false, true)) {
                return;
            }

            deliverUpdateProgress("downloading", 0, 0, 0, "GitHub'dan APK indiriliyor...");

            new Thread(() -> {
                HttpURLConnection conn = null;
                try {
                    String currentUrl = apkUrl;
                    for (int hops = 0; hops < 6; hops++) {
                        conn = (HttpURLConnection) new URL(currentUrl).openConnection();
                        conn.setInstanceFollowRedirects(false);
                        conn.setConnectTimeout(15_000);
                        conn.setReadTimeout(60_000);
                        conn.setRequestProperty("User-Agent", "RenkNot-Android-Updater");
                        int code = conn.getResponseCode();
                        if (code >= 300 && code < 400) {
                            String next = conn.getHeaderField("Location");
                            conn.disconnect();
                            if (next == null || !isAllowedGitHubDownloadUrl(next)) {
                                throw new Exception("Güvenli yönlendirme doğrulanamadı.");
                            }
                            currentUrl = next;
                            continue;
                        }
                        if (code < 200 || code >= 300) {
                            throw new Exception("Kurulum paketi indirilemedi (HTTP " + code + ").");
                        }
                        break;
                    }

                    if (conn == null) {
                        throw new Exception("Bağlantı kurulamadı.");
                    }

                    long totalBytes = conn.getContentLengthLong();
                    String safeName = (fileName != null && !fileName.trim().isEmpty())
                        ? fileName.trim().replaceAll("[^a-zA-Z0-9._-]", "_")
                        : "RenkNot-Guncelleme.apk";
                    if (!safeName.endsWith(".apk")) {
                        safeName = safeName + ".apk";
                    }

                    File updateDir = new File(getCacheDir(), "updates");
                    if (!updateDir.exists()) {
                        //noinspection ResultOfMethodCallIgnored
                        updateDir.mkdirs();
                    }
                    File outFile = new File(updateDir, safeName);

                    long downloaded = 0;
                    long lastNotifyAt = 0;
                    byte[] buffer = new byte[32 * 1024];
                    try (
                        InputStream in = conn.getInputStream();
                        FileOutputStream fos = new FileOutputStream(outFile)
                    ) {
                        int read;
                        while ((read = in.read(buffer)) != -1) {
                            fos.write(buffer, 0, read);
                            downloaded += read;
                            long now = System.currentTimeMillis();
                            if (now - lastNotifyAt > 250) {
                                lastNotifyAt = now;
                                int pct = totalBytes > 0
                                    ? (int) Math.min(99, (downloaded * 100L) / totalBytes)
                                    : 0;
                                deliverUpdateProgress(
                                    "downloading",
                                    pct,
                                    downloaded,
                                    totalBytes,
                                    "APK indiriliyor..."
                                );
                            }
                        }
                        fos.flush();
                    }

                    runOnUiThread(() -> installOrRequestApkPermission(outFile));
                } catch (Exception ex) {
                    deliverUpdateProgress(
                        "error",
                        0,
                        0,
                        0,
                        ex.getMessage() != null ? ex.getMessage() : "APK güncellenemedi."
                    );
                } finally {
                    if (conn != null) {
                        conn.disconnect();
                    }
                    updateDownloadActive.set(false);
                }
            }).start();
        }
    }

    private static String sanitizeUserAgent(String ua) {
        if (ua == null) return "";
        return ua.replace("; wv)", ")").replace(" wv)", ")");
    }
}
