// 依逐字稿關鍵字產生城鎮場景：地形、水域、老街、地標、人物、可動物件與八幕鏡頭
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/CSS2DRenderer.js';
import * as M from './models.js';

// 關鍵字 → 地標（順序即優先度；water 表示需靠水）
export const CATALOG = [
  { k: 'lighthouse', re: /燈塔/, name: '燈塔', b: () => M.lighthouse(), water: 1 },
  { k: 'lantern', re: /天燈/, name: '天燈', b: () => M.lanterns(12) },
  { k: 'glow', re: /藍眼淚/, name: '藍眼淚', b: () => M.glowSea(), water: 1 },
  { k: 'fireworks', re: /蜂炮|煙火|炮城/, name: '蜂炮', b: () => M.fireworks() },
  { k: 'procession', re: /遶境|進香|陣頭|迎神|繞境|廟會/, name: '遶境', b: () => M.procession(), street: 1 },
  { k: 'hotspring', re: /溫泉|泡湯|湯屋/, name: '溫泉', b: () => M.hotspring() },
  { k: 'waterfall', re: /瀑布/, name: '瀑布', b: () => M.waterfall() },
  { k: 'suspension', re: /吊橋/, name: '吊橋', b: () => M.bridge({ type: 'suspension' }), river: 1 },
  { k: 'steelbridge', re: /鐵橋/, name: '鐵橋', b: () => M.bridge({ type: 'steel' }), river: 1 },
  { k: 'bridge', re: /橋(?!頭)/, name: '古橋', b: () => M.bridge({ type: 'arch' }), river: 1 },
  { k: 'sugar', re: /糖廠|製糖|糖業|甘蔗|五分車|糖鐵/, name: '糖廠', b: () => M.sugarFactory() },
  { k: 'lumber', re: /林場|伐木|檜木|木材|林業|集材/, name: '林場', b: () => M.lumber() },
  { k: 'station', re: /車站|鐵道|火車|支線|鐵路|縱貫線|站房/, name: '車站', b: (n) => M.station(n || '車站'), rail: 1 },
  { k: 'mine', re: /礦|淘金|煤|採金|選煉|黃金/, name: '礦坑', b: () => M.mine() },
  { k: 'bunker', re: /坑道|砲|炮台|碉堡|據點|戰地|軍事|要塞|國軍|駐軍/, name: '戰地據點', b: () => M.bunker() },
  { k: 'fort', re: /城堡|古堡|築城|城牆|城門|舊城|堡|瞭望台|王城|縣治|衙門/, name: '古城', b: () => M.fort() },
  { k: 'church', re: /教堂|教會|馬偕|天主/, name: '教堂', b: () => M.church() },
  { k: 'temple', re: /廟|宮|媽祖|城隍|祖師|王爺|寺|信仰|神明|觀音|土地公|三山國王|義民/, name: '廟宇', b: (n) => M.temple(n) },
  { k: 'tea', re: /茶/, name: '茶園', b: () => M.teaTerraces() },
  { k: 'kiln', re: /陶|瓷|窯|磚窯|燒磚/, name: '窯場', b: () => M.kiln() },
  { k: 'umbrella', re: /紙傘|油紙傘/, name: '油紙傘', b: () => M.umbrellas() },
  { k: 'dye', re: /藍染|染布/, name: '藍染', b: () => M.dyeCloth() },
  { k: 'craft', re: /木雕|雕刻|竹編|工藝|手工|打鐵|師傅|職人|製香|糕餅|餅/, name: '工藝坊', b: (n) => M.workshop(n) },
  { k: 'winery', re: /酒廠|釀酒|儲酒|酒/, name: '酒廠', b: () => M.warehouse('酒廠') },
  { k: 'salt', re: /鹽田|曬鹽|鹽場/, name: '鹽田', b: () => M.saltPans(), water: 1 },
  { k: 'oyster', re: /蚵|牡蠣|潮間帶/, name: '蚵田', b: () => M.oysterRacks(), water: 1 },
  { k: 'wetland', re: /濕地|風車|風力|招潮蟹/, name: '濕地', b: () => M.wetland(), water: 1 },
  { k: 'rocks', re: /奇岩|女王頭|海蝕|蕈狀|豆腐岩|岩石|地質/, name: '奇岩', b: () => M.rocks(), water: 1 },
  { k: 'harbor', re: /漁港|港口|碼頭|港|漁|船|商船|帆船|渡輪|出海/, name: '港口', b: () => M.harbor(), water: 1 },
  { k: 'waterwheel', re: /水車|水圳|圳|埤|陂|灌溉/, name: '水圳', b: () => M.waterwheel(), river: 1 },
  { k: 'dam', re: /水庫|水壩|攔河堰|發電/, name: '水庫', b: () => M.dam() },
  { k: 'tribal', re: /原住民|部落|泰雅|阿美|賽夏|排灣|布農|卑南|魯凱|鄒族|邵族|平埔|噶瑪蘭|凱達格蘭|西拉雅|族人/, name: '部落', b: () => M.tribal() },
  { k: 'tobacco', re: /菸|煙樓/, name: '菸樓', b: () => M.tobaccoBarn() },
  { k: 'hakka', re: /客家|夥房|三合院|伙房|古厝|宅|家族|祖厝/, name: '客家伙房', b: () => M.sanheyuan() },
  { k: 'school', re: /學校|書院|公學校|國小|學堂|教育|文昌/, name: '學堂', b: (n) => M.school(n) },
  { k: 'theater', re: /戲院|劇場|電影/, name: '戲院', b: (n) => M.theater(n || '戲院') },
  { k: 'mansion', re: /洋樓|洋行|領事館|官舍|稅關|海關|紅毛/, name: '洋樓', b: () => M.mansion() },
  { k: 'museum', re: /博物館|文化館|紀念館|美術館|園區|展示館|故事館|文物館|郵局|役場|官舍|宿舍|派出所/, name: '文化館', b: (n) => M.museum(n) },
  { k: 'market', re: /市場|市集|夜市|小吃|攤販|美食|商圈|老店|冰|麵|粿|肉圓|米糕|豆花|豆腐|點心|名產|伴手禮|交易|買賣|商旅/, name: '市集', b: () => M.market() },
  { k: 'rice', re: /稻|米|田|水牛|農|穀/, name: '稻田', b: () => M.riceFields() },
  { k: 'flower', re: /油桐|櫻|梅|花海|花卉|花田|花/, name: '花田', b: () => M.flowers() },
  { k: 'orchard', re: /柚|橘|柑|果|芒果|鳳梨|荔枝|葡萄|梨|蓮霧|西瓜|香蕉|蕉/, name: '果園', b: () => M.orchard() },
  { k: 'bamboo', re: /竹/, name: '竹林', b: () => M.bamboo() },
  { k: 'trail', re: /古道|步道|登山|山徑/, name: '古道', b: () => M.trailSteps() },
  { k: 'forest', re: /森林|山林|樹林|神木|林/, name: '山林', b: () => M.forest() },
  { k: 'stilt', re: /吊腳樓|懸在溪上|高腳屋/, name: '吊腳樓', b: () => M.stiltHouses() },
  { k: 'cats', re: /貓/, name: '貓村', b: () => M.cats() },
  { k: 'flame', re: /出火|天然氣|火焰|火山/, name: '出火', b: () => M.flame() },
  { k: 'beach', re: /海水浴場|沙灘|海灘|衝浪|戲水/, name: '海水浴場', b: () => M.beach(), water: 1 },
  { k: 'tunnel', re: /綠色隧道|樟樹|落羽松|老樹|榕樹|行道樹/, name: '綠色隧道', b: () => M.treeTunnel() },
  { k: 'bikes', re: /單車|自行車|腳踏車|大道|騎車/, name: '單車大道', b: () => M.bikes() },
  { k: 'birds', re: /候鳥|鳥類|生態|保護區|賞鳥|水鳥|白鷺/, name: '生態保護區', b: () => M.birds() },
  { k: 'farm', re: /草莓|洋蔥|地瓜|仙草|蔬菜|高麗菜|蘿蔔|番薯|花生|稻米|蒜/, name: '農田', b: () => M.farmRows() },
  { k: 'rebuild', re: /地震|颱風|重建|整建|整體規劃|修復/, name: '重建', b: () => M.scaffold() },
  { k: 'arcade', re: /巴洛克|街屋|騎樓|紅磚|牌樓|拱廊|亭仔腳|不見天|商行|商號|老街|九曲巷|街道/, name: '老街街屋', b: () => null, street: 1 },
  { k: 'ferry', re: /渡口|渡船|溪|河|匯流|會合|三角平原/, name: '渡口', b: () => M.ferryDock(), river: 1 },
  { k: 'settle', re: /開墾|墾號|墾|先民|移民|拓墾|聚落|開發|建立/, name: '開墾聚落', b: () => M.settlers() },
  { k: 'monument', re: /紀念碑|碑|墓|遺址|紀念|古蹟/, name: '紀念碑', b: (n) => M.monument(n) },
  { k: 'origin', re: /得名|名字|地名|舊稱|改名|譯音|而來|改稱|原名/, name: '地名由來', b: (n, p) => M.nameStone(p && p.name) },
];
const FALLBACK = [
  { k: 'street', name: '老街', b: () => null, street: 1 },
  { k: 'plaza', name: '廟埕廣場', b: () => M.plaza() },
  { k: 'market', name: '市集', b: () => M.market() },
  { k: 'hakka', name: '聚落民居', b: () => M.sanheyuan() },
];
const SUFFIX = /([\u4e00-\u9fff]{1,4}?)(宮|廟|寺|堂|古堡|城|車站|站|橋|老街|街|館|市場|港|坑道|燈塔|窯|廠|圳|潭|書院|祠|樓|園區|碑|亭|塔|岩|戲院|教堂|學校|公學校|洋行|碼頭|濕地|步道|古道)/g;
const STOP = /[它他她其此又稱叫做交用於入出加上下中為給供讓使做當的在是了與和及年後前到從把將由為被向往於這那個著過來去建蓋築設興成改名變稱叫有座條間處也都就把讓因而與從今曾已仍又再更最很一二三四五六七八九十百千零〇日月時代初期第]/;

