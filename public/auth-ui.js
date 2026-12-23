'use strict';
// بند ١٦٦: معرّف الجهاز الثابت (نفس المعرّف اللي app.js بيبعته)
function twDeviceId() {
  try {
    let v = localStorage.getItem('tw_device_id');
    if (!v) {
      v = 'dev-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
      localStorage.setItem('tw_device_id', v);
    }
    return v;
  } catch (e) {
    return 'dev-nostore';
  }
}
/* توصيلة — واجهة الدخول والتسجيل والتوثيق (الشريحة ٢) */

const AUTH = {
  role: 'merchant',
  mode: 'login', // login | signup | otp | forgot | reset | docs | pending | rejected
  phone: '',
  otpPreview: '',
  error: '',
  docs: {},
  reason: '',
  resetCode: '',
  form: {},
};

// نحفظ اللي بيتكتب في الفورم في الحالة، عشان أي إعادة رسم ما تضيّعش القيم
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t && t.id && document.getElementById('authScreen').contains(t)) AUTH.form[t.id] = t.value;
});

function authEl() {
  return document.getElementById('authScreen');
}

function authShell(inner) {
  return `<div class="auth-card">
    <div class="auth-head">
      <div class="auth-brand">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="m12 2 9 5-9 5-9-5 9-5Z"/><path d="M3 7v10l9 5 9-5V7M12 12v10"/><path d="M9 5.5 18 10"/></svg>
        <span>توصيلة</span>
      </div>
      <button class="auth-back" id="authBack">رجوع</button>
    </div>
    ${inner}
  </div>`;
}

function qa(root, sel) { return Array.prototype.slice.call(root.querySelectorAll(sel)); }
function q(root, sel) { return root.querySelector(sel); }

function protoAuthShell(nn, body) {
  return `<div class="tw-s${nn}"><div class="phone"><div class="screen"><div class="page-content">${body}
    <button class="proto-auth-back" id="authBack" type="button">رجوع</button></div></div></div></div>`;
}

function bindJoin(root) {
  if (AUTH.mode !== 'join') return;
  var prim = root.querySelector('.primary-button');
  if (prim) prim.addEventListener('click', function () {
    AUTH.role = 'courier';
    AUTH.mode = 'signup';
    AUTH.form = {};
    renderAuth();
  });
  var links = root.querySelectorAll('.footer-link');
  if (links[0]) {
    links[0].style.cursor = 'pointer';
    links[0].addEventListener('click', function () { AUTH.mode = 'login'; AUTH.form = {}; renderAuth(); });
  }
  if (links[1]) {
    links[1].style.cursor = 'pointer';
    links[1].addEventListener('click', function () { AUTH.role = 'merchant'; AUTH.mode = 'login'; AUTH.form = {}; renderAuth(); });
  }
}

