// The gorilla you are. In the headset you see the arms; people watching see all of it.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const V = () => new THREE.Vector3(), { max, min, sqrt, atan2, sin, cos } = Math, UP = new THREE.Vector3(0, 1, 0), [A, B, C, D, E, X, Y, Z] = Array.from({ length: 8 }, V), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion();
let file; export const loadGorilla = () => file ||= new GLTFLoader().loadAsync('./assets/gorilla.glb');
const basis = (back, fingers, out) => { Y.copy(back).normalize(); Z.copy(fingers).negate().addScaledVector(Y, Y.dot(fingers)); if (Z.lengthSq() < 1e-4) Z.set(Y.y, Y.z, Y.x); Z.normalize(); X.crossVectors(Y, Z); return out.setFromRotationMatrix(M.makeBasis(X, Y, Z)); };
export class Gorilla {
  constructor(gltf, scene, whole) {
    this.root = new THREE.Group(); scene.add(this.root); const part = n => { const m = gltf.scene.getObjectByName(n).clone(); m.frustumCulled = false; this.root.add(m); return m; };
    this.skin = gltf.scene.getObjectByName('HandOpen').material; this.arms = [0, 1].map(i => { const a = { i, open: part('HandOpen'), grip: part('HandGrip'), fore: part('ForeArm'), upper: part('UpperArm'), q: new THREE.Quaternion(), up: new THREE.Vector3(0, 1, 0), wrist: V(), ready: false }; if (!i) for (const m of [a.open, a.grip, a.fore, a.upper]) m.scale.x = -1; return a; });
    if (whole) { this.head = part('Head'); this.torso = part('Torso'); } this.yaw = null; this.whole = whole;
  }
  // which way a hand faces: like the controller in the air, flat on whatever it is touching
  hand(i, h, look, dt) {
    const a = this.arms[i], s = i ? 1 : -1; if (h.wq) { if (h.bare) { A.set(s, 0, 0).applyQuaternion(h.wq); B.set(0, 0, -1).applyQuaternion(h.wq); } else { A.set(s, 0, 0).applyQuaternion(h.wq); B.set(0, -.62, -.78).applyQuaternion(h.wq); } } else { A.set(s * .12, 1, .1); B.copy(look).addScaledVector(X.crossVectors(look, UP), -s * .18); }
    if (h.touch) { B.addScaledVector(h.n, -B.dot(h.n)); if (B.lengthSq() < .06) B.copy(look).addScaledVector(h.n, -look.dot(h.n)).addScaledVector(UP, .3); A.copy(h.n); } basis(A, B, Q); if (!a.ready) a.q.copy(Q); else a.q.slerp(Q, 1 - Math.exp(-dt * (h.touch ? 24 : 32))); a.ready = true; a.shut = !!(h.lock || h.shut); return a.q;
  }
  pose(head, hq, hands, dt) {
    A.set(0, 0, -1).applyQuaternion(hq); if (Math.abs(A.y) > .9) A.set(0, A.y > 0 ? -1 : 1, 0).applyQuaternion(hq); let y = atan2(-A.x, -A.z); if (this.yaw === null) this.yaw = y; const d = atan2(sin(y - this.yaw), cos(y - this.yaw)); this.yaw += d * min(1, dt * (Math.abs(d) > .7 ? 9 : 3)); const c = cos(this.yaw), s = sin(this.yaw); // back = (s, c)
    const tx = head.x + s * .10, ty = head.y - .235, tz = head.z + c * .10; if (this.whole) { this.head.position.copy(head); this.head.quaternion.copy(hq); this.torso.position.set(tx, ty, tz); this.torso.rotation.set(.12, this.yaw, 0, 'YXZ'); }
    for (const a of this.arms) {
      const e = a.i ? 1 : -1, h = hands[a.i], show = h.valid !== false, m = a.shut ? a.grip : a.open; a.open.visible = show && !a.shut; a.grip.visible = show && a.shut; a.fore.visible = a.upper.visible = show; if (!show) continue; m.quaternion.copy(a.q); m.position.copy(h.pos); if (h.touch) m.position.addScaledVector(h.n, -.036);
      const w = a.wrist.set(0, .002, .118).applyQuaternion(a.q).add(m.position), S = B.set(tx + c * e * .215 + s * .02, ty - .05, tz - s * e * .215 + c * .02), L = S.distanceTo(w), l = max(.27, L * .53), k = sqrt(max(0, l * l - L * L / 4)); C.addVectors(S, w).multiplyScalar(.5); D.set(c * e * .75 + s * .55, -.35, -s * e * .75 + c * .55); E.subVectors(w, S).normalize(); D.addScaledVector(E, -D.dot(E)).normalize(); C.addScaledVector(D, k); // the elbow
      const stick = (o, from, to) => { A.subVectors(to, from); const n = A.length(); Q.setFromUnitVectors(Z.set(0, 0, 1), A.divideScalar(n || 1)); o.position.copy(from); o.quaternion.copy(Q); o.scale.z = n / .45; o.scale.y = .82; o.scale.x = Math.sign(o.scale.x) * .82; }; stick(a.fore, w, C); stick(a.upper, C, S);
    }
  }
}
