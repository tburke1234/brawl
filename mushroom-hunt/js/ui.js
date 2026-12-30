// Words. In the headset they float in front of you, on a computer or phone they are part of the page.
import * as THREE from 'three';
import { FONT } from './decor.js';
const V = () => new THREE.Vector3(), D = V(), P = V(), $ = id => document.getElementById(id);
export const clock = s => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
class Panel {
  constructor(w, h, px) { this.c = document.createElement('canvas'); this.c.width = px; this.c.height = Math.round(px * h / w); this.q = this.c.getContext('2d'); this.t = new THREE.CanvasTexture(this.c); this.t.colorSpace = THREE.SRGBColorSpace; this.t.anisotropy = 4; this.m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); this.m.renderOrder = 120; this.m.visible = false; this.m.frustumCulled = false; this.key = ''; }
  draw(key, f) { if (this.key === key) return; this.key = key; const { q, c } = this; q.clearRect(0, 0, c.width, c.height); q.textAlign = 'center'; q.textBaseline = 'middle'; q.lineJoin = 'round'; f(q, c.width, c.height); this.t.needsUpdate = true; }
}
const line = (q, t, x, y, size, color, rim = 0, most = 1e4) => { q.font = `900 ${size}px ${FONT}`; const w = q.measureText(t).width; if (w > most) q.font = `900 ${size * most / w}px ${FONT}`; if (rim) { q.lineWidth = size * rim; q.strokeStyle = '#1b120c'; q.strokeText(t, x, y); } q.fillStyle = color; q.fillText(t, x, y); };
export class UI {
  constructor(scene, camera) {
    this.scene = scene; this.camera = camera; this.vr = false; this.k = 0; this.to = 0; this.speed = 1; this.sayT = 0; this.yaw = null;
    this.black = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: 0, side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false })); this.black.renderOrder = 100; this.black.frustumCulled = false; this.black.visible = false; camera.add(this.black);
    this.cardP = new Panel(2.5, 1.7, 1500); this.hudP = new Panel(1.05, .2, 840); this.sayP = new Panel(1.3, .24, 1040); scene.add(this.cardP.m, this.hudP.m, this.sayP.m);
  }
  // a card on black. lines may end up big (title), small (over) or plain
  card(c) {
    this.now = c; const el = $('card'); el.hidden = !c || this.vr; this.cardP.m.visible = !!c && this.vr; if (!c) return; el.className = c.dark ? 'dark' : ''; el.replaceChildren(...[['over', c.over], ['title', c.title], ['stars', c.stars !== undefined ? '★★★' : ''], ['text', c.text], ['foot', c.foot]].filter(x => x[1]).map(([k, t]) => { const d = document.createElement('div'); d.className = k; if (k === 'stars') d.append(...[0, 1, 2].map(i => { const s = document.createElement('i'); s.textContent = '★'; s.className = i < c.stars ? 'on' : ''; return s; })); else d.textContent = t; return d; }));
    this.cardP.draw(JSON.stringify(c), (q, w, h) => { let y = h * .09; if (c.over) line(q, c.over, w / 2, y, 64, c.dark ? '#c8c8c8' : '#ffd23a', 0, w * .95); y += 120; if (c.title) { line(q, c.title, w / 2, y + 20, 138, '#ffffff', 0, w * .96); y += 150; } if (c.stars !== undefined) { for (let i = 0; i < 3; i++) line(q, '★', w / 2 + (i - 1) * 190, y + 50, 190, i < c.stars ? '#ffc61e' : '#4a4038'); y += 190; } if (!c.title && !c.over) y = h * .26; for (const t of (c.text || '').split('\n')) { line(q, t, w / 2, y, c.dark ? 100 : 68, c.dark ? '#ffffff' : '#ffefd8', 0, w * .97); y += c.dark ? 136 : 92; } if (c.foot) line(q, c.foot, w / 2, h * .94, 58, '#a89a88', 0, w * .95); }); this.near = true;
  }
  hud(h) { // { got, total, time, left, dark }
    const show = !!h, el = $('hud'); el.hidden = !show || this.vr; this.hudP.m.visible = show && this.vr; if (!h) return; const a = h.dark ? `${h.total - h.got} left` : `${h.got} / ${h.total} ${h.icon}`, b = h.dark ? '' : clock(h.time), hot = !h.dark && h.time < 15, key = a + b + (hot && Math.floor(h.time * 2) % 2); if (this.hk === key) return; this.hk = key; $('count').textContent = a; $('time').textContent = b; $('time').className = hot ? 'hot' : '';
    if (this.vr) this.hudP.draw(key, (q, w, H) => { q.fillStyle = h.dark ? '#0007' : '#2a160ce0'; q.beginPath(); q.roundRect(h.dark ? w * .28 : 6, 6, h.dark ? w * .44 : w - 12, H - 12, 56); q.fill(); if (h.dark) line(q, a, w / 2, H / 2 + 4, 72, '#c9c4bc', 0, w * .4); else { line(q, a, w * .34, H / 2 + 4, 78, '#fff6e8', 0, w * .56); line(q, b, w * .82, H / 2 + 4, 92, hot ? '#ff6a4a' : '#ffd23a'); } });
  }
  say(t, s = 1.6, color = '#ffffff') { this.sayT = s; this.sayMax = s; this.said = { t, color, n: (this.said?.n || 0) + 1, s }; $('say').textContent = t; $('say').style.color = color; this.sayP.draw(t + color + this.said.n, (q, w, h) => line(q, t, w / 2, h / 2 + 4, 128, color, .2, w * .94)); }
  hush() { this.sayT = 0; $('say').hidden = true; this.sayP.m.visible = false; }
  fade(to, sec) { this.to = to; this.speed = sec ? 1 / sec : 1e9; if (!sec) this.k = to; }
  tick(dt, head, look) {
    this.k += THREE.MathUtils.clamp(this.to - this.k, -dt * this.speed, dt * this.speed); this.black.material.opacity = this.k; this.black.visible = this.k > .002; $('card').style.setProperty('--k', this.k);
    this.sayT = Math.max(0, this.sayT - dt); const s = this.sayT > 0; $('say').hidden = !s || this.vr; this.sayP.m.visible = s && this.vr; if (!this.vr) return;
    const y = Math.atan2(look.x, look.z); if (this.yaw === null || this.near) { this.yaw = y; this.near = false; } const e = Math.atan2(Math.sin(y - this.yaw), Math.cos(y - this.yaw)); this.yaw += e * Math.min(1, dt * (Math.abs(e) > .35 ? 5 : 2)); D.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); const at = (m, d, up) => { m.position.set(head.x + D.x * d, head.y + up, head.z + D.z * d); m.lookAt(P.copy(head)); }; at(this.cardP.m, 1.9, .02); at(this.hudP.m, 1.5, .66); at(this.sayP.m, 1.7, .20); const pop = Math.min(1, (this.sayMax - this.sayT) * 7) || .01; this.sayP.m.scale.setScalar(.6 + .4 * pop); this.sayP.m.material.opacity = Math.min(1, this.sayT * 4);
  }
}
