package io.github.bluechernika.classjournal;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Collections;

public final class JournalActivity extends Activity {
    private static final String HOME = "https://appassets.androidplatform.net/-/";
    private static final int PICK_ROSTER = 71;
    private WebView journal;
    private FrameLayout frame;
    private ValueCallback<Uri[]> chooser;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        frame = new FrameLayout(this);
        journal = new WebView(this);
        frame.addView(journal, new FrameLayout.LayoutParams(-1, -1));
        setContentView(frame);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            frame.setOnApplyWindowInsetsListener((view, insets) -> {
                android.graphics.Insets edges = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(edges.left, edges.top, edges.right, edges.bottom);
                return WindowInsets.CONSUMED;
            });
            frame.requestApplyInsets();
        }
        applyTheme(false);
        WebSettings settings = journal.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        settings.setTextZoom(100);
        journal.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true; // All navigation is internal React state.
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                String url = req.getUrl().toString();
                if (url.startsWith(HOME) && req.getMethod().equals("GET")) {
                    String path = url.substring(HOME.length());
                    if (path.isEmpty()) path = "index.html";
                    if (path.matches("(assets/)?[a-zA-Z0-9_-]+[.](js|css|html|png|json|svg)")) {
                        String type = path.endsWith(".js") ? "application/javascript"
                            : path.endsWith(".css") ? "text/css"
                            : path.endsWith(".html") ? "text/html"
                            : path.endsWith(".png") ? "image/png"
                            : path.endsWith(".svg") ? "image/svg+xml" : "application/json";
                        try {
                            return new WebResourceResponse(type, type.equals("image/png") ? null : "UTF-8",
                                200, "OK", Collections.singletonMap("X-Content-Type-Options", "nosniff"),
                                getAssets().open("web/" + path));
                        } catch (IOException ignored) { }
                    }
                }
                return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                    Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
            }
        });
        journal.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                                       FileChooserParams params) {
                if (chooser != null) chooser.onReceiveValue(null);
                chooser = callback;
                Intent files = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                files.addCategory(Intent.CATEGORY_OPENABLE);
                files.setType("text/plain");
                try {
                    startActivityForResult(files, PICK_ROSTER);
                } catch (android.content.ActivityNotFoundException missing) {
                    chooser.onReceiveValue(null);
                    chooser = null;
                    Toast.makeText(JournalActivity.this, "Вставьте список в поле имён", Toast.LENGTH_LONG).show();
                }
                return true;
            }
        });
        journal.addJavascriptInterface(new Controls(), "JournalDevice");
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::navigateBack);
        }
        journal.loadUrl(HOME);
    }

    private final class Controls {
        @JavascriptInterface public void press() {
            runOnUiThread(() -> journal.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP));
        }
        @JavascriptInterface public void night(boolean dark) {
            runOnUiThread(() -> applyTheme(dark));
        }
    }

    private void applyTheme(boolean dark) {
        int base = Color.parseColor(dark ? "#101014" : "#f6f6f8");
        journal.setBackgroundColor(base);
        frame.setBackgroundColor(base);
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            int flags = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            if (c != null) c.setSystemBarsAppearance(dark ? 0 : flags, flags);
        } else {
            getWindow().setStatusBarColor(base);
            getWindow().setNavigationBarColor(base);
            getWindow().getDecorView().setSystemUiVisibility(dark ? 0 :
                View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request != PICK_ROSTER || chooser == null) return;
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        chooser.onReceiveValue(uri != null && "content".equals(uri.getScheme()) ? new Uri[]{uri} : null);
        chooser = null;
    }

    private void navigateBack() {
        journal.evaluateJavascript("window.dispatchEvent(new Event('journalback',{cancelable:true}))",
            unhandled -> { if ("true".equals(unhandled)) moveTaskToBack(true); });
    }

    @Override public void onBackPressed() { navigateBack(); }
    @Override protected void onDestroy() {
        if (chooser != null) chooser.onReceiveValue(null);
        frame.removeView(journal);
        journal.destroy();
        super.onDestroy();
    }
}
