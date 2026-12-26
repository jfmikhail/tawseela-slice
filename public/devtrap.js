// شريط أخطاء للمطوّرين بس: البايندر اللي بيرمي كان بيوقف نص الشاشة في صمت،
// فكان أي إصلاح بيبان كأنه «ما عملش حاجة». الشريط بيظهر بس لما debug يتفتح،
// يعني الديمو بتاع التاجر ما بيتلمسش.
(function () {
  function devMode() {
    try {
      var p = new URLSearchParams(location.search);
      var v = p.get('debug');
      if (v === '1') { localStorage.setItem('tw_debug', '1'); return true; }
      if (v === '0') { localStorage.removeItem('tw_debug'); return false; }
      return localStorage.getItem('tw_debug') === '1';
    } catch (e) { return false; }
  }
  window.twDevMode = devMode;
  function short(err) {
    if (!err) return '';
    var msg = err.message || String(err);
    var st = err.stack ? String(err.stack).split('\n').slice(0, 4).join('\n') : '';
    return st || msg;
  }
  window.twReport = function (where, err) {
    try { console.error('[tw] ' + where, err); } catch (e) {}
    if (!devMode()) return;
    var strip = document.getElementById('twErrStrip');
    if (!strip) {
      strip = document.createElement('div');
      strip.id = 'twErrStrip';
      strip.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:2147483647;background:#7a1d1d;color:#fff;' +
        'font:11px/1.45 ui-monospace,monospace;padding:6px 8px;direction:ltr;text-align:left;max-height:38%;overflow:auto;white-space:pre-wrap';
      strip.addEventListener('dblclick', function () { strip.remove(); });
      (document.body || document.documentElement).appendChild(strip);
    }
    var line = document.createElement('div');
    line.textContent = '[' + where + '] ' + short(err);
    line.style.cssText = 'border-top:1px solid #ffffff33;padding-top:4px;margin-top:4px';
    strip.appendChild(line);
    strip.scrollTop = strip.scrollHeight;
  };
  window.addEventListener('error', function (e) {
    window.twReport('error ' + ((e.filename || '').split('/').pop() || '') + ':' + (e.lineno || 0), e.error || e.message);
  });
  window.addEventListener('unhandledrejection', function (e) {
    window.twReport('promise', e.reason);
  });
  // أي بايندر بيتلف: الخطأ بيتسجل باسمه وباقي الشاشة بتكمل
  window.twSafe = function (name, fn) {
    try { return fn(); } catch (err) { window.twReport(name, err); return null; }
  };
})();
