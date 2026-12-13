// A soft, stylised office: desk, window, shelf, plant, lamp, clock.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { woodTexture, skyTexture, artTexture, clockTexture } from './textures.js';

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });

function box(w, h, d, r, mat, { cast = true } = {}) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat);
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
}

function cyl(rt, rb, h, mat, seg = 32) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function makeWindow() {
  const g = new THREE.Group();
  const W = 4.2;
  const H = 4.6;
  const fw = 0.22;
  const frame = std(0xffffff, { roughness: 0.5 });
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: skyTexture(), toneMapped: false }));
  g.add(glass);
  const parts = [
    [W + fw * 2, fw, 0.25, 0, H / 2 + fw / 2],
    [W + fw * 2, fw, 0.25, 0, -H / 2 - fw / 2],
    [fw, H, 0.25, -W / 2 - fw / 2, 0],
    [fw, H, 0.25, W / 2 + fw / 2, 0],
    [0.1, H, 0.12, 0, 0],
    [W, 0.1, 0.12, 0, 0.4],
  ];
  for (const [w, h, d, x, y] of parts) {
    const p = box(w, h, d, 0.03, frame, { cast: false });
    p.position.set(x, y, 0.06);
    g.add(p);
  }
  const sill = box(W + 1, 0.18, 0.6, 0.06, frame);
  sill.position.set(0, -H / 2 - fw - 0.05, 0.28);
  g.add(sill);
  return g;
}

function makeShelf() {
  const g = new THREE.Group();
  const board = box(4.2, 0.16, 0.8, 0.04, std(0xffffff, { map: woodTexture({ base: [226, 186, 140], planks: 2, seed: 4 }) }));
  g.add(board);
  const colors = [0x6b8cff, 0xffb648, 0xff6f6f, 0x8fd6c4, 0xc8b6ff, 0xffd36e, 0x7ec8ff];
  let x = -1.9;
  colors.forEach((col, i) => {
    const w = 0.22 + ((i * 37) % 13) / 100;
    const h = 0.85 + ((i * 53) % 40) / 100;
    const b = box(w, h, 0.62, 0.03, std(col, { roughness: 0.7 }));
    b.position.set(x + w / 2, 0.08 + h / 2, 0);
    if (i === colors.length - 1) {
      b.rotation.z = -0.32;
      b.position.x += 0.16;
      b.position.y -= 0.04;
    }
    g.add(b);
    x += w + 0.03;
  });
  // small succulent
  const pot = cyl(0.26, 0.2, 0.4, std(0xf1efe9, { roughness: 0.5 }));
  pot.position.set(1.45, 0.28, 0);
  g.add(pot);
  for (let i = 0; i < 6; i++) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), std(0x7cc47f, { roughness: 0.6 }));
    const a = (i / 6) * Math.PI * 2;
    leaf.scale.set(1, 1.8, 0.7);
    leaf.position.set(1.45 + Math.cos(a) * 0.12, 0.6, Math.sin(a) * 0.12);
    leaf.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
    g.add(leaf);
  }
  return g;
}

function makePlant() {
  const g = new THREE.Group();
  const pot = cyl(0.5, 0.38, 0.85, std(0xe07a53, { roughness: 0.75 }));
  pot.position.y = 0.425;
  const rim = cyl(0.56, 0.56, 0.14, std(0xea8a63, { roughness: 0.75 }));
  rim.position.y = 0.82;
  const soil = new THREE.Mesh(new THREE.CircleGeometry(0.47, 32), std(0x5a3b2a));
  soil.rotation.x = -Math.PI / 2;
  soil.position.y = 0.88;
  g.add(pot, rim, soil);
  const greens = [0x5cb85c, 0x49a35a, 0x6fcf73];
  for (let i = 0; i < 9; i++) {
    const pivot = new THREE.Group();
    pivot.position.y = 0.86;
    pivot.rotation.y = (i / 9) * Math.PI * 2 + i * 0.3;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), std(greens[i % 3], { roughness: 0.55 }));
    leaf.scale.set(1, 3 + (i % 3) * 0.4, 0.35);
    leaf.position.y = 0.6;
    leaf.castShadow = true;
    const tilt = new THREE.Group();
    tilt.rotation.z = 0.3 + (i % 4) * 0.12;
    tilt.add(leaf);
    pivot.add(tilt);
    g.add(pivot);
  }
  return g;
}

function makeMug() {
  const g = new THREE.Group();
  const mat = std(0x9fdcc9, { roughness: 0.35 });
  const body = cyl(0.33, 0.3, 0.68, mat);
  body.position.y = 0.34;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.05, 12, 24), mat);
  handle.position.set(0.36, 0.36, 0);
  handle.castShadow = true;
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.29, 32), std(0x6b3f26, { roughness: 0.3 }));
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.y = 0.685;
  g.add(body, handle, coffee);
  return g;
}

function makePencilCup() {
  const g = new THREE.Group();
  const cup = cyl(0.26, 0.24, 0.75, std(0xffcf5c, { roughness: 0.5 }));
  cup.position.y = 0.375;
  g.add(cup);
  const cols = [0xff6f6f, 0x6b8cff, 0x7cc47f, 0xc8b6ff];
  cols.forEach((col, i) => {
    const p = new THREE.Group();
    const stick = cyl(0.04, 0.04, 1.1, std(col, { roughness: 0.5 }), 6);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 6), std(0xf2d3a6));
    tip.position.y = 0.61;
    p.add(stick, tip);
    p.position.set(Math.cos(i * 1.7) * 0.1, 0.75, Math.sin(i * 1.7) * 0.1);
    p.rotation.set(Math.sin(i * 2.1) * 0.18, 0, Math.cos(i * 1.3) * 0.2);
    g.add(p);
  });
  return g;
}

