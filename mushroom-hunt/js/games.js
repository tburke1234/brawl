// The five mini games. Each lasts one to two minutes. When the lights go out they keep going... until only the last one is left.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { hypot, random, min, max, sin, cos, atan2, PI, abs, sign } = Math, clamp = THREE.MathUtils.clamp, T = V(), N = V(), D = V();
const pickN = (list, n) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, n); }, v3 = a => V(a[0], a[1], a[2]), any = a => a[Math.floor(random() * a.length)];
const YAY = ['#ffd23a', '#ff5a8a', '#5ad1ff', '#8dff7a'];

class Game {
  constructor(g) { this.g = g; this.t = 0; this.got = 0; this.dark = false; this.over = false; }
  get left() { return this.total - this.got; }
  // did a hand (or on a computer, your body) reach this spot?
  reach(p, r) { const b = this.g.body; for (const h of b.hands) { if (h.pos.distanceTo(p) < r || T.addVectors(h.pos, h.last).multiplyScalar(.5).distanceTo(p) < r) return h; } return !this.g.vr && b.head.distanceTo(T.set(p.x, p.y + .45, p.z)) < r + .45 ? b.hands[1] : b.head.distanceTo(p) < r + .1 ? b.hands[1] : null; }
  score(p, n = 1, colors = YAY) { this.got += n; this.g.stage.puff(p, colors); this.g.sound.pop(this.got, this.dark); this.g.buzz(.6, 60); if (this.got >= this.total) this.over = true; }
  bait() { return null; }
  tick(dt) { this.t += dt; }
  lightsOut() { this.dark = true; }
  // walking about on the ground without going through things
  roam(t, dx, dz, speed, dt, r = .22) {
    const w = this.g.world, l = hypot(dx, dz) || 1; dx /= l; dz /= l; let d = w.sdf(t.p.x + dx * .45, t.p.y + .3, t.p.z + dz * .45); if (d < r) { w.normal(T.set(t.p.x + dx * .4, t.p.y + .3, t.p.z + dz * .4), N); N.y = 0; if (N.lengthSq() > .01) { N.normalize(); const k = dx * N.x + dz * N.z; if (k < 0) { dx -= N.x * k * 1.4; dz -= N.z * k * 1.4; const q = hypot(dx, dz); if (q < .15) { t.side ||= random() < .5 ? -1 : 1; dx = -N.z * t.side; dz = N.x * t.side; } } } } else t.side = 0;
    const lim = w.limit - 1.6, R = hypot(t.p.x, t.p.z); if (R > lim) { dx -= t.p.x / R * 1.5; dz -= t.p.z / R * 1.5; } const q = hypot(dx, dz) || 1; dx /= q; dz /= q; const nx = t.p.x + dx * speed * dt, nz = t.p.z + dz * speed * dt; if (w.sdf(nx, t.p.y + .3, nz) > .1) { t.p.x = nx; t.p.z = nz; } else { t.stuck = (t.stuck || 0) + dt; if (t.stuck > .5) { t.stuck = 0; t.side = -(t.side || 1); t.head = random() * 6.28; } }
    const f = w.floorAt(t.p.x, t.p.y + .7, t.p.z, 6); if (!t.air) t.p.y += clamp(f - t.p.y, -6 * dt, 6 * dt); let a = atan2(dx, dz) - t.yaw; a = atan2(sin(a), cos(a)); t.yaw += a * min(1, dt * 10); t.go = speed; return f;
  }
  flee(t, speed, dt, wob = 1) { const h = this.g.body.head; let dx = t.p.x - h.x, dz = t.p.z - h.z; const a = sin(this.t * 1.7 + t.seed * 5) * wob, c = cos(a), s = sin(a); return this.roam(t, dx * c - dz * s, dx * s + dz * c, speed, dt); }
}

