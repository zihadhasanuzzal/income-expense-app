package com.uzzi.aybey;

import android.app.*;
import android.content.*;
import android.graphics.Color;
import android.os.Build;
import java.time.*;
import java.time.temporal.ChronoUnit;
import java.util.*;
import org.json.*;

/** One daily alarm: looks at every unpaid loan and notifies the ones whose date is near, today or past. */
public class Reminder extends BroadcastReceiver {
  static final String FIRE = "com.uzzi.aybey.FIRE", CH = "due";

  static final class Due { String loan, person, title, text; }

  @Override public void onReceive(Context c, Intent i) {
    SharedPreferences p = c.getSharedPreferences("rem", 0);
    String today = LocalDate.now().toString();
    boolean fire = FIRE.equals(i.getAction());
    if (!fire && Intent.ACTION_BOOT_COMPLETED.equals(i.getAction())) {
      LocalTime t = time(settings(c));
      fire = !LocalTime.now().isBefore(t) && !today.equals(p.getString("last", ""));
    }
    if (fire) {
      p.edit().putString("last", today).apply();
      for (Due d : due(Store.load(c), LocalDate.now(), Lang.get(c))) show(c, d);
    }
    schedule(c);
  }

  private static JSONObject settings(Context c) {
    try { JSONObject s = new JSONObject(Store.load(c)).optJSONObject("set"); if (s != null) return s; } catch (JSONException e) { }
    return new JSONObject();
  }
  private static LocalTime time(JSONObject set) {
    try { return LocalTime.parse(set.optString("time", "09:00")); } catch (Exception e) { return LocalTime.of(9, 0); }
  }

  static void schedule(Context c) {
    LocalTime t = time(settings(c));
    ZonedDateTime n = ZonedDateTime.now().with(t);
    if (!n.isAfter(ZonedDateTime.now())) n = n.plusDays(1).with(t);
    AlarmManager am = c.getSystemService(AlarmManager.class);
    PendingIntent pi = PendingIntent.getBroadcast(c, 1, new Intent(c, Reminder.class).setAction(FIRE),
        PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    long at = n.toInstant().toEpochMilli();
    if (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
    else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
  }

  static boolean remindOn(long daysLeft, int before) {
    if (daysLeft >= 0) return daysLeft == 0 || daysLeft == before;
    long late = -daysLeft;
    return late == 1 || late == 3 || late % 7 == 0;
  }

  static long remaining(JSONObject l) {
    long r = l.optLong("amt");
    JSONArray ps = l.optJSONArray("pays");
    for (int i = 0; ps != null && i < ps.length(); i++) r -= ps.optJSONObject(i).optLong("amt");
    return r;
  }

  static List<Due> due(String json, LocalDate today, Lang t) {
    List<Due> out = new ArrayList<>();
    try {
      JSONObject d = new JSONObject(json);
      JSONObject set = d.optJSONObject("set");
      int before = set == null ? 1 : set.optInt("before", 1);
      Map<String, String> names = new HashMap<>();
      JSONArray pe = d.getJSONArray("people"), ls = d.getJSONArray("loans");
      for (int i = 0; i < pe.length(); i++) names.put(pe.getJSONObject(i).getString("id"), pe.getJSONObject(i).getString("name"));
      Map<String, long[]> sums = new HashMap<>();
      for (int i = 0; i < ls.length(); i++) {
        JSONObject l = ls.getJSONObject(i);
        sums.computeIfAbsent(l.getString("pid"), k -> new long[2])["get".equals(l.getString("dir")) ? 0 : 1] += remaining(l);
      }
      for (int i = 0; i < ls.length(); i++) {
        JSONObject l = ls.getJSONObject(i);
        long rem = remaining(l);
        String ds = l.optString("due", "");
        if (rem <= 0 || ds.isEmpty()) continue;
        LocalDate dd = LocalDate.parse(ds);
        long left = ChronoUnit.DAYS.between(today, dd);
        if (!remindOn(left, before)) continue;
        boolean get = "get".equals(l.getString("dir"));
        String who = names.get(l.getString("pid"));
        if (who == null) continue;
        Due x = new Due();
        x.loan = l.getString("id"); x.person = l.getString("pid");
        x.title = t.t(get ? "n_get" : "n_owe", who, t.money(rem));
        String date = Lang.fill(t.t("dm"), t.num(dd.getDayOfMonth()), t.month(dd.getMonthValue()));
        x.text = t.t(left == 0 ? "n_today" : left == 1 ? "n_tom" : left > 1 ? "n_left" : left == -1 ? "n_late1" : "n_late", t.num(Math.abs(left)), date);
        long[] s = sums.get(x.person);
        if (s[0] > 0 && s[1] > 0) {
          long net = s[0] - s[1];
          x.text += "\n" + t.t(net == 0 ? "n_net0" : net > 0 ? "n_netG" : "n_netO", t.money(Math.abs(net)));
        }
        out.add(x);
      }
    } catch (Exception e) { /* unreadable data: nothing to remind */ }
    return out;
  }

  static String money(long p) {
    String s = Long.toString(p / 100);
    if (s.length() > 3) {
      StringBuilder h = new StringBuilder(s.substring(0, s.length() - 3));
      for (int i = h.length() - 2; i > 0; i -= 2) h.insert(i, ',');
      s = h + "," + s.substring(s.length() - 3);
    }
    return "৳ " + s + (p % 100 == 0 ? "" : String.format(Locale.US, ".%02d", p % 100));
  }

  static void show(Context c, Due d) {
    NotificationManager nm = c.getSystemService(NotificationManager.class);
    NotificationChannel ch = new NotificationChannel(CH, Lang.get(c).t("n_ch"), NotificationManager.IMPORTANCE_HIGH);
    nm.createNotificationChannel(ch);
    Intent open = new Intent(c, MainActivity.class).putExtra("person", d.person)
        .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
    int id = d.loan.hashCode();
    PendingIntent pi = PendingIntent.getActivity(c, id, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    nm.notify(id, new Notification.Builder(c, CH).setSmallIcon(R.drawable.ic_stat).setColor(Color.rgb(0x14, 0x53, 0x2D))
        .setContentTitle(d.title).setContentText(d.text).setStyle(new Notification.BigTextStyle().bigText(d.text))
        .setContentIntent(pi).setAutoCancel(true).build());
  }
}
