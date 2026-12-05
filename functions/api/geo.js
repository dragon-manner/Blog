// Cloudflare Pages Function: GET /api/geo
// Returns the visitor's approximate location (from Cloudflare's IP geolocation, rounded to
// about 10 km) so the title-screen runner can show their real weather. Nothing is stored or
// logged here; the answer goes straight back to the visitor's own browser.
// On hosts without Pages Functions this route simply 404s and the site guesses from the timezone.

export function onRequestGet({ request }) {
  const cf = request.cf || {};
  const lat = Number(cf.latitude);
  const lon = Number(cf.longitude);
  const body = Number.isFinite(lat) && Number.isFinite(lon)
    ? { lat: Math.round(lat * 10) / 10, lon: Math.round(lon * 10) / 10 }
    : {};
  return new Response(JSON.stringify(body), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'private, max-age=3600',
    },
  });
}
