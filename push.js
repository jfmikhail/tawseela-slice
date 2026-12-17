'use strict';
// توصيلة — إشعارات الويب (Web Push) من غير أي حزمة خارجية.
// كل الكريبتو على node:crypto: مفاتيح VAPID (ES256 JWT) + تشفير الحِمل (RFC 8291 / aes128gcm).
// البند من الوثيقة: push بيوصل والتطبيق مقفول (قرار ١١٣/١٥١/١٥٥) — على الويب.
// ملاحظة: push جوه تطبيق الأندرويد (APK) محتاج FCM وده بره نطاق الشريحة.

const crypto = require('node:crypto');
const https = require('node:https');
const { db } = require('./db');

const nowIso = () => new Date().toISOString();
const SUBJECT = process.env.VAPID_SUBJECT || 'mailto:ops@tawseela.app';

// ------------------------------------------------------------------ base64url
function b64url(buf) {
  return Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function unb64url(str) {
  let s = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  return Buffer.from(s, 'base64');
}

// ------------------------------------------------------------------ VAPID keys
// المفاتيح بتتولد على السيرفر أول تشغيل وبتتحفظ في vapid_keys (مجانية، مفيش حساب).
let cached = null;
function vapid() {
  if (cached) return cached;
  let row = db.prepare(`SELECT * FROM vapid_keys ORDER BY id LIMIT 1`).get();
  if (!row) {
    const { privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
    const jwk = privateKey.export({ format: 'jwk' });
    // jwk.x / jwk.y أصلاً base64url — بنخزنهم زي ما هما
    db.prepare(`INSERT INTO vapid_keys (public_key, private_jwk, created_at) VALUES (?, ?, ?)`).run(
      jwk.x + '|' + jwk.y,
      JSON.stringify(jwk),
      nowIso()
    );
    row = db.prepare(`SELECT * FROM vapid_keys ORDER BY id LIMIT 1`).get();
  }
  const [x, y] = String(row.public_key).split('|');
  const raw = Buffer.concat([Buffer.from([4]), unb64url(x), unb64url(y)]); // uncompressed point
  cached = {
    publicRaw: raw,
    publicB64: b64url(raw),
    privateKey: crypto.createPrivateKey({ key: JSON.parse(row.private_jwk), format: 'jwk' }),
  };
  return cached;
}

function publicKey() {
  return vapid().publicB64;
}

// JWT للـVAPID (ES256) — aud = أصل الـendpoint، وصلاحية ١٢ ساعة
function vapidJwt(audience) {
  const v = vapid();
  const header = b64url(Buffer.from(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const payload = b64url(
    Buffer.from(JSON.stringify({ aud: audience, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: SUBJECT }))
  );
  const input = header + '.' + payload;
  const sig = crypto.sign('sha256', Buffer.from(input), { key: v.privateKey, dsaEncoding: 'ieee-p1363' });
  return input + '.' + b64url(sig);
}

// ------------------------------------------------------------------ التشفير
const hkdfExtract = (salt, ikm) => crypto.createHmac('sha256', salt).update(ikm).digest();
function hkdfExpand(prk, info, len) {
  const t = crypto.createHmac('sha256', prk).update(Buffer.concat([info, Buffer.from([1])])).digest();
  return t.subarray(0, len);
}

// تشفير الحِمل لأجهزة المتصفح: RFC 8291 (aes128gcm)
function encryptPayload(payloadBuf, p256dhB64, authB64) {
  const uaPub = unb64url(p256dhB64);
  const authSecret = unb64url(authB64);
  const eph = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const ephJwk = eph.publicKey.export({ format: 'jwk' });
  const asPub = Buffer.concat([Buffer.from([4]), unb64url(ephJwk.x), unb64url(ephJwk.y)]);

  const uaKey = crypto.createPublicKey({
    key: { kty: 'EC', crv: 'P-256', x: b64url(uaPub.subarray(1, 33)), y: b64url(uaPub.subarray(33, 65)) },
    format: 'jwk',
  });
  const shared = crypto.diffieHellman({ privateKey: eph.privateKey, publicKey: uaKey });

  const prkKey = hkdfExtract(authSecret, shared);
  const ikm = hkdfExpand(
    prkKey,
    Buffer.concat([Buffer.from('WebPush: info\0', 'utf8'), uaPub, asPub]),
    32
  );
  const salt = crypto.randomBytes(16);
  const prk = hkdfExtract(salt, ikm);
  const cek = hkdfExpand(prk, Buffer.from('Content-Encoding: aes128gcm\0', 'utf8'), 16);
  const nonce = hkdfExpand(prk, Buffer.from('Content-Encoding: nonce\0', 'utf8'), 12);

  const plain = Buffer.concat([payloadBuf, Buffer.from([2])]); // 0x02 = آخر سجل
  const cipher = crypto.createCipheriv('aes-128-gcm', cek, nonce);
  const ct = Buffer.concat([cipher.update(plain), cipher.final(), cipher.getAuthTag()]);

  const rs = Buffer.alloc(4);
  rs.writeUInt32BE(4096, 0);
  const header = Buffer.concat([salt, rs, Buffer.from([asPub.length]), asPub]);
  return Buffer.concat([header, ct]);
}

// ------------------------------------------------------------------ الاشتراكات
function subscribe(userId, sub, ua) {
  if (!userId || !sub || !sub.endpoint || !sub.keys || !sub.keys.p256dh || !sub.keys.auth) {
    throw new Error('اشتراك الإشعارات ناقص');
  }
  const existing = db.prepare(`SELECT id FROM push_subs WHERE endpoint = ?`).get(sub.endpoint);
  if (existing) {
    db.prepare(`UPDATE push_subs SET user_id = ?, p256dh = ?, auth = ?, ua = ?, fail_count = 0 WHERE id = ?`).run(
      userId,
      sub.keys.p256dh,
      sub.keys.auth,
      ua || null,
      existing.id
    );
    return existing.id;
  }
  const info = db
    .prepare(`INSERT INTO push_subs (user_id, endpoint, p256dh, auth, ua, created_at) VALUES (?, ?, ?, ?, ?, ?)`)
    .run(userId, sub.endpoint, sub.keys.p256dh, sub.keys.auth, ua || null, nowIso());
  return Number(info.lastInsertRowid);
}

function unsubscribe(endpoint) {
  if (!endpoint) return 0;
  return Number(db.prepare(`DELETE FROM push_subs WHERE endpoint = ?`).run(endpoint).changes || 0);
}

function countFor(userId) {
  return db.prepare(`SELECT COUNT(*) AS c FROM push_subs WHERE user_id = ?`).get(userId).c;
}

// إرسال لاشتراك واحد — بيرجع {ok, status}، وبيشيل الاشتراك لو الخدمة قالت إنه ميت (404/410)
function sendOne(row, payloadBuf) {
  return new Promise((resolve) => {
    let body;
    try {
      body = encryptPayload(payloadBuf, row.p256dh, row.auth);
    } catch (e) {
      return resolve({ ok: false, status: 0, error: 'تشفير فشل: ' + e.message });
    }
    let u;
    try {
      u = new URL(row.endpoint);
    } catch (e) {
      unsubscribe(row.endpoint);
      return resolve({ ok: false, status: 0, error: 'endpoint غير صالح' });
    }
    const req = https.request(
      {
        method: 'POST',
        hostname: u.hostname,
        path: u.pathname + u.search,
        port: u.port || 443,
        headers: {
          'Content-Type': 'application/octet-stream',
          'Content-Encoding': 'aes128gcm',
          'Content-Length': body.length,
          TTL: '86400',
          Urgency: 'high',
          Authorization: `vapid t=${vapidJwt(u.origin)}, k=${vapid().publicB64}`,
        },
      },
      (res) => {
        let text = '';
        res.on('data', (d) => (text += d));
        res.on('end', () => {
          const st = res.statusCode || 0;
          if (st === 404 || st === 410) {
            unsubscribe(row.endpoint); // اشتراك منتهي أو مرفوض → يتشال تلقائيًا
            return resolve({ ok: false, status: st, removed: true });
          }
          if (st >= 200 && st < 300) {
            db.prepare(`UPDATE push_subs SET last_ok_at = ?, fail_count = 0 WHERE id = ?`).run(nowIso(), row.id);
            return resolve({ ok: true, status: st });
          }
          db.prepare(`UPDATE push_subs SET fail_count = fail_count + 1 WHERE id = ?`).run(row.id);
          resolve({ ok: false, status: st, error: text.slice(0, 200) });
        });
      }
    );
    req.on('error', (e) => {
      db.prepare(`UPDATE push_subs SET fail_count = fail_count + 1 WHERE id = ?`).run(row.id);
      resolve({ ok: false, status: 0, error: e.message });
    });
    req.setTimeout(8000, () => {
      req.destroy(new Error('timeout'));
    });
    req.end(body);
  });
}

// إرسال لكل أجهزة مستخدم — fire & forget: الإشعار الداخلي اتحفظ خلاص، فشل الـpush مايكسرش الطلب
async function sendToUser(userId, data) {
  try {
    if (!userId) return { sent: 0 };
    const rows = db.prepare(`SELECT * FROM push_subs WHERE user_id = ?`).all(userId);
    if (!rows.length) return { sent: 0 };
    const payload = Buffer.from(
      JSON.stringify({
        title: data.title || 'توصيلة',
        body: data.body || '',
        url: data.url || '/',
        tag: data.tag || 'tawseela',
      })
    );
    const results = await Promise.all(rows.map((r) => sendOne(r, payload)));
    return { sent: results.filter((r) => r.ok).length, results };
  } catch (e) {
    return { sent: 0, error: e.message };
  }
}

function sendToUsers(userIds, data) {
  for (const id of userIds || []) sendToUser(id, data).catch(() => {});
}

module.exports = {
  publicKey,
  vapidJwt,
  encryptPayload,
  subscribe,
  unsubscribe,
  countFor,
  sendToUser,
  sendToUsers,
  _b64url: b64url,
  _unb64url: unb64url,
};
