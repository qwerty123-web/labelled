package app.labelled.phone;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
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
import android.webkit.JavascriptInterface;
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

import java.io.File;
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
    private static final int GREEN = 0xFF17663D;

    private SharedPreferences prefs;
    private WebView web;
    private String server;
    private ValueCallback<Uri[]> fileCb;
    private Uri cameraUri;
    private TextToSpeech tts;
    private boolean showingWeb = false;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(GREEN);
        prefs = getSharedPreferences("labelled", MODE_PRIVATE);
        server = prefs.getString("server", null);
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

        box.addView(text("Laptop address", 14, 0xFF10231A, true));
        final EditText input = new EditText(this);
        input.setHint("e.g. 192.168.43.10:3000");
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
            "How to connect\n\n"
            + "1. Open Labelled on the laptop (the Windows app, or npm run demo).\n"
            + "2. Put this phone and the laptop on the same Wi-Fi, or connect the laptop to this phone's hotspot.\n"
            + "3. Type the laptop address shown in the Windows app (menu Labelled > Phone app: laptop address). "
            + "On the npm server, run ipconfig on the laptop and use its IPv4 address with :3000.\n\n"
            + "College Wi-Fi often blocks phones from reaching laptops. The phone hotspot always works.", 14, 0xFF5B6B62, false);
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
        if (!s.matches("(?i)^https?://.*")) s = "http://" + s;
        Uri u = Uri.parse(s);
        if (u.getHost() == null) return null;
        if (u.getPort() == -1 && s.startsWith("http://")) s = "http://" + u.getHost() + ":3000";
        return s;
    }

    // ---------- the web app ----------
    private void openApp() {
        if (web == null) web = buildWebView();
        if (web.getParent() != null) ((ViewGroup) web.getParent()).removeView(web);
        setContentView(web);
        showingWeb = true;
        web.loadUrl(server + "/");
    }

    private boolean isServer(Uri u) {
        Uri s = Uri.parse(server);
        int sp = s.getPort() == -1 ? ("https".equals(s.getScheme()) ? 443 : 80) : s.getPort();
        int up = u.getPort() == -1 ? ("https".equals(u.getScheme()) ? 443 : 80) : u.getPort();
        return u.getHost() != null && u.getHost().equalsIgnoreCase(s.getHost()) && up == sp;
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
                if ((sch.equals("http") || sch.equals("https")) && isServer(u)) return false;
                openOutside(u);
                return true;
            }
            @Override public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError err) {
                if (req.isForMainFrame()) showSetup("Could not reach Labelled at " + server.replaceFirst("^https?://", "")
                    + ". Check the laptop app is open and both are on the same Wi-Fi or hotspot.");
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

                Intent pick = new Intent(Intent.ACTION_GET_CONTENT);
                pick.addCategory(Intent.CATEGORY_OPENABLE);
                if (imagesOnly) pick.setType("image/*");
                else {
                    pick.setType("*/*");
                    pick.putExtra(Intent.EXTRA_MIME_TYPES, new String[] { "image/*", "application/pdf", "text/plain", "text/csv", "text/markdown" });
                }
                Intent chooser = Intent.createChooser(pick, "Choose a photo or file");
                cameraUri = null;
                if (Build.VERSION.SDK_INT >= 29) {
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
            @Override public void onPermissionRequest(PermissionRequest request) { request.deny(); }
        });
        return w;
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
