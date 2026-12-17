package com.renknot.app;

import android.annotation.SuppressLint;
import android.app.Dialog;
import android.graphics.Color;
import android.os.Bundle;
import android.os.Message;
import android.view.Gravity;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;

public class MainActivity extends BridgeActivity {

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
        String cleanUserAgent = sanitizeUserAgent(settings.getUserAgentString());
        settings.setUserAgentString(cleanUserAgent);

        CookieManager cookieManager = CookieManager.getInstance();
        cookieManager.setAcceptCookie(true);
        cookieManager.setAcceptThirdPartyCookies(mainWebView, true);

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

                Dialog authDialog = new Dialog(
                    MainActivity.this,
                    android.R.style.Theme_DeviceDefault_Light_NoActionBar
                );

                LinearLayout root = new LinearLayout(MainActivity.this);
                root.setOrientation(LinearLayout.VERTICAL);
                root.setLayoutParams(new ViewGroup.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT
                ));

                LinearLayout topBar = new LinearLayout(MainActivity.this);
                topBar.setOrientation(LinearLayout.HORIZONTAL);
                topBar.setGravity(Gravity.CENTER_VERTICAL);
                topBar.setBackgroundColor(Color.parseColor("#FAF8F5"));
                int padH = (int) (16 * getResources().getDisplayMetrics().density);
                int padV = (int) (10 * getResources().getDisplayMetrics().density);
                topBar.setPadding(padH, padV, padH, padV);

                TextView titleView = new TextView(MainActivity.this);
                titleView.setText("Google Hesabı Bağla");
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
                closeBtn.setOnClickListener(v -> authDialog.dismiss());
                topBar.addView(closeBtn);

                WebView popupWebView = new WebView(MainActivity.this);
                WebSettings popupSettings = popupWebView.getSettings();
                popupSettings.setJavaScriptEnabled(true);
                popupSettings.setDomStorageEnabled(true);
                popupSettings.setDatabaseEnabled(true);
                popupSettings.setJavaScriptCanOpenWindowsAutomatically(true);
                popupSettings.setSupportMultipleWindows(false);
                popupSettings.setUserAgentString(cleanUserAgent);

                cookieManager.setAcceptThirdPartyCookies(popupWebView, true);

                popupWebView.setWebViewClient(new WebViewClient() {
                    @Override
                    public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest request) {
                        // Keep OAuth flow inside the in-app Google dialog; never kick to external browser
                        return false;
                    }
                });

                popupWebView.setWebChromeClient(new WebChromeClient() {
                    @Override
                    public void onCloseWindow(WebView window) {
                        if (authDialog.isShowing()) {
                            authDialog.dismiss();
                        }
                    }
                });

                LinearLayout.LayoutParams webParams = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    0,
                    1f
                );
                root.addView(topBar);
                root.addView(popupWebView, webParams);
                authDialog.setContentView(root);

                authDialog.setOnDismissListener(d -> {
                    popupWebView.stopLoading();
                    popupWebView.destroy();
                });

                WebView.WebViewTransport transport = (WebView.WebViewTransport) resultMsg.obj;
                transport.setWebView(popupWebView);
                resultMsg.sendToTarget();

                authDialog.show();
                return true;
            }
        });
    }

    private static String sanitizeUserAgent(String ua) {
        if (ua == null) return "";
        return ua.replace("; wv)", ")").replace(" wv)", ")");
    }
}
