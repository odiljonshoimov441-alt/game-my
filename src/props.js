// Barrels that can be pushed, blown away, rolled down a hill and broken. They sleep until something touches them, so they cost nothing while they stand.
// They are only for show and feel: they do not stop fighters or shots, so two computers never have to agree about them.
import { THREE as G, CHEAP, fx, fr } from './engine.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { surface } from './nature.js';
const RAD = 0.36, HALF = 0.5, UP = new G.Vector3(0, 1, 0), ax = new G.Vector3(), to = new G.Vector3(), w1 = new G.Vector3(), dq = new G.Quaternion(), one = new G.Quaternion(), m4 = new G.Matrix4(), size = new G.Vector3(1, 1, 1);
const tint = (g, c) => { g = g.toNonIndexed(); const k = new G.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new G.BufferAttribute(a, 3)); return g; };
export const plank = () => new G.BoxGeometry(0.5, 2.6, 0.26);
export class Props {
  /** ground(x,z): height; clear(p,r,y): pushes p out of walls, true if it did; onBreak(prop) */
  constructor(scene, ground, clear, onBreak, max = 90) {
    this.ground = ground; this.clearOf = clear; this.onBreak = onBreak; this.max = max; this.list = [];
    const body = new G.CylinderGeometry(0.34, 0.34, HALF * 2, 14, 4), p = body.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.12 * (1 - (p.getY(i) / HALF) ** 2); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } body.computeVertexNormals();
    const hoop = (y, r) => { const g = new G.CylinderGeometry(r, r, 0.07, 14, 1, true); g.translate(0, y, 0); return tint(g, 0x3b3a3c); };
    this.mesh = new G.InstancedMesh(mergeGeometries([tint(body, 0x8a5f38), hoop(0.38, 0.372), hoop(-0.38, 0.372), hoop(0.14, 0.392), hoop(-0.14, 0.392)]), surface('wood', 0.8, 0.03, { roughness: 0.8 }), max); this.mesh.count = 0; this.mesh.castShadow = this.mesh.receiveShadow = !CHEAP; this.mesh.frustumCulled = false; scene.add(this.mesh);
  }
  /** spots: [{ x, z }] */
  set(spots) {
    this.list = spots.slice(0, this.max).map((s) => ({ x: s.x, z: s.z, y: this.ground(s.x, s.z) + HALF, vx: 0, vy: 0, vz: 0, w: new G.Vector3(), q: new G.Quaternion().setFromAxisAngle(UP, s.x * 7), awake: false, still: 0, hp: 3 }));
    this.mesh.count = this.list.length; this.list.forEach((o, i) => this.put(o, i)); this.mesh.instanceMatrix.needsUpdate = true;
  }
  put(o, i) { if (o.gone) m4.makeScale(0, 0, 0); else m4.compose(to.set(o.x, o.y, o.z), o.q, size); this.mesh.setMatrixAt(i, m4); }
  wake(o) { o.awake = true; o.still = 0; }
  smash(o) { if (o.gone) return; o.gone = true; o.awake = true; this.onBreak(o); }
  /** a blow at a point: things near it fly away from it; hurt = how much of a barrel's strength (3) it takes when it is right there */
  blast(x, y, z, r, power, hurt = 0, dx = 0, dz = 0) {
    for (const o of this.list) { if (o.gone) continue; const ex = o.x - x, ey = o.y - y, ez = o.z - z, d = Math.hypot(ex, ey, ez); if (d > r) continue; const k = 1 - d / r * 0.7, h = Math.hypot(ex, ez) || 1; o.hp -= hurt * k; if (o.hp <= 0) { this.smash(o); continue; }
      o.vx += (ex / h * power + dx) * k; o.vz += (ez / h * power + dz) * k; o.vy += power * 0.55 * k; o.w.set(fr(-1, 1), fr(-0.4, 0.4), fr(-1, 1)).multiplyScalar(power * k); this.wake(o); }
  }
  /** a fighter walks into them */
  touch(u) {
    for (const o of this.list) { if (o.gone) continue; const ex = o.x - u.x, ez = o.z - u.z; if (ex > 0.85 || ex < -0.85 || ez > 0.85 || ez < -0.85) continue; const d = Math.hypot(ex, ez); if (d > 0.85 || o.y - u.y > 1.9 || o.y - u.y < -0.8) continue;
      const nx = d > 0.01 ? ex / d : 1, nz = d > 0.01 ? ez / d : 0, v = (u.vx + (u.kx || 0)) * nx + (u.vz + (u.kz || 0)) * nz, now = o.vx * nx + o.vz * nz, add = Math.max(1.2, v * 1.15) - now; if (add <= 0) continue; o.vx += nx * add; o.vz += nz * add; if (v > 6.5) { o.vy += 1.6; o.w.set(nz * 5, 0, -nx * 5); } this.wake(o); }
  }
  update(dt) {
    let any = false; const L = this.list;
    for (let i = 0; i < L.length; i++) {
      const o = L[i]; if (!o.awake) continue; any = true; if (o.gone) { o.awake = false; this.put(o, i); continue; }
      const lx = o.x, lz = o.z; o.vy -= 22 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; ax.copy(UP).applyQuaternion(o.q); const sp = Math.hypot(o.vx, o.vz);
      if (sp > 0.3) { const p = { x: o.x, z: o.z }; if (this.clearOf(p, RAD, o.y)) { const nx = p.x - o.x, nz = p.z - o.z, l = Math.hypot(nx, nz); o.x = p.x; o.z = p.z; if (l > 1e-4) { const n = (o.vx * nx + o.vz * nz) / l; if (n < 0) { o.vx -= nx / l * n * 1.45; o.vz -= nz / l * n * 1.45; if (n < -11) { this.smash(o); this.put(o, i); continue; } } } } }
      const reach = Math.abs(ax.y) * HALF + Math.sqrt(Math.max(0, 1 - ax.y * ax.y)) * RAD, g = this.ground(o.x, o.z) + reach;
      if (o.y < g + 0.02) {
        if (o.y < g) o.y = g; const hit = -o.vy; if (hit > 15) { this.smash(o); this.put(o, i); continue; } o.vy = hit > 2.2 ? hit * 0.34 : 0;
        const upright = Math.abs(ax.y) > 0.78 && sp < 2.6, sx = (this.ground(o.x + 0.45, o.z) - this.ground(o.x - 0.45, o.z)) / 0.9, sz = (this.ground(o.x, o.z + 0.45) - this.ground(o.x, o.z - 0.45)) / 0.9;
        if (upright) { const f = Math.exp(-5 * dt); o.vx *= f; o.vz *= f; o.w.multiplyScalar(Math.exp(-12 * dt)); to.set(0, Math.sign(ax.y), 0); }
        else {
          to.set(ax.x, 0, ax.z); if (to.lengthSq() < 0.02) to.set(o.vz || 1, 0, -o.vx); to.normalize(); const pull = Math.hypot(sx, sz) > 0.09 ? 12 : 0; o.vx -= sx * pull * dt; o.vz -= sz * pull * dt;
          const a = o.vx * to.x + o.vz * to.z, fa = 1 - Math.exp(-5 * dt); o.vx -= to.x * a * fa; o.vz -= to.z * a * fa; const f = Math.exp(-0.75 * dt); o.vx *= f; o.vz *= f; // it slides badly along itself and rolls well across
          w1.set(o.vz / RAD, 0, -o.vx / RAD); o.w.lerp(to.clone().multiplyScalar(w1.dot(to)), 1 - Math.exp(-14 * dt));
        }
        dq.setFromUnitVectors(ax, to); o.q.premultiply(one.identity().slerp(dq, 1 - Math.exp(-9 * dt)));
        if (Math.hypot(o.vx, o.vz) < 0.22 && o.vy === 0) { if ((o.still += dt) > 0.5) { o.awake = false; o.vx = o.vz = 0; } } else o.still = 0;
      }
      const w = o.w.length(); if (w > 0.01) o.q.premultiply(dq.setFromAxisAngle(w1.copy(o.w).divideScalar(w), w * dt)); o.q.normalize(); if (!Number.isFinite(o.x + o.y + o.z)) { o.x = lx; o.z = lz; o.y = this.ground(lx, lz) + HALF; o.vx = o.vy = o.vz = 0; o.q.identity(); }
      this.put(o, i);
    }
    if (any) this.mesh.instanceMatrix.needsUpdate = true;
  }
}
