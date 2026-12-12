package app.labelled.phone;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.Manifest;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.text.InputType;
import android.util.Base64;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.inputmethod.EditorInfo;
import android.webkit.DownloadListener;
import android.webkit.JavascriptInterface;
import android.webkit.URLUtil;
import android.webkit.WebResourceResponse;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URL;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Labelled for Android: opens the Labelled website served by the laptop (Windows app or npm server)
 * and adds what a plain WebView lacks: file and camera upload, saving and sharing the PDF report,
 * opening WhatsApp/Gmail/evidence links outside the app, and read-aloud.
 */
public class MainActivity extends Activity {
    private static final int PICK = 7;
    private static final int PERM_CAMERA_WEB = 21;
    private static final int PERM_CAMERA_PICK = 22;
    private static final int PROXY_PORT = 38451;
    /** The hosted Labelled site (Netlify). Change it in the app if your site has another name. */
    static final String DEFAULT_SERVER = "https://labelled-final.netlify.app";
    private static final int GREEN = 0xFF17663D;

    private SharedPreferences prefs;
    private WebView web;
    private String server;
    private ValueCallback<Uri[]> fileCb;
    private Uri cameraUri;
    private TextToSpeech tts;
    private boolean showingWeb = false;
    private PermissionRequest pendingWebPermission;
    private boolean pendingImagesOnly;
    private ServerSocket proxySocket;
    private int proxyPort;
    private final ExecutorService pool = Executors.newCachedThreadPool();

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(GREEN);
        prefs = getSharedPreferences("labelled", MODE_PRIVATE);
        server = prefs.getString("server", DEFAULT_SERVER);
        tts = new TextToSpeech(this, new TextToSpeech.OnInitListener() {
            @Override public void onInit(int status) { }
        });
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) { }
            @Override public void onError(String id) { if (id != null && id.endsWith("#last")) speakDone(); }
            @Override public void onDone(String id) { if (id != null && id.endsWith("#last")) speakDone(); }
        });
        if (server == null) showSetup(null); else openApp();
    }

    // ---------- first screen: laptop address ----------
    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    private void showSetup(String error) {
        showingWeb = false;
        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(Color.WHITE);
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(dp(24), dp(40), dp(24), dp(32));
        scroll.addView(box);

        LinearLayout head = new LinearLayout(this);
        head.setOrientation(LinearLayout.HORIZONTAL);
        head.setGravity(Gravity.CENTER_VERTICAL);
        ImageView logo = new ImageView(this);
        logo.setImageResource(R.mipmap.ic_launcher);
        head.addView(logo, new LinearLayout.LayoutParams(dp(56), dp(56)));
        TextView title = new TextView(this);
        title.setText("Labelled");
        title.setTextSize(30);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        title.setTextColor(0xFF10231A);
        title.setPadding(dp(12), 0, 0, 0);
        head.addView(title);
        box.addView(head);

        TextView sub = text("Green and food claims, checked against proof.", 15, 0xFF5B6B62, false);
        sub.setPadding(0, dp(8), 0, dp(28));
        box.addView(sub);

        box.addView(text("Labelled address", 14, 0xFF10231A, true));
        final EditText input = new EditText(this);
        input.setHint(DEFAULT_SERVER.replaceFirst("^https?://", ""));
        input.setSingleLine(true);
        input.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        input.setImeOptions(EditorInfo.IME_ACTION_GO);
        input.setTextSize(17);
        if (server != null) input.setText(server.replaceFirst("^https?://", ""));
        GradientDrawable field = new GradientDrawable();
        field.setCornerRadius(dp(12));
        field.setStroke(dp(1), 0xFFC9D9CF);
        field.setColor(0xFFF6F9F7);
        input.setBackground(field);
        input.setPadding(dp(14), dp(12), dp(14), dp(12));
        LinearLayout.LayoutParams ilp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        ilp.topMargin = dp(8);
        box.addView(input, ilp);

        if (error != null) {
            TextView err = text(error, 14, 0xFFB3261E, true);
            err.setPadding(0, dp(10), 0, 0);
            box.addView(err);
        }

        Button go = new Button(this);
        go.setText("Connect");
        go.setAllCaps(false);
        go.setTextSize(17);
        go.setTypeface(Typeface.DEFAULT_BOLD);
        go.setTextColor(Color.WHITE);
        GradientDrawable btn = new GradientDrawable();
        btn.setCornerRadius(dp(12));
        btn.setColor(GREEN);
        go.setBackground(btn);
        LinearLayout.LayoutParams blp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(54));
        blp.topMargin = dp(18);
        box.addView(go, blp);

        TextView help = text(
            "Online (recommended)\n"
            + "Type the Labelled website address, for example " + DEFAULT_SERVER.replaceFirst("^https?://", "") + ". "
            + "Log in with the same account as on the website to see the same checks and saved items.\n\n"
            + "Laptop on the same Wi-Fi\n"
            + "Open Labelled on the laptop (Windows app or npm start), connect both to the same Wi-Fi or the phone's hotspot, "
            + "and type the laptop address shown in the Windows app (menu Labelled > Phone app: laptop address), for example 192.168.43.10:3000.", 14, 0xFF5B6B62, false);
        help.setPadding(0, dp(28), 0, 0);
        box.addView(help);

        View.OnClickListener connect = new View.OnClickListener() {
            @Override public void onClick(View v) {
                String s = normalise(input.getText().toString());
                if (s == null) { Toast.makeText(MainActivity.this, "Type the laptop address first", Toast.LENGTH_SHORT).show(); return; }
                server = s;
                prefs.edit().putString("server", s).apply();
                openApp();
            }
        };
        go.setOnClickListener(connect);
        input.setOnEditorActionListener(new TextView.OnEditorActionListener() {
            @Override public boolean onEditorAction(TextView v, int actionId, KeyEvent event) { go.performClick(); return true; }
        });
        setContentView(scroll);
    }

    private TextView text(String s, int size, int color, boolean bold) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(size);
        t.setTextColor(color);
        t.setLineSpacing(0, 1.15f);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        return t;
    }

    private static String normalise(String raw) {
        String s = raw == null ? "" : raw.trim();
        if (s.isEmpty()) return null;
        while (s.endsWith("/")) s = s.substring(0, s.length() - 1);
        if (!s.matches("(?i)^https?://.*")) {
            String host = s.split("[/:]")[0];
            boolean local = host.matches("\\d+\\.\\d+\\.\\d+\\.\\d+") || host.equalsIgnoreCase("localhost") || !host.contains(".");
            s = (local ? "http://" : "https://") + s;
        }
        Uri u = Uri.parse(s);
        if (u.getHost() == null) return null;
        String h = u.getHost();
        boolean ip = h.matches("\\d+\\.\\d+\\.\\d+\\.\\d+") || h.equalsIgnoreCase("localhost");
        if (u.getPort() == -1 && s.startsWith("http://") && ip) s = "http://" + h + ":3000";
        return s.replaceAll("/+$", "");
    }

    // ---------- the web app ----------
    private void openApp() {
        if (!direct()) startProxy();
        final String target = server;
        final ProgressScreen wait = new ProgressScreen();
        pool.execute(new Runnable() { @Override public void run() {
            boolean ok = false;
            try {
                HttpURLConnection c = (HttpURLConnection) new URL(target + "/api/health").openConnection();
                c.setConnectTimeout(5000); c.setReadTimeout(5000);
                ok = c.getResponseCode() == 200;
                c.disconnect();
            } catch (Exception ignored) { }
            final boolean reachable = ok;
            runOnUiThread(new Runnable() { @Override public void run() {
                if (!reachable) { showSetup(unreachable()); return; }
                if (web == null) web = buildWebView();
                if (web.getParent() != null) ((ViewGroup) web.getParent()).removeView(web);
                setContentView(web);
                showingWeb = true;
                web.loadUrl(direct() ? server + "/" : localBase() + "/");
            } });
        } });
        wait.show();
    }

    private String unreachable() {
        return "Could not reach Labelled at " + server.replaceFirst("^https?://", "")
            + (direct() ? ". Check the address and your internet connection." : ". Check the laptop app is open and both are on the same Wi-Fi or hotspot.");
    }

    /** Small "Connecting…" screen while the laptop is checked. */
    private class ProgressScreen {
        void show() {
            showingWeb = false;
            LinearLayout box = new LinearLayout(MainActivity.this);
            box.setOrientation(LinearLayout.VERTICAL);
            box.setGravity(Gravity.CENTER);
            box.setBackgroundColor(Color.WHITE);
            ImageView logo = new ImageView(MainActivity.this);
            logo.setImageResource(R.mipmap.ic_launcher);
            box.addView(logo, new LinearLayout.LayoutParams(dp(72), dp(72)));
            TextView name = text("Labelled", 26, 0xFF10231A, true);
            name.setPadding(0, dp(10), 0, dp(6));
            box.addView(name);
            box.addView(text("Connecting to " + server.replaceFirst("^https?://", "") + "…", 14, 0xFF5B6B62, false));
            setContentView(box);
        }
    }

    private String localBase() { return "http://localhost:" + proxyPort; }
    /** Hosted https sites load directly; a laptop on plain http goes through the local proxy. */
    private boolean direct() { return server != null && server.startsWith("https://"); }

    private boolean isLocalProxy(Uri u) {
        String h = u.getHost();
        return h != null && (h.equals("localhost") || h.equals("127.0.0.1")) && u.getPort() == proxyPort;
    }

    private boolean isLaptop(Uri u) {
        Uri s = Uri.parse(server);
        int sp = s.getPort() == -1 ? ("https".equals(s.getScheme()) ? 443 : 80) : s.getPort();
        int up = u.getPort() == -1 ? ("https".equals(u.getScheme()) ? 443 : 80) : u.getPort();
        return u.getHost() != null && u.getHost().equalsIgnoreCase(s.getHost()) && up == sp;
    }

    // ---------- local proxy: localhost -> laptop ----------
    // Pages load from http://localhost, which browsers treat as secure, so the live camera (QR scanning) works
    // even though the laptop is reached over plain http on Wi-Fi.
    private void startProxy() {
        if (proxySocket != null) return;
        try { proxySocket = new ServerSocket(PROXY_PORT, 50, InetAddress.getByName("127.0.0.1")); }
        catch (IOException e) {
            try { proxySocket = new ServerSocket(0, 50, InetAddress.getByName("127.0.0.1")); }
            catch (IOException e2) { proxySocket = null; return; }
        }
        proxyPort = proxySocket.getLocalPort();
        pool.execute(new Runnable() { @Override public void run() {
            while (true) {
                final Socket c;
                try { c = proxySocket.accept(); } catch (IOException e) { return; }
                pool.execute(new Runnable() { @Override public void run() { proxy(c); } });
            }
        } });
    }

    private static String readLine(InputStream in) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        int ch;
        while ((ch = in.read()) != -1) {
            if (ch == '\n') break;
            if (ch != '\r') b.write(ch);
        }
        if (ch == -1 && b.size() == 0) return null;
        return new String(b.toByteArray(), "ISO-8859-1");
    }

    private static byte[] readAll(InputStream in) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        byte[] buf = new byte[16384];
        int n;
        while ((n = in.read(buf)) != -1) b.write(buf, 0, n);
        in.close();
        return b.toByteArray();
    }

    private void proxy(Socket c) {
        BufferedOutputStream out = null;
        String method = "GET";
        try {
            c.setSoTimeout(160000);
            InputStream in = new BufferedInputStream(c.getInputStream());
            out = new BufferedOutputStream(c.getOutputStream());
            String first = readLine(in);
            if (first == null || first.length() == 0) return;
            String[] parts = first.split(" ");
            method = parts[0];
            String path = parts.length > 1 ? parts[1] : "/";
            Map<String, String> headers = new LinkedHashMap<String, String>();
            int len = 0;
            String line;
            while ((line = readLine(in)) != null && line.length() > 0) {
                int i = line.indexOf(':');
                if (i <= 0) continue;
                String k = line.substring(0, i).trim(), v = line.substring(i + 1).trim();
                headers.put(k, v);
                if (k.equalsIgnoreCase("content-length")) { try { len = Integer.parseInt(v); } catch (NumberFormatException ignored) { } }
            }
            byte[] body = new byte[len];
            int off = 0;
            while (off < len) { int n = in.read(body, off, len - off); if (n < 0) break; off += n; }

            HttpURLConnection conn = (HttpURLConnection) new URL(server + path).openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(8000);
            conn.setReadTimeout(150000);
            conn.setUseCaches(false);
            conn.setRequestMethod(method);
            for (Map.Entry<String, String> h : headers.entrySet()) {
                String k = h.getKey().toLowerCase(Locale.ROOT);
                if (k.equals("host") || k.equals("connection") || k.equals("content-length") || k.equals("accept-encoding")
                    || k.equals("origin") || k.equals("referer") || k.startsWith("sec-") || k.equals("upgrade-insecure-requests")) continue;
                conn.setRequestProperty(h.getKey(), h.getValue());
            }
            if (off > 0 && !method.equals("GET") && !method.equals("HEAD") && !method.equals("DELETE")) {
                conn.setDoOutput(true);
                conn.setFixedLengthStreamingMode(off);
                OutputStream os = conn.getOutputStream();
                os.write(body, 0, off);
                os.close();
            }
            int code = conn.getResponseCode();
            InputStream rs = code >= 400 ? conn.getErrorStream() : conn.getInputStream();
            byte[] data = rs == null ? new byte[0] : readAll(rs);
            StringBuilder sb = new StringBuilder("HTTP/1.1 ").append(code).append(' ')
                .append(conn.getResponseMessage() == null ? "OK" : conn.getResponseMessage()).append("\r\n");
            for (Map.Entry<String, List<String>> h : conn.getHeaderFields().entrySet()) {
                String k = h.getKey();
                if (k == null) continue;
                String kl = k.toLowerCase(Locale.ROOT);
                if (kl.equals("transfer-encoding") || kl.equals("content-length") || kl.equals("connection")
                    || kl.equals("content-encoding") || kl.equals("keep-alive") || kl.startsWith("x-android")) continue;
                for (String v : h.getValue()) sb.append(k).append(": ").append(v).append("\r\n");
            }
            sb.append("Content-Length: ").append(data.length).append("\r\nConnection: close\r\n\r\n");
            out.write(sb.toString().getBytes("UTF-8"));
            if (!method.equals("HEAD")) out.write(data);
            out.flush();
            conn.disconnect();
        } catch (Exception e) {
            try {
                if (out != null) {
                    byte[] msg = ("<!doctype html><meta name=viewport content='width=device-width'><body style='font-family:sans-serif;padding:24px'>"
                        + "<h2>Can't reach the laptop</h2><p>" + unreachable() + "</p></body>").getBytes("UTF-8");
                    out.write(("HTTP/1.1 502 Bad Gateway\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: " + msg.length
                        + "\r\nConnection: close\r\n\r\n").getBytes("UTF-8"));
                    out.write(msg);
                    out.flush();
                }
            } catch (Exception ignored) { }
        } finally {
            try { c.close(); } catch (Exception ignored) { }
        }
    }

    private WebView buildWebView() {
        WebView.setWebContentsDebuggingEnabled(true);
        WebView w = new WebView(this);
        w.setBackgroundColor(Color.WHITE);
        WebSettings ws = w.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setDatabaseEnabled(true);
        ws.setMediaPlaybackRequiresUserGesture(false);
        ws.setAllowFileAccess(false);
        ws.setAllowContentAccess(true);
        ws.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        ws.setUserAgentString(ws.getUserAgentString() + " LabelledAndroid/1.2");
        w.addJavascriptInterface(new Bridge(), "LabelledAndroid");

        w.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, String url) {
                Uri u = Uri.parse(url);
                String sch = u.getScheme() == null ? "" : u.getScheme().toLowerCase(Locale.ROOT);
                if ((sch.equals("http") || sch.equals("https")) && isLocalProxy(u)) return false;
                if (direct() && sch.equals("https") && isLaptop(u)) return false;
                if (sch.equals("http") && isLaptop(u)) {
                    String p = u.getEncodedPath() == null ? "/" : u.getEncodedPath();
                    if (u.getEncodedQuery() != null) p += "?" + u.getEncodedQuery();
                    if (u.getEncodedFragment() != null) p += "#" + u.getEncodedFragment();
                    view.loadUrl(localBase() + p);
                    return true;
                }
                openOutside(u);
                return true;
            }
            @Override public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError err) {
                if (req.isForMainFrame()) showSetup(unreachable());
            }
            @Override public void onReceivedHttpError(WebView view, WebResourceRequest req, WebResourceResponse res) {
                if (req.isForMainFrame() && res.getStatusCode() == 502) showSetup(unreachable());
            }
        });

        w.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (fileCb != null) fileCb.onReceiveValue(null);
                fileCb = cb;
                boolean imagesOnly = true;
                String[] acc = params.getAcceptTypes();
                if (acc == null || acc.length == 0) imagesOnly = false;
                else for (String a : acc) for (String p : a.split(",")) { p = p.trim(); if (p.length() > 0 && !p.startsWith("image/")) imagesOnly = false; }

                pendingImagesOnly = imagesOnly;
                if (Build.VERSION.SDK_INT >= 29 && checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
                    requestPermissions(new String[] { Manifest.permission.CAMERA }, PERM_CAMERA_PICK);
                    return true;
                }
                return launchChooser(imagesOnly);
            }
            @Override public void onPermissionRequest(final PermissionRequest request) {
                boolean video = false;
                for (String r : request.getResources()) if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r)) video = true;
                if (!video) { request.deny(); return; }
                if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                    request.grant(new String[] { PermissionRequest.RESOURCE_VIDEO_CAPTURE });
                } else {
                    pendingWebPermission = request;
                    requestPermissions(new String[] { Manifest.permission.CAMERA }, PERM_CAMERA_WEB);
                }
            }
        });
        w.setDownloadListener(new DownloadListener() {
            @Override public void onDownloadStart(final String url, String ua, final String cd, final String mime, long length) {
                if (url == null || url.startsWith("blob:") || url.startsWith("data:")) return;
                pool.execute(new Runnable() { @Override public void run() {
                    try {
                        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
                        c.setConnectTimeout(8000); c.setReadTimeout(60000);
                        byte[] data = readAll(c.getInputStream());
                        String name = URLUtil.guessFileName(url, cd, mime);
                        new Bridge().saveFile(Base64.encodeToString(data, Base64.NO_WRAP), name, mime == null ? "application/octet-stream" : mime);
                    } catch (Exception e) { toast("Download failed: " + e.getMessage()); }
                } });
            }
        });
        return w;
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] results) {
        boolean granted = results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED;
        if (code == PERM_CAMERA_WEB && pendingWebPermission != null) {
            if (granted) pendingWebPermission.grant(new String[] { PermissionRequest.RESOURCE_VIDEO_CAPTURE });
            else { pendingWebPermission.deny(); toast("Camera permission is needed for live scanning. You can still upload a photo."); }
            pendingWebPermission = null;
        } else if (code == PERM_CAMERA_PICK) {
            launchChooser(pendingImagesOnly);
        }
    }

    private boolean launchChooser(boolean imagesOnly) {
        if (fileCb == null) return false;
        {
                Intent pick = new Intent(Intent.ACTION_GET_CONTENT);
                pick.addCategory(Intent.CATEGORY_OPENABLE);
                if (imagesOnly) pick.setType("image/*");
                else {
                    pick.setType("*/*");
                    pick.putExtra(Intent.EXTRA_MIME_TYPES, new String[] { "image/*", "application/pdf", "text/plain", "text/csv", "text/markdown" });
                }
                Intent chooser = Intent.createChooser(pick, "Choose a photo or file");
                cameraUri = null;
                if (Build.VERSION.SDK_INT >= 29 && checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                    try {
                        ContentValues cv = new ContentValues();
                        cv.put(MediaStore.MediaColumns.DISPLAY_NAME, "labelled_" + System.currentTimeMillis() + ".jpg");
                        cv.put(MediaStore.MediaColumns.MIME_TYPE, "image/jpeg");
                        cv.put("relative_path", "Pictures/Labelled");
                        cameraUri = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, cv);
                        if (cameraUri != null) {
                            Intent cam = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                            cam.putExtra(MediaStore.EXTRA_OUTPUT, cameraUri);
                            cam.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                            chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[] { cam });
                        }
                    } catch (Exception e) { cameraUri = null; }
                }
                try { startActivityForResult(chooser, PICK); }
                catch (ActivityNotFoundException e) { fileCb.onReceiveValue(null); fileCb = null; return false; }
                return true;
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != PICK || fileCb == null) return;
        Uri[] result = null;
        if (resultCode == RESULT_OK) {
            if (data != null && data.getData() != null) result = new Uri[] { data.getData() };
            else if (cameraUri != null) result = new Uri[] { cameraUri };
        }
        if (cameraUri != null && (result == null || !result[0].equals(cameraUri))) {
            try { getContentResolver().delete(cameraUri, null, null); } catch (Exception ignored) { }
        }
        fileCb.onReceiveValue(result);
        fileCb = null;
        cameraUri = null;
    }

    private void openOutside(Uri u) {
        try {
            Intent i = "intent".equals(u.getScheme()) ? Intent.parseUri(u.toString(), Intent.URI_INTENT_SCHEME) : new Intent(Intent.ACTION_VIEW, u);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(i);
        } catch (Exception e) {
            toast("No app found to open this link");
        }
    }

    @Override
    public void onBackPressed() {
        if (showingWeb && web != null && web.canGoBack()) web.goBack();
        else if (!showingWeb && web != null && server != null) openApp();
        else super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        if (tts != null) { tts.stop(); tts.shutdown(); }
        try { if (proxySocket != null) proxySocket.close(); } catch (Exception ignored) { }
        pool.shutdownNow();
        super.onDestroy();
    }

    private void toast(final String s) {
        runOnUiThread(new Runnable() { @Override public void run() { Toast.makeText(MainActivity.this, s, Toast.LENGTH_LONG).show(); } });
    }

    private void speakDone() {
        runOnUiThread(new Runnable() { @Override public void run() {
            if (web != null) web.evaluateJavascript("window.__labelledSpeakDone && window.__labelledSpeakDone()", null);
        } });
    }

    /** Saves bytes to Downloads/Labelled (Android 10+) and returns a content Uri other apps can read. */
    private Uri saveToDownloads(byte[] bytes, String name, String mime) throws Exception {
        if (Build.VERSION.SDK_INT >= 29) {
            ContentValues cv = new ContentValues();
            cv.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
            cv.put(MediaStore.MediaColumns.MIME_TYPE, mime);
            cv.put("relative_path", Environment.DIRECTORY_DOWNLOADS + "/Labelled");
            Uri uri = getContentResolver().insert(Uri.parse("content://media/external/downloads"), cv);
            if (uri == null) throw new Exception("Could not create the file");
            OutputStream os = getContentResolver().openOutputStream(uri);
            try { os.write(bytes); } finally { os.close(); }
            return uri;
        }
        File dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
        if (dir != null && !dir.exists()) dir.mkdirs();
        File f = new File(dir, name);
        FileOutputStream fo = new FileOutputStream(f);
        try { fo.write(bytes); } finally { fo.close(); }
        return null;
    }

    private static List<String> chunks(String text) {
        List<String> out = new ArrayList<String>();
        int max = Math.min(3500, TextToSpeech.getMaxSpeechInputLength() - 100);
        String rest = text;
        while (rest.length() > max) {
            int cut = Math.max(rest.lastIndexOf(". ", max), rest.lastIndexOf("\n", max));
            if (cut < max / 2) cut = max;
            out.add(rest.substring(0, cut + 1));
            rest = rest.substring(cut + 1);
        }
        if (rest.trim().length() > 0) out.add(rest);
        return out;
    }

    /** Methods the website calls as window.LabelledAndroid.*(). */
    private class Bridge {
        @JavascriptInterface public String serverAddress() { return server == null ? "" : server.replaceFirst("^https?://", ""); }

        @JavascriptInterface public void changeServer() {
            runOnUiThread(new Runnable() { @Override public void run() { showSetup(null); } });
        }

        @JavascriptInterface public void speak(String text, String lang) {
            if (tts == null || text == null) return;
            Locale loc = Locale.forLanguageTag(lang == null || lang.isEmpty() ? "en-IN" : lang);
            int r = tts.setLanguage(loc);
            if (r == TextToSpeech.LANG_MISSING_DATA || r == TextToSpeech.LANG_NOT_SUPPORTED) tts.setLanguage(Locale.forLanguageTag("en-IN"));
            tts.setSpeechRate(0.95f);
            List<String> parts = chunks(text);
            for (int i = 0; i < parts.size(); i++) {
                String id = "u" + System.nanoTime() + (i == parts.size() - 1 ? "#last" : "");
                tts.speak(parts.get(i), i == 0 ? TextToSpeech.QUEUE_FLUSH : TextToSpeech.QUEUE_ADD, null, id);
            }
            if (parts.isEmpty()) speakDone();
        }

        @JavascriptInterface public void stopSpeak() { if (tts != null) tts.stop(); }

        @JavascriptInterface public void saveFile(String b64, String name, String mime) {
            try {
                final Uri uri = saveToDownloads(Base64.decode(b64, Base64.DEFAULT), name, mime);
                toast("Saved to Downloads/Labelled: " + name);
                if (uri != null) runOnUiThread(new Runnable() { @Override public void run() {
                    try {
                        Intent v = new Intent(Intent.ACTION_VIEW);
                        v.setDataAndType(uri, mime);
                        v.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                        startActivity(v);
                    } catch (Exception ignored) { }
                } });
            } catch (Exception e) { toast("Could not save the file: " + e.getMessage()); }
        }

        @JavascriptInterface public void shareFile(String b64, String name, String mime, String message, String kind) {
            Uri uri = null;
            try { uri = saveToDownloads(Base64.decode(b64, Base64.DEFAULT), name, mime); }
            catch (Exception e) { toast("Could not make the file: " + e.getMessage()); }
            final Intent send = new Intent(Intent.ACTION_SEND);
            if (uri != null) {
                send.setType(mime);
                send.putExtra(Intent.EXTRA_STREAM, uri);
                send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            } else send.setType("text/plain");
            send.putExtra(Intent.EXTRA_TEXT, message);
            send.putExtra(Intent.EXTRA_SUBJECT, name.replace(".pdf", "").replace('-', ' '));
            final String[] pkgs = "whatsapp".equals(kind) ? new String[] { "com.whatsapp", "com.whatsapp.w4b" }
                : "gmail".equals(kind) ? new String[] { "com.google.android.gm" } : new String[0];
            runOnUiThread(new Runnable() { @Override public void run() {
                for (String p : pkgs) {
                    try { Intent i = new Intent(send); i.setPackage(p); startActivity(i); return; }
                    catch (ActivityNotFoundException ignored) { }
                }
                try { startActivity(Intent.createChooser(send, "Share the Labelled report")); }
                catch (Exception e) { Toast.makeText(MainActivity.this, "No app found to share with", Toast.LENGTH_LONG).show(); }
            } });
        }
    }
}
