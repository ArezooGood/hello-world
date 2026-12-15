// Where the OpenAI API key lives. It stays on this computer and is never sent to the browser.
// Priority: key saved from Settings (.abby-secrets.json) → OPENAI_API_KEY in .env / environment.
import { readFileSync, writeFileSync, rmSync, chmodSync } from 'node:fs';
import path from 'node:path';

const SECRETS_FILE = path.join(process.cwd(), '.abby-secrets.json');
const ENV_FILE = path.join(process.cwd(), '.env');

const usable = (k) => typeof k === 'string' && k.length >= 20 && !/your-key-here/.test(k);

function envFileKey() {
  try {
    return readFileSync(ENV_FILE, 'utf8').match(/^\s*OPENAI_API_KEY\s*=\s*["']?([^"'\s#]+)/m)?.[1];
  } catch {
    return undefined;
  }
}

/** Read fresh on every call, so a new key works without restarting the server. */
export function readKey() {
  try {
    const k = JSON.parse(readFileSync(SECRETS_FILE, 'utf8')).openaiApiKey;
    if (usable(k)) return { key: k, source: 'settings' };
  } catch {}
  const env = process.env.OPENAI_API_KEY || envFileKey();
  if (usable(env)) return { key: env, source: 'env' };
  return { key: null, source: null };
}

export function saveKey(key) {
  writeFileSync(SECRETS_FILE, `${JSON.stringify({ openaiApiKey: key }, null, 2)}\n`, { mode: 0o600 });
  chmodSync(SECRETS_FILE, 0o600); // owner read/write only
}

export function removeKey() {
  rmSync(SECRETS_FILE, { force: true });
}

/** Safe summary for the UI: never the key itself. */
export function keyStatus() {
  const { key, source } = readKey();
  return { configured: Boolean(key), source, hint: key ? `${key.slice(0, 3)}…${key.slice(-4)}` : null };
}
