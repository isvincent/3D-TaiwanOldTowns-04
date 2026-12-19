// 程序化 3D 模型庫：建築、物品、人物（全部以 Three.js 幾何體即時建立）
import * as THREE from 'three';

const geoCache = {};
const matCache = {};
export const G = {
  box: geoCache.box || (geoCache.box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)),
  boxC: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 14).translate(0, 0.5, 0),
  cyl6: new THREE.CylinderGeometry(0.5, 0.5, 1, 6).translate(0, 0.5, 0),
  cone: new THREE.ConeGeometry(0.5, 1, 14).translate(0, 0.5, 0),
  cone4: new THREE.ConeGeometry(0.7071, 1, 4).rotateY(Math.PI / 4).translate(0, 0.5, 0),
  sph: new THREE.SphereGeometry(0.5, 14, 10),
  sphLo: new THREE.IcosahedronGeometry(0.5, 1),
  torus: new THREE.TorusGeometry(0.5, 0.06, 6, 20),
  plane: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
  gable: gableGeo(),
};

function gableGeo() {
  // 長邊沿 x、寬沿 z、高 1 的人字屋頂稜柱
  const v = [
    -0.5, 0, 0.5, 0.5, 0, 0.5, 0.5, 1, 0, -0.5, 0, 0.5, 0.5, 1, 0, -0.5, 1, 0,
    0.5, 0, -0.5, -0.5, 0, -0.5, -0.5, 1, 0, 0.5, 0, -0.5, -0.5, 1, 0, 0.5, 1, 0,
    -0.5, 0, -0.5, -0.5, 0, 0.5, -0.5, 1, 0, 0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 1, 0,
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}

export function mat(color, o = {}) {
  const k = color + JSON.stringify(o);
  if (!matCache[k]) {
    const { flat, ...rest } = o;
    matCache[k] = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.85, metalness: 0.02, flatShading: !!flat }, rest));
  }
  return matCache[k];
}

export function mesh(geo, color, sx = 1, sy = 1, sz = 1, x = 0, y = 0, z = 0, o) {
  const m = new THREE.Mesh(geo, typeof color === 'string' || typeof color === 'number' ? mat(color, o) : color);
  m.scale.set(sx, sy, sz);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
const box = (p, c, w, h, d, x, y, z) => { const m = mesh(G.box, c, w, h, d, x, y, z); p.add(m); return m; };
const cyl = (p, c, r, h, x, y, z, g = G.cyl) => { const m = mesh(g, c, r * 2, h, r * 2, x, y, z); p.add(m); return m; };
const sph = (p, c, r, x, y, z, g = G.sph) => { const m = mesh(g, c, r * 2, r * 2, r * 2, x, y, z); p.add(m); return m; };
const cone = (p, c, r, h, x, y, z, g = G.cone) => { const m = mesh(g, c, r * 2, h, r * 2, x, y, z); p.add(m); return m; };
const gable = (p, c, w, h, d, x, y, z) => { const m = mesh(G.gable, c, w, h, d, x, y, z); p.add(m); return m; };
export { box, cyl, sph, cone, gable };

export function anim(obj, fn) { (obj.userData.ticks || (obj.userData.ticks = [])).push(fn); return obj; }
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// ---------- 粒子（煙、蒸氣、天燈火光） ----------
let dotTex;
function dotTexture() {
  if (dotTex) return dotTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'); const r = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  dotTex = new THREE.CanvasTexture(c); return dotTex;
}
export function smoke(x, y, z, { color = '#dddddd', n = 24, size = 3, rise = 10, spread = 1.5, speed = 1, opacity = 0.55 } = {}) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3); const life = new Float32Array(n);
  for (let i = 0; i < n; i++) life[i] = Math.random();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({ color, size, map: dotTexture(), transparent: true, opacity, depthWrite: false, sizeAttenuation: true });
  const pts = new THREE.Points(geo, m); pts.position.set(x, y, z); pts.frustumCulled = false;
  anim(pts, (e) => {
    for (let i = 0; i < n; i++) {
      life[i] += e.dt * 0.25 * speed * e.speed; if (life[i] > 1) life[i] -= 1;
      const L = life[i];
      pos[i * 3] = Math.sin(i * 7.1 + L * 3) * spread * (0.3 + L) + L * e.wind * 6;
      pos[i * 3 + 1] = L * rise;
      pos[i * 3 + 2] = Math.cos(i * 3.3 + L * 2) * spread * (0.3 + L);
    }
    geo.attributes.position.needsUpdate = true;
  });
  return pts;
}

// ---------- 文字貼圖（招牌、匾額） ----------
export function signTex(text, bg = '#7a1d12', fg = '#f6d77a', vertical = false) {
  const c = document.createElement('canvas');
  c.width = vertical ? 64 : 64 * Math.max(2, text.length); c.height = vertical ? 64 * Math.max(2, text.length) : 64;
  const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = fg; g.lineWidth = 4; g.strokeRect(3, 3, c.width - 6, c.height - 6);
  g.fillStyle = fg; g.font = 'bold 44px "Noto Sans TC","Microsoft JhengHei",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  [...text].forEach((ch, i) => vertical ? g.fillText(ch, 32, 34 + i * 64) : g.fillText(ch, 32 + i * 64, 34));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function sign(p, text, w, h, x, y, z, ry = 0, bg, fg, vertical) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: signTex(text, bg, fg, vertical), roughness: 0.7 }));
  m.position.set(x, y, z); m.rotation.y = ry; p.add(m); return m;
}

// ---------- 樹木（群組） ----------
export function tree(type = 'round', s = 1) {
  const g = new THREE.Group();
  if (type === 'conifer') { cyl(g, '#5b3b22', 0.25 * s, 2 * s, 0, 0, 0); cone(g, '#2f5d34', 1.6 * s, 4.5 * s, 0, 1.4 * s, 0); cone(g, '#376b3b', 1.2 * s, 3.2 * s, 0, 3.4 * s, 0); }
  else if (type === 'palm') { cyl(g, '#8a7a5a', 0.15 * s, 6 * s, 0, 0, 0); for (let i = 0; i < 6; i++) { const l = mesh(G.box, '#4f8a3a', 0.3 * s, 0.1 * s, 2.4 * s, 0, 6 * s, 0); l.rotation.y = i; l.rotation.x = -0.5; l.geometry = G.boxC; l.position.y = 6 * s; g.add(l); } }
  else if (type === 'banyan') { cyl(g, '#5a4632', 0.6 * s, 2.6 * s, 0, 0, 0); sph(g, '#3f6f38', 2.8 * s, 0, 3.6 * s, 0, G.sphLo).scale.y *= 0.65; sph(g, '#467a3e', 1.8 * s, 1.6 * s, 3.4 * s, 1 * s, G.sphLo); }
  else if (type === 'bamboo') { for (let i = 0; i < 5; i++) { const b = cyl(g, '#7fa64a', 0.1 * s, rnd(5, 8) * s, rnd(-0.8, 0.8) * s, 0, rnd(-0.8, 0.8) * s); b.rotation.z = rnd(-0.1, 0.1); } sph(g, '#6f9a45', 1.4 * s, 0, 6.5 * s, 0, G.sphLo); anim(g, (e) => { g.rotation.z = Math.sin(e.t * 1.3 + g.position.x) * 0.03 * (0.5 + e.wind); }); }
  else if (type === 'blossom') { cyl(g, '#5b3b22', 0.22 * s, 2 * s, 0, 0, 0); sph(g, pick(['#f6f2ee', '#f5c6d6', '#fbe7f0']), 1.8 * s, 0, 2.9 * s, 0, G.sphLo); }
  else if (type === 'fruit') { cyl(g, '#5b3b22', 0.2 * s, 1.4 * s, 0, 0, 0); sph(g, '#4c7d36', 1.5 * s, 0, 2.2 * s, 0, G.sphLo); for (let i = 0; i < 5; i++) sph(g, '#f2a23a', 0.22 * s, rnd(-1, 1) * s, rnd(1.6, 2.8) * s, rnd(-1, 1) * s); }
  else { cyl(g, '#5b3b22', 0.22 * s, 1.8 * s, 0, 0, 0); sph(g, pick(['#4b7f3c', '#3f7036', '#5a8c42']), 1.7 * s, 0, 2.8 * s, 0, G.sphLo); }
  g.rotation.y = Math.random() * 6;
  return g;
}

// ---------- 人物 ----------
const SKIN = ['#e9c4a0', '#d9ac85', '#c89470', '#f0d0b0'];
const CLOTH = ['#2f5d8a', '#b5402f', '#e3c35a', '#3e7a54', '#6c4f8a', '#e0e0e0', '#333a44', '#d47b3a', '#5a7fa8'];
export function person({ cloth, pants, hat, role = '', era = 'now' } = {}) {
  const g = new THREE.Group();
  const c = cloth || pick(CLOTH), pc = pants || (era === 'old' ? '#3b3b44' : pick(['#2b3345', '#4a4a4a', '#6b5a44', '#1f2a3a']));
  const hip = new THREE.Group(); hip.position.y = 0.95; g.add(hip);
  const mkLimb = (parent, col, x, y, len, w) => { const pv = new THREE.Group(); pv.position.set(x, y, 0); parent.add(pv); const m = mesh(G.box, col, w, len, w, 0, -len, 0); pv.add(m); return pv; };
  const legL = mkLimb(hip, pc, -0.16, 0, 0.92, 0.2), legR = mkLimb(hip, pc, 0.16, 0, 0.92, 0.2);
  const torso = mesh(G.box, c, 0.56, 0.72, 0.32, 0, 0, 0); hip.add(torso);
  const armL = mkLimb(hip, c, -0.36, 0.68, 0.66, 0.15), armR = mkLimb(hip, c, 0.36, 0.68, 0.66, 0.15);
  const head = mesh(G.sph, pick(SKIN), 0.38, 0.42, 0.38, 0, 0.98, 0); hip.add(head);
  hip.add(mesh(G.sph, '#1c1a18', 0.4, 0.22, 0.4, 0, 1.12, -0.03));
  if (hat === 'douli') hip.add(mesh(G.cone, '#d8c38a', 0.95, 0.32, 0.95, 0, 1.12, 0));
  else if (hat === 'helmet') hip.add(mesh(G.sph, '#e8c23a', 0.46, 0.3, 0.46, 0, 1.15, 0));
  else if (hat === 'cap') hip.add(mesh(G.cyl, '#2a3a5a', 0.42, 0.14, 0.42, 0, 1.12, 0));
  g.userData.limbs = { legL, legR, armL, armR, hip, head };
  g.userData.role = role;
  g.scale.setScalar(1.25);
  return g;
}
export function walkPose(p, phase, amp = 0.6) {
  const L = p.userData.limbs; const s = Math.sin(phase) * amp;
  L.legL.rotation.x = s; L.legR.rotation.x = -s; L.armL.rotation.x = -s * 0.8; L.armR.rotation.x = s * 0.8;
  L.hip.position.y = 0.95 + Math.abs(Math.cos(phase)) * 0.05;
}

