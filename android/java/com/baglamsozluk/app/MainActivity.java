package com.baglamsozluk.app;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.Voice;
import android.util.Base64;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;

public class MainActivity extends Activity implements TextToSpeech.OnInitListener {
    private static final String APP_HOST = "appassets.androidplatform.net";
    private static final String APP_START_URL = "https://" + APP_HOST + "/web/index.html";

    private WebView webView;
    private TextToSpeech tts;
    private boolean ttsReady = false;
    private ExecutorService httpPool;
    private SharedPreferences prefs;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        Window window = getWindow();
        window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
        window.setStatusBarColor(Color.parseColor("#0F766E"));
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            window.setNavigationBarColor(Color.parseColor("#FFFFFF"));
            View decor = window.getDecorView();
            decor.setSystemUiVisibility(decor.getSystemUiVisibility() | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        }

        prefs = getSharedPreferences("baglam_sozluk_store", Context.MODE_PRIVATE);
        httpPool = Executors.newFixedThreadPool(4);
        tts = new TextToSpeech(this, this);

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#F7F4EE"));
        setContentView(webView);

        WebSettings ws = webView.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setDatabaseEnabled(true);
        ws.setAllowFileAccess(true);
        ws.setAllowContentAccess(true);
        ws.setMediaPlaybackRequiresUserGesture(false);
        ws.setCacheMode(WebSettings.LOAD_DEFAULT);
        ws.setBuiltInZoomControls(false);
        ws.setDisplayZoomControls(false);

        webView.setWebViewClient(new LocalAssetWebViewClient());
        webView.setWebChromeClient(new WebChromeClient());
        webView.addJavascriptInterface(new AndroidBridge(), "AndroidBridge");

