'use strict';
/* توصيلة — واجهة الشريحة الأولى (تاجر / مندوب / دعم) */

const AR = '٠١٢٣٤٥٦٧٨٩';
// قرار ٣٧/١٧١: الصلاحيات المالية للمدير بس — الواجهة بتتبع نفس قاعدة السيرفر
const isManager = () => !!(S && S.me && (S.me.role === 'manager' || S.me.admin_role === 'manager'));
const ar = (v) => (v === null || v === undefined || v === '' ? '—' : String(v).replace(/[0-9]/g, (d) => AR[+d]));
// أرقام عربي-هندي مع فاصلة عشرية عربية (٣٫٥ بدل 3.5)
const arNum = (v) => ar(String(v)).replace('.', '٫');
// أي تاريخ بيتعرض للمستخدم بيتنسق عربي-هندي (يوم + شهر)
const arDate = (v) => {
  if (!v) return '—';
  const d = new Date(v);
  if (isNaN(d.getTime())) return String(v);
  return ar(d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' }));
};
// تحويل اللي المستخدم بيكتبه (عربي-هندي أو عربي) لرقم لاتيني
const toLatin = (v) =>
  String(v == null ? '' : v)
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[٬,]/g, '')
    .replace('٫', '.')
    .trim();
const numOf = (sel, root) => {
  const el = (root || document).querySelector(sel);
  return Number(toLatin(el ? el.value : '0')) || 0;
};
// قرار الفاصل: الأرقام العربية بتتجمع بالفاصل العربي ٬ (U+066C) مش الفاصلة اللاتينية،
// لأن «١,٥» بتتقري واحد ونص. الفاصل بيتطبق هنا مرة واحدة فكل خانة فلوس بتورثه.
const arGroup = (v) => ar(Number(v || 0).toLocaleString('en-US')).replace(/,/g, '٬').replace(/\./g, '٫');
const money = (v) => arGroup(v) + ' ج';
// بند ١٦٦: معرّف الجهاز الثابت — الحساب المندوب بيتربط بأول جهاز يدخل منه
function twDeviceId() {
  try {
    let v = localStorage.getItem('tw_device_id');
    if (!v) {
      v = 'dev-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
      localStorage.setItem('tw_device_id', v);
    }
    return v;
  } catch (e) {
    return 'dev-nostore';
  }
}
const timeOf = (iso) => (iso ? new Date(iso).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }) : '');
const escText = (v) => String(v == null ? '' : v).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

const ICON = {
  box: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="m12 2 9 5-9 5-9-5 9-5Z"/><path d="M3 7v10l9 5 9-5V7M12 12v10"/></svg>',
  truck: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7z"/><circle cx="7" cy="18" r="1.6"/><circle cx="17" cy="18" r="1.6"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m4 12 5 5L20 6"/></svg>',
  star: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="m12 2 2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.3 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8L12 2Z"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m3 10 9-7 9 7v10H3z"/></svg>',
  list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
  life: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/></svg>',
  camera: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 8h3l2-2h6l2 2h3v11H4z"/><circle cx="12" cy="13" r="3.2"/></svg>',
  tag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.6 13.4 12 22l-9-9V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z"/><circle cx="7.5" cy="7.5" r="1.2"/></svg>',
  bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M18 8a6 6 0 1 0-12 0c0 6-2 7-2 7h16s-2-1-2-7"/><path d="M10.3 20a2 2 0 0 0 3.4 0"/></svg>',
  empty: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/></svg>',
  wallet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H18v3"/><path d="M3 7.5V18a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-8H5.5A2.5 2.5 0 0 1 3 7.5Z"/><circle cx="16.5" cy="14.5" r="1.2" fill="currentColor" stroke="none"/></svg>',
  user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="8.5" r="3.6"/><path d="M4.5 20c1.2-3.6 4-5.4 7.5-5.4s6.3 1.8 7.5 5.4"/></svg>',
};

window.ICON_SET = ICON;

const STATUS = {
  pending_review: { label: 'قيد مراجعة الأدمن', cls: 'blue' },
  review_rejected: { label: 'محتاج تعديل', cls: 'red' },
  published: { label: 'منشور', cls: 'gray' },
  offers: { label: 'له عروض', cls: 'blue' },
  assigned: { label: 'معيّن', cls: '' },
  on_way: { label: 'في الطريق', cls: 'blue' },
  pending_support: { label: 'بانتظار الدعم', cls: 'red' },
  returning: { label: 'إرجاع معلّق', cls: 'red' },
  returned: { label: 'مرتجع', cls: 'gray' },
  disputed: { label: 'قيد نزاع', cls: 'red' },
  completed: { label: 'مكتمل', cls: 'green' },
  cancelled: { label: 'ملغية', cls: 'red' },
  expired: { label: 'اتقفل — أسبوع من غير قبول', cls: 'gray' },
};

const S = {
  data: null,
  role: null,
  merchant: { view: 'list', draft: null, orderId: null, listTab: 'active', editCustomer: false },
  courier: { view: 'available', orderId: null, code: '', tab: 'available', pos: null },
  support: {},
  notif: { items: [], unread: 0, bell: 0 },
  chat: { items: [], locked: false },
  settings: { lang: 'ar', notify_offers: 1, notify_negotiation: 1, notify_settlements: 1, notify_news: 1 },
};

// ---------------------------------------------------------------- helpers
async function api(path, body, method) {
  const res = await fetch(path, {
    method: method || (body === undefined ? 'GET' : 'POST'),
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'حصل خطأ');
  return data;
}

let toastTimer;
// التوست بيقعد جوه فريم الموبايل بتاع الدور الحالي، في شريط التنقل السفلي —
// عشان مايغطّيش أي صف بيانات في الكارت (كان بيغطي صف الضمان)
function toastHost() {
  const map = { merchant: 'merchantScreen', courier: 'courierScreen', support: 'supportScreen', manager: 'supportScreen' };
  const role = typeof S !== 'undefined' && S && S.role;
  const pick = (id) => {
    const el2 = id ? document.getElementById(id) : null;
    return el2 && el2.children.length && el2.offsetParent !== null ? el2.closest('.phone') : null;
  };
  return (
    pick(map[role]) ||
    pick('merchantScreen') ||
    pick('courierScreen') ||
    pick('supportScreen') ||
    document.body
  );
}
function toast(msg, isErr) {
  const t = document.getElementById('toast');
  const host = toastHost();
  if (t.parentElement !== host) host.appendChild(t);
  const floating = host === document.body;
  t.textContent = msg;
  t.className = 'toast show' + (isErr ? ' err' : '') + (floating ? ' floating' : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.className = 'toast' + (floating ? ' floating' : '')), 2600);
}

// بند ٢٥١/٢٥٣/٦٦: موقع المندوب بيتبعت مع كل تحديث عشان مسافة «منك للاستلام» والترتيب يبقوا حقيقيين
// بند ٢٥٣/٣٠١: تثبيت القيم على كروت المندوب بعد أي رندر — مسافة «منك للاستلام» وسطر «اتلغى بواسطة»
function fixCourierCards() {
  try {
    var all = [].concat((S.data && S.data.available) || [], (S.data && S.data.courierOrders) || []);
    var byId = {};
    all.forEach(function (o) { byId[String(o.id)] = o; });
    // بنلاقي بانة المندوب «الطلبات المتاحة» ونظبط كروتها بالترتيب اللي اترسمت بيه
    var panes = document.querySelectorAll('#stage .pane');
    var pane = null;
    for (var i = 0; i < panes.length; i++) {
      if (/الطلبات المتاحة|الأوردرات المتاحة/.test(panes[i].textContent || '')) pane = panes[i];
    }
    if (!pane) return;
    var avail = (S.data && S.data.available) || [];
    var cards = [];
    pane.querySelectorAll('.order-card').forEach(function (c, idx) {
      var btn = c.querySelector('[data-open-c]');
      var id = c.getAttribute('data-open-c') || (btn && btn.getAttribute('data-open-c'));
      // مطابقة بالوصف اللي على الكارت (نفس اللي B['02'] بيرسمه) — الترتيب على الشاشة مش نفس ترتيب الـAPI
      var desc = (c.querySelector('.order-number') ? c.querySelector('.order-number').textContent : '').trim();
      var o = id ? byId[String(id)] : avail.filter(function (x) {
        var d = String(x.notes || '').trim() || (String(x.shipment_type || 'شحنة') + ' · ' + String(x.size || 'وسط'));
        return d === desc;
      })[0] || avail[idx];
      if (o) cards.push([o, c]);
    });
    cards.forEach(function (pair) {
      var card = pair[1];
      var o = pair[0];
      var fromYou = o.courier_distance_km != null ? o.courier_distance_km : o.distance_from_you_km;
      if (fromYou == null) {
        // بند ٢٥٣: من غير موقع مفيش «مسافة منك» — منسيبش مسافة المسار مكانها
        card.querySelectorAll('.meta-item').forEach(function (m) {
          if (!/كم/.test(m.textContent || '')) return;
          var n = m.querySelector('.num');
          if (n) n.textContent = '—';
          m.setAttribute('title', 'فعّل الموقع عشان تشوف المسافة منك لنقطة الاستلام');
        });
        return;
      }
      var meta = card.querySelectorAll('.meta-item .num');
      if (meta[0]) {
        meta[0].innerHTML = '<bdi><span dir="ltr">' + ar(fromYou) + '</span></bdi>';
        meta[0].setAttribute('title', 'المسافة منك لنقطة الاستلام');
      }
    });
  } catch (e) {
    /* التثبيت مش لازم يوقف الرندر */
  }
}

function trackCourierPos() {
  if (S.courier && S.courier.posAsked) return;
  if (typeof navigator === 'undefined' || !navigator.geolocation) return;
  if (S.courier) S.courier.posAsked = true;
  navigator.geolocation.getCurrentPosition(
    (p) => {
      S.courier.pos = { lat: p.coords.latitude, lng: p.coords.longitude };
      refresh();
    },
    () => {},
    { timeout: 8000, maximumAge: 60000 }
  );
}

async function refresh() {
  // بنبعت موقع المندوب لو معروف عشان تاب «متاحة» يترتب بالأقرب
  const pos = S.courier && S.courier.pos;
  const qs = pos && Number.isFinite(Number(pos.lat)) && Number.isFinite(Number(pos.lng))
    ? '?lat=' + encodeURIComponent(pos.lat) + '&lng=' + encodeURIComponent(pos.lng)
    : '';
  S.data = await api('/api/bootstrap' + qs);
  await loadNotifs();
  await loadSettings();
  await loadWallet();
  renderAll();
  fixCourierCards();
  if (S.role === 'courier' || (S.data && S.data.courier && S.data.courier.id)) trackCourierPos();
}

// إشعارات المتصفح (قرار ١١٣/١٥١): بتظهر والتطبيق مفتوح — push والتطبيق مقفول محتاج VAPID + APK
let lastNotifSeenId = null;
function browserNotifAllowed() {
  try {
    return typeof Notification !== 'undefined' && Notification.permission === 'granted' && localStorage.getItem('tz_browser_notif') === '1';
  } catch (e) {
    return false;
  }
}
function fireBrowserNotifs(items) {
  if (S.pushOn) return; // الـpush بيغطيها (والتطبيق مقفول كمان) — منعًا للتكرار
  if (!browserNotifAllowed()) return;
  for (const n of items) {
    try {
      new Notification(n.title || 'توصيلة', { body: n.body || '', dir: 'rtl', lang: 'ar', tag: 'tz-' + n.id });
    } catch (e) {
      /* بعض المتصفحات بتمنع الإنشاء المباشر */
    }
  }
}
// ---- إشعارات الويب (Web Push): service worker + اشتراك الجهاز على السيرفر
// قرار ١٥٥: الإشعار لازم يوصل والتطبيق مقفول — على الويب. جوه تطبيق الأندرويد محتاج FCM.
function urlB64ToUint8Array(base64) {
  const pad = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}
async function ensurePushSub() {
  if (!('serviceWorker' in navigator)) throw new Error('المتصفح ده مش بيدعم إشعارات الويب');
  const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  await navigator.serviceWorker.ready;
  const { key } = await api('/api/push/key');
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToUint8Array(key) });
  }
  await api('/api/push/subscribe', { subscription: sub.toJSON() });
  S.pushOn = true;
  return sub;
}
async function initPush() {
  if (!('serviceWorker' in navigator)) return;
  if (!S.pushListener) {
    S.pushListener = true;
    // إشعار وصل من السيرفر والتطبيق مفتوح → نحدّث القايمة والجرس على طول
    navigator.serviceWorker.addEventListener('message', (e) => {
      if (e.data && e.data.type === 'tawseela-push') {
        loadNotifs().then(() => renderAll()).catch(() => {});
      }
    });
  }
  try {
    const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    S.swReg = reg;
    if (
      localStorage.getItem('tz_browser_notif') === '1' &&
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted'
    ) {
      await ensurePushSub();
    }
  } catch (e) {
    /* المتصفح مش بيدعم أو المستخدم رافض — الشاشة بتقول الحالة */
  }
}

async function loadNotifs() {
  try {
    const r = await api('/api/notifications');
    const items = r.items || [];
    S.notif = { items, unread: r.unread || 0, bell: r.bell || 0 };
    // أول تحميل بيسجل آخر رقم من غير ما يزعج المستخدم بالإشعارات القديمة
    const maxId = items.reduce((m, n) => Math.max(m, n.id || 0), 0);
    if (lastNotifSeenId === null) lastNotifSeenId = maxId;
    else if (maxId > lastNotifSeenId) {
      const fresh = items.filter((n) => (n.id || 0) > lastNotifSeenId);
      lastNotifSeenId = maxId;
      fireBrowserNotifs(fresh);
    }
  } catch (e) {
    S.notif = { items: [], unread: 0, bell: 0 };
  }
}

async function loadSettings() {
  try {
    const r = await api('/api/settings');
    S.settings = r.settings;
  } catch (e) {}
}

async function loadWallet() {
  try {
    S.data.wallet = await api('/api/wallet');
  } catch (e) {}
}

async function openAccount(role) {
  await loadWallet();
  await loadSettings();
  if (role === 'merchant') await loadMerchantDoc();
  if (role === 'merchant') {
    S.merchant.view = 'account';
    renderMerchant();
  } else {
    S.courier.view = 'account';
    renderCourier();
  }
}

function bellBtn() {
  const n = (S.notif && S.notif.bell) || 0;
  const label = n > 99 ? '+99' : ar(n);
  return `<button class="bell" id="bell" title="الإشعارات">${ICON.bell}${n ? `<span class="bell-count">${label}</span>` : ''}</button>`;
}

function el(id) {
  return document.getElementById(id);
}

function statusChip(status, order) {
  // بند ٣٠٦: الأوردر اللي عدّى عليه ٣٠ دقيقة بانتظار الدعم بيظهر «معقّلة»
  if (order && order.stuck_at && status === 'pending_support') {
    return '<span class="chip red">معقّلة</span>';
  }
  const s = STATUS[status] || { label: status, cls: 'gray' };
  return `<span class="chip ${s.cls}">${s.label}</span>`;
}

function shipmentLabel(o) {
  return o.shipment_type === 'أخرى' && o.custom_type ? o.custom_type : o.shipment_type;
}

function isDeposit(ps) { return ps === 'deposit' || ps === 'partial'; }

function paymentLabel(o) {
  if (o.payment_status === 'paid') return 'مدفوع بالكامل مقدمًا';
  if (isDeposit(o.payment_status)) return `عربون مدفوع — باقي ${money(o.cod_amount)}`;
  return `الدفع عند الاستلام — ${money(o.cod_amount)}`;
}

// ---------------------------------------------------------------- merchant
function newDraft() {
  const addr = S.data.addresses.find((a) => a.is_default) || S.data.addresses[0];
  return {
    shipment_type: '',
    custom_type: '',
    size: '',
    weight_kg: '',
    declared_value: '',
    guarantee: false,
    payment_status: 'cod',
    cod_amount: '',
    handling_tags: [],
    handling_note: '',
    notes: '',
    photos: [],
    pickup: addr,
    customer: null,
    drop: { name: '', phone: '', address: '', building: '', landmark: '', note: '', lat: null, lng: null },
    quote: null,
    discount: null,
  };
}

let offerTicker = null;

function stopOfferTicker() {
  if (offerTicker) {
    clearInterval(offerTicker);
    offerTicker = null;
  }
}

function startOfferTicker() {
  stopOfferTicker();
  const hasPending = ((S.merchant && S.merchant.offers) || []).some((x) => x.status === 'pending');
  if (!hasPending) return;
  offerTicker = setInterval(() => {
    if (S.role === 'merchant' && S.merchant.view === 'detail') renderMerchant();
    else stopOfferTicker();
  }, 30000);
}

async function loadNegotiation() {
  const o = merchantCurrentOrder ? merchantCurrentOrder() : null;
  if (!o) return;
  try {
    const r = await api('/api/orders/' + o.id + '/messages');
    S.chat = { items: r.messages || [], locked: r.locked };
  } catch (e) { S.chat = { items: [], locked: false }; }
  // العروض لازم تتحمّل هنا كمان: الشاشة كانت بتفتح بـ«المندوب» و«—» لو اتفتحت
  // على طول من غير ما تعدّي على شاشة التفاصيل اللي بتعمل poll للعروض.
  await loadOffers(o.id, 'merchant');
  if (S.merchant.view === 'negotiation') {
    const root = el('merchantScreen');
    root.innerHTML = protoScreen('24', 'list');
    if (window.protoBind) protoBind(root);
    bindMerchant(root);
  }
}

async function loadCustomer() {
  const id = S.merchant.customerId;
  if (!id) return;
  try {
    S.merchant.customerData = await api('/api/customers/' + id);
    if (S.merchant.view === 'customer') {
      const root = el('merchantScreen');
      root.innerHTML = protoScreen('33', 'account');
      if (window.protoBind) protoBind(root);
      bindMerchant(root);
    }
  } catch (e) { toast(e.message, true); }
}

async function loadCourierThread() {
  const id = S.courier.orderId;
  if (!id) return;
  try {
    const r = await api('/api/orders/' + id + '/messages');
    S.chat = { items: r.messages || [], locked: r.locked };
  } catch (e) { S.chat = { items: [], locked: false }; }
  await loadOffers(id, 'courier');
  if (S.courier.view === 'negotiation') {
    const root = el('courierScreen');
    root.innerHTML = protoScreen('38', 'offers') || '';
    if (window.protoBind) protoBind(root);
    bindCourier(root);
  }
}

function renderMerchant() {
  const root = el('merchantScreen');
  const v = S.merchant.view;
  let html = '';
  if (v === 'list') html = merchantList();
  else if (v === 'home') html = proto01();
  else if (v === 'ship') html = merchantShip();
  else if (v === 'addr') html = merchantAddr();
  else if (v === 'review') html = merchantReview();
  else if (v === 'published') html = merchantPublished();
  else if (v === 'detail') html = merchantDetail();
  else if (v === 'wallet' && !(S.data && S.data.flags && S.data.flags.wallet_enabled)) html = accountScreen('merchant');
  else if (v === 'wallet') html = merchantWallet();
  else if (v === 'account') html = proto09();
  if (v === 'account') { loadPayout().then(() => { const c = document.getElementById('payoutChips'); if (c) c.innerHTML = payoutChips(); });
    const po = document.getElementById('poSave');
    if (po) po.addEventListener('click', async () => {
      const method = (document.getElementById('poMethod') || {}).value;
      const account = ((document.getElementById('poAccount') || {}).value || '').trim();
      if (!account) return toast('اكتب رقم المحفظة أو الحساب', true);
      try {
        await api('/api/me/payout', { method, account }, 'POST');
        await loadPayout();
        const c2 = document.getElementById('payoutChips'); if (c2) c2.innerHTML = payoutChips();
        toast('طريقة الاستلام اتحفظت');
      } catch (e) { toast(e.message, true); }
    });
  }
  else if (v === 'verify') html = merchantVerify();
  else if (v === 'addresses') html = protoScreen('28', 'account');
  else if (v === 'customers') html = protoScreen('30', 'account');
  else if (v === 'pick') html = protoScreen('31', 'create');
  else if (v === 'codes') html = protoScreen('27', 'list');
  else if (v === 'negotiation') html = protoScreen('24', 'list');
  else if (v === 'addAddress') html = protoScreen('29', 'account');
  else if (v === 'addCustomer') html = protoScreen('32', 'account');
  else if (v === 'customer') html = protoScreen('33', 'account');
  else if (v === 'chat') html = chatScreen('merchant');
  else if (v === 'notifications') html = notificationsView('merchant');
  else if (v === 'faq') html = staticPage('merchant', 'faq');
  else if (v === 'terms') html = staticPage('merchant', 'terms');
  root.innerHTML = html;
  if (window.protoBind) protoBind(root);
  bindMerchant(root);
  if (v === 'customer') loadCustomer();
  if (v === 'negotiation') loadNegotiation();
  if (v === 'wallet') bindWallet(root);
  if (v === 'verify') bindVerify(root);
  if (v === 'addresses') bindAddressBook(root);
  if (v === 'detail') startOfferTicker();
  else stopOfferTicker();
  if (v === 'detail' && S.merchant.orderId) watchDetail('merchant', S.merchant.orderId);
  else stopDetailPoll();
}

// خريطة الرجوع: سهم الهيدر كان ميت في كل الشاشات (data-nav-back من غير أي هاندلر).
// الرجوع بيروح خطوة واحدة لورا في نفس المسار، والجذر مابيعرضش سهم أصلاً.
const TW_BACK = {
  merchant: { addr: 'create', review: 'addr', detail: 'list', offers: 'detail', codes: 'detail', addAddress: 'account', addCustomer: 'customers', customer: 'customers', customers: 'account', wallet: 'account' },
  courier: { detail: 'available', offer: 'detail', negotiation: 'detail', accepted: 'mine', trip: 'mine', pickup: 'trip', deliverAddr: 'trip', codes: 'detail', return: 'trip', wallet: 'available', account: 'available', notifications: 'available' },
  support: {},
};
function twBackTarget() {
  const role = (typeof S !== 'undefined' && S.role) || 'merchant';
  const view = role === 'merchant' ? S.merchant && S.merchant.view : role === 'courier' ? S.courier && S.courier.view : null;
  const map = TW_BACK[role] || {};
  return view && map[view] ? map[view] : null;
}
function twGoBack() {
  const role = (typeof S !== 'undefined' && S.role) || 'merchant';
  const target = twBackTarget();
  if (!target) return false;
  if (role === 'merchant') { S.merchant.view = target; renderMerchant(); return true; }
  if (role === 'courier') { S.courier.view = target; renderCourier(); return true; }
  return false;
}
document.addEventListener('click', (ev) => {
  const b = ev.target && ev.target.closest && ev.target.closest('.header-back, [data-nav-back], [data-back-m]');
  if (!b) return;
  ev.preventDefault();
  twGoBack();
});

// «العميل بيقول مجاش» على كارت المندوب كان زرار ميت (data-notdelivered من غير هاندلر).
// بيفتح شاشة التسليم من غير كود للمندوب عشان يكتب المشكلة، وما بيفتحش تفاصيل الأوردر.
document.addEventListener('click', (ev) => {
  const nd = ev.target && ev.target.closest && ev.target.closest('[data-notdelivered]');
  if (!nd) return;
  ev.preventDefault();
  ev.stopPropagation();
  S.courier.orderId = Number(nd.dataset.notdelivered);
  S.courier.view = 'deliver';
  renderCourier();
});

// جرس مركز الإشعارات في الهيدر (data-go) كان زرار ميت كمان
document.addEventListener('click', (ev) => {
  const g = ev.target && ev.target.closest && ev.target.closest('[data-go]');
  if (!g) return;
  ev.preventDefault();
  if (S.role === 'courier') { S.courier.view = 'notifications'; renderCourier(); }
  else { S.merchant.view = 'notifications'; renderMerchant(); }
});

function shell(inner, activeTab, sid) {
  sid = sid || S._sid || '22';
  return `<div class="tw-s${sid || '22'}" data-proto="${sid || '22'}"><div class="phone"><div class="screen">
    <div class="statusbar"><span class="time"><bdi><span dir="ltr">٩:٤١</span></bdi></span><span class="island"></span><div class="system-icons"><i class="signal"></i><i class="wifi"></i><i class="battery"></i></div></div>
    <div class="page-content">
      <header class="app-header">
        ${twBackTarget() ? '<div class="header-back" data-nav-back="1"><span class="back-arrow"></span></div>' : ''}
        <div class="brand"><span class="logo-mark"><span class="logo-lines"></span></span><span class="brand-name">توصيلة</span></div>
        <div class="language-switch"><span class="language-active">عربي</span><span class="language-inactive"><bdi><span dir="ltr">EN</span></bdi></span></div>
        <button class="bell-btn" type="button" id="bell" aria-label="مركز الإشعارات"><svg viewBox="0 0 24 24"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></svg>${S.notif && S.notif.bell ? `<span class="bell-count">${ar(S.notif.bell)}</span>` : ''}</button>
      </header>
      ${inner}
    </div>
    ${bottomNav(activeTab, (typeof S !== 'undefined' && S.role === 'courier') ? 'courier' : 'merchant')}
  </div></div></div>`;
}

function bottomNav(active, role) {
  const items =
    role === 'merchant'
      ? [
          ['list', 'طلباتي', ICON.list],
          ['create', 'إنشاء أوردر', ICON.box],
          ['account', 'حسابي', ICON.home],
        ]
      : [
          ['available', 'الرئيسية', ICON.home],
          ['mine', 'الطلبات', ICON.list],
          ['offers', 'عروضي', ICON.tag],
          ['wallet', 'الأرباح', ICON.wallet],
          ['account', 'حسابي', ICON.user],
        ];
  // حالة الاختيار زي ٠٢: النص كحلي والأيقونة ذهبية — بالـ inline عشان CSS البروتوتايب بيغلب الكلاس
  return `<nav class="bottom-nav">${items
    .map(([key, label, icon]) => {
      const on = active === key;
      const itemStyle = on ? ' style="color:#0B1B3A"' : '';
      const svg = on ? icon.replace('<svg ', '<svg style="color:#C28706" ') : icon;
      return `<button class="nav-item ${on ? 'on' : ''}" data-nav="${key}" data-role="${role}"${itemStyle}>${svg}<span>${label}</span></button>`;
    })
    .join('')}</nav>`;
}


function proto01() {
  const o = (S.data.merchantOrders || [])[0] || {};
  return `<div class="tw-s01"><div class="phone"><div class="screen">
<div class="screen">
<div class="statusbar">
<span class="time">٩:٤١</span><span class="island"></span>
<div class="system-icons">
<svg viewBox="0 0 18 14"><path d="M1 12V10M5 12V7M9 12V4M13 12V1" stroke="currentColor" stroke-width="2" stroke-linecap="round"></path></svg>
<svg viewBox="0 0 18 14"><path d="M1 4.5Q9 -2 17 4.5L9 13Z" fill="currentColor"></path></svg>
<svg viewBox="0 0 22 13"><rect x="1" y="1" width="17" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="1.4"></rect><rect x="3" y="3" width="12" height="7" rx="1" fill="currentColor"></rect><path d="M20 4V9" stroke="currentColor" stroke-width="2" stroke-linecap="round"></path></svg>
</div></div>
<header class="appbar">
<div class="brand-group">
<span class="menu-icon"><svg viewBox="0 0 24 24" class="icon"><path d="M4 6h16M4 12h16M4 18h16"></path></svg></span>
<div class="brand"><svg class="brand-mark" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="m12 2 9 5-9 5-9-5 9-5Z"></path><path d="M3 7v10l9 5 9-5V7M12 12v10"></path><path d="M9 5.5 18 10"></path></svg><span>توصيلة</span></div>
</div><span class="language">عربي</span>
</header>
<section class="welcome">
<div class="welcome-copy"><h1>${greetWord()}<br>${S.me && S.me.name ? S.me.name : "إلكترونيات القاهرة"}</h1><p>تابع طلباتك وحالة التوصيل بسهولة.</p></div>
<span class="role">تاجر</span>
</section>
<div class="body">
<div class="shortcuts">
<div class="shortcut">
<svg class="icon" viewBox="0 0 24 24"><path d="m12 2 9 5-9 5-9-5 9-5Z"></path><path d="M3 7v10l9 5 9-5V7M12 12v10"></path><path d="M12 5v4"></path></svg><span>إنشاء طلب</span>
</div>
<div class="shortcut">
<svg class="icon" viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6z"></path><path d="M15 3v5h4M9 12h7M9 15h7M9 18h4"></path></svg><span>الطلبات</span>
</div>
<div class="shortcut">
<svg class="icon" viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6z"></path><path d="M15 3v5h4"></path><path d="M9 17v-3M12 17v-6M15 17v-4"></path></svg><span>تقارير</span>
</div>
<div class="shortcut">
<svg class="icon" viewBox="0 0 24 24"><path d="M3 18v-4a3 3 0 0 1 3-3h1"></path><path d="M21 18v-4a3 3 0 0 0-3-3h-1"></path><path d="M7 11V8a5 5 0 0 1 10 0v3"></path><path d="M7 11v5H5v-4a2 2 0 0 1 2-2ZM17 11v5h2v-4a2 2 0 0 0-2-2Z"></path><path d="M17 19h-4"></path></svg><span>الدعم</span>
</div>
</div>
<section class="today-card">
<div class="today-copy"><span class="today-label">طلبات اليوم</span><strong class="today-number">${ar(nToday())}</strong><span class="today-trend">↑ ${ar(nToday())} النهارده</span></div>
<div class="today-icon"><svg class="icon" viewBox="0 0 24 24"><path d="M3 8 12 12.5 21 8M12 12.5V22M3 8v10l9 4 9-4V8M3 8l4-5 5 2.5L8 11M21 8l-4-5-5 2.5L16 11"></path></svg></div>
</section>
<div class="metrics-row">
<section class="metric-card">
<div class="metric-copy"><span class="metric-label">الطلبات النشطة</span><strong class="metric-value">${ar(countBy("active"))}</strong></div>
<div class="metric-icon"><svg class="icon" viewBox="0 0 24 24"><path d="M4 14v-2.2l1.5-1.3 1.6-4A2.3 2.3 0 0 1 9.2 5h5.6a2.3 2.3 0 0 1 2.1 1.5l1.6 4 1.5 1.3V17h-2.1a2.1 2.1 0 0 1-4.2 0h-3.4a2.1 2.1 0 0 1-4.2 0H4v-3Z" fill="currentColor" stroke="none"></path><path d="m7.6 10 1.1-3h6.6l1.1 3H7.6Z" fill="#FFFFFF" stroke="none"></path></svg></div>
</section>
<section class="metric-card">
<div class="metric-copy"><span class="metric-label">مبيعات اليوم</span><strong class="metric-value sales">${ar(totalSales())}</strong></div>
<div class="metric-icon"><svg class="icon" viewBox="0 0 24 24"><path d="M3 20h18"></path><path d="M5 16V9M10 16V5M15 16v-4M20 16V2"></path><path d="m4 6 5-3 5 4 6-5"></path></svg></div>
</section>
</div>
<section class="active-section">
<div class="section-head"><h2>الطلبات النشطة (${ar(countBy("active"))})</h2><span class="view-all">عرض الكل</span></div>
${activeCards()}
</section>
</div>
<nav class="bottom-nav" aria-label="التنقل الرئيسي">
<div class="nav-item selected"><svg viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="m3 11 9-8 9 8h-2v9h-5v-6h-4v6H5v-9H3Z"></path></svg><span>الرئيسية</span></div>
<div class="nav-item"><svg class="icon" viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6z"></path><path d="M15 3v5h4M9 12h7M9 16h7"></path></svg><span>طلباتي</span></div>
<div class="nav-item nav-create"><span class="plus">+</span><span>إنشاء</span></div>
<div class="nav-item"><svg class="icon" viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"></circle><path d="M4 21a8 8 0 0 1 16 0"></path></svg><span>حسابي</span></div>
</nav>
</div></div></div></div>`;
}

function greetWord() {
  const h = new Date().getHours();
  return h < 12 ? 'صباح الخير،' : h < 18 ? 'مساء الخير،' : 'مساء الخير،';
}
function nToday() {
  const list = (S.data && S.data.merchantOrders) || [];
  const d = new Date().toDateString();
  return list.filter((o) => o.created_at && new Date(o.created_at).toDateString() === d).length;
}
function initials() {
  const n = (S.me && S.me.name ? S.me.name : '').trim().split(/\s+/).slice(0, 2);
  return n.map((w) => w[0] || '').join('.') || '—';
}
function payoutLabel(m) {
  return m === 'vodafone' ? 'فودافون كاش' : m === 'instapay' ? 'إنستا باي' : m === 'bank' ? 'تحويل بنكي' : '';
}
function payoutChips() {
  const p = S.payout;
  if (!p || !p.method) return '<div class="settlement-chip"><span class="settlement-name">لسه مفيش طريقة استلام</span><span class="settlement-number">ضيف واحدة تحت</span></div>';
  const masked = String(p.account || '').slice(-4);
  return `<div class="settlement-chip"><span class="settlement-name">${payoutLabel(p.method)}</span><span class="settlement-number"><bdi><span dir="ltr">•••• ${ar(masked)}</span></bdi></span></div>
    <div class="settlement-chip"><span class="settlement-name">الرصيد المتاح</span><span class="settlement-number"><bdi><span dir="ltr">${ar(p.balance || 0)}</span></bdi> جنيه</span></div>`;
}
async function loadPayout() {
  try { S.payout = await api('/api/me/payout'); } catch (e) { S.payout = null; }
}
function mProfile() {
  const r = (S.data && (S.data.merchantRatings || S.data.ratings)) || null;
  return r || null;
}
function mRating(kind) {
  const p = mProfile();
  const cell = p && p[kind];
  return cell && cell.avg ? ar(String(cell.avg).replace('.', '٫')) : '—';
}
function mRatingCount(kind) {
  const p = mProfile();
  const cell = p && p[kind];
  return cell && cell.count ? ar(cell.count) + ' تقييم' : '٠ تقييم';
}
function totalSales() {
  const list = (S.data && S.data.merchantOrders) || [];
  return list.filter((o) => o.status === 'completed').reduce((a, o) => a + Number(o.agreed_price || o.suggested_price || 0), 0);
}
function activeCards() {
  const list = ((S.data && S.data.merchantOrders) || []).filter((o) => ['published', 'offers', 'assigned', 'on_way'].includes(o.status)).slice(0, 3);
  if (!list.length) return '<div class="orders-empty">مفيش طلبات نشطة دلوقتي.</div>';
  return list.map((o) => `<article class="order-card" data-open="${o.id}" style="cursor:pointer">
<div class="order-icon"><svg class="icon" viewBox="0 0 24 24"><path d="M3 8 12 12.5 21 8M12 12.5V22M3 8v10l9 4 9-4V8M3 8l4-5 5 2.5L8 11M21 8l-4-5-5 2.5L16 11"></path></svg></div>
<div class="order-info">
<div class="order-top"><span class="order-number">طلب رقم <bdi dir="ltr">#${o.number}</bdi></span><span class="order-status">${(STATUS[o.status] || {}).label || o.status}</span></div>
<div class="route">${o.pickup_address || ''} ← ${o.drop_address || ''}</div>
<div class="eta">الدفع عند الاستلام: ${ar(o.cod_amount || 0)} · الوصول خلال ${ar(o.duration_min || 0)} دقيقة</div>
</div>
<svg class="order-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"></path></svg>
</article>`).join('');
}
function countBy(kind) {
  const list = (S.data && S.data.merchantOrders) || [];
  if (kind === 'completed') return list.filter((o) => o.status === 'completed').length;
  if (kind === 'cancelled') return list.filter((o) => o.status === 'cancelled').length;
  return list.filter((o) => ['published', 'offers', 'assigned', 'on_way'].includes(o.status)).length;
}

function merchantList() {
  const orders = S.data.merchantOrders || [];
  const tab = S.merchant.listTab || 'active';
  const ACTIVE = ['pending_review', 'review_rejected', 'published', 'offers', 'assigned', 'on_way'];
  const inTab = (o) =>
    tab === 'active' ? ACTIVE.includes(o.status)
      : tab === 'done' ? o.status === 'completed'
      : tab === 'cancelled' ? o.status === 'cancelled'
      : o.status === 'returned';
  const nActive = orders.filter((o) => ACTIVE.includes(o.status)).length;
  const nDone = orders.filter((o) => o.status === 'completed').length;
  const nCancel = orders.filter((o) => o.status === 'cancelled').length;
  const nRet = orders.filter((o) => o.status === 'returned').length;
  const list = orders.filter(inTab);

  const chip = (o) => {
    if (o.status === 'offers') return `<span class="status offers">فيه عروض (<bdi><span dir="ltr">${ar(o.offers_count || 0)}</span></bdi>)</span>`;
    if (o.status === 'assigned') return '<span class="status assigned">متعيّن</span>';
    if (o.status === 'on_way') return '<span class="status transit">في الطريق</span>';
    if (o.status === 'completed') return '<span class="status done">خلصت</span>';
    if (o.status === 'cancelled') return '<span class="status cancelled">ملغية</span>';
    if (o.status === 'returned') return '<span class="status returned">مرتجع</span>';
    if (o.status === 'disputed') return '<span class="status dispute">قيد نزاع</span>';
    if (o.status === 'pending_review') return '<span class="status transit">قيد مراجعة الأدمن</span>';
    if (o.status === 'review_rejected') return '<span class="status dispute">محتاج تعديل</span>';
    if (o.status === 'published') return '<span class="status draft">منشور</span>';
    if (o.status === 'pending_support') return `<span class="status transit">${o.stuck_at ? 'معقّلة' : 'بانتظار الدعم'}</span>`;
    return `<span class="status">${(STATUS[o.status] || {}).label || o.status}</span>`;
  };

  const dateBit = (o) => {
    const d = o.created_at ? new Date(o.created_at) : null;
    if (!d || isNaN(d.getTime())) return '';
    // «٢٣ ديسمبر» كان بيتقسم على سطرين بسبب حدود الـ bdi — نص واحد وخلاص
    return `<div class="order-date" style="white-space:nowrap">${ar(d.getDate())} ${d.toLocaleDateString('ar-EG', { month: 'long' })}</div>`;
  };

  const card = (o) => `<article class="order-card" data-open="${o.id}" style="cursor:pointer">
    <div class="parcel-icon">
      <svg viewBox="0 0 36 38" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round">
        <path d="M3 11 18 3l15 8v19l-15 6L3 30z"></path>
        <path d="M3 11l15 9 15-9M18 20v16"></path>
        <path d="m11 7 15 8M18 3l15 8"></path>
      </svg>
    </div>
    <div class="order-main">
      <div class="order-id"><bdi><span dir="ltr">#${o.number}</span></bdi></div>
      <div class="merchant-line" style="display:flex;align-items:center;gap:6px;margin-top:2px;font-size:11px;color:#6b6b6b">
        <span>${o.merchant_name || o.pickup_name || 'التاجر'}</span>${o.merchant_verified ? '<span class="verified-badge" style="padding:1px 7px;border-radius:999px;background:#E8F5E9;color:#1B7F3B;font-size:10px;font-weight:700">موثّق</span>' : ''}
      </div>
      ${dateBit(o)}
      ${o.status === 'cancelled' ? `<div class="cancelled-by">اتلغى بواسطة ${cancelByLabel(o.cancelled_by)}</div>` : ''}
      <div class="meta-row">
        <svg viewBox="0 0 24 24" fill="#CB8E02" stroke="#CB8E02" stroke-width="1.5">
          <path d="M12 22s8-8.1 8-13A8 8 0 0 0 4 9c0 4.9 8 13 8 13z"></path>
          <circle cx="12" cy="9" r="2.7" fill="#FFF9F1" stroke="none"></circle>
        </svg>
        <span class="meta-text">${o.drop_address || '—'}</span>
      </div>
      <div class="meta-row">
        <svg viewBox="0 0 24 24" fill="none" stroke="#0B1B3A" stroke-width="1.8" stroke-linecap="round">
          <circle cx="12" cy="7" r="4"></circle>
          <path d="M4 21v-2a8 8 0 0 1 16 0v2z"></path>
        </svg>
        <span class="meta-text">${o.drop_name} · <bdi><span dir="ltr">${o.drop_phone || ''}</span></bdi></span>
      </div>
      ${o.status === 'on_way' ? '<button class="not-delivered" data-notdelivered="' + o.id + '">العميل بيقول مجاش</button>' : ''}
    </div>
    <div class="order-side">
      ${chip(o)}
      <div class="cod">
        <span class="cod-label">${o.payment_status === 'paid' ? 'مدفوع بالكامل' : isDeposit(o.payment_status) ? 'عربون مدفوع' : 'دفع عند الاستلام'}</span>
        <strong class="cod-amount"><bdi><span dir="ltr">${arGroup(o.cod_amount)}</span></bdi> جنيه</strong>
      </div>
    </div>
    </div>
  </article>`;

  const rows = list.length
    ? list.map(card).join('')
    : '<div class="orders-empty">مفيش أوردرات في التاب ده.</div>';

  return `<div class="tw-s22"><div class="phone"><div class="screen">
<div class="statusbar">
  <span class="time"><bdi><span dir="ltr">٩:٤١</span></bdi></span>
  <span class="island"></span>
  <div class="system-icons"><i class="signal"></i><i class="wifi"></i><i class="battery"></i></div>
</div>
<div class="page-content">
<header class="app-header">
  <div class="menu-icon" aria-label="القائمة"><span></span><span></span><span></span></div>
  <div class="brand">
    <svg class="truck-logo" viewBox="0 0 42 32" aria-hidden="true">
      <path d="M3 11h22v15H3z" fill="#CB8E02"></path>
      <path d="M25 16h8l6 7v3H25z" fill="#DCA51F"></path>
      <path d="M25 16h8l6 7H25z" fill="#E8B12D"></path>
      <path d="M5 8h20v4H5z" fill="#E8B12D"></path>
      <path d="M9 14h10v9H9z" fill="#FFF0C7" opacity=".8"></path>
      <path d="M25 19h7v5h-7z" fill="#FFF0C7" opacity=".8"></path>
      <circle cx="11" cy="27" r="3" fill="#0B1B3A"></circle>
      <circle cx="32" cy="27" r="3" fill="#0B1B3A"></circle>
      <path d="M2 5h13M0 10h9M2 15h5" stroke="#CB8E02" stroke-width="2" stroke-linecap="round"></path>
    </svg>
    <span class="brand-name">توصيلة</span>
  </div>
  <div class="language-switch">
    <span class="language-inactive"><bdi><span dir="ltr">EN</span></bdi></span>
    <span class="language-active">عربي</span>
  </div>
  <button class="bell-btn" type="button" id="bell" aria-label="مركز الإشعارات"><svg viewBox="0 0 24 24"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></svg>${S.notif && S.notif.bell ? `<span class="bell-count">${ar(S.notif.bell)}</span>` : ''}</button>
</header>
<div class="title-row">
  <h1 class="page-title">طلباتي</h1>
  <div class="create-order" data-create="1"><span class="plus">+</span>إنشاء أوردر</div>
</div>
<p class="subtitle">إدارة كل طلباتك وعروض المناديب وحالة التسليم</p>
${(() => {
  const pen = (S.data && S.data.penalty) || (S.me && S.me.penalty) || null;
  if (!pen || !(pen.penalty_type || pen.type)) return '';
  // بند ٣٠٩: تنبيه الحساب الموقوف عند التاجر — النوع والسبب ولو فيه مدة
  const kind = (pen.penalty_type || pen.type) === 'ban' ? 'محظور' : (pen.penalty_type || pen.type) === 'warn' ? 'عليه إنذار' : 'موقوف';
  const reason = (pen.penalty_reason || pen.reason || '').trim();
  let untilTxt = '';
  if (pen.penalty_until) {
    try { untilTxt = ' لحد ' + new Date(pen.penalty_until).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' }); } catch (e) {}
  }
  const line = (pen.penalty_type || pen.type) === 'warn'
    ? `حسابك ${kind}${reason ? ' — السبب: ' + reason : ''}`
    : `حسابك ${kind}${untilTxt}${reason ? ' — السبب: ' + reason : ''} — الأوردرات المنشورة لسه ظاهرة للمناديب`;
  return `<div class="account-hold">
  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="#8A5A00" stroke-width="2" stroke-linecap="round"><path d="M12 3 2.6 20h18.8z"/><path d="M12 9.5v4.5M12 17h.01"/></svg>
  <span>${line}</span>
</div>`;
})()}
<div class="tabs" style="display:flex;flex-wrap:nowrap;gap:6px">
  <div class="tab ${tab === 'active' ? 'active' : ''}" style="flex:1 1 0;font-size:12.5px;padding:9px 4px;white-space:nowrap" data-mtab="active">شغالة (<bdi><span dir="ltr">${ar(nActive)}</span></bdi>)</div>
  <div class="tab ${tab === 'done' ? 'active' : ''}" style="flex:1 1 0;font-size:12.5px;padding:9px 4px;white-space:nowrap" data-mtab="done">خلصت (<bdi><span dir="ltr">${ar(nDone)}</span></bdi>)</div>
  <div class="tab ${tab === 'cancelled' ? 'active' : ''}" style="flex:1 1 0;font-size:12.5px;padding:9px 4px;white-space:nowrap" data-mtab="cancelled">ملغية (<bdi><span dir="ltr">${ar(nCancel)}</span></bdi>)</div>
  <div class="tab ${tab === 'returned' ? 'active' : ''}" style="flex:1 1 0;font-size:12.5px;padding:9px 4px;white-space:nowrap" data-mtab="returned">مرتجع (<bdi><span dir="ltr">${ar(nRet)}</span></bdi>)</div>
</div>
<div class="search-row">
  <div class="search-box">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
      <circle cx="10.8" cy="10.8" r="7.2"></circle>
      <path d="m16.2 16.2 5 5"></path>
    </svg>
    <input class="search-field" id="mSearch" placeholder="ابحث برقم الأوردر أو المستلم أو الموبايل" value="${S.merchant.q || ''}" />
  </div>
  <div class="filter-button">
    <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
      <path d="M3 5h18M6 11h12M10 17h4"></path><path d="M12 17v3"></path>
    </svg>
  </div>
</div>
<div class="orders-list">${rows}</div>
</div>
</div></div></div>`;
}

function merchantShip() {
  const d = S.merchant.draft;
  S._sid = '16';
  if (window.PB_BODY && PB_BODY['16']) return protoScreen('16', 'create');
  const types = ['إلكترونيات', 'ملابس', 'طعام', 'مستندات', 'أخرى'];
  const sizes = ['صغير', 'وسط', 'كبير'];
  const handling = ['قابل للكسر', 'سائل', 'ساخن', 'ثقيل'];
  const payments = [
    ['paid', 'مدفوع بالكامل مقدمًا'],
    ['deposit', 'عربون مدفوع'],
    ['cod', 'الدفع عند الاستلام'],
  ];
  const ok = d.shipment_type && (d.shipment_type !== 'أخرى' || d.custom_type.trim()) && d.size && Number(d.weight_kg) > 0;
  const missing = [];
  if (!d.shipment_type) missing.push('نوع الشحنة');
  else if (d.shipment_type === 'أخرى' && !d.custom_type.trim()) missing.push('نوع الشحنة المخصص');
  if (!d.size) missing.push('الحجم');
  if (!(Number(d.weight_kg) > 0)) missing.push('الوزن');
  const missingHtml = missing.length
    ? `<button class="missing-hint" id="missingHint" data-first="${missing[0]}">ناقص: ${missing.join(' · ')} — اضغط للانتقال لأول حقل</button>`
    : '';

  return shell(
    `<div class="stepper"><div class="step active"><div class="step-circle"><bdi><span dir="ltr">١</span></bdi></div><div class="step-label">الشحنة</div></div><div class="connector "></div><div class="step"><div class="step-circle"><bdi><span dir="ltr">٢</span></bdi></div><div class="step-label">العناوين</div></div><div class="connector "></div><div class="step"><div class="step-circle"><bdi><span dir="ltr">٣</span></bdi></div><div class="step-label">المراجعة</div></div></div>
     <h1 class="page-title">إنشاء أوردر</h1>
     <p class="step-description">خطوة <bdi><span dir="ltr">١</span></bdi> من <bdi><span dir="ltr">٣</span></bdi> · بيانات الشحنة</p>

     <div class="card">
       <div class="card-head"><span class="card-title">نوع الشحنة <span class="req">*</span></span></div>
       <div class="chip-grid">${types
         .map((t) => `<button class="chip-btn ${d.shipment_type === t ? 'on' : ''}" data-type="${t}">${t}</button>`)
         .join('')}</div>
       ${d.shipment_type === 'أخرى' ? `<div class="field" style="margin-top:9px"><input id="customType" placeholder="اكتب نوع الشحنة" value="${d.custom_type}" /></div>` : ''}
     </div>

     <div class="card">
       <div class="row2">
         <div class="field">
           <label>الحجم <span class="req">*</span></label>
           <div class="chip-grid">${sizes
             .map((s) => `<button class="chip-btn ${d.size === s ? 'on' : ''}" data-size="${s}">${s}</button>`)
             .join('')}</div>
         </div>
         <div class="field">
           <label>الوزن (كجم) <span class="req">*</span></label>
           <input id="weight" type="text" inputmode="decimal" placeholder="٢٫٥" value="${d.weight_kg ? arNum(d.weight_kg) : ''}" />
         </div>
       </div>
     </div>

     <div class="card">
       <div class="field">
         <label>القيمة المعلنة (ج)</label>
         <input id="declared" type="text" inputmode="decimal" placeholder="١٬٥٠٠" value="${d.declared_value ? arNum(d.declared_value) : ''}" />
         <span class="hint">بتتسجل كمرجع للطرد — مش سقف مسؤولية.</span>
       </div>
     </div>

     <div class="card">
       <div class="card-head"><span class="card-title">حالة الدفع <span class="req">*</span></span></div>
       <div class="chip-grid">${payments
         .map(([k, t]) => `<button class="chip-btn ${d.payment_status === k ? 'on' : ''}" data-pay="${k}">${t}</button>`)
         .join('')}</div>
       ${d.payment_status !== 'paid'
         ? `<div class="field" style="margin-top:9px">
              <label>المبلغ المتبقي اللي بيحصّله المندوب (COD)</label>
              <input id="cod" type="text" inputmode="decimal" placeholder="٠" value="${d.cod_amount ? arNum(d.cod_amount) : ''}" />
            </div>`
         : `<div class="notice" style="margin-top:9px">مدفوع بالكامل — COD صفر، المندوب مبيحصّلش حاجة من العميل.</div>`}
     </div>

     <div class="card">
       <div class="card-head"><span class="card-title">ملاحظات المناولة</span><span class="card-label">اختياري</span></div>
       <div class="chip-grid">${handling
         .map(
           (t) =>
             `<button class="chip-btn ${d.handling_tags.includes(t) ? 'on' : ''}" data-handle="${t}">${t}</button>`
         )
         .join('')}</div>
       <div class="field" style="margin-top:9px">
         <textarea id="handleNote" placeholder="أي تعليمات للمندوب عن الطرد">${d.handling_note}</textarea>
       </div>
     </div>

     <div class="card">
       <div class="card-head"><span class="card-title">صور الطرد</span><span class="card-label">اختياري · حتى ٣ صور</span></div>
       <label class="photo-pick" for="photoInput">${ICON.camera}<span>${
         d.photos.length ? `اتضافت ${ar(d.photos.length)} صورة` : 'إضافة صورة'
       }</span></label>
       <input id="photoInput" type="file" accept="image/*" style="display:none" />
       ${d.photos.length ? `<div class="chip-grid" style="margin-top:8px">${d.photos
         .map((p, i) => `<img src="${p}" style="height:46px;border-radius:8px" data-photo="${i}" />`)
         .join('')}</div>` : ''}
     </div>

     ${missingHtml}
     <button class="btn" id="toAddr" ${ok ? '' : 'disabled'}>التالي: العناوين</button>
     <div style="height:6px"></div>`,
    'create'
  );
}

function merchantAddr() {
  const d = S.merchant.draft;
  S._sid = '17';
  if (window.PB_BODY && PB_BODY['17']) return protoScreen('17', 'create');
  const customers = S.data.customers.slice(0, 3);
  const ok = d.customer && d.drop.name && d.drop.phone && d.drop.address;
  const missing2 = [];
  if (!d.customer && !d.drop.name) missing2.push('اسم المستلم');
  if (!d.customer && !d.drop.phone) missing2.push('هاتف المستلم');
  if (!d.customer && !d.drop.address) missing2.push('عنوان التسليم');
  if (!d.customer && missing2.length === 0) missing2.push('اختيار المستلم');
  const missingHtml2 = !ok && missing2.length
    ? `<button class="missing-hint" id="missingHint2" data-first="${missing2[0]}">ناقص: ${missing2.join(' · ')} — اضغط للانتقال لأول حقل</button>`
    : '';

  return shell(
    `<div class="stepper"><div class="step completed"><div class="step-circle"><bdi><span dir="ltr">١</span></bdi></div><div class="step-label">الشحنة</div></div><div class="connector active"></div><div class="step active"><div class="step-circle"><bdi><span dir="ltr">٢</span></bdi></div><div class="step-label">العناوين</div></div><div class="connector "></div><div class="step"><div class="step-circle"><bdi><span dir="ltr">٣</span></bdi></div><div class="step-label">المراجعة</div></div></div>
     <h1 class="page-title">إنشاء أوردر</h1>
     <p class="step-description">خطوة <bdi><span dir="ltr">٢</span></bdi> من <bdi><span dir="ltr">٣</span></bdi> · العناوين</p>

     <div class="card">
       <div class="card-head"><span class="card-title">عنوان الاستلام</span><span class="card-label">من دفتر العناوين</span></div>
       <div class="chip-grid">${S.data.addresses
         .map(
           (a) =>
             `<button class="chip-btn ${d.pickup && d.pickup.id === a.id ? 'on' : ''}" data-pickup="${a.id}">${a.label}</button>`
         )
         .join('')}</div>
       <p class="page-sub" style="margin-top:8px">${d.pickup ? d.pickup.address_text : ''}</p>
     </div>

     <div class="card">
       <div class="card-head"><span class="card-title">المستلم <span class="req">*</span></span><button class="btn ghost small" data-goto="pick">عرض الكل</button></div>
       <div class="chip-grid">${customers
         .map(
           (c) =>
             `<button class="chip-btn ${d.customer && d.customer.id === c.id ? 'on' : ''}" data-customer="${c.id}">${c.name}</button>`
         )
         .join('')}</div>
       <div class="field" style="margin-top:9px">
         <input id="searchCust" placeholder="ابحث بالاسم أو رقم الهاتف…" />
       </div>
       <div id="searchResults"></div>
     </div>

     <div class="card">
       <div class="card-head"><span class="card-title">لصق رابط موقع</span><span class="card-label">من خرائط جوجل (قرار ٢٠)</span></div>
       <div class="field"><input id="mapsUrl" dir="ltr" placeholder="https://maps.google.com/..." /></div>
       <div class="row2" style="margin-top:6px">
         <button class="btn ghost small" id="pasteLink">استخرج العنوان من الرابط</button>
         <button class="btn ghost small" id="myLoc">موقعي الحالي</button>
       </div>
       <span class="hint">بيدوّر على الإحداثيات واسم المكان جوه الرابط ويحطهم في العنوان — مفيش خريطة تفاعلية (قرار ٧٩).</span>
     </div>

     ${
       d.customer
         ? S.merchant.editCustomer
           ? `<div class="card">
        <div class="card-head"><span class="card-title">تعديل بيانات ${d.customer.name}</span><span class="card-label">للأوردر ده بس</span></div>
        <div class="field"><label>الاسم</label><input id="editName" value="${d.drop.name}" /></div>
        <div class="field" style="margin-top:8px"><label>الهاتف</label><input id="editPhone" dir="ltr" value="${d.drop.phone}" /></div>
        <div class="field" style="margin-top:8px"><label>العنوان</label><input id="editAddr" value="${d.drop.address}" /></div>
        <div class="row2" style="margin-top:8px">
          <div class="field"><label>الدور / الشقة</label><input id="editBuilding" value="${d.drop.building}" /></div>
          <div class="field"><label>علامة مميزة</label><input id="editLandmark" value="${d.drop.landmark}" /></div>
        </div>
        <span class="hint">التعديل بيسري على الأوردر ده بس — العميل المحفوظ ومكانه ما بيتغيروش (قرار ١١٢).</span>
        <div class="row2" style="margin-top:8px">
          <button class="btn" id="saveEditCust">حفظ التعديل</button>
          <button class="btn ghost" id="cancelEditCust">إلغاء</button>
        </div>
      </div>`
           : `<div class="card">
        <div class="card-head"><span class="card-title">${d.drop.name || d.customer.name}</span><button class="btn ghost small" id="editCust">تعديل</button></div>
        <div class="kv"><span>الهاتف</span><b dir="ltr">${d.drop.phone || d.customer.phone}</b></div>
        <div class="kv"><span>العنوان</span><b>${d.drop.address || d.customer.address_text}</b></div>
        <div class="kv"><span>الدور / الشقة</span><b>${d.drop.building || d.customer.building || '—'}</b></div>
        <div class="kv"><span>علامة مميزة</span><b>${d.drop.landmark || d.customer.landmark || '—'}</b></div>
        ${d.customer.distance_km != null ? `<div class="kv"><span>المسافة من المحل</span><b>${ar(d.customer.distance_km)} كم</b></div>` : ''}
      </div>`
         : `<div class="card">
        <div class="card-head"><span class="card-title">إضافة عميل جديد</span></div>
        <div class="field"><label>الاسم <span class="req">*</span></label><input id="newName" placeholder="اسم المستلم" value="${d.drop.name}" /></div>
        <div class="field" style="margin-top:8px"><label>الهاتف <span class="req">*</span></label><input id="newPhone" dir="ltr" placeholder="01xxxxxxxxx" value="${d.drop.phone}" /></div>
        <div class="field" style="margin-top:8px"><label>العنوان <span class="req">*</span></label><input id="newAddr" placeholder="المنطقة، الشارع، رقم العمارة" value="${d.drop.address}" /></div>
        <div class="row2" style="margin-top:8px">
          <div class="field"><label>الدور / الشقة</label><input id="newBuilding" value="${d.drop.building}" /></div>
          <div class="field"><label>علامة مميزة</label><input id="newLandmark" value="${d.drop.landmark}" /></div>
        </div>
      </div>`
     }

     ${missingHtml2}
     <button class="btn" id="toReview" ${ok ? '' : 'disabled'}>التالي: مراجعة الأوردر</button>
     <div style="height:6px"></div>`,
    'create'
  );
}

function insuranceCost(declared) {
  const v = Number(declared || 0);
  if (!v) return 0;
  const pct = Math.ceil(v * 0.015 * 4) / 4;
  const fixed = Math.max(1, Math.ceil(v / 1000));
  return Math.round((pct + fixed) * 100) / 100;
}

function merchantReview() {
  const d = S.merchant.draft;
  S._sid = '19';
  if (window.PB_BODY && PB_BODY['19']) return protoScreen('19', 'create');
  const q = d.quote || { distance_km: 0, duration_min: 0, price: 0 };
  return shell(
    `<div class="stepper"><div class="step completed"><div class="step-circle"><bdi><span dir="ltr">١</span></bdi></div><div class="step-label">الشحنة</div></div><div class="connector active"></div><div class="step completed"><div class="step-circle"><bdi><span dir="ltr">٢</span></bdi></div><div class="step-label">العناوين</div></div><div class="connector active"></div><div class="step active"><div class="step-circle"><bdi><span dir="ltr">٣</span></bdi></div><div class="step-label">المراجعة</div></div></div>
     <h1 class="page-title">إنشاء أوردر</h1>
     <p class="step-description">خطوة <bdi><span dir="ltr">٣</span></bdi> من <bdi><span dir="ltr">٣</span></bdi> · المراجعة</p>

     <div class="card">
       <div class="card-head"><span class="card-title">المسار</span><span class="chip navy">${ar(q.distance_km)} كم</span></div>
       <div class="kv"><span>الاستلام من</span><b>${d.pickup.label}</b></div>
       <div class="kv"><span>التسليم لـ</span><b>${d.drop.name}</b></div>
       <div class="kv"><span>العنوان</span><b>${d.drop.address}</b></div>
       <div class="kv"><span>مدة الرحلة التقديرية</span><b>${ar(q.duration_min)} دقيقة</b></div>
       <div class="kv"><span>نوع الشحنة</span><b>${d.shipment_type === 'أخرى' ? d.custom_type : d.shipment_type} · ${d.size}</b></div>
       <div class="kv"><span>حالة الدفع</span><b>${d.payment_status === 'paid' ? 'مدفوع بالكامل مقدمًا' : (isDeposit(d.payment_status) ? 'عربون مدفوع' : 'الدفع عند الاستلام') + ' — ' + money(d.cod_amount || 0)}</b></div>
     </div>

     <div class="card">
       <div class="field">
         <label>السعر المقترح (ج)</label>
         <input id="price" type="text" inputmode="decimal" value="${arNum(q.price)}" />
         <span class="hint">السعر استرشادي من المسافة — تقدر تعدّله قبل النشر.</span>
       </div>
     </div>

     <div class="card">
       <div class="card-head"><span class="card-title">كود خصم</span>${d.discount ? '<span class="chip green">مطبّق</span>' : ''}</div>
       ${
         d.discount
           ? `<div class="kv"><span>الكود</span><b dir="ltr">${d.discount.code}</b></div>
              <div class="kv"><span>الأجرة قبل الخصم</span><b>${money(d.discount.fare_before)}</b></div>
              <div class="kv"><span>الخصم</span><b>− ${money(d.discount.discount)}</b></div>
              <div class="kv"><span>الأجرة بعد الخصم</span><b>${money(d.discount.final_fare)}</b></div>
              <button class="btn ghost small" style="margin-top:8px" id="discRemove">شيل الكود</button>`
           : `<div class="row2">
                <div class="field"><label>كود الخصم (اختياري)</label><input id="discCode" dir="ltr" placeholder="EID25" /></div>
                <div class="field" style="display:flex;align-items:flex-end"><button class="btn ghost" style="width:100%" id="discApply">تطبيق</button></div>
              </div>
              <span class="hint">الخصم بيتطبق على الأجرة وقت النشر، والكود بيتحسب مرة واحدة بس.</span>`
       }
     </div>

     <div class="card">
       <div class="card-head">
         <span class="card-title">ضمان الطرد</span>
         <button class="chip-btn ${d.guarantee ? 'on' : ''}" id="gToggle">${d.guarantee ? 'مفعّل' : 'تفعيل'}</button>
       </div>
       <div class="kv"><span>القيمة المعلنة</span><b>${d.declared_value ? money(d.declared_value) : 'مش محددة'}</b></div>
       <div class="kv"><span>تكلفة الضمان</span><b>${d.guarantee ? money(insuranceCost(d.declared_value)) : '—'}</b></div>
       <div class="kv"><span>لو الطرد رجع (مرتجع)</span><b>١٫٥ × الأجرة = ${money(Math.round(Number((d.discount ? d.discount.final_fare : d.price || q.price) || 0) * 1.5 * 100) / 100)}</b></div>
       <span class="hint">١٫٥٪ من القيمة المعلنة + ١ ج لكل ١٠٠٠ ج. بتتخصم من محفظتك وقت التفعيل، والمندوب بيحجز القيمة من رصيده لحد التسليم. وفي حالة المرتجع أجرة الإرجاع ١٫٥ ضعف الأجرة العادية.</span>
       ${d.declared_value ? '' : '<div class="notice" style="margin-top:8px">لازم تحدد القيمة المعلنة في خطوة الشحنة الأول عشان تقدر تفعّل الضمان.</div>'}
     </div>

     <div class="notice">بنشر الأوردر، أنت موافق تستلم الطرد لو التسليم فشل. ده شرط النشر.</div>

     <button class="btn" id="publish">نشر الأوردر</button>
     <button class="btn ghost" id="backToAddr">رجوع للعناوين</button>
     <div style="height:6px"></div>`,
    'create'
  );
}

function merchantPublished() {
  S._sid = '21';
  const o = (S.merchant.orderId && S.data.merchantOrders.find((x) => x.id === S.merchant.orderId)) || S.data.merchantOrders[0];
  const route = `${(o.pickup_address || '').split('،').pop() || o.pickup_address || ''} ← ${(o.drop_address || '').split('،').pop() || o.drop_address || ''}`;
  const payLabel = o.payment_status === 'paid' ? 'مدفوع بالكامل' : isDeposit(o.payment_status) ? 'عربون' : 'دفع عند الاستلام';
  return `<div class="tw-s21"><div class="phone"><div class="screen">
<div class="statusbar"><span class="time"><bdi><span dir="ltr">٩:٤١</span></bdi></span><span class="island"></span><div class="system-icons"><i class="signal"></i><i class="wifi"></i><i class="battery"></i></div></div>
<div class="page-content">
<header class="app-header">
  <div class="header-back" data-nav-back="1"><span class="back-arrow"></span></div>
  <div class="brand"><span class="logo-mark"><span class="logo-lines"></span></span><span class="brand-name">توصيلة</span></div>
  <div class="language-switch"><span class="language-active">عربي</span><span class="language-inactive"><bdi><span dir="ltr">EN</span></bdi></span></div>
  <button class="bell-btn" type="button" id="bell" aria-label="مركز الإشعارات"><svg viewBox="0 0 24 24"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></svg>${S.notif && S.notif.bell ? `<span class="bell-count">${ar(S.notif.bell)}</span>` : ''}</button>
</header>
<div class="success-hero">
  <span class="confetti c1"></span><span class="confetti c2"></span><span class="confetti c3"></span><span class="confetti c4"></span><span class="confetti c5"></span><span class="confetti c6"></span><span class="confetti c7"></span><span class="confetti c8"></span>
  <div class="success-circle"><span class="success-check"></span></div>
</div>
<div class="intro">
  <h1 class="page-title">${o.status === 'pending_review' ? 'الأوردر اتبعت للمراجعة' : 'تم نشر الأوردر'}</h1>
  <p class="subtitle">${o.status === 'pending_review' ? 'القيمة المعلنة أكبر من ١٠٠٠ ج، فالأوردر بيروح لمراجعة الأدمن قبل ما المناديب تشوفه' : 'أوردرك اتنشر واتفتح للعروض من المناديب'}</p>
</div>
<div class="content">
  <section class="info-card">
    <div class="info-cell"><div class="info-label"><span class="tag-icon"></span>رقم الأوردر</div><div class="info-value order-number"><bdi><span dir="ltr">#${o.number}</span></bdi></div></div>
    <div class="info-cell"><div class="info-label"><span class="clock-small"></span>الحالة</div><span class="status-pill">${o.status === 'pending_review' ? 'قيد مراجعة الأدمن' : 'منشور (مفتوح للعروض)'}</span></div>
  </section>
  <section>
    <div class="section-heading"><span class="bolt-icon"></span><h2>إيه اللي بعده؟</h2></div>
    <div class="next-rows">
      <div class="next-row"><span class="round-icon check"></span><span class="next-text">${o.status === 'pending_review' ? 'الأدمن بيراجع الأوردر الأول' : 'المناديب بيشوفوا الأوردر ويبعتوا عروض'}</span></div>
      <div class="next-row"><span class="round-icon clock"></span><span class="next-text">هيوصلك إشعار أول ما يجيلك عرض</span></div>
      <div class="next-row"><span class="round-icon clock"></span><span class="next-text">تقدر تقارن العروض وتختار المندوب اللي تحبه</span></div>
    </div>
  </section>
  <section>
    <div class="share-heading"><span class="share-icon"><i class="share-node n1"></i><i class="share-node n2"></i><i class="share-node n3"></i></span><h2>شارك ملخص الأوردر</h2></div>
    <p class="share-description">ابعت تفاصيل الأوردر لفريقك أو للعميل</p>
    <div class="share-card">
      <div class="parcel-box"><div class="parcel-shape"></div></div>
      <div class="share-copy">
        <div class="share-order-title">أوردر <bdi><span dir="ltr">${o.number}</span></bdi></div>
        <div class="share-meta">${shipmentLabel(o)} · ${payLabel} · <bdi><span dir="ltr">${ar(o.cod_amount || 0)}</span></bdi> جنيه</div>
        <div class="share-route">${route} · <bdi><span dir="ltr">${ar(o.distance_km)}</span></bdi> كم</div>
      </div>
      <button class="share-button" type="button" id="shareSummary"><span class="share-icon"><i class="share-node n1"></i><i class="share-node n2"></i><i class="share-node n3"></i></span>مشاركة</button>
    </div>
  </section>
  <div class="actions">
    <button class="action-button action-primary" type="button" id="newOrder"><span class="plus" dir="ltr">+</span> إنشاء أوردر تاني</button>
    <button class="action-button action-secondary" type="button" data-open="${o.id}">تفاصيل الأوردر</button>
  </div>
</div>
</div>
<nav class="bottom-nav">
  <div class="nav-item" data-nav="list"><span class="nav-icon icon-orders"></span><span>الطلبات</span></div>
  <div class="nav-item" data-nav="create"><span class="nav-icon icon-home"></span><span>إنشاء</span></div>
  <div class="nav-item active" data-nav="list"><span class="nav-icon icon-home"></span><span>الرئيسية</span></div>
  <div class="nav-item" data-nav="account"><span class="nav-icon icon-account"></span><span>حسابي</span></div>
</nav>
</div></div></div>`;
}

const STEP_ORDER = ['published', 'assigned', 'on_way', 'completed'];
const STEP_LABEL = { published: 'منشور', assigned: 'معيّن', on_way: 'في الطريق', completed: 'مكتمل' };

// الحالات الملغية/المرتجعة مكنتش بتظهر خالص في الشريط (indexOf = -1 يعني ولا مرحلة متعلمة)
const STEP_INDEX = {
  pending_review: 0, review_rejected: 0, published: 0, offers: 0,
  assigned: 1, returning: 1, pending_support: 1, disputed: 1,
  on_way: 2, completed: 3,
};
const STEP_STOPPED = { returned: 'مرتجع', cancelled: 'ملغية', expired: 'منتهي' };
const STEP_STOPPED_IDX = { returned: 2, cancelled: 1, expired: 0 };

function stepper(status) {
  const stopped = STEP_STOPPED[status] || null;
  const idx = stopped ? STEP_STOPPED_IDX[status] : (STEP_INDEX[status] != null ? STEP_INDEX[status] : 0);
  const dots = STEP_ORDER.map((s, i) => {
    const isCurrent = !stopped && i === idx;
    const on = i < idx || isCurrent || (!!stopped && i <= idx);
    return `<span class="step-dot${on ? ' on' : ''}${isCurrent ? ' now' : ''}"></span>`;
  }).join('');
  const labels = STEP_ORDER.map((s, i) =>
    `<span style="color:${i < idx || i === idx ? 'var(--gold-dark)' : 'var(--muted)'}">${STEP_LABEL[s]}</span>`).join('');
  return `<div class="steps">${dots}</div>
    <div style="display:flex;justify-content:space-between;font-size:9.5px;color:var(--muted);font-weight:800">
      ${labels}
    </div>
    ${stopped ? `<div class="stepper-stopped">${stopped}</div>` : ''}`;
}


function merchantAssigned25(o) {
  const rating = o.courier_rating ? ar(o.courier_rating) : '—';
  const trips = ar(o.courier_trips || 0);
  const eta = o.accepted_at ? timeOf(o.accepted_at) : '—';
  const steps = [
    ['اتنشر', 'published'],
    ['متعيّن', 'assigned'],
    ['تم الاستلام', 'picked'],
    ['في الطريق', 'on_way'],
    ['مكتمل', 'completed'],
  ];
  // المرحلة الحالية كانت مش متحددة خالص (كل الصفوف زي بعض) والحالة الملغية مكنتش بتظهر
  const stopped = ['cancelled', 'expired', 'returned'].indexOf(o.status) >= 0;
  const doneIdx = o.status === 'completed' ? 4
    : o.status === 'on_way' ? 3
    : o.picked_up_at ? 2
    : (o.status === 'assigned' || o.status === 'returning' || o.status === 'pending_support' || o.status === 'disputed') ? 1
    : 0;
  return `<div class="tw-s25"><div class="phone"><div class="screen">
  <div class="statusbar"><span class="time"><bdi><span dir="ltr">٩:٤١</span></bdi></span><span class="island"></span><div class="system-icons"><i class="signal"></i><i class="wifi"></i><i class="battery"></i></div></div>
  <div class="page-content">
    <header class="app-header">
      <div class="header-back" data-back-m="1"><span class="back-arrow"></span></div>
      <div class="brand"><span class="logo-mark"><span class="logo-lines"></span></span><span class="brand-name">توصيلة</span></div>
      <div class="language-switch"><span class="language-active">عربي</span><span class="language-inactive"><bdi><span dir="ltr">EN</span></bdi></span></div>
      <button class="bell-btn" type="button" id="bell"><svg viewBox="0 0 24 24"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></svg>${S.notif && S.notif.bell ? `<span class="bell-count">${ar(S.notif.bell)}</span>` : ''}</button>
    </header>
    <div class="title-row">
      <div class="title-group"><h1 class="page-title">الأوردر</h1><span class="order-number"><bdi><span dir="ltr">#${o.number}</span></bdi></span></div>
      <span class="status-pill">${(STATUS[o.status] || {}).label || o.status}</span>
    </div>
    <div class="card money-card">
      <div class="money-col"><div class="money-label">السعر المتفق عليه</div><div class="money-value"><bdi><span dir="ltr">${ar(o.agreed_price || o.suggested_price)}</span></bdi> جنيه</div></div>
      <div class="money-col"><div class="money-label">المبلغ المطلوب عند الاستلام (COD)</div><div class="money-value"><bdi><span dir="ltr">${ar(o.cod_amount || 0)}</span></bdi> جنيه</div></div>
    </div>
    <div class="card courier-card">
      <h2 class="section-heading">المندوب</h2>
      <div class="courier-profile">
        <div class="avatar">${(o.courier_name || '').split(' ').map((w) => w[0] || '').slice(0, 2).join('')}</div>
        <div>
          <div class="courier-name">${o.courier_name || '—'}</div>
          <div class="rating-line"><svg class="star" viewBox="0 0 24 24" fill="currentColor"><path d="m12 2 2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.3 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8L12 2Z"/></svg> <bdi><span dir="ltr">${rating}</span></bdi> <span>(${ar(o.courier_rating_count || 0)})</span></div>
        </div>
      </div>
      <div class="info-row"><span class="info-label">عدد الرحلات</span><span class="info-value"><bdi><span dir="ltr">${trips}</span></bdi> رحلة</span></div>
      <div class="info-row"><span class="info-label">المركبة</span><span class="info-value">${o.courier_vehicle || 'موتوسيكل'}${o.courier_plate ? ' · لوحة <bdi><span dir="ltr">' + o.courier_plate + '</span></bdi>' : ''}</span></div>
      <div class="info-row"><span class="info-label">وقت قبول الأوردر</span><span class="info-value"><bdi><span dir="ltr">${eta}</span></bdi></span></div>
      <div class="button-pair">
        <button class="outline-button" id="openChatM">شات</button>
        <button class="outline-button" data-call="courier">اتصال</button>
      </div>
    </div>
    <div class="card route-card">
      <h2 class="section-heading">الطريق</h2>
      <div class="route-row"><span class="route-label">الاستلام</span><span class="route-value">${o.pickup_address || '—'}</span></div>
      <div class="route-connector"></div>
      <div class="route-row"><span class="route-label">التسليم</span><span class="route-value">${o.drop_address || '—'}</span></div>
      <div class="map-art"><svg viewBox="0 0 340 91" preserveAspectRatio="none"><path d="M42 67 C74 62 85 22 124 27 S176 70 208 48 S263 24 302 30" fill="none" stroke="#CB8E02" stroke-width="3.5" stroke-linecap="round"></path><circle cx="42" cy="67" r="6" fill="#CB8E02" stroke="#FFF9F1" stroke-width="2"></circle><circle cx="302" cy="30" r="7" fill="#0B1B3A" stroke="#FFF9F1" stroke-width="2"></circle></svg></div>
      ${o.pickup_lat != null && o.drop_lat != null ? `<a class="map-button" target="_blank" rel="noopener" style="display:block;text-align:center;text-decoration:none" href="https://www.google.com/maps/dir/?api=1&origin=${o.pickup_lat},${o.pickup_lng}&destination=${o.drop_lat},${o.drop_lng}&travelmode=driving">افتح في خرائط جوجل</a>` : ''}
    </div>
    <div class="card timeline-card">
      <h2 class="section-heading">مراحل الأوردر</h2>
      <div class="timeline-list">
        ${steps.map(([label], i) => {
          const cls = stopped ? (i <= doneIdx ? 'done' : 'pending') : (i < doneIdx ? 'done' : i === doneIdx ? 'current' : 'pending');
          const tick = cls === 'done' ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"></path></svg>' : '';
          return `<div class="timeline-step ${cls}"><div class="marker-column"><span class="marker">${tick}</span></div><div class="step-copy"><div class="step-title">${label}</div></div></div>`;
        }).join('')}
        ${stopped ? `<div class="timeline-step cancel-step"><div class="marker-column"><span class="marker"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"></path></svg></span></div><div class="step-copy"><div class="step-title">${(STATUS[o.status] || {}).label || 'ملغي'}</div></div></div>` : ''}
      </div>
    </div>
    ${showPickupCode(o)}
    <div class="card" data-tw-cancel="1">
      <div class="card-head"><span class="card-title">إلغاء الأوردر</span><span class="chip gray">بعد القبول — عن طريق الدعم</span></div>
      <p class="page-sub" style="margin:0 0 8px">بعد ما مندوب قبل العرض مفيش إلغاء من عندك — كلّم الدعم، والإلغاء من الدعم بدون رسوم ولا تعويض على أي طرف.</p>
      <textarea id="supNote-${o.id}" maxlength="200" placeholder="اكتب المشكلة…" style="width:100%;min-height:52px;border:1px solid #e6dcc8;border-radius:10px;padding:8px;font-family:inherit"></textarea>
      <button class="btn ghost small" style="width:100%;margin-top:6px" data-sup="${o.id}">افتح تذكرة دعم</button>
    </div>
    ${supportCard(o)}
  </div>
  <nav class="bottom-nav">
    <div class="nav-item" data-nav="list"><span class="nav-icon icon-orders"></span><span>الطلبات</span></div>
    <div class="nav-item" data-nav="create"><span class="nav-icon icon-home"></span><span>إنشاء</span></div>
    <div class="nav-item" data-nav="account"><span class="nav-icon icon-account"></span><span>حسابي</span></div>
  </nav>
  </div></div></div>`;
}
function showPickupCode(o) {
  if (!o.pickup_code || !['assigned', 'on_way'].includes(o.status)) return '';
  return `<div class="card"><div class="section-heading">كود الاستلام — إديه للمندوب</div><div style="font-size:22px;font-weight:900;letter-spacing:4px;color:#0B1B3A" dir="ltr">${o.pickup_code}</div><button class="outline-button" style="margin-top:10px" data-open-codes="1">شاشة الكود والـQR</button></div>`;
}

function merchantReviewScreen(o) {
  const rejected = o.status === 'review_rejected';
  return `
    <div class="card">
      <div class="card-head"><b style="font-size:13px"><bdi dir="ltr">#${o.number}</bdi></b>${statusChip(o.status)}</div>
      <p class="page-sub">${
        rejected
          ? 'الأوردر رجع لك من المراجعة. عدّل اللي اتطلب و ابعته تاني — بيرجع لقائمة المراجعة حتى لو نزّلت القيمة.'
          : 'الأوردر مستني تأكيد الأدمن قبل ما المندوبين يشوفوه. القيمة المعلنة أكبر من ١٠٠٠ ج.'
      }</p>
      ${rejected && o.review_reason ? `<div class="kv"><span>سبب الرفض</span><b style="max-width:190px;text-align:left">${o.review_reason}</b></div>` : ''}
      <div class="kv"><span>القيمة المعلنة</span><b>${money(o.declared_value || 0)}</b></div>
      <div class="kv"><span>السعر المقترح</span><b>${money(o.suggested_price || 0)}</b></div>
      <div class="kv"><span>من</span><b>${shortAddr(o.pickup_address)}</b></div>
      <div class="kv"><span>إلى</span><b>${shortAddr(o.drop_address)}</b></div>
    </div>
    ${
      rejected
        ? `<div class="card">
      <div class="section-heading">تعديل و إعادة إرسال</div>
      <input class="input-control" id="rv-declared" type="number" inputmode="numeric" placeholder="القيمة المعلنة (جنيه)" value="${o.declared_value || ''}" />
      <input class="input-control" id="rv-note" placeholder="ملاحظة للمراجعة (اختياري)" style="margin-top:8px" />
      <button class="btn dark" style="width:100%;margin-top:10px" data-resubmit="${o.id}">ابعت للمراجعة تاني</button>
    </div>`
        : ''
    }`;
}

function merchantDetail() {
  const pre = (S.data.merchantOrders || []).find((x) => x.id === S.merchant.orderId);
  if (pre && ['pending_review', 'review_rejected'].includes(pre.status)) {
    S._sid = '25';
    return shell(merchantReviewScreen(pre), 'list');
  }
  if (pre && ['published', 'offers'].includes(pre.status)) {
    S._sid = '23';
    return protoScreen('23', 'list');
  }
  if (pre && ['on_way', 'completed'].includes(pre.status)) {
    S._sid = '26';
    return protoScreen('26', 'list');
  }
  S._sid = '25';
  if (pre && pre.status === 'assigned') return merchantAssigned25(pre);const o = S.data.merchantOrders.find((x) => x.id === S.merchant.orderId) || S.data.merchantOrders[0];
  if (!o) return shell('<div class="empty">مفيش أوردر</div>', 'list');
  const timeline = o.events
    .map(
      (e) => `<div class="tl-item ${e.type === 'completed' ? 'done' : ''}">
        <span class="tl-dot"></span>
        <div class="tl-text"><b>${e.text}</b><div class="tl-time">${timeOf(e.at)}</div></div>
      </div>`
    )
    .join('');

  const showCode = o.status === 'assigned' || o.status === 'on_way';

  return shell(
    `<div class="card-head" style="padding:0 2px">
       <div><h2 class="page-title" style="margin:0">${o.number}</h2>
       <p class="page-sub">${shipmentLabel(o)} · ${o.size || ''}</p></div>
       ${statusChip(o.status, o)}
     </div>

     <div class="card">
       ${stepper(o.status)}
       ${o.last_location ? `<div class="kv" style="margin-top:6px"><span>آخر موقع للمندوب</span><b>${timeOf(o.last_location.at)}</b></div>` : ''}
       <a class="btn ghost small" style="display:block;text-align:center;margin-top:8px;text-decoration:none" href="/track/${o.tracking_token}" target="_blank">صفحة تتبع المستلم</a>
       <button class="btn ghost small" id="shareSummary" style="margin-top:8px;width:100%">مشاركة ملخص الأوردر</button>
       ${o.picked_up_at && o.drop_phone ? `<a class="btn small" style="display:block;text-align:center;margin-top:6px;text-decoration:none" target="_blank" rel="noopener" href="https://wa.me/2${String(o.drop_phone).replace(/^0/, '')}?text=${encodeURIComponent('أوردرك ' + o.number + ' في الطريق — تابع: ' + location.origin + '/track/' + o.tracking_token)}">ابعت اللينك للمستلم على واتساب</a>` : ''}
     </div>

     <div class="card">
       <div class="card-head"><span class="card-title">المسار</span><span class="chip navy">${ar(o.distance_km)} كم</span></div>
       <div class="kv"><span>الاستلام</span><b>${o.pickup_address}</b></div>
       <div class="kv"><span>التسليم</span><b>${o.drop_name} — ${o.drop_address}</b></div>
       <div class="kv"><span>الهاتف</span><b dir="ltr">${o.drop_phone}</b></div>
       <div class="kv"><span>${o.agreed_price ? 'السعر المتفق عليه' : 'السعر المقترح'}</span><b>${money(o.agreed_price || o.suggested_price)}</b></div>
       <div class="kv"><span>الدفع</span><b>${paymentLabel(o)}</b></div>
       <div class="kv"><span>الضمان</span><b>${o.guaranteed ? 'مفعّل — تكلفة ' + money(o.insurance_cost) : 'مش مفعّل'}</b></div>
       ${o.discount_amount > 0 ? `<div class="kv"><span>${o.discount_code && o.discount_code !== 'تعديل يدوي' ? 'كود الخصم' : 'خصم'}</span><b dir="ltr">${o.discount_code && o.discount_code !== 'تعديل يدوي' ? o.discount_code + ' · ' : ''}− ${money(o.discount_amount)}</b></div>` : ''}
     </div>

     ${
       o.status === 'returning'
         ? `<div class="card">
       <div class="card-head"><span class="card-title">إرجاع معلّق</span><span class="chip red">بانتظار كود الإرجاع</span></div>
       <div class="code-box" style="margin-top:6px">
         <span style="font-weight:800;font-size:12px">كود الإرجاع</span>
         <span class="digits" style="font-size:20px;letter-spacing:3px">${o.return_code || '—'}</span>
       </div>
       ${qrBox('امسح الـQR بدل ما تكتب الكود', o.return_code)}
       <span class="hint">ادّي الكود للمندوب لما يرجّع الطرد — الأوردر بيتقفل «مرتجع» بعد إدخال الكود (قرار ٤٨/١١٠).</span>
       ${o.return_approved_at ? `<div class="chip green" style="margin-top:6px">وافقت على استلام المرتجع · ${timeOf(o.return_approved_at)}</div>` : `<button class="btn small" style="margin-top:8px" id="approveReturn">استلام المرتجع</button>`}
     </div>`
         : ''
     }

     ${amountsCard(o)}
     ${o.status === 'completed' ? ratingCard(o.rating_state, 'merchant') : ''}
     ${supportCard(o)}

     ${
       (S.merchant.offers || []).length
         ? `<div class="card">
              <div class="card-head"><span class="card-title">العروض</span><span class="chip">${ar((S.merchant.offers || []).filter((x) => x.status === 'pending').length)} عرض مفتوح</span></div>
              <div class="kv"><span>حالة العرض</span><b>${(() => {
                const p = (S.merchant.offers || []).filter((x) => x.status === 'pending');
                if (p.some((x) => x.side === 'courier')) return 'بانتظار ردك';
                if (p.length) return 'بانتظار رد المندوب على عرضك';
                return 'مفيش عروض مستنية ردك';
              })()}</b></div>
              ${(S.merchant.offers || [])
                .filter((x) => x.status === 'pending')
                .map(
                  (f) => `<div style="border-top:1px dashed #f0e9dd;padding-top:7px;margin-top:7px">
                    <div class="kv"><span>${f.side === 'courier' ? 'المندوب' : 'عرضك'}</span><b>${f.courier_name || '—'} · ${money2(f.price)}</b></div>
                    <div class="kv"><span>التقييم</span><b>${f.courier_rating ? starsGlyphs(f.courier_rating) + ' · ' + ar(f.courier_trips) + ' رحلة' : '—'}</b></div>
                    <div class="kv"><span>نسبة الإتمام</span><b>${ar(f.courier_completion || 0)}٪${f.courier_new ? ' · مندوب جديد' : ''}</b></div>
                    <div class="kv"><span>ينتهي</span><b>${minutesLeft(f.expires_at)}</b></div>
                    ${f.side === 'courier' ? offerActions(f) : '<div class="chip">بانتظار رد المندوب</div>'}
                  </div>`
                )
                .join('')}
              ${(() => {
                const done = (S.merchant.offers || []).filter((x) => x.status !== 'pending');
                if (!done.length) return '';
                return `<div style="border-top:1px dashed #f0e9dd;padding-top:7px;margin-top:9px">
                  <div class="card-label" style="margin-bottom:5px">عروض اتقفلت (${ar(done.length)})</div>
                  ${done
                    .map(
                      (f) => `<div class="kv"><span>${f.side === 'courier' ? f.courier_name || 'مندوب' : 'عرضك'} · ${money2(f.price)}</span>
                        <b><span class="chip ${(OFFER_STATUS[f.status] || {}).cls || 'gray'}">${(OFFER_STATUS[f.status] || {}).label || f.status}</span></b></div>`
                    )
                    .join('')}
                </div>`;
              })()}
            </div>`
         : ''
     }

     ${
       o.status === 'published' && !(S.merchant.offers || []).some((x) => x.status === 'pending')
         ? `<div class="card">
              <div class="card-head"><span class="card-title">مفيش عروض لسه</span><span class="chip gray">نصيحة</span></div>
              <span class="hint">جرّب ترفع السعر المقترح ١٠–٢٠٪ عشان يجذب مناديب أسرع.</span>
              <div class="row2" style="margin-top:8px">
                <button class="btn small" data-raise="15">ارفع ١٥٪</button>
                <button class="btn ghost small" data-raise="20">ارفع ٢٠٪</button>
              </div>
            </div>`
         : ''
     }

     ${
       o.status === 'assigned' || o.status === 'on_way'
         ? `<div class="card">
              <div class="card-head"><span class="card-title">تم الاتفاق</span><span class="chip green">السعر ثابت</span></div>
              <button class="btn ghost small" id="openChatM" style="margin-bottom:8px">افتح الشات مع المندوب</button>
              <div class="kv"><span>السعر النهائي</span><b>${money(o.agreed_price || o.suggested_price)}</b></div>
              <div class="kv"><span>المندوب</span><b>${o.courier_name || '—'}</b></div>
              <div class="kv"><span>الاستلام المتوقع</span><b>${o.accepted_at ? timeOf(o.accepted_at) : '—'}</b></div>
              <span class="hint">أول قبول بيثبت السعر وبيقفل الطلب على باقي المناديب (قرار ٦٧).</span>
            </div>`
         : ''
     }

     ${
       o.courier_id
         ? `<div class="card">
              <div class="card-head"><span class="card-title">المندوب</span><span class="chip ${o.courier_verified ? 'green' : 'gray'}">${o.courier_verified ? 'موثّق' : 'توثيق قيد المراجعة'}</span></div>
              <div class="kv"><span>الاسم</span><b>${o.courier_name || '—'}</b></div>
              <div class="kv"><span>التقييم</span><b>${o.courier_rating ? `${starsGlyphs(o.courier_rating)}${o.courier_rating_count ? ` (${ar(o.courier_rating_count)} تقييم)` : ''}` : 'لسه مفيش تقييم'} · رحلات ${ar(o.courier_trips || 0)}</b></div>
              ${o.courier_phone ? `<div class="kv"><span>الموبايل</span><b dir="ltr">${o.courier_phone}</b></div>` : ''}
            </div>`
         : ''
     }

     ${
       showCode
         ? `<div class="code-box">
              <div><div style="font-size:10.5px;font-weight:800;color:#8a7434">كود الاستلام — إديه للمندوب</div>
              <div class="digits">${o.pickup_code}</div></div>
              ${ICON.box}
            </div>
            ${qrBox('المندوب يمسح الـQR عند الاستلام', o.pickup_code)}`
         : ''
     }

     ${
       o.problem_text
         ? `<div class="card">
              <div class="card-head"><span class="card-title">تسليم من غير كود</span>${o.status === 'completed' ? '<span class="chip green">اتأكد بمكالمة للعميل</span>' : '<span class="chip red">بانتظار الدعم</span>'}</div>
              <p class="page-sub" style="color:var(--navy);font-weight:700">«${o.problem_text}»</p>
              ${o.photo_path ? `<img src="${o.photo_path}" style="width:100%;border-radius:10px;margin-top:8px" />` : ''}
            </div>`
         : ''
     }

     <div class="card">
       <div class="card-head"><span class="card-title">سجل الأوردر</span></div>
       <div class="timeline">${timeline}</div>
     </div>

     ${
       ['published', 'offers'].includes(o.status)
         ? `<div class="card">
              <div class="card-head"><span class="card-title">إلغاء الأوردر</span><span class="chip gray">مجاني قبل القبول</span></div>
              <button class="btn ghost small" style="width:100%" id="mCancelOpen">إلغاء الأوردر</button>
              <div id="mCancelBox" hidden style="margin-top:8px">
                <textarea id="mCancelReason" maxlength="200" placeholder="اكتب سبب الإلغاء…" style="width:100%;min-height:52px;border:1px solid #e6dcc8;border-radius:10px;padding:8px;font-family:inherit"></textarea>
                <button class="btn small" style="width:100%;margin-top:6px" id="mCancelGo">تأكيد الإلغاء</button>
              </div>
              <div class="notice" style="margin-top:6px">قبل قبول أي عرض الإلغاء مجاني وبلا حدود (قرار ٩٥).</div>
            </div>`
         : ''
     }
     ${
       ['assigned', 'on_way', 'returning', 'pending_support', 'disputed'].includes(o.status)
         ? `<div class="card">
              <div class="card-head"><span class="card-title">إلغاء الأوردر</span><span class="chip gray">بعد القبول — عن طريق الدعم</span></div>
              <p class="page-sub" style="margin:0 0 8px">بعد ما مندوب قبل العرض مفيش إلغاء من عندك — كلّم الدعم، والإلغاء من الدعم بدون رسوم ولا تعويض على أي طرف.</p>
              <textarea id="supNote-${o.id}" maxlength="200" placeholder="اكتب المشكلة…" style="width:100%;min-height:52px;border:1px solid #e6dcc8;border-radius:10px;padding:8px;font-family:inherit"></textarea>
              <button class="btn ghost small" style="width:100%;margin-top:6px" data-sup="${o.id}">افتح تذكرة دعم</button>
            </div>`
         : ''
     }
     ${
       o.courier_id
         ? `<button class="btn ghost" id="mCallCourier">اتصال بالمندوب</button>`
         : ''
     }
     <button class="btn ghost" id="backList">رجوع لطلباتي</button>
     <div style="height:6px"></div>`,
    'list'
  );
}

// خريطة واحدة للتطبيق كله: Leaflet + OpenStreetMap، من غير مفتاح.
// عرض بس على المراجعة (editable:false)، وتثبيت دبوس على شاشات العنوانين (editable:true).
// مفيش خط مسار غير لما يكون فيه نقطتين حقيقيتين — الخط الوهمي بيعلّم التاجر ما يتأكدش.
function twRealMap(el, opts) {
  if (!el || !window.L) return null;
  opts = opts || {};
  // نفس العنصر بيتعاد رسمه (تغيير حالة الأوردر) فـ Leaflet بيرمي
  // «Map container is already initialized». بنشيل الخريطة القديمة الأول.
  if (el._leaflet_id) {
    try {
      if (el.__twMap && el.__twMap.remove) { el.__twMap.remove(); }
    } catch (e) { /* الخريطة القديمة راحت مع الـ innerHTML */ }
    delete el._leaflet_id;
    el.innerHTML = '';
  }
  var pt = function (p) {
    if (!p || p.lat == null || p.lng == null) return null;
    var la = Number(p.lat), ln = Number(p.lng);
    return Number.isFinite(la) && Number.isFinite(ln) && (la !== 0 || ln !== 0) ? [la, ln] : null;
  };
  var a = pt(opts.pickup), b2 = pt(opts.drop);
  var pinPt = opts.pin ? pt(opts.pin) : null;
  var marker = null;
  var place = function (lat, lng) {
    if (!marker) {
      marker = window.L.marker([lat, lng], { draggable: true, keyboard: false }).addTo(map);
      marker.on('dragend', function () { var pp = marker.getLatLng(); if (opts.onPick) opts.onPick(pp.lat, pp.lng); });
    } else marker.setLatLng([lat, lng]);
    if (opts.onPick) opts.onPick(lat, lng);
  };
  var map = window.L.map(el, {
    zoomControl: false,
    attributionControl: true,
    dragging: !!opts.editable,
    scrollWheelZoom: false,
    doubleClickZoom: !!opts.editable,
    touchZoom: !!opts.editable,
    boxZoom: false,
    keyboard: false,
  });
  el.__twMap = map;
  // سياسة OpenStreetMap بتحتاج نسبة واضحة على الخريطة نفسها
  window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
  }).addTo(map);
  if (opts.editable) map.on('click', function (e) { place(e.latlng.lat, e.latlng.lng); });
  if (opts.pin !== undefined) {
    // وضع التثبيت: دبوس واحد بيتسحب، ومفيش خط ولا مسافة
    if (pinPt) { place(pinPt[0], pinPt[1]); map.setView(pinPt, 15); }
    else map.setView([30.0444, 31.2357], 11);
    setTimeout(function () { map.invalidateSize(); }, 220);
    return map;
  }
  var dot = function (ll, color) {
    return window.L.circleMarker(ll, { radius: 6, color: '#fff', weight: 2, fillColor: color, fillOpacity: 1 }).addTo(map);
  };
  if (a && b2) {
    window.L.polyline([a, b2], { color: '#C28706', weight: 4, opacity: .9 }).addTo(map);
    dot(a, '#C28706'); dot(b2, '#0B1B3A');
    map.fitBounds([a, b2], { padding: [26, 26] });
  } else if (a || b2) {
    dot(a || b2, '#C28706');
    map.setView(a || b2, 14);
  } else {
    map.setView([30.0444, 31.2357], 10);
  }
  setTimeout(function () { map.invalidateSize(); }, 220);
  return map;
}

// بند ١٣١/٢٤٣: خريطة تفاعلية للتأكيد قبل الحفظ — بتتنادي بعد الرسم عشان تظهر في كل الحالات
function twAddressMap(root, prefix) {
  if (!root || !window.L) return;
  // الشاشة نفسها بتحط كارت خريطة من الـ binder (#paMapCard)، والنداء التاني كان بيضيف
  // كارت تاني تحت زرار الحفظ وبيطلع برة فريم الموبايل — فبنقف عند أول كارت خريطة موجود.
  if (root.querySelector('#' + prefix + 'MapCard')) return;
  if (document.querySelector('[id$="MapCard"]')) return;
  var holder = root.querySelector('.body') || root;
  var card = document.createElement('div');
  card.className = 'card';
  card.id = prefix + 'MapCard';
  card.innerHTML =
    '<div class="card-head"><span class="card-title">تأكيد الموقع على الخريطة</span><span class="chip gray" id="' + prefix + 'Badge" hidden>اسحب الدبوس عشان تظبط المكان</span></div>' +
    '<div id="' + prefix + 'Map" style="height:190px;border-radius:12px;overflow:hidden;position:relative">' +
    '<button type="button" id="' + prefix + 'Here" style="position:absolute;z-index:1000;top:10px;right:10px;height:32px;padding:0 9px;background:#fff;border:1px solid #e6dcc8;border-radius:10px;display:flex;align-items:center;gap:6px;color:#16233c;font-size:11px;font-weight:700;font-family:inherit;box-shadow:0 2px 6px #0001">' +
    '<svg style="width:15px;height:15px;color:#b98b2a"><use href="#crosshair"></use></svg>موقعي الحالي</button></div>' +
    '<input type="hidden" id="' + prefix + 'Lat" /><input type="hidden" id="' + prefix + 'Lng" />' +
    '<div class="hint" style="margin-top:6px" id="' + prefix + 'Coords">لسه مفيش موقع — اضغط على الخريطة أو الصق رابط الخرائط</div>';
  // الكارت كان بيتحط آخر الشاشة بعد شريط التابات فجزءه السفلي كان بيطلع برة فريم الموبايل
  // ويبان كأنه خريطة تانية — مكانه فوق زرار الحفظ جوه الفورم.
  // المستند عنده بلوك خريطة واحد تحت صف لصق الرابط (البروتوتايب بيرسمه ثابت) — بنحط
  // الخريطة التفاعلية في نفس المكان ونشيل البلوك الثابت، فمافيش خريطتين ولا خريطة ميتة.
  var protoMock = root.querySelector('.map-card');
  if (protoMock && protoMock.parentNode) {
    protoMock.parentNode.insertBefore(card, protoMock);
    protoMock.remove();
  } else {
    var anchor = root.querySelector('.save-button, .primary-button, [data-cust-save], [data-addr-save]');
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(card, anchor);
    else holder.appendChild(card);
  }
  var mapEl = document.getElementById(prefix + 'Map');
  var coordText = document.getElementById(prefix + 'Coords');
  var set = function (lat, lng) {
    var bd = document.getElementById(prefix + 'Badge'); if (bd) bd.hidden = false;
    var la = document.getElementById(prefix + 'Lat'), ln = document.getElementById(prefix + 'Lng');
    if (la) la.value = String(lat);
    if (ln) ln.value = String(lng);
    if (coordText) coordText.innerHTML = 'الموقع: <bdi dir="ltr">' + Number(lat).toFixed(5) + ', ' + Number(lng).toFixed(5) + '</bdi>';
  };
  var map = window.L.map(mapEl, { zoomControl: true }).setView([30.0444, 31.2357], 12);
  window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
  }).addTo(map);
  var marker = window.L.marker([30.0444, 31.2357], { draggable: true });
  var placed = false;
  var place = function (lat, lng) {
    if (!placed) { marker.addTo(map); placed = true; }
    marker.setLatLng([lat, lng]);
    set(lat, lng);
  };
  marker.on('dragend', function () { var p = marker.getLatLng(); set(p.lat, p.lng); });
  map.on('click', function (e) { place(e.latlng.lat, e.latlng.lng); });
  window['twMapSet_' + prefix] = function (lat, lng) { map.setView([lat, lng], 15); place(lat, lng); };
  var hereBtn = document.getElementById(prefix + 'Here');
  if (hereBtn) hereBtn.addEventListener('click', function () {
    if (!navigator.geolocation) { if (typeof toast === 'function') toast('المتصفح مش بيدعم تحديد موقعك — اضغط على الخريطة', true); return; }
    hereBtn.disabled = true;
    navigator.geolocation.getCurrentPosition(function (pos) {
      hereBtn.disabled = false;
      map.setView([pos.coords.latitude, pos.coords.longitude], 15);
      place(pos.coords.latitude, pos.coords.longitude);
      if (typeof toast === 'function') toast('الموقع اتظبط على مكانك الحالي');
    }, function () {
      hereBtn.disabled = false;
      if (typeof toast === 'function') toast('مش قادر أجيب موقعك — اضغط على الخريطة أو الصق الرابط', true);
    }, { timeout: 8000, enableHighAccuracy: true });
  });
  setTimeout(function () { map.invalidateSize(); }, 250);
}

// بند ١٣١/٢٤٣: خريطة تفاعلية على خطوة العناوين لتثبيت أي نقطة ناقصة.
// نفس كومبوننت الخريطة الواحد (twRealMap) — ومفيش إحداثي بديل لو النقطة مش متثبتة.
function twHasPoint(p) {
  return !!p && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng)) && !(Number(p.lat) === 0 && Number(p.lng) === 0);
}
function twPinCards(root, d) {
  if (!root || !d) return;
  var btn = root.querySelector('#toReview');
  if (!btn) return;
  var host = root.querySelector('#twPinHost');
  if (!host) {
    host = document.createElement('div');
    host.id = 'twPinHost';
    btn.parentNode.insertBefore(host, btn);
  }
  [['pickup', 'ثبّت موقع الاستلام على الخريطة'], ['drop', 'ثبّت موقع التسليم على الخريطة']].forEach(function (pair) {
    var kind = pair[0], title = pair[1];
    // خريطة التسليم بتظهر دايمًا — حتى لو العميل عنده نقطة — عشان التاجر يشوفها ويتأكد منها.
    // خريطة الاستلام بتظهر بس لما النقطة ناقصة.
    var need = kind === 'drop' ? true : !twHasPoint(d[kind]);
    var existing = host.querySelector('#twPinCard_' + kind);
    if (!need) { if (existing) existing.remove(); return; }
    if (existing) return;
    var card = document.createElement('div');
    card.className = 'card';
    card.id = 'twPinCard_' + kind;
    card.innerHTML = '<div class="card-head"><span class="card-title">' + title + '</span></div>' +
      '<div id="twPin_' + kind + '" style="height:170px;border-radius:12px;overflow:hidden;background:#F2EEDC"></div>' +
      '<div class="hint" id="twPinHint_' + kind + '" style="margin-top:6px">اضغط على الخريطة أو اسحب الدبوس عشان تحدد المكان بدقة</div>';
    host.appendChild(card);
    var el = card.querySelector('#twPin_' + kind);
    setTimeout(function () {
      if (typeof twRealMap !== 'function') return;
      twRealMap(el, {
        editable: true,
        pin: twHasPoint(d[kind]) ? { lat: d[kind].lat, lng: d[kind].lng } : null,
        onPick: function (lat, lng) {
          d[kind] = Object.assign({}, d[kind], { lat: lat, lng: lng });
          var h = document.getElementById('twPinHint_' + kind);
          if (h) h.innerHTML = 'الموقع: <bdi dir="ltr">' + Number(lat).toFixed(5) + ', ' + Number(lng).toFixed(5) + '</bdi> — اسحب الدبوس عشان تعدّل المكان';
          var both = twHasPoint(d.pickup) && twHasPoint(d.drop);
          btn.disabled = !(both && d.drop.name && d.drop.phone && d.drop.address);
          btn.style.opacity = btn.disabled ? '.55' : '';
          btn.style.pointerEvents = btn.disabled ? 'none' : '';
        },
      });
    }, 0);
  });
  // الزرار المقفول لازم يبان مقفول، مش يفضل ذهبي كأنه شغال
  var lockBtn = function () {
    var need = !(twHasPoint(d.pickup) && twHasPoint(d.drop));
    if (need) btn.disabled = true;
    btn.style.opacity = btn.disabled ? '.55' : '';
    btn.style.pointerEvents = btn.disabled ? 'none' : '';
  };
  lockBtn();
}

function bindMerchant(root) {
  bindShared(root, 'merchant');
  if (S.merchant && (S.merchant.view === 'addAddress' || S.merchant.view === 'addCustomer')) {
    twAddressMap(root, S.merchant.view === 'addAddress' ? 'pa' : 'pc');
  }
  root.querySelectorAll('[data-raise]').forEach((b) =>
    b.addEventListener('click', async () => {
      const o = merchantCurrentOrder();
      if (!o) return;
      try {
        await api('/api/orders/' + o.id + '/raise-price', { percent: Number(b.dataset.raise) });
        await refresh();
        toast('السعر اترفع والأوردر رجع للسوق');
        renderMerchant();
      } catch (e) {
        toast(e.message, true);
      }
    })
  );
  const oc = root.querySelector('#openChatM');
  if (oc) oc.addEventListener('click', () => openChat('merchant'));
  const mChatSend = root.querySelector('#chatSend');
  if (mChatSend)
    mChatSend.addEventListener('click', async () => {
      const inp = root.querySelector('#chatInput');
      const body = inp ? inp.value.trim() : '';
      const o = merchantCurrentOrder();
      if (!body || !o) return;
      try {
        const r = await api('/api/orders/' + o.id + '/messages', { body, kind: 'text' });
        S.chat = { items: r.messages || [], locked: S.chat.locked };
        renderMerchant();
        if (r.masked) toast('الرسالة اتبعتت والرقم اتحجب (قرار ٢٧)');
      } catch (e) {
        toast(e.message, true);
      }
    });
  const mChatVoice = root.querySelector('#chatVoice');
  if (mChatVoice)
    mChatVoice.addEventListener('click', () => toast('التسجيل الصوتي متاح من تطبيق المندوب', true));
  const mBackChat = root.querySelector('[data-back-chat]');
  if (mBackChat)
    mBackChat.addEventListener('click', () => {
      S.merchant.view = 'detail';
      renderMerchant();
    });
  const paGeo = root.querySelector('#paGeocode');
  if (paGeo)
    paGeo.addEventListener('click', async () => {
      const inp = root.querySelector('#paMapsUrl');
      const url = inp ? String(inp.value || '').trim() : '';
      if (!url) return toast('الصق رابط الخرائط الأول', true);
      try {
        const r = await api('/api/geocode', { url });
        const txt = root.querySelector('#paText');
        if (txt && r.address_text) txt.value = r.address_text;
        if (r.lat != null && r.lng != null && window.twMapSet_pa) window.twMapSet_pa(Number(r.lat), Number(r.lng));
        else if (typeof toast === 'function') toast('الرابط مالوش إحداثيات — اضغط على الخريطة', true);
        toast('الموقع اتظبط — بص على الخريطة وأكّد');
      } catch (e) {
        toast(e.message, true);
      }
    });
  const pl = root.querySelector('#pasteLink');
  if (pl)
    pl.addEventListener('click', async () => {
      const inp = root.querySelector('#mapsUrl');
      const url = inp ? inp.value.trim() : '';
      if (!url) return toast('الصق الرابط الأول', true);
      try {
        const r = await api('/api/geocode', { url });
        const d = S.merchant.draft;
        d.drop.address = r.address_text;
        if (r.lat != null) d.drop.lat = r.lat;
        if (r.lng != null) d.drop.lng = r.lng;
        renderMerchant();
        toast('العنوان اتظبط من الرابط');
      } catch (e) {
        toast(e.message, true);
      }
    });
  const ml = root.querySelector('#myLoc');
  if (ml)
    ml.addEventListener('click', () => {
      if (!navigator.geolocation) return toast('المتصفح مش بيدعم تحديد الموقع', true);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const d = S.merchant.draft;
          d.drop.lat = pos.coords.latitude;
          d.drop.lng = pos.coords.longitude;
          d.drop.address = `موقع محدد (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`;
          renderMerchant();
          toast('اتسجل موقعك الحالي كعنوان');
        },
        () => toast('مقدرناش نجيب موقعك — اسمح بالوصول للموقع', true),
        { timeout: 8000 }
      );
    });
  const ec = root.querySelector('#editCust');
  if (ec)
    ec.addEventListener('click', () => {
      S.merchant.editCustomer = true;
      renderMerchant();
    });
  const sc = root.querySelector('#saveEditCust');
  if (sc)
    sc.addEventListener('click', () => {
      const d = S.merchant.draft;
      d.drop.name = (root.querySelector('#editName') || {}).value || d.drop.name;
      d.drop.phone = (root.querySelector('#editPhone') || {}).value || d.drop.phone;
      d.drop.address = (root.querySelector('#editAddr') || {}).value || d.drop.address;
      d.drop.building = (root.querySelector('#editBuilding') || {}).value || '';
      d.drop.landmark = (root.querySelector('#editLandmark') || {}).value || '';
      S.merchant.editCustomer = false;
      renderMerchant();
      toast('التعديل اتطبق على الأوردر ده بس');
    });
  const cc = root.querySelector('#cancelEditCust');
  if (cc)
    cc.addEventListener('click', () => {
      S.merchant.editCustomer = false;
      renderMerchant();
    });
  root.querySelectorAll('[data-mtab]').forEach((b) =>
    b.addEventListener('click', () => {
      S.merchant.listTab = b.dataset.mtab;
      renderMerchant();
    })
  );
  const focusFirstMissing = (label) => {
    const map = {
      'نوع الشحنة': '[data-type]',
      'نوع الشحنة المخصص': '#customType',
      الحجم: '[data-size]',
      الوزن: '#weight',
      'اسم المستلم': '#newName',
      'هاتف المستلم': '#newPhone',
      'عنوان التسليم': '#newAddr',
      'اختيار المستلم': '[data-customer]',
    };
    const sel = map[label] || '[data-type]';
    const el = root.querySelector(sel);
    if (!el) return;
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    el.classList.add('field-flash');
    setTimeout(() => el.classList.remove('field-flash'), 1800);
    try {
      el.focus({ preventScroll: true });
    } catch (e) {
      if (el.focus) el.focus();
    }
  };
  ['#missingHint', '#missingHint2'].forEach((id) => {
    const n = root.querySelector(id);
    if (n) n.addEventListener('click', () => focusFirstMissing(n.dataset.first));
  });

  root.querySelectorAll('[data-open]').forEach((n) =>
    n.addEventListener('click', async () => {
      S.merchant.orderId = Number(n.dataset.open);
      S.rateDraft = { stars: 0, tags: [] };
      await loadOffers(S.merchant.orderId, 'merchant');
      S.merchant.view = 'detail';
      renderMerchant();
    })
  );
  // زرار «إنشاء أوردر» الكبير في طلباتي — كان مفيش عليه أي هاندلر خالص
  root.querySelectorAll('[data-create]').forEach((n) =>
    n.addEventListener('click', () => {
      S.merchant.draft = newDraft();
      S.merchant.view = 'ship';
      renderMerchant();
    })
  );
  root.querySelectorAll('[data-nav]').forEach((n) =>
    n.addEventListener('click', async () => {
      const k = n.dataset.nav;
      if (k === 'list') S.merchant.view = 'list';
      if (k === 'create') {
        S.merchant.draft = newDraft();
        S.merchant.view = 'ship';
      }
      if (k === 'account') return openAccount('merchant');
      renderMerchant();
    })
  );
  const shareBtn = root.querySelector('#shareSummary');
  if (shareBtn)
    shareBtn.addEventListener('click', async () => {
      const o =
        S.merchant.published ||
        (S.data.merchantOrders || []).find((x) => x.id === S.merchant.orderId) ||
        (S.data.merchantOrders || [])[0];
      if (!o) return toast('مفيش أوردر للمشاركة', true);
      // الأرقام عربي-هندي في النص اللي بيتبعت للعميل — رقم الأوردر يفضل لاتيني
      const lines = [
        `توصيلة — ملخص الأوردر ${o.number}`,
        `من: ${o.pickup_name} — ${o.pickup_address}`,
        `إلى: ${o.drop_name} — ${o.drop_address}`,
        `المسافة: ${arNum(o.distance_km)} كم · الوقت التقريبي: ${arNum(o.duration_min)} دقيقة`,
        `الأجرة: ${arNum(o.agreed_price || o.suggested_price)} ج`,
        o.cod_amount ? `الدفع عند الاستلام: ${arNum(o.cod_amount)} ج` : 'مدفوع مقدمًا',
      ];
      const text = lines.join('\n');
      // share الأول، وبعدين النسخ، وأخيرًا مربع نص المستخدم ينسخه بإيده
      if (navigator.share) {
        try {
          await navigator.share({ title: o.number, text });
          return;
        } catch (e) {
          /* رفض أو مش مدعوم — نكمل للنسخ */
        }
      }
      try {
        await navigator.clipboard.writeText(text);
        toast('ملخص الأوردر اتنسخ');
        return;
      } catch (e) {
        /* النسخ كمان فشل — نعرض النص */
      }
      const box = document.createElement('div');
      box.style.cssText =
        'position:fixed;inset:auto 12px 90px 12px;z-index:9999;background:#fff;border:1px solid #e6dcc8;border-radius:14px;padding:12px;box-shadow:0 8px 30px rgba(0,0,0,.18)';
      box.innerHTML =
        '<div style="font-weight:800;font-size:12px;margin-bottom:6px">انسخ الملخص من هنا</div>' +
        '<textarea id="shareText" style="width:100%;height:130px;border:1px solid #eee;border-radius:10px;padding:8px;font-family:inherit;font-size:12px"></textarea>' +
        '<button class="btn small" style="margin-top:8px;width:100%" id="shareClose">تم</button>';
      document.body.appendChild(box);
      const ta = box.querySelector('#shareText');
      ta.value = text;
      ta.select();
      box.querySelector('#shareClose').addEventListener('click', () => box.remove());
    });
  const nb = root.querySelector('#newOrder');
  if (nb)
    nb.addEventListener('click', () => {
      S.merchant.draft = newDraft();
      S.merchant.view = 'ship';
      renderMerchant();
    });
  const mcc = root.querySelector('#mCallCourier');
  if (mcc)
    mcc.addEventListener('click', async () => {
      const o = merchantCurrentOrder();
      try {
        const r = await api(`/api/orders/${o.id}/call`, { to: 'courier' });
        if (r.masked || !r.phone) return toast('رقم المندوب محجوب لحد ما تقبل عرضه (قرار ٢٧)', true);
        window.location.href = 'tel:' + r.phone;
      } catch (e) {
        toast(e.message, true);
      }
    });
  const mco = root.querySelector('#mCancelOpen');
  if (mco)
    mco.addEventListener('click', () => {
      const box = root.querySelector('#mCancelBox');
      if (box) box.hidden = false;
    });
  const mcg = root.querySelector('#mCancelGo');
  if (mcg)
    mcg.addEventListener('click', async () => {
      const o = merchantCurrentOrder();
      const reason = (root.querySelector('#mCancelReason') || {}).value || '';
      if (!reason.trim()) return toast('سبب الإلغاء إجباري', true);
      try {
        await api(`/api/orders/${o.id}/cancel`, { reason });
        await refresh();
        S.merchant.view = 'list';
        renderMerchant();
        toast('الأوردر اتلغى');
      } catch (e) {
        toast(e.message, true);
      }
    });
  const bl = root.querySelector('#backList');
  if (bl)
    bl.addEventListener('click', () => {
      S.merchant.view = 'list';
      renderMerchant();
    });

  // step 1
  const d = S.merchant.draft;
  if (S.merchant.view === 'ship' && d) {
    root.querySelectorAll('[data-type]').forEach((n) =>
      n.addEventListener('click', () => {
        d.shipment_type = n.dataset.type;
        renderMerchant();
      })
    );
    root.querySelectorAll('[data-size]').forEach((n) =>
      n.addEventListener('click', () => {
        d.size = n.dataset.size;
        renderMerchant();
      })
    );
    root.querySelectorAll('[data-pay]').forEach((n) =>
      n.addEventListener('click', () => {
        d.payment_status = n.dataset.pay;
        if (d.payment_status === 'paid') d.cod_amount = '0';
        renderMerchant();
      })
    );
    root.querySelectorAll('[data-handle]').forEach((n) =>
      n.addEventListener('click', () => {
        const t = n.dataset.handle;
        d.handling_tags = d.handling_tags.includes(t) ? d.handling_tags.filter((x) => x !== t) : [...d.handling_tags, t];
        renderMerchant();
      })
    );
    const ct = root.querySelector('#customType');
    if (ct) ct.addEventListener('input', () => (d.custom_type = ct.value));
    const w = root.querySelector('#weight');
    if (w)
      w.addEventListener('input', () => {
        d.weight_kg = toLatin(w.value);
        const btn = root.querySelector('#toAddr');
        const ok = d.shipment_type && (d.shipment_type !== 'أخرى' || d.custom_type.trim()) && d.size && Number(d.weight_kg) > 0;
        btn.disabled = !ok;
      });
    const dv = root.querySelector('#declared');
    if (dv) dv.addEventListener('input', () => (d.declared_value = toLatin(dv.value)));
    const cod = root.querySelector('#cod');
    if (cod) cod.addEventListener('input', () => (d.cod_amount = toLatin(cod.value)));
    const hn = root.querySelector('#handleNote');
    if (hn) hn.addEventListener('input', () => (d.handling_note = hn.value));
    const pi = root.querySelector('#photoInput');
    if (pi)
      pi.addEventListener('change', () => {
        const f = pi.files[0];
        if (!f) return;
        const r = new FileReader();
        r.onload = () => {
          if (d.photos.length < 3) d.photos.push(r.result);
          renderMerchant();
        };
        r.readAsDataURL(f);
      });
    const ta = root.querySelector('#toAddr');
    if (ta)
      ta.addEventListener('click', () => {
        S.merchant.view = 'addr';
        renderMerchant();
      });
  }

  // step 2
  if (S.merchant.view === 'addr' && d) {
    root.querySelectorAll('[data-pickup]').forEach((n) =>
      n.addEventListener('click', () => {
        d.pickup = S.data.addresses.find((a) => a.id === Number(n.dataset.pickup));
        renderMerchant();
      })
    );
    root.querySelectorAll('[data-customer]').forEach((n) =>
      n.addEventListener('click', () => {
        const c = S.data.customers.find((x) => x.id === Number(n.dataset.customer));
        d.customer = c;
        d.drop = {
          name: c.name,
          phone: c.phone,
          address: c.address_text,
          building: c.building || '',
          landmark: c.landmark || '',
          note: c.note || '',
          lat: c.lat,
          lng: c.lng,
        };
        renderMerchant();
      })
    );
    let showAllCust = false;
    const sc = root.querySelector('#searchCust');
    if (sc)
      sc.addEventListener('input', () => {
        const q = sc.value.trim();
        const box = root.querySelector('#searchResults');
        if (!q) return (box.innerHTML = '');
        // استبعاد اللي ظاهر فوق كاقتراحات سريعة عشان مفيش تكرار
        const shownIds = new Set([...root.querySelectorAll('[data-customer]')].map((n) => Number(n.dataset.customer)));
        const hits = S.data.customers.filter((c) => (c.name.includes(q) || c.phone.includes(q)) && !shownIds.has(c.id));
        box.innerHTML = hits.length
          ? `<div class="chip-grid" style="margin-top:8px">${hits
              .slice(0, showAllCust ? hits.length : 6)
              .map((c) => `<button class="chip-btn" data-customer="${c.id}">${c.name}</button>`)
              .join('')}</div>${
              hits.length > 6 && !showAllCust
                ? `<button class="btn ghost small" style="margin-top:6px" id="showAllCust">عرض الكل (${hits.length})</button>`
                : ''
            }`
          : `<div class="notice" style="margin-top:8px">مفيش نتيجة — استخدم «إضافة عميل جديد» تحت.</div>`;
        const showAllBtn = box.querySelector('#showAllCust');
        if (showAllBtn)
          showAllBtn.addEventListener('click', () => {
            showAllCust = true;
            sc.dispatchEvent(new Event('input'));
          });
        box.querySelectorAll('[data-customer]').forEach((n) =>
          n.addEventListener('click', () => {
            const c = S.data.customers.find((x) => x.id === Number(n.dataset.customer));
            d.customer = c;
            d.drop = {
              name: c.name,
              phone: c.phone,
              address: c.address_text,
              building: c.building || '',
              landmark: c.landmark || '',
              note: c.note || '',
              lat: c.lat,
              lng: c.lng,
            };
            renderMerchant();
          })
        );
      });
    ['newName', 'newPhone', 'newAddr', 'newBuilding', 'newLandmark'].forEach((id) => {
      const n = root.querySelector('#' + id);
      if (!n) return;
      n.addEventListener('input', () => {
        const map = { newName: 'name', newPhone: 'phone', newAddr: 'address', newBuilding: 'building', newLandmark: 'landmark' };
        d.drop[map[id]] = n.value;
        // عميل جديد من غير إحداثيات: مفيش إحداثي بديل — الخريطة تحت هي اللي بتحدد النقطة
        const btn = root.querySelector('#toReview');
        twPinCards(root, d);
      });
    });
    twPinCards(root, d);
    const tr = root.querySelector('#toReview');
    if (tr)
      tr.addEventListener('click', async () => {
        // خطوة العناوين ماتخلصش من غير نقطتين حقيقيتين — والسيرفر بيحرسها كمان
        const pts = [d.pickup.lat, d.pickup.lng, d.drop.lat, d.drop.lng].map(Number);
        if (!pts.every((n) => Number.isFinite(n) && n !== 0)) {
          return toast('ثبّت نقطة الاستلام ونقطة التسليم على الخريطة الأول — من غيرهم مفيش مسافة ولا سعر', true);
        }
        const q = await api('/api/quote', {
          pickup_lat: d.pickup.lat,
          pickup_lng: d.pickup.lng,
          drop_lat: d.drop.lat,
          drop_lng: d.drop.lng,
        });
        if (q && q.unroutable) {
          d.quote = null;
          return toast(q.reason + ' — ثبّت الموقع من الخريطة الأول', true);
        }
        d.quote = q;
        S.merchant.view = 'review';
        renderMerchant();
      });
  }

  // step 3
  if (S.merchant.view === 'review' && d) {
    const b = root.querySelector('#backToAddr');
    if (b)
      b.addEventListener('click', () => {
        S.merchant.view = 'addr';
        renderMerchant();
      });
    const dApply = root.querySelector('#discApply');
  if (dApply)
    dApply.addEventListener('click', async () => {
      const code = (root.querySelector('#discCode') || {}).value || '';
      const fare = numOf('#price', root);
      try {
        const r = await api('/api/discounts/validate', { code, fare });
        S.merchant.draft.discount = r;
        toast('الخصم اتطبق');
        renderMerchant();
      } catch (e) {
        toast(e.message, true);
      }
    });
  const dRemove = root.querySelector('#discRemove');
  if (dRemove)
    dRemove.addEventListener('click', () => {
      S.merchant.draft.discount = null;
      renderMerchant();
    });
  const gt = root.querySelector('#gToggle');
  if (gt)
    gt.addEventListener('click', () => {
      const d = S.merchant.draft;
      if (!d.guarantee && !Number(d.declared_value)) return toast('حدد القيمة المعلنة الأول', true);
      d.guarantee = !d.guarantee;
      renderMerchant();
    });
  const pub = root.querySelector('#publish');
    if (pub)
      pub.addEventListener('click', async () => {
        const price = numOf('#price', root);
        try {
          pub.disabled = true;
          const created = await api('/api/orders', {
            shipment_type: d.shipment_type,
            custom_type: d.custom_type,
            size: d.size,
            weight_kg: d.weight_kg,
            declared_value: d.declared_value,
            payment_status: d.payment_status,
            cod_amount: d.payment_status === 'paid' ? 0 : d.cod_amount,
            handling_tags: d.handling_tags,
            handling_note: d.handling_note,
            photos: d.photos,
            pickup_address: d.pickup.address_text,
            pickup_lat: d.pickup.lat,
            pickup_lng: d.pickup.lng,
            drop_name: d.drop.name,
            drop_phone: d.drop.phone,
            drop_address: d.drop.address,
            drop_building: d.drop.building,
            drop_landmark: d.drop.landmark,
            drop_lat: d.drop.lat,
            drop_lng: d.drop.lng,
            price_override: price,
            discount_code: S.merchant.draft.discount ? S.merchant.draft.discount.code : null,
          });
          if (S.merchant.draft.guarantee && Number(S.merchant.draft.declared_value) > 0) {
            try {
              await api(`/api/orders/${created.order.id}/guarantee`, { enabled: true });
            } catch (e) {
              toast(e.message, true);
            }
          }
          await refresh();
          S.merchant.orderId = created.order.id;
          S.merchant.view = 'published';
          renderMerchant();
          toast(created.order.status === 'pending_review' ? 'الأوردر راح لمراجعة الأدمن قبل ما المناديب تشوفه' : 'الأوردر اتنشر وظهر للمناديب');
        } catch (e) {
          pub.disabled = false;
          toast(e.message, true);
        }
      });
  }
  // إشعارات الويب: إذن المتصفح + تسجيل الاشتراك على السيرفر (قرار ١١٣/١٥٥)
  root.querySelectorAll('#browserNotifBtn').forEach((b) =>
    b.addEventListener('click', async () => {
      try {
        const on = localStorage.getItem('tz_browser_notif') === '1';
        if (on) {
          localStorage.setItem('tz_browser_notif', '0');
          S.pushOn = false;
          try {
            const reg = S.swReg || (await navigator.serviceWorker.getRegistration('/'));
            const sub = reg && (await reg.pushManager.getSubscription());
            if (sub) {
              await api('/api/push/unsubscribe', { endpoint: sub.endpoint });
              await sub.unsubscribe();
            }
          } catch (e) {
            /* لو فشل الإلغاء محليًا، السيرفر لسه عنده الاشتراك وهيتمسح لو الخدمة رفضته */
          }
          toast('إشعارات الويب اتوقفت');
          renderAll();
          return;
        }
        if (typeof Notification === 'undefined') return toast('المتصفح ده مش بيدعم الإشعارات', true);
        const perm = await Notification.requestPermission();
        if (perm !== 'granted') return toast('لازم تسمح بالإشعارات من المتصفح', true);
        await ensurePushSub();
        localStorage.setItem('tz_browser_notif', '1');
        toast('إشعارات الويب اتفعّلت — هتوصلك حتى لو التطبيق مقفول');
        renderAll();
      } catch (e) {
        toast(e.message, true);
      }
    })
  );

}

// ---------------------------------------------------------------- courier
let locTimer = null;

function stopLocTimer() {
  if (locTimer) {
    clearInterval(locTimer);
    locTimer = null;
  }
}

function startLocTimer() {
  stopLocTimer();
  const o = currentTrip();
  if (!o || o.status !== 'on_way') return;
  const send = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          await api('/api/orders/' + o.id + '/location', { lat: pos.coords.latitude, lng: pos.coords.longitude });
        } catch (e) {
          /* نحاول تاني في الدورة الجاية */
        }
      },
      () => {},
      { timeout: 8000 }
    );
  };
  send();
  locTimer = setInterval(send, 5 * 60 * 1000);
}

function renderCourier() {
  const root = el('courierScreen');
  const v = S.courier.view;
  let html = '';
  if (v === 'available') {
    // شاشة «الطلبات المتاحة» بتتبع البروتوتايب ٠٢ نفسه (ماركب وبطاقاته وهيدره والناف بار)
    S._sid = '02';
    html = (window.PB_BODY && PB_BODY['02'])
      ? '<div class="tw-s02" data-proto="02">' + PB_BODY['02'] + '</div>'
      : courierAvailable();
  }
  else if (v === 'detail') { S._sid = '36'; html = (window.PB_BODY && PB_BODY['36']) ? protoScreen('36', 'available') : courierDetail(); }
  else if (v === 'offer') { S._sid = '37'; html = protoScreen('37', 'available') || courierDetail(); }
  else if (v === 'negotiation') { S._sid = '38'; html = protoScreen('38', 'offers') || courierDetail(); }
  else if (v === 'accepted') { S._sid = '39'; html = protoScreen('39', 'mine') || courierMine(); }
  else if (v === 'mine') { S._sid = '40'; html = protoScreen('40', 'mine') || courierMine(); }
  else if (v === 'trip') { S._sid = '41'; html = protoScreen('41', 'mine') || courierTrip(); }
  else if (v === 'pickup') { S._sid = '42'; html = protoScreen('42', 'mine') || courierTrip(); }
  else if (v === 'deliverAddr') { S._sid = '43'; html = protoScreen('43', 'mine') || courierTrip(); }
  else if (v === 'cannotReach') { S._sid = '44'; html = protoScreen('44', 'mine') || courierTrip(); }
  else if (v === 'return') { S._sid = '45'; html = protoScreen('45', 'mine') || courierReturn(); }
  else if (v === 'deliver') html = courierDeliver();
  else if (v === 'deliverCode') html = courierDeliverCode();
  else if (v === 'waiting') html = courierWaiting();
  else if (v === 'offers') html = courierOffers();
  else if (v === 'chat') html = chatScreen('courier');
  else if (v === 'wallet' && !(S.data && S.data.flags && S.data.flags.wallet_enabled)) html = accountScreen('courier');
  else if (v === 'wallet') { S._sid = '15'; html = courierWallet(); }
  else if (v === 'account') { S._sid = '15'; html = protoScreen('15', 'account') || accountScreen('courier'); }
  else if (v === 'notifications') html = notificationsView('courier');
  else if (v === 'faq') html = staticPage('courier', 'faq');
  else if (v === 'terms') html = staticPage('courier', 'terms');
  root.innerHTML = html;
  if (window.protoBind) protoBind(root);
  bindCourier(root);
  if (v === 'trip') startLocTimer();
  else stopLocTimer();
  if (v === 'customer') loadCustomer();
  if (v === 'negotiation') loadCourierThread();
  if (v === 'wallet') bindWallet(root);
  if (v === 'detail' && S.courier.orderId) watchDetail('courier', S.courier.orderId);
  else stopDetailPoll();
}

function courierShell(inner, active) {
  return `
    <div class="statusbar"><span>٩:٤١</span><span class="dots">●●●●</span></div>
    <header class="appbar">
      <div class="brand">${ICON.box}<span>توصيلة</span></div>
      <div class="appbar-side">${bellBtn()}<span class="role-chip">مندوب</span></div>
    </header>
    <div class="body">${inner}</div>
    ${bottomNav(active, 'courier')}
  `;
}

function qrSvg(text, cell) {
  if (typeof qrcode !== 'function' || text == null || text === '') return '';
  try {
    const qr = qrcode(0, 'M');
    qr.addData(String(text));
    qr.make();
    return qr.createSvgTag({ cellSize: cell || 3, margin: 1, scalable: true });
  } catch (e) {
    return '';
  }
}

function qrBox(label, code) {
  const svg = qrSvg(code);
  if (!svg) return '';
  return `<div class="qr-box"><div class="qr-svg">${svg}</div><div class="qr-label">${label}</div><div class="qr-code" dir="ltr">${code}</div></div>`;
}

async function scanQR(onText) {
  if (!('BarcodeDetector' in window) || !navigator.mediaDevices) {
    toast('المتصفح ده مش بيدعم مسح QR — اكتب الكود الست أرقام اللي مع التاجر', true);
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    const video = document.createElement('video');
    video.setAttribute('playsinline', '');
    video.srcObject = stream;
    await video.play();
    const det = new BarcodeDetector({ formats: ['qr_code'] });
    toast('وجّه الكاميرا ناحية كود الـQR');
    const tick = async () => {
      try {
        const found = await det.detect(video);
        if (found && found.length) {
          stream.getTracks().forEach((t) => t.stop());
          onText(String(found[0].rawValue).trim());
          return;
        }
      } catch (e) {
        /* نكمل المحاولة */
      }
      if (video.srcObject) requestAnimationFrame(tick);
    };
    tick();
  } catch (e) {
    toast('مش قادرين نفتح الكاميرا — اكتب الكود', true);
  }
}

// بند ١٤٩: متوسط تقييم التاجر بنجمة ومن غير عدد التقييمات — من بيانات الأوردر نفسه
function merchantStarFor(o) {
  const avg = o && o.merchant_rating ? o.merchant_rating.avg : null;
  if (!avg) return merchantStars();
  return `${starsGlyphs(avg)}`;
}

function merchantStars() {
  const p = S.data.profiles && S.data.profiles.merchant;
  const avg = p && p.combined ? p.combined.avg : null;
  if (!avg) return '<span class="chip">لسه مفيش تقييمات</span>';
  return `${starsGlyphs(avg)}`;
}

function supportStateText(o) {
  if (!o || o.status !== 'pending_support') return null;
  const since = o.delivered_at ? Date.now() - new Date(o.delivered_at).getTime() : 0;
  return since > 30 * 60 * 1000 ? 'معقّل' : 'بانتظار الدعم';
}

function amountsCard(o) {
  if (!o || o.status !== 'completed') return '';
  const fare = Number(o.agreed_price || o.suggested_price || 0);
  const cod = Number(o.cod_amount || 0);
  return `<div class="card">
      <div class="card-head"><span class="card-title">المبالغ المستحقة</span><span class="chip green">اتقفل</span></div>
      <div class="kv"><span>أجرة التوصيل</span><b>${money(fare)}</b></div>
      <div class="kv"><span>COD (تحصيل من المستلم)</span><b>${cod ? money(cod) : 'صفر'}</b></div>
      <div class="kv"><span>إجمالي اللي المستلم دفعه</span><b>${money(fare + cod)}</b></div>
      <span class="hint">مفيش إيصال مطبوع ولا PDF — سجل الأوردر جوه التطبيق هو المرجع (قرار ٨٩).</span>
    </div>`;
}

function routeSketch(o) {
  if (o.pickup_lat == null || o.drop_lat == null) return '';
  const w = 300;
  const h = 130;
  const pad = 28;
  const latSpan = o.drop_lat - o.pickup_lat || 0.001;
  const lngSpan = o.drop_lng - o.pickup_lng || 0.001;
  const x1 = pad;
  const y1 = pad;
  const x2 = w - pad;
  const y2 = h - pad;
  const midX = (x1 + x2) / 2 + (lngSpan > 0 ? 14 : -14);
  const midY = (y1 + y2) / 2 - 10;
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" height="130" role="img" aria-label="مسار الاستلام والتسليم">
    <rect x="0" y="0" width="${w}" height="${h}" rx="14" fill="#f7f1e4" stroke="#e6dcc8" stroke-dasharray="4 4"/>
    <path d="M${x1} ${y1} Q ${midX} ${midY} ${x2} ${y2}" fill="none" stroke="#c8a75e" stroke-width="3" stroke-dasharray="7 6" stroke-linecap="round"/>
    <circle cx="${x1}" cy="${y1}" r="6" fill="#1d2b4f"/>
    <circle cx="${x2}" cy="${y2}" r="6" fill="#c8a75e"/>
    <text x="${x1 + 10}" y="${y1 - 8}" font-size="11" font-weight="700" fill="#1d2b4f">استلام</text>
    <text x="${x2 - 46}" y="${y2 + 20}" font-size="11" font-weight="700" fill="#8a7434">تسليم</text>
  </svg>`;
}

function offerWindowEnd(o) {
  if (!o || !o.created_at) return '—';
  const end = new Date(new Date(o.created_at).getTime() + 7 * 24 * 60 * 60 * 1000);
  return end.toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' });
}

// قرار ١٠٨: الوقت المتبقي من نافذة العروض (مش تاريخ النهاية)
// قاعدة العدّادات: «رقم + اسم + حالة» من غير فاصل «·» خالص. الفاصل «·» ورقم الصفر «٠»
// ليهم نفس الشكل في خط Cairo، فأي «· ٠» بيتقري كأنه فاصلين — لو الرقم ممكن يبقى صفر،
// اكتب الاسم قبل الرقم أو شيل الفاصل، وما تحطش فاصل قبل رقم.
function offerWindowLeft(o) {
  if (!o || !o.created_at) return '—';
  const end = new Date(o.created_at).getTime() + 7 * 24 * 60 * 60 * 1000;
  const ms = end - Date.now();
  if (ms <= 0) return 'انتهت';
  const mins = Math.floor(ms / 60000);
  if (mins < 60) return `باقي ${ar(mins)} دقيقة`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `باقي ${ar(hours)} ساعة`;
  const days = Math.floor(hours / 24);
  return `باقي ${ar(days)} يوم`;
}

function shortType(o) {
  const t = shipmentLabel(o);
  return t.length > 18 ? t.slice(0, 18) + '…' : t;
}

// بند ١٠٠/٢٠٣: بلوك غياب التاجر — عدّاد ١٠ دقايق، وبعدها إلغاء من غير تعويض
// بند ٣٠١: مين اللي ألغى الأوردر
function cancelByLabel(role) {
  return { merchant: 'التاجر', courier: 'المندوب', support: 'الدعم', merchant_absent: 'المندوب (التاجر كان غايب)' }[role] || '—';
}

function absentLeftSeconds(o) {
  if (!o || !o.absent_at) return null;
  const left = 10 * 60 - Math.floor((Date.now() - new Date(o.absent_at).getTime()) / 1000);
  return Math.max(0, left);
}
function absentBlock(o) {
  const left = absentLeftSeconds(o);
  if (left === null) {
    return `<button class="btn ghost small" style="width:100%" id="maStart">سجّل إن التاجر غايب — ابدأ عدّاد ١٠ دقايق</button>
      <div class="notice" style="margin-top:6px">العدّاد بيبدأ من وصولك لنقطة الاستلام، وبنفسجل موقعك وقتها. بعد الـ١٠ دقايق تقدر تلغي من غير تعويض.</div>`;
  }
  const mm = String(Math.floor(left / 60)).padStart(2, '0');
  const ss = String(left % 60).padStart(2, '0');
  return `<div class="notice" id="maCount">التاجر غايب — فاضل <bdi><span dir="ltr" id="maClock">${mm}:${ss}</span></bdi> وبعدها تقدر تلغي من غير تعويض.</div>
    ${left > 0 ? '' : `<textarea id="maReason" maxlength="200" placeholder="اكتب سبب الإلغاء…" style="width:100%;min-height:52px;border:1px solid #e6dcc8;border-radius:10px;padding:8px;font-family:inherit;margin-top:6px"></textarea>`}
    <button class="btn small" style="width:100%;margin-top:6px" id="maCancel" ${left > 0 ? 'disabled' : ''}>إلغاء الأوردر — التاجر غايب</button>
    <div class="hint" style="margin-top:5px">مسجل عندنا إنك وصلت ${timeOf(o.absent_at)}.</div>`;
}

function courierCard(o, withButton) {
  return `<div class="card tight">
    <div class="card-head">
      <div style="display:flex;align-items:center;gap:6px">
        <b style="font-size:12px">${o.pickup_name}</b>
        ${merchantStarFor(o)}
        ${o.merchant_verified === false ? '' : '<span class="chip green">موثّق</span>'}
      </div>
    </div>
    <div style="display:flex;align-items:center;gap:6px;font-size:11px;color:var(--muted);font-weight:700;margin-bottom:6px">
      <span>${shortType(o)}</span><span>·</span>${statusChip(o.status)}
    </div>
    ${o.status === 'cancelled' ? `<div class="cancelled-by">اتلغى بواسطة ${cancelByLabel(o.cancelled_by)}</div>` : ''}
    <div class="kv"><span>من</span><b>${o.pickup_address}</b></div>
    <div class="kv"><span>إلى</span><b>${o.drop_name} — ${o.drop_address}</b></div>
    ${(() => {
      // لو مسافة «منك للاستلام» مش معروفة، السطر ده كان بيكرر مسار التسليم بنفس الأرقام
      // تحت عنوان تاني. مفيش حاجة صحيحة نقولها هنا، فبنخفيه.
      const fromYou = o.courier_distance_km != null ? o.courier_distance_km : o.distance_from_you_km;
      return fromYou != null ? `<div class="kv"><span>المسافة منك للاستلام</span><b>${ar(fromYou)} كم</b></div>` : '';
    })()}
    <div class="kv"><span>مسار التسليم</span><b>${ar(o.distance_km)} كم · ${ar(o.duration_min)} دقيقة</b></div>
    <div class="kv"><span>السعر</span><b>${money(o.suggested_price)}</b></div>
    <div class="kv"><span>COD</span><b>${o.cod_amount ? money(o.cod_amount) : 'صفر'}</b></div>
    ${o.guaranteed ? `<div class="kv"><span>مطلوب حجزه من محفظتك</span><b>${money(o.declared_value)}</b></div>` : ''}
    <div class="kv"><span>الطرد</span><b>${ar(o.weight_kg)} كجم · ${o.size || '—'}</b></div>
    ${['published', 'offers'].includes(o.status) ? `<div class="kv"><span>الأوردر مفتوح للعروض</span><b>${offerWindowLeft(o)} · عروض ${ar(o.offers_count || 0)}</b></div>
      <span class="hint">ده وقت فتح الأوردر للعروض. عرضك إنت صالح ساعتين من تقديمه (قرار ٦٧).</span>` : ''}
    <div id="twTripMap" style="height:130px;border-radius:12px;overflow:hidden;margin-top:8px;background:#F2EEDC"></div>
    ${
      o.pickup_lat != null && o.drop_lat != null
        ? `<a class="btn ghost small" style="display:block;text-align:center;margin-top:6px;text-decoration:none" target="_blank" rel="noopener"
             href="https://www.google.com/maps/dir/?api=1&origin=${o.pickup_lat},${o.pickup_lng}&destination=${o.drop_lat},${o.drop_lng}&travelmode=driving">افتح المسار في Google Maps</a>`
        : ''
    }
    ${(o.handling_tags || '').trim() ? `<div class="chips-inline">${String(o.handling_tags).split(',').filter(Boolean).map((t) => `<span class="chip warn">${t.trim()}</span>`).join('')}</div>` : ''}
    ${o.distance_from_you_km != null ? `<div class="kv"><span>منك</span><b>${ar(o.distance_from_you_km)} كم للاستلام</b></div>` : ''}
    ${o.return_approved_at ? `<div class="kv"><span>التاجر وافق على استلام المرتجع</span><b>${timeOf(o.return_approved_at)}</b></div>` : ''}
    ${o.status === 'cancelled' ? `<div class="kv"><span>اتلغى بواسطة</span><b>${cancelByLabel(o.cancelled_by)}</b></div>` : ''}
    ${o.status === 'expired' ? `<div class="kv"><span>اتقفل</span><b>أسبوع من غير قبول عرض</b></div>` : ''}
    ${(() => {
      const mine = ((S.data && S.data.myOffers) || []).find((f) => f.order_id === o.id && f.status === 'pending');
      const cd = mine ? offerCountdown(mine.expires_at) : null;
      return cd ? `<div class="kv"><span>عرضك فاضل عليه</span><b><bdi><span dir="ltr">${cd}</span></bdi> وبعدها ينسحب</b></div>` : '';
    })()}
    ${myOffersOn(o.id) ? `<button class="btn ghost small" style="margin-top:7px" data-myoffers="${o.id}">عروضي (${ar(myOffersOn(o.id))})</button>` : ''}
    ${withButton ? `<button class="btn" style="margin-top:9px" data-accept="${o.id}">قبول الأوردر بالسعر المقترح</button>` : ''}
  </div>`;
}

// بند ٢٦٤: عدّاد العرض بيظهر في آخر ١٠ دقايق بس
function offerCountdown(expiresAt) {
  if (!expiresAt) return null;
  const left = Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000);
  // بند ٢٦٤: مفيش عداد في أول ١١٠ دقيقة — بيظهر في آخر ١٠ دقايق بس
  if (left <= 0 || left > 10 * 60) return null;
  return ar(String(Math.floor(left / 60)).padStart(2, '0')) + ':' + ar(String(left % 60).padStart(2, '0'));
}

function myOffersOn(orderId) {
  const list = (S.data && S.data.myOffers) || [];
  return list.filter((f) => f.order_id === orderId && f.status === 'pending').length;
}

function haversineKm(a, b) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const la1 = (a.lat * Math.PI) / 180;
  const la2 = (b.lat * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)) * 10) / 10;
}

const OFFER_STATUS = {
  pending: { label: 'قيد انتظار رد التاجر', cls: 'blue' },
  accepted: { label: 'مقبول', cls: 'green' },
  countered: { label: 'اتقابل بعرض مضاد', cls: 'warn' },
  withdrawn: { label: 'منسحب', cls: 'gray' },
  expired: { label: 'منتهي الصلاحية', cls: 'gray' },
  rejected: { label: 'مرفوض', cls: 'red' },
};

function tickCountdowns() {
  // العنصر اللي عليه data-cd بيحتوي الوقت نفسه بس — الكلام حواليه ثابت في الماركب
  document.querySelectorAll('[data-cd]').forEach((el) => {
    const left = offerCountdown(el.getAttribute('data-cd'));
    el.textContent = left || 'بينسحب';
  });
}
setInterval(tickCountdowns, 1000);
// القيم بتتظبط بعد كل رندر وبعد أي تحديث موقع — المؤقت بيمسك أي رندر متأخر
setInterval(function () {
  try {
    fixCourierCards();
  } catch (e) {}
}, 800);

function courierOffers() {
  const list = (S.data && S.data.myOffers) || [];
  const rows = list.length
    ? list
        .map((f) => {
          const st = OFFER_STATUS[f.status] || { label: f.status, cls: 'gray' };
          return `<div class="order-row" data-open-c="${f.order_id}">
            <div class="order-icon">${ICON.tag}</div>
            <div class="order-main">
              <b>${f.pickup_name}</b>
              <span>${f.drop_address}</span>
              <span class="order-num">${f.order_number}</span>
            </div>
            <div class="order-side">
              <span class="chip ${st.cls}">${st.label}</span>
              ${f.status === 'pending' && offerCountdown(f.expires_at) ? `<span class="chip warn">فاضل <bdi><span dir="ltr" data-cd="${f.expires_at}">${offerCountdown(f.expires_at)}</span></bdi></span>` : ''}
              <span class="order-price">${money(f.price)}</span>
            </div>
          </div>`;
        })
        .join('')
    : `<div class="empty">${ICON.empty}<div>مفيش عروض لسه.<br>أول ما تقدّم عرض على أوردر هتلاقيه هنا.</div></div>`;
  const pending = list.filter((f) => f.status === 'pending').length;
  return courierShell(
    `<h2 class="page-title">عروضي</h2>
     <p class="page-sub">${list.length ? `${ar(pending || list.length)} عرض قيد الانتظار` : 'مفيش عروض'}</p>
     ${rows}`,
    'offers'
  );
}

function courierAvailable() {
  const pos = S.courier.pos;
  const list = (S.data.available || []).map((o) => {
    if (!pos || o.pickup_lat == null || o.pickup_lng == null) return o;
    return { ...o, distance_from_you_km: haversineKm(pos, { lat: o.pickup_lat, lng: o.pickup_lng }) };
  });
  if (pos) list.sort((a, b) => (a.distance_from_you_km ?? 1e9) - (b.distance_from_you_km ?? 1e9));
  const rows = list.length
    ? list.map((o) => `<div data-open-c="${o.id}" style="cursor:pointer">${courierCard(o, false)}</div>`).join('')
    : `<div class="empty">${ICON.empty}<div>مفيش أوردرات متاحة دلوقتي.<br>أول ما تاجر ينشر أوردر هيظهر هنا.</div></div>`;
  return courierShell(
    `<h2 class="page-title">الأوردرات المتاحة</h2>
     <p class="page-sub">${list.length ? `${ar(list.length)} أوردر مفتوح — ${pos ? 'مرتبة بالأقرب ليك' : 'مرتبة بالأحدث'}` : 'مفيش أوردرات مفتوحة'}</p>
     <button class="btn ghost small" id="usePos">${pos ? 'تحديث موقعي' : 'حدّد موقعي عشان الترتيب يبقى بالأقرب'}</button>
     ${rows}`,
    'available'
  );
}

async function openWallet(role) {
  try {
    S.data.wallet = await api('/api/wallet');
  } catch (e) {
    toast(e.message, true);
    return;
  }
  if (role === 'merchant') {
    S.merchant.view = 'wallet';
    renderMerchant();
  } else {
    S.courier.view = 'wallet';
    renderCourier();
  }
}

const NOTIF_TYPE = {
  offer: { label: 'عرض', cls: 'blue' },
  offers: { label: 'عرض', cls: 'blue' },
  accept: { label: 'قبول', cls: 'green' },
  counter: { label: 'تفاوض', cls: 'navy' },
  pickup: { label: 'استلام', cls: '' },
  delivery: { label: 'تسليم', cls: 'green' },
  trip: { label: 'توصيل', cls: 'blue' },
  return: { label: 'إرجاع', cls: '' },
  dispute: { label: 'نزاع', cls: 'red' },
  settlement: { label: 'تسوية', cls: 'navy' },
  rating: { label: 'تقييم', cls: 'gold' },
  rating_reminder: { label: 'تقييم', cls: 'gold' },
  news: { label: 'خبر', cls: 'gray' },
};

function notifProto(role) {
  const tab = role === 'merchant' ? 'list' : 'available';
  const html = protoScreen('49', tab);
  if (!html) return '';
  setTimeout(() => bindNotifProto(role), 0);
  return html;
}

function relTime(iso) {
  const ms = Date.now() - new Date(iso).getTime();
  const m = Math.round(ms / 60000);
  if (m < 1) return 'دلوقتي';
  if (m < 60) return 'من ' + ar(m) + ' دقيقة';
  const h = Math.round(m / 60);
  if (h < 24) return 'من ' + ar(h) + ' ساعة';
  const d = Math.round(h / 24);
  return d === 1 ? 'من يوم' : 'من ' + ar(d) + ' أيام';
}

function bindNotifProto(role) {
  const root = document.querySelector('#stage .tw-s49') || document.querySelector('.tw-s49');
  if (!root) return;
  const items = (S.notif && S.notif.items) || [];
  const list = root.querySelector('.notification-list');
  if (!list) return;
  const tpl = list.querySelector('.notification');
  if (!tpl) return;
  list.innerHTML = '';
  if (!items.length) {
    const empty = document.createElement('div');
    empty.className = 'notification';
    empty.innerHTML = '<div class="notification-content"><div><h3 class="notification-title">مفيش إشعارات لسه</h3>' +
      '<p class="notification-detail">أول ما يحصل حاجة على أوردراتك هتلاقيها هنا.</p></div></div>';
    list.appendChild(empty);
    return;
  }
  items.forEach((n) => {
    const c = tpl.cloneNode(true);
    const t = NOTIF_TYPE[n.type] || { label: n.type, cls: 'gray' };
    c.classList.toggle('unread', !n.read_at);
    const title = c.querySelector('.notification-title');
    if (title) title.textContent = n.title || '';
    const det = c.querySelector('.notification-detail');
    if (det) det.textContent = n.body || '';
    const badge = c.querySelector('.type-badge');
    if (badge) badge.textContent = t.label;
    const time = c.querySelector('.notification-time');
    if (time) {
      const dot = time.querySelector('.unread-dot');
      const span = document.createElement('span');
      span.textContent = relTime(n.at);
      time.innerHTML = '';
      if (!n.read_at && dot) time.appendChild(dot.cloneNode(true));
      time.appendChild(span);
    }
    c.style.cursor = 'pointer';
    c.addEventListener('click', async () => {
      if (n.read_at) return;
      try { await api('/api/notifications/' + n.id + '/read', {}); c.classList.remove('unread'); await loadNotifs(); } catch (e) {}
    });
    list.appendChild(c);
  });
}

function notificationsView(role) {
  if (window.PB_BODY && PB_BODY['49']) return notifProto(role);
  const items = (S.notif && S.notif.items) || [];
  const unread = (S.notif && S.notif.unread) || 0;
  const rows = items.length
    ? items
        .map((n) => {
          const t = NOTIF_TYPE[n.type] || { label: n.type, cls: 'gray' };
          return `<div class="notif-row ${n.read_at ? '' : 'unread'}" data-notif-read="${n.id}">
            <div style="flex:1">
              <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
                <span class="chip ${t.cls}">${t.label}</span>
                <b style="font-size:12px">${n.title}</b>
              </div>
              ${n.body ? `<div class="notif-body">${n.body}</div>` : ''}
              <div class="tl-time">${timeOf(n.at)}</div>
            </div>
            <button class="notif-del" data-notif-del="${n.id}" title="مسح الإشعار">✕</button>
          </div>`;
        })
        .join('')
    : `<div class="empty">${ICON.empty}<div>مفيش إشعارات.<br>أول ما يحصل حاجة على أوردراتك هتلاقيها هنا.</div></div>`;

  const inner = `
    <div class="card-head" style="padding:0 2px">
      <div><h2 class="page-title" style="margin:0">الإشعارات</h2>
      <p class="page-sub">${unread ? ar(unread) + ' إشعار غير مقروء' : 'كله مقروء'}</p></div>
      ${unread ? '<button class="btn ghost small" id="readAll">تحديد الكل كمقروء</button>' : ''}
    </div>
    <div class="card">${rows}</div>
    <button class="btn ghost" data-goto="${role === 'merchant' ? 'list' : 'available'}">رجوع</button>
    <div style="height:6px"></div>`;
  return role === 'merchant' ? shell(inner, 'list') : courierShell(inner, 'available');
}

function toggleChip(key, on) {
  return `<button class="chip-btn ${on ? 'on' : ''}" data-set="${key}">${on ? 'مفعّل' : 'مقفول'}</button>`;
}

function avgLine(a, label) {
  if (!a || !a.count) return `<div class="kv"><span>${label}</span><b>لسه مفيش</b></div>`;
  // نجوم مرسومة زي شاشة التاجر — نفس الحقيقة بنفس الشكل
  return `<div class="kv"><span>${label}</span><b>${starsGlyphs(a.avg)} · ${ar(a.count)} تقييم</b></div>`;
}

function profileCard(role) {
  const p = S.data.profiles && S.data.profiles[role];
  if (!p) return '';
  const partyLabel = role === 'courier' ? 'تقييم التجار' : 'تقييم المناديب';
  return `<div class="card">
      <div class="card-head"><span class="card-title">تقييماتي</span><span class="chip">${p.combined.count ? starsGlyphs(p.combined.avg) : '—'}</span></div>
      ${avgLine(p.from_party, partyLabel)}
      ${avgLine(p.from_customers, 'تقييم العملاء')}
      ${avgLine(p.combined, 'التقييم المجمع')}
      <span class="hint">التقييمات الظاهرة بس هي اللي بتدخل المتوسط — التقييم المخفي لحد ما الطرفين يقيّموا مش محسوب.</span>
    </div>`;
}

async function loadMerchantDoc() {
  try {
    const r = await api('/api/merchant/docs');
    S.merchant.doc = r.doc || null;
  } catch (e) {
    S.merchant.doc = null;
  }
}

// قرار ١٧٩: توثيق التاجر اختياري من صف في حسابه — ومش بيقفل نشر الأوردر (قرار ٨٦)
// دفتر عناوين التاجر — إضافة/افتراضي/إعادة تسمية/مسح (قرار ٢٠/٢٨)
function merchantVerifyCard() {
  const d = S.merchant.doc;
  const label = !d ? 'مش موثّق' : d.status === 'approved' ? 'موثّق' : d.status === 'pending' ? 'قيد المراجعة' : 'مرفوض';
  return `<div class="card">
      <div class="card-head"><span class="card-title">توثيق الحساب</span><span class="chip">${label}</span></div>
      <span class="hint">التوثيق اختياري — مش بيقفل نشر أوردر ولا أول أوردر. اللي يوثّق بياخد شارة موثّق في حسابه.</span>
      ${d && d.status === 'rejected' && d.reason ? `<div class="kv"><span>سبب الرفض</span><b>${d.reason}</b></div>` : ''}
      <button class="btn ghost small" style="margin-top:8px" data-goto="verify">${
        !d || d.status === 'rejected' ? 'وثّق حسابي' : 'عرض طلب التوثيق'
      }</button>
    </div>`;
}

// دفتر عناوين التاجر — إضافة/افتراضي/إعادة تسمية/مسح (قرار ٢٠/٢٨)
function merchantAddressBook() {
  const list = (S.data && S.data.addresses) || [];
  const rows = list
    .map(
      (a) => `<div class="card">
      <div class="card-head"><b style="font-size:12px">${a.label}</b>${a.is_default ? '<span class="chip green">افتراضي</span>' : ''}</div>
      <div class="kv"><span>العنوان</span><b style="max-width:190px;text-align:left">${a.address_text}</b></div>
      <div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap">
        ${a.is_default ? '' : `<button class="btn ghost small" data-addr-default="${a.id}">خليه افتراضي</button>`}
        <button class="btn ghost small" data-addr-rename="${a.id}" data-label="${a.label}">إعادة تسمية</button>
        <button class="btn ghost small" data-addr-del="${a.id}">مسح</button>
      </div>
    </div>`
    )
    .join('');
  const inner = `
    <h2 class="page-title">دفتر العناوين</h2>
    <p class="page-sub">عناوين الاستلام بس — واحد منهم بيبقى الافتراضي في إنشاء الأوردر.</p>
    ${rows || '<div class="empty">' + ICON.empty + '<div>مفيش عناوين لسه.</div></div>'}
    <div class="card">
      <div class="card-head"><span class="card-title">عنوان جديد</span></div>
      <div class="field"><label>اسم العنوان</label><input id="naLabel" placeholder="المحل — المهندسين" /></div>
      <div class="field" style="margin-top:8px"><label>العنوان</label><input id="naText" placeholder="شارع، رقم العمارة، علامة مميزة" /></div>
      <button class="btn" style="margin-top:9px" id="naAdd">أضف العنوان</button>
    </div>
    <button class="btn ghost" data-goto="account">رجوع</button>`;
  return shell(inner, 'account');
}

function bindAddressBook(root) {
  const add = root.querySelector('#naAdd');
  if (add)
    add.addEventListener('click', async () => {
      try {
        await api('/api/addresses', {
          label: root.querySelector('#naLabel').value,
          address_text: root.querySelector('#naText').value,
        });
        await refresh();
        S.merchant.view = 'addresses';
        renderMerchant();
        toast('العنوان اتضاف');
      } catch (e) {
        toast(e.message, true);
      }
    });
  root.querySelectorAll('[data-addr-default]').forEach((n) =>
    n.addEventListener('click', async () => {
      await api('/api/addresses', { id: Number(n.dataset.addrDefault), is_default: 1 }, 'PATCH');
      await refresh();
      S.merchant.view = 'addresses';
      renderMerchant();
    })
  );
  root.querySelectorAll('[data-addr-rename]').forEach((n) =>
    n.addEventListener('click', async () => {
      const label = prompt('الاسم الجديد', n.dataset.label);
      if (!label) return;
      await api('/api/addresses', { id: Number(n.dataset.addrRename), label }, 'PATCH');
      await refresh();
      S.merchant.view = 'addresses';
      renderMerchant();
    })
  );
  root.querySelectorAll('[data-addr-del]').forEach((n) =>
    n.addEventListener('click', async () => {
      try {
        await api('/api/addresses?id=' + n.dataset.addrDel, undefined, 'DELETE');
        await refresh();
        S.merchant.view = 'addresses';
        renderMerchant();
        toast('العنوان اتمسح');
      } catch (e) {
        toast(e.message, true);
      }
    })
  );
}


function proto09() {
  const o = (S.data.merchantOrders || [])[0] || {};
  return `<div class="tw-s09"><div class="phone"><div class="screen">
<div class="screen">
<div class="statusbar">
  <span class="time"><bdi><span dir="ltr">٩:٤١</span></bdi></span>
  <span class="island"></span>
  <div class="system-icons">
    <svg viewBox="0 0 18 14"><path d="M1 12V10M5 12V7M9 12V4M13 12V1" stroke="currentColor" stroke-width="2" stroke-linecap="round"></path></svg>
    <svg viewBox="0 0 18 14"><path d="M1 4.5Q9 -2 17 4.5L9 13Z" fill="currentColor"></path></svg>
    <svg viewBox="0 0 22 13"><rect x="1" y="1" width="17" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="1.4"></rect><rect x="3" y="3" width="12" height="7" rx="1" fill="currentColor"></rect><path d="M20 4V9" stroke="currentColor" stroke-width="2" stroke-linecap="round"></path></svg>
  </div>
</div>

<div class="page-content">
<header class="app-header">
  <div class="brand">
    <svg viewBox="0 0 42 36" fill="none" stroke="#CB8E02" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
      <path d="M2 11h22v15H2z" fill="#F3EBD5"></path>
      <path d="M24 16h8l7 7v3H24z" fill="#F3EBD5"></path>
      <path d="M28 16v7h11M7 11V6h12v5M2 17h22"></path>
      <circle cx="11" cy="27" r="3.5" fill="#CB8E02"></circle>
      <circle cx="32" cy="27" r="3.5" fill="#CB8E02"></circle>
      <path d="M9 3h9l-4.5 4z" fill="#CB8E02"></path>
    </svg>
    <span class="brand-name">توصيلة</span>
  </div>
  <span class="header-spacer"></span>
  <div class="language-switch">
    <span class="language-active">عربي</span>
    <span class="language-inactive"><bdi><span dir="ltr">EN</span></bdi></span>
  </div>

  <button class="bell-btn" type="button" aria-label="مركز الإشعارات" data-go="49"><svg viewBox="0 0 24 24"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></svg><span class="bell-count">٢</span></button>
</header>

<h1 class="page-title">حسابي</h1>
<p class="subtitle">بياناتك ومتجرك وإعداداتك في مكان واحد.</p>

<div class="card profile-card">
  <div class="avatar">${initials()}</div>
  <div class="profile-info">
    <div class="shop-name-line">
      <span class="shop-name">${S.me && S.me.shop_name ? S.me.shop_name : (S.me ? S.me.name : "متجري")}</span>
      <span class="verified">موثّق</span>
    </div>
    <span class="person-name">${S.me && S.me.name ? S.me.name : ""}</span>
    <span class="mobile-number"><bdi><span dir="ltr">${ar(S.me && S.me.phone ? S.me.phone : "")}</span></bdi></span>
  </div>
  <svg class="chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"></path></svg>
</div>

<h2 class="section-heading">إحصائيات الطلبات</h2>
<div class="card stats-card">
  <div class="stat-cell">
    <span class="stat-value"><bdi><span dir="ltr">${ar(countBy("completed"))}</span></bdi></span>
    <span class="stat-label">مكتملة</span>
  </div>
  <div class="stat-cell">
    <span class="stat-value"><bdi><span dir="ltr">${ar(countBy("active"))}</span></bdi></span>
    <span class="stat-label">قيد التنفيذ</span>
  </div>
  <div class="stat-cell">
    <span class="stat-value"><bdi><span dir="ltr">${ar(countBy("cancelled"))}</span></bdi></span>
    <span class="stat-label">ملغية</span>
  </div>
</div>

<h2 class="section-heading">التقييمات</h2>
<div class="card ratings-card">
  ${(() => {
    const pf = (S.data && S.data.profiles && S.data.profiles.merchant) || {};
    const rows = [
      ['تقييم المناديب', pf.from_party, ''],
      ['تقييم العملاء', pf.from_customers, ''],
      ['التقييم المجمع', pf.combined, ' aggregate'],
    ];
    return rows.map(([label, cell, cls]) => `<div class="rating-row${cls}">
    <span class="rating-title">${label}</span>
    <span class="rating-value">${cell && cell.count ? starsGlyphs(cell.avg) : '<bdi><span dir="ltr">—</span></bdi>'}</span>
    <span class="rating-count"><bdi><span dir="ltr">(${ar((cell && cell.count) || 0)} تقييم)</span></bdi></span>
  </div>`).join('');
  })()}
</div>

<div class="card settings-card">
  <div class="setting-row">
    <svg class="row-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10 5 4h14l2 6M4 10v10h16V10M3 10h18M8 10v4h4v-4"></path></svg>
    <div class="row-copy">
      <span class="row-title">بيانات المتجر</span>
      <span class="row-description">بيانات النشاط، منطقة العمل، وبيانات التواصل</span>
    </div>
    <svg class="chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"></path></svg>
  </div>

  <div class="settlement-section">
    <div class="settlement-heading">
      <svg class="row-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="5" width="19" height="14" rx="2"></rect><path d="M3 9h18M16 14h2"></path></svg>
      <div class="row-copy">
        <span class="row-title">طرق التسوية</span>
        <span class="row-description">طرق استلام مستحقاتك</span>
      </div>
    </div>
    <div class="settlement-chips" id="payoutChips">${payoutChips()}</div>
    <div style="margin-top:10px">
      <div class="field"><label>طريقة الاستلام</label>
        <select id="poMethod">
          <option value="vodafone">فودافون كاش</option>
          <option value="instapay">إنستا باي</option>
          <option value="bank">تحويل بنكي</option>
        </select>
      </div>
      <div class="field" style="margin-top:6px"><label>رقم المحفظة / الحساب</label><input id="poAccount" dir="ltr" placeholder="01xxxxxxxxx" value="${(S.payout && S.payout.account) || ''}" /></div>
      <button class="btn small" style="margin-top:6px;width:100%" id="poSave">حفظ طريقة الاستلام</button>
      <span class="hint">المستحقات بتتحول على الطريقة دي بعد التسويات. المنصة مش بتخصم من الرقم (قرار ٧٢).</span>
    </div>
  </div>

  <div class="setting-row language-row">
    <svg class="row-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"></circle><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18M5 6h14M5 18h14"></path></svg>
    <div class="row-copy"><span class="row-title">اللغة</span></div>
    <div class="inline-language">
      <span class="language-active">عربي</span>
      <span class="language-inactive"><bdi><span dir="ltr">EN</span></bdi></span>
    </div>
  </div>

  <div class="setting-row">
    <svg class="row-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"></path></svg>
    <div class="row-copy">
      <span class="row-title">الإشعارات</span>
      <span class="row-description">العروض، التفاوض، التسوية، والأخبار</span>
    </div>
    <svg class="chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"></path></svg>
  </div>

  <div class="setting-row">
    <svg class="row-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 13v-2a8 8 0 0 1 16 0v2M4 12H2v5h4v-5H4ZM20 12h2v5h-4v-5h2ZM18 18a6 6 0 0 1-6 3h-2"></path></svg>
    <div class="row-copy">
      <span class="row-title">الدعم والمساعدة</span>
      <span class="row-description">من <bdi><span dir="ltr">٨</span></bdi> ص لـ <bdi><span dir="ltr">١٢</span></bdi> م كل يوم</span>
    </div>
    <svg class="chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"></path></svg>
  </div>

  <div class="setting-row">
    <svg class="row-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3h10l5 5v13H5zM14 3v6h6M9 13h7M9 17h7"></path></svg>
    <div class="row-copy">
      <span class="row-title">الشروط والسياسات</span>
      <span class="row-description">شروط الاستخدام، الخصوصية، وسياسة الإلغاء</span>
    </div>
    <svg class="chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"></path></svg>
  </div>
</div>

<div class="card logout-card">
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 4H4v16h6M14 8l5 4-5 4M8 12h11"></path></svg>
  <span class="logout-label">تسجيل الخروج</span>
</div>
</div>

<nav class="bottom-nav">
  <div class="nav-item">
    <svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m3 11 9-8 9 8v10h-6v-7H9v7H3z"></path></svg>
    <span>الرئيسية</span>
  </div>
  <div class="nav-item">
    <svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linejoin="round"><path d="m12 2 9 5v10l-9 5-9-5V7z"></path><path d="m3 7 9 5 9-5M12 12v10"></path></svg>
    <span>الطلبات</span>
  </div>
  <div class="nav-item">
    <svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16v13H4zM7 7l3-4h4l3 4M8 12h8M8 16h5"></path></svg>
    <span>عروضي</span>
  </div>
  <div class="nav-item">
    <svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="15" rx="3"></rect><path d="M3 9h18M12 12v6M9 15h6"></path></svg>
    <span>محفظتي</span>
  </div>
  <div class="nav-item active">
    <svg class="filled" viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="7" r="4"></circle><path d="M4 21v-2a8 8 0 0 1 16 0v2z"></path></svg>
    <span>حسابي</span>
  </div>
</nav>
</div>
</div></div></div>`;
}

function merchantVerify() {
  const d = S.merchant.doc;
  const dr = S.merchant.docDraft || (S.merchant.docDraft = { shop_name: '', national_id: '', national_id_back: '', selfie: '' });
  const statusLine =
    d && d.status === 'pending'
      ? `<div class="card"><div class="card-head"><span class="card-title">طلبك قيد المراجعة</span><span class="chip">من ${d.submitted_at ? ar(new Date(d.submitted_at).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' })) : '—'}</span></div>
         <span class="hint">الدعم أو الإدارة بيراجعوا الطلب خلال ساعات الدعم، والنتيجة بتظهر هنا.</span></div>`
      : '';
  const inner = `
    <h2 class="page-title">توثيق الحساب</h2>
    <p class="page-sub">اختياري — بياخد شارة موثّق بس، ومش شرط لنشر الأوردر.</p>
    ${statusLine}
    <div class="card">
      <div class="field"><label>اسم المحل</label><input id="vshop" value="${d && d.status === 'pending' ? (d.shop_name || '') : dr.shop_name}" placeholder="اسم المحل زي ما هو في السجل" /></div>
      <div class="field">
        <label>البطاقة — وش</label>
        <label class="photo-pick" for="vnid">${ICON.camera}<span id="vnid-name">${dr.national_id ? 'اتضافت صورة' : 'اختار صورة'}</span></label>
        <input id="vnid" type="file" accept="image/*" style="display:none" />
      </div>
      <div class="field">
        <label>البطاقة — ضهر</label>
        <label class="photo-pick" for="vnidback">${ICON.camera}<span id="vnidback-name">${dr.national_id_back ? 'اتضافت صورة' : 'اختار صورة'}</span></label>
        <input id="vnidback" type="file" accept="image/*" style="display:none" />
      </div>
      <div class="field">
        <label>سيلفي</label>
        <label class="photo-pick" for="vselfie">${ICON.camera}<span id="vselfie-name">${dr.selfie ? 'اتضافت صورة' : 'اختار صورة'}</span></label>
        <input id="vselfie" type="file" accept="image/*" style="display:none" />
      </div>
      <span class="hint">الصور بتتحفظ مع الطلب وتظهر للدعم والإدارة بس.</span>
    </div>
    <button class="btn" id="sendVerify" disabled>ابعت طلب التوثيق</button>
    <div style="height:6px"></div>
    <button class="btn ghost" data-goto="account">رجوع</button>`;
  return shell(inner, 'account');
}

function bindVerify(root) {
  const dr = S.merchant.docDraft || (S.merchant.docDraft = { shop_name: '', national_id: '', national_id_back: '', selfie: '' });
  const shop = root.querySelector('#vshop');
  const btn = root.querySelector('#sendVerify');
  const sync = () => {
    if (btn) btn.disabled = !(String(dr.shop_name || '').trim() && dr.national_id && dr.national_id_back && dr.selfie);
  };
  if (shop)
    shop.addEventListener('input', () => {
      dr.shop_name = shop.value;
      sync();
    });
  const pick = (id, key) => {
    const inp = root.querySelector('#' + id);
    if (!inp) return;
    inp.addEventListener('change', () => {
      const f = inp.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        dr[key] = r.result;
        sync();
      };
      r.readAsDataURL(f);
    });
  };
  pick('vnid', 'national_id');
  pick('vnidback', 'national_id_back');
  pick('vselfie', 'selfie');
  // نص الزرار بيتغير لما الصورة تتختار (بدل «No file chosen» بتاعة المتصفح)
  ['vnid', 'vnidback', 'vselfie'].forEach((id) => {
    const inp = root.querySelector('#' + id);
    const name = root.querySelector('#' + id + '-name');
    if (inp && name)
      inp.addEventListener('change', () => {
        name.textContent = inp.files && inp.files[0] ? 'اتضافت صورة ✓' : 'اختار صورة';
      });
  });
  sync();
  if (btn)
    btn.addEventListener('click', async () => {
      try {
        await api('/api/merchant/docs', {
          shop_name: dr.shop_name,
          national_id: dr.national_id,
          national_id_back: dr.national_id_back,
          selfie: dr.selfie,
        });
        toast('طلب التوثيق اتبعت — مستني المراجعة');
        S.merchant.docDraft = { shop_name: '', national_id: '', national_id_back: '', selfie: '' };
        await loadMerchantDoc();
        S.merchant.view = 'account';
        renderMerchant();
      } catch (e) {
        toast(e.message, true);
      }
    });
}

function accountScreen(role) {
  const w = S.data.wallet ? (role === 'merchant' ? S.data.wallet.merchant : S.data.wallet.courier) : null;
  const st = S.settings || {};
  const inner = `
    <h2 class="page-title">حسابي</h2>
    <p class="page-sub">محفظتك وإعداداتك وسياسات المنصة.</p>

    <div class="card">
      <div class="card-head"><span class="card-title">المحفظة</span><span class="chip">${role === 'merchant' ? 'تاجر' : 'مندوب'}</span></div>
      <div style="font-size:22px;font-weight:900">${w ? money(w.balance) : '—'}</div>
      ${w && Number(w.locked) > 0 ? `<div class="kv"><span>محجوز لضمانات شغّالة</span><b>${money(w.locked)}</b></div>` : ''}
      ${S.data && S.data.flags && S.data.flags.wallet_enabled ? `<button class="btn ghost small" style="margin-top:8px" data-goto="wallet">عرض المحفظة</button>` : ''}
    </div>

    ${S.data.penalty ? `<div class="card" style="border-color:#e5b4b4;background:#fdf3f3">
      <div class="card-head"><span class="card-title">حسابك ${
        S.data.penalty.penalty_type === 'ban' ? 'محظور' : S.data.penalty.penalty_type === 'suspend' ? 'موقوف' : 'عليه إنذار'
      }</span><span class="chip red">${
        S.data.penalty.penalty_type === 'suspend' && S.data.penalty.penalty_until
          ? 'لحد ' + new Date(S.data.penalty.penalty_until).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' })
          : S.data.penalty.penalty_type === 'ban'
            ? 'لحد ما المدير يقرر'
            : 'إنذار'
      }</span></div>
      <div class="kv"><span>السبب</span><b>${S.data.penalty.penalty_reason || '—'}</b></div>
      <span class="hint">مفيش خصم مالي (قرار ٣٨). لو عندك اعتراض كلّم الدعم.</span>
    </div>` : ''}

    ${role === 'merchant' ? `<div class="card">
      <div class="card-head"><span class="card-title">دفتر العناوين</span><span class="chip">${ar((S.data.addresses || []).length)} عنوان</span></div>
      <span class="hint">عناوين الاستلام اللي بتظهر في إنشاء الأوردر، وواحد منهم افتراضي.</span>
      <button class="btn ghost small" style="margin-top:8px" data-goto="addresses">إدارة العناوين</button>
      <button class="btn ghost small" style="margin-top:8px" data-goto="customers">سجل العملاء</button>
    </div>` : ''}

    ${role === 'merchant' ? merchantVerifyCard() : ''}

    ${profileCard(role)}

    <div class="card">
      <div class="card-head"><span class="card-title">الإعدادات</span></div>
      <div class="kv"><span>اللغة</span><b>${st.lang === 'en' ? 'English' : 'العربية (الأساس)'}</b></div>
      <div class="chip-grid" style="margin-top:6px"><button class="chip-btn" data-set="lang">تبديل اللغة</button></div>
      <div class="kv" style="margin-top:10px"><span>إشعارات العروض والقبول</span>${toggleChip('notify_offers', st.notify_offers)}</div>
      <div class="kv"><span>إشعارات التفاوض والعرض المضاد</span>${toggleChip('notify_negotiation', st.notify_negotiation)}</div>
      <div class="kv"><span>إشعارات التسويات والنزاعات</span>${toggleChip('notify_settlements', st.notify_settlements)}</div>
      <div class="kv"><span>أخبار توصيلة</span>${toggleChip('notify_news', st.notify_news)}</div>
      <div class="kv" style="margin-top:10px"><span>إشعارات الويب (والتطبيق مقفول)</span><button class="btn ghost small" id="browserNotifBtn">${
        (() => {
          try {
            return localStorage.getItem('tz_browser_notif') === '1' ? 'مفعّلة — إيقاف' : 'تشغيل';
          } catch (e) {
            return 'تشغيل';
          }
        })()
      }</button></div>
      <span class="hint">بتوصلك على المتصفح حتى لو التطبيق مقفول أو التاب مقفول. جوه تطبيق الموبايل محتاجة نسخة الأندرويد.</span>
      <span class="hint">الإشعارات اللي بتتقفل مش بتتسجل خالص — مش بتتخزن وتتشال.</span>
    </div>

    <div class="card">
      <button class="btn ghost small" data-goto="faq">الدعم والأسئلة الشائعة</button>
      <button class="btn ghost small" style="margin-top:6px" data-goto="terms">الشروط والسياسات</button>
    </div>

    <button class="btn ghost" id="logout">تسجيل الخروج</button>
    <div style="height:6px"></div>`;
  return role === 'merchant' ? shell(inner, 'account') : courierShell(inner, 'account');
}

function staticPage(role, kind) {
  const faq = `
    <h2 class="page-title">الدعم والأسئلة الشائعة</h2>
    <p class="page-sub">إجابات سريعة على اللي بيتكرر.</p>
    <div class="card">
      <div class="kv"><span>المندوب مشي بالطرد؟</span><b>افتح الأوردر وكلّم الدعم</b></div>
      <div class="kv"><span>العميل مش عنده الكود؟</span><b>المندوب يسجّل المشكلة والدعم يأكد بالمكالمة</b></div>
      <div class="kv"><span>الضمان بيترجع إمتى؟</span><b>أول ما الدعم يأكد التسليم</b></div>
      <div class="kv"><span>الرصيد المحجوز</span><b>بيظهر في «محفظتي» مع الحركات</b></div>
    </div>
    <div class="card">
      <div class="card-label">التواصل</div>
      <div class="kv"><span>الدعم</span><b dir="ltr">support@tawseela.app</b></div>
      <div class="kv"><span>مواعيد</span><b>يوميًا ٩ص — ٩م</b></div>
      <span class="hint">أرقام الدعم الحقيقية تتحدد قبل الإطلاق — دي بيانات تجريبية.</span>
    </div>
    <button class="btn ghost" data-goto="account">رجوع</button>`;

  const terms = `
    <h2 class="page-title">الشروط والسياسات</h2>
    <p class="page-sub">النسخة المختصرة اللي بتظهر جوه التطبيق.</p>
    <div class="card">
      <div class="card-title" style="margin-bottom:6px">شروط الاستخدام</div>
      <p class="page-sub">توصيلة بتوصل الطرد من التاجر للمستلم عن طريق مندوب مستقل. الأوردر بيتقفل «مكتمل» بعد تأكيد التسليم، أو «مرتجع» بعد كود الإرجاع.</p>
    </div>
    <div class="card">
      <div class="card-title" style="margin-bottom:6px">سياسة الخصوصية</div>
      <p class="page-sub">موقع المندوب بيتشارك أثناء الرحلة بس، وبيظهر للتاجر ولصفحة تتبع المستلم. سجل الرحلات بيتحفظ ٩٠ يوم للإدارة.</p>
    </div>
    <div class="card">
      <div class="card-title" style="margin-bottom:6px">سياسة الإلغاء</div>
      <p class="page-sub">المندوب مسؤول عن الطرد من لحظة الاستلام لحد التسليم. مفيش تعويض أو خصم بيفرضه التطبيق في النسخة الحالية — التسوية بين التاجر والمندوب بره التطبيق.</p>
    </div>
    <button class="btn ghost" data-goto="account">رجوع</button>`;

  const inner = kind === 'faq' ? faq : terms;
  return role === 'merchant' ? shell(inner, 'account') : courierShell(inner, 'account');
}

// أرقام التقييم بتتعرض باللاتيني: الرقم ٥ في خط Cairo بيتشابه مع ٠
// متوسط التقييم بيتكتب بأرقام لاتينية جنب النجمة: الأرقام الهندية جنب النجمة بتتقرأ غلط
// (٤ بيتقرأ ٣ و٥ بيتقرأ ٠) — وده مش عدد نجوم نقدر نرسمه، فبنكتب المتوسط نفسه بوضوح.

function ratingStarsRow(n) {
  return [1, 2, 3, 4, 5]
    .map((i) => `<button class="star-btn ${i <= n ? 'on' : ''}" data-star="${i}">★</button>`)
    .join('');
}

function parseTags(t) {
  try {
    const v = JSON.parse(t || '[]');
    return Array.isArray(v) ? v : [];
  } catch (e) {
    return [];
  }
}

// نجوم مرسومة بدل الرقم: ٥ و٤ بالهندي بيتقروا غلط كأنهم 0 و3 جنب نجمة
function starsGlyphs(n) {
  const v = Math.max(0, Math.min(5, Math.round(Number(n) || 0)));
  let out = '<span class="stars-inline" dir="ltr" style="letter-spacing:1px">';
  for (let i = 1; i <= 5; i++) out += `<span style="color:${i <= v ? '#CB8E02' : '#d8cdb4'}">★</span>`;
  return out + '</span>';
}

function ratingCard(state, role) {
  if (!state) return '';
  const toLabel = role === 'merchant' ? 'المندوب' : 'التاجر';
  const toLabelLi = role === 'merchant' ? 'للمندوب' : 'للتاجر';
  const draft = S.rateDraft || { stars: 0, tags: [] };

  if (state.mine) {
    const tags = parseTags(state.mine.tags);
    return `<div class="card">
      <div class="card-head"><span class="card-title">تقييمك ${toLabelLi}</span><span class="chip green">${starsGlyphs(state.mine.stars)}</span></div>
      ${tags.length ? `<div class="chip-grid" style="margin-top:6px">${tags.map((t) => `<span class="chip">${t}</span>`).join('')}</div>` : ''}
      ${state.mine.comment ? `<div class="hint" style="margin-top:6px">«${state.mine.comment}»</div>` : ''}
      <div class="kv" style="margin-top:6px"><span>تقييم ${toLabel} ليك</span><b>${
        state.theirs ? starsGlyphs(state.theirs.stars) : state.theirs_pending ? 'مخفي لحد ما تكتب تقييمك' : 'لسه مقيّمش'
      }</b></div>
    </div>`;
  }

  if (!state.can_rate) {
    return `<div class="card"><div class="card-head"><span class="card-title">التقييم</span></div>
      <span class="hint">نافذة التقييم ٣ أيام من إغلاق الأوردر — قفلت.</span></div>`;
  }

  return `<div class="card">
    <div class="card-head"><span class="card-title">قيّم ${toLabel}</span><span class="chip">نافذة ٣ أيام</span></div>
    <div class="stars-row">${ratingStarsRow(draft.stars)}</div>
    <div class="chip-grid" style="margin-top:8px">${(state.tags || [])
      .map((t) => `<button class="chip-btn ${draft.tags.includes(t) ? 'on' : ''}" data-tag="${t}">${t}</button>`)
      .join('')}</div>
    <div class="field" style="margin-top:8px"><textarea id="rateComment" placeholder="تعليق (اختياري)">${draft.comment || ''}</textarea></div>
    <button class="btn" id="sendRating" data-role="${role}">ابعت التقييم</button>
    <span class="hint">النجوم إلزامية — الوسوم والتعليق اختياريين. تقييمك وتقييم الطرف التاني بيتكشفوا مع بعض.</span>
  </div>`;
}

function bindShared(root, role) {
  const rerender = () => (role === 'merchant' ? renderMerchant() : renderCourier());
  root.querySelectorAll('[data-sup]').forEach((n) =>
    n.addEventListener('click', async () => {
      const id = n.dataset.sup;
      const note = ((root.querySelector('#supNote-' + id) || {}).value || '').trim();
      if (!note) return toast('اكتب المشكلة الأول', true);
      try {
        await api(`/api/orders/${id}/support-ticket`, { note });
        toast('تذكرة الدعم اتفتحت — الدعم هيتواصل معاك');
        rerender();
      } catch (e) {
        toast(e.message, true);
      }
    })
  );
  const setView = (v) => {
    if (role === 'merchant') S.merchant.view = v;
    else S.courier.view = v;
  };
  const bl = root.querySelector('#bell');
  if (bl)
    bl.addEventListener('click', async () => {
      await loadNotifs();
      setView('notifications');
      rerender();
      try {
        await api('/api/notifications/bell-seen', {});
        S.notif.bell = 0;
        rerender();
      } catch (e) {
        /* العدّاد بيفضل زي ما هو لو السيرفر ما استجابش */
      }
    });
  root.querySelectorAll('[data-notif-read]').forEach((n) =>
    n.addEventListener('click', async () => {
      await api(`/api/notifications/${n.dataset.notifRead}/read`, {});
      await loadNotifs();
      rerender();
    })
  );
  root.querySelectorAll('[data-notif-del]').forEach((n) =>
    n.addEventListener('click', async (ev) => {
      ev.stopPropagation();
      await api(`/api/notifications/${n.dataset.notifDel}`, {}, 'DELETE');
      await loadNotifs();
      rerender();
    })
  );
  const ra = root.querySelector('#readAll');
  if (ra)
    ra.addEventListener('click', async () => {
      await api('/api/notifications/read-all', {});
      await loadNotifs();
      rerender();
    });
  const lo = root.querySelector('#logout');
  if (lo)
    lo.addEventListener('click', async () => {
      await api('/api/auth/logout', {});
      location.reload();
    });
  root.querySelectorAll('[data-star]').forEach((n) =>
    n.addEventListener('click', () => {
      S.rateDraft = S.rateDraft || { stars: 0, tags: [] };
      S.rateDraft.stars = Number(n.dataset.star);
      root.querySelectorAll('[data-star]').forEach((m) => m.classList.toggle('on', Number(m.dataset.star) <= S.rateDraft.stars));
    })
  );
  root.querySelectorAll('[data-tag]').forEach((n) =>
    n.addEventListener('click', () => {
      S.rateDraft = S.rateDraft || { stars: 0, tags: [] };
      const t = n.dataset.tag;
      const i = S.rateDraft.tags.indexOf(t);
      if (i >= 0) S.rateDraft.tags.splice(i, 1);
      else S.rateDraft.tags.push(t);
      n.classList.toggle('on');
    })
  );
  const sr = root.querySelector('#sendRating');
  if (sr)
    sr.addEventListener('click', async () => {
      const d = S.rateDraft || { stars: 0, tags: [] };
      if (!d.stars) return toast('اختار عدد النجوم الأول', true);
      const orderId = role === 'merchant' ? S.merchant.orderId : S.courier.orderId;
      const box = root.querySelector('#rateComment');
      try {
        await api(`/api/orders/${orderId}/rating`, { stars: d.stars, tags: d.tags, comment: box ? box.value : '' });
        S.rateDraft = { stars: 0, tags: [] };
        await refresh();
        toast('تقييمك اتسجل');
      } catch (e) {
        toast(e.message, true);
      }
    });
  root.querySelectorAll('[data-negotiate]').forEach((n) =>
    n.addEventListener('click', () => { S.merchant.view = 'negotiation'; renderMerchant(); })
  );
  root.querySelectorAll('[data-focus-counter]').forEach((n) =>
    n.addEventListener('click', () => { const i = document.querySelector('.counter-input'); if (i) { i.focus(); i.select && i.select(); } })
  );
  root.querySelectorAll('[data-open-customer]').forEach((n) =>
    n.addEventListener('click', () => { S.merchant.customerId = Number(n.dataset.openCustomer); S.merchant.customerData = null; S.merchant.view = 'customer'; renderMerchant(); })
  );
  root.querySelectorAll('[data-addr-save]').forEach((n) =>
    n.addEventListener('click', async () => {
      const label = ((document.getElementById('paLabel') || {}).value || '').trim();
      const text = ((document.getElementById('paText') || {}).value || '').trim();
      if (!label || !text) return toast('اسم المكان والعنوان مطلوبين', true);
      // بند ١٣١: الإحداثيات اللي اتأكدت على الخريطة بتتحفظ مع العنوان
      const lat = (document.getElementById('paLat') || {}).value || null;
      const lng = (document.getElementById('paLng') || {}).value || null;
      // بند ١٢٧: نفس الفورم بيخدم دفتر عناوين التاجر وعناوين العميل
      const forCustomer = S.merchant.addrCustomer || null;
      try {
        if (forCustomer) {
          await api('/api/customers/' + forCustomer + '/addresses', {
            label, address_text: text,
            lat: lat ? Number(lat) : undefined, lng: lng ? Number(lng) : undefined
          });
          S.merchant.addrCustomer = null;
          S.merchant.customerId = forCustomer;
          S.merchant.view = 'customer';
          await refresh();
          await loadCustomer();
          toast('العنوان اتضاف للعميل');
          return;
        }
        await api('/api/addresses', { label, address_text: text, lat: lat ? Number(lat) : undefined, lng: lng ? Number(lng) : undefined });
        await refresh();
        S.merchant.view = 'addresses';
        renderMerchant();
        toast('العنوان اتحفظ');
      } catch (e) { toast(e.message, true); }
    })
  );
  const bsh = root.querySelector('#backShip');
  if (bsh) bsh.addEventListener('click', () => { S.merchant.view = 'ship'; renderMerchant(); });
  root.querySelectorAll('[data-pick]').forEach((n) =>
    n.addEventListener('click', () => {
      const c = (S.data.customers || []).find((x) => x.id === Number(n.dataset.pick));
      if (!c) return;
      S.merchant.draft.customer = c;
      S.merchant.draft.drop.name = c.name;
      S.merchant.draft.drop.phone = c.phone;
      S.merchant.draft.drop.address = c.address || c.address_text || S.merchant.draft.drop.address;
      S.merchant.view = 'addr';
      renderMerchant();
    })
  );
  root.querySelectorAll('[data-open-codes]').forEach((n) =>
    n.addEventListener('click', () => { S.merchant.view = 'codes'; renderMerchant(); })
  );
  root.querySelectorAll('[data-resubmit]').forEach((n) =>
    n.addEventListener('click', async () => {
      const id = Number(n.dataset.resubmit);
      const declared = root.querySelector('#rv-declared');
      const note = root.querySelector('#rv-note');
      const out = await api(`/api/orders/${id}/resubmit`, {
        declared_value: declared ? declared.value : undefined,
        notes: note && note.value ? note.value : undefined,
      });
      if (out && out.error) { alert(out.error); return; }
      await refresh();
      S.merchant.view = 'detail';
      renderMerchant();
    })
  );
  root.querySelectorAll('[data-goto]').forEach((n) =>
    n.addEventListener('click', async () => {
      const v = n.dataset.goto;
      if (v === 'wallet') await loadWallet();
      if (v === 'account') await loadSettings();
      if (v === 'verify') await loadMerchantDoc();
      setView(v);
      rerender();
    })
  );
  root.querySelectorAll('[data-set]').forEach((n) =>
    n.addEventListener('click', async () => {
      const key = n.dataset.set;
      const cur = S.settings || {};
      let patch;
      if (key === 'lang') patch = { lang: cur.lang === 'ar' ? 'en' : 'ar' };
      else patch = { [key]: Number(cur[key]) ? 0 : 1 };
      try {
        const r = await api('/api/settings', patch, 'PATCH');
        S.settings = r.settings;
        if (key === 'lang' && r.settings.lang === 'en')
          toast('الواجهة عربي في النسخة دي — التفضيل اتسجل والترجمة لسه مش مبنية');
        rerender();
      } catch (e) {
        toast(e.message, true);
      }
    })
  );
}

function walletBody(w) {
  if (!w) return '<div class="empty">مفيش محفظة</div>';
  const txs = w.txs.length
    ? w.txs
        .map(
          (t) =>
            `<div class="kv"><span>${t.note || t.type}</span><b dir="ltr" style="color:${t.direction === 'in' ? 'var(--green)' : 'var(--red)'}">${t.direction === 'in' ? '+' : '−'}${money(t.amount)}</b></div>`
        )
        .join('')
    : '<div class="hint">مفيش حركات لسه.</div>';
  const cash = w.cash_collected;
  return `<div class="card">
      <div class="card-label">الرصيد المتاح</div>
      <div style="font-size:26px;font-weight:900">${money(w.balance)}</div>
      <div class="kv"><span>محجوز لضمانات شغّالة</span><b>${money(w.locked)}</b></div>
      ${cash === undefined ? '' : `<div class="kv"><span>كاش معاك من المستلم</span><b>${money(cash)}</b></div>
      <span class="hint">تحصيل من الأوردرات المكتملة (COD + الأجرة) — كاش بره المحفظة ومش محسوب في الرصيد.</span>`}
    </div>
    <div class="card">
      <div class="card-head"><span class="card-title">شحن وسحب</span><span class="chip gray">محاكاة</span></div>
      <div class="row2">
        <div class="field"><label>شحن (ج)</label><input id="topupAmt" type="text" inputmode="decimal" placeholder="١٠٠" /></div>
        <button class="btn small" id="topupGo" style="align-self:end">شحن الرصيد</button>
      </div>
      <div class="row2" style="margin-top:8px">
        <div class="field"><label>سحب (ج)</label><input id="wdAmt" type="text" inputmode="decimal" placeholder="٥٠" /></div>
        <button class="btn ghost small" id="wdGo" style="align-self:end">طلب سحب</button>
      </div>
      ${(S.data.myWithdrawals || []).length ? `<div style="border-top:1px dashed #f0e9dd;margin-top:9px;padding-top:7px"><div class="card-label" style="margin-bottom:5px">طلبات السحب</div>${(S.data.myWithdrawals || []).map((x) => `<div class="kv"><span>${money(x.amount)}</span><b><span class="chip ${x.status === 'approved' ? 'green' : x.status === 'rejected' ? 'red' : 'blue'}">${x.status === 'approved' ? 'اتوافق' : x.status === 'rejected' ? 'اترفض' : 'بانتظار الدعم'}</span></b></div>`).join('')}</div>` : ''}
    </div>
    <div class="card">
      <div class="card-head"><span class="card-title">آخر الحركات</span><span class="chip">${ar(w.txs.length)}</span></div>
      ${txs}
    </div>`;
}

function merchantWallet() {
  const w = S.data.wallet ? S.data.wallet.merchant : null;
  return shell(
    `<h2 class="page-title">المحفظة</h2>
     <p class="page-sub">محاكاة محفظة داخلية — مفيش بوابة دفع حقيقية في النسخة دي.</p>
     ${walletBody(w)}`,
    'account'
  );
}

function wMoney(v) { return arGroup(v) + ' جنيه'; }

function wTime(t) {
  try { return new Date(t).toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' }); } catch (e) { return ''; }
}

function wRow(icon, title, detail, value, tone) {
  return `<div class="data-row">
      <span class="row-icon"><svg viewBox="0 0 24 24"><use href="#${icon}"></use></svg></span>
      <div class="row-main"><div class="row-title">${title}</div>${detail ? `<div class="row-detail">${detail}</div>` : ''}</div>
      <span class="wallet-value ${tone || ''}">${value}</span>
    </div>`;
}

function courierWallet() {
  const w = S.data.wallet ? S.data.wallet.courier : null;
  if (!w) return shell(`<h1 class="page-title">محفظتي</h1><div class="card rows-card"><div class="data-row"><div class="row-main"><div class="row-title">مفيش محفظة لسه</div></div></div></div>`, 'account', '15');
  const cash = w.cash_collected;
  const txs = (w.txs || []).slice(0, 8).map((t) =>
    wRow(t.direction === 'in' ? 'check' : 'clock', t.note || (t.type === 'topup' ? 'شحن رصيد' : t.type === 'withdraw' ? 'طلب سحب' : t.type), wTime(t.created_at || t.at), `${t.direction === 'in' ? '+' : '−'}<bdi dir="ltr">${arGroup(t.amount)}</bdi> جنيه`, t.direction === 'in' ? 'in' : 'out')
  ).join('');
  const wds = (S.data.myWithdrawals || []).map((x) =>
    wRow(x.status === 'approved' ? 'check' : x.status === 'rejected' ? 'info' : 'clock', wMoney(x.amount), x.status === 'approved' ? 'اتوافق' : x.status === 'rejected' ? 'اترفض' : 'بانتظار الدعم', x.status === 'approved' ? 'تم' : '—', x.status === 'approved' ? 'in' : '')
  ).join('');
  return shell(
    `<h1 class="page-title">محفظتي</h1>
     <div class="card wallet-hero">
       <div class="wallet-label">الرصيد المتاح</div>
       <div class="wallet-amount">${wMoney(w.balance)}</div>
       <div class="wallet-note">الرصيد المحجوز بيرجعلك بعد تأكيد التسليم.</div>
     </div>
     <section class="section">
       <h2 class="section-heading">الأرباح والتحصيل</h2>
       <div class="card rows-card">
         ${wRow('check', 'محجوز لضمانات شغّالة', 'بيرجع بعد التسليم', wMoney(w.locked))}
         ${cash === undefined ? '' : wRow('store', 'كاش معاك من المستلم', 'كاش بره المحفظة، مش محسوب في الرصيد', wMoney(cash), 'cash')}
       </div>
     </section>
     <section class="section">
       <h2 class="section-heading">شحن وسحب</h2>
       <div class="card rows-card wallet-actions">
         <div class="wallet-field"><label>شحن (ج)</label><input id="topupAmt" class="pb-input" type="text" inputmode="decimal" placeholder="١٠٠" /></div>
         <button class="btn small" id="topupGo">شحن الرصيد</button>
         <div class="wallet-field"><label>سحب (ج)</label><input id="wdAmt" class="pb-input" type="text" inputmode="decimal" placeholder="٥٠" /></div>
         <button class="btn ghost small" id="wdGo">طلب سحب</button>
       </div>
     </section>
     ${wds ? `<section class="section"><h2 class="section-heading">طلبات السحب</h2><div class="card rows-card">${wds}</div></section>` : ''}
     <section class="section">
       <h2 class="section-heading">آخر الحركات</h2>
       <div class="card rows-card">${txs || `<div class="data-row"><div class="row-main"><div class="row-title">مفيش حركات لسه</div></div></div>`}</div>
     </section>`,
    'account',
    '15'
  );
}

function bindWallet(root) {
  const t = root.querySelector('#topupGo');
  if (t)
    t.addEventListener('click', async () => {
      const raw = toLatin((root.querySelector('#topupAmt') || {}).value || '').replace(/٫/g, '.');
      const amount = Number(raw.replace(/[^\d.]/g, ''));
      if (!amount) return toast('اكتب مبلغ', true);
      try {
        await api('/api/wallet/topup', { amount });
        await refresh();
        renderMerchant();
        renderCourier();
        toast('الرصيد اتشحن');
      } catch (e) {
        toast(e.message, true);
      }
    });
  const wd = root.querySelector('#wdGo');
  if (wd)
    wd.addEventListener('click', async () => {
      const raw = toLatin((root.querySelector('#wdAmt') || {}).value || '').replace(/٫/g, '.');
      const amount = Number(raw.replace(/[^\d.]/g, ''));
      if (!amount) return toast('اكتب مبلغ', true);
      try {
        await api('/api/wallet/withdraw', { amount });
        await refresh();
        renderMerchant();
        renderCourier();
        toast('طلب السحب اتبعت للدعم');
      } catch (e) {
        toast(e.message, true);
      }
    });
}

function money2(v) { return arGroup(v) + ' ج'; }

function minutesLeft(iso) {
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return 'انتهت';
  return ar(Math.ceil(ms / 60000)) + ' دقيقة';
}

function offerActions(offer) {
  return `<div style="display:flex;gap:6px;margin-top:8px">
    <button class="btn small" data-accept-offer="${offer.id}">قبول ${money2(offer.price)}</button>
    <button class="btn ghost small" data-counter-open="${offer.id}">عرض مضاد</button>
    <button class="btn ghost small" data-reject-offer="${offer.id}">رفض</button>
  </div>
  <div id="cnt-${offer.id}" hidden style="margin-top:8px">
    <div class="field"><input id="cntp-${offer.id}" type="text" inputmode="decimal" placeholder="السعر الجديد" /></div>
    <button class="btn small" style="margin-top:6px" data-counter-send="${offer.id}">ابعت العرض المضاد</button>
  </div>`;
}

function courierDetail() {
  const o = S.data.available.find((x) => x.id === S.courier.orderId) || S.data.courierOrders.find((x) => x.id === S.courier.orderId);
  if (!o) {
    S.courier.view = 'available';
    return courierAvailable();
  }
  // لو الأوردر في مرحلة إرجاع، شاشة التفاصيل بتفتح نموذج كود الإرجاع على طول
  if (o.status === 'returning') {
    S.courier.view = 'return';
    return courierReturn();
  }
  // أوردر متعيّن/في الطريق/مستني الدعم: يفتح الرحلة بأزرارها، مش تفاصيل قراءة بس
  if (['assigned', 'on_way', 'pending_support'].includes(o.status)) {
    S.courier.view = 'trip';
    return courierTrip();
  }
  if (o.status === 'disputed') {
    return courierShell(
      `<h2 class="page-title">الأوردر في نزاع</h2>
       <p class="page-sub">${o.number}</p>
       ${courierCard(o, false)}
       <div class="notice">الدعم بيفحص النزاع بالأدلة — الشات والتذكرة متاحين تحت، ومفيش إجراء مطلوب منك دلوقتي.</div>
       <button class="btn ghost" id="openChatC">الشات مع التاجر</button>
       ${supportCard(o)}
       <button class="btn ghost" data-back-c="1">رجوع</button>`,
      'mine'
    );
  }
  const offers = S.courier.offers || [];
  const mine = offers.filter((x) => x.side === 'courier');
  const open = offers.find((x) => x.status === 'pending') || null;
  const myOpenCourier = mine.find((x) => x.status === 'pending') || null;
  const merchantCounter = open && open.side === 'merchant' ? open : null;

  let action = '';
  if (o.status === 'published' || o.status === 'offers') {
    if (merchantCounter) {
      action = `<div class="card">
        <div class="card-head"><span class="card-title">عرض من التاجر</span><span class="chip red">بانتظار ردك · ${minutesLeft(merchantCounter.expires_at)}</span></div>
        <div class="kv"><span>السعر</span><b>${money2(merchantCounter.price)}</b></div>
        ${offerActions(merchantCounter)}
      </div>`;
    } else if (myOpenCourier) {
      action = `<div class="card">
        <div class="card-head"><span class="card-title">عرضك</span><span class="chip">بانتظار رد التاجر · ${minutesLeft(myOpenCourier.expires_at)}</span></div>
        <div class="kv"><span>السعر</span><b>${money2(myOpenCourier.price)}</b></div>
        ${myOpenCourier.eta_min ? `<div class="kv"><span>زمن الوصول</span><b>${ar(myOpenCourier.eta_min)} دقيقة</b></div>` : ''}
      </div>`;
    } else {
      const used = mine.filter((x) => x.status !== 'withdrawn').length;
      action = `<div class="card">
        <div class="card-head"><span class="card-title">قدّم عرض</span><span class="card-label">${ar(used)} من ٥ عروض</span></div>
        <div class="row2">
          <div class="field"><label>السعر (ج)</label><input id="offerPrice" type="text" inputmode="decimal" value="${arNum(o.suggested_price)}" /></div>
          <div class="field"><label>زمن الوصول (دقيقة)</label><input id="offerEta" type="text" inputmode="numeric" value="${arNum(o.duration_min)}" /></div>
        </div>
        <button class="btn" style="margin-top:9px" id="sendOffer">ابعت العرض</button>
        <div class="notice" style="margin-top:8px">العرض صالح ساعتين وبعدها بينسحب تلقائي (قرار ٦٧).</div>
      </div>`;
    }
  }

  return courierShell(
    `<h2 class="page-title">تفاصيل الأوردر</h2>
     <p class="page-sub">${o.number}</p>
     ${courierCard(o, false)}
     ${action}
     ${amountsCard(o)}
     ${o.status === 'completed' ? ratingCard(o.rating_state, 'courier') : ''}
     <button class="btn ghost" data-back-c="1">رجوع للمتاحة</button>
     <div style="height:6px"></div>`,
    'available'
  );
}

function currentTrip() {
  const active = ['assigned', 'on_way', 'pending_support'];
  const list = S.data.courierOrders || [];
  // لو المندوب فاتح أوردر معيّن، خلّي الرحلة الحالية هي هو — مش أول أوردر في القايمة
  if (S.courier.orderId) {
    const picked = list.find((o) => o.id === S.courier.orderId && active.includes(o.status));
    if (picked) return picked;
  }
  return list.find((o) => active.includes(o.status));
}

// قرار ٥٦: زرار الاتصال ولينك واتساب متاحين دايمًا — والنظام بيعد المحاولات بنفسه (مخفية عن المندوب)
function supportCard(o) {
  return `<div class="card">
    <div class="card-head"><span class="card-title">الدعم</span><span class="card-label">تذكرة مربوطة بالأوردر</span></div>
    <textarea id="supNote-${o.id}" maxlength="300" placeholder="اكتب المشكلة…" style="width:100%;min-height:52px;border:1px solid #e6dcc8;border-radius:10px;padding:8px;font-family:inherit"></textarea>
    <button class="btn ghost small" style="width:100%;margin-top:6px" data-sup="${o.id}">افتح تذكرة دعم</button>
    <span class="hint">التذكرة بتوصل للدعم مربوطو بالأوردر (قرار ٢٠٩) — ومش بتغير حالة الأوردر لوحدها.</span>
  </div>`;
}

function contactCard(o) {
  const phone = String(o.drop_phone || '');
  const wa = phone.replace(/[^0-9]/g, '').replace(/^0/, '20');
  return `<div class="card tight">
    <div class="card-head"><span class="card-title">التواصل مع العميل</span><span class="card-label">${o.drop_name}</span></div>
    <div class="row2">
      <button class="btn ghost small" data-call="customer" style="width:100%">اتصال بالعميل</button>
      <a class="btn ghost small" style="width:100%;display:block;text-align:center;text-decoration:none" target="_blank" rel="noopener"
         href="https://wa.me/${wa}" data-wa="1">واتساب</a>
    </div>
    <button class="btn ghost small" data-call="merchant" style="width:100%;margin-top:6px">اتصال بالتاجر</button>
  </div>`;
}

function courierTrip() {
  const o = currentTrip();
  if (!o) {
    S.courier.view = 'available';
    return courierAvailable();
  }
  if (o.status === 'pending_support') {
    S.courier.view = 'waiting';
    return courierWaiting();
  }
  if (o.status === 'on_way') {
    return courierShell(
      `<h2 class="page-title">الرحلة الحالية</h2>
       <p class="page-sub">${o.number} · في الطريق للعميل</p>
       ${contactCard(o)}
       ${courierCard(o, false)}
       <div class="card">
         <div class="card-head"><span class="card-title">تحديث الموقع</span><span class="card-label">${o.last_location ? 'آخر تحديث ' + timeOf(o.last_location.at) : 'لسه مفيش تحديث'}</span></div>
         <button class="btn ghost small" id="pingLoc" style="width:100%">ابعت موقعي الحالي</button>
         <div class="notice" style="margin-top:8px">في المنتج بيتبعت تلقائي كل ٥ دقايق أثناء الرحلة (قرار ٧١) — هنا زرار يدوي للمحاكاة.</div>
       </div>
       <button class="btn" id="toDeliver">وصلت — تسليم</button>
       ${o.arrived_at ? `<div class="notice" style="margin-top:6px">سجلت «وصلت» ${timeOf(o.arrived_at)}.</div>` : ''}
       ${
         o.unreachable_ok
           ? `<button class="btn ghost" id="cannotReach" style="margin-top:8px">مش قادر أوصل</button>`
           : ''
       }
       <button class="btn ghost" id="openChatC">الشات مع التاجر</button>
       <button class="btn ghost" id="toReturn">إرجاع الأوردر للتاجر</button>
       <div style="height:6px"></div>`,
      'mine'
    );
  }
  return courierShell(
    `<h2 class="page-title">تأكيد الاستلام من التاجر</h2>
     <p class="page-sub">${o.number}</p>
     ${courierCard(o, false)}
     <div class="card">
       <div class="field">
         <label>كود الاستلام (٦ أرقام) <span class="req">*</span></label>
         <input id="pickupCode" inputmode="numeric" maxlength="6" dir="ltr" placeholder="______" value="${S.courier.code}" />
         <span class="hint">الكود من التاجر عند الاستلام.</span>
       </div>
       <button class="btn ghost" style="margin-top:8px" id="scanPickup">مسح QR بدل الكتابة</button>
       <div class="card-head" style="margin-top:10px"><span class="card-title">صورة الشحنة</span><span class="card-label">اختياري (قرار ٢٤)</span></div>
       <label class="photo-pick" for="pickupPhoto">${ICON.camera}<span>${S.courier.pickupPhoto ? 'اتضافت صورة' : 'إضافة صورة'}</span></label>
       <input id="pickupPhoto" type="file" accept="image/*" style="display:none" />
       <button class="btn ghost" style="margin-top:8px" id="openChatC">الشات مع التاجر</button>
       <div style="border-top:1px dashed #f0e9dd;margin-top:10px;padding-top:10px">
         <div class="card-label" style="margin-bottom:5px">كود الاستلام فشل؟ (قرار ١١٠)</div>
         <textarea id="pickupReason" maxlength="200" placeholder="اكتب سبب التأكيد اليدوي…" style="width:100%;min-height:52px;border:1px solid #e6dcc8;border-radius:10px;padding:8px;font-family:inherit"></textarea>
         <button class="btn ghost small" id="askSupportPickup" style="margin-top:6px">اطلب تأكيد الدعم للاستلام</button>
       </div>
       <button class="btn" style="margin-top:10px" id="confirmPickup">تأكيد الاستلام</button>
       <div style="border-top:1px dashed #f0e9dd;margin-top:10px;padding-top:10px">
         <div class="card-label" style="margin-bottom:5px">التاجر غايب؟ (بند ١٠٠/٢٠٣)</div>
         ${absentBlock(o)}
       </div>
       <div style="border-top:1px dashed #f0e9dd;margin-top:10px;padding-top:10px">
         <div class="card-label" style="margin-bottom:5px">إلغاء بعد القبول (قرار ٩٩)</div>
         <button class="btn ghost small" style="width:100%" id="cCancelOpen">إلغاء الأوردر</button>
         <div id="cCancelBox" hidden style="margin-top:8px">
           <textarea id="cCancelReason" maxlength="200" placeholder="اكتب سبب الإلغاء…" style="width:100%;min-height:52px;border:1px solid #e6dcc8;border-radius:10px;padding:8px;font-family:inherit"></textarea>
           <button class="btn small" style="width:100%;margin-top:6px" id="cCancelGo">تأكيد الإلغاء</button>
         </div>
         <div class="notice" style="margin-top:6px">الإلغاء بعد القبول بيتسجل، والأوردر بيرجع للسوق بأولوية. ٣ إلغاءات في الأسبوع = إيقاف ٤٨ ساعة.</div>
       </div>
     </div>
     <div style="height:6px"></div>`,
    'mine'
  );
}

function chatScreen(role) {
  const o = role === 'merchant' ? merchantCurrentOrder() : currentTrip();
  if (!o) return role === 'merchant' ? merchantList() : courierAvailable();
  const msgs = S.chat.items || [];
  const rows = msgs.length
    ? msgs
        .map((m) => {
          const mine = (role === 'merchant' && m.sender === 'merchant') || (role === 'courier' && m.sender === 'courier');
          const voice = m.kind === 'voice';
          return `<div class="chat-row ${mine ? 'mine' : ''}">
            <div class="chat-bubble">
              ${voice ? `<audio controls src="${m.body}" style="max-width:190px"></audio>` : `<span>${m.body}</span>`}
              <div class="chat-meta">${timeOf(m.at)}${m.masked ? ' · اتجب رقم' : ''}</div>
            </div>
          </div>`;
        })
        .join('')
    : `<div class="empty">${ICON.empty}<div>مفيش رسائل لسه.<br>ابدأ الكلام مع ${role === 'merchant' ? 'المندوب' : 'التاجر'}.</div></div>`;
  const inner = `
    <h2 class="page-title">الشات</h2>
    <p class="page-sub">${o.number}${S.chat.locked ? ' · أرقام الموبايل بتتحجب قبل القبول (قرار ٢٧)' : ''}</p>
    <div class="card" style="max-height:52vh;overflow:auto">${rows}</div>
    <div class="card">
      <div class="field"><input id="chatInput" placeholder="اكتب رسالة…" /></div>
      <div class="row2" style="margin-top:8px">
        <button class="btn small" id="chatSend">إرسال</button>
        <button class="btn ghost small" id="chatVoice">🎙️ رسالة صوتية (٦٠ ثانية)</button>
      </div>
      <div id="recState" class="hint"></div>
    </div>
    <button class="btn ghost" data-back-chat="1">رجوع</button>
    <div style="height:6px"></div>`;
  return role === 'merchant' ? shell(inner, 'list') : courierShell(inner, 'mine');
}

function merchantCurrentOrder() {
  return (S.data.merchantOrders || []).find((x) => x.id === S.merchant.orderId) || null;
}

async function openChat(role) {
  const o = role === 'merchant' ? merchantCurrentOrder() : currentTrip();
  if (!o) return;
  try {
    const r = await api('/api/orders/' + o.id + '/messages');
    S.chat = { items: r.messages || [], locked: r.locked };
  } catch (e) {
    S.chat = { items: [], locked: false };
  }
  if (role === 'merchant') S.merchant.view = 'chat';
  else S.courier.view = 'chat';
  role === 'merchant' ? renderMerchant() : renderCourier();
}

function courierDeliverCode() {
  const o = currentTrip();
  if (!o) return courierAvailable();
  return courierShell(
    `<h2 class="page-title">تسليم الأوردر</h2>
     <p class="page-sub">${o.number} · ${o.drop_name}</p>
     ${courierCard(o, false)}
     <div class="card">
       <div class="field">
         <label>كود التسليم (٦ أرقام) <span class="req">*</span></label>
         <input id="deliverCode" inputmode="numeric" maxlength="6" dir="ltr" placeholder="______" value="${S.courier.deliverCode || ''}" />
         <span class="hint">الكود من المستلم — أو خليه يمسح الـQR من صفحة التتبع.</span>
       </div>
       <button class="btn ghost" style="margin-top:8px" id="scanDeliver">مسح QR بدل الكتابة</button>
     </div>
     <div class="card">
       <div class="card-head"><span class="card-title">توقيع المستلم</span><span class="card-label">اختياري</span></div>
       <canvas id="sigPad" width="600" height="200" style="width:100%;height:150px;border:1px dashed #e6dcc8;border-radius:12px;background:#fffdf8;touch-action:none;display:block"></canvas>
       <button class="btn ghost small" id="sigClear" style="margin-top:6px">مسح التوقيع</button>
     </div>
     <button class="btn" id="confirmDeliverCode">تأكيد التسليم</button>
     <button class="btn ghost" id="toNoCode" style="margin-top:8px">مش قادر أسلّم بالكود</button>
     <div style="height:6px"></div>`,
    'mine'
  );
}

function courierDeliver() {
  const o = currentTrip();
  if (!o) return courierAvailable();
  const len = (S.courier.text || '').length;
  return courierShell(
    `<h2 class="page-title">التسليم من غير كود</h2>
     <p class="page-sub">${o.number} · ${o.drop_name}</p>

     <div class="notice blue">المسار ده للتسليم من غير كود — الدعم بيتأكد بمكالمة للعميل قبل ما الأوردر يتقفل.</div>

     <div class="card">
       <div class="card-head">
         <span class="card-title">المشكلة اللي حصلت <span class="req">*</span></span>
         <span class="chip red">إجباري</span>
       </div>
       <div class="field">
         <textarea id="problem" maxlength="300" placeholder="اكتب المشكلة بنفسك…">${S.courier.text || ''}</textarea>
         <div class="counter"><span id="count">${ar(len)}</span> من ٣٠٠</div>
         <span class="hint">الخانة إجبارية — الزرار بيفتح بعد ما تكتب.</span>
       </div>
     </div>

     <div class="card">
       <div class="card-head"><span class="card-title">صورة</span><span class="card-label">اختياري</span></div>
       <label class="photo-pick" for="deliverPhoto">${ICON.camera}<span>${S.courier.photo ? 'اتضافت صورة' : 'إضافة صورة'}</span></label>
       <input id="deliverPhoto" type="file" accept="image/*" style="display:none" />
     </div>

     <div class="card">
       <div class="card-head"><span class="card-title">موقعك وقت التسليم</span><span class="card-label">اختياري</span></div>
       ${S.courier.pos
         ? `<div class="kv"><span>الموقع</span><b dir="ltr">${Number(S.courier.pos.lat).toFixed(5)}, ${Number(S.courier.pos.lng).toFixed(5)}</b></div>
            <span class="hint">الموقع هيتسجل مع التسليم كدليل. لو مش دقيق، اضغط التحديث.</span>
            <button class="btn ghost small" style="margin-top:6px;width:100%" id="usePosDeliver">تحديث الموقع</button>`
         : `<span class="hint">مفيش موقع متسجل. التسليم من غير كود مش بيشترط موقع (قرار ١٩٢)، بس تسجيله بيقوي الدليل.</span>
            <button class="btn ghost small" style="margin-top:6px;width:100%" id="usePosDeliver">ابعت موقعي الحالي</button>`}
     </div>

     <button class="btn" id="confirmDeliver" ${len ? '' : 'disabled'}>تأكيد التسليم</button>
     <div style="height:6px"></div>`,
    'mine'
  );
}

function courierReturn() {
  const o = currentTrip() || S.data.courierOrders.find((x) => x.status === 'returning');
  if (!o) return courierAvailable();
  return courierShell(
    `<h2 class="page-title">إرجاع الطرد للتاجر</h2>
     <p class="page-sub">${o.number}</p>
     ${o.return_approved_at ? `<div class="kv"><span>التاجر وافق على استلام المرتجع</span><b>${timeOf(o.return_approved_at)}</b></div>` : `<div class="notice">التاجر لسه ماوافقش على استلام المرتجع — كود الإرجاع بيوصلك بعد موافقته.</div>`}
     <div class="notice">الإرجاع بيقفل الأوردر «مرتجع» بعد ما التاجر يديك كود الإرجاع (قرار ٤٨/١١٠).</div>
     <div class="card">
       <div class="field">
         <label>كود الإرجاع (٦ أرقام) <span class="req">*</span></label>
         <input id="returnCode" dir="ltr" inputmode="numeric" maxlength="6" placeholder="______" />
       </div>
       <button class="btn" style="margin-top:10px" id="confirmReturn">تأكيد الإرجاع</button>
     </div>
     <div style="height:6px"></div>`,
    'mine'
  );
}

function courierWaiting() {
  const o = currentTrip();
  if (!o) {
    S.courier.view = 'mine';
    return courierMine();
  }
  return courierShell(
    `<div class="card" style="text-align:center;padding:22px 16px">
       <div style="width:48px;height:48px;border-radius:50%;background:var(--gold-tint);color:var(--gold-dark);display:flex;align-items:center;justify-content:center;margin:0 auto 10px">${ICON.life}</div>
       <h2 class="page-title" style="margin-bottom:4px">التسليم متسجل</h2>
       <p class="page-sub">الأوردر ${o ? o.number : ''} ${o ? supportStateText(o) : 'بانتظار الدعم'}، والدعم بيتأكد بمكالمة للعميل.</p>
       ${S.data.courierTicket ? `<div class="chip blue" style="margin-top:6px">تذكرة دعم #${ar(S.data.courierTicket.id)} مفتوحة — الدعم هيتواصل معاك</div>` : ''}
     </div>
     ${o ? courierCard(o, false) : ''}`,
    'mine'
  );
}

function courierMine() {
  const orders = S.data.courierOrders;
  const rows = orders.length
    ? orders
        .map(
          (o) => `<div class="order-row" data-open-c="${o.id}" style="cursor:pointer">
        <div class="order-icon">${ICON.truck}</div>
        <div class="order-main"><b>${o.drop_name}</b><span class="order-num">${o.number}</span></div>
        <div class="order-side">${statusChip(o.status)}<span class="order-price">${money(o.agreed_price || o.suggested_price)}</span></div>
        ${o.status === 'completed' ? `<div style="width:100%;font-size:10.5px;font-weight:800;color:var(--muted);margin-top:4px">أجرة ${money(o.agreed_price || o.suggested_price)}${Number(o.cod_amount) ? ' + COD ' + money(o.cod_amount) : ''} = ${money(Number(o.agreed_price || o.suggested_price) + Number(o.cod_amount || 0))}</div>` : ''}
      </div>`
        )
        .join('')
    : `<div class="empty">${ICON.empty}<div>مفيش أوردرات ليك لسه.</div></div>`;
  return courierShell(`<h2 class="page-title">أوردراتي</h2><p class="page-sub">سجل الأوردرات اللي أخدتها.</p>${rows}`, 'mine');
}

function bindCourier(root) {
  bindShared(root, 'courier');
  // خريطة المسار على شاشة الرحلة: نفس كومبوننت الخريطة الواحد، ومن غير أي مسافة أو وقت منها
  (function mountTripMap() {
    var el = root.querySelector('#twTripMap');
    if (!el || el.dataset.mounted) return;
    var id = S.courier && S.courier.orderId;
    var o = (S.data.courierOrders || []).concat(S.data.available || []).find(function (x) { return x.id === id; });
    if (!o) return;
    el.dataset.mounted = '1';
    setTimeout(function () {
      twRealMap(el, {
        pickup: o.pickup_lat != null ? { lat: o.pickup_lat, lng: o.pickup_lng } : null,
        drop: o.drop_lat != null ? { lat: o.drop_lat, lng: o.drop_lng } : null,
      });
    }, 0);
  })();
  const pos = root.querySelector('#usePos');
  const posD = root.querySelector('#usePosDeliver');
  if (posD)
    posD.addEventListener('click', () => {
      if (!navigator.geolocation) return toast('المتصفح مش بيدعم تحديد الموقع', true);
      toast('بنجيب موقعك...');
      navigator.geolocation.getCurrentPosition(
        (p) => {
          S.courier.pos = { lat: p.coords.latitude, lng: p.coords.longitude };
          renderCourier();
          toast('الموقع اتسجل — هيروح مع تأكيد التسليم');
        },
        () => toast('مقدرناش نجيب موقعك — اسمح بالوصول للموقع', true),
        { timeout: 8000 }
      );
    });
  if (pos)
    pos.addEventListener('click', () => {
      if (!navigator.geolocation) return toast('المتصفح مش بيدعم تحديد الموقع', true);
      toast('بنجيب موقعك...');
      navigator.geolocation.getCurrentPosition(
        (p) => {
          S.courier.pos = { lat: p.coords.latitude, lng: p.coords.longitude };
          renderCourier();
        },
        () => toast('مقدرناش نجيب موقعك — اسمح بالوصول للموقع', true),
        { timeout: 8000 }
      );
    });
  const dc = root.querySelector('#deliverCode');
  if (dc) dc.addEventListener('input', () => (S.courier.deliverCode = dc.value));
  const scanD = root.querySelector('#scanDeliver');
  if (scanD)
    scanD.addEventListener('click', () =>
      scanQR((v) => {
        S.courier.deliverCode = v;
        renderCourier();
      })
    );
  const pad = root.querySelector('#sigPad');
  if (pad) {
    const ctx = pad.getContext('2d');
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#1d2b4f';
    let drawing = false;
    const pos = (ev) => {
      const r = pad.getBoundingClientRect();
      return { x: ((ev.clientX - r.left) / r.width) * pad.width, y: ((ev.clientY - r.top) / r.height) * pad.height };
    };
    const start = (ev) => {
      drawing = true;
      const p0 = pos(ev);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
    };
    const move = (ev) => {
      if (!drawing) return;
      const p0 = pos(ev);
      ctx.lineTo(p0.x, p0.y);
      ctx.stroke();
      pad.dataset.drawn = '1';
      S.courier.sig = pad.toDataURL('image/png');
    };
    const end = () => {
      drawing = false;
      if (pad.dataset.drawn === '1') S.courier.sig = pad.toDataURL('image/png');
    };
    ['pointerdown', 'mousedown', 'touchstart'].forEach((t) => pad.addEventListener(t, start));
    ['pointermove', 'mousemove', 'touchmove'].forEach((t) => pad.addEventListener(t, move));
    ['pointerup', 'mouseup', 'touchend', 'pointerleave'].forEach((t) => pad.addEventListener(t, end));
    pad.addEventListener('pointerdown', (ev) => {
      drawing = true;
      const p0 = pos(ev);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
    });
    pad.addEventListener('pointermove', (ev) => {
      if (!drawing) return;
      const p0 = pos(ev);
      ctx.lineTo(p0.x, p0.y);
      ctx.stroke();
      S.courier.sig = pad.toDataURL('image/png');
    });
    pad.addEventListener('pointerup', () => {
      drawing = false;
      S.courier.sig = pad.toDataURL('image/png');
    });
    const clr = root.querySelector('#sigClear');
    if (clr)
      clr.addEventListener('click', () => {
        ctx.clearRect(0, 0, pad.width, pad.height);
        delete pad.dataset.drawn;
        S.courier.sig = null;
      });
  }
  const cdc = root.querySelector('#confirmDeliverCode');
  if (cdc)
    cdc.addEventListener('click', async () => {
      const o = currentTrip();
      const code = String(S.courier.deliverCode || '').trim();
      if (!o) return;
      if (!code) return toast('اكتب كود التسليم أو امسح الـQR', true);
      const padEl = document.getElementById('sigPad');
      const sig = padEl && padEl.dataset.drawn === '1' ? padEl.toDataURL('image/png') : S.courier.sig || null;
      try {
        await api('/api/orders/' + o.id + '/deliver', { code, signature: sig });
        toast('التسليم اتأكد — الأوردر اتقفل');
        S.courier.deliverCode = '';
        S.courier.sig = null;
        await refresh();
        S.courier.view = 'mine';
        renderCourier();
      } catch (e) {
        toast(e.message, true);
      }
    });
  const tnc = root.querySelector('#toNoCode');
  if (tnc)
    tnc.addEventListener('click', () => {
      S.courier.view = 'deliver';
      S.courier.text = '';
      S.courier.photo = null;
      renderCourier();
    });
  const occ = root.querySelector('#openChatC');
  if (occ) occ.addEventListener('click', () => openChat('courier'));
  const chatSend = root.querySelector('#chatSend');
  if (chatSend)
    chatSend.addEventListener('click', async () => {
      const inp = root.querySelector('#chatInput');
      const body = inp ? inp.value.trim() : '';
      const o = currentTrip() || merchantCurrentOrder();
      if (!body || !o) return;
      try {
        const r = await api('/api/orders/' + o.id + '/messages', { body, kind: 'text' });
        S.chat = { items: r.messages || [], locked: S.chat.locked };
        renderCourier();
        if (r.masked) toast('الرسالة اتبعتت والرقم اتحجب (قرار ٢٧)');
      } catch (e) {
        toast(e.message, true);
      }
    });
  const chatVoice = root.querySelector('#chatVoice');
  if (chatVoice)
    chatVoice.addEventListener('click', async () => {
      const o = currentTrip() || merchantCurrentOrder();
      if (!o) return;
      const st = root.querySelector('#recState');
      if (!navigator.mediaDevices || typeof MediaRecorder === 'undefined') {
        if (st) st.textContent = 'المتصفح ده مش بيدعم التسجيل الصوتي';
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const rec = new MediaRecorder(stream);
        const chunks = [];
        rec.ondataavailable = (e) => chunks.push(e.data);
        rec.start();
        if (st) st.textContent = 'بنسجل… هيقف لوحده بعد ٦٠ ثانية';
        const stopAll = () => {
          try {
            rec.stop();
          } catch (e) {}
          stream.getTracks().forEach((t) => t.stop());
        };
        const timer = setTimeout(stopAll, 60000);
        rec.onstop = async () => {
          clearTimeout(timer);
          const blob = new Blob(chunks, { type: 'audio/webm' });
          const reader = new FileReader();
          reader.onloadend = async () => {
            try {
              const r = await api('/api/orders/' + o.id + '/messages', { body: reader.result, kind: 'voice' });
              S.chat = { items: r.messages || [], locked: S.chat.locked };
              renderCourier();
            } catch (e) {
              toast(e.message, true);
            }
          };
          reader.readAsDataURL(blob);
        };
      } catch (e) {
        if (st) st.textContent = 'مش قادرين نفتح المايك';
      }
    });
  const backChat = root.querySelector('[data-back-chat]');
  if (backChat)
    backChat.addEventListener('click', () => {
      S.courier.view = 'mine';
      renderCourier();
    });
  const ask = root.querySelector('#askSupportPickup');
  if (ask)
    ask.addEventListener('click', async () => {
      const o = currentTrip();
      const ta = root.querySelector('#pickupReason');
      const reason = ta ? ta.value.trim() : '';
      if (!o) return;
      if (!reason) return toast('اكتب سبب التأكيد اليدوي', true);
      try {
        await api('/api/orders/' + o.id + '/pickup-support', { reason });
        toast('الدعم أكد الاستلام — الأوردر بقى في الطريق');
        await refresh();
        renderCourier();
      } catch (e) {
        toast(e.message, true);
      }
    });
  const scan = root.querySelector('#scanPickup');
  if (scan)
    scan.addEventListener('click', () =>
      scanQR((v) => {
        S.courier.code = v;
        renderCourier();
      })
    );
  root.querySelectorAll('[data-myoffers]').forEach((n) =>
    n.addEventListener('click', (ev) => {
      ev.stopPropagation();
      S.courier.view = 'offers';
      renderCourier();
    })
  );
  root.querySelectorAll('[data-open-c]').forEach((n) =>
    n.addEventListener('click', async () => {
      S.courier.orderId = Number(n.dataset.openC);
      S.rateDraft = { stars: 0, tags: [] };
      const picked = (S.data.courierOrders || []).find((x) => x.id === S.courier.orderId);
      // الأوردر اللي في إيدي: افتح رحلته هو بالظبط — مش أول أوردر نشط في القايمة
      if (picked && ['assigned', 'on_way', 'pending_support'].includes(picked.status)) {
        S.courier.view = 'trip';
        renderCourier();
        return;
      }
      await loadOffers(S.courier.orderId, 'courier');
      S.courier.view = 'detail';
      renderCourier();
    })
  );
  const back = root.querySelector('[data-back-c]');
  if (back)
    back.addEventListener('click', () => {
      S.courier.view = 'available';
      renderCourier();
    });
  root.querySelectorAll('[data-nav]').forEach((n) =>
    n.addEventListener('click', async () => {
      const k = n.dataset.nav;
      if (k === 'available') S.courier.view = 'available';
      if (k === 'mine') S.courier.view = 'mine';
      if (k === 'offers') S.courier.view = 'offers';
      if (k === 'wallet') S.courier.view = 'wallet';
      if (k === 'account') return openAccount('courier');
      renderCourier();
    })
  );
  root.querySelectorAll('[data-accept]').forEach((n) =>
    n.addEventListener('click', async () => {
      try {
        // بند ٢٥١: موقع المندوب وقت القبول عشان ضلع المندوب←التاجر يتحسب صح
        const pos = (S.courier && S.courier.pos) || {};
        await api(`/api/orders/${n.dataset.accept}/accept`, {
          lat: pos.lat != null ? pos.lat : null,
          lng: pos.lng != null ? pos.lng : null,
        });
        await refresh();
        S.courier.view = 'trip';
        renderCourier();
        toast('الأوردر بقى ليك — خد كود الاستلام من التاجر');
      } catch (e) {
        toast(e.message, true);
      }
    })
  );
  const cco = root.querySelector('#cCancelOpen');
  if (cco)
    cco.addEventListener('click', () => {
      const box = root.querySelector('#cCancelBox');
      if (box) box.hidden = false;
    });
  const ccg = root.querySelector('#cCancelGo');
  if (ccg)
    ccg.addEventListener('click', async () => {
      const o = currentTrip();
      const reason = (root.querySelector('#cCancelReason') || {}).value || '';
      if (!reason.trim()) return toast('سبب الإلغاء إجباري', true);
      try {
        const r = await api(`/api/orders/${o.id}/cancel`, { reason });
        await refresh();
        S.courier.view = 'available';
        renderCourier();
        toast(r.cancels_7d >= 3 ? 'اتلغى — واتوقف حسابك ٤٨ ساعة (٣ إلغاءات)' : 'الأوردر اتلغى ورجع للسوق');
      } catch (e) {
        toast(e.message, true);
      }
    });
  const maStart = root.querySelector('#maStart');
  if (maStart)
    maStart.addEventListener('click', async () => {
      const o = currentTrip();
      const send = async (lat, lng) => {
        try {
          await api(`/api/orders/${o.id}/merchant-absent`, { lat, lng });
          await refresh();
          renderCourier();
          toast('اتسجل — عدّاد ١٠ دقايق بدأ');
        } catch (e) {
          toast(e.message, true);
        }
      };
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) => send(pos.coords.latitude, pos.coords.longitude),
          () => send(o.pickup_lat, o.pickup_lng),
          { timeout: 6000 }
        );
      } else {
        send(o.pickup_lat, o.pickup_lng);
      }
    });
  const maCancel = root.querySelector('#maCancel');
  if (maCancel)
    maCancel.addEventListener('click', async () => {
      const o = currentTrip();
      const reason = ((root.querySelector('#maReason') || {}).value || '').trim();
      if (!reason) return toast('سبب الإلغاء إجباري', true);
      try {
        await api(`/api/orders/${o.id}/merchant-absent/cancel`, { reason });
        await refresh();
        S.courier.view = 'available';
        renderCourier();
        toast('الأوردر اتلغى — التاجر كان غايب، بدون تعويض');
      } catch (e) {
        toast(e.message, true);
      }
    });
  if (root.querySelector('#maClock')) {
    clearInterval(S.courier.absentTimer);
    S.courier.absentTimer = setInterval(() => {
      const o = currentTrip();
      const clock = document.querySelector('#maClock');
      const btn = document.querySelector('#maCancel');
      if (!o || !clock) {
        clearInterval(S.courier.absentTimer);
        return;
      }
      const left = absentLeftSeconds(o);
      clock.textContent = String(Math.floor(left / 60)).padStart(2, '0') + ':' + String(left % 60).padStart(2, '0');
      if (left <= 0 && btn && btn.disabled) btn.disabled = false;
    }, 1000);
  }
  const arBtn = root.querySelector('#approveReturn');
  if (arBtn)
    arBtn.addEventListener('click', async () => {
      const o = currentTrip() || (S.data.courierOrders || []).find((x) => x.status === 'returning') || S.merchantOrder;
      try {
        await api(`/api/orders/${o.id}/return/approve`, {});
        await refresh();
        render();
        toast('وافقت على استلام المرتجع — المندوب هيدخل كود الإرجاع');
      } catch (e) {
        toast(e.message, true);
      }
    });
  const cp = root.querySelector('#confirmPickup');
  if (cp)
    cp.addEventListener('click', async () => {
      const o = currentTrip();
      try {
        await api(`/api/orders/${o.id}/pickup`, {
          code: root.querySelector('#pickupCode').value,
          photo: S.courier.pickupPhoto || null,
        });
        await refresh();
        S.courier.view = 'trip';
        S.courier.pickupPhoto = null;
        renderCourier();
        toast('تم الاستلام — أنت في الطريق');
      } catch (e) {
        toast(e.message, true);
      }
    });
  const pp = root.querySelector('#pickupPhoto');
  if (pp)
    pp.addEventListener('change', () => {
      const f = pp.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        S.courier.pickupPhoto = r.result;
        renderCourier();
      };
      r.readAsDataURL(f);
    });
  const ping = root.querySelector('#pingLoc');
  if (ping)
    ping.addEventListener('click', async () => {
      const o = currentTrip();
      try {
        await api(`/api/orders/${o.id}/location`, { lat: o.drop_lat + (Math.random() - 0.5) * 0.01, lng: o.drop_lng + (Math.random() - 0.5) * 0.01 });
        await refresh();
        renderCourier();
        toast('الموقع اتبعت');
      } catch (e) {
        toast(e.message, true);
      }
    });
  const tr = root.querySelector('#toReturn');
  if (tr)
    tr.addEventListener('click', async () => {
      const o = currentTrip();
      try {
        await api(`/api/orders/${o.id}/return/start`, {});
        await refresh();
        S.courier.view = 'return';
        renderCourier();
        toast('ابدأ الإرجاع — خد كود الإرجاع من التاجر');
      } catch (e) {
        toast(e.message, true);
      }
    });
  const cr = root.querySelector('#confirmReturn');
  if (cr)
    cr.addEventListener('click', async () => {
      // الأوردر اللي بيتأكد إرجاعه هو اللي في مرحلة «إرجاع معلّق»، مش الرحلة الشغالة
      const o = (S.data.courierOrders || []).find((x) => x.status === 'returning') || currentTrip();
      try {
        await api(`/api/orders/${o.id}/return/confirm`, { code: root.querySelector('#returnCode').value });
        await refresh();
        S.courier.view = 'mine';
        renderCourier();
        toast('الطرد رجع للتاجر — الأوردر اتقفل مرتجع');
      } catch (e) {
        toast(e.message, true);
      }
    });
  const td = root.querySelector('#toDeliver');
  if (td)
    td.addEventListener('click', async () => {
      const o = currentTrip();
      // قرار ٥٤: «وصلت» بتسجل الوصول (وبتبدأ عدّاد الـ١٠ دقايق لزرار «مش قادر أوصل»)
      try {
        await api(`/api/orders/${o.id}/arrived`, {});
        await refresh();
      } catch (e) {
        /* لو الأوردر مش في مرحلة التوصيل مش مهم نوقف التسليم */
      }
      S.courier.view = 'deliverCode';
      S.courier.deliverCode = '';
      S.courier.sig = null;
      renderCourier();
    });
  const cannotBtn = root.querySelector('#cannotReach');
  if (cannotBtn)
    cannotBtn.addEventListener('click', async () => {
      const o = currentTrip();
      try {
        await api(`/api/orders/${o.id}/cannot-reach`, {});
        await refresh();
        S.courier.view = 'waiting';
        renderCourier();
        toast('التذكرة اتفتحت — الدعم هيتواصل معاك');
      } catch (e) {
        toast(e.message, true);
      }
    });
  root.querySelectorAll('[data-call]').forEach((n) =>
    n.addEventListener('click', async () => {
      const o = currentTrip();
      const to = n.dataset.call;
      try {
        const r = await api(`/api/orders/${o.id}/call`, { to });
        window.location.href = 'tel:' + r.phone;
      } catch (e) {
        toast(e.message, true);
      }
    })
  );
  const pr = root.querySelector('#problem');
  if (pr)
    pr.addEventListener('input', () => {
      S.courier.text = pr.value;
      root.querySelector('#count').textContent = ar(pr.value.length);
      root.querySelector('#confirmDeliver').disabled = !pr.value.trim();
    });
  const dp = root.querySelector('#deliverPhoto');
  if (dp)
    dp.addEventListener('change', () => {
      const f = dp.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        S.courier.photo = r.result;
        renderCourier();
      };
      r.readAsDataURL(f);
    });
  const cd = root.querySelector('#confirmDeliver');
  if (cd)
    cd.addEventListener('click', async () => {
      const o = currentTrip();
      try {
        await api(`/api/orders/${o.id}/deliver-no-code`, {
          problem_text: S.courier.text,
          photo: S.courier.photo,
          lat: S.courier.pos ? S.courier.pos.lat : null,
          lng: S.courier.pos ? S.courier.pos.lng : null,
        });
        await refresh();
        S.courier.view = 'waiting';
        renderCourier();
        toast('التسليم متسجل — بانتظار تأكيد الدعم');
      } catch (e) {
        toast(e.message, true);
      }
    });
}

// ---------------------------------------------------------------- support
let supportTab = 'overview';

function renderSupport() {
  const root = el('supportScreen');
  const tabs = `<div class="chip-grid" style="margin-bottom:6px">
      <button class="chip-btn ${supportTab === 'overview' ? 'on' : ''}" data-stab="overview">نظرة عامة</button>
      <button class="chip-btn ${supportTab === 'live' ? 'on' : ''}" data-stab="live">الطلبات الحية</button>
      <button class="chip-btn ${supportTab === 'review' ? 'on' : ''}" data-stab="review">مراجعة الأوردرات</button>
      <button class="chip-btn ${supportTab === 'confirm' ? 'on' : ''}" data-stab="confirm">تأكيد التسليم</button>
      <button class="chip-btn ${supportTab === 'tickets' ? 'on' : ''}" data-stab="tickets">التذاكر</button>
      <button class="chip-btn ${supportTab === 'withdrawals' ? 'on' : ''}" data-stab="withdrawals">طلبات السحب</button>
      <button class="chip-btn ${supportTab === 'docs' ? 'on' : ''}" data-stab="docs">التوثيق</button>
      <button class="chip-btn ${supportTab === 'disputes' ? 'on' : ''}" data-stab="disputes">النزاعات</button>
      <button class="chip-btn ${supportTab === 'finance' ? 'on' : ''}" data-stab="finance">المالية</button>
      <button class="chip-btn ${supportTab === 'reports' ? 'on' : ''}" data-stab="reports">التقارير</button>
      <button class="chip-btn ${supportTab === 'settings' ? 'on' : ''}" data-stab="settings">الإعدادات</button>
      <button class="chip-btn ${supportTab === 'broadcast' ? 'on' : ''}" data-stab="broadcast">البث</button>
      ${isManager() ? `<button class="chip-btn ${supportTab === 'discounts' ? 'on' : ''}" data-stab="discounts">أكواد الخصم</button>` : ''}
      <button class="chip-btn ${supportTab === 'users' ? 'on' : ''}" data-stab="users">المستخدمون</button>
      <button class="chip-btn ${supportTab === 'audit' ? 'on' : ''}" data-stab="audit">سجل التدقيق</button>
    </div>`;
  if (courierFile) return renderCourierFile(root, tabs);
  if (supportOrder) return renderSupportOrder(root, tabs);
  if (supportTab === 'overview') return renderSupportOverview(root, tabs);
  if (supportTab === 'live') return renderSupportLive(root, tabs);
  if (supportTab === 'review') return renderSupportReview(root, tabs);
  if (supportTab === 'tickets') return renderSupportTickets(root, tabs);
  if (supportTab === 'withdrawals') return renderSupportWithdrawals(root, tabs);
  if (supportTab === 'docs' && docsOpen) return renderSupportDocDetail(root, tabs);
  if (supportTab === 'docs') return renderSupportDocs(root, tabs);
  if (supportTab === 'disputes' && disputeOpen) return renderSupportDisputeDetail(root, tabs);
  if (supportTab === 'disputes') return renderSupportDisputes(root, tabs);
  if (supportTab === 'finance') return renderSupportFinance(root, tabs);
  if (supportTab === 'reports') return renderSupportReports(root, tabs);
  if (supportTab === 'settings') return renderSupportSettings(root, tabs);
  if (supportTab === 'broadcast') return renderSupportBroadcast(root, tabs);
  if (supportTab === 'discounts' && isManager()) return renderSupportDiscounts(root, tabs);
  if (supportTab === 'users') return renderSupportUsers(root, tabs);
  if (supportTab === 'audit') return renderSupportAudit(root, tabs);
  const q = S.data.supportQueue;
  const rows = q.length
    ? q
        .map(
          (o) => `<div class="card">
        <div class="card-head"><b style="font-size:12px">${o.number}</b><span class="chip red">بانتظار تأكيد</span></div>
        <div class="kv"><span>المندوب</span><b>${o.courier_name || '—'}</b></div>
        <div class="kv"><span>العميل</span><b>${o.drop_name}</b></div>
        <div class="kv"><span>المشكلة</span><b style="max-width:190px;text-align:left">${o.problem_text || '—'}</b></div>
        ${o.photo_path ? `<img src="${o.photo_path}" style="width:100%;border-radius:10px;margin:8px 0" />` : ''}
        <button class="btn dark small" style="width:100%;margin-top:8px" data-open-confirm="${o.id}">اتأكد التسليم — بسبب مكتوب</button>
      </div>`
        )
        .join('')
    : `<div class="empty">${ICON.empty}<div>مفيش أوردرات مستنية تأكيد.</div></div>`;

  root.innerHTML = `
    <div class="statusbar"><span>٩:٤١</span><span class="dots">●●●●</span></div>
    <header class="appbar">
      <div class="brand">${ICON.box}<span>توصيلة</span></div>
      <span class="role-chip">${S.me && S.me.admin_role === 'manager' ? 'مدير' : 'دعم'}</span>
    </header>
    <div class="body">
      ${tabs}
      <h2 class="page-title">تأكيد التسليم</h2>
      <p class="page-sub">قرار ٥٠: الأوردر اللي اتسلّم من غير كود بيفضل معلّق لحد ما الدعم يأكد بمكالمة للعميل.</p>
      ${rows}
    </div>`;

  root.querySelectorAll('[data-stab]').forEach((n) =>
    n.addEventListener('click', () => {
      supportTab = n.dataset.stab;
      docsOpen = null;
      disputeOpen = null;
      supportOrder = null;
      courierFile = null;
      if (supportTab === 'docs') loadDocs();
      else if (supportTab === 'finance') loadFinance();
      else if (supportTab === 'reports') loadReports();
      else if (supportTab === 'settings') loadPlatformSettings();
      else if (supportTab === 'users') loadAdminUsers();
      else if (supportTab === 'audit') loadAudit();
      else if (supportTab === 'broadcast') renderSupport();
      else renderSupport();
    })
  );
  root.querySelectorAll('[data-open-confirm]').forEach((n) =>
    n.addEventListener('click', () => {
      supportOrder = Number(n.dataset.openConfirm);
      renderSupport();
    })
  );
  // كروت «الطلبات الحية» عندها data-open بس مفيش هاندلر، فالدعم ما كانش يقدر يفتح
  // تفاصيل أي أوردر منها — وده اللي كان بيخلي كارت التأكيد اليدوي ما يظهرش خالص.
  root.querySelectorAll('[data-open]').forEach((n) =>
    n.addEventListener('click', () => {
      supportOrder = Number(n.dataset.open);
      renderSupport();
    })
  );
}

// حفظ العميل من شاشة الإضافة — مفوّض على مستوى الصفحة عشان مايتأثرش بترتيب الربط
document.addEventListener(
  'click',
  async (ev) => {
    const n = ev.target && ev.target.closest ? ev.target.closest('#pcSave') : null;
    if (!n) return;
    const name = ((document.getElementById('pcName') || {}).value || '').trim();
    const phone = ((document.getElementById('pcPhone') || {}).value || '').replace(/\D/g, '');
    const address = ((document.getElementById('pcAddr') || {}).value || '').trim();
    if (!name || !phone || !address) return toast('الاسم والموبايل والعنوان مطلوبين', true);
    const lat = (document.getElementById('pcLat') || {}).value || null;
    const lng = (document.getElementById('pcLng') || {}).value || null;
    try {
      await api('/api/customers', {
        name,
        phone,
        address_text: address,
        lat: lat ? Number(lat) : undefined,
        lng: lng ? Number(lng) : undefined,
      });
      await refresh();
      S.merchant.view = 'customers';
      renderMerchant();
      toast('العميل اتضاف');
    } catch (e) {
      toast(e.message, true);
    }
  },
  true
);

// بند ١٦٢: التأكيد اليدوي من الدعم — مفوّض على مستوى الصفحة عشان مايتأثرش بإعادة الرسم
document.addEventListener(
  'click',
  async (ev) => {
    const n = ev.target && ev.target.closest ? ev.target.closest('[data-confirm]') : null;
    if (!n) return;
    const why = ((document.querySelector('#scWhy') || {}).value || '').trim();
    if (why.length < 10) {
      ev.preventDefault();
      return toast('سبب التأكيد اليدوي إجباري — اكتب ١٠ حروف على الأقل', true);
    }
    const action = n.dataset.confirmAction || 'support-confirm';
    if (!confirm('تأكيد يدوي بدون كود؟ بيتسجل في سجل التدقيق بالسبب.')) return;
    try {
      await api(`/api/orders/${n.dataset.confirm}/${action}`, { reason: why });
      await refresh();
      toast(
        action === 'support-confirm-pickup'
          ? 'الاستلام اتأكد يدويًا'
          : action === 'support-confirm-return'
          ? 'الإرجاع اتأكد يدويًا'
          : 'الأوردر اتقفل — التأكيد اليدوي اتسجل'
      );
    } catch (e) {
      toast(e.message, true);
    }
  },
  true
);

// ---------------------------------------------------------------- boot
// تكبير صورة الدليل بالضغط عليها (شاشة كاملة، ضغطة تانية تقفلها)
function bindPhotoZoom() {
  if (window.__photoZoomBound) return;
  window.__photoZoomBound = true;
  document.addEventListener('click', (e) => {
    const img = e.target.closest && e.target.closest('img[data-zoom]');
    const overlay = document.getElementById('photoZoom');
    if (overlay) {
      overlay.remove();
      return;
    }
    if (!img) return;
    const box = document.createElement('div');
    box.id = 'photoZoom';
    box.style.cssText =
      'position:fixed;inset:0;background:rgba(20,16,12,.86);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;cursor:zoom-out';
    const big = document.createElement('img');
    big.src = img.getAttribute('data-zoom');
    big.style.cssText = 'max-width:96vw;max-height:92vh;border-radius:12px;box-shadow:0 10px 40px rgba(0,0,0,.5)';
    box.appendChild(big);
    document.body.appendChild(box);
  });
}

function renderAll() {
  renderMerchant();
  renderCourier();
  renderSupport();
}

// ---------------------------------------------------------------- اختيار الدور
const ROLE_INDEX = { merchant: 0, courier: 1, support: 2 };

function renderSupportGate() {
  const root = el('supportScreen');
  root.innerHTML = `
    <div class="statusbar"><span>٩:٤١</span><span class="dots">●●●●</span></div>
    <header class="appbar"><div class="brand">${ICON.box}<span>توصيلة</span></div><span class="role-chip">دعم</span></header>
    <div class="body">
      <h2 class="page-title">دخول الدعم</h2>
      <p class="page-sub">اللوحة دي لموظفي الدعم والمدير بس. سجّل دخول بحسابك.</p>
      <div class="field"><label>الموبايل</label><input id="sgPhone" dir="ltr" inputmode="tel" /></div>
      <div class="field" style="margin-top:8px"><label>كلمة السر</label><input id="sgPass" type="password" /></div>
      <button class="btn" style="margin-top:10px;width:100%" id="sgGo">دخول</button>
      <button class="btn ghost small" style="margin-top:8px;width:100%" id="sgBack">رجوع لاختيار الدور</button>
      <div id="sgErr"></div>
    </div>`;
  const go = async () => {
    const phone = (root.querySelector('#sgPhone').value || '').trim();
    const pass = (root.querySelector('#sgPass').value || '').trim();
    const err = root.querySelector('#sgErr');
    if (!phone || !pass) { err.innerHTML = '<div class="notice red">اكتب الموبايل وكلمة السر</div>'; return; }
    try {
      const r = await api('/api/auth/login', { phone, password: pass, device_id: twDeviceId() });
      const u = r.user || {};
      if (!(u.role === 'support' || u.role === 'manager' || u.admin_role === 'support' || u.admin_role === 'manager')) {
        await api('/api/auth/logout', {}).catch(() => {});
        S.me = null;
        err.innerHTML = '<div class="notice red">الحساب ده مش حساب دعم ولا مدير</div>';
        return;
      }
      S.me = u;
      await refresh();
      showStageForRole('support');
    } catch (e) {
      err.innerHTML = `<div class="notice red">${e.message}</div>`;
    }
  };
  root.querySelector('#sgGo').addEventListener('click', go);
  root.querySelector('#sgBack').addEventListener('click', () => showRole(null));
  root.querySelectorAll('input').forEach((i) => i.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); }));
}

function showStageForRole(role) {
  const picker = document.getElementById('rolePicker');
  const stage = document.getElementById('stage');
  const bar = document.getElementById('stageBar');
  const panes = Array.from(document.querySelectorAll('#stage .pane'));
  S.role = role;
  allView = false;
  picker.hidden = true;
  const a = document.getElementById('authScreen');
  if (a) a.hidden = true;
  stage.hidden = false;
  bar.hidden = false;
  stage.classList.add('solo');
  panes.forEach((p, i) => p.classList.toggle('is-hidden', i !== ROLE_INDEX[role]));
  renderAll();
  initPush();
  bindPhotoZoom();
}

function showRole(role) {
  const picker = document.getElementById('rolePicker');
  const stage = document.getElementById('stage');
  const bar = document.getElementById('stageBar');
  const panes = Array.from(document.querySelectorAll('#stage .pane'));
  const auth = document.getElementById('authScreen');

  if (!role) {
    S.role = null;
    AUTH.form = {};
    AUTH.phone = null;
    picker.hidden = false;
    stage.hidden = true;
    bar.hidden = true;
    if (auth) auth.hidden = true;
    stage.classList.remove('solo');
    panes.forEach((p) => p.classList.remove('is-hidden'));
    return;
  }

  if (role === 'support' || role === 'manager') {
    // لوحة الدعم/المدير: مفيش دخول تلقائي — لازم حساب دعم/مدير بكلمة سر (فحص السيرفر كمان)
    const isAdmin = !!(S.me && (S.me.role === 'support' || S.me.role === 'manager' || S.me.admin_role === 'support' || S.me.admin_role === 'manager'));
    if (isAdmin) return showStageForRole('support');
    S.role = 'support';
    picker.hidden = true;
    stage.hidden = false;
    bar.hidden = false;
    stage.classList.add('solo');
    panes.forEach((p, i) => p.classList.toggle('is-hidden', i !== ROLE_INDEX.support));
    if (auth) auth.hidden = true;
    renderSupportGate();
    return;
  }

  AUTH.role = role;
  AUTH.form = {};
  AUTH.phone = null;
  // بنعدي على نفس بوابة afterLogin عشان المندوب غير الموثّق/المرفوض يفضل على شاشته
  if (S.me && S.me.role === role) return afterLogin();
  picker.hidden = true;
  stage.hidden = true;
  bar.hidden = true;
  if (auth) {
    AUTH.mode = (window.PB_BODY && PB_BODY['04']) ? 'role' : 'login';
    auth.hidden = false;
    renderAuth();
  }
}

document.querySelectorAll('[data-role-pick]').forEach((n) =>
  n.addEventListener('click', () => showRole(n.dataset.rolePick))
);
document.getElementById('switchRole').addEventListener('click', () => showRole(null));

let allView = false;
document.getElementById('showAll').addEventListener('click', (e) => {
  const stage = document.getElementById('stage');
  const panes = Array.from(document.querySelectorAll('#stage .pane'));
  allView = !allView;
  if (allView) {
    stage.classList.remove('solo');
    panes.forEach((p) => p.classList.remove('is-hidden'));
    e.target.textContent = 'عرض دور واحد';
  } else {
    e.target.textContent = 'عرض الشاشات الثلاثة';
    showRole(S.role || 'merchant');
  }
});

document.getElementById('resetBtn').addEventListener('click', async () => {
  try {
    await api('/api/reset', {});
    S.merchant.view = 'list';
    S.merchant.draft = null;
    S.merchant.orderId = null;
    S.courier.view = 'available';
    S.courier.orderId = null;
    supportOrder = null;
    docsOpen = null;
    disputeOpen = null;
    supportTab = 'overview';
    await refresh(); // بيجيب البوتستراب الجديد ويعيد رسم كل الشاشات (العدّادات والقوايم من نفس الرد)
    renderAll();
    toast('البيانات التجريبية اتصفّرت واتزرعت من جديد');
  } catch (e) {
    toast(e.message, true);
  }
});

api('/api/auth/me')
  .then((r) => {
    S.me = r.user;
    S.myCourier = r.courier;
  })
  .catch(() => {})
  .finally(async () => {
    try {
      await refresh();
    } catch (e) {
      toast(e.message, true);
    }
    // الجلسة بتفضل مفتوحة لحد الخروج (قرار ١٨٨/٣١٧)
    if (S.me && S.me.role) showRole(S.me.role === 'support' ? 'support' : S.me.role);
  });


// ---------------------------------------------------------------- توثيق المناديب (دور الدعم)
let docsQueue = null;
let docsOpen = null;
let docsKind = 'all';

async function loadDocs() {
  try {
    const r = await api('/api/support/docs');
    docsQueue = r.queue;
  } catch (e) {
    docsQueue = [];
  }
  renderSupport();
}

function bindSupportTabs(root) {
  root.querySelectorAll('[data-stab]').forEach((n) =>
    n.addEventListener('click', () => {
      supportTab = n.dataset.stab;
      docsOpen = null;
      disputeOpen = null;
      supportOrder = null;
      courierFile = null;
      if (supportTab === 'docs') loadDocs();
      else if (supportTab === 'finance') loadFinance();
      else if (supportTab === 'reports') loadReports();
      else if (supportTab === 'settings') loadPlatformSettings();
      else if (supportTab === 'users') loadAdminUsers();
      else if (supportTab === 'audit') loadAudit();
      else if (supportTab === 'broadcast') renderSupport();
      else renderSupport();
    })
  );
}

function adminShell(inner, tabs) {
  return `
    <div class="statusbar"><span>٩:٤١</span><span class="dots">●●●●</span></div>
    <header class="appbar">
      <div class="brand">${ICON.box}<span>توصيلة</span></div>
      <span class="role-chip">${S.me && S.me.admin_role === 'manager' ? 'مدير' : 'دعم'}</span>
    </header>
    <div class="body">${tabs}${inner}</div>`;
}

function renderSupportOverview(root, tabs) {
  const v = S.data.adminOverview || {};
  const tickets = S.data.tickets || [];
  const watch = S.data.noCodeWatch || [];
  const block = (label, value, hint) =>
    `<div class="card tight" style="padding:10px 12px"><div class="card-label" style="margin-bottom:2px">${label}</div><div style="font-size:24px;font-weight:900;line-height:1.1">${value}</div></div>`;
  // قرار ٥١/٥٢: تنبيه للأدمن على التسليم من غير كود المتكرر — مفيش إيقاف ولا خصم
  const watchCard = watch.length
    ? `<div class="card">
         <div class="card-head"><span class="card-title">تنبيه: تسليم من غير كود متكرر</span><span class="chip red">${ar(watch.length)}</span></div>
         ${watch
           .map(
             (w) => `<div class="kv"><span>${w.courier_name}</span><b>${ar(w.ratio)}٪ من آخر ${ar(w.total)} تسليمة (${ar(w.no_code)})</b></div>`
           )
           .join('')}
         <div class="notice" style="margin-top:6px">تنبيه للعلم بس — مفيش إيقاف ولا خصم (قرار ٥١/٥٢).</div>
       </div>`
    : '';
  const ticketCard = tickets.length
    ? `<div class="card">
         <div class="card-head"><span class="card-title">تذاكر مفتوحة</span><span class="chip red">${ar(tickets.length)}</span></div>
         <div class="notice">في تبويب «التذاكر» — كل تذكرة محتاجة قرار من الدعم.</div>
       </div>`
    : '';
  root.innerHTML = adminShell(
    `<h2 class="page-title">نظرة عامة</h2>
     <p class="page-sub">أرقام تشغيلية — من غير رسوم (قرار ٩٢).</p>
     ${watchCard}
     ${ticketCard}
     <div class="row2">
       ${block('طلبات النهارده', ar(v.today_orders || 0))}
       ${block('طلبات مفتوحة', ar(v.open_orders || 0))}
     </div>
     <div class="row2" style="margin-top:8px">
       ${block('نزاعات مفتوحة', ar(v.disputes || 0))}
       ${block('توثيق مستني', ar(v.docs_queue || 0))}
     </div>
     <div class="row2" style="margin-top:8px">
       ${block('كاش في الطريق', money(v.cash_in_transit || 0))}
       ${block('مكتملة', ar(v.completed || 0))}
     </div>
     <div class="row2" style="margin-top:8px">
       ${block('ملغية', ar(v.cancelled || 0))}
       ${block('مرتجعة', ar(v.returned || 0))}
     </div>
     <span class="hint">البلوكات ثابتة ومفيش داشبورد قابل للتخصيص (قرار ١٤٠).</span>`,
    tabs
  );
  bindSupportTabs(root);
}

// قرار ١٠٧: طلبات سحب الرصيد — الدعم/المدير بيوافق أو يرفض بملاحظة إجبارية
async function renderSupportWithdrawals(root, tabs) {
  let list = [];
  try {
    const r = await api('/api/support/withdrawals');
    list = r.withdrawals || [];
  } catch (e) {
    list = [];
  }
  const rows = list.length
    ? list
        .map(
          (x) => `<div class="card">
        <div class="card-head"><b style="font-size:12px">${x.name}</b>
          <span class="chip ${x.status === 'approved' ? 'green' : x.status === 'rejected' ? 'red' : 'blue'}">${
            x.status === 'approved' ? 'اتوافق' : x.status === 'rejected' ? 'اترفض' : 'بانتظار القرار'
          }</span>
        </div>
        <div class="kv"><span>المبلغ</span><b>${money(x.amount)}</b></div>
        <div class="kv"><span>الدور</span><b>${x.role === 'merchant' ? 'تاجر' : 'مندوب'}</b></div>
        <div class="kv"><span>وقت الطلب</span><b>${timeOf(x.requested_at)}</b></div>
        ${
          x.status === 'pending'
            ? `${isManager() ? '' : '<div class="notice">صرف طلبات السحب للمدير بس (قرار ٣٧/١٧١).</div>'}<div class="field" style="margin-top:8px" ${isManager() ? '' : 'hidden'}><label>ملاحظة القرار <span class="req">*</span></label>
                 <input id="wdn-${x.id}" placeholder="مثال: اتحول على المحفظة" /></div>
               ${isManager() ? `<div class="row2" style="margin-top:6px">
                 <button class="btn small" data-wd="${x.id}" data-approve="1">موافقة وصرف</button>
                 <button class="btn ghost small" data-wd="${x.id}" data-approve="0">رفض</button>
               </div>` : ''}`
            : x.note
              ? `<div class="kv"><span>ملاحظة</span><b>${x.note}</b></div>`
              : ''
        }
      </div>`
        )
        .join('')
    : `<div class="empty">${ICON.empty}<div>مفيش طلبات سحب.</div></div>`;
  root.innerHTML = adminShell(
    `<h2 class="page-title">طلبات السحب</h2>
     <p class="page-sub">الصرف بيخصم من الرصيد المتاح وبيتسجل في حركة المحفظة وسجل التدقيق.</p>
     ${rows}`,
    tabs
  );
  bindSupportTabs(root);
  root.querySelectorAll('[data-wd]').forEach((n) =>
    n.addEventListener('click', async () => {
      const id = n.dataset.wd;
      const note = ((root.querySelector('#wdn-' + id) || {}).value || '').trim();
      if (!note) return toast('ملاحظة القرار إجبارية', true);
      try {
        await api(`/api/support/withdrawals/${id}/decide`, { approve: n.dataset.approve === '1', note });
        toast(n.dataset.approve === '1' ? 'الطلب اتصرف' : 'الطلب اترفض');
        renderSupport();
      } catch (e) {
        toast(e.message, true);
      }
    })
  );
}

// قرار ٥٧/٥٨/٥٩/١١٩: تذاكر «مش قادر أوصل» — الدعم بيحسمها من التطبيق بعد مكالمة للطرفين
function renderSupportTickets(root, tabs) {
  const list = S.data.tickets || [];
  const rows = list.length
    ? list
        .map(
          (t) => `<div class="card" data-ticket="${t.id}">
        <div class="card-head"><b style="font-size:12px">تذكرة #${ar(t.id)} · ${t.number}</b>
          <span style="display:flex;gap:4px">${t.escalated ? '<span class="chip red">متصعّد للمدير</span>' : ''}<span class="chip warn">مفتوحة</span></span>
        </div>
        <div class="kv"><span>المندوب</span><b>${t.courier_name || '—'}</b></div>
        <div class="kv"><span>العميل</span><b>${t.drop_name} · <span dir="ltr">${t.drop_phone}</span></b></div>
        <div class="kv"><span>محاولات الاتصال</span><b>${ar(t.call_attempts)}</b></div>
        <div class="kv"><span>وقت الفتح</span><b>${timeOf(t.opened_at)}</b></div>
        ${t.problem_text ? `<div class="kv"><span>المشكلة</span><b style="max-width:180px;text-align:left">${t.problem_text}</b></div>` : ''}
        <div class="field" style="margin-top:8px">
          <label>ملاحظة القرار <span class="req">*</span></label>
          <textarea class="tnote" id="tnote-${t.id}" maxlength="300" placeholder="اتصلت بالطرفين و…"></textarea>
        </div>
        <div class="row2" style="margin-top:6px">
          <button class="btn small" data-tdecide="retry" data-tid="${t.id}">إعادة محاولة</button>
          <button class="btn ghost small" data-tdecide="return" data-tid="${t.id}">إرجاع للتاجر</button>
        </div>
        <button class="btn ghost small" style="width:100%;margin-top:6px" data-tdecide="cancel" data-tid="${t.id}">إلغاء الأوردر</button>
      </div>`
        )
        .join('')
    : `<div class="empty">${ICON.empty}<div>مفيش تذاكر مفتوحة.<br>«مش قادر أوصل» من المندوب بيفتح تذكرة هنا تلقائيًا.</div></div>`;
  // بند ١١٨: شكاوى المندوب/التاجر — لازم الدعم يرد في نافذة ٢٤ ساعة
  const comps = S.data.openComplaints || [];
  const compRows = comps.length
    ? comps
        .map((c) => {
          const hrs = Math.floor((c.age_minutes || 0) / 60);
          const mins = (c.age_minutes || 0) % 60;
          const age = hrs > 0 ? `${ar(hrs)} س ${ar(mins)} د` : `${ar(mins)} د`;
          return `<div class="card" data-complaint="${c.id}">
        <div class="card-head"><b style="font-size:12px">شكوى #${ar(c.id)} · ${c.order_number}</b>
          <span class="chip ${c.late ? 'red' : 'warn'}">${c.late ? 'فاتت الـ٢٤ ساعة' : 'فاضل ' + (hrs >= 0 ? ar(Math.max(0, 24 - hrs)) + ' س' : '')}</span></div>
        <div class="kv"><span>مقدّمها</span><b>${c.role === 'courier' ? 'المندوب' : 'التاجر'}</b></div>
        <div class="kv"><span>من</span><b>${age}</b></div>
        <div class="kv"><span>الشكوى</span><b style="max-width:190px;text-align:left">${escText(c.body)}</b></div>
        <div class="field" style="margin-top:8px">
          <label>رد الدعم <span class="req">*</span></label>
          <textarea class="cnote" id="cnote-${c.id}" maxlength="300" placeholder="اتكلمت مع الطرفين و…"></textarea>
        </div>
        <button class="btn small" style="width:100%;margin-top:6px" data-chandle="${c.id}">تم الرد — اقفل الشكوى</button>
      </div>`;
        })
        .join('')
    : '<div class="empty">مفيش شكاوى مفتوحة.</div>';
  root.innerHTML = adminShell(
    `<h2 class="page-title">التذاكر</h2>
     <p class="page-sub">مفيش خطوة رد من التاجر — الدعم بيحسم بمكالمة للطرفين (قرار ٥٨/٥٩).</p>
     ${rows}
     <h2 class="page-title" style="margin-top:14px">الشكاوى</h2>
     <p class="page-sub">شكاوى المندوب أو التاجر — الرد مطلوب في ٢٤ ساعة (بند ١١٨).</p>
     ${compRows}`,
    tabs
  );
  bindSupportTabs(root);
  root.querySelectorAll('[data-chandle]').forEach((n) =>
    n.addEventListener('click', async () => {
      const id = n.dataset.chandle;
      const note = (root.querySelector('#cnote-' + id) || {}).value || '';
      if (!note.trim()) return toast('اكتب رد الدعم الأول', true);
      try {
        await api(`/api/support/complaints/${id}/handle`, { note });
        await refresh();
        renderSupport();
        toast('الشكوى اتقفلت والرد اتبعت لصاحبها');
      } catch (e) {
        toast(e.message, true);
      }
    })
  );
  root.querySelectorAll('[data-tdecide]').forEach((n) =>
    n.addEventListener('click', async () => {
      const id = n.dataset.tid;
      const note = (root.querySelector('#tnote-' + id) || {}).value || '';
      if (!note.trim()) return toast('اكتب ملاحظة القرار الأول', true);
      try {
        await api(`/api/support/tickets/${id}/decide`, { decision: n.dataset.tdecide, note });
        await refresh();
        renderSupport();
        toast('القرار اتسجل — الأوردر اتحدّث');
      } catch (e) {
        toast(e.message, true);
      }
    })
  );
}

// البند ٢٢: قائمة مراجعة الأوردرات اللي قيمتها المعلنة أكبر من ١٠٠٠ ج
function renderSupportReview(root, tabs) {
  const q = (S.data && S.data.reviewQueue) || [];
  const rows = q.length
    ? q
        .map(
          (o) => `<div class="card">
        <div class="card-head"><b style="font-size:13px"><bdi dir="ltr">#${o.number}</bdi></b><span class="chip blue">مستني مراجعة</span></div>
        <div class="kv"><span>القيمة المعلنة</span><b>${money(o.declared_value || 0)}</b></div>
        <div class="kv"><span>السعر المقترح</span><b>${money(o.suggested_price || 0)}</b></div>
        <div class="kv"><span>الدفع عند الاستلام</span><b>${money(o.cod_amount || 0)}</b></div>
        <div class="kv"><span>من</span><b>${shortAddr(o.pickup_address)}</b></div>
        <div class="kv"><span>إلى</span><b>${shortAddr(o.drop_address)}</b></div>
        <div class="kv"><span>النوع</span><b>${shortType(o)}</b></div>
        <input class="input-control" id="rr-${o.id}" placeholder="سبب الرفض (مطلوب عند الرفض)" style="margin-top:8px" />
        <div style="display:flex;gap:8px;margin-top:8px">
          <button class="btn dark small" style="flex:1" data-review-ok="${o.id}">قبول ونشر</button>
          <button class="btn ghost small" style="flex:1" data-review-no="${o.id}">رفض وإرجاع للتاجر</button>
        </div>
      </div>`
        )
        .join('')
    : `<div class="empty">${ICON.empty}<div>مفيش أوردرات مستنية مراجعة.</div></div>`;

  root.innerHTML = adminShell(
    `<h2 class="page-title">مراجعة الأوردرات</h2>
     <p class="page-sub">${q.length ? `${ar(q.length)} أوردر بقيمة معلنة أكبر من ١٠٠٠ ج · الأقدم أولًا` : 'مفيش أوردرات مستنية مراجعة'}</p>
     ${rows}`,
    tabs
  );

  root.querySelectorAll('[data-stab]').forEach((n) =>
    n.addEventListener('click', () => {
      supportTab = n.dataset.stab;
      docsOpen = null;
      disputeOpen = null;
      supportOrder = null;
      courierFile = null;
      if (supportTab === 'docs') loadDocs();
      else if (supportTab === 'finance') loadFinance();
      else if (supportTab === 'reports') loadReports();
      else if (supportTab === 'settings') loadPlatformSettings();
      else if (supportTab === 'users') loadAdminUsers();
      else if (supportTab === 'audit') loadAudit();
      else renderSupport();
    })
  );

  const decide = async (id, decision) => {
    const box = root.querySelector(`#rr-${id}`);
    const reason = box ? box.value.trim() : '';
    if (decision === 'reject' && !reason) {
      alert('اكتب سبب الرفض الأول — بيروح للتاجر مع الأوردر.');
      return;
    }
    const out = await api(`/api/support/review/${id}`, { decision, reason });
    if (out && out.error) {
      alert(out.error);
      return;
    }
    await refresh();
    renderSupport();
  };
  root.querySelectorAll('[data-review-ok]').forEach((n) => n.addEventListener('click', () => decide(n.dataset.reviewOk, 'approve')));
  root.querySelectorAll('[data-review-no]').forEach((n) => n.addEventListener('click', () => decide(n.dataset.reviewNo, 'reject')));
}

function renderSupportLive(root, tabs) {
  const list = S.data.liveOrders || [];
  const rows = list.length
    ? list
        .map(
          (o) => `<div class="card">
        <div class="card-head"><b style="font-size:12px">${o.number}</b>
          <span style="display:flex;gap:4px">${o.is_first_order ? '<span class="chip warn">أول أوردر للتاجر</span>' : ''}${statusChip(o.status)}</span>
        </div>
        <div class="kv"><span>المسار</span><b>${o.pickup_address} ← ${o.drop_address}</b></div>
        <div class="kv"><span>المندوب</span><b>${o.courier_id ? 'محمد سيد' : 'لسه مفيش'}</b></div>
        <div class="kv"><span>آخر نقطة موقع</span><b>${o.last_location ? `${ar(o.last_location.lat.toFixed(4))} ، ${ar(o.last_location.lng.toFixed(4))} · ${timeOf(o.last_location.at)}` : 'مفيش'}</b></div>
        <div class="kv"><span>السعر / COD</span><b>${money(o.agreed_price || o.suggested_price)} · ${money(o.cod_amount || 0)}</b></div>
        <div class="kv"><span>مين ألغى</span><b>${cancelActor(o)}</b></div>
        <button class="btn ghost small" style="margin-top:8px" data-live-order="${o.id}">تفاصيل الطلب</button>
      </div>`
        )
        .join('')
    : `<div class="empty">${ICON.empty}<div>مفيش طلبات حية.</div></div>`;
  root.innerHTML = adminShell(
    `<h2 class="page-title">الطلبات الحية</h2>
     <p class="page-sub">${ar(list.length)} طلب · آخر نقطة موقع لكل طلب (قرار ١١١/١٩٠).</p>
     ${rows}`,
    tabs
  );
  bindSupportTabs(root);
  root.querySelectorAll('[data-live-order]').forEach((n) =>
    n.addEventListener('click', () => openOrderDetail(Number(n.dataset.liveOrder)))
  );
}

function cancelActor(o) {
  const ev = (o.events || []).filter((e) => e.type === 'cancelled').slice(-1)[0];
  if (!ev) return '—';
  const map = { merchant: 'التاجر', courier: 'المندوب', support: 'الدعم', admin: 'الأدمن' };
  return map[ev.actor] || ev.actor;
}

const DOC_LABELS = {
  id_front: 'البطاقة — وش',
  id_back: 'البطاقة — ضهر',
  selfie: 'صورة شخصية',
  license: 'رخصة القيادة',
  vehicle_license: 'رخصة المركبة',
  national_id: 'البطاقة — وش',
  national_id_back: 'البطاقة — ضهر',
};

function docImages(d) {
  const keys = d.kind === 'merchant' ? ['national_id', 'national_id_back', 'selfie'] : ['id_front', 'id_back', 'selfie', 'license', 'vehicle_license'];
  return keys.filter((k) => d[k]);
}

// مدة الانتظار بأرقام لاتينية: ٥ العربي شبه ٠ على الشاشة
function waitingText(h) {
  const n = Number(h) || 0;
  return n > 0 ? `${ar(n)} ساعة` : 'أقل من ساعة';
}

function docStatusChip(d) {
  if (d.status === 'approved') return '<span class="chip green">اتقبل</span>';
  if (d.status === 'rejected') return '<span class="chip red">اترفض</span>';
  return '<span class="chip">بانتظار المراجعة خلال ساعات الدعم</span>';
}

// A4 — طابور التوثيق: الأقدم أولًا + مدة انتظار + فلتر للدور (قرار ١٨٤/١٨٦)
function renderSupportDocs(root, tabs) {
  const all = docsQueue || [];
  const rows = all
    .filter((d) => docsKind === 'all' || d.kind === docsKind)
    .map(
      (d) => `<div class="card" data-open-doc="${d.kind}-${d.id}" style="cursor:pointer">
      <div class="card-head"><b style="font-size:13px">${d.kind === 'merchant' ? d.shop_name || 'تاجر' : d.courier_name}</b>${docStatusChip(d)}</div>
      <div class="kv"><span>النوع</span><b>${d.kind === 'merchant' ? 'توثيق تاجر (اختياري)' : 'توثيق مندوب'}</b></div>
      <div class="kv"><span>مستني</span><b>${waitingText(d.waiting_hours)}</b></div>
      <div class="kv"><span>الهاتف</span><b dir="ltr">${d.courier_phone || d.phone || ''}</b></div>
      <button class="btn ghost small" style="margin-top:8px" data-open-btn="${d.kind}-${d.id}">فتح الملف والقرار</button>
    </div>`
    )
    .join('');

  const filters = [
    ['all', 'الكل'],
    ['courier', 'مناديب'],
    ['merchant', 'تجار'],
  ]
    .map(([k, l]) => `<button class="chip-btn ${docsKind === k ? 'on' : ''}" data-dkind="${k}">${l}</button>`)
    .join('');

  root.innerHTML = `
    <div class="statusbar"><span>٩:٤١</span><span class="dots">●●●●</span></div>
    <header class="appbar">
      <div class="brand">${ICON.box}<span>توصيلة</span></div>
      <span class="role-chip">${S.me && S.me.admin_role === 'manager' ? 'مدير' : 'دعم'}</span>
    </header>
    <div class="body">
      ${tabs}
      <h2 class="page-title">توثيق المناديب والتجار</h2>
      <p class="page-sub">${
        all.length ? `${ar(all.length)} طلب بانتظار المراجعة · الأقدم أولًا` : 'مفيش طلبات توثيق'
      }</p>
      <div class="chip-grid" style="margin-bottom:10px">${filters}</div>
      ${rows || `<div class="empty">${ICON.empty}<div>مفيش طلبات توثيق دلوقتي.</div></div>`}
    </div>`;

  root.querySelectorAll('[data-stab]').forEach((n) =>
    n.addEventListener('click', () => {
      supportTab = n.dataset.stab;
      docsOpen = null;
      disputeOpen = null;
      supportOrder = null;
      courierFile = null;
      if (supportTab === 'docs') loadDocs();
      else if (supportTab === 'finance') loadFinance();
      else if (supportTab === 'reports') loadReports();
      else if (supportTab === 'settings') loadPlatformSettings();
      else if (supportTab === 'users') loadAdminUsers();
      else if (supportTab === 'audit') loadAudit();
      else if (supportTab === 'broadcast') renderSupport();
      else renderSupport();
    })
  );
  root.querySelectorAll('[data-dkind]').forEach((n) =>
    n.addEventListener('click', () => {
      docsKind = n.dataset.dkind;
      renderSupportDocs(root, tabs);
    })
  );
  // المفتاح بالنوع + الرقم: جدول المناديب وجدول التجار كل واحد بيبدأ من ١
  const open = (key) => {
    const [kind, id] = String(key).split('-');
    docsOpen = (docsQueue || []).find((d) => d.kind === kind && String(d.id) === String(id)) || null;
    renderSupport();
  };
  root.querySelectorAll('[data-open-btn]').forEach((n) =>
    n.addEventListener('click', (e) => {
      e.stopPropagation();
      open(n.dataset.openBtn);
    })
  );
  root.querySelectorAll('[data-open-doc]').forEach((n) =>
    n.addEventListener('click', () => open(n.dataset.openDoc))
  );
}

// A5 — ملف التوثيق والقرار (قرار ١٨٤/١٨٦ + إعادة تقديم بعد ٤٨ ساعة)
function renderSupportDocDetail(root, tabs) {
  const d = docsOpen;
  if (!d) return renderSupportDocs(root, tabs);
  const imgs = docImages(d)
    .map(
      (k) => `<div class="kv"><span>${DOC_LABELS[k] || k}</span></div>
      <img src="${d[k]}" style="width:100%;max-height:170px;object-fit:cover;border-radius:9px;margin:2px 0 9px" />`
    )
    .join('');
  const isMerchant = d.kind === 'merchant';

  root.innerHTML = `
    <div class="statusbar"><span>٩:٤١</span><span class="dots">●●●●</span></div>
    <header class="appbar">
      <div class="brand">${ICON.box}<span>توصيلة</span></div>
      <span class="role-chip">${S.me && S.me.admin_role === 'manager' ? 'مدير' : 'دعم'}</span>
    </header>
    <div class="body">
      ${tabs}
      <h2 class="page-title">ملف التوثيق</h2>
      <p class="page-sub">${isMerchant ? 'توثيق تاجر اختياري' : 'توثيق مندوب'} · ${docStatusChip(d)}</p>
      <div class="card">
        <div class="kv"><span>الاسم</span><b>${isMerchant ? d.shop_name || 'تاجر' : d.courier_name}</b></div>
        <div class="kv"><span>الهاتف</span><b dir="ltr">${d.courier_phone || d.phone || ''}</b></div>
        <div class="kv"><span>مستني</span><b>${waitingText(d.waiting_hours)}</b></div>
        <div class="kv"><span>اتقدم في</span><b dir="ltr">${(d.submitted_at || '').slice(0, 16).replace('T', ' ')}</b></div>
      </div>
      <div class="card">
        <div class="card-head"><span class="card-title">القرار</span></div>
        <button class="btn" data-approve="${d.id}">قبول التوثيق</button>
        <button class="btn ghost" style="margin-top:6px" data-reject-open="${d.id}">رفض</button>
        <div id="rej-${d.id}" hidden style="margin-top:8px">
          <div class="field"><input id="rejtext-${d.id}" placeholder="سبب الرفض (إجباري)" /></div>
          <span class="hint">${
            isMerchant ? 'سبب الرفض بيظهر للتاجر في حسابه.' : 'سبب الرفض بيظهر للمندوب، ويقدر يرفع تاني بعد ٤٨ ساعة.'
          }</span>
          <button class="btn small" style="margin-top:6px" data-reject="${d.id}">تأكيد الرفض</button>
        </div>
      </div>
      <div class="card">
        <div class="card-head"><span class="card-title">المستندات</span><span class="chip">${docImages(d).length} صورة</span></div>
        ${imgs || '<span class="hint">مفيش صور مرفوعة.</span>'}
      </div>
      <button class="btn ghost" id="backDocs">رجوع للطابور</button>
    </div>`;

  root.querySelectorAll('[data-stab]').forEach((n) =>
    n.addEventListener('click', () => {
      supportTab = n.dataset.stab;
      docsOpen = null;
      disputeOpen = null;
      supportOrder = null;
      courierFile = null;
      if (supportTab === 'docs') loadDocs();
      else if (supportTab === 'finance') loadFinance();
      else if (supportTab === 'reports') loadReports();
      else if (supportTab === 'settings') loadPlatformSettings();
      else if (supportTab === 'users') loadAdminUsers();
      else if (supportTab === 'audit') loadAudit();
      else if (supportTab === 'broadcast') renderSupport();
      else renderSupport();
    })
  );
  const back = root.querySelector('#backDocs');
  if (back)
    back.addEventListener('click', () => {
      docsOpen = null;
      loadDocs();
    });
  root.querySelectorAll('[data-approve]').forEach((n) =>
    n.addEventListener('click', async () => {
      try {
        await api(`/api/support/docs/${n.dataset.approve}`, { decision: 'approve', kind: d.kind });
        toast(isMerchant ? 'توثيق التاجر اتقبل' : 'توثيق المندوب اتقبل');
        docsOpen = null;
        docsKind = 'all';
        loadDocs();
      } catch (e) {
        toast(e.message, true);
      }
    })
  );
  root.querySelectorAll('[data-reject-open]').forEach((n) =>
    n.addEventListener('click', () => {
      const box = root.querySelector('#rej-' + n.dataset.rejectOpen);
      if (box) box.hidden = false;
    })
  );
  root.querySelectorAll('[data-reject]').forEach((n) =>
    n.addEventListener('click', async () => {
      const reason = (root.querySelector('#rejtext-' + n.dataset.reject) || {}).value || '';
      if (!reason.trim()) return toast('سبب الرفض إجباري', true);
      try {
        await api(`/api/support/docs/${n.dataset.reject}`, { decision: 'reject', reason, kind: d.kind });
        toast('التوثيق اترفض');
        docsOpen = null;
        docsKind = 'all';
        loadDocs();
      } catch (e) {
        toast(e.message, true);
      }
    })
  );
}


// ---------------------------------------------------------------- العروض (شريحة ٣)
let detailPollTimer = null;
function stopDetailPoll() {
  if (detailPollTimer) {
    clearInterval(detailPollTimer);
    detailPollTimer = null;
  }
}

// شاشة تفاصيل الأوردر بتعيد سحب العروض كل ١٠ ثواني وبعد أي re-render،
// عشان العرض المضاد يظهر من غير إعادة تحميل الصفحة (قرار ٧٣ بيتكلم عن القوايم بس).
function watchDetail(role, orderId) {
  stopDetailPoll();
  const mine = () => (role === 'courier' ? S.courier.offers || [] : S.merchant.offers || []);
  const onDetail = () =>
    role === 'courier'
      ? S.courier.view === 'detail' && S.courier.orderId === orderId
      : S.merchant.view === 'detail' && S.merchant.orderId === orderId;
  const tick = async () => {
    if (!onDetail()) return stopDetailPoll();
    const before = JSON.stringify(mine());
    await loadOffers(orderId, role);
    if (JSON.stringify(mine()) !== before && onDetail()) {
      if (role === 'courier') renderCourier();
      else renderMerchant();
    }
  };
  tick();
  detailPollTimer = setInterval(tick, 10000);
}

async function loadOffers(orderId, who) {
  try {
    const r = await api(`/api/orders/${orderId}/offers`);
    if (who === 'courier') S.courier.offers = r.offers;
    else S.merchant.offers = r.offers;
  } catch (e) {
    if (who === 'courier') S.courier.offers = [];
    else S.merchant.offers = [];
  }
}

document.addEventListener('click', async (ev) => {
  const t = ev.target.closest('[data-accept-offer],[data-counter-open],[data-counter-send],[data-reject-offer]');
  if (!t) return;
  try {
    if (t.dataset.acceptOffer) {
      await api(`/api/offers/${t.dataset.acceptOffer}/accept`, {});
      await refresh();
      if (S.role === 'merchant') {
        await loadOffers(S.merchant.orderId, 'merchant');
        renderMerchant();
      } else {
        S.courier.view = 'accepted';
        renderCourier();
      }
      toast('تم الاتفاق — الأوردر اتعيّن');
    } else if (t.dataset.counterOpen) {
      const box = document.getElementById('cnt-' + t.dataset.counterOpen);
      if (box) box.hidden = false;
    } else if (t.dataset.counterSend) {
      const v = Number((document.getElementById('cntp-' + t.dataset.counterSend) || {}).value);
      if (!v) return toast('اكتب السعر', true);
      await api(`/api/offers/${t.dataset.counterSend}/counter`, { price: v });
      if (S.role === 'merchant') {
        await loadOffers(S.merchant.orderId, 'merchant');
        renderMerchant();
      } else {
        await loadOffers(S.courier.orderId, 'courier');
        renderCourier();
      }
      toast('العرض المضاد اتبعت');
    } else if (t.dataset.rejectOffer) {
      await api(`/api/offers/${t.dataset.rejectOffer}/reject`, {});
      if (S.role === 'merchant') {
        await loadOffers(S.merchant.orderId, 'merchant');
        renderMerchant();
      } else {
        await loadOffers(S.courier.orderId, 'courier');
        renderCourier();
      }
      toast('العرض اترفض');
    }
  } catch (e) {
    toast(e.message, true);
  }
});

document.addEventListener('click', async (ev) => {
  if (!ev.target.closest('#sendOffer')) return;
  try {
    const price = numOf('#offerPrice');
    const eta = Number(document.getElementById('offerEta').value);
    await api(`/api/orders/${S.courier.orderId}/offers`, { price, eta_min: eta });
    await loadOffers(S.courier.orderId, 'courier');
    await refresh();
    renderCourier();
    toast('عرضك اتبعت للتاجر');
  } catch (e) {
    toast(e.message, true);
  }
});


// ---------------------------------------------------------------- النزاعات (شريحة ٥)
// ---------------------------------------------------------------- النزاعات (A7) والقرار (A8) وتفاصيل الطلب (A3)
const DISPUTE_REASONS = ['تأخير', 'ضياع', 'تلف', 'فرق فلوس', 'سلوك المندوب', 'أخرى'];
let disputeOpen = null; // النزاع المفتوح في A8
let supportOrder = null; // الأوردر المفتوح في A3

function slaLine(d) {
  const opened = new Date(d.opened_at).getTime();
  const left = 24 - (Date.now() - opened) / 3600000;
  if (d.status !== 'open') return `<span class="chip green">اتحسم</span>`;
  return left > 0
    ? `<span class="chip warn">الرد الأول فاضل ${Math.max(0, Math.round(left))} ساعة</span>`
    : `<span class="chip red">تعدّى الـ٢٤ ساعة</span>`;
}

function openOrderDetail(id) {
  supportOrder = id;
  renderSupport();
}

// A7 — قائمة النزاعات
function renderSupportDisputes(root, tabs) {
  const list = S.data.openDisputes || [];
  const orders = S.data.merchantOrders || [];
  const rows = list.length
    ? list
        .map(
          (d) => `<div class="card">
      <div class="card-head"><b style="font-size:13px">${d.number}</b><span style="display:flex;gap:4px"><span class="chip red">قيد نزاع</span>${slaLine(d)}</span></div>
      <div class="kv"><span>السبب</span><b>${d.reason}</b></div>
      ${d.description ? `<div class="kv"><span>الوصف</span><b style="max-width:180px;text-align:left">${d.description}</b></div>` : ''}
      <div style="display:flex;gap:6px;margin-top:9px">
        <button class="btn small" data-open-dispute="${d.id}">القرار</button>
        <button class="btn ghost small" data-open-order="${d.order_id}">تفاصيل الطلب</button>
      </div>
    </div>`
        )
        .join('')
    : `<div class="empty">${ICON.empty}<div>مفيش نزاعات مفتوحة.</div></div>`;

  root.innerHTML = `
    <div class="statusbar"><span>٩:٤١</span><span class="dots">●●●●</span></div>
    <header class="appbar">
      <div class="brand">${ICON.box}<span>توصيلة</span></div>
      <span class="role-chip">${S.me && S.me.admin_role === 'manager' ? 'مدير' : 'دعم'}</span>
    </header>
    <div class="body">
      ${tabs}
      <h2 class="page-title">النزاعات</h2>
      <p class="page-sub">الدعم هو اللي بيفتح النزاع (قرار ١٤٧) · الرد الأول خلال ٢٤ ساعة (قرار ٤١).</p>
      ${rows}

      <div class="card">
        <div class="card-head"><span class="card-title">فتح نزاع</span></div>
        <div class="field">
          <label>الأوردر</label>
          <select id="dispOrder">${orders.map((o) => `<option value="${o.id}">${o.number} — ${o.drop_name}</option>`).join('')}</select>
        </div>
        <div class="field" style="margin-top:8px">
          <label>السبب (قايمة مقفولة — قرار ١٢٠)</label>
          <select id="dispReason">${DISPUTE_REASONS.map((r) => `<option>${r}</option>`).join('')}</select>
        </div>
        <div class="field" style="margin-top:8px"><label>الوصف</label><textarea id="dispDesc" placeholder="تفاصيل إضافية (لو السبب «أخرى» اكتبه هنا)"></textarea></div>
        <button class="btn" style="margin-top:9px" id="openDispute">فتح النزاع</button>
      </div>
    </div>`;

  bindSupportTabs(root);
  root.querySelectorAll('[data-open-dispute]').forEach((n) =>
    n.addEventListener('click', () => {
      disputeOpen = list.find((d) => String(d.id) === String(n.dataset.openDispute)) || null;
      renderSupport();
    })
  );
  const am = root.querySelector('#assignMgr');
  if (am)
    am.addEventListener('click', async () => {
      try {
        await api(`/api/support/disputes/${d.id}/assign`, { to: 'manager' });
        await refresh();
        const fresh = (S.data.openDisputes || []).find((x) => x.id === d.id);
        disputeOpen = fresh || { ...d, assigned_role: 'manager' };
        renderSupport();
        toast('النزاع اتسند للمدير العام');
      } catch (e) {
        toast(e.message, true);
      }
    });
  root.querySelectorAll('[data-open-order]').forEach((n) =>
    n.addEventListener('click', () => openOrderDetail(Number(n.dataset.openOrder)))
  );
  const openBtn = root.querySelector('#openDispute');
  if (openBtn)
    openBtn.addEventListener('click', async () => {
      try {
        const reasonSel = root.querySelector('#dispReason').value;
        const desc = (root.querySelector('#dispDesc') || {}).value || '';
        await api('/api/support/disputes', {
          order_id: Number(root.querySelector('#dispOrder').value),
          reason: reasonSel === 'أخرى' ? desc || 'أخرى' : reasonSel,
          description: desc,
        });
        await refresh();
        toast('النزاع اتفتح — الطلب اتقفل لحد الحسم');
      } catch (e) {
        toast(e.message, true);
      }
    });
}

// A8 — تفاصيل النزاع والقرار
function renderSupportDisputeDetail(root, tabs) {
  const d = disputeOpen;
  if (!d) return renderSupportDisputes(root, tabs);
  const order = (S.data.merchantOrders || []).find((o) => o.id === d.order_id) || null;
  const messages = (order && order.messages) || [];
  const chatRows = messages.length
    ? messages
        .map(
          (m) => `<div class="kv"><span>${m.sender === 'merchant' ? 'التاجر' : 'المندوب'}</span><b style="max-width:190px;text-align:left">${m.body}</b></div>`
        )
        .join('')
    : '<span class="hint">مفيش رسائل في الشات.</span>';

  root.innerHTML = `
    <div class="statusbar"><span>٩:٤١</span><span class="dots">●●●●</span></div>
    <header class="appbar">
      <div class="brand">${ICON.box}<span>توصيلة</span></div>
      <span class="role-chip">${S.me && S.me.admin_role === 'manager' ? 'مدير' : 'دعم'}</span>
    </header>
    <div class="body">
      ${tabs}
      <h2 class="page-title">تفاصيل النزاع</h2>
      <p class="page-sub">${d.number} · ${d.reason} · ${slaLine(d)}</p>
      <div class="card tight">
        <div class="kv"><span>مسند لـ</span><b>${d.assigned_role === 'manager' ? 'المدير العام' : 'دعم فني'}</b></div>
        ${
          d.assigned_role === 'manager'
            ? '<span class="hint">النزاع عند المدير العام (قرار ١٤٨/١٦١).</span>'
            : '<button class="btn ghost small" style="width:100%;margin-top:6px" id="assignMgr">إسناد للمدير العام</button>'
        }
      </div>
      ${d.description ? `<div class="card"><div class="card-head"><span class="card-title">وصف النزاع</span></div><p class="page-sub">${d.description}</p></div>` : ''}

      <div class="card">
        <div class="card-head"><span class="card-title">الأدلة</span><span class="chip">${messages.length} رسالة</span></div>
        ${chatRows}
        <div class="kv" style="margin-top:8px"><span>كود الاستلام</span><b dir="ltr">${order ? order.pickup_code : '—'}</b></div>
        <div class="kv"><span>كود التسليم</span><b dir="ltr">${order ? order.delivery_code : '—'}</b></div>
        <div class="kv"><span>مسار الموقع</span><b>${order && order.locations && order.locations.length ? order.locations.length + ' نقطة' : 'مفيش'}</b></div>
        ${order && order.pickup_photo ? `<div style="margin-top:8px"><div class="card-label">صورة الشحنة عند الاستلام</div><img src="${order.pickup_photo}" style="width:100%;max-height:200px;object-fit:cover;border-radius:10px;margin-top:4px;cursor:zoom-in" data-zoom="${order.pickup_photo}" /></div>` : ''}
        ${order && order.photo_path ? `<div style="margin-top:8px"><div class="card-label">صورة إثبات التسليم</div><img src="${order.photo_path}" style="width:100%;max-height:200px;object-fit:cover;border-radius:10px;margin-top:4px;cursor:zoom-in" data-zoom="${order.photo_path}" /></div>` : ''}
        <button class="btn ghost small" style="margin-top:8px" data-open-order="${d.order_id}">افتح تفاصيل الطلب كاملة</button>
      </div>

      <div class="card">
        <div class="card-head"><span class="card-title">القرار</span></div>
        <div class="field"><label>نص القرار (إجباري)</label><input id="decText" placeholder="مثال: الأجرة تتحمل مناصفة، والطرد يرجع للتاجر" /></div>
        <div class="field" style="margin-top:8px">
          <label>مصير الأوردر (قرار ١٢٣)</label>
          <select id="decNext">
            <option value="return">الطرد يرجع للتاجر</option>
            <option value="retry">محاولة توصيل تانية</option>
            <option value="complete">إغلاق كمكتمل</option>
            <option value="cancel">إلغاء الأوردر</option>
          </select>
        </div>
        <div class="field" style="margin-top:8px">
          <label>الطرف الخسران (قرار ١٢٠)</label>
          <select id="decLoser">
            <option value="none">مفيش طرف غلطان</option>
            <option value="courier">المندوب</option>
            <option value="merchant">التاجر</option>
          </select>
        </div>
        <div class="field" style="margin-top:8px">
          <label>إجراء على الطرف الغلطان (قرار ٣٨/١٢٥ — من غير خصم مالي)</label>
          <select id="decAction">
            <option value="none">مفيش</option>
            <option value="warning">إنذار</option>
            <option value="suspend">إيقاف</option>
            <option value="ban">حظر (المدير بس)</option>
          </select>
        </div>
        <div class="field" style="margin-top:8px;display:none" id="daysWrap">
          <label>مدة الإيقاف</label>
          <select id="decDays"><option value="7">٧ أيام</option><option value="14">١٤ يوم</option><option value="30">٣٠ يوم</option></select>
        </div>
        <div class="field" style="margin-top:8px"><label>سبب العقوبة (إجباري لو فيه إجراء)</label><input id="decPenaltyReason" placeholder="السبب اللي هيظهر للطرف" /></div>
        <button class="btn" style="margin-top:9px" id="saveDecision">تسجيل القرار</button>
        <span class="hint">الحظر بيوقف مستحقات المندوب لحد ما المدير يقرر (قرار ١٢٥). مفيش أي خصم أو تعويض من التطبيق (قرار ٣٨).</span>
      </div>
      <button class="btn ghost" id="backDisputes">رجوع للنزاعات</button>
    </div>`;

  bindSupportTabs(root);
  const back = root.querySelector('#backDisputes');
  if (back)
    back.addEventListener('click', () => {
      disputeOpen = null;
      renderSupport();
    });
  root.querySelectorAll('[data-open-order]').forEach((n) =>
    n.addEventListener('click', () => openOrderDetail(Number(n.dataset.openOrder)))
  );
  const act = root.querySelector('#decAction');
  const days = root.querySelector('#daysWrap');
  if (act && days) act.addEventListener('change', () => (days.style.display = act.value === 'suspend' ? '' : 'none'));
  const save = root.querySelector('#saveDecision');
  if (save)
    save.addEventListener('click', async () => {
      const decision = (root.querySelector('#decText') || {}).value || '';
      if (!decision.trim()) return toast('القرار إجباري', true);
      const action = act.value;
      const penalty_reason = (root.querySelector('#decPenaltyReason') || {}).value || '';
      if (action !== 'none' && !penalty_reason.trim()) return toast('سبب العقوبة إجباري', true);
      try {
        const r = await api(`/api/support/disputes/${d.id}`, {
          decision,
          loser: root.querySelector('#decLoser').value,
          action,
          suspend_days: Number((root.querySelector('#decDays') || {}).value || 7),
          penalty_reason,
          next: (root.querySelector('#decNext') || {}).value || 'return',
        });
        await refresh();
        toast(
          r.needs_account_review
            ? 'القرار اتسجل — المندوب خسر نزاعين في ٣٠ يوم، محتاج مراجعة حساب'
            : 'القرار اتسجل'
        );
        disputeOpen = null;
        renderSupport();
      } catch (e) {
        toast(e.message, true);
      }
    });
}

// A3 — تفاصيل الطلب الموحّدة (بيانات + شات كدليل + مين ألغى + دليل الأدمن + تأكيد يدوي)
function renderSupportOrder(root, tabs) {
  const id = supportOrder;
  const o = (S.data.merchantOrders || []).find((x) => x.id === id) || (S.data.liveOrders || []).find((x) => x.id === id);
  if (!o) {
    supportOrder = null;
    return renderSupport();
  }
  const messages = o.messages || [];
  const dispute = (S.data.openDisputes || []).find((d) => d.order_id === id) || null;
  const locked = !!dispute;
  const chatRows = messages.length
    ? messages
        .map((m) => `<div class="kv"><span>${m.sender === 'merchant' ? 'التاجر' : 'المندوب'}</span><b style="max-width:190px;text-align:left">${m.body}</b></div>`)
        .join('')
    : '<span class="hint">مفيش رسائل.</span>';

  root.innerHTML = `
    <div class="statusbar"><span>٩:٤١</span><span class="dots">●●●●</span></div>
    <header class="appbar">
      <div class="brand">${ICON.box}<span>توصيلة</span></div>
      <span class="role-chip">${S.me && S.me.admin_role === 'manager' ? 'مدير' : 'دعم'}</span>
    </header>
    <div class="body">
      ${tabs}
      <h2 class="page-title">تفاصيل الطلب</h2>
      <p class="page-sub">${o.number} · ${statusChip(o.status)}</p>

      <div class="card">
        <div class="kv"><span>التاجر</span><b>${o.pickup_name}</b></div>
        <div class="kv"><span>المندوب</span><b>${o.courier_name || (o.courier_id ? 'مندوب #' + o.courier_id : 'لسه مفيش')}</b></div>
        <div class="kv"><span>المستلم</span><b>${o.drop_name} — ${o.drop_address}</b></div>
        <div class="kv"><span>الأجرة / COD</span><b>${money(o.agreed_price || o.suggested_price)} · ${money(o.cod_amount || 0)}</b></div>
        ${o.discount_code ? `<div class="kv"><span>كود الخصم</span><b dir="ltr">${o.discount_code} · − ${money(o.discount_amount)}</b></div>` : ''}
        <div class="kv"><span>مين ألغى</span><b>${cancelActor(o)}</b></div>
        <div class="kv"><span>كود الاستلام / التسليم</span><b dir="ltr">${o.pickup_code} / ${o.delivery_code}</b></div>
      </div>

      <div class="card">
        <div class="card-head"><span class="card-title">الشات كدليل</span><span class="chip">${messages.length} رسالة</span></div>
        ${chatRows}
        ${locked ? '<span class="hint">الشات مقفول للكتابة طول ما فيه نزاع مفتوح (قرار ١٤٦).</span>' : ''}
      </div>

      <div class="card" id="supEvidenceCard">
        <div class="card-head"><span class="card-title">الأدلة المحفوظة في التطبيق</span><span class="chip gray" id="evCount">…</span></div>
        <div id="supEvidence"><span class="hint">بنجيب الأدلة…</span></div>
      </div>

      <div class="card">
        <div class="card-head"><span class="card-title">دليل الأدمن</span></div>
        <div class="field"><input id="evNote" placeholder="وصف الدليل (اختياري)" /></div>
        <label class="photo-pick" for="evPhoto" style="margin-top:8px">${ICON.camera}<span id="evPhoto-name">اختار صورة</span></label>
        <input id="evPhoto" type="file" accept="image/*" style="display:none" />
        <button class="btn ghost small" style="margin-top:8px" id="uploadEvidence">ارفع الدليل</button>
      </div>

      <div class="card">
        <div class="card-head"><span class="card-title">الإجراء</span></div>
        ${
          ['pending_support', 'assigned', 'returning'].includes(o.status)
            ? `<div class="field"><label>سبب التأكيد اليدوي <span class="req">*</span></label>
                 <textarea id="scWhy" maxlength="300" placeholder="اتكلمت مع الطرفين و… (بند ١٦٢)"></textarea></div>
               <button class="btn dark small" style="margin-top:6px" data-confirm="${o.id}" data-confirm-action="${
                 o.status === 'pending_support' ? 'support-confirm' : o.status === 'assigned' ? 'support-confirm-pickup' : 'support-confirm-return'
               }">${
                 o.status === 'pending_support'
                   ? 'اتأكد التسليم بمكالمة — بدون كود'
                   : o.status === 'assigned'
                   ? 'اتأكد الاستلام يدويًا — بدون كود'
                   : 'اتأكد إرجاع الطرد — بدون كود'
               }</button>
               <div class="hint" style="margin-top:6px;display:block">ده الاستثناء الوحيد على قاعدة «مفيش إغلاق من غير كود» — بسبب مكتوب إجباري (بند ١٦٢).</div>`
            : '<span class="hint">التأكيد اليدوي بيظهر لما الأوردر يبقى «بانتظار الدعم» أو «معيّن» أو «في الإرجاع».</span>'
        }
        <button class="btn ghost small" style="margin-top:6px" data-new-dispute="${o.id}">افتح نزاع على الأوردر</button>
        ${
          o.status === 'assigned'
            ? `<div class="tw-support-cancel" style="border-top:1px dashed #f0e9dd;margin-top:10px;padding-top:10px">
                 <div class="card-label" style="margin-bottom:5px">إلغاء من الدعم (بند ١٩٧)</div>
                 <div class="field"><input id="scReason" placeholder="سبب الإلغاء (إجباري)" /></div>
                 <button class="btn small" style="margin-top:8px" id="supportCancel">إلغاء الأوردر — بدون تعويض وبدون رسوم</button>
                 <span class="hint">الإلغاء من الدعم متاح بعد قبول المندوب وقبل الاستلام بس. مفيش رسوم ولا تعويض على أي طرف (قرار ١٠).</span>
               </div>`
            : ''
        }
      </div>

      <div class="card">
        <div class="card-head"><span class="card-title">الخط الزمني</span></div>
        ${(o.events || [])
          .slice()
          .reverse()
          .map((e) => `<div class="kv"><span dir="ltr">${(e.at || '').slice(11, 16)}</span><b style="max-width:210px;text-align:left">${e.text}</b></div>`)
          .join('')}
      </div>
      <button class="btn ghost" id="backFromOrder">رجوع</button>
    </div>`;

  // بند ١٠٥: الأدلة اللي التطبيق بيحفظها (صور الاستلام والتسليم + مسار الموقع + كود المستلم)
  // بتتعرض للدعم كاملة في شاشة الطلب، والدعم بيوثّق عليها من غير ما يخرج منها
  (async () => {
    const box = root.querySelector('#supEvidence');
    if (!box) return;
    try {
      const r = await api(`/api/support/orders/${o.id}`);
      const od = (r && r.order) || o;
      const locs = (r && r.locations) || [];
      const ev = (r && r.admin_evidence) || [];
      const last = locs.length ? locs[locs.length - 1] : null;
      const bits = [];
      bits.push(
        `<div class="kv"><span>كود الاستلام</span><b dir="ltr">${od.pickup_code || '—'}</b></div>` +
          `<div class="kv"><span>كود التسليم (كود المستلم)</span><b dir="ltr">${od.delivery_code || '—'}</b></div>`
      );
      bits.push(
        `<div class="kv"><span>تأكيد التسليم</span><b>${
          od.delivered_at
            ? od.no_code_near != null && od.signature == null
              ? `من غير كود · ${timeOf(od.delivered_at)}`
              : `اتأكد · ${timeOf(od.delivered_at)}`
            : 'لسه'
        }</b></div>`
      );
      if (od.problem_text) bits.push(`<div class="kv"><span>المشكلة اللي كتبها المندوب</span><b style="max-width:200px;text-align:left">${escText(od.problem_text)}</b></div>`);
      bits.push(
        `<div class="kv"><span>مسار الموقع</span><b>${
          locs.length ? `${ar(locs.length)} نقطة · آخرها ${last ? timeOf(last.at) : '—'}` : 'مفيش نقاط'
        }</b></div>`
      );
      if (od.pickup_photo) bits.push(`<div style="margin-top:8px"><div class="card-label">صورة الشحنة عند الاستلام</div><img src="${od.pickup_photo}" style="width:100%;max-height:190px;object-fit:cover;border-radius:10px;margin-top:4px;cursor:zoom-in" data-zoom="${od.pickup_photo}" /></div>`);
      if (od.photo_path) bits.push(`<div style="margin-top:8px"><div class="card-label">صورة إثبات التسليم</div><img src="${od.photo_path}" style="width:100%;max-height:190px;object-fit:cover;border-radius:10px;margin-top:4px;cursor:zoom-in" data-zoom="${od.photo_path}" /></div>`);
      if (ev.length) {
        bits.push(
          `<div style="border-top:1px dashed #f0e9dd;margin-top:9px;padding-top:8px"><div class="card-label">توثيق الدعم (${ar(ev.length)})</div>` +
            ev
              .map(
                (x, i) =>
                  `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:7px">` +
                    `<span style="font-size:11.5px;color:#8a7434">${ar(i + 1)} · ${timeOf(x.at)}</span>` +
                    `<button class="btn ghost small" style="padding:1px 8px;font-size:11px;line-height:1.5;min-width:0;width:auto" data-del-ev="${i}">حذف</button>` +
                  `</div>` +
                  `<div style="font-size:12px;font-weight:700;margin:1px 0 4px">${escText(x.note || 'بدون وصف')}</div>` +
                  `<img src="${x.path}" style="width:100%;max-height:150px;object-fit:cover;border-radius:10px;margin:4px 0 6px;cursor:zoom-in" data-zoom="${x.path}" />`
              )
              .join('') +
            '</div>'
        );
      }
      const cnt = root.querySelector('#evCount');
      if (cnt) cnt.textContent = `توثيق ${ar(ev.length)} · نقاط ${ar(locs.length)}`;
      box.innerHTML = bits.join('');
      bindPhotoZoom();
      box.querySelectorAll('[data-del-ev]').forEach((n) =>
        n.addEventListener('click', async () => {
          if (!confirm('حذف الدليل ده من توثيق الأوردر؟')) return;
          try {
            await api(`/api/support/orders/${o.id}/evidence/${n.dataset.delEv}`, {}, 'DELETE');
            toast('الدليل اتحذف');
            renderSupport();
          } catch (e) {
            toast(e.message, true);
          }
        })
      );
    } catch (e) {
      box.innerHTML = '<span class="hint">مش قادرين نجيب الأدلة دلوقتي.</span>';
    }
  })();

  bindSupportTabs(root);
  const back = root.querySelector('#backFromOrder');
  if (back)
    back.addEventListener('click', () => {
      supportOrder = null;
      renderSupport();
    });
  root.querySelectorAll('[data-confirm]').forEach((n) =>
    n.addEventListener('click', async () => {
      const why = ((root.querySelector('#scWhy') || {}).value || '').trim();
      if (why.length < 10) return toast('سبب التأكيد اليدوي إجباري — اكتب ١٠ حروف على الأقل', true);
      const action = n.dataset.confirmAction || 'support-confirm';
      if (!confirm('تأكيد يدوي بدون كود؟ بيتسجل في سجل التدقيق بالسبب.')) return;
      try {
        await api(`/api/orders/${n.dataset.confirm}/${action}`, { reason: why });
        await refresh();
        toast(action === 'support-confirm-pickup' ? 'الاستلام اتأكد يدويًا' : action === 'support-confirm-return' ? 'الإرجاع اتأكد يدويًا' : 'الأوردر اتقفل — التأكيد اليدوي اتسجل');
      } catch (e) {
        toast(e.message, true);
      }
    })
  );
  root.querySelectorAll('[data-new-dispute]').forEach((n) =>
    n.addEventListener('click', async () => {
      try {
        await api('/api/support/disputes', { order_id: Number(n.dataset.newDispute), reason: 'أخرى', description: 'نزاع مفتوح من شاشة تفاصيل الطلب' });
        await refresh();
        toast('النزاع اتفتح');
      } catch (e) {
        toast(e.message, true);
      }
    })
  );
  const scBtn = root.querySelector('#supportCancel');
  if (scBtn)
    scBtn.addEventListener('click', async () => {
      const reason = (root.querySelector('#scReason') || {}).value || '';
      if (!reason.trim()) return toast('سبب الإلغاء إجباري', true);
      if (!confirm('إلغاء الأوردر من الدعم؟ مفيش تعويض ولا رسوم على أي طرف (قرار ١٠).')) return;
      try {
        const r = await api(`/api/support/orders/${o.id}/cancel`, { reason });
        await refresh();
        supportOrder = null;
        renderSupport();
        toast('اتلغى — بدون تعويض وبدون رسوم');
      } catch (e) {
        toast(e.message, true);
      }
    });
  const up = root.querySelector('#uploadEvidence');
  if (up)
    up.addEventListener('click', async () => {
      const inp = root.querySelector('#evPhoto');
      const nameEl = root.querySelector('#evPhoto-name');
      if (inp && nameEl && inp.files && inp.files[0]) nameEl.textContent = 'اتضافت صورة ✓';
      const f = inp && inp.files[0];
      if (!f) return toast('اختار صورة الأول', true);
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          await api(`/api/support/orders/${o.id}/evidence`, { photo: reader.result, note: (root.querySelector('#evNote') || {}).value || '' });
          await refresh();
          toast('الدليل اترفع');
        } catch (e) {
          toast(e.message, true);
        }
      };
      reader.readAsDataURL(f);
    });
}

// ---------------------------------------------------------------- A9 السجل المالي + A10 ملف المندوب المالي
let financeScope = 'all';
let financeData = null;
let financeAccount = null;
let financePeriod = '30';
let courierFile = null;
let courierFileTab = 'money';

async function loadFinance() {
  try {
    let q = '/api/support/finance?scope=' + financeScope + '&period=' + financePeriod;
    if (financeScope === 'account' && financeAccount) q += `&account_type=${financeAccount.type}&account=${financeAccount.id}`;
    financeData = await api(q);
  } catch (e) {
    financeData = null;
  }
  renderSupport();
}

async function openCourierFile(id) {
  try {
    courierFile = await api(`/api/support/couriers/${id}/finance`);
    courierFileTab = 'money';
  } catch (e) {
    toast(e.message, true);
    courierFile = null;
  }
  renderSupport();
}

function financeBlock(label, value) {
  return `<div class="card" style="padding:12px">
    <div class="kv" style="border:0;padding:0"><span>${label}</span><b style="font-size:20px">${money(value || 0)}</b></div>
  </div>`;
}

// A9 — السجل المالي: ٤ بلوكات + نطاق بأربع اختيارات + جدول (قرار ١٢٦/١٢٨/١٣١/١٣٤/١٣٥)
function renderSupportFinance(root, tabs) {
  const d = financeData || { blocks: {}, rows: [], merchant_rows: [] };
  const scopes = [
    ['all', 'الكل'],
    ['merchants', 'التجار'],
    ['couriers', 'المناديب'],
    ['account', 'حساب معيّن'],
  ];
  const accountPick = `<div class="field" style="margin-bottom:10px">
    <label>اختار الحساب</label>
    <select id="finAccount">
      <option value="">— اختار —</option>
      <optgroup label="تجار"><option value="merchant:1">إلكترونيات القاهرة</option></optgroup>
      <optgroup label="مناديب"><option value="courier:1">محمد سيد</option><option value="courier:2">أحمد فؤاد</option></optgroup>
    </select>
  </div>`;
  const rows = (d.rows || [])
    .map(
      (r) => `<div class="card" ${r.courier_id ? `data-courier-file="${r.courier_id}" style="cursor:pointer"` : ''}>
      <div class="card-head"><b style="font-size:12px">${r.number}</b><span class="chip">${arDate(r.date)}</span></div>
      <div class="kv"><span>التاجر / المندوب</span><b>${r.merchant} · ${r.courier || 'لسه مفيش'}</b></div>
      <div class="kv"><span>حصّل من المستلم</span><b>${money(r.collected)}</b></div>
      <div class="kv"><span>دفع للتاجر</span><b>${money(r.paid_merchant)}</b></div>
      <div class="kv"><span>الأجرة</span><b>${money(r.fare)}</b></div>
      <div class="kv"><span>كاش في الطريق</span><b>${money(r.cash_in_transit)}</b></div>
      ${r.guaranteed ? `<div class="kv"><span>الضمان</span><b>${money(r.insurance_cost)}</b></div>` : ''}
    </div>`
    )
    .join('');
  const merchantRows = (d.merchant_rows || [])
    .map(
      (m) => `<div class="card">
      <div class="card-head"><b style="font-size:12px">${m.name}</b><span class="chip">تاجر</span></div>
      <div class="kv"><span>استلم من المناديب</span><b>${money(m.received_from_couriers)}</b></div>
      <div class="kv"><span>مستحق للمناديب</span><b>${money(m.due_to_couriers)}</b></div>
    </div>`
    )
    .join('');

  root.innerHTML = `
    <div class="statusbar"><span>٩:٤١</span><span class="dots">●●●●</span></div>
    <header class="appbar">
      <div class="brand">${ICON.box}<span>توصيلة</span></div>
      <span class="role-chip">${S.me && S.me.admin_role === 'manager' ? 'مدير' : 'دعم'}</span>
    </header>
    <div class="body">
      ${tabs}
      <h2 class="page-title">السجل المالي</h2>
      <p class="page-sub">كل أوردر اتلمس في النسخة الحالية — مفيش عمولة ولا خصم ولا حجز (قرار ١٣٠/٣٨).</p>
      <div class="chip-grid" style="margin-bottom:10px">${scopes
        .map(([k, l]) => `<button class="chip-btn ${financeScope === k ? 'on' : ''}" data-fscope="${k}">${l}</button>`)
        .join('')}</div>
      <div class="grid-2" style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
        ${financeBlock('حصّل من المستلم', d.blocks.collected)}
        ${financeBlock('دفع للتاجر', d.blocks.paid_merchants)}
        ${financeBlock('الأجرة', d.blocks.fare)}
        ${financeBlock('كاش في الطريق', d.blocks.cash_in_transit)}
      </div>
      <div class="chip-grid" style="margin:10px 0">
        <button class="chip-btn ${financePeriod === '30' ? 'on' : ''}" data-fperiod="30">آخر ٣٠ يوم</button>
        <button class="chip-btn ${financePeriod === 'all' ? 'on' : ''}" data-fperiod="all">الكل</button>
        <a class="chip-btn" href="/api/support/finance.csv?scope=${financeScope}&period=${financePeriod}" download>تصدير CSV</a>
      </div>
      ${financeScope === 'account' ? accountPick : ''}
      ${financeScope === 'merchants' ? merchantRows : ''}
      ${rows || '<div class="empty">' + ICON.empty + '<div>مفيش حركة في الفترة دي.</div></div>'}
    </div>`;

  bindSupportTabs(root);
  root.querySelectorAll('[data-fscope]').forEach((n) =>
    n.addEventListener('click', () => {
      financeScope = n.dataset.fscope;
      loadFinance();
    })
  );
  root.querySelectorAll('[data-fperiod]').forEach((n) =>
    n.addEventListener('click', () => {
      financePeriod = n.dataset.fperiod;
      loadFinance();
    })
  );
  const accSel = root.querySelector('#finAccount');
  if (accSel)
    accSel.addEventListener('change', () => {
      if (!accSel.value) return;
      const [type, id] = accSel.value.split(':');
      financeAccount = { type, id };
      loadFinance();
    });
  root.querySelectorAll('[data-courier-file]').forEach((n) =>
    n.addEventListener('click', () => openCourierFile(Number(n.dataset.courierFile)))
  );
}

// A10 — ملف المندوب المالي: مالية / أداء / تقييمات (قرار ١٢٦)
function renderCourierFile(root, tabs) {
  const f = courierFile;
  if (!f) {
    courierFile = null;
    return renderSupport();
  }
  const inner = {
    money: `<div class="card">
        <div class="kv"><span>حصّل من المستلم (COD + الأجرة)</span><b>${money(f.money.collected_total)}</b></div>
        <div class="kv"><span>دفع للتاجر (COD)</span><b>${money(f.money.cod_total)}</b></div>
        <div class="kv"><span>صافي (الأجرة)</span><b>${money(f.money.net)}</b></div>
        <div class="kv"><span>كاش في الطريق</span><b>${money(f.money.cash_in_transit)}</b></div>
        <span class="hint">«صافي» هنا = الأجرة، مش ربح — الـCOD بيعدّي من إيده مش فلوسه (قرار ١٢٦).</span>
      </div>`,
    perf: `<div class="card">
        <div class="kv"><span>أوردرات مكتملة</span><b>${ar(f.performance.completed)}</b></div>
        <div class="kv"><span>مرتجعة</span><b>${ar(f.performance.returned)}</b></div>
        <div class="kv"><span>نزاعات خسرها</span><b>${ar(f.performance.lost_disputes)}</b></div>
        <div class="kv"><span>إجمالي الرحلات</span><b>${ar(f.performance.trips)}</b></div>
      </div>`,
    ratings: `<div class="card">
        ${
          f.ratings.length
            ? f.ratings
                .map(
                  (r) =>
                    `<div class="kv"><span>${r.from === 'merchant' ? 'تقييم التجار' : r.from === 'customer' ? 'تقييم العملاء' : 'تقييم المناديب'}</span><b>${starsGlyphs(r.avg)} · ${ar(r.count)}</b></div>`
                )
                .join('')
            : '<span class="hint">مفيش تقييمات لسه.</span>'
        }
      </div>`,
  }[courierFileTab];

  root.innerHTML = `
    <div class="statusbar"><span>٩:٤١</span><span class="dots">●●●●</span></div>
    <header class="appbar">
      <div class="brand">${ICON.box}<span>توصيلة</span></div>
      <span class="role-chip">${S.me && S.me.admin_role === 'manager' ? 'مدير' : 'دعم'}</span>
    </header>
    <div class="body">
      ${tabs}
      <h2 class="page-title">${f.courier.name}</h2>
      <p class="page-sub">${f.courier.vehicle}${f.courier.plate ? ' · لوحة <bdi><span dir="ltr">' + f.courier.plate + '</span></bdi>' : ''} · <span dir="ltr">${f.courier.phone}</span></p>
      <div class="chip-grid" style="margin-bottom:10px">
        <button class="chip-btn ${courierFileTab === 'money' ? 'on' : ''}" data-cftab="money">مالية</button>
        <button class="chip-btn ${courierFileTab === 'perf' ? 'on' : ''}" data-cftab="perf">أداء</button>
        <button class="chip-btn ${courierFileTab === 'ratings' ? 'on' : ''}" data-cftab="ratings">تقييمات</button>
      </div>
      ${inner}
      <div class="chip-grid" style="margin:10px 0">
        <a class="chip-btn" href="/api/support/couriers/${f.courier.id}/finance.csv" download>تصدير ملف المندوب</a>
        <button class="chip-btn" id="resetDevice">فكّ ربط الجهاز (بند ١٦٦)</button>
      </div>
      <div class="card">
        <div class="card-head"><span class="card-title">أوردراته</span><span class="chip">${ar(f.orders.length)}</span></div>
        ${f.orders
          .map(
            (r) => `<div class="kv"><span>${r.number} · ${arDate(r.date)}</span><b>${money(r.collected)} / ${money(r.fare)}</b></div>`
          )
          .join('')}
      </div>
      <button class="btn ghost" id="backFinance">رجوع للسجل المالي</button>
    </div>`;

  bindSupportTabs(root);
  root.querySelectorAll('[data-cftab]').forEach((n) =>
    n.addEventListener('click', () => {
      courierFileTab = n.dataset.cftab;
      renderSupport();
    })
  );
  const back = root.querySelector('#backFinance');
  if (back)
    back.addEventListener('click', () => {
      courierFile = null;
      renderSupport();
    });
  const rd = root.querySelector('#resetDevice');
  if (rd)
    rd.addEventListener('click', async () => {
      if (!confirm('فكّ ربط جهاز المندوب؟ هيقدر يدخل من جهاز جديد بعدها.')) return;
      try {
        await api(`/api/support/couriers/${f.courier.id}/reset-device`, {});
        toast('اتفكّ ربط الجهاز — المندوب يقدر يدخل من جهاز جديد');
      } catch (e) {
        toast(e.message, true);
      }
    });
}

// ---------------------------------------------------------------- A17 التقارير · A12 الإعدادات · A14 البث · A15 المستخدمون · A16 التدقيق
let reportsData = null;
let platformSettings = null;
let adminUsers = null;
let auditEntries = null;
let broadcastDraft = { title: '', body: '', audience: 'merchants', area: '', user_id: '', send_at: '' };

async function loadReports() {
  try { reportsData = await api('/api/support/reports'); } catch (e) { reportsData = null; }
  renderSupport();
}
async function loadPlatformSettings() {
  try { platformSettings = (await api('/api/support/settings')).settings; } catch (e) { platformSettings = null; }
  renderSupport();
}
async function loadAdminUsers() {
  try { adminUsers = (await api('/api/support/users')).users; } catch (e) { adminUsers = null; }
  renderSupport();
}
async function loadAudit() {
  try { auditEntries = (await api('/api/support/audit')).entries; } catch (e) { auditEntries = null; }
  renderSupport();
}

const SETTING_LABELS = {
  wallet_enabled: 'إظهار المحفظة',
  guarantee_enabled: 'الضمان',
  courier_docs_before_offers: 'توثيق المندوب قبل العرض',
  identity_verification: 'توثيق الهوية',
};

function supportPage(tabs, title, sub, inner) {
  return `
    <div class="statusbar"><span>٩:٤١</span><span class="dots">●●●●</span></div>
    <header class="appbar">
      <div class="brand">${ICON.box}<span>توصيلة</span></div>
      <span class="role-chip">${S.me && S.me.admin_role === 'manager' ? 'مدير' : 'دعم'}</span>
    </header>
    <div class="body">
      ${tabs}
      <h2 class="page-title">${title}</h2>
      <p class="page-sub">${sub}</p>
      ${inner}
    </div>`;
}

// A17 — التقارير: أرقام تشغيلية مش رسوم (قرار ٩٢)
function renderSupportReports(root, tabs) {
  const r = reportsData;
  if (!r) {
    root.innerHTML = supportPage(tabs, 'التقارير', 'أرقام تشغيلية — من غير رسوم.', '<div class="empty">' + ICON.empty + '<div>مفيش بيانات.</div></div>');
    bindSupportTabs(root);
    return;
  }
  const row = (l, v) => `<div class="kv"><span>${l}</span><b>${v}</b></div>`;
  root.innerHTML = supportPage(
    tabs,
    'التقارير',
    'أرقام تشغيلية مش رسوم (قرار ٩٢).',
    `<div class="card">
      ${row('طلبات النهارده', ar(r.today_orders))}
      ${row('إجمالي الطلبات', ar(r.total_orders))}
      ${row('متوسط وقت التوصيل', `${arNum(r.avg_delivery_hours)} ساعة`)}
      ${row('نسبة الإلغاء', `${arNum(r.cancel_rate)}٪`)}
      ${row('مرتجعة', ar(r.returned))}
      ${row('مكتملة', ar(r.completed))}
    </div>
    <div class="card">
      ${row('إجمالي قيمة الأوردرات المكتملة (أجرة)', money(r.gmv))}
      ${row('الكاش اللي اتحصّل', `<a href="#" id="cashToFinance">${money(r.cash_in_transit)}</a>`)}
      ${row('تأكيد بالكود', ar(r.confirmed_by_code))}
      ${row('تأكيد يدوي من الدعم', ar(r.confirmed_manual))}
      <span class="hint">التأكيد اليدوي بيتحسب «بدون كود» (قرار ١١٠).</span>
    </div>
    <div class="card">
      <div class="card-head"><span class="card-title">أداء المناديب</span></div>
      ${r.couriers
        .map(
          (c) =>
            `<div class="kv"><span>${c.name}</span><b>مكتمل ${ar(c.completed)} · مرتجع ${ar(c.returned)} · ${money(c.earnings)}</b></div>`
        )
        .join('')}
    </div>
    <div class="chip-grid" style="margin-top:10px">
      <a class="chip-btn" href="/api/support/reports.csv" download>تصدير التقارير CSV</a>
    </div>`
  );
  bindSupportTabs(root);
  const cash = root.querySelector('#cashToFinance');
  if (cash)
    cash.addEventListener('click', (e) => {
      e.preventDefault();
      supportTab = 'finance';
      loadFinance();
    });
}

// A12 — إعدادات المنصة (قرارات ٩٨/٩٩/١٠٠/١٠٦/١٨٥)
function renderSupportSettings(root, tabs) {
  const list = platformSettings || [];
  const rows = list
    .map((st) => {
      const on = st.value === '1';
      const scheduled = st.apply_mode === 'scheduled' && st.apply_at && new Date(st.apply_at).getTime() > Date.now();
      return `<div class="card">
        <div class="card-head"><span class="card-title">${SETTING_LABELS[st.key] || st.key}</span>
          <span class="chip ${on && !scheduled ? 'green' : ''}">${on ? (scheduled ? 'هيتفعّل في ' + ar(new Date(st.apply_at).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' })) : 'مفتوح') : 'مقفول'}</span></div>
        <div class="kv"><span>التعديل</span><b>${st.apply_mode === 'scheduled' ? 'بوقت محدد' : 'فورًا'}</b></div>
        <div class="kv"><span>آخر تعديل</span><b>${st.updated_at ? ar(new Date(st.updated_at).toLocaleString('ar-EG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })) : '—'} · ${st.updated_by === 'system' ? 'النظام' : st.updated_by || '—'}</b></div>
        <div style="display:flex;gap:6px;margin-top:8px">
          <button class="btn small" data-set-toggle="${st.key}" data-value="${on ? '0' : '1'}">${on ? 'اقفله' : 'افتحه'}</button>
          <button class="btn ghost small" data-set-later="${st.key}" data-value="${on ? '0' : '1'}">طبّقه بوقت</button>
        </div>
      </div>`;
    })
    .join('');
  root.innerHTML = supportPage(
    tabs,
    'إعدادات المنصة',
    'كل تعديل بيتسجل في سجل التدقيق بالوقت (قرار ٩٢/١٨٥).',
    rows || '<div class="empty">' + ICON.empty + '<div>مفيش إعدادات.</div></div>'
  );
  bindSupportTabs(root);
  root.querySelectorAll('[data-set-toggle]').forEach((n) =>
    n.addEventListener('click', async () => {
      try {
        await api('/api/support/settings', { key: n.dataset.setToggle, value: n.dataset.value, apply_mode: 'now' }, 'PATCH');
        await loadPlatformSettings();
        toast('الإعداد اتغير واتسجل في التدقيق');
      } catch (e) {
        toast(e.message, true);
      }
    })
  );
  root.querySelectorAll('[data-set-later]').forEach((n) =>
    n.addEventListener('click', async () => {
      const when = prompt('وقت التطبيق (YYYY-MM-DDTHH:MM)');
      if (!when) return;
      try {
        await api('/api/support/settings', { key: n.dataset.setLater, value: n.dataset.value, apply_mode: 'scheduled', apply_at: when }, 'PATCH');
        await loadPlatformSettings();
        toast('الإعداد اتجدول');
      } catch (e) {
        toast(e.message, true);
      }
    })
  );
}

// A14 — الإشعارات والبث (قرار ١٣٦)
// A13 — أكواد الخصم والحملات (قرار ٩٢/١٣٧): إدارة للمدير بس
function renderSupportDiscounts(root, tabs) {
  const codes = (S.data && S.data.discounts) || [];
  const rows = codes.length
    ? codes
        .map((c) => {
          const val = c.kind === 'percent' ? `${arNum(c.value)}٪` : money(c.value);
          const used = c.max_uses ? `${ar(c.used)} من ${ar(c.max_uses)}` : `${ar(c.used)} مرة (مفتوح)`;
          return `<div class="card tight">
        <div class="card-head"><b style="font-size:12px" dir="ltr">${c.code}</b>${c.active ? '<span class="chip green">شغّال</span>' : '<span class="chip">موقوف</span>'}</div>
        <div class="kv"><span>قيمة الخصم</span><b>${val}</b></div>
        <div class="kv"><span>أقل أوردر</span><b>${c.min_order ? money(c.min_order) : 'مفيش حد'}</b></div>
        <div class="kv"><span>الاستخدام</span><b>${used}</b></div>
        <div class="kv"><span>ينتهي في</span><b>${c.expires_at ? arDate(c.expires_at) : 'مفتوح'}</b></div>
        ${c.note ? `<div class="hint" style="display:block;margin:2px 0 6px">${c.note}</div>` : ''}
        <button class="btn ghost small" style="margin-top:7px" data-discount-toggle="${c.id}">${c.active ? 'إيقاف الكود' : 'تشغيل الكود'}</button>
      </div>`;
        })
        .join('')
    : '<div class="empty">' + ICON.empty + '<div>مفيش أكواد خصم لسه.<br>اعمل أول كود من الفورم تحت.</div></div>';

  root.innerHTML = supportPage(
    tabs,
    'أكواد الخصم والحملات',
    'المدير بس (قرار ٩٢/١٣٧). كل كود له نوع وقيمة وحد استخدامات وتاريخ انتهاء، وأي إنشاء أو إيقاف بيتسجل في سجل التدقيق.',
    `${rows}
     <div class="card">
       <div class="card-head"><span class="card-title">كود جديد</span></div>
       <div class="row2">
         <div class="field"><label>الكود</label><input id="dcCode" dir="ltr" placeholder="EID25" /></div>
         <div class="field"><label>النوع</label><select id="dcKind"><option value="percent">نسبة ٪</option><option value="fixed">مبلغ ثابت</option></select></div>
       </div>
       <div class="row2" style="margin-top:8px">
         <div class="field"><label>القيمة</label><input id="dcValue" type="text" inputmode="decimal" placeholder="١٠" /></div>
         <div class="field"><label>أقل أوردر (ج)</label><input id="dcMin" type="text" inputmode="decimal" placeholder="٠" /></div>
       </div>
       <div class="row2" style="margin-top:8px">
         <div class="field"><label>أقصى استخدامات (٠ = مفتوح)</label><input id="dcMax" type="text" inputmode="numeric" placeholder="٠" /></div>
         <div class="field"><label>ينتهي في (اختياري)</label><input id="dcExp" type="date" dir="ltr" /></div>
       </div>
       <div class="field" style="margin-top:8px"><label>ملاحظة</label><input id="dcNote" placeholder="حملة عيد مثلاً" /></div>
       <button class="btn" style="margin-top:9px" id="dcCreate">إنشاء الكود</button>
       <div class="notice" style="margin-top:8px">الشريحة دي إدارة بس — ربط الكود بأوردر وتخفيض الأجرة لسه مش موصّل (في v1 البديل تعديل يدوي من الأدمن، قرار ٩٢).</div>
     </div>`
  );
  bindSupportTabs(root);
  root.querySelectorAll('[data-discount-toggle]').forEach((b) =>
    b.addEventListener('click', async () => {
      try {
        const r = await api(`/api/support/discounts/${b.dataset.discountToggle}/toggle`, {});
        S.data.discounts = r.codes;
        toast(r.active ? 'الكود اشتغل' : 'الكود اتوقف');
        renderSupportDiscounts(root, tabs);
      } catch (e) {
        toast(e.message, true);
      }
    })
  );
  const create = root.querySelector('#dcCreate');
  if (create)
    create.addEventListener('click', async () => {
      const val = (sel) => (root.querySelector(sel) || {}).value || '';
      try {
        const r = await api('/api/support/discounts', {
          code: val('#dcCode'),
          kind: val('#dcKind'),
          value: toLatin(val('#dcValue')),
          min_order: toLatin(val('#dcMin')) || 0,
          max_uses: toLatin(val('#dcMax')) || 0,
          expires_at: val('#dcExp') || null,
          note: val('#dcNote'),
        });
        S.data.discounts = r.codes;
        toast('الكود اتعمل');
        renderSupportDiscounts(root, tabs);
      } catch (e) {
        toast(e.message, true);
      }
    });
}

function renderSupportBroadcast(root, tabs) {
  const d = broadcastDraft;
  const audiences = [
    ['merchants', 'كل التجار'],
    ['couriers', 'كل المناديب'],
    ['area', 'منطقة'],
    ['user', 'مستخدم واحد'],
  ];
  root.innerHTML = supportPage(
    tabs,
    'الإشعارات والبث',
    'المدير بس اللي يبعت · العنوان لحد ٦٠ حرف والنص لحد ٣٠٠ · معاينة إجبارية قبل الإرسال (قرار ١٣٦).',
    `<div class="card">
      <div class="field"><label>العنوان (${ar(d.title.length)}/${ar(60)})</label><input id="bcTitle" value="${d.title}" maxlength="60" /></div>
      <div class="field" style="margin-top:8px"><label>النص (${ar(d.body.length)}/${ar(300)})</label><textarea id="bcBody" maxlength="300">${d.body}</textarea></div>
      <div class="field" style="margin-top:8px"><label>الجمهور</label>
        <select id="bcAudience">${audiences.map(([k, l]) => `<option value="${k}" ${d.audience === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
      </div>
      <div class="field" style="margin-top:8px"><label>وقت الإرسال (اختياري)</label><input id="bcWhen" value="${d.send_at}" placeholder="2026-12-20T10:00" dir="ltr" /></div>
    </div>
    <div class="card">
      <div class="card-head"><span class="card-title">المعاينة</span><span class="chip">زي ما المستقبل هيشوفها</span></div>
      <div class="chat-bubble" style="max-width:100%"><b>${d.title || 'العنوان'}</b><div style="margin-top:4px">${d.body || 'النص'}</div></div>
    </div>
    <button class="btn" id="bcSend">ابعت البث</button>`
  );
  bindSupportTabs(root);
  const sync = () => {
    d.title = root.querySelector('#bcTitle').value;
    d.body = root.querySelector('#bcBody').value;
    d.audience = root.querySelector('#bcAudience').value;
    d.send_at = root.querySelector('#bcWhen').value;
    renderSupportBroadcast(root, tabs);
  };
  ['#bcTitle', '#bcBody', '#bcAudience', '#bcWhen'].forEach((sel) => {
    const n = root.querySelector(sel);
    if (n) n.addEventListener('change', sync);
  });
  const t = root.querySelector('#bcTitle');
  const bo = root.querySelector('#bcBody');
  if (t) t.addEventListener('input', () => (d.title = t.value));
  if (bo) bo.addEventListener('input', () => (d.body = bo.value));
  const send = root.querySelector('#bcSend');
  if (send)
    send.addEventListener('click', async () => {
      try {
        const r = await api('/api/support/broadcast', {
          title: d.title,
          body: d.body,
          audience: d.audience,
          send_at: d.send_at || undefined,
        });
        toast(`البث اتبعت لـ ${r.recipients} مستخدم`);
        broadcastDraft = { title: '', body: '', audience: 'merchants', area: '', user_id: '', send_at: '' };
        renderSupportBroadcast(root, tabs);
      } catch (e) {
        toast(e.message, true);
      }
    });
}

const USER_STATUS = { active: 'نشط', pending_docs: 'قيد التوثيق', pending: 'قيد المراجعة', rejected: 'مرفوض', suspended: 'موقوف', banned: 'محظور' };

// A15 — المستخدمون والأدوار (قرار ١٣٧)
function renderSupportUsers(root, tabs) {
  const list = adminUsers || [];
  const rows = list
    .map((u) => {
      const pen = u.penalty_type
        ? `<span class="chip red">${u.penalty_type === 'ban' ? 'محظور' : u.penalty_type === 'suspend' ? 'موقوف' : 'إنذار'}</span>`
        : '';
      return `<div class="card">
        <div class="card-head"><b style="font-size:12px">${u.name}</b><span style="display:flex;gap:4px">${pen}<span class="chip">${u.role === 'merchant' ? 'تاجر' : u.role === 'courier' ? 'مندوب' : 'دعم'}</span></span></div>
        <div class="kv"><span>الموبايل</span><b dir="ltr">${u.phone}</b></div>
        <div class="kv"><span>الحالة</span><b>${USER_STATUS[u.status] || u.status}</b></div>
        ${u.admin_role ? `<div class="kv"><span>الدور الإداري</span><b>${u.admin_role === 'manager' ? 'مدير' : 'دعم فني'}</b></div>` : ''}
        ${u.penalty_reason ? `<div class="kv"><span>سبب العقوبة</span><b>${u.penalty_reason}</b></div>` : ''}
        ${
          (u.role === 'merchant' || u.role === 'courier') && isManager()
            ? `<button class="btn ghost small" style="width:100%;margin-top:8px" data-adjust="${u.id}">تعديل الرصيد يدويًا</button>
               <div id="adj-${u.id}" hidden style="margin-top:8px">
                 <div class="row2">
                   <div class="field"><label>المبلغ (ج)</label><input id="adjAmt-${u.id}" type="text" inputmode="decimal" placeholder="مثال: ١٠٠ أو -٥٠" /></div>
                 </div>
                 <div class="field" style="margin-top:6px"><label>السبب (إجباري)</label><input id="adjWhy-${u.id}" placeholder="مثال: تعويض عن نزاع" /></div>
                 <div class="field" style="margin-top:6px"><label>أو رقم أوردر — خصم على الأوردر بدل الرصيد (بند ١٧٩)</label><input id="adjOrder-${u.id}" dir="ltr" placeholder="TW-1-228" /></div>
                 <button class="btn small" style="width:100%;margin-top:6px" data-adjust-go="${u.id}">تأكيد التعديل</button>
                 <span class="hint">بيتسجل في سجل التدقيق وفي حركة المحفظة (قرار ٩٢). لو كتبت رقم أوردر، المبلغ يتحسب خصم على الأوردر مش رصيد.</span>
               </div>`
            : ''
        }
        ${
          u.role === 'merchant' || u.role === 'courier'
            ? `<button class="btn ghost small" style="width:100%;margin-top:8px" data-pen="${u.id}">${u.penalty_type ? 'تعديل العقوبة' : isManager() ? 'إنذار / إيقاف / حظر' : 'إنذار / إيقاف'}</button>
               <div id="pen-${u.id}" hidden style="margin-top:8px">
                 <div class="field"><label>الإجراء</label>
                   <select id="penAct-${u.id}">
                     <option value="warn">إنذار</option>
                     <option value="suspend">إيقاف</option>
                     ${isManager() ? '<option value="ban">حظر نهائي</option>' : ''}
                     ${u.penalty_type ? '<option value="clear">فك العقوبة</option>' : ''}
                   </select>
                 </div>
                 <div class="field" style="margin-top:6px"><label>السبب (إجباري)</label><input id="penWhy-${u.id}" placeholder="مثال: شكاوى متكررة مؤكدة" /></div>
                 <button class="btn small" style="width:100%;margin-top:6px" data-pen-go="${u.id}">تنفيذ العقوبة</button>
                 <span class="hint">الحظر للمدير بس، والحظر بيوقف مستحقات المندوب لحد ما المدير يقرر (قرار ١٢٥). كل إجراء بيتسجل في سجل التدقيق.</span>
               </div>`
            : ''
        }
      </div>`;
    })
    .join('');
  root.innerHTML = supportPage(
    tabs,
    'المستخدمون والأدوار',
    'المدير بس بيعمل حسابات الأدمن · مفيش حذف في النسخة الحالية (قرار ١٣٧).',
    `${isManager() ? `<div class="card">
      <div class="card-head"><span class="card-title">حساب أدمن جديد</span></div>
      <div class="field"><label>الاسم</label><input id="nuName" /></div>
      <div class="field" style="margin-top:8px"><label>الموبايل</label><input id="nuPhone" dir="ltr" /></div>
      <div class="field" style="margin-top:8px"><label>كلمة السر</label><input id="nuPass" type="password" /></div>
      <div class="field" style="margin-top:8px"><label>الدور</label>
        <select id="nuRole"><option value="support">دعم فني</option><option value="manager">مدير</option></select>
      </div>
      <button class="btn" style="margin-top:9px" id="nuCreate">إنشاء الحساب</button>
    </div>` : '<div class="notice">إنشاء حسابات الأدمن بيعمله المدير بس (قرار ١٣٧).</div>'}
    ${rows || '<div class="empty">' + ICON.empty + '<div>مفيش مستخدمين.</div></div>'}`
  );
  bindSupportTabs(root);
  root.querySelectorAll('[data-adjust]').forEach((n) =>
    n.addEventListener('click', () => {
      const box = root.querySelector('#adj-' + n.dataset.adjust);
      if (box) box.hidden = false;
    })
  );
  root.querySelectorAll('[data-adjust-go]').forEach((n) =>
    n.addEventListener('click', async () => {
      const id = n.dataset.adjustGo;
      const raw = ((root.querySelector('#adjAmt-' + id) || {}).value || '').trim();
      const amount = Number(toLatin(raw).replace(/٫/g, '.').replace(/[^\d.\-]/g, ''));
      const reason = ((root.querySelector('#adjWhy-' + id) || {}).value || '').trim();
      if (!amount) return toast('اكتب مبلغ', true);
      if (!reason) return toast('السبب إجباري', true);
      const orderNumber = (((root.querySelector('#adjOrder-' + id) || {}).value || '')).trim();
      try {
        const r = await api(`/api/support/users/${id}/adjust`, { amount, reason, order_number: orderNumber || undefined });
        await loadAdminUsers();
        renderSupport();
        toast(
          r && r.discount
            ? `الخصم اتسجل على ${r.order}: ${ar(r.before)} ج ← ${ar(r.after)} ج`
            : `الرصيد اتعدل: ${ar(r.before)} ج ← ${ar(r.after)} ج`
        );
      } catch (e) {
        toast(e.message, true);
      }
    })
  );
  const btn = root.querySelector('#nuCreate');
  root.querySelectorAll('[data-pen]').forEach((n) =>
    n.addEventListener('click', () => {
      const box = root.querySelector('#pen-' + n.dataset.pen);
      if (box) box.hidden = false;
    })
  );
  root.querySelectorAll('[data-pen-go]').forEach((n) =>
    n.addEventListener('click', async () => {
      const id = n.dataset.penGo;
      const action = ((root.querySelector('#penAct-' + id) || {}).value || 'warn').trim();
      const reason = ((root.querySelector('#penWhy-' + id) || {}).value || '').trim();
      if (action !== 'clear' && !reason) return toast('سبب العقوبة إجباري', true);
      try {
        await api(`/api/support/users/${id}/penalty`, { action, reason, days: 7 });
        await loadAdminUsers();
        renderSupport();
        toast(action === 'clear' ? 'العقوبة اتفكت' : 'العقوبة اتنفذت واتسجلت في التدقيق');
      } catch (e) {
        toast(e.message, true);
      }
    })
  );
  if (btn)
    btn.addEventListener('click', async () => {
      try {
        await api('/api/support/users', {
          role: 'manager',
          name: root.querySelector('#nuName').value,
          phone: root.querySelector('#nuPhone').value,
          password: root.querySelector('#nuPass').value,
          admin_role: root.querySelector('#nuRole').value,
        });
        await loadAdminUsers();
        toast('حساب الأدمن اتعمل');
      } catch (e) {
        toast(e.message, true);
      }
    });
}

// أسماء الإجراءات الإدارية بالعربي (المفاتيح إنجليزي في الداتابيز)
const AUDIT_LABEL = {
  admin_account_created: 'إنشاء حساب أدمن',
  broadcast: 'بث إشعار',
  discount_created: 'إنشاء كود خصم',
  discount_activated: 'تشغيل كود خصم',
  discount_deactivated: 'إيقاف كود خصم',
  setting_change: 'تغيير إعداد منصة',
  wallet_adjust: 'تعديل رصيد يدوي',
  withdraw_approved: 'صرف طلب سحب',
  withdraw_rejected: 'رفض طلب سحب',
  user_status: 'تغيير حالة مستخدم',
  penalty: 'عقوبة على حساب',
};

const AUDIT_TARGET = { user: 'مستخدم', order: 'أوردر', discount: 'كود خصم', platform_settings: 'إعدادات المنصة', notification: 'إشعار' };

// A16 — سجل التدقيق (قرار ٩٢)
function renderSupportAudit(root, tabs) {
  const list = auditEntries || [];
  const rows = list
    .map(
      (e) => `<div class="card">
      <div class="card-head"><b style="font-size:12px">${AUDIT_LABEL[e.action] || 'إجراء إداري'}</b><span class="chip">${arDate(e.at)} · ${ar(String(e.at || '').slice(11, 16))}</span></div>
      <div class="kv"><span>المنفّذ</span><b>${e.actor}</b></div>
      ${e.target_type ? `<div class="kv"><span>الهدف</span><b>${AUDIT_TARGET[e.target_type] || 'سجل'} رقم ${ar(e.target_id || 0)}</b></div>` : ''}
      ${e.before_value ? `<div class="kv"><span>قبل</span><b style="max-width:200px;text-align:left;direction:ltr">${e.before_value}</b></div>` : ''}
      ${e.after_value ? `<div class="kv"><span>بعد</span><b style="max-width:200px;text-align:left;direction:ltr">${e.after_value}</b></div>` : ''}
      ${e.note ? `<span class="hint">${e.note}</span>` : ''}
    </div>`
    )
    .join('');
  root.innerHTML = supportPage(
    tabs,
    'سجل التدقيق',
    'الإجراءات الإدارية بس — بالأسماء والقيمة قبل وبعد والوقت (قرار ٩٢).',
    (rows || '<div class="empty">' + ICON.empty + '<div>مفيش إجراءات مسجلة لسه.</div></div>') +
      '<div class="chip-grid" style="margin-top:10px"><a class="chip-btn" href="/api/support/audit.csv" download>تصدير السجل CSV</a></div>'
  );
  bindSupportTabs(root);
}
