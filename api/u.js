const KEY = 'AIzaSyAwVYxzWjV8-Tbb37Ef-kRM1IQOuDvMolA';
const PROJECT = 'sharebio-f5702';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const str = f => (f && typeof f.stringValue === 'string') ? f.stringValue : '';

module.exports = async (req, res) => {
  const slug = String(req.query.slug || '').toLowerCase();
  const host = req.headers.host || 'sharebiotdm.vercel.app';
  const base = 'https://' + host;

  let html;
  try {
    const r = await fetch(base + '/index.html');
    html = await r.text();
  } catch (e) {
    res.status(502).send('Không tải được trang');
    return;
  }

  let f = null;
  if (/^[a-z0-9-]{2,40}$/.test(slug)) {
    try {
      const r = await fetch(`https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/profiles/${slug}?key=${KEY}`);
      if (r.ok) {
        const d = await r.json();
        f = d.fields || null;
      }
    } catch (e) {
      f = null;
    }
  }

  const isPublic = !!f && !(f.public && f.public.booleanValue === false);
  let title = 'Không tìm thấy hồ sơ | ShareBio';
  let desc = 'Đường dẫn này chưa có hồ sơ ShareBio.';
  let image = '';
  const profileUrl = `${base}/u/${slug}`;

  if (isPublic) {
    const name = str(f.displayName) || slug;
    const role = str(f.roleOrTagline);
    const bio = str(f.bio).replace(/\s+/g, ' ').trim();
    title = `${name}${role ? ' – ' + role : ''} | ShareBio`;
    desc = bio ? bio.slice(0, 150) : `${name}${role ? ' · ' + role : ''}. Xem tất cả liên kết tại một nơi.`;
    const av = str(f.avatarUrl);
    if (/^https:\/\//.test(av)) image = av;
  }

  const url = isPublic ? profileUrl : `${base}/`;
  const robots = isPublic ? 'index,follow' : 'noindex,nofollow';

  const extra = [
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(desc)}">`,
    `<meta property="og:url" content="${esc(profileUrl)}">`,
    `<meta property="og:type" content="profile">`,
    `<meta property="og:site_name" content="ShareBio">`,
    image ? `<meta property="og:image" content="${esc(image)}">` : '',
    `<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}">`
  ].filter(Boolean).join('\n');

  html = html
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(desc)}">`)
    .replace(/<meta name="robots" content="[^"]*">/, `<meta name="robots" content="${robots}">`)
    .replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${esc(url)}">`)
    .replace('</head>', extra + '\n</head>');

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
  res.status(isPublic ? 200 : 404).send(html);
};