// 從句子抽出專有名稱（例：「一八二五年龍元宮創建」→「龍元宮」）
function properName(line, kw) {
  let best = null;
  for (const m of line.matchAll(SUFFIX)) {
    let pre = m[1]; let cut = '';
    for (let i = pre.length - 1; i >= 0; i--) { if (STOP.test(pre[i])) break; cut = pre[i] + cut; }
    if (!cut) continue;
    const name = cut + m[2];
    if (kw && !kw.re.test(name)) continue;
    if (name.length >= 2 && name.length <= 6) { best = name; break; }
  }
  return best;
}

const SLOTS = [
  { x: -52, z: -30, water: 1 }, { x: 0, z: -34, water: 1 }, { x: 52, z: -30, water: 1 },
  { x: 74, z: 14 }, { x: 52, z: 52 }, { x: 0, z: 56 }, { x: -52, z: 52 }, { x: -74, z: 14 },
];

export function planTown(place) {
  const lines = place.lines;
  const strip = (s) => s.split(place.name).join('　');
  const all = strip(lines.join(''));
  const env = {
    sea: /海|港|漁|灣|浪|沙灘|岸|島|潮|蚵|鹽田|燈塔|藍眼淚|船/.test(all),
    river: /河|溪|圳|渡|潭|湖|水岸|埤|陂/.test(all),
    mountain: /山|丘|嶺|茶|礦|坑|峽|谷|古道|林/.test(all),
    old: true,
  };
  const used = new Set(); const acts = [];
  lines.forEach((line, i) => {
    const L = strip(line);
    const a = { i, line, label: place.acts[i].label, year: place.acts[i].year };
    if (i === 0) { a.kind = 'overview'; a.name = place.name; }
    else if (i === lines.length - 1) { a.kind = 'street'; a.name = '今日' + place.name; }
    else {
      // 找出句中最早出現且未用過的關鍵字
      // 依目錄優先序（越特定越前面）挑第一個尚未用過的地標
      let hit = CATALOG.find((c) => !used.has(c.k) && c.re.test(L));
      if (!hit) {
        // 沒有新地標：若句子又提到先前的地標（含地名本身），鏡頭回訪該處
        const prev = acts.find((b) => b.cat && b.cat.re && (b.cat.re.test(L) || (b.name.length > 2 && L.includes(b.name))));
        if (prev) { a.kind = 'revisit'; a.ref = prev; a.cat = prev.cat; a.name = prev.name; acts.push(a); return; }
        hit = FALLBACK.find((f) => !used.has(f.k)) || FALLBACK[0];
      }
      used.add(hit.k);
      a.kind = hit.k; a.cat = hit;
      a.name = properName(L, hit.re ? hit : null) || hit.name;
      if (hit.water) env.sea = env.sea || !env.river;
      if (hit.river && !env.sea) env.river = true;
    }
    if (!a.label) a.label = i === lines.length - 1 ? '今日' : '';
    acts.push(a);
  });
  return { env, acts };
}

