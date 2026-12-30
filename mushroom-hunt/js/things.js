// Everything that moves in the mini games: mushrooms with legs, ducks, chickens, cans, pizzas and hungry customers.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const { sin, cos, PI, abs, max, min } = Math, geoCache = {}, matCache = {};
const paint = (g, color) => { g = g.index ? g.toNonIndexed() : g; const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
const S = (r, x, y, z, c, sx = 1, sy = 1, sz = 1, d = 14) => paint(new THREE.SphereGeometry(r, d, Math.ceil(d * .7)).scale(sx, sy, sz).translate(x, y, z), c);
const L = (pts, c, d = 18) => paint(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), d), c);
const K = (r1, r2, h, x, y, z, c, rx = 0, rz = 0, d = 10) => paint(new THREE.CylinderGeometry(r1, r2, h, d).rotateX(rx).rotateZ(rz).translate(x, y, z), c);
const B = (w, h, d, x, y, z, c, ry = 0) => paint(new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), c);
const googly = (x, y, z, r, look = .35) => [-1, 1].flatMap(s => [S(r, s * x, y, z, '#ffffff'), S(r * .52, s * x * (1 - look * .25), y - r * .08, z + r * .66, '#0b0b10', 1, 1, .7, 10)]);
const smile = (y, z, w, c = '#5b1a1a') => [paint(new THREE.TorusGeometry(w, w * .17, 6, 12, PI).rotateZ(PI).translate(0, y, z), c)];
const shroom = (cap, dot, angry) => [L([[0, 0], [.10, 0], [.125, .03], [.10, .14], [.085, .25], [0, .27]], '#fff1d8'), L([[.0, .235], [.15, .225], [.235, .235], [.255, .27], [.235, .35], [.17, .43], [.08, .475], [0, .485]], cap, 24), L([[.09, .236], [.15, .222], [.235, .234]], '#f0d9b8', 24),
  ...[[0, .15], [1.3, .75], [2.5, .55], [3.8, .8], [5.1, .62], [.6, 1.15], [3.1, 1.2], [4.5, 1.2]].map(([a, b]) => S(.042 * (1.25 - b * .4), sin(a) * sin(b) * .238, .265 + cos(b) * .215, cos(a) * sin(b) * .238, dot, 1, .7, 1, 9)), ...googly(.045, .165, .092, .038), ...smile(.105, .108, .026), ...(angry ? [B(.07, .014, .02, -.045, .215, .118, '#3a1a10'), B(.07, .014, .02, .045, .215, .118, '#3a1a10')] : [])];
