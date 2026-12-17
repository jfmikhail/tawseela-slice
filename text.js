'use strict';
// أرقام عربي-هندي في أي نص بيتولد للعرض — مع حماية المعرّفات (رقم الأوردر/الموبايل/الأكواد/التواريخ)
// ملاحظة: العلامات المؤقتة بحروف مش أرقام عشان خطوة تحويل الأرقام ماتلمسهاش.
function arabize(text) {
  if (text == null) return text;
  const protects = [];
  let out = String(text);
  const keep = (re) => {
    out = out.replace(re, (m) => {
      protects.push(m);
      return `\uE000${String.fromCharCode(65 + protects.length - 1)}\uE001`;
    });
  };
  keep(/TW-\d+-\d+/g);
  keep(/\b01\d{9}\b/g);
  keep(/\b\d{4}-\d{2}-\d{2}\b/g);
  keep(/\b\d{4}\b/g);
  // الفاصلة العشرية بس اللي بين رقمين بتتحول — نقطة آخر الجملة تفضل نقطة
  out = out.replace(/(\d)\.(\d)/g, '$1٫$2').replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
  return out.replace(/\uE000([A-Z])\uE001/g, (_, ch) => protects[ch.charCodeAt(0) - 65]);
}

module.exports = { arabize };
