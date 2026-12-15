// /api/key: check, save or remove the OpenAI API key from the Settings panel.
//   GET    → { configured, source, hint }   (hint is masked, e.g. "sk-…a1b2")
//   POST   { apiKey } → verifies the key with OpenAI, then saves it locally
//   DELETE → removes the key saved from Settings
// Only this computer may use it, and only from the app's own page.
import { keyStatus, saveKey, removeKey } from './keystore.js';

const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const KEY_FORMAT = /^sk-[A-Za-z0-9_-]{16,300}$/;

async function verify(apiKey) {
  try {
    const r = await fetch('https://api.openai.com/v1/models', {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (r.ok) return { ok: true };
    if (r.status === 401) return { ok: false, status: 400, error: 'OpenAI says this key is invalid. Check it and try again.' };
    if (r.status === 403) return { ok: true, warning: 'Saved, but this key has limited permissions and may not include Realtime.' };
    if (r.status === 429) return { ok: true, warning: 'Saved, but OpenAI reports a rate limit or quota issue on this key.' };
    return { ok: false, status: 502, error: `OpenAI returned ${r.status} while checking the key. Try again.` };
  } catch {
    return { ok: false, status: 502, error: 'Could not reach OpenAI to check the key. Check your internet connection.' };
  }
}

export function keyHandler() {
  return async (req, res) => {
    const send = (status, body) => {
      res.statusCode = status;
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Cache-Control', 'no-store');
      res.end(JSON.stringify(body));
    };

    if (!LOOPBACK.has(req.socket.remoteAddress)) {
      return send(403, { error: 'The API key can only be managed on the computer running Abby.' });
    }
    if (req.method === 'GET') return send(200, keyStatus());

    // Block other websites from changing the key (CSRF): require our own origin.
    const origin = req.headers.origin;
    let sameOrigin = false;
    try {
      sameOrigin = new URL(origin).host === req.headers.host;
    } catch {}
    if (!sameOrigin) return send(403, { error: 'Request blocked: it did not come from the Abby app.' });

    if (req.method === 'DELETE') {
      removeKey();
      return send(200, keyStatus());
    }
    if (req.method !== 'POST') return send(405, { error: 'Method not allowed' });
    if (!String(req.headers['content-type']).includes('application/json')) {
      return send(415, { error: 'Expected JSON' });
    }

    let raw = '';
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > 2000) return send(413, { error: 'Request too large' });
    }
    let apiKey = '';
    try {
      apiKey = String(JSON.parse(raw).apiKey ?? '').trim();
    } catch {
      return send(400, { error: 'Invalid request' });
    }
    if (!KEY_FORMAT.test(apiKey)) {
      return send(400, { error: 'That doesn’t look like an OpenAI API key. It should start with “sk-”.' });
    }

    const check = await verify(apiKey);
    if (!check.ok) return send(check.status, { error: check.error });
    saveKey(apiKey);
    send(200, { ...keyStatus(), warning: check.warning });
  };
}
