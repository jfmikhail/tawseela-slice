'use strict';
// توصيلة — الدخول والتسجيل والتوثيق (الشريحة ٢)
// ملاحظة: OTP هنا محاكاة محلية — الكود بيرجع في الرد وبيتعرض على الشاشة بدل واتساب.
const crypto = require('node:crypto');
const { db } = require('./db');

const nowIso = () => new Date().toISOString();

function hash(pw) {
  return crypto.createHash('sha256').update('tawseela:' + pw).digest('hex');
}

function newToken() {
  return crypto.randomBytes(24).toString('hex');
}

function newOtp() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function publicUser(u) {
  if (!u) return null;
  return {
    id: u.id,
    role: u.role,
    name: u.name,
    phone: u.phone,
    shop_name: u.shop_name,
    work_area: u.work_area,
    status: u.status,
  };
}

function parseCookies(req) {
  const raw = req.headers.cookie || '';
  const out = {};
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function currentUser(req) {
  const token = parseCookies(req).sid;
  if (!token) return null;
  const s = db.prepare(`SELECT * FROM sessions WHERE token = ?`).get(token);
  if (!s) return null;
  return db.prepare(`SELECT * FROM users WHERE id = ?`).get(s.user_id) || null;
}

function sessionCookie(token) {
  return `sid=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000`;
}

function createSession(userId) {
  const token = newToken();
  db.prepare(`INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)`).run(token, userId, nowIso());
  return token;
}

function createOtp(phone, purpose) {
  const code = newOtp();
  const expires = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  db.prepare(`INSERT INTO otp_codes (phone, code, purpose, expires_at, created_at) VALUES (?, ?, ?, ?, ?)`)
    .run(phone, code, purpose, expires, nowIso());
  return code;
}

function checkOtp(phone, code, purpose) {
  const row = db
    .prepare(`SELECT * FROM otp_codes WHERE phone = ? AND code = ? AND purpose = ? AND used = 0 ORDER BY id DESC LIMIT 1`)
    .get(phone, String(code).trim(), purpose);
  if (!row) return false;
  if (row.expires_at < nowIso()) return false;
  db.prepare(`UPDATE otp_codes SET used = 1 WHERE id = ?`).run(row.id);
  return true;
}

function courierOf(userId) {
  return db.prepare(`SELECT * FROM couriers WHERE user_id = ?`).get(userId) || null;
}

function merchantOf(userId) {
  return db.prepare(`SELECT * FROM merchants WHERE user_id = ?`).get(userId) || null;
}

function saveDataUrl(dataUrl, prefix) {
  const m = /^data:image\/(png|jpe?g|webp);base64,(.+)$/.exec(dataUrl || '');
  if (!m) return null;
  const fs = require('node:fs');
  const path = require('node:path');
  const dir = path.join(__dirname, 'data', 'uploads');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const ext = m[1] === 'jpeg' ? 'jpg' : m[1];
  const name = `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1e4)}.${ext}`;
  fs.writeFileSync(path.join(dir, name), Buffer.from(m[2], 'base64'));
  return `/uploads/${name}`;
}

// ترجع {status, body, setCookie?} أو null لو المسار مش بتاعها
async function handle(req, res, url, readBody, sendJson) {
  const p = url.pathname;

  if (p === '/api/auth/me' && req.method === 'GET') {
    const u = currentUser(req);
    let docs = null;
    if (u && u.role === 'courier') {
      const c = courierOf(u.id);
      if (c) docs = db.prepare(`SELECT status, reason FROM courier_docs WHERE courier_id = ? ORDER BY id DESC LIMIT 1`).get(c.id) || null;
    }
    return sendJson(res, 200, {
      user: publicUser(u),
      courier: u && u.role === 'courier' ? courierOf(u.id) : null,
      merchant: u && u.role === 'merchant' ? merchantOf(u.id) : null,
      docs,
    });
  }

  if (p === '/api/auth/signup' && req.method === 'POST') {
    const b = await readBody(req);
    const role = b.role === 'courier' ? 'courier' : 'merchant';
    const name = String(b.name || '').trim();
    const phone = String(b.phone || '').trim();
    const password = String(b.password || '');
    if (!name || !phone || password.length < 6) {
      return sendJson(res, 400, { error: 'الاسم والهاتف وكلمة سر ٦ حروف على الأقل مطلوبين' });
    }
    if (db.prepare(`SELECT id FROM users WHERE phone = ?`).get(phone)) {
      return sendJson(res, 409, { error: 'الرقم ده مسجّل بالفعل — سجّل دخول' });
    }
    const info = db
      .prepare(`INSERT INTO users (role, name, phone, password_hash, shop_name, work_area, status, created_at) VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)`)
      .run(role, name, phone, hash(password), b.shop_name || null, b.work_area || null, nowIso());
    const userId = Number(info.lastInsertRowid);

    if (role === 'merchant') {
      db.prepare(`INSERT INTO merchants (name, phone, rating, verified, user_id) VALUES (?, ?, 0, 0, ?)`).run(
        b.shop_name || name,
        phone,
        userId
      );
    } else {
      db.prepare(`INSERT INTO couriers (name, phone, rating, trips, vehicle, verified, user_id) VALUES (?, ?, 0, 0, ?, 0, ?)`).run(
        name,
        phone,
        b.vehicle || 'موتوسكيل',
        userId
      );
    }

    const code = createOtp(phone, 'signup');
    return sendJson(res, 201, { ok: true, user_id: userId, otp_preview: code, simulated: true });
  }

  if (p === '/api/auth/verify' && req.method === 'POST') {
    const b = await readBody(req);
    const phone = String(b.phone || '').trim();
    const user = db.prepare(`SELECT * FROM users WHERE phone = ?`).get(phone);
    if (!user) return sendJson(res, 404, { error: 'مفيش حساب بالرقم ده' });
    if (!checkOtp(phone, b.code, 'signup')) return sendJson(res, 400, { error: 'الكود غلط أو انتهت صلاحيته' });
    const status = 'active';
    db.prepare(`UPDATE users SET status = ? WHERE id = ?`).run(status, user.id);
    if (user.role === 'merchant') db.prepare(`UPDATE merchants SET verified = 1 WHERE user_id = ?`).run(user.id);
    const token = createSession(user.id);
    res.setHeader('Set-Cookie', sessionCookie(token));
    return sendJson(res, 200, { ok: true, user: publicUser({ ...user, status }) });
  }

  if (p === '/api/auth/login' && req.method === 'POST') {
    const b = await readBody(req);
    const phone = String(b.phone || '').trim();
    const user = db.prepare(`SELECT * FROM users WHERE phone = ?`).get(phone);
    if (!user || user.password_hash !== hash(String(b.password || ''))) {
      return sendJson(res, 401, { error: 'الرقم أو كلمة السر غلط' });
    }
    const token = createSession(user.id);
    res.setHeader('Set-Cookie', sessionCookie(token));
    return sendJson(res, 200, { ok: true, user: publicUser(user) });
  }

  if (p === '/api/auth/logout' && req.method === 'POST') {
    const token = parseCookies(req).sid;
    if (token) db.prepare(`DELETE FROM sessions WHERE token = ?`).run(token);
    res.setHeader('Set-Cookie', 'sid=; Path=/; Max-Age=0');
    return sendJson(res, 200, { ok: true });
  }

  if (p === '/api/auth/forgot' && req.method === 'POST') {
    const b = await readBody(req);
    const phone = String(b.phone || '').trim();
    if (!db.prepare(`SELECT id FROM users WHERE phone = ?`).get(phone)) {
      return sendJson(res, 404, { error: 'مفيش حساب بالرقم ده' });
    }
    const code = createOtp(phone, 'reset');
    return sendJson(res, 200, { ok: true, otp_preview: code, simulated: true });
  }

  if (p === '/api/auth/reset' && req.method === 'POST') {
    const b = await readBody(req);
    const phone = String(b.phone || '').trim();
    if (String(b.password || '').length < 6) return sendJson(res, 400, { error: 'كلمة السر ٦ حروف على الأقل' });
    if (!checkOtp(phone, b.code, 'reset')) return sendJson(res, 400, { error: 'الكود غلط أو انتهت صلاحيته' });
    db.prepare(`UPDATE users SET password_hash = ? WHERE phone = ?`).run(hash(b.password), phone);
    return sendJson(res, 200, { ok: true });
  }

  if (p === '/api/courier/docs' && req.method === 'POST') {
    const u = currentUser(req);
    if (!u || u.role !== 'courier') return sendJson(res, 401, { error: 'لازم تدخل كمندوب' });
    const c = courierOf(u.id);
    if (!c) return sendJson(res, 404, { error: 'ملف المندوب مش موجود' });
    const b = await readBody(req);
    if (!b.id_front || !b.id_back || !b.selfie || !b.license || !b.vehicle_license) {
      return sendJson(res, 400, { error: 'كل المستندات الخمسة مطلوبة' });
    }
    const row = db
      .prepare(`INSERT INTO courier_docs (courier_id, id_front, id_back, selfie, license, vehicle_license, status, submitted_at) VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)`)
      .run(
        c.id,
        saveDataUrl(b.id_front, 'idfront'),
        saveDataUrl(b.id_back, 'idback'),
        saveDataUrl(b.selfie, 'selfie'),
        saveDataUrl(b.license, 'license'),
        saveDataUrl(b.vehicle_license, 'vlicense'),
        nowIso()
      );
    db.prepare(`UPDATE users SET status = 'pending_docs' WHERE id = ?`).run(u.id);
    db.prepare(`UPDATE couriers SET verified = 0 WHERE id = ?`).run(c.id);
    return sendJson(res, 201, { ok: true, doc_id: Number(row.lastInsertRowid) });
  }

  if (p === '/api/support/docs' && req.method === 'GET') {
    const rows = db
      .prepare(
        `SELECT d.*, c.name AS courier_name, c.phone AS courier_phone FROM courier_docs d JOIN couriers c ON c.id = d.courier_id WHERE d.status = 'pending' ORDER BY d.submitted_at ASC`
      )
      .all();
    return sendJson(res, 200, { queue: rows });
  }

  if (p.startsWith('/api/support/docs/') && req.method === 'POST') {
    const id = Number(p.split('/').pop());
    const b = await readBody(req);
    const doc = db.prepare(`SELECT * FROM courier_docs WHERE id = ?`).get(id);
    if (!doc) return sendJson(res, 404, { error: 'الطلب مش موجود' });
    if (b.decision === 'approve') {
      db.prepare(`UPDATE courier_docs SET status = 'approved', reviewed_at = ? WHERE id = ?`).run(nowIso(), id);
      db.prepare(`UPDATE couriers SET verified = 1 WHERE id = ?`).run(doc.courier_id);
      db.prepare(`UPDATE users SET status = 'active' WHERE id = (SELECT user_id FROM couriers WHERE id = ?)`).run(doc.courier_id);
      return sendJson(res, 200, { ok: true, status: 'approved' });
    }
    if (!String(b.reason || '').trim()) return sendJson(res, 400, { error: 'سبب الرفض إجباري' });
    db.prepare(`UPDATE courier_docs SET status = 'rejected', reason = ?, reviewed_at = ? WHERE id = ?`).run(
      String(b.reason).trim(),
      nowIso(),
      id
    );
    db.prepare(`UPDATE couriers SET verified = 0 WHERE id = ?`).run(doc.courier_id);
    db.prepare(`UPDATE users SET status = 'rejected' WHERE id = (SELECT user_id FROM couriers WHERE id = ?)`).run(doc.courier_id);
    return sendJson(res, 200, { ok: true, status: 'rejected' });
  }

  return null;
}

module.exports = { handle, currentUser, publicUser, courierOf, merchantOf, hash };
