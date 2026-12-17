#!/bin/bash
# فحص قبل أي تسليم: السيرفر لازم يقوم على داتا فاضية (زي الديبلاي على ريندر)
# الاستخدام: bash scripts/preflight.sh
set -e
cd "$(dirname "$0")/.."

echo "١) فحص صياغة الملفات"
for f in server.js db.js seed.js offers.js notify.js text.js auth.js ratings.js reset.js; do
  node --check "$f"
done
node -e "new Function(require('fs').readFileSync('public/app.js','utf8'))"

echo "٢) إقلاع على داتا فاضية"
pkill -f "node server.js" 2>/dev/null || true
sleep 0.8
rm -f data/tawseela.db data/tawseela.db-wal data/tawseela.db-shm
(setsid node server.js > /tmp/preflight.log 2>&1 < /dev/null &)
sleep 3

if grep -q "زرع البيانات التجريبية فشل" /tmp/preflight.log; then
  echo "فشل الزرع:"
  tail -20 /tmp/preflight.log
  exit 1
fi

CODE=$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3000/api/bootstrap)
echo "٣) البورت بيرد بكود $CODE"
if [ "$CODE" != "200" ]; then
  tail -20 /tmp/preflight.log
  exit 1
fi

echo "٤) تأكيد إن الداتا التجريبية اتزرعت فعلًا"
node -e '
const { db } = require("./db.js");
const q = (sql) => db.prepare(sql).get().n;
const checks = [
  ["أوردرات", "SELECT COUNT(*) AS n FROM orders", 5],
  ["رسائل شات", "SELECT COUNT(*) AS n FROM order_messages", 1],
  ["نقاط موقع", "SELECT COUNT(*) AS n FROM order_locations", 1],
  ["تذاكر مفتوحة", "SELECT COUNT(*) AS n FROM tickets WHERE status = '"'"'open'"'"'", 1],
  ["نزاع عليه أدلة", "SELECT COUNT(*) AS n FROM disputes d JOIN order_messages m ON m.order_id = d.order_id", 1],
  ["عروض منسحبة/منتهية", "SELECT COUNT(*) AS n FROM offers WHERE status IN ('"'"'expired'"'"','"'"'withdrawn'"'"')", 1],
  ["حركات محفظة", "SELECT COUNT(*) AS n FROM wallet_tx", 1],
  ["أكواد خصم", "SELECT COUNT(*) AS n FROM discount_codes", 2],
  ["أوردر مضمون منشور", "SELECT COUNT(*) AS n FROM orders WHERE status = '"'"'published'"'"' AND guaranteed = 1", 1],
  ["إشعارات", "SELECT COUNT(*) AS n FROM notifications", 1],
];
let bad = 0;
for (const [label, sql, min] of checks) {
  const n = q(sql);
  const ok = n >= min;
  if (!ok) bad++;
  console.log(`   ${ok ? "✓" : "✗"} ${label}: ${n} (المطلوب ${min}+)`);
}
process.exit(bad ? 1 : 0);
' || { echo "داتا ناقصة — البيلد مش جاهز"; exit 1; }

echo "٥) نشر أوردر بعد إعادة الضبط (تصادم أرقام الأوردر)"
node scripts/preflight-publish.js || { echo "النشر بعد إعادة الضبط فشل"; exit 1; }

echo "٦) عدّادات النظرة العامة = قايمة الطلبات الحية"
node scripts/preflight-counters.js || { echo "العدّادات مش مطابقة للقايمة"; exit 1; }

echo "تمام — البيلد جاهز للتسليم"
