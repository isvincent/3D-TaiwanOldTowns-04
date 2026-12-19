// Rapier 物理：箱子、木桶、竹籃可以拖曳、拋擲、堆疊（延遲載入 WASM，不拖慢首頁）
import * as THREE from 'three';

let RAPIER = null, loading = null;
export function loadRapier() {
  if (RAPIER) return Promise.resolve(RAPIER);
  if (!loading) loading = import('../vendor/rapier.es.js').then(async (m) => { await m.init(); RAPIER = m; return m; });
  return loading;
}

export class Physics {
  constructor(town) {
    const R = RAPIER;
    this.world = new R.World({ x: 0, y: -9.81, z: 0 });
    this.bodies = new Map();
    // 地面（街道與廣場一帶是平地）
    this.world.createCollider(R.ColliderDesc.cuboid(160, 0.5, 160).setTranslation(0, -0.5, 0).setFriction(0.9));
    // 街屋當作牆
    for (const c of town.colliders) this.world.createCollider(R.ColliderDesc.cuboid(c.w / 2, c.h / 2, c.d / 2).setTranslation(c.x, c.h / 2, c.z));
    // 範圍外牆，避免丟出地圖
    for (const [x, z, w, d] of [[0, 60, 160, 1], [0, -60, 160, 1], [90, 0, 1, 60], [-90, 0, 1, 60]]) this.world.createCollider(R.ColliderDesc.cuboid(w, 20, d).setTranslation(x, 20, z));
    for (const it of town.items) {
      const q = it.quaternion; const p = it.position;
      const bd = R.RigidBodyDesc.dynamic().setTranslation(p.x, p.y + 0.2, p.z).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }).setLinearDamping(0.4).setAngularDamping(0.6);
      const body = this.world.createRigidBody(bd);
      const s = it.userData.item.size;
      const cd = it.userData.item.kind === 'crate' ? R.ColliderDesc.cuboid(s[0], s[1], s[2]) : R.ColliderDesc.cylinder(s[1], s[0]);
      cd.setRestitution(0.25).setFriction(0.8).setDensity(it.userData.item.kind === 'basket' ? 0.4 : 1);
      this.world.createCollider(cd, body);
      this.bodies.set(it, body);
    }
    this.drag = null; this.acc = 0;
    this.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -2.2);
    this.tmp = new THREE.Vector3();
  }
  startDrag(item, ray) {
    const b = this.bodies.get(item); if (!b) return false;
    b.wakeUp(); this.drag = { item, body: b, target: item.position.clone().setY(2.2) };
    this.moveDrag(ray); return true;
  }
  moveDrag(ray) {
    if (!this.drag) return;
    if (ray.intersectPlane(this.plane, this.tmp)) { this.tmp.x = THREE.MathUtils.clamp(this.tmp.x, -85, 85); this.tmp.z = THREE.MathUtils.clamp(this.tmp.z, -55, 55); this.drag.target.copy(this.tmp); }
  }
  endDrag() { this.drag = null; }
  step(dt) {
    this.acc += Math.min(dt, 0.1);
    while (this.acc >= 1 / 60) {
      if (this.drag) {
        const b = this.drag.body; const p = b.translation(); const t = this.drag.target;
        b.setLinvel({ x: (t.x - p.x) * 12, y: (t.y - p.y) * 12, z: (t.z - p.z) * 12 }, true);
        const av = b.angvel(); b.setAngvel({ x: av.x * 0.8, y: av.y * 0.8, z: av.z * 0.8 }, true);
      }
      this.world.step(); this.acc -= 1 / 60;
    }
    for (const [it, b] of this.bodies) { const p = b.translation(), q = b.rotation(); it.position.set(p.x, p.y, p.z); it.quaternion.set(q.x, q.y, q.z, q.w); }
  }
  dispose() { this.world.free(); this.bodies.clear(); }
}
