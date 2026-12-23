'use strict';
// توصيلة — حساب المسافات (بند ٢٥١): Mapbox للمندوب←التاجر، وGoogle Routes للتاجر←العميل،
// والاتنين بيتحسبوا مرة واحدة بس لكل رحلة. من غير مفاتيح، بيرجع لمسافة الطريق التقديرية
// (هافرساين × ١.٣٥) ويسجل إن المحرك المستخدم هو التقديري — عشان الفرق يبان في البيانات.
const MAPBOX_TOKEN = process.env.MAPBOX_TOKEN || '';
const GOOGLE_ROUTES_KEY = process.env.GOOGLE_ROUTES_KEY || '';

function haversineKm(a, b) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const la1 = (a.lat * Math.PI) / 180;
  const la2 = (b.lat * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)) * 10) / 10;
}

// مسافة الطريق التقديرية لما مفيش مفتاح — نفس معامل الشريحة (١.٣٥)
function estimate(a, b) {
  const km = Math.round(haversineKm(a, b) * 1.35 * 10) / 10;
  return { km, min: Math.max(6, Math.round((km / 22) * 60)), engine: 'estimate' };
}

async function fetchJson(url, opts, ms) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms || 6000);
  try {
    const r = await fetch(url, { ...(opts || {}), signal: ctrl.signal });
    if (!r.ok) return null;
    return await r.json();
  } catch (e) {
    return null;
  } finally {
    clearTimeout(t);
  }
}

// التاجر ← العميل (Google Routes)
async function merchantToCustomer(from, to) {
  if (!from || !to || from.lat == null || to.lat == null) return null;
  if (!GOOGLE_ROUTES_KEY) return estimate(from, to);
  const body = {
    origin: { location: { latLng: { latitude: Number(from.lat), longitude: Number(from.lng) } } },
    destination: { location: { latLng: { latitude: Number(to.lat), longitude: Number(to.lng) } } },
    travelMode: 'DRIVE',
    routingPreference: 'TRAFFIC_AWARE',
  };
  const j = await fetchJson('https://routes.googleapis.com/directions/v2:computeRoutes', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': GOOGLE_ROUTES_KEY,
      'X-Goog-FieldMask': 'routes.distanceMeters,routes.duration',
    },
    body: JSON.stringify(body),
  });
  const route = j && Array.isArray(j.routes) ? j.routes[0] : null;
  if (!route) return { ...estimate(from, to), engine: 'google_routes_failed' };
  const km = Math.round((Number(route.distanceMeters) / 1000) * 10) / 10;
  const secs = Number(String(route.duration || '').replace('s', '')) || 0;
  return { km, min: Math.max(1, Math.round(secs / 60)), engine: 'google_routes' };
}

// المندوب ← التاجر (Mapbox Directions)
async function courierToMerchant(from, to) {
  if (!from || !to || from.lat == null || to.lat == null) return null;
  if (!MAPBOX_TOKEN) return estimate(from, to);
  const url =
    `https://api.mapbox.com/directions/v5/mapbox/driving/` +
    `${Number(from.lng)},${Number(from.lat)};${Number(to.lng)},${Number(to.lat)}` +
    `?geometries=geojson&overview=false&access_token=${MAPBOX_TOKEN}`;
  const j = await fetchJson(url, { method: 'GET' });
  const route = j && Array.isArray(j.routes) ? j.routes[0] : null;
  if (!route) return { ...estimate(from, to), engine: 'mapbox_failed' };
  const km = Math.round((Number(route.distance) / 1000) * 10) / 10;
  return { km, min: Math.max(1, Math.round(Number(route.duration) / 60)), engine: 'mapbox' };
}

const status = () => ({
  mapbox: MAPBOX_TOKEN ? 'configured' : 'missing_key',
  google_routes: GOOGLE_ROUTES_KEY ? 'configured' : 'missing_key',
});

module.exports = { merchantToCustomer, courierToMerchant, estimate, status };
