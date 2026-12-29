package com.uzzi.aybey;

import android.content.Context;
import java.io.File;
import org.json.*;

/** The texts Android itself shows (notifications, toasts). The UI writes them here whenever the language changes. */
final class Lang {
  private static final String[] EN = {
    "n_get", "Collect {1} from {0}", "n_owe", "Pay {1} to {0}", "n_today", "Due today ({1})", "n_tom", "Due tomorrow ({1})",
    "n_left", "Due in {0} days ({1})", "n_late1", "1 day overdue ({1})", "n_late", "{0} days overdue ({1})",
    "n_net0", "After offsetting, you are even", "n_netG", "After offsetting, you get {0}", "n_netO", "After offsetting, you owe {0}",
    "n_ch", "Payment due dates", "n_t1", "Reminders are working", "n_t2", "Payment due dates will be shown like this",
    "m_noapp", "No app on this phone can open this file", "m_saved", "File saved", "m_esave", "Could not save. Please try again",
    "m_eread", "Could not read the file", "m_epdf", "Could not create the PDF", "m_ebk", "Could not create the backup", "dm", "{0} {1}"};
  private static final String[] MONTHS = {"January","February","March","April","May","June","July","August","September","October","November","December"};
  private final JSONObject o;
  final boolean rtl, bn;

  Lang(JSONObject o) { this.o = o; rtl = o.optBoolean("rtl"); bn = o.optBoolean("bn"); }
  private static File file(Context c) { return new File(c.getFilesDir(), "lang.json"); }
  static boolean set(Context c, String json) { return Store.write(file(c), json); }
  static Lang get(Context c) {
    try { return new Lang(new JSONObject(Store.read(file(c)))); } catch (Exception e) { return new Lang(new JSONObject()); }
  }
  String t(String k, String... a) {
    String s = o.optString(k, "");
    for (int i = 0; s.isEmpty() && i < EN.length; i += 2) if (EN[i].equals(k)) s = EN[i + 1];
    return fill(s, a);
  }
  static String fill(String s, String... a) {
    StringBuilder b = new StringBuilder(); // one pass, so a name containing "{1}" stays as typed
    for (int i = 0; i < s.length(); i++) {
      if (s.charAt(i) == '{' && i + 2 < s.length() && s.charAt(i + 2) == '}' && Character.isDigit(s.charAt(i + 1)) && s.charAt(i + 1) - '0' < a.length) {
        b.append(a[s.charAt(i + 1) - '0']); i += 2;
      } else b.append(s.charAt(i));
    }
    return b.toString();
  }
  String month(int m) { JSONArray a = o.optJSONArray("months"); return a == null ? MONTHS[m - 1] : a.optString(m - 1); }
  String num(long n) { return num(n, bn); }
  static String num(long n, boolean bn) {
    StringBuilder b = new StringBuilder();
    for (char ch : Long.toString(n).toCharArray()) b.append(bn && ch >= '0' && ch <= '9' ? (char) (ch - '0' + 0x9E6) : ch);
    return b.toString();
  }
  String money(long p) { return rtl ? "\u200E" + Reminder.money(p) + "\u200E" : Reminder.money(p); }
}
