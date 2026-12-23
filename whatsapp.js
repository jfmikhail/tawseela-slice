'use strict';
// توصيلة — رسالة المستلم على واتساب لحظة استلام المندوب للطرد (بند ٢٦٠)
// الرسالة فيها لينك التتبع + رقم المندوب + رقم التاجر.
// الإرسال الفعلي محتاج حساب واتساب بزنس (WhatsApp Cloud API) — من غير توكن، الرسالة
// بتتسجل في outbound_messages بحالة no_provider عشان تفضل دليل على اللي كان لازم يتبعت.
const { db } = require('./db');

const TOKEN = process.env.WHATSAPP_TOKEN || '';
const PHONE_ID = process.env.WHATSAPP_PHONE_NUMBER_ID || '';
const BASE_URL = process.env.PUBLIC_BASE_URL || 'https://tawseela-slice.onrender.com';

const nowIso = () => new Date().toISOString();

function trackingUrl(order) {
  return `${BASE_URL}/track.html?t=${order.tracking_token}`;
}

function buildMessage(order) {
  const link = trackingUrl(order);
  const courier = order.courier_phone ? `رقم المندوب: ${order.courier_phone}` : 'المندوب في الطريق';
  const merchant = order.merchant_phone ? `رقم التاجر: ${order.merchant_phone}` : '';
  return (
    `توصيلة: طردك من ${order.pickup_name} في الطريق إليك.\n` +
    `تابع الشحنة: ${link}\n` +
    `${courier}${merchant ? '\n' + merchant : ''}\n` +
    `رقم الأوردر: ${order.number}`
  );
}

async function deliver(toPhone, body) {
  if (!TOKEN || !PHONE_ID) return { status: 'no_provider', provider_id: null, error: 'WHATSAPP_TOKEN / WHATSAPP_PHONE_NUMBER_ID مش متظبطين' };
  try {
    const r = await fetch(`https://graph.facebook.com/v20.0/${PHONE_ID}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${TOKEN}` },
      body: JSON.stringify({ messaging_product: 'whatsapp', to: String(toPhone).replace(/\D/g, ''), type: 'text', text: { body } }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return { status: 'failed', provider_id: null, error: (j.error && j.error.message) || `HTTP ${r.status}` };
    return { status: 'sent', provider_id: (j.messages && j.messages[0] && j.messages[0].id) || null, error: null };
  } catch (e) {
    return { status: 'failed', provider_id: null, error: String(e.message || e) };
  }
}

// بيتنادى مرة واحدة لحظة استلام المندوب للطرد
async function sendRecipientTracking(order) {
  if (!order || !order.drop_phone) return null;
  const body = buildMessage(order);
  const res = await deliver(order.drop_phone, body);
  const info = db
    .prepare(
      `INSERT INTO outbound_messages (order_id, channel, to_phone, body, status, provider_id, error, created_at) VALUES (?, 'whatsapp', ?, ?, ?, ?, ?, ?)`
    )
    .run(order.id, String(order.drop_phone), body, res.status, res.provider_id, res.error, nowIso());
  return { id: Number(info.lastInsertRowid), status: res.status, error: res.error, body };
}

const status = () => ({ whatsapp: TOKEN && PHONE_ID ? 'configured' : 'missing_credentials' });

module.exports = { sendRecipientTracking, buildMessage, status, trackingUrl };
