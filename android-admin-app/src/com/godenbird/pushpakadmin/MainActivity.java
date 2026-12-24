package com.godenbird.pushpakadmin;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.DownloadManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.speech.tts.TextToSpeech;
import android.text.InputType;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.DownloadListener;
import android.webkit.JavascriptInterface;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;
import java.util.Locale;

public class MainActivity extends Activity implements TextToSpeech.OnInitListener {

    private static final String PREFS_NAME = "pushpak_admin_prefs";
    private static final String KEY_SERVER_URL = "server_url";
    private static final String DEFAULT_LIVE_URL = "https://jafar-gb.vercel.app/admin";
    private static final String DEFAULT_LAN_URL = "http://192.168.31.241:3000/admin";
    private static final String USB_LOCAL_URL = "http://localhost:3000/admin";
    private static final int FILE_CHOOSER_REQUEST = 1001;

    private WebView webView;
    private ProgressBar progressBar;
    private LinearLayout errorOverlay;
    private TextView errorDetails;
    private ValueCallback<Uri[]> filePathCallback;
    private boolean triedFallback = false;
    private TextToSpeech tts;
    private boolean ttsReady = false;

    public class NativeBridge {
        @JavascriptInterface
        public boolean isNativeApp() {
            return true;
        }

        @JavascriptInterface
        public void speak(final String text) {
            runOnUiThread(() -> speakText(text));
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        tts = new TextToSpeech(this, this);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("#0E1714"));

        // Main WebView
        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#F5F2EC"));
        setupWebView();
        root.addView(webView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
        ));

