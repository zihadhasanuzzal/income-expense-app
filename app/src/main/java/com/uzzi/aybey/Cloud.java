package com.uzzi.aybey;
import android.app.Activity; import android.content.*; import android.content.pm.ApplicationInfo;
import com.google.android.gms.auth.api.identity.*; import com.google.android.gms.auth.api.signin.*; import com.google.android.gms.common.api.*;
import org.json.*; import java.io.*; import java.net.*; import java.nio.charset.StandardCharsets; import java.util.concurrent.*;
/** Google sign-in through Firebase, and authorised calls to the signed-in user's own Firestore documents. Tokens never reach the web page. */
class Cloud {
  static final int PICK = 41, LEGACY = 42; static final String SHA1 = "8C0E4AFC7CA0F212C6D006516FA2D89DCA6988D3";
  interface Js { void run(String s); }
  private final Activity a; private final Js js; private final SharedPreferences sp; private final ExecutorService ex = Executors.newFixedThreadPool(3);
  private String key = "", project = "", client = "", test = ""; private String token; private long exp;

  Cloud(Activity a, Js js) {
    this.a = a; this.js = js; sp = a.getSharedPreferences("auth", 0);
    try (InputStream i = a.getAssets().open("google-services.json")) {
      JSONObject o = new JSONObject(read(i)); project = o.getJSONObject("project_info").getString("project_id"); JSONArray cs = o.getJSONArray("client");
      for (int n = 0; n < cs.length(); n++) { JSONObject c = cs.getJSONObject(n); if (!"com.uzzi.aybey".equals(c.getJSONObject("client_info").getJSONObject("android_client_info").getString("package_name"))) continue;
        key = c.getJSONArray("api_key").getJSONObject(0).getString("current_key"); client = web(c.optJSONArray("oauth_client"));
        if (client.isEmpty()) { JSONObject s = c.optJSONObject("services"); s = s == null ? null : s.optJSONObject("appinvite_service"); if (s != null) client = web(s.optJSONArray("other_platform_oauth_client")); } }
      if ((a.getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) test = o.optString("test_base");
    } catch (Exception e) { }
  }
  private static String web(JSONArray l) { if (l != null) for (int i = 0; i < l.length(); i++) { JSONObject o = l.optJSONObject(i); if (o != null && o.optInt("client_type") == 3) return o.optString("client_id"); } return ""; }
  private static String read(InputStream i) throws IOException { if (i == null) return ""; ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[16384]; int n; while ((n = i.read(b)) > 0) o.write(b, 0, n); return new String(o.toByteArray(), StandardCharsets.UTF_8); }

  String user() { try { return new JSONObject().put("uid", sp.getString("uid", "")).put("email", sp.getString("email", "")).put("name", sp.getString("name", "")).put("project", project).toString(); } catch (JSONException e) { return "{}"; } }
  private void result(String err) { js.run("window.cloudSigned&&cloudSigned(" + JSONObject.quote(err) + ")"); }

  /* ---------- sign in ---------- */
  void login() {
    if (!test.isEmpty()) { ex.execute(() -> { sp.edit().putString("uid", "tester").putString("email", "tester@example.com").putString("name", "Tester").putString("refresh", "x").commit(); result(""); }); return; }
    if (client.isEmpty()) { result("setup"); return; }
    Identity.getSignInClient(a).getSignInIntent(GetSignInIntentRequest.builder().setServerClientId(client).build())
      .addOnSuccessListener(p -> { try { a.startIntentSenderForResult(p.getIntentSender(), PICK, null, 0, 0, 0); } catch (Exception e) { legacy(); } })
      .addOnFailureListener(e -> legacy());
  }
  private GoogleSignInClient old() { return GoogleSignIn.getClient(a, new GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN).requestIdToken(client).requestEmail().build()); }
  private void legacy() { try { a.startActivityForResult(old().getSignInIntent(), LEGACY); } catch (Exception e) { result("google:" + e.getClass().getSimpleName()); } }
  boolean onResult(int q, int r, Intent d) {
    if (q == PICK) {
      try { exchange(Identity.getSignInClient(a).getSignInCredentialFromIntent(d).getGoogleIdToken()); }
      catch (ApiException e) { if (e.getStatusCode() == CommonStatusCodes.CANCELED) result("cancel"); else if (e.getStatusCode() == CommonStatusCodes.NETWORK_ERROR) result("net"); else legacy(); }
      catch (Exception e) { legacy(); }
      return true;
    }
    if (q == LEGACY) {
      try { exchange(GoogleSignIn.getSignedInAccountFromIntent(d).getResult(ApiException.class).getIdToken()); }
      catch (ApiException e) { int c = e.getStatusCode(); result(c == 12501 || c == CommonStatusCodes.CANCELED ? "cancel" : c == CommonStatusCodes.NETWORK_ERROR ? "net" : c == CommonStatusCodes.DEVELOPER_ERROR ? "sha" : "google:" + c); }
      catch (Exception e) { result("google:" + e.getClass().getSimpleName()); }
      return true;
    }
    return false;
  }
  private void exchange(String idToken) {
    if (idToken == null) { result("setup"); return; }
    ex.execute(() -> {
      try {
        Res r = http("POST", "https://identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=" + key, "application/json", new JSONObject().put("postBody", "id_token=" + URLEncoder.encode(idToken, "UTF-8") + "&providerId=google.com").put("requestUri", "http://localhost").put("returnSecureToken", true).put("returnIdpCredential", false).toString(), null);
        if (r.code != 200) { result("firebase:" + msg(r.body)); return; }
        JSONObject o = new JSONObject(r.body);
        synchronized (this) { token = o.getString("idToken"); exp = System.currentTimeMillis() + o.optLong("expiresIn", 3600) * 1000 - 120000; }
        sp.edit().putString("uid", o.getString("localId")).putString("email", o.optString("email")).putString("name", o.optString("displayName")).putString("refresh", o.getString("refreshToken")).commit(); result("");
      } catch (IOException e) { result("net"); } catch (Exception e) { result("firebase:" + e.getClass().getSimpleName()); }
    });
  }
  private static String msg(String b) { try { return new JSONObject(b).getJSONObject("error").getString("message"); } catch (Exception e) { return "?"; } }
  void logout() {
    synchronized (this) { token = null; } sp.edit().clear().commit();
    if (test.isEmpty() && !client.isEmpty()) try { Identity.getSignInClient(a).signOut(); old().signOut(); } catch (Exception e) { }
  }