function bindProtoAuth(root) {
  if (AUTH.mode === 'role' && root.querySelector('.role-list')) {
    var back0 = root.querySelector('.proto-auth-back'); if (back0) back0.style.display = 'none';
    var bell0 = root.querySelector('.bell-btn'); if (bell0) bell0.style.display = 'none';
    qa(root, '.role-card').forEach(function (card) {
      var inp = card.querySelector('input');
      var v = inp ? inp.value : null;
      var on = v === AUTH.role;
      card.classList.toggle('selected', on);
      if (inp) inp.checked = on;
      card.addEventListener('click', function (e) {
        e.preventDefault();
        if (!v) return;
        AUTH.role = v;
        AUTH.form = {};
        renderAuth();
      });
    });
    var cont = root.querySelector('.continue-button');
    if (cont) cont.id = 'rContinue';
  }
  if ((AUTH.mode === 'forgot' || AUTH.mode === 'reset') && root.querySelector('.code-row')) {
    var stage2 = AUTH.mode === 'reset';
    var back1 = root.querySelector('.proto-auth-back'); if (back1) back1.style.display = 'none';
    var bell1 = root.querySelector('.bell-btn'); if (bell1) bell1.style.display = 'none';
    var pbox = root.querySelector('.phone-input');
    if (pbox) {
      var fin = document.createElement('input');
      fin.className = 'pb-input'; fin.id = 'fPhone'; fin.setAttribute('inputmode', 'tel'); fin.setAttribute('dir', 'ltr'); fin.placeholder = '01xxxxxxxxx';
      if (AUTH.form.fPhone) fin.value = AUTH.form.fPhone;
      pbox.innerHTML = '';
      pbox.appendChild(fin);
    }
    var btns = qa(root, '.primary-button');
    if (btns[0]) btns[0].id = 'fSend';
    if (btns[1]) btns[1].id = 'rSubmit';
    var stage2sel = qa(root, '.code-label').concat(qa(root, '.code-row')).concat(qa(root, '.resend-block')).concat(qa(root, '.divider')).concat(qa(root, '.success-card'));
    var pwGroups = qa(root, '.divider ~ .field-group');
    var phoneGroup = root.querySelector('.field-group');
    var helper = root.querySelector('.helper');
    var show = function (el, on) { if (el) el.style.display = on ? '' : 'none'; };
    if (!stage2) {
      stage2sel.forEach(function (el) { show(el, false); });
      pwGroups.forEach(function (el) { show(el, false); });
      if (btns[1]) btns[1].style.display = 'none';
      if (btns[0]) btns[0].style.display = '';
      show(phoneGroup, true);
      show(helper, true);
    } else {
      show(phoneGroup, false);
      show(helper, false);
      if (btns[0]) btns[0].style.display = 'none';
      stage2sel.forEach(function (el) { show(el, true); });
      pwGroups.forEach(function (el) { show(el, true); });
      if (btns[1]) btns[1].style.display = '';
      var succ = root.querySelector('.success-card'); if (succ) succ.style.display = 'none';
      var boxes = qa(root, '.code-box');
      var hidden = document.createElement('input');
      hidden.type = 'hidden'; hidden.id = 'rCode';
      root.appendChild(hidden);
      var digits = [];
      boxes.forEach(function (b, i) {
        var inp = document.createElement('input');
        inp.className = 'pb-input otp-input'; inp.maxLength = 1;
        inp.setAttribute('inputmode', 'numeric'); inp.setAttribute('dir', 'ltr');
        b.innerHTML = ''; b.appendChild(inp);
        inp.addEventListener('input', function () {
          digits[i] = inp.value.replace(/\D/g, '').slice(-1);
          inp.value = digits[i] || '';
          hidden.value = digits.join('');
          if (digits[i] && boxes[i + 1]) boxes[i + 1].querySelector('input').focus();
        });
      });
      var pws = qa(root, '.password-input');
      ['rPass', 'rPass2'].forEach(function (id, i) {
        var box = pws[i]; if (!box) return;
        var inp2 = document.createElement('input');
        inp2.className = 'pb-input'; inp2.id = id; inp2.type = 'password'; inp2.placeholder = 'كلمة المرور';
        box.innerHTML = '';
        box.appendChild(inp2);
      });
      var resend = root.querySelector('.resend-link');
      if (resend) {
        resend.disabled = false;
        resend.addEventListener('click', async function () {
          try {
            var r = await api('/api/auth/forgot', { phone: AUTH.phone });
            AUTH.otpPreview = r.otp_preview;
            toast('كود جديد اتبعت');
          } catch (e) { toast(e.message, true); }
        });
      }
      var note = root.querySelector('.form-section');
      if (note && !q(root, '#rHint')) {
        var h = document.createElement('div');
        h.id = 'rHint';
        h.style.cssText = 'margin:8px 0;font-size:11px;line-height:1.8;color:#8a7434;background:#f3ebd5;border-radius:12px;padding:8px 10px;text-align:center';
        h.textContent = 'للتجربة: كود واتساب ' + ar(AUTH.otpPreview || '—');
        note.insertBefore(h, note.firstChild);
      }
    }
  }
  if (AUTH.mode === 'login' && root.querySelector('.login-form')) {
    var pc = root.querySelector('.page-content');
    if (pc && !pc.querySelector('.app-header')) {
      var hd = document.createElement('header');
      hd.className = 'app-header';
      hd.innerHTML = '<div class="brand"><span class="brand-name">توصيلة</span></div><span class="header-spacer"></span>' +
        '<div class="language-switch"><span class="language-active">عربي</span><span class="language-inactive"><bdi><span dir="ltr">EN</span></bdi></span></div>';
      pc.insertBefore(hd, pc.firstChild);
    }
    var sub = root.querySelector('.subtitle');
    if (sub) sub.textContent = AUTH.role === 'courier' ? 'ادخل على حساب المندوب وتابع رحلاتك.' : 'ادخل على حساب التاجر وتابع شحناتك.';
    var ph = root.querySelector('.phone-input');
    if (ph) {
      var pin = document.createElement('input');
      pin.className = 'pb-input'; pin.id = 'aPhone'; pin.setAttribute('inputmode', 'tel'); pin.setAttribute('dir', 'ltr'); pin.placeholder = '01xxxxxxxxx'; pin.autocomplete = 'off';
      if (AUTH.form.aPhone) pin.value = AUTH.form.aPhone;
      ph.innerHTML = '';
      ph.appendChild(pin);
    }
    var dots = root.querySelector('.password-input .password-dots');
    if (dots) {
      var pw = document.createElement('input');
      pw.className = 'pb-input'; pw.id = 'aPass'; pw.type = 'password'; pw.placeholder = 'كلمة المرور';
      dots.replaceWith(pw);
    }
    var eye = root.querySelector('.password-input .eye-icon');
    if (eye) {
      eye.style.cursor = 'pointer';
      eye.addEventListener('click', function () {
        var f = root.querySelector('#aPass'); if (!f) return;
        f.type = f.type === 'password' ? 'text' : 'password';
      });
    }
    var forgot = root.querySelector('.forgot-row .text-link');
    if (forgot) { forgot.id = 'aForgot'; forgot.setAttribute('role', 'button'); }
    var go = root.querySelector('.login-form .primary-button');
    if (go) go.id = 'aLogin';
    var foot = root.querySelector('.account-footer a');
    if (foot) { foot.id = 'aSignup'; foot.textContent = AUTH.role === 'courier' ? 'انضم كمندوب' : 'اعمل حساب تاجر'; }
    var note = root.querySelector('.login-form');
    if (note && !q(root, '#aHint')) {
      var hint = document.createElement('div');
      hint.id = 'aHint';
      hint.style.cssText = 'margin-top:10px;font-size:11px;line-height:1.8;color:#8a7434;background:#f3ebd5;border-radius:12px;padding:8px 10px;text-align:center';
      hint.textContent = 'للتجربة: التاجر 01001234567 · المندوب 01009876543 · كلمة السر 123456';
      note.appendChild(hint);
    }
  }
  if (AUTH.mode === 'signup') {
    var spans = [];
    root.querySelectorAll('.field-control .field-value, .phone-number .field-value, .password-control .password-dots').forEach(function (s) { spans.push(s); });
    var ids = ['sName', 'sShop', 'sPhone', 'sArea', 'sPass'];
    spans.forEach(function (span, i) {
      var id = ids[i]; if (!id) return;
      var inp = document.createElement('input');
      inp.className = 'pb-input';
      inp.id = id;
      if (id === 'sPhone') { inp.setAttribute('inputmode', 'tel'); inp.setAttribute('dir', 'ltr'); inp.placeholder = '01xxxxxxxxx'; }
      else if (id === 'sPass') { inp.type = 'password'; inp.placeholder = '٦ حروف على الأقل'; }
      else inp.placeholder = ({ sName: 'اكتب الاسم بالكامل', sShop: 'اسم المتجر أو النشاط', sArea: 'منطقة العمل' })[id] || '';
      if (AUTH.form[id]) inp.value = AUTH.form[id];
      span.replaceWith(inp);
    });
    var helper = root.querySelector('.password-helper');
    if (helper) helper.style.display = 'none';
    var rules = root.querySelector('.password-rules');
    if (rules) rules.style.display = 'none';
    var pw = root.querySelector('.password-control');
    if (pw) pw.classList.remove('is-disabled');
    var submit = root.querySelector('.primary-button, .submit-button, button.primary');
    if (submit) { submit.id = 'sSubmit'; submit.textContent = 'التالي: كود التأكيد'; }
  }
  if (AUTH.mode === 'signup' && AUTH.role === 'courier') {
    var nameSpan = root.querySelector('.field-group .field .field-value');
    if (nameSpan) {
      var ni = document.createElement('input');
      ni.className = 'pb-input'; ni.id = 'sName'; ni.placeholder = 'اكتب الاسم زي البطاقة';
      if (AUTH.form.sName) ni.value = AUTH.form.sName;
      nameSpan.replaceWith(ni);
    }
    var phoneSpan = root.querySelector('.phone-field .phone-number');
    if (phoneSpan) {
      var pi2 = document.createElement('input');
      pi2.className = 'pb-input'; pi2.id = 'sPhone'; pi2.setAttribute('inputmode', 'tel'); pi2.setAttribute('dir', 'ltr'); pi2.placeholder = '01xxxxxxxxx';
      if (AUTH.form.sPhone) pi2.value = AUTH.form.sPhone;
      phoneSpan.innerHTML = '';
      phoneSpan.appendChild(pi2);
    }
    var vals = qa(root, '.field-group .field .field-value');
    var areaSpan = vals[vals.length - 1];
    if (areaSpan && !q(root, '#sArea')) {
      var ai = document.createElement('input');
      ai.className = 'pb-input'; ai.id = 'sArea'; ai.placeholder = 'منطقة العمل';
      if (AUTH.form.sArea) ai.value = AUTH.form.sArea;
      areaSpan.replaceWith(ai);
    }
    var opts = qa(root, '.vehicle-option');
    opts.forEach(function (o) {
      var v = ((o.querySelector('.vehicle-name') || {}).textContent || '').trim();
      o.addEventListener('click', function () {
        opts.forEach(function (x) { x.classList.remove('selected'); var c = x.querySelector('.option-check'); if (c) c.classList.add('hidden'); });
        o.classList.add('selected');
        var chk = o.querySelector('.option-check'); if (chk) chk.classList.remove('hidden');
        AUTH.form.sVehicle = v;
      });
      if ((AUTH.form.sVehicle || 'موتوسكيل') === v) o.classList.add('selected');
    });
    var pw = document.createElement('input');
    pw.type = 'password'; pw.id = 'sPass'; pw.className = 'pb-input'; pw.placeholder = 'كلمة السر (٦ حروف على الأقل)';
    var btn = root.querySelector('.primary-button');
    if (btn && btn.parentNode) btn.parentNode.insertBefore(pw, btn);
    if (btn) btn.id = 'sSubmit';
  }
  if (AUTH.mode === 'docs') {
    var cards = qa(root, '.upload-list .upload-card');
    var keys = ['id_front', 'id_back', 'selfie', 'license', 'vehicle_license'];
    cards.forEach(function (c, i) {
      var k = keys[i]; if (!k) return;
      var file = document.createElement('input');
      file.type = 'file'; file.accept = 'image/*'; file.id = 'doc_' + k; file.dataset.doc = k; file.style.display = 'none';
      file.addEventListener('change', function () { if (window.__docPick) window.__docPick(file); });
      c.appendChild(file);
      c.style.cursor = 'pointer';
      c.addEventListener('click', function (e) { if (e.target !== file) file.click(); });
      var st = c.querySelector('.status-text');
      var chg = c.querySelector('.status-change');
      if (AUTH.docs[k]) { if (st) { st.textContent = 'اترفع'; st.classList.add('status-uploaded'); } }
      else {
        if (st) { st.textContent = 'مطلوب'; st.classList.remove('status-uploaded'); }
        var chk = c.querySelector('.status-check');
        if (chk) chk.style.display = 'none';
        if (chg) chg.textContent = 'ارفع';
      }
    });
    var ds = root.querySelector('.primary-button');
    if (ds) ds.id = 'dSubmit';
  }
  if (AUTH.mode === 'pending') {
    var pn = root.querySelector('.primary-button, button');
    var refresh = root.querySelector('#aRefresh');
    if (!refresh) {
      var row = document.createElement('div');
      row.style.cssText = 'display:flex;gap:8px;justify-content:center;margin-top:14px';
      row.innerHTML = '<button id="aRefresh" type="button" style="flex:1;border:0;border-radius:14px;background:#CB8E02;color:#FFF9F1;font-family:inherit;font-weight:800;font-size:14px;padding:14px 10px">تحديث الحالة</button>' +
        '<button id="aLogout" type="button" style="flex:1;border:1px solid #E6DCC8;border-radius:14px;background:#FFF9F1;color:#0B1B3A;font-family:inherit;font-weight:800;font-size:14px;padding:14px 10px">تسجيل خروج</button>';
      root.querySelector('.page-content').appendChild(row);
    }
  }
  if (AUTH.mode === 'rejected') {
    var rsn = root.querySelector('.reason-card .reason-text, .reason-card p');
    if (rsn && AUTH.reason) rsn.textContent = AUTH.reason;
    var retry = root.querySelector('.primary-button');
    if (retry) retry.id = 'aRetry';
  }
  if (AUTH.mode === 'otp') {
    var boxes = Array.prototype.slice.call(root.querySelectorAll('.otp-box'));
    var hidden = document.createElement('input');
    hidden.type = 'hidden';
    hidden.id = 'aOtp';
    root.appendChild(hidden);
    var digits = [];
    boxes.forEach(function (b, i) {
      var inp = document.createElement('input');
      inp.className = 'pb-input otp-input';
      inp.maxLength = 1;
      inp.setAttribute('inputmode', 'numeric');
      inp.setAttribute('dir', 'ltr');
      b.innerHTML = '';
      b.appendChild(inp);
      inp.addEventListener('input', function () {
        digits[i] = inp.value.replace(/\D/g, '').slice(-1);
        inp.value = digits[i] || '';
        hidden.value = digits.join('');
        if (digits[i] && boxes[i + 1]) boxes[i + 1].querySelector('input').focus();
        var go = root.querySelector('.primary-button');
        if (go) go.disabled = hidden.value.length < 6;
      });
    });
    var num = root.querySelector('.channel-number');
    if (num) num.innerHTML = '<span dir="ltr">' + AUTH.phone + '</span>';
    var preview = root.querySelector('.success-card');
    if (preview) preview.style.display = 'none';
    var go2 = root.querySelector('.primary-button');
    if (go2) { go2.id = 'aVerify'; go2.disabled = true; }
    var resend = root.querySelector('.resend');
    var cd = root.querySelector('.countdown span');
    var left = 24;
    if (cd) cd.innerHTML = 'تقدر تطلب كود جديد بعد <bdi><span dir="ltr">' + ar(left) + '</span></bdi> ثانية';
    var timer = setInterval(function () {
      if (!document.body.contains(root)) return clearInterval(timer);
      left--;
      if (cd) cd.innerHTML = left > 0 ? 'تقدر تطلب كود جديد بعد <bdi><span dir="ltr">' + ar(left) + '</span></bdi> ثانية' : 'تقدر تطلب كود جديد دلوقتي';
      if (left <= 0) {
        clearInterval(timer);
        if (resend) { resend.disabled = false; resend.textContent = 'إعادة إرسال الكود'; }
      }
    }, 1000);
    if (resend) {
      resend.disabled = true;
      resend.addEventListener('click', async function () {
        try {
          const r = await api('/api/auth/resend', { phone: AUTH.phone });
          AUTH.otpPreview = r.otp_preview;
          toast('كود جديد اتبعت');
          resend.disabled = true;
          left = 24;
        } catch (e) { toast(e.message, true); }
      });
    }
  }
}

