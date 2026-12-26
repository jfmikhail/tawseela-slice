'use strict';
// توصيلة — سيرفر الشريحة الأولى (Node بس، مفيش أي حزم خارجية)
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { db, DB_PATH, seedDemo } = require('./db');
const auth = require('./auth');
const { arabize } = require('./text');
const offers = require('./offers');
const geo = require('./geo');
const whatsapp = require('./whatsapp');
const push = require('./push');

const PORT = Number(process.env.PORT || 3000);
const PUBLIC_DIR = path.join(__dirname, 'public');
const UPLOAD_DIR = path.join(__dirname, 'data', 'uploads');

// حفظ صورة (data URL) على القرص وإرجاع مسارها — نفس اللي بيتعمل في توثيق الحسابات
function saveDataUrl(dataUrl, prefix) {
  const m = /^data:image\/(png|jpe?g|webp);base64,(.+)$/.exec(dataUrl || '');
  if (!m) return null;
  if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const ext = m[1] === 'jpeg' ? 'jpg' : m[1];
  const name = `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1e4)}.${ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, name), Buffer.from(m[2], 'base64'));
  return `/uploads/${name}`;
}
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

// ---------------------------------------------------------------------------
// أدوات
// ---------------------------------------------------------------------------
const nowIso = () => new Date().toISOString();
// بند ١٠٠/٢٠٣: مدة انتظار المندوب عند التاجر الغايب
const WAIT_MERCHANT_MS = 10 * 60 * 1000;
// بند ١٩٧: رسوم ١٠ ج على كل إلغاء من الأدمن/الدعم — بتتخصم من الطرف الغلطان.
// البند الأصلي في الوثيقة مقطوع بعد «(قاعدة» — الرقم في ثابت واحد عشان يتغيّر من سطر واحد لو اتأكد غير كده.
const SUPPORT_CANCEL_FEE = 10;

function haversineKm(a, b) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const la1 = (a.lat * Math.PI) / 180;
  const la2 = (b.lat * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// مسافة الطريق = مسافة الخط المستقيم × ١.٣٥ (بديل محلي لـ Google Routes)
function roadDistanceKm(pickup, drop) {
  return Math.round(haversineKm(pickup, drop) * 1.35 * 10) / 10;
}

// السعر المقترح: ١٢ ج ثابت + ٦.٥ ج/كم، بحد أدنى ٢٥ ج، مقرّب لأقرب ٥ ج
function suggestedPrice(km) {
  // السعر = (أساس + سعر الكم × المسافة) × معامل الزحمة، بحد أدنى ٢٥ ج، ومقرّب لأقرب ٥ ج
  const hour = new Date().getHours();
  const peak = (hour >= 7 && hour < 10) || (hour >= 16 && hour < 20);
  const traffic = peak ? 1.15 : 1;
  const raw = (12 + 6.5 * km) * traffic;
  const withMin = Math.max(25, raw);
  return Math.round(withMin / 5) * 5;
}

function durationMin(km) {
  return Math.max(8, Math.round(km * 3.6));
}

// تكلفة الضمان (v2): 1.5% من القيمة المعلنة + جزء ثابت = القيمة ÷ 1000 مقرّبة لأعلى بحد أدنى ١ ج
function insuranceParts(declared) {
  const pct = Math.ceil(declared * 0.015 * 4) / 4;
  const fixed = Math.max(1, Math.ceil(declared / 1000));
  return { pct, fixed, total: Math.round((pct + fixed) * 100) / 100 };
}

function walletOf(userId) {
  return db.prepare(`SELECT * FROM wallets WHERE user_id = ?`).get(userId) || null;
}

function tx(walletId, orderId, type, amount, direction, note) {
  db.prepare(`INSERT INTO wallet_tx (wallet_id, order_id, type, amount, direction, note, at) VALUES (?, ?, ?, ?, ?, ?, ?)`)
    .run(walletId, orderId || null, type, amount, direction, note || null, nowIso());
}

const notifications = require('./notify');
const ratings = require('./ratings');

function newCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function nextOrderNumber() {
  // الرقم بيتولد من أعلى حاجة بين العدّاد المحفوظ وأعلى رقم موجود فعليًا في الأوردرات —
  // عشان إعادة ضبط البيانات التجريبية ما تعملش تصادم (UNIQUE constraint) على أول نشر.
  const row = db.prepare(`SELECT value FROM meta WHERE key = 'seq'`).get();
  const saved = Number(row ? row.value : 0) || 0;
  const maxRow = db
    .prepare(`SELECT MAX(CAST(substr(number, 6) AS INTEGER)) AS m FROM orders WHERE number LIKE 'TW-1-%'`)
    .get();
  const seq = Math.max(saved, Number((maxRow && maxRow.m) || 0)) + 1;
  db.prepare(`INSERT INTO meta (key, value) VALUES ('seq', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).run(String(seq));
  return `TW-1-${seq}`;
}

function logEvent(orderId, type, actor, text) {
  db.prepare(`INSERT INTO order_events (order_id, at, type, actor, text) VALUES (?, ?, ?, ?, ?)`)
    .run(orderId, nowIso(), type, actor, arabize(text));
}

function getOrder(id) {
  const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(id);
  if (!order) return null;
  // بند ٢٦٠: رقم التاجر واسمه مع الأوردر — الرسالة للمستلم فيها رقم المندوب ورقم التاجر
  const mRow = db.prepare(`SELECT name, phone, verified FROM merchants WHERE id = ?`).get(order.merchant_id);
  if (mRow) {
    order.merchant_name = mRow.name;
    order.merchant_phone = mRow.phone;
    order.merchant_verified = !!mRow.verified;
  }
  // بند ١٤٩: متوسط تقييم التاجر مع كل أوردر — عشان الكارت يعرضه من غير طلب زيادة
  order.merchant_rating = order.merchant_id ? ratings.ratingFor('merchant', order.merchant_id) : { avg: null, count: 0 };
  // بند ٣٠١: مين اللي ألغى (تاجر/مندوب/دعم) — من سجل الإلغاءات نفسه
  if (order.status === 'cancelled' || order.status === 'expired') {
    const cn = db.prepare(`SELECT role FROM cancels WHERE order_id = ? ORDER BY id DESC LIMIT 1`).get(order.id);
    order.cancelled_by = cn ? cn.role : null;
  }
  if (order.courier_id) {
    const c = db.prepare(`SELECT name, phone, vehicle, plate, verified FROM couriers WHERE id = ?`).get(order.courier_id);
    if (c) {
      order.courier_name = c.name;
      order.courier_phone = c.phone;
      order.courier_vehicle = c.vehicle;
      order.courier_plate = c.plate;
      order.courier_verified = c.verified === undefined ? null : !!c.verified;
    }
    // تقييم المندوب وعدد رحلاته وحالة توثيقه — من البيانات نفسها، مش أرقام ثابتة
    const rAgg = db
      .prepare(
        `SELECT AVG(r.stars) AS avg, COUNT(*) AS n FROM ratings r JOIN orders o ON o.id = r.order_id
          WHERE r.to_role = 'courier' AND r.revealed_at IS NOT NULL AND o.courier_id = ?`
      )
      .get(order.courier_id);
    order.courier_rating = rAgg && rAgg.avg ? Math.round(rAgg.avg * 10) / 10 : null;
    order.courier_rating_count = Number((rAgg && rAgg.n) || 0);
    order.courier_trips = db
      .prepare(`SELECT COUNT(*) AS n FROM orders WHERE courier_id = ? AND status = 'completed'`)
      .get(order.courier_id).n;
    const docs = db.prepare(`SELECT status FROM courier_docs WHERE courier_id = ?`).get(order.courier_id);
    order.courier_verified = !!(docs && docs.status === 'approved');
  }
  order.events = db.prepare(`SELECT * FROM order_events WHERE order_id = ? ORDER BY id ASC`).all(id);
  order.last_location = db.prepare(`SELECT at, lat, lng FROM order_locations WHERE order_id = ? ORDER BY id DESC LIMIT 1`).get(id) || null;
  // أدلة النزاع (قرار ١٠٥): الشات ومسار الموقع لازم يوصلوا لشاشة الدعم
  order.messages = db.prepare(`SELECT * FROM order_messages WHERE order_id = ? ORDER BY id`).all(id);
  order.locations = db.prepare(`SELECT at, lat, lng FROM order_locations WHERE order_id = ? ORDER BY id`).all(id);
  // زرار «مش قادر أوصل» (قرار ٥٤/٥٥) — العدّاد نفسه مش بيتبعت للمندوب، الحالة بس
  // عدد العروض المفتوحة — بيظهر على كارت الأوردر المتاح (قرار ١٠٨)
  order.offers_count = db.prepare(`SELECT COUNT(*) AS n FROM offers WHERE order_id = ? AND status = 'pending'`).get(id).n;
  const gate = unreachableGate(order);
  order.unreachable_ok = gate.ok;
  order.unreachable_hint = gate.ok ? null : gate.reason;
  order.open_ticket = db
    .prepare(`SELECT id, status FROM tickets WHERE order_id = ? AND status = 'open' ORDER BY id DESC LIMIT 1`)
    .get(id) || null;
  return order;
}


// رسالة خطأ آمنة: لو النص جاي من قاعدة البيانات (إنجليزي/SQL) بنستبدله برسالة عربية عامة
function safeErr(e) {
  const m = String((e && e.message) || '');
  if (!m || /constraint|SQLITE|no such|syntax error|UNIQUE|NOT NULL|FOREIGN/i.test(m)) {
    console.error('[خطأ في طلب]', m || e);
    return 'حصل خطأ — راجع البيانات وجرّب تاني';
  }
  return m;
}

function sendJson(res, code, body) {
  const data = JSON.stringify(body);
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(data),
  });
  res.end(data);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (c) => {
      raw += c;
      if (raw.length > 8 * 1024 * 1024) reject(new Error('body too large'));
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (e) {
        reject(new Error('invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function savePhoto(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  const m = /^data:image\/(png|jpe?g|webp);base64,(.+)$/.exec(dataUrl);
  if (!m) return null;
  const ext = m[1] === 'jpeg' ? 'jpg' : m[1];
  const name = `delivery-${Date.now()}-${Math.floor(Math.random() * 1e4)}.${ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, name), Buffer.from(m[2], 'base64'));
  return `/uploads/${name}`;
}

// ---------------------------------------------------------------------------
// الحالة الكاملة للواجهات الثلاثة
// ---------------------------------------------------------------------------
function ensureBellColumn() {
  try {
    db.prepare(`ALTER TABLE users ADD COLUMN bell_seen_at TEXT`).run();
  } catch (e) {
    /* العمود موجود */
  }
}
ensureBellColumn();

function haversineKm(a, b) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const la1 = (a.lat * Math.PI) / 180;
  const la2 = (b.lat * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)) * 10) / 10;
}

function ensurePlatformSettings() {
  // المفاتيح الأربعة (قرارات ٩٨/٩٩/١٠٠/١٠٦).
  // ملاحظة ديمو: المحفظة مفتوحة هنا عشان تبان في العرض (الوثيقة بتقول مقفولة عند الإطلاق)
  // — المفتاح شغّال: قفله من «إعدادات المنصة» بيشيل مدخل المحفظة من واجهة الطرفين.
  const defaults = [
    ['wallet_enabled', '1'],
    ['guarantee_enabled', '0'],
    ['courier_docs_before_offers', '0'],
    ['identity_verification', '0'],
  ];
  for (const [k, v] of defaults) {
    if (!db.prepare(`SELECT key FROM platform_settings WHERE key = ?`).get(k)) {
      db.prepare(`INSERT INTO platform_settings (key, value, apply_mode, updated_at, updated_by) VALUES (?, ?, 'now', ?, 'system')`)
        .run(k, v, nowIso());
    }
  }
  // إذن حسابات الأدمن (قرار ١٣٧) — دور إضافي على المستخدم
  try {
    db.prepare(`ALTER TABLE users ADD COLUMN admin_role TEXT`).run();
  } catch (e) {
    /* موجود */
  }
}
ensurePlatformSettings();

function settingOn(key) {
  const row = db.prepare(`SELECT value, apply_mode, apply_at FROM platform_settings WHERE key = ?`).get(key);
  if (!row || row.value !== '1') return false;
  if (row.apply_mode === 'scheduled' && row.apply_at && new Date(row.apply_at).getTime() > Date.now()) return false;
  return true;
}

function penaltyOf(userId) {
  const u = db.prepare(`SELECT penalty_type, penalty_reason, penalty_until FROM users WHERE id = ?`).get(userId);
  if (!u || !u.penalty_type) return null;
  if (u.penalty_type === 'suspend' && u.penalty_until && new Date(u.penalty_until).getTime() < Date.now()) return null;
  return u;
}

function ensureAdminTables() {
  // قرار ٩٢: كل إجراء إداري له سطر تدقيق (أساس A16)
  // قرار ١٢٥: عقوبة على الحساب (إنذار/إيقاف بمدة/حظر) — من غير أي خصم مالي
  for (const [col, def] of [
    ['penalty_type', 'TEXT'],
    ['penalty_reason', 'TEXT'],
    ['penalty_until', 'TEXT'],
  ]) {
    try {
      db.prepare(`ALTER TABLE users ADD COLUMN ${col} ${def}`).run();
    } catch (e) {
      /* موجود */
    }
  }
  // قرار ١٠ (معدل ١ ديسمبر): رسوم إلغاء الأدمن/الدعم بتتسجل كصفر — مفيش فلوس بتتحرك
  try {
    db.prepare(`ALTER TABLE cancels ADD COLUMN fee REAL DEFAULT 0`).run();
  } catch (e) {
    /* موجود */
  }
  // قرار ١٢٠: النزاع بيخسره الطرف اللي الأدمن حكم ضده
  try {
    db.prepare(`ALTER TABLE disputes ADD COLUMN loser TEXT`).run();
  } catch (e) {
    /* موجود */
  }
  // قرار ١٤٨/١٦١: كل نزاع بيتسند افتراضي لدعم فني وقابل لإعادة الإسناد للمدير
  try {
    db.prepare(`ALTER TABLE disputes ADD COLUMN assigned_to INTEGER`).run();
  } catch (e) {
    /* موجود */
  }
  try {
    db.prepare(`ALTER TABLE disputes ADD COLUMN assigned_role TEXT`).run();
  } catch (e) {
    /* موجود */
  }
  // قرار ١٤٦: الأدمن بيرفع دليل جوه كونسول النزاعات
  try {
    db.prepare(`ALTER TABLE orders ADD COLUMN admin_evidence TEXT`).run();
  } catch (e) {
    /* موجود */
  }
}
ensureAdminTables();

function audit(actor, action, targetType, targetId, before, after, note) {
  db.prepare(`INSERT INTO audit_log (at, actor, action, target_type, target_id, before_value, after_value, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(nowIso(), actor, action, targetType, targetId || null, before || null, after || null, note || null);
}

// جداول الرسائل/التدقيق/إعدادات المنصة بقت في db.js قبل الزرع — مفيش جدول بيتعمل هنا

// قرار ٢٧ / ١٦٧: حجب أرقام الموبايل وروابط الدفع الخارجية قبل قبول العرض في الاتجاهين
// بيشتغل كمان على الأرقام العربي-هندي (٠١٢٣…) عشان محدش يلف من الحجب
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
function toLatinDigits(text) {
  return String(text).replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)));
}

function maskPhones(text) {
  let masked = false;
  let out = toLatinDigits(text);
  // أرقام موبايل/محافظ (٨ أرقام أو أكتر متتالية مع مسافات أو شرط)
  out = out.replace(/(\+?\d[\d\s\-]{7,}\d)/g, (m) => {
    const digits = m.replace(/\D/g, '');
    if (digits.length < 8) return m;
    masked = true;
    return '••••••••';
  });
  // روابط خارجية (دفع أو أي لينك بره التطبيق)
  out = out.replace(/\b((https?:\/\/|www\.)[^\s]+)/gi, () => {
    masked = true;
    return '🔗 لينك محجوب';
  });
  return { text: out, masked };
}

function messagesFor(orderId) {
  return db.prepare(`SELECT * FROM order_messages WHERE order_id = ? ORDER BY id`).all(orderId);
}

function ensureOfferReminderColumn() {
  try {
    db.prepare(`ALTER TABLE offers ADD COLUMN reminded_at TEXT`).run();
  } catch (e) {
    /* موجود */
  }
}
ensureOfferReminderColumn();

function ensureAddressColumns() {
  try {
    db.prepare(`ALTER TABLE orders ADD COLUMN pickup_address_id INTEGER`).run();
  } catch (e) {
    /* موجود */
  }
  try {
    db.prepare(`ALTER TABLE customers ADD COLUMN distance_km REAL`).run();
  } catch (e) {
    /* موجود */
  }
  // مسافة كل عنوان عميل من عنوان التاجر الافتراضي — بتتحسب مرة وتتخزن مربوطة بالعنوان
  const def = db.prepare(`SELECT * FROM pickup_addresses WHERE merchant_id = 1 ORDER BY is_default DESC, id LIMIT 1`).get();
  if (!def || def.lat == null) return;
  const rows = db.prepare(`SELECT id, lat, lng FROM customers WHERE lat IS NOT NULL AND lng IS NOT NULL`).all();
  const upd = db.prepare(`UPDATE customers SET distance_km = ? WHERE id = ?`);
  for (const c of rows) upd.run(haversineKm({ lat: def.lat, lng: def.lng }, { lat: c.lat, lng: c.lng }), c.id);
}
ensureAddressColumns();

function ensureSignatureColumn() {
  try {
    db.prepare(`ALTER TABLE orders ADD COLUMN signature TEXT`).run();
  } catch (e) {
    /* العمود موجود */
  }
}
ensureSignatureColumn();

// بند ٣٠٦: الشحنة اللي محتاجة الدعم — ٣٠ دقيقة «بانتظار الدعم» وبعدها «معقّلة»
// بتبليغ المدير والتاجر مرة واحدة (هدف أول رد ٣٠ دقيقة)
const STUCK_AFTER_MS = 30 * 60 * 1000;
const BOOT_TS = Date.now();
const BOOT_AT = new Date(BOOT_TS).toISOString();
function ensureStuckColumn() {
  try {
    db.prepare(`ALTER TABLE orders ADD COLUMN stuck_at TEXT`).run();
  } catch (e) {
    /* العمود موجود */
  }
}
ensureStuckColumn();

// بند ١١٨: مكان للشكوى — المندوب أو التاجر بيسجّل شكوى على أوردر، والأدمن بيشوفها
// في نافذة ٢٤ ساعة (عدّاد من وقت التسجيل).
function ensureComplaintsTable() {
  db.prepare(
    `CREATE TABLE IF NOT EXISTS complaints (
       id INTEGER PRIMARY KEY AUTOINCREMENT,
       order_id INTEGER NOT NULL,
       user_id INTEGER,
       role TEXT,
       body TEXT NOT NULL,
       at TEXT NOT NULL,
       status TEXT NOT NULL DEFAULT 'open',
       handled_by INTEGER,
       handled_at TEXT,
       note TEXT
     )`
  ).run();
}
ensureComplaintsTable();
const COMPLAINT_WINDOW_MS = 24 * 60 * 60 * 1000;

function markStuckOrders() {
  const rows = db
    .prepare(
      `SELECT o.id, o.number, MIN(t.opened_at) AS opened
         FROM orders o JOIN tickets t ON t.order_id = o.id
        WHERE o.status = 'pending_support' AND t.status = 'open' AND o.stuck_at IS NULL
        GROUP BY o.id`
    )
    .all();
  rows.forEach((r) => {
    if (!r.opened) return;
    if (Date.now() - new Date(r.opened).getTime() < STUCK_AFTER_MS) return;
    db.prepare(`UPDATE orders SET stuck_at = ? WHERE id = ?`).run(nowIso(), r.id);
    logEvent(r.id, 'stuck', 'system', 'الشحنة اتعلّقت «معقّلة» — عدّى ٣٠ دقيقة من غير حسم للدعم');
    notifyAdmins(r.id, 'trip', 'شحنة معقّلة', `الأوردر ${r.number}: بانتظار الدعم أكتر من ٣٠ دقيقة — محتاج تدخّل المدير.`);
    notifications.notify(
      notifications.merchantUserId({ id: r.id }),
      r.id,
      'trip',
      'الشحنة معقّلة',
      `الأوردر ${r.number}: لسه بانتظار الدعم أكتر من ٣٠ دقيقة — الدعم هيتواصل معاك.`
    );
  });
}

function bellSeenAt(userId) {
  const row = db.prepare(`SELECT bell_seen_at FROM users WHERE id = ?`).get(userId);
  return (row && row.bell_seen_at) || '';
}

// ---------------------------------------------------------------------------
// حسابات A9/A10 — كل رقم بيتحسب من الأوردر نفسه (قرار ١٢٦/١٣٠)، مفيش خصم ولا حجز (قرار ٣٨)
// ترتيب الكاش (قرار ١٣٢): المندوب بيدفع للتاجر تمن البضاعة وقت الاستلام،
// وبعدين بيحصّل تمن البضاعة + الأجرة من المستلم وقت التسليم.
// ---------------------------------------------------------------------------
const TOUCHED = ['assigned', 'on_way', 'pending_support', 'returning', 'completed', 'returned', 'disputed'];

function moneyRow(o) {
  const picked = !!o.picked_up_at || ['on_way', 'pending_support', 'returning', 'completed', 'returned'].includes(o.status);
  const delivered = ['completed'].includes(o.status);
  const cod = Number(o.cod_amount || 0);
  const fare = Number(o.agreed_price || o.suggested_price || 0);
  const collected = delivered ? cod + fare : 0; // اللي المندوب حصّله من المستلم
  const paidMerchant = picked ? cod : 0; // اللي المندوب دفعه للتاجر وقت الاستلام
  const inTransit = picked && !delivered && o.status !== 'returned' ? cod : 0;
  return {
    id: o.id,
    number: o.number,
    date: (o.created_at || '').slice(0, 10),
    merchant: o.pickup_name,
    courier: o.courier_id ? db.prepare(`SELECT name FROM couriers WHERE id = ?`).get(o.courier_id)?.name || '' : '',
    courier_id: o.courier_id || null,
    merchant_id: o.merchant_id,
    collected,
    paid_merchant: paidMerchant,
    fare: picked ? fare : 0,
    cash_in_transit: inTransit,
    guaranteed: !!o.guaranteed,
    insurance_cost: Number(o.insurance_cost || 0),
  };
}

function financeRows({ scope, account, accountType, from, to }) {
  let orders = db
    .prepare(`SELECT * FROM orders WHERE status IN (${TOUCHED.map(() => '?').join(',')}) ORDER BY id DESC`)
    .all(...TOUCHED)
    .map(moneyRow);
  // الفترة: الافتراضي آخر ٣٠ يوم، و«الكل» بياخد كل التاريخ
  if (from) orders = orders.filter((r) => !r.date || r.date >= from);
  if (to) orders = orders.filter((r) => !r.date || r.date <= to);
  if (scope === 'merchants') orders = orders.filter((r) => r.merchant_id === (account || r.merchant_id));
  if (scope === 'couriers') orders = orders.filter((r) => r.courier_id === (account || r.courier_id));
  if (scope === 'account' && account) {
    const type = accountType || 'courier';
    orders = orders.filter((r) => (type === 'merchant' ? r.merchant_id === account : r.courier_id === account));
  }
  const sum = (k) => orders.reduce((a, r) => a + Number(r[k] || 0), 0);
  const blocks = {
    collected: sum('collected'),
    paid_merchants: sum('paid_merchant'),
    fare: sum('fare'),
    cash_in_transit: sum('cash_in_transit'),
  };
  // نطاق التجار: عمودين خاصين بيه (قرار ١٣٥)
  const merchantMap = new Map();
  for (const r of orders) {
    const cur = merchantMap.get(r.merchant_id) || {
      merchant_id: r.merchant_id,
      name: r.merchant,
      received_from_couriers: 0,
      due_to_couriers: 0,
    };
    cur.received_from_couriers += r.paid_merchant;
    if (r.cash_in_transit > 0) cur.due_to_couriers += r.fare;
    merchantMap.set(r.merchant_id, cur);
  }
  return {
    orders,
    merchants: [...merchantMap.values()],
    blocks,
    totals: { ...blocks, orders: orders.length },
  };
}

function courierFinance(c) {
  const rows = db
    .prepare(`SELECT * FROM orders WHERE courier_id = ? AND status IN (${TOUCHED.map(() => '?').join(',')}) ORDER BY id DESC`)
    .all(c.id, ...TOUCHED)
    .map(moneyRow);
  const sum = (k) => rows.reduce((a, r) => a + Number(r[k] || 0), 0);
  const delivered = rows.filter((r) => r.collected > 0);
  const completedCount = db.prepare(`SELECT COUNT(*) AS n FROM orders WHERE courier_id = ? AND status = 'completed'`).get(c.id).n;
  const returnedCount = db.prepare(`SELECT COUNT(*) AS n FROM orders WHERE courier_id = ? AND status = 'returned'`).get(c.id).n;
  const lostDisputes = db
    .prepare(
      `SELECT COUNT(*) AS n FROM disputes d JOIN orders o ON o.id = d.order_id WHERE d.loser = 'courier' AND o.courier_id = ?`
    )
    .get(c.id).n;
  const ratings = db
    .prepare(`SELECT from_role, COUNT(*) AS n, AVG(stars) AS avg FROM ratings WHERE to_role = 'courier' AND order_id IN (SELECT id FROM orders WHERE courier_id = ?) GROUP BY from_role`)
    .all(c.id);
  return {
    courier: { id: c.id, name: c.name, phone: c.phone, vehicle: c.vehicle, plate: c.plate, rating: c.rating },
    money: {
      // قرار ١٢٦: «استلم من المستلم» = COD + الأجرة، و«صافي» = الأجرة (مش ربح)
      collected_total: sum('collected'),
      cod_total: sum('paid_merchant'),
      fare_total: sum('fare'),
      net: sum('fare'),
      cash_in_transit: sum('cash_in_transit'),
      orders_count: rows.length,
    },
    performance: {
      completed: completedCount,
      returned: returnedCount,
      cancelled: 0,
      lost_disputes: lostDisputes,
      trips: c.trips,
    },
    ratings: ratings.map((r) => ({ from: r.from_role, count: r.n, avg: Math.round((r.avg || 0) * 10) / 10 })),
    orders: rows,
    note: 'الأرقام محسوبة من الأوردر نفسه — مفيش إقرار من المندوب ولا تصحيح يدوي (قرار ١٢٦/v1.54)',
  };
}

// ---------------------------------------------------------------------------
// تذاكر «مش قادر أوصل» والتسليم من غير كود (قرارات ٥١/٥٢/٥٤/٥٥/٥٦/٥٧/١١٩)
// ---------------------------------------------------------------------------
const UNREACHABLE_MIN_ATTEMPTS = 6; // «أكتر من ٥ محاولات» يعني ٦ على الأقل
const UNREACHABLE_WAIT_MIN = 10; // عشر دقايق بعد «وصلت»
const ESCALATE_HOURS = 24;

// كود الخصم: التحقق الكامل في مكان واحد (شغّال؟ منتهي؟ خلص؟ الحد الأدنى؟)
function checkDiscount(rawCode, fare) {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) return { ok: false, error: 'اكتب كود الخصم الأول' };
  const row = db.prepare(`SELECT * FROM discount_codes WHERE code = ?`).get(code);
  if (!row) return { ok: false, error: 'الكود مش موجود' };
  if (!row.active) return { ok: false, error: 'الكود موقوف — كلّم الدعم' };
  if (row.expires_at) {
    const end = new Date(row.expires_at);
    if (!isNaN(end.getTime()) && end.getTime() < Date.now()) return { ok: false, error: 'الكود منتهي' };
  }
  if (Number(row.max_uses) > 0 && Number(row.used) >= Number(row.max_uses)) {
    return { ok: false, error: 'الكود خلص عدد استخداماته' };
  }
  if (Number(row.min_order) > 0 && Number(fare) < Number(row.min_order)) {
    return { ok: false, error: `الكود بيشتغل على أوردر ${Number(row.min_order)} ج أو أكتر` };
  }
  const f = Number(fare || 0);
  let discount = row.kind === 'percent' ? (f * Number(row.value)) / 100 : Number(row.value);
  discount = Math.min(discount, f);
  discount = Math.round(discount * 100) / 100;
  return {
    ok: true,
    code,
    kind: row.kind,
    value: Number(row.value),
    discount,
    fare_before: f,
    final_fare: Math.max(0, Math.round((f - discount) * 100) / 100),
  };
}

