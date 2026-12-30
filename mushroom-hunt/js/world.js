// Loads a map made in Blender: shapes, baked light, and the solid things your hands and body can touch.
import * as THREE from 'three';
const V3 = THREE.Vector3, { abs, min, max, hypot, floor, sqrt } = Math, clamp = THREE.MathUtils.clamp;
const loader = new THREE.TextureLoader(), texs = {};
const SPEC = { tile: .22, aqua: .2, checker: .28, subway: .3, leather: .38, metal: .5, asphalt: .72, plaster: .95, flat: .75 };
const REPEAT = (t, srgb) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.flipY = true; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
export const texture = (name, srgb = true, ext = 'jpg') => texs[name] ||= loader.loadAsync(`./assets/tex/${name}.${ext}`).then(t => REPEAT(t, srgb));

// one set of dials for every surface: how bright the baked light is, its colour, wind, water ripples
export const dial = { uTint: { value: new THREE.Color(1, 1, 1) }, uTime: { value: 0 }, uWind: { value: 1 }, uSun: { value: new V3(0, 1, 0) }, uCaustic: { value: 0 }, uWater: { value: -99 }, uGlow: { value: 1 } };
const surface = (m, light, range, lit, scale, soil) => {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, dial, { uLM: { value: light }, uSoil: { value: soil } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec2 lm; attribute vec4 lit; varying vec2 vLm; varying vec3 vLit; varying vec3 vW; uniform float uTime, uWind; varying float vMix;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vLm = lm; vLit = lit.rgb * lit.rgb; vec3 wp = position * ${scale.toFixed(4)}; float w = ${soil ? "0." : "lit.a"} * uWind; ${soil ? "vMix = lit.a;" : ""}
      if (w > 0.) { float a = uTime * 1.7 + wp.x * .6 + wp.z * .45; transformed += w * vec3(sin(a) * .11 + sin(a * 2.7 + wp.y) * .035, sin(a * 1.9) * .025, cos(a * .8 + wp.x) * .09) / ${scale.toFixed(4)}; } vW = transformed * ${scale.toFixed(4)};`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying float vMix; uniform sampler2D uSoil; uniform sampler2D uLM; uniform vec3 uTint, uSun; uniform float uTime, uCaustic, uWater; varying vec2 vLm; varying vec3 vLit; varying vec3 vW;
      float ripple(vec2 p) { float t = uTime * .55, s = 1.; vec2 i = p; for (int n = 0; n < 3; n++) { float q = t * (1. - .33 * float(n)); i = p + vec2(cos(q - i.x) + sin(q + i.y), sin(q - i.y) + cos(q + i.x)); s += 1. / length(vec2(p.x / (sin(i.x + q) / .005), p.y / (cos(i.y + q) / .005))); } s /= 3.; return clamp(pow(abs(1.17 - pow(s, 1.4)), 8.), 0., 1.4); }`)
      .replace('#include <map_fragment>', soil ? `vec4 ta = texture2D(map, vMapUv), tb = texture2D(uSoil, vMapUv * .93); float mk = smoothstep(.36, .64, vMix + (dot(ta.rgb, vec3(.6)) - .28) * .9); diffuseColor *= vec4(mix(ta.rgb, tb.rgb, mk), 1.);` : '#include <map_fragment>')
      .replace('#include <lights_fragment_maps>', `
      { vec3 baked = ${lit ? 'texture2D(uLM, vLm).rgb' : 'vLit'} * ${(range * Math.PI).toFixed(3)} * uTint;
        ${m.normalMap ? 'baked *= clamp(1. + 1.1 * dot(normal - nonPerturbedNormal, (viewMatrix * vec4(uSun, 0.)).xyz), .35, 1.8);' : ''}
        if (uCaustic > 0.) { float deep = vW.y < uWater ? 1. : .35 * smoothstep(3.8, 0., vW.y - uWater); baked *= 1. + uCaustic * deep * (ripple(mod(vW.xz * 2.1 + vW.y * .7, 6.283) - 250.) * 1.7 - .35); }
        irradiance += baked; }`);
  };
  m.customProgramCacheKey = () => `s${lit}${!!m.normalMap}${range}${scale}${!!soil}`; return m;
};

