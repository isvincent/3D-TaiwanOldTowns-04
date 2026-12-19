// 主程式：渲染器、鏡頭、全島／城鎮切換、自動與手動導覽、互動、PWA
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/CSS2DRenderer.js';
import { buildIsland, placePos } from './island.js';
import { buildTown } from './town.js';
import { audio } from './audio.js';
import { G as sharedGeos } from './models.js';

const $ = (s) => document.querySelector(s);
const gsap = () => window.gsap;
const isMobile = matchMedia('(max-width: 860px)').matches || /Mobi|Android/i.test(navigator.userAgent);

// ---------- 渲染器與場景 ----------
const canvas = $('#gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, isMobile ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const labelRenderer = new CSS2DRenderer({ element: $('#labels') });
labelRenderer.setSize(innerWidth, innerHeight);

const scene = new THREE.Scene();
const SKY = new THREE.Color('#9fd0ee');
scene.background = SKY.clone(); scene.fog = new THREE.Fog(SKY.clone(), 220, 620);
const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.5, 2000);
camera.position.set(0, 150, 150);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.08; controls.maxPolarAngle = 1.45; controls.screenSpacePanning = false;
controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };

const hemi = new THREE.HemisphereLight('#dfefff', '#6a5a3a', 1.1); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff4e0', 2.4); sun.castShadow = true;
sun.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -130, right: 130, top: 130, bottom: -130, near: 10, far: 500 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.4;
scene.add(sun); scene.add(sun.target);

// 水面波光貼圖（共用，位移形成流動）
const waterTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 240; i++) { g.fillStyle = `rgba(200,230,255,${Math.random() * 0.5})`; g.fillRect(Math.random() * 128, Math.random() * 128, 2 + Math.random() * 10, 1 + Math.random() * 2); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(40, 40); return t;
})();

// ---------- 全域狀態 ----------
const env = { t: 0, dt: 0, speed: 1, wind: 0.3, fire: 1, hour: 10, night: false };
const S = { mode: 'island', places: [], filtered: [], island: null, town: null, place: null, act: 0, playing: false, islandTour: false, tourIdx: 0, grow: true, voice: false, tags: true, rot: false, sel: null };
const ctx = { waterTex, lamps: [], onAct: (i) => goAct(i, true), onPick: (p) => selectPlace(p, true) };

