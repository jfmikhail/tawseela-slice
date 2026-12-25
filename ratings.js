'use strict';

// رسالة خطأ آمنة: لو النص جاي من قاعدة البيانات (إنجليزي/SQL) بنستبدله برسالة عربية عامة
function safeErr(e) {
  const m = String((e && e.message) || '');
  if (!m || /constraint|SQLITE|no such|syntax error|UNIQUE|NOT NULL|FOREIGN/i.test(m)) {
    console.error('[خطأ في طلب]', m || e);
    return 'حصل خطأ — راجع البيانات وجرّب تاني';
  }
  return m;
}

// توصيلة — التقييمات (قسم ٨)
// القواعد من الوثيقة (v1.26–v1.30 + قرارات 93–97 و104 و109):
// - المستلم يقيّم المندوب والتاجر بعد التسليم من صفحة التتبع، والتاجر يقيّم المندوب بعد إغلاق الأوردر،
//   والمندوب يقيّم التاجر. المستلم مش بياخد تقييم.
// - النجوم إلزامية، الوسوم والتعليق اختياريين.
// - التقييم المتبادل (تاجر ↔ مندوب) مخفي لحد ما الطرفين يقيّموا، أو لحد ما نافذة الـ٣ أيام تقفل.
// - نافذة التقييم ٣ أيام للكل من غير استثناء + تذكير واحد بعد ٢٤ ساعة.
// - في ملف كل مستخدم التقييمات منفصلة بالاتجاه + المجمع، وعدد التقييمات جنب كل قسم.
const { db } = require('./db');
const auth = require('./auth');
const notifications = require('./notify');

const nowIso = () => new Date().toISOString();
const WINDOW_DAYS = 3;
const REMIND_AFTER_H = 24;

const TAGS = {
  'recipient>courier': ['في الميعاد', 'تعامل محترم', 'الطرد سليم', 'تواصل ممتاز'],
  'recipient>merchant': ['تغليف كويس', 'وصف مطابق', 'تجهيز سريع', 'تعامل محترم'],
  'merchant>courier': ['في الميعاد', 'الطرد سليم', 'تعامل محترم', 'تواصل ممتاز'],
  'courier>merchant': ['تجهيز سريع', 'تغليف كويس', 'تعامل محترم', 'العنوان واضح'],
};

function ratingOf(orderId, from, to) {
  return db.prepare(`SELECT * FROM ratings WHERE order_id = ? AND from_role = ? AND to_role = ?`).get(orderId, from, to);
}

function deadlineOf(order) {
  if (!order || !order.closed_at) return null;
  return new Date(new Date(order.closed_at).getTime() + WINDOW_DAYS * 86400000).toISOString();
}

function windowOpen(order) {
  const d = deadlineOf(order);
  return !!d && Date.now() < new Date(d).getTime();
}

// كشف التقييمات: الطرفين (تاجر/مندوب) مع بعض، أو أي طرف لو النافذة قفلت.
// تقييم المستلم بيتكشف على طول لأنه مالوش طرف مقابل بيقيّم.
function reveal(orderId) {
  const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(orderId);
  if (!order) return;
  const open = windowOpen(order);
  const m2c = ratingOf(orderId, 'merchant', 'courier');
  const c2m = ratingOf(orderId, 'courier', 'merchant');
  const ts = nowIso();
  const mark = (r) => {
    if (r && !r.revealed_at) db.prepare(`UPDATE ratings SET revealed_at = ? WHERE id = ?`).run(ts, r.id);
  };
  if (m2c && c2m) {
    mark(m2c);
    mark(c2m);
  } else if (!open) {
    mark(m2c);
    mark(c2m);
  }
  db.prepare(`UPDATE ratings SET revealed_at = ? WHERE order_id = ? AND from_role = 'recipient' AND revealed_at IS NULL`).run(ts, orderId);
}

// تصحيح الداتا القديمة: تقييمات العميل اتسجلت مرة باسم customer
function normaliseRoles() {
  try {
    db.prepare(`UPDATE ratings SET from_role = 'recipient' WHERE from_role = 'customer'`).run();
  } catch (e) {}
}
normaliseRoles();

function aggregate(rows) {
  if (!rows.length) return { avg: null, count: 0 };
  const sum = rows.reduce((a, r) => a + r.stars, 0);
  return { avg: Math.round((sum / rows.length) * 10) / 10, count: rows.length };
}