const foot = c => [S(.045, 0, 0, .015, c, .9, .55, 1.4, 9)];
const duck = (c, wing, beak = '#ff8a1e') => [S(.17, 0, .13, 0, c, 1, .78, 1.22, 18), S(.07, 0, .20, -.19, c, .9, .8, 1.3), S(.112, 0, .315, .115, c, 1, .97, 1, 16), S(.05, 0, .295, .225, beak, 1.05, .38, 1.1, 12), S(.045, 0, .277, .218, '#d9660c', .9, .3, 1, 10), ...[-1, 1].map(s => S(.10, s * .145, .16, -.03, wing, .34, .62, 1.05)), ...googly(.052, .345, .195, .026, .2)];
const chicken = (c, dark, comb = '#e0282e') => [S(.17, 0, .27, -.01, c, .92, .92, 1.2, 16), S(.085, 0, .36, -.19, c, .55, 1.25, .8), S(.06, 0, .43, -.225, dark, .5, 1.5, .7), S(.10, 0, .44, .125, c, .95, 1.25, .95, 14), S(.085, 0, .545, .155, c, 1, 1, 1, 14), K(0, .03, .075, 0, .535, .255, '#ffb01e', PI / 2, 0, 8), S(.028, 0, .487, .225, comb, .7, 1.4, .8, 8), ...[-.03, .01, .05].map((z, i) => S(.03, 0, .632 + [0, .014, -.004][i], .19 - i * .045, comb, .45, 1.2, .9, 8)), ...googly(.045, .565, .213, .022, .1)];
const wing = c => [S(.11, 0, -.03, -.03, c, .28, .75, 1.25, 12)], leg = () => [K(.012, .012, .15, 0, -.075, 0, '#ff9d1e', 0, 0, 6), B(.07, .012, .09, 0, -.15, .02, '#ff9d1e')];
const slice = { pep: [['#f6c84a', '#c23a22'], 11], veg: [['#f3d169', '#3f9a3a'], 13], cheese: [['#ffdf70', '#fff1b0'], 7] };
const pizza = t => { const [[cheese, top], n] = slice[t], out = [L([[0, 0], [.26, 0], [.285, .018], [.275, .042], [.24, .034], [0, .032]], '#c98a3e', 26), L([[0, .036], [.235, .037], [.243, .03]], cheese, 26)]; for (let i = 0; i < n; i++) { const a = i * 2.4, r = .205 * Math.sqrt((i + .4) / n); out.push(t === 'pep' ? K(.036, .036, .010, sin(a) * r, .041, cos(a) * r, i % 3 ? top : '#a82c1a', 0, 0, 12) : t === 'veg' ? S(.026, sin(a) * r, .042, cos(a) * r, ['#3f9a3a', '#8a3fa8', '#e8e0c8', '#e04a3a'][i % 4], 1.3, .5, .8, 8) : S(.034, sin(a) * r, .037, cos(a) * r, top, 1.3, .35, 1, 8)); } return out; };
const bean = c => [L([[0, 0], [.19, .0], [.235, .06], [.24, .22], [.225, .42], [.17, .56], [.08, .62], [0, .63]], c, 20), ...googly(.075, .44, .195, .052, .1), S(.05, -.235, .25, .06, c, .8, 1.5, .9, 10), S(.05, .235, .25, .06, c, .8, 1.5, .9, 10)];
const star = (r, c, c2) => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * 2 * PI, q = i % 2 ? r * .45 : r; s[i ? 'lineTo' : 'moveTo'](sin(a) * q, cos(a) * q); } return [paint(new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 2 }).translate(0, 0, -.025), c), ...googly(.055, .02, .04, .035)]; };
const can = (c, c2) => [L([[0, 0], [.058, 0], [.065, .008], [.065, .162], [.058, .17], [0, .168]], '#cfd4d8', 18), L([[.0665, .02], [.0665, .15]], c, 18), L([[.0672, .068], [.0672, .102]], c2, 18), S(.012, 0, .085, .066, '#ffffff', 1.3, 1.3, .4, 8)];
export const MAKE = {
  shroom: () => shroom('#e2342a', '#fff6ea'), shroomBlue: () => shroom('#2f7fe0', '#ffffff'), shroomPink: () => shroom('#ff6ab0', '#fff2c0'), king: () => [...shroom('#ffb31e', '#fff6d0', 1), ...[0, 1, 2, 3, 4].map(i => K(0, .032, .09, sin(i * 1.257) * .085, .515, cos(i * 1.257) * .085, '#ffe25a', 0, 0, 6)), L([[.105, .455], [.108, .49], [.095, .49]], '#ffe25a')],
  duck: () => duck('#ffd21f', '#ffbd12'), duckPink: () => duck('#ff8fc0', '#ff74ae'), duckBlue: () => duck('#6cc4ff', '#4bb0f5'), duckGold: () => [...duck('#ffe680', '#ffd44a', '#ff5a3a'), L([[.05, .41], [.062, .46], [.035, .44], [0, .44]], '#ffb300', 8)],
  hen: () => chicken('#fff8ee', '#e6d8c4'), henBrown: () => chicken('#b5652f', '#7a3c1a'), henBlack: () => chicken('#33303a', '#1d1b24'), rooster: () => chicken('#ffb52e', '#1f7a5a', '#ff2a2a'),
  can: () => can('#e0332c', '#fff3d8'), canBlue: () => can('#2c78e0', '#ffe07a'), canGreen: () => can('#2fa84a', '#fff3d8'), ball: () => [S(.062, 0, 0, 0, '#ffffff', 1, 1, 1, 14), paint(new THREE.TorusGeometry(.0585, .006, 6, 24), '#e0332c')], star: () => star(.2, '#ffc61e'),
  balloon: () => [S(.17, 0, 0, 0, '#ff4d5e', 1, 1.18, 1, 18), K(0, .025, .04, 0, -.21, 0, '#d93a4a'), K(.003, .003, .5, 0, -.47, 0, '#dddddd', 0, 0, 4)], balloonBlue: () => [S(.17, 0, 0, 0, '#3aa0ff', 1, 1.18, 1, 18), K(0, .025, .04, 0, -.21, 0, '#2a80d9'), K(.003, .003, .5, 0, -.47, 0, '#dddddd', 0, 0, 4)],
  pep: () => pizza('pep'), veg: () => pizza('veg'), cheese: () => pizza('cheese'), bean0: () => bean('#ff8a5a'), bean1: () => bean('#6ac8ff'), bean2: () => bean('#9be86a'), bean3: () => bean('#c79bff'), bean4: () => bean('#ffd45a'),
  arrow: () => [K(0, .11, .16, 0, 0, 0, '#ffe25a', PI, 0, 4), B(.09, .14, .09, 0, .14, 0, '#ffe25a', PI / 4)], ring: () => [paint(new THREE.TorusGeometry(.55, .028, 8, 36).rotateX(PI / 2), '#ffe25a')],
  foot: () => foot('#7a4a2a'), wingW: () => wing('#efe4d4'), wingB: () => wing('#96501f'), wingK: () => wing('#25222c'), wingG: () => wing('#e08a14'), leg,
};
const geo = k => geoCache[k] ||= mergeGeometries(MAKE[k]()), mat = shiny => matCache[shiny] ||= Object.assign(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: shiny ? .32 : .62 }));
const glowMat = () => matCache.glow ||= new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .92 });
const WING = { hen: 'wingW', henBrown: 'wingB', henBlack: 'wingK', rooster: 'wingG' };
export const isShroom = k => k.startsWith('shroom') || k === 'king', isHen = k => k in WING, isDuck = k => k.startsWith('duck'), isBean = k => k.startsWith('bean');
const shadowTex = () => { if (matCache.sh) return matCache.sh; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, '#000a'); r.addColorStop(.6, '#0005'); r.addColorStop(1, '#0000'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return matCache.sh = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); };
const SG = new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2);
const bubbles = {}; // speech bubble with a picture of the pizza they want
const bubble = k => bubbles[k] ||= (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.strokeStyle = '#2a1a10'; g.lineWidth = 6; g.beginPath(); g.roundRect(8, 6, 112, 92, 26); g.fill(); g.stroke(); g.beginPath(); g.moveTo(52, 96); g.lineTo(64, 122); g.lineTo(80, 96); g.fill(); g.stroke(); g.fillRect(50, 88, 32, 10); g.fillStyle = '#c98a3e'; g.beginPath(); g.arc(64, 52, 36, 0, 7); g.fill(); g.fillStyle = slice[k][0][0]; g.beginPath(); g.arc(64, 52, 30, 0, 7); g.fill(); g.fillStyle = slice[k][0][1]; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(64 + sin(i * 2.4) * 22 * Math.sqrt((i + .5) / 9), 52 + cos(i * 2.4) * 22 * Math.sqrt((i + .5) / 9), k === 'pep' ? 6 : 4, 0, 7); g.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.SpriteMaterial({ map: t, toneMapped: false, fog: false }); })();

