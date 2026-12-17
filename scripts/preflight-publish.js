'use strict';
// فحص preflight: أول نشر أوردر بعد إعادة ضبط البيانات التجريبية لازم ينجح (مفيش تصادم أرقام)
const B = process.env.BASE || 'http://127.0.0.1:3000';

async function login(phone) {
  const r = await fetch(`${B}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ phone, password: '123456' }),
  });
  const cookie = (r.headers.get('set-cookie') || '').split(';')[0];
  if (!r.ok || !cookie) throw new Error('الدخول فشل: ' + (await r.text()).slice(0, 120));
  return cookie;
}

async function post(path, body, cookie) {
  const r = await fetch(`${B}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie },
    body: JSON.stringify(body || {}),
  });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}

const order = {
  shipment_type: 'طرد',
  pickup_address: 'اختبار الفحص',
  pickup_lat: 30.0626,
  pickup_lng: 31.331,
  drop_name: 'اختبار الفحص',
  drop_phone: '01011112222',
  drop_address: 'اختبار الفحص',
  drop_lat: 30.05,
  drop_lng: 31.3,
  payment_status: 'cod',
  price_override: 100,
};

(async () => {
  const cookie = await login('01001234567');
  let bad = 0;
  for (const round of [1, 2]) {
    await post('/api/reset', {}, cookie);
    const r = await post('/api/orders', order, cookie);
    const num = r.body && r.body.order && r.body.order.number;
    const ok = (r.status === 200 || r.status === 201) && /^TW-1-\d+$/.test(String(num));
    if (!ok) bad++;
    console.log(`   ${ok ? '✓' : '✗'} نشر بعد إعادة الضبط (مرة ${round}): ${ok ? num : r.status + ' ' + JSON.stringify(r.body).slice(0, 120)}`);
  }
  // نسيب الداتا نضيفة بعد الفحص: إعادة ضبط أخيرة
  await post('/api/reset', {}, cookie);
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.log('   ✗ ' + e.message);
  process.exit(1);
});
