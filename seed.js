'use strict';
// بيانات تجريبية كاملة — بتتزرع أول تشغيل، وكل مرة حد يضغط «إعادة ضبط البيانات التجريبية».
// الهدف: جوزيف يفتح اللينك يلاقي التطبيق حي بكل الحالات، مش فاضي.

const { arabize } = require('./text');
const H = 3600 * 1000;
const D = 24 * H;

function seedDemo(db, opts = {}) {
  const now = Date.now();
  const at = (msAgo) => new Date(now - msAgo).toISOString();
  const code = (n) => String(n);

  // ---- مسح كل الحركة (الأوردرات وكل اللي متعلق بيها)
  db.exec(`
    DELETE FROM order_events;
    DELETE FROM offers;
    DELETE FROM tickets;
    DELETE FROM cancels;
    DELETE FROM withdrawals;
    DELETE FROM order_locations;
    DELETE FROM disputes;
    DELETE FROM ratings;
    DELETE FROM notifications;
    DELETE FROM wallet_tx;
    DELETE FROM orders;
  `);

  // ---- محافظ ثابتة البداية
  const setWallet = db.prepare(`UPDATE wallets SET balance = ?, locked = ? WHERE user_id = ? AND role = ?`);
  setWallet.run(3250, 0, 1, 'merchant');
  setWallet.run(4120, 0, 2, 'courier');
  setWallet.run(1860, 0, 3, 'courier');

  // ---- مستندات مستنية للمراجعة (طابور A4)
  db.exec(`DELETE FROM courier_docs; DELETE FROM merchant_docs;`);
  const IMG =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAHgAAABQCAIAAABd+SbeAAAAqUlEQVR4nO3QQQkAIADAQPuH82kAk9hCYR4swLgx19aFxvODTwINuhVo0K1Ag24FGnQr0KBbgQbdCjToVqBBtwINuhVo0K1Ag24FGnQr0KBbgQbdCjToVqBBtwINuhVo0K1Ag24FGnQr0KBbgQbdCjToVqBBtwINuhVo0K1Ag24FGnQr0KBbgQbdCjToVqBBtwINuhVo0K1Ag24FGnQr0KBbgQbdCjToVge94aaDd4AFwwAAAABJRU5ErkJggg==';
  db.prepare(`UPDATE couriers SET verified = 1 WHERE id IN (1, 2)`).run();
  db.prepare(`UPDATE couriers SET verified = 0 WHERE id = 3`).run();
  db.prepare(`INSERT INTO courier_docs (courier_id, id_front, id_back, selfie, license, vehicle_license, status, submitted_at)
    VALUES (3, ?, ?, ?, ?, ?, 'pending', ?)`).run(IMG, IMG, IMG, IMG, IMG, at(5 * H));

  // ---- الأوردرات
  const cols = [
    'number', 'merchant_id', 'courier_id', 'status', 'shipment_type', 'size', 'weight_kg', 'photo_count',
    'declared_value', 'payment_status', 'cod_amount', 'handling_tags', 'handling_note', 'notes',
    'pickup_name', 'pickup_phone', 'pickup_address', 'pickup_lat', 'pickup_lng',
    'drop_name', 'drop_phone', 'drop_address', 'drop_building', 'drop_landmark', 'drop_note', 'drop_lat', 'drop_lng',
    'distance_km', 'duration_min', 'suggested_price', 'agreed_price',
    'pickup_code', 'delivery_code', 'return_code', 'problem_text', 'created_at', 'accepted_at', 'picked_up_at',
    'delivered_at', 'closed_at', 'tracking_token', 'guaranteed', 'insurance_cost', 'locked_amount',
  ];
  const insert = db.prepare(
    `INSERT INTO orders (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`
  );
  const mk = (o) => {
    const row = {
      merchant_id: 1,
      courier_id: null,
      shipment_type: 'طرد',
      size: 'وسط',
      weight_kg: 3,
      photo_count: 1,
      declared_value: 0,
      payment_status: 'cod',
      cod_amount: 0,
      handling_tags: null,
      handling_note: null,
      notes: null,
      pickup_name: 'إلكترونيات القاهرة',
      pickup_phone: '01001234567',
      pickup_address: 'مدينة نصر، شارع عباس العقاد، برج ١٢',
      pickup_lat: 30.0626,
      pickup_lng: 31.331,
      drop_building: null,
      drop_landmark: null,
      drop_note: null,
      agreed_price: null,
      pickup_code: String(100000 + Math.floor(Math.random() * 900000)),
      delivery_code: String(100000 + Math.floor(Math.random() * 900000)),
      return_code: String(100000 + Math.floor(Math.random() * 900000)),
      accepted_at: null,
      picked_up_at: null,
      delivered_at: null,
      closed_at: null,
      problem_text: null,
      tracking_token: 'trk-' + Math.random().toString(36).slice(2, 10),
      guaranteed: 0,
      insurance_cost: 0,
      locked_amount: 0,
      ...o,
    };
    const res = insert.run(...cols.map((c) => (row[c] === undefined ? null : row[c])));
    return Number(res.lastInsertRowid);
  };
  const ev = db.prepare(`INSERT INTO order_events (order_id, at, type, actor, text) VALUES (?, ?, ?, ?, ?)`);
  const event = (id, msAgo, type, actor, text) => ev.run(id, at(msAgo), type, actor, arabize(text));

  // ١) منشور ومفتوح للعروض — كارت «مفيش عروض» وزر رفع السعر
  const o1 = mk({
    number: 'TW-1-226',
    status: 'published',
    shipment_type: 'طرد',
    size: 'وسط',
    weight_kg: 2,
    declared_value: 600,
    payment_status: 'cod',
    cod_amount: 450,
    handling_tags: 'قابل للكسر',
    drop_name: 'منى عبد الرحمن',
    drop_phone: '01098765432',
    drop_address: 'مدينة نصر، شارع الطيران، عمارة ١٨',
    drop_building: 'الدور ٣، شقة ٧',
    drop_landmark: 'أمام كشري التحرير',
    drop_lat: 30.0588,
    drop_lng: 31.353,
    distance_km: 6.4,
    duration_min: 26,
    suggested_price: 52,
    created_at: at(25 * 60 * 1000),
  });
  event(o1, 25 * 60 * 1000, 'published', 'merchant', 'التاجر نشر الأوردر TW-1-226');

  // ٢) منشور وعليه عروض معلّقة — التفاوض والعرض المضاد
  const o2 = mk({
    number: 'TW-1-227',
    status: 'offers',
    shipment_type: 'مستندات',
    size: 'صغير',
    weight_kg: 1,
    declared_value: 0,
    payment_status: 'paid',
    cod_amount: 0,
    handling_tags: 'مستعجل',
    drop_name: 'كريم منير',
    drop_phone: '01033334444',
    drop_address: 'مدينة نصر، شارع مصطفى النحاس، عمارة ٢٢',
    drop_building: 'الدور ٤',
    drop_landmark: 'أمام مسجد النور',
    drop_lat: 30.0588,
    drop_lng: 31.353,
    distance_km: 8.1,
    duration_min: 32,
    suggested_price: 61,
    created_at: at(2 * H + 10 * 60 * 1000),
  });
  event(o2, 2 * H + 10 * 60 * 1000, 'published', 'merchant', 'التاجر نشر الأوردر TW-1-227');
  // كل حالات العرض باينة من أول ما تفتح الديمو: منسحب تلقائي · منسحب يدوي · عرض مضاد
  const offerFull = db.prepare(
    `INSERT INTO offers (order_id, courier_id, side, price, eta_min, note, status, parent_id, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  // أ) عرض محمد سيد الأول — انسحب تلقائيًا بعد ساعتين (قرار ٦٧)
  offerFull.run(o2, 1, 'courier', 55, 25, 'جاهز أستلم حالًا', 'expired', null, at(150 * 60 * 1000), at(30 * 60 * 1000));
  event(o2, 150 * 60 * 1000, 'offer', 'courier', 'محمد سيد قدّم عرض بـ 55 ج.م (25 دقيقة)');
  event(o2, 30 * 60 * 1000, 'offer_expired', 'system', 'عرض محمد سيد انسحب تلقائيًا بعد ساعتين (قرار ٦٧)');
  // ب) عرض أحمد فؤاد — انسحبه بنفسه
  offerFull.run(o2, 2, 'courier', 62, 18, 'أقدر أوصل قبل ٦', 'withdrawn', null, at(110 * 60 * 1000), at(-10 * 60 * 1000));
  event(o2, 110 * 60 * 1000, 'offer', 'courier', 'أحمد فؤاد قدّم عرض بـ 62 ج.م (18 دقيقة)');
  event(o2, 65 * 60 * 1000, 'offer_withdrawn', 'courier', 'أحمد فؤاد سحب عرضه');
  // ج) عرض تاني من محمد سيد بعد ما عرضه الأول انسحب → التاجر عمل عليه عرض مضاد لسه مفتوح
  const countered = Number(
    offerFull.run(o2, 1, 'courier', 60, 20, 'أقدر أستلم بعد نص ساعة', 'countered', null, at(70 * 60 * 1000), at(-50 * 60 * 1000))
      .lastInsertRowid
  );
  event(o2, 70 * 60 * 1000, 'offer', 'courier', 'محمد سيد قدّم عرض بـ 60 ج.م (20 دقيقة)');
  offerFull.run(o2, 1, 'merchant', 58, null, 'أقدر أدفع 58 ج', 'pending', countered, at(40 * 60 * 1000), at(-80 * 60 * 1000));
  event(o2, 40 * 60 * 1000, 'counter', 'merchant', 'التاجر عمل عرض مضاد بـ 58 ج.م');

  // ٣) معيّن لمندوب
  const o3 = mk({
    number: 'TW-1-228',
    status: 'assigned',
    courier_id: 1,
    shipment_type: 'جهاز إلكتروني',
    size: 'وسط',
    weight_kg: 4,
    declared_value: 3000,
    payment_status: 'cod',
    cod_amount: 780,
    guaranteed: 1,
    insurance_cost: 15,
    locked_amount: 45,
    handling_tags: 'قابل للكسر',
    handling_note: 'ما تحطش حاجة تقيلة فوقه',
    drop_name: 'أحمد الشريف',
    drop_phone: '01234567890',
    drop_address: 'المعادي، شارع ٩، عمارة ٤',
    drop_building: 'الدور ٢، شقة ٥',
    drop_landmark: 'جنب صيدلية العزبي',
    drop_lat: 29.9602,
    drop_lng: 31.2569,
    distance_km: 11.7,
    duration_min: 38,
    suggested_price: 58,
    agreed_price: 58,
    pickup_code: code(482113),
    delivery_code: code(771213),
    return_code: code(339013),
    created_at: at(3 * H),
    accepted_at: at(40 * 60 * 1000),
  });
  event(o3, 3 * H, 'published', 'merchant', 'التاجر نشر الأوردر TW-1-228');
  event(o3, 2 * H, 'offer', 'courier', 'محمد سيد قدّم عرض بـ 58 ج.م');
  event(o3, 40 * 60 * 1000, 'accepted', 'merchant', 'التاجر قبل عرض محمد سيد — الأوردر اتّعين');

  // ٤) في الطريق وفيه نقاط موقع
  const o4 = mk({
    number: 'TW-1-229',
    status: 'on_way',
    courier_id: 2,
    shipment_type: 'طرد',
    size: 'كبير',
    weight_kg: 9,
    declared_value: 1200,
    payment_status: 'cod',
    cod_amount: 320,
    handling_tags: null,
    drop_name: 'هدى فتحي',
    drop_phone: '01055556666',
    drop_address: 'التجمع الخامس، شارع التسعين، فيلا ١٥',
    drop_building: 'بوابة ٣',
    drop_landmark: 'بعد مول كايرو فستيفال',
    drop_lat: 30.0067,
    drop_lng: 31.429,
    distance_km: 18.2,
    duration_min: 47,
    suggested_price: 74,
    agreed_price: 70,
    pickup_code: code(551413),
    delivery_code: code(902813),
    return_code: code(118713),
    created_at: at(5 * H),
    accepted_at: at(4 * H),
    picked_up_at: at(20 * 60 * 1000),
  });
  event(o4, 5 * H, 'published', 'merchant', 'التاجر نشر الأوردر TW-1-229');
  event(o4, 4 * H, 'accepted', 'merchant', 'التاجر قبل عرض أحمد فؤاد');
  event(o4, 20 * 60 * 1000, 'picked_up', 'courier', 'المندوب استلم الطرد من التاجر بكود الاستلام');
  const loc = db.prepare(`INSERT INTO order_locations (order_id, at, lat, lng) VALUES (?, ?, ?, ?)`);
  loc.run(o4, at(16 * 60 * 1000), 30.0626, 31.331);
  loc.run(o4, at(11 * 60 * 1000), 30.0455, 31.362);
  loc.run(o4, at(6 * 60 * 1000), 30.0281, 31.398);
  loc.run(o4, at(2 * 60 * 1000), 30.0129, 31.421);

  // ٥) مكتمل بتقييمين
  const o5 = mk({
    number: 'TW-1-230',
    status: 'completed',
    courier_id: 1,
    shipment_type: 'طرد',
    size: 'صغير',
    weight_kg: 2,
    declared_value: 800,
    payment_status: 'cod',
    cod_amount: 900,
    drop_name: 'سارة عبد الله',
    drop_phone: '01011112222',
    drop_address: 'المعادي، شارع ٩، عمارة ٤',
    drop_building: 'الدور ٢، شقة ٥',
    drop_landmark: 'جنب صيدلية العزبي',
    drop_lat: 29.9602,
    drop_lng: 31.2569,
    distance_km: 9.3,
    duration_min: 31,
    suggested_price: 55,
    agreed_price: 55,
    pickup_code: code(224413),
    delivery_code: code(667713),
    return_code: code(881113),
    created_at: at(2 * D + 4 * H),
    accepted_at: at(2 * D + 3 * H),
    picked_up_at: at(2 * D + 2 * H),
    delivered_at: at(2 * D + 1 * H),
    closed_at: at(2 * D + 1 * H),
  });
  event(o5, 2 * D + 4 * H, 'published', 'merchant', 'التاجر نشر الأوردر TW-1-230');
  event(o5, 2 * D + 3 * H, 'accepted', 'merchant', 'التاجر قبل عرض محمد سيد');
  event(o5, 2 * D + 2 * H, 'picked_up', 'courier', 'المندوب استلم الطرد');
  event(o5, 2 * D + 1 * H, 'delivered', 'courier', 'التسليم اتأكد بكود التسليم — الأوردر مكتمل');
  const rating = db.prepare(
    `INSERT INTO ratings (order_id, from_role, to_role, stars, tags, comment, created_at, revealed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  rating.run(o5, 'merchant', 'courier', 5, 'سريع,محترم', 'وصل قبل الميعاد', at(2 * D + 50 * 60 * 1000), at(2 * D + 40 * 60 * 1000));
  rating.run(o5, 'courier', 'merchant', 4, 'تغليف كويس', 'الطرد كان متغلف كويس', at(2 * D + 45 * 60 * 1000), at(2 * D + 40 * 60 * 1000));
  rating.run(o5, 'customer', 'courier', 5, 'محترم', '', at(2 * D + 55 * 60 * 1000), at(2 * D + 40 * 60 * 1000));

  // ٦) مرتجع — سطر أجرة الإرجاع ×١٫٥
  const o6 = mk({
    number: 'TW-1-231',
    status: 'returned',
    courier_id: 2,
    shipment_type: 'طرد',
    size: 'وسط',
    weight_kg: 3,
    declared_value: 500,
    payment_status: 'paid',
    cod_amount: 0,
    drop_name: 'محمود فتحي',
    drop_phone: '01112223333',
    drop_address: 'شبرا الخيمة، شارع ١٥ مايو، عمارة ٩',
    drop_building: 'الدور ١',
    drop_landmark: 'أمام محطة المترو',
    drop_lat: 30.1285,
    drop_lng: 31.2422,
    distance_km: 14.5,
    duration_min: 42,
    suggested_price: 65,
    agreed_price: 65,
    pickup_code: code(773313),
    delivery_code: code(119913),
    return_code: code(445513),
    problem_text: 'المستلم رفض يستلم — العنوان مش مطابق',
    created_at: at(1 * D + 6 * H),
    accepted_at: at(1 * D + 5 * H),
    picked_up_at: at(1 * D + 4 * H),
    closed_at: at(1 * D + 1 * H),
  });
  event(o6, 1 * D + 6 * H, 'published', 'merchant', 'التاجر نشر الأوردر TW-1-231');
  event(o6, 1 * D + 4 * H, 'picked_up', 'courier', 'المندوب استلم الطرد');
  event(o6, 1 * D + 2 * H, 'problem', 'courier', 'المستلم رفض يستلم — العنوان مش مطابق');
  event(o6, 1 * D + 1 * H, 'returned', 'courier', 'الطرد رجع للتاجر بكود الإرجاع — الأوردر اتقفل «مرتجع»');

  // ٧) نزاع مفتوح
  const o7 = mk({
    number: 'TW-1-232',
    status: 'disputed',
    courier_id: 1,
    shipment_type: 'جهاز إلكتروني',
    size: 'وسط',
    weight_kg: 5,
    declared_value: 4200,
    payment_status: 'cod',
    cod_amount: 1500,
    guaranteed: 1,
    insurance_cost: 21,
    locked_amount: 60,
    drop_name: 'إسلام ناصر',
    drop_phone: '01066554433',
    drop_address: 'الجيزة، شارع الهرم، عمارة ٤٤',
    drop_building: 'الدور ٦',
    drop_landmark: 'قبل ميدان الجيزة',
    drop_lat: 30.0131,
    drop_lng: 31.2089,
    distance_km: 16.4,
    duration_min: 45,
    suggested_price: 68,
    agreed_price: 60,
    pickup_code: code(334413),
    delivery_code: code(556613),
    return_code: code(778813),
    created_at: at(1 * D + 8 * H),
    accepted_at: at(1 * D + 7 * H),
    picked_up_at: at(1 * D + 6 * H),
    delivered_at: at(1 * D + 4 * H),
  });
  event(o7, 1 * D + 8 * H, 'published', 'merchant', 'التاجر نشر الأوردر TW-1-232');
  event(o7, 1 * D + 4 * H, 'delivered', 'courier', 'التسليم اتأكد بكود التسليم');
  event(o7, 1 * D + 3 * H, 'dispute', 'support', 'الدعم فتح نزاع: المستلم بيقول الطرد ناقص');
  db.prepare(
    `INSERT INTO disputes (order_id, reason, description, status, opened_at, assigned_to, assigned_role)
     VALUES (?, ?, ?, 'open', ?, (SELECT id FROM users WHERE role = 'support' ORDER BY id LIMIT 1), 'support')`
  ).run(
    o7,
    'المستلم بيقول الطرد ناقص',
    'المستلم استلم كرتونة فيها جهاز واحد بدل اتنين. المندوب بيقول استلمها مقفولة من التاجر.',
    at(1 * D + 3 * H)
  );

  // ٨) إرجاع معلّق — طابور «تأكيد التسليم» عند الدعم
  const o8 = mk({
    number: 'TW-1-233',
    status: 'returning',
    courier_id: 2,
    shipment_type: 'طرد',
    size: 'وسط',
    weight_kg: 3,
    declared_value: 700,
    payment_status: 'cod',
    cod_amount: 260,
    drop_name: 'نادية سمير',
    drop_phone: '01099887766',
    drop_address: 'المرج، شارع الترعة، عمارة ٧',
    drop_building: 'الدور ٢',
    drop_landmark: 'جنب مسجد الرحمة',
    drop_lat: 30.1524,
    drop_lng: 31.3486,
    distance_km: 12.9,
    duration_min: 40,
    suggested_price: 62,
    agreed_price: 62,
    pickup_code: code(991113),
    delivery_code: code(223313),
    return_code: code(664413),
    problem_text: 'المستلم مش موجود ومش بيرد على التليفون',
    created_at: at(6 * H),
    accepted_at: at(5 * H),
    picked_up_at: at(3 * H),
  });
  event(o8, 6 * H, 'published', 'merchant', 'التاجر نشر الأوردر TW-1-233');
  event(o8, 3 * H, 'picked_up', 'courier', 'المندوب استلم الطرد');
  event(o8, 90 * 60 * 1000, 'problem', 'courier', 'المستلم مش موجود ومش بيرد على التليفون');

  // ٩) مستني تأكيد الدعم — المندوب مش لاقي المستلم ومحتاج قرار
  const o9 = mk({
    number: 'TW-1-234',
    status: 'pending_support',
    courier_id: 1,
    shipment_type: 'طرد',
    size: 'وسط',
    weight_kg: 4,
    declared_value: 950,
    payment_status: 'cod',
    cod_amount: 380,
    drop_name: 'وليد رمضان',
    drop_phone: '01066778899',
    drop_address: 'عين شمس، شارع أحمد عصمت، عمارة ٢١',
    drop_building: 'الدور ٣',
    drop_landmark: 'أمام مستشفى عين شمس',
    drop_lat: 30.1259,
    drop_lng: 31.3298,
    distance_km: 13.6,
    duration_min: 41,
    suggested_price: 64,
    agreed_price: 64,
    photo_path: IMG,
    problem_text: 'المستلم مش بيرد على التليفون وأنا واقف على الباب من نص ساعة',
    created_at: at(7 * H),
    accepted_at: at(6 * H),
    picked_up_at: at(4 * H),
  });
  event(o9, 7 * H, 'published', 'merchant', 'التاجر نشر الأوردر TW-1-234');
  event(o9, 4 * H, 'picked_up', 'courier', 'المندوب استلم الطرد');
  event(o9, 45 * 60 * 1000, 'problem', 'courier', 'المستلم مش بيرد على التليفون وأنا واقف على الباب من نص ساعة');

  // ---- إعادة ضبط العقوبات عشان الديمو يبدأ نضيف
  db.prepare(`UPDATE users SET penalty_type = NULL, penalty_reason = NULL, penalty_until = NULL`).run();

  // ---- أدلة النزاع على TW-1-232 (قرار ١٠٥): شات + مسار موقع + صور استلام/تسليم
  try {
    const msg = db.prepare(`INSERT INTO order_messages (order_id, sender, kind, body, masked, at) VALUES (?, ?, 'text', ?, 0, ?)`);
    msg.run(o7, 'merchant', 'الكرتونة فيها جهازين — اتقفلت قدامك قبل ما تاخدها', at(5 * H));
    msg.run(o7, 'courier', 'استلمتها مقفولة زي ما هي وطلعتها للعميل على طول', at(4 * H + 40 * 60 * 1000));
    msg.run(o7, 'merchant', 'العميل كلّمني بيقول الكرتونة فيها جهاز واحد بس', at(3 * H + 30 * 60 * 1000));
    msg.run(o7, 'courier', 'أنا مفتحتهاش — سلّمتها زي ما استلمتها. ممكن نراجع صورة الاستلام', at(3 * H + 10 * 60 * 1000));

    // مسار الرحلة: ٥ نقاط من المحل للعميل
    const loc = db.prepare(`INSERT INTO order_locations (order_id, at, lat, lng) VALUES (?, ?, ?, ?)`);
    loc.run(o7, at(5 * H), 30.0626, 31.331);
    loc.run(o7, at(4 * H + 50 * 60 * 1000), 30.0451, 31.3122);
    loc.run(o7, at(4 * H + 20 * 60 * 1000), 30.0357, 31.2718);
    loc.run(o7, at(3 * H + 40 * 60 * 1000), 30.0222, 31.2351);
    loc.run(o7, at(3 * H + 15 * 60 * 1000), 30.0131, 31.2089);

    // صور الاستلام والتسليم
    db.prepare(`UPDATE orders SET pickup_photo = ?, photo_path = ? WHERE id = ?`).run(IMG, IMG, o7);
  } catch (e) {
    /* الجدول مش موجود */
  }

  // ---- تذكرة دعم مفتوحة من أول ما الديمو يفتح (قرار ٥٧): المندوب مش قادر يوصل
  db.prepare(`UPDATE orders SET call_attempts = 6, arrived_at = ? WHERE id = ?`).run(at(50 * 60 * 1000), o9);
  db.prepare(`INSERT INTO tickets (order_id, kind, status, opened_by, opened_at) VALUES (?, 'cannot_reach', 'open', 2, ?)`).run(
    o9,
    at(45 * 60 * 1000)
  );
  event(o9, 45 * 60 * 1000, 'cannot_reach', 'courier', 'المندوب مش قادر يوصل — تذكرة دعم اتفتحت تلقائيًا');

  // ---- حركات المحافظ على الأوردر المكتمل والمرتجع
  const w = (userId, role) =>
    db.prepare(`SELECT id FROM wallets WHERE user_id = ? AND role = ?`).get(userId, role).id;
  const wtx = db.prepare(`INSERT INTO wallet_tx (wallet_id, order_id, type, amount, direction, note, at) VALUES (?, ?, ?, ?, ?, ?, ?)`);
  wtx.run(w(2, 'courier'), o5, 'order_earning', 55, 'in', 'أجرة توصيل TW-1-230', at(2 * D + 1 * H));
  wtx.run(w(1, 'merchant'), o5, 'order_payment', 55, 'out', 'أجرة توصيل TW-1-230', at(2 * D + 1 * H));
  wtx.run(w(3, 'courier'), o6, 'return_earning', 97.5, 'in', 'أجرة إرجاع TW-1-231 (١٫٥×)', at(1 * D + 1 * H));

  // ---- إشعارات غير مقروءة عشان الجرس يبان
  const notif = db.prepare(`INSERT INTO notifications (user_id, order_id, type, title, body, at) VALUES (?, ?, ?, ?, ?, ?)`);
  const notifRun = (userId, orderId, type, title, body, ts) =>
    notif.run(userId, orderId, type, arabize(title), arabize(body), ts);
  notifRun(1, o2, 'offer', 'عرض انسحب', 'عرض محمد سيد على الأوردر TW-1-227 انسحب تلقائيًا بعد ساعتين (قرار ٦٧).', at(30 * 60 * 1000));
  notifRun(2, o2, 'counter', 'عرض مضاد', 'عرض مضاد بسعر 58 ج على الأوردر TW-1-227 — مستني ردك.', at(40 * 60 * 1000));
  notifRun(1, o4, 'trip', 'المندوب في الطريق', 'أحمد فؤاد استلم الطرد وبدأ التوصيل', at(20 * 60 * 1000));
  notifRun(1, o7, 'dispute', 'نزاع مفتوح على TW-1-232', 'الدعم فتح نزاع على الأوردر', at(1 * D + 3 * H));
  notifRun(2, o3, 'trip', 'أوردر متعيّن لك', 'TW-1-228 — استلم الطرد بكود الاستلام', at(40 * 60 * 1000));
  notifRun(2, o8, 'trip', 'تذكير: المستلم مش موجود', 'سجّل المشكلة واطلب كود الإرجاع', at(90 * 60 * 1000));

  db.prepare(`INSERT INTO meta (key, value) VALUES ('seq', '234') ON CONFLICT(key) DO UPDATE SET value = '234'`).run();

  return { orders: 9, at: new Date(now).toISOString() };
}

module.exports = { seedDemo };