export async function loadMap(name) {
  const get = async u => { const r = await fetch(u); if (!r.ok) throw Error(`${u} ${r.status}`); return r; };
  const [res, light] = await Promise.all([get(`./assets/maps/${name}.bin.gz`), loader.loadAsync(`./assets/maps/${name}_light.jpg`)]);
  const buf = await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  light.colorSpace = THREE.SRGBColorSpace; light.flipY = true; light.anisotropy = 2;
  const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); let o = 4 + n;
  const take = (T, c) => { const a = new T(buf, o, c); o += a.byteLength; return a; }, nv = head.verts;
  const I = take(Uint32Array, head.indices), U = take(Float32Array, nv * 2), P = take(Int16Array, nv * 4), N = take(Int8Array, nv * 4), L = take(Uint16Array, nv * 2), C = take(Uint8Array, nv * 4);
  const group = new THREE.Group(), names = [...new Set(head.groups.map(g => g.tex))].filter(t => !['flat', 'glow'].includes(t)).flatMap(t => t.split('|')), T = {};
  await Promise.all(names.flatMap(t => t === 'plants' ? [texture(t, true, 'webp').then(x => T[t] = x)] : [texture(t).then(x => T[t] = x), texture(t + '_n', false).then(x => T[t + '_n'] = x)]));
  const pos = new THREE.BufferAttribute(P, 4, true), nor = new THREE.BufferAttribute(N, 4, true), uv = new THREE.BufferAttribute(U, 2), lm = new THREE.BufferAttribute(L, 2, true), lit = new THREE.BufferAttribute(C, 4, true), mats = [];
  for (const g of head.groups) {
    const geo = new THREE.BufferGeometry(), idx = I.subarray(g.start, g.start + g.count);
    const cut = (a, k) => new THREE.BufferAttribute(a.array.subarray(g.base * k, (g.base + g.verts) * k), k, a.normalized);
    geo.setAttribute('position', cut(pos, 4)); geo.setAttribute('normal', cut(nor, 4)); geo.setAttribute('uv', cut(uv, 2)); geo.setAttribute('lm', cut(lm, 2)); geo.setAttribute('lit', cut(lit, 4)); geo.setIndex(new THREE.BufferAttribute(g.verts < 65536 ? new Uint16Array(idx) : idx.slice(), 1));
    const color = new THREE.Color().fromArray(g.tint); let m;
    if (g.tex === 'glow') { m = new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(1.5) }); m.userData.glow = m.color.clone(); }
    else if (g.tex === 'plants') m = surface(new THREE.MeshLambertMaterial({ map: T.plants, color, alphaTest: .42, side: THREE.DoubleSide }), light, head.range, g.lit, head.scale);
    else if (g.tex === 'flat') m = surface(new THREE.MeshLambertMaterial({ color }), light, head.range, g.lit, head.scale);
    else { const [a, b] = g.tex.split('|'); m = surface(new THREE.MeshStandardMaterial({ map: T[a], normalMap: T[a + '_n'], color, roughness: SPEC[a] ?? .88, metalness: 0 }), light, head.range, g.lit, head.scale, T[b]); }
    mats.push(m); const mesh = new THREE.Mesh(geo, m); mesh.scale.setScalar(head.scale); geo.boundingSphere = new THREE.Sphere(new V3(), 2); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.updateMatrix(); group.add(mesh);
  }
  return new World(head, group, mats, light);
}

