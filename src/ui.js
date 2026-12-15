// Minimal glass UI: talk disc, mute disc, settings panel, captions, toast.
const STORAGE_KEY = 'abby-settings';
const DEFAULTS = { voice: 'shimmer', speed: 1.1, model: 'gpt-realtime-2.1', captions: true };

const HINTS = {
  idle: 'Tap to talk to Abby',
  connecting: 'Waking Abby up…',
  live: 'Listening · tap × to end',
};

export function createUI({ onTalk, onMute }) {
  const $ = (id) => document.getElementById(id);
  const talk = $('talkBtn');
  const mute = $('muteBtn');
  const hint = $('hint');
  const caption = $('caption');
  const count = $('count');
  const panel = $('settings');
  const gear = $('settingsBtn');
  const toastEl = $('toast');
  const f = { voice: $('voice'), speed: $('speed'), model: $('model'), captions: $('captions') };

  let settings = { ...DEFAULTS };
  try {
    settings = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') };
  } catch {}

  const render = () => {
    f.voice.value = settings.voice;
    f.speed.value = settings.speed;
    f.model.value = settings.model;
    f.captions.checked = settings.captions;
    $('speedVal').textContent = `${Number(settings.speed).toFixed(2)}×`;
  };
  const save = () => {
    settings = {
      voice: f.voice.value,
      speed: Number(f.speed.value),
      model: f.model.value,
      captions: f.captions.checked,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    render();
    if (!settings.captions) hideCaption();
  };
  render();
  for (const el of Object.values(f)) el.addEventListener('input', save);

  const togglePanel = (open = panel.classList.contains('hidden')) => {
    panel.classList.toggle('hidden', !open);
    gear.setAttribute('aria-expanded', String(open));
  };
  gear.addEventListener('click', (e) => {
    e.stopPropagation();
    togglePanel();
  });
  document.addEventListener('pointerdown', (e) => {
    if (!panel.contains(e.target) && !gear.contains(e.target)) togglePanel(false);
  });
  document.addEventListener('keydown', (e) => e.key === 'Escape' && togglePanel(false));

  // ---------- OpenAI API key ----------
  // The key is sent once to our own local server, which checks it with OpenAI and stores it
  // on disk. The browser never keeps it: no localStorage, and the field is cleared after saving.
  const key = {
    form: $('keyForm'),
    input: $('keyInput'),
    save: $('keySave'),
    status: $('keyStatus'),
    msg: $('keyMsg'),
    remove: $('keyRemove'),
  };
  let keyState = { configured: false, source: null, hint: null };

  function renderKey(s, msg, isError = false) {
    keyState = s;
    key.status.textContent = s.unavailable ? 'Unavailable' : s.configured ? `Connected · ${s.hint}` : 'Not set';
    key.status.className = `key-status ${s.configured ? 'ok' : 'missing'}`;
    key.remove.hidden = s.source !== 'settings';
    key.input.placeholder = s.configured ? 'Replace key (sk-…)' : 'Paste key (sk-…)';
    key.msg.textContent =
      msg ?? (s.source === 'env' ? 'Using the key from your .env file.' : 'Kept on this computer only.');
    key.msg.classList.toggle('error', isError);
    gear.classList.toggle('needs-key', !s.configured && !s.unavailable);
  }

  async function keyRequest(method, body) {
    const res = await fetch('/api/key', {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
  }

  async function refreshKey() {
    try {
      renderKey(await keyRequest('GET'));
    } catch (err) {
      renderKey({ configured: false, unavailable: true }, err.message, true);
    }
    return keyState;
  }

  key.form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const apiKey = key.input.value.trim();
    if (!apiKey) return key.input.focus();
    key.save.disabled = true;
    key.save.textContent = '…';
    renderKey(keyState, 'Checking with OpenAI…');
    try {
      const s = await keyRequest('POST', { apiKey });
      key.input.value = '';
      renderKey(s, s.warning || 'Saved. You’re ready to talk!');
    } catch (err) {
      renderKey(keyState, err.message, true);
    } finally {
      key.save.disabled = false;
      key.save.textContent = 'Save';
    }
  });

  key.remove.addEventListener('click', async () => {
    try {
      renderKey(await keyRequest('DELETE'), 'Key removed.');
    } catch (err) {
      renderKey(keyState, err.message, true);
    }
  });

  function openSettings(focusKey = false) {
    togglePanel(true);
    if (focusKey) setTimeout(() => key.input.focus(), 120);
  }

  refreshKey();

  talk.addEventListener('click', () => onTalk(talk.dataset.state));
  mute.addEventListener('click', () => {
    const muted = mute.getAttribute('aria-pressed') !== 'true';
    setMuted(muted);
    onMute(muted);
  });

  function setState(state) {
    talk.dataset.state = state;
    talk.setAttribute('aria-label', state === 'live' ? 'End conversation' : 'Start talking to Abby');
    mute.classList.toggle('hidden', state !== 'live');
    document.body.classList.toggle('live', state === 'live');
    hint.textContent = HINTS[state];
    if (state !== 'live') {
      setMuted(false);
      setLevel(0);
    }
  }

  function setMuted(muted) {
    mute.setAttribute('aria-pressed', String(muted));
    mute.setAttribute('aria-label', muted ? 'Unmute microphone' : 'Mute microphone');
    if (talk.dataset.state === 'live') hint.textContent = muted ? 'Mic muted' : HINTS.live;
  }

  let lastLevel = -1;
  function setLevel(v) {
    const q = Math.round(v * 40) / 40;
    if (q !== lastLevel) document.documentElement.style.setProperty('--level', q);
    lastLevel = q;
  }

  let captionTimer;
  function showCaption(text) {
    if (!settings.captions || !text.trim()) return;
    clearTimeout(captionTimer);
    caption.textContent = text;
    caption.classList.remove('hidden');
  }
  function hideCaption(delay = 0) {
    clearTimeout(captionTimer);
    captionTimer = setTimeout(() => caption.classList.add('hidden'), delay);
  }

  let countTimer;
  function setCount(n) {
    clearTimeout(countTimer);
    count.textContent = n;
    count.classList.toggle('hidden', n === 0);
  }

  let toastTimer;
  function toast(msg, ms = 5000) {
    clearTimeout(toastTimer);
    toastEl.textContent = msg;
    toastEl.classList.remove('hidden');
    toastTimer = setTimeout(() => toastEl.classList.add('hidden'), ms);
  }

  return {
    get settings() {
      return settings;
    },
    refreshKey,
    openSettings,
    setState,
    setMuted,
    setLevel,
    showCaption,
    hideCaption,
    setCount,
    toast,
  };
}
