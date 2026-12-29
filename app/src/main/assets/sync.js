'use strict';
/* Google account sync. Every expense, saving, debt, person, place and month salary is its own Firestore document
   under users/{uid}/aybey. M.m remembers what the server last had, so changes from two phones are merged, not overwritten. */
var Sync = (function () {
  var C = Core, H, N, st = 'off', err = '', u = null, M, busy = null, again = false, tick = 0, wait = 0, cb = {}, n = 0, late = false;
  function fresh() { return { v: 1, cur: '', last: 0, owner: null, m: {} }; }
  function stab(v) { return v && typeof v === 'object' ? Array.isArray(v) ? '[' + v.map(stab).join() + ']' : '{' + Object.keys(v).filter(function (k) { return v[k] !== undefined; }).sort().map(function (k) { return JSON.stringify(k) + ':' + stab(v[k]); }).join() + '}' : v === undefined ? 'null' : JSON.stringify(v); }
  function clone(v) { return v == null ? null : JSON.parse(JSON.stringify(v)); }
  function isO(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function strs(a) { return Array.isArray(a) && a.every(function (x) { return typeof x === 'string'; }); }
  function ids(a) { return Array.isArray(a) && a.every(function (x) { return isO(x) && x.id; }); }
  function uniq(a) { return a.filter(function (x, i) { return a.indexOf(x) === i; }); }
  // b: last common version, l: this phone, r: server, pl: this phone's edit is newer
  function merge3(b, l, r, pl) {
    var a = stab(l), z = stab(r), o; if (a === z) return l; if (b !== undefined) { var y = stab(b); if (a === y) return r; if (z === y) return l; }
    if (l == null) return r; if (r == null) return l;
    if (isO(l) && isO(r)) { o = {}; uniq(Object.keys(r).concat(Object.keys(l))).forEach(function (k) { var v = merge3(isO(b) ? b[k] : undefined, l[k], r[k], pl); if (v !== undefined) o[k] = v; }); return o; }
    if (strs(l) && strs(r)) { var B0 = strs(b) ? b : []; return uniq(r.concat(l)).filter(function (x) { return B0.indexOf(x) < 0 || (l.indexOf(x) >= 0 && r.indexOf(x) >= 0); }); }
    if (ids(l) && ids(r)) {
      var mp = function (q) { var m = {}; (ids(q) ? q : []).forEach(function (x) { m[x.id] = x; }); return m; }, B = mp(b), L = mp(l), R = mp(r); o = [];
      uniq(r.concat(l).map(function (x) { return x.id; })).forEach(function (id) { var x = B[id], p = L[id], q = R[id]; if (x && !p && stab(q) === stab(x)) return; if (x && !q && stab(p) === stab(x)) return; o.push(!p ? q : !q ? p : merge3(x, p, q, pl)); }); return o;
    }
    return pl ? l : r;
  }
  var KIND = { tx: 'tx', pl: 'places', pe: 'people', sv: 'sav', ln: 'loans' };
  function recs(D) {
    var o = {}; Object.keys(KIND).forEach(function (p) { D[KIND[p]].forEach(function (x) { o[p + '-' + x.id] = x; }); });
    Object.keys(D.salary).forEach(function (m) { o['sal-' + m] = D.salary[m]; }); o.set = D.set; o.lists = { cats: D.cats, srcs: D.srcs }; return o;
  }
  function putRec(D, k, v) {
    if (k === 'set') { if (v) D.set = v; return; } if (k === 'lists') { if (v) { D.cats = v.cats || []; D.srcs = v.srcs || []; } return; }
    var p = k.slice(0, k.indexOf('-')), id = k.slice(p.length + 1); if (p === 'sal') { if (v) D.salary[id] = v; else delete D.salary[id]; return; }
    var a = D[KIND[p]]; if (!a) return; var i = a.findIndex(function (x) { return x.id === id; }); if (v) { if (i < 0) a.push(v); else a[i] = v; } else if (i >= 0) a.splice(i, 1);
  }
  // After a merge: no debt or saving without its person or place, and one entry per name.
  function tidy(D, old) {
    [['people', 'loans', 'pe-'], ['places', 'sav', 'pl-']].forEach(function (k) {
      var by = {}, map = {}; D[k[0]].forEach(function (p) { by[p.id] = 1; });
      D[k[1]].forEach(function (x) { if (by[x.pid]) return; by[x.pid] = 1; var o = old[k[2] + x.pid] || (M.m[k[2] + x.pid] || {}).b; D[k[0]].push({ id: x.pid, name: o ? o.name : '?', note: o ? o.note : '', u: Date.now() }); });
      by = {}; D[k[0]].forEach(function (p) { var q = p.name.trim().toLowerCase(); if (q === '?') return; if (!by[q]) by[q] = p; else { var keep = by[q].id < p.id ? by[q] : p, drop = keep === p ? by[q] : p; map[drop.id] = keep.id; if (!keep.note) keep.note = drop.note; by[q] = keep; } });
      var to = function (id) { while (map[id]) id = map[id]; return id; };
      D[k[1]].forEach(function (x) { x.pid = to(x.pid); }); D[k[0]] = D[k[0]].filter(function (p) { return !map[p.id]; });
    }); return D;
  }

  function call(method, path, body) { return new Promise(function (ok) { var id = 'r' + (++n), t = setTimeout(function () { if (cb[id]) cb[id](0, ''); }, 150000); cb[id] = function (c, b) { clearTimeout(t); delete cb[id]; var j = null; try { j = JSON.parse(b); } catch (e) {} ok({ c: c, j: j }); }; N.cloudReq(id, method, path, body ? JSON.stringify(body) : ''); }); }
  function fail(r) { return Error(r.c === 0 ? 'net' : r.c === 401 ? 'again' : r.c === 403 ? 'rules' : r.c === 404 && /database/i.test(JSON.stringify(r.j)) ? 'nodb' : r.c === 429 ? 'quota' : String(r.c)); }
  function keep() { if (!N.syncSave(JSON.stringify(M))) throw Error('disk'); }
  function set(s) { var was = st; st = s; H.status(was, s); }

  async function pull(full) {
    var docs = [], after = null, from = full || !M.cur ? '' : new Date(Date.parse(M.cur) - 2e4).toISOString();
    for (; ;) {
      var q = { from: [{ collectionId: 'aybey' }], orderBy: [{ field: { fieldPath: 's' } }, { field: { fieldPath: '__name__' } }], limit: 300 };
      if (from) q.where = { fieldFilter: { field: { fieldPath: 's' }, op: 'GREATER_THAN_OR_EQUAL', value: { timestampValue: from } } }; if (after) q.startAt = { values: after, before: false };
      var r = await call('POST', '/users/' + u.uid + ':runQuery', { structuredQuery: q }); if (r.c !== 200) throw fail(r);
      var ds = r.j.filter(function (x) { return x.document; }).map(function (x) { return x.document; }); docs = docs.concat(ds); if (ds.length < 300) break;
      var z = ds[ds.length - 1]; after = [{ timestampValue: z.fields.s.timestampValue }, { referenceValue: z.name }];
    }
    /* from here on nothing waits, so the person cannot change anything in between */
    var D = H.get(), R = recs(D), ch = {}, met = {}, seen = {}, cur = M.cur, any = false;
    docs.forEach(function (d) {
      var k = d.name.slice(d.name.lastIndexOf('/') + 1), f = d.fields, s = f.s.timestampValue, m = M.m[k]; seen[k] = 1; if (!cur || Date.parse(s) > Date.parse(cur)) cur = s;
      if (m && m.ut === d.updateTime) return; var v = f.d && f.d.booleanValue ? null : JSON.parse(f.j.stringValue), l = R[k] || null, du = +(f.u ? f.u.integerValue : 0), w;
      if (m) w = merge3(m.b, l, v, k === 'set' || (l && v ? l.u > v.u : true));
      else if (k === 'set') w = v || l; else if (k === 'lists') w = merge3(undefined, l, v, false);
      else w = !l ? v : !v ? (l.u > du ? l : null) : l.u > v.u ? l : v;
      met[k] = { ut: d.updateTime, b: v }; if (stab(w) !== stab(l)) { ch[k] = clone(w); any = true; }
    });
    if (any) {
      if (H.typing()) { late = true; return false; }
      var X = clone(D); Object.keys(ch).forEach(function (k) { putRec(X, k, ch[k]); }); X = C.clean(tidy(X, R), H.uid); if (!X) throw Error('data');
      if (!H.set(X)) throw Error('disk');
    }
    var dirtyM = Object.keys(met).length > 0 || cur !== M.cur; Object.keys(met).forEach(function (k) { M.m[k] = met[k]; });
    if (full) Object.keys(M.m).forEach(function (k) { if (!seen[k]) { delete M.m[k]; dirtyM = true; } });
    M.cur = cur; if (dirtyM) keep(); return true;
  }
  function dirty() {
    var R = recs(H.get()), o = [], par = function (k) { return /^p[le]-/.test(k); };
    uniq2(Object.keys(R), Object.keys(M.m)).forEach(function (k) { var m = M.m[k], v = R[k] || null; if (!m ? !v : stab(v) === stab(m.b)) return; o.push([k, clone(v), v ? par(k) ? 0 : 1 : par(k) ? 3 : 2]); });
    return o.sort(function (a, b) { return a[2] - b[2]; }); // people and places go up before the records that need them
  }
  function uniq2(a, b) { var s = {}; a.concat(b).forEach(function (k) { s[k] = 1; }); return Object.keys(s); }
  async function push() {
    for (var bad = 0; ;) {
      var l = dirty(); if (!l.length) return; var w = [], size = 0, i = 0;
      for (; i < l.length && i < 400; i++) { var k = l[i][0], v = l[i][1], j = v ? JSON.stringify(v) : '', m = M.m[k]; if (i && size + j.length > 2e6) break; size += j.length;
        w.push({ update: { name: 'projects/' + u.project + '/databases/(default)/documents/users/' + u.uid + '/aybey/' + k, fields: { j: { stringValue: j }, d: { booleanValue: !v }, u: { integerValue: String((v && v.u) || Date.now()) } } }, updateTransforms: [{ fieldPath: 's', setToServerValue: 'REQUEST_TIME' }], currentDocument: m ? { updateTime: m.ut } : { exists: false } }); }
      var r = await call('POST', ':commit', { writes: w });
      if (r.c === 200) { l.slice(0, i).forEach(function (x, q) { M.m[x[0]] = { ut: r.j.writeResults[q].updateTime || r.j.commitTime, b: x[1] }; }); keep(); bad = 0; continue; }
      var s = (r.j && r.j.error && r.j.error.status) || ''; if (!/FAILED_PRECONDITION|ALREADY_EXISTS|NOT_FOUND|ABORTED/.test(s) || (r.c === 404 && /database/i.test(r.j.error.message))) throw fail(r);
      if (++bad > 4) throw Error('busy'); if (!await pull(bad > 1)) return; // another phone was first: merge its version, try again
    }
  }
  function run(force) {
    if (!u || !M || (!force && Date.now() < wait)) return Promise.resolve(); if (busy) { again = true; return busy; }
    set('busy'); late = false;
    return busy = (async function () {
      var s = 'idle';
      try { var c = 0; do { again = false; await pull(); await push(); } while (again && ++c < 4); err = ''; wait = 0; if (!late) { M.last = Date.now(); keep(); } }
      catch (e) { err = e.message; s = err === 'net' ? 'wait' : 'err'; wait = Date.now() + (err === 'quota' ? 18e5 : err === 'net' ? 2e4 : 12e4); if (!/^(net|again|rules|nodb|quota|\d+)$/.test(err)) console.error(e); }
      busy = null; set(u ? s : 'off'); if (late) { clearTimeout(tick); tick = setTimeout(run, 4000); }
    })();
  }
  function readUser() { var o = JSON.parse(N.cloudUser()); u = o.uid ? o : null; return u; }
  async function begin() {
    M.owner = u.uid; keep(); wait = 0; var had = H.used(); set('busy'); if (!had) H.say('y_look'); await run(true);
    if (st !== 'err' && st !== 'wait') H.say(had ? 'y_on' : H.used() ? 'y_back' : 'y_none');
  }
  window.cloudDone = function (id, c, b) { if (cb[id]) cb[id](c, b); };
  window.cloudSigned = function (e) {
    if (e) { set(u ? 'idle' : 'off'); if (e !== 'cancel') { err = e; H.say(why(), 1); err = ''; } return; }
    readUser(); if (M.owner && M.owner !== u.uid && H.used()) { u = null; return H.other(); }
    if (M.owner && M.owner !== u.uid) M = fresh(); begin();
  };
  function why() { return { net: 'y_net', again: 'y_again', rules: 'y_rules', nodb: 'y_nodb', quota: 'y_quota', setup: 'y_setup', sha: 'y_sha' }[err] || ['y_fail', err]; }
  return {
    init: function (h, native) {
      H = h; N = native; if (!N.cloudUser) return; M = null; try { M = JSON.parse(N.syncLoad()); } catch (e) {} if (!M || M.v !== 1) M = fresh();
      if (readUser() && M.owner !== u.uid) { N.cloudLogout(); u = null; } if (u) { st = 'idle'; setTimeout(run, 300); }
      setInterval(function () { if (!document.hidden) run(); }, 60000); window.addEventListener('online', function () { wait = 0; run(); });
    },
    poke: function () { if (u) { clearTimeout(tick); tick = setTimeout(run, 1500); } }, run: run,
    login: function () { wait = 0; N.cloudLogin(); }, yes: function () { M = fresh(); readUser(); begin(); }, no: function () { N.cloudLogout(); u = null; set('off'); },
    logout: async function () { await run(true); N.cloudLogout(); u = null; err = ''; set('off'); },
    user: function () { return u; }, st: function () { return st; }, last: function () { return M ? M.last : 0; }, why: why, can: function () { return !!N.cloudUser; }, _: { stab: stab, merge3: merge3, recs: recs, meta: function () { return M; }, call: call }
  };
})();