// ---------------------------------------------------------------- 1. the forest
export class Mushrooms extends Game {
  static map = 'forest'; static title = 'Mushroom Hunt'; static how = 'Grab 14 mushrooms with your hands.\nSome hide up high. Some run away.'; static icon = 'mushrooms'; static monster = 'deer';
  constructor(g) { super(g); this.total = 14; this.limit = 115; }
  start() { const s = this.g.world.spots, low = pickN(s.low, 9), high = pickN(s.high, 4); this.list = [...low.map((p, i) => Object.assign(this.g.stage.add(i < 4 ? any(['shroom', 'shroomPink']) : 'shroomBlue', v3(p)), { run: i >= 4 })), ...high.map(p => this.g.stage.add('shroomPink', v3(p)))]; this.list.forEach(t => { t.yaw = random() * 6.28; t.puff = 1; }); }
  tick(dt) {
    super.tick(dt); const h = this.g.body.head;
    if (!this.king && this.list.length === 0 && this.got === 13) { const p = v3(any(this.g.world.spots.low.filter(q => { const d = hypot(q[0] - h.x, q[2] - h.z); return d > 7 && d < 15; }))); this.king = this.g.stage.add('king', p, 2.3); this.king.lives = 3; this.list.push(this.king); if (!this.dark) { this.g.say('The KING! Bonk him 3 times!', 3, '#ffd23a'); this.g.sound.fanfare(); } }
    for (const t of [...this.list]) {
      const d = hypot(t.p.x - h.x, t.p.z - h.z); t.go = 0; t.rest = max(0, (t.rest || 0) - dt); t.hurt = max(0, (t.hurt || 0) - dt);
      if (this.dark) { let a = atan2(h.x - t.p.x, h.z - t.p.z); t.yaw = a; } // they stop playing and just look at you
      else if (t === this.king) { if (d < 7 && !t.rest) { this.flee(t, 4.6 - t.lives * .35, dt, 1.2); t.puff -= dt / 4.5; if (t.puff < 0) { t.rest = 1.8; t.puff = 1; } } }
      else if (t.run) { if (t.scared) { this.flee(t, 3.9 * (.55 + .45 * t.puff), dt); t.puff -= dt / 5; if (t.puff < 0 || d > 9) { t.scared = false; t.rest = 2.2; t.puff = 1; } } else if (d < 4.2 && !t.rest) { t.scared = true; this.g.sound.squeak(t.p); } }
      if (t.hurt || !this.reach(T.copy(t.p).setY(t.p.y + .25 * t.s).clone(), .30 * t.s)) continue; if (this.dark && this.left <= 1) continue;
      if (t === this.king && --t.lives > 0) { t.s = .9 + t.lives * .45; t.hurt = .8; t.rest = 0; t.puff = 1; this.g.sound.bonk(t.p); this.g.buzz(1, 90); this.g.stage.puff(t.p, ['#ffe25a', '#ffb31e'], 14); this.g.say(`${t.lives} more!`, 1.2, '#ffd23a'); continue; }
      this.list.splice(this.list.indexOf(t), 1); this.g.stage.remove(t); this.score(T.copy(t.p).setY(t.p.y + .3).clone());
    }
  }
  lightsOut() { super.lightsOut(); for (const t of this.list) { t.run = false; } }
  bait() { return this.left <= 1 && this.list[0]?.p; }
}

