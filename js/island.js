// 全島 3D 地形：海岸線多邊形＋中央山脈高度場，加上 100 個城鎮標記
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/CSS2DRenderer.js';
import * as M from './models.js';

const K = 34; // 每經緯度的世界單位
const LON0 = 120.95, LAT0 = 23.7;
// 金門、馬祖在畫面上以「位置示意」平移靠近本島
const INSET = { 80: [119.45, 24.55], 100: [120.35, 25.75] };
export function project(lon, lat) { return new THREE.Vector3((lon - LON0) * K * 0.915, 0, -(lat - LAT0) * K); }
export function placePos(p) { const ll = INSET[p.id] || [p.lon, p.lat]; return project(ll[0], ll[1]); }

const COAST = [
  [121.54, 25.30], [121.62, 25.25], [121.75, 25.15], [121.87, 25.12], [122.00, 25.01], [121.86, 24.88], [121.83, 24.72],
  [121.87, 24.60], [121.80, 24.42], [121.70, 24.20], [121.62, 24.00], [121.55, 23.70], [121.48, 23.40], [121.40, 23.12],
  [121.27, 22.95], [121.17, 22.77], [121.02, 22.60], [120.90, 22.35], [120.87, 22.10], [120.85, 21.90], [120.74, 21.94],
  [120.70, 22.08], [120.62, 22.28], [120.58, 22.37], [120.45, 22.46], [120.32, 22.55], [120.27, 22.62], [120.20, 22.80],
  [120.15, 23.00], [120.08, 23.15], [120.13, 23.30], [120.15, 23.45], [120.18, 23.62], [120.25, 23.80], [120.32, 23.97],
  [120.42, 24.10], [120.52, 24.27], [120.62, 24.45], [120.72, 24.58], [120.85, 24.70], [120.93, 24.86], [121.03, 24.98],
  [121.18, 25.06], [121.32, 25.13], [121.40, 25.18], [121.45, 25.25],
];
const RIDGE = [[121.70, 24.95], [121.45, 24.55], [121.25, 24.20], [121.10, 23.85], [121.00, 23.50], [120.95, 23.15], [120.88, 22.75], [120.82, 22.35], [120.80, 22.05]];
const COAST_RIDGE = [[121.42, 23.95], [121.35, 23.55], [121.25, 23.20], [121.15, 22.95]]; // 海岸山脈
const ISLANDS = [ // 澎湖、小琉球、綠島、蘭嶼、金門、馬祖（示意）
  { c: [119.58, 23.57], r: 0.13, h: 0.6 }, { c: [119.52, 23.45], r: 0.06, h: 0.4 }, { c: [120.37, 22.34], r: 0.035, h: 0.6 },
  { c: [121.49, 22.66], r: 0.04, h: 1.5 }, { c: [121.55, 22.05], r: 0.06, h: 2.5 },
  { c: INSET[80], r: 0.12, h: 0.8 }, { c: INSET[100], r: 0.05, h: 1 },
];

function inPoly(x, y, poly) {
  let ins = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) ins = !ins;
  }
  return ins;
}
function segDist(px, py, line) {
  let best = 1e9;
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, ay] = line[i], [bx, by] = line[i + 1]; const dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(px - ax - t * dx, py - ay - t * dy));
  }
  return best;
}
function noise(x, y) { // 簡易值雜訊
  const h = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi; const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return h(xi, yi) * (1 - u) * (1 - v) + h(xi + 1, yi) * u * (1 - v) + h(xi, yi + 1) * (1 - u) * v + h(xi + 1, yi + 1) * u * v;
}
const fbm = (x, y) => noise(x, y) * 0.5 + noise(x * 2.1, y * 2.1) * 0.25 + noise(x * 4.3, y * 4.3) * 0.125;

export function heightAt(lon, lat) {
  let h = -1;
  const COASTW = COAST.concat([COAST[0]]);
  if (inPoly(lon, lat, COAST)) {
    const dc = segDist(lon, lat, COASTW);
    const dr = segDist(lon, lat, RIDGE), dcr = segDist(lon, lat, COAST_RIDGE);
    let m = Math.pow(Math.max(0, 1 - dr / 0.42), 1.6) * 13 + Math.pow(Math.max(0, 1 - dcr / 0.12), 1.4) * 4;
    m *= 0.7 + fbm(lon * 9, lat * 9) * 0.8;
    const plain = 0.25 + fbm(lon * 14, lat * 14) * 0.5;
    h = Math.min(1, dc / 0.05) * (plain + m);
  }
  for (const is of ISLANDS) { const d = Math.hypot(lon - is.c[0], lat - is.c[1]); if (d < is.r) h = Math.max(h, (1 - d / is.r) * is.h + 0.15 * fbm(lon * 30, lat * 30)); }
  return h;
}