function makeBooks() {
  const g = new THREE.Group();
  [0x6b8cff, 0xffb648, 0xff6f6f].forEach((col, i) => {
    const b = box(1.7 - i * 0.12, 0.3, 1.2 - i * 0.06, 0.04, std(col, { roughness: 0.7 }));
    b.position.y = 0.15 + i * 0.31;
    b.rotation.y = (i - 1) * 0.12;
    g.add(b);
  });
  return g;
}

function makeLamp() {
  const g = new THREE.Group();
  const mat = std(0x7fa8d9, { roughness: 0.35, metalness: 0.1 });
  const base = cyl(0.6, 0.65, 0.14, mat);
  base.position.y = 0.07;
  const arm1 = cyl(0.05, 0.05, 2.2, mat, 12);
  arm1.position.set(0.25, 1.1, 0);
  arm1.rotation.z = -0.22;
  const arm2 = cyl(0.05, 0.05, 1.5, mat, 12);
  arm2.position.set(0.95, 2.25, 0);
  arm2.rotation.z = -1.15;
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.7, 32, 1, true), new THREE.MeshStandardMaterial({ color: 0x7fa8d9, roughness: 0.35, side: THREE.DoubleSide }));
  head.position.set(1.65, 2.35, 0);
  head.rotation.z = -0.5;
  head.castShadow = true;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfff1d0 }));
  bulb.position.set(1.72, 2.2, 0);
  const light = new THREE.PointLight(0xffd9a0, 6, 9, 2);
  light.position.set(1.8, 1.9, 0.2);
  g.add(base, arm1, arm2, head, bulb, light);
  return g;
}

function makeClock() {
  const g = new THREE.Group();
  const rim = cyl(0.82, 0.82, 0.14, std(0xffb648, { roughness: 0.4 }), 48);
  rim.rotation.x = Math.PI / 2;
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.72, 48), new THREE.MeshStandardMaterial({ map: clockTexture(), roughness: 0.6 }));
  face.position.z = 0.075;
  const handMat = std(0x4a3a30);
  const hour = new THREE.Group();
  const hm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.38, 0.02), handMat);
  hm.position.y = 0.16;
  hour.add(hm);
  const minute = new THREE.Group();
  const mm = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.56, 0.02), handMat);
  mm.position.y = 0.25;
  minute.add(mm);
  hour.position.z = 0.09;
  minute.position.z = 0.1;
  const pin = new THREE.Mesh(new THREE.CircleGeometry(0.05, 16), std(0xff6f6f));
  pin.position.z = 0.115;
  g.add(rim, face, hour, minute, pin);
  return { group: g, hour, minute };
}

export function buildOffice() {
  const g = new THREE.Group();

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 40), std(0xc9ab8a));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -7.5;
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(80, 30), std(0xf2e8dc, { roughness: 0.95 }));
  wall.position.set(0, 6, -9);
  wall.receiveShadow = true;
  const wainscot = new THREE.Mesh(new THREE.PlaneGeometry(80, 6), std(0xe6d5c1));
  wainscot.position.set(0, -4.5, -8.98);
  g.add(floor, wall, wainscot);

  const win = makeWindow();
  win.position.set(-4.9, 3.7, -8.95);
  const shelf = makeShelf();
  shelf.position.set(5.0, 2.4, -8.55);
  const art = new THREE.Group();
  const artFrame = box(2.3, 1.75, 0.1, 0.04, std(0xffffff, { roughness: 0.5 }), { cast: false });
  const artPic = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.45), new THREE.MeshStandardMaterial({ map: artTexture(), roughness: 0.9 }));
  artPic.position.z = 0.06;
  art.add(artFrame, artPic);
  art.position.set(5.2, 5.4, -8.94);
  const clock = makeClock();
  clock.group.position.set(1.4, 5.6, -8.9);
  g.add(win, shelf, art, clock.group);

  const desk = box(18, 0.36, 7.6, 0.1, std(0xffffff, { map: woodTexture({ repeat: [1.6, 1] }), roughness: 0.55 }), { cast: false });
  desk.position.set(0, -0.18, -1.3);
  g.add(desk);

  const props = [
    [makePlant(), -3.7, -2.4, 0.3],
    [makeBooks(), 3.5, -2.2, -0.2],
    [makeMug(), 2.85, -0.4, -0.6],
    [makePencilCup(), -2.6, -0.9, 0],
    [makeLamp(), -6.4, -3.2, 0.5],
  ];
  for (const [obj, x, z, ry] of props) {
    obj.position.set(x, 0, z);
    obj.rotation.y = ry;
    g.add(obj);
  }

  return {
    group: g,
    update() {
      const d = new Date();
      const min = d.getMinutes() + d.getSeconds() / 60;
      clock.minute.rotation.z = -(min / 60) * Math.PI * 2;
      clock.hour.rotation.z = -(((d.getHours() % 12) + min / 60) / 12) * Math.PI * 2;
    },
  };
}
