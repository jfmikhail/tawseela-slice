'use strict';
// توصيلة — العروض والتفاوض (الشريحة ٣)
// القواعد من الوثيقة: عرض بسعر + زمن وصول، صالح ساعتين ثم ينسحب تلقائيًا (قرار ٦٧)،
// أقصى ٥ عروض لكل طرف على الأوردر نفسه (قرار ٢/٦٨)، وأول قبول يقفل الطلب ويسحب باقي العروض.
const { db } = require('./db');
const auth = require('./auth');
const { arabize } = require('./text');
const notifications = require('./notify');
const ratings = require('./ratings');
const geo = require('./geo');

const nowIso = () => new Date().toISOString();
const OFFER_TTL_MIN = 120;
const MAX_PER_SIDE = 5;
// بند ٢٤٧: الطلب بيفضل مفتوح للعروض أسبوع كامل ما لم يتقبل عرض
const ORDER_WINDOW_DAYS = 7;
// بند ٢٦٤: عدّاد العرض بيظهر في آخر ١٠ دقايق بس، مع إشعار في نفس اللحظة
const OFFER_COUNTDOWN_MIN = 10;

function expireStale() {
  const now = nowIso();
  // بند ٢٦٤: إشعار «فاضل ١٠ دقايق» مرة واحدة لكل عرض لسه معلّق
  const soon = db
    .prepare(
      `SELECT * FROM offers WHERE status = 'pending' AND notified_10 = 0 AND expires_at > ?
         AND expires_at <= ?`
    )
    .all(now, new Date(Date.now() + OFFER_COUNTDOWN_MIN * 60 * 1000).toISOString());
  for (const f of soon) {
    const marked = db.prepare(`UPDATE offers SET notified_10 = 1 WHERE id = ? AND notified_10 = 0`).run(f.id);
    if (!marked.changes) continue;
    const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(f.order_id);
    if (!order) continue;
    if (f.side === 'courier') {
      const c = db.prepare(`SELECT name FROM couriers WHERE id = ?`).get(f.courier_id);
      const who = c && c.name ? c.name : 'المندوب';
      notifications.notify(
        notifications.courierUserId({ courier_id: f.courier_id }),
        order.id,
        'offer',
        'فاضل ١٠ دقايق على عرضك',
        `عرضك بسعر ${f.price} ج على الأوردر ${order.number} هينسحب بعد ١٠ دقايق لو التاجر مردّش (بند ٢٦٤).`
      );
      notifications.notify(
        notifications.merchantUserId(order),
        order.id,
        'offer',
        'عرض هينسحب بعد ١٠ دقايق',
        `عرض ${who} بسعر ${f.price} ج على الأوردر ${order.number} فاضل عليه ١٠ دقايق.`
      );
    } else {
      notifications.notify(
        notifications.merchantUserId(order),
        order.id,
        'offer',
        'فاضل ١٠ دقايق على عرضك',
        `عرضك المضاد بسعر ${f.price} ج على الأوردر ${order.number} هينسحب بعد ١٠ دقايق (بند ٢٦٤).`
      );
      notifications.notify(
        notifications.courierUserId({ courier_id: f.courier_id }),
        order.id,
        'offer',
        'عرض التاجر هينسحب بعد ١٠ دقايق',
        `عرض التاجر بسعر ${f.price} ج على الأوردر ${order.number} فاضل عليه ١٠ دقايق — رد قبل ما ينسحب.`
      );
    }
  }
  const dead = db.prepare(`SELECT * FROM offers WHERE status = 'pending' AND expires_at < ?`).all(now);
  for (const f of dead) {
    // قرار ٦٧ — السحب بيتسجل مرة واحدة لكل عرض: الانتقال مشروط بالحالة، والإشعار مشروط بالانتقال.
    // كده لو الدالة اتنادت من أكتر من مسار، أو السيرفر أعاد التشغيل، مش بيتولد إشعار تاني.
    const moved = db
      .prepare(`UPDATE offers SET status = 'expired' WHERE id = ? AND status = 'pending'`)
      .run(f.id);
    if (!moved.changes) continue;
    const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(f.order_id);
    if (!order) continue;
    const c = db.prepare(`SELECT name FROM couriers WHERE id = ?`).get(f.courier_id);
    const who = c && c.name ? c.name : 'المندوب';
    if (f.side === 'courier') {
      // اسم صاحب العرض جوه النص — عشان عرضين مختلفين مايتقروش كأنهم إشعار مكرر
      notifications.notify(
        notifications.merchantUserId(order),
        order.id,
        'offer',
        'عرض انسحب',
        `عرض ${who} على الأوردر ${order.number} انسحب تلقائيًا بعد ساعتين (قرار ٦٧).`
      );
    } else {
      notifications.notify(
        notifications.merchantUserId(order),
        order.id,
        'offer',
        'عرضك انسحب',
        `عرضك المضاد على الأوردر ${order.number} انسحب تلقائيًا بعد ساعتين (قرار ٦٧).`
      );
    }
    notifications.notify(
      notifications.courierUserId({ courier_id: f.courier_id }),
      order.id,
      'offer',
      'عرضك انسحب',
      `عرضك بسعر ${f.price} ج على الأوردر ${order.number} انسحب تلقائيًا بعد ساعتين (قرار ٦٧).`
    );
  }
  expireStaleOrders();
}