// قرار ١٧٢: إشعارات الأدمن داخل التطبيق (بدون SMS/واتساب)
function notifyAdmins(orderId, type, title, body) {
  const admins = db.prepare(`SELECT id FROM users WHERE role IN ('support','manager') AND status = 'active'`).all();
  for (const a of admins) notifications.notify(a.id, orderId, type, title, body);
}

function unreachableGate(order) {
  const attempts = Number(order.call_attempts || 0);
  const arrivedAt = order.arrived_at ? new Date(order.arrived_at).getTime() : null;
  const waitedMin = arrivedAt ? Math.floor((Date.now() - arrivedAt) / 60000) : 0;
  const base = { attempts, needAttempts: UNREACHABLE_MIN_ATTEMPTS, waitMin: UNREACHABLE_WAIT_MIN, waitedMin };
  if (attempts < UNREACHABLE_MIN_ATTEMPTS) {
    return { ...base, ok: false, reason: `الزرار بيفتح بعد ${UNREACHABLE_MIN_ATTEMPTS} محاولات اتصال من التطبيق` };
  }
  if (!arrivedAt) return { ...base, ok: false, reason: 'سجّل «وصلت» الأول' };
  if (waitedMin < UNREACHABLE_WAIT_MIN) {
    return { ...base, ok: false, reason: `استنى ${UNREACHABLE_WAIT_MIN} دقايق بعد «وصلت»` };
  }
  return { ...base, ok: true };
}

function isEscalated(ticket) {
  if (!ticket || ticket.status !== 'open' || !ticket.opened_at) return false;
  return Date.now() - new Date(ticket.opened_at).getTime() >= ESCALATE_HOURS * 3600 * 1000;
}

// قرار ٥١/٥٢: تنبيه للأدمن لو مندوب جوه ١٥٠ متر وأكتر من ٢٠٪ من آخر ٢٠ تسليمة من غير كود
function noCodeWatch() {
  const out = [];
  const couriers = db.prepare(`SELECT id, name FROM couriers`).all();
  for (const c of couriers) {
    const last = db
      .prepare(
        `SELECT id, number, no_code_near, problem_text FROM orders
          WHERE courier_id = ? AND delivered_at IS NOT NULL
          ORDER BY delivered_at DESC LIMIT 20`
      )
      .all(c.id);
    if (!last.length) continue;
    const near = last.filter((o) => Number(o.no_code_near) === 1);
    const ratio = near.length / last.length;
    if (ratio > 0.2) {
      out.push({
        courier_id: c.id,
        courier_name: c.name,
        ratio: Math.round(ratio * 100),
        no_code: near.length,
        total: last.length,
        orders: near.slice(0, 5).map((o) => o.number),
      });
    }
  }
  return out;
}

// البند ٨٤: تسوية الضمان — بتفك الحجز وترجّع الباقي + ١٫٥٪ للمندوب، والـCOD للتاجر.
// كانت مكتوبة جوه مسار «تأكيد الدعم» بس، فالأوردر المضمون اللي بيتقفل بكود التسليم كان بيسيب الحجز معلّق.
// البنود ١١٨/١١٩/٢٣٧/٢٥٠: لما التسليم يفشل لسبب مش من المندوب، نص الأجرة بيبقى مستحق ليه على التاجر.
// بنسجّله في محفظة المندوب كسطر مستحق (من غير ما نغيّر الرصيد — التحصيل بره التطبيق).
// بند ١٩٧: رسوم إلغاء الأدمن/الدعم — بتتخصم من الطرف الغلطان مرة واحدة لكل إلغاء
function chargeSupportCancelFee(order, atFault, note) {
  if (!atFault) return { charged: false, amount: SUPPORT_CANCEL_FEE, reason: 'مفيش طرف غلطان محدد' };
  const uid = atFault === 'courier' ? notifications.courierUserId(order) : notifications.merchantUserId(order);
  if (!uid) return { charged: false, amount: SUPPORT_CANCEL_FEE, reason: 'مفيش محفظة للطرف' };
  const w = db.prepare(`SELECT * FROM wallets WHERE user_id = ?`).get(uid);
  if (!w) return { charged: false, amount: SUPPORT_CANCEL_FEE, reason: 'مفيش محفظة للطرف' };
  db.prepare(`UPDATE wallets SET balance = balance - ? WHERE id = ?`).run(SUPPORT_CANCEL_FEE, w.id);
  db.prepare(`INSERT INTO wallet_tx (wallet_id, order_id, type, amount, direction, note, at) VALUES (?, ?, 'support_cancel_fee', ?, 'out', ?, ?)`).run(
    w.id,
    order.id,
    SUPPORT_CANCEL_FEE,
    note,
    nowIso()
  );
  notifications.notify(uid, order.id, 'money', 'رسوم إلغاء من الدعم', `اتخصم ${SUPPORT_CANCEL_FEE} ج من محفظتك — ${note} (بند ١٩٧).`);
  return { charged: true, amount: SUPPORT_CANCEL_FEE, party: atFault };
}

function halfFareDue(order, why) {
  if (!order || !order.courier_id) return null;
  const fare = Number(order.agreed_price || order.suggested_price || 0);
  if (!(fare > 0)) return null;
  const amount = Math.round((fare / 2) * 100) / 100;
  const cw = db.prepare(`SELECT * FROM wallets WHERE user_id = (SELECT user_id FROM couriers WHERE id = ?)`).get(order.courier_id);
  if (!cw) return null;
  const already = db
    .prepare(`SELECT id FROM wallet_tx WHERE wallet_id = ? AND order_id = ? AND type = 'half_fare'`)
    .get(cw.id, order.id);
  if (already) return null;
  db.prepare(`INSERT INTO wallet_tx (wallet_id, order_id, type, amount, direction, note, at) VALUES (?, ?, 'half_fare', ?, 'in', ?, ?)`)
    .run(cw.id, order.id, amount, `نص الأجرة مستحق على التاجر — ${why}`, new Date().toISOString());
  logEvent(order.id, 'half_fare_due', 'system', `نص الأجرة (${amount} ج) اتسجل مستحق للمندوب على التاجر — ${why}`);
  notifications.notify(
    notifications.courierUserId(order),
    order.id,
    'settlement',
    'نص الأجرة مستحق لك',
    `الأوردر ${order.number}: ${why} — نص الأجرة ${amount} ج مستحق على التاجر وبيتحصل بره التطبيق.`
  );
  notifications.notify(
    notifications.merchantUserId(order),
    order.id,
    'settlement',
    'نص أجرة مستحق للمندوب',
    `الأوردر ${order.number}: ${why} — نص الأجرة ${amount} ج مستحق للمندوب عليك.`
  );
  return amount;
}

// بند ١٩٧: إلغاء من الدعم لأوردر مضمون لازم يفك حجز قيمة الطرد ويرجّعها للمندوب
function releaseGuaranteeLock(order) {
  const locked = Number(order.locked_amount || 0);
  if (!(locked > 0)) return 0;
  const cw = db.prepare(`SELECT * FROM wallets WHERE user_id = (SELECT user_id FROM couriers WHERE id = ?)`).get(order.courier_id);
  if (cw) {
    db.prepare(`UPDATE wallets SET locked = locked - ?, balance = balance + ? WHERE id = ?`).run(locked, locked, cw.id);
    db.prepare(`INSERT INTO wallet_tx (wallet_id, order_id, type, amount, direction, note, at) VALUES (?, ?, 'unlock', ?, 'in', ?, ?)`)
      .run(cw.id, order.id, locked, 'فك حجز الضمان بعد إلغاء من الدعم', nowIso());
  }
  db.prepare(`UPDATE orders SET locked_amount = 0 WHERE id = ?`).run(order.id);
  return locked;
}

function settleGuarantee(order) {
  if (!order || !order.guaranteed) return null;
  const declared = Number(order.locked_amount || 0);
  if (!(declared > 0)) return null;
  const cod = Number(order.cod_amount || 0);
  const cw = db.prepare(`SELECT * FROM wallets WHERE user_id = (SELECT user_id FROM couriers WHERE id = ?)`).get(order.courier_id);
  const ownerM = db.prepare(`SELECT user_id FROM merchants WHERE id = ?`).get(order.merchant_id);
  const mw = walletOf(ownerM ? ownerM.user_id : 1);
  if (cw) {
    db.prepare(`UPDATE wallets SET locked = locked - ? WHERE id = ?`).run(declared, cw.id);
    const back = Math.round(((declared - cod) + declared * 0.015) * 100) / 100;
    db.prepare(`UPDATE wallets SET balance = balance + ? WHERE id = ?`).run(back, cw.id);
    tx(cw.id, order.id, 'release', Math.round((declared - cod) * 100) / 100, 'in', 'فرق الطرد بعد خصم COD');
    tx(cw.id, order.id, 'insurance_share', Math.round(declared * 0.015 * 100) / 100, 'in', 'نسبة ١.٥٪ من الضمان');
  }
  if (mw) {
    db.prepare(`UPDATE wallets SET balance = balance + ? WHERE id = ?`).run(cod, mw.id);
    tx(mw.id, order.id, 'cod', cod, 'in', 'الباقي من COD من المبلغ المحجوز');
  }
  db.prepare(`UPDATE orders SET locked_amount = 0 WHERE id = ?`).run(order.id);
  logEvent(order.id, 'guarantee_settled', 'system', 'تسوية الضمان: الحجز اتفك والباقي والنسبة اتحولوا للمندوب والـCOD للتاجر');
  return true;
}

function bootstrap(user, courierPos) {
  // كل واحد بيشوف بياناته هو — مكنش كده، وكان التاني بيشوف أوردرات الأول
  const myMerchant = (user && user.role === 'merchant' && auth.merchantOf(user.id)) || db.prepare(`SELECT * FROM merchants WHERE id = 1`).get();
  const myCourier = (user && user.role === 'courier' && auth.courierOf(user.id)) || db.prepare(`SELECT * FROM couriers WHERE id = 1`).get();
  const merchantId = myMerchant ? myMerchant.id : 1;
  const courierId = myCourier ? myCourier.id : 1;
  const merchant = myMerchant;
  const courier = myCourier;
  // عدد الأوردرات وآخر أوردر لكل عميل — كان السيرفر مش بيبعته خالص فالقايمة كانت بتقول «٠ أوردر»
  // لكل الناس بينما صفحة العميل بتعدّ الأوردرات بنفس رقم الموبايل
  const customers = db.prepare(`SELECT * FROM customers WHERE merchant_id = ? ORDER BY id`).all(merchantId).map((c) => {
    const rows = db
      .prepare(`SELECT created_at FROM orders WHERE merchant_id = ? AND drop_phone = ? ORDER BY id DESC`)
      .all(merchantId, c.phone);
    return Object.assign({}, c, {
      orders_count: rows.length,
      last_order_at: rows.length ? rows[0].created_at : null,
    });
  });
  const addresses = db.prepare(`SELECT * FROM pickup_addresses WHERE merchant_id = ? ORDER BY is_default DESC, id`).all(merchantId);

  const merchantOrders = db
    .prepare(`SELECT * FROM orders WHERE merchant_id = ? ORDER BY id DESC`)
    .all(merchantId)
    .map((o) => getOrder(o.id));

  const available = db
    .prepare(`SELECT * FROM orders WHERE status IN ('published', 'offers') ORDER BY priority DESC, id DESC`)
    .all()
    .map((o) => getOrder(o.id));
  // مسافة المندوب ← نقطة الاستلام لما موقعه معروف
  {
    available.forEach((o) => {
      o.courier_distance_km =
        courierPos && Number.isFinite(courierPos.lat) && Number.isFinite(courierPos.lng) && o.pickup_lat != null && o.pickup_lng != null
          ? Math.round(haversineKm(courierPos, { lat: o.pickup_lat, lng: o.pickup_lng }) * 10) / 10
          : null;
    });
    // بند ٦٦: أولوية الظهور للمندوب = تقييمه هو + نسبة إتمامه + قرب المسافة + دفعة للمندوب الجديد (أول ١٠ رحلات)
    // (كانت بتستخدم تقييم التاجر صاحب الأوردر، وده مش اللي البند بيقوله)
    const courierTrips = Number((myCourier && myCourier.trips) || 0);
    const newBoost = courierTrips < 10 ? 6 : 0;
    const myRateRow = myCourier ? ratings.ratingFor('courier', myCourier.id) : { avg: null, count: 0 };
    const myRating = Number(myRateRow && myRateRow.avg) || 0;
    const doneRow = myCourier
      ? db.prepare(`SELECT COUNT(*) AS n FROM orders WHERE courier_id = ? AND status = 'completed'`).get(myCourier.id)
      : { n: 0 };
    const allRow = myCourier
      ? db.prepare(`SELECT COUNT(*) AS n FROM orders WHERE courier_id = ? AND status IN ('completed', 'returned', 'cancelled')`).get(myCourier.id)
      : { n: 0 };
    const myCompletion = Number(allRow.n) > 0 ? Number(doneRow.n) / Number(allRow.n) : 0.5;
    const visScore = (o) => {
      const dist = o.courier_distance_km == null ? 15 : Math.max(0, 30 - o.courier_distance_km * 3);
      const pr = Number(o.priority || 0) * 4;
      return dist + myRating * 4 + myCompletion * 10 + pr + newBoost;
    };
    available.forEach((o) => {
      o.visibility_score = Math.round(visScore(o) * 10) / 10;
      o.visibility_parts = {
        rating: Math.round(myRating * 10) / 10,
        completion: Math.round(myCompletion * 100) / 100,
        new_courier: newBoost,
      };
    });
    available.sort((a, b) => {
      if (b.visibility_score !== a.visibility_score) return b.visibility_score - a.visibility_score;
      const da = a.courier_distance_km == null ? Number.POSITIVE_INFINITY : a.courier_distance_km;
      const dbv = b.courier_distance_km == null ? Number.POSITIVE_INFINITY : b.courier_distance_km;
      if (da !== dbv) return da - dbv;
      return b.id - a.id;
    });
  }

  const courierOrders = db
    .prepare(`SELECT * FROM orders WHERE courier_id = ? ORDER BY id DESC`)
    .all(courierId)
    .map((o) => getOrder(o.id));

  const reviewQueue = db
    .prepare(`SELECT * FROM orders WHERE status = 'pending_review' ORDER BY created_at ASC`)
    .all()
    .map((o) => getOrder(o.id));

  const supportQueue = db
    .prepare(`SELECT * FROM orders WHERE status = 'pending_support' ORDER BY delivered_at ASC`)
    .all()
    .map((o) => getOrder(o.id));

  const pendingReturns = db.prepare(`SELECT * FROM orders WHERE status = 'returning' ORDER BY id DESC`).all().map((o) => getOrder(o.id));
  const openDisputes = db
    .prepare(`SELECT d.*, o.number FROM disputes d JOIN orders o ON o.id = d.order_id WHERE d.status = 'open' ORDER BY d.id DESC`)
    .all();
  // بند ١١٨: الشكاوى المفتوحة وعدّاد الـ٢٤ ساعة
  const openComplaints = db
    .prepare(
      `SELECT c.*, o.number AS order_number, o.status AS order_status
         FROM complaints c JOIN orders o ON o.id = c.order_id
        WHERE c.status = 'open' ORDER BY c.at ASC`
    )
    .all()
    .map((c) => {
      const age = Date.now() - new Date(c.at).getTime();
      return { ...c, age_minutes: Math.floor(age / 60000), late: age > COMPLAINT_WINDOW_MS };
    });
  const myOffers = db
    .prepare(
      `SELECT f.*, o.number AS order_number, o.status AS order_status, o.pickup_name, o.drop_address,
              o.suggested_price, o.agreed_price
         FROM offers f JOIN orders o ON o.id = f.order_id
        WHERE f.courier_id = ? AND f.side = 'courier'
        ORDER BY f.id DESC`
    )
    .all(courierId);
  const liveOrders = db
    .prepare(
      `SELECT * FROM orders WHERE status IN ('published','offers','assigned','on_way','pending_support','returning')
        ORDER BY id DESC`
    )
    .all()
    .map((o) => {
      const full = getOrder(o.id);
      const first = db.prepare(`SELECT COUNT(*) AS n FROM orders WHERE merchant_id = ? AND id < ?`).get(o.merchant_id, o.id).n === 0;
      return { ...full, is_first_order: first };
    });
  const dayStart = new Date();
  dayStart.setHours(0, 0, 0, 0);
  const adminOverview = {
    today_orders: db.prepare(`SELECT COUNT(*) AS n FROM orders WHERE created_at >= ?`).get(dayStart.toISOString()).n,
    open_orders: liveOrders.length,
    disputes: db.prepare(`SELECT COUNT(*) AS n FROM disputes WHERE status = 'open'`).get().n,
    docs_queue: db.prepare(`SELECT COUNT(*) AS n FROM courier_docs WHERE status = 'pending'`).get().n,
    cash_in_transit: db
      .prepare(`SELECT COALESCE(SUM(cod_amount),0) AS v FROM orders WHERE status IN ('on_way','assigned')`)
      .get().v,
    cancelled: db.prepare(`SELECT COUNT(*) AS n FROM orders WHERE status = 'cancelled'`).get().n,
    completed: db.prepare(`SELECT COUNT(*) AS n FROM orders WHERE status = 'completed'`).get().n,
    returned: db.prepare(`SELECT COUNT(*) AS n FROM orders WHERE status = 'returned'`).get().n,
  };
  const profiles = { merchant: ratings.profileOf('merchant'), courier: ratings.profileOf('courier') };
  const withRatings = (list, role) =>
    list.map((o) => {
      const fresh = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(o.id);
      return { ...o, rating_state: fresh && fresh.closed_at ? ratings.orderState(fresh, role) : null };
    });
  // تذاكر الدعم (قرار ٥٧/٥٨/١١٩) — بتتصعد للمدير بعد ٢٤ ساعة
  const tickets = db
    .prepare(
      `SELECT t.*, o.number, o.drop_name, o.drop_phone, o.problem_text, o.courier_id, o.merchant_id,
              o.call_attempts, o.status AS order_status, c.name AS courier_name
         FROM tickets t JOIN orders o ON o.id = t.order_id
         LEFT JOIN couriers c ON c.id = o.courier_id
        WHERE t.status = 'open' ORDER BY t.id DESC`
    )
    .all()
    .map((t) => ({ ...t, escalated: isEscalated(t) }));
  const courierTicket =
    user && user.role === 'courier'
      ? db
          .prepare(
            `SELECT t.* FROM tickets t JOIN orders o ON o.id = t.order_id
              WHERE t.status = 'open' AND o.courier_id = ? ORDER BY t.id DESC LIMIT 1`
          )
          .get(courierId) || null
      : null;
  return {
    penalty: user ? penaltyOf(user.id) : null,
    merchant,
    courier,
    customers,
    addresses,
    merchantOrders: withRatings(merchantOrders, 'merchant'),
    available,
    courierOrders: withRatings(courierOrders, 'courier'),
    supportQueue,
    reviewQueue,
    pendingReturns,
    openDisputes,
    openComplaints,
    liveOrders,
    adminOverview,
    myOffers,
    profiles,
    myWithdrawals: user ? db.prepare(`SELECT * FROM withdrawals WHERE user_id = ? ORDER BY id DESC LIMIT 10`).all(user.id) : [],
    // مفاتيح المنصة اللي الواجهة بتتصرف عليها (قرار ٩٨)
    flags: { wallet_enabled: settingOn('wallet_enabled'), guarantee_enabled: settingOn('guarantee_enabled') },
    discounts:
      user && (user.role === 'manager' || user.admin_role === 'manager')
        ? db.prepare(`SELECT * FROM discount_codes ORDER BY id DESC`).all()
        : [],
    tickets,
    courierTicket,
    noCodeWatch: noCodeWatch(),
  };
}

