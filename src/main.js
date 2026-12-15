import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Abacus } from './scene/abacus.js';
import { buildOffice } from './scene/office.js';
import { RealtimeClient } from './realtime.js';
import { LevelMeter, audioContext, pop } from './audio.js';
import { createUI } from './ui.js';

// ---------- Scene ----------
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xefe6da);
scene.fog = new THREE.Fog(0xefe6da, 14, 42);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.4;

const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
const lookTarget = new THREE.Vector3(0, 1.45, 0);

scene.add(new THREE.HemisphereLight(0xfff4e4, 0xb48c6a, 0.55));
const key = new THREE.DirectionalLight(0xfff0dc, 2.1);
key.position.set(-4, 8, 6);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.left = -8;
key.shadow.camera.right = 8;
key.shadow.camera.top = 8;
key.shadow.camera.bottom = -4;
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.02;
key.shadow.radius = 4;
scene.add(key);
const fill = new THREE.DirectionalLight(0xd6e6ff, 0.7);
fill.position.set(5, 3, 5);
scene.add(fill);

const office = buildOffice();
scene.add(office.group);
const abby = new Abacus();
scene.add(abby.root);

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // Pull the camera back on narrow screens so Abby always fits.
  const back = camera.aspect < 1 ? (1 - camera.aspect) * 7.5 : 0;
  camera.position.set(0, 2.1 + back * 0.12, 8.1 + back);
  camera.lookAt(lookTarget);
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// ---------- Pointer: eyes follow, tap beads, tap face ----------
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
function pick(e) {
  ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  return raycaster.intersectObjects(abby.pickables, false)[0]?.object;
}
canvas.addEventListener('pointermove', (e) => {
  abby.look.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  canvas.style.cursor = pick(e) ? 'pointer' : 'default';
});
canvas.addEventListener('pointerleave', () => abby.look.set(0, 0));
canvas.addEventListener('pointerdown', (e) => {
  const hit = pick(e);
  if (!hit) return;
  if (hit.userData.bead) {
    abby.clickBead(hit.userData.bead);
    pop(0.9 + hit.userData.bead.row * 0.08);
  } else if (hit.userData.face) {
    pop(1.3);
    abby.setEmotion(Math.random() < 0.5 ? 'joyful' : 'shy', 0.8);
    client?.prompt('The user just gently tapped your face. React in a few cute words, like it tickles.');
  }
});

// ---------- Voice ----------
let client = null;
let micMeter = null;
let voiceMeter = null;
let muted = false;
let reply = '';

// Instant local reaction to compliments, before the model even answers.
const COMPLIMENT = /\b(cute|adorable|sweet|lovely|beautiful|pretty|smart|clever|genius|amazing|awesome|wonderful|great job|good job|well done|love you|like you|best)\b/i;
const LAUGH = /\b(haha+|hehe+|lol|funny)\b/i;

const ui = createUI({
  onTalk: (state) => (state === 'live' ? stop() : start()),
  onMute: (m) => {
    muted = m;
    client?.setMuted(m);
  },
});

abby.onCountChange = (n, by) => {
  ui.setCount(n);
  if (by === 'user') client?.note(`The user slid your beads. Your beads now show ${n}.`);
};

async function start() {
  audioContext(); // create while we still have the user's tap
  ui.setState('connecting');
  const key = await ui.refreshKey();
  if (!key.configured && !key.unavailable) {
    ui.setState('idle');
    ui.openSettings(true);
    ui.toast('Add your OpenAI API key to start talking.');
    return;
  }
  const c = (client = new RealtimeClient());
  c.on('mic-stream', (s) => (micMeter = new LevelMeter(s)))
    .on('remote-stream', (s) => (voiceMeter = new LevelMeter(s)))
    .on('open', () => {
      ui.setState('live');
      c.prompt(
        'Your new friend just arrived. Show the excited emotion, then greet them with a short, cute hello and introduce yourself as Abby the abacus.',
      );
    })
    .on('user-speaking', (on) => (abby.listening = on))
    .on('user-transcript', (text) => {
      if (COMPLIMENT.test(text)) abby.setEmotion('love', 0.9);
      else if (LAUGH.test(text)) abby.setEmotion('joyful', 0.8);
    })
    .on('response-start', () => (reply = ''))
    .on('assistant-delta', (d) => {
      reply += d;
      ui.showCaption(reply);
    })
    .on('response-done', () => ui.hideCaption(4000))
    .on('tool', ({ name, args }) => {
      if (name === 'set_emotion') abby.setEmotion(args.emotion, args.intensity);
      if (name === 'show_number') abby.showNumber(args.value);
    })
    .on('error', (msg) => console.warn('[abby]', msg))
    .on('closed', () => {
      if (client === c) {
        ui.toast('Connection lost. Tap to talk again.');
        stop();
      }
    });

  try {
    await c.connect(ui.settings);
  } catch (err) {
    console.error(err);
    const msg =
      err.name === 'NotAllowedError'
        ? 'Abby needs microphone access to hear you.'
        : err.message || 'Could not connect.';
    ui.toast(msg, 7000);
    abby.setEmotion('sad', 0.6);
    stop();
    if (/settings/i.test(msg)) {
      ui.refreshKey();
      ui.openSettings(true);
    }
  }
}

function stop() {
  client?.disconnect();
  client = null;
  micMeter?.dispose();
  voiceMeter?.dispose();
  micMeter = voiceMeter = null;
  abby.listening = false;
  abby.setTalkLevel(0);
  ui.setState('idle');
  ui.hideCaption(1500);
}

// ---------- Loop ----------
const clock = new THREE.Clock();
let t = 0;
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 1 / 30);
  t += dt;
  const voice = voiceMeter ? voiceMeter.level() : 0;
  const mic = micMeter && !muted ? micMeter.level() : 0;
  abby.setTalkLevel(voice);
  ui.setLevel(Math.max(mic, voice * 0.7));
  abby.update(dt, t);
  office.update();
  renderer.render(scene, camera);
});

// Handy for trying emotions from the browser console in development.
if (import.meta.env.DEV) window.abby = abby;