// ---------- 載入 ----------
const ldbar = $('#ldbar');
async function boot() {
  ldbar.style.width = '20%';
  const res = await fetch('data/places.json'); S.places = await res.json();
  ldbar.style.width = '50%';
  await new Promise((r) => setTimeout(r, 30));
  S.island = buildIsland(S.places, ctx); scene.add(S.island.root);
  ldbar.style.width = '90%';
  buildUI();
  await waitLibs();
  setHour(10);
  const h = location.hash.match(/#t\/(\d+)/);
  if (h && S.places[+h[1] - 1]) { showIsland(false); enterTown(S.places[+h[1] - 1]); } else showIsland(true);
  ldbar.style.width = '100%';
  setTimeout(() => $('#loader').classList.add('done'), 250);
  if (!localStorage.getItem('tw3d-help')) $('#help').classList.remove('hidden');
  window.__app = { S, enterTown, goAct, showIsland, scene, camera, controls, env };
}
function waitLibs() { return new Promise((r) => { const chk = () => (window.gsap ? (window.gsap.ticker.lagSmoothing(0), r()) : setTimeout(chk, 30)); chk(); }); }

// ---------- 鏡頭動畫 ----------
let camTween = null;
function flyTo(pos, target, dur = 2.2, ease = 'power2.inOut') {
  if (camTween) camTween.kill();
  const p0 = camera.position.clone(), t0 = controls.target.clone(); const o = { k: 0 };
  // 弧線飛行：中段拉高，像小鳥爬升再俯衝
  const lift = Math.min(60, p0.distanceTo(pos) * 0.25);
  camTween = gsap().to(o, {
    k: 1, duration: dur, ease,
    onUpdate: () => {
      camera.position.lerpVectors(p0, pos, o.k); camera.position.y += Math.sin(o.k * Math.PI) * lift;
      controls.target.lerpVectors(t0, target, o.k);
    },
    onComplete: () => { camTween = null; },
  });
  return camTween;
}
const stopCam = () => { if (camTween) { camTween.kill(); camTween = null; } };
controls.addEventListener('start', () => { stopCam(); if (S.playing || S.islandTour) pauseAll('已暫停自動導覽（手動操作中）'); });

// ---------- 全島 ----------
const HOME = { pos: new THREE.Vector3(0, 150, 140), target: new THREE.Vector3(0, 0, 4) };
function showIsland(fly = true) {
  stopTour(); disposeTown();
  S.mode = 'island'; S.place = null; location.hash !== '' && history.replaceState(null, '', location.pathname + location.search);
  S.island.root.visible = true;
  document.body.classList.remove('in-town');
  ['#side', '#dock'].forEach((s) => $(s).classList.remove('hidden')); ['#right', '#timeline', '#back'].forEach((s) => $(s).classList.add('hidden'));
  $('#title').innerHTML = '<span class="t1">小鳥視角</span><span class="t2">臺灣百鎮</span>';
  document.title = '小鳥視角・臺灣百鎮 3D 時光導覽';
  canvas.className = '';
  scene.fog.near = 220; scene.fog.far = 620;
  controls.minDistance = 20; controls.maxDistance = 330; controls.maxPolarAngle = 1.3;
  Object.assign(sun.shadow.camera, { left: -110, right: 110, top: 120, bottom: -120 }); sun.shadow.camera.updateProjectionMatrix();
  setHour(10); audio.setAmbience(0.6, env.wind);
  if (fly) flyTo(HOME.pos, HOME.target, 2.4); else { camera.position.copy(HOME.pos); controls.target.copy(HOME.target); }
}
function selectPlace(p, fly) {
  S.sel = p;
  for (const m of S.island.markers) { const on = m.userData.place === p; m.userData.active = on; m.userData.label.classList.toggle('hl', on); }
  document.querySelectorAll('#list li').forEach((li) => li.classList.toggle('on', +li.dataset.id === p.id));
  $('#cName').textContent = p.name;
  $('#cMeta').textContent = `${p.county}・${p.region}｜${p.tags.join('・')}｜旁白 ${p.sec} 秒`;
  $('#cIntro').textContent = p.intro;
  const img = $('#cPoster'); img.src = p.poster; img.classList.remove('hidden');
  $('#cEnter').classList.remove('hidden');
  if (fly) { const v = placePos(p); flyTo(new THREE.Vector3(v.x + 8, 38, v.z + 40), v.clone().setY(1), 2); }
}

// 地名標籤避免重疊：依優先序貪婪擺放
let declutterT = 0;
function declutter() {
  const rects = []; const w2 = innerWidth / 2, h2 = innerHeight / 2; const v = new THREE.Vector3();
  const order = S.island.markers.slice().sort((a, b) => (b.userData.active - a.userData.active) || (a.userData.place.id - b.userData.place.id));
  const filtered = new Set(S.filtered.map((p) => p.id));
  for (const m of order) {
    const el = m.userData.label; const p = m.userData.place;
    if (!filtered.has(p.id) || !S.tags) { el.classList.add('off'); m.visible = filtered.has(p.id); continue; }
    m.visible = true;
    v.copy(m.position); v.y += 3.2; v.project(camera);
    const x = v.x * w2 + w2, y = -v.y * h2 + h2; const w = p.name.length * 14 + 18, h = 24;
    const r = [x - w / 2, y - h, x + w / 2, y];
    const hit = v.z > 1 || rects.some((q) => !(r[2] < q[0] || r[0] > q[2] || r[3] < q[1] || r[1] > q[3]));
    el.classList.toggle('off', hit && !m.userData.active);
    if (!hit) rects.push(r);
  }
}

// ---------- 城鎮 ----------
function disposeTown() {
  if (!S.town) return;
  scene.remove(S.town.root);
  S.town.root.traverse((o) => {
    if (o.isCSS2DObject && o.element) o.element.remove();
    if (o.geometry && !o.geometry.userData.shared && !Object.values(sharedGeos).includes(o.geometry)) o.geometry.dispose();
  });
  S.town = null; ctx.lamps = [];
}

function enterTown(p) {
  stopTour(); disposeTown(); stopCam();
  S.mode = 'town'; S.place = p; S.act = 0;
  history.replaceState(null, '', '#t/' + p.id);
  S.island.root.visible = false;
  document.body.classList.add('in-town'); document.body.classList.remove('side-open');
  ['#side', '#dock'].forEach((s) => $(s).classList.add('hidden')); ['#right', '#timeline', '#back'].forEach((s) => $(s).classList.remove('hidden'));
  $('#title').innerHTML = `<span class="t1">${p.county}・第 ${p.id} 站</span><span class="t2">${p.name}<small>${p.tags.join('・')}</small></span>`;
  document.title = `${p.name}｜小鳥視角・臺灣百鎮 3D`;
  S.town = buildTown(p, ctx); scene.add(S.town.root);
  scene.fog.near = 160; scene.fog.far = 480;
  controls.minDistance = 6; controls.maxDistance = 260; controls.maxPolarAngle = 1.48;
  Object.assign(sun.shadow.camera, { left: -110, right: 110, top: 110, bottom: -110 }); sun.shadow.camera.updateProjectionMatrix();
  audio.setAmbience(S.town.env.sea ? 1 : S.town.env.river ? 0.5 : 0.15, env.wind);
  // 面板
  const v = $('#video'); v.pause(); v.removeAttribute('src'); v.poster = p.poster; v.dataset.src = p.video; v.load();
  $('#txt').innerHTML = p.lines.map((l, i) => `<li data-i="${i}">${l}</li>`).join('');
  $('#acts').innerHTML = S.town.acts.map((a, i) => `<li data-i="${i}"><b>${a.label || '第' + (i + 1) + '幕'}</b>${a.name}</li>`).join('');
  $('#ppl').innerHTML = S.town.roles.map((r, i) => `<button data-i="${i}"><b>${r.name}</b>${r.say.slice(0, 12)}…</button>`).join('');
  // 地標先隱藏，隨年代出現
  for (const a of S.town.acts) if (a.obj) a.obj.visible = !S.grow;
  camera.position.set(0, 260, 300); controls.target.set(0, 0, 0);
  goAct(0, true);
}

function actCamera(a) {
  const f = a.focus.clone();
  if (a.kind === 'overview') return { pos: new THREE.Vector3(30, 105, 125), target: new THREE.Vector3(0, 0, 0) };
  if (a.kind === 'street') return { pos: new THREE.Vector3(-80, 6.5, 8), target: new THREE.Vector3(-50, 3.5, 8) };
  const d = new THREE.Vector2(f.x, f.z - 8); if (d.length() < 1) d.set(0, 1); d.normalize();
  if (a.cat && a.cat.street) return { pos: new THREE.Vector3(f.x - 20, 13, 36), target: new THREE.Vector3(f.x + 4, 4, 8) };
  if (a.kind === 'revisit') { const r = new THREE.Vector2(-d.y, d.x); return { pos: new THREE.Vector3(f.x + r.x * 26 + d.x * 8, 10, f.z + r.y * 26 + d.y * 8), target: f.clone().setY(5) }; }
  const dist = 50;
  return { pos: new THREE.Vector3(f.x + d.x * dist + d.y * 14, 32, f.z + d.y * dist - d.x * 14), target: f };
}

let actTimer = null, glide = null;
function goAct(i, fly = true) {
  if (!S.town) return;
  const acts = S.town.acts; i = Math.max(0, Math.min(acts.length - 1, i)); S.act = i;
  const a = acts[i];
  if (glide) { glide.kill(); glide = null; }
  // UI
  document.querySelectorAll('#acts li').forEach((li, k) => { li.classList.toggle('on', k === i); li.classList.toggle('done', k < i); });
  document.querySelectorAll('#txt li').forEach((li, k) => li.classList.toggle('on', k === i));
  $('#tHead').textContent = `${a.label ? a.label + '・' : ''}${a.name}（${i + 1}／${acts.length}）`;
  $('#tLine').textContent = a.line;
  S.town.acts.forEach((b) => b.labelObj && b.labelObj.element.classList.toggle('on', b === a || b === a.ref));
  // 年代：濾鏡、現代物件、地標顯現
  const yr = a.year ?? 1800; const isNow = a.label === '今日' || yr >= 1950;
  canvas.className = isNow ? '' : yr < 1700 ? 'era-1' : yr < 1895 ? 'era-2' : 'era-3';
  if (a.label === '傳說') canvas.className = 'era-1';
  S.town.modern.visible = isNow;
  if (S.grow) acts.forEach((b, k) => { if (!b.obj) return; const show = k <= i; if (show && !b.obj.visible) { b.obj.visible = true; b.obj.scale.setScalar(0.01); gsap().to(b.obj.scale, { x: 1, y: 1, z: 1, duration: 1.4, ease: 'back.out(1.6)', delay: fly ? 1.2 : 0 }); } else if (!show) b.obj.visible = false; });
  // 時刻：最後一幕夕陽、藍眼淚夜景
  const want = /藍眼淚|夜/.test(a.line) ? 20.2 : (i === acts.length - 1 && /夕陽|黃昏|晚霞/.test(a.line)) ? 17.6 : 10 + i * 0.6;
  gsap().to(env, { hour: want, duration: 2.5, onUpdate: () => setHour(env.hour, true) });
  // 鏡頭
  if (fly) {
    const c = actCamera(a);
    flyTo(c.pos, c.target, i === 0 ? 3 : 2.4);
    if (a.kind === 'street') glide = gsap().to({}, { duration: 2.4, onComplete: () => { glide = gsap().to([camera.position, controls.target], { x: (k) => (k ? 85 : 55), duration: 16, ease: 'none' }); } });
  }
  if (a.obj && a.obj.userData.sfx) audio.sfx(a.obj.userData.sfx); else if (a.kind === 'temple') audio.sfx('temple'); else audio.sfx('act');
  if (S.playing) scheduleNext();
}

// ---------- 自動導覽 ----------
function speak(text) {
  return new Promise((res) => {
    if (!S.voice || !window.speechSynthesis) return res(false);
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text); u.lang = 'zh-TW'; u.rate = 1.02;
    const v = speechSynthesis.getVoices().find((x) => /zh[-_]TW/i.test(x.lang)) || speechSynthesis.getVoices().find((x) => /zh/i.test(x.lang)); if (v) u.voice = v;
    u.onend = () => res(true); u.onerror = () => res(false); speechSynthesis.speak(u);
  });
}
function scheduleNext() {
  clearTimeout(actTimer);
  const a = S.town.acts[S.act]; const ms = Math.max(6500, a.line.length * 260 + 2600);
  const token = (S.token = (S.token || 0) + 1);
  const next = () => {
    if (!S.playing || token !== S.token) return;
    if (S.act < S.town.acts.length - 1) goAct(S.act + 1);
    else if ($('#cNext').checked) { const n = S.places[(S.place.id) % S.places.length]; enterTown(n); setPlaying(true); }
    else { setPlaying(false); toast('本站導覽結束，可按 ⌂ 回全景或 ‹ 回全島'); }
  };
  if (S.voice) { setTimeout(() => speak(a.line).then((ok) => (ok ? setTimeout(next, 1400) : (actTimer = setTimeout(next, ms - 1500)))), 1500); }
  else actTimer = setTimeout(next, ms);
}
function setPlaying(on) {
  S.playing = on; $('#tPlay').textContent = on ? '❚❚' : '▶'; $('#tPlay').classList.toggle('on', on);
  if (on) { $('#video').pause(); goAct(S.act, true); } else { clearTimeout(actTimer); S.token++; window.speechSynthesis && speechSynthesis.cancel(); }
}
function islandTour(on) {
  S.islandTour = on; $('#islandPlay').textContent = on ? '❚❚' : '▶'; $('#islandPlay').classList.toggle('on', on);
  clearTimeout(actTimer);
  if (!on) { window.speechSynthesis && speechSynthesis.cancel(); return; }
  const list = S.filtered.length ? S.filtered : S.places;
  const step = () => {
    if (!S.islandTour) return;
    const p = list[S.tourIdx % list.length]; S.tourIdx++;
    selectPlace(p, true); scrollList(p);
    const tok = (S.token = (S.token || 0) + 1);
    const go = () => { if (S.islandTour && tok === S.token) step(); };
    if (S.voice) speak(`${p.name}。${p.lines[1]}`).then(() => (actTimer = setTimeout(go, 1500)));
    else actTimer = setTimeout(go, 6000);
  };
  step();
}
function stopTour() { if (S.playing) setPlaying(false); if (S.islandTour) islandTour(false); if (glide) { glide.kill(); glide = null; } }
function pauseAll(msg) { const was = S.playing || S.islandTour; stopTour(); if (was && msg) toast(msg); }