export function buildIsland(places, ctx) {
  const root = new THREE.Group(); root.name = 'island';
  const ticks = [];
  // 地形網格
  const W = 150, H = 200, SEG_W = 180, SEG_H = 240;
  const geo = new THREE.PlaneGeometry(W, H, SEG_W, SEG_H).rotateX(-Math.PI / 2);
  geo.translate(-2, 0, 2);
  const pos = geo.attributes.position; const cols = new Float32Array(pos.count * 3); const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const lon = x / (K * 0.915) + LON0, lat = -z / K + LAT0;
    const h = heightAt(lon, lat);
    pos.setY(i, h < 0 ? -1.2 : h * 1.0);
    if (h < 0) c.set('#2c6f93');
    else if (h < 0.5) c.set('#9cb86a').lerp(new THREE.Color('#c9c08a'), Math.max(0, 0.5 - h));
    else if (h < 3) c.set('#7da35a').lerp(new THREE.Color('#9cb86a'), (3 - h) / 2.5);
    else if (h < 8) c.set('#4f7d45').lerp(new THREE.Color('#7da35a'), (8 - h) / 5);
    else if (h < 11) c.set('#7c7a6c').lerp(new THREE.Color('#4f7d45'), (11 - h) / 3);
    else c.set('#e8e8e2');
    cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3)); geo.computeVertexNormals();
  const land = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, flatShading: false }));
  land.receiveShadow = true; land.castShadow = true; root.add(land);

  // 海面
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#2a6f98', roughness: 0.25, metalness: 0.1, map: ctx.waterTex, transparent: true, opacity: 0.92 }));
  sea.position.y = -0.05; root.add(sea);
  // 金門、馬祖示意框
  for (const id of [80, 100]) {
    const p = project(...INSET[id]);
    const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(12, 0.01, 12)), new THREE.LineDashedMaterial({ color: '#ffffff', dashSize: 1, gapSize: 0.6, transparent: true, opacity: 0.6 }));
    frame.computeLineDistances(); frame.position.copy(p).setY(0.2); root.add(frame);
  }
  // 漂移的雲
  for (let i = 0; i < 14; i++) {
    const cl = new THREE.Group();
    for (let k = 0; k < 4; k++) { const s = M.mesh(M.G.sphLo, '#ffffff', 6 + Math.random() * 6, 3 + Math.random() * 2, 5 + Math.random() * 4, k * 4 - 6, 0, Math.random() * 3); s.material = new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, roughness: 1 }); s.castShadow = true; s.receiveShadow = false; cl.add(s); }
    cl.position.set(-90 + Math.random() * 180, 24 + Math.random() * 8, -100 + Math.random() * 200); root.add(cl);
    const sp = 0.6 + Math.random();
    ticks.push((e) => { cl.position.x += e.dt * sp * (0.4 + e.wind) * e.speed; if (cl.position.x > 110) cl.position.x = -110; });
  }
  // 沿岸航行的船
  const shipRoute = (lonlats) => lonlats.map(([lo, la]) => { const v = project(lo, la); return [v.x, -0.2, v.z]; });
  const routes = [
    [[119.9, 23.0], [119.9, 24.2], [120.6, 25.0], [121.3, 25.6], [122.3, 25.2], [122.2, 23.5], [121.6, 22.2], [120.4, 21.9]],
    [[120.2, 22.4], [119.5, 23.0], [119.6, 24.0], [120.3, 24.6]],
    [[121.9, 24.0], [122.4, 24.6], [122.0, 25.5]],
  ];
  routes.forEach((r, i) => { const b = M.boat(i === 0 ? 'ferry' : 'junk'); b.scale.setScalar(0.5); root.add(M.mover(b, shipRoute(r), { speed: 2 + i, bob: 0.05 })); });
  // 飛機
  const plane = new THREE.Group(); M.box(plane, '#f4f4f4', 4, 0.6, 0.6, 0, 0, 0); M.box(plane, '#f4f4f4', 0.8, 0.12, 5, 0, 0.2, 0); M.box(plane, '#2c6fbd', 0.6, 1, 0.1, -1.8, 0.4, 0); plane.scale.setScalar(0.7);
  root.add(plane); ticks.push((e) => { const a = e.t * 0.05 * e.speed; plane.position.set(Math.cos(a) * 70, 36, Math.sin(a) * 90); plane.rotation.y = -a - Math.PI / 2 + Math.PI; });

  // 城鎮標記
  const markers = [];
  const COLORS = { 大臺北: '#e8b04a', 桃竹苗: '#6cc3a0', 中部: '#e57a5a', 雲嘉南: '#d9a34a', 高屏: '#e86a8a', 宜花東: '#5aa8e0', 離島: '#9a8ae0' };
  const pinGeo = new THREE.CylinderGeometry(0.06, 0.06, 1, 6).translate(0, 0.5, 0); const headGeo = new THREE.SphereGeometry(0.42, 14, 10);
  for (const p of places) {
    const v = placePos(p); const ll = INSET[p.id] || [p.lon, p.lat];
    const h = Math.max(0.2, heightAt(ll[0], ll[1]));
    const g = new THREE.Group(); g.position.set(v.x, h, v.z);
    const pin = new THREE.Mesh(pinGeo, M.mat('#ffffff')); pin.scale.y = 2.2; g.add(pin);
    const head = new THREE.Mesh(headGeo, new THREE.MeshStandardMaterial({ color: COLORS[p.region], emissive: COLORS[p.region], emissiveIntensity: 0.35 }));
    head.position.y = 2.4; g.add(head); head.castShadow = true;
    const div = document.createElement('button'); div.className = 'pin'; div.textContent = p.name; div.style.setProperty('--c', COLORS[p.region]);
    div.addEventListener('click', (ev) => { ev.stopPropagation(); ctx.onPick(p); });
    div.addEventListener('pointerenter', () => ctx.onHover && ctx.onHover(p));
    const lab = new CSS2DObject(div); lab.position.y = 3.2; g.add(lab);
    g.userData = { place: p, head, label: div, base: h };
    head.userData.pick = { type: 'place', place: p };
    root.add(g); markers.push(g);
  }
  ticks.push((e) => { for (const m of markers) { const s = m.userData.active ? 1.5 + Math.sin(e.t * 4) * 0.2 : 1; m.userData.head.scale.setScalar(s); } });
  return { root, ticks, markers, COLORS };
}
