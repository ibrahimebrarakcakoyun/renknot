package com.renknot.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.Dialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.Message;
import android.speech.RecognizerIntent;
import android.view.Gravity;
import android.view.ViewGroup;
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
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;
import java.util.ArrayList;
import java.util.concurrent.atomic.AtomicBoolean;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {

    private String cleanUserAgent = "";
    private Dialog activeAuthDialog = null;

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
                        deliverAuthResult(null, "Google giriş penceresi kapatıldı.");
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
                            String oauthError = parsed.getQueryParameter("error");

                            if (expectedState != null && !expectedState.equals(returnedState)) {
                                deliverAuthResult(null, "Güvenlik doğrulaması başarısız oldu. Lütfen tekrar deneyin.");
                            } else if (oauthError != null && !oauthError.isEmpty()) {
                                String msg = "access_denied".equals(oauthError)
                                    ? "Google hesap izni verilmedi."
                                    : "Google oturum hatası: " + oauthError;
                                deliverAuthResult(null, msg);
                            } else if (accessToken == null || accessToken.isEmpty()) {
                                deliverAuthResult(null, "Google erişim anahtarı alınamadı.");
                            } else {
                                deliverAuthResult(accessToken, null);
                            }
                        } catch (Exception ex) {
                            deliverAuthResult(null, "Google oturum yanıtı çözümlenemedi.");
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
    }

    private void deliverAuthResult(String accessToken, String errorMessage) {
        if (this.bridge == null || this.bridge.getWebView() == null) {
            return;
        }
        try {
            JSONObject payload = new JSONObject();
            if (accessToken != null) {
                payload.put("accessToken", accessToken);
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

    private static String sanitizeUserAgent(String ua) {
        if (ua == null) return "";
        return ua.replace("; wv)", ")").replace(" wv)", ")");
    }
}