const CELL = 1.6, q = new V3();
export class World {
  constructor(head, group, mats, light) {
    this.head = head; this.group = group; this.mats = mats; this.light = light; this.spots = head.spots; this.limit = head.limit; this.cells = new Map(); this.extra = []; this.none = [];
    for (const s of head.solid) this.addSolid(s);
  }
  key(i, j, k) { return (i + 512) * 1048576 + (j + 512) * 1024 + (k + 512); }
  // ["b", x,y,z, hx,hy,hz, quaternion] a box, ["c", a, b, radius] a rod, ["s", centre, radius] a ball
  addSolid(s) {
    const t = { k: s[0] }; let lo, hi; const pad = .45;
    if (t.k === 'b') { t.c = new V3(s[1], s[2], s[3]); t.h = [s[4], s[5], s[6]]; const Q = new THREE.Quaternion(s[7], s[8], s[9], s[10]); t.m = [new V3(1, 0, 0), new V3(0, 1, 0), new V3(0, 0, 1)].map(a => a.applyQuaternion(Q)); const e = [0, 1, 2].map(i => t.h.reduce((r, h, j) => r + h * abs(t.m[j].getComponent(i)), 0)); lo = [t.c.x - e[0], t.c.y - e[1], t.c.z - e[2]]; hi = [t.c.x + e[0], t.c.y + e[1], t.c.z + e[2]]; }
    else if (t.k === 'c') { t.a = new V3(s[1], s[2], s[3]); t.d = new V3(s[4], s[5], s[6]).sub(t.a); t.l = max(t.d.lengthSq(), 1e-6); t.r = s[7]; lo = [0, 1, 2].map(i => min(s[1 + i], s[4 + i]) - t.r); hi = [0, 1, 2].map(i => max(s[1 + i], s[4 + i]) + t.r); }
    else { t.c = new V3(s[1], s[2], s[3]); t.r = s[4]; lo = [t.c.x - t.r, t.c.y - t.r, t.c.z - t.r]; hi = [t.c.x + t.r, t.c.y + t.r, t.c.z + t.r]; }
    const a = lo.map(v => floor((v - pad) / CELL)), b = hi.map(v => floor((v + pad) / CELL));
    for (let i = a[0]; i <= b[0]; i++) for (let j = a[1]; j <= b[1]; j++) for (let k = a[2]; k <= b[2]; k++) { const c = this.key(i, j, k); (this.cells.get(c) || this.cells.set(c, []).get(c)).push(t); }
    return t;
  }
  ground(x, z) {
    const f = this.head.floor; if (!f) return -99; const u = clamp(x / f.step + f.n / 2, 0, f.n - .001), v = clamp(-z / f.step + f.n / 2, 0, f.n - .001), i = floor(u), j = floor(v), a = u - i, b = v - j, w = f.n + 1, h = f.h;
    return (h[j * w + i] * (1 - a) + h[j * w + i + 1] * a) * (1 - b) + (h[(j + 1) * w + i] * (1 - a) + h[(j + 1) * w + i + 1] * a) * b;
  }
  // distance to the nearest solid thing (never more than about half a metre)
  sdf(x, y, z) {
    let d = this.head.floor ? (y - this.ground(x, z)) * .96 : .45; if (d > .45) d = .45;
    const l = this.cells.get(this.key(floor(x / CELL), floor(y / CELL), floor(z / CELL))); if (l) for (const t of l) {
      let e;
      if (t.k === 'b') { const px = x - t.c.x, py = y - t.c.y, pz = z - t.c.z, m = t.m, h = t.h, a = abs(px * m[0].x + py * m[0].y + pz * m[0].z) - h[0], b = abs(px * m[1].x + py * m[1].y + pz * m[1].z) - h[1], c = abs(px * m[2].x + py * m[2].y + pz * m[2].z) - h[2]; e = hypot(max(a, 0), max(b, 0), max(c, 0)) + min(max(a, b, c), 0); }
      else if (t.k === 'c') { const px = x - t.a.x, py = y - t.a.y, pz = z - t.a.z, s = clamp((px * t.d.x + py * t.d.y + pz * t.d.z) / t.l, 0, 1); e = hypot(px - t.d.x * s, py - t.d.y * s, pz - t.d.z * s) - t.r; }
      else e = hypot(x - t.c.x, y - t.c.y, z - t.c.z) - t.r;
      if (e < d) d = e;
    }
    return d;
  }
  normal(p, out) { const e = .012, x = p.x, y = p.y, z = p.z; out.set(this.sdf(x + e, y, z) - this.sdf(x - e, y, z), this.sdf(x, y + e, z) - this.sdf(x, y - e, z), this.sdf(x, y, z + e) - this.sdf(x, y, z - e)); return out.lengthSq() < 1e-12 ? out.set(0, 1, 0) : out.normalize(); }
  // height of whatever you would land on, looking down from y
  floorAt(x, y, z, far = 14) { let h = y; for (let i = 0; i < 90 && y - h < far; i++) { const d = this.sdf(x, h, z); if (d < .015) return h; h -= max(d, .015); } return this.head.floor ? this.ground(x, z) : y - far; }
  // where the monsters can walk, as a grid of half metre squares
  grid() {
    if (this.nav) return this.nav; const S = .5, n = Math.ceil(this.limit * 2 / S) + 2, ok = new Uint8Array(n * n), y = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i - n / 2 + .5) * S, z = (j - n / 2 + .5) * S; if (max(abs(x), abs(z)) > this.limit + .5) continue; const g = this.floorAt(x, 1.5 + (this.head.floor ? this.ground(x, z) : 0), z, 4); y[j * n + i] = g; ok[j * n + i] = this.sdf(x, g + .55, z) > .24 && this.sdf(x, g + 1.05, z) > .2 && g > -3 ? 1 : 0; }
    return this.nav = { S, n, ok, y, d: new Int32Array(n * n), q: new Int32Array(n * n) };
  }
  // fills the grid with "how many steps to the player"
  flow(x, z) {
    const g = this.grid(), { S, n, ok, d, q } = g, at = (x, z) => { const i = clamp(floor(x / S + n / 2), 1, n - 2), j = clamp(floor(z / S + n / 2), 1, n - 2); return j * n + i; }; d.fill(-1); let s = at(x, z), a = 0, b = 0;
    if (!ok[s]) { let best = 1e9, bi = s; const ci = s % n, cj = floor(s / n); for (let r = 1; r < 9 && best > 1e8; r++) for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) { const k = j * n + i; if (i > 0 && j > 0 && i < n - 1 && j < n - 1 && ok[k]) { const e = hypot(i - ci, j - cj); if (e < best) { best = e; bi = k; } } } s = bi; }
    d[s] = 0; q[b++] = s; while (a < b) { const c = q[a++], i = c % n, j = floor(c / n); if (i < 1 || j < 1 || i > n - 2 || j > n - 2) continue; for (const e of [c + 1, c - 1, c + n, c - n]) if (ok[e] && d[e] < 0) { d[e] = d[c] + 1; q[b++] = e; } } return g;
  }
  dispose() { this.group.traverse(o => { o.geometry?.dispose(); }); this.mats.forEach(m => m.dispose()); this.light.dispose(); this.group.removeFromParent(); }
}
