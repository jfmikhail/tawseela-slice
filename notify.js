'use strict';
const { arabize } = require('./text');
// توصيلة — الإشعارات وتفضيلات المستخدم (الشريحة ٧)
// القواعد من الوثيقة: مركز إشعارات قايمة واحدة من غير فلتر وكل صف عليه شارة نوعه (قرار ١١٥)،
// الجرس في الشريط العلوي بعدّاد رقمي للإشعارات غير المقروءة (قرار ١٢٣ / v1.51)،
// ومفيش حذف تلقائي — المستخدم هو اللي بيمسح بإيده (ND-45).
const { db } = require('./db');
const push = require('./push');

const nowIso = () => new Date().toISOString();

// نوع الإشعار ← مفتاح التفضيل في الإعدادات
const PREF = {
  offer: 'offers',
  accept: 'offers',
  counter: 'negotiation',
  pickup: 'offers',
  delivery: 'offers',
  return: 'offers',
  dispute: 'settlements',
  settlement: 'settlements',
  news: 'news',
  rating: 'offers',
  rating_reminder: 'offers',
};

function prefsOf(userId) {
  let s = db.prepare(`SELECT * FROM user_settings WHERE user_id = ?`).get(userId);
  if (!s) {
    db.prepare(
      `INSERT INTO user_settings (user_id, lang, notify_offers, notify_negotiation, notify_settlements, notify_news) VALUES (?, 'ar', 1, 1, 1, 1)`
    ).run(userId);
    s = db.prepare(`SELECT * FROM user_settings WHERE user_id = ?`).get(userId);
  }
  return s;
}

function notify(userId, orderId, type, title, body) {
  if (!userId) return null;
  const p = prefsOf(userId);
  const key = 'notify_' + (PREF[type] || 'offers');
  if (!p[key]) return null;
  const aTitle = arabize(title);
  const aBody = body ? arabize(body) : null;
  // حماية من التكرار: نفس الإشعار لنفس المستخدم على نفس الأوردر خلال دقيقة مايتكتبش مرتين
  // (لو اتنادى من أكتر من مسار في نفس اللحظة)
  const since = new Date(Date.now() - 60 * 1000).toISOString();
  const dup = db
    .prepare(
      `SELECT id FROM notifications
       WHERE user_id = ? AND type = ? AND title = ? AND COALESCE(body,'') = ?
         AND COALESCE(order_id, 0) = COALESCE(?, 0) AND at >= ?`
    )
    .get(userId, type, aTitle, aBody || '', orderId || null, since);
  if (dup) return null;
  const info = db
    .prepare(`INSERT INTO notifications (user_id, order_id, type, title, body, at) VALUES (?, ?, ?, ?, ?, ?)`)
    .run(userId, orderId || null, type, aTitle, aBody, nowIso());
  // نفس الحدث بالظبط بيتبعت كـpush كمان (قرار ١٥٥): بيوصل والتطبيق مقفول على الويب.
  // فشل الـpush مايكسرش الطلب — الإشعار الداخلي اتحفظ خلاص.
  push.sendToUser(userId, { title: aTitle, body: aBody || '', url: '/', tag: 'tz-' + type }).catch(() => {});
  return info;
}

function merchantUserId(order) {
  const m = db.prepare(`SELECT user_id FROM merchants WHERE id = ?`).get(order.merchant_id || 1);
  return m ? m.user_id : null;
}

function courierUserId(order) {
  if (!order || !order.courier_id) return null;
  const c = db.prepare(`SELECT user_id FROM couriers WHERE id = ?`).get(order.courier_id);
  return c ? c.user_id : null;
}

function courierIdOf(userId) {
  const c = db.prepare(`SELECT id FROM couriers WHERE user_id = ?`).get(userId);
  return c ? c.id : null;
}

module.exports = { notify, prefsOf, merchantUserId, courierUserId, courierIdOf, PREF };