// بند ٢٤٧: الطلب بيفضل مفتوح للعروض أسبوع كامل ما لم يتقبل عرض — بعد الأسبوع بيتقفل تلقائيًا
function expireStaleOrders() {
  const cutoff = new Date(Date.now() - ORDER_WINDOW_DAYS * 24 * 3600 * 1000).toISOString();
  const dead = db
    .prepare(`SELECT * FROM orders WHERE status IN ('published','offers') AND created_at < ?`)
    .all(cutoff);
  for (const o of dead) {
    const moved = db
      .prepare(`UPDATE orders SET status = 'expired', closed_at = ? WHERE id = ? AND status IN ('published','offers')`)
      .run(nowIso(), o.id);
    if (!moved.changes) continue;
    db.prepare(`UPDATE offers SET status = 'expired', decided_at = ? WHERE order_id = ? AND status = 'pending'`).run(nowIso(), o.id);
    db.prepare(`INSERT INTO order_events (order_id, at, type, actor, text) VALUES (?, ?, 'expired', 'system', ?)`).run(
      o.id,
      nowIso(),
      'الأوردر اتقفل تلقائيًا — أسبوع كامل من غير قبول أي عرض (بند ٢٤٧)'
    );
    notifications.notify(
      notifications.merchantUserId(o),
      o.id,
      'news',
      'الأوردر اتقفل — أسبوع من غير قبول',
      `الأوردر ${o.number} فضل مفتوح للعروض أسبوع كامل من غير ما حد يقبل عرض، فاتقفل تلقائيًا (بند ٢٤٧).`
    );
  }
  return dead.length;
}

// قرار ٦١: تذكير كل ١٥ دقيقة للطرف اللي مستني رد
function remindWaiting(orderId) {
  const now = Date.now();
  const rows = db
    .prepare(`SELECT * FROM offers WHERE order_id = ? AND status = 'pending'`)
    .all(orderId);
  for (const f of rows) {
    const last = f.reminded_at ? new Date(f.reminded_at).getTime() : new Date(f.created_at).getTime();
    if (now - last < 15 * 60 * 1000) continue;
    const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(orderId);
    if (!order) continue;
    if (f.side === 'courier') {
      notifications.notify(
        notifications.merchantUserId(order), order.id, 'offer', 'المندوب مستني ردك',
        `فيه عرض من المندوب على الأوردر ${order.number} مستني قرارك — العرض بينتهي بعد ساعتين من تقديمه.`
      );
    } else {
      notifications.notify(
        notifications.courierUserId({ courier_id: f.courier_id }), order.id, 'offer', 'التاجر مستني ردك',
        `فيه عرض مضاد من التاجر على الأوردر ${order.number} مستني ردك.`
      );
    }
    db.prepare(`UPDATE offers SET reminded_at = ? WHERE id = ?`).run(nowIso(), f.id);
  }
}