        // Top subtle progress bar
        progressBar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progressBar.setMax(100);
        FrameLayout.LayoutParams progParams = new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                dp(3)
        );
        progParams.gravity = Gravity.TOP;
        root.addView(progressBar, progParams);

        // Offline / Connection Error Overlay
        errorOverlay = buildErrorOverlay();
        errorOverlay.setVisibility(View.GONE);
        root.addView(errorOverlay, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
        ));

        // Small discrete floating button (bottom-right) to configure Server URL / Refresh / Print
        Button menuBtn = new Button(this);
        menuBtn.setText("\u2699");
        menuBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        menuBtn.setTextColor(Color.parseColor("#DFC496"));
        menuBtn.setAllCaps(false);
        GradientDrawable pillBg = new GradientDrawable();
        pillBg.setShape(GradientDrawable.OVAL);
        pillBg.setColor(Color.parseColor("#DD0E1714"));
        pillBg.setStroke(dp(1), Color.parseColor("#C8A46B"));
        menuBtn.setBackground(pillBg);
        menuBtn.setPadding(0, 0, 0, 0);
        menuBtn.setOnClickListener(v -> showQuickMenu());

        FrameLayout.LayoutParams fabParams = new FrameLayout.LayoutParams(dp(44), dp(44));
        fabParams.gravity = Gravity.BOTTOM | Gravity.END;
        fabParams.setMargins(0, 0, dp(16), dp(20));
        root.addView(menuBtn, fabParams);

        setContentView(root);

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState);
        } else {
            loadAdminUrl(getSavedUrl(), false);
        }
    }

    private void setupWebView() {
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setSupportZoom(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        settings.setUserAgentString(settings.getUserAgentString() + " PushpakAdminApp/1.0");
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            settings.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        }

        CookieManager cookies = CookieManager.getInstance();
        cookies.setAcceptCookie(true);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            cookies.setAcceptThirdPartyCookies(webView, true);
        }

        webView.addJavascriptInterface(new NativeBridge(), "PushpakAndroid");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                progressBar.setVisibility(View.VISIBLE);
                errorOverlay.setVisibility(View.GONE);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                progressBar.setVisibility(View.GONE);
                CookieManager.getInstance().flush();
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String scheme = uri.getScheme();
                if ("tel".equals(scheme) || "mailto".equals(scheme)) {
                    startActivity(new Intent(Intent.ACTION_VIEW, uri));
                    return true;
                }
                return false;
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (!request.isForMainFrame()) return;
                String failing = request.getUrl() != null ? request.getUrl().toString() : "";
                // Automatic fallback only if trying the local Wi-Fi IP
                if (!triedFallback && failing.startsWith(DEFAULT_LAN_URL.replace("/admin", ""))) {
                    triedFallback = true;
                    Toast.makeText(MainActivity.this, "Trying live cloud server...", Toast.LENGTH_SHORT).show();
                    view.loadUrl(DEFAULT_LIVE_URL);
                    return;
                }
                errorDetails.setText("Could not connect to:\n" + failing + "\n\nCheck your internet connection and tap Retry or Use Live Cloud.");
                errorOverlay.setVisibility(View.VISIBLE);
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int newProgress) {
                progressBar.setProgress(newProgress);
                if (newProgress >= 100) progressBar.setVisibility(View.GONE);
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (filePathCallback != null) filePathCallback.onReceiveValue(null);
                filePathCallback = callback;
                try {
                    startActivityForResult(params.createIntent(), FILE_CHOOSER_REQUEST);
                } catch (Exception e) {
                    filePathCallback = null;
                    Toast.makeText(MainActivity.this, "Unable to open file picker", Toast.LENGTH_SHORT).show();
                    return false;
                }
                return true;
            }
        });

        webView.setDownloadListener(new DownloadListener() {
            @Override
            public void onDownloadStart(String url, String userAgent, String contentDisposition, String mimetype, long contentLength) {
                try {
                    DownloadManager.Request req = new DownloadManager.Request(Uri.parse(url));
                    req.setMimeType(mimetype);
                    String cookie = CookieManager.getInstance().getCookie(url);
                    if (cookie != null) req.addRequestHeader("cookie", cookie);
                    req.addRequestHeader("User-Agent", userAgent);
                    String fileName = URLUtil.guessFileName(url, contentDisposition, mimetype);
                    req.setTitle(fileName);
                    req.setDescription("Downloading from Pushpak Admin");
                    req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                    req.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName);
                    DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
                    if (dm != null) dm.enqueue(req);
                    Toast.makeText(MainActivity.this, "Downloading " + fileName, Toast.LENGTH_SHORT).show();
                } catch (Exception e) {
                    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                }
            }
        });
    }

    private LinearLayout buildErrorOverlay() {
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        layout.setGravity(Gravity.CENTER);
        layout.setBackgroundColor(Color.parseColor("#0E1714"));
        layout.setPadding(dp(32), dp(32), dp(32), dp(32));

        TextView brand = new TextView(this);
        brand.setText("PUSHPAK ADMIN");
        brand.setTextColor(Color.parseColor("#DFC496"));
        brand.setTextSize(TypedValue.COMPLEX_UNIT_SP, 22);
        brand.setGravity(Gravity.CENTER);
        layout.addView(brand);

        TextView sub = new TextView(this);
        sub.setText("Golden Bird Hotel Pushpak");
        sub.setTextColor(Color.parseColor("#C8A46B"));
        sub.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        sub.setGravity(Gravity.CENTER);
        sub.setPadding(0, dp(4), 0, dp(20));
        layout.addView(sub);

        errorDetails = new TextView(this);
        errorDetails.setTextColor(Color.parseColor("#E5E0D5"));
        errorDetails.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        errorDetails.setGravity(Gravity.CENTER);
        errorDetails.setPadding(0, 0, 0, dp(24));
        layout.addView(errorDetails);

        Button retryBtn = createStyledButton("Retry Connection", "#C8A46B", "#0E1714");
        retryBtn.setOnClickListener(v -> loadAdminUrl(getSavedUrl(), false));
        layout.addView(retryBtn, btnParams());

        Button liveBtn = createStyledButton("Use Live Cloud (jafar-gb)", "#1D3B2F", "#FDFBF7");
        liveBtn.setOnClickListener(v -> {
            saveUrl(DEFAULT_LIVE_URL);
            loadAdminUrl(DEFAULT_LIVE_URL, true);
        });
        layout.addView(liveBtn, btnParams());

        Button customBtn = createStyledButton("Set Custom Server URL", "transparent", "#DFC496");
        customBtn.setOnClickListener(v -> showServerUrlDialog());
        layout.addView(customBtn, btnParams());

        return layout;
    }

    private Button createStyledButton(String label, String bgHex, String textHex) {
        Button btn = new Button(this);
        btn.setText(label);
        btn.setTextColor(Color.parseColor(textHex));
        btn.setAllCaps(false);
        btn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        GradientDrawable bg = new GradientDrawable();
        bg.setCornerRadius(dp(24));
        if ("transparent".equals(bgHex)) {
            bg.setColor(Color.TRANSPARENT);
            bg.setStroke(dp(1), Color.parseColor("#C8A46B"));
        } else {
            bg.setColor(Color.parseColor(bgHex));
        }
        btn.setBackground(bg);
        btn.setPadding(dp(24), dp(10), dp(24), dp(10));
        return btn;
    }

    private LinearLayout.LayoutParams btnParams() {
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(dp(280), LinearLayout.LayoutParams.WRAP_CONTENT);
        p.setMargins(0, dp(6), 0, dp(6));
        return p;
    }

    private void showQuickMenu() {
        String[] options = new String[]{
                "Reload Dashboard",
                "Open Live Orders",
                "Open QR Studio",
                "Open Rooms",
                "Open Roles & Team",
                "Test Voice Alert",
                "Print Current Page / PDF",
                "Switch Server URL"
        };
        new AlertDialog.Builder(this)
                .setTitle("Pushpak Admin")
                .setItems(options, (dialog, which) -> {
                    String base = getBaseOrigin();
                    if (which == 0) webView.reload();
                    else if (which == 1) webView.loadUrl(base + "/admin/orders");
                    else if (which == 2) webView.loadUrl(base + "/admin/qr-codes");
                    else if (which == 3) webView.loadUrl(base + "/admin/rooms");
                    else if (which == 4) webView.loadUrl(base + "/admin/roles");
                    else if (which == 5) speakText("New one order received.");
                    else if (which == 6) printCurrentPage();
                    else if (which == 7) showServerUrlDialog();
                })
                .show();
    }

    @Override
    public void onInit(int status) {
        if (status == TextToSpeech.SUCCESS) {
            int res = tts.setLanguage(new Locale("en", "IN"));
            if (res == TextToSpeech.LANG_MISSING_DATA || res == TextToSpeech.LANG_NOT_SUPPORTED) {
                tts.setLanguage(Locale.US);
            }
            tts.setSpeechRate(0.95f);
            tts.setPitch(1.02f);
            ttsReady = true;
        }
    }

    private void speakText(String text) {
        if (tts != null && ttsReady) {
            tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "pushpak_order_" + System.currentTimeMillis());
        } else {
            Toast.makeText(this, text, Toast.LENGTH_LONG).show();
        }
    }

    @Override
    protected void onDestroy() {
        if (tts != null) {
            tts.stop();
            tts.shutdown();
        }
        super.onDestroy();
    }

    private void printCurrentPage() {
        PrintManager pm = (PrintManager) getSystemService(Context.PRINT_SERVICE);
        if (pm == null) return;
        PrintDocumentAdapter adapter = webView.createPrintDocumentAdapter("Pushpak-Admin");
        pm.print("Pushpak Admin Sheet", adapter, new PrintAttributes.Builder().build());
    }

    private void showServerUrlDialog() {
        final EditText input = new EditText(this);
        input.setInputType(InputType.TYPE_TEXT_VARIATION_URI);
        input.setText(getSavedUrl());
        input.setHint("https://your-hotel.vercel.app/admin");
        input.setPadding(dp(20), dp(16), dp(20), dp(16));

        new AlertDialog.Builder(this)
                .setTitle("Admin Server URL")
                .setMessage("Use Wi-Fi LAN IP for local testing, localhost for USB, or your live HTTPS domain once deployed.")
                .setView(input)
                .setPositiveButton("Connect", (d, w) -> {
                    String val = input.getText().toString().trim();
                    if (!val.isEmpty()) {
                        if (!val.startsWith("http://") && !val.startsWith("https://")) {
                            val = "https://" + val;
                        }
                        saveUrl(val);
                        loadAdminUrl(val, true);
                    }
                })
                .setNeutralButton("Reset Live Cloud", (d, w) -> {
                    saveUrl(DEFAULT_LIVE_URL);
                    loadAdminUrl(DEFAULT_LIVE_URL, true);
                })
                .setNegativeButton("Cancel", null)
                .show();
    }

    private void loadAdminUrl(String url, boolean skipFallback) {
        triedFallback = skipFallback;
        errorOverlay.setVisibility(View.GONE);
        webView.loadUrl(url);
    }

    private String getSavedUrl() {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        String saved = prefs.getString(KEY_SERVER_URL, DEFAULT_LIVE_URL);
        // Auto-migrate stale old Vercel domain or localhost to the live domain
        if (saved.contains("hotel-website-delta-one.vercel.app")
                || saved.startsWith("http://192.168.31.241")
                || saved.startsWith("http://localhost:3000")) {
            saveUrl(DEFAULT_LIVE_URL);
            return DEFAULT_LIVE_URL;
        }
        return saved;
    }

    private String getBaseOrigin() {
        Uri uri = Uri.parse(getSavedUrl());
        String port = uri.getPort() > 0 ? ":" + uri.getPort() : "";
        return uri.getScheme() + "://" + uri.getHost() + port;
    }

    private void saveUrl(String url) {
        getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
                .edit()
                .putString(KEY_SERVER_URL, url)
                .apply();
    }

    private int dp(int value) {
        return (int) TypedValue.applyDimension(
                TypedValue.COMPLEX_UNIT_DIP, value, getResources().getDisplayMetrics()
        );
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == FILE_CHOOSER_REQUEST && filePathCallback != null) {
            Uri[] results = null;
            if (resultCode == Activity.RESULT_OK && data != null) {
                if (data.getClipData() != null) {
                    int count = data.getClipData().getItemCount();
                    results = new Uri[count];
                    for (int i = 0; i < count; i++) results[i] = data.getClipData().getItemAt(i).getUri();
                } else if (data.getData() != null) {
                    results = new Uri[]{data.getData()};
                }
            }
            filePathCallback.onReceiveValue(results);
            filePathCallback = null;
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    @Override
    public void onBackPressed() {
        if (webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        webView.saveState(outState);
    }
}