// ---------- 日照 ----------
const C_DAY = new THREE.Color('#9fd0ee'), C_DUSK = new THREE.Color('#f0a46a'), C_NIGHT = new THREE.Color('#0c1a33');
function setHour(h, fromTween) {
  env.hour = h; if (!fromTween) gsap() && gsap().killTweensOf(env);
  const a = ((h - 6) / 12) * Math.PI; // 6 點日出、18 點日落
  const el = Math.sin(a);
  sun.position.set(Math.cos(a) * 160, Math.max(8, el * 180), 90); sun.target.position.set(0, 0, 0);
  const dusk = Math.max(0, 1 - Math.abs(h - 17.8) / 1.6) + Math.max(0, 1 - Math.abs(h - 6.2) / 1.2);
  const night = h > 19 || h < 5.6 ? Math.min(1, (h > 12 ? h - 19 : 5.6 - h) / 1 + 0.3) : 0;
  env.night = night > 0.5;
  const sky = C_DAY.clone().lerp(C_DUSK, Math.min(1, dusk)).lerp(C_NIGHT, night);
  scene.background.copy(sky); scene.fog.color.copy(sky);
  sun.color.set('#fff4e0').lerp(new THREE.Color('#ff9a5a'), Math.min(1, dusk));
  sun.intensity = 2.4 * (1 - night * 0.85) * (0.4 + Math.max(0, el) * 0.6);
  hemi.intensity = 1.1 * (1 - night * 0.6);
  for (const L of ctx.lamps) L.material.emissiveIntensity = night > 0.2 || dusk > 0.6 ? 2.5 : 0.2;
  const hh = Math.floor(h), mm = Math.round((h - hh) * 60);
  $('#oHour').textContent = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`; $('#sHour').value = h;
}

// ---------- 儀表 ----------
function dial(svg, value, max, label, color = '#f2a93b') {
  const ang = -135 + Math.min(1, value / max) * 270; const r = 40;
  const ticks = Array.from({ length: 10 }, (_, i) => { const t = ((-135 + i * 30) * Math.PI) / 180; return `<line x1="${50 + Math.sin(t) * 34}" y1="${50 - Math.cos(t) * 34}" x2="${50 + Math.sin(t) * 40}" y2="${50 - Math.cos(t) * 40}" stroke="#6d8396" stroke-width="2"/>`; }).join('');
  svg.innerHTML = `<circle cx="50" cy="50" r="${r + 4}" fill="#0b1a27" stroke="#2c4458" stroke-width="2"/>${ticks}<line x1="50" y1="50" x2="${50 + Math.sin((ang * Math.PI) / 180) * 32}" y2="${50 - Math.cos((ang * Math.PI) / 180) * 32}" stroke="${color}" stroke-width="3" stroke-linecap="round"/><circle cx="50" cy="50" r="4" fill="${color}"/><text x="50" y="76" text-anchor="middle" font-size="13" fill="#f3efe6" font-weight="700">${label}</text>`;
}
function compass(svg, deg) {
  svg.innerHTML = `<circle cx="50" cy="50" r="44" fill="#0b1a27" stroke="#2c4458" stroke-width="2"/><g transform="rotate(${-deg} 50 50)"><text x="50" y="20" text-anchor="middle" font-size="13" fill="#e55" font-weight="700">北</text><text x="50" y="90" text-anchor="middle" font-size="11" fill="#9ab">南</text><text x="86" y="54" text-anchor="middle" font-size="11" fill="#9ab">東</text><text x="14" y="54" text-anchor="middle" font-size="11" fill="#9ab">西</text></g><path d="M50 26 L56 52 L50 48 L44 52 Z" fill="#f2a93b"/><text x="50" y="70" text-anchor="middle" font-size="12" fill="#f3efe6">${Math.round(deg)}°</text>`;
}
let gaugeT = 0;
function updateGauges() {
  if (S.mode !== 'town') return;
  dial($('#gAlt'), camera.position.y, 150, Math.round(camera.position.y * 2) + ' 公尺');
  const d = new THREE.Vector3().subVectors(controls.target, camera.position); const deg = ((Math.atan2(d.x, -d.z) * 180) / Math.PI + 360) % 360;
  compass($('#gHead'), deg);
  dial($('#gSun'), env.hour - 5, 16, $('#oHour').textContent, env.night ? '#6a8aff' : '#ffd27a');
}

// ---------- 互動：點擊行人與地標 ----------
const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2(); let downAt = null;
canvas.addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; startAudioOnce(); });
canvas.addEventListener('pointerup', (e) => {
  if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6) return;
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
  const targets = S.mode === 'town' ? S.town.pickables : S.island.markers.filter((m) => m.visible).map((m) => m.userData.head);
  const hits = ray.intersectObjects(targets, true);
  for (const h of hits) {
    let o = h.object; while (o && !o.userData.pick) o = o.parent;
    if (!o) continue; const pk = o.userData.pick;
    if (pk.type === 'person') return greet(o);
    if (pk.type === 'landmark') return goAct(pk.act, true);
    if (pk.type === 'place') return selectPlace(pk.place, true);
  }
});
function greet(p) {
  if (p.userData.busy) return; p.userData.busy = true;
  const pk = p.userData.pick; const L = p.userData.limbs;
  const div = document.createElement('div'); div.className = 'bubble'; div.innerHTML = `<b>${pk.role.name}</b>：${pk.role.say}<br><small>「${pk.line.slice(0, 40)}」</small>`;
  const lab = new CSS2DObject(div); lab.position.set(0, 3.2, 0); p.add(lab);
  const y0 = p.position.y; const ry = p.rotation.y;
  const toCam = Math.atan2(camera.position.x - p.position.x, camera.position.z - p.position.z);
  const tl = gsap().timeline({ onComplete: () => { p.remove(lab); div.remove(); p.userData.busy = false; p.rotation.y = ry; } });
  tl.to(p.rotation, { y: toCam, duration: 0.3 })
    .to(p.position, { y: y0 + 1.4, duration: 0.25, ease: 'power2.out' }).to(p.position, { y: y0, duration: 0.3, ease: 'bounce.out' })
    .to(L.armR.rotation, { z: -2.6, duration: 0.2 }, '<').to(L.armR.rotation, { x: -0.3, duration: 0.18, repeat: 7, yoyo: true })
    .to(L.armR.rotation, { z: 0, x: 0, duration: 0.3 }).to({}, { duration: 2.2 });
  audio.sfx('person');
}

// ---------- UI ----------
let activeTag = '全部', activeRegion = '全島';
function buildUI() {
  const tags = ['全部', ...new Set(S.places.flatMap((p) => p.tags))];
  $('#tags').innerHTML = tags.map((t) => `<button class="${t === '全部' ? 'on' : ''}">${t}</button>`).join('');
  const regions = ['全島', '大臺北', '桃竹苗', '中部', '雲嘉南', '高屏', '宜花東', '離島'];
  $('#regions').innerHTML = regions.map((t) => `<button class="${t === '全島' ? 'on' : ''}">${t}</button>`).join('');
  $('#tags').onclick = (e) => { if (e.target.tagName !== 'BUTTON') return; activeTag = e.target.textContent; [...$('#tags').children].forEach((b) => b.classList.toggle('on', b === e.target)); filter(); };
  $('#regions').onclick = (e) => { if (e.target.tagName !== 'BUTTON') return; activeRegion = e.target.textContent; [...$('#regions').children].forEach((b) => b.classList.toggle('on', b === e.target)); filter(true); };
  $('#search').oninput = () => filter();
  $('#list').onclick = (e) => { const li = e.target.closest('li'); if (li) enterTown(S.places[+li.dataset.id - 1]); };
  $('#list').onmouseover = (e) => { const li = e.target.closest('li'); if (li && S.mode === 'island' && !S.islandTour) { const p = S.places[+li.dataset.id - 1]; if (S.sel !== p) selectPlace(p, false); } };
  filter();

  $('#cEnter').onclick = () => S.sel && enterTown(S.sel);
  $('#islandPlay').onclick = () => { startAudioOnce(); islandTour(!S.islandTour); };
  $('#back').onclick = () => showIsland(true);
  $('#tPlay').onclick = () => { startAudioOnce(); setPlaying(!S.playing); };
  $('#tPrev').onclick = () => goAct(S.act - 1);
  $('#tNext').onclick = () => goAct(S.act + 1);
  $('#acts').onclick = (e) => { const li = e.target.closest('li'); if (li) goAct(+li.dataset.i); };
  $('#txt').onclick = (e) => { const li = e.target.closest('li'); if (li) goAct(+li.dataset.i); };
  $('#ppl').onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return; const role = S.town.roles[+b.dataset.i];
    const p = S.town.people.find((q) => q.userData.pick.role === role) || S.town.people[0];
    const wp = p.getWorldPosition(new THREE.Vector3());
    flyTo(wp.clone().add(new THREE.Vector3(6, 5, 10)), wp.clone().setY(2), 1.6).eventCallback('onComplete', () => greet(p));
    if (isMobile) document.body.classList.remove('side-open');
  };
  document.querySelectorAll('.tabs button').forEach((b) => (b.onclick = () => {
    document.querySelectorAll('.tabs button').forEach((x) => x.classList.toggle('on', x === b));
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('on', t.id === 'tab-' + b.dataset.tab));
    if (b.dataset.tab === 'vid') { const v = $('#video'); if (!v.getAttribute('src')) { v.src = v.dataset.src; } if (S.playing) setPlaying(false); }
  }));
  // 控制台滑桿
  $('#sHour').oninput = (e) => setHour(+e.target.value);
  $('#sSpeed').oninput = (e) => { env.speed = +e.target.value; $('#oSpeed').textContent = env.speed.toFixed(1) + '×'; };
  $('#sWind').oninput = (e) => { env.wind = +e.target.value; $('#oWind').textContent = Math.round(env.wind * 100) + '%'; audio.setAmbience(audio.sea, env.wind); };
  $('#sFire').oninput = (e) => { env.fire = +e.target.value; $('#oFire').textContent = Math.round(env.fire * 100) + '%'; };
  $('#cGrow').onchange = (e) => { S.grow = e.target.checked; if (S.town) S.town.acts.forEach((a, k) => a.obj && (a.obj.visible = !S.grow || k <= S.act)); };
  $('#cTags').onchange = (e) => document.body.classList.toggle('no-tags', !e.target.checked);
  // 工具列
  $('#btnAudio').onclick = async () => { if (audio.on) { audio.stop(); } else { await audio.start(); } $('#btnAudio').classList.toggle('on', audio.on); };
  $('#btnVoice').onclick = () => { S.voice = !S.voice; $('#btnVoice').classList.toggle('on', S.voice); if (!S.voice && window.speechSynthesis) speechSynthesis.cancel(); toast(S.voice ? '語音旁白：開（自動導覽時朗讀）' : '語音旁白：關'); if (!window.speechSynthesis) toast('此瀏覽器不支援語音合成'); };
  $('#btnPanel').onclick = () => { if (isMobile || innerWidth <= 860) document.body.classList.toggle('side-open'); else document.body.classList.toggle('panel-min'); };
  $('#btnHelp').onclick = () => $('#help').classList.remove('hidden');
  $('#helpClose').onclick = () => { $('#help').classList.add('hidden'); localStorage.setItem('tw3d-help', '1'); startAudioOnce(); };
  // 鏡頭按鈕
  $('#cHome').onclick = () => { if (S.mode === 'island') flyTo(HOME.pos, HOME.target, 1.6); else { pauseAll(); const c = actCamera(S.town.acts[0]); flyTo(c.pos, c.target, 1.8); } };
  const zoom = (k) => { stopCam(); const d = new THREE.Vector3().subVectors(camera.position, controls.target); const len = THREE.MathUtils.clamp(d.length() * k, controls.minDistance, controls.maxDistance); gsap().to(camera.position, { x: controls.target.x + d.normalize().x * len, y: controls.target.y + d.y * len, z: controls.target.z + d.z * len, duration: 0.5 }); };
  $('#cIn').onclick = () => zoom(0.7); $('#cOut').onclick = () => zoom(1.4);
  $('#cRot').onclick = () => { S.rot = !S.rot; controls.autoRotate = S.rot; controls.autoRotateSpeed = 0.8; $('#cRot').classList.toggle('on', S.rot); };
  $('#cLab').onclick = () => { S.tags = !S.tags; $('#cLab').classList.toggle('on', !S.tags); document.body.classList.toggle('no-tags', !S.tags); $('#cTags').checked = S.tags; };
  addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    if (e.key === 'ArrowRight' && S.mode === 'town') goAct(S.act + 1);
    else if (e.key === 'ArrowLeft' && S.mode === 'town') goAct(S.act - 1);
    else if (e.key === ' ') { e.preventDefault(); S.mode === 'town' ? setPlaying(!S.playing) : islandTour(!S.islandTour); }
    else if (e.key.toLowerCase() === 'h') $('#cHome').click();
    else if (e.key === 'Escape') { if (!$('#help').classList.contains('hidden')) $('#helpClose').click(); else if (S.mode === 'town') showIsland(true); }
  });
  addEventListener('hashchange', () => { const h = location.hash.match(/#t\/(\d+)/); if (h && (!S.place || S.place.id !== +h[1])) enterTown(S.places[+h[1] - 1]); });
}
function filter(flyRegion) {
  const q = $('#search').value.trim();
  S.filtered = S.places.filter((p) => (activeTag === '全部' || p.tags.includes(activeTag)) && (activeRegion === '全島' || p.region === activeRegion) && (!q || (p.name + p.county + p.title + p.lines.join('')).includes(q)));
  const colors = S.island.COLORS;
  $('#list').innerHTML = S.filtered.map((p) => `<li data-id="${p.id}"><i style="background:${colors[p.region]}"></i><b>${p.name}</b><span>${p.county}</span><em>${p.acts.find((a) => /^\d/.test(a.label))?.label || ''}</em></li>`).join('') || '<li>找不到符合的地點</li>';
  S.tourIdx = 0; declutterT = 0;
  if (flyRegion && S.filtered.length && S.mode === 'island') {
    const box = new THREE.Box3(); S.filtered.forEach((p) => box.expandByPoint(placePos(p)));
    const c = box.getCenter(new THREE.Vector3()); const size = Math.max(20, box.getSize(new THREE.Vector3()).length());
    flyTo(new THREE.Vector3(c.x, size * 1.05 + 20, c.z + size * 0.95 + 16), c, 1.8);
  }
}
function scrollList(p) { const li = document.querySelector(`#list li[data-id="${p.id}"]`); li && li.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.remove('hidden'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('hidden'), 2600); }
let audioTried = false;
async function startAudioOnce() { if (audioTried) return; audioTried = true; if (localStorage.getItem('tw3d-mute')) return; if (await audio.start()) $('#btnAudio').classList.add('on'); }

// ---------- 主迴圈 ----------
const clock = new THREE.Clock();
function frame() {
  const dt = Math.min(0.05, clock.getDelta()); env.dt = dt; env.t += dt;
  waterTex.offset.x += dt * 0.004 * (0.5 + env.wind) * env.speed; waterTex.offset.y += dt * 0.002 * env.speed;
  const ticks = S.mode === 'town' && S.town ? S.town.ticks : S.island ? S.island.ticks : [];
  for (const f of ticks) f(env);
  controls.update();
  if (S.mode === 'island' && S.island && (declutterT -= dt) <= 0) { declutterT = 0.15; declutter(); }
  if ((gaugeT -= dt) <= 0) { gaugeT = 0.25; updateGauges(); }
  renderer.render(scene, camera); labelRenderer.render(scene, camera);
}
renderer.setAnimationLoop(frame);
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); labelRenderer.setSize(innerWidth, innerHeight); });

// ---------- PWA ----------
const isLocal = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
if ('serviceWorker' in navigator && (!isLocal || /[?&]sw=1/.test(location.search))) {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

boot().catch((e) => { console.error(e); $('#loader p').textContent = '載入失敗：' + e.message; });