function offersForOrder(orderId) {
  expireStale();
  const rows = db
    .prepare(
      `SELECT o.*, c.name AS courier_name, c.trips AS courier_trips, c.vehicle AS courier_vehicle
       FROM offers o LEFT JOIN couriers c ON c.id = o.courier_id
       WHERE o.order_id = ? ORDER BY o.id DESC`
    )
    .all(orderId);
  remindWaiting(orderId);
  // تقييم المندوب من التقييمات الفعلية الظاهرة (مش العمود القديم في جدول المناديب)
  const enriched = rows.map((row) => {
    if (!row.courier_id) return { ...row, courier_rating: null };
    const r = ratings.ratingFor('courier', row.courier_id);
    const trips = Number(row.courier_trips || 0);
    const done = db
      .prepare(`SELECT COUNT(*) AS n FROM orders WHERE courier_id = ? AND status = 'completed'`)
      .get(row.courier_id).n;
    const assigned = db
      .prepare(`SELECT COUNT(*) AS n FROM orders WHERE courier_id = ? AND status IN ('assigned','on_way','completed','returned','pending_support')`)
      .get(row.courier_id).n;
    const completion = assigned ? Math.round((done / assigned) * 100) : 0;
    return {
      ...row,
      courier_rating: r.avg,
      courier_rating_count: r.count,
      courier_completion: completion,
      courier_new: trips < 10,
    };
  });
  // قرار ٦٦: التقييم الأعلى + نسبة الإتمام + دفعة للمندوب الجديد (أول ١٠ رحلات)
  const score = (f) =>
    (Number(f.courier_rating) || 0) * 10 +
    (Number(f.courier_completion) || 0) / 10 +
    (f.courier_new ? 3 : 0);
  return enriched.sort((a, b) => score(b) - score(a));
}

function openOfferFor(orderId) {
  expireStale();
  return db
    .prepare(`SELECT * FROM offers WHERE order_id = ? AND status = 'pending' ORDER BY id DESC LIMIT 1`)
    .get(orderId) || null;
}

function countSide(orderId, side) {
  return db.prepare(`SELECT COUNT(*) AS n FROM offers WHERE order_id = ? AND side = ? AND status != 'withdrawn'`).get(orderId, side).n;
}

function logEvent(orderId, type, actor, text) {
  db.prepare(`INSERT INTO order_events (order_id, at, type, actor, text) VALUES (?, ?, ?, ?, ?)`)
    .run(orderId, nowIso(), type, actor, arabize(text));
}

function lockGuarantee(order) {
  if (!order.guaranteed) return;
  const cw = db.prepare(`SELECT * FROM wallets WHERE user_id = (SELECT user_id FROM couriers WHERE id = ?)`).get(order.courier_id);
  if (!cw) return;
  const amount = Number(order.declared_value || 0);
  // المتاح = الرصيد ناقص المحجوز في ضمانات تانية (بند ٣٤٦)
  const available = Number(cw.balance) - Number(cw.locked || 0);
  if (available < amount) {
    // بند ٣٤٦: مش بنلغي ضمان التاجر لما رصيد المندوب مايشيلش القيمة.
    // بنسيب الحجز فاضي، والاستلام نفسه هو اللي بيتقفل لحد ما الرصيد يشيل القيمة.
    db.prepare(`UPDATE orders SET locked_amount = 0 WHERE id = ?`).run(order.id);
    if (notifications && order.courier_id) {
      notifications.notify(
        notifications.courierUserId(order),
        order.id,
        'trip',
        'رصيدك مايشيلش قيمة الطرد المضمون',
        `الأوردر ${order.number} مضمون بقيمة ${amount} ج — اشحن محفظتك قبل الاستلام.`
      );
    }
    return;
  }
  db.prepare(`UPDATE orders SET locked_amount = ? WHERE id = ?`).run(amount, order.id);
  db.prepare(`UPDATE wallets SET balance = balance - ?, locked = locked + ? WHERE id = ?`).run(amount, amount, cw.id);
  db.prepare(`INSERT INTO wallet_tx (wallet_id, order_id, type, amount, direction, note, at) VALUES (?, ?, 'lock', ?, 'out', ?, ?)`)
    .run(cw.id, order.id, amount, 'حجز قيمة الطرد للأوردر المضمون', new Date().toISOString());
}

