'use strict';
(() => {
const BY = '<p class="by" dir="ltr">Created by Gil Levi</p>';
const $ = (s, r = document) => r.querySelector(s), app = $('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = { get(k) { try { return JSON.parse(localStorage.getItem('tech_' + k)); } catch { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem('tech_' + k) : localStorage.setItem('tech_' + k, JSON.stringify(v)); } catch {} } };
const key = c => String(c).toLowerCase().replace(/[\s"'׳״]+/g, ' ').trim();
const ico = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
const I = {
  tasks: ico('<path d="M9 6h11M9 12h11M9 18h11M4 6l.8.8L6.5 5M4 12l.8.8 1.7-1.8M4 18l.8.8 1.7-1.8"/>'), cust: ico('<path d="M4 21V5l9-2v18M13 9l7 2v10M2 21h20M8 8v.1M8 12v.1M8 16v.1"/>'),
  chat: ico('<path d="M4 5h16v11H9l-5 4z"/>'), set: ico('<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M18.4 5.6l-2.2 2.2M7.8 16.2l-2.2 2.2"/>'),
  sync: ico('<path d="M20 11a8 8 0 0 0-14.5-3.5L4 9M4 4v5h5M4 13a8 8 0 0 0 14.5 3.5L20 15M20 20v-5h-5"/>'), x: ico('<path d="M6 6l12 12M18 6L6 18"/>'), back: ico('<path d="M9 5l7 7-7 7"/>'),
  file: ico('<path d="M4 4h16v16H4zM4 10h16M10 4v16"/>'), bell: ico('<path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4"/>'), nav: ico('<path d="M12 21s7-6.500 7-12a7 7 0 0 0-14 0c0 5.500 7 12 7 12z"/><circle cx="12" cy="9" r="2.500"/>'), mail: ico('<path d="M3 6h18v12H3zM3 7l9 7 9-7"/>'),
  tel: ico('<path d="M5 3h4l2 5-2.5 1.8a13 13 0 0 0 5.700 5.700L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"/>'), cam: ico('<path d="M4 7h4l2-3h4l2 3h4v13H4z"/><circle cx="12" cy="13" r="3.500"/>'), send: ico('<path d="M20 4L3 11l7 3 3 7z"/>')
};
let S = null, token = store.get('token'), view = 'tasks', filter = 'mine', q = '', cust = '', room = '', sheet = null, offline = false, chat = [], photos = {}, authMode = 'login', authData = {}, srvDown = false, dir = null, cf = null, cTab = 'file', tabs = null, tab = '', tq = '', tcol = 0, tg = null, known = null, instEv = null;

/* ---------- שרת ---------- */
async function api(action, data = {}) {
  const body = { action, token, ...data };
  let r;
  if (window.LOCAL_API) r = await window.LOCAL_API(body);
  else {
    if (!window.API_URL) throw new Error('חסרה כתובת השרת בקובץ config.js');
    try { r = await (await fetch(window.API_URL, { method: 'POST', body: JSON.stringify(body), redirect: 'follow' })).json(); srvDown = false; }
    catch {
      const e = new Error('אין חיבור לשרת. בדקו את הרשת ונסו שוב.'); e.net = true;
      // האתר נגיש אבל השרת לא: כנראה ש-Google דורש כניסה מחדש לחשבון המערכת
      try { srvDown = navigator.onLine && (await fetch('config.js?live=' + Date.now(), { cache: 'no-store' })).ok; } catch { srvDown = false; }
      if (srvDown) e.message = 'האינטרנט פעיל, אבל שרת המשימות לא עונה.';
      throw e;
    }
  }
  if (r.ok) return r.data;
  const e = new Error(r.error); e.code = r.code;
  if (r.code === 'auth' && token) { signOut(); renderAuth(r.error); e.shown = true; }
  throw e;
}
function signOut() { token = null; S = null; photos = {}; store.set('token', null); store.set('state', null); sheet = null; authMode = 'login'; closeSheet(); known = null; dir = tabs = tg = cf = null; tab = ''; try { Object.keys(localStorage).filter(k => k.startsWith('tech_cf_')).forEach(k => localStorage.removeItem(k)); } catch {} render(); }
async function refresh(quiet) {
  try { S = await api('state'); offline = false; store.set('state', S); if (S.owner) store.set('owner', S.owner); newAlerts(); render(); }
  catch (e) { if (e.net && (S || (S = store.get('state')))) { offline = true; render(); } else if (e.shown) return; else if (srvDown && !S) render(); else if (!quiet || !S) toast(e.message); }
}
let busy = false;
async function run(fn, done) {
  if (busy) return false;
  busy = true; document.body.style.cursor = 'progress';
  try { await fn(); if (done) toast(done); return true; }
  catch (e) { if (!e.shown) toast(e.message); if (e.code === 'stale') { closeSheet(); await refresh(true); } return false; }
  finally { busy = false; document.body.style.cursor = ''; }
}

/* ---------- צלצולים ---------- */
const RINGS = {
  pulse: ['פולס', [[880, 0, .12], [880, .18, .12], [1175, .36, .25]]], radio: ['מכשיר קשר', [[1400, 0, .06, 'square'], [1000, .09, .06, 'square'], [1400, .18, .06, 'square'], [1000, .27, .14, 'square']]],
  bell: ['פעמון', [[1318, 0, .9], [1976, .02, .6], [1318, .6, .9]]], marimba: ['מרימבה', [[523, 0, .2], [659, .14, .2], [784, .28, .2], [1047, .42, .4]]],
  siren: ['דחוף', [[700, 0, .2, 'sawtooth'], [1000, .2, .2, 'sawtooth'], [700, .4, .2, 'sawtooth'], [1000, .6, .3, 'sawtooth']]], drop: ['טיפה', [[1500, 0, .07], [900, .08, .12], [1500, .3, .07], [900, .38, .12]]],
  retro: ['טלפון ישן', [[440, 0, .35, 'triangle'], [480, 0, .35, 'triangle'], [440, .5, .35, 'triangle'], [480, .5, .35, 'triangle']]]
};
let ac;
function ring(id) {
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume();
    for (const [f, at, len, type] of (RINGS[id] || RINGS.pulse)[1]) {
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at + .03;
      o.type = type || 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(type ? .12 : .3, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + len);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len + .02);
    }
  } catch {}
}
addEventListener('pointerdown', () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch {} }, { once: true });
function newAlerts() {
  const ids = S.alerts.map(a => a.id);
  if (known) S.alerts.filter(a => !a.st && !known.has(a.id)).slice(0, 1).forEach(a => alertUp(a));
  known = new Set([...(known || []), ...ids]);
  const n = S.alerts.filter(a => a.st !== 'ack').length;
  try { n ? navigator.setAppBadge?.(n) : navigator.clearAppBadge?.(); } catch {}
}
function alertUp(d) { ring(S?.me.ring); if (S?.me.vib) navigator.vibrate?.([250, 120, 250]); toast(d.body, d.title, d.go, d.id); }
let testHit = null;
function onPush(d) {
  if (d.kind === 'test' && testHit) testHit();
  if (d.id) { if (known?.has(d.id) && !/^תזכורת/.test(d.title)) return; known?.add(d.id); }
  alertUp(d); if (S) { refresh(true); if (view === 'chat' && room) loadChat(); }
}
window.TECH_PUSH = onPush;

/* ---------- פוש ---------- */
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const canPush = () => !window.LOCAL_API && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
async function subscribe(ask) {
  if (!canPush() || !S) return;
  if (ask ? (await Notification.requestPermission()) !== 'granted' : Notification.permission !== 'granted') { if (ask) throw new Error('ההתראות חסומות. אפשרו אותן בהגדרות הטלפון.'); return; }
  const reg = await navigator.serviceWorker.ready, raw = Uint8Array.from(atob(S.vapid.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  let sub = await reg.pushManager.getSubscription();
  const cur = sub?.options?.applicationServerKey;
  if (cur && String(new Uint8Array(cur)) !== String(raw)) { await sub.unsubscribe(); sub = null; }
  sub = sub || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw });
  const j = sub.toJSON(), mark = S.me.name + j.endpoint;
  if (ask || store.get('sub') !== mark) { await api('subscribe', { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth }); store.set('sub', mark); }
}

/* ---------- תצוגה ---------- */
let toastT;
function toast(body, title, go, id) {
  $('.toast')?.remove();
  const d = document.createElement('button'); d.className = 'toast'; d.setAttribute('role', 'status');
  d.innerHTML = (title ? `<b>${esc(title)}</b>` : '') + esc(body); d.onclick = () => { d.remove(); if (id) api('alertAck', { id }).catch(() => {}); if (go) goTo(go); };
  document.body.append(d); clearTimeout(toastT); toastT = setTimeout(() => d.remove(), title ? 9000 : 4000);
}
const isOpen = t => t.status !== 'בוצע';
const RANK = { 'דחוף': 0, 'בטיפול': 1, 'חדש': 2, 'ממתין': 3, 'בוצע': 4 };
const sorted = a => [...a].sort((x, y) => RANK[x.status] - RANK[y.status]);
const techs = () => S.users.filter(u => u.name !== 'simp' && u.status !== 'off');
const isAdmin = () => S.me.role === 'admin';
const here = k => Object.keys(S.presence).filter(n => key(S.presence[n].customer) === k);
const who = t => t.owners.length ? esc(t.owners.join(', ')) : t.ownerRaw ? esc(t.ownerRaw) : '<span class="none">ללא אחראי</span>';
const dm_ = d => d.split('-').reverse().map(Number).join('.');
const dueTxt = t => !isOpen(t) || t.due > S.today ? 'עד ' + dm_(t.due) : t.due === S.today ? 'להיום' : 'באיחור מ-' + dm_(t.due);
const card = t => `<button class="task" data-a="task" data-id="${esc(t.id)}"><span class="t"><i class="dot s-${t.status}"></i><b>${esc(t.customer || 'ללא לקוח')}</b>${t.status}</span><p>${esc(t.task || t.note)}</p><span class="m"><span>${who(t)}</span>${t.due ? `<span class="${isOpen(t) && t.due <= S.today ? 'none' : ''}">${dueTxt(t)}</span>` : ''}${t.photos.length ? `<span>${t.photos.length === 1 ? "תמונה אחת" : t.photos.length + " תמונות"}</span>` : ''}</span></button>`;
const head = (t, extra = '', below = '') => `<header><div class="r"><img class="mark" src="${esc(window.MARK || 'mark.png')}" alt=""><h1>${esc(t)}</h1>${extra}<button class="ib bell" data-a="alerts" aria-label="התראות">${I.bell}${unread() ? `<i>${unread()}</i>` : ''}</button><button class="ib" data-a="sync" aria-label="רענון">${I.sync}</button></div>${below}</header>${warnings()}`;
const unread = () => S.alerts.filter(a => a.st !== 'ack').length;
const owner = () => S?.owner || store.get('owner') || '';
function reauth(url) {
  const o = owner(), link = url && /^https:\/\/([a-z]+\.)*google\.com\//.test(url) ? url : 'https://accounts.google.com/AccountChooser?' + (o ? 'Email=' + encodeURIComponent(o) + '&' : '') + 'continue=' + encodeURIComponent('https://script.google.com/home');
  return `<div class="warn hotw" role="alert"><b>צריך להתחבר מחדש לחשבון Google</b><br>${o ? `ייתכן שהסיסמה של <span dir="ltr">${esc(o)}</span> השתנתה, או ש-Google מבקש אישור מחדש.` : 'ייתכן שהסיסמה של חשבון המערכת השתנתה. פנו למנהל.'}${o ? `<a class="btn hot" href="${esc(link)}" target="_blank" rel="noopener">כניסה עם הסיסמה החדשה ב-Google</a><span class="dim">הסיסמה מוקלדת רק באתר של Google, לא באפליקציה.</span>` : ''}</div>`;
}
function warnings() {
  let h = '';
  if (srvDown || S.reauth) h += reauth(S.reauth);
  else if (offline) h += '<div class="warn">אין חיבור. מוצגים הנתונים האחרונים שנשמרו.</div>';
  if (view === 'tasks' && !window.LOCAL_API && canPush() && Notification.permission !== 'granted') h += '<div class="warn"><b>ההתראות כבויות בטלפון הזה</b><button class="btn hot" data-a="diag">הפעלה ובדיקה</button></div>';
  return h && `<div class="wrap" style="padding-bottom:0">${h}</div>`;
}
const chips = (all, on, a) => `<div class="chips">${all.map(n => `<button type="button" class="chip${on.includes(n) ? ' on' : ''}" aria-pressed="${on.includes(n)}" data-a="${a}" data-v="${esc(n)}">${a === 'status' ? `<i class="dot s-${n}"></i>` : ''}${esc(n)}</button>`).join('')}</div>`;

function render() {
  if (!token) return renderAuth();
  if (!S) { app.innerHTML = srvDown ? `<div class="wrap">${reauth()}<button class="btn alt" data-a="sync">ניסיון נוסף</button></div>` : '<div class="empty">טוען משימות…</div>'; return; }
  if (S.me.must) { authMode = 'must'; return renderAuth(); }
  const f = document.activeElement, keep = f?.id && app.contains(f) ? [f.id, f.selectionStart, f.value] : null;
  const y = scrollY, bars = ['tabsbar', 'colsbar'].map(i => [i, document.getElementById(i)?.scrollLeft]);
  app.innerHTML = ({ tasks: vTasks, cust: vCust, file: vFile, chat: vChat, set: vSet, admin: vAdmin }[view])() + (view === 'chat' && room ? '' : `<nav><div>${[['tasks', 'משימות'], ['cust', 'לקוחות'], ['file', 'קובץ'], ['chat', 'צוות'], ['set', isAdmin() ? 'ניהול' : 'הגדרות']].map(([v, n]) => `<button data-a="nav" data-v="${v}" class="${view === v || (v === 'set' && view === 'admin') ? 'on' : ''}">${I[v]}${n}</button>`).join('')}</div></nav>`);
  loadPhotos(app);
  if (keep) { const e = document.getElementById(keep[0]); if (e) { e.value = keep[2]; e.focus({ preventScroll: true }); try { e.setSelectionRange(keep[1], keep[1]); } catch {} } }
  bars.forEach(([i, x]) => { const b = document.getElementById(i); if (b && x != null) b.scrollLeft = x; });
  scrollTo(0, y);
}
function vTasks() {
  const me = S.me.name, mine = t => t.owners.includes(me);
  const F = { mine: ['שלי', t => isOpen(t) && mine(t)], open: ['פתוחות', isOpen], free: ['ללא אחראי', t => isOpen(t) && !t.ownerRaw], due: ['היום ובאיחור', t => isOpen(t) && t.due && t.due <= S.today], hot: ['דחוף', t => t.status === 'דחוף'], wait: ['ממתין', t => t.status === 'ממתין'], done: ['בוצעו', t => !isOpen(t)] };
  if (me === 'simp') { delete F.mine; if (filter === 'mine') filter = 'open'; }
  const p = S.presence[me];
  let ts = S.tasks.filter(F[filter][1]);
  if (q) ts = S.tasks.filter(t => key([t.customer, t.task, t.note, t.todo, t.ownerRaw].join(' ')).includes(key(q)));
  return head('משימות', '', `<input id="q" type="search" placeholder="חיפוש לקוח, משימה או טכנאי" value="${esc(q)}" aria-label="חיפוש">`) + `<div class="wrap">
  ${p ? `<div class="here two"><span><b>אצל ${esc(p.customer)}</b><br><span class="dim">מאז ${new Date(p.ts).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })}</span></span><button class="chip" style="flex:none" data-a="leave">סיימתי</button></div>` : ''}
  <div class="tabs">${Object.entries(F).map(([k, [n, fn]]) => `<button class="chip${!q && filter === k ? ' on' : ''}" data-a="filter" data-v="${k}">${n} ${S.tasks.filter(fn).length}</button>`).join('')}</div>
  ${sorted(ts).map(card).join('') || '<div class="empty">אין כאן משימות</div>'}</div><button class="fab" data-a="new">משימה חדשה</button>`;
}
let cq = '';
function groups() {
  const g = Object.create(null);
  S.tasks.forEach(t => { if (t.customer) (g[key(t.customer)] ||= { name: t.customer, ts: [] }).ts.push(t); });
  (dir || []).forEach(n => { g[key(n)] ||= { name: n, ts: [] }; });
  return g;
}
const tel1 = s => { let d = s.replace(/[^\d+*]/g, ''); if (/^(\+|00)?972\d{8,9}$/.test(d)) d = '0' + d.replace(/^(\+|00)?972/, ''); else if (/^([2-489]\d{7}|[57]\d{8})$/.test(d)) d = '0' + d; return /^(\*\d{3,6}|\+?\d{4,15})$/.test(d) ? d.replace(/^00/, '0') : ''; };
/** מפרק תא לכל המספרים שבו. שלוחה אינה מספר לחיוג */
const phones = p => {
  const out = [];
  String(p ?? '').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\+?972[\s\-]*\(0\)/g, '0').replace(/(שלוחה|שלוחות|שלוח|ext\.?|extension)[\s.:\-]*\d+/gi, '|').split(/[\/\\,;|\nא-תa-z:]+/i).forEach(s => {
    const d = s.replace(/[^\d+*]/g, ''), many = d.length > 13 ? d.match(/(?:\+?972|0)(?:[57]\d{8}|[23489]\d{7})/g) : null;
    (many || [d]).forEach(x => { const n = tel1(x); if (n && !out.includes(n)) out.push(n); });
  });
  return out;
};
const digits = p => phones(p)[0] || '';
const showTel = p => { const l = phones(p), f = n => /^05\d{8}$|^07\d{8}$/.test(n) ? n.slice(0, 3) + '-' + n.slice(3) : /^0[23489]\d{7}$/.test(n) ? n.slice(0, 2) + '-' + n.slice(2) : n, ext = String(p).match(/(?:שלוחה|שלוחות|שלוח|ext\.?|extension)[\s.:\-]*(\d+)/i); return l.length ? l.map(n => `<bdi dir="ltr">${esc(f(n))}</bdi>`).join(' · ') + (ext ? ' שלוחה ' + esc(ext[1]) : '') : `<bdi>${esc(p)}</bdi>`; };
const wa = p => { const d = phones(p).find(n => /^05\d{8}$/.test(n)); return d ? 'https://wa.me/972' + d.slice(1) : ''; };
/** אנשי הקשר מהתיק ומספר הטלפונים, בלי כפילויות ובלי להעלים אדם שחולק מספר עם אחר */
const mergeContacts = (saved, book) => [...saved, ...book.filter(b => (b.name || b.phone) && !saved.some(s => { const n = digits(b.phone); return n ? digits(s.phone) === n && (key(s.name || '') === key(b.name || '') || book.filter(x => digits(x.phone) === n).length === 1) : key(s.name || '') === key(b.name || ''); }))];
const person = c => `<div class="row"><i class="av">${esc((c.name || '?').slice(0, 2))}</i><div><b>${esc(c.name || 'ללא שם')}</b><small>${[esc(c.role), c.phone && showTel(c.phone), esc(c.email)].filter(Boolean).join(' · ')}</small></div>${c.email ? `<a class="ib act" href="mailto:${esc(c.email)}" aria-label="מייל אל ${esc(c.name)}">${I.mail}</a>` : ''}${c.phone && wa(c.phone) ? `<a class="ib act" href="${wa(c.phone)}" target="_blank" rel="noopener" aria-label="וואטסאפ אל ${esc(c.name)}">${I.chat}</a>` : ''}${phones(c.phone).map(n => `<a class="ib act" href="tel:${esc(n)}" aria-label="חיוג אל ${esc(c.name)} ${esc(n)}">${I.tel}</a>`).join('')}</div>`;
const cellV = c => c.m ? '<span class="dim">מוסתר</span>' : esc(c.t);
const FIELDS = { phone: 'טלפון ראשי', email: 'מייל', address: 'כתובת', site: 'אתר', hours: 'שעות פעילות', access: 'הגעה וכניסה', service: 'הסכם שירות', systems: 'מערכות וציוד', notes: 'הערות' };
async function loadCust() {
  const k = cust, n = groups()[k]?.name || k;
  cf = store.get('cf_' + k);
  try { const d = await api('custFile', { customer: n }); if (cust !== k) return; cf = d; store.set('cf_' + k, d); } catch (e) { if (!e.shown && !cf) { toast(e.message); cf = { err: true, file: {}, book: [], found: [], photos: [], log: [] }; } }
  if (cust === k && view === 'cust') { render(); loadPhotos(app); }
}
function vFolder(c) {
  if (!cf) return '<div class="empty">אוסף את פרטי הלקוח מהקובץ…</div>';
  const f = cf.file, adr = f.address || cf.book.find(b => b.address)?.address || '', main = [f.phone, ...(f.contacts || []).map(c => c.phone), ...cf.book.map(b => b.phone)].map(digits).find(Boolean) || '';
  const all = mergeContacts(f.contacts || [], cf.book);
  const info = Object.entries(FIELDS).map(([k, l]) => [l, k === 'address' ? adr : f[k]]).filter(x => x[1]);
  return `<div class="two">${main ? `<a class="btn" href="tel:${esc(main)}">${I.tel}חיוג</a>` : ''}${adr ? `<a class="btn" href="https://waze.com/ul?q=${encodeURIComponent(adr)}&navigate=yes" target="_blank" rel="noopener">${I.nav}ניווט</a>` : ''}<button class="btn alt" data-a="custEdit">עריכת התיק</button></div><button class="btn alt" data-a="report">דוח ביקור חדש</button>
  <h2>פרטים</h2>${info.length ? `<dl>${info.map(([l, v]) => `<dt>${l}</dt><dd>${l === FIELDS.phone ? showTel(v) : esc(v)}</dd>`).join('')}</dl>` : '<p class="dim">עוד לא הוזנו כתובת ופרטים. לחצו על "עריכת התיק".</p>'}
  <h2>אנשי קשר</h2>${window.LOCAL_API ? '<div class="warn">בהדגמה השמות והטלפונים הם נתוני דמה, לא מהקובץ שלך.</div>' : ''}${all.map(person).join('') || '<p class="dim">לא נמצאו אנשי קשר בספר הטלפונים.</p>'}
  <h2>טכנאי קבוע</h2>${chips(techs().map(u => u.name), S.cust[cust] || [], 'custTech')}
  <h2>תמונות</h2>${cf.photos.length ? `<div class="ph">${cf.photos.map(p => `<button data-a="photo" data-id="${esc(p)}" aria-label="הגדלת תמונה"><img data-ph="${esc(p)}" alt=""></button>`).join('')}</div>` : ''}<label class="btn alt" role="button">הוספת תמונה לתיק<input type="file" accept="image/*" data-up="cust" hidden></label>
  ${cf.reports?.length ? `<h2>דוחות ביקור</h2>${cf.reports.map(r => `<button class="row" data-a="repOpen" data-v="${esc(r.id)}"><span><b>${dm_(r.date)} · ${esc(r.by)}</b><small>${esc(r.text)}</small></span></button>`).join('')}` : ''}
  ${cf.log.length ? `<h2>ביקורים ופעולות</h2>${cf.log.map(x => `<div class="row"><div><b>${esc(x.who)} · ${esc(x.what)}</b><small>${esc(x.detail)}</small></div><small>${when(x.ts)}</small></div>`).join('')}` : ''}`;
}
const when = ts => new Date(ts).toLocaleString('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });
/* ---------- לשוניות הקובץ ---------- */
async function loadTabs() { try { tabs = (await api('tabs')).items; if (!tabs.some(t => t.name === tab)) tab = (tabs.find(t => t.name !== 'TASK') || tabs[0])?.name || ''; render(); if (tab) loadTab(); } catch (e) { if (!e.shown) toast(e.message); } }
let seq = 0;
async function loadTab(more) {
  const n = ++seq; if (!more) { tg = null; render(); }
  try {
    const d = await api('tabGet', { tab, q: tq, col: tcol, from: more ? tg.more : 0 });
    if (n !== seq) return;
    if (more) { tg.rows.push(...d.rows); tg.more = d.more; } else tg = d;
    if (view === 'file') render();
  } catch (e) { if (!e.shown) toast(e.message); }
}
function vFile() {
  const nm = tab;
  return head('קובץ', '', `<input id="tq" type="search" placeholder="חיפוש בתוך ${esc(tab || 'הלשונית')}" value="${esc(tq)}" aria-label="חיפוש בלשונית">`) + `<div class="wrap">
  <div class="tabs" id="tabsbar">${(tabs || []).map(t => `<button class="chip${t.name === tab ? ' on' : ''}" data-a="tab" data-v="${esc(t.name)}">${esc(t.name)}</button>`).join('')}</div>
  ${tg?.cols.length ? `<div class="tabs sub" id="colsbar"><button class="chip${tcol ? '' : ' on'}" data-a="col" data-v="0">כל העמודות</button>${tg.cols.map(c => `<button class="chip${tcol === c.c ? ' on' : ''}" data-a="col" data-v="${c.c}">${esc(c.l.slice(0, 28))} <small>${c.n}</small></button>`).join('')}</div>` : ''}
  ${nm === 'TASK' ? '<p class="dim">משימות עורכים במסך המשימות.</p>' : ''}${!tg ? '<div class="empty">טוען…</div>' : tg.rows.map(r => `<dl class="rec">${r.cells.map(c => `<dt>${esc(tcol ? 'שורה ' + r.r : c.l)}</dt><dd>${cellV(c)}${nm === 'TASK' || c.m ? '' : `<button class="ed" data-a="cell" data-r="${r.r}" data-c="${c.c}">עריכה</button>`}</dd>`).join('')}</dl>`).join('') || '<div class="empty">לא נמצאו נתונים</div>'}
  ${tg?.more ? '<button class="btn alt" data-a="moreRows">טעינת שורות נוספות</button>' : ''}</div>`;
}
function vCust() {
  const g = groups();
  if (cust && g[cust]) {
    const c = g[cust], open = c.ts.filter(isOpen), inHere = here(cust), meHere = inHere.includes(S.me.name);
    return head(c.name, `<button class="ib" data-a="custBack" aria-label="חזרה">${I.back}</button>`) + `<div class="wrap">
    <div class="tabs">${[['file', 'תיק לקוח'], ['tasks', 'משימות ' + open.length]].map(([v, n]) => `<button class="chip${cTab === v ? ' on' : ''}" data-a="cTab" data-v="${v}">${n}</button>`).join('')}</div>
    <p class="dim">${inHere.length ? 'נמצאים כאן: ' + esc(inHere.join(', ')) : 'אין כרגע טכנאי אצל הלקוח'}</p>
    ${`<button class="btn ${meHere ? 'alt' : 'hot'}" data-a="${meHere ? 'leave' : 'arrive'}">${meHere ? 'סיימתי אצל הלקוח' : 'הגעתי ללקוח'}</button>`}
    ${cTab === 'file' ? vFolder(c) : `${open.length ? `<button class="btn alt" data-a="custApply">שיוך כל ${open.length} המשימות הפתוחות לטכנאי הקבוע</button>` : ''}${sorted(c.ts).map(card).join('') || '<div class="empty">אין משימות ללקוח הזה</div>'}`}</div>${cTab === 'tasks' ? '<button class="fab" data-a="new">משימה חדשה</button>' : ''}`;
  }
  return head('לקוחות', '', `<input id="cq" type="search" placeholder="חיפוש לקוח" value="${esc(cq)}" aria-label="חיפוש לקוח">`) + `<div class="wrap">${Object.entries(g).filter(([k]) => k.includes(key(cq))).sort((a, b) => b[1].ts.filter(isOpen).length - a[1].ts.filter(isOpen).length).map(([k, c]) => `<button class="row" data-a="cust" data-v="${esc(k)}"><span><b>${esc(c.name)}</b><small>${esc((S.cust[k] || []).join(', ') || 'ללא טכנאי קבוע')}${here(k).length ? ' · נמצא שם: ' + esc(here(k).join(', ')) : ''}</small></span><b>${c.ts.filter(isOpen).length}</b></button>`).join('')}<button class="btn alt" data-a="custNew">לקוח חדש</button></div>`;
}
const dm = n => 'dm:' + [S.me.name, n].sort().join('|');
const roomName = r => r === 'team' ? 'כל הצוות' : r.slice(3).split('|').find(n => n !== S.me.name) || '';
function vChat() {
  if (room) return head(roomName(room), `<button class="ib" data-a="roomBack" aria-label="חזרה">${I.back}</button>`) + `<div class="wrap msgs">${chat.map(m => `<div class="msg${m.from === S.me.name ? ' me' : ''}"><small>${esc(m.from)} · ${new Date(m.ts).toLocaleString('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })}</small>${esc(m.text)}${m.photo ? `<img data-ph="${esc(m.photo)}" data-a="photo" data-id="${esc(m.photo)}" alt="תמונה מאת ${esc(m.from)}">` : ''}</div>`).join('') || '<div class="empty">אין עדיין הודעות</div>'}</div>
  <form class="say" id="say"><label class="ib" aria-label="צירוף תמונה" role="button">${I.cam}<input type="file" accept="image/*" data-up="chat" hidden></label><input type="text" id="msg" placeholder="הודעה" aria-label="הודעה" autocomplete="off" maxlength="2000"><button class="ib" aria-label="שליחה">${I.send}</button></form>`;
  return head('צוות') + `<div class="wrap"><button class="row" data-a="room" data-v="team"><i class="av">כל</i><span><b>כל הצוות</b><small>צ'אט קבוצתי</small></span></button>
  ${S.users.filter(u => u.name !== S.me.name && u.status !== 'off').map(u => `<div class="row"><i class="av">${esc(u.name.slice(0, 2))}</i><button data-a="room" data-v="${esc(dm(u.name))}" style="flex:1"><b>${esc(u.name)}</b><small class="dim" style="display:block">${S.presence[u.name] ? 'אצל ' + esc(S.presence[u.name].customer) : u.status === 'active' ? 'זמין בצ\'אט' : 'עוד לא נרשם'}</small></button>${u.phone ? `<a class="ib" href="tel:${esc(u.phone)}" aria-label="חיוג אל ${esc(u.name)}" style="color:var(--act)">${I.tel}</a>` : ''}</div>`).join('')}</div>`;
}
const KINDS = { assign: 'שיוך למשימה או ללקוח', arrive: 'הגעה ללקוח', change: 'שינוי במשימה שלי', morning: 'סיכום בוקר', due: 'תאריך יעד מתקרב או עבר', chat: 'הודעות צ\'אט' };
function vSet() {
  const m = S.me, st = !window.LOCAL_API && 'Notification' in window ? Notification.permission : '';
  return head(isAdmin() ? 'ניהול והגדרות' : 'הגדרות') + `<div class="wrap">
  ${isAdmin() ? `<button class="row" data-a="nav" data-v="admin"><span><b>משתמשים ויומן פעולות</b><small>${S.users.filter(u => u.status === 'pending').length} ממתינים לאישור</small></span></button>` : ''}
  <h2>התראות</h2><button class="btn hot" data-a="diag">בדיקת התראות</button>${instEv ? '<button class="btn alt" data-a="install">התקנה כאפליקציה בטלפון</button>' : ''}
  ${Object.entries(KINDS).map(([k, n]) => `<label class="row"><span>${n}</span><input type="checkbox" class="sw" data-c="kind" data-v="${k}" ${m.mute.includes(k) ? '' : 'checked'}></label>`).join('')}
  <label class="row"><span>רטט<small>באנדרואיד בלבד</small></span><input type="checkbox" class="sw" data-c="vib" ${m.vib ? 'checked' : ''}></label>
  <h2>צלצול</h2><p class="dim">מושמע כשהאפליקציה פתוחה. כשהיא סגורה, הטלפון משמיע את צליל ההתראות שלו.</p>
  <div class="chips">${Object.entries(RINGS).map(([k, r]) => `<button class="chip${m.ring === k ? ' on' : ''}" aria-pressed="${m.ring === k}" data-a="ring" data-v="${k}">${r[0]}</button>`).join('')}</div>
  <h2>${esc(m.name)}</h2><p class="dim">${esc([m.phone, m.email].filter(Boolean).join(' · '))}</p>
  <div class="two"><button class="btn alt" data-a="pass">שינוי סיסמה</button><button class="btn bad" data-a="logout">יציאה</button></div>${BY}</div>`;
}
const ST = { new: 'עוד לא נרשם', pending: 'ממתין לאישור', active: 'פעיל', off: 'חסום' };
function vAdmin() {
  return head('משתמשים', `<button class="ib" data-a="nav" data-v="set" aria-label="חזרה">${I.back}</button>`) + `<div class="wrap">${[...S.users].sort((a, b) => (b.status === 'pending') - (a.status === 'pending')).map(u => `<button class="row" data-a="user" data-v="${esc(u.name)}"><i class="av">${esc(u.name.slice(0, 2))}</i><span><b>${esc(u.name)}</b><small>${ST[u.status]}${u.role === 'admin' ? ' · מנהל' : ''}${u.email ? ' · ' + esc(u.email) : ''}</small></span></button>`).join('')}
  <button class="btn" data-a="userNew">משתמש חדש</button><button class="btn alt" data-a="recur">משימות חוזרות</button><button class="btn alt" data-a="alertsLog">מי קיבל ואישר התראות</button><button class="btn alt" data-a="log">יומן פעולות</button></div>`;
}

/* ---------- כניסה ---------- */
const fld = (n, l, a = '') => `<label class="f">${l}<input name="${n}" id="au_${n}" required ${a} value="${n === 'password' || n === 'old' || n === 'code' ? '' : esc(authData[n] || '')}"></label>`;
function renderAuth(err) {
  const pw = l => fld('password', l, 'type="password" minlength="8" autocomplete="new-password"');
  const M = {
    login: ['משימות טכנאים', 'כניסה עם השם והסיסמה שלך', fld('name', 'שם', 'autocomplete="username"') + fld('password', 'סיסמה', 'type="password" autocomplete="current-password"'), 'כניסה', [['register', 'כניסה ראשונה? להרשמה'], ['forgot', 'שכחתי סיסמה']]],
    register: ['הרשמה', 'נשלח קוד אימות למייל שלך', fld('name', 'שם, כפי שמופיע בטבלה') + fld('phone', 'טלפון', 'type="tel" autocomplete="tel" dir="ltr"') + fld('email', 'מייל', 'type="email" autocomplete="email" dir="ltr"'), 'שליחת קוד', [['login', 'חזרה לכניסה']]],
    registerDone: ['בדקו את המייל', 'הקוד נשלח אל ' + esc(authData.email), fld('code', 'קוד בן 6 ספרות', 'inputmode="numeric" autocomplete="one-time-code" maxlength="6" dir="ltr"') + pw('בחירת סיסמה (8 תווים לפחות)'), 'סיום הרשמה', [['register', 'חזרה']]],
    forgot: ['איפוס סיסמה', 'אם הפרטים נכונים, יישלח קוד למייל', fld('name', 'שם') + fld('email', 'מייל', 'type="email" dir="ltr"'), 'שליחת קוד', [['login', 'חזרה לכניסה']]],
    forgotDone: ['סיסמה חדשה', 'הקוד נשלח אל ' + esc(authData.email), fld('code', 'קוד בן 6 ספרות', 'inputmode="numeric" autocomplete="one-time-code" maxlength="6" dir="ltr"') + pw('סיסמה חדשה (8 תווים לפחות)'), 'שמירה', [['login', 'חזרה לכניסה']]],
    must: ['בחירת סיסמה', 'הקוד הראשון חד-פעמי. בחרו סיסמה חדשה', pw('סיסמה חדשה (8 תווים לפחות)'), 'שמירה', []],
    pending: ['ההרשמה התקבלה', 'המנהל צריך לאשר אותך. אחרי האישור אפשר להיכנס.', '', 'חזרה לכניסה', []]
  }[authMode];
  app.innerHTML = `<div class="login"><img class="logo" src="${esc(window.LOGO || 'logo.png')}" alt="Make IT Simple, SimplicITy Solutions LTD"><form id="auth"><h1>${M[0]}</h1><p>${M[1]}</p>${err ? `<div class="err" role="alert">${esc(err)}</div>` : ''}${M[2]}<button class="btn">${M[3]}</button>${M[4].map(([v, n]) => `<button type="button" class="lnk" data-a="auth" data-v="${v}">${n}</button>`).join('')}${window.DEMO_NOTE || ''}</form>${BY}</div>`;
}
async function submitAuth(f) {
  const d = Object.fromEntries(new FormData(f)), b = $('.btn', f); b.disabled = true;
  if (authMode === 'pending') { authMode = 'login'; return renderAuth(); }
  authData = { ...authData, name: d.name ?? authData.name, phone: d.phone ?? authData.phone, email: d.email ?? authData.email };
  const all = { ...authData, password: d.password, code: d.code };
  try {
    if (authMode === 'must') { const r = await api('setPassword', all); await signIn(r.token); return; }
    const r = await api(authMode, all);
    if (r.token) return await signIn(r.token);
    authMode = r.pending ? 'pending' : authMode + 'Done'; renderAuth();
  } catch (e) { renderAuth(e.message); }
}
async function signIn(t) { token = t; store.set('token', t); S = null; authMode = 'login'; view = 'tasks'; await refresh(); subscribe().catch(() => {}); }

/* ---------- חלונות ---------- */
function openSheet(title, html, id) {
  closeSheet(); sheet = id || {};
  const d = document.createElement('div'); d.className = 'shade';
  d.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="r"><h2>${esc(title)}</h2><button class="ib" data-a="close" aria-label="סגירה">${I.x}</button></div>${html}</div>`;
  d.addEventListener('click', e => { if (e.target === d) closeSheet(); });
  document.body.append(d); loadPhotos(d);
}
function closeSheet() { $('.shade')?.remove(); sheet = null; }
addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });
const task = id => S.tasks.find(t => t.id === id);
function taskSheet(id) {
  const t = task(id); if (!t) return;
  const at = here(key(t.customer)).includes(S.me.name);
  openSheet(t.customer || 'משימה', `<p class="txt">${esc(t.task)}</p>${t.note ? `<b>סטטוס</b><p class="txt">${esc(t.note)}</p>` : ''}${t.todo ? `<b>לטיפול</b><p class="txt">${esc(t.todo)}</p>` : ''}
  <p class="dim">${t.by ? 'נפתח ע"י ' + esc(t.by) : ''}</p>
  <h2>מצב</h2>${chips(S.statuses, [t.status], 'status')}
  <h2>תאריך יעד</h2>${t.sug ? `<button class="btn alt" data-a="sug" data-v="${esc(t.sug)}">בטקסט מופיע ${dm_(t.sug)}. לקבוע כתאריך יעד?</button>` : ''}<label class="f"><input type="date" data-c="due" value="${esc(t.due)}" aria-label="תאריך יעד"></label>
  <h2>אחראי</h2>${chips(techs().map(u => u.name), t.owners, 'owner')}${t.ownerRaw && !t.owners.length ? `<p class="dim">בקובץ רשום: ${esc(t.ownerRaw)}</p>` : ''}
  <h2>תמונות</h2>${t.photos.length ? `<div class="ph">${t.photos.map(p => `<button data-a="photo" data-id="${esc(p)}" aria-label="הגדלת תמונה"><img data-ph="${esc(p)}" alt=""></button>`).join('')}</div>` : ''}
  <label class="btn alt" role="button">${'הוספת תמונה'}<input type="file" accept="image/*" data-up="task" hidden></label>
  ${t.customer && !at ? '<button class="btn hot" data-a="arriveTask">הגעתי ללקוח</button>' : ''}
  <div class="two"><button class="btn" data-a="edit">עריכה</button><button class="btn alt" data-a="share">שיתוף</button></div>${isAdmin() ? '<button class="btn bad" data-a="del">מחיקת המשימה</button>' : ''}`, { task: id });
}
function editSheet(t) {
  const c = t?.customer ?? (view === 'cust' && cust ? groups()[cust].name : '');
  openSheet(t ? 'עריכת משימה' : 'משימה חדשה', `<form id="edit">${t ? '' : '<button type="button" class="btn alt" data-a="mic" id="mic">הקלטת משימה בקול</button><p class="dim" id="micst"></p>'}<label class="f">לקוח<input name="customer" list="cl" required maxlength="100" value="${esc(c)}"></label><datalist id="cl">${Object.values(groups()).map(g => `<option value="${esc(g.name)}">`).join('')}</datalist>
  <label class="f">משימה<textarea name="task" rows="3" required maxlength="2000">${esc(t?.task)}</textarea></label><label class="f">סטטוס<textarea name="note" rows="2" maxlength="2000">${esc(t?.note)}</textarea></label><label class="f">לטיפול<textarea name="todo" rows="2" maxlength="2000">${esc(t?.todo)}</textarea></label>
  ${t ? '' : `<label class="f">תאריך יעד<input type="date" name="due" min="${S.today}"></label><h2>אחראי</h2><p class="dim">בלי בחירה, המשימה תשויך לטכנאי הקבוע של הלקוח.</p>${chips(techs().map(u => u.name), [], 'pick')}`}<button class="btn">שמירה</button></form>`, { edit: t || null });
}
function userSheet(u) {
  const me = u && (u.name === S.me.name || u.name === 'simp');
  openSheet(u ? u.name : 'משתמש חדש', `<form id="user">${u ? '' : '<label class="f">שם<input name="name" required maxlength="30"></label>'}<label class="f">טלפון<input name="phone" type="tel" dir="ltr" value="${esc(u?.phone)}"></label><label class="f">מייל<input name="email" type="email" dir="ltr" value="${esc(u?.email)}"></label>
  <p class="dim">אם המייל מוגדר כאן, הטכנאי יאושר אוטומטית אחרי אימות.</p>${u?.name === 'simp' ? '' : `<label class="f">הרשאה<select name="role"><option value="tech">טכנאי</option><option value="admin" ${u?.role === 'admin' ? 'selected' : ''}>מנהל</option></select></label>`}<button class="btn">שמירה</button></form>
  ${u && !me ? (u.status === 'pending' ? '<button class="btn hot" data-a="uSt" data-v="active">אישור הצטרפות</button><button class="btn bad" data-a="uSt" data-v="new">דחייה</button>' : u.status === 'off' ? '<button class="btn alt" data-a="uSt" data-v="new">פתיחת הרשמה מחדש</button>' : `${u.status === 'active' ? '<button class="btn alt" data-a="uSt" data-v="new">איפוס והרשמה מחדש</button>' : ''}<button class="btn bad" data-a="uSt" data-v="off">חסימת המשתמש</button>`) : ''}`, { user: u || null });
}
const contactRow = c => `<div class="cr"><input name="cn" placeholder="שם" aria-label="שם איש קשר" value="${esc(c?.name)}"><input name="crl" placeholder="תפקיד" aria-label="תפקיד" value="${esc(c?.role)}"><input name="cp" type="tel" dir="ltr" placeholder="טלפון" aria-label="טלפון" value="${esc(c?.phone)}"><input name="ce" type="email" dir="ltr" placeholder="מייל" aria-label="מייל" value="${esc(c?.email)}"></div>`;
function custSheet(name) {
  const f = name ? cf.file : {};
  openSheet(name ? 'תיק ' + name : 'לקוח חדש', `<form id="custf">${name ? '' : '<label class="f">שם הלקוח<input name="customer" required maxlength="100"></label>'}
  ${Object.entries(FIELDS).map(([k, l]) => `<label class="f">${l}${['access', 'systems', 'notes'].includes(k) ? `<textarea name="${k}" rows="2" maxlength="1500">${esc(f[k])}</textarea>` : `<input name="${k}" maxlength="300" value="${esc(f[k])}" ${k === 'phone' ? 'type="tel" dir="ltr"' : k === 'email' ? 'type="email" dir="ltr"' : ''}>`}</label>`).join('')}
  <label class="f">שמות נוספים בקובץ, מופרדים בפסיק<input name="aliases" maxlength="300" value="${esc((f.aliases || []).join(', '))}"></label>
  <h2>אנשי קשר</h2><p class="dim">אנשי הקשר מ"ספר טלפונים" מופיעים בתיק לבד. כאן מוסיפים אחרים.</p><div id="crs">${(f.contacts || []).map(contactRow).join('')}${contactRow()}</div><button type="button" class="btn alt" data-a="addContact">איש קשר נוסף</button>
  <p class="dim">לא לשמור כאן סיסמאות.</p><button class="btn">שמירה</button></form>`, { cust: name || '', ts: name ? cf.ts : 0 });
}
function alertsSheet() {
  openSheet('התראות', `${unread() ? '<button class="btn" data-a="ackAll">קיבלתי את כולן</button>' : ''}${S.alerts.map(a => `<button class="row" data-a="alertGo" data-id="${esc(a.id)}" data-v="${esc(a.go)}"><i class="dot ${a.st === 'ack' ? '' : 's-דחוף'}"></i><span><b>${esc(a.title)}</b><small>${esc(a.body)}</small></span><small style="flex:none">${when(a.ts)}</small></button>`).join('') || '<div class="empty">אין התראות</div>'}`);
}
const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
const every = x => x.every === 'day' ? 'בכל יום עבודה' : x.every === 'week' ? 'בכל יום ' + DAYS[x.day] : 'בכל ' + x.day + ' בחודש';
async function recurSheet() {
  const d = await api('recurList');
  openSheet('משימות חוזרות', `${d.items.map(x => `<div class="row"><div><b>${esc(x.customer)}: ${esc(x.task)}</b><small>${every(x)} · הבאה: ${dm_(x.next)} · ${esc(x.owners.join(', ') || 'הטכנאי הקבוע')}</small></div><button class="ed" data-a="recurDel" data-v="${esc(x.id)}">ביטול</button></div>`).join('') || '<p class="dim">אין עדיין משימות חוזרות.</p>'}
  <form id="recurf"><h2>הוספה</h2><label class="f">לקוח<input name="customer" list="cl2" required maxlength="100"></label><datalist id="cl2">${Object.values(groups()).map(g => `<option value="${esc(g.name)}">`).join('')}</datalist><label class="f">משימה<input name="task" required maxlength="1000" placeholder="למשל: בדיקת גיבויים"></label>
  <label class="f">תדירות<select name="when"><option value="day">בכל יום עבודה</option>${DAYS.map((n, i) => `<option value="week-${i}" ${i ? '' : 'selected'}>בכל שבוע, יום ${n}</option>`).join('')}${Array.from({ length: 31 }, (_, i) => `<option value="month-${i + 1}">בכל חודש, ב-${i + 1}</option>`).join('')}</select></label>
  <h2>אחראי</h2>${chips(techs().map(u => u.name), [], 'pick')}<button class="btn">שמירה</button></form>`);
}
let shots = [];
function reportSheet() {
  const c = groups()[cust], p = S.presence[S.me.name], hm = d => d.toTimeString().slice(0, 5), open = c.ts.filter(isOpen); shots = [];
  openSheet('דוח ביקור · ' + c.name, `<form id="repf"><label class="f">תאריך<input type="date" name="date" required value="${S.today}"></label><div class="two"><label class="f">הגעה<input type="time" name="from" required value="${p && key(p.customer) === cust ? hm(new Date(p.ts)) : ''}"></label><label class="f">סיום<input type="time" name="to" required value="${hm(new Date())}"></label></div>
  <label class="f">מה בוצע<textarea name="summary" id="repsum" rows="4" required maxlength="4000"></textarea></label><button type="button" class="btn alt" data-a="micRep">הכתבה בקול</button><p class="dim" id="micst"></p>
  ${open.length ? `<h2>משימות שטופלו</h2>${open.map(t => `<label class="row"><span>${esc(t.task)}</span><input type="checkbox" class="sw" name="t" value="${esc(t.id)}"></label>`).join('')}<label class="row"><span><b>לסמן אותן "בוצע"</b></span><input type="checkbox" class="sw" name="close" checked></label>` : ''}
  <h2>תמונות</h2><div class="ph" id="shots"></div><label class="btn alt" role="button">הוספת תמונה (עד 6)<input type="file" accept="image/*" data-up="rep" hidden></label>
  <h2>חתימת הלקוח</h2><label class="f">שם החותם<input name="signer" maxlength="80"></label><canvas id="sign" aria-label="אזור חתימה"></canvas><button type="button" class="ed" data-a="signClr">ניקוי החתימה</button>
  <label class="f">שליחה למייל הלקוח (לא חובה)<input name="email" type="email" dir="ltr" value="${esc(cf?.file.email)}"></label><p class="dim">אם יש כאן כתובת, הדוח יישלח אליה מיד. מחקו אותה כדי לשמור בלי לשלוח.</p><button class="btn">יצירת הדוח</button></form>`, { rep: c.name });
  const v = $('#sign'), x = v.getContext('2d'); v.width = v.clientWidth * 2; v.height = v.clientHeight * 2; x.scale(2, 2); x.lineWidth = 2.5; x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#10226b';
  let on = false; const at = e => { const r = v.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  v.onpointerdown = e => { on = true; try { v.setPointerCapture(e.pointerId); } catch {} x.beginPath(); x.moveTo(...at(e)); }; v.onpointermove = e => { if (on) { x.lineTo(...at(e)); x.stroke(); v.dataset.used = '1'; } }; v.onpointerup = v.onpointercancel = () => { on = false; };
}
function listen(done) {
  const R = window.SpeechRecognition || window.webkitSpeechRecognition, st = $('#micst');
  if (!R) { st.textContent = 'ההקלטה לא נתמכת כאן. באנדרואיד פתחו את האפליקציה דרך Chrome.'; return; }
  const r = new R(); r.lang = 'he-IL'; r.interimResults = true; let txt = '';
  r.onstart = () => { st.textContent = 'מקשיב…'; }; r.onresult = e => { txt = [...e.results].map(x => x[0].transcript).join(' '); st.textContent = txt; };
  r.onerror = e => { st.textContent = e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'אין הרשאה למיקרופון.' : 'לא נקלט קול. נסו שוב.'; txt = ''; };
  r.onend = () => { if (txt) { st.textContent = 'נקלט. בדקו את הטקסט לפני השמירה.'; done(txt.trim()); } };
  try { r.start(); } catch { st.textContent = 'ההקלטה לא התחילה. נסו שוב.'; }
}
function voiceFill(t) {
  const f = $('#edit'); if (!f) return;
  const w = ' ' + key(t) + ' ', hit = n => new RegExp('[ ,.](ל|של|ב|אצל )?' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[ ,.]').test(w);
  f.task.value = (f.task.value ? f.task.value + ' ' : '') + t;
  const c = Object.entries(groups()).filter(([k]) => k.length > 1 && hit(k)).sort((a, b) => b[0].length - a[0].length)[0]; if (c && !f.customer.value) f.customer.value = c[1].name;
  f.querySelectorAll('.chip[data-a=pick]').forEach(b => { if (hit(b.dataset.v) && !b.classList.contains('on')) A.pick(0, 0, b); });
}
window.TECH_VOICE = voiceFill;
async function diag() {
  const perm = 'Notification' in window ? Notification.permission : '', L = (ok, t, h) => `<div class="row"><i class="dot ${ok ? 's-בוצע' : 's-דחוף'}"></i><div><b>${t}</b>${ok ? '' : `<small>${h}</small>`}</div></div>`;
  if (window.LOCAL_API) return openSheet('בדיקת התראות', '<div class="warn">בהדגמה ההתראות מופיעות רק בתוך המסך. אחרי ההתקנה הבדיקה שולחת פוש אמיתי ומוודאת שהגיע.</div>' + TIPS);
  let sub = null; try { sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription(); } catch {}
  openSheet('בדיקת התראות', L(canPush(), 'הדפדפן תומך בפוש', ios ? 'באייפון צריך קודם להוסיף למסך הבית.' : 'פתחו את האפליקציה ב-Chrome מעודכן.') + L(installed(), 'מותקנת כאפליקציה', 'ב-Chrome: תפריט ⋮ ואז "התקנת אפליקציה". מומלץ, לא חובה.') + L(perm === 'granted', 'יש אישור להתראות', perm === 'denied' ? 'ההתראות נחסמו. פתחו הגדרות האפליקציה בטלפון > התראות, ואשרו.' : 'לחצו על הכפתור למטה ואשרו.') + L(!!sub, 'הטלפון רשום לקבלת פוש', 'יירשם אחרי האישור.') + `<div id="tres"></div>${canPush() ? '<button class="btn hot" data-a="push">שליחת פוש לבדיקה</button>' : ''}` + TIPS);
}
const TIPS = '<h2>אם התראות מתעכבות באנדרואיד</h2><ul><li>הגדרות > אפליקציות > SimplicITy ו-Chrome > סוללה > "ללא הגבלה".</li><li>בסמסונג: הוציאו את שתיהן מרשימת "אפליקציות במצב שינה".</li><li>הגדרות > התראות: ודאו שהן מופעלות ומוצגות במסך הנעילה.</li><li>בדקו שמצב "נא לא להפריע" כבוי.</li></ul>';
const confirmSheet = (title, text, label, fn) => openSheet(title, `<p class="txt">${esc(text)}</p><button class="btn bad" data-a="yes">${esc(label)}</button><button class="btn alt" data-a="close">ביטול</button>`, { yes: fn });

/* ---------- תמונות ---------- */
async function photo(id) { return photos[id] ||= (await api('photoGet', { id })).data; }
function loadPhotos(r) { r.querySelectorAll('img[data-ph]:not([src])').forEach(async i => { try { i.src = await photo(i.dataset.ph); } catch { i.alt = 'התמונה לא נטענה'; } }); }
async function shrink(file) {
  const u = URL.createObjectURL(file);
  try {
    const im = new Image(); im.src = u;
    try { await im.decode(); } catch { throw new Error('לא הצלחתי לקרוא את התמונה'); }
    const k = Math.min(1, 1400 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
    c.width = im.naturalWidth * k; c.height = im.naturalHeight * k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', .78);
  } finally { URL.revokeObjectURL(u); }
}
async function share(title, text, photoId) {
  const d = { title, text };
  if (photoId) { const b = await (await fetch(await photo(photoId))).blob(), f = new File([b], 'photo.jpg', { type: 'image/jpeg' }); if (navigator.canShare?.({ files: [f] })) d.files = [f]; }
  try { await navigator.share(d); return; } catch (e) { if (e.name === 'AbortError') return; }
  if (!text) return toast('השיתוף לא נתמך כאן. אפשר לשמור את התמונה בלחיצה ארוכה.');
  try { await navigator.clipboard.writeText(text); toast('הטקסט הועתק'); } catch { toast('השיתוף לא נתמך בדפדפן הזה'); }
}
async function loadChat() { const r = room; try { const d = await api('chatList', { room: r }); if (r !== room) return; const more = JSON.stringify(d.items) !== JSON.stringify(chat); chat = d.items; if (more) { render(); loadPhotos(app); scrollTo(0, document.body.scrollHeight); } } catch (e) { toast(e.message); } }

/* ---------- פעולות ---------- */
function goTo(go) {
  const i = go.indexOf('/'), k = i < 0 ? go : go.slice(0, i), v = i < 0 ? '' : go.slice(i + 1);
  closeSheet(); room = '';
  if (k === 'task') { view = 'tasks'; render(); refresh(true).then(() => taskSheet(v)); }
  else if (k === 'customer') { view = 'cust'; cTab = 'tasks'; A.cust(v, 1); }
  else if (k === 'chat') { view = 'chat'; room = v; chat = []; render(); loadChat(); }
  else if (k === 'admin') { view = isAdmin() ? 'admin' : 'set'; render(); }
  else { view = 'tasks'; render(); }
}
let pdfFile = null;
async function setDue(v) { const t = task(sheet.task); if (await act('taskDue', { id: t.id, due: v }, v ? 'תאריך היעד נקבע' : 'תאריך היעד הוסר')) taskSheet(t.id); }
const act = (name, data, msg) => run(async () => { await api(name, data); await refresh(true); }, msg);
const A = {
  nav(v) { view = v; cust = room = cq = ''; cf = null; render(); scrollTo(0, 0); if (v === 'file') loadTabs(); if (v === 'cust' && !dir) api('custDir').then(d => { dir = d.items; render(); }).catch(() => {}); },
  cell(v, d) { const c = tg.rows.find(r => r.r === +d.r).cells.find(c => c.c === +d.c); openSheet(c.l, `<form id="cellf"><label class="f">תוכן התא<textarea name="value" rows="4" maxlength="2000">${esc(c.t)}</textarea></label><button class="btn">שמירה בקובץ</button></form>`, { cell: { r: +d.r, c: c.c, v: c.v } }); },
  tab(v) { tab = v; tq = ''; tcol = 0; loadTab(); }, col(v) { tcol = +v; loadTab(); }, moreRows() { loadTab(true); },
  cTab(v) { cTab = v; render(); loadPhotos(app); }, custEdit() { custSheet(groups()[cust].name); }, custNew() { custSheet(); }, addContact() { $('#crs').insertAdjacentHTML('beforeend', contactRow()); },
  alerts: alertsSheet, ackAll() { act('alertAck', { all: true }).then(closeSheet); }, async alertGo(v, d) { closeSheet(); api('alertAck', { id: d.id }).then(() => refresh(true)).catch(() => {}); goTo(v || 'tasks'); },
  sug(v) { setDue(v); }, mic() { listen(voiceFill); }, micRep() { listen(t => { const e = $('#repsum'); if (e) e.value += (e.value ? ' ' : '') + t; }); }, report: reportSheet,
  signClr() { const v = $('#sign'); v.getContext('2d').clearRect(0, 0, v.width, v.height); delete v.dataset.used; },
  recur() { run(recurSheet); }, recurDel(v) { run(async () => { await api('recurDelete', { id: v }); await recurSheet(); }, 'בוטל'); },
  async repOpen(v) { await run(async () => { const r = await api('reportGet', { id: v }), bin = Uint8Array.from(atob(r.data), c => c.charCodeAt(0)), f = new File([bin], r.name, { type: 'application/pdf' }), u = URL.createObjectURL(f); pdfFile = f; openSheet('הדוח מוכן', `<a class="btn" href="${u}" download="${esc(r.name)}">הורדת ה-PDF</a><button class="btn alt" data-a="repShare">שיתוף</button>`); }); },
  async repShare() { try { if (!navigator.canShare?.({ files: [pdfFile] })) return toast('השיתוף לא נתמך כאן. הורידו את הקובץ.'); await navigator.share({ files: [pdfFile] }); } catch (e) { if (e.name !== 'AbortError') toast('השיתוף נכשל'); } },
  diag, async install() { instEv.prompt(); await instEv.userChoice; instEv = null; render(); },
  alertsLog() { run(async () => { const d = await api('alertsLog'); openSheet('מי קיבל ואישר', d.items.map(x => `<div class="row"><i class="dot s-${x.st === 'ack' ? 'בוצע' : x.st ? 'ממתין' : 'דחוף'}"></i><div><b>${esc(x.user)} · ${x.st === 'ack' ? 'אישר' : x.st ? 'הוצג בטלפון' : 'נשלח, אין אישור'}</b><small>${esc(x.title)}</small></div><small>${when(x.ts)}</small></div>`).join('') || '<div class="empty">עוד לא נשלחו התראות</div>'); }); }, sync() { refresh().then(() => { if (room) loadChat(); }); }, filter(v) { filter = v; q = ''; render(); },
  auth(v) { authMode = v; renderAuth(); }, close: closeSheet, cust(v, keepTab) { cust = v; cf = null; if (keepTab !== 1) cTab = 'file'; if (!groups()[v]) return render(); render(); scrollTo(0, 0); loadCust(); }, custBack() { cust = ''; render(); }, roomBack() { room = ''; render(); },
  room(v) { room = v; chat = []; render(); loadChat(); }, task(v, d) { taskSheet(d.id); }, new() { editSheet(); }, edit() { editSheet(task(sheet.task)); },
  async status(v) { const t = task(sheet.task); if (await act('taskStatus', { id: t.id, v: t.v, status: v })) taskSheet(t.id); },
  async owner(v) { const t = task(sheet.task), o = t.owners.includes(v) ? t.owners.filter(n => n !== v) : [...t.owners, v]; if (await act('taskAssign', { id: t.id, v: t.v, owners: o }, o.length ? 'שויך: ' + o.join(', ') : 'השיוך הוסר')) taskSheet(t.id); },
  pick(v, d, el) { el.classList.toggle('on'); el.setAttribute('aria-pressed', el.classList.contains('on')); },
  arrive() { act('arrive', { customer: groups()[cust].name }, 'ההגעה נרשמה'); }, leave() { act('leave', {}, 'סיום הביקור נרשם'); },
  async arriveTask() { const c = task(sheet.task).customer; if (await act('arrive', { customer: c }, 'ההגעה נרשמה')) { closeSheet(); view = 'cust'; cTab = 'tasks'; A.cust(key(c), 1); } },
  custTech(v) { const c = groups()[cust], o = S.cust[cust] || [], n = o.includes(v) ? o.filter(x => x !== v) : [...o, v]; act('customerAssign', { customer: c.name, owners: n }, 'הטכנאי הקבוע עודכן'); },
  custApply() { const c = groups()[cust], o = S.cust[cust] || []; if (!o.length) return toast('בחרו קודם טכנאי קבוע'); confirmSheet('שיוך כל המשימות', `כל המשימות הפתוחות של ${c.name} יעברו אל ${o.join(', ')}, גם אם כבר יש להן אחראי אחר.`, 'שיוך', () => act('customerAssign', { customer: c.name, owners: o, apply: 'all' }, 'המשימות שויכו')); },
  del() { const t = task(sheet.task); confirmSheet('מחיקת משימה', `${t.customer}: ${t.task}\n\nהשורה תימחק גם מהקובץ של האפליקציה. בקובץ המקורי היא תישאר.`, 'מחיקה', () => act('taskDelete', { id: t.id, v: t.v }, 'המשימה נמחקה')); },
  async yes() { const f = sheet.yes; closeSheet(); await f(); },
  share() { const t = task(sheet.task); share(t.customer, [`לקוח: ${t.customer}`, `משימה: ${t.task}`, t.note && `סטטוס: ${t.note}`, `אחראי: ${t.owners.join(', ') || 'ללא'}`].filter(Boolean).join('\n')); },
  photo(v, d) { photo(d.id).then(src => openSheet('תמונה', `<img class="big" src="${esc(src)}" alt="תמונה"><button class="btn" data-a="sharePhoto">שיתוף התמונה</button>`, { photo: d.id })).catch(e => toast(e.message)); },
  sharePhoto() { share('תמונה', '', sheet.photo); },
  ring(v) { ring(v); S.me.ring = v; render(); api('prefs', { ring: v }).catch(e => toast(e.message)); },
  push() { run(async () => { await subscribe(true); const r = await api('testPush'); await diag();
    const out = $('#tres'); if (!r.sent) { out.innerHTML = '<div class="warn">הפוש לא יצא מהשרת. נסו שוב בעוד דקה.</div>'; return; }
    out.innerHTML = '<div class="warn">נשלח. ממתין שיגיע לטלפון…</div>';
    const got = await new Promise(ok => { testHit = () => ok(true); setTimeout(() => ok(false), 20000); }); testHit = null;
    if (out.isConnected) out.innerHTML = got ? '<div class="warn"><b>הפוש הגיע לטלפון.</b> אם לא ראיתם התראה בראש המסך, הפעילו אותה בהגדרות ההתראות של הטלפון.</div>' : '<div class="warn"><b>הפוש לא הגיע תוך 20 שניות.</b> עברו על הצעדים שלמטה.</div>';
  }); },
  pass() { openSheet('שינוי סיסמה', '<form id="pw"><label class="f">סיסמה נוכחית<input name="old" type="password" required autocomplete="current-password"></label><label class="f">סיסמה חדשה (8 תווים לפחות)<input name="password" type="password" minlength="8" required autocomplete="new-password"></label><button class="btn">שמירה</button></form>'); },
  async logout() { let ep; try { ep = (await (await navigator.serviceWorker?.getRegistration())?.pushManager.getSubscription())?.endpoint; } catch {} try { await api('logout', { endpoint: ep }); } catch {} store.set('sub', null); signOut(); },
  user(v) { userSheet(S.users.find(u => u.name === v)); }, userNew() { userSheet(); },
  uSt(v) { const n = sheet.user.name, go = () => act('userStatus', { name: n, to: v }, 'עודכן'); if (v === 'active') { closeSheet(); go(); } else confirmSheet(n, v === 'off' ? `${n} ינותק מיד מכל המכשירים ולא יוכל להיכנס.` : `${n} ינותק ויצטרך להירשם מחדש עם מייל וסיסמה.`, 'אישור', go); },
  log() { run(async () => { const d = await api('logList'); openSheet('יומן פעולות', d.items.map(x => `<div class="row"><div><b>${esc(x.who)} · ${esc(x.what)}</b><small>${esc(x.detail)}</small></div><small>${new Date(x.ts).toLocaleString('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })}</small></div>`).join('') || '<div class="empty">היומן ריק</div>'); }); }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) A[b.dataset.a](b.dataset.v, b.dataset, b); });
document.addEventListener('input', e => { if (e.target.id === 'q') { q = e.target.value; render(); } if (e.target.id === 'cq') { cq = e.target.value; render(); } if (e.target.id === 'tq') { tq = e.target.value; clearTimeout(tqT); tqT = setTimeout(() => loadTab(), 450); } });
let tqT;
document.addEventListener('change', e => {
  const x = e.target, d = x.dataset;
  if (d.c === 'vib') { S.me.vib = x.checked; if (x.checked) navigator.vibrate?.(200); api('prefs', { vib: x.checked }).catch(e => toast(e.message)); }
  if (d.c === 'due') setDue(x.value);
  if (d.c === 'kind') { S.me.mute = S.me.mute.filter(k => k !== d.v).concat(x.checked ? [] : d.v); api('prefs', { mute: S.me.mute }).catch(e => toast(e.message)); }
  if (d.up && x.files[0]) {
    const f = x.files[0], id = sheet?.task;
    run(async () => { const p = await shrink(f); if (d.up === 'rep') { if (shots.length >= 6) throw new Error('אפשר לצרף עד 6 תמונות'); shots.push(p); $('#shots').insertAdjacentHTML('beforeend', `<img src="${p}" alt="">`); } else if (d.up === 'cust') { await api('photoAdd', { customer: groups()[cust].name, photo: p }); await loadCust(); } else if (d.up === 'chat') { await api('chatSend', { room, photo: p }); await loadChat(); } else { await api('photoAdd', { id, photo: p }); await refresh(true); taskSheet(id); } }, d.up === 'chat' ? '' : 'התמונה נוספה');
    x.value = '';
  }
});
document.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, d = Object.fromEntries(new FormData(f));
  if (f.id === 'auth') return submitAuth(f);
  if (f.id === 'say') { const v = $('#msg').value.trim(); if (v && await run(() => api('chatSend', { room, text: v }))) { $('#msg').value = ''; await loadChat(); $('#msg')?.focus(); } return; }
  if (f.id === 'edit') { const t = sheet.edit; if (!t) d.owners = [...f.querySelectorAll('.chip.on')].map(c => c.dataset.v); if (await act('taskSave', { ...d, id: t?.id, v: t?.v }, 'נשמר בקובץ')) closeSheet(); }
  if (f.id === 'user') { const u = sheet.user; if (await act('userSave', { ...d, name: u?.name || d.name, isNew: !u }, 'נשמר')) closeSheet(); }
  if (f.id === 'recurf') { const [e2, n] = d.when.split('-'); if (await run(async () => { await api('recurSave', { customer: d.customer, task: d.task, every: e2, day: n || 0, owners: [...f.querySelectorAll('.chip.on')].map(c => c.dataset.v) }); await recurSheet(); }, 'נשמר')) return; }
  if (f.id === 'repf') {
    const v = $('#sign'), name = sheet.rep, b = $('.btn:last-child', f); b.disabled = true; let r;
    const ok = await run(async () => { r = await api('reportSave', { ...d, customer: name, tasks: new FormData(f).getAll('t'), close: !!d.close, photos: shots, sign: v.dataset.used ? v.toDataURL('image/png') : '' }); await refresh(true); });
    b.disabled = false; if (!ok) return; await loadCust(); await A.repOpen(r.id); toast(r.sent ? 'הדוח נשמר ונשלח למייל' : r.mailFailed ? 'הדוח נשמר, אבל המייל לא נשלח' : 'הדוח נשמר');
  }
  if (f.id === 'cellf') { if (await run(() => api('cellSet', { tab, ...sheet.cell, value: d.value }), 'נשמר בקובץ')) { closeSheet(); loadTab(); } }
  if (f.id === 'custf') {
    const n = sheet.cust || d.customer.trim(), w = new FormData(f), cs = w.getAll('cn').map((x, i) => ({ name: x, role: w.getAll('crl')[i], phone: w.getAll('cp')[i], email: w.getAll('ce')[i] }));
    if (!sheet.cust && groups()[key(n)]) return toast('הלקוח כבר קיים ברשימה');
    if (await run(() => api('custSave', { customer: n, ts: sheet.ts, file: { ...d, contacts: cs, aliases: d.aliases.split(',') } }), 'התיק נשמר')) { closeSheet(); if (!groups()[key(n)]) (dir ||= []).push(n); A.cust(key(n)); }
  }
  if (f.id === 'pw') { if (await run(async () => { const r = await api('setPassword', d); token = r.token; store.set('token', token); }, 'הסיסמה הוחלפה')) closeSheet(); }
});

/* ---------- התחלה ---------- */
if (!window.LOCAL_API && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
  navigator.serviceWorker.addEventListener('message', e => { if (e.data.push) onPush(e.data.push); if (e.data.go != null && S) goTo(e.data.go); });
}
addEventListener('beforeinstallprompt', e => { e.preventDefault(); instEv = e; if (S && view === 'set') render(); });
const go0 = new URLSearchParams(location.search).get('go');
if (go0) history.replaceState(null, '', location.pathname);
if (token) S = store.get('state');
render();
if (token) refresh().then(() => { if (S) { if (go0) goTo(go0); subscribe().catch(() => {}); } });
setInterval(() => { if (token && S && !document.hidden && !busy) refresh(true); }, 60000);
setInterval(() => { if (room && !document.hidden) loadChat(); }, 12000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && token && S) refresh(true); });
})();
