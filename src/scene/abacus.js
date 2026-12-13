// Abby: a cute 3D abacus character built from primitives, with a face that
// shows emotions, lip-syncs to audio and beads you can slide.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  heartShape,
  heartTexture,
  sparkleTexture,
  glyphTexture,
  dropTexture,
  radialTexture,
} from './textures.js';

const BEAD_COLORS = [0xef2b2d, 0xff7a12, 0xffc414, 0x47c21b, 0x1f8bff];
const ROW_Y = [2.0, 1.66, 1.32, 0.98, 0.64];
const LEG = { y0: 0.05, y1: 2.5, topX: 1.02, bottomX: 1.32 };
const BEAD_R = 0.17;
const BEAD_W = 0.315;
const PANEL_Y = 2.66;
const FACE_Z = 0.176;

// Face recipe per emotion. brow: [raise, inner-end tilt]. look: eye direction bias.
const FACES = {
  neutral: { eyes: 'round', eyeScale: 1, brow: [0, 0], mouth: { w: 0.16, h: 0.06 }, blush: 0.9 },
  happy: { eyes: 'round', eyeScale: 1, brow: [0.02, 0], mouth: { w: 0.2, h: 0.12 }, blush: 1 },
  joyful: { eyes: 'happy', eyeScale: 1, brow: [0.05, 0], mouth: { w: 0.23, h: 0.18 }, blush: 1.25 },
  love: { eyes: 'heart', eyeScale: 1, brow: [0.04, 0], mouth: { w: 0.19, h: 0.12 }, blush: 1.6 },
  excited: { eyes: 'round', eyeScale: 1.18, brow: [0.07, 0], mouth: { w: 0.23, h: 0.19 }, blush: 1.2 },
  surprised: { eyes: 'round', eyeScale: 1.28, brow: [0.1, 0], mouth: { o: true, w: 0.08, h: 0.1 }, blush: 1 },
  sad: { eyes: 'round', eyeScale: 0.9, brow: [0.01, 0.38], mouth: { w: 0.14, h: 0.06, flip: true }, blush: 0.75, look: [0, -0.4] },
  thinking: { eyes: 'round', eyeScale: 0.95, brow: [0.04, 0.12], mouth: { w: 0.09, h: 0.035, x: 0.07 }, blush: 0.95, look: [0.55, 0.65] },
  shy: { eyes: 'happy', eyeScale: 0.9, brow: [0.02, 0.22], mouth: { w: 0.11, h: 0.05 }, blush: 1.85, look: [0, -0.6] },
  grumpy: { eyes: 'round', eyeScale: 0.92, brow: [-0.03, -0.42], mouth: { w: 0.13, h: 0.045, flip: true }, blush: 1.1 },
};

// Floating effects per emotion: [particle, seconds between spawns].
const AMBIENT_FX = {
  love: ['heart', 0.4],
  shy: ['heart', 1.2],
  excited: ['sparkle', 0.3],
  joyful: ['note', 0.5],
  thinking: ['question', 1.4],
  sad: ['drop', 1.6],
};

const clamp = THREE.MathUtils.clamp;
const damp = (a, b, k, dt) => THREE.MathUtils.lerp(a, b, 1 - Math.exp(-k * dt));
const legX = (y) => LEG.bottomX - ((LEG.bottomX - LEG.topX) * (y - LEG.y0)) / (LEG.y1 - LEG.y0);

function plastic(color, opts = {}) {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.34,
    clearcoat: 0.9,
    clearcoatRoughness: 0.18,
    ...opts,
  });
}

