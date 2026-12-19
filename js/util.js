// 共用工具：亂數、材質快取、幾何輔助、主題與區域定義
import * as THREE from 'three';

export const THEMES = {
  port:   { name: '河港商埠', color: '#4fa3e0' },
  mine:   { name: '礦業山城', color: '#e0b84f' },
  tea:    { name: '茶鄉溪谷', color: '#6cc58f' },
  craft:  { name: '工藝職人', color: '#e8743b' },
  coast:  { name: '海岸漁村', color: '#43c7c7' },
  rail:   { name: '鐵道糖廠', color: '#b083e8' },
  spring: { name: '溫泉原鄉', color: '#ef6f8e' },
  temple: { name: '廟會信仰', color: '#e05252' },
  farm:   { name: '田園農鄉', color: '#a6cf4a' },
  fort:   { name: '城堡戰地', color: '#a9a9a9' },
};
export const REGIONS = {
  all: '全島', north: '北北基', tcm: '桃竹苗', central: '中彰投', cyn: '雲嘉南', kp: '高屏', east: '宜花東', isle: '離島',
};

// 可重現的亂數（每個地點固定種子，場景每次長得一樣）
export function rng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  const f = () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  f.range = (a, b) => a + (b - a) * f();
  f.int = (a, b) => Math.floor(f.range(a, b + 1));
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  return f;
}

const matCache = new Map();
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) {
    const m = new THREE.MeshStandardMaterial({ color, roughness: opts.rough ?? 0.85, metalness: opts.metal ?? 0, flatShading: opts.flat ?? false, ...(opts.emissive ? { emissive: opts.emissive, emissiveIntensity: opts.ei ?? 1 } : {}), ...(opts.transparent ? { transparent: true, opacity: opts.opacity ?? 0.6, depthWrite: false } : {}), side: opts.side ?? THREE.FrontSide });
    matCache.set(key, m);
  }
  return matCache.get(key);
}

const geoCache = new Map();
export function geo(key, make) {
  if (!geoCache.has(key)) geoCache.set(key, make());
  return geoCache.get(key);
}
export const G = {
  box: () => geo('box', () => new THREE.BoxGeometry(1, 1, 1)),
  cyl: (seg = 12) => geo('cyl' + seg, () => new THREE.CylinderGeometry(0.5, 0.5, 1, seg)),
  cone: (seg = 12) => geo('cone' + seg, () => new THREE.ConeGeometry(0.5, 1, seg)),
  sph: (seg = 12) => geo('sph' + seg, () => new THREE.SphereGeometry(0.5, seg, Math.max(6, seg * 0.75 | 0))),
  // 四坡屋頂（四角錐）
  hip: () => geo('hip', () => { const g = new THREE.ConeGeometry(0.7071, 1, 4, 1); g.rotateY(Math.PI / 4); return g; }),
  // 兩坡屋頂（三角柱）
  gable: () => geo('gable', () => {
    const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0, 1); s.lineTo(-0.5, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); g.translate(0, 0, -0.5); return g;
  }),
  // 燕尾翹脊屋頂（廟宇、閩南古厝）
  swallow: () => geo('swallow', () => {
    const s = new THREE.Shape();
    s.moveTo(-0.62, 0); s.lineTo(0.62, 0); s.quadraticCurveTo(0.2, 0.55, 0.06, 0.9);
    s.lineTo(-0.06, 0.9); s.quadraticCurveTo(-0.2, 0.55, -0.62, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); g.translate(0, 0, -0.5); g.rotateY(Math.PI / 2); return g;
  }),
  plane: () => geo('plane', () => { const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); return g; }),
  torus: () => geo('torus', () => new THREE.TorusGeometry(0.5, 0.08, 6, 20)),
};

// 快速建立網格
export function mesh(geometry, material, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, parent) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z); m.scale.set(sx, sy, sz);
  m.castShadow = true; m.receiveShadow = true;
  if (parent) parent.add(m);
  return m;
}
export function box(parent, color, x, y, z, sx, sy, sz, opts) { return mesh(G.box(), mat(color, opts), x, y, z, sx, sy, sz, parent); }
export function cyl(parent, color, x, y, z, r, h, opts, seg) { return mesh(G.cyl(seg), mat(color, opts), x, y, z, r * 2, h, r * 2, parent); }

// 中文數字年代 → 數字
export function lerp(a, b, t) { return a + (b - a) * t; }
export function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
export function smooth(t) { return t * t * (3 - 2 * t); }

// 經緯度投影到全島場景座標
export const PROJ = { lon0: 120.95, lat0: 23.75, k: 100 };
export function lonLatToXZ(lon, lat) {
  return [(lon - PROJ.lon0) * PROJ.k * Math.cos(23.7 * Math.PI / 180), -(lat - PROJ.lat0) * PROJ.k];
}

// 文字材質（招牌、匾額）
export function textTexture(text, { w = 256, h = 96, bg = '#7a1f12', fg = '#f6d27a', font = 'bold 56px "Noto Sans TC","Microsoft JhengHei",sans-serif', border = '#f6d27a' } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  if (border) { g.strokeStyle = border; g.lineWidth = 6; g.strokeRect(5, 5, w - 10, h - 10); }
  g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = parseInt(font.match(/(\d+)px/)[1], 10);
  while (g.measureText(text).width > w - 24 && size > 14) { size -= 4; g.font = font.replace(/\d+px/, size + 'px'); }
  g.fillText(text, w / 2, h / 2 + 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export function disposeTree(obj) {
  obj.traverse((o) => {
    if (o.geometry && !o.geometry.userData.shared && ![...geoCache.values()].includes(o.geometry)) o.geometry.dispose();
    if (o.material) {
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      ms.forEach((m) => { if (![...matCache.values()].includes(m)) { m.map?.dispose(); m.dispose(); } });
    }
  });
}
