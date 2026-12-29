package com.uzzi.aybey;

import android.content.Context;
import android.util.AtomicFile;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.*;
import org.json.JSONObject;

/** All data is one JSON file, written atomically, plus the last 7 days' copies as a safety net. */
final class Store {
  private static final Object LOCK = new Object();

  /** What the server last had. Only valid together with data.json. */
  static File sync(Context c) { return new File(c.getFilesDir(), "sync.json"); }
  static File main(Context c) { return new File(c.getFilesDir(), "data.json"); }
  private static File autoDir(Context c) { File d = new File(c.getFilesDir(), "auto"); d.mkdirs(); return d; }

  static String load(Context c) {
    synchronized (LOCK) {
      String s = readOk(main(c));
      if (s != null) return s;
      new AtomicFile(sync(c)).delete(); // an older copy must not look like fresh deletions to the sync
      if (main(c).exists()) main(c).renameTo(new File(c.getFilesDir(), "data.damaged"));
      File[] a = autoDir(c).listFiles();
      if (a != null) {
        Arrays.sort(a, Collections.reverseOrder());
        for (File f : a) { s = readOk(f); if (s != null) return s; }
      }
      return "";
    }
  }

  static boolean save(Context c, String json) {
    synchronized (LOCK) {
      if (!write(main(c), json)) return false;
      String day = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
      write(new File(autoDir(c), day + ".json"), json);
      File[] a = autoDir(c).listFiles();
      if (a != null && a.length > 7) { Arrays.sort(a); for (int i = 0; i < a.length - 7; i++) a[i].delete(); }
      return true;
    }
  }

  static boolean write(File f, String s) {
    AtomicFile af = new AtomicFile(f);
    FileOutputStream o = null;
    try {
      o = af.startWrite();
      o.write(s.getBytes(StandardCharsets.UTF_8));
      af.finishWrite(o);
      return true;
    } catch (IOException e) { if (o != null) af.failWrite(o); return false; }
  }

  static String read(File f) {
    try { return new String(new AtomicFile(f).readFully(), StandardCharsets.UTF_8); }
    catch (IOException e) { return null; }
  }

  private static String readOk(File f) {
    String s = read(f);
    if (s == null) return null;
    try { new JSONObject(s); return s; } catch (Exception e) { return null; }
  }
}
