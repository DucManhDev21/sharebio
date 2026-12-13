const KEY = 'AIzaSyAwVYxzWjV8-Tbb37Ef-kRM1IQOuDvMolA';
const PROJECT = 'sharebio-f5702';

const esc = s => String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);

module.exports = async (req, res) => {
  const host = req.headers.host || 'sharebiotdm.vercel.app';
  const base = 'https://' + host;
  const entries = [{ loc: base + '/', lastmod: '' }];

  try {
    const url = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/profiles?pageSize=300&key=${KEY}`;
    const r = await fetch(url);
    const j = await r.json();
    (j.documents || []).forEach(d => {
      const f = d.fields || {};
      if (f.public && f.public.booleanValue === false) return;
      const slug = f.slug && f.slug.stringValue;
      if (!slug || !/^[a-z0-9-]{2,40}$/.test(slug)) return;
      const lastmod = (f.updatedAt && f.updatedAt.stringValue) || '';
      entries.push({ loc: base + '/u/' + slug, lastmod: lastmod.slice(0, 10) });
    });
  } catch (e) {
    // If Firestore is unreachable, still return the home page.
  }

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.map(e => `  <url><loc>${esc(e.loc)}</loc>${e.lastmod ? `<lastmod>${esc(e.lastmod)}</lastmod>` : ''}</url>`).join('\n')}
</urlset>
`;

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400');
  res.status(200).send(body);
};