  private static String b64(String s) { return android.util.Base64.encodeToString(s.getBytes(StandardCharsets.UTF_8), 11); }
  /** A fresh ID token, or null when the person has to sign in again. */
  private synchronized String token(boolean force) throws IOException, JSONException {
    if (!test.isEmpty()) { long n = System.currentTimeMillis() / 1000; return b64("{\"alg\":\"none\",\"typ\":\"JWT\"}") + "." + b64("{\"sub\":\"tester\",\"user_id\":\"tester\",\"aud\":\"" + project + "\",\"iss\":\"https://securetoken.google.com/" + project + "\",\"iat\":" + n + ",\"exp\":" + (n + 3600) + "}") + "."; }
    if (token != null && !force && System.currentTimeMillis() < exp) return token;
    String rt = sp.getString("refresh", ""); if (rt.isEmpty()) return null;
    Res r = http("POST", "https://securetoken.googleapis.com/v1/token?key=" + key, "application/x-www-form-urlencoded", "grant_type=refresh_token&refresh_token=" + URLEncoder.encode(rt, "UTF-8"), null);
    if (r.code == 400 || r.code == 401 || r.code == 403) return null; if (r.code != 200) throw new IOException("token " + r.code);
    JSONObject o = new JSONObject(r.body); token = o.getString("id_token"); exp = System.currentTimeMillis() + o.optLong("expires_in", 3600) * 1000 - 120000; sp.edit().putString("refresh", o.getString("refresh_token")).commit(); return token;
  }

  /** path is ":commit", or a path below the user's own folder. Status 0 means no connection, 401 means sign in again. */
  void req(String id, String method, String path, String body) {
    ex.execute(() -> {
      int code = 0; String out = "";
      try {
        String uid = sp.getString("uid", ""), root = "/v1/projects/" + project + "/databases/(default)/documents", own = "/users/" + uid;
        if (uid.isEmpty()) code = 401;
        else if (!(path.equals(":commit") || path.equals(own + ":runQuery") || path.startsWith(own + "/")) || path.contains("..")) code = 400;
        else {
          String t = token(false); if (t == null) code = 401;
          else { String url = (test.isEmpty() ? "https://firestore.googleapis.com" : test) + root + path; Res r = http(method, url, "application/json", body.isEmpty() ? null : body, t); if (r.code == 401 && (t = token(true)) != null) r = http(method, url, "application/json", body.isEmpty() ? null : body, t); code = r.code; out = r.body; }
        }
      } catch (IOException e) { code = 0; } catch (Exception e) { code = -1; out = String.valueOf(e); }
      js.run("window.cloudDone&&cloudDone(" + JSONObject.quote(id) + "," + code + "," + JSONObject.quote(out) + ")");
    });
  }
  private static class Res { int code; String body; }
  private Res http(String method, String url, String type, String body, String bearer) throws IOException {
    HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection(); c.setConnectTimeout(15000); c.setReadTimeout(45000); c.setRequestMethod(method); c.setRequestProperty("X-Android-Package", "com.uzzi.aybey"); c.setRequestProperty("X-Android-Cert", SHA1);
    if (bearer != null) c.setRequestProperty("Authorization", "Bearer " + bearer);
    try {
      if (body != null) { byte[] b = body.getBytes(StandardCharsets.UTF_8); c.setDoOutput(true); c.setRequestProperty("Content-Type", type); c.setFixedLengthStreamingMode(b.length); try (OutputStream o = c.getOutputStream()) { o.write(b); } }
      Res r = new Res(); r.code = c.getResponseCode(); try (InputStream i = r.code < 400 ? c.getInputStream() : c.getErrorStream()) { r.body = read(i); } return r;
    } finally { c.disconnect(); }
  }
  void close() { ex.shutdown(); }
}