// ملف التقييم: منفصل بالاتجاه + المجمع (قرار ٩٥)
// «العميل» اتسجل في الداتا القديمة بالاسم customer وفي الكود recipient —
// الاتنين نفس الطرف، والمجمع بيتحسب من نفس الصفوف اللي الأجزاء بتعرضها
const CUSTOMER_ROLES = ['recipient', 'customer'];
function profileOf(toRole) {
  const rows = db.prepare(`SELECT * FROM ratings WHERE to_role = ? AND revealed_at IS NOT NULL`).all(toRole);
  const party = toRole === 'courier' ? 'merchant' : 'courier';
  const partyRows = rows.filter((r) => r.from_role === party);
  const customerRows = rows.filter((r) => CUSTOMER_ROLES.indexOf(r.from_role) >= 0);
  return {
    from_party: aggregate(partyRows),
    from_customers: aggregate(customerRows),
    combined: aggregate(partyRows.concat(customerRows)),
  };
}

// متوسط تقييم طرف معيّن (مندوب/تاجر) من التقييمات الظاهرة بس — مصدر واحد للحقيقة
function ratingFor(toRole, partyId) {
  if (!partyId) return { avg: null, count: 0 };
  const col = toRole === 'courier' ? 'courier_id' : 'merchant_id';
  const rows = db
    .prepare(
      `SELECT r.stars FROM ratings r JOIN orders o ON o.id = r.order_id
       WHERE r.to_role = ? AND r.revealed_at IS NOT NULL AND o.${col} = ?`
    )
    .all(toRole, partyId);
  return aggregate(rows);
}

function orderState(order, role) {
  // role: 'merchant' | 'courier' | 'recipient'
  reveal(order.id);
  const to = role === 'merchant' ? 'courier' : 'merchant';
  const mine = role === 'recipient' ? ratingOf(order.id, 'recipient', 'courier') : ratingOf(order.id, role, to);
  const mineMerchant = role === 'recipient' ? ratingOf(order.id, 'recipient', 'merchant') : null;
  const theirsFrom = role === 'merchant' ? 'courier' : 'merchant';
  const theirs = ratingOf(order.id, theirsFrom, role === 'merchant' ? 'merchant' : 'courier');
  const openNow = windowOpen(order);
  // المستلم عنده تقييمين (المندوب والتاجر) — النافذة بتفضل مفتوحة لحد ما يكتب الاتنين
  const canRate = !!order.closed_at && openNow && (role === 'recipient' ? !(mine && mineMerchant) : !mine);
  return {
    can_rate: canRate,
    window_open: openNow,
    mine_merchant: mineMerchant || null,
    deadline: deadlineOf(order),
    mine: mine || null,
    theirs: theirs && theirs.revealed_at ? theirs : null,
    theirs_pending: !!(theirs && !theirs.revealed_at),
    tags: TAGS[`${role}>${to}`] || TAGS['recipient>courier'],
  };
}

