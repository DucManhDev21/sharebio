const KEY = 'AIzaSyAwVYxzWjV8-Tbb37Ef-kRM1IQOuDvMolA';
const PROJECT = 'sharebio-f5702';
const SECRET = process.env.TURNSTILE_SECRET;

const str = (v, max) => String(v ?? '').trim().slice(0, max);

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'method' });
    return;
  }

  let b = req.body;
  if (typeof b === 'string') {
    try { b = JSON.parse(b); } catch (e) { b = {}; }
  }
  b = b || {};

  const slug = String(b.slug || '').toLowerCase();
  const name = str(b.name, 80);
  const contact = str(b.contact, 120);
  const text = str(b.text, 1000);
  const token = String(b.token || '');

  if (!/^[a-z0-9-]{2,40}$/.test(slug) || !name || !contact || !text) {
    res.status(400).json({ ok: false, error: 'invalid' });
    return;
  }
  if (!token) {
    res.status(403).json({ ok: false, error: 'captcha' });
    return;
  }
  if (!SECRET) {
    res.status(500).json({ ok: false, error: 'config' });
    return;
  }

  let verified = false;
  try {
    const v = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ secret: SECRET, response: token }),
    }).then(r => r.json());
    verified = !!v.success;
  } catch (e) {
    verified = false;
  }
  if (!verified) {
    res.status(403).json({ ok: false, error: 'captcha' });
    return;
  }

  const doc = {
    fields: {
      slug: { stringValue: slug },
      name: { stringValue: name },
      contact: { stringValue: contact },
      text: { stringValue: text },
      at: { stringValue: new Date().toISOString() },
    },
  };

  try {
    const r = await fetch(`https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/messages?key=${KEY}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(doc),
    });
    if (!r.ok) {
      res.status(502).json({ ok: false, error: 'store' });
      return;
    }
  } catch (e) {
    res.status(502).json({ ok: false, error: 'store' });
    return;
  }

  res.status(200).json({ ok: true });
};