// ---------------------------------------------------------------- 2. the poolrooms
export class Ducks extends Game {
  static map = 'pool'; static title = 'Duck Rush'; static how = 'Touch ducks and they follow you, up to 3 at a time.\nLead them to the big fountain in the middle!'; static icon = 'ducks'; static monster = 'crawler';
  constructor(g) { super(g); this.total = 10; this.limit = 120; this.line = []; this.trail = []; }
  start() {
    const s = this.g.world.spots, st = this.g.stage; this.tub = v3(s.tub[0]); this.list = []; const pools = s.water;
    for (let i = 0; i < 5; i++) { const w = pools[(i + 1) % pools.length], t = st.add(['duck', 'duckPink', 'duckBlue'][i % 3], V(w[0], w[1], w[2])); t.pool = w; t.fast = i % 2 === 0; t.head = random() * 6.28; this.place(t); this.list.push(t); }
    for (const p of pickN(s.low, 3)) this.list.push(Object.assign(st.add('duck', v3(p)), { dry: true })); for (const p of pickN(s.high, 2)) this.list.push(Object.assign(st.add('duckGold', v3(p)), { dry: true })); this.arrow = st.add('arrow', this.tub.clone().setY(this.tub.y + .9), 1.4); this.list.forEach(t => { t.s = 1.25; t.yaw = random() * 6.28; });
  }
  place(t) { const w = t.pool; for (let i = 0; i < 40; i++) { t.p.set(w[0] + (random() - .5) * (w[3] - 1.6), w[1] - .03, w[2] + (random() - .5) * (w[4] - 1.6)); if (this.g.world.sdf(t.p.x, t.p.y, t.p.z) > .3) return; } }
  tick(dt) {
    super.tick(dt); const h = this.g.body.head; this.trail.unshift(h.clone()); if (this.trail.length > 400) this.trail.pop(); this.arrow.obj.visible = this.line.length > 0;
    for (const t of [...this.list]) {
      const d = hypot(t.p.x - h.x, t.p.z - h.z);
      if (t.pool) { const w = t.pool, flee = t.fast && d < 3.2 && !t.tired, sp = this.dark ? 0 : flee ? 2.7 : t.tired ? .25 : .5; if (flee) { t.puff = (t.puff ?? 3.4) - dt; if (t.puff < 0) t.tired = 1.8; } else if (t.tired) { t.tired = max(0, t.tired - dt); t.puff = 3.4; } if (this.dark) t.yaw = atan2(h.x - t.p.x, h.z - t.p.z); else { if (flee) { const a = atan2(t.p.x - h.x, t.p.z - h.z); let e = a - t.head; t.head += atan2(sin(e), cos(e)) * min(1, dt * 5); } else t.head += sin(this.t * .7 + t.seed) * dt; const nx = t.p.x + sin(t.head) * sp * dt, nz = t.p.z + cos(t.head) * sp * dt; if (abs(nx - w[0]) > w[3] / 2 - .4 || abs(nz - w[2]) > w[4] / 2 - .4 || this.g.world.sdf(nx, t.p.y, nz) < .28) t.head += 1.9 * (1 + random()) * (t.turn ||= random() < .5 ? -1 : 1) * dt * 8; else { t.p.x = nx; t.p.z = nz; } let e = t.head - t.yaw; t.yaw += atan2(sin(e), cos(e)) * min(1, dt * 6); } }
      if (this.line.length < 3 && !(this.dark && this.left - this.line.length <= 1) && this.reach(T.copy(t.p).setY(t.p.y + .2).clone(), .36)) { this.list.splice(this.list.indexOf(t), 1); this.line.push(t); t.pool = null; t.dry = true; this.g.sound.quack(t.p, this.dark); this.g.stage.puff(t.p, ['#ffffff', '#9fe8ff'], 8); this.g.buzz(.6, 50); if (this.line.length === 3) this.g.say('Full! To the fountain!', 1.8); }
    }
    this.line.forEach((t, i) => { let k = 0, L = 0, want = .75 + i * .55; while (k < this.trail.length - 1 && L < want) { L += this.trail[k].distanceTo(this.trail[k + 1]); k++; } const q = this.trail[k], w = this.g.world; T.set(q.x, max(w.floorAt(q.x, q.y, q.z, 9), w.head.water - .05), q.z); const m = t.p.distanceTo(T); t.go = m * 6; if (m > .02) { let e = atan2(T.x - t.p.x, T.z - t.p.z) - t.yaw; t.yaw += atan2(sin(e), cos(e)) * min(1, dt * 9); } t.p.lerp(T, 1 - Math.exp(-dt * 10)); });
    if (this.line.length && hypot(h.x - this.tub.x, h.z - this.tub.z) < 2.7 && h.y > this.tub.y - 2.6) { const t = this.line.shift(); if (this.dark && this.left <= 1) { this.line.unshift(t); return; } t.p.set(this.tub.x + sin(this.got * 2.4) * (.2 + this.got * .035), this.tub.y + .05, this.tub.z + cos(this.got * 2.4) * (.2 + this.got * .035)); t.go = 0; t.dry = false; t.s = .95; this.g.sound.splash(t.p); this.score(this.tub.clone().setY(this.tub.y + .5)); this.wait = .25; }
  }
  bait() { return this.left - this.line.length <= 1 && (this.list[0]?.p || (this.left <= 1 && this.tub)); }
}

