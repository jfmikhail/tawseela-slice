'use strict';
// أرقام عربي-هندي في أي نص بيتولد للعرض — مع حماية المعرّفات
// (رقم الأوردر · الموبايل · أكواد الاستلام/التسليم/الإرجاع ٦ أرقام · التواريخ)
// العلامات المؤقتة في نطاق Private Use (U+E100+) — مش أرقام ولا حروف عادية،
// عشان خطوة تحويل الأرقام ماتلمسهاش، وبتستحمل أي عدد من المعرّفات في النص.
const PUA_BASE = 0xe100;

function arabize(text) {
  if (text == null) return text;
  const protects = [];
  let out = String(text);
  const keep = (re) => {
    out = out.replace(re, (m) => {
      protects.push(m);
      return String.fromCharCode(PUA_BASE + protects.length - 1);
    });
  };
  keep(/TW-\d+-\d+/g);
  keep(/\b[A-Z][A-Z0-9_-]{2,}\b/g); // أكواد الخصم والحملات (EID25، WELCOME50) تفضل لاتيني
  keep(/#\d+/g);
  keep(/\b01\d{9}\b/g);
  keep(/\b\d{4}-\d{2}-\d{2}\b/g);
  keep(/\b\d{6}\b/g);
  keep(/\b\d{4}\b/g);
  // الفاصلة العشرية بس اللي بين رقمين بتتحول — نقطة آخر الجملة تفضل نقطة
  out = out.replace(/(\d)\.(\d)/g, '$1٫$2').replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
  return out.replace(/[\uE100-\uF8FF]/g, (ch) => protects[ch.charCodeAt(0) - PUA_BASE] ?? ch);
}

module.exports = { arabize };
