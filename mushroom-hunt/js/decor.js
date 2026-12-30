// The bits of each map that move or carry words: signs, the ferris wheel, the windmill.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const paint = (g, c) => { g = g.index ? g.toNonIndexed() : g; c = new THREE.Color(c); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
const lit = () => new THREE.MeshLambertMaterial({ vertexColors: true });
export const FONT = '"Arial Rounded MT Bold", "Baloo 2", "Nunito", ui-rounded, "Trebuchet MS", system-ui, sans-serif';
export class Decor {
  constructor(world) {
    this.world = world; this.g = new THREE.Group(); world.group.add(this.g); this.spin = []; const s = world.spots;
    for (const [x, y, z, yaw, w, h, text, color] of s.sign || []) {
      const c = document.createElement('canvas'), k = 512 / w; c.width = 512; c.height = Math.round(h * k); const q = c.getContext('2d'); let size = c.height * .82; q.font = `900 ${size}px ${FONT}`; size *= Math.min(1, 480 / q.measureText(text).width); q.font = `900 ${size}px ${FONT}`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.lineJoin = 'round'; q.lineWidth = size * .16; q.strokeStyle = '#2a120a'; q.strokeText(text, 256, c.height * .54); q.fillStyle = color; q.fillText(text, 256, c.height * .54);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: .05 })); m.material.userData.glow = new THREE.Color(.92, .92, .92); world.mats.push(m.material); m.position.set(x, y, z); m.rotation.y = yaw; this.g.add(m);
    }
    for (const [x, y, z] of s.wheel || []) {
      const R = 5, parts = [], bulbs = []; for (const e of [-.5, .5]) { parts.push(paint(new THREE.TorusGeometry(R, .07, 6, 40).translate(0, 0, e), '#e8483a'), paint(new THREE.TorusGeometry(R * .55, .05, 6, 28).translate(0, 0, e), '#ffd27a')); for (let i = 0; i < 10; i++) parts.push(paint(new THREE.CylinderGeometry(.04, .04, R, 5).translate(0, R / 2, 0).rotateZ(i * .6283).translate(0, 0, e), '#fff0d8')); for (let i = 0; i < 40; i++) bulbs.push(paint(new THREE.IcosahedronGeometry(.075, 0).translate(Math.sin(i * .157) * (R + .1), Math.cos(i * .157) * (R + .1), e * 1.12), i % 2 ? '#ffe9a0' : '#ff8a5a')); } parts.push(paint(new THREE.CylinderGeometry(.22, .22, 1.7, 10).rotateX(Math.PI / 2), '#ffd27a'));
      const wheel = new THREE.Group(); wheel.position.set(x, y + 6.6, z); wheel.add(new THREE.Mesh(mergeGeometries(parts), lit())); const b = new THREE.MeshBasicMaterial({ vertexColors: true }); b.userData.glow = new THREE.Color(1.5, 1.5, 1.5); world.mats.push(b); wheel.add(new THREE.Mesh(mergeGeometries(bulbs), b)); const cars = [];
      for (let i = 0; i < 10; i++) { const c = ['#e8483a', '#3a90e8', '#f0c030', '#50b860', '#c060d0'][i % 5], m = new THREE.Mesh(mergeGeometries([paint(new THREE.CylinderGeometry(.46, .34, .5, 10).translate(0, -.75, 0), c), paint(new THREE.ConeGeometry(.6, .32, 10).translate(0, .02, 0), c), paint(new THREE.CylinderGeometry(.025, .025, .9, 5).translate(.36, -.35, 0), '#fff0d8'), paint(new THREE.CylinderGeometry(.025, .025, .9, 5).translate(-.36, -.35, 0), '#fff0d8')]), lit()); m.position.set(Math.sin(i * .6283) * R, Math.cos(i * .6283) * R, 0); wheel.add(m); cars.push(m); }
      wheel.rotation.order = 'YZX'; wheel.rotation.y = -Math.PI / 4; this.g.add(wheel); this.spin.push(t => { wheel.rotation.z = t * .12; for (const c of cars) c.rotation.z = -t * .12; });
    }
    for (const [x, y, z] of s.mill || []) { const parts = [paint(new THREE.CylinderGeometry(.14, .14, .2, 10).rotateX(Math.PI / 2), '#8a8078')]; for (let i = 0; i < 12; i++) parts.push(paint(new THREE.BoxGeometry(.32, 1.05, .02).rotateY(.45).translate(0, .82, 0).rotateZ(i * .5236), i % 3 ? '#cfd4d6' : '#d8413a')); const m = new THREE.Mesh(mergeGeometries(parts), lit()); m.position.set(x, y, z); this.g.add(m); this.spin.push(t => { m.rotation.z = t * 1.1; }); }
  }
  tick(t) { for (const f of this.spin) f(t); }
}