let ids = 0;
export class Thing {
  constructor(kind, p, scale = 1) {
    this.id = ++ids; this.kind = kind; this.obj = new THREE.Group(); this.p = this.obj.position; if (p) this.p.copy(p); this.yaw = 0; this.s = scale; this.v = new THREE.Vector3(); this.go = 0; this.seed = Math.random() * 9; this.shadow = null; this.bits = [];
    if (kind.startsWith('say:')) { this.obj.add(new THREE.Sprite(bubble(kind.slice(4)))); return; }
    this.body = new THREE.Mesh(geo(kind), kind === 'arrow' || kind === 'ring' ? glowMat() : mat(isDuck(kind) || kind.startsWith('balloon') || kind === 'ball' || kind.startsWith('can'))); this.obj.add(this.body);
    const bit = (k, x, y, z) => { const m = new THREE.Mesh(geo(k), mat(false)); m.position.set(x, y, z); this.obj.add(m); this.bits.push(m); return m; };
    if (isShroom(kind)) { bit('foot', -.055, .02, .02); bit('foot', .055, .02, .02); } if (isHen(kind)) { bit(WING[kind], -.165, .31, 0); bit(WING[kind], .165, .31, 0); bit('leg', -.06, .16, 0); bit('leg', .06, .16, 0); }
    if (isShroom(kind) || isHen(kind) || isBean(kind)) { this.shadow = new THREE.Mesh(SG, shadowTex()); this.shadow.scale.setScalar(isBean(kind) ? .7 : .55); this.shadow.position.y = .015; this.obj.add(this.shadow); }
  }
  // go = how fast its feet move. Purely for looks, so the watch screen can do it too
  animate(t, dt, creepy) {
    const b = this.body, k = this.kind, q = t + this.seed; this.obj.scale.setScalar(this.s); if (!this.tumble) this.obj.rotation.set(0, this.yaw, 0); if (!b || this.tumble) return;
    if (creepy) { b.position.y = 0; b.rotation.set(0, 0, isBean(k) ? sin(q * 40) * .012 : 0); b.scale.set(1, 1, 1); return; }
    if (isShroom(k)) { const w = min(this.go, 6), a = q * (w > .2 ? 7 + w * 2 : 3); b.position.y = w > .2 ? abs(sin(a)) * .09 : 0; b.rotation.z = sin(a) * (w > .2 ? .16 : .07); b.rotation.x = w > .2 ? .16 : 0; b.scale.y = 1 + sin(q * 4) * .05; this.bits.forEach((f, i) => { const u = a + i * PI; f.position.y = .02 + (w > .2 ? max(0, sin(u)) * .09 : 0); f.position.z = .03 + (w > .2 ? cos(u) * .09 : 0); }); }
    else if (isHen(k)) { const w = min(this.go, 6), a = q * (w > .2 ? 9 + w * 1.6 : 3), air = this.air ? 1 : 0; b.position.y = w > .2 ? abs(sin(a)) * .05 : 0; b.rotation.x = w > .2 ? .12 + sin(a * 2) * .05 : max(0, sin(q * 1.3) - .6) * 1.5; this.bits[0].rotation.z = -(air || w > 3 ? abs(sin(q * 26)) * 1.5 : 0); this.bits[1].rotation.z = -this.bits[0].rotation.z; [2, 3].forEach((n, i) => { this.bits[n].rotation.x = w > .2 && !air ? sin(a + i * PI) * .9 : air ? .7 : 0; }); }
    else if (isDuck(k)) { b.rotation.z = sin(q * 2.2) * .08; b.rotation.x = sin(q * 1.7) * .05; b.position.y = this.dry ? abs(sin(q * 7)) * .05 * min(1, this.go) : sin(q * 1.9) * .022; }
    else if (isBean(k)) { const e = this.go; b.position.y = abs(sin(q * (3 + e * 6))) * .03 * (1 + e * 3); b.scale.y = 1 + sin(q * (3 + e * 6)) * .02; b.rotation.z = sin(q * 2) * .04; }
    else if (k.startsWith('balloon')) { b.rotation.z = sin(q * 1.8) * .12; } else if (k === 'star') { b.rotation.z = sin(q * 3) * .3; b.scale.setScalar(1 + sin(q * 6) * .06); }
    else if (k === 'arrow') { b.position.y = abs(sin(q * 4)) * .14; b.rotation.y = q * 2; } else if (k === 'ring') { b.scale.setScalar(1 + sin(q * 5) * .06); } else if (k in slice) b.rotation.y = this.spin ? q : 0;
  }
}
export class Stage {
  constructor(scene) { this.root = new THREE.Group(); scene.add(this.root); this.list = []; this.puffs = []; this.creepy = false; }
  add(kind, p, s) { const t = new Thing(kind, p, s); this.root.add(t.obj); this.list.push(t); return t; }
  remove(t) { if (!t) return; const i = this.list.indexOf(t); if (i >= 0) this.list.splice(i, 1); t.obj.removeFromParent(); t.gone = true; }
  clear() { for (const t of [...this.list]) this.remove(t); for (const f of this.puffs) f.m.removeFromParent(); this.puffs = []; this.creepy = false; }
  // little burst of coloured bits
  puff(p, colors = ['#ffffff'], n = 12, up = 2.2) { if (this.onPuff) this.onPuff(p, colors, n, up); const g = geoCache.bit ||= new THREE.IcosahedronGeometry(.028, 0); for (let i = 0; i < n && this.puffs.length < 90; i++) { const c = colors[i % colors.length], m = new THREE.Mesh(g, matCache['p' + c] ||= new THREE.MeshBasicMaterial({ color: c })); m.position.copy(p); this.root.add(m); const a = Math.random() * 2 * PI, r = .6 + Math.random() * 1.6; this.puffs.push({ m, v: new THREE.Vector3(cos(a) * r, up * (.5 + Math.random()), sin(a) * r), t: .5 + Math.random() * .5 }); } }
  tick(dt, t) { for (const x of this.list) x.animate(t, dt, this.creepy); for (let i = this.puffs.length - 1; i >= 0; i--) { const f = this.puffs[i]; f.t -= dt; f.v.y -= 7 * dt; f.m.position.addScaledVector(f.v, dt); f.m.scale.setScalar(max(.01, min(1, f.t * 2.5))); f.m.rotation.x += dt * 9; if (f.t < 0) { f.m.removeFromParent(); this.puffs.splice(i, 1); } } }
}