// ---------- 建立場景 ----------
export function buildTown(place, ctx) {
  const plan = planTown(place);
  const { env, acts } = plan;
  const root = new THREE.Group(); root.name = 'town';
  const ticks = [];
  const pickables = [];
  const R = (a, b) => a + Math.random() * (b - a);

  // 地面
  const groundGeo = new THREE.PlaneGeometry(400, 400, 80, 80).rotateX(-Math.PI / 2);
  const gp = groundGeo.attributes.position; const cols = [];
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i), z = gp.getZ(i); const d = Math.hypot(x, z);
    let h = 0;
    if (env.mountain) h += Math.max(0, d - 95) * 0.35 * (0.6 + 0.4 * Math.sin(x * 0.05) * Math.cos(z * 0.04)) + Math.max(0, -z - 80) * 0.25;
    else h += Math.max(0, d - 120) * 0.12 * (0.5 + 0.5 * Math.sin(x * 0.03));
    if (env.sea && z < -46) h = Math.min(h, -2 - (-z - 46) * 0.05);
    gp.setY(i, h);
    const c = new THREE.Color(h > 18 ? '#5f7f4a' : h > 4 ? '#6f9150' : env.sea && z < -40 ? '#d9cba0' : '#88a85e');
    c.offsetHSL(0, 0, (Math.sin(x * 0.7) * Math.cos(z * 0.6)) * 0.02); cols.push(c.r, c.g, c.b);
  }
  groundGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); groundGeo.computeVertexNormals();
  const ground = new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  ground.receiveShadow = true; root.add(ground);

  // 水域（海或河），水面以貼圖位移呈現波光
  const waterTex = ctx.waterTex;
  if (env.sea) {
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(600, 300).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#2f7fa8', roughness: 0.2, metalness: 0.15, map: waterTex, transparent: true, opacity: 0.93 }));
    sea.position.set(0, -0.4, -200); root.add(sea);
    const foam = new THREE.Mesh(new THREE.PlaneGeometry(600, 3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5 }));
    foam.position.set(0, -0.3, -50); root.add(foam);
    ticks.push((e) => { foam.material.opacity = 0.3 + Math.sin(e.t * 1.2) * 0.2; foam.position.z = -50 + Math.sin(e.t * 0.6) * 1.5; });
  } else if (env.river) {
    const pts = []; for (let x = -220; x <= 220; x += 10) pts.push(new THREE.Vector3(x, 0.15, -50 + Math.sin(x * 0.02) * 6));
    const curve = new THREE.CatmullRomCurve3(pts);
    const shape = new THREE.PlaneGeometry(440, 16, 88, 1).rotateX(-Math.PI / 2); const sp = shape.attributes.position;
    for (let i = 0; i < sp.count; i++) { const x = sp.getX(i); sp.setZ(i, sp.getZ(i) - 50 + Math.sin(x * 0.02) * 6); sp.setY(i, 0.2); }
    const river = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ color: '#3d8fb0', roughness: 0.15, metalness: 0.1, map: waterTex })); root.add(river);
    for (const s of [-1, 1]) { const bank = new THREE.Mesh(new THREE.PlaneGeometry(440, 3).rotateX(-Math.PI / 2), M.mat('#a8956a')); bank.position.set(0, 0.12, -50 + s * 9); root.add(bank); }
    // 河上的舢舨／竹筏
    for (let i = 0; i < 2; i++) { const b = M.boat(i ? 'raft' : 'fishing'); M.mover(b, [[-120, 0.3, -50], [120, 0.3, -50]], { speed: 3 + i * 1.5, loop: false, bob: 0.1 }); root.add(b); }
    void curve;
  }
  // 遠山
  if (env.mountain) {
    for (let i = 0; i < 9; i++) { const m = M.mesh(M.G.sphLo, i % 2 ? '#56784a' : '#4b6b42', R(60, 90), R(40, 70), R(40, 60), -200 + i * 50, -10, -170 + R(-20, 20)); m.castShadow = false; root.add(m); }
  }

  // 主街：兩側街屋
  const styleFor = (year) => (year >= 1950 ? 'modern' : year >= 1895 ? 'baroque' : 'qing');
  const streetYear = Math.max(...acts.map((a) => a.year || 0), 1800);
  const street = new THREE.Group(); street.name = 'street'; root.add(street);
  M.box(street, '#b9ad96', 130, 0.12, 9, 0, 0, 8);
  for (let x = -60; x <= 60; x += 6) M.box(street, '#a99d86', 0.2, 0.14, 9, x, 0, 8);
  const shopStyles = [];
  for (const side of [-1, 1]) for (let x = -60; x <= 60; x += 5.6) {
    if (Math.abs(x) < 4) continue;
    const style = Math.random() < 0.55 ? (env.old && streetYear < 1895 ? 'qing' : styleFor(streetYear)) : pick(['qing', 'baroque', 'jp']);
    const h = M.shophouse({ w: 5.4, d: 9, floors: Math.random() < 0.3 ? 3 : 2, style });
    h.position.set(x, 0, side < 0 ? -1.5 : 17.5); h.rotation.y = side < 0 ? 0 : Math.PI; street.add(h); shopStyles.push(style);
  }
  // 路燈（現代）
  const modern = new THREE.Group(); modern.name = 'modern'; root.add(modern);
  for (let x = -54; x <= 54; x += 18) { M.cyl(modern, '#444', 0.12, 5, x, 0, 4.2); const L = M.sph(modern, '#fff3c0', 0.35, x, 5.2, 4.2); L.material = new THREE.MeshStandardMaterial({ color: '#fff3c0', emissive: '#ffd27a', emissiveIntensity: 0.3 }); ctx.lamps.push(L); }
  for (let i = 0; i < 3; i++) { const c = M.car(); M.mover(c, [[-90, 0, 28 + i * 0.1], [90, 0, 28]], { speed: 8 + i * 2, loop: false }); modern.add(c); }
  M.box(root, '#7a7a78', 260, 0.1, 6, 0, 0, 28);

  // 地標
  const marks = [];
  const free = SLOTS.map((s, i) => ({ ...s, i }));
  const takeSlot = (needWater) => {
    let idx = free.findIndex((s) => !!s.water === !!needWater);
    if (idx < 0) idx = 0;
    return free.splice(idx, 1)[0];
  };
  acts.forEach((a) => {
    if (a.kind === 'overview') { a.focus = new THREE.Vector3(0, 0, 8); return; }
    if (a.kind === 'street') { a.focus = new THREE.Vector3(0, 2, 8); return; }
    if (a.kind === 'revisit') { return; }
    const cat = a.cat;
    if (cat.street) { a.focus = new THREE.Vector3(cat.k === 'arcade' ? 25 : -20, 2, 8); a.streetLook = true; if (cat.k === 'procession') { const p = cat.b(); p.position.set(0, 0, 8); root.add(p); a.obj = p; } return; }
    const needWater = cat.water || cat.river || (env.sea && /harbor|lighthouse|fort|bunker/.test(cat.k));
    const slot = takeSlot(needWater && (env.sea || env.river));
    if (!slot) { a.focus = new THREE.Vector3(0, 2, 8); return; }
    let obj = cat.b(a.name, place);
    if (!obj) { a.focus = new THREE.Vector3(slot.x, 2, slot.z); return; }
    obj.position.set(slot.x, 0, slot.z);
    if (cat.river && env.river) { obj.position.z = -50 + Math.sin(slot.x * 0.02) * 6; obj.rotation.y = Math.PI / 2; }
    else if (!cat.water) obj.rotation.y = Math.atan2(-slot.x, 8 - slot.z) + 0;
    if (cat.k === 'station') { const r = M.railLine(200, 0); r.position.set(0, 0, slot.z + 7); obj.rotation.y = 0; root.add(r); }
    if (['harbor', 'rocks', 'glow', 'oyster', 'salt', 'wetland'].includes(cat.k) && env.sea) { obj.position.z = slot.z - 10; obj.rotation.y = 0; }
    root.add(obj);
    a.obj = obj; a.focus = obj.position.clone().setY(3);
    obj.userData.pick = { type: 'landmark', act: a.i, name: a.name };
    pickables.push(obj);
    // 名稱標籤
    const div = document.createElement('div'); div.className = 'tag'; div.textContent = a.name;
    div.addEventListener('click', (ev) => { ev.stopPropagation(); ctx.onAct(a.i); });
    const lab = new CSS2DObject(div); lab.position.set(0, 16, 0); obj.add(lab); a.labelObj = lab;
    marks.push(a);
  });

  acts.forEach((a) => { if (a.kind === 'revisit') { a.focus = (a.ref.focus || new THREE.Vector3(0, 2, 8)).clone(); a.obj = null; a.revisit = a.ref; } });
  // 剩餘空地：民居與樹
  for (const s of free) {
    for (let k = 0; k < 4; k++) {
      const h = Math.random() < 0.3 ? M.sanheyuan() : M.house({ style: pick(['brick', 'brick', 'jp', env.mountain ? 'stone' : 'brick']) });
      h.position.set(s.x + R(-12, 12), 0, s.z + R(-10, 10)); h.rotation.y = R(-0.3, 0.3) + (Math.random() < 0.5 ? 0 : Math.PI / 2);
      if (h.children.length > 6) h.scale.setScalar(0.7);
      root.add(h);
    }
  }
  const treeType = env.sea ? ['palm', 'round', 'banyan'] : env.mountain ? ['conifer', 'round', 'bamboo'] : ['round', 'banyan', 'palm'];
  for (let i = 0; i < 70; i++) {
    const a = Math.random() * Math.PI * 2, d = R(70, 130);
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (env.sea && z < -44) continue; if (env.river && Math.abs(z + 50) < 12) continue;
    const t = M.tree(pick(treeType), R(0.9, 1.6)); t.position.set(x, 0, z); root.add(t);
  }
  for (let x = -60; x <= 60; x += 12) { const t = M.tree('round', 0.8); t.position.set(x + 3, 0, 23.5); root.add(t); }

  // 人物：老街行人、可點擊互動
  const roles = rolesFor(place, env);
  const people = [];
  for (let i = 0; i < 26; i++) {
    const role = roles[i % roles.length];
    const p = M.person({ role: role.name, hat: role.hat, cloth: role.cloth });
    const z = 5 + Math.random() * 6; const x0 = R(-58, 58); let dir = Math.random() < 0.5 ? 1 : -1; let x = x0; let pause = 0;
    p.position.set(x, 0, z); p.userData.pick = { type: 'person', role, line: place.lines[1 + (i % (place.lines.length - 1))] };
    p.userData.tick = (e) => {
      if (p.userData.busy) return;
      if (pause > 0) { pause -= e.dt; M.walkPose(p, 0, 0); return; }
      x += dir * e.dt * 1.6 * e.speed; if (Math.abs(x) > 60) { dir *= -1; pause = R(1, 3); }
      if (Math.random() < 0.002) pause = R(1, 4);
      p.position.x = x; p.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2; M.walkPose(p, e.t * 7 * e.speed + i);
    };
    root.add(p); people.push(p); pickables.push(p);
  }
  // 地標旁的角色（站崗、可互動）
  marks.forEach((a, i) => {
    const role = roles[(i + 2) % roles.length];
    const p = M.person({ role: role.name, hat: role.hat, cloth: role.cloth });
    p.position.copy(a.obj.position).add(new THREE.Vector3(Math.sign(-a.obj.position.x || 1) * 10, 0, 10)); p.position.y = 0;
    p.userData.pick = { type: 'person', role, line: a.line };
    p.userData.tick = (e) => { if (!p.userData.busy) { p.rotation.y = Math.sin(e.t * 0.4 + i) * 0.8; M.walkPose(p, 0, 0); p.userData.limbs.armR.rotation.x = Math.sin(e.t * 1.5 + i) * 0.2; } };
    root.add(p); people.push(p); pickables.push(p);
  });

  // 收集動畫
  root.traverse((o) => { if (o.userData.ticks) ticks.push(...o.userData.ticks); if (o.userData.tick) ticks.push(o.userData.tick); });

  return { root, ticks, acts, env, people, pickables, marks, roles, modern };
}

