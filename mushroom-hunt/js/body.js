// You are a gorilla: no legs, two hands. Whatever a hand touches it sticks to, and your body goes the other
// way. Swipe the ground to run, slap down hard to jump, push off walls and trees. Same feel as Handplant.
import * as THREE from 'three';
const V = () => new THREE.Vector3(), { max, min, exp, hypot, abs, sin, cos, ceil, PI } = Math, clamp = THREE.MathUtils.clamp, UP = new THREE.Vector3(0, 1, 0);
export const TUNE = { gravity: 8.8, hand: .07, reach: 1.1, boost: 1.25, top: 7.8, eye: .8, run: 5.2, jump: 4.9, climb: 3.1 };
const BODY = [[0, .16], [-.3, .17]], [D, D2, M, N, P, W, T, F, R] = Array.from({ length: 9 }, V), C = [V(), V()];

export class Body {
  constructor(rig, camera, emit) {
    this.rig = rig; this.camera = camera; this.emit = emit; this.world = null; this.head = V(); this.v = V(); this.past = Array.from({ length: 7 }, V); this.pi = 0; this.free = 0; this.belly = 0; this.grounded = false; this.airT = 0; this.t = 0; this.jumpT = 1; this.climbing = 0; this.wall = V(); this.gait = 0; this.bounceT = 0; this.stick = [0, 0]; this.frozen = false;
    this.hands = [0, 1].map(i => ({ i, local: V(), pos: V(), last: V(), vel: V(), lv: V(), q: new THREE.Quaternion(), n: V().set(0, 1, 0), hist: Array.from({ length: 5 }, V), hi: 0, touch: false, lock: null, valid: false, grip: false, held: false, want: 0, plant: V(), from: V(), pt: 1, busy: false }));
  }
  toWorld(p, out) { return out.copy(p).applyAxisAngle(UP, this.rig.rotation.y).add(this.rig.position); }
  put(p, yaw) { this.v.set(0, 0, 0); this.rig.rotation.y = yaw || 0; this.toWorld(this.camera.position, W); this.rig.position.add(D.set(p.x, p.y + TUNE.eye, p.z).sub(W)); this.toWorld(this.camera.position, this.head); for (const h of this.hands) { h.touch = false; h.lock = null; h.held = true; this.toWorld(h.local, h.pos); h.last.copy(h.pos); h.pt = 1; h.plant.copy(h.pos); h.new = true; } for (const p of this.past) p.set(0, 0, 0); this.free = .2; this.grounded = false; }
  turn(a) { D.copy(this.rig.position).sub(this.head); D.applyAxisAngle(UP, a); this.rig.position.copy(this.head).add(D); this.rig.rotation.y += a; for (const h of this.hands) { h.lock = null; h.touch = false; this.toWorld(h.local, h.pos); h.last.copy(h.pos); } this.free = max(this.free, .05); }
  // move, sliding along anything solid. Returns how hard it hit
  slide(m) {
    let hit = 0; const H = this.head, w = this.world, n = max(1, ceil(m.length() / .05)), sx = m.x / n, sy = m.y / n, sz = m.z / n;
    for (let i = 0; i < n; i++) { H.x += sx; H.y += sy; H.z += sz; for (const [y, r] of BODY) { P.copy(H); P.y += y; const d = w.sdf(P.x, P.y, P.z) - r; if (d >= 0) continue; w.normal(P, N); H.addScaledVector(N, min(-d, .12)); const vn = this.v.dot(N); if (vn < 0) { hit = max(hit, -vn); this.v.addScaledVector(N, -vn); if (N.y > .5) this.belly = .1; } } }
    const L = w.limit; if (w.head.square) { H.x = clamp(H.x, -w.head.square[0], w.head.square[0]); H.z = clamp(H.z, -w.head.square[1], w.head.square[1]); } else { const d = hypot(H.x, H.z); if (d > L) { H.x *= L / d; H.z *= L / d; } }
    return hit;
  }
  // slide a palm from a to b and stop at the first thing it meets
  sweep(a, b, out) { D.subVectors(b, a); const n = max(1, ceil(D.length() / .035)); out.copy(a); for (let i = 1; i <= n; i++) { out.lerpVectors(a, b, i / n); const d = this.world.sdf(out.x, out.y, out.z) - TUNE.hand; if (d < 0) { this.world.normal(out, N); out.addScaledVector(N, -d); return true; } } return false; }
  avg() { D.set(0, 0, 0); for (const p of this.past) D.addScaledVector(p, 1 / 7); return D.length(); }
  bounce(up) { if (this.t - this.bounceT < .25) return; this.bounceT = this.t; this.v.y = up; for (const h of this.hands) { h.touch = false; h.lock = null; } for (const p of this.past) p.set(0, 0, 0); this.free = .22; this.grounded = false; this.jumpT = 0; }