function rbox(w, h, d, r, mat) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 5, r), mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export class Abacus {
  constructor() {
    this.root = new THREE.Group();
    this.body = new THREE.Group(); // animated part, pivots at the feet
    this.root.add(this.body);

    this.time = 0;
    this.emotion = 'happy';
    this.intensity = 0.6;
    this.emotionUntil = Infinity;
    this.talk = 0;
    this.talkS = 0;
    this.listening = false;
    this.look = new THREE.Vector2();
    this.counts = [0, 0, 0, 0, 0];
    this.beads = [];
    this.pickables = [];
    this.onCountChange = null;
    this.hop = { y: 0, v: 0 };
    this.blink = { next: 1.5, t: -1 };
    this.fxClock = 0;
    this.cur = { browY: 0, browTilt: 0, mouthW: 0.2, mouthH: 0.12, mouthX: 0, blush: 1, eyeScale: 1, lookX: 0, lookY: 0, y: 0, rx: 0, ry: 0, rz: 0 };

    this._buildFrame();
    this._buildBeads();
    this._buildFace();
    this._buildFx();
    this._setEyeMode('round');
  }

  _buildFrame() {
    const frame = plastic(0xf07a12);
    const panel = plastic(0xf9c25a, { roughness: 0.45, clearcoat: 0.5 });
    const bar = plastic(0xf6b648, { roughness: 0.42, clearcoat: 0.5 });
    const rod = plastic(0xe9be86, { roughness: 0.55, clearcoat: 0.2 });

    const len = Math.hypot(LEG.bottomX - LEG.topX, LEG.y1 - LEG.y0) + 0.12;
    const ang = Math.atan2(LEG.bottomX - LEG.topX, LEG.y1 - LEG.y0);
    for (const s of [-1, 1]) {
      const leg = rbox(0.3, len, 0.32, 0.13, frame);
      leg.position.set((s * (LEG.topX + LEG.bottomX)) / 2, (LEG.y0 + LEG.y1) / 2, 0);
      leg.rotation.z = s * ang;
      const post = rbox(0.38, 0.98, 0.4, 0.17, frame);
      post.position.set(s * 1.1, PANEL_Y + 0.02, 0);
      const foot = rbox(0.46, 0.2, 0.46, 0.09, frame);
      foot.position.set(s * 1.31, 0.1, 0);
      this.body.add(leg, post, foot);
    }

    this.panel = rbox(2.0, 0.88, 0.3, 0.14, panel);
    this.panel.position.set(0, PANEL_Y, 0.025);
    this.panel.userData.face = true;
    const bottom = rbox(2.56, 0.2, 0.3, 0.09, bar);
    bottom.position.y = 0.3;
    this.body.add(this.panel, bottom);
    this.pickables.push(this.panel);

    for (const y of ROW_Y) {
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, legX(y) * 2, 20), rod);
      r.rotation.z = Math.PI / 2;
      r.position.y = y;
      r.castShadow = true;
      this.body.add(r);
    }
  }

  _buildBeads() {
    const geo = new THREE.SphereGeometry(BEAD_R, 48, 32);
    ROW_Y.forEach((y, row) => {
      const mat = plastic(BEAD_COLORS[row], { roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08 });
      const inner = legX(y) - 0.17;
      for (let i = 0; i < 5; i++) {
        const mesh = new THREE.Mesh(geo, mat);
        mesh.scale.set(0.93, 1, 1);
        mesh.castShadow = true;
        const rec = {
          mesh,
          row,
          i,
          y,
          leftX: -inner + i * BEAD_W + BEAD_W / 2,
          rightX: inner - (4 - i) * BEAD_W - BEAD_W / 2,
          x: 0,
          v: 0,
        };
        rec.x = rec.rightX;
        mesh.position.set(rec.x, y, 0);
        mesh.userData.bead = rec;
        this.beads.push(rec);
        this.pickables.push(mesh);
        this.body.add(mesh);
      }
    });
  }

  _buildFace() {
    const face = new THREE.Group();
    face.position.set(0, PANEL_Y, FACE_Z);
    this.body.add(face);

    const dark = new THREE.MeshPhysicalMaterial({ color: 0x3a1c10, roughness: 0.18, clearcoat: 1 });
    const white = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const browMat = new THREE.MeshStandardMaterial({ color: 0x5b2c17, roughness: 0.5 });
    const heartMat = new THREE.MeshPhysicalMaterial({ color: 0xff3f72, roughness: 0.25, clearcoat: 1, emissive: 0x4a0c1c });
    const eyeGeo = new THREE.SphereGeometry(0.12, 32, 24);
    const dotGeo = new THREE.SphereGeometry(1, 16, 12);
    const happyGeo = new THREE.TorusGeometry(0.085, 0.026, 12, 32, Math.PI);
    const heartGeo = new THREE.ExtrudeGeometry(heartShape(0.27), {
      depth: 0.03,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.012,
      bevelSegments: 3,
    });
    const browGeo = new THREE.TorusGeometry(0.095, 0.022, 10, 24, Math.PI * 0.62);
    const cheekTex = radialTexture();

    this.eyes = [];
    for (const s of [-1, 1]) {
      const eye = new THREE.Group();
      eye.position.set(s * 0.4, 0.05, 0);
      const round = new THREE.Group();
      const ball = new THREE.Mesh(eyeGeo, dark);
      ball.scale.set(0.86, 1, 0.34);
      const h1 = new THREE.Mesh(dotGeo, white);
      h1.scale.setScalar(0.034);
      h1.position.set(0.03, 0.045, 0.042);
      const h2 = new THREE.Mesh(dotGeo, white);
      h2.scale.setScalar(0.017);
      h2.position.set(-0.035, -0.05, 0.04);
      round.add(ball, h1, h2);
      const happy = new THREE.Mesh(happyGeo, dark);
      happy.position.y = -0.03;
      const heart = new THREE.Mesh(heartGeo, heartMat);
      eye.add(round, happy, heart);

      const browPivot = new THREE.Group();
      browPivot.position.set(s * 0.4, 0.26, 0.005);
      const brow = new THREE.Mesh(browGeo, browMat);
      brow.rotation.z = Math.PI * 0.19;
      brow.position.y = -0.095;
      browPivot.add(brow);

      const cheek = new THREE.Mesh(
        new THREE.CircleGeometry(0.15, 40),
        new THREE.MeshBasicMaterial({ map: cheekTex, color: 0xff7f95, transparent: true, depthWrite: false, opacity: 0.85 }),
      );
      cheek.position.set(s * 0.68, -0.13, 0.002);

      face.add(eye, browPivot, cheek);
      this.eyes.push({ s, eye, round, happy, heart, browPivot, cheek });
    }

    // Mouth: a "D" shape (flat top, round bottom) with a tongue, plus an "O" for surprise.
    const mouthMat = new THREE.MeshBasicMaterial({ color: 0x7d1f2e });
    const tongueMat = new THREE.MeshBasicMaterial({ color: 0xff7e8e });
    const pts = [];
    for (let k = 0; k <= 40; k++) {
      const t = (-Math.PI * k) / 40;
      pts.push(new THREE.Vector2(Math.cos(t), Math.sin(t)));
    }
    this.mouth = new THREE.Group();
    this.mouth.position.set(0, -0.12, 0.003);
    this.mouthD = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts), 40), mouthMat);
    const tongue = new THREE.Mesh(new THREE.CircleGeometry(1, 32), tongueMat);
    tongue.position.set(0, -0.62, 0.001);
    tongue.scale.set(0.5, 0.32, 1);
    this.mouthD.add(tongue);
    this.mouthO = new THREE.Mesh(new THREE.CircleGeometry(1, 40), mouthMat);
    this.mouthO.position.y = -0.1;
    this.mouth.add(this.mouthD, this.mouthO);
    face.add(this.mouth);
  }

  _buildFx() {
    this.tex = {
      heart: heartTexture(),
      sparkle: sparkleTexture(),
      question: glyphTexture('?', '#7a5cff'),
      bang: glyphTexture('!', '#ff5a3c'),
      note: glyphTexture('♪', '#ff8a3d'),
      drop: dropTexture(),
    };
    this.fx = new THREE.Group();
    this.root.add(this.fx);
    this.particles = [];
  }

  _setEyeMode(mode) {
    for (const e of this.eyes) {
      e.round.visible = mode === 'round';
      e.happy.visible = mode === 'happy';
      e.heart.visible = mode === 'heart';
    }
  }

  /** Emit floating effect sprites around Abby's head. */
  spawn(kind, n = 1) {
    for (let k = 0; k < n; k++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex[kind], transparent: true, depthWrite: false }));
      const side = Math.random() < 0.5 ? -1 : 1;
      const vel = new THREE.Vector3(side * (0.15 + Math.random() * 0.3), 0.55 + Math.random() * 0.5, 0);
      if (kind === 'drop') {
        sp.position.set(side * 0.5, PANEL_Y + 0.02, FACE_Z + 0.08);
        vel.set(side * 0.08, -0.35, 0.1);
      } else {
        sp.position.set(side * (0.85 + Math.random() * 0.6), PANEL_Y + 0.15 + Math.random() * 0.5, 0.3 + Math.random() * 0.3);
      }
      sp.position.y += this.body.position.y;
      this.particles.push({ sp, vel, life: 0, max: 1.6 + Math.random() * 0.8, size: 0.2 + Math.random() * 0.14, spin: (Math.random() - 0.5) * 2 });
      this.fx.add(sp);
    }
  }

  setEmotion(name, intensity = 0.7) {
    const face = FACES[name];
    if (!face) return;
    this.emotion = name;
    this.intensity = clamp(Number(intensity) || 0.7, 0.2, 1);
    this.emotionUntil = name === 'happy' || name === 'neutral' ? Infinity : this.time + 6 + this.intensity * 5;
    this._setEyeMode(face.eyes);
    const k = this.intensity;
    const burst = { love: ['heart', 4], shy: ['heart', 2], excited: ['sparkle', 5], joyful: ['note', 3], surprised: ['bang', 1], thinking: ['question', 1], sad: ['drop', 1] }[name];
    if (burst) this.spawn(burst[0], burst[1]);
    if (name === 'surprised') this.hop.v = 2.6;
    else if (name === 'excited' || name === 'joyful' || name === 'love') this.hop.v = 1.6 + k;
    this.fxClock = 0.6;
  }

  setTalkLevel(v) {
    this.talk = clamp(v, 0, 1);
  }

  /** Tap a bead: slide it (and the beads it pushes) to the other side. */
  clickBead(rec) {
    const c = this.counts[rec.row];
    this.counts[rec.row] = rec.i < c ? rec.i : rec.i + 1;
    this.onCountChange?.(this.total(), 'user');
  }

  showNumber(n) {
    const v = clamp(Math.round(Number(n) || 0), 0, 25);
    for (let r = 0; r < 5; r++) this.counts[r] = clamp(v - r * 5, 0, 5);
    this.onCountChange?.(v, 'abby');
  }

  total() {
    return this.counts.reduce((a, b) => a + b, 0);
  }

  update(dt, t) {
    this.time = t;
    if (t > this.emotionUntil) this.setEmotion('happy', 0.6);
    const F = FACES[this.emotion];
    const k = this.intensity;
    const c = this.cur;

    this.talkS = damp(this.talkS, this.talk, this.talk > this.talkS ? 30 : 12, dt);
    const talk = this.talkS;

    // Mouth
    const m = F.mouth;
    c.mouthW = damp(c.mouthW, m.w * (1 - talk * 0.12), 14, dt);
    c.mouthH = damp(c.mouthH, Math.min(0.28, m.h + talk * 0.2), 22, dt);
    c.mouthX = damp(c.mouthX, m.x ?? 0, 8, dt);
    this.mouthD.visible = !m.o;
    this.mouthO.visible = !!m.o;
    if (m.o) this.mouthO.scale.set(c.mouthW, c.mouthH * 1.1, 1);
    else this.mouthD.scale.set(c.mouthW, c.mouthH, 1);
    this.mouth.rotation.z = m.flip ? Math.PI : 0;
    this.mouth.position.set(c.mouthX, m.flip ? -0.2 : -0.12, 0.003);

    // Eyes, brows, cheeks
    const bl = this.blink;
    if (t > bl.next) {
      bl.t = 0;
      bl.next = t + 2 + Math.random() * 3.5;
    }
    let blinkY = 1;
    if (bl.t >= 0) {
      bl.t += dt;
      const p = bl.t / 0.16;
      if (p >= 1) bl.t = -1;
      else blinkY = Math.max(0.08, Math.abs(1 - 2 * p));
    }
    const lk = F.look ?? [0, 0];
    c.lookX = damp(c.lookX, clamp(this.look.x * 0.8 + lk[0], -1, 1), 8, dt);
    c.lookY = damp(c.lookY, clamp(this.look.y * 0.8 + lk[1], -1, 1), 8, dt);
    c.eyeScale = damp(c.eyeScale, F.eyeScale * (this.listening ? 1.05 : 1), 10, dt);
    c.blush = damp(c.blush, F.blush, 5, dt);
    c.browY = damp(c.browY, F.brow[0] + (this.listening ? 0.025 : 0) + talk * 0.015, 10, dt);
    c.browTilt = damp(c.browTilt, F.brow[1], 10, dt);
    for (const e of this.eyes) {
      e.eye.scale.set(c.eyeScale, c.eyeScale * (F.eyes === 'round' ? blinkY : 1), 1);
      e.round.position.set(c.lookX * 0.03, c.lookY * 0.025, 0);
      if (e.heart.visible) e.heart.scale.setScalar(1 + Math.sin(t * 8) * 0.08);
      e.browPivot.position.y = 0.26 + c.browY;
      e.browPivot.rotation.z = -c.browTilt * e.s;
      e.cheek.scale.setScalar(c.blush);
      e.cheek.material.opacity = Math.min(1, 0.5 + 0.3 * c.blush);
    }

    // Body motion
    let y = 0;
    let rx = -this.look.y * 0.05;
    let ry = this.look.x * 0.22;
    let rz = 0;
    let squash = 0;
    switch (this.emotion) {
      case 'excited':
      case 'joyful': {
        const f = this.emotion === 'excited' ? 7 : 5.5;
        const b = Math.abs(Math.sin(t * f));
        y += b * 0.12 * k;
        squash = b < 0.25 ? (0.25 - b) * 0.12 * k : 0;
        rz += Math.sin(t * f * 0.5) * 0.035;
        break;
      }
      case 'love':
        rz += Math.sin(t * 2.4) * 0.06;
        y += (Math.sin(t * 4.8) * 0.5 + 0.5) * 0.03;
        break;
      case 'shy':
        ry -= 0.28;
        rx += 0.06;
        rz += 0.04 + Math.sin(t * 1.6) * 0.025;
        break;
      case 'sad':
        rx += 0.1;
        y -= 0.02;
        break;
      case 'thinking':
        rz += 0.07 + Math.sin(t * 1.2) * 0.01;
        ry += 0.1;
        break;
      case 'grumpy':
        rz += Math.sin(t * 26) * 0.012 * k;
        ry -= 0.12;
        break;
      case 'surprised':
        rx -= 0.06;
        break;
    }
    if (this.listening) rx -= 0.04;
    y += talk * 0.035;

    const h = this.hop;
    h.v -= 14 * dt;
    h.y += h.v * dt;
    if (h.y < 0) {
      h.y = 0;
      h.v = 0;
    }

    c.y = damp(c.y, y, 14, dt);
    c.rx = damp(c.rx, rx, 6, dt);
    c.ry = damp(c.ry, ry, 6, dt);
    c.rz = damp(c.rz, rz, 8, dt);
    this.body.position.y = c.y + h.y;
    this.body.rotation.set(c.rx, c.ry, c.rz);
    const breathe = Math.sin(t * 2.1) * 0.01 + talk * 0.015 - squash;
    this.body.scale.set(1 - breathe * 0.5, 1 + breathe, 1 - breathe * 0.5);

    // Beads: spring toward their slot, jiggle while talking or excited
    const party = this.emotion === 'excited' || this.emotion === 'joyful';
    for (const b of this.beads) {
      const tx = b.i < this.counts[b.row] ? b.leftX : b.rightX;
      b.v += (170 * (tx - b.x) - 17 * b.v) * dt;
      b.x += b.v * dt;
      let wob = Math.sin(t * 13 + b.i * 0.9 + b.row * 1.7) * talk * 0.03;
      if (party) wob += Math.sin(t * 9 - b.i * 0.8 - b.row * 0.6) * 0.035 * k;
      b.mesh.position.set(b.x, b.y + wob, 0);
    }

    // Floating effects
    this.fxClock -= dt;
    const amb = AMBIENT_FX[this.emotion];
    if (amb && this.fxClock <= 0) {
      this.spawn(amb[0]);
      this.fxClock = amb[1] * (1.4 - k * 0.6);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      const u = p.life / p.max;
      if (u >= 1) {
        this.fx.remove(p.sp);
        p.sp.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.sp.position.addScaledVector(p.vel, dt);
      p.vel.x *= 0.985;
      p.sp.scale.setScalar(p.size * Math.min(1, p.life * 6));
      p.sp.material.opacity = 1 - u * u;
      p.sp.material.rotation += p.spin * dt;
    }
  }
}
