// The five arenas. Scenery and its light come from Blender; sky, weather, crowd and moving lights are added here.
import * as THREE from 'three';
import { inflate } from './robots.js';

const { sin, cos } = Math;
let seed = 5; const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };
const std = (color, roughness = .85, metalness = 0, more = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more });
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);

function canvasTex(w, h, draw, rx = 1, ry = 1, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
}
const sky = (stops, extra) => canvasTex(1024, 512, (g, w, h) => {
  const G = g.createLinearGradient(0, 0, 0, h); stops.forEach(([p, c]) => G.addColorStop(p, c)); g.fillStyle = G; g.fillRect(0, 0, w, h); extra?.(g, w, h);
});
const clouds = (n, color, y0, y1) => (g, w, h) => { for (let i = 0; i < n; i++) { const x = rnd(0, w), y = rnd(y0, y1) * h, s = rnd(20, 60); for (let k = 0; k < 16; k++) { const X = x + rnd(-2, 2) * s, Y = y + rnd(-.3, .25) * s, r = rnd(.3, .8) * s, G = g.createRadialGradient(X, Y, 0, X, Y, r); G.addColorStop(0, color); G.addColorStop(1, color.replace(/[\d.]+\)$/, '0)')); g.fillStyle = G; g.fillRect(X - r, Y - r, 2 * r, 2 * r); } } };

