'use strict';
(function () {
var C = Core, fmt = C.fmt, num = C.num, VER = '1.2', DEV = 'Zihad Hasan Uzzal', MAIL = 'jihadhasanujjol@gmail.com';
var LS = null; try { LS = window.localStorage; } catch (e) {}
// Outside the app (browser preview) a stand-in for the Android bridge.
var N = window.N || { load: function () { return (LS && LS.getItem('d')) || ''; }, save: function (j) { LS && LS.setItem('d', j); return true; }, keep: function (j) { this.k = j; return true; }, kept: function () { return this.k || ''; },
  pdf: function (s, n, h) { window.lastPdf = [s, n, h]; }, export: function (j, n, h) { window.lastExp = [j, n, h]; }, pick: function () {}, takeImport: function () { return ''; }, takePerson: function () { return ''; },
  notifOn: function () { return true; }, askNotif: function () {}, testNotif: function () {}, isDark: function () { return false; }, bars: function () {}, lang: function (j) { window.lastLang = j; }, mail: function () {} };
var li = 0; function t(k) { var a = arguments; return TXT[k][li].replace(/\{(\d)\}/g, function (_, i) { return a[+i + 1]; }); }
function nm(x) { return /^[chs]_/.test(x) && TXT[x] ? t(x) : x; } // built-in names are stored as keys, the user's own as typed
var $ = function (s, r) { return (r || document).querySelector(s); };
function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
var seq = 0; function uid() { return Date.now().toString(36) + '-' + (seq++).toString(36) + Math.random().toString(36).slice(2, 7); }
function today() { return C.iso(new Date()); } function nowM() { return today().slice(0, 7); }
function find(a, id) { return a.filter(function (x) { return x.id === id; })[0]; }

var CATS = ['c_food','c_grocery','c_travel','c_rent','c_bills','c_phone','c_study','c_health','c_shop','c_family','c_fun','c_other'];
var SRCS = ['s_free','s_biz','s_bonus','s_gift','c_other'];
var HOWS = ['h_cash','h_bkash','h_nagad','h_rocket','h_card','h_bank'];
var P = { cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>', l: '<path d="M15 5l-7 7 7 7"/>', r: '<path d="M9 5l7 7-7 7"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  cloud: '<path d="M7 18a4.500 4.500 0 0 1-.500-8.970A6 6 0 0 1 18 10.500a3.800 3.800 0 0 1-.500 7.500z"/>', bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/>', set: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="3"/><circle cx="8" cy="17" r="3"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/>',
  home: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h4"/>', sav: '<path d="M4 8h16v12H4zM8 8V5h8v3M12 12v4"/>', debt: '<path d="M4 8h14l-4-4M20 16H6l4 4"/>', rep: '<path d="M4 20h16M7 16v-5M12 16V5M17 16v-8"/>' };
function ic(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + P[n] + '</svg>'; }

var D, S = { tab: 'home', ym: nowM(), rm: 'm', ry: today().slice(0, 4), ra: nowM(), rb: nowM(), debts: true, F: null }, stack = [];
(function () { var s = N.load(), o = null; try { o = s ? C.clean(JSON.parse(s), uid) : null; } catch (e) {} D = o || C.blank(); })();

function hideToast() { $('#toast').style.display = 'none'; }
function save() { hideToast(); if (!N.save(JSON.stringify(D))) toast(t('eSave')); else Sync.poke(); }
// Every change goes through here, so every change can be undone.
function change(f, msg, undo) { var old = JSON.stringify(D); f(); save(); draw(); if (msg) toast(msg, undo && function () { var g = D.set.lang; D = JSON.parse(old); D.set.lang = g; save(); draw(); }); }
var tt; function toast(m, undo) {
  var e = $('#toast'); e.innerHTML = '<div><span>' + esc(m) + '</span>' + (undo ? '<button>' + t('undo') + '</button>' : '') + '</div>'; e.style.display = 'flex';
  if (undo) $('button', e).onclick = function () { e.style.display = 'none'; undo(); };
  clearTimeout(tt); tt = setTimeout(function () { e.style.display = 'none'; }, undo ? 7000 : 3000);
}

/* ---------- small pieces ---------- */
function field(k, v, o) { o = o || {}; return '<input class="in" data-k="' + k + '" value="' + esc(v) + '" placeholder="' + esc(o.ph || '') + '" maxlength="' + (o.max || 200) + '" autocomplete="off"' + (o.num ? ' inputmode="decimal"' : '') + (o.aria ? ' aria-label="' + o.aria + '"' : '') + '>'; }
function lab(x) { return '<span class="lab">' + x + '</span>'; }
function date(k, v, o) { o = o || {}; return '<div class="date">' + ic('cal') + '<span>' + (v ? C.dmy(v) : (o.ph || t('pickDate'))) + '</span><input type="date" data-k="' + k + '" value="' + v + '"' + (o.max ? ' max="' + o.max + '"' : '') + (o.min ? ' min="' + o.min + '"' : '') + ' aria-label="' + (o.aria || t('date')) + '">' + (o.clear && v ? '<button class="x" data-a="cleardate" data-v="' + k + '">' + t('clear') + '</button>' : '') + '</div>'; }
function chips(k, list, v, add) { return '<div class="chips">' + list.map(function (c) { return '<button class="chip" data-a="chip" data-kk="' + k + '" data-v="' + esc(c) + '" aria-pressed="' + (c === v) + '">' + esc(nm(c)) + '</button>'; }).join('') + (add ? '<button class="chip" data-a="' + add + '">' + t('new') + '</button>' : '') + '</div>'; }
function chk(k, v, x) { return '<button class="chk" role="checkbox" aria-checked="' + !!v + '" data-a="chk" data-v="' + k + '"><i>' + ic('ok') + '</i><span>' + x + '</span></button>'; }
function seg(k, list, v) { return '<div class="seg">' + list.map(function (o) { return '<button data-a="seg" data-kk="' + k + '" data-v="' + o[0] + '" aria-pressed="' + (o[0] === v) + '">' + o[1] + '</button>'; }).join('') + '</div>'; }
function head(h, s) { return '<header class="head"><div><h1>' + h + '</h1><p>' + s + '</p></div><button class="ib" data-a="settings" aria-label="' + t('settings') + '">' + ic('set') + '</button></header>'; }
function card(cls, l, v, s) { return '<div class="card ' + cls + '"><span>' + l + '</span><b>' + fmt(v) + '</b>' + (s ? '<small>' + s + '</small>' : '') + '</div>'; }
function cats() { return CATS.slice(0, -1).concat(D.cats, ['c_other']); }
function srcs() { return SRCS.slice(0, -1).concat(D.srcs, ['c_other']); }
function dueTxt(d) { var n = C.days(today(), d); return n === 0 ? t('today') : n === 1 ? t('tomorrow') : n > 0 ? t('dLeft', num(n)) : n === -1 ? t('dLate1') : t('dLate', num(-n)); }
function dueCls(d) { var n = C.days(today(), d); return n <= 0 ? 'r' : n <= 3 ? 'a' : 'b'; }
function openLoans() { return D.loans.filter(function (l) { return C.rem(l) > 0; }); }

/* ---------- screens ---------- */
function newF() { return { amt: '', date: S.ym === nowM() ? today() : C.lastDay(S.ym), cat: S.F ? S.F.cat : 'c_food', how: S.F ? S.F.how : 'h_cash', note: '' }; }
function savedLine(R) { return R.saved ? (R.saved > 0 ? t('savedSub', fmt(R.saved)) : t('tookSub', fmt(-R.saved))) + ' · ' + t('hand', fmt(R.left - R.saved)) : ''; }
function home() {
  var ym = S.ym, sal = C.salary(D, ym, nowM()), R = C.range(D, ym, ym, nowM());
  if (!S.F) S.F = newF();
  if (S.sal == null) { S.sal = sal.amt ? String(sal.amt / 100) : ''; S.carry = sal.own ? sal.carry : true; }
  var dirty = (C.amt(S.sal || '0') !== sal.amt) || (sal.own && S.carry !== sal.carry);
  var near = openLoans().filter(function (l) { return l.due && C.days(today(), l.due) <= Math.max(3, D.set.before); });
  var h = head(t('app'), D.set.name ? t('bookOf', esc(D.set.name)) : t('bookMine'));
  if (near.length) { var late = near.filter(function (l) { return l.due < today(); }).length; h += '<button class="banner ' + (late ? 'r' : 'a') + '" data-a="tab" data-v="debt">' + ic('bell') + '<span>' + t(late ? 'nearLate' : 'nearDue', num(near.length)) + '</span></button>'; }
  if (Sync.can() && !Sync.user() && !used()) h += '<button class="banner b" data-a="gin">' + ic('cloud') + '<span>' + t('y_used') + '</span></button>';
  if (Sync.st() === 'err') h += '<button class="banner r" data-a="settings">' + ic('cloud') + '<span>' + esc(whyT()) + '</span></button>';
  h += '<div class="month"><button class="ib" data-a="mon" data-v="-1" aria-label="' + t('prevM') + '">' + ic('l') + '</button><h2>' + C.my(ym) + '</h2><button class="ib" data-a="mon" data-v="1" aria-label="' + t('nextM') + '"' + (ym >= nowM() ? ' disabled' : '') + '>' + ic('r') + '</button></div>';
  h += '<div class="box">' + lab(t('salary')) + '<div class="inrow">' + field('sal', S.sal, { num: 1, ph: t('egSal'), max: 16, aria: t('salaryA') }) + '<button class="btn" id="salbtn" data-a="salsave"' + (dirty ? '' : ' hidden style="display:none"') + '>' + t('save') + '</button></div>'
    + chk('carry', S.carry, t('carry'))
    + (!sal.own && sal.from ? '<p class="hint">' + t('from', C.my(sal.from)) + '</p>' : '')
    + '<button class="btn soft" data-a="addinc">' + t('addInc') + '</button></div>';
  h += '<div class="cards">' + card('g', t('totInc'), R.income) + card('r', t('totExp'), R.spent)
    + card((R.left < 0 ? 'r' : 'b') + ' wide', R.left < 0 ? t('over') : t('left'), R.left, savedLine(R)) + '</div>';
  var F = S.F;
  h += '<section data-form="F"><h2>' + t('addExp') + '</h2>' + lab(t('howMuch')) + field('amt', F.amt, { num: 1, ph: t('amtPh'), max: 16, aria: t('amount') }) + lab(t('cat')) + chips('cat', cats(), F.cat, 'newcat')
    + lab(t('how')) + chips('how', HOWS, F.how) + lab(t('where')) + field('note', F.note, { ph: t('whereEg'), aria: t('note') }) + lab(t('date')) + date('date', F.date, { max: today() }) + '<button class="btn" data-a="addex">' + t('saveExp') + '</button></section>';
  h += '<section><h2>' + t('weekly') + '</h2>' + C.weeks(R.ex).map(function (w, i) { var last = +C.lastDay(ym).slice(8); if (i === 4 && last < 29) return ''; return '<div class="row"><span>' + t('week', num(i + 1)) + ' <small style="display:inline">' + t('wdays', num(i * 7 + 1), num(Math.min(i * 7 + 7, last))) + '</small></span><span>' + fmt(w) + '</span></div>'; }).join('') + '</section>';
  if (R.inc.length) h += '<section><h2>' + t('incList') + '</h2>' + txList(R.inc) + '</section>';
  h += '<section><h2>' + t('expList') + '</h2>' + (R.ex.length ? txList(R.ex) : '<div class="empty">' + t('noExp') + '</div>') + '</section>';
  return h + '<section class="total"><span>' + t('monTotal') + '</span><b class="tr">' + fmt(R.spent) + '</b></section>';
}
function txList(a) {
  var h = '', day = '', by = {}; a.forEach(function (x) { by[x.date] = (by[x.date] || 0) + x.amt; });
  a.slice().sort(function (p, q) { return p.date < q.date ? 1 : p.date > q.date ? -1 : q.u - p.u; }).forEach(function (x) {
    if (x.date !== day) { day = x.date; h += '<div class="day"><span>' + C.dm(day) + '</span><span>' + fmt(by[day]) + '</span></div>'; }
    h += '<button class="row" data-a="edittx" data-v="' + x.id + '"><span class="m">' + esc(nm(x.cat)) + '<small>' + esc([x.note, nm(x.how)].filter(Boolean).join(' · ')) + '</small></span><span>' + fmt(x.amt) + '</span></button>';
  });
  return h;
}
function savings() {
  var tot = C.sum(D.places, function (p) { return C.place(D, p.id); });
  var h = head(t('savings'), t('savSub')) + '<div class="cards">' + card('b wide', t('savTot'), tot) + '</div>';
  h += D.places.map(function (p) { var last = D.sav.filter(function (x) { return x.pid === p.id; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; })[0];
    return '<button class="pp" data-a="place" data-v="' + p.id + '"><span class="t"><span class="m">' + esc(p.name) + '</span><span class="tb">' + fmt(C.place(D, p.id)) + '</span></span>' + (p.note ? '<small>' + esc(p.note) + '</small>' : '') + (last ? '<small>' + t('lastTx', C.dmy(last.date)) + '</small>' : '') + '</button>'; }).join('')
    || '<div class="empty">' + t('savEmpty') + '</div>';
  return h + (D.places.length ? '<button class="btn" data-a="addsav">' + t('addSav') + '</button>' : '') + '<button class="btn ' + (D.places.length ? 'line' : '') + '" data-a="addplace">' + t('addPlace') + '</button>';
}
function resText(net) { return net > 0 ? [t('iGet', fmt(net)), 'tg'] : net < 0 ? [t('iOwe', fmt(-net)), 'tr'] : [t('even'), 'tb']; }
function debt() {
  var g = 0, o = 0; openLoans().forEach(function (l) { if (l.dir === 'get') g += C.rem(l); else o += C.rem(l); });
  var h = head(t('debts'), t('debtSub')) + '<div class="cards">' + card('g', t('totGet'), g) + card('r', t('mustPay'), o)
    + card((g - o < 0 ? 'r' : 'b') + ' wide', g - o < 0 ? t('netOwe') : g - o > 0 ? t('netGet') : t('netZero'), Math.abs(g - o)) + '</div>'
    + '<button class="btn" data-a="addloan">' + t('addLoan') + '</button>';
  var due = openLoans().filter(function (l) { return l.due; }).sort(C.byDue);
  if (due.length && !N.notifOn()) h += '<button class="banner a" style="margin-top:14px" data-a="asknotif">' + ic('bell') + '<span>' + t('notifOff') + '</span></button>';
  if (due.length) h += '<section><h2>' + t('upcoming') + '</h2>' + due.slice(0, S.alldue ? 999 : 5).map(function (l) { return '<button class="row" data-a="person" data-v="' + l.pid + '"><span class="m">' + t(l.dir === 'get' ? 'getFrom' : 'payTo', esc(find(D.people, l.pid).name)) + '<small>' + C.dmy(l.due) + '</small><span class="tag ' + dueCls(l.due) + '">' + dueTxt(l.due) + '</span></span><span class="' + (l.dir === 'get' ? 'tg' : 'tr') + '">' + fmt(C.rem(l)) + '</span></button>'; }).join('')
    + (due.length > 5 && !S.alldue ? '<button class="btn line" data-a="alldue">' + t('more', num(due.length - 5)) + '</button>' : '') + '</section>';
  var on = [], off = []; D.people.forEach(function (p) { var r = C.person(D, p.id); (r.get || r.owe ? on : off).push([p, r]); });
  on.sort(function (a, b) { return Math.abs(b[1].net) - Math.abs(a[1].net); });
  h += '<section><h2>' + t('byPerson') + '</h2>' + (on.map(function (x) { var rt = resText(x[1].net); return '<button class="pp" data-a="person" data-v="' + x[0].id + '"><span class="t"><span class="m">' + esc(x[0].name) + '</span><span class="' + rt[1] + '">' + rt[0] + '</span></span><div class="cols"><div><span>' + t('meGet') + '</span><b>' + fmt(x[1].get) + '</b></div><div><span>' + t('heGet') + '</span><b>' + fmt(x[1].owe) + '</b></div></div></button>'; }).join('') || '<div class="empty">' + t('noDebt') + '</div>');
  if (off.length) h += '<p class="hint" style="margin-top:12px">' + t('settledPpl') + '</p>' + off.map(function (x) { return '<button class="row" data-a="person" data-v="' + x[0].id + '"><span class="m">' + esc(x[0].name) + '</span><span class="tb">৳ 0</span></button>'; }).join('');
  return h + '</section>';
}
function period() { return S.rm === 'm' ? [S.ym, S.ym] : S.rm === 'y' ? [S.ry + '-01', S.ry === today().slice(0, 4) ? nowM() : S.ry + '-12'] : S.ra <= S.rb ? [S.ra, S.rb] : [S.rb, S.ra]; }
function busy(a, b) { // months in the period, without the empty ones before the first record
  var ms = C.months(a, b), has = function (m) { var r = C.range(D, m, m, nowM()); return r.income || r.spent || r.dep || r.wd; };
  while (ms.length > 1 && !has(ms[0])) ms.shift(); return ms;
}
function pname(p) { return S.rm === 'y' ? t('yearN', num(S.ry)) : p[0] === p[1] ? C.my(p[0]) : C.my(p[0]) + ' – ' + C.my(p[1]); }
function monthOpts(v) { // from the first record up to this month
  var lo = Object.keys(D.salary).concat(D.tx.map(function (x) { return x.date.slice(0, 7); }), D.sav.map(function (x) { return x.date.slice(0, 7); }), [C.addM(nowM(), -11)]).sort()[0];
  return C.months(lo, nowM()).reverse().map(function (m) { return '<option value="' + m + '"' + (m === v ? ' selected' : '') + '>' + C.my(m) + '</option>'; }).join('');
}
function report() {
  var p = period(), R = C.range(D, p[0], p[1], nowM()), ms = busy(p[0], p[1]);
  var h = head(t('report'), t('repSub')) + seg('rm', [['m', t('month')], ['y', t('year')], ['c', t('custom')]], S.rm);
  if (S.rm === 'c') h += '<div class="two" style="margin-bottom:14px"><label>' + lab(t('fromM')) + '<select class="in" data-k="ra">' + monthOpts(S.ra) + '</select></label><label>' + lab(t('toM')) + '<select class="in" data-k="rb">' + monthOpts(S.rb) + '</select></label></div>';
  else h += '<div class="month"><button class="ib" data-a="per" data-v="-1" aria-label="' + t('prev') + '">' + ic('l') + '</button><h2>' + pname(p) + '</h2><button class="ib" data-a="per" data-v="1" aria-label="' + t('next') + '"' + ((S.rm === 'm' ? S.ym >= nowM() : S.ry >= today().slice(0, 4)) ? ' disabled' : '') + '>' + ic('r') + '</button></div>';
  h += '<div class="cards">' + card('g', t('totInc'), R.income, R.other ? t('salN', fmt(R.salary)) + '<br>' + t('othN', fmt(R.other)) : '') + card('r', t('totExp2'), R.spent) + card((R.left < 0 ? 'r' : 'b') + ' wide', R.left < 0 ? t('over') : t('left'), R.left, savedLine(R)) + '</div>';
  var bars = function (h2, list) { return '<section><h2>' + h2 + '</h2>' + list.map(function (x) { var pc = x[1] / R.spent * 100; return '<div class="bar"><div><span>' + esc(nm(x[0])) + ' <small>' + num(pc < 1 ? '<1' : Math.round(pc)).replace('<', '&lt;') + '%</small></span><b>' + fmt(x[1]) + '</b></div><i><u style="width:' + (x[1] / list[0][1] * 100).toFixed(1) + '%"></u></i></div>'; }).join('') + '</section>'; };
  if (R.spent) h += bars(t('byCat'), C.group(R.ex, 'cat')) + bars(t('byHow'), C.group(R.ex, 'how')); else h += '<div class="empty">' + t('noExpP') + '</div>';
  if (p[0] !== p[1]) h += '<section><h2>' + t('byMonth') + '</h2><div class="tw"><table><tr><th>' + t('month') + '</th><th>' + t('inc') + '</th><th>' + t('exp') + '</th><th>' + t('leftS') + '</th></tr>' + ms.map(function (m) { var r = C.range(D, m, m, nowM()); return '<tr><td>' + C.my(m) + '</td><td>' + fmt(r.income) + '</td><td>' + fmt(r.spent) + '</td><td class="' + (r.left < 0 ? 'tr' : '') + '">' + fmt(r.left) + '</td></tr>'; }).join('') + '</table></div></section>';
  return h + '<section><h2>' + t('pdfRep') + '</h2>' + chk('debts', S.debts, t('withDebts')) + '<button class="btn" data-a="pdf" data-v="save">' + t('pdfSave') + '</button><div class="two"><button class="btn soft" data-a="pdf" data-v="view">' + t('view') + '</button><button class="btn soft" data-a="pdf" data-v="share">' + t('share') + '</button></div></section>';
}
function pdfSpec() {
  var p = period(), R = C.range(D, p[0], p[1], nowM()), ms = busy(p[0], p[1]), b = [];
  var asc = function (a, c) { return a.date < c.date ? -1 : a.date > c.date ? 1 : a.u - c.u; };
  b.push({ cards: [[t('totInc'), fmt(R.income), '#0B6B37', '#DFF2E5'], [t('totExp2'), fmt(R.spent), '#96201C', '#FAE6E3'], [R.left < 0 ? t('over') : t('left'), fmt(R.left), R.left < 0 ? '#96201C' : '#0B62BE', R.left < 0 ? '#FAE6E3' : '#E7EEFB']] });
  if (R.saved) b.push({ text: t(R.saved > 0 ? 'pSaved' : 'pTook', fmt(Math.abs(R.saved)), fmt(R.left - R.saved)) });
  if (p[0] !== p[1]) b.push({ h: t('pMonths'), total: true, cols: [[t('month'), .34, 0], [t('inc'), .22, 2], [t('exp'), .22, 2], [t('leftS'), .22, 2]], rows: ms.map(function (m) { var r = C.range(D, m, m, nowM()); return [C.my(m), fmt(r.income), fmt(r.spent), fmt(r.left)]; }).concat([[t('total'), fmt(R.income), fmt(R.spent), fmt(R.left)]]) });
  var inc = ms.map(function (m) { return [C.salary(D, m, nowM()).amt, m]; }).filter(function (x) { return x[0]; }).map(function (x) { return [C.my(x[1]), t('sal'), '', fmt(x[0])]; }).concat(R.inc.sort(asc).map(function (x) { return [C.dmy(x.date), nm(x.cat), x.note, fmt(x.amt)]; }));
  if (inc.length) b.push({ h: t('pInc'), total: true, cols: [[t('date'), .24, 0], [t('source'), .22, 0], [t('note'), .34, 0], [t('taka'), .2, 2]], rows: inc.concat([[t('totInc'), '', '', fmt(R.income)]]) });
  if (R.spent) {
    b.push({ h: t('byCat'), cols: [[t('catS'), .5, 0], [t('pct'), .22, 2], [t('taka'), .28, 2]], rows: C.group(R.ex, 'cat').map(function (x) { return [nm(x[0]), num((x[1] / R.spent * 100).toFixed(1)) + '%', fmt(x[1])]; }) });
    if (p[0] === p[1]) b.push({ h: t('weekly'), cols: [[t('weekS'), .5, 0], [t('taka'), .5, 2]], rows: C.weeks(R.ex).map(function (w, i) { return [t('week', num(i + 1)) + ' ' + t('wdays', num(i * 7 + 1), num(Math.min(i * 7 + 7, +C.lastDay(p[0]).slice(8)))), fmt(w)]; }).slice(0, +C.lastDay(p[0]).slice(8) < 29 ? 4 : 5) });
    b.push({ h: t('expList'), total: true, cols: [[t('date'), .21, 0], [t('catS'), .2, 0], [t('whereS'), .28, 0], [t('howS'), .13, 0], [t('taka'), .18, 2]], rows: R.ex.sort(asc).map(function (x) { return [C.dmy(x.date), nm(x.cat), x.note, nm(x.how), fmt(x.amt)]; }).concat([[t('totExp2'), '', '', '', fmt(R.spent)]]) });
  }
  if (R.sv.length) b.push({ h: t('pSav'), cols: [[t('date'), .22, 0], [t('place'), .24, 0], [t('type'), .12, 0], [t('note'), .22, 0], [t('taka'), .2, 2]], rows: R.sv.sort(asc).map(function (x) { return [C.dmy(x.date), find(D.places, x.pid).name, x.t === 'in' ? t('dep') : t('wd'), x.note, fmt(x.amt)]; }) });
  if (S.debts) {
    if (D.places.length) b.push({ h: t('pNow'), total: true, cols: [[t('place'), .35, 0], [t('note'), .4, 0], [t('taka'), .25, 2]], rows: D.places.map(function (x) { return [x.name, x.note, fmt(C.place(D, x.id))]; }).concat([[t('total'), '', fmt(C.sum(D.places, function (x) { return C.place(D, x.id); }))]]) });
    var pp = D.people.map(function (x) { return [x.name, C.person(D, x.id)]; }).filter(function (x) { return x[1].get || x[1].owe; });
    if (pp.length) {
      var g = C.sum(pp, function (x) { return x[1].get; }), o = C.sum(pp, function (x) { return x[1].owe; }), res = function (n) { return n > 0 ? t('rGet', fmt(n)) : n < 0 ? t('rOwe', fmt(-n)) : t('even'); };
      b.push({ h: t('pDebt'), total: true, cols: [[t('name'), .28, 0], [t('meGet'), .2, 2], [t('heGet'), .2, 2], [t('result'), .32, 2]], rows: pp.map(function (x) { return [x[0], fmt(x[1].get), fmt(x[1].owe), res(x[1].net)]; }).concat([[t('total'), fmt(g), fmt(o), res(g - o)]]) });
      b.push({ h: t('pWhen'), cols: [[t('name'), .28, 0], [t('type'), .18, 0], [t('lastDate'), .32, 0], [t('remS'), .22, 2]], rows: openLoans().sort(C.byDue).map(function (l) { return [find(D.people, l.pid).name, l.dir === 'get' ? t('meGet') : t('mePay'), l.due ? (l.due < today() ? t('late', C.dmy(l.due)) : C.dmy(l.due)) : t('noDate'), fmt(C.rem(l))]; }) });
    }
  }
  return { title: t('pTitle'), period: pname(p), right: (D.set.name ? D.set.name + '\n' : '') + t('made', C.dmy(today())), page: t('page', '{0}', '{1}'), bn: C.L.bn, rtl: C.L.rtl, foot: t('pFoot'), blocks: b, file: 'Income-Expense ' + (p[0] === p[1] ? p[0] : p[0] + ' to ' + p[1]) + '.pdf' };
}

/* ---------- sheets ---------- */
var SH = {
  tx: function (s) { var f = s.f; return [t(s.id ? (f.t === 'in' ? 'edInc' : 'edExp') : f.t === 'in' ? 'newInc' : 'newExp'), lab(t('howMuch')) + field('amt', f.amt, { num: 1, ph: t('amtPh'), max: 16, aria: t('amount') }) + lab(f.t === 'in' ? t('whence') : t('cat')) + chips('cat', withOld(f.t === 'in' ? srcs() : cats(), f.cat), f.cat, f.t === 'in' ? 'newsrc' : 'newcat') + (f.t === 'ex' ? lab(t('how')) + chips('how', withOld(HOWS, f.how), f.how) : '') + lab(t('noteOpt')) + field('note', f.note, { aria: t('note') }) + lab(t('date')) + date('date', f.date, { max: today() }) + err(s) + '<button class="btn" data-a="savetx">' + t('saveIt') + '</button>' + (s.id ? '<button class="btn warn" data-a="deltx">' + t('del') + '</button>' : '')]; },
  text: function (s) { return [s.title, lab(s.label) + field('v', s.f.v, { max: s.max || 40, aria: s.label }) + (s.note ? lab(t('noteOpt')) + field('note', s.f.note, { ph: s.noteph, aria: t('note') }) : '') + err(s) + '<button class="btn" data-a="savetext">' + t('saveIt') + '</button>']; },
  sav: function (s) { var f = s.f; return [s.id ? t('edTx') : f.t === 'in' ? t('putIn') : t('takeOut'), seg('t', [['in', t('didPut')], ['out', t('didTake')]], f.t) + lab(t('whereP')) + '<div class="chips">' + D.places.map(function (p) { return '<button class="chip" data-a="chip" data-kk="pid" data-v="' + p.id + '" aria-pressed="' + (p.id === f.pid) + '">' + esc(p.name) + '</button>'; }).join('') + '</div>' + lab(t('howMuch')) + field('amt', f.amt, { num: 1, ph: t('amtPh'), max: 16, aria: t('amount') }) + lab(t('noteOpt')) + field('note', f.note, { ph: t('egLap'), aria: t('note') }) + lab(t('date')) + date('date', f.date, { max: today() }) + err(s) + '<button class="btn" data-a="savesav">' + t('saveIt') + '</button>' + (s.id ? '<button class="btn warn" data-a="delsav">' + t('del') + '</button>' : '')]; },
  place: function (s) { var p = find(D.places, s.id); if (!p) return null; var l = D.sav.filter(function (x) { return x.pid === p.id; }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : b.u - a.u; });
    return [esc(p.name), '<div class="cards">' + card('b wide', t('nowSaved'), C.place(D, p.id), esc(p.note)) + '</div><div class="two"><button class="btn" data-a="addsav" data-v="in">' + t('btnIn') + '</button><button class="btn soft" data-a="addsav" data-v="out">' + t('btnOut') + '</button></div><section><h2>' + t('txs') + '</h2>' + (l.map(function (x) { return '<button class="row" data-a="editsav" data-v="' + x.id + '"><span class="m">' + (x.t === 'in' ? t('dep') : t('wd')) + '<small>' + C.dmy(x.date) + (x.note ? ' · ' + esc(x.note) : '') + '</small></span><span class="' + (x.t === 'in' ? 'tg' : 'tr') + '">' + (x.t === 'in' ? '+ ' : '− ') + fmt(x.amt) + '</span></button>'; }).join('') || '<div class="empty">' + t('noTx') + '</div>') + '</section><div class="two"><button class="btn line" data-a="editplace">' + t('edNN') + '</button><button class="btn warn" data-a="delplace">' + t('delPlace') + '</button></div>', 1]; },
  loan: function (s) { var f = s.f, names = D.people.map(function (p) { return p.name; }); return [s.id ? t('edLoan') : t('newLoan'), seg('dir', [['get', t('segGet')], ['owe', t('segOwe')]], f.dir) + lab(t('who')) + field('name', f.name, { ph: t('namePh'), max: 60, aria: t('name') }) + (!s.id && names.length ? '<div style="height:6px"></div>' + chips('name', names.slice(-8).reverse(), f.name) : '') + lab(t('howMuch')) + field('amt', f.amt, { num: 1, ph: t('amtPh'), max: 16, aria: t('amount') }) + lab(f.dir === 'get' ? t('gaveOn') : t('tookOn')) + date('date', f.date, { max: today() }) + lab(f.dir === 'get' ? t('getBy') : t('payBy')) + date('due', f.due, { ph: t('pickDue'), clear: 1, min: f.date, aria: t('lastDate') }) + '<p class="hint" style="margin-top:6px">' + (f.due ? (D.set.before ? t('rem', t('b' + D.set.before), tm(D.set.time)) : t('rem0', tm(D.set.time))) : t('remNo')) + '</p>' + lab(t('noteOpt')) + field('note', f.note, { ph: t('egPhone'), aria: t('note') }) + err(s) + '<button class="btn" data-a="saveloan">' + t('saveIt') + '</button>' + (s.id ? '<button class="btn warn" data-a="delloan">' + t('del') + '</button>' : '')]; },
  pay: function (s) { var l = find(D.loans, s.id); if (!l) return null; return [l.dir === 'get' ? t('gotIt') : t('paidIt'), '<p class="hint">' + t('remOf', esc(find(D.people, l.pid).name), fmt(C.rem(l))) + '</p>' + lab(t('payPart')) + field('amt', s.f.amt, { num: 1, max: 16, aria: t('amount') }) + lab(t('date')) + date('date', s.f.date, { max: today() }) + err(s) + '<button class="btn" data-a="savepay">' + t('saveIt') + '</button>']; },
  person: function (s) {
    var p = find(D.people, s.id); if (!p) return null; var r = C.person(D, p.id);
    var h = '<div class="cards">' + card('g', t('meGet'), r.get) + card('r', t('heGet'), r.owe) + '<div class="card wide ' + (r.net > 0 ? 'g' : r.net < 0 ? 'r' : 'b') + '"><span>' + t('result') + '</span><b>' + (r.net > 0 ? t('rGet', fmt(r.net)) : r.net < 0 ? t('rOwe', fmt(-r.net)) : t('even')) + '</b></div></div>';
    if (r.get && r.owe) h += '<div class="box"><p class="hint">' + t('offTxt', fmt(Math.min(r.get, r.owe))) + '</p><button class="btn soft" data-a="offset">' + t('offBtn') + '</button></div>';
    h += '<button class="btn" data-a="addloan" data-v="' + p.id + '">' + t('addLoan') + '</button>';
    var ls = D.loans.filter(function (l) { return l.pid === p.id; }), on = ls.filter(function (l) { return C.rem(l) > 0; }).sort(C.byDue), off = ls.filter(function (l) { return C.rem(l) <= 0; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    var one = function (l) { var m = C.rem(l); return '<div class="pp"><button style="width:100%" data-a="editloan" data-v="' + l.id + '"><span class="t"><span class="m">' + (l.dir === 'get' ? t('meGet') : t('mePay')) + '</span><span class="' + (m ? l.dir === 'get' ? 'tg' : 'tr' : 'tb') + '">' + (m ? fmt(m) : t('paidUp')) + '</span></span><small>' + t(l.dir === 'get' ? 'gaveD' : 'tookD', C.dmy(l.date)) + (l.pays.length ? ' · ' + t('wasTot', fmt(l.amt)) : '') + '</small>' + (l.note ? '<small>' + esc(l.note) + '</small>' : '') + (m && l.due ? '<span class="tag ' + dueCls(l.due) + '">' + t('dueD', C.dmy(l.due)) + ' · ' + dueTxt(l.due) + '</span>' : '') + '</button>'
      + l.pays.map(function (q) { return '<div class="pay"><span>' + t(q.off ? 'payOff' : l.dir === 'get' ? 'payGot' : 'payDid', fmt(q.amt)) + ' · ' + C.dmy(q.date) + '</span><button data-a="delpay" data-v="' + l.id + '" data-kk="' + q.id + '">' + t('del') + '</button></div>'; }).join('') + (m ? '<button class="btn soft" data-a="pay" data-v="' + l.id + '">' + (l.dir === 'get' ? t('gotIt') : t('paidIt')) + '</button>' : '') + '</div>'; };
    h += '<section><h2>' + t('openL') + '</h2>' + (on.map(one).join('') || '<div class="empty">' + t('noOpen') + '</div>') + '</section>';
    if (off.length) h += '<section><h2>' + t('doneL') + '</h2>' + off.map(one).join('') + '</section>';
    return [esc(p.name), h + '<div class="two"><button class="btn line" data-a="editperson">' + t('edName') + '</button><button class="btn warn" data-a="delperson">' + t('delPerson') + '</button></div>', 1];
  },
  imp: function (s) { var o = s.o, n = function (a, k) { return a.length ? t(k, num(a.length)) : ''; }; return [t('impT'), '<div class="box">' + ([n(o.tx, 'nTx'), n(o.sav, 'nSav'), n(o.loans, 'nLoan')].filter(Boolean).join('<br>') || t('noTx')) + (o.exported ? '<br><span class="hint">' + t('bkDate', C.dmy(o.exported)) + '</span>' : '') + '</div><button class="btn" data-a="doimp" data-v="merge">' + t('merge') + '</button><p class="hint" style="margin-top:6px">' + t('mergeH') + '</p><button class="btn warn" data-a="doimp" data-v="replace">' + t('repl') + '</button><p class="hint" style="margin-top:6px">' + t('replH') + '</p>']; },
  acct: function () { return [t('y_other'), '<p>' + t('y_otherH') + '</p><button class="btn" data-a="gyes">' + t('y_go') + '</button><button class="btn line" data-a="gno">' + t('close') + '</button>']; },
  settings: function (s) {
    var T = D.set, on = N.notifOn();
    return [t('settings'), '<h2 style="margin-top:8px">' + t('lang') + '</h2><div class="chips" style="margin-top:6px">' + LANGS.map(function (l) { return '<button class="chip" lang="' + l[0] + '" data-a="lang" data-v="' + l[0] + '" aria-pressed="' + (T.lang === l[0]) + '">' + l[1] + '</button>'; }).join('') + '</div>' + lab(t('yourName')) + field('name', T.name, { max: 60, ph: t('namePh'), aria: t('name') })
      + '<section><h2>' + t('reminders') + '</h2>' + (on ? '' : '<button class="banner a" data-a="asknotif">' + ic('bell') + '<span>' + t('notifOff') + '</span></button>') + lab(t('remTime')) + '<div class="date"><span>' + tm(T.time) + '</span><input type="time" data-k="time" value="' + T.time + '" aria-label="' + t('remTime') + '"></div>' + lab(t('howEarly')) + '<div class="chips">' + [0, 1, 2, 3, 7].map(function (n) { return '<button class="chip" data-a="before" data-v="' + n + '" aria-pressed="' + (T.before === n) + '">' + t('b' + n) + '</button>'; }).join('') + '</div><p class="hint" style="margin-top:6px">' + t('remHelp') + '</p><button class="btn soft" data-a="testnotif">' + t('testN') + '</button></section>'
      + syncBox()
      + '<section><h2>' + t('backup') + '</h2><p class="hint">' + (D.exported ? t('lastBk', C.dmy(D.exported)) : t('noBk')) + (Sync.user() ? '' : ' ' + t('bkHelp')) + '</p><button class="btn" data-a="export" data-v="save">' + t('expF') + '</button><div class="two"><button class="btn soft" data-a="export" data-v="share">' + t('share') + '</button><button class="btn soft" data-a="import">' + t('impF') + '</button></div>' + (s.kept ? '<button class="btn line" data-a="unimp">' + t('unImp') + '</button>' : '') + '</section>'
      + '<section><h2>' + t('theme') + '</h2>' + seg('theme', [['auto', t('tAuto')], ['light', t('tLight')], ['dark', t('tDark')]], T.theme) + '</section><section class="about"><h2>' + t('about') + '</h2><p><b>' + t('app') + '</b> · ' + t('ver', VER) + '</p><p class="hint">' + t('devBy') + '</p><p class="dev"><bdi>' + DEV + '</bdi></p><button class="mail" data-a="mail"><bdi>' + MAIL + '</bdi></button></section>', 1];
  }
};
function whyT() { var w = Sync.why(); return typeof w === 'string' ? t(w) : t(w[0], w[1]); }
function used() { return !!(D.tx.length || D.sav.length || D.loans.length || D.places.length || D.people.length || Object.keys(D.salary).length); }
function syncBox() {
  if (!Sync.can()) return ''; var u = Sync.user(), st = Sync.st(), h = '<section id="sync"><h2>' + t('y_title') + '</h2>';
  if (!u) return h + '<p class="hint">' + t('y_help') + '</p><button class="btn" data-a="gin">' + t('y_in') + '</button></section>';
  var l = Sync.last(), d = new Date(l), when = l ? t('y_last', (C.iso(d) === today() ? '' : C.dm(C.iso(d)) + ', ') + tm(('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2))) : '';
  return h + '<p><b><bdi>' + esc(u.name || u.email) + '</bdi></b><br><span class="hint"><bdi>' + esc(u.email) + '</bdi></span></p><p class="hint" role="status"' + (st === 'err' ? ' style="color:var(--red,#96201C)"' : '') + '>' + (st === 'busy' ? t('y_busy') : st === 'err' || st === 'wait' ? esc(whyT()) : when) + '</p>' + (st === 'err' && Sync.why() === 'y_again' ? '<button class="btn" data-a="gin">' + t('y_in') + '</button>' : '<button class="btn" data-a="gnow">' + t('y_now') + '</button>') + '<button class="btn line" data-a="gout">' + t('y_out') + '</button></section>';
}
function tm(x) { var h = +x.slice(0, 2); if (T0() === 'en') return (h % 12 || 12) + ':' + x.slice(3) + (h < 12 ? ' AM' : ' PM'); if (T0() !== 'bn') return x; var p = h < 4 ? 'রাত' : h < 6 ? 'ভোর' : h < 12 ? 'সকাল' : h < 15 ? 'দুপুর' : h < 18 ? 'বিকেল' : h < 20 ? 'সন্ধ্যা' : 'রাত'; return p + ' ' + num(h % 12 || 12) + (x.slice(3) === '00' ? 'টা' : ':' + num(x.slice(3))); }
function T0() { return LANGS[li][0]; }
function withOld(list, v) { return !v || list.indexOf(v) >= 0 ? list : list.concat([v]); }
function err(s) { return s.err ? '<p class="err" role="alert">' + s.err + '</p>' : ''; }
function open(k, o) { o = o || {}; o.k = k; o.fresh = true; stack.push(o); hideToast(); draw(); }
function close() { stack.pop(); draw(); }
function top() { return stack[stack.length - 1]; }
function fail(s, m) { s.err = m; draw(); var e = $('#sheets .sh:last-child .err'); if (e) e.scrollIntoView({ block: 'center' }); }

/* ---------- drawing ---------- */
var lastTab;
function draw() {
  var app = $('#app'), y = app.scrollTop;
  app.innerHTML = { home: home, sav: savings, debt: debt, rep: report }[S.tab]();
  app.scrollTop = lastTab === S.tab ? y : 0; lastTab = S.tab;
  $('#nav').innerHTML = [['home', t('tabHome')], ['sav', t('savings')], ['debt', t('debts')], ['rep', t('report')]].map(function (b) { return '<button data-a="tab" data-v="' + b[0] + '"' + (b[0] === S.tab ? ' aria-current="page"' : '') + '>' + ic(b[0]) + '<span>' + b[1] + '</span></button>'; }).join('');
  var box = $('#sheets'), sc = [].map.call(box.children, function (e) { return e.firstChild.scrollTop; });
  stack = stack.filter(function (s) { s.out = SH[s.k](s); return s.out; });
  box.innerHTML = stack.map(function (s) { var f = s.fresh; s.fresh = false; return '<div class="sh' + (s.out[2] ? ' full' : '') + (f ? ' new' : '') + '" role="dialog" aria-modal="true"><div><div class="sht"><h2>' + s.out[0] + '</h2><button class="ib" data-a="close" aria-label="' + t('close') + '">' + ic('x') + '</button></div>' + s.out[1] + '</div></div>'; }).join('');
  [].forEach.call(box.children, function (e, i) { e.firstChild.scrollTop = sc[i] || 0; });
}
function applyLang() {
  li = 0; LANGS.forEach(function (l, i) { if (l[0] === D.set.lang) li = i; });
  C.L = { bn: T0() === 'bn', rtl: T0() === 'ar', mon: t('months').split(','), dm: TXT.dm[li], dmy: TXT.dmy[li], my: TXT.my[li] };
  var h = document.documentElement; h.lang = T0(); h.dir = C.L.rtl ? 'rtl' : 'ltr'; document.title = t('app');
  var o = { bn: C.L.bn, rtl: C.L.rtl, months: C.L.mon, dm: C.L.dm }; Object.keys(TXT).forEach(function (k) { if (/^[nm]_/.test(k)) o[k] = TXT[k][li]; });
  N.lang(JSON.stringify(o)); // notifications are written while the app is closed, so Android keeps its own copy
}
window.applyTheme = function () { var d = D.set.theme === 'dark' || (D.set.theme === 'auto' && N.isDark()); document.documentElement.setAttribute('data-theme', d ? 'dark' : 'light'); N.bars(!!d); };

/* ---------- actions ---------- */
function form(el) { return el.closest('.sh') ? top().f : el.closest('[data-form]') ? S.F : null; }
function valid(f) { var a = C.amt(f.amt); if (!a) return t('eAmt'); if (!C.isDate(f.date)) return t('pickDate'); if (f.date > today()) return t('eFuture'); return ''; }
function put(list, o) { var i = list.findIndex(function (x) { return x.id === o.id; }); if (i < 0) list.push(o); else list[i] = o; }
function goMonth(ym) { S.ym = ym; S.sal = null; S.F = null; }
var ACT = {
  gin: function () { toast(t('y_open')); Sync.login(); }, gnow: function () { Sync.run(true); }, gout: function () { Sync.logout(); toast(t('y_outOk')); }, gyes: function () { close(); Sync.yes(); }, gno: function () { close(); Sync.no(); },
  lang: function (v) { D.set.lang = v; applyLang(); save(); draw(); }, mail: function () { N.mail(MAIL); },
  tab: function (v) { S.tab = v; stack = []; if (v === 'home') S.sal = null; draw(); },
  close: close, settings: function () { open('settings', { kept: !!N.kept(), f: {} }); },
  mon: function (v) { var keep = S.F; goMonth(C.addM(S.ym, +v)); S.F = keep; S.F = Object.assign(newF(), { amt: keep.amt, note: keep.note }); draw(); },
  per: function (v) { if (S.rm === 'm') goMonth(C.addM(S.ym, +v)); else S.ry = String(+S.ry + +v); draw(); },
  chip: function (v, el) { var f = form(el); f[el.getAttribute('data-kk')] = v; draw(); },
  chk: function (v) { S[v] = !S[v]; draw(); },
  seg: function (v, el) { var k = el.getAttribute('data-kk'); if (k === 'rm') S.rm = v; else if (k === 'theme') { D.set.theme = v; save(); applyTheme(); } else top().f[k] = v; draw(); },
  cleardate: function (v, el) { form(el)[v] = ''; draw(); },
  salsave: function () { var a = C.amt(S.sal || '0'); if (a === null) return toast(t('eSal')); var c = S.carry; document.activeElement.blur(); S.sal = null; change(function () { D.salary[S.ym] = { amt: a, carry: c, u: Date.now() }; }, t('okSal', C.my(S.ym)), 1); S.sal = null; draw(); },
  addex: function () { var f = S.F, e = valid(f); if (e) return toast(e); document.activeElement.blur(); var m = f.date.slice(0, 7); S.F = null; S.F = Object.assign(newF(), { cat: f.cat, how: f.how }); change(function () { D.tx.push({ id: uid(), t: 'ex', amt: C.amt(f.amt), date: f.date, cat: f.cat, how: f.how, note: f.note.trim(), u: Date.now() }); }, m === S.ym ? t('okExp') : t('okIn', C.my(m)), 1); },
  addinc: function () { open('tx', { f: { t: 'in', amt: '', cat: SRCS[0], how: '', note: '', date: newF().date } }); },
  edittx: function (v) { var x = find(D.tx, v); open('tx', { id: v, f: { t: x.t, amt: String(x.amt / 100), cat: x.cat, how: x.how, note: x.note, date: x.date } }); },
  savetx: function () { var s = top(), f = s.f, e = valid(f); if (e) return fail(s, e); stack.pop(); change(function () { put(D.tx, { id: s.id || uid(), t: f.t, amt: C.amt(f.amt), date: f.date, cat: f.cat, how: f.how, note: f.note.trim(), u: Date.now() }); }, t('ok'), 1); },
  deltx: function () { var id = stack.pop().id; change(function () { D.tx = D.tx.filter(function (x) { return x.id !== id; }); }, t('okDel'), 1); },
  newcat: function (v, el) { var f = form(el); open('text', { title: t('newCat'), label: t('catName'), f: { v: '' }, go: function (n) { var k = same(cats(), n); if (!k) D.cats.push(n); f.cat = k || n; } }); },
  newsrc: function (v, el) { var f = form(el); open('text', { title: t('newSrc'), label: t('srcName'), f: { v: '' }, go: function (n) { var k = same(srcs(), n); if (!k) D.srcs.push(n); f.cat = k || n; } }); },
  savetext: function () { var s = top(), v = s.f.v.trim(); if (!v) return fail(s, t('namePh')); var e = s.bad && s.bad(v); if (e) return fail(s, e); stack.pop(); change(function () { s.go(v, (s.f.note || '').trim()); }, s.msg); },
  addplace: function () { open('text', { title: t('placeT'), label: t('name'), max: 60, note: 1, noteph: t('egBank'), f: { v: '', note: '' }, bad: dup(D.places), msg: t('okPlace'), go: function (n, note) { var id = uid(); D.places.push({ id: id, name: n, note: note, u: Date.now() }); stack.push({ k: 'place', id: id, fresh: true }); } }); },
  editplace: function () { var p = find(D.places, top().id); open('text', { title: t('edNN'), label: t('name'), max: 60, note: 1, f: { v: p.name, note: p.note }, bad: dup(D.places, p.id), go: function (n, note) { p.name = n; p.note = note; p.u = Date.now(); } }); },
  delplace: function () { var id = stack.pop().id; change(function () { D.places = D.places.filter(function (x) { return x.id !== id; }); D.sav = D.sav.filter(function (x) { return x.pid !== id; }); }, t('okDelPl'), 1); },
  place: function (v) { open('place', { id: v }); },
  addsav: function (v) { var s = top(); open('sav', { f: { t: v || 'in', pid: s ? s.id : D.places[0].id, amt: '', note: '', date: today() } }); },
  editsav: function (v) { var x = find(D.sav, v); open('sav', { id: v, f: { t: x.t, pid: x.pid, amt: String(x.amt / 100), note: x.note, date: x.date } }); },
  savesav: function () { var s = top(), f = s.f, e = valid(f); if (e) return fail(s, e); var a = C.amt(f.amt), old = s.id && find(D.sav, s.id);
    if (C.place(D, f.pid, s.id) + (f.t === 'in' ? a : -a) < 0) return fail(s, t('eLow', fmt(C.place(D, f.pid, s.id))));
    if (old && old.pid !== f.pid && C.place(D, old.pid, s.id) < 0) return fail(s, t('eMove'));
    stack.pop(); change(function () { put(D.sav, { id: s.id || uid(), pid: f.pid, t: f.t, amt: a, date: f.date, note: f.note.trim(), u: Date.now() }); }, t('ok'), 1); },
  delsav: function () { var s = top(), x = find(D.sav, s.id); if (C.place(D, x.pid, s.id) < 0) return fail(s, t('eDelS')); stack.pop(); change(function () { D.sav = D.sav.filter(function (y) { return y.id !== s.id; }); }, t('okDel'), 1); },
  addloan: function (v) { var p = v && find(D.people, v); open('loan', { f: { dir: 'get', name: p ? p.name : '', amt: '', date: today(), due: '', note: '' } }); },
  editloan: function (v) { var l = find(D.loans, v); open('loan', { id: v, f: { dir: l.dir, name: find(D.people, l.pid).name, amt: String(l.amt / 100), date: l.date, due: l.due, note: l.note } }); },
  saveloan: function () { var s = top(), f = s.f, n = f.name.trim(), e = n ? valid(f) : t('namePh'); if (e) return fail(s, e); if (f.due && f.due < f.date) return fail(s, t('eDue'));
    var old = s.id && find(D.loans, s.id), a = C.amt(f.amt);
    if (old && old.pays.length) { if (a < old.amt - C.rem(old)) return fail(s, t('eLess', fmt(old.amt - C.rem(old)))); if (f.dir !== old.dir || n !== find(D.people, old.pid).name) return fail(s, t('eLock')); }
    stack.pop(); change(function () { var p = D.people.filter(function (x) { return x.name.toLowerCase() === n.toLowerCase(); })[0]; if (!p) { p = { id: uid(), name: n, note: '', u: Date.now() }; D.people.push(p); }
      put(D.loans, { id: s.id || uid(), pid: p.id, dir: f.dir, amt: a, date: f.date, due: f.due, note: f.note.trim(), pays: old ? old.pays : [], u: Date.now() }); }, t('ok'), 1); if (f.due) N.askNotif(false); },
  delloan: function () { var s = top(), l = find(D.loans, s.id); if (l.pays.some(function (p) { return p.off; })) return fail(s, t('eOff')); stack.pop(); change(function () { D.loans = D.loans.filter(function (x) { return x.id !== s.id; }); }, t('okDel'), 1); },
  pay: function (v) { open('pay', { id: v, f: { amt: String(C.rem(find(D.loans, v)) / 100), date: today() } }); },
  savepay: function () { var s = top(), l = find(D.loans, s.id), e = valid(s.f), a = C.amt(s.f.amt); if (!e && a > C.rem(l)) e = t('eMore', fmt(C.rem(l))); if (!e && s.f.date < l.date) e = t('eBefore'); if (e) return fail(s, e); stack.pop(); change(function () { l.pays.push({ id: uid(), amt: a, date: s.f.date }); l.u = Date.now(); }, C.rem(l) === a ? t('okFull') : t('ok'), 1); },
  delpay: function (v, el) { var id = el.getAttribute('data-kk'), q = find(find(D.loans, v).pays, id); change(function () { D.loans.forEach(function (l) { var n = l.pays.length; l.pays = l.pays.filter(function (p) { return q.off ? p.off !== q.off : p.id !== id; }); if (l.pays.length !== n) l.u = Date.now(); }); }, q.off ? t('okUnoff') : t('okDel'), 1); },
  offset: function () { var id = top().id; change(function () { C.offset(D, id, today(), uid); }, t('okOff'), 1); },
  person: function (v) { open('person', { id: v }); }, alldue: function () { S.alldue = true; draw(); },
  editperson: function () { var p = find(D.people, top().id); open('text', { title: t('edName'), label: t('name'), max: 60, f: { v: p.name }, bad: dup(D.people, p.id), go: function (n) { p.name = n; p.u = Date.now(); } }); },
  delperson: function () { var id = stack.pop().id; change(function () { D.people = D.people.filter(function (x) { return x.id !== id; }); D.loans = D.loans.filter(function (x) { return x.pid !== id; }); }, t('okDelPe'), 1); },
  before: function (v) { D.set.before = +v; save(); draw(); }, asknotif: function () { N.askNotif(true); }, testnotif: function () { if (!N.notifOn()) return N.askNotif(true); N.testNotif(); },
  pdf: function (v) { var s = pdfSpec(); N.pdf(JSON.stringify(s), s.file, v); },
  export: function (v) { var o = JSON.parse(JSON.stringify(D)); o.exported = today(); N.export(JSON.stringify(o), 'aybey-backup-' + today() + '.json', v); },
  import: function () { N.pick(); },
  doimp: function (v) { var s = stack.pop(); if (!N.keep(JSON.stringify(D))) return toast(t('eImp')); stack = []; S.sal = null; S.F = null; change(function () { var g = D.set.lang; D = v === 'merge' ? C.merge(D, s.o) : s.o; D.set.lang = g; }, t('okImp'), 1); applyTheme(); },
  unimp: function () { var o = null; try { o = C.clean(JSON.parse(N.kept()), uid); } catch (e) {} if (!o) return toast(t('eOld')); stack = []; S.sal = null; change(function () { o.set.lang = D.set.lang; D = o; }, t('okOld'), 1); applyTheme(); }
};
function same(list, n) { return list.filter(function (c) { return nm(c).toLowerCase() === n.toLowerCase(); })[0]; }
function dup(list, id) { return function (n) { return list.some(function (x) { return x.id !== id && x.name.toLowerCase() === n.toLowerCase(); }) ? t('eDup') : ''; }; }
document.addEventListener('click', function (e) {
  if (e.target.classList.contains('sh')) return close();
  var b = e.target.closest('[data-a]'); if (b && !b.disabled) ACT[b.getAttribute('data-a')](b.getAttribute('data-v'), b);
});
document.addEventListener('input', function (e) {
  var k = e.target.getAttribute('data-k'), v = e.target.value; if (!k || e.target.type === 'date' || e.target.type === 'time' || e.target.tagName === 'SELECT') return;
  if (k === 'sal') { S.sal = v; var c = C.salary(D, S.ym, nowM()), b = $('#salbtn'), on = C.amt(v || '0') !== c.amt; b.hidden = !on; b.style.display = on ? '' : 'none'; return; }
  if (k === 'name' && top() && top().k === 'settings') { D.set.name = v.trim(); return save(); }
  var f = form(e.target); if (f) f[k] = v;
});
document.addEventListener('change', function (e) {
  var k = e.target.getAttribute('data-k'), v = e.target.value; if (!k) return;
  if (e.target.type === 'time') { if (v) { D.set.time = v.slice(0, 5); save(); } draw(); }
  else if (e.target.tagName === 'SELECT') { S[k] = v; draw(); }
  else if (e.target.type === 'date') { if (v || k === 'due') form(e.target)[k] = v; draw(); }
});
document.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.target.blur(); });
// Keyboard open: hide the tab bar and keep the field in view.
var H = window.innerHeight, W = window.innerWidth;
window.addEventListener('resize', function () { if (window.innerWidth !== W) { W = window.innerWidth; H = 0; } H = Math.max(H, window.innerHeight); var kb = H - window.innerHeight > 150; document.body.classList.toggle('kb', kb); var a = document.activeElement; if (kb && a && a.scrollIntoView) a.scrollIntoView({ block: 'center' }); });
window.onBack = function () { if (stack.length) { close(); return true; } if (S.tab !== 'home') { ACT.tab('home'); return true; } return false; };
window.onExported = function () { D.exported = today(); save(); draw(); };
window.onImport = function () { var x = N.takeImport(); if (!x) return; var o = null; try { o = C.clean(JSON.parse(x.replace(/^\uFEFF/, '')), uid); } catch (e) {} if (!o) return toast(t('eFile')); open('imp', { o: o }); };
window.onOpenPerson = function () { var p = N.takePerson(); if (p && find(D.people, p)) { S.tab = 'debt'; stack = []; open('person', { id: p }); } };
var seen = today();
window.onResumeApp = function () { Sync.run(); if (seen !== today()) { if (S.ym === seen.slice(0, 7) && S.ym !== nowM()) goMonth(nowM()); if (S.F && S.F.date === seen) S.F.date = today(); seen = today(); } if (!/^(INPUT|SELECT)$/.test(document.activeElement.tagName)) draw(); };
applyLang(); applyTheme();
Sync.init({ get: function () { return D; }, uid: uid, used: used,
  typing: function () { return stack.some(function (s) { return s.k !== 'settings'; }) || /^(INPUT|SELECT)$/.test(document.activeElement.tagName); },
  // data from the other phone: undo is withdrawn, because it would throw the new records away
  set: function (X) { var lg = D.set.lang; if (!N.save(JSON.stringify(X))) return false; D = X; hideToast(); S.sal = null; if (D.set.lang !== lg) applyLang(); applyTheme(); draw(); return true; },
  status: function (a, b) { if (a === b) return; if ((top() && top().k === 'settings') || a === 'err' || b === 'err') { if (!/^(INPUT|SELECT)$/.test(document.activeElement.tagName)) draw(); } },
  say: function (k) { toast(typeof k === 'string' ? t(k) : t(k[0], k[1])); }, other: function () { open('acct'); } }, N);
draw(); onOpenPerson(); onImport();
})();