// ---------------------------------------------------------------- 3. the farm
export class Chickens extends Game {
  static map = 'farm'; static title = 'Chicken Tag'; static how = 'Tag 12 chickens with your hands.\nThey dodge and they flap. Corner them!'; static icon = 'chickens'; static monster = 'hound';
  constructor(g) { super(g); this.total = 12; this.limit = 115; }
  start() { const s = this.g.world.spots; this.list = pickN(s.low, 11).map((p, i) => Object.assign(this.g.stage.add(['hen', 'henBrown', 'henBlack'][i % 3], v3(p)), { yaw: random() * 6.28, puff: 1, quick: 2.8 + i * .1, head: random() * 6.28 })); this.coop = v3(s.coop[0]); }
  tick(dt) {
    super.tick(dt); const h = this.g.body.head;
    if (!this.boss && this.got === 11) { const p = v3(any(this.g.world.spots.low.filter(q => hypot(q[0] - h.x, q[2] - h.z) > 8))); this.boss = Object.assign(this.g.stage.add('rooster', p, 1.7), { puff: 1, quick: 4.5, head: 0 }); this.list.push(this.boss); if (!this.dark) { this.g.say('The ROOSTER! Get him!', 3, '#ffd23a'); this.g.sound.crow(p); } }
    for (const t of [...this.list]) {
      const d = hypot(t.p.x - h.x, t.p.z - h.z); t.go = 0; if (this.dark) { t.yaw = atan2(h.x - t.p.x, h.z - t.p.z); t.p.y += ((t.air ? this.g.world.floorAt(t.p.x, t.p.y + .1, t.p.z) : t.p.y) - t.p.y) * min(1, dt * 6); t.air = false; }
      else {
        if (t.air) { t.vy -= 7 * dt; t.p.y += t.vy * dt; const f = this.flee(t, 4.6, dt, .4); if (t.vy < 0 && t.p.y <= f) { t.p.y = f; t.air = false; } }
        else if (d < 5.2 && !t.tired) { this.flee(t, t.quick * (.7 + .3 * t.puff), dt, .9); t.puff -= dt / 4.2; if (t.puff < 0) t.tired = 2; if (d < 1.5 && random() < dt * 1.9) { t.air = true; t.vy = 3.6 + random(); this.g.sound.cluck(t.p, 1.5); this.g.stage.puff(T.copy(t.p).setY(t.p.y + .3).clone(), ['#ffffff', '#f0e2cc'], 6, 1); } else if (random() < dt * .8) this.g.sound.cluck(t.p); }
        else { if (t.tired) { t.tired = max(0, t.tired - dt); t.puff = t.tired ? 0 : 1; } else t.puff = min(1, t.puff + dt * .3); if (sin(this.t * .6 + t.seed * 7) > .2 && !t.tired) { t.head += (random() - .5) * dt * 6; this.roam(t, sin(t.head), cos(t.head), .8, dt); } if (random() < dt * .06) this.g.sound.cluck(t.p, .8); }
      }
      if (this.dark && this.left <= 1) continue; if (!this.reach(T.copy(t.p).setY(t.p.y + .32 * t.s).clone(), .30 * t.s)) continue;
      this.list.splice(this.list.indexOf(t), 1); this.g.stage.remove(t); this.g.sound.cluck(t.p, 1.7); this.score(T.copy(t.p).setY(t.p.y + .3).clone(), 1, ['#ffffff', '#f4e6cf', '#ffd23a']);
    }
  }
  bait() { return this.left <= 1 && this.list[0]?.p; }
}