// بند ٢٥١: ضلع المندوب←التاجر بيتحسب مرة واحدة وقت التعيين (Mapbox) — بموقع المندوب لو معروف
function recordLeg1(orderId, courierPos) {
  const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(orderId);
  if (!order || order.geo_leg1_km != null) return;
  const from = courierPos && courierPos.lat != null ? courierPos : { lat: order.pickup_lat, lng: order.pickup_lng };
  geo.courierToMerchant(from, { lat: order.pickup_lat, lng: order.pickup_lng }).then((leg) => {
    if (!leg) return;
    db.prepare(`UPDATE orders SET geo_leg1_km = ?, geo_leg1_min = ?, geo_engine = COALESCE(geo_engine, ?) WHERE id = ?`).run(
      leg.km,
      leg.min,
      leg.engine,
      orderId
    );
  });
}

function assignOrder(order, offer, agreedPrice) {
  db.prepare(`UPDATE orders SET status = 'assigned', courier_id = ?, agreed_price = ?, accepted_at = ? WHERE id = ?`)
    .run(offer.courier_id, agreedPrice, nowIso(), order.id);
  db.prepare(`UPDATE offers SET status = 'accepted', decided_at = ? WHERE id = ?`).run(nowIso(), offer.id);
  db.prepare(`UPDATE offers SET status = 'withdrawn', decided_at = ? WHERE order_id = ? AND status = 'pending' AND id != ?`)
    .run(nowIso(), order.id, offer.id);
  lockGuarantee({ ...order, courier_id: offer.courier_id });
}