/** Falling bits: petals, leaves, snow, rain or embers. */
function drift(group, n, { color, size, fall, sway = .6, map, area = [22, 9, 14], z = -3, rain }) {
  const g = rain ? B(.012, .42, .012) : new THREE.PlaneGeometry(size, size), mat = new THREE.MeshBasicMaterial({ color: Array.isArray(color) ? '#fff' : color, side: THREE.DoubleSide, transparent: !!rain, opacity: rain ? .32 : 1, map: map || null, alphaTest: map ? .4 : 0 });
  const m = new THREE.InstancedMesh(g, mat, n), o = new THREE.Object3D(), c = new THREE.Color(), P = Array.from({ length: n }, () => [rnd(-area[0], area[0]) / 2, rnd(0, area[1]), z + rnd(-area[2], area[2]) / 2, rnd(0, 6), rnd(.6, 1.4)]);
  if (Array.isArray(color)) P.forEach((_, i) => m.setColorAt(i, c.set(color[i % color.length])));
  m.frustumCulled = false; group.add(m);
  return (t, dt) => { P.forEach((p, i) => { p[1] -= fall * p[4] * dt; if (p[1] < 0) p[1] += area[1]; o.position.set(p[0] + sin(t * .8 + p[3]) * sway, p[1], p[2]); if (!rain) o.rotation.set(t * p[4] + p[3], t * .7 * p[4], p[3]); o.scale.setScalar(p[4]); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.instanceMatrix.needsUpdate = true; };
}
/** Shoulders, chest and waist in one simple form. */
function person() { const g = new THREE.LatheGeometry([[0, -.42], [.17, -.4], [.16, -.1], [.2, .12], [.23, .27], [.17, .36], [.07, .4], [.065, .47], [0, .48]].map(([x, y]) => new THREE.Vector2(x, y)), 12); g.scale(1, 1, .68); return g; }
function crowd(group, rows, colors, { z0 = -6.5, step = 1.05, rise = .55, width = 26, y0 = -.4, gap = .62, light = 1 } = {}) {
  const per = Math.floor(width / gap), n = rows * per, body = new THREE.InstancedMesh(person(), std('#fff', .95), n), head = new THREE.InstancedMesh(new THREE.SphereGeometry(.125, 12, 9), std('#fff', .9), n), arms = new THREE.InstancedMesh(new THREE.CapsuleGeometry(.042, .46, 3, 7), std('#fff', .9), n);
  const o = new THREE.Object3D(), c = new THREE.Color(), skin = ['#8d5a3c', '#c98d68', '#e0b090', '#5b3a29', '#b57a56'], P = [];
  for (let i = 0; i < n; i++) { const r = Math.floor(i / per), x = (i % per - per / 2) * gap + (r % 2) * .3 + rnd(-.1, .1); P.push([x, y0 + r * rise + .55 + rnd(-.06, .06), z0 - r * step, rnd(0, 6), rnd() < .22 ? 1 : 0]); body.setColorAt(i, c.set(colors[Math.floor(rnd(0, colors.length))]).multiplyScalar(rnd(.35, .9) * light)); head.setColorAt(i, c.set(skin[Math.floor(rnd(0, 5))]).multiplyScalar(.75 * light)); arms.setColorAt(i, c); }
  group.add(body, head, arms); [body, head, arms].forEach(m => m.frustumCulled = false);
  const put = (t, hype) => { P.forEach(([x, y, z, p, up], i) => { const h = Math.max(0, sin(t * (4 + hype * 5) + p)) * (.03 + hype * .16); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.position.set(x, y + h, z); o.updateMatrix(); body.setMatrixAt(i, o.matrix); o.position.y += .6; o.updateMatrix(); head.setMatrixAt(i, o.matrix); o.position.y += up || hype > .5 ? .12 : -.7; o.position.x += .19; o.rotation.z = -.25 + sin(t * 6 + p) * .2; o.updateMatrix(); arms.setMatrixAt(i, o.matrix); }); [body, head, arms].forEach(m => m.instanceMatrix.needsUpdate = true); };
  put(0, 0); let k = 0; return (t, dt, hype) => { if (++k % 2 === 0) put(t, hype); };
}

const tex = new THREE.TextureLoader();
/** Loads one Blender arena: ground and props carry a baked picture, distant scenery and leaves carry baked colours. */
async function scenery(id, group, gain, shade) {
  const pic = n => tex.loadAsync(`models/map_${id}_${n}.jpg`).then(t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; });
  const [m, ground, near] = await Promise.all([fetch(`models/map_${id}.json`).then(r => { if (!r.ok) throw Error('map ' + id); return r.json(); }), pic('ground'), pic('near')]);
  const buf = await inflate(m.z);
  for (const name in m.groups) {
    const b = m.groups[name], u16 = new Uint16Array(buf.buffer, b.at, b.n * 8), P = new Float32Array(b.n * 3), geo = new THREE.BufferGeometry();
    for (let i = 0; i < b.n; i++) for (let k = 0; k < 3; k++) P[i * 3 + k] = b.lo[k] + u16[i * 8 + k] / 65535 * b.s;
    geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setIndex(new THREE.BufferAttribute(new Uint32Array(buf.buffer, b.ix, b.count), 1));
    const baked = name === 'ground' || name === 'near', mat = new THREE.MeshBasicMaterial({ side: name === 'ground' ? THREE.FrontSide : THREE.DoubleSide });
    if (baked) { geo.setAttribute('uv', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(u16, 8), 2, 6, true)); mat.map = name === 'ground' ? ground : near; mat.color.setScalar(gain); }
    else { const c = new THREE.Color(), u8 = new Uint8Array(buf.buffer, b.at, b.n * 16), C = new Float32Array(b.n * 3); for (let i = 0; i < b.n; i++) { c.setRGB(u8[i * 16 + 8] / 255, u8[i * 16 + 9] / 255, u8[i * 16 + 10] / 255, THREE.SRGBColorSpace); C[i * 3] = c.r * gain; C[i * 3 + 1] = c.g * gain; C[i * 3 + 2] = c.b * gain; } geo.setAttribute('color', new THREE.BufferAttribute(C, 3)); mat.vertexColors = true; }
    geo.computeBoundingSphere(); const mesh = new THREE.Mesh(geo, mat); group.add(mesh);
    if (name === 'ground') { mat.side = THREE.DoubleSide; const edge = b.lo[2] + Math.max(...P.filter((_, i) => i % 3 === 2)) - b.lo[2], front = mesh.clone(); front.scale.z = -1; front.position.set(0, -.002, edge * 2); group.add(front); }   // mirrored floor toward the camera
  }
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(30, 12), new THREE.ShadowMaterial({ opacity: shade })); sh.rotation.x = -Math.PI / 2; sh.position.set(0, .006, -.5); sh.receiveShadow = true; group.add(sh);
}
const petal = () => canvasTex(64, 64, g => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(32, 60); g.bezierCurveTo(4, 40, 8, 8, 28, 6); g.lineTo(32, 14); g.lineTo(36, 6); g.bezierCurveTo(56, 8, 60, 40, 32, 60); g.fill(); });
const maple = () => canvasTex(64, 64, g => { g.fillStyle = '#fff'; g.translate(32, 38); for (let k = -2; k <= 2; k++) { g.save(); g.rotate(k * .66); g.beginPath(); g.moveTo(-6, 4); g.lineTo(-7, -14); g.lineTo(0, -30 + Math.abs(k) * 5); g.lineTo(7, -14); g.lineTo(6, 4); g.fill(); g.restore(); } g.fillRect(-1.5, 0, 3, 24); });

