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
