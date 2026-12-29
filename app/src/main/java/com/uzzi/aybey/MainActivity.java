package com.uzzi.aybey;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Color;
import android.net.Uri;
import android.os.*;
import android.provider.Settings;
import android.view.*;
import android.webkit.*;
import android.widget.Toast;
import androidx.core.content.FileProvider;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import org.json.JSONObject;

public class MainActivity extends Activity {
  private static final int SAVE = 1, OPEN = 2, NOTIF = 3;
  private WebView web;
  private Cloud cloud;
  private volatile boolean dead;
  private String pending, person = "";
  private volatile String imported;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    if (b != null) pending = b.getString("pending"); else person = extra(getIntent());
    web = new WebView(this);
    web.setBackgroundColor(getColor(R.color.bg));
    web.setOverScrollMode(View.OVER_SCROLL_NEVER);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setAllowFileAccess(true);
    if ((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
    cloud = new Cloud(this, this::js);
    web.addJavascriptInterface(new Bridge(), "N");
    web.setWebViewClient(new WebViewClient() {
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { recreate(); return true; }
    });
    setContentView(web);
    web.loadUrl("file:///android_asset/index.html");
    new Thread(() -> Reminder.schedule(getApplicationContext())).start();
  }

  private static String extra(Intent i) { String p = i == null ? null : i.getStringExtra("person"); return p == null ? "" : p; }
  @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); person = extra(i); js("onOpenPerson()"); }
  @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); b.putString("pending", pending); }
  @Override protected void onResume() { super.onResume(); js("window.onResumeApp&&onResumeApp()"); }
  @Override public void onConfigurationChanged(Configuration c) { super.onConfigurationChanged(c); js("applyTheme()"); }
  @Override protected void onDestroy() { dead = true; cloud.close(); web.destroy(); super.onDestroy(); }
  @Override public void onBackPressed() {
    web.evaluateJavascript("window.onBack?onBack():false", r -> { if (!"true".equals(r)) moveTaskToBack(true); });
  }
  private void js(String code) { runOnUiThread(() -> { if (!dead) web.evaluateJavascript(code, null); }); }
  private void say(String k) { String t = Lang.get(this).t(k); runOnUiThread(() -> Toast.makeText(this, t, Toast.LENGTH_LONG).show()); }

  private File out(String name) {
    File d = new File(getCacheDir(), "out"); d.mkdirs();
    File[] old = d.listFiles(); if (old != null) for (File f : old) if (System.currentTimeMillis() - f.lastModified() > 3600_000) f.delete();
    return new File(d, name.replaceAll("[\\\\/:*?\"<>|]", "-"));
  }
  private static String mime(File f) { return f.getName().endsWith(".pdf") ? "application/pdf" : "application/json"; }

  private void deliver(File f, String how) {
    runOnUiThread(() -> {
      try {
        if (how.equals("save")) {
          pending = f.getPath();
          startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
              .setType(mime(f)).putExtra(Intent.EXTRA_TITLE, f.getName()), SAVE);
          return;
        }
        Uri u = FileProvider.getUriForFile(this, "com.uzzi.aybey.files", f);
        if (how.equals("view")) {
          startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(u, mime(f)).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
        } else {
          Intent s = new Intent(Intent.ACTION_SEND).setType(mime(f)).putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
          s.setClipData(ClipData.newRawUri("", u));
          startActivity(Intent.createChooser(s, null));
          if (f.getName().endsWith(".json")) js("onExported()");
        }
      } catch (ActivityNotFoundException e) { say("m_noapp"); }
    });
  }

  @Override protected void onActivityResult(int rq, int rc, Intent d) {
    if (cloud.onResult(rq, rc, d)) return;
    if (rc != RESULT_OK || d == null || d.getData() == null) return;
    Uri u = d.getData();
    new Thread(() -> {
      if (rq == SAVE && pending != null) {
        File f = new File(pending);
        try (OutputStream o = getContentResolver().openOutputStream(u, "wt")) {
          Files.copy(f.toPath(), o);
          say("m_saved");
          if (f.getName().endsWith(".json")) js("window.onExported&&onExported()");
        } catch (Exception e) { say("m_esave"); }
      } else if (rq == OPEN) {
        try (InputStream in = getContentResolver().openInputStream(u)) {
          ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] buf = new byte[65536]; int n;
          while ((n = in.read(buf)) > 0) { o.write(buf, 0, n); if (o.size() > 50_000_000) throw new IOException(); }
          imported = new String(o.toByteArray(), StandardCharsets.UTF_8);
          js("window.onImport&&onImport()");
        } catch (Exception e) { say("m_eread"); }
      }
    }).start();
  }

  @Override public void onRequestPermissionsResult(int rq, String[] p, int[] g) { js("onResumeApp()"); }

  final class Bridge {
    @JavascriptInterface public String load() { return Store.load(MainActivity.this); }
    @JavascriptInterface public boolean save(String j) {
      boolean ok = Store.save(MainActivity.this, j); if (ok) Reminder.schedule(getApplicationContext()); return ok;
    }
    @JavascriptInterface public String cloudUser() { return cloud.user(); }
    @JavascriptInterface public void cloudLogin() { runOnUiThread(() -> cloud.login()); }
    @JavascriptInterface public void cloudLogout() { cloud.logout(); }
    @JavascriptInterface public void cloudReq(String id, String method, String path, String body) { cloud.req(id, method, path, body); }
    @JavascriptInterface public String syncLoad() { String s = Store.read(Store.sync(MainActivity.this)); return s == null ? "" : s; }
    @JavascriptInterface public boolean syncSave(String j) { return Store.write(Store.sync(MainActivity.this), j); }
    @JavascriptInterface public boolean keep(String j) { return Store.write(new File(getFilesDir(), "before_import.json"), j); }
    @JavascriptInterface public String kept() { String s = Store.read(new File(getFilesDir(), "before_import.json")); return s == null ? "" : s; }
    @JavascriptInterface public void pdf(String spec, String name, String how) {
      try { File f = out(name); new ReportPdf(MainActivity.this, new JSONObject(spec)).write(f); deliver(f, how); }
      catch (Exception e) { say("m_epdf"); }
    }
    @JavascriptInterface public void export(String json, String name, String how) {
      File f = out(name); if (Store.write(f, json)) deliver(f, how); else say("m_ebk");
    }
    @JavascriptInterface public void pick() {
      runOnUiThread(() -> { try {
        startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), OPEN);
      } catch (ActivityNotFoundException e) { say("m_noapp"); } });
    }
    @JavascriptInterface public String takeImport() { String s = imported; imported = null; return s == null ? "" : s; }
    @JavascriptInterface public String takePerson() { String s = person; person = ""; return s; }
    @JavascriptInterface public boolean notifOn() { return getSystemService(NotificationManager.class).areNotificationsEnabled(); }
    @JavascriptInterface public void askNotif(boolean fromSettings) {
      if (notifOn()) return;
      SharedPreferences p = getSharedPreferences("rem", 0);
      boolean asked = p.getBoolean("asked", false);
      if (Build.VERSION.SDK_INT >= 33 && (!asked || shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS))) {
        p.edit().putBoolean("asked", true).apply();
        runOnUiThread(() -> requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, NOTIF));
      } else if (fromSettings) runOnUiThread(() -> startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
          .putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName())));
    }
    @JavascriptInterface public void testNotif() {
      Reminder.Due d = new Reminder.Due(); d.loan = "test"; d.person = "";
      Lang t = Lang.get(MainActivity.this); d.title = t.t("n_t1"); d.text = t.t("n_t2");
      Reminder.show(MainActivity.this, d);
    }
    @JavascriptInterface public void lang(String j) { Lang.set(MainActivity.this, j); }
    @JavascriptInterface public void mail(String to) {
      runOnUiThread(() -> { try { startActivity(new Intent(Intent.ACTION_SENDTO, Uri.fromParts("mailto", to, null))); } catch (ActivityNotFoundException e) { say("m_noapp"); } });
    }
    @JavascriptInterface public boolean isDark() {
      return (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
    }
    @JavascriptInterface public void bars(boolean dark) {
      runOnUiThread(() -> {
        int bg = Color.parseColor(dark ? "#101411" : "#FCFCFC");
        web.setBackgroundColor(bg); getWindow().setNavigationBarColor(bg);
        getWindow().getDecorView().setSystemUiVisibility(dark ? 0 : View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
      });
    }
  }
}