export const MAPS = {
  boxing: { name: 'Boxing Arena', async build(g) {
    await scenery('boxing', g, 1.25, .5);
    const scr = canvasTex(1024, 256, (c, w, h) => { c.fillStyle = '#0b1530'; c.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) { c.fillStyle = i % 2 ? '#10275c' : '#b3242d'; c.beginPath(); c.moveTo(i * 46 - 60, h); c.lineTo(i * 46 - 20, h); c.lineTo(i * 46 + 60, 0); c.lineTo(i * 46 + 20, 0); c.fill(); } c.fillStyle = 'rgba(8,14,32,.78)'; c.fillRect(0, 60, w, 136); c.fillStyle = '#fff'; c.font = '900 118px "Saira Extra Condensed",Impact,sans-serif'; c.textAlign = 'center'; c.fillText('ROBOT FIGHT NIGHT', w / 2, 172, w - 60); for (let y = 0; y < h; y += 4) { c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(0, y, w, 1.4); } });
    const s = new THREE.Mesh(new THREE.PlaneGeometry(12, 3), new THREE.MeshBasicMaterial({ map: scr })); s.position.set(0, 5.5, -16.1); g.add(s); const scrMat = s.material;
    const people = crowd(g, 8, ['#8a2f36', '#2a4c82', '#6a6e78', '#9a8860', '#34363e', '#4f7a66', '#b8b2a8'], { z0: -7.35, y0: -.82, rise: .56, step: 1.08, width: 34, light: .42 });
    const beams = []; for (let i = -2; i <= 2; i++) { const m = new THREE.Mesh(new THREE.ConeGeometry(1.7, 8.4, 28, 1, true), new THREE.MeshBasicMaterial({ color: '#ffeccc', transparent: true, opacity: .02, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.position.set(i * 3.4, 3.7, -3.2); g.add(m); beams.push(m); }
    return { bg: '#05060a', fog: ['#0a0c12', 16, 46], sun: ['#fff1da', 3.2, [2, 10, 5]], hemi: ['#aab8d8', '#30282a', .55], rim: ['#5b8cff', 3], env: .55, bloom: .4, update(t, dt, h) { people(t, dt, h); beams.forEach((b, i) => b.rotation.z = sin(t * .5 + i * 1.4) * .13); scrMat.color.setScalar(.9 + sin(t * 2) * .08); } };
  } },
  shrine: { name: 'Cherry Blossom Shrine', async build(g) {
    await scenery('shrine', g, 1.3, .55);
    const wt = canvasTex(64, 256, (c, w, h) => { c.fillStyle = '#bcd8e8'; c.fillRect(0, 0, w, h); for (let i = 0; i < 190; i++) { c.fillStyle = rnd() < .6 ? 'rgba(255,255,255,.75)' : 'rgba(110,160,195,.4)'; c.fillRect(rnd(0, w), rnd(0, h), rnd(1, 4), rnd(20, 90)); } }), wf = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 11), new THREE.MeshBasicMaterial({ map: wt })); wf.position.set(11.6, 4.6, -31.4); g.add(wf);
    const fall = drift(g, 190, { color: ['#ffb9d2', '#ffd3e3', '#ff9fc3'], size: .13, fall: .55, map: petal() });
    return { bg: sky([[0, '#2468bd'], [.5, '#6fade6'], [1, '#d6eaf7']], clouds(10, 'rgba(255,255,255,.34)', .06, .5)), fog: ['#b8d4e8', 34, 120], sun: ['#fff0d6', 3.2, [-5, 9, 6]], hemi: ['#cfe4ff', '#7a6a58', .7], rim: ['#ffd0e0', 2.4], env: .5, bloom: .16, update(t, dt) { fall(t, dt); wt.offset.y = t * .6; } };
  } },
  club: { name: 'Underground Fight Club', async build(g) {
    await scenery('club', g, 1.35, .6);
    const people = crowd(g, 4, ['#4a4246', '#6b322c', '#33404e', '#5c554a', '#2a2c33'], { z0: -5.7, step: 1, rise: .3, width: 27, y0: 0, light: .5 });
    const L = [-5.4, 0, 5.4].map((x, i) => { const l = new THREE.PointLight(i === 1 ? '#ffb070' : '#ff2a18', 16, 12); l.position.set(x, 4.6, -2.6); g.add(l); return l; }), dust = drift(g, 80, { color: ['#ffb27a', '#ff7a4a'], size: .022, fall: 0, sway: .9 });
    return { bg: '#0c0808', fog: ['#180d0b', 12, 40], sun: ['#ffd7b8', 2.6, [3, 9, 5]], hemi: ['#a8786a', '#241c1c', .5], rim: ['#ff3a26', 4], env: .4, bloom: .45, update(t, dt, h) { people(t, dt, h); dust(t, dt); L[0].intensity = 16 + (sin(t * 31) > .93 ? -12 : 0); } };
  } },
  roof: { name: 'Rooftop at Night', async build(g) {
    await scenery('roof', g, 1.5, .55);
    const signs = [['拳', '#ff3d7a', -9.2, 5.2, -14.4, 2.6, 2.6], ['ROBOT BAR', '#38e0ff', 8.4, 4.4, -14, 6, 1.5], ['24H', '#ffcf3a', 13.4, 7, -16, 2.8, 1.6], ['STEEL', '#ff5a2a', -13.8, 3.4, -14.4, 3.8, 1.4]].map(([s, col, x, y, z, w, h]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ transparent: true, map: canvasTex(512, Math.round(512 * h / w), (c, a, b) => { c.font = `900 ${b * .72}px "Saira Extra Condensed",Impact,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = col; c.shadowBlur = 26; c.strokeStyle = col; c.lineWidth = 7; c.strokeRect(14, 14, a - 28, b - 28); c.fillStyle = col; c.fillText(s, a / 2, b * .54, a * .84); c.shadowBlur = 0; c.fillStyle = 'rgba(255,255,255,.55)'; c.fillText(s, a / 2, b * .54, a * .84); }) })); m.material.color.setScalar(1.15); m.position.set(x, y, z); g.add(m); return m; });
    const A = new THREE.PointLight('#ff3d7a', 26, 16), Z = new THREE.PointLight('#38c8ff', 30, 16); A.position.set(-6, 3, -3.4); Z.position.set(6, 3, -3.4); g.add(A, Z);
    const rain = drift(g, 460, { color: '#b9d2ef', fall: 13, sway: 0, rain: true, area: [24, 10, 12], z: -1 });
    return { bg: sky([[0, '#070b18'], [.55, '#18244a'], [1, '#5a3a6c']], clouds(12, 'rgba(120,96,150,.13)', .1, .8)), fog: ['#241f3c', 26, 110], sun: ['#c6d6ff', 2.3, [-4, 9, 6]], hemi: ['#6f86c0', '#2a2430', .7], rim: ['#ff4f94', 4], env: .6, bloom: .3, open: true, update(t, dt) { rain(t, dt); signs[1].material.opacity = sin(t * 27) > .96 ? .3 : 1; } };
  } },
  temple: { name: 'Snowy Mountain Temple', async build(g) {
    await scenery('temple', g, 1.25, .5);
    const snow = drift(g, 280, { color: '#ffffff', size: .045, fall: .7 }), leaf = drift(g, 70, { color: ['#e23a25', '#c3221c', '#f0672e'], size: .2, fall: .6, map: maple() });
    return { bg: sky([[0, '#467fb8'], [.5, '#9fc2dc'], [1, '#e4eef5']], clouds(12, 'rgba(255,255,255,.4)', .1, .6)), fog: ['#c3d4e2', 26, 105], sun: ['#fff4e4', 2.9, [5, 9, 6]], hemi: ['#d6e6fa', '#6c7068', .7], rim: ['#bfe0ff', 2.6], env: .5, bloom: .14, update(t, dt) { snow(t, dt); leaf(t, dt); } };
  } },
};