// ---------- 動物 / 車輛 / 船 ----------
export function buffalo() {
  const g = new THREE.Group();
  box(g, '#4a4440', 2.2, 1.1, 1, 0, 0.8, 0); box(g, '#4a4440', 0.8, 0.7, 0.7, 1.3, 1.1, 0);
  for (const [x, z] of [[-0.8, -0.35], [-0.8, 0.35], [0.8, -0.35], [0.8, 0.35]]) box(g, '#3a3430', 0.25, 0.85, 0.25, x, 0, z);
  const horn = mesh(G.torus, '#d9d0bd', 1.1, 1.1, 1.1, 1.5, 1.5, 0); horn.rotation.y = Math.PI / 2; g.add(horn);
  return g;
}
export function boat(type = 'fishing', color) {
  const g = new THREE.Group();
  const c = color || pick(['#2f6fa8', '#c0392b', '#e5e5e5', '#2a8a6a', '#d9a422']);
  if (type === 'junk') {
    box(g, '#7a4a2a', 7, 1.4, 2.4, 0, 0, 0); box(g, '#6a3a1c', 1.8, 1.2, 2.4, -3.2, 1, 0);
    for (const x of [-1, 1.6]) { cyl(g, '#4a3220', 0.1, 7, x, 1, 0); const s = mesh(G.box, '#c9643a', 0.15, 4.5, 3, x + 0.1, 2.5, 0); g.add(s); s.rotation.y = 0.15; }
  } else if (type === 'raft') {
    for (let i = 0; i < 6; i++) cyl(g, '#c9b77a', 0.18, 6, 0, 0.18, -1 + i * 0.4).rotation.z = Math.PI / 2;
    const p = person({ hat: 'douli', role: '船夫' }); p.position.set(1, 0.3, 0); g.add(p);
  } else if (type === 'ferry') {
    box(g, c, 9, 1.6, 3.2, 0, 0, 0); box(g, '#f2f2f2', 5, 1.8, 2.8, -0.5, 1.6, 0); box(g, '#334', 5.1, 0.4, 2.9, -0.5, 2.6, 0);
  } else {
    box(g, c, 5.5, 1.1, 2, 0, 0, 0); box(g, '#f4f1e8', 1.6, 1.4, 1.5, -1, 1.1, 0); cyl(g, '#ddd', 0.06, 3.5, 0.8, 1, 0);
    box(g, '#e74c3c', 0.05, 0.6, 0.9, 0.8, 3.6, 0.45);
  }
  return g;
}
export function train(cars = 3, color = '#1e3f5a', small = false) {
  const g = new THREE.Group(); const s = small ? 0.6 : 1;
  for (let i = 0; i < cars; i++) {
    const c = new THREE.Group(); c.position.x = -i * 7.6 * s;
    if (i === 0) {
      box(c, '#222', 6 * s, 2.2 * s, 2.2 * s, 0, 0.6 * s, 0); cyl(c, '#222', 1.1 * s, 4.5 * s, 0.6 * s, 1.9 * s, 0).rotation.z = Math.PI / 2;
      cyl(c, '#222', 0.35 * s, 1.4 * s, 2.2 * s, 2.6 * s, 0); box(c, '#333', 2 * s, 2.8 * s, 2.3 * s, -2 * s, 0.6 * s, 0);
      box(c, '#c0392b', 0.2 * s, 0.8 * s, 2.3 * s, 3 * s, 0.4 * s, 0);
      c.userData.chimney = new THREE.Vector3(2.2 * s, 4 * s, 0);
    } else {
      box(c, color, 7 * s, 2.6 * s, 2.4 * s, 0, 0.6 * s, 0); box(c, '#f2e6c8', 6.6 * s, 0.6 * s, 2.45 * s, 0, 1.8 * s, 0);
      box(c, '#3a3a3a', 7.1 * s, 0.25 * s, 2.5 * s, 0, 3.2 * s, 0);
    }
    for (const x of [-2.2, 2.2]) for (const z of [-1, 1]) cyl(c, '#111', 0.45 * s, 0.2 * s, x * s, 0.45 * s, z * 1.05 * s).rotation.x = Math.PI / 2;
    g.add(c);
  }
  return g;
}
export function car(color) {
  const g = new THREE.Group(); const c = color || pick(['#e74c3c', '#f1c40f', '#ecf0f1', '#3498db', '#2c3e50']);
  box(g, c, 3.6, 0.9, 1.7, 0, 0.35, 0); box(g, '#cfe3ef', 2, 0.7, 1.5, -0.2, 1.25, 0);
  for (const x of [-1.2, 1.2]) for (const z of [-0.85, 0.85]) cyl(g, '#111', 0.35, 0.2, x, 0.35, z).rotation.x = Math.PI / 2;
  return g;
}
export function cart(load = '#8a8a8a') {
  const g = new THREE.Group(); box(g, '#5a4a3a', 2, 1, 1.4, 0, 0.4, 0); box(g, load, 1.8, 0.5, 1.2, 0, 1.3, 0);
  for (const x of [-0.6, 0.6]) for (const z of [-0.72, 0.72]) cyl(g, '#222', 0.3, 0.15, x, 0.3, z).rotation.x = Math.PI / 2;
  return g;
}
// 沿路徑移動（往返或循環）
export function mover(obj, pts, { speed = 4, loop = true, face = true, bob = 0, y = 0 } = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1] ?? y, p[2])), loop);
  const len = curve.getLength(); let u = Math.random(), dir = 1;
  anim(obj, (e) => {
    u += (e.dt * speed * e.speed * dir) / len;
    if (loop) u = (u + 1) % 1; else if (u > 1 || u < 0) { dir *= -1; u = Math.min(1, Math.max(0, u)); }
    const p = curve.getPointAt(u); obj.position.copy(p);
    if (bob) obj.position.y += Math.sin(e.t * 2 + p.x) * bob;
    if (face) { const tg = curve.getTangentAt(u).multiplyScalar(dir); obj.rotation.y = Math.atan2(-tg.z, tg.x); }
  });
  return obj;
}

// ---------- 建築 ----------
const ROOF_RED = '#a8432c', BRICK = '#b5583a', WALL = '#efe4cf';
export function shophouse({ w = 5, d = 9, floors = 2, style = 'qing', color } = {}) {
  const g = new THREE.Group(); const fh = 3.4; const H = floors * fh;
  const wall = color || (style === 'baroque' ? pick(['#e9dcc0', '#d9c6a0', '#e8d2c4', '#c9d6cf', '#e7c9a4']) : style === 'modern' ? pick(['#d9d9d9', '#c9c2b4', '#a7b8c4']) : pick([BRICK, '#c46a48', WALL]));
  box(g, wall, w, H, d, 0, 0, 0);
  // 騎樓
  box(g, '#3b2f28', w * 0.92, fh * 0.75, 0.2, 0, 0, d / 2 - 1.6);
  for (const x of [-w / 2 + 0.25, w / 2 - 0.25]) box(g, wall, 0.5, fh, 0.5, x, 0, d / 2 - 0.25);
  box(g, wall, w, 0.4, 1.6, 0, fh - 0.4, d / 2 - 0.8);
  for (let f = 1; f < floors; f++) for (const x of [-w / 4, w / 4]) box(g, '#4a5a66', w * 0.28, fh * 0.5, 0.1, x, f * fh + 0.8, d / 2 + 0.02);
  if (style === 'baroque') {
    box(g, wall, w, 1.6, 0.4, 0, H, d / 2 - 0.2);
    const arc = mesh(G.cyl, wall, w * 0.6, 0.4, 1.4, 0, H + 1.1, d / 2 - 0.2); arc.rotation.x = Math.PI / 2; arc.scale.set(w * 0.6, 0.4, 1.2); g.add(arc);
    box(g, '#f4ead2', w * 0.5, 0.25, 0.45, 0, H + 0.4, d / 2 - 0.15);
    sph(g, wall, 0.3, -w / 2 + 0.3, H + 1.8, d / 2 - 0.2); sph(g, wall, 0.3, w / 2 - 0.3, H + 1.8, d / 2 - 0.2);
  } else if (style === 'qing') {
    gable(g, ROOF_RED, w + 0.6, 1.8, d + 0.6, 0, H, 0).rotation.y = Math.PI / 2;
  } else if (style === 'jp') {
    gable(g, '#3c3f44', w + 0.8, 2, d + 0.8, 0, H, 0);
  } else box(g, '#888', w, 0.5, d, 0, H, 0);
  // 招牌
  if (Math.random() < 0.7) box(g, pick(['#b52b1d', '#1d4f8a', '#d89b1f', '#2a6b3c']), w * 0.7, 0.8, 0.15, 0, fh - 0.2, d / 2 + 0.05);
  return g;
}
export function house({ style = 'brick', w = 6, d = 5 } = {}) {
  const g = new THREE.Group();
  if (style === 'jp') { box(g, '#e8e0cf', w, 3, d, 0, 0.6, 0); box(g, '#8a8070', w + 0.4, 0.6, d + 0.4, 0, 0, 0); gable(g, '#3c3f44', w + 1.2, 2.2, d + 1.2, 0, 3.6, 0); box(g, '#5a3a22', w * 0.9, 1.8, 0.1, 0, 1, d / 2 + 0.05); }
  else if (style === 'stone') { box(g, '#9b968b', w, 3, d, 0, 0, 0); gable(g, '#6e6b66', w + 0.4, 1.6, d + 0.4, 0, 3, 0); for (let i = 0; i < 4; i++) box(g, '#777', 0.5, 0.5, 0.5, rnd(-w / 2, w / 2), 3.6, rnd(-0.5, 0.5)); }
  else if (style === 'thatch') { box(g, '#9a7a52', w, 2.6, d, 0, 0, 0); gable(g, '#c9a85a', w + 1, 2.4, d + 1.2, 0, 2.6, 0); }
  else if (style === 'modern') { box(g, pick(['#e6e6e6', '#d8d0c0', '#cfd8dc']), w, rnd(6, 12), d, 0, 0, 0); }
  else { box(g, pick([BRICK, WALL, '#c46a48']), w, 3.2, d, 0, 0, 0); gable(g, ROOF_RED, w + 0.6, 1.8, d + 0.6, 0, 3.2, 0); }
  return g;
}
export function sanheyuan() {
  const g = new THREE.Group();
  const wing = (w, d, x, z, ry) => { const h = new THREE.Group(); box(h, BRICK, w, 3.4, d, 0, 0, 0); gable(h, ROOF_RED, w + 0.6, 2, d + 0.8, 0, 3.4, 0); h.position.set(x, 0, z); h.rotation.y = ry; g.add(h); return h; };
  wing(16, 5, 0, -7, 0); wing(11, 4.5, -8, 1.5, Math.PI / 2); wing(11, 4.5, 8, 1.5, Math.PI / 2);
  box(g, '#d8c79f', 11, 0.1, 10, 0, 0, 1.5);
  for (let i = 0; i < 4; i++) box(g, '#e3b23c', 2.4, 0.12, 2.4, -3.5 + i * 2.4, 0.05, 2); // 曬穀
  box(g, '#b8433a', 1.8, 2.6, 0.2, 0, 0, -4.4);
  sign(g, '堂', 1, 1, 0, 3, -4.25, 0);
  return g;
}