  // ---------------------------------------------------------------- real hands in the headset
  vr(dt) {
    const v = this.v, H = this.head, w = this.world; this.t += dt; this.free = max(0, this.free - dt); this.belly = max(0, this.belly - dt); this.jumpT += dt;
    if (this.frozen) { this.toWorld(this.camera.position, W); this.rig.position.add(M.copy(H).sub(W)); v.set(0, 0, 0); for (const h of this.hands) { this.toWorld(h.local, h.pos); h.touch = false; } return; }
    const was = this.hands.some(h => h.touch);
    if (!was) { v.y = max(v.y - TUNE.gravity * dt, -16); if (this.belly > 0) { const k = exp(-dt * 5); v.x *= k; v.z *= k; } }
    // the left stick is a slow shuffle, for when your arms are tired
    if (hypot(...this.stick) > .01 && (this.belly > 0 || was || this.airT < .1)) { this.look(); M.copy(F).multiplyScalar(-this.stick[1]).addScaledVector(R, this.stick[0]).multiplyScalar(2.2 * dt); this.rig.position.add(M); for (const h of this.hands) { h.pos.add(M); if (h.lock) h.lock = null; } }
    this.toWorld(this.camera.position, W); M.copy(W); if (!was) M.addScaledVector(v, dt); M.sub(H); if (M.length() > 1.2) M.setLength(1.2); const hit = this.slide(M); this.rig.position.add(M.copy(H).sub(W)); if (hit > 2.2) this.emit('thud', H, clamp(hit / 9, .1, 1));
    let n = 0; M.set(0, 0, 0); const total = T.set(0, 0, 0);
    for (const h of this.hands) {
      const cur = C[h.i]; h.off = false; this.toWorld(h.local, cur); h.lv.copy(h.vel).applyAxisAngle(UP, this.rig.rotation.y);
      if (!h.valid) { h.touch = false; h.lock = null; h.pos.copy(cur); continue; }
      D2.subVectors(cur, H); if (D2.length() > TUNE.reach) cur.copy(H).addScaledVector(D2, TUNE.reach / D2.length()); if (h.pos.distanceTo(cur) > 1.3) h.pos.copy(cur);
      const grip = h.grip && !h.busy, fresh = grip && !h.held; h.held = h.grip; if (!grip) h.lock = null; else if (!h.lock && fresh) h.want = .35; h.want = grip ? h.want - dt : 0;
      if (h.lock && h.n.y > .7 && D.subVectors(cur, h.lock).dot(h.n) > .13) { h.lock = null; h.touch = false; } // lift it off the floor and it comes free
      if (grip && !h.lock && h.want > 0) { const d = w.sdf(cur.x, cur.y, cur.z) - TUNE.hand; if (d < .13) { w.normal(cur, N); h.lock = cur.clone().addScaledVector(N, -d); h.n.copy(N); if (!h.touch) this.emit('slap', h.lock, .7, h); h.pos.copy(h.lock); h.touch = true; } }
      if (h.lock) { total.add(D.subVectors(h.lock, cur)); n++; h.off = true; continue; }
      const met = this.sweep(h.pos, cur, P), near = !met && h.touch && w.sdf(cur.x, cur.y, cur.z) - TUNE.hand < .014 && h.lv.dot(h.n) < .25;
      if ((met || near) && !(this.free > 0)) { if (!h.touch) { h.n.copy(N); D2.copy(h.lv).add(v); this.emit('slap', P, clamp(-D2.dot(N) / 4, .06, 1), h); h.pos.copy(P); } total.add(D.subVectors(h.touch ? h.pos : P, cur)); n++; h.off = true; h.touch = true; } else h.touch = false;
    }
    M.copy(total);
    if (n) {
      if (n > 1) M.multiplyScalar(.5); if (M.length() > .6) M.setLength(.6); W.copy(H); v.set(0, 0, 0); this.slide(M); D.subVectors(H, W); this.rig.position.add(D); const now = D.length() / dt; this.past[this.pi++ % 7].copy(D).divideScalar(dt); this.grounded = true; this.airT = 0;
      // a hard shove that runs out of arm: you leave the ground, you do not stop dead
      const L = this.avg(); if (L > 1.5 && now < L * .55 && !this.hands.some(h => h.lock) && this.hands.every(h => !h.touch || D.dot(h.n) > L * .25)) { v.copy(D).multiplyScalar(min(TUNE.boost, TUNE.top / L)); for (const h of this.hands) h.touch = false; for (const p of this.past) p.set(0, 0, 0); this.free = .12; this.grounded = false; if (L > 2.2) this.emit('leap', H, clamp(L / 7, 0, 1)); }
    } else {
      this.airT += dt; if (was) { const L = this.avg(); if (L > .35) { v.copy(D).multiplyScalar(min(TUNE.boost, TUNE.top / L)); if (L > 2.2) this.emit('leap', H, clamp(L / 7, 0, 1)); } } for (const p of this.past) p.set(0, 0, 0); this.grounded = this.belly > 0;
    }
    for (const h of this.hands) { // where each palm ends up
      this.toWorld(h.local, P); if (!h.valid) { h.pos.copy(P); continue; } D2.subVectors(P, H); if (D2.length() > TUNE.reach) P.copy(H).addScaledVector(D2, TUNE.reach / D2.length()); if (h.lock) { h.pos.copy(h.lock); if (h.pos.distanceTo(P) > .55) h.lock = null; continue; }
      T.copy(P); if (this.sweep(h.pos, T, W)) { h.n.lerp(N, .5).normalize(); if (!h.touch) h.pos.copy(W); else h.pos.lerp(W, .04); if (h.pos.distanceTo(T) > .5) h.pos.copy(W); } else h.pos.copy(T);
    }
    if (!isFinite(H.x + H.y + H.z) || H.y < -12) this.lost?.();
  }
  look() { F.set(0, 0, -1).applyQuaternion(this.camera.quaternion); if (abs(F.y) > .97) F.set(0, F.y > 0 ? -1 : 1, 0).applyQuaternion(this.camera.quaternion); F.applyAxisAngle(UP, this.rig.rotation.y); F.y = 0; F.normalize(); R.set(-F.z, 0, F.x); return F; }