function renderAuth() {
  const el = authEl();
  el.hidden = false;
  const roleLabel = AUTH.role === 'courier' ? 'مندوب' : 'تاجر';
  let html = '';

  if (AUTH.mode === 'role' && window.PB_BODY && PB_BODY['04']) {
    html = protoAuthShell('04', PB_BODY['04']);
  } else if ((AUTH.mode === 'forgot' || AUTH.mode === 'reset') && window.PB_BODY && PB_BODY['08']) {
    html = protoAuthShell('08', PB_BODY['08']);
  } else if (AUTH.mode === 'login' && window.PB_BODY && PB_BODY['07']) {
    html = protoAuthShell('07', PB_BODY['07']);
  } else if (AUTH.mode === 'login') {
    html = authShell(`
      <h2 class="auth-title">تسجيل الدخول — ${roleLabel}</h2>
      <p class="auth-sub">برقم الموبايل وكلمة السر (قرار ٢٢).</p>
      <div class="field"><label>رقم الموبايل</label><input id="aPhone" dir="ltr" inputmode="tel" autocomplete="off" placeholder="01xxxxxxxxx" value="${AUTH.form.aPhone || ''}" /></div>
      <div class="field"><label>كلمة السر</label><input id="aPass" type="password" placeholder="••••••" /></div>
      <div class="auth-actions">
        <button class="btn" id="aLogin">دخول</button>
      </div>
      <div class="auth-links">
        <button id="aForgot">نسيت كلمة السر؟</button>
        <button id="aSignup">إنشاء حساب ${roleLabel}</button>
      </div>
      <div class="auth-note">للتجربة: التاجر 01001234567 · المندوب 01009876543 · كلمة السر 123456</div>
    `);
  } else if (AUTH.mode === 'signup' && AUTH.role === 'merchant' && window.PB_BODY && PB_BODY['05']) {
    html = protoAuthShell('05', PB_BODY['05']);
  } else if (AUTH.mode === 'join' && window.PB_BODY && PB_BODY['10']) {
    html = protoAuthShell('10', PB_BODY['10']);
  } else if (AUTH.mode === 'signup' && AUTH.role === 'courier' && window.PB_BODY && PB_BODY['11']) {
    html = protoAuthShell('11', PB_BODY['11']);
  } else if (AUTH.mode === 'otp' && window.PB_BODY && PB_BODY['06']) {
    html = protoAuthShell('06', PB_BODY['06']);
  } else if (AUTH.mode === 'signup') {
    html = authShell(`
      <h2 class="auth-title">إنشاء حساب ${roleLabel}</h2>
      <p class="auth-sub">الاسم والموبايل وكلمة السر، وبعدها كود تأكيد على واتساب.</p>
      <div class="field"><label>الاسم <span class="req">*</span></label><input id="sName" placeholder="الاسم الكامل" value="${AUTH.form.sName || ''}" /></div>
      ${AUTH.role === 'merchant'
        ? `<div class="field"><label>اسم المحل / النشاط <span class="req">*</span></label><input id="sShop" placeholder="اسم المحل" value="${AUTH.form.sShop || ''}" /></div>`
        : `<div class="field"><label>نوع المركبة</label><input id="sVehicle" placeholder="موتوسيكل" /></div>`}
      <div class="field"><label>منطقة العمل</label><input id="sArea" placeholder="مدينة نصر" value="${AUTH.form.sArea || ''}" /></div>
      <div class="field"><label>رقم الموبايل <span class="req">*</span></label><input id="sPhone" dir="ltr" inputmode="tel" placeholder="01xxxxxxxxx" value="${AUTH.form.sPhone || ''}" /></div>
      <div class="field"><label>كلمة السر <span class="req">*</span></label><input id="sPass" type="password" placeholder="٦ حروف على الأقل" /></div>
      <div class="auth-actions"><button class="btn" id="sSubmit">التالي: كود التأكيد</button></div>
      <div class="auth-links"><button id="aToLogin">عندي حساب — دخول</button><span></span></div>
    `);
  } else if (AUTH.mode === 'otp') {
    html = authShell(`
      <h2 class="auth-title">تأكيد رقم الواتساب</h2>
      <p class="auth-sub">بعتنالك كود ٦ أرقام على واتساب رقم ${AUTH.phone}.</p>
      <div class="otp-preview">${AUTH.otpPreview}</div>
      <div class="auth-note">محاكاة محلية: في الإنتاج الكود بيوصل على واتساب ومش بيظهر هنا. دلوقتي ظاهر فوق للتجربة.</div>
      <div class="field" style="margin-top:10px"><label>الكود</label><input id="aOtp" dir="ltr" inputmode="numeric" maxlength="6" placeholder="______" /></div>
      <div class="auth-actions"><button class="btn" id="aVerify">تأكيد</button></div>
    `);
  } else if (AUTH.mode === 'forgot') {
    html = authShell(`
      <h2 class="auth-title">نسيت كلمة السر</h2>
      <p class="auth-sub">اكتب رقمك وهنبعت كود على واتساب.</p>
      <div class="field"><label>رقم الموبايل</label><input id="fPhone" dir="ltr" inputmode="tel" autocomplete="off" placeholder="01xxxxxxxxx" value="${AUTH.form.fPhone || ''}" /></div>
      <div class="auth-actions"><button class="btn" id="fSend">ابعت الكود</button></div>
    `);
  } else if (AUTH.mode === 'reset') {
    html = authShell(`
      <h2 class="auth-title">كلمة سر جديدة</h2>
      <div class="otp-preview">${AUTH.otpPreview}</div>
      <div class="auth-note">محاكاة محلية: الكود بيظهر هنا بدل واتساب.</div>
      <div class="field" style="margin-top:10px"><label>الكود</label><input id="rCode" dir="ltr" maxlength="6" /></div>
      <div class="field"><label>كلمة السر الجديدة</label><input id="rPass" type="password" /></div>
      <div class="auth-actions"><button class="btn" id="rSubmit">تعيين كلمة السر</button></div>
    `);
  } else if (AUTH.mode === 'docs' && window.PB_BODY && PB_BODY['12']) {
    html = protoAuthShell('12', PB_BODY['12']);
  } else if (AUTH.mode === 'pending' && window.PB_BODY && PB_BODY['13']) {
    html = protoAuthShell('13', PB_BODY['13']);
  } else if (AUTH.mode === 'rejected' && window.PB_BODY && PB_BODY['14']) {
    html = protoAuthShell('14', PB_BODY['14']);
  } else if (AUTH.mode === 'docs') {
    const need = [
      ['id_front', 'بطاقة الرقم القومي (وش)'],
      ['id_back', 'بطاقة الرقم القومي (ضهر)'],
      ['selfie', 'صورة سيلفي'],
      ['license', 'رخصة القيادة'],
      ['vehicle_license', 'رخصة المركبة'],
    ];
    html = authShell(`
      <h2 class="auth-title">مستندات التوثيق</h2>
      <p class="auth-sub">المستندات الخمسة مطلوبة (بند ٢٩). الدعم بيراجعها وبعدها تقدر تقبل أوردرات.</p>
      <div class="doc-grid">
        ${need
          .map(
            ([k, label]) =>
              `<label class="doc-pick ${AUTH.docs[k] ? 'done' : ''}" for="doc_${k}">${AUTH.docs[k] ? '✓ ' : ''}${label}</label>
               <input id="doc_${k}" data-doc="${k}" type="file" accept="image/*" style="display:none" onchange="window.__docPick && window.__docPick(this)" />`
          )
          .join('')}
      </div>
      <div class="auth-actions"><button class="btn" id="dSubmit">إرسال للتوثيق</button></div>
    `);
  } else if (AUTH.mode === 'pending') {
    html = authShell(`
      <h2 class="auth-title">قيد المراجعة</h2>
      <p class="auth-sub">مستنداتك وصلت وهي بانتظار مراجعة الدعم. مش هتقدر تقبل أوردرات لحد ما التوثيق يتم.</p>
      <div class="auth-note">الدعم بيشوف الطلبات الأقدم الأول.</div>
      <div class="auth-actions"><button class="btn ghost" id="aRefresh">تحديث الحالة</button><button class="btn ghost" id="aLogout">تسجيل خروج</button></div>
    `);
  } else if (AUTH.mode === 'rejected') {
    html = authShell(`
      <h2 class="auth-title">التوثيق اترفض</h2>
      <p class="auth-sub">السبب: ${AUTH.reason || 'غير محدد'}</p>
      <div class="auth-actions"><button class="btn" id="aRetry">إعادة رفع المستندات</button></div>
    `);
  }

  el.innerHTML = html;
  bindProtoAuth(el);
  bindJoin(el);
  bindAuth();
}

