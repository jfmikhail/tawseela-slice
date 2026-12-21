/* Bulk prototype-screen engine: renders the prototype's own markup (public/proto-screens.js)
   inside its .tw-sNN scope, then re-points the data spots at live API values. */
(function () {
  var B = {};

  function q(root, sel) { return root.querySelector(sel); }
  function set(root, sel, html) { var e = q(root, sel); if (e) e.innerHTML = html; return e; }
  function qa(root, sel) { return Array.prototype.slice.call(root.querySelectorAll(sel)); }
  function initials(n) { return (n || '').split(' ').filter(Boolean).map(function (w) { return w[0]; }).slice(0, 2).join(''); }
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
  function cloneTpl(list, sel) { var t = list.querySelector(sel); return t ? t.cloneNode(true) : null; }

  /* ---------- 23: العروض ---------- */
  B['23'] = function (root) {
    var o = order(); if (!o) return;
    set(root, '.order-title-id', '<bdi><span dir="ltr">#' + o.number + '</span></bdi>');
    set(root, '.posted-pill', statusLabel(o.status));
    set(root, '.summary-order-id', '<bdi><span dir="ltr">#' + o.number + '</span></bdi>');
    set(root, '.summary-route span', shortAddr(o.pickup_address) + ' ← ' + shortAddr(o.drop_address));
    set(root, '.summary-payment', (o.cod_amount ? 'الدفع عند الاستلام <bdi><span dir="ltr">' + ar(o.cod_amount) + '</span></bdi> جنيه' : paymentLabel(o)));
    var pend = offers('pending');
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
      var neg = q(c, '.negotiate-button'); if (neg) neg.setAttribute('data-counter-open', f.id);
      var rej = q(c, '.reject-button'); if (rej) rej.setAttribute('data-reject-offer', f.id);
      list.appendChild(c);
    });
  };

  /* ---------- 26: تتبع الأوردر ---------- */
  B['26'] = function (root) {
    var o = order(); if (!o) return;
    set(root, '.order-number', '<bdi><span dir="ltr">#' + o.number + '</span></bdi>');
    set(root, '.status-pill', statusLabel(o.status));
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
    set(root, '.courier-card .rating-line', '<bdi><span dir="ltr">' + (o.courier_rating ? ar(o.courier_rating) : '—') + '</span></bdi>');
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
  };


  /* ---------- 27: تسليم واستلام المندوب ---------- */
  B['27'] = function (root) {
    var o = order(); if (!o) return;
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
          else { use.textContent = 'خليه افتراضي'; use.setAttribute('data-addr-default', a.id); }
        }
        parent.appendChild(c);
      });
      var box = document.createElement('div');
      box.className = 'card';
      box.style.margin = '10px 14px';
      box.innerHTML = '<h2 class="section-heading">إضافة عنوان</h2>' +
        '<button class="small-button small-primary" data-goto="addAddress">افتح شاشة إضافة عنوان</button>';
      parent.appendChild(box);
    }
    var search = q(root, '.search-field');
    if (search) {
      search.innerHTML = '<input class="pb-search" id="addrSearch" placeholder="دوّر باسم المكان أو العنوان" />';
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
        set(n, '.last-order-date', c.last_order_at ? timeOf(c.last_order_at) : '—');
        set(n, '.customer-address span', c.address || c.address_text || '—');
        n.setAttribute('data-open-customer', c.id);
        parent.appendChild(n);
      });
    }
    var sb = q(root, '.search-box');
    if (sb) {
      sb.innerHTML = '<input class="pb-search" id="custSearch" placeholder="بحث بالاسم أو رقم الموبايل" />';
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
      sb.innerHTML = '<input class="pb-search" id="pickSearch" placeholder="بحث بالاسم أو رقم الموبايل" />';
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
  };

  /* ---------- 32: إضافة عميل ---------- */
  B['32'] = function (root) {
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
    if (save) { save.id = 'pcSave'; save.setAttribute('data-cust-save', '1'); }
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

  window.PB_BIND = B;
  window.protoBind = function (root) {
    var w = root.querySelector('[data-proto]'); if (!w) return;
    var nn = w.getAttribute('data-proto');
    if (B[nn]) { try { B[nn](w); } catch (e) { console.warn('proto bind ' + nn, e); } }
  };
  window.protoScreen = function (nn, activeTab) {
    var body = window.PB_BODY && window.PB_BODY[nn];
    if (!body) return null;
    return shell(body, activeTab || 'list', nn);
  };
})();
