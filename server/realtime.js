// Creates an OpenAI Realtime (speech-to-speech) WebRTC call.
// The browser sends its SDP offer here; we forward it with the secret API key,
// so the key never reaches the browser.
import { INSTRUCTIONS, TOOLS } from './persona.js';

export const VOICES = ['shimmer', 'coral', 'marin', 'sage', 'ballad', 'alloy', 'verse', 'ash', 'echo', 'cedar'];
export const MODELS = ['gpt-realtime-2.1', 'gpt-realtime-2.1-mini', 'gpt-realtime-2', 'gpt-realtime'];

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function buildSession({ model, voice, speed }, defaultModel = MODELS[0]) {
  return {
    type: 'realtime',
    model: MODELS.includes(model) ? model : defaultModel,
    instructions: INSTRUCTIONS,
    output_modalities: ['audio'],
    audio: {
      input: {
        noise_reduction: { type: 'near_field' },
        transcription: { model: 'gpt-4o-mini-transcribe' },
        turn_detection: {
          type: 'semantic_vad',
          eagerness: 'high',
          create_response: true,
          interrupt_response: true,
        },
      },
      output: {
        voice: VOICES.includes(voice) ? voice : VOICES[0],
        speed: clamp(Number(speed) || 1.1, 0.8, 1.4),
      },
    },
    tools: TOOLS,
    tool_choice: 'auto',
  };
}

async function createCall({ apiKey, sdp, session }) {
  const form = new FormData();
  form.set('sdp', sdp);
  form.set('session', JSON.stringify(session));
  const res = await fetch('https://api.openai.com/v1/realtime/calls', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, Accept: 'application/sdp' },
    body: form,
  });
  const text = await res.text();
  if (!res.ok) {
    let message = text;
    try {
      message = JSON.parse(text).error?.message || text;
    } catch {}
    const err = new Error(message);
    err.status = res.status;
    throw err;
  }
  return text;
}

function friendly(err) {
  if (err.status === 401) return 'OpenAI rejected the API key. Check OPENAI_API_KEY in your .env file.';
  if (err.status === 429) return 'OpenAI rate limit or quota reached. Check your OpenAI billing and try again.';
  return err.message || 'Could not reach OpenAI.';
}

/**
 * Node/Connect style handler for POST /api/session?voice=&model=&speed=
 * @param {() => {apiKey?: string, model?: string}} getEnv
 */
export function sessionHandler(getEnv) {
  return async (req, res) => {
    const send = (status, body, type = 'application/json') => {
      res.statusCode = status;
      res.setHeader('Content-Type', type);
      res.setHeader('Cache-Control', 'no-store');
      res.end(type === 'application/json' ? JSON.stringify(body) : body);
    };
    if (req.method !== 'POST') return send(405, { error: 'Use POST' });

    const { apiKey, model: defaultModel } = getEnv();
    if (!apiKey) {
      return send(500, { error: 'OPENAI_API_KEY is not set. Add it to your .env file and restart the server.' });
    }

    let sdp = '';
    for await (const chunk of req) {
      sdp += chunk;
      if (sdp.length > 200_000) return send(413, { error: 'SDP offer too large' });
    }
    if (!sdp.startsWith('v=')) return send(400, { error: 'Expected an SDP offer' });

    const q = new URL(req.url, 'http://localhost').searchParams;
    const session = buildSession(
      { model: q.get('model'), voice: q.get('voice'), speed: q.get('speed') },
      MODELS.includes(defaultModel) ? defaultModel : MODELS[0],
    );
    try {
      send(200, await createCall({ apiKey, sdp, session }), 'application/sdp');
    } catch (err) {
      console.error('[realtime]', err.status ?? '', err.message);
      send(err.status && err.status < 600 ? err.status : 502, { error: friendly(err) });
    }
  };
}
