package io.github.manik5.audiotranscription;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.*;
import java.io.IOException;
import java.io.InputStream;
import java.util.Collections;

public class MainActivity extends Activity {
    private static final String ROOT = "https://appassets.androidplatform.net/";
    private WebView web;
    private volatile Uri shared;
    private ValueCallback<Uri[]> picker;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        setContentView(web);
        if (android.os.Build.VERSION.SDK_INT >= 35) {
            View content = findViewById(android.R.id.content);
            content.setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
            content.setOnApplyWindowInsetsListener((view, insets) -> {
                android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBuiltInZoomControls(true);
        settings.setDisplayZoomControls(false);

        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true;
            }

            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (!url.toString().startsWith(ROOT)) return null;
                String path = url.getPath().substring(1);
                try {
                    if ("shared".equals(path)) {
                        Uri audio = shared;
                        if (audio == null) return missing();
                        InputStream stream = getContentResolver().openInputStream(audio);
                        if (stream == null) return missing();
                        return new WebResourceResponse("application/octet-stream", null, 200, "OK",
                            Collections.singletonMap("Cache-Control", "no-store"), stream);
                    }
                    return new WebResourceResponse(mime(path), null, getAssets().open(path));
                } catch (IOException | RuntimeException error) {
                    return missing();
                }
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                                       FileChooserParams params) {
                if (picker != null) picker.onReceiveValue(null);
                picker = callback;
                Intent select = new Intent(Intent.ACTION_OPEN_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("*/*")
                    .putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"audio/*", "application/ogg", "application/octet-stream"});
                try {
                    startActivityForResult(select, 1);
                } catch (ActivityNotFoundException error) {
                    picker.onReceiveValue(null);
                    picker = null;
                    android.widget.Toast.makeText(MainActivity.this, "Apri WhatsApp e condividi il vocale con Audio Transcription.", android.widget.Toast.LENGTH_LONG).show();
                }
                return true;
            }
        });
        open(getIntent());
    }

    private static WebResourceResponse missing() {
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", null, null);
    }

    private static String mime(String path) {
        if (path.endsWith(".js") || path.endsWith(".mjs")) return "text/javascript";
        if (path.endsWith(".wasm")) return "application/wasm";
        if (path.endsWith(".json")) return "application/json";
        if (path.endsWith(".css")) return "text/css";
        if (path.endsWith(".html")) return "text/html";
        if (path.endsWith(".woff2")) return "font/woff2";
        if (path.endsWith(".svg")) return "image/svg+xml";
        if (path.endsWith(".opus")) return "audio/ogg";
        return "application/octet-stream";
    }

    private static boolean isContent(Uri uri) {
        return uri != null && "content".equals(uri.getScheme()) && uri.getAuthority() != null;
    }

    private void open(Intent intent) {
        boolean sending = Intent.ACTION_SEND.equals(intent.getAction());
        if (sending) {
            Object value = intent.getParcelableExtra(Intent.EXTRA_STREAM);
            ClipData clip = intent.getClipData();
            Uri uri = value instanceof Uri ? (Uri) value : null;
            if (uri == null && clip != null && clip.getItemCount() > 0) uri = clip.getItemAt(0).getUri();
            shared = isContent(uri) ? uri : null;
        }
        web.loadUrl(ROOT + "index.html" + (sending ? "?shared" : ""));
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (Intent.ACTION_SEND.equals(intent.getAction())) {
            setIntent(intent);
            open(intent);
        }
    }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code == 1 && picker != null) {
            Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
            picker.onReceiveValue(isContent(uri) ? new Uri[]{uri} : null);
            picker = null;
        }
    }

    @Override protected void onDestroy() {
        if (picker != null) picker.onReceiveValue(null);
        web.destroy();
        super.onDestroy();
    }
}
