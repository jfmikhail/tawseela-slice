#!/bin/bash
# فحص قبل أي تسليم: السيرفر لازم يقوم على داتا فاضية (زي الديبلاي على ريندر)
# الاستخدام: bash scripts/preflight.sh
set -e
cd "$(dirname "$0")/.."

echo "١) فحص صياغة الملفات"
node --check server.js
node --check db.js
node --check seed.js
node --check offers.js
node --check notify.js
node --check text.js
node --check public/app.js 2>/dev/null || node -e "new Function(require('fs').readFileSync('public/app.js','utf8'))"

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
echo "تمام — البيلد جاهز للتسليم"