window.__docPick = function (input) {
  const f = input.files && input.files[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    AUTH.docs[input.dataset.doc] = r.result;
    renderAuth();
  };
  r.readAsDataURL(f);
};

function bindAuth() {
  const root = authEl();
  const on = (id, ev, fn) => {
    const n = root.querySelector('#' + id);
    if (n) n.addEventListener(ev, fn);
  };

  on('authBack', 'click', () => {
    authEl().hidden = true;
    showRole(null);
  });

  on('aLogin', 'click', async () => {
    try {
      const phone = ((root.querySelector('#aPhone') || {}).value || AUTH.form.aPhone || '').trim();
      const password = (root.querySelector('#aPass') || {}).value || AUTH.form.aPass || '';
      await api('/api/auth/login', { phone, password, device_id: twDeviceId() });
      await afterLogin();
    } catch (e) {
      toast(e.message, true);
    }
  });

  on('aSignup', 'click', () => {
    AUTH.mode = AUTH.role === 'courier' ? 'join' : 'signup';
    AUTH.form = {};
    renderAuth();
  });
  on('aToLogin', 'click', () => {
    AUTH.mode = 'login';
    AUTH.form = {};
    renderAuth();
  });
  on('rContinue', 'click', () => {
    AUTH.mode = 'login';
    AUTH.form = {};
    renderAuth();
  });
  on('aForgot', 'click', () => {
    AUTH.mode = 'forgot';
    AUTH.form = {};
    renderAuth();
  });

  on('sSubmit', 'click', async () => {
    try {
      const val = (id) => (((root.querySelector('#' + id) || {}).value) || AUTH.form[id] || '').trim();
      const body = {
        role: AUTH.role,
        name: val('sName'),
        shop_name: AUTH.role === 'merchant' ? val('sShop') : undefined,
        vehicle: AUTH.role === 'courier' ? val('sVehicle') : undefined,
        work_area: val('sArea'),
        phone: val('sPhone'),
        password: (root.querySelector('#sPass') || {}).value || AUTH.form.sPass || '',
      };
      const r = await api('/api/auth/signup', body);
      AUTH.phone = body.phone;
      AUTH.otpPreview = r.otp_preview;
      AUTH.mode = 'otp';
      AUTH.form = {};
      renderAuth();
    } catch (e) {
      toast(e.message, true);
    }
  });

  on('aVerify', 'click', async () => {
    try {
      await api('/api/auth/verify', { phone: AUTH.phone, code: (root.querySelector('#aOtp') || {}).value || AUTH.form.aOtp || '' });
      await afterLogin();
    } catch (e) {
      toast(e.message, true);
    }
  });

  on('fSend', 'click', async () => {
    try {
      const phone = ((root.querySelector('#fPhone') || {}).value || AUTH.form.fPhone || '').trim();
      const r = await api('/api/auth/forgot', { phone });
      AUTH.phone = phone;
      AUTH.otpPreview = r.otp_preview;
      AUTH.mode = 'reset';
      AUTH.form = {};
      renderAuth();
    } catch (e) {
      toast(e.message, true);
    }
  });

  on('rSubmit', 'click', async () => {
    try {
      await api('/api/auth/reset', {
        phone: AUTH.phone,
        code: (root.querySelector('#rCode') || {}).value || AUTH.form.rCode || '',
        password: (root.querySelector('#rPass') || {}).value || AUTH.form.rPass || '',
      });
      toast('كلمة السر اتغيرت — سجّل دخول');
      AUTH.mode = 'login';
      renderAuth();
    } catch (e) {
      toast(e.message, true);
    }
  });

  root.querySelectorAll('[data-doc]').forEach((n) =>
    n.addEventListener('change', () => {
      const f = n.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        AUTH.docs[n.dataset.doc] = r.result;
        renderAuth();
      };
      r.readAsDataURL(f);
    })
  );

  on('dSubmit', 'click', async () => {
    try {
      const readFile = (input) =>
        new Promise((resolve) => {
          const f = input && input.files && input.files[0];
          if (!f) return resolve(null);
          const fr = new FileReader();
          fr.onload = () => resolve(fr.result);
          fr.readAsDataURL(f);
        });
      for (const k of ['id_front', 'id_back', 'selfie', 'license', 'vehicle_license']) {
        if (!AUTH.docs[k]) {
          const input = root.querySelector('#doc_' + k);
          const data = await readFile(input);
          if (data) AUTH.docs[k] = data;
        }
      }
      await api('/api/courier/docs', AUTH.docs);
      AUTH.mode = 'pending';
      renderAuth();
    } catch (e) {
      toast(e.message, true);
    }
  });

  on('aRefresh', 'click', async () => {
    await afterLogin();
  });
  on('aLogout', 'click', async () => {
    await api('/api/auth/logout', {});
    S.me = null;
    AUTH.mode = 'login';
    AUTH.form = {};
    AUTH.phone = null;
    renderAuth();
  });
  on('aRetry', 'click', () => {
    AUTH.docs = {};
    AUTH.form = {};
    AUTH.mode = 'docs';
    renderAuth();
  });
}

async function afterLogin() {
  const r = await api('/api/auth/me');
  S.me = r.user;
  S.myCourier = r.courier;
  authEl().hidden = true;
  if (!S.me) return renderAuth();

  if (S.me.role === 'courier') {
    if (!S.myCourier || !S.myCourier.verified) {
      const d = r.docs || null;
      if (d && d.status === 'rejected') {
        AUTH.mode = 'rejected';
        AUTH.reason = d.reason || '';
        authEl().hidden = false;
        return renderAuth();
      }
      if (d && d.status === 'pending') {
        AUTH.mode = 'pending';
        authEl().hidden = false;
        return renderAuth();
      }
      AUTH.mode = 'docs';
      authEl().hidden = false;
      return renderAuth();
    }
  }
  await refresh();
  showStageForRole(S.me.role === 'courier' ? 'courier' : 'merchant');
}
