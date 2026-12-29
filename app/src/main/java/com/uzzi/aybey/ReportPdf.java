package com.uzzi.aybey;

import android.content.Context;
import android.graphics.*;
import android.graphics.pdf.PdfDocument;
import android.text.*;
import java.io.*;
import org.json.*;

/** Draws the report spec from the UI as real (selectable) text on A4 pages. */
final class ReportPdf {
  static final int W = 595, H = 842, M = 40;
  private static final float BOTTOM = H - 46;
  private static final int INK = 0xFF1A1F1B, MUTE = 0xFF5F6B63, GREEN = 0xFF14532D, LINE = 0xFFDDE3DE;

  interface Pages { Canvas next(int n); void done(); }

  private final Typeface reg, bold;
  private final JSONObject spec; private final boolean rtl;
  private Pages pages; private Canvas cv; private int page, total; private float y;

  ReportPdf(Context c, JSONObject spec) {
    reg = Typeface.createFromAsset(c.getAssets(), "fonts/HS-Regular.ttf");
    bold = Typeface.createFromAsset(c.getAssets(), "fonts/HS-SemiBold.ttf");
    this.spec = spec; rtl = spec.optBoolean("rtl");
  }

  void write(File out) throws Exception {
    PdfDocument doc = new PdfDocument();
    try {
      draw(new Pages() {
        PdfDocument.Page p;
        public Canvas next(int n) { p = doc.startPage(new PdfDocument.PageInfo.Builder(W, H, n).create()); return p.getCanvas(); }
        public void done() { doc.finishPage(p); }
      });
      try (FileOutputStream o = new FileOutputStream(out)) { doc.writeTo(o); }
    } finally { doc.close(); }
  }

