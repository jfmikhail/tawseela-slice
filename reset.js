'use strict';
// مسح قاعدة البيانات والبدء من جديد
const fs = require('node:fs');
const path = require('node:path');

const dataDir = path.join(__dirname, 'data');
for (const f of ['tawseela.db', 'tawseela.db-wal', 'tawseela.db-shm']) {
  const p = path.join(dataDir, f);
  if (fs.existsSync(p)) {
    fs.unlinkSync(p);
    console.log('اتمسح: ' + f);
  }
}
console.log('تمام — شغّل npm start تاني وهتبدأ من الأول.');