// ---------------------------------------------------------------------------
// المسارات
// ---------------------------------------------------------------------------
async function handleApi(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean); // ['api', 'orders', ':id', 'accept']

  // لوحة الدعم/المدير: كل مسارات /api/support محتاجة جلسة دعم أو مدير (مفيش دخول مفتوح)
  if (url.pathname.startsWith('/api/support/')) {
    const me = auth.currentUser(req);
    if (!me) return sendJson(res, 401, { error: 'لازم تسجيل دخول بحساب دعم أو مدير' });
    const admin = me.role === 'support' || me.role === 'manager' || me.admin_role === 'support' || me.admin_role === 'manager';
    if (!admin) return sendJson(res, 403, { error: 'الصفحة دي للدعم والمدير بس' });
  }

  if (req.method === 'POST' && /^\/api\/orders\/\d+\/guarantee$/.test(url.pathname)) {
    const id = Number(url.pathname.split('/')[3]);
    const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(id);
    if (!order) return sendJson(res, 404, { error: 'الأوردر مش موجود' });
    if (order.courier_id) return sendJson(res, 409, { error: 'الضمان بيتحدد قبل تعيين مندوب' });
    const b = await readBody(req);
    if (!b.enabled) {
      db.prepare(`UPDATE orders SET guaranteed = 0, insurance_cost = 0 WHERE id = ?`).run(id);
      return sendJson(res, 200, { ok: true, guaranteed: false });
    }
    // بند ١٨١/٢٨٥: مفتاح الضمان العام مقفول افتراضيًا — مفيش تفعيل والضمان مقفول
    if (!settingOn('guarantee_enabled')) return sendJson(res, 409, { error: 'الضمان مقفول من الإدارة' });
    const declared = Number(order.declared_value || 0);
    if (!declared) return sendJson(res, 400, { error: 'الضمان محتاج قيمة معلنة للأوردر' });
    const parts = insuranceParts(declared);
    const ownerMerchant = db.prepare(`SELECT user_id FROM merchants WHERE id = ?`).get(order.merchant_id);
    const w = walletOf(ownerMerchant ? ownerMerchant.user_id : 1);
    if (!w || w.balance < parts.total) return sendJson(res, 402, { error: 'رصيد المحفظة مش كافي لتكلفة الضمان' });
    db.prepare(`UPDATE wallets SET balance = balance - ? WHERE id = ?`).run(parts.total, w.id);
    tx(w.id, id, 'insurance', parts.total, 'out', 'تكلفة ضمان الطرد');
    db.prepare(`UPDATE orders SET guaranteed = 1, insurance_cost = ? WHERE id = ?`).run(parts.total, id);
    logEvent(id, 'guarantee', 'merchant', `التاجر فعّل الضمان بتكلفة ${parts.total} ج`);
    return sendJson(res, 200, { ok: true, guaranteed: true, cost: parts.total, parts });
  }

  // ---- البند ٢٢: مراجعة الأدمن للأوردرات اللي قيمتها المعلنة أكبر من ١٠٠٠ ج
  if (req.method === 'GET' && url.pathname === '/api/support/review') {
    const queue = db
      .prepare(`SELECT * FROM orders WHERE status = 'pending_review' ORDER BY created_at ASC`)
      .all()
      .map((o) => getOrder(o.id));
    return sendJson(res, 200, { queue });
  }

  if (req.method === 'POST' && /^\/api\/support\/review\/\d+$/.test(url.pathname)) {
    const me = auth.currentUser(req);
    const id = Number(url.pathname.split('/')[4]);
    const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(id);
    if (!order) return sendJson(res, 404, { error: 'الأوردر مش موجود' });
    if (order.status !== 'pending_review') return sendJson(res, 409, { error: 'الأوردر مش في قائمة المراجعة' });
    const b = await readBody(req);
    const decision = String(b.decision || '').trim();
    const reason = String(b.reason || '').trim();
    const merchantUser = db.prepare(`SELECT user_id FROM merchants WHERE id = ?`).get(order.merchant_id);
    if (decision === 'approve') {
      db.prepare(`UPDATE orders SET status = 'published', review_reason = NULL, reviewed_by = ?, reviewed_at = ?, review_count = review_count + 1 WHERE id = ?`)
        .run(me.id, nowIso(), id);
      logEvent(id, 'review_approved', me.role === 'manager' ? 'manager' : 'support', `الأوردر ${order.number} اتقبل بعد المراجعة واتنشر للمندوبين`);
      audit(me.role === 'manager' ? 'manager' : 'support', 'review_approved', 'order', id, JSON.stringify({ status: 'pending_review' }), JSON.stringify({ status: 'published' }), reason);
      if (merchantUser) notifications.notify(merchantUser.user_id, id, 'news', 'الأوردر اتقبل', `أوردر ${order.number} عدّى المراجعة واتنشر للمندوبين.`);
      for (const cu of db.prepare(`SELECT id FROM users WHERE role = 'courier' AND status = 'active'`).all()) {
        notifications.notify(cu.id, id, 'news', 'أوردر جديد متاح', `أوردر ${order.number} على المسار — افتح تاب «متاحة».`);
      }
      return sendJson(res, 200, { ok: true, order: getOrder(id) });
    }
    if (decision === 'reject') {
      if (!reason) return sendJson(res, 400, { error: 'لازم سبب الرفض عشان يتبعت للتاجر' });
      db.prepare(`UPDATE orders SET status = 'review_rejected', review_reason = ?, reviewed_by = ?, reviewed_at = ?, review_count = review_count + 1 WHERE id = ?`)
        .run(reason, me.id, nowIso(), id);
      logEvent(id, 'review_rejected', me.role === 'manager' ? 'manager' : 'support', `الأوردر ${order.number} اترفض في المراجعة — ${reason}`);
      audit(me.role === 'manager' ? 'manager' : 'support', 'review_rejected', 'order', id, JSON.stringify({ status: 'pending_review' }), JSON.stringify({ status: 'review_rejected', reason }), reason);
      if (merchantUser) notifications.notify(merchantUser.user_id, id, 'news', 'الأوردر محتاج تعديل', `أوردر ${order.number} اترفض في المراجعة: ${reason}. عدّله وابعته تاني.`);
      return sendJson(res, 200, { ok: true, order: getOrder(id) });
    }
    return sendJson(res, 400, { error: 'القرار لازم يكون approve أو reject' });
  }

  if (req.method === 'GET' && url.pathname === '/api/notifications') {
    const me = auth.currentUser(req);
    if (!me) return sendJson(res, 401, { error: 'لازم تسجيل دخول' });
    ratings.remind(me.id, me.role === 'courier' ? 'courier' : 'merchant');
    const items = db
      .prepare(`SELECT * FROM notifications WHERE user_id = ? AND deleted_at IS NULL ORDER BY id DESC LIMIT 100`)
      .all(me.id);
    const unread = db
      .prepare(`SELECT COUNT(*) AS c FROM notifications WHERE user_id = ? AND deleted_at IS NULL AND read_at IS NULL`)
      .get(me.id).c;
    const bell = db
      .prepare(`SELECT COUNT(*) AS c FROM notifications WHERE user_id = ? AND deleted_at IS NULL AND at > ?`)
      .get(me.id, bellSeenAt(me.id)).c;
    return sendJson(res, 200, { items, unread, bell });
  }

  if (req.method === 'POST' && url.pathname === '/api/notifications/read-all') {
    const me = auth.currentUser(req);
    if (!me) return sendJson(res, 401, { error: 'لازم تسجيل دخول' });
    db.prepare(`UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL AND deleted_at IS NULL`).run(nowIso(), me.id);
    return sendJson(res, 200, { ok: true });
  }

  // ---- تحقق من كود خصم على أجرة (للتاجر وقت المراجعة، وللسيرفر وقت النشر)
  if (req.method === 'POST' && url.pathname === '/api/discounts/validate') {
    const me = auth.currentUser(req);
    if (!me) return sendJson(res, 401, { error: 'لازم تسجيل دخول' });
    const b = await readBody(req);
    const out = checkDiscount(b.code, Number(b.fare || 0));
    if (!out.ok) return sendJson(res, 400, { error: out.error });
    return sendJson(res, 200, out);
  }

  // ---- A13: أكواد الخصم والحملات (إدارة — المدير بس)
  const managerOnly = (me) => !!(me && (me.role === 'manager' || me.admin_role === 'manager'));

  if (req.method === 'GET' && url.pathname === '/api/support/discounts') {
    const me = auth.currentUser(req);
    if (!managerOnly(me)) return sendJson(res, 403, { error: 'أكواد الخصم للمدير بس (قرار ٩٢/١٣٧)' });
    return sendJson(res, 200, { codes: db.prepare(`SELECT * FROM discount_codes ORDER BY id DESC`).all() });
  }

  if (req.method === 'POST' && url.pathname === '/api/support/discounts') {
    const me = auth.currentUser(req);
    if (!managerOnly(me)) return sendJson(res, 403, { error: 'أكواد الخصم للمدير بس (قرار ٩٢/١٣٧)' });
    const b = await readBody(req);
    const code = String(b.code || '').trim().toUpperCase();
    if (!/^[A-Z0-9_-]{3,20}$/.test(code)) return sendJson(res, 400, { error: 'الكود ٣–٢٠ حرف/رقم إنجليزي بدون مسافات' });
    const kind = b.kind === 'fixed' ? 'fixed' : 'percent';
    const value = Number(b.value);
    if (!(value > 0)) return sendJson(res, 400, { error: 'قيمة الخصم لازم تكون أكبر من صفر' });
    if (kind === 'percent' && value > 100) return sendJson(res, 400, { error: 'النسبة لازم تكون ١٠٠٪ أو أقل' });
    if (db.prepare(`SELECT id FROM discount_codes WHERE code = ?`).get(code)) {
      return sendJson(res, 409, { error: 'الكود موجود بالفعل' });
    }
    const info = db
      .prepare(
        `INSERT INTO discount_codes (code, kind, value, min_order, max_uses, used, expires_at, active, note, created_by, created_at)
         VALUES (?, ?, ?, ?, ?, 0, ?, 1, ?, ?, ?)`
      )
      .run(code, kind, value, Number(b.min_order || 0), Number(b.max_uses || 0), b.expires_at || null, String(b.note || '').trim() || null, me.name || 'manager', nowIso());
    audit(
      'manager',
      'discount_created',
      'discount',
      Number(info.lastInsertRowid),
      null,
      `كود ${code} — خصم ${kind === 'percent' ? arabize(String(value)) + '٪' : arabize(String(value)) + ' ج'}`,
      String(b.note || '').trim()
    );
    return sendJson(res, 200, { ok: true, id: Number(info.lastInsertRowid), codes: db.prepare(`SELECT * FROM discount_codes ORDER BY id DESC`).all() });
  }

  if (req.method === 'POST' && /^\/api\/support\/discounts\/\d+\/toggle$/.test(url.pathname)) {
    const me = auth.currentUser(req);
    if (!managerOnly(me)) return sendJson(res, 403, { error: 'أكواد الخصم للمدير بس (قرار ٩٢/١٣٧)' });
    const did = Number(url.pathname.split('/')[4]);
    const row = db.prepare(`SELECT * FROM discount_codes WHERE id = ?`).get(did);
    if (!row) return sendJson(res, 404, { error: 'الكود مش موجود' });
    const next = row.active ? 0 : 1;
    db.prepare(`UPDATE discount_codes SET active = ?, updated_at = ? WHERE id = ?`).run(next, nowIso(), did);
    audit(
      'manager',
      next ? 'discount_activated' : 'discount_deactivated',
      'discount',
      did,
      row.active ? 'شغّال' : 'موقوف',
      next ? 'شغّال' : 'موقوف',
      row.code
    );
    return sendJson(res, 200, { ok: true, active: !!next, codes: db.prepare(`SELECT * FROM discount_codes ORDER BY id DESC`).all() });
  }

  // ---- إشعارات الويب (Web Push): مفتاح VAPID + تسجيل/إلغاء اشتراك الجهاز
  if (req.method === 'GET' && url.pathname === '/api/push/key') {
    const me = auth.currentUser(req);
    if (!me) return sendJson(res, 401, { error: 'لازم تسجيل دخول' });
    return sendJson(res, 200, { key: push.publicKey(), devices: push.countFor(me.id) });
  }

  if (req.method === 'POST' && url.pathname === '/api/push/subscribe') {
    const me = auth.currentUser(req);
    if (!me) return sendJson(res, 401, { error: 'لازم تسجيل دخول' });
    const b = await readBody(req);
    try {
      push.subscribe(me.id, b.subscription, String(req.headers['user-agent'] || '').slice(0, 180));
    } catch (e) {
      return sendJson(res, 400, { error: safeErr(e) });
    }
    return sendJson(res, 200, { ok: true, devices: push.countFor(me.id) });
  }

  if (req.method === 'POST' && url.pathname === '/api/push/unsubscribe') {
    const me = auth.currentUser(req);
    if (!me) return sendJson(res, 401, { error: 'لازم تسجيل دخول' });
    const b = await readBody(req);
    const n = push.unsubscribe(b.endpoint);
    return sendJson(res, 200, { ok: true, removed: n, devices: push.countFor(me.id) });
  }

  // إشعار تجربة على أجهزة المستخدم نفسه — للتأكد إن الـpush شغال
  if (req.method === 'POST' && url.pathname === '/api/push/test') {
    const me = auth.currentUser(req);
    if (!me) return sendJson(res, 401, { error: 'لازم تسجيل دخول' });
    const r = await push.sendToUser(me.id, {
      title: 'توصيلة',
      body: 'إشعار تجربة — لو وصلك والتطبيق مقفول، الإشعارات شغالة',
      url: '/',
      tag: 'tz-test',
    });
    return sendJson(res, 200, { ok: r.sent > 0, sent: r.sent, devices: push.countFor(me.id), results: r.results || [] });
  }

  if (req.method === 'POST' && url.pathname === '/api/notifications/bell-seen') {
    const me = auth.currentUser(req);
    if (!me) return sendJson(res, 401, { error: 'لازم تسجيل دخول' });
    db.prepare(`UPDATE users SET bell_seen_at = ? WHERE id = ?`).run(nowIso(), me.id);
    return sendJson(res, 200, { ok: true });
  }

  if (req.method === 'POST' && /^\/api\/notifications\/\d+\/read$/.test(url.pathname)) {
    const me = auth.currentUser(req);
    if (!me) return sendJson(res, 401, { error: 'لازم تسجيل دخول' });
    const nid = Number(url.pathname.split('/')[3]);
    const n = db.prepare(`SELECT * FROM notifications WHERE id = ? AND user_id = ?`).get(nid, me.id);
    if (!n) return sendJson(res, 404, { error: 'الإشعار مش موجود' });
    if (!n.read_at) db.prepare(`UPDATE notifications SET read_at = ? WHERE id = ?`).run(nowIso(), nid);
    return sendJson(res, 200, { ok: true });
  }

  if (req.method === 'DELETE' && /^\/api\/notifications\/\d+$/.test(url.pathname)) {
    const me = auth.currentUser(req);
    if (!me) return sendJson(res, 401, { error: 'لازم تسجيل دخول' });
    const nid = Number(url.pathname.split('/')[3]);
    const n = db.prepare(`SELECT * FROM notifications WHERE id = ? AND user_id = ?`).get(nid, me.id);
    if (!n) return sendJson(res, 404, { error: 'الإشعار مش موجود' });
    db.prepare(`UPDATE notifications SET deleted_at = ? WHERE id = ?`).run(nowIso(), nid);
    return sendJson(res, 200, { ok: true });
  }

  if (req.method === 'GET' && url.pathname === '/api/settings') {
    const me = auth.currentUser(req);
    if (!me) return sendJson(res, 401, { error: 'لازم تسجيل دخول' });
    return sendJson(res, 200, { settings: notifications.prefsOf(me.id) });
  }

  if ((req.method === 'PATCH' || req.method === 'POST') && url.pathname === '/api/settings') {
    const me = auth.currentUser(req);
    if (!me) return sendJson(res, 401, { error: 'لازم تسجيل دخول' });
    const cur = notifications.prefsOf(me.id);
    const b2 = await readBody(req);
    const lang = ['ar', 'en'].includes(b2.lang) ? b2.lang : cur.lang;
    const bit = (k) => (b2[k] === undefined ? cur[k] : b2[k] ? 1 : 0);
    db.prepare(
      `UPDATE user_settings SET lang = ?, notify_offers = ?, notify_negotiation = ?, notify_settlements = ?, notify_news = ? WHERE user_id = ?`
    ).run(lang, bit('notify_offers'), bit('notify_negotiation'), bit('notify_settlements'), bit('notify_news'), me.id);
    return sendJson(res, 200, { settings: notifications.prefsOf(me.id) });
  }

  // طرق استلام المستحقات (قرار ٥١/٧٢): المندوب بيستلم كاش من التاجر بره التطبيق،
  // فالتاجر بيسجل الطريقة اللي بيستلم بيها مستحقاته من المنصة (فودافون كاش/إنستاباي/تحويل بنكي).
  if (req.method === 'GET' && url.pathname === '/api/me/payout') {
    const me = auth.currentUser(req);
    if (!me || me.role !== 'merchant') return sendJson(res, 403, { error: 'للتجار بس' });
    const m = auth.merchantOf(me.id);
    const w = walletOf(me.id);
    return sendJson(res, 200, {
      method: m ? m.payout_method : null,
      account: m ? m.payout_account : null,
      name: m ? m.payout_name : null,
      balance: w ? Number(w.balance) : 0,
    });
  }

  if (req.method === 'POST' && url.pathname === '/api/me/payout') {
    const me = auth.currentUser(req);
    if (!me || me.role !== 'merchant') return sendJson(res, 403, { error: 'للتجار بس' });
    const b = await readBody(req);
    const method = ['vodafone', 'instapay', 'bank'].includes(b.method) ? b.method : null;
    if (!method) return sendJson(res, 400, { error: 'اختار طريقة الاستلام' });
    const account = String(b.account || '').trim();
    if (!account) return sendJson(res, 400, { error: 'اكتب رقم المحفظة أو الحساب' });
    const m = auth.merchantOf(me.id);
    if (!m) return sendJson(res, 404, { error: 'مفيش حساب تاجر' });
    const before = { method: m.payout_method, account: m.payout_account };
    db.prepare(`UPDATE merchants SET payout_method = ?, payout_account = ?, payout_name = ? WHERE id = ?`).run(
      method,
      account,
      String(b.name || me.name || '').trim(),
      m.id
    );
    audit('merchant', 'payout_method_change', 'user', me.id, JSON.stringify(before), JSON.stringify({ method, account }), 'طرق استلام المستحقات');
    return sendJson(res, 200, { ok: true, method, account });
  }

  if (req.method === 'GET' && url.pathname === '/api/wallet') {
    // محفظة اللي داخل بس — مكنش كده وكل مندوب كان بيشوف محفظة محمد سيد
    const me = auth.currentUser(req);
    const myM = me && me.role === 'merchant' ? auth.merchantOf(me.id) : null;
    const myC = me && me.role === 'courier' ? auth.courierOf(me.id) : null;
    const mUser = myM ? myM.user_id : 1;
    const cUser = myC ? myC.user_id : 2;
    const w = walletOf(mUser) || { id: 0, balance: 0, locked: 0 };
    const c = walletOf(cUser) || { id: 0, balance: 0, locked: 0 };
    return sendJson(res, 200, {
      merchant: { ...w, txs: db.prepare(`SELECT * FROM wallet_tx WHERE wallet_id = ? ORDER BY id DESC LIMIT 20`).all(w.id) },
      courier: {
        ...c,
        txs: db.prepare(`SELECT * FROM wallet_tx WHERE wallet_id = ? ORDER BY id DESC LIMIT 20`).all(c.id),
        cash_collected: db
          .prepare(
            `SELECT COALESCE(SUM(cod_amount + COALESCE(agreed_price, suggested_price)), 0) AS v FROM orders WHERE courier_id = ? AND status = 'completed'`
          )
          .get(notifications.courierIdOf(cUser) || 0).v,
      },
    });
  }

  if (req.method === 'POST' && url.pathname === '/api/quote') {
    const b = await readBody(req);
    // نقطة ناقصة = مسار غير قابل للحساب. مفيش إحداثي بديل ومفيش مسافة تقديرية —
    // وإلا أوردر من غير نقطة يطلع بمسافة وسعر وهميين (شوف ٦٣٥٤ كم / ٤١٣١٥ ج).
    const pts = [b.pickup_lat, b.pickup_lng, b.drop_lat, b.drop_lng].map(Number);
    if (!pts.every((n) => Number.isFinite(n) && n !== 0)) {
      return sendJson(res, 422, { unroutable: true, reason: 'عنوان الاستلام أو التسليم مش متسجل على الخريطة' });
    }
    const km = roadDistanceKm({ lat: pts[0], lng: pts[1] }, { lat: pts[2], lng: pts[3] });
    return sendJson(res, 200, { distance_km: km, duration_min: durationMin(km), price: suggestedPrice(km) });
  }

  if (req.method === 'POST' && url.pathname === '/api/reset') {
    // إعادة ضبط البيانات التجريبية = مسح + زرع الطقم الكامل (مش مسح وبس)
    const info = seedDemo(db);
    return sendJson(res, 200, { ok: true, ...info });
  }

  // بند ١٧: بيانات المركبة واللوحة للمندوب بس — بيعدّلها من حسابه، ومش جزء من التوثيق
  if (req.method === 'POST' && url.pathname === '/api/courier/vehicle') {
    const me = auth.currentUser(req);
    if (!me || me.role !== 'courier') return sendJson(res, 403, { error: 'للمناديب بس' });
    const c = auth.courierOf(me.id);
    if (!c) return sendJson(res, 404, { error: 'ملف المندوب مش موجود' });
    const b = await readBody(req);
    const vehicle = b.vehicle === undefined ? c.vehicle : String(b.vehicle).trim().slice(0, 40);
    const plate = b.plate === undefined ? c.plate : String(b.plate).trim().slice(0, 20);
    db.prepare(`UPDATE couriers SET vehicle = ?, plate = ? WHERE id = ?`).run(vehicle || null, plate || null, c.id);
    return sendJson(res, 200, { ok: true, vehicle, plate });
  }

  if (req.method === 'POST' && /^\/api\/orders\/\d+\/location$/.test(url.pathname)) {
    const id = Number(url.pathname.split('/')[3]);
    const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(id);
    if (!order) return sendJson(res, 404, { error: 'الأوردر مش موجود' });
    const b = await readBody(req);
    const lat = Number(b.lat), lng = Number(b.lng);
    if (!lat || !lng) return sendJson(res, 400, { error: 'إحداثيات غير صحيحة' });
    db.prepare(`INSERT INTO order_locations (order_id, at, lat, lng) VALUES (?, ?, ?, ?)`).run(id, nowIso(), lat, lng);
    logEvent(id, 'location', 'courier', 'تحديث موقع المندوب أثناء الرحلة');
    return sendJson(res, 201, { ok: true });
  }

  if (req.method === 'GET' && url.pathname.startsWith('/api/track/')) {
    const token = url.pathname.split('/').pop();
    const order = db.prepare(`SELECT * FROM orders WHERE tracking_token = ?`).get(token);
    if (!order) return sendJson(res, 404, { error: 'الرابط مش صحيح' });
    // قرار ١٧٧/١٨٠: صلاحية الرابط ٣٠ يوم من الإنشاء
    const createdMs = new Date(order.created_at).getTime();
    if (Number.isFinite(createdMs) && Date.now() - createdMs > 30 * 24 * 60 * 60 * 1000) {
      return sendJson(res, 410, { error: 'الرابط انتهت صلاحيته' });
    }
    // قرار ٨٣: كل دخول على صفحة التتبع بيتسجل في سجل تدقيق
    logEvent(order.id, 'track_view', 'recipient', 'فتح صفحة التتبع من رابط المستلم');
    const courierRow = order.courier_id ? db.prepare(`SELECT id, name, phone, vehicle FROM couriers WHERE id = ?`).get(order.courier_id) : null;
    const courierRating = courierRow ? ratings.ratingFor('courier', courierRow.id) : { avg: null, count: 0 };
    const courier = courierRow ? { name: courierRow.name, phone: courierRow.phone, vehicle: courierRow.vehicle, rating: courierRating.avg, rating_count: courierRating.count } : null;
    const events = db.prepare(`SELECT at, type, text FROM order_events WHERE order_id = ? ORDER BY id`).all(order.id);
    const lastLoc = db.prepare(`SELECT at, lat, lng FROM order_locations WHERE order_id = ? ORDER BY id DESC LIMIT 1`).get(order.id) || null;
    return sendJson(res, 200, {
      order: {
        number: order.number, status: order.status, shipment_type: order.shipment_type,
        drop_name: order.drop_name, drop_address: order.drop_address,
        pickup_address: order.pickup_address, pickup_name: order.pickup_name,
        distance_km: order.distance_km, price: order.agreed_price || order.suggested_price,
        cod_amount: order.cod_amount, delivery_code: order.delivery_code,
        merchant: order.pickup_name, merchant_phone: order.pickup_phone,
      },
      courier,
      events,
      last_location: lastLoc,
      rating: courierRating,
      merchant_rating: order.merchant_id ? ratings.ratingFor('merchant', order.merchant_id) : { avg: null, count: 0 },
      rating_state: ratings.orderState(order, 'recipient'),
    });
  }

  if (req.method === 'POST' && /^\/api\/orders\/\d+\/return\/start$/.test(url.pathname)) {
    const id = Number(url.pathname.split('/')[3]);
    const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(id);
    if (!order) return sendJson(res, 404, { error: 'الأوردر مش موجود' });
    if (!['on_way', 'pending_support'].includes(order.status)) return sendJson(res, 409, { error: 'الأوردر مش في مرحلة تسمح بالإرجاع' });
    db.prepare(`UPDATE orders SET status = 'returning' WHERE id = ?`).run(id);
    logEvent(id, 'return_started', 'courier', 'المندوب بدأ إرجاع الطرد للتاجر — بانتظار كود الإرجاع');
    return sendJson(res, 200, { ok: true });
  }

  if (req.method === 'POST' && /^\/api\/orders\/\d+\/return\/confirm$/.test(url.pathname)) {
    const id = Number(url.pathname.split('/')[3]);
    const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(id);
    if (!order) return sendJson(res, 404, { error: 'الأوردر مش موجود' });
    if (order.status !== 'returning') return sendJson(res, 409, { error: 'الأوردر مش في مرحلة إرجاع' });
    const b = await readBody(req);
    if (String(b.code || '').trim() !== String(order.return_code)) return sendJson(res, 400, { error: 'كود الإرجاع غلط' });
    db.prepare(`UPDATE orders SET status = 'returned', closed_at = ? WHERE id = ?`).run(nowIso(), id);
    logEvent(id, 'returned', 'courier', 'الطرد رجع للتاجر بكود الإرجاع — الأوردر اتقفل «مرتجع»');
    return sendJson(res, 200, { ok: true });
  }

  // بند ١٠٠/٢٠٣: التاجر غايب عند الاستلام — المندوب يسجل وصوله، يستنى ١٠ دقايق، وبعدها يلغي من غير تعويض
  if (req.method === 'POST' && /^\/api\/orders\/\d+\/merchant-absent$/.test(url.pathname)) {
    const id = Number(url.pathname.split('/')[3]);
    const me = auth.currentUser(req);
    if (!me || me.role !== 'courier') return sendJson(res, 401, { error: 'لازم تدخل كمندوب' });
    const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(id);
    if (!order) return sendJson(res, 404, { error: 'الأوردر مش موجود' });
    const c = auth.courierOf(me.id);
    if (!c || c.id !== order.courier_id) return sendJson(res, 403, { error: 'الأوردر ده مش ليك' });
    if (order.status !== 'assigned') return sendJson(res, 409, { error: 'تسجيل غياب التاجر في مرحلة الاستلام بس' });
    const b = await readBody(req);
    const lat = Number(b.lat);
    const lng = Number(b.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return sendJson(res, 400, { error: 'لازم موقعك الحالي عشان نسجل إنك كنت عند التاجر' });
    }
    db.prepare(`INSERT INTO order_locations (order_id, at, lat, lng) VALUES (?, ?, ?, ?)`).run(id, nowIso(), lat, lng);
    if (!order.absent_at) {
      db.prepare(`UPDATE orders SET absent_at = ?, absent_lat = ?, absent_lng = ? WHERE id = ?`).run(nowIso(), lat, lng, id);
      logEvent(id, 'merchant_absent', 'courier', 'المندوب وصل نقطة الاستلام والتاجر غايب — بدأ عدّاد ١٠ دقايق');
      notifications.notify(
        notifications.merchantUserId(order),
        id,
        'trip',
        'المندوب مستنيك عند الاستلام',
        `الأوردر ${order.number}: المندوب واقف عندك. بعد ١٠ دقايق انتظار يقدر يلغي الأوردر من غير تعويض (بند ١٠٠/٢٠٣).`
      );
    }
    const started = order.absent_at || db.prepare(`SELECT absent_at FROM orders WHERE id = ?`).get(id).absent_at;
    const left = WAIT_MERCHANT_MS - (Date.now() - new Date(started).getTime());
    return sendJson(res, 200, {
      ok: true,
      absent_at: started,
      wait_minutes: 10,
      remaining_seconds: Math.max(0, Math.ceil(left / 1000)),
      can_cancel: left <= 0,
    });
  }

  if (req.method === 'POST' && /^\/api\/orders\/\d+\/merchant-absent\/cancel$/.test(url.pathname)) {
    const id = Number(url.pathname.split('/')[3]);
    const me = auth.currentUser(req);
    if (!me || me.role !== 'courier') return sendJson(res, 401, { error: 'لازم تدخل كمندوب' });
    const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(id);
    if (!order) return sendJson(res, 404, { error: 'الأوردر مش موجود' });
    const c = auth.courierOf(me.id);
    if (!c || c.id !== order.courier_id) return sendJson(res, 403, { error: 'الأوردر ده مش ليك' });
    if (order.status !== 'assigned') return sendJson(res, 409, { error: 'الأوردر مش في مرحلة الاستلام' });
    if (!order.absent_at) return sendJson(res, 409, { error: 'سجّل غياب التاجر الأول (زر «التاجر غايب») وبعدها استنى ١٠ دقايق' });
    const waited = Date.now() - new Date(order.absent_at).getTime();
    if (waited < WAIT_MERCHANT_MS) {
      return sendJson(res, 409, {
        error: `لسه فاضل ${Math.ceil((WAIT_MERCHANT_MS - waited) / 60000)} دقيقة من الـ١٠ — الإلغاء من غير تعويض بعد الانتظار بس`,
        remaining_seconds: Math.ceil((WAIT_MERCHANT_MS - waited) / 1000),
      });
    }
    const b = await readBody(req);
    // بند ٢٧٠: سبب الإلغاء إجباري في كل مسارات الإلغاء، ومنها إلغاء المندوب لغياب التاجر
    const reason = String(b.reason || '').trim();
    if (!reason) return sendJson(res, 400, { error: 'سبب الإلغاء إجباري' });
    db.prepare(`UPDATE orders SET status = 'cancelled', closed_at = ? WHERE id = ?`).run(nowIso(), id);
    db.prepare(`UPDATE offers SET status = 'withdrawn', decided_at = ? WHERE order_id = ? AND status = 'pending'`).run(nowIso(), id);
    db.prepare(`INSERT INTO cancels (order_id, user_id, role, note, at) VALUES (?, ?, 'merchant_absent', ?, ?)`).run(id, me.id, reason, nowIso());
    logEvent(
      id,
      'cancelled_merchant_absent',
      'courier',
      `المندوب ألغى بعد ${Math.round(waited / 60000)} دقيقة انتظار — التاجر غايب (موقع المندوب ${order.absent_lat}, ${order.absent_lng}) — بدون تعويض`
    );
    notifications.notify(
      notifications.merchantUserId(order),
      id,
      'trip',
      'الأوردر اتلغى — التاجر كان غايب',
      `الأوردر ${order.number} اتلغى بعد ١٠ دقايق انتظار من المندوب عند نقطة الاستلام. مفيش تعويض على أي طرف.`
    );
    notifyAdmins(id, 'trip', 'إلغاء بسبب غياب التاجر', `الأوردر ${order.number}: المندوب استنى ١٠ دقايق وألغى — التاجر كان غايب.`);
    return sendJson(res, 200, { ok: true, waited_minutes: Math.round(waited / 60000), order: getOrder(id) });
  }

  // بند ١١٦: موافقة التاجر على استلام المرتجع — بتظهر للمندوب كسطر على الكارت وشاشة الإرجاع
  if (req.method === 'POST' && /^\/api\/orders\/\d+\/return\/approve$/.test(url.pathname)) {
    const id = Number(url.pathname.split('/')[3]);
    const me = auth.currentUser(req);
    if (!me || me.role !== 'merchant') return sendJson(res, 401, { error: 'لازم تدخل كتاجر' });
    const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(id);
    if (!order) return sendJson(res, 404, { error: 'الأوردر مش موجود' });
    const m = db.prepare(`SELECT id FROM merchants WHERE user_id = ?`).get(me.id);
    if (!m || m.id !== order.merchant_id) return sendJson(res, 403, { error: 'الأوردر ده مش بتاعك' });
    if (order.status !== 'returning') return sendJson(res, 409, { error: 'الموافقة على استلام المرتجع في مرحلة الإرجاع بس' });
    if (order.return_approved_at) return sendJson(res, 200, { ok: true, already: true, order: getOrder(id) });
    db.prepare(`UPDATE orders SET return_approved_at = ?, return_approved_by = ? WHERE id = ?`).run(nowIso(), me.id, id);
    logEvent(id, 'return_approved', 'merchant', 'التاجر وافق على استلام المرتجع — كود الإرجاع متاح للمندوب');
    notifications.notify(
      notifications.courierUserId(order),
      id,
      'trip',
      'التاجر وافق على استلام المرتجع',
      `الأوردر ${order.number}: التاجر مستعد يستلم المرتجع — خد كود الإرجاع وأكّد التسليم.`
    );
    return sendJson(res, 200, { ok: true, order: getOrder(id) });
  }

  // بند ١٦٦: الدعم بيفكّ ربط الجهاز
  if (req.method === 'POST' && /^\/api\/support\/couriers\/\d+\/reset-device$/.test(url.pathname)) {
    const me = auth.currentUser(req);
    if (!me || (me.role !== 'support' && me.role !== 'manager')) return sendJson(res, 403, { error: 'الدعم بس' });
    const cid = Number(url.pathname.split('/')[4]);
    const c = db.prepare(`SELECT * FROM couriers WHERE id = ?`).get(cid);
    if (!c || !c.user_id) return sendJson(res, 404, { error: 'المندوب مش موجود' });
    const before = db.prepare(`SELECT device_id FROM users WHERE id = ?`).get(c.user_id).device_id;
    db.prepare(`UPDATE users SET device_id = NULL, device_bound_at = NULL WHERE id = ?`).run(c.user_id);
    audit(me.name || me.role, 'reset_courier_device', 'courier', cid, before || '—', '—', 'فكّ ربط جهاز المندوب (بند ١٦٦)');
    return sendJson(res, 200, { ok: true });
  }

  // بند ١٩٧: إلغاء الأدمن/الدعم بعد قبول المندوب وقبل الاستلام — بدون تعويض أو رسوم،
  // ورسوم ١٠ ج على الطرف الغلطان على كل إلغاء من الأدمن/الدعم (SUPPORT_CANCEL_FEE)
  if (req.method === 'POST' && /^\/api\/support\/orders\/\d+\/cancel$/.test(url.pathname)) {
    const me = auth.currentUser(req);
    if (!me || (me.role !== 'support' && me.role !== 'manager')) return sendJson(res, 403, { error: 'الدعم بس' });
    const oid = Number(url.pathname.split('/')[4]);
    const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(oid);
    if (!order) return sendJson(res, 404, { error: 'الأوردر مش موجود' });
    const b = await readBody(req);
    const reason = String(b.reason || '').trim();
    if (!reason) return sendJson(res, 400, { error: 'سبب الإلغاء إجباري' });
    if (order.status !== 'assigned') {
      return sendJson(res, 409, { error: 'إلغاء الدعم في المرحلة دي متاح بعد قبول المندوب وقبل الاستلام بس' });
    }
    // قرار ١٠ (معدل ١ ديسمبر): مفيش تعويض ومفيش رسوم ١٠ ج في أي إلغاء من الدعم/المدير عند الإطلاق.
    // الرسوم بتتسجل على الأوردر كصفر (خانة موجودة ومطفية)، ومفيش فلوس بتتحرك، والإلغاء مش بيتحسب
    // على المندوب في عدّاد الإيقاف. الحجز المعلّق على الأوردر بيتفك ويرجع للمندوب.
    const released = releaseGuaranteeLock(order);
    db.prepare(`UPDATE orders SET status = 'cancelled', closed_at = ? WHERE id = ?`).run(nowIso(), oid);
    db.prepare(`UPDATE offers SET status = 'withdrawn', decided_at = ? WHERE order_id = ? AND status = 'pending'`).run(nowIso(), oid);
    db.prepare(`INSERT INTO cancels (order_id, user_id, role, note, at, fee) VALUES (?, ?, 'support', ?, ?, 0)`).run(oid, me.id, reason, nowIso());
    const fee = { charged: false, amount: 0, reason: 'قرار ١٠: بدون رسوم أو تعويض' };
    logEvent(
      oid,
      'cancelled_by_support',
      'support',
      `الدعم ألغى الأوردر بعد القبول وقبل الاستلام — السبب: ${reason} — بدون تعويض وبدون رسوم (قرار ١٠)` +
        (released > 0 ? ` — اتحل حجز ${released} ج من محفظة المندوب` : '')
    );
    notifications.notify(
      notifications.merchantUserId(order),
      oid,
      'trip',
      'الدعم ألغى الأوردر',
      `الأوردر ${order.number} اتلغى من الدعم قبل الاستلام. السبب: ${reason}`
    );
    notifications.notify(
      notifications.courierUserId(order),
      oid,
      'trip',
      'الدعم ألغى الأوردر',
      `الأوردر ${order.number} اتلغى من الدعم قبل الاستلام — مفيش تعويض أو رسوم عليك لو مش غلطان. السبب: ${reason}`
    );
    return sendJson(res, 200, { ok: true, fee, order: getOrder(oid) });
  }

  if (req.method === 'GET' && url.pathname === '/api/support/tickets') {
    const rows = db
      .prepare(
        `SELECT t.*, o.number, o.drop_name, o.drop_phone, o.status AS order_status, o.problem_text, o.call_attempts,
                c.name AS courier_name, m.name AS merchant_name
           FROM tickets t JOIN orders o ON o.id = t.order_id
           LEFT JOIN couriers c ON c.id = o.courier_id
           LEFT JOIN merchants m ON m.id = o.merchant_id
          ORDER BY (t.status = 'open') DESC, t.id DESC LIMIT 100`
      )
      .all()
      .map((t) => ({ ...t, escalated: isEscalated(t) }));
    return sendJson(res, 200, { tickets: rows });
  }

  if (req.method === 'POST' && /^\/api\/support\/tickets\/\d+\/decide$/.test(url.pathname)) {
    const me = auth.currentUser(req);
    if (!me || (me.role !== 'support' && me.role !== 'manager')) return sendJson(res, 403, { error: 'الدعم بس' });
    const ticketId = Number(url.pathname.split('/')[4]);
    const t = db.prepare(`SELECT * FROM tickets WHERE id = ?`).get(ticketId);
    if (!t) return sendJson(res, 404, { error: 'التذكرة مش موجودة' });
    if (t.status !== 'open') return sendJson(res, 409, { error: 'التذكرة اتقفلت خلاص' });
    const b = await readBody(req);
    const decision = String(b.decision || '');
    const note = String(b.note || '').trim();
    if (!['retry', 'return', 'cancel'].includes(decision)) return sendJson(res, 400, { error: 'اختار قرار' });
    if (!note) return sendJson(res, 400, { error: 'سبب/ملاحظة القرار إجبارية' });
    const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(t.order_id);
    if (!order) return sendJson(res, 404, { error: 'الأوردر مش موجود' });
    const nextStatus = decision === 'retry' ? 'on_way' : decision === 'return' ? 'returning' : 'cancelled';
    db.prepare(`UPDATE orders SET status = ? WHERE id = ?`).run(nextStatus, order.id);
    // البنود ١١٨/١١٩/٢٣٧/٢٥٠: فشل التسليم مش من المندوب → نص الأجرة مستحق ليه على التاجر
    if (decision === 'return' || decision === 'cancel') {
      halfFareDue(order, 'التسليم فشل لسبب مش من المندوب');
    }
    // بند ١٩٧: كل إلغاء من الدعم عليه رسوم ١٠ ج على الطرف الغلطان
    if (decision === 'cancel') {
      chargeSupportCancelFee(order, String(b.at_fault || '') === 'courier' ? 'courier' : 'merchant', `إلغاء من الدعم — ${note}`);
    }
    db.prepare(`UPDATE tickets SET status = 'resolved', decision = ?, note = ?, decided_by = ?, decided_at = ? WHERE id = ?`).run(
      decision,
      note,
      me.id,
      nowIso(),
      ticketId
    );
    const label = decision === 'retry' ? 'إعادة محاولة التوصيل' : decision === 'return' ? 'إرجاع الطرد للتاجر' : 'إلغاء الأوردر';
    logEvent(order.id, 'ticket_decided', 'support', `الدعم حسم تذكرة «مش قادر أوصل»: ${label} — السبب: ${note}`);
    notifications.notify(
      notifications.merchantUserId(order),
      order.id,
      'trip',
      'قرار الدعم على تذكرة «مش قادر أوصل»',
      `الأوردر ${order.number}: ${label}. ملاحظة الدعم: ${note}`
    );
    notifications.notify(
      notifications.courierUserId(order),
      order.id,
      'trip',
      'قرار الدعم على التذكرة',
      `الأوردر ${order.number}: ${label}. ${note}`
    );
    return sendJson(res, 200, { ok: true, ticket: db.prepare(`SELECT * FROM tickets WHERE id = ?`).get(ticketId) });
  }

  if (req.method === 'POST' && url.pathname === '/api/support/disputes') {
    const b = await readBody(req);
    const orderId = Number(b.order_id);
    const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(orderId);
    if (!order) return sendJson(res, 404, { error: 'الأوردر مش موجود' });
    if (!String(b.reason || '').trim()) return sendJson(res, 400, { error: 'سبب النزاع إجباري' });
    // قرار ١٤٨: بيتسند تلقائي لدعم فني
    const supportUser = db.prepare(`SELECT id FROM users WHERE role = 'support' ORDER BY id LIMIT 1`).get();
    const assignee = supportUser || db.prepare(`SELECT id FROM users WHERE role = 'manager' ORDER BY id LIMIT 1`).get();
    db.prepare(
      `INSERT INTO disputes (order_id, reason, description, status, opened_at, assigned_to, assigned_role)
       VALUES (?, ?, ?, 'open', ?, ?, ?)`
    ).run(
      orderId,
      String(b.reason).trim(),
      b.description || null,
      nowIso(),
      assignee ? assignee.id : null,
      supportUser ? 'support' : 'manager'
    );
    db.prepare(`UPDATE orders SET status = 'disputed' WHERE id = ?`).run(orderId);
    logEvent(orderId, 'dispute', 'support', `الدعم فتح نزاع: ${String(b.reason).trim()}`);
    notifications.notify(notifications.merchantUserId(order), orderId, 'dispute', 'نزاع مفتوح على الأوردر', `الدعم فتح نزاع: ${String(b.reason).trim()}`);
    notifications.notify(notifications.courierUserId(order), orderId, 'dispute', 'نزاع مفتوح على الأوردر', `الدعم فتح نزاع: ${String(b.reason).trim()}`);
    return sendJson(res, 201, { ok: true });
  }

  // بصمة البناء — بنقرأها بعد كل نشر عشان نتأكد إن النسخة اللي بنختبرها هي اللي اتنشرت
  if (req.method === 'GET' && url.pathname === '/api/build') {
    return sendJson(res, 200, {
      commit: process.env.RENDER_GIT_COMMIT || 'local',
      started_at: BOOT_AT,
      boot_ms: Date.now() - BOOT_TS,
    });
  }

  if (req.method === 'GET' && /^\/api\/support\/orders\/\d+$/.test(url.pathname)) {
    const oid = Number(url.pathname.split('/').pop());
    const o = getOrder(oid);
    if (!o) return sendJson(res, 404, { error: 'الأوردر مش موجود' });
    const dispute = db.prepare(`SELECT * FROM disputes WHERE order_id = ? ORDER BY id DESC LIMIT 1`).get(oid) || null;
    return sendJson(res, 200, {
      order: o,
      messages: messagesFor(oid),
      dispute,
      locations: db.prepare(`SELECT * FROM order_locations WHERE order_id = ? ORDER BY id`).all(oid),
      admin_evidence: o.admin_evidence ? JSON.parse(o.admin_evidence) : [],
    });
  }

  if (req.method === 'POST' && /^\/api\/support\/orders\/\d+\/evidence$/.test(url.pathname)) {
    const oid = Number(url.pathname.split('/')[4]);
    const o = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(oid);
    if (!o) return sendJson(res, 404, { error: 'الأوردر مش موجود' });
    const b = await readBody(req);
    const path = saveDataUrl(b.photo, 'evidence');
    if (!path) return sendJson(res, 400, { error: 'الصورة مش مفهومة' });
    const list = o.admin_evidence ? JSON.parse(o.admin_evidence) : [];
    list.push({ path, note: String(b.note || '').trim(), at: nowIso() });
    db.prepare(`UPDATE orders SET admin_evidence = ? WHERE id = ?`).run(JSON.stringify(list), oid);
    logEvent(oid, 'evidence', 'support', 'الدعم رفع دليل على الأوردر');
    return sendJson(res, 201, { ok: true, count: list.length });
  }

  // بند ١١٨: مكان للشكوى — المندوب أو التاجر يسجّل شكوى على الأوردر، والأدمن يشوفها في نافذة ٢٤ ساعة
  if (req.method === 'POST' && /^\/api\/orders\/\d+\/complaint$/.test(url.pathname)) {
    const me = auth.currentUser(req);
    if (!me) return sendJson(res, 401, { error: 'لازم تسجيل دخول' });
    const oid = Number(url.pathname.split('/')[3]);
    const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(oid);
    if (!order) return sendJson(res, 404, { error: 'الأوردر مش موجود' });
    const b = await readBody(req);
    const body = String(b.body || '').trim();
    if (body.length < 10) return sendJson(res, 400, { error: 'اكتب الشكوى بالتفصيل — ١٠ حروف على الأقل' });
    if (body.length > 600) return sendJson(res, 400, { error: 'الحد الأقصى ٦٠٠ حرف' });
    const courier = me.role === 'courier' ? auth.courierOf(me.id) : null;
    const isCourier = !!(courier && order.courier_id && courier.id === order.courier_id);
    const isMerchant = me.role === 'merchant' && notifications.merchantUserId(order) === me.id;
    if (!isCourier && !isMerchant) return sendJson(res, 403, { error: 'الشكوى من صاحب الأوردر بس' });
    const open = db
      .prepare(`SELECT id FROM complaints WHERE order_id = ? AND user_id = ? AND status = 'open'`)
      .get(oid, me.id);
    if (open) return sendJson(res, 409, { error: 'فيه شكوى مفتوحة ليك على الأوردر ده — استنى رد الدعم' });
    const at = nowIso();
    const info = db
      .prepare(`INSERT INTO complaints (order_id, user_id, role, body, at, status) VALUES (?, ?, ?, ?, ?, 'open')`)
      .run(oid, me.id, me.role, body, at);
    logEvent(oid, 'complaint', me.role, `${me.role === 'courier' ? 'المندوب' : 'التاجر'} سجّل شكوى: ${body}`);
    notifyAdmins(oid, 'complaint', 'شكوى جديدة', `الأوردر ${order.number}: ${body.slice(0, 120)} — النافذة ٢٤ ساعة`);
    return sendJson(res, 201, { ok: true, id: info.lastInsertRowid, at });
  }

  // الدعم يقفل الشكوى بملاحظة
  if (req.method === 'POST' && /^\/api\/support\/complaints\/\d+\/handle$/.test(url.pathname)) {
    const me = auth.currentUser(req);
    if (!me || (me.role !== 'support' && me.role !== 'manager')) return sendJson(res, 403, { error: 'الدعم بس' });
    const cid = Number(url.pathname.split('/')[4]);
    const c = db.prepare(`SELECT * FROM complaints WHERE id = ?`).get(cid);
    if (!c) return sendJson(res, 404, { error: 'الشكوى مش موجودة' });
    if (c.status !== 'open') return sendJson(res, 409, { error: 'الشكوى اتقفلت خلاص' });
    const b = await readBody(req);
    const note = String(b.note || '').trim();
    if (!note) return sendJson(res, 400, { error: 'اكتب ملاحظة الرد — إجبارية' });
    db.prepare(`UPDATE complaints SET status = 'handled', handled_by = ?, handled_at = ?, note = ? WHERE id = ?`).run(
      me.id,
      nowIso(),
      note,
      cid
    );
    logEvent(c.order_id, 'complaint', 'support', `الدعم رد على الشكوى: ${note}`);
    notifications.notify(c.user_id, c.order_id, 'news', 'الدعم رد على شكوتك', note);
    return sendJson(res, 200, { ok: true });
  }

  // حذف دليل غلط أو تجريبي من توثيق الدعم — الدعم والمدير بس
  if (req.method === 'DELETE' && /^\/api\/support\/orders\/\d+\/evidence\/\d+$/.test(url.pathname)) {
    const me = auth.currentUser(req);
    if (!me || (me.role !== 'support' && me.role !== 'manager')) return sendJson(res, 403, { error: 'الدعم بس' });
    const parts = url.pathname.split('/');
    const oid = Number(parts[4]);
    const idx = Number(parts[6]);
    const o = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(oid);
    if (!o) return sendJson(res, 404, { error: 'الأوردر مش موجود' });
    const list = o.admin_evidence ? JSON.parse(o.admin_evidence) : [];
    if (!Number.isInteger(idx) || idx < 0 || idx >= list.length) return sendJson(res, 404, { error: 'الدليل مش موجود' });
    const removed = list.splice(idx, 1)[0];
    db.prepare(`UPDATE orders SET admin_evidence = ? WHERE id = ?`).run(JSON.stringify(list), oid);
    // الحذف مش رجوع فيه: السجل لازم يفضل يقول مين حذف إيه وامتى
    const who = me.name || me.phone || ('مستخدم #' + me.id);
    logEvent(
      oid,
      'evidence',
      'support',
      `الدعم حذف دليل رقم ${idx + 1} — «${removed.note || 'بدون وصف'}» — كان مرفوع ${String(removed.at || '').slice(0, 16).replace('T', ' ')} — حذفه ${who} (${me.role})`
    );
    return sendJson(res, 200, { ok: true, count: list.length });
  }

  // ---------------------------------------------------------------- A9 السجل المالي + A10 ملف المندوب
  if (req.method === 'GET' && url.pathname === '/api/support/finance') {
    const scope = String(url.searchParams.get('scope') || 'all');
    const account = url.searchParams.get('account') ? Number(url.searchParams.get('account')) : null;
    const accountType = String(url.searchParams.get('account_type') || 'courier');
    const period = String(url.searchParams.get('period') || '30');
    const from = period === 'all' ? null : new Date(Date.now() - Number(period) * 86400000).toISOString().slice(0, 10);
    const rows = financeRows({ scope, account, accountType, from });
    return sendJson(res, 200, {
      scope,
      rows: rows.orders,
      merchant_rows: rows.merchants,
      blocks: rows.blocks,
      totals: rows.totals,
      note: 'كل رقم محسوب من الأوردر نفسه — مفيش إدخال يدوي (قرار ١٢٦/١٣٠)',
    });
  }

  if (req.method === 'GET' && url.pathname === '/api/support/finance.csv') {
    const scope = String(url.searchParams.get('scope') || 'all');
    const account = url.searchParams.get('account') ? Number(url.searchParams.get('account')) : null;
    const accountType = String(url.searchParams.get('account_type') || 'courier');
    const period = String(url.searchParams.get('period') || '30');
    const from = period === 'all' ? null : new Date(Date.now() - Number(period) * 86400000).toISOString().slice(0, 10);
    const rows = financeRows({ scope, account, accountType, from });
    const head = 'الطلب,التاريخ,التاجر,المندوب,حصّل من المستلم,دفع للتاجر,الأجرة,كاش في الطريق,مضمون';
    const body = rows.orders
      .map((r) =>
        [r.number, r.date, r.merchant, r.courier, r.collected, r.paid_merchant, r.fare, r.cash_in_transit, r.guaranteed ? 'أيوه' : 'لأ'].join(',')
      )
      .join('\n');
    res.writeHead(200, {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="tawseela-finance-${scope}.csv"`,
    });
    return res.end('\ufeff' + head + '\n' + body + '\n');
  }

  if (req.method === 'GET' && /^\/api\/support\/couriers\/\d+\/finance$/.test(url.pathname)) {
    const cid = Number(url.pathname.split('/')[4]);
    const c = db.prepare(`SELECT * FROM couriers WHERE id = ?`).get(cid);
    if (!c) return sendJson(res, 404, { error: 'المندوب مش موجود' });
    return sendJson(res, 200, courierFinance(c));
  }

  if (req.method === 'GET' && /^\/api\/support\/couriers\/\d+\/finance\.csv$/.test(url.pathname)) {
    const cid = Number(url.pathname.split('/')[4]);
    const c = db.prepare(`SELECT * FROM couriers WHERE id = ?`).get(cid);
    if (!c) return sendJson(res, 404, { error: 'المندوب مش موجود' });
    const f = courierFinance(c);
    const head = 'الطلب,التاريخ,حصّل من المستلم,دفع للتاجر,الأجرة,كاش في الطريق';
    const body = f.orders
      .map((r) => [r.number, r.date, r.collected, r.paid_merchant, r.fare, r.cash_in_transit].join(','))
      .join('\n');
    res.writeHead(200, {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="tawseela-courier-${cid}.csv"`,
    });
    return res.end('\ufeff' + head + '\n' + body + '\n');
  }

  // تصدير A17 وA16 (قرار ١٢٩/١٣٨)
  if (req.method === 'GET' && url.pathname === '/api/support/reports.csv') {
    const head = 'المؤشر,القيمة';
    const dayStart = new Date();
    dayStart.setHours(0, 0, 0, 0);
    const v = (q) => db.prepare(q).get().n;
    const rows = [
      ['طلبات النهارده', v(`SELECT COUNT(*) AS n FROM orders WHERE created_at >= '${dayStart.toISOString()}'`)],
      ['إجمالي الطلبات', v(`SELECT COUNT(*) AS n FROM orders`)],
      ['مكتملة', v(`SELECT COUNT(*) AS n FROM orders WHERE status = 'completed'`)],
      ['مرتجعة', v(`SELECT COUNT(*) AS n FROM orders WHERE status = 'returned'`)],
      ['ملغية', v(`SELECT COUNT(*) AS n FROM orders WHERE status = 'cancelled'`)],
    ];
    res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="tawseela-reports.csv"' });
    return res.end('\ufeff' + head + '\n' + rows.map((r) => r.join(',')).join('\n') + '\n');
  }

  if (req.method === 'GET' && url.pathname === '/api/support/audit.csv') {
    const entries = db.prepare(`SELECT * FROM audit_log ORDER BY id DESC`).all();
    const head = 'الوقت,المنفّذ,الإجراء,الهدف,قبل,بعد,ملاحظة';
    const body = entries
      .map((e) => [e.at, e.actor, e.action, `${e.target_type || ''} ${e.target_id || ''}`.trim(), e.before_value || '', e.after_value || '', e.note || ''].join(','))
      .join('\n');
    res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="tawseela-audit.csv"' });
    return res.end('\ufeff' + head + '\n' + body + '\n');
  }

  // ---------------------------------------------------------------- A12 إعدادات المنصة
  if (req.method === 'GET' && url.pathname === '/api/support/settings') {
    const rows = db.prepare(`SELECT * FROM platform_settings ORDER BY key`).all();
    return sendJson(res, 200, { settings: rows });
  }

  if (req.method === 'PATCH' && url.pathname === '/api/support/settings') {
    // قرار ١٨٥: المفتاح يا إما فورًا يا إما بوقت يحدده الأدمن — والوقت الفعلي بيتسجل في سطر التدقيق
    const b = await readBody(req);
    const key = String(b.key || '');
    const row = db.prepare(`SELECT * FROM platform_settings WHERE key = ?`).get(key);
    if (!row) return sendJson(res, 404, { error: 'المفتاح مش موجود' });
    const mode = b.apply_mode === 'scheduled' ? 'scheduled' : 'now';
    if (mode === 'scheduled' && !b.apply_at) return sendJson(res, 400, { error: 'حدد وقت التطبيق' });
    const value = b.value === undefined ? row.value : String(b.value);
    db.prepare(`UPDATE platform_settings SET value = ?, apply_mode = ?, apply_at = ?, updated_at = ?, updated_by = ? WHERE key = ?`)
      .run(value, mode, mode === 'scheduled' ? b.apply_at : null, nowIso(), b.role || 'support', key);
    audit(b.role === 'manager' ? 'manager' : 'support', 'setting_change', 'platform_settings', null, JSON.stringify({ key, value: row.value }), JSON.stringify({ key, value, apply_mode: mode, apply_at: b.apply_at || null }), b.note || '');
    return sendJson(res, 200, { ok: true, effective_now: settingOn(key) });
  }

  // ---------------------------------------------------------------- A14 الإشعارات والبث (قرار ١٣٦)
  if (req.method === 'POST' && url.pathname === '/api/support/broadcast') {
    const actor = auth.currentUser(req);
    const isManager = !!(actor && (actor.role === 'manager' || actor.admin_role === 'manager'));
    if (!isManager) return sendJson(res, 403, { error: 'البث للمدير بس (قرار ١٣٦)' });
    const b = await readBody(req);
    const title = String(b.title || '').trim();
    const body = String(b.body || '').trim();
    if (!title || !body) return sendJson(res, 400, { error: 'العنوان والنص مطلوبين' });
    if (title.length > 60) return sendJson(res, 400, { error: 'العنوان لحد ٦٠ حرف' });
    if (body.length > 300) return sendJson(res, 400, { error: 'النص لحد ٣٠٠ حرف' });
    const audience = String(b.audience || 'merchants');
    let users = [];
    if (audience === 'merchants') users = db.prepare(`SELECT id FROM users WHERE role = 'merchant'`).all().map((r) => r.id);
    else if (audience === 'couriers') users = db.prepare(`SELECT id FROM users WHERE role = 'courier'`).all().map((r) => r.id);
    else if (audience === 'user' && b.user_id) users = [Number(b.user_id)];
    else if (audience === 'area' && b.area) users = db.prepare(`SELECT id FROM users WHERE work_area = ?`).all(String(b.area)).map((r) => r.id);
    if (!users.length) return sendJson(res, 400, { error: 'مفيش مستخدمين في الجمهور ده' });
    const when = b.send_at ? new Date(b.send_at).toISOString() : nowIso();
    const insert = db.prepare(`INSERT INTO notifications (user_id, order_id, type, title, body, at) VALUES (?, NULL, 'broadcast', ?, ?, ?)`);
    for (const u of users) insert.run(u, title, body, when);
    audit('manager', 'broadcast', 'notification', null, null, JSON.stringify({ audience, count: users.length }), `${title} — ${body}`);
    return sendJson(res, 201, { ok: true, recipients: users.length, scheduled_at: when });
  }

  // ---------------------------------------------------------------- A15 المستخدمون والأدوار (قرار ١٣٧)
  if (req.method === 'GET' && url.pathname === '/api/support/users') {
    const rows = db
      .prepare(`SELECT id, role, name, phone, status, admin_role, penalty_type, penalty_reason, penalty_until, created_at FROM users ORDER BY id`)
      .all();
    return sendJson(res, 200, { users: rows });
  }

  if (req.method === 'POST' && url.pathname === '/api/wallet/topup') {
    const me = auth.currentUser(req);
    if (!me) return sendJson(res, 401, { error: 'لازم تسجيل دخول' });
    const b = await readBody(req);
    const amount = Number(b.amount);
    if (!Number.isFinite(amount) || amount <= 0) return sendJson(res, 400, { error: 'اكتب مبلغ أكبر من صفر' });
    const w = walletOf(me.id);
    if (!w) return sendJson(res, 404, { error: 'مفيش محفظة' });
    db.prepare(`UPDATE wallets SET balance = balance + ? WHERE id = ?`).run(amount, w.id);
    db.prepare(`INSERT INTO wallet_tx (wallet_id, order_id, type, amount, direction, note, at) VALUES (?, NULL, 'topup', ?, 'in', ?, ?)`).run(
      w.id,
      amount,
      'شحن رصيد (محاكاة — مفيش بوابة دفع)',
      nowIso()
    );
    return sendJson(res, 200, { ok: true });
  }

  if (req.method === 'POST' && url.pathname === '/api/wallet/withdraw') {
    const me = auth.currentUser(req);
    if (!me) return sendJson(res, 401, { error: 'لازم تسجيل دخول' });
    const b = await readBody(req);
    const amount = Number(b.amount);
    if (!Number.isFinite(amount) || amount <= 0) return sendJson(res, 400, { error: 'اكتب مبلغ أكبر من صفر' });
    const w = walletOf(me.id);
    if (!w) return sendJson(res, 404, { error: 'مفيش محفظة' });
    if (Number(w.balance) < amount) return sendJson(res, 400, { error: 'الرصيد المتاح أقل من المبلغ' });
    const open = db.prepare(`SELECT id FROM withdrawals WHERE user_id = ? AND status = 'pending'`).get(me.id);
    if (open) return sendJson(res, 409, { error: 'عندك طلب سحب مفتوح — استنى رد الدعم' });
    db.prepare(`INSERT INTO withdrawals (user_id, amount, status, requested_at) VALUES (?, ?, 'pending', ?)`).run(me.id, amount, nowIso());
    return sendJson(res, 201, { ok: true });
  }

  if (req.method === 'GET' && url.pathname === '/api/support/withdrawals') {
    const rows = db
      .prepare(
        `SELECT wr.*, u.name, u.phone, u.role FROM withdrawals wr JOIN users u ON u.id = wr.user_id
          ORDER BY (wr.status = 'pending') DESC, wr.id DESC LIMIT 100`
      )
      .all();
    return sendJson(res, 200, { withdrawals: rows });
  }

  if (req.method === 'POST' && /^\/api\/support\/withdrawals\/\d+\/decide$/.test(url.pathname)) {
    const me = auth.currentUser(req);
    // الصرف فلوس — للمدير بس
    if (!me || (me.role !== 'manager' && me.admin_role !== 'manager')) {
      return sendJson(res, 403, { error: 'صرف طلبات السحب للمدير بس (قرار ٣٧/١٧١)' });
    }
    const wid = Number(url.pathname.split('/')[4]);
    const wr = db.prepare(`SELECT * FROM withdrawals WHERE id = ?`).get(wid);
    if (!wr) return sendJson(res, 404, { error: 'الطلب مش موجود' });
    if (wr.status !== 'pending') return sendJson(res, 409, { error: 'الطلب اتحسم خلاص' });
    const b = await readBody(req);
    const approve = !!b.approve;
    const note = String(b.note || '').trim();
    if (!note) return sendJson(res, 400, { error: 'ملاحظة القرار إجبارية' });
    const w = walletOf(wr.user_id);
    if (approve) {
      if (!w || Number(w.balance) < Number(wr.amount)) return sendJson(res, 400, { error: 'الرصيد مش كافي للصرف' });
      db.prepare(`UPDATE wallets SET balance = balance - ? WHERE id = ?`).run(wr.amount, w.id);
      db.prepare(`INSERT INTO wallet_tx (wallet_id, order_id, type, amount, direction, note, at) VALUES (?, NULL, 'withdraw', ?, 'out', ?, ?)`).run(
        w.id,
        wr.amount,
        `سحب رصيد — ${note}`,
        nowIso()
      );
    }
    db.prepare(`UPDATE withdrawals SET status = ?, decided_at = ?, decided_by = ?, note = ? WHERE id = ?`).run(
      approve ? 'approved' : 'rejected',
      nowIso(),
      me.id,
      note,
      wid
    );
    audit(me.role, approve ? 'withdraw_approved' : 'withdraw_rejected', 'user', wr.user_id, JSON.stringify({ amount: wr.amount }), null, note);
    return sendJson(res, 200, { ok: true });
  }

  if (req.method === 'POST' && /^\/api\/support\/users\/\d+\/adjust$/.test(url.pathname)) {
    const me = auth.currentUser(req);
    // قرار ٣٧/١٧١: الصلاحيات المالية للمدير بس
    if (!me || (me.role !== 'manager' && me.admin_role !== 'manager')) {
      return sendJson(res, 403, { error: 'التعديل المالي على الحسابات للمدير بس (قرار ٣٧/١٧١)' });
    }
    const uid = Number(url.pathname.split('/')[4]);
    const target = db.prepare(`SELECT * FROM users WHERE id = ?`).get(uid);
    if (!target) return sendJson(res, 404, { error: 'المستخدم مش موجود' });
    const b = await readBody(req);
    const amount = Number(b.amount);
    const reason = String(b.reason || '').trim();
    if (!Number.isFinite(amount) || amount === 0) return sendJson(res, 400, { error: 'اكتب مبلغ مش صفر' });
    if (!reason) return sendJson(res, 400, { error: 'سبب التعديل إجباري' });
    // بند ١٧٩: التعديل اليدوي إما رصيد أو خصم على أوردر بعينه
    const orderRef = String(b.order_number || '').trim();
    if (orderRef) {
      if (amount < 0) return sendJson(res, 400, { error: 'الخصم على الأوردر بمبلغ موجب' });
      const order = db.prepare(`SELECT * FROM orders WHERE number = ?`).get(orderRef);
      if (!order) return sendJson(res, 404, { error: 'مفيش أوردر بالرقم ده' });
      const ownsIt =
        target.role === 'merchant'
          ? notifications.merchantUserId(order) === target.id
          : target.role === 'courier'
          ? !!order.courier_id && order.courier_id === (db.prepare(`SELECT id FROM couriers WHERE user_id = ?`).get(target.id) || {}).id
          : false;
      if (!ownsIt) return sendJson(res, 403, { error: 'الأوردر ده مش على الحساب ده' });
      const before = Number(order.discount_amount || 0);
      const after = Math.round((before + amount) * 100) / 100;
      db.prepare(`UPDATE orders SET discount_amount = ?, discount_code = COALESCE(NULLIF(discount_code, ''), 'تعديل يدوي') WHERE id = ?`).run(
        after,
        order.id
      );
      logEvent(order.id, 'manual_discount', 'support', `خصم يدوي ${amount} ج على الأوردر — ${reason} — إجمالي الخصم ${after} ج`);
      audit(me.role, 'order_discount', 'order', order.id, JSON.stringify({ discount: before }), JSON.stringify({ discount: after }), reason);
      notifications.notify(
        notifications.merchantUserId(order),
        order.id,
        'news',
        'خصم على الأوردر',
        `الأوردر ${order.number}: اتخصم ${amount} ج — ${reason}`
      );
      return sendJson(res, 200, { ok: true, order: order.number, before, after, discount: true });
    }
    const w = walletOf(uid);
    if (!w) return sendJson(res, 404, { error: 'مفيش محفظة للحساب ده' });
    const before = Number(w.balance);
    const after = Math.round((before + amount) * 100) / 100;
    if (after < 0) return sendJson(res, 400, { error: 'الرصيد ماينفعش يبقى بالسالب' });
    db.prepare(`UPDATE wallets SET balance = ? WHERE id = ?`).run(after, w.id);
    db.prepare(
      `INSERT INTO wallet_tx (wallet_id, order_id, type, amount, direction, note, at) VALUES (?, NULL, 'manual_adjust', ?, ?, ?, ?)`
    ).run(w.id, Math.abs(amount), amount > 0 ? 'in' : 'out', `تعديل يدوي من الدعم: ${reason}`, nowIso());
    audit(me.role, 'wallet_adjust', 'user', uid, JSON.stringify({ balance: before }), JSON.stringify({ balance: after }), reason);
    return sendJson(res, 200, { ok: true, before, after });
  }

  // ---------------------------------------------------------------- عقوبة على حساب (قرار ١٢٥/١٣٧): الحظر للمدير بس
  if (req.method === 'POST' && /^\/api\/support\/users\/\d+\/penalty$/.test(url.pathname)) {
    const actor = auth.currentUser(req);
    const isManager = !!(actor && (actor.role === 'manager' || actor.admin_role === 'manager'));
    const uid = Number(url.pathname.split('/')[4]);
    const target = db.prepare(`SELECT id, role, name, penalty_type, penalty_reason, penalty_until FROM users WHERE id = ?`).get(uid);
    if (!target) return sendJson(res, 404, { error: 'الحساب مش موجود' });
    if (target.role !== 'merchant' && target.role !== 'courier') {
      return sendJson(res, 400, { error: 'العقوبات على التجار والمناديب بس' });
    }
    const b = await readBody(req);
    const action = ['warn', 'suspend', 'ban', 'clear'].includes(b.action) ? b.action : '';
    if (!action) return sendJson(res, 400, { error: 'اختار نوع العقوبة' });
    if (action === 'ban' && !isManager) return sendJson(res, 403, { error: 'الحظر للمدير بس (قرار ١٢٥)' });
    const reason = String(b.reason || '').trim();
    if (action !== 'clear' && !reason) return sendJson(res, 400, { error: 'سبب العقوبة إجباري' });
    let until = null;
    if (action === 'suspend') {
      const days = [7, 14, 30].includes(Number(b.days)) ? Number(b.days) : 7;
      until = new Date(Date.now() + days * 86400000).toISOString();
    }
    const type = action === 'clear' ? null : action;
    db.prepare(`UPDATE users SET penalty_type = ?, penalty_reason = ?, penalty_until = ? WHERE id = ?`).run(
      type,
      action === 'clear' ? null : reason,
      until,
      uid
    );
    audit(
      isManager ? 'manager' : 'support',
      action === 'clear' ? 'penalty_clear' : 'penalty_' + action,
      'user',
      uid,
      JSON.stringify({ penalty_type: target.penalty_type, penalty_reason: target.penalty_reason, penalty_until: target.penalty_until }),
      JSON.stringify({ penalty_type: type, penalty_reason: action === 'clear' ? null : reason, penalty_until: until }),
      reason || 'فك العقوبة'
    );
    notifications.notify(
      uid,
      null,
      'account',
      action === 'ban' ? 'حظر الحساب' : action === 'suspend' ? 'إيقاف الحساب' : action === 'clear' ? 'فك العقوبة' : 'إنذار',
      reason || 'اتفك الحظر عن حسابك'
    );
    return sendJson(res, 200, { ok: true, penalty_type: type, penalty_until: until });
  }

  if (req.method === 'POST' && url.pathname === '/api/support/users') {
    const b = await readBody(req);
    const actor = auth.currentUser(req);
    const isManager = !!(actor && (actor.role === 'manager' || actor.admin_role === 'manager'));
    if (!isManager) return sendJson(res, 403, { error: 'حسابات الأدمن بيعملها المدير بس (قرار ١٣٧)' });
    const name = String(b.name || '').trim();
    const phone = String(b.phone || '').trim();
    const adminRole = ['support', 'manager'].includes(b.admin_role) ? b.admin_role : 'support';
    if (!name || !phone) return sendJson(res, 400, { error: 'الاسم والموبايل مطلوبين' });
    if (db.prepare(`SELECT id FROM users WHERE phone = ?`).get(phone)) return sendJson(res, 409, { error: 'الرقم ده مستخدم' });
    const pass = String(b.password || '');
    if (pass.length < 6) return sendJson(res, 400, { error: 'كلمة السر ٦ حروف على الأقل' });
    const row = db
      .prepare(`INSERT INTO users (role, name, phone, password_hash, status, created_at, admin_role) VALUES ('support', ?, ?, ?, 'active', ?, ?)`)
      .run(name, phone, auth.hash(pass), nowIso(), adminRole);
    audit('manager', 'admin_account_created', 'user', Number(row.lastInsertRowid), null, JSON.stringify({ name, phone, admin_role: adminRole }), '');
    return sendJson(res, 201, { ok: true, id: Number(row.lastInsertRowid) });
  }

  // ---------------------------------------------------------------- A16 سجل التدقيق (قرار ٩٢)
  if (req.method === 'GET' && url.pathname === '/api/support/audit') {
    const rows = db.prepare(`SELECT * FROM audit_log ORDER BY id DESC LIMIT 200`).all();
    return sendJson(res, 200, { entries: rows });
  }

  // ---------------------------------------------------------------- A17 التقارير (قرار ٩٢/٥١/١١٠)
  if (req.method === 'GET' && url.pathname === '/api/support/reports') {
    const dayStart = new Date();
    dayStart.setHours(0, 0, 0, 0);
    const total = db.prepare(`SELECT COUNT(*) AS n FROM orders`).get().n;
    const completed = db.prepare(`SELECT COUNT(*) AS n FROM orders WHERE status = 'completed'`).get().n;
    const returned = db.prepare(`SELECT COUNT(*) AS n FROM orders WHERE status = 'returned'`).get().n;
    const cancelled = db.prepare(`SELECT COUNT(*) AS n FROM orders WHERE status = 'cancelled'`).get().n;
    const today = db.prepare(`SELECT COUNT(*) AS n FROM orders WHERE created_at >= ?`).get(dayStart.toISOString()).n;
    const durations = db
      .prepare(`SELECT created_at, delivered_at FROM orders WHERE delivered_at IS NOT NULL`)
      .all()
      .map((r) => (new Date(r.delivered_at).getTime() - new Date(r.created_at).getTime()) / 3600000);
    const avgHours = durations.length ? Math.round((durations.reduce((a, b) => a + b, 0) / durations.length) * 10) / 10 : 0;
    const gmv = db.prepare(`SELECT COALESCE(SUM(agreed_price),0) AS v FROM orders WHERE status = 'completed'`).get().v;
    const cash = db.prepare(`SELECT COALESCE(SUM(cod_amount),0) AS v FROM orders WHERE status IN ('assigned','on_way','pending_support','returning')`).get().v;
    // نسبة التأكيد بالكود مقابل التأكيد اليدوي (قرار ٥١/١١٠)
    const byCode = db
      .prepare(`SELECT COUNT(*) AS n FROM order_events WHERE type = 'delivered' AND text LIKE '%كود التسليم%'`)
      .get().n;
    const manual = db
      .prepare(`SELECT COUNT(*) AS n FROM order_events WHERE type = 'support_confirmed'`)
      .get().n;
    const couriers = db
      .prepare(
        `SELECT c.id, c.name,
                (SELECT COUNT(*) FROM orders o WHERE o.courier_id = c.id AND o.status = 'completed') AS completed,
                (SELECT COUNT(*) FROM orders o WHERE o.courier_id = c.id AND o.status = 'returned') AS returned,
                (SELECT COALESCE(SUM(o.agreed_price),0) FROM orders o WHERE o.courier_id = c.id AND o.status = 'completed') AS earnings
           FROM couriers c ORDER BY completed DESC`
      )
      .all();
    return sendJson(res, 200, {
      today_orders: today,
      total_orders: total,
      completed,
      returned,
      cancelled,
      cancel_rate: total ? Math.round((cancelled / total) * 1000) / 10 : 0,
      avg_delivery_hours: avgHours,
      gmv,
      cash_in_transit: cash,
      confirmed_by_code: byCode,
      confirmed_manual: manual,
      couriers,
    });
  }

  // ---------------------------------------------------------------- دفتر عناوين التاجر (قرار ٢٠/٢٨)
  if (url.pathname === '/api/addresses') {
    const me = auth.currentUser(req);
    if (!me || me.role !== 'merchant') return sendJson(res, 401, { error: 'لازم تدخل كتاجر' });
    const m = auth.merchantOf(me.id);
    const mid = m ? m.id : 1;
    if (req.method === 'GET') {
      return sendJson(res, 200, { addresses: db.prepare(`SELECT * FROM pickup_addresses WHERE merchant_id = ? ORDER BY is_default DESC, id`).all(mid) });
    }
    if (req.method === 'POST') {
      const b = await readBody(req);
      const label = String(b.label || '').trim();
      const text = String(b.address_text || '').trim();
      if (!label || !text) return sendJson(res, 400, { error: 'اسم العنوان والنص مطلوبين' });
      const row = db
        .prepare(`INSERT INTO pickup_addresses (merchant_id, label, address_text, is_default, lat, lng) VALUES (?, ?, ?, 0, ?, ?)`)
        .run(mid, label, text, b.lat || null, b.lng || null);
      return sendJson(res, 201, { ok: true, id: Number(row.lastInsertRowid) });
    }
    if (req.method === 'PATCH') {
      const b = await readBody(req);
      const id = Number(b.id);
      const row = db.prepare(`SELECT * FROM pickup_addresses WHERE id = ? AND merchant_id = ?`).get(id, mid);
      if (!row) return sendJson(res, 404, { error: 'العنوان مش موجود' });
      if (b.label !== undefined) db.prepare(`UPDATE pickup_addresses SET label = ? WHERE id = ?`).run(String(b.label).trim(), id);
      if (b.address_text !== undefined) db.prepare(`UPDATE pickup_addresses SET address_text = ? WHERE id = ?`).run(String(b.address_text).trim(), id);
      if (b.is_default) {
        db.prepare(`UPDATE pickup_addresses SET is_default = 0 WHERE merchant_id = ?`).run(mid);
        db.prepare(`UPDATE pickup_addresses SET is_default = 1 WHERE id = ?`).run(id);
      }
      return sendJson(res, 200, { ok: true });
    }
    if (req.method === 'DELETE') {
      const id = Number(url.searchParams.get('id'));
      const row = db.prepare(`SELECT * FROM pickup_addresses WHERE id = ? AND merchant_id = ?`).get(id, mid);
      if (!row) return sendJson(res, 404, { error: 'العنوان مش موجود' });
      const count = db.prepare(`SELECT COUNT(*) AS n FROM pickup_addresses WHERE merchant_id = ?`).get(mid).n;
      if (count <= 1) return sendJson(res, 400, { error: 'لازم يفضل عنوان واحد على الأقل' });
      db.prepare(`DELETE FROM pickup_addresses WHERE id = ?`).run(id);
      if (row.is_default) {
        const first = db.prepare(`SELECT id FROM pickup_addresses WHERE merchant_id = ? ORDER BY id LIMIT 1`).get(mid);
        if (first) db.prepare(`UPDATE pickup_addresses SET is_default = 1 WHERE id = ?`).run(first.id);
      }
      return sendJson(res, 200, { ok: true });
    }
  }

  if (url.pathname === '/api/customers') {
    const me = auth.currentUser(req);
    if (!me || me.role !== 'merchant') return sendJson(res, 401, { error: 'لازم تدخل كتاجر' });
    const m = auth.merchantOf(me.id);
    const mid = m ? m.id : 1;
    if (req.method === 'POST') {
      const b = await readBody(req);
      const name = String(b.name || '').trim();
      const phone = String(b.phone || '').replace(/\D/g, '');
      const address = String(b.address_text || '').trim();
      if (!name) return sendJson(res, 400, { error: 'اسم العميل مطلوب' });
      if (!/^01\d{9}$/.test(phone)) return sendJson(res, 400, { error: 'رقم الموبايل لازم يبقى ١١ رقم ويبدأ بـ 01' });
      // العنوان اختياري في سجل العملاء (مستحسن بس) — الأوردر هو اللي محتاج عنوان تسليم
      const dup = db.prepare(`SELECT id FROM customers WHERE merchant_id = ? AND phone = ?`).get(mid, phone);
      if (dup) return sendJson(res, 409, { error: 'الرقم ده متسجل لعميل تاني' });
      const row = db
        .prepare(`INSERT INTO customers (merchant_id, name, phone, address_text, building, landmark, note, lat, lng) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(mid, name, phone, address, b.building || null, b.landmark || null, b.note || null, b.lat || null, b.lng || null);
      return sendJson(res, 201, { ok: true, id: Number(row.lastInsertRowid) });
    }
  }

  const custMatch = url.pathname.match(/^\/api\/customers\/(\d+)$/);
  if (custMatch && req.method === 'GET') {
    const me = auth.currentUser(req);
    if (!me || me.role !== 'merchant') return sendJson(res, 401, { error: 'لازم تدخل كتاجر' });
    const m = auth.merchantOf(me.id);
    const mid = m ? m.id : 1;
    const c = db.prepare(`SELECT * FROM customers WHERE id = ? AND merchant_id = ?`).get(Number(custMatch[1]), mid);
    if (!c) return sendJson(res, 404, { error: 'العميل مش موجود' });
    const orders = db
      .prepare(`SELECT id FROM orders WHERE merchant_id = ? AND drop_phone = ? ORDER BY id DESC`)
      .all(mid, c.phone)
      .map((o) => getOrder(o.id));
    // بند ١٢٧: العناوين من جدول العميل نفسه، مش مستنتجة من الأوردرات — العنوان اللي يتضاف
    // بإيده لازم يظهر حتى لو العميل لسه معملش أوردر تاني.
    let addresses = db
      .prepare(`SELECT id, label, address_text, building, landmark, note, lat, lng, is_default, last_used_at
                  FROM customer_addresses WHERE customer_id = ?
                 ORDER BY is_default DESC, COALESCE(last_used_at, '') DESC, id DESC`)
      .all(c.id);
    if (!addresses.length) {
      const seen = [];
      orders.forEach((o) => { if (o.drop_address && seen.indexOf(o.drop_address) < 0) seen.push(o.drop_address); });
      if (!seen.length && c.address_text) seen.push(c.address_text);
      const ins = db.prepare(`INSERT INTO customer_addresses (customer_id, label, address_text, is_default) VALUES (?, ?, ?, ?)`);
      seen.forEach((a, i) => ins.run(c.id, i === 0 ? 'آخر عنوان' : 'عنوان', a, i === 0 ? 1 : 0));
      addresses = db
        .prepare(`SELECT id, label, address_text, building, landmark, note, lat, lng, is_default, last_used_at
                    FROM customer_addresses WHERE customer_id = ? ORDER BY is_default DESC, id DESC`)
        .all(c.id);
    }
    return sendJson(res, 200, { customer: c, orders, addresses });
  }

  const custAddrMatch = url.pathname.match(/^\/api\/customers\/(\d+)\/addresses$/);
  if (custAddrMatch && req.method === 'POST') {
    const me = auth.currentUser(req);
    if (!me || me.role !== 'merchant') return sendJson(res, 401, { error: 'لازم تدخل كتاجر' });
    const m = auth.merchantOf(me.id);
    const mid = m ? m.id : 1;
    const cid = Number(custAddrMatch[1]);
    const c = db.prepare(`SELECT * FROM customers WHERE id = ? AND merchant_id = ?`).get(cid, mid);
    if (!c) return sendJson(res, 404, { error: 'العميل مش موجود' });
    const b = await readBody(req);
    const text = String(b.address_text || '').trim();
    const label = String(b.label || '').trim() || 'عنوان';
    if (!text) return sendJson(res, 400, { error: 'العنوان مطلوب' });
    const count = db.prepare(`SELECT COUNT(*) AS n FROM customer_addresses WHERE customer_id = ?`).get(cid).n;
    const makeDefault = b.is_default === true || count === 0;
    if (makeDefault) db.prepare(`UPDATE customer_addresses SET is_default = 0 WHERE customer_id = ?`).run(cid);
    const row = db
      .prepare(`INSERT INTO customer_addresses (customer_id, label, address_text, building, landmark, note, lat, lng, is_default, last_used_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(cid, label, text, b.building || null, b.landmark || null, b.note || null,
           b.lat != null ? Number(b.lat) : null, b.lng != null ? Number(b.lng) : null,
           makeDefault ? 1 : 0, makeDefault ? new Date().toISOString() : null);
    return sendJson(res, 201, { ok: true, id: Number(row.lastInsertRowid), is_default: makeDefault });
  }

  if (req.method === 'GET' && url.pathname === '/api/support/disputes') {
    const rows = db
      .prepare(`SELECT d.*, o.number FROM disputes d JOIN orders o ON o.id = d.order_id ORDER BY d.status = 'open' DESC, d.id DESC`)
      .all();
    return sendJson(res, 200, { disputes: rows });
  }

  if (req.method === 'POST' && /^\/api\/support\/disputes\/\d+\/assign$/.test(url.pathname)) {
    const me = auth.currentUser(req);
    if (!me || (me.role !== 'support' && me.role !== 'manager')) return sendJson(res, 403, { error: 'الدعم بس' });
    const did = Number(url.pathname.split('/')[4]);
    const d = db.prepare(`SELECT * FROM disputes WHERE id = ?`).get(did);
    if (!d) return sendJson(res, 404, { error: 'النزاع مش موجود' });
    const b = await readBody(req);
    const to = b.to === 'manager' ? 'manager' : 'support';
    if (to === 'manager' && me.role !== 'manager' && me.role !== 'support') return sendJson(res, 403, { error: 'مش مسموح' });
    const target =
      to === 'manager'
        ? db.prepare(`SELECT id FROM users WHERE role = 'manager' ORDER BY id LIMIT 1`).get()
        : db.prepare(`SELECT id FROM users WHERE role = 'support' ORDER BY id LIMIT 1`).get();
    db.prepare(`UPDATE disputes SET assigned_to = ?, assigned_role = ? WHERE id = ?`).run(target ? target.id : null, to, did);
    logEvent(d.order_id, 'dispute_assigned', 'support', `النزاع اتسند لـ${to === 'manager' ? 'المدير العام' : 'الدعم الفني'}`);
    return sendJson(res, 200, { ok: true });
  }

  if (req.method === 'POST' && /^\/api\/support\/disputes\/\d+$/.test(url.pathname)) {
    const id = Number(url.pathname.split('/').pop());
    const b = await readBody(req);
    const d = db.prepare(`SELECT * FROM disputes WHERE id = ?`).get(id);
    if (!d) return sendJson(res, 404, { error: 'النزاع مش موجود' });
    const decision = String(b.decision || '').trim();
    if (!decision) return sendJson(res, 400, { error: 'القرار إجباري' });
    const loser = ['merchant', 'courier', 'none'].includes(b.loser) ? b.loser : 'none';
    const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(d.order_id);

    // قرار ١٢٣: القرار بيحدد مصير الأوردر (إرجاع / محاولة تانية / إغلاق كمكتمل / إلغاء)
    const next = ['return', 'retry', 'complete', 'cancel'].includes(b.next) ? b.next : null;
    if (next) {
      const map = { return: 'returning', retry: 'on_way', complete: 'completed', cancel: 'cancelled' };
      const st = map[next];
      if (st === 'completed') {
        db.prepare(`UPDATE orders SET status = ?, closed_at = ? WHERE id = ?`).run(st, nowIso(), d.order_id);
      } else {
        db.prepare(`UPDATE orders SET status = ? WHERE id = ?`).run(st, d.order_id);
      }
      const label = { return: 'الطرد يرجع للتاجر', retry: 'محاولة توصيل تانية', complete: 'إغلاق كمكتمل', cancel: 'إلغاء الأوردر' }[next];
      logEvent(d.order_id, 'dispute_next', 'support', `قرار النزاع: ${label}`);
      if ((next === 'return' || next === 'cancel') && loser !== 'courier') {
        halfFareDue(order, 'قرار النزاع: ' + decision);
      }
      // بند ١٩٧: رسوم ١٠ ج على الطرف الغلطان في كل إلغاء من الدعم/الأدمن
      if (next === 'cancel' && (loser === 'merchant' || loser === 'courier')) {
        chargeSupportCancelFee(order, loser, 'قرار النزاع: ' + decision);
      }
    }
    db.prepare(`UPDATE disputes SET status = 'resolved', decision = ?, loser = ?, resolved_at = ? WHERE id = ?`).run(
      decision,
      loser === 'none' ? null : loser,
      nowIso(),
      id
    );
    logEvent(d.order_id, 'dispute_resolved', 'support', `قرار النزاع: ${decision}${loser !== 'none' ? ` — الطرف الخسران: ${loser === 'merchant' ? 'التاجر' : 'المندوب'}` : ''}`);
    notifications.notify(notifications.merchantUserId(order), d.order_id, 'dispute', 'قرار النزاع', `القرار: ${decision}`);
    notifications.notify(notifications.courierUserId(order), d.order_id, 'dispute', 'قرار النزاع', `القرار: ${decision}`);

    // قرار ٣٨/١٢٥: إجراء على الطرف الغلطان — من غير أي خصم مالي
    let penalty = null;
    const action = String(b.action || 'none');
    if (loser !== 'none' && action !== 'none') {
      const targetUser =
        loser === 'merchant' ? notifications.merchantUserId(order) : notifications.courierUserId(order);
      const reason = String(b.penalty_reason || decision).trim();
      if (!reason) return sendJson(res, 400, { error: 'سبب العقوبة إجباري' });
      let until = null;
      if (action === 'suspend') {
        const days = [7, 14, 30].includes(Number(b.suspend_days)) ? Number(b.suspend_days) : 7;
        until = new Date(Date.now() + days * 86400000).toISOString();
      }
      const actor = auth.currentUser(req);
      const isManager = !!(actor && (actor.role === 'manager' || actor.admin_role === 'manager'));
      if (action === 'ban' && !isManager) {
        return sendJson(res, 403, { error: 'الحظر للمدير بس (قرار ١٢٥)' });
      }
      if (targetUser) {
        const beforeRow = db.prepare(`SELECT penalty_type, penalty_reason, penalty_until FROM users WHERE id = ?`).get(targetUser);
        db.prepare(`UPDATE users SET penalty_type = ?, penalty_reason = ?, penalty_until = ? WHERE id = ?`).run(
          action,
          reason,
          until,
          targetUser
        );
        audit(
          isManager ? 'manager' : 'support',
          'penalty_' + action,
          'user',
          targetUser,
          JSON.stringify(beforeRow || {}),
          JSON.stringify({ penalty_type: action, penalty_reason: reason, penalty_until: until }),
          `نزاع #${id} — ${decision}`
        );
        notifications.notify(targetUser, d.order_id, 'dispute', action === 'ban' ? 'حظر الحساب' : action === 'suspend' ? 'إيقاف الحساب' : 'إنذار', reason);
        penalty = { user_id: targetUser, action, until, reason };
      }
    }

    // قاعدة قرار ١٢٠: نزاعان خسرانين في شهر = مراجعة حساب
    let loserCount = 0;
    if (loser === 'courier' && order && order.courier_id) {
      const since = new Date(Date.now() - 30 * 86400000).toISOString();
      loserCount = db
        .prepare(
          `SELECT COUNT(*) AS n FROM disputes dd JOIN orders oo ON oo.id = dd.order_id
            WHERE dd.loser = 'courier' AND oo.courier_id = ? AND dd.resolved_at >= ?`
        )
        .get(order.courier_id, since).n;
    }
    return sendJson(res, 200, { ok: true, loser, penalty, loser_count_30d: loserCount, needs_account_review: loserCount >= 2 });
  }

  if (req.method === 'GET' && url.pathname === '/api/support/disputes') {
    const rows = db
      .prepare(`SELECT d.*, o.number FROM disputes d JOIN orders o ON o.id = d.order_id ORDER BY d.status = 'open' DESC, d.id DESC`)
      .all();
    return sendJson(res, 200, { disputes: rows });
  }

  if (req.method === 'POST' && /^\/api\/support\/disputes\/\d+$/.test(url.pathname)) {
    const id = Number(url.pathname.split('/').pop());
    const b = await readBody(req);
    const d = db.prepare(`SELECT * FROM disputes WHERE id = ?`).get(id);
    if (!d) return sendJson(res, 404, { error: 'النزاع مش موجود' });
    if (!String(b.decision || '').trim()) return sendJson(res, 400, { error: 'القرار إجباري' });
    db.prepare(`UPDATE disputes SET status = 'resolved', decision = ?, resolved_at = ? WHERE id = ?`).run(String(b.decision).trim(), nowIso(), id);
    logEvent(d.order_id, 'dispute_resolved', 'support', `قرار النزاع: ${String(b.decision).trim()}`);
    const doo = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(d.order_id);
    if (doo) {
      notifications.notify(notifications.merchantUserId(doo), d.order_id, 'dispute', 'قرار النزاع', `القرار: ${String(b.decision).trim()}`);
      notifications.notify(notifications.courierUserId(doo), d.order_id, 'dispute', 'قرار النزاع', `القرار: ${String(b.decision).trim()}`);
    }
    return sendJson(res, 200, { ok: true });
  }

  if (req.method === 'POST' && /^\/api\/orders\/\d+\/raise-price$/.test(url.pathname)) {
    const me = auth.currentUser(req);
    if (!me) return sendJson(res, 401, { error: 'لازم تسجيل دخول' });
    const id = Number(url.pathname.split('/')[3]);
    const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(id);
    if (!order) return sendJson(res, 404, { error: 'الأوردر مش موجود' });
    if (order.status !== 'published') return sendJson(res, 409, { error: 'الأوردر مش منشور' });
    const b = await readBody(req);
    const pct = Number(b.percent) === 20 ? 20 : 15;
    const next = Math.round((Number(order.suggested_price) * (1 + pct / 100)) / 5) * 5;
    db.prepare(`UPDATE orders SET suggested_price = ? WHERE id = ?`).run(next, id);
    logEvent(id, 'price_raised', 'merchant', `التاجر رفع السعر المقترح ${pct}% من ${order.suggested_price} ج لـ ${next} ج عشان يجذب عروض`);
    for (const cu of db.prepare(`SELECT id FROM users WHERE role = 'courier' AND status = 'active'`).all()) {
      notifications.notify(cu.id, id, 'news', 'سعر أعلى على أوردر', `الأوردر ${order.number} بقى ${next} ج — العرض متاح.`);
    }
    return sendJson(res, 200, { order: getOrder(id) });
  }

  if (req.method === 'GET' && /^\/api\/orders\/\d+\/messages$/.test(url.pathname)) {
    const me = auth.currentUser(req);
    if (!me) return sendJson(res, 401, { error: 'لازم تسجيل دخول' });
    const id = Number(url.pathname.split('/')[3]);
    const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(id);
    if (!order) return sendJson(res, 404, { error: 'الأوردر مش موجود' });
    const locked = order.status === 'published' || order.status === 'offers';
    return sendJson(res, 200, { messages: messagesFor(id), locked });
  }

  if (req.method === 'POST' && /^\/api\/orders\/\d+\/messages$/.test(url.pathname)) {
    const me = auth.currentUser(req);
    if (!me) return sendJson(res, 401, { error: 'لازم تسجيل دخول' });
    const id = Number(url.pathname.split('/')[3]);
    const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(id);
    if (!order) return sendJson(res, 404, { error: 'الأوردر مش موجود' });
    const b = await readBody(req);
    const kind = b.kind === 'voice' ? 'voice' : 'text';
    let body = String(b.body || '').trim();
    if (!body) return sendJson(res, 400, { error: 'الرسالة فاضية' });
    if (kind === 'voice' && body.length > 4 * 1024 * 1024) {
      return sendJson(res, 413, { error: 'الرسالة الصوتية كبيرة — الحد ٦٠ ثانية' });
    }
    const beforeAccept = order.status === 'published' || order.status === 'offers';
    let masked = false;
    if (beforeAccept && kind === 'text') {
      const m = maskPhones(body);
      body = m.text;
      masked = m.masked;
    }
    db.prepare(`INSERT INTO order_messages (order_id, sender, kind, body, masked, at) VALUES (?, ?, ?, ?, ?, ?)`)
      .run(id, me.role, kind, body, masked ? 1 : 0, nowIso());
    if (masked) logEvent(id, 'message_masked', me.role, 'رسالة اتحجب فيها رقم موبايل قبل القبول (قرار ٢٧)');
    return sendJson(res, 201, { ok: true, messages: messagesFor(id), masked });
  }

  if (req.method === 'GET' && url.pathname === '/api/my-offers') {
    const me = auth.currentUser(req);
    if (!me) return sendJson(res, 401, { error: 'لازم تسجيل دخول' });
    const c = auth.courierOf(me.id);
    if (!c) return sendJson(res, 200, { offers: [] });
    const list = db
      .prepare(
        `SELECT f.*, o.number AS order_number, o.status AS order_status, o.pickup_name, o.drop_address,
                o.suggested_price, o.agreed_price
           FROM offers f JOIN orders o ON o.id = f.order_id
          WHERE f.courier_id = ? AND f.side = 'courier'
          ORDER BY f.id DESC`
      )
      .all(c.id);
    return sendJson(res, 200, { offers: list });
  }

  if (req.method === 'POST' && url.pathname === '/api/geocode') {
    const b = await readBody(req);
    const raw = String(b.url || '').trim();
    if (!raw) return sendJson(res, 400, { error: 'الصق رابط الموقع الأول' });
    let url;
    try {
      url = new URL(raw);
    } catch (e) {
      return sendJson(res, 400, { error: 'الرابط مش صحيح — انسخ رابط المشاركة من خرائط جوجل' });
    }
    const text = decodeURIComponent(raw);
    let lat = null;
    let lng = null;
    const at = text.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
    const q = text.match(/[?&](?:q|query|ll|daddr)=(-?\d+\.\d+),(-?\d+\.\d+)/);
    const bang = text.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
    const pick = at || q || bang;
    if (pick) {
      lat = Number(pick[1]);
      lng = Number(pick[2]);
    }
    let name = '';
    const qn = text.match(/[?&](?:q|query)=([^&]+)/);
    if (qn && !/^-?\d/.test(qn[1])) name = decodeURIComponent(qn[1].replace(/\+/g, ' '));
    if (!name) {
      const place = text.match(/\/place\/([^/@?]+)/);
      if (place) name = decodeURIComponent(place[1].replace(/\+/g, ' '));
    }
    if (!lat && !name) {
      return sendJson(res, 400, { error: 'مش قادرين نطلع عنوان من الرابط ده — جرّب رابط مشاركة كامل من خرائط جوجل' });
    }
    return sendJson(res, 200, {
      address_text: name || `موقع محدد (${lat}, ${lng})`,
      lat,
      lng,
      source: url.hostname,
    });
  }

  if (req.method === 'GET' && url.pathname === '/api/bootstrap') {
    // قرار ٢٩ نوفمبر / بند ١٠٧: قايمة «متاحة» بالأقرب لما موقع المندوب يكون معروف
    const qLat = Number(url.searchParams.get('lat'));
    const qLng = Number(url.searchParams.get('lng'));
    const pos = Number.isFinite(qLat) && Number.isFinite(qLng) && (qLat !== 0 || qLng !== 0) ? { lat: qLat, lng: qLng } : null;
    return sendJson(res, 200, bootstrap(auth.currentUser(req), pos));
  }

  if (req.method === 'POST' && url.pathname === '/api/orders') {
    // قرار ٢٥ ديسمبر: التاجر الموقوف/المحظور ما ينشرش أوردرات جديدة.
    // الأوردرات المنشورة قبل الإيقاف تفضل ظاهرة للمناديب (بند ٣١٠) — الإيقاف بيمنع النشاط الجديد بس
    const penUserOrder = auth.currentUser(req);
    const penOrder = penUserOrder ? penaltyOf(penUserOrder.id) : null;
    if (penOrder && penOrder.penalty_type === 'ban') {
      return sendJson(res, 403, { error: 'حسابك محظور — كلّم الدعم' });
    }
    if (penOrder && penOrder.penalty_type === 'suspend') {
      const untilTxt = penOrder.penalty_until
        ? new Date(penOrder.penalty_until).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' })
        : '';
      return sendJson(res, 403, { error: `حسابك موقوف لحد ${untilTxt} — ماتقدرش تنشر أوردر جديد، وأوردراتك المنشورة لسه شغالة` });
    }
    const b = await readBody(req);
    const required = ['shipment_type', 'pickup_address', 'drop_name', 'drop_phone', 'drop_address', 'payment_status'];
    for (const f of required) {
      if (!b[f] || String(b[f]).trim() === '') {
        return sendJson(res, 400, { error: `الحقل مطلوب: ${f}` });
      }
    }

    const pickupLat = Number(b.pickup_lat);
    const pickupLng = Number(b.pickup_lng);
    const dropLat = Number(b.drop_lat);
    const dropLng = Number(b.drop_lng);
    // الأوردر مش موجود من غير نقطتين حقيقيتين — العنوان نص لوحده مش كفاية
    if (![pickupLat, pickupLng, dropLat, dropLng].every((n) => Number.isFinite(n) && n !== 0)) {
      return sendJson(res, 400, { error: 'عنوان الاستلام أو التسليم مش متسجل على الخريطة — ثبّت الموقع الأول قبل النشر' });
    }
    // بند ٢٥١: ضلع التاجر←العميل بيتحسب مرة واحدة وقت الإنشاء (Google Routes لو المفتاح متظبط، وإلا التقديري)
    const leg2 =
      (await geo.merchantToCustomer({ lat: pickupLat, lng: pickupLng }, { lat: dropLat, lng: dropLng })) || null;
    const km = leg2 ? leg2.km : roadDistanceKm({ lat: pickupLat, lng: pickupLng }, { lat: dropLat, lng: dropLng });
    const price = b.price_override ? Number(b.price_override) : suggestedPrice(km);
    const number = nextOrderNumber();

    // كود الخصم (A13): بيتحقق منه هنا تاني، والخصم بيتطبق على الأجرة مرة واحدة وقت النشر
    let discount = null;
    if (b.discount_code && String(b.discount_code).trim()) {
      discount = checkDiscount(b.discount_code, price);
      if (!discount.ok) return sendJson(res, 400, { error: discount.error });
    }
    const finalPrice = discount ? discount.final_fare : price;

    const meOrder = auth.currentUser(req);
    const myM = (meOrder && meOrder.role === 'merchant' && auth.merchantOf(meOrder.id)) || null;
    // البند ٢٢: أي أوردر بقيمة معلنة أكبر من ١٠٠٠ ج بيستنى تأكيد الأدمن قبل ما المندوبين يشوفوه
    const declaredValue = b.declared_value ? Number(b.declared_value) : null;
    const needsReview = declaredValue !== null && declaredValue > 1000;
    const cols = {
      number,
      merchant_id: myM ? myM.id : 1,
      status: needsReview ? 'pending_review' : 'published',
      shipment_type: b.shipment_type,
      custom_type: b.custom_type || null,
      size: b.size || null,
      weight_kg: b.weight_kg ? Number(b.weight_kg) : null,
      photo_count: Array.isArray(b.photos) ? b.photos.length : 0,
      declared_value: declaredValue,
      payment_status: b.payment_status,
      // بند ٦٩: مدفوع بالكامل = صفر تحصيل، عربون = الباقي، عند الاستلام = كامل الثمن.
      // الحارس هنا على السيرفر كمان، مش على الشاشة بس
      cod_amount: String(b.payment_status).trim() === 'paid' ? 0 : (b.cod_amount ? Math.max(0, Number(b.cod_amount)) : 0),
      handling_tags: Array.isArray(b.handling_tags) ? b.handling_tags.join(',') : '',
      handling_note: b.handling_note || null,
      notes: b.notes || null,
      pickup_name: b.pickup_name || 'إلكترونيات القاهرة',
      pickup_phone: b.pickup_phone || '01001234567',
      pickup_address: b.pickup_address,
      pickup_lat: pickupLat,
      pickup_lng: pickupLng,
      pickup_address_id: b.pickup_address_id ? Number(b.pickup_address_id) : null,
      drop_name: b.drop_name,
      drop_phone: b.drop_phone,
      drop_address: b.drop_address,
      drop_building: b.drop_building || null,
      drop_landmark: b.drop_landmark || null,
      drop_note: b.drop_note || null,
      drop_lat: dropLat,
      drop_lng: dropLng,
      distance_km: km,
      duration_min: leg2 ? leg2.min : durationMin(km),
      geo_leg2_km: leg2 ? leg2.km : null,
      geo_leg2_min: leg2 ? leg2.min : null,
      geo_engine: leg2 ? leg2.engine : null,
      suggested_price: finalPrice,
      fare_before_discount: discount ? price : null,
      discount_code: discount ? discount.code : null,
      discount_amount: discount ? discount.discount : 0,
      pickup_code: newCode(),
      delivery_code: newCode(),
      created_at: nowIso(),
      tracking_token: require('node:crypto').randomBytes(8).toString('hex'),
      return_code: newCode(),
    };
    const names = Object.keys(cols);
    const info = db
      .prepare(
        `INSERT INTO orders (${names.join(', ')}) VALUES (${names.map(() => '?').join(', ')})`
      )
      .run(...names.map((n) => cols[n]));

    const id = Number(info.lastInsertRowid);
    // بند ٢٠٧: آخر عنوان استُخدم للعميل يبقى هو الافتراضي بعد كده — بيتسجل في قائمة عناوينه
    // حتى لو العنوان جه من الأوردر نفسه.
    try {
      const cust = db.prepare(`SELECT id FROM customers WHERE merchant_id = ? AND phone = ?`).get(cols.merchant_id, cols.drop_phone);
      if (cust && cols.drop_address) {
        const existing = db.prepare(`SELECT id FROM customer_addresses WHERE customer_id = ? AND address_text = ?`).get(cust.id, cols.drop_address);
        db.prepare(`UPDATE customer_addresses SET is_default = 0 WHERE customer_id = ?`).run(cust.id);
        if (existing) {
          db.prepare(`UPDATE customer_addresses SET is_default = 1, last_used_at = ? WHERE id = ?`).run(nowIso(), existing.id);
        } else {
          db.prepare(`INSERT INTO customer_addresses (customer_id, label, address_text, building, landmark, note, lat, lng, is_default, last_used_at)
                      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`)
            .run(cust.id, 'آخر عنوان', cols.drop_address, cols.drop_building, cols.drop_landmark, cols.drop_note, dropLat, dropLng, nowIso());
        }
      }
    } catch (e) { /* لو الجدول لسه بيتعمل */ }
    if (discount) {
      // الاستخدام بيزيد مرة واحدة بس، وبنفس اللحظة اللي الأوردر بيتنشر فيها
      db.prepare(`UPDATE discount_codes SET used = used + 1, updated_at = ? WHERE code = ?`).run(nowIso(), discount.code);
      logEvent(id, 'discount', 'merchant', `كود خصم ${discount.code} — خصم ${discount.discount} ج (الأجرة ${finalPrice} ج بدل ${price} ج)`);
    }
    if (needsReview) {
      logEvent(id, 'review_pending', 'merchant', `الأوردر ${number} مستني مراجعة الأدمن — القيمة المعلنة ${declaredValue} ج أكبر من ١٠٠٠ ج`);
      audit('merchant', 'review_submitted', 'order', id, null, JSON.stringify({ declared_value: declaredValue }), `أوردر ${number} دخل قائمة المراجعة`);
      for (const ad of db.prepare(`SELECT id FROM users WHERE role IN ('support','manager') AND status = 'active'`).all()) {
        notifications.notify(ad.id, id, 'news', 'أوردر محتاج مراجعة', `أوردر ${number} بقيمة معلنة ${declaredValue} ج — راجعه من تاب «مراجعة الأوردرات».`);
      }
    } else {
      logEvent(id, 'created', 'merchant', `التاجر نشر الأوردر ${number} بسعر مقترح ${finalPrice} ج`);
      for (const cu of db.prepare(`SELECT id FROM users WHERE role = 'courier' AND status = 'active'`).all()) {
        notifications.notify(cu.id, id, 'news', 'أوردر جديد متاح', `أوردر ${number} على المسار — افتح تاب «متاحة».`);
      }
    }
    return sendJson(res, 201, { order: getOrder(id) });
  }

  if (req.method === 'POST' && parts[1] === 'orders' && parts[3]) {
    const id = Number(parts[2]);
    const action = parts[3];
    const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(id);
    if (!order) return sendJson(res, 404, { error: 'الأوردر مش موجود' });
    const b = await readBody(req);

    // البند ٢٢: التاجر يعدّل أوردر اترفض و يبعته للمراجعة تاني (بيدخل المراجعة مرة تانية حتى لو نزّل القيمة)
    if (action === 'resubmit') {
      const meR = auth.currentUser(req);
      const myMR = (meR && meR.role === 'merchant' && auth.merchantOf(meR.id)) || null;
      if (!myMR || myMR.id !== order.merchant_id) return sendJson(res, 403, { error: 'الأوردر ده مش بتاعك' });
      if (order.status !== 'review_rejected') return sendJson(res, 409, { error: 'الأوردر مش محتاج تعديل دلوقتي' });
      const newDeclared = b.declared_value !== undefined && b.declared_value !== null && String(b.declared_value).trim() !== '' ? Number(b.declared_value) : order.declared_value;
      if (!Number.isFinite(newDeclared) || newDeclared < 0) return sendJson(res, 400, { error: 'القيمة المعلنة غير صحيحة' });
      db.prepare(`UPDATE orders SET status = 'pending_review', review_reason = NULL, declared_value = ?, notes = COALESCE(?, notes), handling_note = COALESCE(?, handling_note) WHERE id = ?`)
        .run(newDeclared, b.notes !== undefined ? String(b.notes) : null, b.handling_note !== undefined ? String(b.handling_note) : null, id);
      logEvent(id, 'review_resubmitted', 'merchant', `التاجر عدّل الأوردر ${order.number} و بعته للمراجعة تاني (القيمة المعلنة ${newDeclared} ج)`);
      audit('merchant', 'review_resubmitted', 'order', id, JSON.stringify({ declared_value: order.declared_value, status: order.status }), JSON.stringify({ declared_value: newDeclared, status: 'pending_review' }), '');
      for (const ad of db.prepare(`SELECT id FROM users WHERE role IN ('support','manager') AND status = 'active'`).all()) {
        notifications.notify(ad.id, id, 'news', 'أوردر محتاج مراجعة', `أوردر ${order.number} اتعدّل و رجع للمراجعة — القيمة المعلنة ${newDeclared} ج.`);
      }
      return sendJson(res, 200, { order: getOrder(id) });
    }

    if (action === 'accept') {
      // قرار ٦٧: أول قبول يثبت السعر ويقفل الطلب — القبول المباشر مسموح طول ما الأوردر مفتوح للعروض
      if (order.status !== 'published' && order.status !== 'offers') {
        return sendJson(res, 409, { error: 'الأوردر مش متاح للقبول في الحالة دي' });
      }
      const me = auth.currentUser(req);
      if (me && me.role === 'courier') {
        const c = auth.courierOf(me.id);
        if (!c || !c.verified) {
          return sendJson(res, 403, { error: 'لازم توثيق المندوب قبل قبول الأوردر (قرار ١٠٠)' });
        }
      }
      let acceptor = 1;
      if (me && me.role === 'courier') {
        const cc = auth.courierOf(me.id);
        if (cc) acceptor = cc.id;
      }
      db.prepare(`UPDATE orders SET status = 'assigned', courier_id = ?, agreed_price = suggested_price, accepted_at = ? WHERE id = ?`)
        .run(acceptor, nowIso(), id);
      // قرار ٧٧: الأوردر المضمون بيحجز قيمة الطرد من محفظة المندوب وقت التعيين
      offers.lockGuarantee({ ...order, courier_id: acceptor });
      // بند ٢٥١: ضلع المندوب←التاجر بيتحسب مرة واحدة وقت القبول
      offers.recordLeg1(id, Number.isFinite(Number(b.lat)) && Number.isFinite(Number(b.lng)) ? { lat: Number(b.lat), lng: Number(b.lng) } : null);
      // قرار ٦٧: أول قبول يسحب باقي العروض
      db.prepare(`UPDATE offers SET status = 'withdrawn', decided_at = ? WHERE order_id = ? AND status = 'pending'`).run(nowIso(), id);
      logEvent(id, 'accepted', 'courier', `المندوب محمد سيد قبل الأوردر بالسعر المقترح ${order.suggested_price} ج`);
      return sendJson(res, 200, { order: getOrder(id) });
    }

    if (action === 'pickup') {
      // قرار ٤٤/٧١: نقطة موقع عند الاستلام
      if (Number.isFinite(Number(b.lat)) && Number.isFinite(Number(b.lng))) {
        db.prepare(`INSERT INTO order_locations (order_id, at, lat, lng) VALUES (?, ?, ?, ?)`)
          .run(id, nowIso(), Number(b.lat), Number(b.lng));
        logEvent(id, 'location', 'courier', 'نقطة موقع عند الاستلام من التاجر');
      }
      if (order.status !== 'assigned') {
        return sendJson(res, 409, { error: 'الأوردر مش في مرحلة الاستلام' });
      }
      // البند ٣٤٦: المضمون مايتستلمش غير لما رصيد المندوب يشيل القيمة
      if (order.guaranteed) {
        const need = Number(order.locked_amount || order.declared_value || 0);
        const cw = db
          .prepare(`SELECT balance, locked FROM wallets WHERE user_id = (SELECT user_id FROM couriers WHERE id = ?)`)
          .get(order.courier_id);
        // المتاح = الرصيد ناقص المحجوز في ضمانات تانية — المحجوز مش متاح للاستلام
        const covered = Number(order.locked_amount || 0) > 0 || (cw && Number(cw.balance) - Number(cw.locked || 0) >= need);
        if (!covered) {
          return sendJson(res, 402, { error: 'رصيدك مايشيلش قيمة الطرد المضمون — اشحن المحفظة قبل الاستلام' });
        }
      }
      if (String(b.code || '').trim() !== order.pickup_code) {
        return sendJson(res, 400, { error: 'كود الاستلام غلط' });
      }
      // قرار ٢٤: صورة الشحنة عند الاستلام اختيارية
      const pickupPhoto = savePhoto(b.photo);
      db.prepare(`UPDATE orders SET status = 'on_way', picked_up_at = ?, pickup_photo = COALESCE(?, pickup_photo) WHERE id = ?`).run(
        nowIso(),
        pickupPhoto,
        id
      );
      logEvent(id, 'picked_up', 'courier', 'تم الاستلام من التاجر بكود الاستلام — المندوب في الطريق');
      // بند ٢٦٠: لينك التتبع بيتبعت للمستلم على واتساب تلقائيًا لحظة استلام الطرد
      whatsapp
        .sendRecipientTracking(getOrder(id))
        .then((msg) => {
          if (!msg) return;
          logEvent(
            id,
            'recipient_whatsapp',
            'system',
            msg.status === 'sent'
              ? `اتبعت للمستلم رسالة واتساب فيها لينك التتبع وأرقام المندوب والتاجر (${order.drop_phone})`
              : `رسالة المستلم على واتساب متسجلة بانتظار مزوّد (${msg.status}) — ${order.drop_phone}`
          );
        })
        .catch(() => {});
      notifications.notify(
        notifications.merchantUserId(order),
        id,
        'pickup',
        'المندوب استلم الطرد',
        `الأوردر ${order.number} اتحرك — تقدر تتابع الموقع من صفحة التتبع.`
      );
      return sendJson(res, 200, { order: getOrder(id) });
    }

    if (action === 'deliver') {
      if (Number.isFinite(Number(b.lat)) && Number.isFinite(Number(b.lng))) {
        db.prepare(`INSERT INTO order_locations (order_id, at, lat, lng) VALUES (?, ?, ?, ?)`)
          .run(id, nowIso(), Number(b.lat), Number(b.lng));
        logEvent(id, 'location', 'courier', 'نقطة موقع عند التسليم للعميل');
      }
      if (order.status !== 'on_way') {
        return sendJson(res, 409, { error: 'الأوردر مش في مرحلة التوصيل' });
      }
      const code = String(b.code || '').trim();
      if (!code) return sendJson(res, 400, { error: 'كود التسليم مطلوب' });
      if (code !== String(order.delivery_code)) return sendJson(res, 400, { error: 'كود التسليم غلط' });
      const sig = typeof b.signature === 'string' && b.signature.startsWith('data:image/') ? b.signature : null;
      const photoPath = savePhoto(b.photo);
      db.prepare(
        `UPDATE orders SET status = 'completed', closed_at = ?, delivered_at = ?, signature = COALESCE(?, signature), photo_path = COALESCE(?, photo_path) WHERE id = ?`
      ).run(nowIso(), nowIso(), sig, photoPath, id);
      logEvent(id, 'completed', 'courier', 'التسليم اتأكد بكود التسليم — الأوردر اتقفل');
      settleGuarantee(order);
      notifications.notify(
        notifications.merchantUserId(order), id, 'delivery', 'الأوردر اتسلم',
        `الأوردر ${order.number} اتسلم للعميل واتقفل بكود التسليم.`
      );
      notifications.notify(
        notifications.courierUserId(order), id, 'delivery', 'تسليم مكتمل',
        `الأوردر ${order.number} اتقفل — شكرًا.`
      );
      return sendJson(res, 200, { order: getOrder(id) });
    }

    if (action === 'deliver-no-code') {
      if (order.status !== 'on_way') {
        return sendJson(res, 409, { error: 'الأوردر مش في مرحلة التوصيل' });
      }
      const text = String(b.problem_text || '').trim();
      if (!text) return sendJson(res, 400, { error: 'خانة «المشكلة اللي حصلت» إجبارية' });
      if (text.length > 300) return sendJson(res, 400, { error: 'الحد الأقصى ٣٠٠ حرف' });
      const photoPath = savePhoto(b.photo);
      // موقع التسليم: لو المندوب بعته مع الطلب (أو آخر موقع معروف)، بنسجله كدليل قبل حساب القرب
      if (Number.isFinite(Number(b.lat)) && Number.isFinite(Number(b.lng)) && b.lat !== null && b.lng !== null) {
        db.prepare(`INSERT INTO order_locations (order_id, at, lat, lng) VALUES (?, ?, ?, ?)`).run(
          id,
          nowIso(),
          Number(b.lat),
          Number(b.lng)
        );
      }
      // قرار ٥١/٥٢: نسجل لو المندوب كان جوه ١٥٠ متر من نقطة التسليم وقت التسليم من غير كود
      const lastLoc = db
        .prepare(`SELECT lat, lng FROM order_locations WHERE order_id = ? ORDER BY id DESC LIMIT 1`)
        .get(id);
      let near = 0;
      if (lastLoc && order.drop_lat != null && order.drop_lng != null) {
        const km = haversineKm({ lat: lastLoc.lat, lng: lastLoc.lng }, { lat: order.drop_lat, lng: order.drop_lng });
        if (km * 1000 <= 150) near = 1;
      }
      db.prepare(
        `UPDATE orders SET status = 'pending_support', problem_text = ?, photo_path = ?, delivered_at = ?, no_code_near = ? WHERE id = ?`
      ).run(text, photoPath, nowIso(), near, id);
      logEvent(id, 'delivered_no_code', 'courier', `تسليم من غير كود — المشكلة: ${text}`);
      logEvent(id, 'ticket', 'system', 'تذكرة دعم اتفتحت تلقائيًا: تأكيد التسليم بمكالمة للعميل');
      notifyAdmins(id, 'delivery', 'تسليم من غير كود محتاج تأكيد', `الأوردر ${order.number}: المندوب سجّل تسليم من غير كود — أكّد بمكالمة للعميل.`);
      notifications.notify(
        notifications.merchantUserId(order),
        id,
        'delivery',
        'تسليم من غير كود — بانتظار تأكيد الدعم',
        `الأوردر ${order.number}: المندوب كتب «${text}». الدعم بيتأكد من العميل بالمكالمة.`
      );
      return sendJson(res, 200, { order: getOrder(id) });
    }

    if (action === 'cancel') {
      // قرار ٩٥: التاجر يلغي مجانًا وبلا حدود قبل قبول أي عرض
      // قرار ٩٩: المندوب يلغي بعد القبول = تسجيل إلغاء + إعادة نشر بأولوية + إيقاف ٤٨ ساعة عند ٣ إلغاءات في الأسبوع
      const me = auth.currentUser(req);
      if (!me) return sendJson(res, 401, { error: 'لازم تسجيل دخول' });
      const reason = String(b.reason || '').trim();
      if (!reason) return sendJson(res, 400, { error: 'سبب الإلغاء إجباري' });
      if (me.role === 'merchant') {
        if (!['published', 'offers'].includes(order.status)) {
          return sendJson(res, 409, { error: 'الإلغاء المجاني قبل قبول عرض بس — بعد القبول كلّم الدعم' });
        }
        db.prepare(`UPDATE orders SET status = 'cancelled', closed_at = ? WHERE id = ?`).run(nowIso(), id);
        db.prepare(`UPDATE offers SET status = 'withdrawn', decided_at = ? WHERE order_id = ? AND status = 'pending'`).run(nowIso(), id);
        db.prepare(`INSERT INTO cancels (order_id, user_id, role, note, at) VALUES (?, ?, 'merchant', ?, ?)`).run(id, me.id, reason, nowIso());
        logEvent(id, 'cancelled', 'merchant', `التاجر ألغى الأوردر قبل القبول — السبب: ${reason}`);
        return sendJson(res, 200, { order: getOrder(id) });
      }
      if (me.role === 'courier') {
        if (order.status !== 'assigned') {
          return sendJson(res, 409, { error: 'الإلغاء للمندوب متاح بعد القبول وقبل الاستلام بس' });
        }
        const c = auth.courierOf(me.id);
        if (!c || c.id !== order.courier_id) return sendJson(res, 403, { error: 'الأوردر ده مش ليك' });
        db.prepare(
          `UPDATE orders SET status = 'published', courier_id = NULL, agreed_price = NULL, accepted_at = NULL, priority = priority + 1 WHERE id = ?`
        ).run(id);
        db.prepare(`INSERT INTO cancels (order_id, user_id, role, note, at) VALUES (?, ?, 'courier', ?, ?)`).run(id, me.id, reason, nowIso());
        const since = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
        const count = db
          .prepare(`SELECT COUNT(*) AS n FROM cancels WHERE user_id = ? AND role = 'courier' AND at >= ?`)
          .get(me.id, since).n;
        logEvent(id, 'cancelled_by_courier', 'courier', `المندوب ألغى بعد القبول — السبب: ${reason} — الأوردر رجع للسوق بأولوية (إلغاء ${count} في آخر ٧ أيام)`);
        notifications.notify(
          notifications.merchantUserId(order),
          id,
          'news',
          'المندوب ألغى الأوردر',
          `الأوردر ${order.number} رجع للسوق بأولوية بعد إلغاء المندوب. السبب: ${reason}`
        );
        if (count >= 3) {
          const until = new Date(Date.now() + 48 * 3600 * 1000).toISOString();
          db.prepare(`UPDATE users SET penalty_type = 'suspend', penalty_reason = ?, penalty_until = ? WHERE id = ?`).run(
            `٣ إلغاءات بعد القبول في ٧ أيام (آخرها الأوردر ${order.number})`,
            until,
            me.id
          );
          logEvent(id, 'penalty', 'system', 'المندوب اتوقف ٤٨ ساعة — ٣ إلغاءات بعد القبول في أسبوع');
        }
        return sendJson(res, 200, { order: getOrder(id), cancels_7d: count });
      }
      return sendJson(res, 403, { error: 'مش مسموح' });
    }

    if (action === 'arrived') {
      // قرار ٥٤/٥٥: «وصلت» بتبدأ عدّاد الـ١٠ دقايق قبل ما زرار «مش قادر أوصل» يظهر
      if (order.status !== 'on_way') return sendJson(res, 409, { error: 'الأوردر مش في مرحلة التوصيل' });
      if (!order.arrived_at) {
        db.prepare(`UPDATE orders SET arrived_at = ? WHERE id = ?`).run(nowIso(), id);
        logEvent(id, 'arrived', 'courier', 'المندوب وصل لعنوان التسليم');
      }
      return sendJson(res, 200, { order: getOrder(id) });
    }

    if (action === 'call') {
      // قرار ٥٦: النظام بيعد محاولات الاتصال من جوه التطبيق — العدّاد مخفي عن المندوب
      if (!['on_way', 'assigned', 'offers', 'published'].includes(order.status)) {
        return sendJson(res, 409, { error: 'مفيش مكالمة مطلوبة في الحالة دي' });
      }
      db.prepare(`UPDATE orders SET call_attempts = call_attempts + 1 WHERE id = ?`).run(id);
      const to = String(b.to || 'customer');
      // قرار ٢٧: التاجر↔المندوب أرقامهم محجوبة قبل قبول العرض
      if (to === 'courier') {
        if (['published', 'offers'].includes(order.status)) return sendJson(res, 200, { ok: true, to, masked: true });
        const c = order.courier_id ? db.prepare(`SELECT phone FROM couriers WHERE id = ?`).get(order.courier_id) : null;
        return sendJson(res, 200, { ok: true, to, phone: c ? c.phone : null });
      }
      return sendJson(res, 200, { ok: true, to, phone: to === 'merchant' ? order.pickup_phone : order.drop_phone });
    }

    if (action === 'cannot-reach') {
      // قرار ٥٤/٥٥/٥٧: الزرار بيفتح تذكرة دعم تلقائي بعد ٥ محاولات + ١٠ دقايق من «وصلت»
      if (order.status !== 'on_way') return sendJson(res, 409, { error: 'الأوردر مش في مرحلة التوصيل' });
      const gate = unreachableGate(order);
      if (!gate.ok) {
        return sendJson(res, 409, {
          error: gate.reason,
          attempts: gate.attempts,
          need_attempts: gate.needAttempts,
          wait_min: gate.waitMin,
        });
      }
      const open = db
        .prepare(`SELECT * FROM tickets WHERE order_id = ? AND kind = 'cannot_reach' AND status = 'open'`)
        .get(id);
      if (open) return sendJson(res, 200, { ok: true, ticket: open, already: true });
      const me = auth.currentUser(req);
      const info = db
        .prepare(`INSERT INTO tickets (order_id, kind, status, opened_by, opened_at) VALUES (?, 'cannot_reach', 'open', ?, ?)`)
        .run(id, me ? me.id : null, nowIso());
      const ticket = db.prepare(`SELECT * FROM tickets WHERE id = ?`).get(Number(info.lastInsertRowid));
      db.prepare(`UPDATE orders SET status = 'pending_support' WHERE id = ?`).run(id);
      const note = String(b.note || '').trim();
      logEvent(id, 'cannot_reach', 'courier', `المندوب مش قادر يوصل — تذكرة دعم #${ticket.id} اتفتحت${note ? ': ' + note : ''}`);
      notifyAdmins(id, 'trip', 'تذكرة جديدة: مش قادر أوصل', `الأوردر ${order.number}: المندوب جرّب ${gate.attempts} مرات ومقدرش يوصل — محتاجة قرار من الدعم.`);
      notifications.notify(
        notifications.merchantUserId(order), id, 'trip', 'المندوب مش قادر يوصل',
        `الأوردر ${order.number}: المندوب جرّب يتصل ${gate.attempts} مرات ومقدرش يوصل. الدعم بيتواصل معاك ومع العميل — مفيش حاجة مطلوبة منك دلوقتي.`
      );
      return sendJson(res, 201, { ok: true, ticket });
    }

    if (action === 'pickup-support') {
      if (order.status !== 'assigned') {
        return sendJson(res, 409, { error: 'الأوردر مش في مرحلة الاستلام' });
      }
      const reason = String(b.reason || '').trim();
      if (!reason) return sendJson(res, 400, { error: 'سبب التأكيد اليدوي إجباري' });
      db.prepare(`UPDATE orders SET status = 'on_way', picked_up_at = ? WHERE id = ?`).run(nowIso(), id);
      {
        const actor = auth.currentUser(req);
        audit(
          actor && actor.admin_role === 'manager' ? 'manager' : 'support',
          'pickup_confirmed_manual',
          'order',
          id,
          JSON.stringify({ status: order.status }),
          JSON.stringify({ status: 'on_way' }),
          `تأكيد استلام يدوي: ${reason}`
        );
      }
      logEvent(id, 'picked_up_support', 'support', `الدعم أكد الاستلام يدويًا بسبب: ${reason} (بيتحسب «بدون كود» في التقارير)`);
      logEvent(id, 'ticket', 'system', 'تذكرة دعم اتفتحت: كود الاستلام فشل وتأكيد الدعم');
      notifications.notify(
        notifications.merchantUserId(order), id, 'pickup', 'الدعم أكد استلام الطرد',
        `الأوردر ${order.number}: كود الاستلام فشل، والدعم أكد الاستلام بسبب مكتوب.`
      );
      return sendJson(res, 200, { order: getOrder(id) });
    }

    if (action === 'support-ticket') {
      // قرار ٢٠٩: زرار «الدعم» جوه التطبيق بيفتح تذكرة مربوطة بالأوردر
      const me = auth.currentUser(req);
      if (!me) return sendJson(res, 401, { error: 'لازم تسجيل دخول' });
      const isParty = me.role === 'merchant' || me.role === 'courier';
      if (!isParty) return sendJson(res, 403, { error: 'التذكرة من التاجر أو المندوب بس' });
      const note = String(b.note || '').trim();
      if (!note) return sendJson(res, 400, { error: 'اكتب المشكلة في خانة الدعم' });
      const openT = db.prepare(`SELECT * FROM tickets WHERE order_id = ? AND status = 'open' ORDER BY id DESC LIMIT 1`).get(id);
      if (openT) return sendJson(res, 200, { ok: true, ticket: openT, already: true });
      const info = db
        .prepare(`INSERT INTO tickets (order_id, kind, status, opened_by, opened_at, note) VALUES (?, 'user_request', 'open', ?, ?, ?)`)
        .run(id, me.id, nowIso(), note);
      const ticket = db.prepare(`SELECT * FROM tickets WHERE id = ?`).get(Number(info.lastInsertRowid));
      logEvent(id, 'ticket', me.role, `تذكرة دعم #${ticket.id} اتفتحت من ${me.role === 'merchant' ? 'التاجر' : 'المندوب'}: ${note}`);
      notifyAdmins(id, 'trip', 'تذكرة دعم جديدة', `الأوردر ${order.number}: ${me.name} فتح تذكرة — ${note}`);
      const other = me.role === 'merchant' ? notifications.courierUserId(order) : notifications.merchantUserId(order);
      if (other) {
        notifications.notify(other, id, 'trip', 'تذكرة دعم اتفتحت على الأوردر', `الأوردر ${order.number}: الطرف التاني فتح تذكرة دعم.`);
      }
      return sendJson(res, 201, { ok: true, ticket });
    }

    if (action === 'support-confirm') {

      if (order.status !== 'pending_support') {
        return sendJson(res, 409, { error: 'الأوردر مش مستني تأكيد' });
      }
      // بند ١٦٢: الاستثناء الوحيد على قاعدة «مفيش إغلاق من غير كود» — بسبب مكتوب إجباري
      {
        // الجسم اتقرا فوق مرة واحدة في الديسپاتشر — قراءة تانية بتعلّق الطلب
        const why = String(b.reason || '').trim();
        if (why.length < 10) return sendJson(res, 400, { error: 'سبب التأكيد اليدوي إجباري — اكتب ١٠ حروف على الأقل' });
        order._why = why;
      }
      db.prepare(`UPDATE orders SET status = 'completed', closed_at = ? WHERE id = ?`).run(nowIso(), id);
      {
        const actor = auth.currentUser(req);
        audit(
          actor && actor.admin_role === 'manager' ? 'manager' : 'support',
          'delivery_confirmed_manual',
          'order',
          id,
          JSON.stringify({ status: order.status }),
          JSON.stringify({ status: 'completed' }),
          `تأكيد تسليم بمكالمة للعميل — بدون كود — السبب: ${order._why}`
        );
      }
      settleGuarantee(order);
      logEvent(id, 'completed', 'support', `الدعم أكد التسليم بمكالمة للعميل — الأوردر اتقفل — السبب: ${order._why}`);
      notifications.notify(
        notifications.merchantUserId(order),
        id,
        'delivery',
        'الأوردر اتقفل — تم التسليم',
        order.guaranteed
          ? `الأوردر ${order.number} خلص، ومبلغ COD اتحول من الحجز لمحفظتك.`
          : `الأوردر ${order.number} خلص. الأجرة والـ COD كاش بره التطبيق.`
      );
      notifications.notify(
        notifications.courierUserId(order),
        id,
        'delivery',
        'تم تأكيد التسليم',
        order.guaranteed
          ? `الحجز اتفك على الأوردر ${order.number} — الباقي ونسبة ١.٥٪ رجعوا لمحفظتك.`
          : `الأوردر ${order.number} اتقفل بعد تأكيد الدعم.`
      );
      return sendJson(res, 200, { order: getOrder(id) });
    }

    // بند ١٦٢: فشل كود الاستلام أو الإرجاع — الدعم يأكد بالقوة بسبب مكتوب
    if (action === 'support-confirm-pickup' || action === 'support-confirm-return') {
      const why = String(b.reason || '').trim();
      if (why.length < 10) return sendJson(res, 400, { error: 'سبب التأكيد اليدوي إجباري — اكتب ١٠ حروف على الأقل' });
      const actor = auth.currentUser(req);
      if (!actor || (actor.role !== 'support' && actor.role !== 'manager')) return sendJson(res, 403, { error: 'الدعم بس' });
      if (action === 'support-confirm-pickup') {
        if (order.status !== 'assigned') return sendJson(res, 409, { error: 'تأكيد الاستلام اليدوي متاح والمندوب مستلم الأوردر بس' });
        db.prepare(`UPDATE orders SET status = 'on_way', picked_up_at = COALESCE(picked_up_at, ?) WHERE id = ?`).run(nowIso(), id);
        audit(actor.admin_role === 'manager' ? 'manager' : 'support', 'pickup_confirmed_manual', 'order', id, JSON.stringify({ status: 'assigned' }), JSON.stringify({ status: 'on_way' }), why);
        logEvent(id, 'picked_up', 'support', `الدعم أكد الاستلام يدويًا من غير كود — السبب: ${why}`);
        notifications.notify(notifications.merchantUserId(order), id, 'trip', 'الدعم أكد استلام الشحنة', `الأوردر ${order.number}: اتأكد الاستلام يدويًا. السبب: ${why}`);
        notifications.notify(notifications.courierUserId(order), id, 'trip', 'الدعم أكد استلامك للشحنة', `الأوردر ${order.number}: كمل التوصيل.`);
        return sendJson(res, 200, { order: getOrder(id) });
      }
      if (order.status !== 'returning') return sendJson(res, 409, { error: 'تأكيد الإرجاع اليدوي متاح والأوردر في الإرجاع بس' });
      db.prepare(`UPDATE orders SET status = 'returned', closed_at = ? WHERE id = ?`).run(nowIso(), id);
      audit(actor.admin_role === 'manager' ? 'manager' : 'support', 'return_confirmed_manual', 'order', id, JSON.stringify({ status: 'returning' }), JSON.stringify({ status: 'returned' }), why);
      logEvent(id, 'returned', 'support', `الدعم أكد إرجاع الطرد للتاجر من غير كود — السبب: ${why}`);
      notifications.notify(notifications.merchantUserId(order), id, 'trip', 'الطرد رجع — تأكيد الدعم', `الأوردر ${order.number}: اتقفل «مرتجع» بتأكيد الدعم. السبب: ${why}`);
      notifications.notify(notifications.courierUserId(order), id, 'trip', 'الإرجاع اتأكد', `الأوردر ${order.number}: الدعم أكد تسليم الطرد للتاجر.`);
      return sendJson(res, 200, { order: getOrder(id) });
    }

    return sendJson(res, 404, { error: 'إجراء غير معروف' });
  }

  if (req.method === 'GET' && parts[1] === 'orders' && parts[2]) {
    const order = getOrder(Number(parts[2]));
    if (!order) return sendJson(res, 404, { error: 'الأوردر مش موجود' });
    return sendJson(res, 200, { order });
  }

  return sendJson(res, 404, { error: 'مسار غير معروف' });
}

function serveStatic(req, res, url) {
  let rel = decodeURIComponent(url.pathname);
  if (rel.startsWith('/track/')) rel = '/track.html';
  if (rel === '/' || rel === '') rel = '/index.html';
  let filePath;
  if (rel.startsWith('/uploads/')) {
    filePath = path.join(UPLOAD_DIR, rel.replace('/uploads/', ''));
  } else {
    filePath = path.join(PUBLIC_DIR, rel);
  }
  if (!filePath.startsWith(PUBLIC_DIR) && !filePath.startsWith(UPLOAD_DIR)) {
    res.writeHead(403);
    return res.end('forbidden');
  }
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('مش موجود');
    }
    const headers = { 'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream' };
    // الـservice worker لازم يتقدّم من الجذر وبنطاق مسموح عشان يغطي كل الشاشات
    if (rel === '/sw.js') {
      headers['Service-Worker-Allowed'] = '/';
      headers['Cache-Control'] = 'no-cache';
    }
    res.writeHead(200, headers);
    res.end(data);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  try {
    if (url.pathname.startsWith('/api/auth/') || url.pathname.startsWith('/api/courier/') || url.pathname.startsWith('/api/merchant/docs') || url.pathname.startsWith('/api/support/docs')) {
      const out = await auth.handle(req, res, url, readBody, sendJson);
      if (out !== null) return out;
    }
    if (
      url.pathname === '/api/profile' ||
      /^\/api\/orders\/\d+\/ratings?$/.test(url.pathname) ||
      /^\/api\/track\/[^/]+\/rating$/.test(url.pathname)
    ) {
      const out3 = await ratings.handle(req, res, url, readBody, sendJson);
      if (out3 !== null) return out3;
    }
    if (/^\/api\/orders\/\d+\/offers$/.test(url.pathname) || /^\/api\/offers\/\d+\//.test(url.pathname)) {
      const out2 = await offers.handle(req, res, url, readBody, sendJson);
      if (out2 !== null) return out2;
    }
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
    return serveStatic(req, res, url);
  } catch (e) {
    // أي exception مش متوقع مايوصلش للمستخدم كنص خام (SQL/إنجليزي)
    console.error('[خطأ غير متوقع]', req.method, url.pathname, '\n', (e && e.stack) || e);
    return sendJson(res, 500, { error: 'حصل خطأ غير متوقع — جرّب تاني، ولو اتكرر كلّم الدعم' });
  }
});

// بند ٢٤٧ + ٢٦٤: كنس دوري — إشعار آخر ١٠ دقايق على العروض، وإغلاق الأوردرات اللي كملت أسبوع
const sweep = () => {
  try {
    offers.expireStaleOrders();
  } catch (e) {
    /* الكنس مش لازم يوقّع السيرفر */
  }
  try {
    markStuckOrders();
  } catch (e) {
    /* الكنس مش لازم يوقّع السيرفر */
  }
};
sweep();
setInterval(sweep, 10 * 60 * 1000).unref();

server.listen(PORT, () => {
  console.log('');
  console.log('  توصيلة — الشريحة الأولى شغالة');
  console.log('  افتح في المتصفح:  http://localhost:' + PORT);
  console.log('  قاعدة البيانات:   ' + DB_PATH);
  console.log('');
});