export function temple(name = '') {
  const g = new THREE.Group();
  box(g, '#b8b0a2', 20, 0.8, 22, 0, 0, 0);
  // 三川殿＋正殿
  const hall = (w, d, h, z) => {
    const H = new THREE.Group(); H.position.z = z;
    box(H, '#c8402e', w, h, d, 0, 0.8, 0);
    for (let i = 0; i < 6; i++) cyl(H, '#9c1d13', 0.3, h, -w / 2 + 0.6 + i * (w - 1.2) / 5, 0.8, d / 2 + 0.6);
    gable(H, '#d97a2b', w + 2.5, 2.6, d + 3, 0, h + 0.8, 0);
    box(H, '#2a7a5a', w + 1.6, 0.4, 0.4, 0, h + 3.4, 0);
    for (const s of [-1, 1]) { const tail = mesh(G.box, '#2a7a5a', 2.2, 0.3, 0.35, s * (w / 2 + 1.6), h + 3.6, 0); tail.rotation.z = s * 0.45; H.add(tail); }
    sph(H, '#e8b32a', 0.6, 0, h + 4.2, 0);
    for (const s of [-1, 1]) { const dr = mesh(G.box, '#2e9a6e', 1.6, 0.6, 0.3, s * 1.6, h + 3.9, 0); dr.rotation.z = -s * 0.3; H.add(dr); }
    g.add(H); return H;
  };
  hall(12, 6, 4.5, 5); hall(14, 8, 5.5, -5);
  if (name) sign(g, name.slice(0, 4), Math.min(4, name.length) * 0.9, 0.9, 0, 4.4, 8.05, 0);
  // 燈籠、香爐與香煙
  for (const x of [-4, 4]) { const l = sph(g, '#e23a22', 0.5, x, 4, 8.8); l.scale.y = 1.3; l.material = new THREE.MeshStandardMaterial({ color: '#e23a22', emissive: '#ff5a2a', emissiveIntensity: 0.6 }); anim(l, (e) => { l.rotation.z = Math.sin(e.t * 2 + x) * 0.15 * (0.4 + e.wind); }); }
  cyl(g, '#8a6a2a', 1, 1.6, 0, 0.8, 10.5); g.add(smoke(0, 2.6, 10.5, { color: '#cfc7bb', n: 18, size: 2.2, rise: 8, spread: 0.6 }));
  // 石獅
  for (const x of [-3, 3]) { box(g, '#9a958a', 1, 1, 1.4, x, 0.8, 10); sph(g, '#a8a397', 0.6, x, 2.2, 10.3); }
  return g;
}
export function fort({ tower = true, red = true } = {}) {
  const g = new THREE.Group();
  const W = 24;
  for (const [x, z, w, d] of [[0, -W / 2, W, 2], [0, W / 2, W, 2], [-W / 2, 0, 2, W], [W / 2, 0, 2, W]]) {
    box(g, BRICK, w, 5, d, x, 0, z);
    for (let i = 0; i < 8; i++) box(g, BRICK, w > d ? 1.2 : 2, 1, w > d ? 2 : 1.2, x + (w > d ? -w / 2 + 1.5 + i * (w - 3) / 7 : 0), 5, z + (w > d ? 0 : -d / 2 + 1.5 + i * (d - 3) / 7));
  }
  for (const [x, z] of [[-W / 2, -W / 2], [W / 2, -W / 2], [-W / 2, W / 2], [W / 2, W / 2]]) box(g, '#a44a30', 4, 6, 4, x, 0, z);
  box(g, '#c9b48a', W - 2, 0.2, W - 2, 0, 0, 0);
  if (tower) {
    box(g, '#f0ece2', 5, 7, 5, 0, 0, -2);
    cyl(g, '#f0ece2', 2, 3, 0, 7, -2); if (red) cone(g, '#c0392b', 2.6, 4, 0, 10, -2);
    cyl(g, '#666', 0.05, 3, 0, 14, -2); const flag = box(g, '#2c6fbd', 1.6, 1, 0.05, 0.8, 16, -2);
    anim(flag, (e) => { flag.rotation.y = Math.sin(e.t * 4) * 0.4 * (0.3 + e.wind); });
  }
  for (const x of [-6, 6]) { const c = cyl(g, '#2a2a2a', 0.5, 3, x, 5.6, W / 2 + 0.3); c.rotation.x = Math.PI / 2; }
  const b = tree('banyan', 1.3); b.position.set(8, 0, 6); g.add(b);
  return g;
}
export function lighthouse() {
  const g = new THREE.Group();
  box(g, '#ddd8cc', 8, 1, 8, 0, 0, 0);
  const t = mesh(new THREE.CylinderGeometry(1.4, 2.2, 14, 16).translate(0, 7, 0), '#f7f7f2'); t.position.y = 1; g.add(t);
  cyl(g, '#333', 2, 0.4, 0, 15, 0); cyl(g, '#ffe9a8', 1.2, 2, 0, 15.4, 0).material = new THREE.MeshStandardMaterial({ color: '#fff3c0', emissive: '#ffd96a', emissiveIntensity: 1.2 });
  cone(g, '#b83226', 1.6, 1.6, 0, 17.4, 0);
  const beam = new THREE.Mesh(new THREE.ConeGeometry(4, 40, 16, 1, true).translate(0, -20, 0).rotateZ(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff6c8', transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide }));
  beam.position.y = 16.4; g.add(beam);
  anim(g, (e) => { beam.rotation.y += e.dt * 0.8 * e.speed; beam.material.opacity = e.night ? 0.28 : 0.06; });
  box(g, '#f2efe6', 5, 3, 4, 5, 1, 0); gable(g, '#b83226', 5.4, 1.2, 4.4, 5, 4, 0);
  return g;
}
export function station(name = '車站') {
  const g = new THREE.Group();
  box(g, '#a8a39a', 30, 1, 4, 0, 0, 5); // 月台
  box(g, '#d9c9a8', 10, 4, 6, 0, 0, -1); gable(g, '#3c4048', 11.5, 3, 7.5, 0, 4, -1);
  box(g, '#6b4a2e', 10.2, 0.5, 6.2, 0, 2, -1);
  for (let i = 0; i < 5; i++) box(g, '#5a3a22', 0.2, 2.6, 0.2, -12 + i * 6, 1, 6.6);
  box(g, '#3c4048', 30, 0.3, 3.4, 0, 3.6, 5.6);
  sign(g, name.slice(0, 5), Math.min(5, name.length) * 0.9 + 0.4, 1, 0, 3.4, 2.05, 0, '#f4f1e6', '#222');
  return g;
}
export function rails(len, z = 0) {
  const g = new THREE.Group();
  box(g, '#8a7f72', len, 0.3, 3, 0, 0, z);
  for (const s of [-0.75, 0.75]) box(g, '#555', len, 0.2, 0.15, 0, 0.3, z + s);
  for (let x = -len / 2; x < len / 2; x += 1.2) box(g, '#4a3a2a', 0.4, 0.15, 2.4, x, 0.2, z);
  return g;
}
export function railLine(len = 110, z = 0, small = false, color) {
  const g = new THREE.Group(); g.add(rails(len, z));
  const t = train(small ? 4 : 3, color || (small ? '#7a5a2a' : '#1e3f5a'), small); t.position.z = z; t.position.y = 0.3; g.add(t);
  const pts = small ? 18 : 22; const sm = smoke(0, 0, 0, { color: '#e8e8e8', n: pts, size: 3, rise: 7, spread: 0.8 }); g.add(sm);
  let x = -len / 2 + 10, dir = 1, wait = 0;
  anim(g, (e) => {
    if (wait > 0) { wait -= e.dt; return; }
    x += dir * e.dt * 6 * e.speed;
    if (x > len / 2 - 4) { dir = -1; wait = 3; } if (x < -len / 2 + 18) { dir = 1; wait = 3; }
    t.position.x = x; t.rotation.y = dir > 0 ? 0 : Math.PI;
    sm.position.set(x + dir * 2.2 * (small ? 0.6 : 1), small ? 2.6 : 4.2, z);
  });
  g.userData.sfx = 'train';
  return g;
}
export function mine() {
  const g = new THREE.Group();
  // 山坡與坑口
  const hill = sph(g, '#6f7f4a', 14, 0, -5, -8, G.sphLo); hill.scale.set(30, 18, 22);
  box(g, '#3a3530', 5, 5, 3, 0, 0, 2.6); box(g, '#111', 3.4, 3.6, 0.3, 0, 0, 4.1);
  box(g, '#6b4a2e', 6, 0.8, 3.2, 0, 4.6, 2.6);
  // 捲揚機井架
  const tower = new THREE.Group(); tower.position.set(10, 0, 6); g.add(tower);
  for (const [x, z] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) { const l = box(tower, '#5a3a22', 0.35, 12, 0.35, x * 0.6, 0, z * 0.6); l.rotation.z = -x * 0.06; }
  const wheel = mesh(new THREE.TorusGeometry(1.4, 0.15, 6, 18), '#333'); wheel.position.y = 12; tower.add(wheel);
  for (let i = 0; i < 4; i++) { const sp = mesh(G.boxC, '#333', 2.8, 0.1, 0.1, 0, 12, 0); sp.rotation.z = i * Math.PI / 4; tower.add(sp); anim(sp, (e) => { sp.rotation.z += e.dt * 2 * e.speed; }); }
  anim(wheel, (e) => { wheel.rotation.z += e.dt * 2 * e.speed; });
  // 礦車軌道
  const r = rails(26, 0); r.rotation.y = Math.PI / 2; r.position.set(0, 0, 16); g.add(r);
  for (let i = 0; i < 3; i++) { const c = cart('#5a5048'); g.add(mover(c, [[0, 0.3, 4 + i * 2], [0, 0.3, 28]], { speed: 3, loop: false, face: true })); }
  for (const [x, z] of [[-7, 10], [-9, 14]]) { const h = cone(g, '#555049', 3, 2.5, x, 0, z); h.scale.y = 0.8; }
  // 礦工宿舍
  for (let i = 0; i < 3; i++) { const h = house({ style: 'jp', w: 6, d: 4 }); h.position.set(-12 + i * 0, 0, -2 + i * 6); h.rotation.y = Math.PI / 2; g.add(h); }
  return g;
}
export function teaTerraces() {
  const g = new THREE.Group();
  for (let r = 0; r < 6; r++) {
    const y = r * 1.4, z = 10 - r * 4;
    box(g, '#8a6f4a', 34 - r * 2, y + 0.6, 4, 0, 0, z);
    for (let x = -15 + r; x < 15 - r; x += 1.6) { const b = sph(g, r % 2 ? '#3f7d3a' : '#4a8a40', 0.8, x, y + 1.1, z + 0.6, G.sphLo); b.scale.y = 0.7; }
  }
  for (let i = 0; i < 3; i++) { const p = person({ hat: 'douli', role: '採茶人', cloth: pick(['#d9534f', '#f0ad4e', '#5bc0de']) }); p.position.set(-8 + i * 7, i * 1.4 + 0.6, 8 - i * 4); g.add(p); anim(p, (e) => { p.userData.limbs.armR.rotation.x = -1.2 + Math.sin(e.t * 4 + i) * 0.4; p.rotation.y = Math.sin(e.t * 0.5 + i) * 0.6; }); }
  const h = house({ style: 'brick', w: 7, d: 5 }); h.position.set(12, 0, 16); g.add(h);
  // 焙茶爐
  box(g, '#6a4a3a', 2, 1.2, 2, 8, 0, 18); const fire = new THREE.PointLight('#ff8a3a', 8, 12); fire.position.set(8, 2, 18); g.add(fire);
  g.add(smoke(8, 1.4, 18, { color: '#e9e2d6', n: 14, size: 2, rise: 6, spread: 0.5 }));
  anim(fire, (e) => { fire.intensity = (6 + Math.sin(e.t * 13) * 1.5 + Math.random()) * e.fire; });
  return g;
}
export function harbor() {
  const g = new THREE.Group();
  box(g, '#9a948a', 30, 1.2, 6, 0, 0, -6); box(g, '#9a948a', 4, 1.2, 18, -10, 0, -16); box(g, '#9a948a', 4, 1.2, 14, 10, 0, -14);
  for (let i = 0; i < 6; i++) cyl(g, '#333', 0.25, 0.8, -14 + i * 5.6, 1.2, -8.7);
  // 魚市場棚
  box(g, '#3e6e8e', 14, 0.4, 7, 0, 4, 2); for (const [x, z] of [[-6.5, -1], [6.5, -1], [-6.5, 5], [6.5, 5]]) cyl(g, '#ddd', 0.2, 4, x, 0, z);
  for (let i = 0; i < 5; i++) { box(g, '#e8e8e8', 2, 0.9, 1.4, -5 + i * 2.5, 0, 2); box(g, '#7fb3d5', 1.6, 0.2, 1, -5 + i * 2.5, 0.9, 2); }
  // 停泊與出海的漁船
  for (let i = 0; i < 4; i++) { const b = boat(); b.position.set(-5 + i * 4, 0.1, -16 - (i % 2) * 4); b.rotation.y = Math.PI / 2; g.add(b); anim(b, (e) => { b.position.y = Math.sin(e.t * 1.6 + i) * 0.15; b.rotation.x = Math.sin(e.t * 1.2 + i) * 0.04; }); }
  for (let i = 0; i < 2; i++) g.add(mover(boat(), [[-30, 0, -30 - i * 8], [0, 0, -45 - i * 6], [30, 0, -32], [0, 0, -24]], { speed: 3 + i, bob: 0.15 }));
  // 吊車
  const cr = new THREE.Group(); cr.position.set(12, 1.2, -4); g.add(cr); box(cr, '#e0a020', 0.8, 9, 0.8, 0, 0, 0);
  const arm = new THREE.Group(); arm.position.y = 9; cr.add(arm); box(arm, '#e0a020', 9, 0.6, 0.6, 3.5, 0, 0);
  anim(arm, (e) => { arm.rotation.y = Math.sin(e.t * 0.3 * e.speed) * 1.2; });
  return g;
}
export function bridge({ type = 'arch', span = 34 } = {}) {
  const g = new THREE.Group();
  if (type === 'suspension') {
    box(g, '#7a5a3a', span, 0.3, 2.4, 0, 3, 0);
    for (const x of [-span / 2, span / 2]) for (const z of [-1.4, 1.4]) box(g, '#c0392b', 0.6, 9, 0.6, x, 0, z);
    for (const z of [-1.4, 1.4]) { const c = new THREE.CatmullRomCurve3([new THREE.Vector3(-span / 2, 9, z), new THREE.Vector3(0, 4, z), new THREE.Vector3(span / 2, 9, z)]); g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 20, 0.08, 4), mat('#333'))); }
    anim(g, (e) => { g.children[0].rotation.x = Math.sin(e.t * 1.5) * 0.02 * e.wind; });
  } else if (type === 'steel') {
    box(g, '#555', span, 0.6, 5, 0, 3, 0);
    for (const z of [-2.5, 2.5]) for (let x = -span / 2; x < span / 2; x += 4) { const d = box(g, '#c0392b', 0.4, 5.6, 0.4, x + 2, 3.6, z); d.rotation.z = (Math.floor(x / 4) % 2 ? 1 : -1) * 0.62; box(g, '#c0392b', 4, 0.4, 0.4, x + 2, 8, z); }
    for (let i = -3; i <= 3; i++) cyl(g, '#8a8a8a', 0.9, 3, i * span / 7, 0, 0);
  } else {
    box(g, '#a8a090', span, 0.8, 5, 0, 3.4, 0);
    for (const z of [-2.4, 2.4]) box(g, '#8a8070', span, 1, 0.4, 0, 4.2, z);
    for (let i = 0; i < 3; i++) { const a = mesh(new THREE.TorusGeometry(span / 7, 0.8, 6, 16, Math.PI), '#9a9282'); a.position.set(-span / 3 + i * span / 3, 0, 0); a.scale.set(1, 0.7, 4); g.add(a); }
  }
  return g;
}
export function hotspring() {
  const g = new THREE.Group();
  for (const [x, z, r] of [[-5, 4, 4], [4, 6, 3], [0, -2, 3.5]]) {
    cyl(g, '#8a8580', r + 0.6, 0.6, x, 0, z, G.cyl6);
    const w = cyl(g, '#7fd1c8', r, 0.62, x, 0.02, z, G.cyl6); w.material = new THREE.MeshStandardMaterial({ color: '#8fe0d4', roughness: 0.1, metalness: 0.1 });
    g.add(smoke(x, 0.8, z, { color: '#ffffff', n: 16, size: 3.5, rise: 6, spread: r * 0.6, opacity: 0.35, speed: 0.7 }));
  }
  const h = house({ style: 'jp', w: 12, d: 7 }); h.position.set(0, 0, -11); g.add(h);
  for (let i = 0; i < 4; i++) { const b = sph(g, '#c9b28a', 0.7, -10 + i * 6, 0.3, 12); b.scale.y = 0.6; }
  return g;
}
export function kiln() {
  const g = new THREE.Group();
  const k = cyl(g, '#a5532f', 3, 16, 0, 0, 0); k.rotation.z = Math.PI / 2; k.position.set(-8, 2, 0); k.scale.set(6, 16, 6); // 蛇窯
  cyl(g, '#8a4528', 1, 9, 8.5, 0, 0); g.add(smoke(8.5, 9, 0, { color: '#9a9a9a', n: 22, size: 3.5, rise: 12, spread: 1.2 }));
  for (let i = 0; i < 18; i++) { const j = mesh(G.sph, pick(['#7a3e22', '#3a2a22', '#c9b28a', '#5a7a8a']), 1, 1.3, 1, -8 + (i % 6) * 2.2, 0.6, 6 + Math.floor(i / 6) * 2.2); g.add(j); }
  const shed = new THREE.Group(); shed.position.set(-8, 0, -8); g.add(shed); box(shed, '#7a5a3a', 12, 3.5, 6, 0, 0, 0); gable(shed, '#4a4440', 13, 2, 7, 0, 3.5, 0);
  // 拉坯轆轤
  const wheel = cyl(g, '#5a4a3a', 0.8, 0.9, 4, 0, 6); const pot = sph(g, '#b97a52', 0.5, 4, 1.3, 6); anim(pot, (e) => { pot.rotation.y += e.dt * 8 * e.speed; pot.scale.y = 1 + Math.sin(e.t) * 0.2; });
  const p = person({ role: '陶藝師', cloth: '#6b4a32' }); p.position.set(4, 0, 7.4); p.rotation.y = Math.PI; g.add(p); void wheel;
  return g;
}
export function riceFields({ color = '#79b04a', buffalo: hasB = true } = {}) {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
    const c = new THREE.Color(color).offsetHSL(rnd(-0.02, 0.03), 0, rnd(-0.06, 0.06));
    box(g, '#6a5a3a', 8.2, 0.3, 8.2, -13 + i * 8.7, 0, -9 + j * 8.7);
    const f = box(g, '#' + c.getHexString(), 7.6, 0.5, 7.6, -13 + i * 8.7, 0.05, -9 + j * 8.7);
    anim(f, (e) => { f.scale.y = 0.5 + Math.sin(e.t * 1.5 + i + j) * 0.08 * e.wind; });
  }
  if (hasB) { const b = buffalo(); g.add(mover(b, [[-14, 0.3, -13], [14, 0.3, -13], [14, 0.3, 13], [-14, 0.3, 13]], { speed: 1.2, loop: true })); }
  const p = person({ hat: 'douli', role: '農夫' }); g.add(mover(p, [[-14, 0.3, 4.4], [14, 0.3, 4.4]], { speed: 1.4, loop: false })); anim(p, (e) => walkPose(p, e.t * 6));
  return g;
}
export function windmills(n = 5) {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const w = new THREE.Group(); w.position.set(-20 + i * 10, 0, Math.sin(i) * 4); g.add(w);
    const t = mesh(new THREE.CylinderGeometry(0.35, 0.7, 24, 10).translate(0, 12, 0), '#f4f4f4'); w.add(t);
    const hub = new THREE.Group(); hub.position.set(0, 24, 0.8); w.add(hub); box(hub, '#eee', 1, 1, 2, 0, -0.5, -0.8);
    for (let k = 0; k < 3; k++) { const b = mesh(G.boxC, '#ffffff', 0.5, 10, 0.12, 0, 5, 0); b.geometry = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0); b.position.set(0, 0, 0); b.scale.set(0.6, 10, 0.15); const piv = new THREE.Group(); piv.rotation.z = k * 2.094; piv.add(b); hub.add(piv); }
    anim(hub, (e) => { hub.rotation.z += e.dt * (0.6 + e.wind * 2.4) * e.speed; });
  }
  return g;
}
export function lanterns(n = 10) {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.6, 1.6, 8, 1, true), new THREE.MeshStandardMaterial({ color: '#fff0c8', emissive: '#ffb347', emissiveIntensity: 1.4, side: THREE.DoubleSide, transparent: true, opacity: 0.95 }));
    const base = new THREE.Vector3(rnd(-10, 10), 0, rnd(-10, 10)); let y = rnd(0, 40);
    g.add(l);
    anim(l, (e) => { y += e.dt * 2.2 * e.speed; if (y > 45) y = 0; l.position.set(base.x + Math.sin(y * 0.2 + i) * 2 + y * e.wind * 0.6, y + 1, base.z + Math.cos(y * 0.15 + i) * 2); l.material.opacity = y > 38 ? (45 - y) / 7 : 0.95; l.rotation.y += e.dt; });
  }
  g.userData.sfx = 'lantern';
  return g;
}
export function waterfall() {
  const g = new THREE.Group();
  const cliff = sph(g, '#6a6a5a', 1, 0, 0, -6, G.sphLo); cliff.scale.set(30, 30, 14);
  const c = document.createElement('canvas'); c.width = 32; c.height = 128; const x = c.getContext('2d');
  for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(255,255,255,${rnd(0.3, 0.9)})`; x.fillRect(rnd(0, 32), rnd(0, 128), rnd(1, 4), rnd(10, 40)); }
  const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  const fall = new THREE.Mesh(new THREE.PlaneGeometry(5, 14), new THREE.MeshStandardMaterial({ map: tex, color: '#cdeefa', transparent: true, opacity: 0.85 }));
  fall.position.set(0, 7, 1.2); g.add(fall);
  anim(fall, (e) => { tex.offset.y += e.dt * 1.5 * e.speed; });
  const pool = cyl(g, '#4fa3c7', 6, 0.3, 0, 0, 5); pool.material = new THREE.MeshStandardMaterial({ color: '#4fa3c7', roughness: 0.15 });
  g.add(smoke(0, 0.5, 3, { color: '#ffffff', n: 16, size: 3, rise: 3, spread: 2.5, opacity: 0.4 }));
  return g;
}
export function school(name = '') {
  const g = new THREE.Group();
  box(g, '#e9e2d2', 26, 4, 7, 0, 0, 0); gable(g, '#3c3f44', 27, 2.4, 8, 0, 4, 0);
  for (let i = 0; i < 8; i++) box(g, '#4a6a7a', 1.6, 1.8, 0.1, -11 + i * 3.2, 1.2, 3.55);
  box(g, '#c9b48a', 26, 0.1, 14, 0, 0, 11);
  cyl(g, '#ccc', 0.1, 9, 11, 0, 14); const f = box(g, '#d22', 2, 1.3, 0.05, 12, 7.5, 14); anim(f, (e) => { f.rotation.y = Math.sin(e.t * 4) * 0.5 * (0.3 + e.wind); });
  if (name) sign(g, name.slice(0, 5), Math.min(5, name.length) * 0.8, 0.8, 0, 3, 3.6, 0, '#f4f1e6', '#222');
  for (let i = 0; i < 6; i++) { const p = person({ role: '學生', cloth: '#f4f4f4', pants: '#1f2f5a' }); g.add(mover(p, [[-10 + i * 3, 0, 9], [-10 + i * 3, 0, 16], [-6 + i * 3, 0, 16]], { speed: 2.2, loop: true })); anim(p, (e) => walkPose(p, e.t * 8 + i)); }
  return g;
}
export function bamboo() { const g = new THREE.Group(); for (let i = 0; i < 26; i++) { const t = tree('bamboo', rnd(0.8, 1.2)); t.position.set(rnd(-14, 14), 0, rnd(-12, 12)); g.add(t); } const h = house({ style: 'brick' }); h.position.set(0, 0, 14); g.add(h); return g; }
export function forest() { const g = new THREE.Group(); for (let i = 0; i < 30; i++) { const t = tree(pick(['conifer', 'conifer', 'round']), rnd(1, 1.8)); t.position.set(rnd(-15, 15), 0, rnd(-14, 14)); g.add(t); } return g; }
export function lumber() {
  const g = new THREE.Group();
  for (let i = 0; i < 12; i++) { const l = cyl(g, '#8a5a32', 0.6, 9, -6, 0.6 + (i % 4) * 1.1, -6 + Math.floor(i / 4) * 1.3 + (i % 4) * 0.3); l.rotation.z = Math.PI / 2; }
  const shed = new THREE.Group(); shed.position.set(6, 0, 0); g.add(shed); box(shed, '#6a4a2e', 10, 4, 8, 0, 0, 0); gable(shed, '#4a4440', 11, 2.4, 9, 0, 4, 0);
  const saw = mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.1, 20), '#bbb'); saw.rotation.x = Math.PI / 2; saw.position.set(6, 2, 5); g.add(saw); anim(saw, (e) => { saw.rotation.y += e.dt * 12 * e.speed; });
  g.add(railLine(40, 12, true, '#6a4a2a'));
  return g;
}
export function saltPans() {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) { const p = box(g, '#cfe6ee', 6, 0.2, 6, -13 + i * 6.5, 0, -10 + j * 6.5); p.material = new THREE.MeshStandardMaterial({ color: '#d8ecf2', roughness: 0.1, metalness: 0.2 }); }
  for (let i = 0; i < 8; i++) cone(g, '#ffffff', 1.4, 2, -12 + i * 3.4, 0, 16);
  for (let i = 0; i < 3; i++) { const p = person({ hat: 'douli', role: '鹽工' }); p.position.set(-8 + i * 7, 0.2, 13); g.add(p); anim(p, (e) => { p.userData.limbs.armL.rotation.x = -1 + Math.sin(e.t * 3 + i) * 0.5; p.userData.limbs.armR.rotation.x = -1 + Math.sin(e.t * 3 + i) * 0.5; }); }
  return g;
}
export function oysterRacks() {
  const g = new THREE.Group();
  box(g, '#8f8a78', 40, 0.1, 30, 0, 0, 0);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 8; j++) cyl(g, '#d8d0b8', 0.12, 1.6, -15 + j * 4.2, 0, -12 + i * 3.6);
  for (let i = 0; i < 6; i++) box(g, '#c9c0a8', 30, 0.15, 0.15, 0, 1.4, -12 + i * 3.6);
  // 牛車採蚵
  for (let k = 0; k < 2; k++) { const t = new THREE.Group(); const b = buffalo(); t.add(b); const c = cart('#b9b2a0'); c.position.x = -2.6; t.add(c); const p = person({ hat: 'douli', role: '蚵農' }); p.position.set(-2.6, 1.2, 0); t.add(p); g.add(mover(t, [[-18, 0.1, -16 + k * 30], [18, 0.1, -16 + k * 30]], { speed: 1.6, loop: false })); }
  return g;
}
export function flowers(color) { const g = new THREE.Group(); for (let i = 0; i < 26; i++) { const t = tree('blossom', rnd(0.9, 1.4)); t.position.set(rnd(-15, 15), 0, rnd(-13, 13)); if (color) t.children[1].material = mat(color); g.add(t); } return g; }
export function orchard() { const g = new THREE.Group(); for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { const t = tree('fruit', 1.1); t.position.set(-12 + i * 6, 0, -12 + j * 6); g.add(t); } return g; }
export function tribal() {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) { const h = house({ style: i % 2 ? 'stone' : 'thatch', w: 6, d: 5 }); const a = i * 1.57; h.position.set(Math.cos(a) * 11, 0, Math.sin(a) * 11); h.rotation.y = -a + Math.PI / 2; g.add(h); }
  const totem = cyl(g, '#7a4a2a', 0.6, 7, 0, 0, -4); void totem; for (let i = 0; i < 3; i++) box(g, pick(['#c0392b', '#f1c40f', '#111']), 1.4, 0.5, 1.4, 0, 2 + i * 1.8, -4);
  const fire = new THREE.PointLight('#ff7a2a', 10, 14); fire.position.set(0, 1.5, 3); g.add(fire); cone(g, '#ff8a2a', 0.8, 1.6, 0, 0, 3).material = new THREE.MeshStandardMaterial({ color: '#ff8a2a', emissive: '#ff5a00', emissiveIntensity: 1.5 });
  anim(fire, (e) => { fire.intensity = (8 + Math.random() * 4) * e.fire; });
  g.add(smoke(0, 1.8, 3, { color: '#bbbbbb', n: 14, size: 2.5, rise: 7, spread: 0.6 }));
  for (let i = 0; i < 6; i++) { const p = person({ role: '族人', cloth: pick(['#c0392b', '#111', '#f1c40f']) }); const a = i * 1.05; g.add(p); anim(p, (e) => { const b = a + e.t * 0.6 * e.speed; p.position.set(Math.cos(b) * 5, 0, 3 + Math.sin(b) * 5); p.rotation.y = -b; walkPose(p, e.t * 7, 0.4); p.userData.limbs.armL.rotation.z = 0.8; p.userData.limbs.armR.rotation.z = -0.8; }); }
  return g;
}
export function waterwheel() {
  const g = new THREE.Group();
  const w = new THREE.Group(); w.position.set(0, 4, 0); g.add(w);
  const rim = mesh(new THREE.TorusGeometry(4, 0.2, 6, 24), '#6a4a2a'); w.add(rim);
  for (let i = 0; i < 12; i++) { const p = mesh(G.boxC, '#7a5a3a', 0.4, 1.4, 1.6, Math.cos(i * 0.5236) * 4, Math.sin(i * 0.5236) * 4, 0); p.rotation.z = i * 0.5236; w.add(p); const s = mesh(G.boxC, '#5a3a22', 0.15, 8, 0.15, 0, 0, 0); s.rotation.z = i * 0.5236; w.add(s); }
  anim(w, (e) => { w.rotation.z -= e.dt * 0.9 * e.speed; });
  const h = house({ style: 'brick', w: 6, d: 6 }); h.position.set(-6, 0, 0); g.add(h);
  return g;
}
export function warehouse(label = '') {
  const g = new THREE.Group(); box(g, BRICK, 20, 6, 12, 0, 0, 0); gable(g, '#4a4440', 21, 3, 13, 0, 6, 0);
  for (let i = 0; i < 4; i++) box(g, '#3a2a22', 2.4, 3.6, 0.2, -7 + i * 4.6, 0, 6.05);
  cyl(g, BRICK, 1, 16, 12, 0, -4); g.add(smoke(12, 16, -4, { color: '#aaa', n: 18, size: 3.5, rise: 12, spread: 1 }));
  for (let i = 0; i < 6; i++) { const b = cyl(g, '#7a4a2a', 0.8, 1.8, -8 + i * 2, 0, 9); b.rotation.x = Math.PI / 2; b.position.y = 0.8; }
  if (label) sign(g, label.slice(0, 4), Math.min(4, label.length), 1.1, 0, 4.4, 6.15, 0);
  return g;
}
export function sugarFactory() {
  const g = warehouse('糖廠');
  const cane = new THREE.Group(); cane.position.z = 18; g.add(cane); cane.add(railLine(60, 0, true, '#8a6a2a'));
  for (let i = 0; i < 20; i++) box(g, '#7fa64a', 0.5, rnd(3, 5), 0.5, -18 + i * 1.8 + rnd(-0.4, 0.4), 0, 24 + rnd(-1, 1));
  return g;
}
export function tobaccoBarn() {
  const g = new THREE.Group(); box(g, '#d9c9a8', 8, 9, 7, 0, 0, 0); gable(g, '#4a4440', 9, 2.6, 8, 0, 9, 0); box(g, '#d9c9a8', 4, 1.8, 7.4, 0, 11, 0); gable(g, '#4a4440', 5, 1.4, 8, 0, 12.8, 0);
  const s = sanheyuan(); s.position.set(0, 0, 14); s.scale.setScalar(0.8); g.add(s);
  return g;
}
export function umbrellas() {
  const g = new THREE.Group();
  for (let i = 0; i < 9; i++) { const u = new THREE.Group(); u.position.set(-12 + (i % 5) * 6, 0.4, -4 + Math.floor(i / 5) * 8); g.add(u); const c = mesh(new THREE.ConeGeometry(2.2, 0.9, 16).translate(0, 0.45, 0), pick(['#d93b2b', '#e8a23a', '#3a7ab9', '#e6dcc4', '#c4507a'])); c.rotation.x = -1.1; u.add(c); anim(u, (e) => { u.rotation.y += e.dt * 0.4 * e.speed; }); }
  const shop = shophouse({ style: 'qing', w: 8, d: 7 }); shop.position.set(0, 0, -14); g.add(shop);
  return g;
}
export function dyeCloth() {
  const g = new THREE.Group();
  for (let i = 0; i < 6; i++) { box(g, '#5a3a22', 0.2, 6, 0.2, -12 + i * 5, 0, -3); box(g, '#5a3a22', 0.2, 6, 0.2, -12 + i * 5, 0, 3); }
  for (let i = 0; i < 5; i++) { const c = mesh(G.box, pick(['#1f3f7a', '#2a5aa0', '#3a6ab5', '#e6e2d8']), 4.6, 4.6, 0.05, -9.5 + i * 5, 1.2, 0); g.add(c); anim(c, (e) => { c.rotation.x = Math.sin(e.t * 2 + i) * 0.25 * (0.3 + e.wind); }); }
  return g;
}
export function church() {
  const g = new THREE.Group(); box(g, '#e8e0cf', 10, 7, 16, 0, 0, 0); gable(g, '#a8432c', 11, 4, 17, 0, 7, 0).rotation.y = Math.PI / 2;
  box(g, '#e8e0cf', 4, 14, 4, 0, 0, 9); cone(g, '#a8432c', 2.6, 6, 0, 14, 9, G.cone4); box(g, '#ccc', 0.3, 2, 0.3, 0, 20, 9); box(g, '#ccc', 1.4, 0.3, 0.3, 0, 21, 9);
  return g;
}
export function mansion() {
  const g = new THREE.Group(); box(g, BRICK, 18, 9, 12, 0, 0, 0);
  for (let f = 0; f < 2; f++) for (let i = 0; i < 6; i++) { const a = mesh(new THREE.TorusGeometry(1.1, 0.25, 6, 12, Math.PI), '#f4ead2'); a.position.set(-7.5 + i * 3, f * 4.5 + 2.6, 6.1); g.add(a); box(g, '#f4ead2', 0.5, 4.5, 0.5, -9 + i * 3, f * 4.5, 6.1); }
  box(g, '#8a4a30', 19, 0.6, 13, 0, 9, 0); gable(g, '#7a3a28', 18, 3, 12, 0, 9.6, 0);
  return g;
}
export function bunker() {
  const g = new THREE.Group();
  const d = sph(g, '#8a8a7a', 6, 0, 0, 0, G.sphLo); d.scale.set(12, 6, 10);
  box(g, '#222', 4, 0.8, 0.5, 0, 2, 4.9);
  const gun = cyl(g, '#3a3f32', 0.3, 6, 0, 2.4, 4); gun.rotation.x = Math.PI / 2;
  anim(gun, (e) => { gun.rotation.z = Math.sin(e.t * 0.4) * 0.4; });
  box(g, '#3a3530', 5, 4, 3, -10, 0, 2); box(g, '#111', 3, 3, 0.3, -10, 0, 3.6);
  cyl(g, '#ccc', 0.1, 9, 8, 0, 3); const f = box(g, '#d22', 2, 1.3, 0.05, 9, 7.5, 3); anim(f, (e) => { f.rotation.y = Math.sin(e.t * 4) * 0.5 * (0.3 + e.wind); });
  for (let i = 0; i < 2; i++) { const p = person({ role: '衛兵', cloth: '#4a5a3a', pants: '#4a5a3a', hat: 'cap' }); g.add(mover(p, [[-6, 0, 9 + i * 3], [8, 0, 9 + i * 3]], { speed: 1.5, loop: false })); anim(p, (e) => walkPose(p, e.t * 6)); }
  return g;
}
export function theater(name = '戲院') {
  const g = new THREE.Group(); box(g, '#e6d6b8', 16, 10, 14, 0, 0, 0); box(g, '#e6d6b8', 16, 3, 0.6, 0, 10, 6.8);
  const m = sign(g, name.slice(0, 4), Math.min(4, name.length) * 1.4, 1.6, 0, 8, 7.2, 0, '#1d3f6e', '#ffe48a'); void m;
  for (let i = 0; i < 4; i++) box(g, pick(['#d33', '#e8a23a', '#3a7ab9']), 2.6, 3.4, 0.1, -5.4 + i * 3.6, 2, 7.05);
  return g;
}
export function rocks() {
  const g = new THREE.Group();
  for (let i = 0; i < 12; i++) {
    const r = new THREE.Group(); r.position.set(rnd(-14, 14), 0, rnd(-12, 12)); g.add(r);
    const h = rnd(1.5, 4); cyl(r, '#b8a27a', rnd(0.4, 0.8), h, 0, 0, 0); const top = sph(r, pick(['#a8875a', '#c4a472', '#9a7a52']), rnd(1.2, 2.2), 0, h + 0.8, 0, G.sphLo); top.scale.y *= 0.7;
  }
  // 女王頭
  const q = new THREE.Group(); q.position.set(0, 0, 0); g.add(q); cyl(q, '#b8a27a', 0.6, 4, 0, 0, 0); const head = sph(q, '#a8875a', 1.6, 0.4, 5, 0, G.sphLo); head.scale.set(1.6, 2.6, 1.2); head.rotation.z = -0.4;
  return g;
}
export function market({ night = false } = {}) {
  const g = new THREE.Group();
  for (let i = 0; i < 10; i++) {
    const s = new THREE.Group(); s.position.set(-13 + (i % 5) * 6.5, 0, i < 5 ? -4 : 4); s.rotation.y = i < 5 ? 0 : Math.PI; g.add(s);
    box(s, '#8a6a4a', 4, 1, 2, 0, 0, 0); const c = pick(['#d93b2b', '#e8a23a', '#3a7ab9', '#2a9a6a', '#f4f1e6']);
    for (const x of [-1.9, 1.9]) box(s, '#666', 0.1, 3, 0.1, x, 0, -0.9);
    const aw = box(s, c, 4.4, 0.2, 3, 0, 3, 0); aw.rotation.x = 0.2;
    for (let k = 0; k < 4; k++) sph(s, pick(['#e74c3c', '#f1c40f', '#27ae60', '#e67e22', '#ecf0f1']), 0.3, -1.4 + k * 0.9, 1.3, 0);
    if (night) { const L = sph(s, '#ffcc66', 0.3, 0, 2.6, 0.6); L.material = new THREE.MeshStandardMaterial({ color: '#ffcc66', emissive: '#ffaa33', emissiveIntensity: 2 }); }
    const v = person({ role: '攤販' }); v.position.set(0, 0, -1.6); s.add(v); anim(v, (e) => { v.userData.limbs.armR.rotation.x = -0.8 + Math.sin(e.t * 3 + i) * 0.5; });
  }
  g.add(smoke(0, 1.5, 0, { color: '#eeeeee', n: 14, size: 2, rise: 5, spread: 3, opacity: 0.3 }));
  return g;
}
export function museum(name = '') {
  const g = new THREE.Group(); box(g, '#e8e6e0', 18, 7, 12, 0, 0, 0);
  const glass = box(g, '#9ec5d8', 16, 5, 0.2, 0, 0.8, 6.05); glass.material = new THREE.MeshStandardMaterial({ color: '#9ec5d8', roughness: 0.05, metalness: 0.5 });
  box(g, '#555', 19, 0.6, 13, 0, 7, 0); box(g, '#c9c2b4', 24, 0.15, 10, 0, 0, 12);
  if (name) sign(g, name.slice(0, 6), Math.min(6, name.length) * 0.9, 0.9, 0, 6.2, 6.2, 0, '#2a3a4a', '#fff');
  return g;
}
export function monument(name = '') {
  const g = new THREE.Group(); box(g, '#b8b0a2', 8, 0.6, 8, 0, 0, 0); box(g, '#9a958a', 1.6, 7, 1.6, 0, 0.6, 0); cone(g, '#9a958a', 1.2, 1.4, 0, 7.6, 0, G.cone4);
  if (name) sign(g, name.slice(0, 5), 0.9, Math.min(5, name.length) * 0.9, 0, 4, 0.82, 0, '#5a564e', '#f4ead2', true);
  for (let i = 0; i < 4; i++) { const t = tree('round', 1); t.position.set(Math.cos(i * 1.57) * 7, 0, Math.sin(i * 1.57) * 7); g.add(t); }
  return g;
}
export function dam() {
  const g = new THREE.Group(); const d = box(g, '#bdb8ac', 30, 12, 4, 0, 0, 0); void d;
  const water = box(g, '#3f8fb5', 30, 10, 20, 0, 0, -12); water.material = new THREE.MeshStandardMaterial({ color: '#3f8fb5', roughness: 0.15 });
  for (let i = 0; i < 4; i++) box(g, '#888', 1.6, 2, 4.4, -9 + i * 6, 12, 0);
  return g;
}
export function procession() {
  const g = new THREE.Group();
  const sedan = new THREE.Group(); box(sedan, '#c8402e', 2, 2.4, 2, 0, 1.2, 0); gable(sedan, '#e8b32a', 2.6, 1, 2.6, 0, 3.6, 0);
  for (const z of [-0.9, 0.9]) { const p = box(sedan, '#7a4a2a', 6, 0.2, 0.2, 0, 1.6, z); void p; }
  for (const [x, z] of [[-2.5, -1.2], [2.5, -1.2], [-2.5, 1.2], [2.5, 1.2]]) { const p = person({ role: '轎班', cloth: '#f1c40f' }); p.position.set(x, 0, z); sedan.add(p); anim(p, (e) => walkPose(p, e.t * 7)); }
  g.add(mover(sedan, [[-30, 0, 0], [30, 0, 0]], { speed: 2, loop: false }));
  for (let i = 0; i < 10; i++) { const p = person({ role: '陣頭', cloth: pick(['#c0392b', '#f1c40f', '#2980b9']) }); g.add(mover(p, [[-34 + i * 1.5, 0, (i % 2 ? 2.5 : -2.5)], [26 + i * 1.5, 0, (i % 2 ? 2.5 : -2.5)]], { speed: 2, loop: false })); anim(p, (e) => { walkPose(p, e.t * 7 + i); p.position.y = Math.abs(Math.sin(e.t * 5 + i)) * 0.4; }); }
  // 鞭炮煙
  g.add(smoke(0, 0.5, 4, { color: '#dddddd', n: 20, size: 3, rise: 5, spread: 4 }));
  g.userData.sfx = 'drum';
  return g;
}
export function fireworks() {
  const g = new THREE.Group(); const n = 120; const geo = new THREE.BufferGeometry(); const pos = new Float32Array(n * 3); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({ color: '#ffd86a', size: 1.6, map: dotTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const pts = new THREE.Points(geo, m); pts.frustumCulled = false; g.add(pts); const vel = []; let t0 = 0;
  const burst = () => { const c = new THREE.Vector3(rnd(-8, 8), rnd(14, 22), rnd(-6, 6)); m.color.setHSL(Math.random(), 0.9, 0.65); for (let i = 0; i < n; i++) { pos[i * 3] = c.x; pos[i * 3 + 1] = c.y; pos[i * 3 + 2] = c.z; const v = new THREE.Vector3().randomDirection().multiplyScalar(rnd(4, 9)); vel[i] = v; } };
  burst();
  anim(g, (e) => { t0 += e.dt * e.speed; if (t0 > 2.2) { t0 = 0; burst(); } for (let i = 0; i < n; i++) { vel[i].y -= e.dt * 6; pos[i * 3] += vel[i].x * e.dt; pos[i * 3 + 1] += vel[i].y * e.dt; pos[i * 3 + 2] += vel[i].z * e.dt; } m.opacity = 1 - t0 / 2.2; geo.attributes.position.needsUpdate = true; });
  for (let i = 0; i < 3; i++) { const h = shophouse({ style: 'qing' }); h.position.set(-8 + i * 8, 0, -10); g.add(h); }
  g.userData.sfx = 'firework';
  return g;
}
export function glowSea() {
  const g = new THREE.Group(); const n = 260; const geo = new THREE.BufferGeometry(); const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { pos[i * 3] = rnd(-18, 18); pos[i * 3 + 1] = 0.3; pos[i * 3 + 2] = rnd(-26, -10); }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({ color: '#4fd8ff', size: 1.2, map: dotTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const p = new THREE.Points(geo, m); g.add(p); anim(p, (e) => { m.opacity = (e.night ? 0.9 : 0.35) * (0.6 + Math.sin(e.t * 3) * 0.4); });
  const rocksG = rocks(); rocksG.scale.setScalar(0.6); rocksG.position.z = 10; g.add(rocksG);
  return g;
}
export function wetland() {
  const g = new THREE.Group(); const mud = box(g, '#8c8372', 40, 0.2, 30, 0, 0, 0); mud.material = new THREE.MeshStandardMaterial({ color: '#8c8372', roughness: 0.2, metalness: 0.3 });
  box(g, '#6b4a2e', 2.4, 1, 30, 0, 0, 0); for (let i = 0; i < 12; i++) cyl(g, '#5a3a22', 0.12, 2.2, (i % 2 ? 1.2 : -1.2), 0, -14 + Math.floor(i / 2) * 5);
  for (let i = 0; i < 18; i++) { const c = box(g, '#c0392b', 0.4, 0.2, 0.3, rnd(-18, 18), 0.25, rnd(-14, 14)); anim(c, (e) => { c.position.x += Math.sin(e.t * 2 + i) * e.dt * 0.6; }); }
  const w = windmills(4); w.position.z = -24; g.add(w);
  for (let i = 0; i < 5; i++) { const p = person({ role: '遊客' }); g.add(mover(p, [[0, 1, -14 + i * 2], [0, 1, 14]], { speed: 1.5, loop: false })); anim(p, (e) => walkPose(p, e.t * 6 + i)); }
  return g;
}
export function plaza() { const g = new THREE.Group(); box(g, '#cfc5b0', 24, 0.15, 20, 0, 0, 0); const t = tree('banyan', 1.6); g.add(t); for (let i = 0; i < 4; i++) box(g, '#7a5a3a', 2.4, 0.5, 0.6, Math.cos(i * 1.57) * 6, 0.4, Math.sin(i * 1.57) * 6); return g; }
export function trailSteps() {
  const g = new THREE.Group(); for (let i = 0; i < 14; i++) box(g, '#a8a090', 3, 0.5 + i * 0.6, 2, 0, 0, 14 - i * 2);
  for (let i = 0; i < 10; i++) { const t = tree(pick(['round', 'conifer']), 1.2); t.position.set(i % 2 ? 5 : -5, i * 0.6, 14 - i * 3); g.add(t); }
  const p = person({ role: '旅人', hat: 'douli' }); g.add(mover(p, [[0, 1, 14], [0, 9, -12]], { speed: 1, loop: false })); anim(p, (e) => walkPose(p, e.t * 5));
  return g;
}
export function workshop(name = '') {
  const g = shophouse({ style: 'qing', w: 9, d: 8 });
  for (let i = 0; i < 5; i++) { const s = new THREE.Group(); s.position.set(-4 + i * 2, 0, 7); g.add(s); cyl(s, '#8a5a32', 0.5, 1.6, 0, 0, 0); sph(s, '#9a6a3a', 0.5, 0, 2, 0); }
  const p = person({ role: '師傅', cloth: '#6b4a32' }); p.position.set(0, 0, 8.6); p.rotation.y = Math.PI; g.add(p); anim(p, (e) => { p.userData.limbs.armR.rotation.x = -1.4 + Math.sin(e.t * 9) * 0.4; });
  if (name) sign(g, name.slice(0, 4), Math.min(4, name.length), 0.9, 0, 2.6, 4.7, 0);
  return g;
}

// ---------- 擴充地標 ----------
export function stiltHouses() {
  const g = new THREE.Group();
  const water = box(g, '#3d8fb0', 40, 0.3, 10, 0, 0, 8); water.material = new THREE.MeshStandardMaterial({ color: '#3d8fb0', roughness: 0.15 });
  for (let i = 0; i < 6; i++) {
    const h = new THREE.Group(); h.position.set(-15 + i * 6, 0, 4); g.add(h);
    for (const [x, z] of [[-2, 0], [2, 0], [-2, 6], [2, 6]]) cyl(h, '#8a8578', 0.25, 4, x, 0, z);
    box(h, pick(['#b5583a', '#9b968b', '#c46a48']), 5, 3.4, 7, 0, 4, 3); gable(h, '#6e6b66', 5.6, 1.6, 7.6, 0, 7.4, 3).rotation.y = Math.PI / 2;
  }
  return g;
}
export function farmRows(color = '#4f8a3a', dot = '#d9343a') {
  const g = new THREE.Group();
  for (let i = 0; i < 9; i++) { box(g, '#7a5a3a', 30, 0.6, 1.6, 0, 0, -12 + i * 3); for (let x = -14; x <= 14; x += 1.4) { sph(g, color, 0.5, x, 0.8, -12 + i * 3, G.sphLo); if (Math.random() < 0.4) sph(g, dot, 0.18, x + 0.2, 1.1, -12 + i * 3 + 0.3); } }
  const shed = new THREE.Group(); shed.position.set(0, 0, 18); g.add(shed); box(shed, '#e8e8e8', 30, 0.1, 8, 0, 3, 0); for (const x of [-14, 0, 14]) box(shed, '#aaa', 0.2, 3, 0.2, x, 0, 0);
  for (let i = 0; i < 3; i++) { const p = person({ hat: 'douli', role: '農夫' }); p.position.set(-8 + i * 8, 0, -10 + i * 6); g.add(p); anim(p, (e) => { p.userData.limbs.hip.rotation.x = 0.6 + Math.sin(e.t * 2 + i) * 0.15; }); }
  return g;
}
export function treeTunnel() {
  const g = new THREE.Group(); box(g, '#555', 8, 0.1, 44, 0, 0, 0);
  for (let i = 0; i < 12; i++) for (const s of [-1, 1]) { const t = tree('round', 1.7); t.position.set(s * 5.5, 0, -21 + i * 3.8); t.rotation.z = -s * 0.15; g.add(t); }
  const c = car('#f1c40f'); g.add(mover(c, [[1.6, 0, -24], [1.6, 0, 24]], { speed: 7, loop: false }));
  return g;
}
export function bikes() {
  const g = new THREE.Group(); box(g, '#666', 6, 0.1, 50, 0, 0, 0);
  const rf = riceFields({ buffalo: false }); rf.position.x = -22; g.add(rf); const rf2 = riceFields({ color: '#c9b03a', buffalo: false }); rf2.position.x = 22; g.add(rf2);
  for (let i = 0; i < 5; i++) {
    const b = new THREE.Group();
    for (const z of [-0.8, 0.8]) { const w = mesh(G.torus, '#222', 1.4, 1.4, 1.4, 0, 0.7, z); w.rotation.y = 0; b.add(w); anim(w, (e) => { w.rotation.z -= e.dt * 6 * e.speed; }); }
    box(b, pick(['#e74c3c', '#3498db', '#f1c40f']), 0.1, 0.1, 1.6, 0, 0.9, 0);
    const p = person({ role: '騎士' }); p.position.set(0, 0.2, 0); p.scale.setScalar(1.1); p.rotation.y = Math.PI / 2; b.add(p);
    b.rotation.y = 0; g.add(mover(b, [[i % 2 ? 1.4 : -1.4, 0, -24 + i * 8], [i % 2 ? 1.4 : -1.4, 0, 24]], { speed: 4, loop: false, face: false }));
    anim(p, (e) => walkPose(p, e.t * 6, 0.5));
  }
  return g;
}
export function beach() {
  const g = new THREE.Group(); box(g, '#e8d9a8', 40, 0.15, 24, 0, 0, 0);
  for (let i = 0; i < 8; i++) { const u = new THREE.Group(); u.position.set(-16 + i * 4.5, 0, rnd(-6, 6)); g.add(u); cyl(u, '#eee', 0.08, 3, 0, 0, 0); const c = cone(u, pick(['#e74c3c', '#f1c40f', '#3498db', '#2ecc71']), 1.8, 0.9, 0, 2.8, 0); void c; box(u, '#fff', 1, 0.2, 2, 1.2, 0.2, 0); }
  for (let i = 0; i < 10; i++) { const p = person({ role: '遊客', cloth: pick(['#e74c3c', '#3498db', '#f39c12']) }); g.add(p); const x0 = rnd(-18, 18); anim(p, (e) => { p.position.set(x0 + Math.sin(e.t * 0.3 + i) * 3, 0, -10 + Math.sin(e.t * 0.5 + i) * 2); walkPose(p, e.t * 5 + i); p.rotation.y = Math.cos(e.t * 0.3 + i) > 0 ? Math.PI / 2 : -Math.PI / 2; }); }
  return g;
}
export function cats() {
  const g = new THREE.Group();
  for (let i = 0; i < 14; i++) {
    const c = new THREE.Group(); const col = pick(['#f0a050', '#333', '#eee', '#999', '#c08050']);
    box(c, col, 0.9, 0.5, 0.45, 0, 0.3, 0); sph(c, col, 0.3, 0.5, 0.85, 0); cone(c, col, 0.1, 0.25, 0.42, 1.05, 0.12); cone(c, col, 0.1, 0.25, 0.42, 1.05, -0.12);
    const tail = box(c, col, 0.08, 0.7, 0.08, -0.45, 0.5, 0); anim(tail, (e) => { tail.rotation.z = Math.sin(e.t * 3 + i) * 0.5; });
    c.scale.setScalar(1.6); g.add(i % 3 ? mover(c, [[rnd(-14, 14), 0, rnd(-12, 12)], [rnd(-14, 14), 0, rnd(-12, 12)]], { speed: 1, loop: false }) : c);
    if (!(i % 3)) c.position.set(rnd(-14, 14), 0, rnd(-12, 12));
  }
  for (let i = 0; i < 3; i++) { const h = house({ style: 'brick' }); h.position.set(-12 + i * 12, 0, -14); g.add(h); }
  return g;
}
export function flame() {
  const g = new THREE.Group(); box(g, '#7a7468', 10, 0.6, 10, 0, 0, 0);
  for (let i = 0; i < 5; i++) { const f = cone(g, '#ff9a2a', 0.6, 2, rnd(-2, 2), 0.6, rnd(-2, 2)); f.material = new THREE.MeshStandardMaterial({ color: '#ffb040', emissive: '#ff6a00', emissiveIntensity: 2, transparent: true, opacity: 0.85 }); anim(f, (e) => { f.scale.y = 2 * (0.7 + Math.random() * 0.6) * e.fire; }); }
  const L = new THREE.PointLight('#ff7a2a', 12, 16); L.position.y = 2; g.add(L); anim(L, (e) => { L.intensity = (10 + Math.random() * 4) * e.fire; });
  return g;
}
export function birds(n = 16) {
  const g = new THREE.Group(); const w = wetland(); g.add(w);
  for (let i = 0; i < n; i++) {
    const b = new THREE.Group(); box(b, '#f4f4f4', 0.8, 0.3, 0.3, 0, 0, 0);
    const l = box(b, '#eee', 0.4, 0.06, 1.2, 0, 0.1, 0.6), r = box(b, '#eee', 0.4, 0.06, 1.2, 0, 0.1, -0.6);
    const R = rnd(10, 20), h = rnd(10, 18), sp = rnd(0.3, 0.6), ph = rnd(0, 6);
    anim(b, (e) => { const a = ph + e.t * sp * e.speed; b.position.set(Math.cos(a) * R, h + Math.sin(a * 2) * 2, Math.sin(a) * R); b.rotation.y = -a; l.rotation.x = Math.sin(e.t * 10 + i) * 0.6; r.rotation.x = -Math.sin(e.t * 10 + i) * 0.6; });
    g.add(b);
  }
  return g;
}
export function settlers() {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) { const h = house({ style: 'thatch', w: 6, d: 5 }); h.position.set(-10 + i * 10, 0, -8); g.add(h); }
  for (let i = 0; i < 6; i++) box(g, '#7a5a3a', 6, 0.4, 6, -15 + (i % 3) * 7, 0, 4 + Math.floor(i / 3) * 7);
  for (let i = 0; i < 5; i++) { const t = new THREE.Group(); t.position.set(rnd(-14, 14), 0, rnd(16, 20)); cyl(t, '#6a4a2a', 0.4, 1, 0, 0, 0); g.add(t); }
  for (let i = 0; i < 4; i++) { const p = person({ hat: 'douli', role: '開墾先民', cloth: '#3b4a5a' }); p.position.set(-12 + i * 7, 0, 7); g.add(p); const hoe = box(p.userData.limbs.armR, '#6a4a2a', 0.1, 1.4, 0.1, 0, -1.4, 0.3); void hoe; anim(p, (e) => { p.userData.limbs.armR.rotation.x = -1.6 + Math.abs(Math.sin(e.t * 3 + i)) * 1.8; p.userData.limbs.armL.rotation.x = p.userData.limbs.armR.rotation.x; }); }
  const ox = buffalo(); g.add(mover(ox, [[-16, 0, 12], [16, 0, 12]], { speed: 1.2, loop: false }));
  return g;
}
export function ferryDock() {
  const g = new THREE.Group(); box(g, '#7a5a3a', 4, 0.6, 14, 0, 0, -6);
  for (let i = 0; i < 4; i++) cyl(g, '#5a3a22', 0.2, 2, i % 2 ? 2 : -2, 0, -12 + i * 3);
  const shop = shophouse({ style: 'qing', w: 7, d: 6 }); shop.position.set(-8, 0, 6); g.add(shop);
  for (let i = 0; i < 6; i++) box(g, '#8a6a4a', 1, 1, 1, 4 + (i % 3) * 1.2, (i > 2 ? 1 : 0), 4);
  const p = person({ role: '挑夫', hat: 'douli' }); g.add(mover(p, [[0, 0.6, -12], [0, 0.6, 4], [4, 0, 4]], { speed: 1.5, loop: false })); anim(p, (e) => walkPose(p, e.t * 6));
  return g;
}
export function scaffold() {
  const g = new THREE.Group(); box(g, '#cfc5b0', 14, 8, 10, 0, 0, 0);
  for (let x = -8; x <= 8; x += 2) for (let y = 0; y < 3; y++) { box(g, '#c9a24a', 0.15, 3, 0.15, x, y * 3, 5.6); box(g, '#c9a24a', 2, 0.15, 0.15, x + 1, y * 3 + 3, 5.6); }
  const cr = new THREE.Group(); cr.position.set(12, 0, -4); g.add(cr); box(cr, '#e0a020', 0.8, 18, 0.8, 0, 0, 0); const arm = new THREE.Group(); arm.position.y = 18; cr.add(arm); box(arm, '#e0a020', 16, 0.6, 0.6, -5, 0, 0); anim(arm, (e) => { arm.rotation.y = Math.sin(e.t * 0.25 * e.speed) * 1.4; });
  for (let i = 0; i < 3; i++) { const p = person({ role: '工人', hat: 'helmet', cloth: '#e67e22' }); p.position.set(-5 + i * 5, i * 3, 6.4); g.add(p); anim(p, (e) => { p.userData.limbs.armR.rotation.x = -1.5 + Math.sin(e.t * 8 + i) * 0.5; }); }
  return g;
}
export function nameStone(name = '') {
  const g = new THREE.Group(); box(g, '#b8b0a2', 10, 0.4, 8, 0, 0, 0);
  const st = sph(g, '#8a857a', 2.4, 0, 1.8, 0, G.sphLo); st.scale.set(5.2, 3.8, 1.8);
  if (name) sign(g, name.slice(0, 4), Math.min(4, name.length) * 0.9, 0.9, 0, 2, 0.95, 0, '#5a564e', '#ffe9a8');
  const t = tree('banyan', 1.3); t.position.set(-7, 0, -4); g.add(t);
  for (let i = 0; i < 3; i++) { const p = person({ role: '耆老', cloth: '#555' }); p.position.set(3 + i * 1.8, 0, 4); p.rotation.y = Math.PI; g.add(p); }
  return g;
}