function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

export function rolesFor(place, env) {
  const t = place.lines.join('');
  const R = [];
  const add = (name, say, o = {}) => R.push({ name, say, ...o });
  if (/茶/.test(t)) add('茶農', '春茶剛採，焙茶的香氣你聞到了嗎？', { hat: 'douli', cloth: '#5a8a4a' });
  if (/礦|金|煤/.test(t)) add('礦工', '戴好安全帽，坑道裡又暗又悶。', { hat: 'helmet', cloth: '#3a4a5a' });
  if (env.sea || /漁|港|船/.test(t)) add('漁夫', '天未亮就出海，回港的魚最新鮮！', { hat: 'douli', cloth: '#2f5d8a' });
  if (/廟|宮|媽祖|信仰/.test(t)) add('廟公', '來拜拜求平安，記得添香油喔。', { cloth: '#8a2a1a' });
  if (/商|貿易|行|市/.test(t)) add('商人', '南北貨、布匹、藥材，樣樣都有！', { cloth: '#1d3f6e' });
  if (/稻|米|田|農/.test(t)) add('農夫', '今年風調雨順，稻穗飽滿。', { hat: 'douli', cloth: '#7a6a4a' });
  if (/客家/.test(t)) add('客家阿婆', '來食粄仔，客家人勤儉又好客。', { cloth: '#2a3a7a' });
  if (/原住民|部落|族/.test(t)) add('部落族人', '歡迎來到我們的部落！', { cloth: '#b02a2a' });
  if (/鐵道|火車|車站/.test(t)) add('站務員', '列車即將進站，請退到黃線後方。', { hat: 'cap', cloth: '#1f2f4a' });
  if (/陶|窯|木雕|工藝|紙傘/.test(t)) add('老師傅', '手藝要一代一代傳下去。', { cloth: '#6b4a32' });
  if (/學|書院/.test(t)) add('學生', '下課囉，去老街買點心！', { cloth: '#f4f4f4' });
  add('遊客', '這條老街好有味道，拍照打卡！', {});
  add('攤販', '剛起鍋的小吃，趁熱吃！', { cloth: '#d47b3a' });
  add('阿公', '我細漢的時陣，這裡攏是田。', { cloth: '#555' });
  return R;
}
