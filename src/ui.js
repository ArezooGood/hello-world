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
    setState,
    setMuted,
    setLevel,
    showCaption,
    hideCaption,
    setCount,
    toast,
  };
}
