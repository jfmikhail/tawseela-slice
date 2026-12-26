'use strict';
// توصيلة — قاعدة البيانات (SQLite مدمجة في Node، مفيش أي حزم خارجية)
const { DatabaseSync } = require('node:sqlite');
const crypto = require('node:crypto');
const DEMO_HASH = crypto.createHash('sha256').update('tawseela:123456').digest('hex');
const fs = require('node:fs');
const path = require('node:path');

const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_PATH = path.join(DATA_DIR, 'tawseela.db');

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
CREATE TABLE IF NOT EXISTS merchants (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  rating REAL NOT NULL DEFAULT 0,
  verified INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS couriers (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  rating REAL NOT NULL DEFAULT 0,
  trips INTEGER NOT NULL DEFAULT 0,
  vehicle TEXT NOT NULL DEFAULT 'موتوسيكل',
  verified INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS customers (
  id INTEGER PRIMARY KEY,
  merchant_id INTEGER NOT NULL REFERENCES merchants(id),
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  address_text TEXT NOT NULL,
  building TEXT,
  landmark TEXT,
  note TEXT,
  lat REAL,
  lng REAL
);

CREATE TABLE IF NOT EXISTS customer_addresses (
  id INTEGER PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customers(id),
  label TEXT,
  address_text TEXT NOT NULL,
  building TEXT,
  landmark TEXT,
  note TEXT,
  lat REAL,
  lng REAL,
  is_default INTEGER NOT NULL DEFAULT 0,
  last_used_at TEXT
);

CREATE TABLE IF NOT EXISTS pickup_addresses (
  id INTEGER PRIMARY KEY,
  merchant_id INTEGER NOT NULL REFERENCES merchants(id),
  label TEXT NOT NULL,
  address_text TEXT NOT NULL,
  is_default INTEGER NOT NULL DEFAULT 0,
  lat REAL,
  lng REAL
);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY,
  number TEXT NOT NULL UNIQUE,
  merchant_id INTEGER NOT NULL REFERENCES merchants(id),
  courier_id INTEGER REFERENCES couriers(id),
  status TEXT NOT NULL,
  shipment_type TEXT NOT NULL,
  custom_type TEXT,
  size TEXT,
  weight_kg REAL,
  photo_count INTEGER NOT NULL DEFAULT 0,
  declared_value REAL,
  payment_status TEXT NOT NULL,
  cod_amount REAL NOT NULL DEFAULT 0,
  handling_tags TEXT,
  handling_note TEXT,
  notes TEXT,
  pickup_name TEXT NOT NULL,
  pickup_phone TEXT NOT NULL,
  pickup_address TEXT NOT NULL,
  pickup_lat REAL,
  pickup_lng REAL,
  drop_name TEXT NOT NULL,
  drop_phone TEXT NOT NULL,
  drop_address TEXT NOT NULL,
  drop_building TEXT,
  drop_landmark TEXT,
  drop_note TEXT,
  drop_lat REAL,
  drop_lng REAL,
  distance_km REAL NOT NULL,
  duration_min INTEGER NOT NULL,
  suggested_price REAL NOT NULL,
  agreed_price REAL,
  pickup_code TEXT NOT NULL,
  delivery_code TEXT NOT NULL,
  problem_text TEXT,
  photo_path TEXT,
  created_at TEXT NOT NULL,
  accepted_at TEXT,
  picked_up_at TEXT,
  delivered_at TEXT,
  closed_at TEXT
);

CREATE TABLE IF NOT EXISTS order_events (
  id INTEGER PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  at TEXT NOT NULL,
  type TEXT NOT NULL,
  actor TEXT NOT NULL,
  text TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  role TEXT NOT NULL,
  name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  shop_name TEXT,
  work_area TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL,
  admin_role TEXT,
  bell_seen_at TEXT
);

CREATE TABLE IF NOT EXISTS otp_codes (
  id INTEGER PRIMARY KEY,
  phone TEXT NOT NULL,
  code TEXT NOT NULL,
  purpose TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS courier_docs (
  id INTEGER PRIMARY KEY,
  courier_id INTEGER NOT NULL,
  id_front TEXT,
  id_back TEXT,
  selfie TEXT,
  license TEXT,
  vehicle_license TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  reason TEXT,
  submitted_at TEXT NOT NULL,
  reviewed_at TEXT
);

CREATE TABLE IF NOT EXISTS offers (
  id INTEGER PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  courier_id INTEGER,
  side TEXT NOT NULL,
  price REAL NOT NULL,
  eta_min INTEGER,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  parent_id INTEGER,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  decided_at TEXT
);

CREATE TABLE IF NOT EXISTS order_locations (
  id INTEGER PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  at TEXT NOT NULL,
  lat REAL NOT NULL,
  lng REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS disputes (
  id INTEGER PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  decision TEXT,
  opened_at TEXT NOT NULL,
  resolved_at TEXT,
  loser TEXT,
  assigned_to INTEGER,
  assigned_role TEXT
);

CREATE TABLE IF NOT EXISTS ratings (
  id INTEGER PRIMARY KEY,
  order_id INTEGER NOT NULL,
  from_role TEXT NOT NULL,
  to_role TEXT NOT NULL,
  stars INTEGER NOT NULL,
  tags TEXT,
  comment TEXT,
  created_at TEXT NOT NULL,
  revealed_at TEXT
);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL,
  order_id INTEGER,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT,
  read_at TEXT,
  deleted_at TEXT,
  at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_settings (
  user_id INTEGER PRIMARY KEY,
  lang TEXT NOT NULL DEFAULT 'ar',
  notify_offers INTEGER NOT NULL DEFAULT 1,
  notify_negotiation INTEGER NOT NULL DEFAULT 1,
  notify_settlements INTEGER NOT NULL DEFAULT 1,
  notify_news INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS wallets (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL,
  role TEXT NOT NULL,
  balance REAL NOT NULL DEFAULT 0,
  locked REAL NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS wallet_tx (
  id INTEGER PRIMARY KEY,
  wallet_id INTEGER NOT NULL,
  order_id INTEGER,
  type TEXT NOT NULL,
  amount REAL NOT NULL,
  direction TEXT NOT NULL,
  note TEXT,
  at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- طلبات السحب (قرار ١٠٧): المندوب/التاجر يطلب سحب، والدعم/المدير يوافق
CREATE TABLE IF NOT EXISTS withdrawals (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL,
  amount REAL NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  requested_at TEXT NOT NULL,
  decided_at TEXT,
  decided_by INTEGER,
  note TEXT
);

-- إلغاءات الأطراف (قرار ٩٩): إلغاء المندوب بعد القبول بيتسجل، ٣ مرات في الأسبوع = إيقاف ٤٨ ساعة
CREATE TABLE IF NOT EXISTS cancels (
  id INTEGER PRIMARY KEY,
  order_id INTEGER NOT NULL,
  user_id INTEGER,
  role TEXT NOT NULL,
  note TEXT,
  at TEXT NOT NULL
);

-- تذاكر الدعم (قرار ٥٧/٥٨/٥٩/١١٩): «مش قادر أوصل» بيفتح تذكرة، والدعم بيحسمها من التطبيق
CREATE TABLE IF NOT EXISTS tickets (
  id INTEGER PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  opened_by INTEGER,
  opened_at TEXT NOT NULL,
  decision TEXT,
  note TEXT,
  decided_by INTEGER,
  decided_at TEXT,
  escalated_at TEXT
);
`);

// ---------------------------------------------------------------------------
// التهيئة الأولى: تاجر + مندوب + سجل عملاء + دفتر عناوين
// (كلها بيانات تجريبية محلية للشريحة)
// ---------------------------------------------------------------------------
{
  const cols = db.prepare('PRAGMA table_info(orders)').all().map((c) => c.name);
  if (!cols.includes('tracking_token')) db.exec('ALTER TABLE orders ADD COLUMN tracking_token TEXT');
  if (!cols.includes('return_code')) db.exec('ALTER TABLE orders ADD COLUMN return_code TEXT');
  if (!cols.includes('guaranteed')) db.exec('ALTER TABLE orders ADD COLUMN guaranteed INTEGER NOT NULL DEFAULT 0');
  if (!cols.includes('insurance_cost')) db.exec('ALTER TABLE orders ADD COLUMN insurance_cost REAL NOT NULL DEFAULT 0');
  if (!cols.includes('locked_amount')) db.exec('ALTER TABLE orders ADD COLUMN locked_amount REAL NOT NULL DEFAULT 0');
  if (!cols.includes('arrived_at')) db.exec('ALTER TABLE orders ADD COLUMN arrived_at TEXT');
  if (!cols.includes('call_attempts')) db.exec('ALTER TABLE orders ADD COLUMN call_attempts INTEGER NOT NULL DEFAULT 0');
  if (!cols.includes('no_code_near')) db.exec('ALTER TABLE orders ADD COLUMN no_code_near INTEGER NOT NULL DEFAULT 0');
  // بند ١٢٧/٢٠٧: كل عميل عنده قائمة عناوين مش عنوان واحد — بنزرع العنوان المحفوظ مرة واحدة
  // لأي عميل لسه ملهوش صفوف، عشان الشاشة تبقى قائمة حقيقية من غير ما نضيّع بيانات قديمة.
  try {
    const seeded = db.prepare(`SELECT c.id, c.address_text, c.building, c.landmark, c.note, c.lat, c.lng
                                 FROM customers c
                                WHERE c.address_text IS NOT NULL AND TRIM(c.address_text) <> ''
                                  AND NOT EXISTS (SELECT 1 FROM customer_addresses a WHERE a.customer_id = c.id)`).all();
    const ins = db.prepare(`INSERT INTO customer_addresses (customer_id, label, address_text, building, landmark, note, lat, lng, is_default)
                            VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`);
    seeded.forEach((c) => ins.run(c.id, 'العنوان المحفوظ', c.address_text, c.building || null, c.landmark || null, c.note || null, c.lat || null, c.lng || null));
  } catch (e) { /* الجدول بيتعمل فوق، والزرع بيتنفذ مرة واحدة */ }
  const mcols = db.prepare('PRAGMA table_info(merchants)').all().map((c) => c.name);
  if (!mcols.includes('payout_method')) db.exec('ALTER TABLE merchants ADD COLUMN payout_method TEXT');
  if (!mcols.includes('payout_account')) db.exec('ALTER TABLE merchants ADD COLUMN payout_account TEXT');
  if (!mcols.includes('payout_name')) db.exec('ALTER TABLE merchants ADD COLUMN payout_name TEXT');
  if (!cols.includes('pickup_photo')) db.exec('ALTER TABLE orders ADD COLUMN pickup_photo TEXT');
  if (!cols.includes('priority')) db.exec('ALTER TABLE orders ADD COLUMN priority INTEGER NOT NULL DEFAULT 0');
  // البند ٢٢: مراجعة الأدمن للأوردرات اللي قيمتها المعلنة أكبر من ١٠٠٠ ج
  if (!cols.includes('review_reason')) db.exec('ALTER TABLE orders ADD COLUMN review_reason TEXT');
  if (!cols.includes('reviewed_by')) db.exec('ALTER TABLE orders ADD COLUMN reviewed_by INTEGER');
  if (!cols.includes('reviewed_at')) db.exec('ALTER TABLE orders ADD COLUMN reviewed_at TEXT');
  if (!cols.includes('review_count')) db.exec('ALTER TABLE orders ADD COLUMN review_count INTEGER NOT NULL DEFAULT 0');
  // بند ١٠٠/٢٠٣: غياب التاجر عند الاستلام — وقت تسجيل الغياب وموقع المندوب ساعتها
  if (!cols.includes('absent_at')) db.exec('ALTER TABLE orders ADD COLUMN absent_at TEXT');
  if (!cols.includes('absent_lat')) db.exec('ALTER TABLE orders ADD COLUMN absent_lat REAL');
  if (!cols.includes('absent_lng')) db.exec('ALTER TABLE orders ADD COLUMN absent_lng REAL');
  // بند ١١٦: موافقة التاجر على استلام المرتجع
  if (!cols.includes('return_approved_at')) db.exec('ALTER TABLE orders ADD COLUMN return_approved_at TEXT');
  if (!cols.includes('return_approved_by')) db.exec('ALTER TABLE orders ADD COLUMN return_approved_by INTEGER');
  // بند ٢٥١: مسافة كل ضلع بمحركها — المندوب←التاجر (Mapbox) والتاجر←العميل (Google Routes)
  if (!cols.includes('geo_leg1_km')) db.exec('ALTER TABLE orders ADD COLUMN geo_leg1_km REAL');
  if (!cols.includes('geo_leg1_min')) db.exec('ALTER TABLE orders ADD COLUMN geo_leg1_min INTEGER');
  if (!cols.includes('geo_leg2_km')) db.exec('ALTER TABLE orders ADD COLUMN geo_leg2_km REAL');
  if (!cols.includes('geo_leg2_min')) db.exec('ALTER TABLE orders ADD COLUMN geo_leg2_min INTEGER');
  if (!cols.includes('geo_engine')) db.exec('ALTER TABLE orders ADD COLUMN geo_engine TEXT');
}
// بند ٢٦٤: إشعار «فاضل ١٠ دقايق» على العرض — مرة واحدة لكل عرض
{
  const ocols = db.prepare('PRAGMA table_info(offers)').all().map((c) => c.name);
  if (!ocols.includes('notified_10')) db.exec('ALTER TABLE offers ADD COLUMN notified_10 INTEGER NOT NULL DEFAULT 0');
}
// بند ١٧/٢٧٨: رقم لوحة المركبة — بيانات المندوب، بتظهر للتاجر في تفاصيل الأوردر
{
  const ccols = db.prepare('PRAGMA table_info(couriers)').all().map((c) => c.name);
  if (!ccols.includes('plate')) db.exec('ALTER TABLE couriers ADD COLUMN plate TEXT');
}
for (const [t, col] of [['merchants', 'user_id'], ['couriers', 'user_id']]) {
  const cols = db.prepare(`PRAGMA table_info(${t})`).all().map((c) => c.name);
  if (!cols.includes(col)) db.exec(`ALTER TABLE ${t} ADD COLUMN ${col} INTEGER`);
}

// أعمدة الأدمن والعقوبات — لازم قبل تهيئة المستخدمين
{
  const ucols = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
  for (const [col, type] of [
    ['admin_role', 'TEXT'],
    ['penalty_type', 'TEXT'],
    ['penalty_reason', 'TEXT'],
    ['penalty_until', 'TEXT'],
    // بند ١٦٦: جهاز واحد لكل حساب مندوب
    ['device_id', 'TEXT'],
    ['device_bound_at', 'TEXT'],
  ]) {
    if (!ucols.includes(col)) db.exec(`ALTER TABLE users ADD COLUMN ${col} ${type}`);
  }
}

const seeded = db.prepare(`SELECT value FROM meta WHERE key = 'seeded'`).get();
if (!seeded) {
  const now = new Date().toISOString();
  db.prepare(`INSERT INTO merchants (id, name, phone, rating, verified) VALUES (1, ?, ?, ?, 1)`)
    .run('إلكترونيات القاهرة', '01001234567', 4.6);
  db.prepare(`INSERT INTO couriers (id, name, phone, rating, trips, vehicle, verified) VALUES (1, ?, ?, ?, ?, ?, 1)`)
    .run('محمد سيد', '01009876543', 4.8, 132, 'موتوسيكل');
  db.prepare(`UPDATE couriers SET plate = ? WHERE id = 1`).run('س ط ع ٤٨٢١');
  db.prepare(`INSERT INTO couriers (id, name, phone, rating, trips, vehicle, verified) VALUES (2, ?, ?, ?, ?, ?, 1)`)
    .run('أحمد فؤاد', '01007776666', 4.5, 61, 'عربية');
  db.prepare(`UPDATE couriers SET plate = ? WHERE id = 2`).run('ر ن ب ٧٧٣٤');

  const addAddr = db.prepare(`INSERT INTO pickup_addresses (merchant_id, label, address_text, is_default, lat, lng) VALUES (1, ?, ?, ?, ?, ?)`);
  addAddr.run('المحل — مدينة نصر', 'مدينة نصر، شارع عباس العقاد، برج ١٢', 1, 30.0626, 31.3310);
  addAddr.run('المخزن — العبور', 'العبور، المنطقة الصناعية، بلوك ٧', 0, 30.2134, 31.4719);

  const addCust = db.prepare(`INSERT INTO customers (merchant_id, name, phone, address_text, building, landmark, note, lat, lng) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)`);
  addCust.run('سارة عبد الله', '01011112222', 'المعادي، شارع ٩، عمارة ٤', 'الدور ٢، شقة ٥', 'جنب صيدلية العزبي', 'الاتصال قبل الوصول', 29.9602, 31.2569);
  addCust.run('كريم منير', '01033334444', 'مدينة نصر، شارع مصطفى النحاس', 'عمارة ٢٢، الدور ٤', 'أمام مسجد النور', '', 30.0588, 31.3530);
  addCust.run('هدى فتحي', '01055556666', 'التجمع الخامس، شارع التسعين', 'فيلا ١٥', 'بوابة ٣', '', 30.0067, 31.4290);
  addCust.run('مصطفى الجندي', '01122334455', 'شبرا، شارع شبرا الرئيسي، عمارة ٤١', 'الدور ٣', 'أمام محطة المترو', '', 30.1285, 31.2422);
  addCust.run('دينا سمير', '01233445566', 'الهرم، شارع فيصل، عمارة ١٢', 'الدور ٢', 'جنب صيدلية النور', 'الاتصال قبل الوصول', 29.9977, 31.1735);
  addCust.run('عمر خالد', '01066778811', 'مدينتي، الحي الأول، فيلا ٢٢', 'بوابة ٢', '', '', 30.0866, 31.6079);
  addCust.run('ياسمين فؤاد', '01277889922', 'العبور، الحي الثامن، عمارة ٧', 'الدور ١', 'أمام مسجد الرحمة', '', 30.2134, 31.4719);
  addCust.run('شريف عادل', '01099887733', 'المقطم، الهضبة الوسطى، عمارة ٩', 'الدور ٥', '', '', 30.0123, 31.2847);

  // التسلسل بيبدأ من ٢٢٦ زي مثال الوثيقة (TW-1-226) — غيّره من هنا لو عايز تبدأ من ١
  db.prepare(`INSERT INTO meta (key, value) VALUES ('seq', '226')`).run();
  db.prepare(`INSERT INTO meta (key, value) VALUES ('seeded', ?)`).run(now);
}

db.prepare(`CREATE TABLE IF NOT EXISTS merchant_docs (
  id INTEGER PRIMARY KEY,
  merchant_id INTEGER NOT NULL,
  shop_name TEXT,
  phone TEXT,
  national_id TEXT,
  selfie TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  reason TEXT,
  submitted_at TEXT NOT NULL,
  reviewed_at TEXT
)`).run();

const userSeeded = db.prepare(`SELECT COUNT(*) AS n FROM users`).get().n > 0;
if (!userSeeded) {
// حسابات الدخول التجريبية (باسورد 123456) — التاجر والمندوب اللي في الشريحة الأولى
const now2 = new Date().toISOString();
db.prepare(`INSERT INTO users (id, role, name, phone, password_hash, shop_name, work_area, status, created_at) VALUES (1, 'merchant', ?, '01001234567', ?, ?, ?, 'active', ?)`)
  .run('إلكترونيات القاهرة', DEMO_HASH, 'إلكترونيات القاهرة', 'مدينة نصر', now2);
db.prepare(`INSERT INTO users (id, role, name, phone, password_hash, work_area, status, created_at) VALUES (2, 'courier', ?, '01009876543', ?, ?, 'active', ?)`)
  .run('محمد سيد', DEMO_HASH, 'مدينة نصر', now2);
db.prepare(`UPDATE merchants SET user_id = 1 WHERE id = 1`).run();
db.prepare(`UPDATE couriers SET user_id = 2 WHERE id = 1`).run();
db.prepare(`INSERT INTO users (id, role, name, phone, password_hash, work_area, status, created_at) VALUES (3, 'courier', ?, '01007776666', ?, ?, 'active', ?)`)
  .run('أحمد فؤاد', DEMO_HASH, 'الجيزة', now2);
db.prepare(`UPDATE couriers SET user_id = 3 WHERE id = 2`).run();
// مندوب تالت لسه مستني توثيق — بيظهر في طابور A4 من غير ما يقفل حساب مندوب شغّال
db.prepare(`INSERT INTO couriers (id, name, phone, rating, trips, vehicle, verified) VALUES (3, ?, ?, ?, ?, ?, 0)`)
  .run('خالد مصطفى', '01005554444', 0, 0, 'موتوسيكل');
db.prepare(`INSERT INTO users (id, role, name, phone, password_hash, work_area, status, created_at) VALUES (4, 'courier', ?, '01005554444', ?, ?, 'pending_docs', ?)`)
  .run('خالد مصطفى', DEMO_HASH, 'المعادي', now2);
db.prepare(`UPDATE couriers SET user_id = 4 WHERE id = 3`).run();
db.prepare(`INSERT INTO user_settings (user_id, lang, notify_offers, notify_negotiation, notify_settlements, notify_news) VALUES (4, 'ar', 1, 1, 1, 1)`).run();
db.prepare(`INSERT INTO wallets (user_id, role, balance, locked) VALUES (4, 'courier', 0, 0)`).run();

db.prepare(`INSERT INTO user_settings (user_id, lang, notify_offers, notify_negotiation, notify_settlements, notify_news) VALUES (3, 'ar', 1, 1, 1, 1)`).run();
db.prepare(`INSERT INTO wallets (user_id, role, balance, locked) VALUES (3, 'courier', 1200, 0)`).run();

  // مندوب موقوف (قرار ١٢٥) — عشان شاشة «موقوف + السبب والمدة» تبان في الديمو
  db.prepare(`INSERT INTO couriers (id, name, phone, rating, trips, vehicle, verified) VALUES (4, ?, ?, ?, ?, ?, 1)`)
    .run('حسن علي', '01004443322', 4.2, 47, 'موتوسيكل');
  db.prepare(`INSERT INTO users (id, role, name, phone, password_hash, work_area, status, created_at, penalty_type, penalty_reason, penalty_until) VALUES (7, 'courier', ?, '01004443322', ?, ?, 'active', ?, 'suspend', ?, ?)`)
    .run('حسن علي', DEMO_HASH, 'الجيزة', now2, 'تأخير متكرر عن مواعيد التسليم', new Date(Date.now() + 7 * 86400000).toISOString());
  db.prepare(`UPDATE couriers SET user_id = 7 WHERE id = 4`).run();
  db.prepare(`INSERT INTO user_settings (user_id, lang, notify_offers, notify_negotiation, notify_settlements, notify_news) VALUES (7, 'ar', 1, 1, 1, 1)`).run();
  db.prepare(`INSERT INTO wallets (user_id, role, balance, locked) VALUES (7, 'courier', 640, 0)`).run();

  // حسابات الأدمن: دعم فني + مدير (قرار ١٣٧/١٤٢) — الباسورد 123456
  db.prepare(`INSERT INTO users (id, role, name, phone, password_hash, status, created_at, admin_role) VALUES (5, 'support', ?, '01000000001', ?, 'active', ?, 'support')`)
    .run('منى الدعم الفني', DEMO_HASH, now2);
  db.prepare(`INSERT INTO users (id, role, name, phone, password_hash, status, created_at, admin_role) VALUES (6, 'support', ?, '01000000002', ?, 'active', ?, 'manager')`)
    .run('طارق المدير', DEMO_HASH, now2);
  db.prepare(`INSERT INTO user_settings (user_id, lang, notify_offers, notify_negotiation, notify_settlements, notify_news) VALUES (5, 'ar', 1, 1, 1, 1)`).run();
  db.prepare(`INSERT INTO user_settings (user_id, lang, notify_offers, notify_negotiation, notify_settlements, notify_news) VALUES (6, 'ar', 1, 1, 1, 1)`).run();

  db.prepare(`INSERT INTO user_settings (user_id, lang, notify_offers, notify_negotiation, notify_settlements, notify_news) VALUES (1, 'ar', 1, 1, 1, 1)`).run();
  db.prepare(`INSERT INTO user_settings (user_id, lang, notify_offers, notify_negotiation, notify_settlements, notify_news) VALUES (2, 'ar', 1, 1, 1, 1)`).run();
  db.prepare(`INSERT INTO wallets (user_id, role, balance, locked) VALUES (1, 'merchant', 2500, 0)`).run();
  db.prepare(`INSERT INTO wallets (user_id, role, balance, locked) VALUES (2, 'courier', 3000, 0)`).run();
  db.prepare(`UPDATE merchants SET user_id = 1 WHERE id = 1`).run();
  db.prepare(`UPDATE couriers SET user_id = 2 WHERE id = 1`).run();
}

{
  const cols = db.prepare('PRAGMA table_info(merchant_docs)').all().map((c) => c.name);
  if (!cols.includes('national_id_back')) db.exec('ALTER TABLE merchant_docs ADD COLUMN national_id_back TEXT');
}

// ---------------------------------------------------------------------------
// البيانات التجريبية الكاملة (أوردرات بكل الحالات + مستندات + إشعارات)
// بتتزرع أول تشغيل، أو لو الجدول فاضي، أو لما حد يضغط «إعادة ضبط البيانات التجريبية».
// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// جداول كانت بتتعمل في server.js بعد الزرع — مكانها هنا قبل الزرع (قاعدة: مفيش جدول بعد الزرع)
// ---------------------------------------------------------------------------
db.exec(`
CREATE TABLE IF NOT EXISTS platform_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  apply_mode TEXT NOT NULL DEFAULT 'now',
  apply_at TEXT,
  updated_at TEXT NOT NULL,
  updated_by TEXT
);

CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY,
  at TEXT NOT NULL,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  target_type TEXT,
  target_id INTEGER,
  before_value TEXT,
  after_value TEXT,
  note TEXT
);

-- بند ٢٦٠: رسايل المستلم على واتساب (لينك التتبع + أرقام المندوب والتاجر) — سجل كل رسالة وحالتها
CREATE TABLE IF NOT EXISTS outbound_messages (
  id INTEGER PRIMARY KEY,
  order_id INTEGER,
  channel TEXT NOT NULL,
  to_phone TEXT NOT NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL,
  provider_id TEXT,
  error TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS order_messages (
  id INTEGER PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  sender TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'text',
  body TEXT NOT NULL,
  masked INTEGER NOT NULL DEFAULT 0,
  at TEXT NOT NULL
);

-- أكواد الخصم والحملات (A13): الإدارة + التطبيق على أجرة الأوردر وقت النشر
CREATE TABLE IF NOT EXISTS discount_codes (
  id INTEGER PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL DEFAULT 'percent',
  value REAL NOT NULL DEFAULT 0,
  min_order REAL NOT NULL DEFAULT 0,
  max_uses INTEGER NOT NULL DEFAULT 0,
  used INTEGER NOT NULL DEFAULT 0,
  expires_at TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  note TEXT,
  created_by TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT
);

-- اشتراكات إشعارات الويب (Web Push): صف لكل جهاز/متصفح مسجّل للمستخدم
CREATE TABLE IF NOT EXISTS push_subs (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  ua TEXT,
  created_at TEXT NOT NULL,
  last_ok_at TEXT,
  fail_count INTEGER NOT NULL DEFAULT 0
);

-- مفاتيح VAPID بتتولد مرة واحدة على السيرفر وبتتحفظ هنا
CREATE TABLE IF NOT EXISTS vapid_keys (
  id INTEGER PRIMARY KEY,
  public_key TEXT NOT NULL,
  private_jwk TEXT NOT NULL,
  created_at TEXT NOT NULL
);
`);

// ---------------------------------------------------------------------------
// ضمان الأعمدة قبل الزرع: أي عمود بيتكتب في seed لازم يكون موجود هنا.
// (الديبلاي بيبني الداتا من الصفر، فأي عمود ناقص بيكسر الإقلاع.)
// ---------------------------------------------------------------------------
{
  const ensure = (table, col, type) => {
    const cols = db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
    if (!cols.includes(col)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${type}`);
  };
  for (const [col, type] of [
    ['tracking_token', 'TEXT'],
    ['return_code', 'TEXT'],
    ['guaranteed', 'INTEGER NOT NULL DEFAULT 0'],
    ['insurance_cost', 'REAL NOT NULL DEFAULT 0'],
    ['discount_code', 'TEXT'],
    ['discount_amount', 'REAL NOT NULL DEFAULT 0'],
    ['fare_before_discount', 'REAL'],
    ['locked_amount', 'REAL NOT NULL DEFAULT 0'],
    ['arrived_at', 'TEXT'],
    ['call_attempts', 'INTEGER NOT NULL DEFAULT 0'],
    ['no_code_near', 'INTEGER NOT NULL DEFAULT 0'],
    ['pickup_photo', 'TEXT'],
    ['priority', 'INTEGER NOT NULL DEFAULT 0'],
    ['problem_text', 'TEXT'],
    ['photo_path', 'TEXT'],
    ['signature', 'TEXT'],
  ]) {
    ensure('orders', col, type);
  }
  for (const [col, type] of [
    ['admin_role', 'TEXT'],
    ['bell_seen_at', 'TEXT'],
  ]) {
    ensure('users', col, type);
  }
  for (const [col, type] of [
    ['loser', 'TEXT'],
    ['assigned_to', 'INTEGER'],
    ['assigned_role', 'TEXT'],
    ['resolved_at', 'TEXT'],
    ['decision', 'TEXT'],
  ]) {
    ensure('disputes', col, type);
  }
  for (const [col, type] of [
    ['penalty_type', 'TEXT'],
    ['penalty_reason', 'TEXT'],
    ['penalty_until', 'TEXT'],
    ['admin_role', 'TEXT'],
  ]) {
    ensure('users', col, type);
  }
  for (const [col, type] of [
    ['user_id', 'INTEGER'],
    ['verified', 'INTEGER NOT NULL DEFAULT 0'],
  ]) {
    ensure('couriers', col, type);
    ensure('merchants', col, type === 'INTEGER NOT NULL DEFAULT 0' ? 'INTEGER' : type);
  }
  ensure('notifications', 'deleted_at', 'TEXT');
  ensure('notifications', 'read_at', 'TEXT');
}

const { seedDemo } = require('./seed');
{
  const orderCount = db.prepare(`SELECT COUNT(*) AS n FROM orders`).get().n;
  if (orderCount === 0) {
    try {
      const info = seedDemo(db);
      console.log(`  البيانات التجريبية اتزرعت: ${info.orders} أوردر`);
    } catch (e) {
      // قاعدة: فشل الزرع بيفشل الإقلاع — البيلد اللي بيقوم بداتا ناقصة أسوأ من بيلد واقف
      console.error('  خطأ فادح: زرع البيانات التجريبية فشل:', e.message);
      console.error(e.stack);
      throw e;
    }
  }
}

module.exports = { db, DB_PATH, seedDemo };
