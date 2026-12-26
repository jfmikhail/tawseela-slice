/* Bulk prototype-screen engine: renders the prototype's own markup (public/proto-screens.js)
   inside its .tw-sNN scope, then re-points the data spots at live API values. */
(function () {
  var B = {};

  function q(root, sel) { return root.querySelector(sel); }
  function set(root, sel, html) { var e = q(root, sel); if (e) e.innerHTML = html; return e; }
  function qa(root, sel) { return Array.prototype.slice.call(root.querySelectorAll(sel)); }
  function initials(n) { return (n || '').split(' ').filter(Boolean).map(function (w) { return w[0]; }).slice(0, 2).join(''); }
  // بند ٢٦٤: عداد العرض في آخر ١٠ دقايق بس، بأرقام عربي-هندي
  function cd(ts) {
    if (!ts) return null;
    var left = Math.floor((new Date(ts).getTime() - Date.now()) / 1000);
    if (left <= 0 || left > 10 * 60) return null;
    var mm = String(Math.floor(left / 60)).padStart(2, '0');
    var ss = String(left % 60).padStart(2, '0');
    return ar(mm) + ':' + ar(ss);
  }
  function mins(ts) { if (!ts) return '—'; var d = new Date(ts).getTime() - Date.now(); return Math.max(0, Math.round(d / 60000)); }
  function order() {
    var list = (S.data && S.data.merchantOrders) || [];
    return list.filter(function (x) { return x.id === S.merchant.orderId; })[0] || list[0] || null;
  }
  function offers(status) {
    return ((S.merchant && S.merchant.offers) || []).filter(function (x) { return status ? x.status === status : true; });
  }
  function statusLabel(s) { var m = (typeof STATUS !== 'undefined') ? STATUS : {}; return (m[s] || {}).label || s; }
  function shortAddr(a) { return (a || '').split('،')[0].trim(); }
  function toNum(v) {
    return Number(String(v == null ? '' : v).replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }).replace(/[^0-9.]/g, '')) || 0;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; }); }
  function hhmm(t) { try { return new Date(t).toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' }); } catch (e) { return ''; } }
  function cOrder() {
    var id = S.courier && S.courier.orderId;
    var all = [].concat((S.data && S.data.available) || [], (S.data && S.data.courierOrders) || []);
    var hit = all.filter(function (x) { return x.id === id; })[0] || null;
    if (hit) return hit;
    var mine = (S.data && S.data.myOffers) || [];
    var f = mine.filter(function (x) { return x.order_id === id; })[0];
    if (!f) return null;
    return { id: f.order_id, number: f.order_number, pickup_name: f.pickup_name, drop_address: f.drop_address, suggested_price: f.suggested_price, agreed_price: f.agreed_price, status: f.order_status };
  }
  function cOffers() { return (S.courier && S.courier.offers) || []; }
  // S.me.id هو رقم المستخدم مش رقم المندوب؛ رقم المندوب في S.data.courier.id
  function myCourierId() {
    var c = S.data && S.data.courier;
    if (c && c.id != null) return Number(c.id);
    return null;
  }
  function isMyOffer(f) {
    if (!f || f.side !== 'courier') return false;
    var me = myCourierId();
    return me == null || f.courier_id == null || Number(f.courier_id) === me;
  }
  function mySideOffers() { return cOffers().filter(isMyOffer); }
  function theirPending() { return cOffers().filter(function (f) { return f.side === 'merchant' && f.status === 'pending'; })[0] || null; }
  function myPending() { return cOffers().filter(function (f) { return isMyOffer(f) && f.status === 'pending'; })[0] || null; }
  function leftText(iso) {
    var ms = new Date(iso).getTime() - Date.now();
    if (!(ms > 0)) return 'انتهى وقت الرد';
    var m = Math.ceil(ms / 60000);
    if (m >= 60) {
      var h = Math.floor(m / 60), r = m % 60;
      return 'فاضل <bdi><span dir="ltr">' + ar(h) + '</span></bdi> ساعة' + (r ? ' و<bdi><span dir="ltr">' + ar(r) + '</span></bdi> دقيقة' : '') + ' على انتهاء وقت الرد';
    }
    return 'فاضل <bdi><span dir="ltr">' + ar(m) + '</span></bdi> دقيقة على انتهاء وقت الرد';
  }
  function cloneTpl(list, sel) { var t = list.querySelector(sel); return t ? t.cloneNode(true) : null; }

  /* ---------- 23: العروض ---------- */

  /* بند ٦٥: مفيش عروض — التطبيق يقترح رفع السعر ١٠–٢٠٪ ويدي زر فعلي */
  function twRaiseCard(root, o, pend) {
    if (!root || !o) return;
    if (root.querySelector('#twRaiseCard')) return;
    if (o.status !== 'published' || (pend && pend.length)) return;
    var list = q(root, '.offers-list');
    if (!list || !list.parentNode) return;
    var card = document.createElement('div');
    card.className = 'card';
    card.id = 'twRaiseCard';
    card.innerHTML =
      '<div class="card-head"><span class="card-title">عايز عروض أسرع؟</span><span class="chip gray">رفع السعر المقترح</span></div>' +
      '<span class="hint">ارفع السعر المقترح ١٠–٢٠٪ عشان يجذب مناديب أسرع.</span>' +
      '<div class="row2" style="margin-top:8px">' +
      '<button class="btn small" type="button" data-tw-raise="15">ارفع ١٥٪</button>' +
      '<button class="btn ghost small" type="button" data-tw-raise="20">ارفع ٢٠٪</button>' +
      '</div>';
    list.parentNode.insertBefore(card, list.nextSibling);
    card.querySelectorAll('[data-tw-raise]').forEach(function (b) {
      b.addEventListener('click', async function () {
        b.disabled = true;
        try {
          await api('/api/orders/' + o.id + '/raise-price', { percent: Number(b.dataset.twRaise) });
          await refresh();
          if (typeof toast === 'function') toast('السعر اترفع والأوردر فضل معروض للمناديب');
          renderMerchant();
        } catch (e) {
          b.disabled = false;
          if (typeof toast === 'function') toast(e.message, true);
        }
      });
    });
  }

  /* بند ٧٧/٨٥: الضمان اختياري — التاجر بيفعّله ويشوف التكلفة وأجرة المرتجع قبل ما يفعّل */
  function twGuaranteeCard(root, d) {
    if (!root || !d) return;
    if (root.querySelector('#twGuarCard')) return;
    var flags = (S.data && S.data.flags) || {};
    var open = !!flags.guarantee_enabled;
    var cost = d.declared_value ? insuranceCost(d.declared_value) : 0;
    // نفس مصدر السعر اللي شاشة المراجعة بتقرأ منه، عشان الصيغة ما تتحسبش على صفر
    var fare = Number(
      (d.discount && d.discount.final_fare) ||
      (d.quote && d.quote.price) ||
      d.suggested_price ||
      d.estimated_price ||
      d.price ||
      0
    );
    var card = document.createElement('div');
    card.className = 'card';
    card.id = 'twGuarCard';
    card.innerHTML =
      '<div class="card-head"><span class="card-title">ضمان الطرد</span>' +
      '<button class="chip-btn ' + (d.guarantee ? 'on' : '') + '" type="button" id="twGuarToggle">' +
      (open ? (d.guarantee ? 'مفعّل' : 'تفعيل') : 'مقفول من الإدارة') + '</button></div>' +
      '<div class="kv"><span>القيمة المعلنة</span><b>' + (d.declared_value ? '<bdi dir="ltr">' + money(d.declared_value) + '</bdi>' : 'مش محددة') + '</b></div>' +
      '<div class="kv"><span>تكلفة الضمان</span><b>' + (!open ? 'غير مطبّق' : (cost ? '<bdi dir="ltr">' + money(cost) + '</bdi>' : 'مش محددة')) + '</b></div>' +
      // الضمان مقفول أو مش مفعّل = السطر ده ما بيتكتبش خالص؛ معادلة فيها صفر بتتقري كأنها رسوم مجانية
      (open && d.guarantee
        ? '<div class="kv"><span>لو الطرد رجع (مرتجع)</span><b>١٫٥ × الأجرة = <bdi dir="ltr">' + money(Math.round(fare * 1.5 * 100) / 100) + '</bdi></b></div>'
        : '') +
      '<span class="hint">١٫٥٪ من القيمة المعلنة + ١ ج لكل ١٠٠٠ ج، بتتخصم من محفظتك وقت التفعيل، والمندوب بيحجز القيمة من رصيده لحد التسليم.</span>' +
      (open ? '' : '<div class="notice" style="margin-top:8px">الضمان مش متاح دلوقتي: الأوردر ده مش هيتأمّن عليه، ومفيش رسوم ضمان بتتخصم منك. لما يتفتح من إعدادات المنصة هتقدر تفعّله قبل النشر.</div>') +
      (d.declared_value ? '' : '<div class="notice" style="margin-top:8px">حدد القيمة المعلنة الأول عشان تقدر تفعّل الضمان.</div>');
    var anchor = q(root, '#publish') || q(root, '.primary-button');
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(card, anchor);
    else root.appendChild(card);
    var tg = q(card, '#twGuarToggle');
    if (tg) tg.addEventListener('click', function () {
      if (!open) { if (typeof toast === 'function') toast('الضمان مقفول من الإدارة', true); return; }
      if (!d.guarantee && !Number(d.declared_value)) { if (typeof toast === 'function') toast('حدد القيمة المعلنة الأول', true); return; }
      d.guarantee = !d.guarantee;
      renderMerchant();
    });
  }

  B['23'] = function (root) {
    // المستخدم وافق على تصحيح الغلطة اللي في البروتوتايب نفسه: «عرض منديب» → «عرض مندوب»
    // (البروتوتايب نفسه ما بيتعدلش، التصحيح هنا في التطبيق ومسجل كخروج متعمد)
    qa(root, '.subtitle').forEach(function (el) {
      if ((el.textContent || '').indexOf('منديب') >= 0) {
        el.textContent = (el.textContent || '').replace(/منديب/g, 'مندوب');
      }
    });
    var o = order(); if (!o) return;
    set(root, '.order-title-id', '<bdi><span dir="ltr">#' + o.number + '</span></bdi>');
    set(root, '.posted-pill', statusLabel(o.status));
    set(root, '.summary-order-id', '<bdi><span dir="ltr">#' + o.number + '</span></bdi>');
    set(root, '.summary-route span', shortAddr(o.pickup_address) + ' ← ' + shortAddr(o.drop_address));
    set(root, '.summary-payment', paymentLabel(o));
    var pend = offers('pending');
    twRaiseCard(root, o, pend);
    set(root, '.summary-count-value', '<bdi><span dir="ltr">' + ar(pend.length) + '</span></bdi>');
    set(root, '.offers-title', 'العروض (<bdi><span dir="ltr">' + ar(pend.length) + '</span></bdi>)');
    var rem = q(root, '.remaining');
    if (rem) rem.innerHTML = 'فاضل <bdi><span dir="ltr">' + ar(pend.length) + '</span></bdi> من <bdi><span dir="ltr">' + ar(offers().length || pend.length) + '</span></bdi> عروض';
    var list = q(root, '.offers-list'); if (!list) return;
    var tpl = cloneTpl(list, '.offer-card');
    if (!tpl) return;
    list.innerHTML = '';
    if (!pend.length) {
      var empty = document.createElement('div');
      empty.className = 'window-card';
      empty.innerHTML = '<div class="window-text"><div class="window-title">مفيش عروض لسه</div>' +
        '<div class="window-description">جرّب ترفع السعر المقترح ١٠–٢٠٪ عشان يجذب مناديب أسرع.</div></div>';
      list.appendChild(empty);
      return;
    }
    pend.forEach(function (f) {
      var c = tpl.cloneNode(true);
      set(c, '.avatar', initials(f.courier_name));
      set(c, '.courier-name', f.courier_name || 'مندوب');
      set(c, '.rating-value', '<bdi><span dir="ltr">' + (f.courier_rating ? ar(f.courier_rating) : '—') + '</span></bdi>');
      set(c, '.rating-count', '(<bdi><span dir="ltr">' + ar(f.courier_rating_count || f.courier_trips || 0) + '</span></bdi>)');
      set(c, '.price-value', '<bdi><span dir="ltr">' + ar(f.price) + '</span></bdi> جنيه');
      var meta = qa(c, '.offer-meta .meta-item span');
      if (meta[0]) meta[0].textContent = f.courier_vehicle || 'موتوسيكل';
      if (meta[1]) meta[1].innerHTML = '<bdi><span dir="ltr">' + ar(mins(f.expires_at)) + '</span></bdi> دقيقة';
      if (meta[2]) meta[2].innerHTML = '<bdi><span dir="ltr">' + ar(f.courier_trips || 0) + '</span></bdi> رحلة';
      if (meta[3]) meta[3].innerHTML = '<bdi><span dir="ltr">' + ar(o.distance_km || 0) + '</span></bdi> كم';
      var acc = q(c, '.accept-button'); if (acc) acc.setAttribute('data-accept-offer', f.id);
      var neg = q(c, '.negotiate-button'); if (neg) neg.setAttribute('data-negotiate', f.id);
      var rej = q(c, '.reject-button'); if (rej) rej.setAttribute('data-reject-offer', f.id);
      list.appendChild(c);
    });
  };

  /* ---------- 26: تتبع الأوردر ---------- */
  B['26'] = function (root) {
    var o = order(); if (!o) return;
    set(root, '.order-number', '<bdi><span dir="ltr">#' + o.number + '</span></bdi>');
    set(root, '.status-pill', (o.stuck_at && o.status === 'pending_support') ? 'معقّلة' : statusLabel(o.status));
    var list = q(root, '.timeline-list');
    var tpl = list ? cloneTpl(list, '.timeline-step') : null;
    if (list && tpl) {
      list.innerHTML = '';
      (o.events || []).forEach(function (e, i, arr) {
        var s = tpl.cloneNode(true);
        s.className = 'timeline-step' + (i === arr.length - 1 ? ' current' : ' done');
        set(s, '.step-title', e.text);
        set(s, '.step-sub', timeOf(e.at));
        var row = q(s, '.step-title-row');
        if (row && i === arr.length - 1) {
          var pill = document.createElement('span');
          pill.className = 'now-pill'; pill.textContent = 'دلوقتي';
          row.appendChild(pill);
        }
        list.appendChild(s);
      });
    }
    var route = qa(root, '.route-row .route-value');
    if (route[0]) route[0].textContent = o.pickup_address || '—';
    if (route[1]) route[1].textContent = o.drop_address || '—';
    var stats = qa(root, '.route-stats .stat-value');
    if (stats[0]) stats[0].innerHTML = '<bdi><span dir="ltr">' + ar(o.distance_km || 0) + '</span></bdi> كم';
    if (stats[1]) stats[1].innerHTML = '<bdi><span dir="ltr">' + ar(o.duration_min || 0) + '</span></bdi> دقيقة';
    set(root, '.courier-card .avatar', initials(o.courier_name));
    set(root, '.courier-card .courier-name', o.courier_name || '—');
    set(root, '.courier-card .rating-line', ratingLine(o.courier_rating, o.courier_rating_count));
    var info = qa(root, '.courier-card .info-row .info-value');
    if (info[0]) info[0].innerHTML = '<bdi><span dir="ltr">' + ar(o.courier_trips || 0) + '</span></bdi> رحلة';
    if (info[1]) info[1].textContent = o.courier_vehicle || 'موتوسيكل';
    var money = qa(root, '.money-card .money-value');
    if (money[0]) money[0].innerHTML = '<bdi><span dir="ltr">' + ar(o.agreed_price || o.suggested_price || 0) + '</span></bdi> جنيه';
    if (money[1]) money[1].innerHTML = '<bdi><span dir="ltr">' + ar(o.cod_amount || 0) + '</span></bdi> جنيه';
    var mapBtn = q(root, '.map-button');
    if (mapBtn && o.pickup_lat != null && o.drop_lat != null) {
      mapBtn.setAttribute('data-maps', o.pickup_lat + ',' + o.pickup_lng + ';' + o.drop_lat + ',' + o.drop_lng);
    }

    // بند ١٤٢: التاجر يقيّم المندوب بعد إغلاق الأوردر — الشاشة ٢٦ proto-bound،
    // فكارت التقييم اللي في merchantDetail() مش بيوصل، وبيتضاف هنا
    if (o.status === 'completed' && !root.querySelector('[data-tw-rating]') && typeof ratingCard === 'function') {
      var rh = ratingCard(o.rating_state, 'merchant');
      if (rh) {
        var rw = document.createElement('div');
        rw.setAttribute('data-tw-rating', '1');
        rw.innerHTML = rh;
        root.appendChild(rw);
        if (typeof bindShared === 'function') bindShared(rw, 'merchant');
      }
    }
  };


  /* ---------- 27: تسليم واستلام المندوب ---------- */
  // فن المسار الثابت في البروتوتايب (شرايح ودبابيس مرسومة) بيستبدل بخريطة حقيقية
  // بنقطتين الأوردر نفسه — كومبوننت واحد لكل الشاشات اللي فيها الكارت ده.
  function twMountArt(root, id, o) {
    var art = q(root, '.map-art');
    if (!art || q(root, '#' + id) || typeof twRealMap !== 'function') return;
    var el = document.createElement('div');
    el.id = id;
    el.style.cssText = 'height:133px;width:100%;border-radius:12px;overflow:hidden;background:#F2EEDC';
    // بنستبدل العنصر نفسه مش محتواه: فن البروتوتايب مرسوم بـ :before/:after على .map-art،
    // فتفريغ المحتوى كان بيسيب البلوكات الملونة جنب الخريطة.
    if (art.parentNode) art.parentNode.replaceChild(el, art); else return;
    var mount = function () {
      twRealMap(el, {
        pickup: o && o.pickup_lat != null ? { lat: o.pickup_lat, lng: o.pickup_lng } : null,
        drop: o && o.drop_lat != null ? { lat: o.drop_lat, lng: o.drop_lng } : null,
      });
    };
    if (window.requestAnimationFrame) window.requestAnimationFrame(mount); else setTimeout(mount, 60);
  }

  B['27'] = function (root) {
    var o = order(); if (!o) return;
    // الكود ثابت للأوردر: بيتعمل مرة واحدة وقت الإنشاء ويفضل زي ما هو (قرار ٢٦ ديسمبر)
    var note = q(root, '.code-note');
    if (note) note.textContent = 'الكود ثابت للأوردر ده — ما بيتغيرش، لا لكود الاستلام ولا للإرجاع';
    set(root, '.order-number', '<bdi><span dir="ltr">#' + o.number + '</span></bdi>');
    var tiles = qa(root, '.code-tile .code-digits');
    var code = String(o.pickup_code || '');
    var put = function (c) {
      var parts = [c.slice(0, 3), c.slice(3, 6)];
      if (tiles[0]) tiles[0].innerHTML = '<bdi><span dir="ltr">' + ar(parts[0] || '') + '</span></bdi>';
      if (tiles[1]) tiles[1].innerHTML = '<bdi><span dir="ltr">' + ar(parts[1] || '') + '</span></bdi>';
    };
    put(code);
    var qr = q(root, '.qr-tile');
    if (qr) { var svg = (typeof qrSvg === 'function') ? qrSvg(String(o.pickup_code || '')) : ''; if (svg) qr.innerHTML = svg; }
    var tabs = qa(root, '.tabs .tab');
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () {
        tabs.forEach(function (x) { x.classList.remove('active'); });
        t.classList.add('active');
        put(i === 0 ? String(o.pickup_code || '') : String(o.return_code || ''));
      });
    });
    var sup = q(root, '.support-card');
    if (sup) sup.addEventListener('click', function () { var b = document.querySelector('[data-support-open]'); if (b) b.click(); });
  };

  /* ---------- 28: دفتر العناوين ---------- */
  B['28'] = function (root) {
    var list = (S.data && S.data.addresses) || [];
    var wrap = q(root, '.address-card');
    if (!wrap) return;
    var holder = document.createElement('div');
    holder.className = 'address-list';
    wrap.parentNode.insertBefore(holder, wrap);
    qa(root, '.address-card').forEach(function (c) { holder.appendChild(c); });
    var tpl = holder.querySelector('.address-card').cloneNode(true);
    var parent = holder;
    var tabs = qa(root, '.tabs .tab');
    if (tabs[0]) tabs[0].innerHTML = 'الكل <span class="tab-count"><bdi><span dir="ltr">' + ar(list.length) + '</span></bdi></span>';
    {
      parent.innerHTML = '';
      list.forEach(function (a) {
        var c = tpl.cloneNode(true);
        set(c, '.place-title', a.label || 'عنوان');
        var badge = q(c, '.default-badge');
        if (a.is_default) { if (badge) badge.textContent = 'الافتراضي'; } else if (badge) badge.remove();
        set(c, '.address-text', a.address_text || '');
        var edit = q(c, '.small-outline'); if (edit) { edit.setAttribute('data-addr-rename', a.id); edit.setAttribute('data-label', a.label || ''); }
        var use = q(c, '.small-primary');
        if (use) {
          if (a.is_default) { use.remove(); }
          else { use.textContent = 'استخدم للاستلام'; use.setAttribute('data-addr-default', a.id); }
        }
        parent.appendChild(c);
      });
      // البروتوتايب فيه زرار «إضافة عنوان استلام» واحد بس — شيلنا الكارت الزيادة
    }
    var search = q(root, '.search-field');
    if (search) {
      search.innerHTML = '<svg><use href="#search"></use></svg><input class="pb-search" id="addrSearch" placeholder="دوّر باسم المكان أو العنوان" />';
      var inp = q(root, '#addrSearch');
      if (inp) inp.addEventListener('input', function () {
        var qv = inp.value.trim();
        qa(parent, '.address-card').forEach(function (card) {
          card.style.display = (!qv || (card.innerText || '').indexOf(qv) >= 0) ? '' : 'none';
        });
      });
    }
  };

  /* ---------- 30: سجل العملاء ---------- */

  /* ---------- 31: اختار المستلم ---------- */


  /* ---------- 29: إضافة عنوان ---------- */

  /* ---------- 30: سجل العملاء ---------- */

  /* ---------- 31: اختار المستلم ---------- */


  /* ---------- 29: إضافة عنوان ---------- */

  /* ---------- 30: سجل العملاء ---------- */
  B['30'] = function (root) {
    var list = (S.data && S.data.customers) || [];
    set(root, '.customer-count', '<bdi><span dir="ltr">' + ar(list.length) + '</span></bdi> عميل');
    var head = q(root, '.title-row');
    if (head && !q(head, '.pb-add')) {
      var addBtn = document.createElement('button');
      addBtn.className = 'small-button small-primary pb-add';
      addBtn.setAttribute('data-goto', 'addCustomer');
      addBtn.textContent = 'إضافة عميل';
      head.appendChild(addBtn);
    }
    var first = q(root, '.customer-list .customer-card');
    var parent = first ? first.parentNode : null;
    var tpl = first ? first.cloneNode(true) : null;
    {
      parent.innerHTML = '';
      list.forEach(function (c) {
        var n = tpl.cloneNode(true);
        set(n, '.avatar', initials(c.name));
        set(n, '.customer-name', c.name || '—');
        set(n, '.customer-phone', '<bdi><span dir="ltr">' + (c.phone || '') + '</span></bdi>');
        set(n, '.order-count', '<bdi><span dir="ltr">' + ar(c.orders_count || 0) + '</span></bdi> أوردر');
        // عميل من غير أوردرات كان بيعرض «آخر أوردر —» بشرطة معلقة وبيتكسّر على سطرين
        var hasLast = !!c.last_order_at;
        var lod = q(n, '.last-order-date');
        // البروتوتايب بيعرض تاريخ («١٢ ديسمبر») مش ساعة
        if (lod) { lod.style.display = hasLast ? '' : 'none'; if (hasLast) set(n, '.last-order-date', arDate(c.last_order_at)); }
        var lol = q(n, '.last-order-label');
        if (lol) lol.style.display = hasLast ? '' : 'none';
        var mdiv = q(n, '.meta-divider');
        if (mdiv) mdiv.style.display = hasLast ? '' : 'none';
        var meta = q(n, '.customer-meta');
        if (meta) meta.style.setProperty('white-space', 'nowrap', 'important');
        set(n, '.customer-address span', c.address || c.address_text || '—');
        n.setAttribute('data-open-customer', c.id);
        parent.appendChild(n);
      });
    }
    var sb = q(root, '.search-box');
    if (sb) {
      sb.innerHTML = '<svg><use href="#search"></use></svg><input class="pb-search" id="custSearch" placeholder="بحث بالاسم أو رقم الموبايل" />';
      var inp = q(root, '#custSearch');
      if (inp) inp.addEventListener('input', function () {
        var qv = inp.value.trim();
        qa(parent, '.customer-card').forEach(function (card) {
          card.style.display = (!qv || (card.innerText || '').indexOf(qv) >= 0) ? '' : 'none';
        });
      });
    }
  };

  /* ---------- 31: اختار المستلم ---------- */
  B['31'] = function (root) {
    var list = (S.data && S.data.customers) || [];
    var chips = qa(root, '.quick-list .quick-chip');
    var chipParent = chips[0] ? chips[0].parentNode : null;
    if (chipParent && chips[0]) {
      var ct = chips[0].cloneNode(true);
      chipParent.innerHTML = '';
      list.slice(0, 3).forEach(function (c) {
        var n = ct.cloneNode(true);
        set(n, '.quick-name', c.name || '—');
        set(n, '.quick-phone', '<bdi><span dir="ltr">' + (c.phone || '') + '</span></bdi>');
        n.setAttribute('data-pick', c.id);
        chipParent.appendChild(n);
      });
    }
    var res = q(root, '.result-list .result-card');
    var resParent = res ? res.parentNode : null;
    if (resParent && res) {
      var rt = res.cloneNode(true);
      resParent.innerHTML = '';
      list.forEach(function (c) {
        var n = rt.cloneNode(true);
        set(n, '.avatar', initials(c.name));
        set(n, '.result-name', c.name || '—');
        set(n, '.result-phone', '<bdi><span dir="ltr">' + (c.phone || '') + '</span></bdi>');
        set(n, '.result-address span', c.address || c.address_text || '—');
        n.setAttribute('data-pick', c.id);
        resParent.appendChild(n);
      });
    }
    set(root, '.section-count', '<bdi><span dir="ltr">' + ar(list.length) + '</span></bdi> نتايج');
    var sb = q(root, '.search-box');
    if (sb) {
      sb.innerHTML = '<svg><use href="#search"></use></svg><input class="pb-search" id="pickSearch" placeholder="بحث بالاسم أو رقم الموبايل" />';
      var inp = q(root, '#pickSearch');
      if (inp) inp.addEventListener('input', function () {
        var qv = inp.value.trim();
        qa(resParent, '.result-card').forEach(function (card) {
          card.style.display = (!qv || (card.innerText || '').indexOf(qv) >= 0) ? '' : 'none';
        });
      });
    }
  };


  /* ---------- 29: إضافة عنوان ---------- */
  B['29'] = function (root) {
    var chips = qa(root, '.type-row .type-chip');
    var label = 'محل';
    chips.forEach(function (c) {
      c.addEventListener('click', function () {
        chips.forEach(function (x) { x.classList.remove('selected'); });
        c.classList.add('selected');
        label = (c.textContent || '').trim();
      });
    });
    var boxes = qa(root, '.field-box');
    var phs = ['', 'ابحث عن العنوان', 'الصق رابط من خرائط جوجل', 'شارع، رقم العمارة، علامة مميزة', 'الدور / الشقة', 'علامة مميزة', 'أي تفاصيل تساعد المندوب'];
    boxes.forEach(function (b, i) {
      if (b.classList.contains('notes-box')) return;
      var input = document.createElement('input');
      input.className = 'pb-input';
      input.placeholder = phs[i] !== undefined ? phs[i] : '';
      if (i === 0) input.id = 'paLabel';
      if (i === 3) input.id = 'paText';
      b.innerHTML = '';
      b.appendChild(input);
    });
    var nameInput = q(root, '#paLabel');
    if (nameInput && !nameInput.value) nameInput.value = 'المحل الرئيسي';
    var save = q(root, '.save-button, .primary-button, button.action');
    if (save) { save.id = 'paSave'; save.setAttribute('data-addr-save', '1'); }
    // بند ١٣١/٢٤٣: الموقع المستخرج بيتعرض على خريطة تفاعلية للتأكيد قبل الحفظ
    var urlInput = null;
    boxes.forEach(function (b, i) { if (i === 2) urlInput = q(b, 'input'); });
    if (urlInput) urlInput.id = 'paMapsUrl';
    if (!root.querySelector('#paMapCard')) {
      var mapCard = document.createElement('div');
      mapCard.className = 'card';
      mapCard.id = 'paMapCard';
      mapCard.innerHTML =
        '<div class="card-head"><span class="card-title">تأكيد الموقع على الخريطة</span><span class="chip gray" id="paBadge" hidden>اسحب الدبوس عشان تظبط المكان</span></div>' +
        '<div id="paMap" style="height:190px;border-radius:12px;overflow:hidden;position:relative">' +
        '<button type="button" id="paHere" style="position:absolute;z-index:1000;top:10px;right:10px;height:32px;padding:0 9px;background:#fff;border:1px solid #e6dcc8;border-radius:10px;display:flex;align-items:center;gap:6px;color:#16233c;font-size:11px;font-weight:700;font-family:inherit;box-shadow:0 2px 6px #0001">' +
        '<svg style="width:15px;height:15px;color:#b98b2a"><use href="#crosshair"></use></svg>موقعي الحالي</button></div>' +
        '<input type="hidden" id="paLat" /><input type="hidden" id="paLng" />' +
        '<div class="hint" style="margin-top:6px" id="paCoords">لسه مفيش موقع — اضغط على الخريطة أو الصق رابط الخرائط</div>' +
        '<button class="btn ghost small" style="width:100%;margin-top:6px" type="button" id="paGeocode">ظبّط الموقع من الرابط</button>';
      // البروتوتايب بيرسم بلوك خريطة ثابت (.map-card) تحت صف لصق الرابط، والمستند عنده بلوك
      // خريطة واحد بس: بنحط الخريطة التفاعلية مكان البلوك الثابت ونشيله، فمافيش خريطتين.
      var protoMapCard = q(root, '.map-card');
      if (protoMapCard && protoMapCard.parentNode) {
        protoMapCard.parentNode.insertBefore(mapCard, protoMapCard);
        protoMapCard.remove();
      } else {
        var anchor = save || q(root, '.notes-box') || root.lastElementChild;
        if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(mapCard, anchor);
        else root.appendChild(mapCard);
      }
      var mapEl = q(root, '#paMap');
      var start = { lat: 30.0444, lng: 31.2357 };
      var coordText = q(root, '#paCoords');
      var setCoords = function (lat, lng) {
        var badge = q(root, '#paBadge'); if (badge) badge.hidden = false;
        root.dataset.lat = lat; root.dataset.lng = lng;
        var la = q(root, '#paLat'), ln = q(root, '#paLng');
        if (la) la.value = String(lat);
        if (ln) ln.value = String(lng);
        if (coordText) coordText.innerHTML = 'الموقع: <bdi dir="ltr">' + lat.toFixed(5) + ', ' + lng.toFixed(5) + '</bdi>';
      };
      if (window.L && mapEl) {
        var map = window.L.map(mapEl, { zoomControl: true, attributionControl: true }).setView([start.lat, start.lng], 12);
        window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '© OpenStreetMap'
        }).addTo(map);
        var marker = window.L.marker([start.lat, start.lng], { draggable: true });
        var placed = false;
        var put = function (lat, lng) {
          if (!placed) { marker.addTo(map); placed = true; }
          marker.setLatLng([lat, lng]);
          setCoords(lat, lng);
        };
        marker.on('dragend', function () {
          var p = marker.getLatLng();
          setCoords(p.lat, p.lng);
        });
        map.on('click', function (e) { put(e.latlng.lat, e.latlng.lng); });
        root._twMap = { map: map, marker: marker, set: function (lat, lng) { map.setView([lat, lng], 15); put(lat, lng); } };
        setTimeout(function () { map.invalidateSize(); }, 250);
      }
      var hereBtn = q(root, '#paHere');
      if (hereBtn) hereBtn.addEventListener('click', function () {
        if (!navigator.geolocation) { if (typeof toast === 'function') toast('المتصفح مش بيدعم تحديد موقعك — اضغط على الخريطة', true); return; }
        hereBtn.disabled = true;
        navigator.geolocation.getCurrentPosition(function (pos) {
          hereBtn.disabled = false;
          if (root._twMap) root._twMap.set(pos.coords.latitude, pos.coords.longitude);
          if (typeof toast === 'function') toast('الموقع اتظبط على مكانك الحالي');
        }, function () {
          hereBtn.disabled = false;
          if (typeof toast === 'function') toast('مش قادر أجيب موقعك — اضغط على الخريطة أو الصق الرابط', true);
        }, { timeout: 8000, enableHighAccuracy: true });
      });
      var geo = q(root, '#paGeocode');
      if (geo) geo.addEventListener('click', async function () {
        var url = urlInput ? String(urlInput.value || '').trim() : '';
        if (!url) { if (typeof toast === 'function') toast('الصق رابط الخرائط الأول', true); return; }
        try {
          var r = await api('/api/geocode', { url: url });
          var txt = q(root, '#paText');
          if (txt && r.address_text) txt.value = r.address_text;
          if (r.lat != null && r.lng != null && root._twMap) root._twMap.set(Number(r.lat), Number(r.lng));
          else if (typeof toast === 'function') toast('الرابط مالوش إحداثيات — حرّك الدبوس يدويًا', true);
          if (typeof toast === 'function' && r.lat != null) toast('الموقع اتظبط — بص على الخريطة وأكّد');
        } catch (e) { if (typeof toast === 'function') toast(e.message, true); }
      });
    }
  };

  /* ---------- 32: إضافة عميل ---------- */
  B['32'] = function (root) {
    // المستند بيقول الاسم والموبايل مطلوبين والعنوان اختياري (مستحسن بس)، فالنص زي البروتوتايب
    // بالظبط، والحفظ بيتقفل على الاسم والموبايل بس.
    var controls = qa(root, '.input-control');
    controls.forEach(function (c, i) {
      if (c.querySelector('.phone-row')) {
        var ph = c.querySelector('.phone-value');
        var input = document.createElement('input');
        input.className = 'pb-input';
        input.id = 'pcPhone';
        input.placeholder = '01xxxxxxxxx';
        input.setAttribute('inputmode', 'numeric');
        if (ph) ph.innerHTML = '';
        if (ph) ph.appendChild(input);
        return;
      }
      if (c.classList.contains('icon-field')) {
        if (!q(root, '#pcAddr')) {
          var span2 = c.querySelector('span');
          var ph2 = span2 ? (span2.getAttribute('placeholder') || span2.textContent || '').trim() : '';
          var addrIn = document.createElement('input');
          addrIn.className = 'pb-input';
          addrIn.id = 'pcAddr';
          addrIn.placeholder = ph2 || 'العنوان';
          c.innerHTML = '';
          c.appendChild(addrIn);
        }
        return;
      }
      var span = c.querySelector('.input-value') || c.querySelector('.input-placeholder');
      var placeholder = span ? (span.getAttribute('placeholder') || span.textContent || '').trim() : '';
      var el = document.createElement('input');
      el.className = 'pb-input';
      el.placeholder = placeholder;
      if (i === 0) { el.id = 'pcName'; el.placeholder = 'اسم العميل'; }
      c.innerHTML = '';
      c.appendChild(el);
    });
    var err = q(root, '.field-error');
    if (err) err.style.display = 'none';
    var save = q(root, '.save-button, .primary-button, button.action');
    if (save) {
      save.id = 'pcSave';
      save.setAttribute('data-cust-save', '1');
      var refreshSave = function () {
        var nEl = q(root, '#pcName');
        var pEl = q(root, '#pcPhone');
        var okName = !!(nEl && (nEl.value || '').trim().length);
        var okPhone = !!(pEl && /^01\d{9}$/.test((pEl.value || '').replace(/\D/g, '')));
        var on = okName && okPhone;
        save.disabled = !on;
        save.style.opacity = on ? '' : '.55';
        save.style.pointerEvents = on ? '' : 'none';
      };
      var nIn = q(root, '#pcName'); if (nIn) nIn.addEventListener('input', refreshSave);
      var pIn = q(root, '#pcPhone'); if (pIn) pIn.addEventListener('input', refreshSave);
      refreshSave();
    }
  };

  /* ---------- 33: كارت العميل ---------- */
  B['33'] = function (root) {
    var d = (S.merchant && S.merchant.customerData) || null;
    if (!d || !d.customer) return;
    var c = d.customer;
    set(root, '.customer-avatar', initials(c.name));
    set(root, '.customer-name', c.name || '—');
    set(root, '.customer-phone', '<bdi><span dir="ltr">' + (c.phone || '') + '</span></bdi>');
    set(root, '.order-count', '<bdi><span dir="ltr">' + ar((d.orders || []).length) + '</span></bdi> أوردر');
    var last = (d.orders || [])[0];
    set(root, '.last-order', 'آخر أوردر ' + (last ? new Date(last.created_at).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' }) : '—'));
    var segs = qa(root, '.segmented .segment');
    if (segs[0]) segs[0].innerHTML = 'العناوين <bdi><span dir="ltr">' + ar((d.addresses || []).length) + '</span></bdi>';
    var body = q(root, '.screen-body');
    var first = body ? body.querySelector('.address-card') : null;
    var tpl = first ? first.cloneNode(true) : null;
    if (body && tpl) {
      body.innerHTML = '';
      (d.addresses || []).forEach(function (a) {
        var n = tpl.cloneNode(true);
        set(n, '.address-name', a.label || 'عنوان');
        var badge = q(n, '.default-badge');
        if (a.is_default) { if (badge) badge.textContent = 'الافتراضي (آخر استخدام)'; } else if (badge) badge.remove();
        set(n, '.address-text', a.address_text || '');
        var ed = q(n, '.edit-action'); if (ed) ed.remove();
        body.appendChild(n);
      });
      var addAddrBtn = document.createElement('button');
      addAddrBtn.className = 'btn ghost';
      addAddrBtn.id = 'custAddAddr';
      addAddrBtn.style.marginTop = '10px';
      addAddrBtn.textContent = '+ إضافة عنوان';
      body.appendChild(addAddrBtn);
      addAddrBtn.addEventListener('click', function () {
        // بند ١٢٧: نفس فورم إضافة العنوان (شاشة ٢٩) بس بيحفظ على العميل
        S.merchant.addrCustomer = c.id;
        S.merchant.view = 'addAddress';
        renderMerchant();
      });
      var useBtn = document.createElement('button');
      useBtn.className = 'primary-button';
      useBtn.id = 'custUse';
      useBtn.style.marginTop = '10px';
      useBtn.textContent = 'استخدم العميل';
      body.appendChild(useBtn);
      useBtn.addEventListener('click', function () {
        var draft = S.merchant.draft || (S.merchant.draft = { drop: {}, pickup: {} });
        draft.customer = c;
        draft.drop = {
          name: c.name, phone: c.phone, address: c.address_text || '',
          building: c.building || '', landmark: c.landmark || '', note: c.note || ''
        };
        S.merchant.view = 'ship';
        renderMerchant();
      });
      if (segs[1]) {
        segs[1].addEventListener('click', function () {
          segs.forEach(function (x) { x.classList.remove('active'); });
          segs[1].classList.add('active');
          body.innerHTML = (d.orders || []).map(function (o) {
            return '<div class="address-card"><div class="address-info">' +
              '<div class="address-heading"><span class="address-name">#' + o.number + '</span>' +
              '<span class="default-badge">' + statusLabel(o.status) + '</span></div>' +
              '<div class="address-text">' + new Date(o.created_at).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' }) + ' · ' + ar(o.agreed_price || o.suggested_price || 0) + ' جنيه</div>' +
              '</div></div>';
          }).join('') || '<div class="address-card"><div class="address-info"><div class="address-text">مفيش أوردرات</div></div></div>';
        });
        segs[0].addEventListener('click', function () {
          segs.forEach(function (x) { x.classList.remove('active'); });
          segs[0].classList.add('active');
          if (S.merchant.view === 'customer') { var r = document.getElementById('merchantScreen'); r.innerHTML = protoScreen('33', 'account'); protoBind(r); bindMerchant(r); }
        });
      }
    }
  };


  /* ---------- 16: خطوة الشحنة ---------- */
  B['16'] = function (root) {
    var d = S.merchant && S.merchant.draft; if (!d) return;
    var sel = function (arr, attr, val) { arr.forEach(function (c) { c.setAttribute(attr, (c.textContent || '').trim()); c.classList.toggle('selected', (c.textContent || '').trim() === val); }); };
    var types = qa(root, '.type-chips .chip');
    types.forEach(function (c) {
      var t = (c.textContent || '').trim();
      c.setAttribute('data-type', t);
      c.classList.toggle('selected', d.shipment_type === t);
    });
    var sizes = qa(root, '.size-chips .chip');
    sizes.forEach(function (c) {
      var t = (c.textContent || '').trim();
      c.setAttribute('data-size', t);
      c.classList.toggle('selected', d.size === t);
    });
    var payMap = { 'مدفوع بالكامل': 'paid', 'عربون مدفوع': 'partial', 'الدفع عند الاستلام': 'cod' };
    qa(root, '.payment-chips .chip').forEach(function (c) {
      var k = payMap[(c.textContent || '').trim()] || 'cod';
      c.setAttribute('data-pay', k);
      c.classList.toggle('selected', d.payment_status === k);
    });
    qa(root, '.handling-chips .chip').forEach(function (c) {
      var t = (c.textContent || '').trim();
      c.setAttribute('data-handle', t);
      c.classList.toggle('selected', (d.handling_tags || []).indexOf(t) >= 0);
    });
    var fields = qa(root, '.form-card .field');
    var ids = ['weight', 'declared', 'cod', 'handleNote', 'notesField'];
    var vals = [d.weight_kg, d.declared_value, d.cod_amount, d.handling_note, d.notes];
    fields.forEach(function (f, i) {
      var id = ids[i]; if (!id) return;
      var span = f.querySelector('.field-value');
      var unit = f.querySelector('.field-unit');
      var input = document.createElement('input');
      input.className = 'pb-input';
      input.id = id;
      input.value = vals[i] != null && vals[i] !== '' ? ar(vals[i]) : '';
      if (span) span.replaceWith(input);
      if (unit) unit.style.marginInlineStart = '6px';
    });
    var gal = q(root, '.photo-gallery');
    if (gal) {
      var addTile = gal.querySelector('.photo-tile.add');
      qa(gal, '.photo-tile.existing').forEach(function (t) { t.remove(); });
      (d.photos || []).forEach(function (src, i) {
        var t = document.createElement('div');
        t.className = 'photo-tile existing';
        t.innerHTML = '<img src="' + src + '" style="width:100%;height:100%;object-fit:cover;border-radius:inherit" />' +
          '<span class="remove-photo" data-photo-del="' + i + '">×</span>';
        gal.insertBefore(t, addTile);
      });
      var cnt = q(root, '.photo-count');
      if (cnt) cnt.innerHTML = '<bdi><span dir="ltr">' + ar((d.photos || []).length) + '</span></bdi> / <bdi><span dir="ltr">٣</span></bdi>';
      if (addTile) {
        var file = document.createElement('input');
        file.type = 'file'; file.accept = 'image/*'; file.id = 'photoInput'; file.style.display = 'none';
        addTile.appendChild(file);
        addTile.addEventListener('click', function (e) { if (e.target !== file) file.click(); });
      }
      qa(gal, '[data-photo-del]').forEach(function (n) {
        n.addEventListener('click', function (e) {
          e.stopPropagation();
          d.photos.splice(Number(n.dataset.photoDel), 1);
          renderMerchant();
        });
      });
    }
    var next = q(root, '.form-area ~ .primary, button.primary');
    if (next) {
      next.id = 'toAddr';
      var ok = d.shipment_type && d.size && Number(d.weight_kg) > 0;
      next.disabled = !ok;
    }
  };

  /* ---------- 17: خطوة العناوين ---------- */
  B['17'] = function (root) {
    var d = S.merchant && S.merchant.draft; if (!d) return;
    var list = (S.data && S.data.addresses) || [];
    var card = q(root, '.saved-card');
    if (card && list.length) {
      var holder = document.createElement('div');
      card.parentNode.insertBefore(holder, card);
      var tpl = card.cloneNode(true);
      card.remove();
      list.forEach(function (a) {
        var n = tpl.cloneNode(true);
        set(n, '.saved-name', a.label || 'عنوان');
        set(n, '.saved-detail', a.address_text || '');
        var badge = q(n, '.default-badge');
        if (a.is_default) { if (badge) badge.textContent = 'الافتراضي'; } else if (badge) badge.remove();
        n.setAttribute('data-pickup', a.id);
        if (d.pickup && d.pickup.id === a.id) n.classList.add('on');
        holder.appendChild(n);
      });
    }
    // بلوكين بيانات: جهة الاستلام (التاجر + العنوان المختار) والمستلم — كان الأول فاضل «—»
    var infos = qa(root, '.info-view');
    var fillInfo = function (el, name, phone, addr) {
      var rows = qa(el, '.info-row .info-v');
      if (rows[0]) rows[0].textContent = name || '—';
      if (rows[1]) rows[1].innerHTML = '<bdi><span dir="ltr">' + (phone || '—') + '</span></bdi>';
      if (rows[2]) rows[2].textContent = addr || '—';
    };
    var addrs = (S.data && S.data.addresses) || [];
    var chosen = null;
    if (d.pickup && d.pickup.id) chosen = addrs.filter(function (a) { return a.id === d.pickup.id; })[0] || null;
    if (!chosen) chosen = addrs.filter(function (a) { return a.is_default; })[0] || addrs[0] || null;
    var me = S.me || {};
    var merchantName = me.name || (S.data && S.data.merchant && S.data.merchant.name) || 'التاجر';
    var merchantPhone = me.phone || (S.data && S.data.merchant && S.data.merchant.phone) || '';
    if (infos[0]) fillInfo(infos[0], merchantName, merchantPhone, chosen ? chosen.address_text : '');
    var cust0 = d.customer || ((S.data && S.data.customers) || [])[0] || null;
    // اقتراحات المستلم في خطوة العناوين كانت أسماء البروتوتايب الثابتة (نورا/محمود/هدى) — بقت من سجل العملاء الحقيقي
    var panels = qa(root, '.route-panel');
    var dropPanel = panels.length > 1 ? panels[panels.length - 1] : null;
    if (dropPanel) {
      var custs = (S.data && S.data.customers) || [];
      qa(dropPanel, '.route-suggestion').forEach(function (el, i) {
        var c = custs[i];
        if (!c) { el.style.setProperty('display', 'none', 'important'); return; }
        el.style.removeProperty('display');
        set(el, '.rs-name', c.name || '—');
        set(el, '.rs-detail', '<bdi><span dir="ltr">' + (c.phone || '') + '</span></bdi> · ' + (c.address_text || c.address || ''));
        el.setAttribute('data-customer', c.id);
        if (cust0 && String(cust0.id) === String(c.id)) el.classList.add('selected'); else el.classList.remove('selected');
      });
    }
    // كارت المستلم المختار وشرائح «بحث سريع» كانوا أسماء البروتوتايب الثابتة (نورا/أحمد فتحي/سلمى حسن)
    var custs17 = (S.data && S.data.customers) || [];
    var rc = q(root, '.recipient-card');
    if (rc && custs17.length) {
      var chosenC = custs17.filter(function (c) { return d.customer && String(d.customer.id) === String(c.id); })[0] || cust0;
      if (chosenC) {
        set(rc, '.avatar', initials(chosenC.name));
        set(rc, '.recipient-name', chosenC.name || '—');
        set(rc, '.recipient-phone', '<bdi><span dir="ltr">' + (chosenC.phone || '') + '</span></bdi>');
      }
    }
    qa(root, '.quick-chip').forEach(function (chip, i) {
      if (chip.className.indexOf('all') >= 0) { chip.textContent = 'كل العملاء'; return; }
      var c = custs17[i];
      if (!c) { chip.style.setProperty('display', 'none', 'important'); return; }
      chip.textContent = c.name || '—';
      chip.style.cursor = 'pointer';
      chip.onclick = function () {
        d.customer = c;
        // الإحداثيات كانت بتضيع هنا: اختيار العميل كان بيبني المسودة من غير lat/lng
        // فالنقطة الحقيقية المسجلة على العميل ما كانتش بتوصل للأوردر خالص.
        var la = c.lat, ln = c.lng;
        if ((la == null || ln == null) && c.address_lat != null) { la = c.address_lat; ln = c.address_lng; }
        d.drop = {
          name: c.name, phone: c.phone, address: c.address_text || c.address,
          building: c.building || '', landmark: c.landmark || '', note: c.note || '',
          lat: la != null ? Number(la) : null, lng: ln != null ? Number(ln) : null,
        };
        if (typeof renderMerchant === 'function') renderMerchant();
      };
    });
    // اختيار العميل على خطوة العناوين: البحث كان صندوق بروتوتايب ميت، و«سجل العملاء»
    // ما بيفتحش حاجة، والقوايم كانت ٣ عملاء بس. دلوقتي البحث بيشتغل والقايمة الكاملة بتظهر.
    try { (function customerPicker() {
      // الشاشة فيها تابين: «سجل العملاء» و«بحث أو خريطة»، والبحث جوه .route-panel المخفي
      var sbox = q(root, '.route-search') || q(root, '.search-box');
      var list = (S.data && S.data.customers) || [];
      if (!sbox || !list.length) return;
      var inp = q(sbox, 'input') || q(root, '.route-input');
      if (!inp) {
        sbox.innerHTML = '<input class="route-input" type="text" placeholder="ابحث بالاسم أو رقم الموبايل أو العنوان" />';
        inp = q(sbox, 'input');
      }
      if (inp && !inp.id) inp.id = 'addrCustSearch';
      var panel = q(root, '.route-panel');
      var box = root.querySelector('#addrCustList');
      if (!box) {
        box = document.createElement('div');
        box.id = 'addrCustList';
        box.style.cssText = 'display:none;margin-top:8px;max-height:260px;overflow:auto';
        (panel || sbox.parentNode).insertBefore(box, panel ? panel.firstChild : sbox.nextSibling);
      }
      var choose = function (id) {
        var c = list.filter(function (x) { return String(x.id) === String(id); })[0];
        if (!c) return;
        d.customer = c;
        d.drop = {
          name: c.name, phone: c.phone, address: c.address_text || c.address,
          building: c.building || '', landmark: c.landmark || '', note: c.note || '',
          lat: c.lat != null ? Number(c.lat) : null, lng: c.lng != null ? Number(c.lng) : null,
        };
        if (typeof renderMerchant === 'function') renderMerchant();
      };
      var draw = function (term) {
        var t = String(term || '').trim();
        var hits = list.filter(function (c) {
          return !t || (c.name || '').indexOf(t) >= 0 || (c.phone || '').indexOf(t) >= 0;
        });
        box.innerHTML = hits.length
          ? hits.map(function (c) {
              return '<button type="button" data-pick-cust="' + c.id + '" style="width:100%;display:flex;justify-content:space-between;align-items:center;gap:8px;background:#fff;border:1px solid #e6dcc8;border-radius:12px;padding:10px 12px;margin-bottom:6px;font-family:inherit;font-size:13px;color:#16233c">' +
                '<b style="font-weight:800">' + esc(c.name || '—') + '</b>' +
                '<span style="color:#8a8578;font-size:12px" dir="ltr">' + esc(c.phone || '') + '</span></button>';
            }).join('')
          : '<div class="hint">مفيش عميل بالاسم أو الرقم ده</div>';
        box.style.display = 'block';
        qa(box, '[data-pick-cust]').forEach(function (b) {
          b.addEventListener('click', function () { choose(b.getAttribute('data-pick-cust')); });
        });
      };
      if (inp) {
        inp.addEventListener('input', function () { draw(inp.value); });
        inp.addEventListener('focus', function () { draw(inp.value); });
      }
      qa(root, '.route-tab, button').forEach(function (b) {
        if (!/بحث أو خريطة|سجل العملاء/.test(b.textContent || '')) return;
        b.addEventListener('click', function () {
          if (panel) panel.style.display = 'block';
          qa(root, '.route-tab').forEach(function (t) { t.classList.toggle('selected', t === b); });
          draw(''); if (inp) inp.focus();
        });
      });
    })(); } catch (e) { if (window.twReport) window.twReport('customerPicker', e); }
    // مفيش عميل مختار = «—» مش بيانات أول عميل في القايمة: الكارت كان بيعرض اسم
    // سارة ورقمها كأنهم مختارين قبل ما التاجر يختار أي حد.
    if (infos[1]) fillInfo(infos[1], d.drop && d.drop.name, d.drop && d.drop.phone, d.drop && d.drop.address);
    else if (infos[0]) fillInfo(infos[0], d.drop && d.drop.name, d.drop && d.drop.phone, d.drop && d.drop.address);
    // «تعديل» كان زرار ميت: الفورم مخفي ومفيش أي هاندلر بيفتحه، فعميل جديد على الخطوة دي
    // ما كانش يتكتب له اسم ولا عنوان أصلاً.
    qa(root, '.edit-btn').forEach(function (btn) {
      var cardEl = btn.closest ? btn.closest('.info-card') : null;
      var form = cardEl ? cardEl.querySelector('.info-edit') : null;
      if (!form) return;
      btn.addEventListener('click', function () {
        var open = form.style.display !== 'none' && form.style.display !== '';
        form.style.display = open ? 'none' : 'block';
        btn.textContent = open ? 'تعديل' : 'إغلاق';
        var first = form.querySelector('input');
        if (!open && first) first.focus();
      });
    });
    // الفورم اسمه .info-edit مش .edit-form، وكانت الحقول بلا ids فمفيش أي ربط بالمسودة:
    // كتابة اسم المستلم أو عنوانه على الخطوة دي ما كانتش بتوصل للأوردر خالص.
    var mapIds = ['newName', 'newPhone', 'newAddr', 'newFloor', 'newLandmark', 'newNote'];
    var recCard = qa(root, '.info-card')[1] || null;
    var recForm = recCard ? recCard.querySelector('.info-edit') : null;
    if (recForm) {
      var recKeys = ['name', 'phone', 'address', 'building', 'landmark', 'note'];
      qa(recForm, 'input').forEach(function (inp, i) {
        if (!inp.id && mapIds[i]) inp.id = mapIds[i];
        if (!recKeys[i]) return;
        inp.addEventListener('input', function () {
          if (!d.drop) d.drop = {};
          d.drop[recKeys[i]] = inp.value;
        });
      });
    }
    // الفورم كان بيفتح على بيانات شخص البروتوتايب (نورا عبد الرحمن) مش على العميل المختار —
    // بنملأه من المسودة/العميل المختار، وكارت الاستلام من عنوان التاجر.
    var seedForm17 = function (cardEl, vals, ids) {
      if (!cardEl) return;
      var form = cardEl.querySelector('.info-edit');
      if (!form) return;
      qa(form, 'input').forEach(function (inp, i) {
        if (ids && ids[i] && !inp.id) inp.id = ids[i];
        if (vals && vals[i] != null) inp.value = vals[i];
      });
    };
    var cards17 = qa(root, '.info-card');
    var pk17 = d.pickup || {};
    seedForm17(cards17[0], [pk17.name || '', pk17.phone || '', pk17.address_text || pk17.address || '', '', '', ''], null);
    var rc17 = d.drop || {};
    seedForm17(cards17[1], [rc17.name || '', rc17.phone || '', rc17.address || '', rc17.building || '', rc17.landmark || '', rc17.note || ''], mapIds);
    var acts = qa(root, '.actions .primary');
    if (acts[0]) acts[0].id = 'toReview';
    var back = qa(root, '.actions .secondary');
    if (back[0]) back[0].id = 'backShip';
    // السطر الصغير تحت العنوان في كارت المستلم كان نص البروتوتايب لكل عميل
    // («٥ / ١١ · أمام مسجد النور · اتصل قبل الوصول»). بيتكتب هنا، آخر البايندر،
    // وبداخل try لوحده عشان لو حصل خطأ ما يوقفش أي حاجة قبله.
    try {
      var subCards = qa(root, '.info-card');
      var setSub = function (cardEl, parts) {
        if (!cardEl) return;
        var sub = cardEl.querySelector('.info-sub');
        if (!sub) return;
        var clean = (parts || []).filter(function (t) { return t && String(t).trim(); });
        if (clean.length) { sub.style.display = ''; sub.textContent = clean.join(' · '); }
        else { sub.style.display = 'none'; }
      };
      var pkA = chosen || {};
      setSub(subCards[0], [pkA.building, pkA.landmark, pkA.note]);
      setSub(subCards[1], [d.drop && d.drop.building, d.drop && d.drop.landmark, d.drop && d.drop.note]);
    } catch (e) { if (window.twReport) window.twReport('summarySub', e); }
  };

  /* ---------- 19: خطوة المراجعة ---------- */
  B['19'] = function (root) {
    var d = S.merchant && S.merchant.draft; if (!d) return;
    var payLabel = { paid: 'مدفوع بالكامل', partial: 'عربون مدفوع', cod: 'الدفع عند الاستلام' };
    qa(root, '.summary-row').forEach(function (row) {
      var label = ((q(row, '.summary-label') || {}).textContent || '').trim();
      var val = q(row, '.summary-value');
      if (!val) return;
      if (label.indexOf('نوع') >= 0 || label.indexOf('الشحنة') >= 0) val.textContent = d.shipment_type || '—';
      else if (label.indexOf('الحجم') >= 0) val.textContent = d.size || '—';
      else if (label.indexOf('الوزن') >= 0) val.innerHTML = '<bdi><span dir="ltr">' + ar(d.weight_kg || 0) + '</span></bdi> كجم';
      else if (label.indexOf('القيمة') >= 0) val.innerHTML = '<bdi><span dir="ltr">' + ar(d.declared_value || 0) + '</span></bdi> جنيه';
      else if (label.indexOf('حالة الدفع') >= 0) val.textContent = payLabel[d.payment_status] || '—';
      else if (label.indexOf('المتبقي') >= 0) val.innerHTML = '<bdi><span dir="ltr">' + ar(d.cod_amount || 0) + '</span></bdi> جنيه';
      else if (label.indexOf('الاستلام') >= 0) val.textContent = (d.pickup && d.pickup.address_text) || '—';
      else if (label.indexOf('التسليم') >= 0) val.textContent = (d.drop && d.drop.address) || '—';
    });
    // سعر المراجعة وأرقامها كانت نسخة البروتوتايب الثابتة (٨ كم / ٢٢ دقيقة / ٦٥ جنيه)
    // والكارت كان بيقرأ من حقل فاضي فيطلع ٠ — الاتنين بقوا من نفس عرض السعر اللي اتحسب
    var qd = d.quote || {};
    var routable = !!(qd.distance_km && qd.price);
    var priceVal = Number(qd.price || 0);
    var statVals = qa(root, '.stat-value');
    if (statVals[0]) statVals[0].innerHTML = routable ? '<bdi><span dir="ltr">' + ar(qd.distance_km) + '</span></bdi> كم' : '—';
    if (statVals[1]) statVals[1].innerHTML = routable ? '<bdi><span dir="ltr">' + ar(qd.duration_min) + '</span></bdi> دقيقة' : '—';
    if (statVals[2]) statVals[2].innerHTML = routable ? '<bdi><span dir="ltr">' + ar(priceVal) + '</span></bdi> جنيه' : '—';
    var price = q(root, '.price-amount');
    if (price) price.innerHTML = routable ? '<bdi><span dir="ltr">' + ar(priceVal) + '</span></bdi> جنيه' : 'مش محسوب';
    // فن البروتوتايب الثابت (٤ شرايح و٤ دبابيس) كان بيرسم مسار على كل أوردر — بقى خريطة حقيقية
    // بنقطتين الأوردر نفسه، ومن غير أي خط لو مفيش نقطتين.
    var art = q(root, '.map-art');
    if (art && !q(root, '#twReviewMap')) {
      var md = document.createElement('div');
      md.id = 'twReviewMap';
      md.style.cssText = 'height:133px;width:100%;border-radius:12px;overflow:hidden;background:#F2EEDC';
      if (art.parentNode) art.parentNode.replaceChild(md, art);
      var mount = function () { if (typeof twRealMap === 'function') twRealMap(md, { pickup: d.pickup, drop: d.drop }); };
      if (window.requestAnimationFrame) window.requestAnimationFrame(mount); else setTimeout(mount, 60);
    }
    var pub = q(root, '.primary-button');
    if (pub && !routable) {
      // مفيش مسار = مفيش نشر. الزرار بيتقفل والسبب مكتوب عليه ورجوع لخطوة العناوين
      pub.disabled = true;
      pub.textContent = 'ثبّت العنوانين على الخريطة الأول';
      pub.style.opacity = '.55';
      pub.style.pointerEvents = 'none';
      if (!q(root, '#backToAddr')) {
        var back = document.createElement('button');
        back.type = 'button';
        back.id = 'backToAddr';
        back.className = 'btn ghost';
        back.style.cssText = 'width:100%;margin-top:8px';
        back.textContent = 'ارجع لخطوة العناوين وثبّت الموقع';
        back.addEventListener('click', function () { S.merchant.view = 'addr'; renderMerchant(); });
        pub.parentNode.insertBefore(back, pub.nextSibling);
      }
      var pn = q(root, '.price-note');
      if (pn) pn.textContent = 'السعر مش محسوب — الأوردر محتاج عنوانين متسجلين على الخريطة';
      if (!q(root, '#unroutableNote')) {
        var note = document.createElement('div');
        note.id = 'unroutableNote';
        note.className = 'notice';
        note.style.marginTop = '8px';
        note.textContent = 'مش قادرين نحسب المسافة والسعر: عنوان الاستلام أو التسليم مش متسجل على الخريطة. ثبّت النقطتين الأول.';
        pub.parentNode.insertBefore(note, pub);
      }
    }
    if (pub) pub.id = 'publish';
    twGuaranteeCard(root, d);
  };


  /* ---------- 24: التفاوض ---------- */
  // سطر التقييم في شاشة التفاوض وكارت المندوب: النجمة موجودة في البروتوتايب، والكود القديم
  // كان بيعيد كتابة السطر كله فيمسح النجمة ويسيب رقم لوحده.
  function ratingLine(value, count) {
    var v = Number(value) || 0;
    var star = '<svg class="star"><use href="#star"></use></svg> ';
    if (!v) return star + '<bdi><span dir="ltr">—</span></bdi>';
    var n = Number(count) || 0;
    return star + '<bdi><span dir="ltr">' + ar(v) + '</span></bdi>' +
      (n ? ' <span>(<bdi><span dir="ltr">' + ar(n) + '</span></bdi>)</span>' : '');
  }

  B['24'] = function (root) {
    var o = order(); if (!o) return;
    var pend = offers('pending');
    var mine = pend.filter(function (f) { return f.side === 'courier'; });
    // التاجر بيتعامل مع عرض مندوب معلّق بس. الوقوع على pend[0] كان بيخلي «قبول»
    // يقبل عرض التاجر نفسه (والعداد يتعبى من رقمه هو) لما مفيش عرض مندوب معلّق.
    var f = mine[0] || null;
    var lastOffer = offers().filter(function (x) { return x.status !== 'withdrawn'; })
      .sort(function (a, b) { return new Date(a.created_at) - new Date(b.created_at); }).pop() || null;
    // هوية المندوب من الأوردر نفسه، مش من العرض المعلّق: المندوب بيفضل مندوب الأوردر
    // سواء عرضه معلّق أو اترد عليه أو انتهى. order() بيرجّع حقول مختصرة، فبنقرا الأوردر الكامل.
    var fullOrder = ((S.data && S.data.merchantOrders) || []).filter(function (x) { return x.id === o.id; })[0] || {};
    var courierOffer = mine[0] || offers().filter(function (x) { return x.side === 'courier' && x.status !== 'withdrawn'; })
      .sort(function (a, b) { return new Date(a.created_at) - new Date(b.created_at); }).pop() || null;
    var cName = fullOrder.courier_name || (courierOffer && courierOffer.courier_name) || 'المندوب';
    set(root, '.title-area .avatar', initials(cName));
    set(root, '.title-area .courier-name', cName);
    var cRating = fullOrder.courier_rating != null ? fullOrder.courier_rating : (courierOffer && courierOffer.courier_rating);
    var cCount = fullOrder.courier_rating_count != null ? fullOrder.courier_rating_count : (courierOffer && courierOffer.courier_rating_count);
    set(root, '.title-area .rating-line', ratingLine(cRating, cCount));
    var ref = q(root, '.reference-line');
    if (ref) ref.innerHTML = '<bdi><span dir="ltr">#' + o.number + '</span></bdi><span class="reference-dot"></span><span>' + shortAddr(o.pickup_address) + ' ← ' + shortAddr(o.drop_address) + '</span>';
    set(root, '.state-label', mine.length ? 'مستني ردك' : 'بانتظار رد المندوب');
    var th = q(root, '.timer-heading span');
    if (th) {
      var cdv = f ? cd(f.expires_at) : null;
      th.innerHTML = !f
        ? 'مفيش عرض من المندوب مستني ردك دلوقتي'
        : cdv
        ? 'العرض هينسحب — فاضل <bdi><span dir="ltr" data-cd="' + f.expires_at + '">' + cdv + '</span></bdi>'
        : 'وقت الرد شغال — العداد بيظهر في آخر ١٠ دقايق';
    }
    var thread = q(root, '.thread');
    if (thread) {
      var tC = thread.querySelector('.message.courier');
      var tM = thread.querySelector('.message.merchant');
      var cTpl = tC ? tC.cloneNode(true) : null;
      var mTpl = tM ? tM.cloneNode(true) : null;
      thread.innerHTML = '';
      // البروتوتايب بيعرض العروض جوه المحادثة نفسها («عرض مبدئي ١٢٠٠ جنيه»)،
      // وكان التاجر بيشوف رسايل فاضية وهو على وشك يقبل رقم مش شايفه.
      var items = [];
      ((S.chat && S.chat.items) || []).forEach(function (m) {
        var isMine = m.side === 'merchant' || m.role === 'merchant' || m.from === 'merchant' || m.author === 'merchant' || m.sender === 'merchant';
        items.push({ t: new Date(m.at || m.created_at || 0).getTime(), mine: isMine, text: m.body || m.text || '' });
      });
      offers().forEach(function (f) {
        if (f.status === 'withdrawn') return;
        items.push({
          t: new Date(f.created_at || 0).getTime(),
          mine: f.side === 'merchant',
          price: f.price,
          eta: f.eta_min,
          who: f.courier_name || ''
        });
      });
      items.sort(function (a, b) { return a.t - b.t; });
      items.forEach(function (it) {
        var tpl = it.mine ? mTpl : cTpl;
        if (!tpl) return;
        var n = tpl.cloneNode(true);
        var body = it.text;
        if (body === undefined) {
          var amount = '<bdi><span dir="ltr">' + ar(it.price) + '</span></bdi> جنيه';
          body = it.mine ? 'عرضك: ' + amount : (it.who ? it.who + ': ' : '') + amount;
          if (it.eta) body += ' — الوصول للاستلام <bdi><span dir="ltr">' + ar(it.eta) + '</span></bdi> دقيقة';
        }
        var txt = q(n, '.message-text');
        if (txt) { if (it.text === undefined) txt.innerHTML = body; else txt.textContent = body; }
        var tm = q(n, '.message-time');
        if (tm && it.t) tm.innerHTML = '<bdi><span dir="ltr">' + timeOf(new Date(it.t).toISOString()) + ' م</span></bdi>';
        thread.appendChild(n);
      });
      if (!thread.children.length) {
        var empty = document.createElement('div');
        empty.className = 'message courier';
        empty.innerHTML = '<div class="message-text">لسه مفيش رسايل — ابدأ التفاوض من الكارت تحت</div>';
        thread.appendChild(empty);
      }
    }
    var input = q(root, '.composer .message-input');
    if (input) { input.id = 'chatInput'; input.readOnly = false; }
    // زرار المايك في البروتوتايب بيتحوّل هنا لزرار إرسال، فسطر «الحد الأقصى ٦٠ ثانية»
    // بيبقى وعد بحاجة الشاشة مش بتعملها. بيتشال لحد ما التفاوض يسجّل صوت فعلاً.
    var md = q(root, '.max-duration');
    if (md) md.style.display = 'none';
    var comp = q(root, '.composer');
    if (comp && !q(comp, '#chatSend')) {
      // البروتوتايب فيه مايك بس (تسجيل صوتي مش مبني). لازم زرار إرسال للنص،
      // فبنحول نفس الدايره لواحد بس: زرار إرسال مكان المايك — مفيش كنترولين.
      var mic = q(comp, '.mic-button');
      var send = document.createElement('button');
      send.className = 'mic-button send-button';
      send.id = 'chatSend';
      send.type = 'button';
      send.setAttribute('aria-label', 'ابعت');
      send.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12H5"></path><path d="M11 6l-6 6 6 6"></path></svg>';
      if (mic) mic.replaceWith(send); else comp.appendChild(send);
    }
    var acts = qa(root, '.actions .action');
    acts.forEach(function (b) {
      var t = (b.textContent || '').trim();
      if (t.indexOf('قبول') >= 0) { if (f) b.setAttribute('data-accept-offer', f.id); else b.style.display = 'none'; }
      else if (t.indexOf('رفض') >= 0) { if (f) b.setAttribute('data-reject-offer', f.id); else b.style.display = 'none'; }
      else if (t.indexOf('تفاوض') >= 0) { if (f) b.setAttribute('data-focus-counter', '1'); else b.style.display = 'none'; }
    });
    // من غير عرض مندوب معلّق مفيش حاجة يتعمل عليها عرض مضاد، فالكارت بيتشال
    // بدل ما يتعبى برقم مش في المحادثة.
    var cardC = q(root, '.counter-card');
    if (cardC && !f) cardC.style.display = 'none';
    // سطر التذكير كان كوبي ثابت من البروتوتايب («المندوب مستني ردك») ويفضل غلط بعد ما التاجر يرد
    var remLine = q(root, '.reminder span');
    if (remLine) {
      remLine.textContent = f
        ? 'المندوب مستني ردك'
        : (lastOffer && lastOffer.side === 'merchant' ? 'مستني رد المندوب' : 'مفيش عرض مفتوح دلوقتي');
    }
    var cv = q(root, '.counter-value');
    if (cv && f) {
      var inp = document.createElement('input');
      inp.id = 'cntp-' + f.id;
      inp.className = 'pb-input counter-input';
      inp.value = ar(f.price || 0);
      inp.setAttribute('inputmode', 'numeric');
      cv.innerHTML = '';
      cv.appendChild(inp);
      qa(root, '.counter-control').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var cur = Number(String(inp.value).replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); })) || 0;
          var delta = (btn.textContent || '').indexOf('+') >= 0 ? 10 : -10;
          inp.value = ar(Math.max(0, cur + delta));
        });
      });
    }
    var so = q(root, '.send-offer');
    if (so && f) so.setAttribute('data-counter-send', f.id);
    var rem = q(root, '.remaining');
    if (rem) {
      // البروتوتايب بيقصد «فاضل كام عرض من الـ٥» = عدد عروض المناديب المسموح بيها ناقص المستخدم
      // الحساب القديم كان بيعدّ عرض التاجر نفسه ويعرض إجمالي العروض في المقام
      var usedC = offers().filter(function (x) { return x.side === 'courier' && x.status !== 'withdrawn'; }).length;
      rem.innerHTML = 'فاضل <bdi><span dir="ltr">' + ar(Math.max(0, 5 - usedC)) + '</span></bdi> من <bdi><span dir="ltr">' + ar(5) + '</span></bdi> عروض';
    }
  };


  /* ---------- 34: الأوردرات المتاحة ---------- */
  /* ---------- 02: الطلبات المتاحة (المندوب) ---------- */
  B['02'] = function (root) {
    // بند ٦٦: ترتيب أولوية الظهور (أقرب مسافة + تقييم التاجر + أولوية الأوردر + دفعة المندوب الجديد)
    var list = ((S.data && S.data.available) || []).slice().sort(function (a, b) {
      var sa = Number(a.visibility_score);
      var sb = Number(b.visibility_score);
      if (isFinite(sa) && isFinite(sb) && sa !== sb) return sb - sa;
      var da = a.courier_distance_km == null ? 1e9 : Number(a.courier_distance_km);
      var db = b.courier_distance_km == null ? 1e9 : Number(b.courier_distance_km);
      return da - db;
    });
    var sortNote = q(root, '.sort-note');
    if (sortNote) sortNote.textContent = 'مرتب حسب الأقرب';
    var wrap = q(root, '.order-list');
    var tpl0 = wrap ? wrap.querySelector('.order-card') : null;
    if (!wrap || !tpl0) return;
    var tpl = tpl0.cloneNode(true);
    wrap.innerHTML = '';
    if (!list.length) {
      var empty = document.createElement('div');
      empty.className = 'order-card';
      empty.innerHTML = '<div class="offers-line" style="padding:14px 0">مفيش أوردرات متاحة دلوقتي — اسحب لتحديث.</div>';
      wrap.appendChild(empty);
    }
    list.forEach(function (o) {
      var c = tpl.cloneNode(true);
      // طلب جوزيف: مكان رقم الأوردر بيعرض وصف الأوردر — ملاحظات التاجر، ولو مفيش: نوع الشحنة والحجم
      var num = q(c, '.order-number');
      if (num) {
        var desc = String(o.notes || '').trim();
        if (!desc) desc = (typeof shortType === 'function' ? shortType(o) : o.shipment_type || 'شحنة') + ' · ' + (o.size || 'وسط');
        num.removeAttribute('dir');
        num.textContent = desc;
        num.style.setProperty('white-space', 'normal', 'important');
        num.style.setProperty('overflow-wrap', 'anywhere', 'important');
        num.style.setProperty('line-height', '1.35', 'important');
      }
      var badge = q(c, '.open-badge');
      if (badge) badge.textContent = (o.stuck_at && o.status === 'pending_support') ? 'معقّلة' : statusLabel(o.status);
      // بند ١٤/١٤٩: اسم التاجر + متوسط تقييمه بنجمة (من غير عدد) + بادج «موثّق» في هيد الكارت
      var ident0 = q(c, '.order-identity');
      if (ident0 && ident0.parentNode) {
        var who = document.createElement('div');
        who.className = 'order-merchant';
        who.style.setProperty('display', 'flex', 'important');
        who.style.setProperty('align-items', 'center', 'important');
        who.style.setProperty('gap', '6px', 'important');
        who.style.setProperty('font-size', '12px', 'important');
        who.style.setProperty('margin-bottom', '2px', 'important');
        who.style.setProperty('white-space', 'nowrap', 'important');
        who.style.setProperty('flex', '0 0 auto', 'important');
        // سطر التاجر والرقم بياخد سطره لوحده فوق باقي الهيد، والشرائح تفضل في صفها

        var rate = o.merchant_rating && o.merchant_rating.avg ? Math.round(Number(o.merchant_rating.avg) * 10) / 10 : null;
        var rateTxt = rate == null ? '' : '<span class="star-inline" dir="ltr">' + String(rate) + ' ★</span>';
        // رقم الأوردر الكامل جنب اسم التاجر: المندوب محتاجه ليطابق الكارت مع الرحلة،
        // ووصف الشحنة اللي طلبه المستخدم فضل في مكانه تحت
        who.innerHTML = '<b>' + esc(o.pickup_name || 'التاجر') + '</b>' + rateTxt +
          (o.merchant_verified === false ? '' : '<span class="chip green">موثّق</span>');
        // اسم التاجر ورقم الأوردر في بلوك فوق الهيد — بره صندوق الهيد عشان ما يتزاحموش مع الشرائح
        var topBox = document.createElement('div');
        topBox.className = 'tw-card-top';
        topBox.style.setProperty('display', 'flex', 'important');
        topBox.style.setProperty('flex-wrap', 'wrap', 'important');
        topBox.style.setProperty('align-items', 'center', 'important');
        topBox.style.setProperty('column-gap', '6px', 'important');
        topBox.appendChild(who);
        var headParent = q(c, '.card-head');
        if (headParent && headParent.parentNode) headParent.parentNode.insertBefore(topBox, headParent);
        else ident0.parentNode.insertBefore(topBox, ident0);
        // رقم الأوردر الكامل في سطر مستقل تحت الهيد — المندوب محتاجه ليطابق الكارت مع الرحلة.
        // بره صندوق الهيد عشان ما يتزاحمش مع اسم التاجر ولا الشرائح على أي عرض شاشة
        var idLine = document.createElement('div');
        idLine.className = 'tw-card-id';
        idLine.setAttribute('dir', 'ltr');
        idLine.style.setProperty('font-size', '11px', 'important');
        idLine.style.setProperty('font-weight', '700', 'important');
        idLine.style.setProperty('color', '#6b6b6b', 'important');
        idLine.style.setProperty('margin', '2px 0 0 10px', 'important');
        idLine.style.setProperty('text-align', 'left', 'important');
        idLine.textContent = '#' + String(o.number || '');
        topBox.appendChild(idLine);
      }
      // بند ١٠٨ + قرار ٦٧ — خروج متعمد عن البروتوتايب (مسجل في merchant-pass.md):
      // البروتوتايب مفيهوش خانة لعدد العروض ولا لوقت نافذة العروض، والوثيقة بتطلبهم على الكارت
      if (typeof offerWindowLeft === 'function' && !c.querySelector('.tw-offer-window')) {
        var wl = document.createElement('div');
        wl.className = 'tw-offer-window';
        wl.style.cssText = 'font-size:11px;font-weight:700;color:#8a7434;margin:4px 0 0';
        var wleft = offerWindowLeft(o);
        var wtxt = wleft === 'انتهت' ? 'نافذة العروض قفلت' : (wleft && wleft !== '—' ? wleft + ' على نافذة العروض' : '');
        var nOff = Number(o.offers_count || 0);
        var cntTxt = nOff === 0 ? 'مفيش عروض' : nOff === 1 ? 'عرض واحد' : nOff === 2 ? 'عرضين'
          : nOff <= 10 ? '<bdi><span dir="ltr">' + ar(nOff) + '</span></bdi> عروض'
          : '<bdi><span dir="ltr">' + ar(nOff) + '</span></bdi> عرض';
        // سطر واحد ما يتكسرش: الوقت المتبقي الأول وبعده عدد العروض
        var shortLeft = wleft === 'انتهت' ? 'نافذة العروض قفلت' : (wleft || '').replace(' على نافذة العروض', '');
        wl.innerHTML = (shortLeft ? shortLeft + ' · ' : '') + cntTxt;
        wl.style.setProperty('white-space', 'nowrap', 'important');
        var anchorW = q(c, '.shipment-line') || q(c, '.order-identity');
        if (anchorW && anchorW.parentNode) anchorW.parentNode.insertBefore(wl, anchorW.nextSibling);
        else c.appendChild(wl);
      }
      // بند ٢٥٣: مسافة المندوب ← التاجر على الكارت، والعناوين الحقيقية بدل النص الثابت
      var pk = q(c, '.address.pickup');
      if (pk) pk.textContent = shortAddr(o.pickup_address);
      var dr = q(c, '.address.dropoff');
      if (dr) dr.textContent = shortAddr(o.drop_address);
      var fromYou = o.courier_distance_km != null ? o.courier_distance_km : o.distance_from_you_km;
      var distBox = q(c, '.distance');
      if (distBox && fromYou != null) {
        distBox.innerHTML = '<bdi><span dir="ltr">' + ar(fromYou) + '</span></bdi> كم';
        distBox.setAttribute('title', 'المسافة منك لنقطة الاستلام');
      }
      var meta = qa(c, '.meta-item');
      if (meta[0] && fromYou != null) {
        var numEl = q(meta[0], '.num');
        if (numEl) numEl.innerHTML = '<bdi><span dir="ltr">' + ar(fromYou) + '</span></bdi>';
        meta[0].setAttribute('title', 'المسافة منك لنقطة الاستلام');
      }
      // بند ٢٥٣: من غير موقع مفيش «مسافة منك» — منعرضش مسافة المسار على إنها مسافتك
      qa(c, '.meta-item').forEach(function (m) {
        if (!/كم/.test(m.textContent || '')) return;
        if (fromYou != null) return;
        var n = q(m, '.num');
        if (n) n.textContent = '—';
        m.setAttribute('title', 'فعّل الموقع عشان تشوف المسافة منك لنقطة الاستلام');
      });
      // الترتيب بيتطبق على قائمة الأوردرات نفسها كمان (بند ٦٦)
      var rt0 = qa(c, '.route-place');
      if (rt0[0]) rt0[0].textContent = shortAddr(o.pickup_address);
      if (rt0[1]) rt0[1].textContent = shortAddr(o.drop_address);
      // بند ٣٠١: مين اللي ألغى
      if (o.status === 'cancelled' && o.cancelled_by) {
        var cancelLine = document.createElement('div');
        cancelLine.className = 'cancelled-by';
        cancelLine.textContent = 'اتلغى بواسطة ' + ({ merchant: 'التاجر', courier: 'المندوب', support: 'الدعم', merchant_absent: 'المندوب (التاجر كان غايب)' }[o.cancelled_by] || '—');
        c.appendChild(cancelLine);
      }
      // الصف العلوي: الوصف يبدأ من أول الكارت مع البادينج، مفيش سطر فاضي فوقه
      var headRow = q(c, '.card-head');
      if (headRow) {
        headRow.style.setProperty('height', 'auto', 'important');
        headRow.style.setProperty('flex', '0 0 auto', 'important');
        headRow.style.setProperty('align-items', 'flex-start', 'important');
        headRow.style.setProperty('white-space', 'normal', 'important');
      }
      var ident = q(c, '.order-identity');
      if (ident) {
        ident.style.setProperty('align-items', 'flex-start', 'important');
        ident.style.setProperty('white-space', 'normal', 'important');
        ident.style.setProperty('flex-wrap', 'wrap', 'important');
      }
      // الكارت يطول مع المحتوى بدل ما يقطع نص طويل، ويفضل بنفس الطول لما المحتوى قصير
      c.style.setProperty('height', 'auto', 'important');
      c.style.setProperty('flex', '0 0 auto', 'important');
      c.style.setProperty('min-height', '175px', 'important');
      // سعر التوصيل عمود ثابت على الشمال، والوصف والعناوين بتبدأ من أول الكارت تحته مباشرة
      // من غير ما سعر التوصيل يزق الصفوف لتحت ويسيب فراغ
      var priceBox = q(c, '.merchant-price');
      if (priceBox && headRow) {
        c.style.setProperty('position', 'relative', 'important');
        priceBox.style.setProperty('position', 'absolute', 'important');
        priceBox.style.setProperty('top', '8px', 'important');
        priceBox.style.setProperty('left', '8px', 'important');
        priceBox.style.setProperty('z-index', '1', 'important');
        // مساحة محجوزة على شمال النص عشان ما يركبش على السعر لما يلف
        var reserve = '52px';
        headRow.style.setProperty('padding-left', reserve, 'important');
        qa(c, '.address').forEach(function (a) {
          a.style.setProperty('padding-left', reserve, 'important');
        });
      }
      var price = q(c, '.merchant-price .num');
      // الرقم كان عريان تحت «التوصيل» — بقى معاه وحدته عشان ما يتقريش كعداد
      if (price) price.innerHTML = '<bdi><span dir="ltr">' + ar(o.suggested_price || 0) + '</span></bdi><span style="font-size:12px;font-weight:800"> جنيه</span>';
      // سعر التوصيل أكبر رقم في الكارت، وشيب المناولة بوزن وحجم عاديين
      var priceStrong = q(c, '.merchant-price strong');
      if (priceStrong) { priceStrong.style.setProperty('font-size', '24px', 'important'); priceStrong.style.setProperty('line-height', '1.15', 'important'); }
      var priceNum = q(c, '.merchant-price .num');
      if (priceNum) { priceNum.style.setProperty('font-size', '24px', 'important'); priceNum.style.setProperty('font-weight', '900', 'important'); }
      var priceLab = q(c, '.merchant-price > span');
      if (priceLab) priceLab.style.setProperty('font-size', '12px', 'important');
      var handleChip = q(c, '.handling-chip');
      if (handleChip) { handleChip.style.setProperty('font-weight', '400', 'important'); handleChip.style.setProperty('font-size', '11px', 'important'); }
      var pk = q(c, '.address.pickup span');
      if (pk) pk.textContent = shortAddr(o.pickup_address) + ' (التاجر)';
      var dr = q(c, '.address.dropoff span');
      if (dr) dr.textContent = shortAddr(o.drop_address) + ' (المستلم)';
      // عنوان طويل يلف بدل ما يتقطع
      qa(c, '.address').forEach(function (a) {
        a.style.setProperty('height', 'auto', 'important');
        a.style.setProperty('flex', '0 0 auto', 'important');
        a.style.setProperty('white-space', 'normal', 'important');
        a.style.setProperty('line-height', '1.35', 'important');
        a.style.setProperty('align-items', 'flex-start', 'important');
        var svg = a.querySelector('svg');
        if (svg) { svg.style.setProperty('flex', 'none', 'important'); svg.style.setProperty('margin-top', '1px', 'important'); }
        var sp = a.querySelector('span');
        if (sp) { sp.style.setProperty('white-space', 'normal', 'important'); sp.style.setProperty('overflow-wrap', 'anywhere', 'important'); }
      });
      // أيقونات الموقع: دبوس استلام على عنوان التاجر ودبوس تسليم على عنوان المستلم + أيقونات المسار والوقت
      var NAVY = '#0B1B3A', ORANGE = '#E36D42', GREEN = '#1F9D55';
      // دبوس مليان (بلوك) مش إطار — والقطة الداخلية بلون الكارت
      var pinSvg = function (el, color) {
        if (!el) return;
        el.setAttribute('viewBox', '0 0 24 24');
        el.setAttribute('fill', color);
        el.setAttribute('stroke', color);
        el.setAttribute('stroke-width', '1.4');
        el.setAttribute('stroke-linejoin', 'round');
        el.innerHTML = '<path d="M12 22.4s7.4-7.6 7.4-13.1A7.4 7.4 0 0 0 4.6 9.3c0 5.5 7.4 13.1 7.4 13.1z"></path>' +
          '<circle cx="12" cy="9.2" r="2.6" fill="#FFF9F1" stroke="none"></circle>';
      };
      var parcel = q(c, '.card-parcel');
      if (parcel) {
        parcel.setAttribute('viewBox', '0 0 36 38');
        parcel.setAttribute('fill', 'none');
        parcel.setAttribute('stroke', ORANGE);
        parcel.setAttribute('stroke-width', '2.1');
        parcel.setAttribute('stroke-linejoin', 'round');
        parcel.innerHTML = '<path d="M3 11 18 3l15 8v19l-15 6L3 30z"></path><path d="M3 11l15 9 15-9M18 20v16"></path><path d="m11 7 15 8M18 3l15 8"></path>';
      }
      pinSvg(q(c, '.address.pickup svg.pin-icon'), ORANGE);
      pinSvg(q(c, '.address.dropoff svg.pin-icon'), GREEN);
      var metaIcons = qa(c, '.trip-meta .meta-item svg.icon');
      if (metaIcons[0]) {
        metaIcons[0].setAttribute('viewBox', '0 0 24 24');
        metaIcons[0].setAttribute('fill', 'none');
        metaIcons[0].setAttribute('stroke', ORANGE);
        metaIcons[0].setAttribute('stroke-width', '1.9');
        metaIcons[0].setAttribute('stroke-linecap', 'round');
        metaIcons[0].innerHTML = '<path d="M6.6 17.4 17.4 6.6" stroke-dasharray="2 2.4"></path>' +
          '<circle cx="5" cy="19" r="2.1" fill="' + ORANGE + '" stroke="none"></circle>' +
          '<circle cx="19" cy="5" r="2.1" fill="' + ORANGE + '" stroke="none"></circle>';
      }
      if (metaIcons[1]) {
        metaIcons[1].setAttribute('viewBox', '0 0 24 24');
        metaIcons[1].setAttribute('fill', 'none');
        metaIcons[1].setAttribute('stroke', ORANGE);
        metaIcons[1].setAttribute('stroke-width', '1.9');
        metaIcons[1].setAttribute('stroke-linecap', 'round');
        metaIcons[1].innerHTML = '<circle cx="12" cy="12" r="8.4"></circle><path d="M12 7.6V12l3 1.9"></path>';
      }
      // أيقونات صف الرحلة: اللون بالـ inline style عشان CSS البروتوتايب بيغلب الـ attribute
      qa(c, '.trip-meta svg').forEach(function (svg) {
        svg.style.stroke = ORANGE;
        svg.style.color = ORANGE;
        svg.querySelectorAll('path,circle').forEach(function (sh) {
          if (sh.getAttribute('stroke') !== 'none') sh.style.stroke = ORANGE;
        });
      });
      var carIcon = q(c, '.trip-meta .vehicle-icon svg.icon');
      if (carIcon) {
        carIcon.setAttribute('viewBox', '0 0 24 24');
        carIcon.setAttribute('fill', 'none');
        carIcon.setAttribute('stroke', ORANGE);
        carIcon.setAttribute('stroke-width', '1.9');
        carIcon.setAttribute('stroke-linejoin', 'round');
        carIcon.innerHTML = '<path d="M4 16.4v-2.2c0-.5.2-1 .5-1.4l1.4-2.1c.3-.5.9-.8 1.5-.8h9.2c.6 0 1.2.3 1.5.8l1.4 2.1c.3.4.5.9.5 1.4v2.2"></path>' +
          '<path d="M4 16.4h16"></path>' +
          '<circle cx="7.4" cy="17.9" r="1.5"></circle><circle cx="16.6" cy="17.9" r="1.5"></circle>';
      }

      var meta = qa(c, '.trip-meta .meta-item .num');
      if (meta[0]) meta[0].textContent = ar(o.distance_km || 0);
      if (meta[1]) meta[1].textContent = ar(o.duration_min || 0);
      // خانة الدفع عند الاستلام بتختفي خالص لو مفيش COD — بدل ما تكرر سعر التوصيل
      var cod = q(c, '.price-row .price-cell');
      if (cod) {
        if (!o.cod_amount) {
          cod.style.display = 'none';
        } else {
          var lab = cod.querySelector('span');
          var val = cod.querySelector('.num');
          if (lab) lab.textContent = 'الدفع عند الاستلام';
          if (val) val.textContent = ar(o.cod_amount);
        }
      }
      // سعر الشحنة = القيمة المعلنة، خلية مستقلة بعد خلية الدفع عشان ما تتلخبطش مع سعر التوصيل
      var priceRow2 = q(c, '.price-row');
      if (priceRow2 && o.declared_value) {
        var declaredCell = document.createElement('div');
        declaredCell.className = 'declared-cell';
        declaredCell.style.setProperty('display', 'flex', 'important');
        declaredCell.style.setProperty('flex-direction', 'column', 'important');
        declaredCell.style.setProperty('align-items', 'flex-start', 'important');
        declaredCell.style.setProperty('font-size', '10px', 'important');
        declaredCell.style.setProperty('margin-inline-end', '12px', 'important');
        declaredCell.style.setProperty('white-space', 'nowrap', 'important');
        declaredCell.innerHTML = '<span style="font-size:10px;font-weight:700;color:#778092">سعر الشحنة</span>' +
          '<strong style="font-size:12px;font-weight:900;color:#0B1B3A"><span class="num" dir="ltr">' + ar(o.declared_value) + '</span></strong>';
        priceRow2.insertBefore(declaredCell, priceRow2.firstChild);
      }
      var spec = q(c, '.parcel-spec');
      if (spec) spec.textContent = ar(o.weight_kg || 0) + ' كجم · ' + (o.size || '—');
      var chip = q(c, '.handling-chip');
      if (chip) {
        var tag = String(o.handling_tags || '').split(',')[0];
        if (tag) {
          chip.textContent = tag;
          chip.style.setProperty('font-size', '8.4px', 'important');
          chip.style.setProperty('font-weight', '400', 'important');
        } else chip.style.display = 'none';
      }
      // الشيب على نفس خط نص الصف: السطر والشيب والملاحظة كلهم inline-flex متركزين
      var parcelLine = q(c, '.parcel-line');
      if (parcelLine) {
        parcelLine.style.setProperty('display', 'inline-flex', 'important');
        parcelLine.style.setProperty('align-items', 'center', 'important');
      }
      if (chip && chip.style.display !== 'none') {
        chip.style.setProperty('display', 'inline-flex', 'important');
        chip.style.setProperty('align-items', 'center', 'important');
        chip.style.setProperty('line-height', '1.2', 'important');
      }
      var note = q(c, '.parcel-note');
      if (note) {
        note.textContent = 'قابل للتفاوض';
        note.style.setProperty('display', 'inline-flex', 'important');
        note.style.setProperty('align-items', 'center', 'important');
        note.style.setProperty('line-height', '1.2', 'important');
        // نفس معاملة باقي ليبلات الكارت: صغير ووزن عادي
        note.style.setProperty('font-size', '9px', 'important');
        note.style.setProperty('font-weight', '400', 'important');
        note.style.setProperty('line-height', '1.5', 'important');
        note.style.setProperty('color', '#778092', 'important');
      }
      var offerBtn = q(c, '.offer-button');
      if (offerBtn) offerBtn.setAttribute('data-open-c', o.id);
      var myBtn = q(c, '.my-offers-button');
      // العدد اللي على الزرار لازم يعد العروض السارية بس — نفس اللي في عدّاد الكارت،
      // وإلا المندوب يشوف «عرض واحد» جنب «عروضي (٢)» والاتنين صح في نظر مختلف
      var mine = (((S.data && S.data.myOffers) || []).filter(function (f) { return f.order_id === o.id && f.status === 'pending'; })).length;
      if (myBtn) {
        if (mine > 0) {
          myBtn.style.removeProperty('display');
          myBtn.innerHTML = 'عروضي (<span class="num" dir="ltr">' + ar(mine) + '</span>)';
          myBtn.setAttribute('data-open-c', o.id);
        } else {
          // مفيش عروض سارية للمندوب على الأوردر ده — الزرار ما يظهرش أصلًا
          myBtn.style.setProperty('display', 'none', 'important');
        }
      }
      // سطر العروض اللي تحت الأزرار اتشال بالكامل — مش مجرد تصغير
      qa(c, '.offers-line').forEach(function (el) { el.remove(); });
      c.setAttribute('data-open-c', o.id);
      wrap.appendChild(c);
    });
    // الناف بار بتاع ٠٢ بيستخدم نفس مكوّن الناف بار بتاع التطبيق (data-nav) — السلوك المعروف شغال
    var navKeys = ['available', 'mine', 'offers', 'wallet', 'account'];
    var navIcons = ['home', 'list', 'tag', 'wallet', 'user'];
    var curView = (S.courier && S.courier.view) || 'available';
    qa(root, '.bottom-nav .nav-item').forEach(function (n, i) {
      n.setAttribute('data-nav', navKeys[i] || 'available');
      n.style.cursor = 'pointer';
      n.classList.toggle('selected', curView === navKeys[i]);
      // سبرايت البروتوتايب مش موجود، فالأيقونات بترسم هنا بنفس شكل أيقونات التطبيق
      var svg = n.querySelector('svg');
      var key = navIcons[i];
      if (svg && key && window.ICON_SET && window.ICON_SET[key]) {
        var holder = document.createElement('span');
        holder.innerHTML = window.ICON_SET[key];
        var fresh = holder.firstChild;
        if (fresh) { fresh.setAttribute('class', svg.getAttribute('class') || 'icon'); svg.replaceWith(fresh); }
      }
    });
  };


  B['34'] = function (root) {
    // بند ٦٦: ترتيب أولوية الظهور
    var list = ((S.data && S.data.available) || []).slice().sort(function (a, b) {
      var sa = Number(a.visibility_score);
      var sb = Number(b.visibility_score);
      if (isFinite(sa) && isFinite(sb) && sa !== sb) return sb - sa;
      var da = a.courier_distance_km == null ? 1e9 : Number(a.courier_distance_km);
      var db = b.courier_distance_km == null ? 1e9 : Number(b.courier_distance_km);
      return da - db;
    });
    var first = q(root, '.screen-body .order-card');
    var parent = first ? first.parentNode : null;
    var tpl = first ? first.cloneNode(true) : null;
    if (!parent || !tpl) return;
    parent.innerHTML = '';
    if (!list.length) {
      var empty = document.createElement('div');
      empty.className = 'card';
      empty.style.margin = '12px 16px';
      empty.textContent = 'مفيش أوردرات متاحة دلوقتي';
      parent.appendChild(empty);
      return;
    }
    list.forEach(function (o) {
      var n = tpl.cloneNode(true);
      set(n, '.merchant-name', o.merchant_name || o.pickup_name || 'التاجر');
      // البروتوتايب مبيعرّفش التاجر خالص على كارت الأوردر المتاح، والبند ١٤ بيطلب البادج
      // في المكان اللي المندوب بيتعرف فيه على التاجر — فبنضيف سطر التاجر هنا ونحط عليه البادج
      var idEl = q(n, '.order-id');
      if (idEl && !q(n, '.merchant-line')) {
        var mline = document.createElement('div');
        mline.className = 'merchant-line';
        mline.style.cssText = 'display:flex;align-items:center;gap:6px;margin-top:2px;font-size:11px;color:#6b6b6b';
        mline.innerHTML = '<span class="merchant-line-name">' + esc(o.merchant_name || o.pickup_name || 'التاجر') + '</span>';
        if (o.merchant_verified) {
          var bdg = document.createElement('span');
          bdg.className = 'verified-badge';
          bdg.textContent = 'موثّق';
          bdg.style.cssText = 'padding:1px 7px;border-radius:999px;background:#E8F5E9;color:#1B7F3B;font-size:10px;font-weight:700';
          mline.appendChild(bdg);
        }
        idEl.parentNode.insertBefore(mline, idEl.nextSibling);
      }
      // بند ١٤٩: متوسط التقييم بنجمة واحدة ومن غير عدد التقييمات
      var mAvg = o.merchant_rating && o.merchant_rating.avg ? Math.round(Number(o.merchant_rating.avg) * 10) / 10 : null;
      var mRate = q(n, '.merchant-rating');
      if (mRate) {
        if (mAvg == null) {
          mRate.style.setProperty('display', 'none', 'important');
        } else {
          mRate.style.removeProperty('display');
          set(mRate, 'bdi', '<bdi><span dir="ltr">' + String(mAvg) + ' ★</span></bdi>');
        }
      }
      // بند ١٤: بادج «موثّق» حسب توثيق التاجر الحقيقي — والكارت في البروتوتايب مفيهوش عنصر للبادج،
      // فبنعمله هنا جنب اسم التاجر بدل ما الكود يدوّر على عنصر مش موجود
      var ver = q(n, '.verified-badge') || q(n, '.merchant-verified');
      if (!ver && o.merchant_verified) {
        var nameEl = q(n, '.merchant-name');
        ver = document.createElement('span');
        ver.className = 'verified-badge';
        ver.textContent = 'موثّق';
        ver.style.cssText = 'display:inline-block;margin-inline-start:6px;padding:1px 7px;border-radius:999px;background:#E8F5E9;color:#1B7F3B;font-size:10px;font-weight:700';
        if (nameEl && nameEl.parentNode) nameEl.parentNode.insertBefore(ver, nameEl.nextSibling);
        else return;
      }
      if (ver) {
        if (o.merchant_verified === false) ver.style.setProperty('display', 'none', 'important');
        else ver.style.removeProperty('display');
      }
      set(n, '.shipment-type', o.shipment_type || '—');
      set(n, '.shipment-status', statusLabel(o.status));
      var parcel = qa(n, '.parcel-item');
      if (parcel[0]) parcel[0].innerHTML = '<bdi><span dir="ltr">' + ar(o.weight_kg || 0) + '</span></bdi> كجم';
      if (parcel[1]) parcel[1].innerHTML = '<bdi><span dir="ltr">' + (o.size || '—') + '</span></bdi>';
      var places = qa(n, '.route-place');
      if (places[0]) places[0].textContent = shortAddr(o.pickup_address);
      if (places[1]) places[1].textContent = shortAddr(o.drop_address);
      // بند ٢٥٣: مسافة المندوب ← التاجر لما الموقع معروف
      var fromYou34 = o.courier_distance_km != null ? o.courier_distance_km : o.distance_from_you_km;
      var distEl = q(n, '.distance');
      set(n, '.distance', '<bdi><span dir="ltr">' + ar(fromYou34 != null ? fromYou34 : o.distance_km || 0) + '</span></bdi> كم');
      if (distEl && fromYou34 != null) distEl.setAttribute('title', 'المسافة منك لنقطة الاستلام');
      set(n, '.duration', '<bdi><span dir="ltr">' + ar(o.duration_min || 0) + '</span></bdi> دقيقة');
      var money = qa(n, '.money-value');
      if (money[0]) money[0].innerHTML = '<bdi><span dir="ltr">' + ar(o.suggested_price || 0) + '</span></bdi> جنيه';
      if (money[1]) money[1].innerHTML = '<bdi><span dir="ltr">' + ar(o.cod_amount || 0) + '</span></bdi> جنيه';
      var oc = q(n, '.offer-count');
      if (oc) oc.innerHTML = '<bdi><span dir="ltr">' + ar(o.offers_count || 0) + '</span></bdi> عروض';
      var prim = q(n, '.action-primary');
      if (prim) prim.setAttribute('data-open-c', o.id);
      var sec = q(n, '.action-secondary');
      if (sec) sec.setAttribute('data-open-c', o.id);
      n.setAttribute('data-open-c', o.id);
      parent.appendChild(n);
    });
  };

  /* ---------- 36: تفاصيل الأوردر المتاح ---------- */
  B['36'] = function (root) {
    var o = ((S.data && S.data.available) || []).filter(function (x) { return x.id === S.courier.orderId; })[0] || (S.data && S.data.available || [])[0];
    if (!o) return;
    set(root, '.subtitle', (o.shipment_type || '—') + ' · ' + statusLabel(o.status));
    set(root, '.merchant-name', o.pickup_name || 'التاجر');
    var mrAvg = o.merchant_rating && typeof o.merchant_rating === 'object' ? o.merchant_rating.avg : o.merchant_rating;
    set(root, '.merchant-rating bdi', '<bdi><span dir="ltr">' + (mrAvg ? ar(Math.round(Number(mrAvg) * 10) / 10) : '—') + '</span></bdi>');
    qa(root, '.data-row').forEach(function (row) {
      var label = ((q(row, '.data-label') || {}).textContent || '').trim();
      var val = q(row, '.data-value');
      if (!val) return;
      if (label.indexOf('الحجم') >= 0) val.innerHTML = '<bdi><span dir="ltr">' + (o.size || '—') + '</span></bdi>';
      else if (label.indexOf('الوزن') >= 0) val.innerHTML = '<bdi><span dir="ltr">' + ar(o.weight_kg || 0) + '</span></bdi> كجم';
      else if (label.indexOf('القيمة') >= 0) val.innerHTML = '<bdi><span dir="ltr">' + ar(o.declared_value || 0) + '</span></bdi> جنيه';
    });
    var metrics = qa(root, '.metric-value');
    if (metrics[0]) metrics[0].innerHTML = '<bdi><span dir="ltr">' + ar(o.distance_km || 0) + '</span></bdi> كم';
    if (metrics[1]) metrics[1].innerHTML = '<bdi><span dir="ltr">' + ar(o.duration_min || 0) + '</span></bdi> دقيقة';
    var places = qa(root, '.route-place');
    if (places[0]) places[0].textContent = shortAddr(o.pickup_address);
    if (places[1]) places[1].textContent = shortAddr(o.drop_address);
    var money = qa(root, '.money-value');
    if (money[0]) money[0].innerHTML = '<bdi><span dir="ltr">' + ar(o.suggested_price || 0) + '</span></bdi> جنيه';
    if (money[1]) money[1].innerHTML = '<bdi><span dir="ltr">' + ar(o.cod_amount || 0) + '</span></bdi> جنيه';
    var chat = q(root, '.chat-action');
    if (chat) chat.setAttribute('data-open-chat', '1');
    var prim = q(root, '.primary-button');
    if (prim) {
      var open = myPending();
      if (open) {
        prim.textContent = 'متابعة التفاوض';
        prim.addEventListener('click', function () { S.courier.view = 'negotiation'; renderCourier(); });
      } else {
        prim.addEventListener('click', function () { S.courier.view = 'offer'; renderCourier(); });
      }
    }
  };


  /* ---------- 37: قدّم عرض ---------- */
  B['37'] = function (root) {
    var o = cOrder(); if (!o) return;
    var inp = document.createElement('input');
    inp.className = 'pb-input pb-price-input';
    inp.id = 'offerPrice';
    inp.setAttribute('inputmode', 'decimal');
    inp.placeholder = 'سعرك';
    if (o.suggested_price) inp.value = arNum(o.suggested_price);
    var amount = q(root, '.price-amount');
    if (amount) { amount.innerHTML = ''; amount.appendChild(inp); }
    var ref = q(root, '.reference-price');
    if (ref) ref.innerHTML = 'سعر التاجر <bdi><span dir="ltr">' + ar(o.suggested_price || 0) + '</span></bdi> جنيه';
    var pills = qa(root, '.arrival-pill');
    var base = Number(o.duration_min) || 30;
    var values = [15, 30, 45];
    var chosen = values.reduce(function (a, b) { return Math.abs(b - base) < Math.abs(a - base) ? b : a; }, 15);
    function paint() {
      pills.forEach(function (p, i) {
        if (values[i] === chosen) p.classList.add('selected'); else p.classList.remove('selected');
      });
      var rows = qa(root, '.summary-row');
      if (rows[0]) { var v1 = q(rows[0], '.summary-value'); if (v1) v1.innerHTML = '<bdi><span dir="ltr">' + ar(toNum(inp.value)) + '</span></bdi> جنيه'; }
      if (rows[1]) { var v2 = q(rows[1], '.summary-value'); if (v2) v2.innerHTML = '<bdi><span dir="ltr">' + ar(chosen) + '</span></bdi> دقيقة'; }
    }
    pills.forEach(function (p, i) {
      p.addEventListener('click', function () { chosen = values[i]; paint(); });
    });
    inp.addEventListener('input', paint);
    var info = q(root, '.info-line span');
    var used = mySideOffers().filter(function (f) { return f.status !== 'withdrawn'; }).length;
    if (info) info.innerHTML = 'فاضل <bdi><span dir="ltr">' + ar(Math.max(0, 5 - used)) + '</span></bdi> من <bdi><span dir="ltr">' + ar(5) + '</span></bdi> عروض';
    paint();
    var send = q(root, '.primary-button');
    if (send) {
      send.addEventListener('click', async function () {
        var price = toNum(inp.value);
        if (!price) return toast('اكتب سعرك الأول', true);
        send.disabled = true;
        try {
          await api('/api/orders/' + o.id + '/offers', { price: price, eta_min: chosen });
          await loadOffers(o.id, 'courier');
          await refresh();
          S.courier.view = 'negotiation';
          renderCourier();
          toast('عرضك اتبعت للتاجر');
        } catch (e) {
          send.disabled = false;
          toast(e.message, true);
        }
      });
    }
  };

  /* ---------- 38: التفاوض مع التاجر ---------- */
  B['38'] = function (root) {
    var o = cOrder(); if (!o) return;
    var mine = myPending(), theirs = theirPending();
    var act = theirs || mine;
    var title = q(root, '.state-title');
    if (title) title.textContent = theirs ? 'دورك' : (mine ? 'مستني ردك' : 'العرض انتهى');
    var timer = q(root, '.timer span');
    if (timer) {
      var cd2 = act ? cd(act.expires_at) : null;
      timer.innerHTML = !act
        ? 'مفيش عرض مفتوح دلوقتي'
        : cd2
        ? 'العرض هينسحب — فاضل <bdi><span dir="ltr" data-cd="' + act.expires_at + '">' + cd2 + '</span></bdi>'
        : leftText(act.expires_at);
    }
    var rem = q(root, '.remaining span');
    var used = mySideOffers().filter(function (f) { return f.status !== 'withdrawn'; }).length;
    if (rem) rem.innerHTML = 'فاضل <bdi><span dir="ltr">' + ar(Math.max(0, 5 - used)) + '</span></bdi> من <bdi><span dir="ltr">' + ar(5) + '</span></bdi> عروض';

    var thread = q(root, '.thread');
    if (thread) {
      var outTpl = q(thread, '.message.outgoing');
      var inTpl = q(thread, '.message.incoming');
      outTpl = outTpl ? outTpl.cloneNode(true) : null;
      inTpl = inTpl ? inTpl.cloneNode(true) : null;
      var sys = q(thread, '.system-message');
      qa(thread, '.message').forEach(function (n) { n.remove(); });
      var items = [];
      cOffers().forEach(function (f) {
        // عرض مندوب تاني على نفس الأوردر مكانه مش هنا، وكان بيطلع في التفاوض مكتوب «عرضك»
        if (f.side === 'courier' && !isMyOffer(f)) return;
        items.push({ t: new Date(f.created_at).getTime(), side: f.side, price: f.price, eta: f.eta_min });
      });
      ((S.chat && S.chat.items) || []).forEach(function (m) {
        items.push({ t: new Date(m.at).getTime(), side: m.sender === 'courier' ? 'courier' : 'merchant', text: m.body, voice: m.kind === 'voice' });
      });
      items.sort(function (a, b) { return a.t - b.t; });
      items.forEach(function (it) {
        var tpl = it.side === 'courier' ? outTpl : inTpl;
        if (!tpl) return;
        var node = tpl.cloneNode(true);
        if (it.text !== undefined) {
          set(node, '.message-text', (it.side === 'merchant' ? 'التاجر: ' : '') + esc(it.text));
        } else if (it.side === 'courier') {
          set(node, '.message-text', 'عرضك: <bdi><span dir="ltr">' + ar(it.price) + '</span></bdi> جنيه' + (it.eta ? '<br>الوصول للاستلام: <bdi><span dir="ltr">' + ar(it.eta) + '</span></bdi> دقيقة' : ''));
        } else {
          set(node, '.message-text', 'التاجر: <bdi><span dir="ltr">' + ar(it.price) + '</span></bdi> جنيه؟');
        }
        var tm = q(node, '.message-time');
        if (tm) tm.innerHTML = '<bdi><span dir="ltr">' + hhmm(it.t) + '</span></bdi>';
        if (sys) thread.insertBefore(node, sys); else thread.appendChild(node);
      });
      if (sys) sys.textContent = theirs ? 'التاجر مستني ردك' : (mine ? 'مستني رد التاجر' : 'مفيش تفاوض مفتوح');
    }

    var actions = q(root, '.actions');
    if (actions) {
      if (!theirs) actions.style.display = 'none';
      var accept = q(actions, '.action.accept');
      if (accept && theirs) accept.addEventListener('click', async function () {
        accept.disabled = true;
        try {
          var cpos = (S.courier && S.courier.pos) || {};
          await api('/api/offers/' + theirs.id + '/accept', { lat: cpos.lat != null ? cpos.lat : null, lng: cpos.lng != null ? cpos.lng : null });
          await refresh();
          await loadOffers(o.id, 'courier');
          S.courier.view = 'accepted';
          renderCourier();
          toast('تم الاتفاق — الأوردر اتعيّن');
        } catch (e) { accept.disabled = false; toast(e.message, true); }
      });
      var negotiate = q(actions, '.action.negotiate');
      if (negotiate && theirs) negotiate.addEventListener('click', function () {
        var box = q(root, '.pb-counter');
        if (!box) {
          box = document.createElement('div');
          box.className = 'pb-counter pb-offer-box';
          box.innerHTML = '<input id="counterPrice" class="pb-input" inputmode="decimal" placeholder="سعرك المضاد بالجنيه" />' +
            '<button class="primary-button" type="button" id="sendCounter">ابعت العرض المضاد</button>';
          if (actions.parentNode) actions.parentNode.insertBefore(box, actions.nextSibling);
          q(box, '#sendCounter').addEventListener('click', async function () {
            var v = toNum((document.getElementById('counterPrice') || {}).value);
            if (!v) return toast('اكتب السعر', true);
            try {
              await api('/api/offers/' + theirs.id + '/counter', { price: v });
              await loadOffers(o.id, 'courier');
              renderCourier();
              toast('العرض المضاد اتبعت');
            } catch (e) { toast(e.message, true); }
          });
        }
        box.hidden = false;
      });
      var reject = q(actions, '.action.reject');
      if (reject && theirs) reject.addEventListener('click', async function () {
        reject.disabled = true;
        try {
          await api('/api/offers/' + theirs.id + '/reject', {});
          await loadOffers(o.id, 'courier');
          renderCourier();
          toast('العرض اترفض');
        } catch (e) { reject.disabled = false; toast(e.message, true); }
      });
    }

    var composer = q(root, '.composer-field');
    if (composer) {
      var span = q(composer, '.placeholder');
      var ci = document.createElement('input');
      ci.className = 'pb-input pb-composer-input';
      ci.id = 'negText';
      ci.placeholder = 'اكتب رسالتك…';
      if (span) span.replaceWith(ci); else composer.appendChild(ci);
      var sendBtn = q(root, '.send-button');
      if (sendBtn) sendBtn.addEventListener('click', async function () {
        var txt = (document.getElementById('negText') || {}).value || '';
        if (!txt.trim()) return;
        try {
          await api('/api/orders/' + o.id + '/messages', { body: txt.trim() });
          await loadCourierThread();
          toast('الرسالة اتبعتت');
        } catch (e) { toast(e.message, true); }
      });
    }
  };

  /* ---------- 39: تم قبول العرض ---------- */
  B['39'] = function (root) {
    var o = cOrder(); if (!o) return;
    twMountArt(root, 'twAcceptedMap', o);
    var price = o.agreed_price || o.suggested_price || 0;
    set(root, '.price', '<bdi><span dir="ltr">' + ar(price) + '</span></bdi> جنيه');
    qa(root, '.detail-row').forEach(function (row) {
      var label = ((q(row, '.detail-label') || {}).textContent || '').trim();
      var val = q(row, '.detail-value');
      if (!val) return;
      if (label.indexOf('التاجر') >= 0) {
        // merchant_rating كائن {avg, count} — من غير كده السطر بيطبع [object Object]
        var mr = o.merchant_rating || {};
        var mAvg = Number(mr.avg) || 0;
        var mCnt = Number(mr.count) || 0;
        val.innerHTML = esc(o.pickup_name || 'التاجر') +
          (mAvg ? ' ' + starsGlyphs(mAvg) + (mCnt ? ' <span>(' + ar(mCnt) + ')</span>' : '') : ' <span class="muted">لسه مفيش تقييم</span>');
      } else if (label.indexOf('الاستلام') >= 0) {
        val.innerHTML = '<bdi><span dir="ltr">' + ar(o.duration_min || 0) + '</span></bdi> دقيقة';
      } else if (label.indexOf('رقم') >= 0) {
        val.innerHTML = '<bdi><span dir="ltr">' + esc(o.number || '') + '</span></bdi>';
      }
    });
    var places = qa(root, '.route-place');
    if (places[0]) places[0].textContent = shortAddr(o.pickup_address);
    if (places[1]) places[1].textContent = shortAddr(o.drop_address);
    var mapBtn = q(root, '.map-button');
    if (mapBtn && o.pickup_lat != null && o.pickup_lng != null) {
      mapBtn.addEventListener('click', function () {
        window.open('https://www.google.com/maps/search/?api=1&query=' + o.pickup_lat + ',' + o.pickup_lng, '_blank');
      });
    } else if (mapBtn) mapBtn.style.display = 'none';
    var prim = q(root, '.primary-button');
    if (prim) prim.addEventListener('click', function () { S.courier.view = 'trip'; renderCourier(); });
    var sec = q(root, '.secondary-button');
    if (sec) sec.addEventListener('click', function () { S.courier.view = 'detail'; renderCourier(); });
  };

  /* ---------- 40: أوردراتي (المندوب) ---------- */
  B['40'] = function (root) {
    var all = (S.data && S.data.courierOrders) || [];
    var groups = {
      active: ['assigned', 'on_way', 'pending_support', 'returning', 'disputed'],
      done: ['completed'],
      cancelled: ['cancelled'],
      returned: ['returned'],
    };
    var keys = ['active', 'done', 'cancelled', 'returned'];
    var tab = S.courier.mineTab || 'active';
    var tabs = qa(root, '.tab');
    tabs.forEach(function (t, i) {
      var k = keys[i];
      var n = all.filter(function (o) { return groups[k].indexOf(o.status) >= 0; }).length;
      var c = q(t, '.tab-count');
      if (c) c.innerHTML = '<bdi><span dir="ltr">' + ar(n) + '</span></bdi>';
      if (k === tab) t.classList.add('active'); else t.classList.remove('active');
      t.addEventListener('click', function () { S.courier.mineTab = k; renderCourier(); });
    });

    var searchBox = q(root, '.search');
    var term = (S.courier.mineSearch || '').trim();
    if (searchBox) {
      var si = document.createElement('input');
      si.className = 'pb-input pb-search-input';
      si.id = 'mineSearch';
      si.placeholder = 'ابحث برقم الأوردر أو المستلم';
      si.value = term;
      var sp = q(searchBox, 'span');
      if (sp) sp.replaceWith(si); else searchBox.appendChild(si);
      si.addEventListener('input', function () {
        S.courier.mineSearch = si.value;
        var q2 = si.value.trim().toLowerCase();
        qa(root, '.order-card').forEach(function (card) {
          var hay = (card.getAttribute('data-hay') || '').toLowerCase();
          card.style.display = !q2 || hay.indexOf(q2) >= 0 ? '' : 'none';
        });
      });
    }

    var list = all.filter(function (o) { return groups[tab].indexOf(o.status) >= 0; });
    var cards = qa(root, '.order-card');
    var tpl = cards[0] ? cards[0].cloneNode(true) : null;
    if (!tpl || !cards[0]) return;
    var parent = cards[0].parentNode;
    qa(root, '.order-card').forEach(function (n) { n.remove(); });
    if (!list.length) {
      var empty = document.createElement('div');
      empty.className = 'card';
      empty.style.margin = '12px 16px';
      empty.style.textAlign = 'center';
      empty.textContent = 'مفيش أوردرات في القسم ده';
      parent.appendChild(empty);
      return;
    }
    var pillCls = { assigned: 'status-pickup', on_way: 'status-travel', pending_support: 'status-travel', returning: 'status-travel', disputed: 'status-travel', completed: 'status-picked', cancelled: 'status-picked', returned: 'status-picked' };
    list.forEach(function (o) {
      var n = tpl.cloneNode(true);
      set(n, '.order-number', '<bdi><span dir="ltr">' + esc(o.number || '') + '</span></bdi>');
      var pill = q(n, '.status-pill');
      if (pill) {
        pill.className = 'status-pill ' + (pillCls[o.status] || 'status-travel');
        var arLabels = { cancelled: 'ملغية', expired: 'منتهي', assigned: 'معيّن', on_way: 'في الطريق', completed: 'مكتمل', returned: 'مرتجع', returning: 'إرجاع معلّق', pending_support: 'بانتظار الدعم', disputed: 'قيد نزاع', published: 'منشور', offers: 'له عروض' };
        var lbl = statusLabel(o.status);
        pill.textContent = (!lbl || /^[a-z_]+$/.test(lbl)) ? (arLabels[o.status] || lbl || '—') : lbl;
      }
      // بند ٣٠١: «اتلغى بواسطة» على كارت الأوردر الملغي
      if (o.status === 'cancelled') {
        var whoLine = document.createElement('div');
        whoLine.className = 'cancelled-by';
        whoLine.textContent = 'اتلغى بواسطة ' + ({ merchant: 'التاجر', courier: 'المندوب', support: 'الدعم', merchant_absent: 'المندوب (التاجر كان غايب)' }[o.cancelled_by] || '—');
        n.appendChild(whoLine);
      }
      var rt = qa(n, '.route-text');
      if (rt[0]) rt[0].textContent = shortAddr(o.pickup_address);
      if (rt[1]) rt[1].textContent = shortAddr(o.drop_address);
      var dt = q(n, '.order-date');
      if (dt) {
        // التاريخ في سطر واحد — كان «٢٣» و«ديسمبر» بيتقروا على سطرين
        dt.style.setProperty('white-space', 'nowrap', 'important');
        dt.style.setProperty('display', 'inline-block', 'important');
        dt.innerHTML = '<bdi><span dir="ltr">' + arDate(o.created_at) + '</span></bdi> <bdi><span dir="ltr">' + hhmm(o.created_at) + '</span></bdi>';
      }
      var mv = qa(n, '.money-value');
      if (mv[0]) mv[0].innerHTML = '<bdi><span dir="ltr">' + ar(o.agreed_price || o.suggested_price || 0) + '</span></bdi> جنيه';
      if (mv[1]) mv[1].innerHTML = '<bdi><span dir="ltr">' + ar(o.cod_amount || 0) + '</span></bdi> جنيه';
      n.setAttribute('data-open-c', o.id);
      n.setAttribute('data-hay', (o.number || '') + ' ' + (o.drop_name || '') + ' ' + (o.drop_address || ''));
      n.style.cursor = 'pointer';
      parent.appendChild(n);
    });
  };


  /* ---------- أدوات مشتركة لشاشات الرحلة (41-45) ---------- */
  function moneyHtml(v) { return '<bdi><span dir="ltr">' + ar(v) + '</span></bdi> جنيه'; }
  function waLink(phone) { return 'https://wa.me/' + String(phone || '').replace(/[^0-9]/g, '').replace(/^0/, '20'); }
  function codePad(root, inputId, initial, onChange) {
    var row = q(root, '.code-row') || q(root, '.code-boxes');
    var boxes = qa(root, '.code-box');
    var input = document.createElement('input');
    input.id = inputId;
    input.className = 'pb-code-input';
    input.setAttribute('inputmode', 'numeric');
    input.maxLength = 6;
    input.value = initial || '';
    function paint() {
      boxes.forEach(function (b, i) { b.textContent = input.value[i] || ''; });
    }
    if (row) {
      row.style.position = 'relative';
      row.appendChild(input);
      row.addEventListener('click', function () { input.focus(); });
    } else {
      root.appendChild(input);
    }
    input.addEventListener('input', function () {
      input.value = String(input.value).replace(/[^0-9]/g, '').slice(0, 6);
      paint();
      if (onChange) onChange(input.value);
    });
    paint();
    return input;
  }



  /* ---------- 41: الرحلة الحالية ---------- */
  B['41'] = function (root) {
    var o = cOrder(); if (!o) return;
    twMountArt(root, 'twTripMap', o);
    set(root, '.order-ref', '<bdi><span dir="ltr">' + esc(o.number || '') + '</span></bdi>');
    var mv = qa(root, '.money-value');
    if (mv[0]) mv[0].innerHTML = moneyHtml(o.agreed_price || o.suggested_price || 0);
    if (mv[1]) mv[1].innerHTML = moneyHtml(o.cod_amount || 0);
    // بند ١٠٨: نفس قيمة نافذة العروض اللي على الكارت، من نفس الدالة
    if (typeof offerWindowLeft === 'function' && !root.querySelector('.tw-offer-window')) {
      var wl41 = offerWindowLeft(o);
      if (wl41 && wl41 !== '—') {
        if (wl41 === 'انتهت') wl41 = 'نافذة العروض قفلت';
        var dw = document.createElement('div');
        dw.className = 'tw-offer-window';
        dw.style.cssText = 'font-size:11px;font-weight:700;color:#8a7434;margin:4px 0 0';
        dw.textContent = wl41;
        var row41 = (mv[1] && (mv[1].closest('.money-row, .price-row') || mv[1].parentNode)) || null;
        if (row41 && row41.parentNode) row41.parentNode.insertBefore(dw, row41.nextSibling);
        else root.appendChild(dw);
      }
    }
    var picked = !!o.picked_up_at || o.status === 'on_way';
    var idx = picked ? 3 : 0;
    if (o.delivered_at) idx = 4;
    qa(root, '.step').forEach(function (s, i) {
      s.classList.remove('current', 'done');
      if (i < idx) s.classList.add('done');
      else if (i === idx) s.classList.add('current');
    });
    var cards = qa(root, '.contact-card');
    var mc = cards[0];
    if (mc) {
      set(mc, '.contact-name', esc(o.pickup_name || 'التاجر'));
      var rating = q(mc, '.rating');
      if (rating && !o.merchant_rating) rating.style.display = 'none';
      var btns = qa(mc, '.outline-button');
      if (btns[0]) btns[0].setAttribute('data-call', 'merchant');
      if (btns[1]) btns[1].id = 'openChatC';
    }
    var rc = cards[1];
    if (rc) {
      set(rc, '.contact-name', esc(o.drop_name || 'المستلم'));
      if (picked) {
        var lock = q(rc, '.locked-notice');
        if (lock) lock.remove();
        var acts = document.createElement('div');
        acts.className = 'contact-actions';
        acts.innerHTML = '<button class="outline-button" data-call="customer">اتصال</button>' +
          '<a class="outline-button" target="_blank" rel="noopener" href="' + waLink(o.drop_phone) + '">واتساب</a>';
        rc.appendChild(acts);
      }
    }
    var tile = q(root, '.photo-tile');
    if (tile) {
      if (picked) tile.style.display = 'none';
      else {
        tile.style.cursor = 'pointer';
        tile.addEventListener('click', function () { var i = document.getElementById('pickupPhoto'); if (i) i.click(); });
        var fi = document.createElement('input');
        fi.type = 'file'; fi.accept = 'image/*'; fi.id = 'pickupPhoto'; fi.style.display = 'none';
        root.appendChild(fi);
      }
    }
    var mb = q(root, '.map-button');
    if (mb) {
      if (o.drop_lat != null && o.drop_lng != null) mb.addEventListener('click', function () {
        window.open('https://www.google.com/maps/search/?api=1&query=' + o.drop_lat + ',' + o.drop_lng, '_blank');
      });
      else mb.style.display = 'none';
    }
    var prim = q(root, '.primary');
    if (prim) {
      prim.textContent = picked ? 'تسليم الشحنة' : 'تأكيد الاستلام';
      prim.addEventListener('click', function () {
        S.courier.view = picked ? 'deliverAddr' : 'pickup';
        renderCourier();
      });
    }
    // بند ١٠٠/٢٠٣: غياب التاجر — عدّاد ١٠ دقايق، وبعدها إلغاء من غير تعويض
    if (o.status === 'assigned' && !root.querySelector('[data-tw-absent]')) {
      var left = o.absent_at ? Math.max(0, 600 - Math.floor((Date.now() - new Date(o.absent_at).getTime()) / 1000)) : null;
      var wrap = document.createElement('div');
      wrap.className = 'card';
      wrap.setAttribute('data-tw-absent', '1');
      wrap.innerHTML = left === null
        ? '<button class="btn ghost small" type="button" style="width:100%" data-tw-ma-start="1">سجّل إن التاجر غايب — ابدأ عدّاد ١٠ دقايق</button>' +
          '<div class="notice" style="margin-top:6px">بعد الـ١٠ دقايق تقدر تلغي من غير تعويض.</div>'
        : '<div class="card-head"><span class="card-title">التاجر غايب</span><span class="chip gray">فاضل ' +
          '<bdi><span dir="ltr">' + ar(Math.ceil(left / 60)) + '</span></bdi> دقيقة</span></div>' +
          '<button class="btn small" type="button" style="width:100%" data-tw-ma-cancel="1"' + (left > 0 ? ' disabled' : '') + '>إلغاء الأوردر — التاجر غايب</button>' +
          (left > 0 ? '<div class="notice" style="margin-top:6px">الإلغاء من غير تعويض بعد الـ١٠ دقايق بس.</div>'
                    : '<textarea data-tw-ma-reason="1" maxlength="200" placeholder="اكتب سبب الإلغاء…" style="width:100%;min-height:52px;border:1px solid #e6dcc8;border-radius:10px;padding:8px;font-family:inherit;margin-top:6px"></textarea>');
      root.appendChild(wrap);
      var done = function (msg) {
        if (typeof refresh === 'function') refresh().then(function () { if (typeof renderCourier === 'function') renderCourier(); });
        if (typeof toast === 'function') toast(msg);
      };
      var st = wrap.querySelector('[data-tw-ma-start]');
      if (st) st.addEventListener('click', function () {
        fetch('/api/orders/' + o.id + '/merchant-absent', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lat: o.pickup_lat, lng: o.pickup_lng }) })
          .then(function (r) { if (!r.ok) throw new Error('fail'); return r.json(); })
          .then(function () { done('اتسجل — عدّاد ١٠ دقايق بدأ'); })
          .catch(function () { if (typeof toast === 'function') toast('حصل خطأ — جرّب تاني', true); });
      });
      var cc = wrap.querySelector('[data-tw-ma-cancel]');
      if (cc) cc.addEventListener('click', function () {
        // بند ٢٧٠: سبب الإلغاء إجباري
        var ta = wrap.querySelector('[data-tw-ma-reason]');
        var why = ta ? String(ta.value || '').trim() : '';
        if (!why) { if (typeof toast === 'function') toast('سبب الإلغاء إجباري', true); return; }
        fetch('/api/orders/' + o.id + '/merchant-absent/cancel', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reason: why }) })
          .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'fail'); return j; }); })
          .then(function () { done('الأوردر اتلغى — التاجر كان غايب، بدون تعويض'); })
          .catch(function (e) { if (typeof toast === 'function') toast(e.message, true); });
      });
    }
    // بند ١١٨: مكان للشكوى — مندوب الأوردر اللي رجع أو اتلغى بسبب مش منه
    if (['returning', 'returned', 'cancelled'].indexOf(o.status) >= 0 && !root.querySelector('[data-tw-complaint]')) {
      var cw = document.createElement('div');
      cw.className = 'card';
      cw.setAttribute('data-tw-complaint', '1');
      cw.innerHTML = '<div class="card-head"><span class="card-title">شكوى</span><span class="chip gray">رد الدعم في ٢٤ ساعة</span></div>' +
        '<div class="hint" style="margin-bottom:6px">لو الأوردر رجع أو اتلغى بسبب مش منك، سجّل شكوى والدعم يرد عليك في ٢٤ ساعة.</div>' +
        '<textarea data-tw-cbody="1" maxlength="600" placeholder="اكتب اللي حصل…" style="width:100%;min-height:64px;border:1px solid #e6dcc8;border-radius:10px;padding:8px;font-family:inherit"></textarea>' +
        '<button class="btn small" type="button" style="width:100%;margin-top:6px" data-tw-cgo="1">ابعت الشكوى</button>';
      root.appendChild(cw);
      var cgo = cw.querySelector('[data-tw-cgo]');
      if (cgo) cgo.addEventListener('click', function () {
        var ta = cw.querySelector('[data-tw-cbody]');
        var txt = ta ? String(ta.value || '').trim() : '';
        if (txt.length < 10) { if (typeof toast === 'function') toast('اكتب الشكوى بالتفصيل — ١٠ حروف على الأقل', true); return; }
        cgo.disabled = true;
        fetch('/api/orders/' + o.id + '/complaint', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ body: txt }) })
          .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'fail'); return j; }); })
          .then(function () {
            if (typeof toast === 'function') toast('الشكوى اتسجلت — الدعم بيرد في ٢٤ ساعة');
            if (typeof refresh === 'function') refresh().then(function () { if (typeof renderCourier === 'function') renderCourier(); });
          })
          .catch(function (e) { cgo.disabled = false; if (typeof toast === 'function') toast(e.message, true); });
      });
    }
  };

  /* ---------- 42: كود الاستلام / QR ---------- */
  B['42'] = function (root) {
    var o = cOrder(); if (!o) return;
    set(root, '.order-value', '<bdi class="num" dir="ltr">' + esc(o.number || '') + '</bdi>');
    var frame = q(root, '.scan-frame');
    if (frame) {
      frame.style.cursor = 'pointer';
      frame.addEventListener('click', function () {
        scanQR(function (v) { var i = document.getElementById('pickupCode'); if (i) { i.value = String(v).replace(/[^0-9]/g, '').slice(0, 6); i.dispatchEvent(new Event('input')); } });
      });
    }
    codePad(root, 'pickupCode', S.courier.code || '', function (v) { S.courier.code = v; });
    var prim = q(root, '.primary');
    if (prim) prim.id = 'confirmPickup';
    var sup = q(root, '.support-button');
    if (sup) sup.addEventListener('click', function () {
      var box = q(root, '.pb-counter');
      if (!box) {
        box = document.createElement('div');
        box.className = 'pb-counter';
        box.innerHTML = '<textarea id="pickupReason" class="pb-input" placeholder="اكتب سبب التأكيد اليدوي…"></textarea>' +
          '<button class="primary-button" type="button" id="askSupportPickup">اطلب تأكيد الدعم</button>';
        sup.parentNode.insertBefore(box, sup);
      }
      box.hidden = false;
    });
  };

  /* ---------- 43: عنوان التسليم ---------- */
  B['43'] = function (root) {
    var o = cOrder(); if (!o) return;
    set(root, '.order-reference', '<bdi class="num" dir="ltr">' + esc(o.number || '') + '</bdi>');
    set(root, '.address-value', esc(o.drop_address || '—'));
    var floor = q(root, '.floor');
    if (floor) {
      if (o.drop_building) floor.innerHTML = esc(o.drop_building);
      else floor.style.display = 'none';
    }
    var extra = q(root, '.address-extra');
    if (extra) {
      var lines = [];
      if (o.drop_landmark) lines.push('علامة مميزة: ' + esc(o.drop_landmark));
      if (o.drop_note) lines.push('ملاحظات: ' + esc(o.drop_note));
      extra.innerHTML = lines.join('<br>');
      if (!lines.length) extra.style.display = 'none';
    }
    var copy = q(root, '.copy-action');
    if (copy) copy.addEventListener('click', function () {
      try { navigator.clipboard.writeText(o.drop_address || ''); toast('العنوان اتنسخ'); } catch (e) { toast('مش قادر أنسخ', true); }
    });
    var rm = q(root, '.route-main');
    if (rm) rm.innerHTML = 'فاضل <bdi class="num" dir="ltr">' + arNum(o.distance_km || 0) + '</bdi> كم';
    var eta = q(root, '.eta-value');
    if (eta) {
      var t = new Date(Date.now() + (Number(o.duration_min) || 0) * 60000);
      eta.innerHTML = '<bdi class="num" dir="ltr">' + hhmm(t) + '</bdi>';
    }
    var mapBtn = q(root, '.map-action');
    if (mapBtn) mapBtn.addEventListener('click', function () {
      window.open('https://www.google.com/maps/search/?api=1&query=' + (o.drop_lat || 0) + ',' + (o.drop_lng || 0), '_blank');
    });
    var rec = q(root, '.recipient-card');
    if (rec) {
      set(rec, '.recipient-name', esc(o.drop_name || 'المستلم'));
      var acts = qa(rec, '.outline-action');
      if (acts[0]) acts[0].setAttribute('data-call', 'customer');
      if (acts[1]) {
        var a = document.createElement('a');
        a.className = 'outline-action';
        a.target = '_blank'; a.rel = 'noopener';
        a.href = waLink(o.drop_phone);
        a.textContent = 'واتساب';
        acts[1].replaceWith(a);
      }
    }
    var prim = q(root, '.primary');
    if (prim) prim.addEventListener('click', function () {
      S.courier.view = 'deliverCode';
      S.courier.deliverCode = '';
      S.courier.sig = null;
      renderCourier();
    });
    var sec = q(root, '.secondary');
    if (sec) sec.addEventListener('click', async function () {
      try { await api('/api/orders/' + o.id + '/arrived', {}); await refresh(); toast('اتسجل إنك وصلت'); }
      catch (e) { toast(e.message, true); }
    });
    var prob = q(root, '.problem-link');
    if (prob) prob.addEventListener('click', function () { S.courier.view = 'cannotReach'; renderCourier(); });
  };

  /* ---------- 44: مش قادر أوصل ---------- */
  B['44'] = function (root) {
    var o = cOrder(); if (!o) return;
    var ct = q(root, '.condition-title');
    if (ct) {
      var mins = o.arrived_at ? Math.round((Date.now() - new Date(o.arrived_at).getTime()) / 60000) : 0;
      var left = Math.max(0, 10 - mins);
      ct.innerHTML = left > 0
        ? 'فاضل <bdi class="num" dir="ltr">' + ar(left) + '</bdi> دقيقة بعد ما وصلت'
        : 'خلصت الـ<bdi class="num" dir="ltr">١٠</bdi> دقايق بعد ما وصلت';
    }
    set(root, '.order-value', '<bdi class="num" dir="ltr">' + esc(o.number || '') + '</bdi>');
    var prim = q(root, '.primary');
    if (prim) prim.addEventListener('click', async function () {
      var note = ((q(root, '.issue-textarea') || {}).value || '').trim();
      prim.disabled = true;
      try {
        await api('/api/orders/' + o.id + '/cannot-reach', { note: note });
        await refresh();
        S.courier.view = 'waiting';
        renderCourier();
        toast('التذكرة اتفتحت — الدعم هيتواصل معاك');
      } catch (e) {
        prim.disabled = false;
        toast(e.message, true);
      }
    });
  };

  /* ---------- 45: إرجاع الطرد ---------- */
  B['45'] = function (root) {
    var o = cOrder() || ((S.data.courierOrders || []).filter(function (x) { return x.status === 'returning'; })[0]);
    if (!o) return;
    set(root, '.order-header', '<bdi><span dir="ltr">' + esc(o.number || '') + '</span></bdi>');
    var fare = Number(o.agreed_price || o.suggested_price || 0);
    var money = qa(root, '.money-value');
    if (money[0]) money[0].textContent = ar(fare) + ' جنيه';
    if (money[1]) money[1].textContent = ar(Math.round(fare * 1.5 * 10) / 10) + ' جنيه';
    var at = q(root, '.approval-time');
    if (at) at.style.display = 'none';
    // بند ١١٦: المندوب لازم يشوف موافقة التاجر على استلام المرتجع كسطر على الشاشة.
    // البروتوتايب مافيهوش السطر ده (بيتكلم عن موافقة الدعم بس)، فبيتضاف تحت كارت الموافقة
    // لحد ما التاجر يوافق، وبعدها بيبقى «التاجر وافق على استلام المرتجع» + الوقت.
    var approvalCard = q(root, '.approval-card');
    if (approvalCard && approvalCard.parentNode && !q(root, '#merchantApproval')) {
      var maLine = document.createElement('div');
      maLine.className = 'kv';
      maLine.id = 'merchantApproval';
      maLine.style.margin = '0 2px 10px';
      maLine.innerHTML = o.return_approved_at
        ? '<span>التاجر وافق على استلام المرتجع</span><b>' + timeOf(o.return_approved_at) + '</b>'
        : '<span>استلام المرتجع</span><b>التاجر لسه ماوافقش</b>';
      approvalCard.parentNode.insertBefore(maLine, approvalCard.nextSibling);
    }
    var frame = q(root, '.scan-frame');
    if (frame) {
      frame.style.cursor = 'pointer';
      frame.addEventListener('click', function () {
        scanQR(function (v) { var i = document.getElementById('returnCode'); if (i) { i.value = String(v).replace(/[^0-9]/g, '').slice(0, 6); i.dispatchEvent(new Event('input')); } });
      });
    }
    codePad(root, 'returnCode', '', null);
    var prim = q(root, '.primary');
    if (prim) prim.id = 'confirmReturn';
    var sup = q(root, '.outline');
    if (sup) sup.addEventListener('click', async function () {
      try {
        await api('/api/orders/' + o.id + '/support-ticket', { note: 'المندوب محتاج مساعدة في كود الإرجاع' });
        toast('تذكرة الدعم اتفتحت');
      } catch (e) { toast(e.message, true); }
    });
  };


  /* ---------- 15: حسابي (المندوب) ---------- */
  B['15'] = function (root) {
    var c = (S.data && S.data.courier) || {};
    var me = S.me || {};
    set(root, '.profile-name', esc(me.name || c.name || 'المندوب'));
    var meta = q(root, '.profile-meta');
    if (meta) meta.innerHTML = '<span>مندوب</span><span>·</span><span class="verified">' + (c.verified ? 'موثّق' : 'لسه مش موثّق') + '</span>';
    var avatar = q(root, '.avatar');
    if (avatar) avatar.addEventListener('click', function () { S.courier.view = 'wallet'; renderCourier(); });

    var wallet = (S.data && S.data.wallet && S.data.wallet.courier) || null;
    qa(root, '.data-row').forEach(function (row) {
      var title = ((q(row, '.row-title') || {}).textContent || '').trim();
      var detail = q(row, '.row-detail');
      if (title.indexOf('المركبة') >= 0) {
        if (detail) detail.textContent = (c.vehicle || '—') + (c.plate ? ' · لوحة ' + c.plate : '') + (c.trips ? ' · ' + ar(c.trips) + ' رحلة' : '');
        row.style.cursor = 'pointer';
        row.addEventListener('click', function () {
          var panel = q(root, '.pb-vehicle');
          if (panel) { panel.hidden = !panel.hidden; return; }
          panel = document.createElement('div');
          panel.className = 'pb-vehicle';
          panel.style.cssText = 'padding:10px 12px;display:flex;flex-direction:column;gap:8px';
          panel.innerHTML =
            '<div class="field"><label>المركبة</label><input id="cvVehicle" maxlength="40" value="' + esc(c.vehicle || '') + '" /></div>' +
            '<div class="field"><label>رقم اللوحة</label><input id="cvPlate" dir="ltr" maxlength="20" value="' + esc(c.plate || '') + '" /></div>' +
            '<button class="btn small" type="button" id="cvSave">حفظ بيانات المركبة</button>' +
            '<span class="hint">بيانات المركبة واللوحة تخص المندوب بس — مش جزء من التوثيق ومش بتظهر للتاجر.</span>';
          row.parentNode.insertBefore(panel, row.nextSibling);
          q(panel, '#cvSave').addEventListener('click', async function () {
            try {
              await api('/api/courier/vehicle', { vehicle: q(panel, '#cvVehicle').value, plate: q(panel, '#cvPlate').value }, 'POST');
              await refresh();
              renderCourier();
              if (typeof toast === 'function') toast('بيانات المركبة اتحدثت');
            } catch (e) { if (typeof toast === 'function') toast(e.message, true); }
          });
        });
      } else if (title.indexOf('الرخص') >= 0) {
        if (detail) detail.textContent = c.verified ? 'الرخصة والمركبة موثّقتين' : 'المستندات تحت المراجعة';
        var gc = q(row, '.green-check');
        if (gc && !c.verified) gc.style.display = 'none';
      } else if (title.indexOf('التسوية') >= 0) {
        if (detail) detail.innerHTML = wallet ? 'المحفظة · <bdi><span dir="ltr">' + ar(wallet.balance) + '</span></bdi> جنيه' : 'المحفظة';
        row.style.cursor = 'pointer';
        row.addEventListener('click', function () { S.courier.view = 'wallet'; renderCourier(); });
      } else if (title.indexOf('الإشعارات') >= 0) {
        if (detail) detail.textContent = 'العروض والتفاوض والتسويات والأخبار';
        row.style.cursor = 'pointer';
        row.addEventListener('click', function () {
          var panel = q(root, '.pb-toggles');
          if (!panel) {
            panel = document.createElement('div');
            panel.className = 'pb-toggles';
            panel.innerHTML = [
              ['notify_offers', 'إشعارات العروض والقبول'],
              ['notify_negotiation', 'إشعارات التفاوض والعرض المضاد'],
              ['notify_settlements', 'إشعارات التسويات والنزاعات'],
              ['notify_news', 'أخبار توصيلة'],
            ].map(function (p) {
              var on = Number((S.settings || {})[p[0]]);
              return '<button class="chip-btn ' + (on ? 'on' : '') + '" data-set="' + p[0] + '">' + p[1] + ' · ' + (on ? 'مفعّل' : 'مقفول') + '</button>';
            }).join('');
            row.parentNode.insertBefore(panel, row.nextSibling);
            panel.querySelectorAll('[data-set]').forEach(function (b) {
              b.addEventListener('click', async function (ev) {
                ev.stopPropagation();
                var key = b.dataset.set;
                var cur = S.settings || {};
                try {
                  var r = await api('/api/settings', { [key]: Number(cur[key]) ? 0 : 1 }, 'PATCH');
                  S.settings = r.settings;
                  renderCourier();
                } catch (e) { toast(e.message, true); }
              });
            });
          } else {
            panel.hidden = !panel.hidden;
          }
        });
      } else if (title.indexOf('الدعم') >= 0) {
        row.style.cursor = 'pointer';
        row.addEventListener('click', function () { S.courier.view = 'faq'; renderCourier(); });
      } else if (title.indexOf('الأسئلة') >= 0) {
        row.style.cursor = 'pointer';
        row.addEventListener('click', function () { S.courier.view = 'faq'; renderCourier(); });
      } else if (title.indexOf('تسجيل الخروج') >= 0) {
        row.style.cursor = 'pointer';
        row.addEventListener('click', async function () {
          try { await api('/api/auth/logout', {}); } catch (e) { /* نكمل الخروج */ }
          window.location.reload();
        });
      }
    });

    var list = (S.data && S.data.courierOrders) || [];
    var done = list.filter(function (o) { return o.status === 'completed'; }).length;
    var pct = list.length ? Math.round((done * 100) / list.length) : 0;
    var cv = q(root, '.completion-value');
    if (cv) cv.innerHTML = '<bdi><span dir="ltr">' + ar(pct) + '</span></bdi>٪';
    var pf = q(root, '.progress-fill');
    if (pf) pf.style.width = pct + '%';

    var prof = (S.data && S.data.profiles && S.data.profiles.courier) || null;
    var rr = qa(root, '.rating-row');
    function rateHtml(cell) {
      if (!cell || !cell.count) return '<span class="rating-value">—</span>';
      // نجوم مرسومة زي شاشة التاجر — مفيش رقم جنب نجمة (٥ بيتقري ٠)
      var glyphs = (typeof starsGlyphs === 'function') ? starsGlyphs(cell.avg) : '';
      return '<span class="rating-value">' + glyphs + '</span>' +
        '<span class="rating-count">(<bdi><span dir="ltr">' + ar(cell.count) + '</span></bdi> تقييم)</span>';
    }
    if (rr[0]) set(rr[0], '.rating-result', rateHtml(prof && prof.from_party));
    if (rr[1]) set(rr[1], '.rating-result', rateHtml(prof && prof.from_customers));
    if (rr[2]) set(rr[2], '.rating-result', rateHtml(prof && prof.combined));

    var lang = q(root, '.inline-language');
    if (lang) {
      lang.style.cursor = 'pointer';
      lang.addEventListener('click', async function () {
        var cur = S.settings || {};
        try {
          var r = await api('/api/settings', { lang: cur.lang === 'ar' ? 'en' : 'ar' }, 'PATCH');
          S.settings = r.settings;
          if (r.settings.lang === 'en') toast('الواجهة عربي في النسخة دي — التفضيل اتسجل والترجمة لسه مش مبنية');
          renderCourier();
        } catch (e) { toast(e.message, true); }
      });
    }
  };

  window.PB_BIND = B;
  window.protoBind = function (root) {
    var w = root.querySelector('[data-proto]'); if (!w) return;
    var nn = w.getAttribute('data-proto');
    if (B[nn]) {
      // الخطأ هنا كان بيتبلع بـ console.warn فالشاشة توقف نصها في صمت
      try { B[nn](w); } catch (e) { if (window.twReport) window.twReport('binder ' + nn, e); else console.warn('proto bind ' + nn, e); }
    }
  };
  window.protoScreen = function (nn, activeTab) {
    var body = window.PB_BODY && window.PB_BODY[nn];
    if (!body) return null;
    return shell(body, activeTab || 'list', nn);
  };
})();