async function handle(req, res, url, readBody, sendJson) {
  const p = url.pathname;

  // عروض أوردر معيّن
  if (req.method === 'GET' && /^\/api\/orders\/\d+\/offers$/.test(p)) {
    const id = Number(p.split('/')[3]);
    const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(id);
    if (!order) return sendJson(res, 404, { error: 'الأوردر مش موجود' });
    return sendJson(res, 200, { offers: offersForOrder(id), open: openOfferFor(id) });
  }

  // مندوب يقدّم عرض
  if (req.method === 'POST' && /^\/api\/orders\/\d+\/offers$/.test(p)) {
    const me = auth.currentUser(req);
    if (!me || me.role !== 'courier') return sendJson(res, 401, { error: 'لازم تدخل كمندوب' });
    const c = auth.courierOf(me.id);
    if (!c || !c.verified) return sendJson(res, 403, { error: 'لازم توثيق المندوب قبل تقديم عرض (قرار ١٠٠)' });
    // قرار ١٢٥: الموقوف/المحظور مابيقدّمش عروض جديدة — الأوردر اللي في إيده بيكمله عادي
    const pen = auth.penaltyOf ? auth.penaltyOf(me.id) : null;
    if (pen && pen.penalty_type === 'ban') {
      return sendJson(res, 403, { error: 'حسابك محظور — كلّم الدعم' });
    }
    if (pen && pen.penalty_type === 'suspend') {
      // التاريخ بيتعرض عربي-هندي زي باقي التطبيق
      const until = pen.penalty_until
        ? new Date(pen.penalty_until).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' })
        : '';
      return sendJson(res, 403, { error: `حسابك موقوف لحد ${until} — مابتعملش عروض جديدة` });
    }
    const id = Number(p.split('/')[3]);
    const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(id);
    if (!order) return sendJson(res, 404, { error: 'الأوردر مش موجود' });
    if (order.status !== 'published' && order.status !== 'offers') {
      return sendJson(res, 409, { error: 'الأوردر مش مفتوح للعروض' });
    }
    const b = await readBody(req);
    const price = Number(b.price);
    if (!price || price <= 0) return sendJson(res, 400, { error: 'السعر مطلوب' });
    if (countSide(id, 'courier') >= MAX_PER_SIDE) {
      return sendJson(res, 409, { error: 'وصلت الحد الأقصى ٥ عروض على الأوردر ده' });
    }
    const existing = db
      .prepare(`SELECT id FROM offers WHERE order_id = ? AND courier_id = ? AND side = 'courier' AND status = 'pending'`)
      .get(id, c.id);
    if (existing) return sendJson(res, 409, { error: 'عندك عرض مفتوح على الأوردر ده — استنى رد التاجر' });

    const expires = new Date(Date.now() + OFFER_TTL_MIN * 60000).toISOString();
    db.prepare(
      `INSERT INTO offers (order_id, courier_id, side, price, eta_min, note, status, created_at, expires_at) VALUES (?, ?, 'courier', ?, ?, ?, 'pending', ?, ?)`
    ).run(id, c.id, price, b.eta_min ? Number(b.eta_min) : null, b.note || null, nowIso(), expires);
    if (order.status === 'published') db.prepare(`UPDATE orders SET status = 'offers' WHERE id = ?`).run(id);
    logEvent(id, 'offer', 'courier', `${c.name} قدّم عرض بسعر ${price} ج`);
    notifications.notify(
      notifications.merchantUserId(order),
      id,
      'offer',
      'عرض جديد على أوردرك',
      `${c.name} قدّم ${price} ج${b.eta_min ? ' — وصول خلال ' + b.eta_min + ' دقيقة' : ''}. العرض صالح ساعتين.`
    );
    return sendJson(res, 201, { ok: true, offers: offersForOrder(id) });
  }

  // قبول عرض
  if (req.method === 'POST' && /^\/api\/offers\/\d+\/accept$/.test(p)) {
    const me = auth.currentUser(req);
    if (!me) return sendJson(res, 401, { error: 'لازم تسجيل دخول' });
    const offerId = Number(p.split('/')[3]);
    const offer = db.prepare(`SELECT * FROM offers WHERE id = ?`).get(offerId);
    if (!offer) return sendJson(res, 404, { error: 'العرض مش موجود' });
    expireStale();
    const fresh = db.prepare(`SELECT * FROM offers WHERE id = ?`).get(offerId);
    if (fresh.status !== 'pending') return sendJson(res, 409, { error: 'العرض مش مفتوح (اتقبل أو انتهت صلاحيته)' });
    const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(offer.order_id);
    if (!order) return sendJson(res, 404, { error: 'الأوردر مش موجود' });
    // بند ٢٥١: موقع المندوب وقت القبول لو اتبعت — بيستخدم في ضلع المندوب←التاجر
    let accBody = {};
    try {
      accBody = (await readBody(req)) || {};
    } catch (e) {
      accBody = {};
    }
    const courierPos =
      Number.isFinite(Number(accBody.lat)) && Number.isFinite(Number(accBody.lng)) && accBody.lat !== null && accBody.lng !== null
        ? { lat: Number(accBody.lat), lng: Number(accBody.lng) }
        : null;

    if (me.role === 'merchant' && offer.side === 'courier') {
      assignOrder(order, offer, offer.price);
      recordLeg1(order.id, null);
      logEvent(order.id, 'assigned', 'merchant', `التاجر قبل عرض ${offer.price} ج — الأوردر اتعيّن للمندوب`);
      notifications.notify(
        notifications.courierUserId({ courier_id: offer.courier_id }),
        order.id,
        'accept',
        'التاجر قبل عرضك',
        `الأوردر ${order.number} بقى ليك بسعر ${offer.price} ج. خد كود الاستلام من التاجر.`
      );
      return sendJson(res, 200, { ok: true, order: db.prepare(`SELECT * FROM orders WHERE id = ?`).get(order.id) });
    }
    if (me.role === 'courier' && offer.side === 'merchant') {
      const c = auth.courierOf(me.id);
      if (!c || c.id !== offer.courier_id) return sendJson(res, 403, { error: 'العرض ده مش ليك' });
      assignOrder(order, offer, offer.price);
      recordLeg1(order.id, courierPos);
      logEvent(order.id, 'assigned', 'courier', `المندوب قبل عرض التاجر ${offer.price} ج — الأوردر اتعيّن`);
      notifications.notify(
        notifications.merchantUserId(order),
        order.id,
        'accept',
        'المندوب قبل عرضك',
        `الأوردر ${order.number} اتعيّن بسعر ${offer.price} ج.`
      );
      return sendJson(res, 200, { ok: true, order: db.prepare(`SELECT * FROM orders WHERE id = ?`).get(order.id) });
    }
    return sendJson(res, 403, { error: 'مش مسموح تقبل العرض ده' });
  }

  // عرض مضاد
  if (req.method === 'POST' && /^\/api\/offers\/\d+\/counter$/.test(p)) {
    const me = auth.currentUser(req);
    if (!me) return sendJson(res, 401, { error: 'لازم تسجيل دخول' });
    const offerId = Number(p.split('/')[3]);
    const offer = db.prepare(`SELECT * FROM offers WHERE id = ?`).get(offerId);
    if (!offer) return sendJson(res, 404, { error: 'العرض مش موجود' });
    expireStale();
    if (db.prepare(`SELECT status FROM offers WHERE id = ?`).get(offerId).status !== 'pending') {
      return sendJson(res, 409, { error: 'العرض مش مفتوح' });
    }
    const b = await readBody(req);
    const price = Number(b.price);
    if (!price || price <= 0) return sendJson(res, 400, { error: 'السعر مطلوب' });

    let side, courierId;
    if (me.role === 'merchant' && offer.side === 'courier') {
      side = 'merchant';
      courierId = offer.courier_id;
    } else if (me.role === 'courier' && offer.side === 'merchant') {
      const c = auth.courierOf(me.id);
      if (!c || c.id !== offer.courier_id) return sendJson(res, 403, { error: 'العرض ده مش ليك' });
      side = 'courier';
      courierId = c.id;
    } else {
      return sendJson(res, 403, { error: 'مش مسموح تعمل عرض مضاد هنا' });
    }
    if (countSide(offer.order_id, side) >= MAX_PER_SIDE) {
      return sendJson(res, 409, { error: 'وصلت الحد الأقصى ٥ عروض على الأوردر ده' });
    }

    const expires = new Date(Date.now() + OFFER_TTL_MIN * 60000).toISOString();
    db.prepare(`UPDATE offers SET status = 'countered', decided_at = ? WHERE id = ?`).run(nowIso(), offerId);
    db.prepare(
      `INSERT INTO offers (order_id, courier_id, side, price, eta_min, note, status, parent_id, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)`
    ).run(offer.order_id, courierId, side, price, b.eta_min ? Number(b.eta_min) : null, b.note || null, offerId, nowIso(), expires);
    logEvent(offer.order_id, 'counter', side === 'merchant' ? 'merchant' : 'courier', `عرض مضاد بسعر ${price} ج`);
    const co = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(offer.order_id);
    const target = side === 'merchant' ? notifications.courierUserId({ courier_id: courierId }) : notifications.merchantUserId(co);
    notifications.notify(target, offer.order_id, 'counter', 'عرض مضاد', `عرض مضاد بسعر ${price} ج على الأوردر ${co.number}.`);
    return sendJson(res, 200, { ok: true, offers: offersForOrder(offer.order_id) });
  }

  // رفض عرض
  if (req.method === 'POST' && /^\/api\/offers\/\d+\/reject$/.test(p)) {
    const me = auth.currentUser(req);
    if (!me) return sendJson(res, 401, { error: 'لازم تسجيل دخول' });
    const offerId = Number(p.split('/')[3]);
    const offer = db.prepare(`SELECT * FROM offers WHERE id = ?`).get(offerId);
    if (!offer) return sendJson(res, 404, { error: 'العرض مش موجود' });
    db.prepare(`UPDATE offers SET status = 'rejected', decided_at = ? WHERE id = ?`).run(nowIso(), offerId);
    logEvent(offer.order_id, 'rejected', me.role, `عرض بسعر ${offer.price} ج اترفض`);
    return sendJson(res, 200, { ok: true });
  }

  return null;
}

module.exports = {
  expireStaleOrders, handle, offersForOrder, openOfferFor, lockGuarantee, recordLeg1 };
