// Small procedural canvas textures, so the app needs no image assets.
import * as THREE from 'three';

function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function toTexture(c, { repeat } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}

function heartPath(ctx) {
  ctx.beginPath();
  ctx.moveTo(64, 110);
  ctx.bezierCurveTo(10, 72, 8, 30, 38, 22);
  ctx.bezierCurveTo(54, 18, 62, 30, 64, 40);
  ctx.bezierCurveTo(66, 30, 74, 18, 90, 22);
  ctx.bezierCurveTo(120, 30, 118, 72, 64, 110);
  ctx.closePath();
}

/** A heart outline as a THREE.Shape, centred on the origin, `size` wide. */
export function heartShape(size) {
  const k = size / 128;
  const P = (x, y) => [(x - 64) * k, -(y - 62) * k];
  const s = new THREE.Shape();
  s.moveTo(...P(64, 110));
  s.bezierCurveTo(...P(10, 72), ...P(8, 30), ...P(38, 22));
  s.bezierCurveTo(...P(54, 18), ...P(62, 30), ...P(64, 40));
  s.bezierCurveTo(...P(66, 30), ...P(74, 18), ...P(90, 22));
  s.bezierCurveTo(...P(120, 30), ...P(118, 72), ...P(64, 110));
  return s;
}

export function heartTexture(color = '#ff4f7e') {
  const [c, x] = canvas(128);
  x.fillStyle = color;
  heartPath(x);
  x.fill();
  x.fillStyle = 'rgba(255,255,255,0.6)';
  x.beginPath();
  x.ellipse(40, 40, 11, 6, -0.6, 0, Math.PI * 2);
  x.fill();
  return toTexture(c);
}

export function sparkleTexture(color = '#ffd23f') {
  const [c, x] = canvas(128);
  x.fillStyle = color;
  x.beginPath();
  x.moveTo(64, 6);
  x.quadraticCurveTo(72, 56, 122, 64);
  x.quadraticCurveTo(72, 72, 64, 122);
  x.quadraticCurveTo(56, 72, 6, 64);
  x.quadraticCurveTo(56, 56, 64, 6);
  x.fill();
  x.fillStyle = 'rgba(255,255,255,0.85)';
  x.beginPath();
  x.arc(64, 64, 9, 0, Math.PI * 2);
  x.fill();
  return toTexture(c);
}

export function glyphTexture(ch, color) {
  const [c, x] = canvas(128);
  x.font = 'bold 100px ui-rounded, "SF Pro Rounded", system-ui, sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.lineJoin = 'round';
  x.lineWidth = 12;
  x.strokeStyle = 'rgba(255,255,255,0.95)';
  x.strokeText(ch, 64, 70);
  x.fillStyle = color;
  x.fillText(ch, 64, 70);
  return toTexture(c);
}

export function dropTexture() {
  const [c, x] = canvas(128);
  x.fillStyle = '#62b8ff';
  x.beginPath();
  x.moveTo(64, 12);
  x.bezierCurveTo(72, 34, 102, 60, 102, 84);
  x.bezierCurveTo(102, 106, 86, 120, 64, 120);
  x.bezierCurveTo(42, 120, 26, 106, 26, 84);
  x.bezierCurveTo(26, 60, 56, 34, 64, 12);
  x.fill();
  x.fillStyle = 'rgba(255,255,255,0.7)';
  x.beginPath();
  x.ellipse(50, 86, 7, 12, 0.3, 0, Math.PI * 2);
  x.fill();
  return toTexture(c);
}

/** White radial falloff; tint it with the material colour (used for cheeks). */
export function radialTexture() {
  const [c, x] = canvas(128);
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.75)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return toTexture(c);
}

