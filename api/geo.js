// Vercel Function: GET /api/geo
// The site is hosted on Vercel, which already knows each visitor's rough location from their IP
// (city level). This hands that back to the visitor's own browser so the title-screen runner can
// show the weather where they actually are. Coordinates are rounded to about 10 km. Nothing is
// stored or logged here, and no third-party service is involved.
// (functions/api/geo.js is the same thing for Cloudflare Pages, if the site ever moves there.)

module.exports = (req, res) => {
  const h = req.headers;
  const lat = Number(h['x-vercel-ip-latitude']);
  const lon = Number(h['x-vercel-ip-longitude']);
  let city = '';
  try { city = decodeURIComponent(h['x-vercel-ip-city'] || '').slice(0, 60); } catch (e) { city = ''; }
  const body = Number.isFinite(lat) && Number.isFinite(lon) && (lat || lon)
    ? { lat: Math.round(lat * 10) / 10, lon: Math.round(lon * 10) / 10, city }
    : {};
  res.setHeader('content-type', 'application/json; charset=utf-8');
  // Per visitor: never cached by the CDN, only by this visitor's browser for an hour
  res.setHeader('cache-control', 'private, max-age=3600');
  res.statusCode = 200;
  res.end(JSON.stringify(body));
};
