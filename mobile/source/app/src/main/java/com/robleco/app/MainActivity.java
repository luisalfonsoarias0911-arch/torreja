package com.robleco.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.print.PrintManager;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;

public class MainActivity extends Activity {

    private static final String APP_HOST = "192.168.0.115";
    private static final int APP_PORT = 3000;
    private static final String APP_PATH = "/";
    private static final String APP_URL = "http://" + APP_HOST + ":" + APP_PORT + APP_PATH;
    private static final String FALLBACK_URL = APP_URL + "?offline=1";
    private static final long FALLBACK_TIMEOUT_MS = 6000L;
    private static final int FILE_CHOOSER_REQUEST = 4001;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable fallbackRunnable = new Runnable() {
        @Override
        public void run() {
            fallbackToLocal();
        }
    };

    private WebView webView;
    private WebView printView;
    private ValueCallback<Uri[]> filePathCallback;
    private boolean offlineMode = false;
    private boolean fallbackNotified = false;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        configureWindow();

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#F4EEE5"));

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        settings.setMediaPlaybackRequiresUserGesture(false);

        webView.addJavascriptInterface(new PrintBridge(), "AndroidBridge");
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (offlineMode) {
                    if (APP_HOST.equals(uri.getHost())) {
                        return serveAppPath(uri.getPath());
                    }
                    return emptyResponse();
                }
                return null;
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (APP_HOST.equals(uri.getHost())) {
                    return false;
                }
                String scheme = uri.getScheme();
                if ("http".equals(scheme) || "https".equals(scheme)
                        || "mailto".equals(scheme) || "tel".equals(scheme)) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, uri));
                    } catch (ActivityNotFoundException ignored) {
                        Toast.makeText(MainActivity.this,
                                "No hay una aplicación para abrir este enlace.",
                                Toast.LENGTH_SHORT).show();
                    }
                    return true;
                }
                return false;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                handler.removeCallbacks(fallbackRunnable);
                if (offlineMode && !fallbackNotified) {
                    fallbackNotified = true;
                    Toast.makeText(MainActivity.this,
                            "Servidor local no disponible: mostrando la copia empaquetada sin datos compartidos.",
                            Toast.LENGTH_LONG).show();
                }
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) {
                    fallbackToLocal();
                }
            }

            @Override
            public void onReceivedHttpError(WebView view, WebResourceRequest request,
                                            WebResourceResponse errorResponse) {
                if (request.isForMainFrame() && errorResponse.getStatusCode() >= 400) {
                    fallbackToLocal();
                }
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                             WebChromeClient.FileChooserParams params) {
                if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                }
                filePathCallback = callback;
                Intent intent = params.createIntent();
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                try {
                    startActivityForResult(intent, FILE_CHOOSER_REQUEST);
                    return true;
                } catch (ActivityNotFoundException e) {
                    filePathCallback = null;
                    Toast.makeText(MainActivity.this,
                            "No hay una aplicación para elegir imágenes.",
                            Toast.LENGTH_LONG).show();
                    return false;
                }
            }
        });

        setContentView(webView);
        webView.loadUrl(APP_URL);
        handler.postDelayed(fallbackRunnable, FALLBACK_TIMEOUT_MS);
    }

    private void configureWindow() {
        Window window = getWindow();
        window.setStatusBarColor(Color.parseColor("#241F1A"));
        window.setNavigationBarColor(Color.parseColor("#241F1A"));
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            if (window.getInsetsController() != null) {
                window.getInsetsController().setSystemBarsAppearance(0,
                        android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                                | android.view.WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS);
            }
        } else {
            window.getDecorView().setSystemUiVisibility(0);
        }
    }

    private void fallbackToLocal() {
        if (offlineMode) return;
        offlineMode = true;
        handler.removeCallbacks(fallbackRunnable);
        if (webView != null) {
            webView.loadUrl(FALLBACK_URL);
        }
    }

    private WebResourceResponse serveAppPath(String path) {
        if (path == null) return emptyResponse();
        if (!path.startsWith(APP_PATH)) {
            return emptyResponse();
        }
        String relative = path.substring(APP_PATH.length());
        if (relative.isEmpty()) {
            relative = "index.html";
        }
        if (relative.contains("..")) {
            return emptyResponse();
        }
        try {
            InputStream stream = getAssets().open("www/" + relative);
            return new WebResourceResponse(mimeType(relative), "UTF-8", stream);
        } catch (IOException e) {
            return emptyResponse();
        }
    }

    private WebResourceResponse emptyResponse() {
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                new HashMap<String, String>(), new ByteArrayInputStream(new byte[0]));
    }

    private static String mimeType(String path) {
        String lower = path.toLowerCase();
        if (lower.endsWith(".html")) return "text/html";
        if (lower.endsWith(".css")) return "text/css";
        if (lower.endsWith(".js")) return "application/javascript";
        if (lower.endsWith(".json")) return "application/json";
        if (lower.endsWith(".svg")) return "image/svg+xml";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
        if (lower.endsWith(".webp")) return "image/webp";
        if (lower.endsWith(".ico")) return "image/x-icon";
        if (lower.endsWith(".woff2")) return "font/woff2";
        if (lower.endsWith(".woff")) return "font/woff";
        if (lower.endsWith(".ttf")) return "font/ttf";
        return "application/octet-stream";
    }

    private class PrintBridge {
        @JavascriptInterface
        public void printTicket(final String html) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    printHtml(html);
                }
            });
        }
    }

    private void printHtml(String html) {
        printView = new WebView(MainActivity.this);
        printView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(final WebView view, String url) {
                view.postDelayed(new Runnable() {
                    @Override
                    public void run() {
                        PrintManager manager = (PrintManager) getSystemService(PRINT_SERVICE);
                        if (manager != null) {
                            String jobName = getString(R.string.app_name) + " - Ticket";
                            manager.print(jobName, view.createPrintDocumentAdapter(jobName), null);
                        }
                    }
                }, 400L);
            }
        });
        printView.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == FILE_CHOOSER_REQUEST) {
            if (filePathCallback == null) {
                super.onActivityResult(requestCode, resultCode, data);
                return;
            }
            Uri[] results = null;
            if (resultCode == Activity.RESULT_OK && data != null) {
                if (data.getClipData() != null) {
                    int count = data.getClipData().getItemCount();
                    results = new Uri[count];
                    for (int i = 0; i < count; i++) {
                        results[i] = data.getClipData().getItemAt(i).getUri();
                    }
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
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onDestroy() {
        handler.removeCallbacks(fallbackRunnable);
        if (filePathCallback != null) {
            filePathCallback.onReceiveValue(null);
            filePathCallback = null;
        }
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        if (printView != null) {
            printView.destroy();
            printView = null;
        }
        super.onDestroy();
    }
}