function rand(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

export function woodTexture({ base = [214, 166, 118], planks = 7, seed = 7, repeat = [1, 1] } = {}) {
  const [c, x] = canvas(1024);
  const r = rand(seed);
  const ph = 1024 / planks;
  for (let p = 0; p < planks; p++) {
    const v = (r() - 0.5) * 18;
    x.fillStyle = `rgb(${base[0] + v},${base[1] + v * 0.8},${base[2] + v * 0.6})`;
    x.fillRect(0, p * ph, 1024, ph);
    for (let g = 0; g < 26; g++) {
      const y = p * ph + r() * ph;
      x.strokeStyle = `rgba(120,72,30,${0.04 + r() * 0.07})`;
      x.lineWidth = 1 + r() * 2;
      x.beginPath();
      x.moveTo(0, y);
      x.bezierCurveTo(300, y + (r() - 0.5) * 14, 700, y + (r() - 0.5) * 14, 1024, y);
      x.stroke();
    }
    x.fillStyle = 'rgba(110,64,28,0.28)';
    x.fillRect(0, p * ph, 1024, 2);
  }
  return toTexture(c, { repeat });
}

export function skyTexture() {
  const [c, x] = canvas(512, 560);
  const g = x.createLinearGradient(0, 0, 0, 560);
  g.addColorStop(0, '#86c6ff');
  g.addColorStop(0.7, '#cfeaff');
  g.addColorStop(1, '#eaf6ff');
  x.fillStyle = g;
  x.fillRect(0, 0, 512, 560);
  const sun = x.createRadialGradient(390, 120, 0, 390, 120, 160);
  sun.addColorStop(0, 'rgba(255,250,225,0.95)');
  sun.addColorStop(1, 'rgba(255,250,225,0)');
  x.fillStyle = sun;
  x.fillRect(0, 0, 512, 560);
  x.fillStyle = 'rgba(255,255,255,0.9)';
  for (const [cx, cy, s] of [[120, 150, 1], [330, 250, 0.8], [200, 300, 0.6]]) {
    for (const [dx, dy, rr] of [[0, 0, 34], [36, 6, 28], [-34, 8, 26], [14, -18, 26]]) {
      x.beginPath();
      x.arc(cx + dx * s, cy + dy * s, rr * s, 0, Math.PI * 2);
      x.fill();
    }
  }
  // distant city and trees
  const r = rand(3);
  x.fillStyle = '#b4cbe2';
  for (let bx = 0; bx < 512; bx += 34 + r() * 30) {
    const h = 90 + r() * 140;
    x.fillRect(bx, 560 - h, 30 + r() * 26, h);
  }
  x.fillStyle = '#93cf9a';
  for (let tx = -20; tx < 540; tx += 46) {
    x.beginPath();
    x.arc(tx + r() * 10, 560 - 20 - r() * 20, 40 + r() * 16, 0, Math.PI * 2);
    x.fill();
  }
  return toTexture(c);
}

export function artTexture() {
  const [c, x] = canvas(512, 384);
  x.fillStyle = '#fff6ea';
  x.fillRect(0, 0, 512, 384);
  const blobs = [
    ['#ffb7a1', 170, 210, 110],
    ['#a9dbef', 330, 170, 90],
    ['#ffd56f', 290, 280, 56],
    ['#c8b6ff', 120, 110, 40],
  ];
  for (const [col, bx, by, br] of blobs) {
    x.fillStyle = col;
    x.beginPath();
    x.arc(bx, by, br, 0, Math.PI * 2);
    x.fill();
  }
  x.strokeStyle = '#5a4a40';
  x.lineWidth = 5;
  x.lineCap = 'round';
  x.beginPath();
  x.moveTo(60, 320);
  x.bezierCurveTo(180, 250, 300, 360, 450, 270);
  x.stroke();
  return toTexture(c);
}

export function clockTexture() {
  const [c, x] = canvas(256);
  x.fillStyle = '#fffdf8';
  x.beginPath();
  x.arc(128, 128, 126, 0, Math.PI * 2);
  x.fill();
  x.strokeStyle = '#6b5a4e';
  x.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const big = i % 3 === 0;
    x.lineWidth = big ? 9 : 5;
    const r0 = big ? 88 : 98;
    x.beginPath();
    x.moveTo(128 + Math.sin(a) * r0, 128 - Math.cos(a) * r0);
    x.lineTo(128 + Math.sin(a) * 110, 128 - Math.cos(a) * 110);
    x.stroke();
  }
  return toTexture(c);
}
