'use strict';
/* Pure calculations. Money is always whole paisa (1 taka = 100). No DOM here, so node can test it. */
var Core = (function () {
  var api, OLD = { cat: {"খাবার": "c_food", "বাজার": "c_grocery", "যাতায়াত": "c_travel", "বাসা ভাড়া": "c_rent", "বিল": "c_bills", "মোবাইল ও ইন্টারনেট": "c_phone", "পড়াশোনা": "c_study", "চিকিৎসা": "c_health", "কেনাকাটা": "c_shop", "পরিবার": "c_family", "বিনোদন": "c_fun", "অন্যান্য": "c_other", "ফ্রিল্যান্সিং": "s_free", "ব্যবসা": "s_biz", "বোনাস": "s_bonus", "উপহার": "s_gift"}, how: {"ক্যাশ": "h_cash", "বিকাশ": "h_bkash", "নগদ অ্যাপ": "h_nagad", "রকেট": "h_rocket", "কার্ড": "h_card", "ব্যাংক": "h_bank"} }; // names version 1.0 stored as Bangla text
  function num(s) { return !api.L.bn ? String(s) : String(s).replace(/\d/g, function (d) { return '০১২৩৪৫৬৭৮৯'[d]; }); }
  function en(s) { // Bangla, Hindi, Arabic and Persian digits -> 0-9
    return String(s).replace(/[০-৯०-९٠-٩۰-۹]/g, function (d) { var c = d.charCodeAt(0); return c - [0x9E6, 0x966, 0x6F0, 0x660].filter(function (z) { return c >= z; })[0]; }).replace(/٫/g, '.').replace(/[٬،]/g, ',');
  }
  function amt(s) { // text -> paisa, or null when it is not a clean amount
    s = en(s).replace(/[৳\s]/g, '');
    if (/^\d+,\d{1,2}$/.test(s)) s = s.replace(',', '.'); // 12,50 is how French and Spanish write 12.50
    s = s.replace(/,/g, '');
    if (!/^(\d{1,10}(\.\d{0,2})?|\.\d{1,2})$/.test(s)) return null;
    return Math.round(parseFloat(s) * 100);
  }
  function fmt(p) {
    var a = Math.abs(p), t = String(Math.floor(a / 100)), c = a % 100;
    if (t.length > 3) t = t.slice(0, -3).replace(/\B(?=(\d\d)+$)/g, ',') + ',' + t.slice(-3);
    var m = api.L.rtl ? '\u200E' : ''; // keeps "৳ 1,000" in order inside Arabic
    return m + (p < 0 ? '−' : '') + '৳\u00A0' + t + (c ? '.' + (c < 10 ? '0' : '') + c : '') + m;
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function isDate(s) { if (!/^\d{4}-\d\d-\d\d$/.test(s)) return false; var d = toD(s); return iso(d) === s; }
  function toD(s) { return new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)); }
  function days(a, b) { return Math.round((toD(b) - toD(a)) / 864e5); }
  function addM(ym, n) { var k = +ym.slice(0, 4) * 12 + (+ym.slice(5, 7)) - 1 + n; return Math.floor(k / 12) + '-' + pad(k % 12 + 1); }
  function lastDay(ym) { return ym + '-' + pad(new Date(+ym.slice(0, 4), +ym.slice(5, 7), 0).getDate()); }
  function put(t, a) { return t.replace(/\{(\d)\}/g, function (_, i) { return a[+i]; }); }
  function dm(s) { return put(api.L.dm, [num(+s.slice(8, 10)), api.L.mon[+s.slice(5, 7) - 1]]); }
  function dmy(s) { return put(api.L.dmy, [num(+s.slice(8, 10)), api.L.mon[+s.slice(5, 7) - 1], num(s.slice(0, 4))]); }
  function my(ym) { return put(api.L.my, [api.L.mon[+ym.slice(5, 7) - 1], num(ym.slice(0, 4))]); }
  function sum(a, f) { var t = 0; for (var i = 0; i < a.length; i++) t += f ? f(a[i]) : a[i]; return t; }

  function blank() {
    return { app: 'aybey', v: 1, salary: {}, tx: [], places: [], sav: [], people: [], loans: [], cats: [], srcs: [],
      set: { name: '', time: '09:00', before: 1, theme: 'auto', lang: 'en' }, exported: '' };
  }
  // A month's salary: its own value, else the latest earlier one marked "carry on" (never for future months).
  function salary(D, ym, now) {
    if (D.salary[ym]) return { amt: D.salary[ym].amt, own: true, carry: D.salary[ym].carry };
    var best = '';
    if (ym <= now) Object.keys(D.salary).forEach(function (k) { if (k < ym && k > best && D.salary[k].carry) best = k; });
    return best ? { amt: D.salary[best].amt, own: false, carry: true, from: best } : { amt: 0, own: false, carry: true };
  }
  function months(a, b) { var r = []; while (a <= b) { r.push(a); a = addM(a, 1); } return r; }
  function range(D, a, b, now) { // totals for months a..b inclusive
    var inR = function (x) { var m = x.date.slice(0, 7); return m >= a && m <= b; };
    var ex = D.tx.filter(function (x) { return x.t === 'ex' && inR(x); }), inc = D.tx.filter(function (x) { return x.t === 'in' && inR(x); });
    var sv = D.sav.filter(inR), A = function (x) { return x.amt; };
    var r = { ex: ex, inc: inc, sv: sv, salary: sum(months(a, b), function (m) { return salary(D, m, now).amt; }), other: sum(inc, A), spent: sum(ex, A) };
    r.dep = sum(sv, function (x) { return x.t === 'in' ? x.amt : 0; });
    r.wd = sum(sv, function (x) { return x.t === 'out' ? x.amt : 0; });
    r.income = r.salary + r.other; r.left = r.income - r.spent; r.saved = r.dep - r.wd;
    return r;
  }
  function group(list, key) {
    var m = {}; list.forEach(function (x) { var k = x[key] || '—'; m[k] = (m[k] || 0) + x.amt; });
    return Object.keys(m).map(function (k) { return [k, m[k]]; }).sort(function (p, q) { return q[1] - p[1]; });
  }
  function weeks(ex) { var w = [0, 0, 0, 0, 0]; ex.forEach(function (x) { w[Math.floor((+x.date.slice(8) - 1) / 7)] += x.amt; }); return w; }
  function place(D, id, skip) { return sum(D.sav, function (x) { return x.pid === id && x.id !== skip ? (x.t === 'in' ? x.amt : -x.amt) : 0; }); }
  function rem(l) { return l.amt - sum(l.pays, function (p) { return p.amt; }); }
  function person(D, id) {
    var g = 0, o = 0;
    D.loans.forEach(function (l) { if (l.pid === id) { if (l.dir === 'get') g += rem(l); else o += rem(l); } });
    return { get: g, owe: o, net: g - o };
  }
  function byDue(a, b) { return (a.due || '9999') < (b.due || '9999') ? -1 : (a.due || '9999') > (b.due || '9999') ? 1 : a.date < b.date ? -1 : 1; }
  // Set what each side owes against the other; earliest due first. The shared `off` id lets it be undone as one.
  function offset(D, id, date, uid) {
    var p = person(D, id), k = Math.min(p.get, p.owe), off = uid();
    if (k <= 0) return 0;
    ['get', 'owe'].forEach(function (dir) {
      var left = k;
      D.loans.filter(function (l) { return l.pid === id && l.dir === dir && rem(l) > 0; }).sort(byDue).forEach(function (l) {
        var a = Math.min(left, rem(l)); if (a <= 0) return;
        l.pays.push({ id: uid(), amt: a, date: date, off: off }); l.u = Date.now(); left -= a;
      });
    });
    return k;
  }

  // Turn any parsed file into safe, complete data, or null when it is not one of ours.
  function clean(o, uid) {
    if (!o || typeof o !== 'object' || o.app !== 'aybey') return null;
    var B = blank(), str = function (s, n) { return typeof s === 'string' ? s.slice(0, n) : ''; };
    var id = function (s) { return typeof s === 'string' && /^[\w-]{1,40}$/.test(s) ? s : uid(); };
    var ok = function (n) { return typeof n === 'number' && isFinite(n) && n > 0 && n < 1e13 && Math.floor(n) === n; };
    var arr = function (a) { return Array.isArray(a) ? a.filter(function (x) { return x && typeof x === 'object'; }) : []; };
    var u = function (x) { return typeof x.u === 'number' && isFinite(x.u) ? x.u : 0; };
    var dt = function (s) { return typeof s === 'string' && isDate(s); };
    Object.keys(o.salary || {}).forEach(function (k) {
      var s = o.salary[k]; if (/^\d{4}-(0[1-9]|1[0-2])$/.test(k) && s && (s.amt === 0 || ok(s.amt))) B.salary[k] = { amt: s.amt, carry: !!s.carry, u: u(s) };
    });
    arr(o.tx).forEach(function (x) { if (ok(x.amt) && dt(x.date)) B.tx.push({ id: id(x.id), t: x.t === 'in' ? 'in' : 'ex', amt: x.amt, date: x.date, cat: OLD.cat[x.cat] || str(x.cat, 40), how: OLD.how[x.how] || str(x.how, 40), note: str(x.note, 200), u: u(x) }); });
    var named = function (a, to) { var have = {}; arr(a).forEach(function (x) { var n = str(x.name, 60).trim(); if (n) { var i = id(x.id); have[i] = 1; to.push({ id: i, name: n, note: str(x.note, 200), u: u(x) }); } }); return have; };
    var pl = named(o.places, B.places), pe = named(o.people, B.people);
    arr(o.sav).forEach(function (x) { if (ok(x.amt) && dt(x.date) && pl[x.pid]) B.sav.push({ id: id(x.id), pid: x.pid, t: x.t === 'out' ? 'out' : 'in', amt: x.amt, date: x.date, note: str(x.note, 200), u: u(x) }); });
    arr(o.loans).forEach(function (x) {
      if (!ok(x.amt) || !dt(x.date) || !pe[x.pid]) return;
      var l = { id: id(x.id), pid: x.pid, dir: x.dir === 'owe' ? 'owe' : 'get', amt: x.amt, date: x.date, due: dt(x.due) ? x.due : '', note: str(x.note, 200), pays: [], u: u(x) };
      arr(x.pays).forEach(function (p) { if (ok(p.amt) && dt(p.date) && p.amt <= rem(l)) { var q = { id: id(p.id), amt: p.amt, date: p.date }; if (p.off) q.off = id(p.off); l.pays.push(q); } });
      B.loans.push(l);
    });
    ['cats', 'srcs'].forEach(function (k) { (Array.isArray(o[k]) ? o[k] : []).forEach(function (c) { c = str(c, 40).trim(); if (c && B[k].indexOf(c) < 0) B[k].push(c); }); });
    var s = o.set || {};
    B.set.name = str(s.name, 60); if (/^([01]\d|2[0-3]):[0-5]\d$/.test(s.time)) B.set.time = s.time;
    if ([0, 1, 2, 3, 7].indexOf(s.before) >= 0) B.set.before = s.before; if (['auto', 'light', 'dark'].indexOf(s.theme) >= 0) B.set.theme = s.theme;
    if (['en', 'bn', 'hi', 'ar', 'es', 'fr', 'zh'].indexOf(s.lang) >= 0) B.set.lang = s.lang;
    B.exported = dt(o.exported) ? o.exported : '';
    return B;
  }
  // Join two phones' data: same record -> newer one wins; same-named person/place -> one entry.
  function merge(A, B) {
    var R = JSON.parse(JSON.stringify(A)); B = JSON.parse(JSON.stringify(B));
    [['people', 'loans'], ['places', 'sav']].forEach(function (k) {
      var map = {};
      B[k[0]].forEach(function (p) {
        var same = R[k[0]].filter(function (q) { return q.id === p.id; })[0] || R[k[0]].filter(function (q) { return q.name.trim().toLowerCase() === p.name.trim().toLowerCase(); })[0];
        if (!same) R[k[0]].push(p); else { map[p.id] = same.id; if (same.id === p.id && p.u > same.u) { same.name = p.name; same.note = p.note; same.u = p.u; } }
      });
      B[k[1]].forEach(function (x) { if (map[x.pid]) x.pid = map[x.pid]; });
    });
    ['tx', 'sav', 'loans'].forEach(function (k) {
      var at = {}; R[k].forEach(function (x, i) { at[x.id] = i; });
      B[k].forEach(function (x) { if (at[x.id] === undefined) R[k].push(x); else if (x.u > R[k][at[x.id]].u) R[k][at[x.id]] = x; });
    });
    Object.keys(B.salary).forEach(function (m) { if (!R.salary[m] || B.salary[m].u > R.salary[m].u) R.salary[m] = B.salary[m]; });
    ['cats', 'srcs'].forEach(function (k) { B[k].forEach(function (c) { if (R[k].indexOf(c) < 0) R[k].push(c); }); });
    if (!R.set.name) R.set.name = B.set.name;
    return R;
  }
  return api = { L: { bn: false, rtl: false, mon: 'January,February,March,April,May,June,July,August,September,October,November,December'.split(','), dm: '{0} {1}', dmy: '{0} {1} {2}', my: '{0} {1}' }, num: num, en: en, amt: amt, fmt: fmt, iso: iso, isDate: isDate, days: days, addM: addM, lastDay: lastDay, dm: dm, dmy: dmy, my: my, sum: sum,
    blank: blank, salary: salary, months: months, range: range, group: group, weeks: weeks, place: place, rem: rem, person: person, byDue: byDue, offset: offset, clean: clean, merge: merge };
})();
if (typeof module !== 'undefined') module.exports = Core;