function saveRating(order, fromRole, toRole, b) {
  const stars = Number(b.stars);
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) throw new Error('التقييم لازم من ١ لـ ٥ نجوم');
  const comment = String(b.comment || '').trim().slice(0, 300);
  const tags = Array.isArray(b.tags) ? b.tags.filter((t) => typeof t === 'string').slice(0, 6) : [];
  db.prepare(
    `INSERT INTO ratings (order_id, from_role, to_role, stars, tags, comment, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(order.id, fromRole, toRole, stars, JSON.stringify(tags), comment || null, nowIso());
  reveal(order.id);
  const row = ratingOf(order.id, fromRole, toRole);
  if (row && row.revealed_at) {
    const target = toRole === 'courier' ? notifications.courierUserId(order) : notifications.merchantUserId(order);
    notifications.notify(target, order.id, 'rating', 'تقييم جديد على الأوردر', `حد قيّمك ${stars} ★ على الأوردر ${order.number}.`);
  }
  return row;
}

// تذكير واحد بعد ٢٤ ساعة لو الطرف ما قيّمش (قرار ٩٧)
function remind(userId, role) {
  const since = new Date(Date.now() - REMIND_AFTER_H * 3600000).toISOString();
  const until = new Date(Date.now() - WINDOW_DAYS * 86400000).toISOString();
  const rows = db
    .prepare(
      `SELECT * FROM orders WHERE status = 'completed' AND closed_at IS NOT NULL AND closed_at <= ? AND closed_at >= ?`
    )
    .all(since, until);
  const mine =
    role === 'courier'
      ? db.prepare(`SELECT id FROM couriers WHERE user_id = ?`).get(userId)
      : null;
  for (const o of rows) {
    if (role === 'courier' && (!mine || o.courier_id !== mine.id)) continue;
    if (role === 'merchant' && o.merchant_id !== 1) continue;
    const already = ratingOf(o.id, role, role === 'courier' ? 'merchant' : 'courier');
    if (already) continue;
    const sent = db
      .prepare(`SELECT id FROM notifications WHERE user_id = ? AND order_id = ? AND type = 'rating_reminder'`)
      .get(userId, o.id);
    if (sent) continue;
    notifications.notify(userId, o.id, 'rating_reminder', 'قيّم الأوردر قبل ما النافذة تقفل', `نافذة التقييم على الأوردر ${o.number} بتقفل بعد ٣ أيام من التسليم.`);
  }
}

async function handle(req, res, url, readBody, sendJson) {
  const p = url.pathname;

  if (req.method === 'GET' && p === '/api/profile') {
    return sendJson(res, 200, { merchant: profileOf('merchant'), courier: profileOf('courier') });
  }

  if (req.method === 'GET' && /^\/api\/orders\/\d+\/ratings$/.test(p)) {
    const me = auth.currentUser(req);
    if (!me) return sendJson(res, 401, { error: 'لازم تسجيل دخول' });
    const id = Number(p.split('/')[3]);
    const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(id);
    if (!order) return sendJson(res, 404, { error: 'الأوردر مش موجود' });
    const role = me.role === 'courier' ? 'courier' : 'merchant';
    return sendJson(res, 200, { state: orderState(order, role) });
  }

  if (req.method === 'POST' && /^\/api\/orders\/\d+\/rating$/.test(p)) {
    const me = auth.currentUser(req);
    if (!me) return sendJson(res, 401, { error: 'لازم تسجيل دخول' });
    const id = Number(p.split('/')[3]);
    const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(id);
    if (!order) return sendJson(res, 404, { error: 'الأوردر مش موجود' });
    if (order.status !== 'completed') return sendJson(res, 409, { error: 'التقييم بعد إغلاق الأوردر بس' });
    if (!windowOpen(order)) return sendJson(res, 409, { error: 'نافذة التقييم (٣ أيام) قفلت' });
    const role = me.role === 'courier' ? 'courier' : 'merchant';
    if (role === 'courier') {
      const c = auth.courierOf(me.id);
      if (!c || c.id !== order.courier_id) return sendJson(res, 403, { error: 'الأوردر ده مش ليك' });
    }
    const to = role === 'courier' ? 'merchant' : 'courier';
    if (ratingOf(order.id, role, to)) return sendJson(res, 409, { error: 'إنت قيّمت الأوردر ده قبل كده' });
    const b = await readBody(req);
    try {
      saveRating(order, role, to, b);
    } catch (e) {
      return sendJson(res, 400, { error: safeErr(e) });
    }
    return sendJson(res, 200, { state: orderState(order, role) });
  }

  if (req.method === 'POST' && /^\/api\/track\/[^/]+\/rating$/.test(p)) {
    const token = p.split('/')[3];
    const order = db.prepare(`SELECT * FROM orders WHERE tracking_token = ?`).get(token);
    if (!order) return sendJson(res, 404, { error: 'الرابط مش صحيح' });
    if (order.status !== 'completed') return sendJson(res, 409, { error: 'التقييم بعد التسليم بس' });
    if (!windowOpen(order)) return sendJson(res, 409, { error: 'نافذة التقييم (٣ أيام) قفلت' });
    const b = await readBody(req);
    const to = b.to === 'merchant' ? 'merchant' : 'courier';
    if (ratingOf(order.id, 'recipient', to)) return sendJson(res, 409, { error: 'قيّمت الأوردر ده قبل كده' });
    try {
      saveRating(order, 'recipient', to, b);
    } catch (e) {
      return sendJson(res, 400, { error: safeErr(e) });
    }
    return sendJson(res, 200, { ok: true, state: orderState(order, 'recipient') });
  }

  return null;
}

module.exports = { handle, profileOf, ratingFor, reveal, orderState, remind, deadlineOf, windowOpen };
