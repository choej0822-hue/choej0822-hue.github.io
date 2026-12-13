/* 혼자놀자 server: serves the site files as they are, plus /weather.json.
   /weather.json is Seoul's forecast from MET Norway (api.met.no, CC BY 4.0), fetched by this server
   so visitors' browsers never contact a third party. One request per Cloudflare location every 3 hours. */
const SRC = 'https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=37.57&lon=126.98';
const UA = 'honjanolja.com/1.0 (https://honjanolja.com; choej0822@gmail.com)';
const KEY = 'https://honjanolja.com/__weather-cache-v1';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === '/weather.json') return weather(ctx);
    return env.ASSETS.fetch(request);
  },
};

async function weather(ctx) {
  const cache = caches.default;
  const hit = await cache.match(KEY);
  if (hit) return hit;
  try {
    const r = await fetch(SRC, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
    if (!r.ok) throw new Error('met.no ' + r.status);
    const j = await r.json();
    const hours = [];
    for (const x of j.properties.timeseries) {
      const n1 = x.data.next_1_hours, n6 = x.data.next_6_hours, n = n1 || n6;
      if (!n) continue;
      hours.push({
        t: x.time,
        temp: Math.round(x.data.instant.details.air_temperature * 10) / 10,
        sym: n.summary.symbol_code,
        mm: n.details && typeof n.details.precipitation_amount === 'number' ? n.details.precipitation_amount : 0,
        span: n1 ? 1 : 6,
      });
      if (hours.length >= 72) break;
    }
    const body = JSON.stringify({ updated: j.properties.meta.updated_at, src: 'MET Norway', hours });
    const res = new Response(body, {
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=1800, s-maxage=10800' },
    });
    ctx.waitUntil(cache.put(KEY, res.clone()));
    return res;
  } catch (e) {
    return new Response('{"error":"unavailable"}', {
      status: 503, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
    });
  }
}
