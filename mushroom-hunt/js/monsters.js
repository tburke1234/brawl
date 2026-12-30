// The five monsters. They find their way round walls, climb after you, and hide when you lose them.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const V = () => new THREE.Vector3(), { hypot, min, max, atan2, sin, cos, random, abs, floor, PI } = Math, clamp = THREE.MathUtils.clamp, A = V(), B = V(), C = V();
// stride = metres a second that the walk clip matches. near = how far his face is from yours in the jumpscare
export const KIND = { // cut = seconds until the lights go out in the jumpscare
  deer: { stride: 1.3, near: .72, drop: .10, scream: 0, tall: 1.9, voice: 62, cut: 1.5 }, crawler: { stride: 2.6, near: .66, drop: .05, scream: 1, tall: .8, voice: 95, low: true, cut: 1.5 },
  hound: { stride: 5.9, near: .80, drop: .05, scream: 2, tall: 1.0, voice: 48, low: true, cut: 1.5 }, clown: { stride: 1.0, near: .63, drop: .09, scream: 3, tall: 1.9, voice: 120, cut: 1.7 }, tallman: { stride: 1.35, near: .64, drop: .09, scream: 4, tall: 2.4, voice: 40, cut: 1.7 },
};
const files = {};
export const fetchMonster = k => files[k] ||= new GLTFLoader().loadAsync(`./assets/${k}.glb`);
export class Monster {
  constructor(kind, gltf, scene, g) {
    this.kind = kind; this.k = KIND[kind]; this.g = g; this.root = new THREE.Group(); this.tilt = new THREE.Group(); this.root.add(this.tilt); this.tilt.add(gltf.scene); scene.add(this.root); this.root.visible = false; this.p = this.root.position;
    gltf.scene.traverse(o => { if (o.isMesh) { o.frustumCulled = false; if (/eye/.test(o.material.name)) { o.material.emissiveIntensity = 1.6; o.material.emissive.set(0xffffff); } } if (o.isBone && o.name === 'Head') this.head = o; });
    this.mixer = new THREE.AnimationMixer(gltf.scene); this.clips = {}; for (const c of gltf.animations) this.clips[c.name] = this.mixer.clipAction(c); const j = this.clips.Jumpscare; j.setLoop(THREE.LoopOnce); j.clampWhenFinished = true; this.speed = 0; this.state = 'gone'; this.t = 0; this.flowAt = 0; this.stepAt = 0; this.climb = 0; this.model = gltf.scene;
  }
  play(name, fade = .25) { const a = this.clips[name]; if (!a || this.now === a) return; a.reset().setEffectiveWeight(1).setEffectiveTimeScale(1).play(); if (this.now && fade) a.crossFadeFrom(this.now, fade, false); else this.now?.stop(); this.now = a; }
  hide() { this.root.visible = false; this.state = 'gone'; }
  face(x, z, k) { const y = atan2(x - this.p.x, z - this.p.z), d = y - this.root.rotation.y; this.root.rotation.y += atan2(sin(d), cos(d)) * k; }
  dist() { const h = this.g.body.head; return hypot(this.p.x - h.x, this.p.z - h.z); }
  sees(p) { const h = this.g.body.head; A.copy(p).sub(h); const L = A.length(); A.divideScalar(L); for (let s = .4; s < L - .4; s += .3) if (this.g.world.sdf(h.x + A.x * s, h.y + A.y * s, h.z + A.z * s) < .02) return false; return true; }
  // pick somewhere to stand: "front" where you are looking, or "sneak" out of your sight
  spot(how, near, far) {
    const g = this.g.world.grid(), h = this.g.body.head, f = this.g.body.look(); let best = null, score = -1e9; this.g.world.flow(h.x, h.z);
    for (let i = 0; i < 260; i++) {
      const a = random() * 2 * PI, d = near + random() * (far - near), x = h.x + sin(a) * d, z = h.z + cos(a) * d, ci = floor(x / g.S + g.n / 2), cj = floor(z / g.S + g.n / 2), k = cj * g.n + ci; if (ci < 1 || cj < 1 || ci > g.n - 2 || cj > g.n - 2 || !g.ok[k] || g.d[k] < 0) continue;
      const dot = (sin(a) * f.x + cos(a) * f.z), y = g.y[k], see = this.sees(B.set(x, y + min(1.4, this.k.tall * .8), z)), q = how === 'front' ? dot * 3 + (see ? 3 : 0) - abs(d - (near + far) / 2) * .2 : -dot * 2 + (see ? -4 : 1.5) + random(); if (q > score) { score = q; best = [x, y, z]; }
    }
    if (best) this.p.set(...best); else this.p.set(h.x + f.x * near, this.g.world.floorAt(h.x + f.x * near, h.y, h.z + f.z * near), h.z + f.z * near); this.climb = 0; this.tilt.rotation.x = 0; this.face(h.x, h.z, 1);
  }
  appear() { this.root.visible = true; this.spot('front', this.g.world.head.indoor ? 6 : 8, this.g.world.head.indoor ? 11 : 13); this.stare = false; this.play('Idle', 0); this.state = 'stalk'; this.t = 0; this.g.sound.growl(this.p, this.k.voice, .5); }
  hunt() { this.state = 'hunt'; this.t = 0; this.pause = 9 + random() * 5; this.play('Walk'); }
  scare() {
    const g = this.g, h = g.body.head; this.state = 'scare'; this.t = 0; this.root.visible = true; this.tilt.rotation.x = 0; this.root.scale.setScalar(1); this.play('Jumpscare', 0); const c = this.now; c.time = .42; this.root.position.set(0, 0, 0); this.root.rotation.y = 0; this.mixer.update(0); this.root.updateMatrixWorld(true); this.rel = this.head.getWorldPosition(V()); c.time = .12; // where his head will be when he is in your face
    this.yaw = null; this.hold(0); g.sound.scream(this.k.scream); g.buzz(1, 1300);
  }
  hold(dt) { // stays right in front of you, even if you try to look away
    const h = this.g.body.head, f = this.g.body.look(), want = atan2(f.x, f.z); if (this.yaw === null) this.yaw = want; const d = want - this.yaw; this.yaw += atan2(sin(d), cos(d)) * min(1, dt * 7); this.root.rotation.y = this.yaw + PI; A.copy(this.rel).applyAxisAngle(C.set(0, 1, 0), this.root.rotation.y); this.p.set(h.x + sin(this.yaw) * this.k.near - A.x, h.y - this.k.drop - A.y, h.z + cos(this.yaw) * this.k.near - A.z);
  }
  tick(dt) {
    if (!this.root.visible) return; this.t += dt; const g = this.g, w = g.world, h = g.body.head, p = this.p; this.mixer.update(dt);
    if (this.state === 'stalk') this.face(h.x, h.z, min(1, dt * 3));
    else if (this.state === 'scare') this.hold(dt);
    else if (this.state === 'hunt') {
      const d = this.dist(), t = this.t; let sp = min(11, 1.8 * Math.exp(t / 28)); // a slow walk at first, faster every second: 2.6 m/s after 10 s, 5.3 after 30, 7.5 after 40. Nobody outruns the end of it
      this.pause -= dt; if (this.pause < 0 && t < 30) { this.still = 1.1; this.pause = 9 + random() * 6; this.play('Idle', .1); g.sound.growl(p, this.k.voice, .8); } if (this.still > 0) { this.still -= dt; sp = 0; if (this.still <= 0) this.play('Walk', .12); }
      const early = t < 12; if (!early && this.stare) { this.stare = false; g.blink = .45; this.spot('sneak', 8, 13); this.still = 0; this.play('Walk', 0); g.sound.growl(p, this.k.voice, 1); } // your light blinks, and he is not there any more
       if (early && d < 2.3) { sp = 0; if (!this.stare) { this.stare = true; this.play('Idle', .1); g.sound.growl(p, this.k.voice, 1); } } else if (this.stare && !(this.still > 0)) { this.stare = false; this.play('Walk', .12); } // close already? He stops and stares at you first
      this.face(h.x, h.z, sp ? 0 : min(1, dt * 6)); this.speed = sp; if (sp && this.clips.Walk) this.clips.Walk.timeScale = clamp(sp / this.k.stride, .34, 2.6);
      if (g.now > this.flowAt) { this.flowAt = g.now + .3; w.flow(h.x, h.z); } const n = w.grid(), ci = clamp(floor(p.x / n.S + n.n / 2), 1, n.n - 2), cj = clamp(floor(p.z / n.S + n.n / 2), 1, n.n - 2), here = cj * n.n + ci; let tx = h.x, tz = h.z;
      if (n.d[here] > 2 || (n.d[here] < 0 && d > 1.5)) { let best = n.d[here] < 0 ? 1e9 : n.d[here], bi = -1; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const k = here + j * n.n + i; if (n.d[k] >= 0 && n.d[k] + (i && j ? -.4 : 0) < best && (!(i && j) || (n.ok[here + i] && n.ok[here + j * n.n]))) { best = n.d[k] + (i && j ? -.4 : 0); bi = k; } } if (bi >= 0) { tx = ((bi % n.n) - n.n / 2 + .5) * n.S; tz = (floor(bi / n.n) - n.n / 2 + .5) * n.S; } }
      const dx = tx - p.x, dz = tz - p.z, L = hypot(dx, dz) || 1; const base = n.d[here] >= 0 || n.ok[here] ? n.y[here] : w.floorAt(p.x, p.y + .8, p.z, 6), above = h.y - base - 1.25;
      if (d < 1.5 && above > (this.k.low ? .3 : 1.0)) { this.climb = min(1, this.climb + dt * 4); p.y += max(1.5, sp * .75) * dt; if (p.y > h.y - .8) p.y = h.y - .8; if (d > .75) { p.x += (h.x - p.x) / d * sp * .4 * dt; p.z += (h.z - p.z) / d * sp * .4 * dt; } this.face(h.x, h.z, min(1, dt * 8)); } // up the tree after you
      else { this.climb = max(0, this.climb - dt * 3); if (sp) { const s = min(L, sp * dt); p.x += dx / L * s; p.z += dz / L * s; this.face(p.x + dx, p.z + dz, min(1, dt * 7)); } p.y += clamp(base - p.y, -5 * dt, 3.5 * dt); }
      this.tilt.rotation.x = -this.climb * (this.k.low ? 1.25 : .25);
      if (g.now > this.stepAt && sp) { this.stepAt = g.now + (this.k.low ? .30 : .60) / clamp(sp / 2.2, .8, 3.4); g.sound.step(p, this.k.low ? .75 : 1.15, w.head.indoor); } if (random() < dt * .16) g.sound.growl(p, this.k.voice, .7);
      if (d > (w.head.indoor ? 13 : 17) && t > 6 && !this.sees(B.copy(p).setY(p.y + 1.2))) { this.spot('sneak', 7, 11); g.sound.growl(p, this.k.voice, .9); } // you lost him. He is already somewhere else
      return (!early || d < .8) && B.set(p.x, p.y + min(1.1, this.k.tall * .65), p.z).distanceTo(h) < 1.3 || (!early && d < 1.15 && abs(p.y + .6 - h.y) < 1.3) || t > 70;
    }
  }
  dispose() { this.root.removeFromParent(); }
}