  /** First pass only counts pages so the footer can say "1 / 3". */
  void draw(Pages real) throws JSONException {
    Bitmap b = Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888);
    Canvas dummy = new Canvas(b);
    total = 0;
    run(new Pages() { public Canvas next(int n) { return dummy; } public void done() { } });
    total = page;
    run(real);
  }

  private void run(Pages p) throws JSONException {
    pages = p; page = 0;
    newPage();
    header();
    JSONArray bs = spec.getJSONArray("blocks");
    for (int i = 0; i < bs.length(); i++) {
      JSONObject b = bs.getJSONObject(i);
      if (b.has("cards")) cards(b.getJSONArray("cards"));
      else if (b.has("cols")) table(b);
      else if (b.has("text")) { StaticLayout l = lay(b.getString("text"), 9.5f, false, MUTE, W - 2 * M, 0); room(l.getHeight() + 6); put(l, M, y); y += l.getHeight() + 6; }
    }
    endPage();
  }

  private void newPage() { cv = pages.next(++page); y = M; }
  private void endPage() {
    line(BOTTOM + 8);
    put(lay(spec.optString("foot"), 8.5f, false, MUTE, 380, 0), M, BOTTOM + 14);
    put(lay(Lang.fill(spec.optString("page", "{0} / {1}"), Lang.num(page, spec.optBoolean("bn")), Lang.num(total, spec.optBoolean("bn"))), 8.5f, false, MUTE, 120, 2), W - M - 120, BOTTOM + 14);
    pages.done();
  }
  private boolean room(float h) { if (y + h <= BOTTOM) return false; endPage(); newPage(); return true; }

  private StaticLayout lay(String s, float size, boolean b, int color, float w, int align) {
    TextPaint p = new TextPaint(Paint.ANTI_ALIAS_FLAG | Paint.SUBPIXEL_TEXT_FLAG | Paint.LINEAR_TEXT_FLAG);
    p.setHinting(Paint.HINTING_OFF);
    p.setTypeface(b ? bold : reg); p.setTextSize(size); p.setColor(color);
    return StaticLayout.Builder.obtain(s, 0, s.length(), p, (int) w).setIncludePad(false)
        .setAlignment(align == 2 ? Layout.Alignment.ALIGN_OPPOSITE : align == 1 ? Layout.Alignment.ALIGN_CENTER : Layout.Alignment.ALIGN_NORMAL)
        .setTextDirection(rtl ? TextDirectionHeuristics.RTL : TextDirectionHeuristics.LTR).build();
  }
  private void put(StaticLayout l, float x, float yy) { cv.save(); cv.translate(rtl ? W - x - l.getWidth() : x, yy); l.draw(cv); cv.restore(); }
  private void rect(float l, float t, float r, float b, float rad, int color) {
    if (rtl) { float x = l; l = W - r; r = W - x; } // Arabic pages are mirrored
    Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); p.setColor(color); cv.drawRoundRect(l, t, r, b, rad, rad, p);
  }
  private void line(float yy) { rect(M, yy, W - M, yy + .7f, 0, LINE); }

  private void header() {
    StaticLayout t = lay(spec.optString("title"), 21, true, Color.WHITE, 270, 0);
    StaticLayout s = lay(spec.optString("period"), 11.5f, false, 0xFFD6EBDD, 270, 0);
    StaticLayout r = lay(spec.optString("right"), 9.5f, false, 0xFFD6EBDD, 190, 2);
    float h = Math.max(t.getHeight() + s.getHeight() + 4, r.getHeight()) + 32;
    rect(M, y, W - M, y + h, 12, GREEN);
    put(t, M + 18, y + 16); put(s, M + 18, y + 20 + t.getHeight()); put(r, W - M - 18 - 190, y + 18);
    y += h + 14;
  }

  private void cards(JSONArray cs) throws JSONException {
    int n = cs.length(); float gap = 10, w = (W - 2 * M - gap * (n - 1)) / n;
    room(62);
    for (int i = 0; i < n; i++) {
      JSONArray c = cs.getJSONArray(i);
      int fg = Color.parseColor(c.getString(2)), bg = Color.parseColor(c.getString(3));
      float x = M + i * (w + gap);
      rect(x, y, x + w, y + 54, 9, bg);
      put(lay(c.getString(0), 9.5f, false, fg, w - 20, 0), x + 10, y + 8);
      float size = 16; String v = c.getString(1); StaticLayout l;
      do { l = lay(v, size, true, fg, w - 20, 0); size -= 1; } while (l.getLineCount() > 1 && size > 8);
      put(l, x + 10, y + 25);
    }
    y += 64;
  }

  private void table(JSONObject b) throws JSONException {
    JSONArray cols = b.getJSONArray("cols"), rows = b.getJSONArray("rows");
    int n = cols.length(); float[] w = new float[n]; int[] al = new int[n]; String[] hd = new String[n];
    for (int i = 0; i < n; i++) {
      JSONArray c = cols.getJSONArray(i);
      hd[i] = c.getString(0); w[i] = (float) c.getDouble(1) * (W - 2 * M); al[i] = c.getInt(2);
    }
    StaticLayout h = lay(b.getString("h"), 13, true, INK, W - 2 * M, 0);
    y += 6; room(h.getHeight() + 70);
    put(h, M, y); y += h.getHeight() + 5;
    row(hd, w, al, true, false, false);
    for (int i = 0; i < rows.length(); i++) {
      JSONArray r = rows.getJSONArray(i); String[] c = new String[n];
      for (int k = 0; k < n; k++) c[k] = r.getString(k);
      boolean tot = b.optBoolean("total") && i == rows.length() - 1;
      if (room(measure(c, w, tot))) row(hd, w, al, true, false, false);
      row(c, w, al, false, tot, i % 2 == 1);
    }
    y += 10;
  }
  private float measure(String[] c, float[] w, boolean b) {
    int m = 0; for (int i = 0; i < c.length; i++) m = Math.max(m, lay(c[i], 10f, b, INK, w[i] - 12, 0).getHeight());
    return m + 9;
  }
  private void row(String[] c, float[] w, int[] al, boolean head, boolean tot, boolean alt) {
    float h = measure(c, w, head || tot), x = M;
    if (head) rect(M, y, W - M, y + h, 4, 0xFFE2F1E7);
    else if (tot) rect(M, y, W - M, y + h, 4, 0xFFEFF3F0);
    else if (alt) rect(M, y, W - M, y + h, 0, 0xFFF9FAF9);
    for (int i = 0; i < c.length; i++) {
      put(lay(c[i], 10f, head || tot, head ? GREEN : INK, w[i] - 12, al[i]), x + 6, y + 4.5f); x += w[i];
    }
    y += h; if (!head) line(y);
  }
}