// ---------------------------------------------------------------- 4. the carnival
export class Cans extends Game {
  static map = 'carnival'; static title = 'Can Smash'; static how = 'Squeeze to get a ball, swing your arm and let go.\nKnock everything down. 4 waves!'; static howFlat = 'Click or tap to throw a ball where you look.\nKnock everything down. 4 waves!'; static icon = 'hits'; static monster = 'clown';
  constructor(g) { super(g); this.total = 36; this.limit = 120; this.wave = 0; this.balls = []; this.items = []; this.hold = [null, null]; this.cool = 0; }
  start() { this.booths = this.g.world.spots.booth.map(v3); this.next(); }
  // booth space: x sideways, y up, z towards you
  spot(b, x, y, z) { return V(this.booths[b].x + x, y, this.booths[b].z + z); }
  can(b, x, y, z, extra) { const t = this.g.stage.add(any(['can', 'canBlue', 'canGreen']), this.spot(b, x, y, z), 1.35); return this.items.push(Object.assign(t, { b, home: x, r: .14, hy: .115 }, extra)), t; }
  next() {
    this.wave++; const st = this.g.stage, W = this.wave; if (W > 1 && !this.dark) { this.g.say(['', '', 'Wave 2: they move!', 'Wave 3: balloons!', 'Last wave: stars!'][W], 2.2, '#ffd23a'); this.g.sound.fanfare(); }
    if (W === 1) for (let b = 0; b < 3; b++) { const rows = []; for (const [n, y] of [[3, .65], [2, .88], [1, 1.11]]) rows.push(Array.from({ length: n }, (_, i) => this.can(b, (i - (n - 1) / 2) * .19, y, -1.28))); rows.forEach((r, k) => r.forEach((c, i) => { c.on = k ? [rows[k - 1][i], rows[k - 1][i + 1]] : null; })); }
    if (W === 2) for (let b = 0; b < 3; b++) for (let i = 0; i < 3; i++) this.can(b, -1.2 + i * 1.2, i % 2 ? .65 : 1.31, -1.28, { slide: i % 2 ? 1.0 : -1.2, ph: i * 1.9 });
    if (W === 3) for (let i = 0; i < 6; i++) { const b = i % 3, t = st.add(i % 2 ? 'balloon' : 'balloonBlue', this.spot(b, (random() - .5) * 3, .4 - i * .5, -.5), 1); this.items.push(Object.assign(t, { b, r: .21, rise: .55 + random() * .25, balloon: true, hy: 0 })); }
    if (W === 4) for (let i = 0; i < 3; i++) { const b = i, t = st.add('star', this.spot(b, 0, 1.2, -.7), 1.15); this.items.push(Object.assign(t, { b, r: .24, star: true, ph: i * 1.9, sp: 1.4 + i * .22, hy: 0 })); }
  }
  ballIn(i) { if (this.hold[i]) return; const h = this.g.body.hands[i]; h.busy = true; this.hold[i] = this.g.stage.add('ball', h.pos, 1.15); this.g.buzz(.4, 30, i); }
  release(i) { const b = this.hold[i]; if (!b) return; const h = this.g.body.hands[i]; h.busy = false; this.hold[i] = null; this.g.body.throwSpeed(h, D); D.multiplyScalar(1.75); if (D.length() > 19) D.setLength(19); this.help(b.p, D); this.fly(b, D); }
  // a throw that was nearly right gets a gentle nudge towards what you were aiming at
  help(from, v) { const sp = hypot(v.x, v.z); if (sp < 2.2) return; let best = .34, hit = null; for (const t of this.items) { if (t.down || !t.obj.visible) continue; const x = t.p.x - from.x, z = t.p.z - from.z, a = abs(atan2(v.x * z - v.z * x, v.x * x + v.z * z)); if (a < best) { best = a; hit = t; } } if (!hit) return; const x = hit.p.x - from.x, z = hit.p.z - from.z, L = hypot(x, z), s = max(sp, 6.5), T0 = L / s, vy = (hit.p.y + hit.hy - from.y) / T0 + 4.9 * T0, k = .8; v.x += (x / L * s - v.x) * k; v.z += (z / L * s - v.z) * k; v.y += (vy - v.y) * k; }
  fly(b, v) { b.v.copy(v); b.life = 5; this.balls.push(b); this.g.sound.whoosh(v.length()); if (this.balls.length > 14) this.g.stage.remove(this.balls.shift()); }
  tap() { if (this.cool > 0) return; this.cool = .22; const c = this.g.body.camera, b = this.g.stage.add('ball', this.g.body.head.clone().addScaledVector(c.getWorldDirection(T), .35), 1.15); this.fly(b, c.getWorldDirection(D).multiplyScalar(14).add(N.set(0, 1.1, 0))); this.g.body.hands[1].pos.copy(b.p); }
  knock(t, v) {
    if (t.down) return; if (this.dark && this.left <= 1) { this.trap = true; return; } t.down = true; t.fall = 2.2; t.tumble = true; t.v.copy(v).multiplyScalar(.42).add(N.set((random() - .5) * 1.6, 1.2 + random(), (random() - .5))); t.w = V(random() * 14 - 7, random() * 14 - 7, random() * 14 - 7); this.got++; this.g.sound.clang(t.p, t.balloon ? 'pop' : t.star ? 'star' : 'can', this.dark); this.g.buzz(.5, 40); if (t.balloon || t.star) { this.g.stage.puff(t.p, t.star ? ['#ffe25a', '#fff'] : ['#ff4d5e', '#3aa0ff'], 14); this.drop(t); } if (this.got >= this.total) this.over = true;
    for (const o of this.items) if (o.on && !o.down && o.on.some(q => q === t)) o.shaky = .12 + random() * .1;
  }
  drop(t) { this.items.splice(this.items.indexOf(t), 1); this.g.stage.remove(t); }
  tick(dt) {
    super.tick(dt); this.cool -= dt; const w = this.g.world, b = this.g.body;
    b.hands.forEach((h, i) => { if (this.g.vr) { const sq = h.squeeze; if (sq && !h.was && !h.lock && !h.touch && !this.hold[i]) this.ballIn(i); if (!sq && h.was) this.release(i); h.was = sq; } const q = this.hold[i]; if (q) { q.p.copy(h.pos); } });
    for (const t of [...this.items]) {
      if (t.down) { t.fall -= dt; t.v.y -= 9.8 * dt; t.p.addScaledVector(t.v, dt); t.obj.rotation.x += t.w.x * dt; t.obj.rotation.y += t.w.y * dt; t.obj.rotation.z += t.w.z * dt; const d = w.sdf(t.p.x, t.p.y, t.p.z) - .07; if (d < 0) { w.normal(t.p, N); t.p.addScaledVector(N, -d); const k = t.v.dot(N); if (k < 0) { if (k < -1.2) this.g.sound.clink(t.p, -k); t.v.addScaledVector(N, -1.35 * k); t.v.multiplyScalar(.72); t.w.multiplyScalar(.6); } } if (t.fall < 0) this.drop(t); continue; }
      if (t.shaky) { t.shaky -= dt; if (t.shaky <= 0) { t.shaky = 0; this.knock(t, N.set((random() - .5) * 2, 0, .6).clone()); continue; } }
      if (t.slide && !this.dark) t.p.x = this.booths[t.b].x + sin(this.t * t.slide + t.ph) * 1.75; if (t.balloon) { t.p.y += t.rise * dt; t.p.x += sin(this.t * 1.3 + t.seed) * .25 * dt; if (t.p.y > 2.5) t.p.y = -.6; t.obj.visible = t.p.y > .25; }
      if (t.star) { const a = this.t * t.sp + t.ph; t.p.set(this.booths[t.b].x + sin(a) * 1.5, 1.25 + sin(a * 1.7) * .5, this.booths[t.b].z - .7 + cos(a * .8) * .3); }
    }
    for (let i = this.balls.length - 1; i >= 0; i--) {
      const q = this.balls[i]; q.life -= dt; const n = Math.ceil(q.v.length() * dt / .05) || 1; for (let k = 0; k < n; k++) {
        q.v.y -= 9.8 * dt / n; q.p.addScaledVector(q.v, dt / n); for (const t of this.items) if (!t.down && t.obj.visible && q.p.distanceTo(T.copy(t.p).setY(t.p.y + t.hy)) < t.r + .07) { this.knock(t, q.v); q.v.multiplyScalar(t.balloon ? .96 : .72); if (this.trap) break; }
        const d = w.sdf(q.p.x, q.p.y, q.p.z) - .07; if (d < 0) { w.normal(q.p, N); q.p.addScaledVector(N, -d); const s = q.v.dot(N); if (s < 0) { if (s < -1) this.g.sound.tock(q.p, -s); q.v.addScaledVector(N, -1.55 * s).multiplyScalar(.82); } }
      } if (q.life < 0 || q.p.y < -5) { this.g.stage.remove(q); this.balls.splice(i, 1); }
    }
    if (!this.over && this.wave < 4 && !this.items.some(t => !t.down)) this.next();
  }
  lightsOut() { super.lightsOut(); }
  close() { for (const h of this.g.body.hands) h.busy = false; }
  bait() { return this.trap ? this.g.body.head : null; }
}

