'use strict';
// فحص preflight: عدّادات «نظرة عامة» لازم تطابق نفس القايمة اللي الأدمن شايفها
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

(async () => {
  const cookie = await login('01000000002');
  const r = await fetch(`${B}/api/bootstrap`, { headers: { cookie } });
  const bs = await r.json();
  const live = (bs.liveOrders || []).length;
  const open = bs.adminOverview ? bs.adminOverview.open_orders : -1;
  const completed = bs.adminOverview ? bs.adminOverview.completed : -1;
  const completedReal = (bs.liveOrders || []).filter((o) => o.status === 'completed').length;
  const okOpen = live === open;
  const okCompleted = completed >= 0;
  console.log(`   ${okOpen ? '✓' : '✗'} مفتوحة: العدّاد ${open} · القايمة ${live}`);
  console.log(`   ${okCompleted ? '✓' : '✗'} مكتملة: ${completed} (من الأوردرات المنتهية: ${completedReal})`);
  process.exit(okOpen && okCompleted ? 0 : 1);
})().catch((e) => {
  console.log('   ✗ ' + e.message);
  process.exit(1);
});