  // ---------------------------------------------------------------- keyboard and phone: same body, hands move by themselves
  flat(dt, mx, my, jump) {
    const v = this.v, H = this.head, w = this.world; this.t += dt; this.jumpT += dt; this.look(); if (this.frozen) { v.set(0, 0, 0); return; }
    W.copy(F).multiplyScalar(-my).addScaledVector(R, mx); const l = W.length(); if (l > 1) W.divideScalar(l); const go = W.clone();
    let gap = 9; for (let i = 0, y = H.y; i < 26; i++) { const d = w.sdf(H.x, y, H.z); if (d < .02) { gap = H.y - y; break; } y -= max(d, .02); if (H.y - y > 1.8) break; }
    const was = this.grounded; this.grounded = gap < TUNE.eye + (was ? .12 : .02) && v.y < 1.2 && this.jumpT > .12;
    let climb = false; if (l > .2) { D2.copy(go).normalize(); for (const y of [-.55, -.25, .02]) { P.copy(H).addScaledVector(D2, .42); P.y += y; if (w.sdf(P.x, P.y, P.z) < .16 && w.normal(P, N).y < .5 && N.dot(D2) < -.35) { climb = true; this.wall.copy(N).setY(0).normalize(); } } }
    if (climb) { this.climbing = .12; this.grounded = false; } else if (this.climbing > 0) { this.climbing -= dt; if (this.climbing <= 0) { v.y = max(v.y, 2.7); v.addScaledVector(go, 1.6); } }
    if (this.climbing > 0) { T.copy(go).addScaledVector(this.wall, -go.dot(this.wall)).multiplyScalar(2.4); T.y = TUNE.climb; T.addScaledVector(this.wall, -.7); v.lerp(T, 1 - exp(-dt * 14)); this.airT = 0; if (jump) { v.copy(this.wall).multiplyScalar(3.4).addScaledVector(go, .5); v.y = 4.4; this.climbing = 0; this.jumpT = 0; this.emit('leap', H, .6); } }
    else if (this.grounded) { const k = 1 - exp(-dt * 9); v.x += (go.x * TUNE.run - v.x) * k; v.z += (go.z * TUNE.run - v.z) * k; const b = abs(sin(this.gait * PI)) * .075 * min(1, hypot(v.x, v.z) / 3); v.y = clamp((TUNE.eye + b - gap) * 14, -3, 5); this.airT = 0; if (jump) { v.y = TUNE.jump; v.x *= 1.12; v.z *= 1.12; this.grounded = false; this.jumpT = 0; this.emit('leap', H, .6); } }
    else { this.airT += dt; v.y -= TUNE.gravity * dt; if (l > .1) { const k = 1 - exp(-dt * 1.6); v.x += (go.x * TUNE.run - v.x) * k; v.z += (go.z * TUNE.run - v.z) * k; } }
    const old = P.copy(H).clone(), hit = this.slide(M.copy(v).multiplyScalar(dt)); this.rig.position.add(M.copy(H).sub(old)); if (hit > 4 && !this.grounded) this.emit('thud', H, clamp(hit / 9, .1, 1));
    if (H.y < -12) this.lost?.();
    // hands: planted one after the other while the body goes past
    const sp = this.climbing > 0 ? abs(v.y) : hypot(v.x, v.z), stride = this.climbing > 0 ? .62 : 1.05 + sp * .07, held = this.grounded || this.climbing > 0; if (sp > .35 && held) this.gait += sp * dt / stride; const step = Math.floor(this.gait), side = step % 2; this.look();
    for (const h of this.hands) {
      const e = h.i ? 1 : -1; if (h.new) { h.new = false; h.pos.copy(H).addScaledVector(R, e * .26).addScaledVector(F, .42); h.pos.y -= .6; h.plant.set(H.x, H.y - 9, H.z); } h.pt = min(1, h.pt + dt * (5.4 + sp * .9));
      if (held && !h.busy && ((side === h.i && h.step !== step) || h.plant.distanceTo(H) > 1.3)) {
        h.step = step; h.from.copy(h.pos); h.pt = 0; h.said = false; h.plant.copy(H); if (this.climbing > 0) { h.plant.addScaledVector(this.wall, -.2).addScaledVector(R, e * .24); h.plant.y += .3; D.copy(this.wall).negate(); } else { D.copy(v).setY(0); if (D.length() > .1) D.normalize(); h.plant.addScaledVector(D, sp < .3 ? 0 : min(.5, stride * .4)).addScaledVector(R, e * .23).addScaledVector(F, sp < .3 ? .5 : .2); h.plant.y -= .3; D.set(0, -1, 0); }
        for (let j = 0; j < 14; j++) { const d = w.sdf(h.plant.x, h.plant.y, h.plant.z) - .05; if (d < .005) break; h.plant.addScaledVector(D, min(d, .3)); } w.normal(h.plant, h.n);
      }
      if (h.busy || !held) { T.copy(H).addScaledVector(R, e * .3).addScaledVector(F, .5); T.y -= h.busy ? .16 : .3 - clamp(v.y * .05, -.12, .2); h.pos.addScaledVector(v, dt).lerp(T, 1 - exp(-dt * 14)); h.touch = false; h.plant.copy(h.pos); h.pt = 1; h.n.lerp(UP, .2).normalize(); }
      else { const u = h.pt * h.pt * (3 - 2 * h.pt); h.pos.lerpVectors(h.from, h.plant, u).addScaledVector(this.climbing > 0 ? this.wall : UP, sin(u * PI) * .17); h.touch = h.pt > .85; if (h.touch && !h.said) { h.said = true; if (sp > .5) this.emit('slap', h.pos, .16 + sp * .03, h); } }
    }
  }
  // how fast each hand is really moving, for throwing
  track(dt) { for (const h of this.hands) { h.hist[h.hi++ % 5].copy(h.pos).sub(h.last).divideScalar(max(dt, 1e-3)); h.last.copy(h.pos); } }
  throwSpeed(h, out) { out.set(0, 0, 0); let best = 0; for (const p of h.hist) { out.addScaledVector(p, .2); best = max(best, p.length()); } if (out.lengthSq() > .01) out.setLength((out.length() + best) / 2); return out; }
}