        webView.loadUrl(APP_START_URL);
    }

    private String guessMimeType(String path) {
        String low = path.toLowerCase(Locale.ROOT);
        if (low.endsWith(".html") || low.endsWith(".htm")) return "text/html";
        if (low.endsWith(".css")) return "text/css";
        if (low.endsWith(".js")) return "application/javascript";
        if (low.endsWith(".json")) return "application/json";
        if (low.endsWith(".png")) return "image/png";
        if (low.endsWith(".jpg") || low.endsWith(".jpeg")) return "image/jpeg";
        if (low.endsWith(".svg")) return "image/svg+xml";
        if (low.endsWith(".ico")) return "image/x-icon";
        if (low.endsWith(".woff2")) return "font/woff2";
        return "application/octet-stream";
    }

    private byte[] readAllBytes(InputStream is) throws Exception {
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        while ((n = is.read(buf)) != -1) {
            baos.write(buf, 0, n);
        }
        return baos.toByteArray();
    }

    private byte[] loadBundledAsset(String relPath) {
        // Primary: Android AssetManager
        try (InputStream is = getAssets().open(relPath)) {
            return readAllBytes(is);
        } catch (Exception ignored) {}

        // Bulletproof fallback: read directly from APK zip (assets/<relPath>)
        ZipFile zf = null;
        try {
            zf = new ZipFile(getApplicationInfo().sourceDir);
            ZipEntry entry = zf.getEntry("assets/" + relPath);
            if (entry != null) {
                try (InputStream is = zf.getInputStream(entry)) {
                    return readAllBytes(is);
                }
            }
        } catch (Exception ignored) {
        } finally {
            if (zf != null) {
                try { zf.close(); } catch (Exception ignored) {}
            }
        }
        return null;
    }

    private class LocalAssetWebViewClient extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (uri != null && APP_HOST.equalsIgnoreCase(uri.getHost())) {
                String path = uri.getPath();
                if (path == null || path.isEmpty() || path.equals("/")) {
                    path = "web/index.html";
                } else {
                    while (path.startsWith("/")) path = path.substring(1);
                }
                if (path.contains("..")) {
                    return new WebResourceResponse("text/plain", "UTF-8", 403, "Forbidden", null, new ByteArrayInputStream(new byte[0]));
                }
                byte[] data = loadBundledAsset(path);
                if (data != null) {
                    String mime = guessMimeType(path);
                    String encoding = (mime.startsWith("text/") || mime.contains("javascript") || mime.contains("json")) ? "UTF-8" : null;
                    Map<String, String> headers = new HashMap<>();
                    headers.put("Cache-Control", "no-cache");
                    return new WebResourceResponse(mime, encoding, 200, "OK", headers, new ByteArrayInputStream(data));
                }
            }
            return super.shouldInterceptRequest(view, request);
        }
    }

    @Override
    public void onInit(int status) {
        if (status == TextToSpeech.SUCCESS) {
            ttsReady = true;
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null) {
            webView.evaluateJavascript(
                "(function(){ return window.__handleBackPress ? window.__handleBackPress() : 'exit'; })()",
                new ValueCallback<String>() {
                    @Override
                    public void onReceiveValue(String value) {
                        if (value != null && value.contains("exit")) {
                            finish();
                        }
                    }
                }
            );
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onDestroy() {
        if (tts != null) {
            try {
                tts.stop();
                tts.shutdown();
            } catch (Exception ignored) {}
        }
        if (httpPool != null) {
            httpPool.shutdownNow();
        }
        if (webView != null) {
            webView.destroy();
        }
        super.onDestroy();
    }

    private Locale resolveLocale(String langTag) {
        if (langTag != null) {
            String low = langTag.toLowerCase(Locale.ROOT).replace('_', '-');
            if (low.startsWith("en-gb")) return Locale.UK;
            if (low.startsWith("tr")) return new Locale("tr", "TR");
        }
        return Locale.US;
    }

    private boolean pickExactLanguageVoice(Locale target) {
        if (!ttsReady || tts == null) return false;
        int avail = tts.isLanguageAvailable(target);
        if (avail == TextToSpeech.LANG_MISSING_DATA || avail == TextToSpeech.LANG_NOT_SUPPORTED) {
            return false;
        }
        int setRes = tts.setLanguage(target);
        if (setRes == TextToSpeech.LANG_MISSING_DATA || setRes == TextToSpeech.LANG_NOT_SUPPORTED) {
            return false;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            try {
                Set<Voice> voices = tts.getVoices();
                if (voices != null && !voices.isEmpty()) {
                    Voice best = null;
                    String wantLang = target.getLanguage().toLowerCase(Locale.ROOT);
                    String wantCountry = target.getCountry().toLowerCase(Locale.ROOT);
                    for (Voice v : voices) {
                        if (v == null || v.getLocale() == null) continue;
                        if (v.isNetworkConnectionRequired()) continue;
                        String vLang = v.getLocale().getLanguage().toLowerCase(Locale.ROOT);
                        if (!vLang.equals(wantLang)) continue;
                        String vCountry = v.getLocale().getCountry().toLowerCase(Locale.ROOT);
                        if (vCountry.equals(wantCountry)) {
                            best = v;
                            if (v.getQuality() >= Voice.QUALITY_HIGH) break;
                        } else if (best == null) {
                            best = v;
                        }
                    }
                    if (best != null) {
                        tts.setVoice(best);
                    }
                    Voice active = tts.getVoice();
                    if (active != null && active.getLocale() != null) {
                        String actLang = active.getLocale().getLanguage().toLowerCase(Locale.ROOT);
                        if (!actLang.equals(wantLang)) {
                            return false;
                        }
                    }
                }
            } catch (Exception ignored) {}
        }
        return true;
    }

    private class AndroidBridge {

        @JavascriptInterface
        public void httpGetAsync(final String reqId, final String urlStr) {
            httpPool.execute(new Runnable() {
                @Override
                public void run() {
                    HttpURLConnection conn = null;
                    try {
                        URL url = new URL(urlStr);
                        conn = (HttpURLConnection) url.openConnection();
                        conn.setRequestMethod("GET");
                        conn.setConnectTimeout(10000);
                        conn.setReadTimeout(10000);
                        conn.setInstanceFollowRedirects(true);
                        conn.setRequestProperty(
                            "User-Agent",
                            "BaglamSozluk/1.2 (Android; Mozilla/5.0)"
                        );
                        conn.setRequestProperty("Accept", "application/json, text/plain, */*");
                        conn.setRequestProperty("Accept-Language", "tr-TR,tr;q=0.9,en-US;q=0.8,en;q=0.7");

                        int code = conn.getResponseCode();
                        InputStream is = (code >= 200 && code < 300) ? conn.getInputStream() : conn.getErrorStream();
                        StringBuilder sb = new StringBuilder();
                        if (is != null) {
                            BufferedReader reader = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8));
                            String line;
                            while ((line = reader.readLine()) != null) {
                                sb.append(line).append('\n');
                            }
                            reader.close();
                        }

                        if (code >= 200 && code < 300) {
                            deliverResult("__onNativeHttp", reqId, true, sb.toString());
                        } else {
                            deliverResult("__onNativeHttp", reqId, false, "HTTP " + code);
                        }
                    } catch (Exception e) {
                        deliverResult("__onNativeHttp", reqId, false, e.getMessage() != null ? e.getMessage() : "Bağlantı hatası");
                    } finally {
                        if (conn != null) conn.disconnect();
                    }
                }
            });
        }

        @JavascriptInterface
        public void fetchAudioBase64Async(final String reqId, final String urlStr) {
            httpPool.execute(new Runnable() {
                @Override
                public void run() {
                    HttpURLConnection conn = null;
                    try {
                        URL url = new URL(urlStr);
                        conn = (HttpURLConnection) url.openConnection();
                        conn.setRequestMethod("GET");
                        conn.setConnectTimeout(10000);
                        conn.setReadTimeout(10000);
                        conn.setInstanceFollowRedirects(true);
                        conn.setRequestProperty(
                            "User-Agent",
                            "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36"
                        );
                        int code = conn.getResponseCode();
                        if (code >= 200 && code < 300) {
                            byte[] audioBytes;
                            try (InputStream is = conn.getInputStream()) {
                                audioBytes = readAllBytes(is);
                            }
                            String b64 = Base64.encodeToString(audioBytes, Base64.NO_WRAP);
                            deliverResult("__onNativeAudio", reqId, true, "data:audio/mpeg;base64," + b64);
                        } else {
                            deliverResult("__onNativeAudio", reqId, false, "HTTP " + code);
                        }
                    } catch (Exception e) {
                        deliverResult("__onNativeAudio", reqId, false, e.getMessage() != null ? e.getMessage() : "Ses hatası");
                    } finally {
                        if (conn != null) conn.disconnect();
                    }
                }
            });
        }

        private void deliverResult(final String fnName, final String reqId, final boolean ok, final String payload) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (webView == null) return;
                    String js = "window." + fnName + " && window." + fnName + "("
                        + JSONObject.quote(reqId) + ","
                        + (ok ? "true" : "false") + ","
                        + JSONObject.quote(payload != null ? payload : "")
                        + ");";
                    webView.evaluateJavascript(js, null);
                }
            });
        }

        @JavascriptInterface
        public boolean speakStrict(final String text, final String langTag, final float rate) {
            if (!ttsReady || tts == null || text == null || text.trim().isEmpty()) return false;
            final Locale target = resolveLocale(langTag);
            try {
                if (!pickExactLanguageVoice(target)) {
                    return false;
                }
                float clamped = Math.max(0.5f, Math.min(1.5f, rate > 0 ? rate : 1.0f));
                tts.setSpeechRate(clamped);
                int status = tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "bs_" + System.currentTimeMillis());
                return status == TextToSpeech.SUCCESS;
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public void stopSpeaking() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (tts != null) {
                        try { tts.stop(); } catch (Exception ignored) {}
                    }
                }
            });
        }

        @JavascriptInterface
        public void saveData(String key, String value) {
            if (key == null) return;
            prefs.edit().putString(key, value).apply();
        }

        @JavascriptInterface
        public String loadData(String key) {
            if (key == null) return "";
            return prefs.getString(key, "");
        }

        @JavascriptInterface
        public void copyToClipboard(final String text) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                        if (cm != null) {
                            cm.setPrimaryClip(ClipData.newPlainText("Bağlam Sözlük", text != null ? text : ""));
                        }
                    } catch (Exception ignored) {}
                }
            });
        }
    }
}