// ---------------------------------------------------------------- 5. the pizza place
export class Pizzas extends Game {
  static map = 'pizza'; static title = 'Pizza Panic'; static how = 'Touch a pizza and it sits on your head (2 at most).\nBring each customer the one in their bubble. Hurry!'; static icon = 'pizzas'; static monster = 'tallman';
  constructor(g) { super(g); this.total = 11; this.limit = 120; this.orders = []; this.stack = []; this.nextAt = .5; this.kinds = ['pep', 'veg', 'cheese']; }
  start() {
    const s = this.g.world.spots, st = this.g.stage; this.tables = s.table.map(v3); this.pies = s.pies.map((p, i) => Object.assign(st.add(this.kinds[i], v3(p), 1.35), { spin: true }));
    this.folk = this.tables.map((p, i) => { const side = i === 0 || i === 5, off = i > 5 ? [0, .8] : side ? [i ? .95 : -.95, 0] : [0, .95], t = st.add('bean' + i % 5, V(p.x + off[0], i > 5 ? .36 : .33, p.z + off[1]), .95); t.yaw = atan2(p.x - t.p.x, p.z - t.p.z); return t; });
  }
  order() { const free = this.tables.map((_, i) => i).filter(i => !this.orders.some(o => o.i === i) && i !== this.lastTable); if (!free.length) return; const i = any(free), k = any(this.kinds), p = this.tables[i], st = this.g.stage; this.orders.push({ i, k, t: 0, wait: max(17, 30 - this.got * 1.3), sign: st.add('say:' + k, V(this.folk[i].p.x, 1.42, this.folk[i].p.z), .62), ring: st.add('ring', V(p.x, .62, p.z), 1) }); this.g.sound.bell(p); }
  finish(o) { this.g.stage.remove(o.sign); this.g.stage.remove(o.ring); this.orders.splice(this.orders.indexOf(o), 1); this.folk[o.i].go = 0; this.lastTable = o.i; }
  tick(dt) {
    super.tick(dt); const h = this.g.body.head, st = this.g.stage, most = min(this.dark ? 2 : this.got < 2 ? 1 : this.got < 6 ? 2 : 3, this.left); this.nextAt -= dt; if (this.nextAt < 0 && this.orders.length < most) { this.order(); this.nextAt = this.got < 2 ? .6 : 1.6; }
    if (this.dark) for (const f of this.folk) { f.yaw = atan2(h.x - f.p.x, h.z - f.p.z); }
    for (const o of [...this.orders]) {
      o.t += dt; const u = o.t / o.wait; if (!this.dark) { this.folk[o.i].go = u; o.sign.p.y = 1.42 + sin(this.t * (4 + u * 10)) * .04; o.sign.s = .62 + (u > .7 ? sin(this.t * 18) * .06 : 0); if (u > 1) { this.g.sound.wrong(o.sign.p); this.g.say('Too slow!', 1.2, '#ff7a5a'); this.finish(o); this.late = (this.late || 0) + 1; continue; } }
      if (this.dark && this.left <= 1) continue; const p = this.tables[o.i]; if (hypot(h.x - p.x, h.z - p.z) < 1.55 && this.stack.length && (this.g.body.hands.some(q => hypot(q.pos.x - p.x, q.pos.z - p.z) < .95 && abs(q.pos.y - .6) < .8) || hypot(h.x - p.x, h.z - p.z) < 1.2)) { const k = this.stack.findIndex(s => s.kind === o.k); if (k >= 0) { const s = this.stack.splice(k, 1)[0]; s.p.set(p.x, .61, p.z); s.left = 4; s.obj.rotation.set(0, 0, 0); (this.done ||= []).push(s); this.finish(o); this.score(V(p.x, 1, p.z)); this.nextAt = min(this.nextAt, .7); } else if (!(this.nag > this.t)) { this.nag = this.t + 1.6; this.g.sound.wrong(p); this.g.say('Not that one!', 1.1, '#ff7a5a'); } }
    }
    this.cool = max(0, (this.cool || 0) - dt); for (const p of this.pies) if (!this.cool && this.reach(p.p, .42)) { if (this.stack.length >= 2) st.remove(this.stack.shift()); this.stack.push(st.add(p.kind, p.p, .95)); this.cool = .55; this.g.sound.plop(p.p); this.g.buzz(.6, 50); }
    this.stack.forEach((s, i) => { T.set(h.x, h.y + (this.g.vr ? .23 : .30) + i * .06, h.z); if (!this.g.vr) { this.g.body.look(); const c = this.g.body.camera.getWorldDirection(D); T.set(h.x + c.x * .55 + (i - .5) * .1, h.y + .20 + i * .06, h.z + c.z * .55); } s.p.lerp(T, min(1, dt * 24)); s.s = this.g.vr ? .95 : .55; });
    if (this.done) for (const s of [...this.done]) if ((s.left -= dt) < 0) { st.remove(s); this.done.splice(this.done.indexOf(s), 1); }
  }
  lightsOut() { super.lightsOut(); for (const o of this.orders) o.sign.p.y = 1.42; }
  bait() { if (this.left > 1) return null; const o = this.orders[0]; return o && this.tables[o.i]; }
}
export const GAMES = [Mushrooms, Ducks, Chickens, Cans, Pizzas];
