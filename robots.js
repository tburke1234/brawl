// Robot models (made in Blender) and their animation.
import * as THREE from 'three';
import { ABILITIES, SKINS } from './data.js';
import { WEAPONS, eyeOf } from './parts.js';

const { PI } = Math, V = THREE.Vector3;
const THIGH = .45, SHIN = .45, FOOT = .09;
export const WIDTH = { iron: 1, volt: .82, aegis: 1.08, jugg: 1.26, ronin: .92, glad: 1.02, colossus: 1.34, oni: .98, champion: 1.12, tiamat: 1.2, king: 1.16, vanguard: 1, scout: .84, bastion: 1.1, scrap: 1.04, racer: .8, mantis: .82, titan: 1.28, phantom: .86, reactor: 1.02, diver: 1.16, hazard: 1.06, aero: .88, dino: .98, royal: 1.06, artillery: 1.14, ronan: .92 };
export const EYES = { iron: '#ffb45a', volt: '#58c8ff', aegis: '#6fe0ff', jugg: '#ff7a1e', ronin: '#ff3b3b', glad: '#ffd27a', colossus: '#ff4a12', oni: '#ff2a1a', champion: '#ffb03a', tiamat: '#c86bff', king: '#58b8ff', gear: '#7fe8ff' };
const PAINTS = { iron: '#b3382c', volt: '#2456c8', aegis: '#e6e8ea', jugg: '#e0a21b', ronin: '#2b3040', glad: '#b07a35', colossus: '#5a4a3c', oni: '#8a1418', champion: '#a8842f', tiamat: '#4a2a6a', king: '#23262e', gear: '#b3382c' };
const STEELS = { iron: '#80868c', volt: '#4a5058', aegis: '#8d98a3', jugg: '#5c5a57', ronin: '#777d88', glad: '#8b8880', colossus: '#4a4744', oni: '#3a3638', champion: '#7d7a74', tiamat: '#55525e', king: '#4a505c', gear: '#80868c' };
const TRIMS = { iron: '#d8d2c4', volt: '#c9743a', aegis: '#2f7fd1', jugg: '#2b2b2b', ronin: '#a8232c', glad: '#a32a22', colossus: '#d06a1a', oni: '#1a1618', champion: '#7c1a1c', tiamat: '#c8a24a', king: '#5a6474', gear: '#e0ae3c' };
export const ALTS = { iron: '#3f6b4a', volt: '#7a3fb0', aegis: '#5d6b78', jugg: '#8a2f2a', ronin: '#7c1f2b', glad: '#7f8b96' };

// ---------- models made in Blender (see the .blend files) ----------
/** Model data arrives zipped, as text. */
export async function inflate(text) { const raw = atob(text), a = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) a[i] = raw.charCodeAt(i); return new Uint8Array(await new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()); }
const cache = {}, wears = {};
export const opts = { small: false };                // set before the first model loads: phones get quarter-size textures
const texLoader = new THREE.TextureLoader();
/** Loads one model: geometry per joint, plus its baked wear map. */
export function loadModel(id) {
  return cache[id] ??= (async () => {
    const [m, map] = await Promise.all([fetch(`models/${id}${opts.small ? '_s' : ''}.json`).then(r => { if (!r.ok) throw Error('model ' + id); return r.json(); }), texLoader.loadAsync(`models/${id}${opts.small ? '_s' : ''}.jpg`)]);
    map.flipY = true; map.anisotropy = opts.small ? 2 : 4; map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
    const buf = await inflate(m.z), bones = {};
    for (const name in m.bones) {
      const b = m.bones[name];
      bones[name] = b.parts.map(([mat, at, n, ix, count, wide]) => {
        const P = new Float32Array(n * 3), N = new Int8Array(n * 4), U = new Uint16Array(n * 2), u16 = new Uint16Array(buf.buffer, at, n * 8), i8 = new Int8Array(buf.buffer, at, n * 16);
        for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { P[i * 3 + k] = b.lo[k] + u16[i * 8 + k] / 65535 * b.s; N[i * 4 + k] = i8[i * 16 + 8 + k]; } U[i * 2] = u16[i * 8 + 6]; U[i * 2 + 1] = u16[i * 8 + 7]; }
        return { mat, n, P, N, U, I: (wide ? new Uint32Array(buf.buffer, ix, count) : new Uint16Array(buf.buffer, ix, count)).slice() };
      });
    }
    wears[id] = map; return cache[id].ready = bones;
  })().catch(e => { delete cache[id]; throw e; });
}

// ---------- paint ----------
// One shader for every skin. The wear map gives contact shadow (r), bare metal on edges (g) and roughness (b).
const NOISE = `
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return n3(p)*.55+n3(p*2.1+3.)*.28+n3(p*4.3+7.)*.17;}
`;
const PATTERN = `
vec3 q=vObj; float mk=0.;
#if PAT == 1
{mk=smoothstep(.5,.53,fb(q*7.));diffuseColor.rgb=mix(diffuseColor.rgb,uB2,mk);diffuseColor.rgb=mix(diffuseColor.rgb,uC2,smoothstep(.56,.59,fb(q*6.+9.)));}
#elif PAT == 2
{float s=abs(fract((q.y+q.x*.6+q.z*.6)*5.)-.5);mk=smoothstep(.31,.33,s);diffuseColor.rgb=mix(diffuseColor.rgb,uB2,mk);}
#elif PAT == 3
{vec2 g=vec2(atan(q.z,q.x)*4.,q.y*26.);g.x+=.5*mod(floor(g.y),2.);vec2 f=fract(g)-vec2(.5,.1);mk=smoothstep(.25,.62,length(f*vec2(1.,.75)));diffuseColor.rgb=mix(diffuseColor.rgb,uB2,mk*.85);gl=smoothstep(.55,.68,length(f*vec2(1.,.75)))*uGlow*.35;}
#elif PAT == 4
{float c=abs(fb(q*8.)-.5);mk=smoothstep(.05,.0,c);gl=mk*uGlow*(.6+.4*sin(uTime*2.+q.y*9.));diffuseColor.rgb=mix(diffuseColor.rgb,uB2,smoothstep(.16,.03,c)*.6);}
#elif PAT == 5
{float n=fb(q*3.+uTime*.05);diffuseColor.rgb=mix(diffuseColor.rgb,uB2,smoothstep(.35,.7,n));vec3 c=floor(q*46.);float s=step(.985,h3(c));gl=s*uGlow*(.5+.5*sin(uTime*3.+h3(c+5.)*40.))+smoothstep(.62,.8,n)*uGlow*.12;}
#elif PAT == 6
{float n=fb(q*9.);mk=smoothstep(.42,.6,n+vNrm.y*.28);diffuseColor.rgb=mix(diffuseColor.rgb,uB2,mk);gl=mk*uGlow*.08;}
#elif PAT == 7
{float n=fb(q*vec3(4.,3.,4.)-vec3(0.,uTime*.0,0.));mk=smoothstep(.45,.5,n+(-q.y)*.5);diffuseColor.rgb=mix(diffuseColor.rgb,uB2,mk);diffuseColor.rgb=mix(diffuseColor.rgb,uC2,smoothstep(.55,.6,n+(-q.y)*.5));}
#elif PAT == 9
{vec2 h=vec2(atan(q.z,q.x)*2.6,q.y*20.);vec2 a=mod(h,vec2(1.,1.732))-vec2(.5,.866),b=mod(h-vec2(.5,.866),vec2(1.,1.732))-vec2(.5,.866);vec2 g=dot(a,a)<dot(b,b)?a:b;g=abs(g);float e=max(dot(g,normalize(vec2(1.,1.732))),g.x);mk=smoothstep(.42,.46,e);diffuseColor.rgb=mix(diffuseColor.rgb,uB2,mk);}
#elif PAT == 10
{vec3 c=floor(q*26.);float n=h3(c)*.5+h3(floor(q*13.))*.5;mk=step(.52,n);diffuseColor.rgb=mix(diffuseColor.rgb,uB2,mk);diffuseColor.rgb=mix(diffuseColor.rgb,uC2,step(.68,n));}
#elif PAT == 11
{vec2 c=floor(vec2(q.x+q.z,q.y)*90.);mk=mod(c.x+c.y,2.);diffuseColor.rgb=mix(diffuseColor.rgb,uB2,.35+mk*.4);}
#elif PAT == 12
{float s=fract((q.y*1.4+q.x+q.z)*6.);float zone=smoothstep(.0,.01,sin(q.y*21.+1.)-.15);mk=step(.5,s)*zone;diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.9,.62,.04),vec3(.015),mk),zone);}
#elif PAT == 8
{vec3 g=abs(fract(q*11.)-.5);float l=smoothstep(.45,.485,max(g.x,g.y))*step(.45,h3(floor(q*11.)));gl=l*uGlow*(.4+.6*smoothstep(.0,.4,sin(uTime*3.-q.y*14.+q.x*6.)));}

#endif
`;
export const clock = { value: 0 };
const MI = { paint: 0, steel: 1, dark: 2, trim: 3, blade: 4, glow: 5, core: 6 }, NODES = 22;
/** Fine scratches (r), chips (g) and stencilled markings (b), shared by every robot. */
let detail; function detailMap() {
  if (detail) return detail; const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); let q = 7; const R = (a, b) => { q = q * 16807 % 2147483647; return a + (b - a) * q / 2147483647; };
  g.fillStyle = 'rgb(128,0,0)'; g.fillRect(0, 0, 512, 512); g.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 260; i++) { const v = Math.round(R(96, 160)); g.fillStyle = `rgba(${v},0,0,.22)`; g.beginPath(); g.ellipse(R(0, 512), R(0, 512), R(8, 60), R(4, 26), R(0, 3), 0, 7); g.fill(); }
  g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 150; i++) { const x = R(0, 512), y = R(0, 512), a = R(-.5, .5), l = R(6, 46); g.strokeStyle = `rgba(20,${Math.round(R(60, 190))},0,.8)`; g.lineWidth = R(.5, 1.3); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  g.fillStyle = 'rgb(0,0,215)'; g.font = '800 46px "Saira Extra Condensed",Impact,sans-serif'; [['07', 40, 90], ['RF-1', 300, 150], ['A3', 170, 330], ['88', 410, 420]].forEach(([t, x, y]) => g.fillText(t, x, y)); g.font = '700 13px sans-serif'; [['CAUTION', 110, 84], ['NO STEP', 330, 300], ['HYDRAULIC', 60, 440], ['LOCK', 440, 60]].forEach(([t, x, y]) => g.fillText(t, x, y));
  for (const [x, y] of [[230, 60], [60, 250], [340, 470]]) for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(x + k * 15, y); g.lineTo(x + 8 + k * 15, y); g.lineTo(x + 1 + k * 15, y + 15); g.lineTo(x - 7 + k * 15, y + 15); g.fill(); }
  detail = new THREE.CanvasTexture(c); detail.wrapS = detail.wrapT = THREE.RepeatWrapping; detail.anisotropy = 2; return detail;
}
const VERT = 'attribute vec4 aI;uniform mat4 uB[' + NODES + '];';
/** One material per texture. Colours, roughness and glow come from small tables, so a whole robot draws in a call or two. */
function robotMat(map, u, pat, wet) {
  const m = new (wet ? THREE.MeshLambertMaterial : THREE.MeshStandardMaterial)({ map, transparent: !!wet, depthTest: !wet, depthWrite: !wet }); m.customProgramCacheKey = () => 'robot' + pat + (wet ? 'w' : '');
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT + 'uniform vec3 uCol[7];uniform vec4 uPar[7];varying vec3 vObj,vNrm,vCol;varying vec4 vPar;varying float vM,vWY;')
      .replace('#include <beginnormal_vertex>', 'mat4 B=uB[int(aI.x+.5)];int mi=int(aI.y+.5);vec3 objectNormal=mat3(B)*normal;vObj=position;vNrm=normal;vCol=uCol[mi];vPar=uPar[mi];vM=aI.y;')
      .replace('#include <begin_vertex>', 'vec3 transformed=(B*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n#define PAT ' + pat + '\nvarying vec3 vObj,vNrm,vCol;varying vec4 vPar;varying float vM,vWY;uniform sampler2D uDet;uniform float uTime,uGlow;uniform vec3 uB2,uC2,uGC,uBare,uFlash,uEye;' + (pat ? NOISE : ''))
      .replace('#include <map_fragment>', `vec3 wr=texture2D(map,vMapUv).rgb;diffuseColor.rgb=vCol;float gl=0.;vec3 an=abs(vNrm);vec2 du=an.x>an.y&&an.x>an.z?vObj.zy:an.y>an.z?vObj.xz:vObj.xy;vec3 det=texture2D(uDet,du*1.9).rgb;
#if PAT > 0
if(vM<.5){${PATTERN}}
#endif
float solid=step(vM,4.5);${wet ? 'diffuseColor.a*=1.-smoothstep(0.,1.5,vWY);' : ''}if(vM<.5){float L=dot(diffuseColor.rgb,vec3(.3,.6,.1));diffuseColor.rgb=mix(diffuseColor.rgb,L>.32?vec3(.02):vec3(.82),smoothstep(.35,.7,det.b)*.72);}
float bareM=clamp((wr.g+det.g*.42*step(vM,.5))*vPar.z,0.,1.);diffuseColor.rgb=mix(diffuseColor.rgb,uBare,bareM)*mix(.16,1.12,wr.r)*(.55+det.r*.9);diffuseColor.rgb*=solid;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(vPar.x*(.55+wr.b*.7+(det.r-.5)*.5),.3,bareM);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mix(vPar.y,.95,bareM);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance=uEye*vPar.w+uGC*gl*step(vM,.5)+uFlash*step(vM,.5);')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectSpecular*=mix(.1,1.,wr.r);reflectedLight.indirectDiffuse*=mix(.3,1.,wr.r);');
  };
  return m;
}
const sameDepth = u => { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.customProgramCacheKey = () => 'robotdepth'; m.onBeforeCompile = s => { s.uniforms.uB = u.uB; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT).replace('#include <begin_vertex>', 'vec3 transformed=(uB[int(aI.x+.5)]*vec4(position,1.)).xyz;'); }; return m; };
/** The colour table for a robot: original colours, a skin, or a build's own paint. */
function tables(id, skinId, alt) {
  const S = SKINS[skinId]?.look || (typeof skinId === 'object' ? skinId : null), eye = S?.eye || EYES[id] || '#ffb45a', col = new Float32Array(21), par = new Float32Array(28), c = new THREE.Color();
  const put = (k, color, rough, metal, wear, glow = 0) => { c.set(color).toArray(col, MI[k] * 3); par.set([rough, metal, wear, glow], MI[k] * 4); }, w = S?.wear ?? 1;
  put('paint', S?.a || alt || PAINTS[id] || '#8a8f96', S?.rough ?? .38, S?.metal ?? .5, w); put('steel', S?.steel || STEELS[id] || '#7d838a', .36, .78, .6); put('dark', '#2b2f35', .46, .7, .7); put('trim', S?.trim || TRIMS[id] || '#e0b02a', .34, .55, w); put('blade', '#e9eef5', .2, .85, .3); put('glow', '#000', .4, 0, 0, 2.6); put('core', '#000', .4, 0, 0, 1.6);
  return { pat: S?.pat || 0, u: { uCol: { value: col }, uPar: { value: par }, uB: { value: new Float32Array(NODES * 16) }, uTime: clock, uDet: { value: detailMap() }, uB2: { value: new THREE.Color(S?.b || '#fff') }, uC2: { value: new THREE.Color(S?.c || S?.b || '#fff') }, uGlow: { value: S?.glow || 0 }, uGC: { value: new THREE.Color(S?.gc || '#fff') }, uBare: { value: new THREE.Color('#a4a8ae') }, uFlash: { value: new THREE.Color(0, 0, 0) }, uEye: { value: new THREE.Color(eye) } } };
}
/** Joins every piece that uses one texture into a single mesh. Kept, so a rematch costs nothing. */
const joined = new Map();
function join(model, list) {
  const key = model + '|' + list.map(([n, node]) => n + node).join(); if (joined.has(key)) { const g = joined.get(key); joined.delete(key); joined.set(key, g); return g; }
  const ps = list.flatMap(([name, node]) => (cache[model].ready[name] || []).map(p => [p, node])), n = ps.reduce((s, [p]) => s + p.n, 0), k = ps.reduce((s, [p]) => s + p.I.length, 0); if (!n) return null;
  const P = new Float32Array(n * 3), N = new Int8Array(n * 4), U = new Uint16Array(n * 2), A = new Uint8Array(n * 4), I = new Uint32Array(k); let v = 0, i = 0;
  for (const [p, node] of ps) { P.set(p.P, v * 3); N.set(p.N, v * 4); U.set(p.U, v * 2); for (let q = v; q < v + p.n; q++) { A[q * 4] = node; A[q * 4 + 1] = MI[p.mat]; } for (let q = 0; q < p.I.length; q++) I[i + q] = p.I[q] + v; v += p.n; i += p.I.length; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2, true)); g.setAttribute('aI', new THREE.BufferAttribute(A, 4)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 3);
  joined.set(key, g); if (joined.size > 28) { const [old, geo] = joined.entries().next().value; joined.delete(old); geo.dispose(); } return g;
}

export const BLADES = { plasma: '#58d8ff', ember: '#ff6a1e', venom: '#8cff4a' };
const GEAR_BONES = ['head', 'spine', 'armR', 'armL'];
const BONES = ['pelvis', 'spine', 'head', 'armR', 'foreR', 'handR', 'armL', 'foreL', 'handL', 'legR', 'shinR', 'footR', 'legL', 'shinL', 'footL'];
const SLOT = { head: 'head', spine: 'torso', pelvis: 'torso' }; for (const s of 'RL') { for (const b of ['arm', 'fore', 'hand']) SLOT[b + s] = 'arms'; for (const b of ['leg', 'shin', 'foot']) SLOT[b + s] = 'legs'; }
/** Which model files a look needs. */
export const modelsFor = look => [...new Set([...Object.values(look.parts || { a: look.id }), ...(look.gear ? ['gear'] : []), ...(look.build ? ['tools', ...(look.build.weapon !== 'fist' || look.build.off !== 'none' ? ['weapons'] : []), ...(look.build.back !== 'none' ? ['backs'] : [])] : [])])];
const TOOL = { blade: 't_blade', spear: 't_spear', drillrush: 't_drill', sawspin: 't_saw', hammerfall: 't_hammer', rake: 't_claw', riposte: 't_blade', flame: 't_flamer', coolant: 't_flamer', grapple: 't_hook', net: 't_cannon', acid: 't_cannon', blaster: 't_cannon', rail: 't_cannon', laser: 't_cannon', plasma: 't_cannon', sonic: 't_cannon', gatling: 't_gatling', missiles: 't_pod', rocket: 't_pod', mortar: 't_pod', cluster: 't_pod', parry: 't_plate', deflect: 't_plate', throwback: 't_plate', barrier: 't_plate' };

const tmpM = new THREE.Matrix4(), tmpN = new THREE.Matrix4();
export class Robot {
  /** look: { id, skin, alt, parts: {head, torso, arms, legs}, gear, blade } */
  constructor(look) {
    const id = this.id = look.id, parts = look.parts || { head: id, torso: id, arms: id, legs: id };
    this.look = look; this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body);
    const b = this.b = Object.fromEntries(BONES.map(n => [n, new THREE.Group()]));
    this.w = WIDTH[parts.torso]; const sh = .25 * this.w + .06, hip = .12 * this.w + .02;
    this.body.add(b.pelvis); b.pelvis.add(b.spine, b.legR, b.legL); b.spine.add(b.head, b.armR, b.armL);
    b.spine.position.y = .1; b.head.position.set(.02, .6, 0);
    for (const [s, z] of [['R', 1], ['L', -1]]) {
      b['arm' + s].position.set(0, .48, sh * z); b['arm' + s].rotation.order = 'ZXY';
      b['arm' + s].add(b['fore' + s]); b['fore' + s].position.y = -.3; b['fore' + s].add(b['hand' + s]); b['hand' + s].position.y = -.29;
      b['leg' + s].position.set(0, 0, hip * z); b['leg' + s].add(b['shin' + s]); b['shin' + s].position.y = -THIGH; b['shin' + s].add(b['foot' + s]); b['foot' + s].position.y = -SHIN;
    }
    const T = tables(id === 'custom' ? parts.torso : id, look.skin || look.colors, look.alt), uses = {}; this.u = T.u; this.nodes = BONES.map(n => b[n]);
    const node = g => { let i = this.nodes.indexOf(g); if (i < 0) i = this.nodes.push(g) - 1; return i; }, put = (group, model, name) => { if (cache[model].ready[name]) (uses[model] ??= []).push([name, node(group)]); };
    for (const n of BONES) put(b[n], parts[SLOT[n]], n);
    const A = cache[parts.arms].ready, hang = (model, name, parent, at) => { const g = new THREE.Group(); g.position.set(...at); parent.add(g); put(g, model, name); return g; };
    if (look.build) {
      const c = look.build;
      if (c.weapon !== 'fist') { this.sword = hang('weapons', c.weapon, b.handR, [0, -.08, 0]); this.sword.userData.tip = WEAPONS[c.weapon].tip; this.fists = !WEAPONS[c.weapon].blade; if (this.fists) { this.sword.rotation.z = -PI / 2; this.sword.position.set(0, c.weapon === 'gauntlet' ? -.06 : -.05, 0); } }
      if (c.off === 'dagger' || c.off === 'hook' || c.off === 'cannon') { const g = hang('weapons', c.off, c.off === 'cannon' ? b.foreL : b.handL, c.off === 'cannon' ? [0, -.12, -.12] : [0, -.08, 0]); if (c.off === 'cannon') g.rotation.z = -PI / 2; this.held = g; } else if (c.off !== 'none') this.shield = hang('weapons', c.off, b.foreL, [0, -.16, -.13]);
      if (c.back !== 'none') put(b.spine, 'backs', c.back);
      this.tools = {}; const bone = { t_plate: ['foreL', -.12, -.09], t_pod: ['spine', 0, 0], t_cannon: ['foreL', -.12, 0], t_gatling: ['foreL', -.12, 0], t_flamer: ['foreL', -.1, 0], t_hook: ['foreL', -.1, 0] };
      for (const t of new Set((look.abilities || []).map(a => TOOL[a]).filter(Boolean))) { const [n, y, z] = bone[t] || ['handR', -.02, 0], g = hang('tools', t, b[n], [t === 't_plate' ? .06 : 0, y, z]); g.visible = false; this.tools[t] = g; }
    } else {
      if (A.shield) this.shield = hang(parts.arms, 'shield', b.foreL, [0, -.17, -.1]);
      if (A.sword) {
        const make = (parent, at = [0, -.08, 0]) => { const g = hang(parts.arms, 'sword', parent, at); g.userData.tip = { ronin: 1, oni: 1.1 }[parts.arms] || (parts.arms === 'champion' ? .95 : .74); return g; };
        this.sword = make(b.handR);
        if (parts.arms === 'glad' || parts.arms === 'champion') { this.extra = [make(b.handL), make(b.spine, [.25, .75, 0])]; this.extra.forEach(s => s.visible = false); }
      }
    }
    if (look.gear && cache.gear?.ready) for (const n of GEAR_BONES) put(b[n], 'gear', look.gear + '_' + n);
    const depth = sameDepth(T.u); this.mats = []; this.meshes = [];
    for (const model in uses) { const g = join(model, uses[model]); if (!g) continue; const mat = robotMat(wears[model], T.u, T.pat), m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.customDepthMaterial = depth; this.root.add(m); this.mats.push(mat); this.meshes.push(m); }
    this.depth = depth; this.cur = {}; for (const k in STANCE) { this.cur[k] = STANCE[k]; }
    this.vel = {}; this.time = Math.random() * 9; this.flash = 0; this.size = (look.size || 1) * ({ jugg: 1.07, volt: .97, aegis: 1.02 }[parts.torso] || 1); this.root.scale.setScalar(this.size);
  }
  dispose() { this.mats.forEach(m => m.dispose()); this.depth.dispose(); }
  /** Sends the joints to the graphics chip. Call after posing. */
  bind() {
    this.root.updateMatrixWorld(true); const inv = tmpM.copy(this.root.matrixWorld).invert(), out = this.u.uB.value;
    this.nodes.forEach((g, i) => { let on = !this.only || this.only(i < BONES.length ? BONES[i] : BONES.find(n => this.b[n] === g.parent)); for (let p = g; p && p !== this.root; p = p.parent) if (!p.visible) on = false; if (on) tmpN.multiplyMatrices(inv, g.matrixWorld).toArray(out, i * 16); else out.fill(0, i * 16, i * 16 + 16); });
    if (this.wet) this.mirror.forEach(m => m.matrix.copy(inv).multiply(tmpN.makeScale(1, -1, 1)).multiply(this.root.matrixWorld));
  }

  /** A faint mirror image in a wet or polished floor. k: how strong, 0 for none. */
  reflect(k) {
    if (!k) { this.mirror?.forEach(m => m.visible = false); this.wet = 0; return; } this.wet = k;
    this.mirror ??= this.meshes.map((q, i) => { const mat = robotMat(q.material.map, this.u, 0, true), m = new THREE.Mesh(q.geometry, mat); m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.frustumCulled = false; m.renderOrder = -1; this.root.add(m); this.mats.push(mat); return m; });
    this.mirror.forEach(m => { m.visible = true; m.material.opacity = k; });
  }

  /** World position of the weapon tip or fist, for trails and sparks. */
  tip(out, side = 'R') {
    if (side === 'R' && this.sword && this.sword.visible) return this.sword.localToWorld(out.set(this.sword.userData.tip, 0, 0));
    return this.b['hand' + side].localToWorld(out.set(.05, -.1, 0));
  }

  /** Moves toward the pose for the fighter's current state. */
  update(f, w, dt, x = f.x, y = f.y) {
    this.time += dt;
    const { pose, rate } = poseFor(f, this, w), c = this.cur, k = 1 - Math.exp(-rate * dt);
    if (Math.abs(c.spin - (pose.spin || 0)) > PI) c.spin += Math.round(((pose.spin || 0) - c.spin) / (2 * PI)) * 2 * PI * (f.state === 'attack' ? 0 : 1);
    for (const n in c) c[n] += ((pose[n] ?? 0) - c[n]) * k;
    const b = this.b, hipz = .12 * this.w + .02, leg = (s, z) => (THIGH * Math.cos(c['l' + s]) + SHIN * Math.cos(c['l' + s] + c['k' + s])) * Math.cos(c['o' + s]) + Math.sin(c.tl) * hipz * z;
    const stand = Math.max(leg('R', 1), leg('L', -1)) + FOOT, down = Math.min(1, Math.max(0, c.rl / 1.4));
    this.root.position.set(x, y, f.z || 0);
    const jitter = f.state === 'hit' && w?.stop > 0 ? (Math.random() - .5) * .05 : 0;
    this.body.position.set(c.px + jitter, (stand * (1 - down) + .2 * this.w * down) + c.py, 0);
    this.body.rotation.z = c.rl;
    this.yaw = this.yaw ?? (f.face > 0 ? -.32 : PI + .32);
    const want = f.face > 0 ? -.32 : PI + .32; this.yaw += (want - this.yaw) * (1 - Math.exp(-18 * dt));
    this.root.rotation.y = this.yaw + c.spin;
    b.pelvis.rotation.set(c.tl, c.hy, 0, 'YXZ'); b.spine.rotation.set(0, c.sy - c.hy, c.sz, 'ZYX');
    b.head.rotation.set(-c.tl * .5, Math.max(-1.3, Math.min(1.3, -c.sy * .75 - Math.atan2(Math.sin(c.spin), Math.cos(c.spin)) * .8)), c.hd - c.sz * .55, 'ZYX');
    for (const [s, z] of [['R', 1], ['L', -1]]) {
      b['arm' + s].rotation.set(-c['b' + s] * z, 0, c['a' + s]); b['fore' + s].rotation.z = c['e' + s];
      b['leg' + s].rotation.set(-.07 * z - c['o' + s] * z - c.tl, 0, c['l' + s]); b['shin' + s].rotation.z = c['k' + s];
      const air = Math.min(1, Math.max(0, stand - leg(s, z) - FOOT) * 5 + down);
      b['foot' + s].rotation.z = -(c['l' + s] + c['k' + s]) * (1 - air) + .15 * air;
    }
    b.handR.rotation.z = this.sword && !this.fists ? c.wR : 0;
    // effects that belong to the body
    const raging = f.rage > 0, charge = f.state === 'ability' && (f.ab === 'epunch' || f.ab === 'shock');
    this.flash = Math.max(0, this.flash - dt * 10);
    const pulse = 1 + Math.sin(this.time * (raging ? 18 : 3)) * .2;
    const eyeK = (f.state === 'ko' ? Math.random() * .8 * Math.max(0, 1 - f.t / 90) : f.silenced > 0 ? .35 + Math.random() * .5 : 2.6) * pulse, coreK = (f.state === 'ko' ? 0 : raging ? 6 : f.silenced > 0 ? .2 : 1.6) * pulse;
    const par = this.u.uPar.value, F = this.flash * .07; par[23] = eyeK; par[27] = coreK; this.u.uFlash.value.setRGB(F + (raging ? .11 * pulse : 0), F + (raging ? .02 : 0), F);
    if (this.tools) { const want = f.state === 'ability' ? TOOL[f.ab] : null; for (const k in this.tools) this.tools[k].visible = k === want && f.t > 2; if (this.sword) this.sword.visible = !(want && !['t_pod', 't_plate', 't_cannon', 't_gatling', 't_flamer', 't_hook'].includes(want)); if (want === 't_gatling') this.tools.t_gatling.rotation.y = this.time * 30; if (want === 't_drill') this.tools.t_drill.rotation.y = this.time * 34; if (want === 't_saw') this.tools.t_saw.rotation.z = this.time * 40; }
    if (f.state === 'ability' && f.ab === 'sawspin' && f.t > 8 && f.t < 52) this.root.rotation.y += (f.t - 8) / 44 * PI * 4; if (f.state === 'ability' && f.ab === 'rocketfist') this.b.handR.visible = f.t < 18 || f.t > 42; else this.b.handR.visible = true;
    this.root.visible = !f.gone;
    if (this.held) this.held.visible = true;
    if (this.extra) { const on = f.state === 'ability' && f.ab === 'onslaught' && f.t > 8 && f.t < 58; this.extra.forEach(s => s.visible = on); this.shield.visible = !on; }
    this.bind();
  }
}

// ---------- animation ----------
// Angles in radians. a: arm swing forward, b: arm out to the side, e: elbow, l: leg swing, k: knee,
// sz: spine back(+)/forward(-), sy: spine twist, hy: hip twist, rl: whole body falling back, wR: sword wrist.
const STANCE = { px: 0, py: 0, rl: 0, spin: 0, sz: -.16, sy: -.45, hy: -.15, hd: .02, aR: .5, bR: .16, eR: 2.05, aL: .95, bL: .1, eL: 1.7, lR: -.42, kR: -.42, lL: .55, kL: -.6, wR: -.5, tl: 0, oR: 0, oL: 0 };
const SWORD = { ...STANCE, sy: -.3, aR: .35, eR: 1.25, bR: .22, aL: .7, eL: 1.7, wR: -.45 };
const SHIELD = { ...STANCE, aL: 1.05, eL: 1.25, bL: .15 };
const base = r => r.sword && !r.fists ? SWORD : r.id === 'aegis' ? SHIELD : STANCE;

/** The same move with the other arm and leg. */
const flip = p => { const o = {}; for (const k in p) { const e = k.at(-1), n = /^[abeklo][RL]$/.test(k) ? k[0] + (e === 'R' ? 'L' : 'R') : k; o[n] = ['sy', 'hy', 'spin', 'tl'].includes(k) ? -p[k] : p[k]; } return o; };
// Every blow has three key poses: wind-up, contact and follow-through. spin turns the whole body, tl tips the hips,
// oR/oL lift a leg out to the side (1.57 is level with the hip). Kicks are written for the right leg and mirrored
// when that shows the kick better to the camera.
const BLOWS = {
  jab: [{ aL: .2, eL: 2.4, sy: .15, hy: .1, sz: -.08, px: -.05 }, { aL: 1.74, eL: .02, bL: 0, sy: -1.15, hy: -.55, sz: -.3, lL: .82, kL: -.7, lR: -.75, kR: -.25, aR: .4, eR: 2.3, px: .08 }, { aL: 1.7, eL: .06, sy: -1.28, hy: -.6, sz: -.36, lL: .86, kL: -.78, lR: -.8, kR: -.2, aR: .4, eR: 2.3 }],
  cross: [{ sy: -1.15, hy: -.55, aR: -.35, bR: .3, eR: 2.3, sz: .06, lR: -.3, kR: -.8, lL: .5, kL: -.4, aL: 1.1, eL: 1.7 }, { sy: 1.2, hy: .75, aR: 1.78, bR: .02, eR: .02, sz: -.42, lR: -1, kR: -.12, lL: .8, kL: -.95, aL: .5, eL: 2.3, px: .12 }, { sy: 1.38, hy: .85, aR: 1.68, bR: -.12, eR: .1, sz: -.52, lR: -1.05, kR: -.1, lL: .85, kL: -1.05, aL: .5, eL: 2.3 }],
  hook: [{ sy: .95, hy: .45, aL: .25, bL: 1.15, eL: 1.7, sz: -.12, lL: .4, kL: -.7 }, { sy: -1.35, hy: -.8, aL: 1.72, bL: .55, eL: 1.05, sz: -.24, lL: .75, kL: -.9, lR: -.8, kR: -.3, aR: .6, eR: 2.2 }, { sy: -1.8, hy: -1, aL: 1.4, bL: .2, eL: 1.25, sz: -.3, lL: .75, kL: -.95, lR: -.85, kR: -.25, aR: .6, eR: 2.2 }],
  upper: [{ sz: -.85, sy: -1, hy: -.4, aR: -.6, eR: 1.4, lL: 1.1, kL: -1.7, lR: -.15, kR: -1.35 }, { sz: .18, sy: 1, hy: .6, aR: 2.45, eR: .8, lL: .25, kL: -.12, lR: -.4, kR: -.08, aL: .5, eL: 2.1 }, { sz: .36, sy: 1.25, hy: .7, aR: 2.9, eR: .45, lL: .18, kL: -.06, lR: -.35, kR: -.04, aL: .3, eL: 1.9 }],
  hay: [{ sy: -1.65, hy: -.7, sz: .3, aR: -1.4, bR: .8, eR: 1.2, lL: .75, kL: -.35, lR: -.5, kR: -1, aL: 1.2, eL: 1.2 }, { sy: 1.4, hy: .9, sz: -.72, aR: 1.9, eR: .04, lR: -1.15, kR: -.06, lL: .95, kL: -1.15, px: .16, aL: -.3, eL: 1.2, bL: .5 }, { sy: 1.95, hy: 1.1, sz: -.95, aR: 1.1, bR: -.35, eR: .15, lR: -1.2, kR: -.05, lL: 1.05, kL: -1.35, aL: -.6, eL: .9, bL: .6 }],
  // high side kick: turn side-on, knee to the ribs, then drive the heel up and out
  side: [{ spin: .95, hy: .3, sy: .2, tl: -.22, oR: 1.05, lR: 1.15, kR: -2.35, lL: .05, kL: -.45, sz: -.1, aR: .7, eR: 2.1, aL: 1.1, eL: 2, py: .02 }, { spin: 1.52, hy: .25, sy: .15, tl: -.72, oR: 2.28, lR: .06, kR: 0, lL: 0, kL: -.06, sz: -.02, aR: -.35, bR: .75, eR: .5, aL: 1.2, eL: 2.1, bL: .2 }, { spin: 1.72, hy: .35, sy: .2, tl: -.82, oR: 2.36, lR: .04, kR: 0, lL: 0, kL: -.04, sz: .02, aR: -.55, bR: .95, eR: .3, aL: 1.3, eL: 2, bL: .3 }],
  // high roundhouse: the shin whips across at head height and carries on through
  round: [{ spin: -.1, hy: -.5, sy: -.5, tl: -.3, oR: 1.5, lR: .6, kR: -2.2, lL: .1, kL: -.4, aR: .9, bR: .6, eR: 1.4, aL: .9, eL: 2 }, { spin: 1.15, hy: .6, sy: -.25, tl: -.68, oR: 2.12, lR: .32, kR: -.05, lL: 0, kL: -.08, sz: .1, aR: -.7, bR: .8, eR: .4, aL: 1.2, eL: 1.9 }, { spin: 2.25, hy: .9, sy: .2, tl: -.55, oR: 1.95, lR: .5, kR: -.35, lL: 0, kL: -.1, sz: .05, aR: -.9, bR: .9, eR: .4, aL: 1, eL: 1.7 }],
  // spinning back side kick: all the way round, then through the target
  spinkick: [{ spin: -3.3, hy: 0, sy: -.6, tl: -.2, oR: .9, lR: 1.1, kR: -2.3, lL: .05, kL: -.5, sz: -.25, aR: .6, bR: .2, eR: 2.1, aL: .6, eL: 2.1 }, { spin: -4.72, hy: .2, sy: .1, tl: -.78, oR: 2.32, lR: .04, kR: 0, lL: 0, kL: -.03, sz: 0, aR: -.4, bR: .9, eR: .3, aL: 1.2, eL: 1.8, bL: .4 }, { spin: -4.5, hy: .3, sy: .2, tl: -.86, oR: 2.4, lR: .02, kR: 0, lL: 0, kL: -.02, sz: .04, aR: -.6, bR: 1.05, eR: .2, aL: 1.3, eL: 1.6, bL: .5 }],
  fly: [{ spin: .9, tl: -.2, oR: 1, lR: 1.1, kR: -2.2, lL: .8, kL: -1.9, aR: .7, eR: 2, aL: 1, eL: 1.9 }, { spin: 1.5, tl: -.5, oR: 1.92, lR: .05, kR: 0, oL: -.1, lL: .95, kL: -2.2, sz: .02, aR: -.5, bR: .9, eR: .4, aL: 1.2, eL: 1.9 }, { spin: 1.6, tl: -.56, oR: 1.98, lR: .03, kR: 0, lL: 1, kL: -2.25, aR: -.6, bR: 1, eR: .3, aL: 1.3, eL: 1.8 }],
  down: [{ aR: 2.95, eR: 1, wR: .3, sy: -.8, hy: -.35, sz: .16, lL: .45, kL: -.3 }, { aR: 1.05, eR: .08, wR: -1.15, sy: .85, hy: .55, sz: -.5, lL: .85, kL: -.95, lR: -.85, kR: -.25 }, { aR: .35, eR: .12, wR: -1.3, sy: 1.15, hy: .65, sz: -.66, lL: .9, kL: -1.05, lR: -.9, kR: -.2 }],
  across: [{ sy: 1.3, hy: .55, aR: 1.3, eR: 1.6, bR: -.45, wR: -.3, sz: -.1 }, { sy: -.7, hy: -.35, aR: 1.5, bR: .75, eR: .05, wR: -1.3, sz: -.24, lL: .7, kL: -.8, lR: -.75, kR: -.3 }, { sy: -1.15, hy: -.55, aR: 1.35, bR: 1.25, eR: .1, wR: -1.35, sz: -.2, lL: .7, kL: -.8, lR: -.75, kR: -.3 }],
  rise: [{ aR: -.65, eR: .25, wR: -1.2, sy: -.95, hy: -.4, sz: -.7, lL: 1, kL: -1.5, lR: -.2, kR: -1.2 }, { aR: 2.35, eR: .2, wR: -1.05, sy: .8, hy: .5, sz: .14, lL: .3, kL: -.2, lR: -.45, kR: -.1 }, { aR: 2.95, eR: .3, wR: -.7, sy: 1.05, hy: .6, sz: .28, lL: .25, kL: -.12, lR: -.4, kR: -.06 }],
  thrust: [{ aR: -.7, eR: 2.05, wR: -1.45, sy: -1.3, hy: -.5, sz: .05, lL: .45, kL: -.4 }, { aR: 1.52, eR: .02, wR: -1.5, sy: 1.25, hy: .7, sz: -.52, lR: -1.05, kR: -.08, lL: .95, kL: -1.1, px: .12 }, { aR: 1.5, eR: .02, wR: -1.5, sy: 1.38, hy: .78, sz: -.6, lR: -1.1, kR: -.06, lL: 1, kL: -1.2 }],
  cleave: [{ aR: 3.15, eR: 1.2, wR: .6, sy: -1.2, hy: -.5, sz: .38, lL: .5, kL: -.25, lR: -.4, kR: -.8 }, { aR: .85, eR: .06, wR: -1.2, sy: 1.2, hy: .75, sz: -.8, lL: 1.05, kL: -1.25, lR: -1.05, kR: -.12, px: .12 }, { aR: .1, eR: .1, wR: -1.35, sy: 1.5, hy: .9, sz: -1, lL: 1.15, kL: -1.5, lR: -1.1, kR: -.1 }],
};
const FIST_COMBO = ['jab', 'side', 'cross', 'hook', 'round', 'upper', 'spinkick', 'hay'];
const SWORD_COMBO = ['down', 'side', 'across', 'rise', 'round', 'thrust', 'spinkick', 'cleave'];
const KICKS = new Set(['side', 'round', 'spinkick', 'fly']);
// How a robot takes a hit, by the blow that landed: the force goes where the blow was going.
const HURT = {
  jab: { sz: .34, hd: .7, sy: .25, hy: .1, aR: .3, eR: 1.6, aL: .7, eL: 1.4, lR: -.6, kR: -.3, lL: .45, kL: -.35, px: -.05 },
  cross: { sz: .3, hd: .5, sy: -1.35, hy: -.55, aR: .9, bR: .5, eR: 1.1, aL: -.2, bL: .6, eL: .9, lR: -.55, kR: -.4, lL: .42, kL: -.4, px: -.12 },
  hook: { sz: .08, hd: .1, sy: 1.5, hy: .6, tl: -.18, aR: -.3, bR: .7, eR: .8, aL: .9, bL: .4, eL: 1.2, lR: -.5, kR: -.5, lL: .6, kL: -.7, px: -.08 },
  upper: { sz: .62, hd: 1, sy: .3, aR: -.3, bR: .8, eR: .7, aL: -.1, bL: .8, eL: .8, lR: -.5, kR: -.2, lL: .3, kL: -.1, py: .04, px: -.12 },
  side: { sz: .62, hd: .85, sy: -.7, hy: -.35, tl: .2, aR: .5, bR: 1.15, eR: .5, aL: .2, bL: 1.2, eL: .45, lR: -.62, kR: -.42, lL: .42, kL: -.3, px: -.28 },
  round: { sz: .2, hd: .2, sy: 1.6, hy: .7, tl: -.34, aR: -.4, bR: 1.1, eR: .4, aL: .7, bL: 1, eL: .6, lR: -.5, kR: -.6, lL: .6, kL: -.7, px: -.24 },
  body: { sz: -.75, hd: -.4, aR: .8, eR: 1.4, aL: .9, eL: 1.3, lL: .8, kL: -1.05, lR: -.2, kR: -.9, px: -.18 },
};
const TAKES = [HURT.jab, HURT.side, HURT.cross, HURT.hook, HURT.round, HURT.upper, HURT.side, HURT.cross];

const KEYS = {                                    // ability animation: frame, pose
  piston: [[0, {}], [7, BLOWS.jab[0]], [12, BLOWS.jab[1]], [16, BLOWS.jab[1]], [20, BLOWS.cross[0]], [25, BLOWS.cross[1]], [33, BLOWS.cross[1]], [50, {}]],
  hook: [[0, {}], [5, BLOWS.upper[0]], [9, BLOWS.upper[1]], [22, BLOWS.upper[1]], [44, {}]],
  epunch: [[0, {}], [12, { ...BLOWS.hay[0], aR: -.7 }], [20, BLOWS.hay[1]], [32, BLOWS.hay[1]], [52, {}]],
  shock: [[0, {}], [12, { aR: .3, eR: 2.3, aL: .3, eL: 2.3, sz: .15 }], [16, { aR: 1.5, eR: .1, aL: 1.5, eL: .1, sy: 0, sz: -.2 }], [30, { aR: 1.5, eR: .1, aL: 1.5, eL: .1, sy: 0, sz: -.2 }], [40, {}]],
  block: [[0, {}], [5, { aL: 1.25, eL: .75, bL: .1, sy: -1.35, hy: -.6, sz: -.25, lL: .85, kL: -1.05, lR: -.65, kR: -.75, aR: .2 }], [84, { aL: 1.25, eL: .75, bL: .1, sy: -1.35, hy: -.6, sz: -.25, lL: .85, kL: -1.05, lR: -.65, kR: -.75, aR: .2 }], [90, {}]],
  rebound: [[0, {}], [5, { aL: 1.55, eL: .35, bL: .1, sy: -1.4, hy: -.6, sz: -.3, lL: .8, kL: -.8, aR: -.4, eR: 1.4 }], [54, { aL: 1.55, eL: .35, bL: .1, sy: -1.4, hy: -.6, sz: -.3, lL: .8, kL: -.8, aR: -.4, eR: 1.4 }], [60, {}]],
  quake: [[0, {}], [9, { lL: 1.1, kL: -1.9, lR: .3, kR: -1.8, sz: -.5, aR: -.7, eR: .4, aL: -.7, eL: .4 }], [22, { lL: .9, kL: -1.6, lR: .1, kR: -1.4, sz: .2, sy: 0, aR: 2.9, eR: .5, aL: 2.9, eL: .5 }], [37, { lL: 1.2, kL: -1.9, lR: .1, kR: -1.75, sz: -.85, sy: 0, aR: .9, eR: .1, aL: .9, eL: .1 }], [54, { lL: 1.2, kL: -1.9, lR: .1, kR: -1.75, sz: -.85, sy: 0, aR: .8, eR: .1, aL: .8, eL: .1 }], [74, {}]],
  rage: [[0, {}], [10, { sz: -.6, aR: .4, eR: 1.6, aL: .4, eL: 1.6, lL: .8, kL: -1.1 }], [19, { sz: .35, hd: .4, sy: 0, aR: .1, bR: 1, eR: 1.3, aL: .1, bL: 1, eL: 1.3 }], [30, { sz: .35, hd: .4, sy: 0, aR: .1, bR: 1, eR: 1.3, aL: .1, bL: 1, eL: 1.3 }], [34, {}]],
  quickdraw: [[0, {}], [9, { sy: 1.2, sz: -.5, aR: .3, eR: 1.9, bR: -.5, wR: .6, lL: 1, kL: -1.2, lR: -.7, kR: -.7 }], [15, { sy: -.7, sz: -.35, aR: 1.5, bR: .9, eR: .05, wR: -1.35, lL: .9, kL: -.9, lR: -.95, kR: -.15 }], [28, { sy: -.9, sz: -.35, aR: 1.4, bR: 1.1, eR: .05, wR: -1.35, lL: .9, kL: -.9, lR: -.95, kR: -.15 }], [44, {}]],
  crosscut: [[0, {}], [9, BLOWS.down[0]], [14, BLOWS.down[1]], [21, BLOWS.rise[0]], [27, BLOWS.rise[1]], [36, BLOWS.rise[1]], [54, {}]],
  heavy: [[0, {}], [15, BLOWS.cleave[0]], [22, BLOWS.cleave[1]], [36, BLOWS.cleave[1]], [56, {}]],
  onslaught: [[0, {}], [14, { sz: .1, sy: -.8, aR: -.3, eR: 1.8, wR: -1.3, aL: 2.5, eL: .4, bL: .5 }], [20, { sz: -.65, sy: .1, aR: 1.45, eR: .08, wR: -1.5, aL: 1.5, eL: .08, bL: .25, lL: 1.1, kL: -.9, lR: -1.05, kR: -.35 }], [44, { sz: -.65, sy: .1, aR: 1.45, eR: .08, wR: -1.5, aL: 1.5, eL: .08, bL: .25, lL: 1.1, kL: -.9, lR: -1.05, kR: -.35 }], [66, {}]],
  blade: [[0, {}], [7, { ...BLOWS.cross[0], aR: -.5 }], [11, BLOWS.cross[1]], [22, BLOWS.cross[1]], [38, {}]],
  power: [[0, {}], [18, { ...BLOWS.hay[0], aR: -1.4, sz: .32 }], [26, BLOWS.hay[1]], [40, BLOWS.hay[1]], [58, {}]],
  spear: [[0, {}], [12, { sy: -1.1, aR: -.7, eR: 2, sz: .1 }], [18, { ...BLOWS.cross[1], px: .15, sz: -.5 }], [32, { ...BLOWS.cross[1], px: .15, sz: -.5 }], [48, {}]],
  blaster: [[0, {}], [10, { aL: 1.55, eL: .05, sy: -.9, aR: .9, eR: 1.9 }], [13, { aL: 1.55, eL: .05, sy: -.9, aR: .9, eR: 1.9 }], [16, { aL: 1.95, eL: .35, sy: -.7, sz: .12 }], [34, {}]],
  parry: [[0, {}], [4, { aL: 1.5, eL: 1.35, sy: -1.1, sz: -.25, aR: .1, eR: 1.6, lL: .75, kL: -.8 }], [54, { aL: 1.5, eL: 1.35, sy: -1.1, sz: -.25, aR: .1, eR: 1.6, lL: .75, kL: -.8 }], [60, {}]],
  meteor: [[0, {}], [22, { lL: 1.2, kL: -2, lR: .3, kR: -1.9, sz: -.7, sy: 0, aR: -.9, eR: .5, aL: -.9, eL: .5 }], [46, { lL: 1, kL: -1.7, lR: .1, kR: -1.5, sz: .4, sy: 0, aR: 3.1, eR: .7, aL: 3.1, eL: .7 }], [71, { lL: 1.25, kL: -2, lR: .1, kR: -1.85, sz: -1, sy: 0, aR: 1.1, eR: .1, aL: 1.1, eL: .1 }], [98, { lL: 1.25, kL: -2, lR: .1, kR: -1.85, sz: -1, sy: 0, aR: 1, eR: .1, aL: 1, eL: .1 }], [118, {}]],
  stab: [[0, {}], [24, { ...BLOWS.thrust[0], sz: .12, sy: -1.2, aR: -.8, lR: -.7, kR: -.8 }], [37, { ...BLOWS.thrust[0], sz: .16, sy: -1.25, aR: -.9, lR: -.7, kR: -.9 }], [41, { ...BLOWS.thrust[1], lL: 1.1, kL: -1, lR: -1, kR: -.2 }], [76, { ...BLOWS.thrust[1], lL: 1.1, kL: -1, lR: -1, kR: -.2 }], [104, {}]],
  charge: [[0, {}], [40, { sz: -.35, sy: -1.3, aL: 1.4, eL: .7, aR: -.5, lL: .95, kL: -1.2, lR: -.6, kR: -.9 }], [50, { sz: -.75, sy: -1.4, aL: 1.5, eL: .5, aR: -.7, run: 1 }], [150, { sz: -.75, sy: -1.4, aL: 1.5, eL: .5, aR: -.7, run: 1 }], [170, {}]],
  vanish: [[0, {}], [22, { sz: -.7, sy: 0, aR: 1.2, eR: 2.2, aL: 1.2, eL: 2.2, hd: -.5 }], [192, { aR: 1.5, eR: .7, aL: 1.5, eL: .7, sz: -.3, sy: 0 }], [204, { aR: 1.55, eR: .3, aL: 1.55, eL: .3, sz: -.25, sy: 0 }], [220, { aR: 2.6, eR: .5, aL: 2.6, eL: .5, sz: .35, sy: 0 }], [230, { aR: .9, eR: .1, aL: .9, eL: .1, sz: -.7, sy: 0 }], [248, { aR: .9, eR: .1, aL: .9, eL: .1, sz: -.7, sy: 0 }], [270, {}]],
  verdict: [[0, {}], [24, { aL: .2, eL: 1.7, sy: .5, sz: .1 }], [32, { aL: 1.65, eL: .1, sy: -.7, sz: -.3 }], [46, { aL: 2.2, eL: .1, sy: -.6, sz: .15 }], [72, { aL: 2.2, eL: .1, sy: -1.1, sz: .22, aR: -1.2, eR: 1.4, bR: .5 }], [80, { ...BLOWS.hay[1], aR: 1.9 }], [98, BLOWS.hay[1]], [118, {}]],
  slam: [[0, {}], [34, { aR: 3, eR: .7, sz: .3, sy: -.5 }], [46, { aR: .75, eR: .1, sz: -1.05, sy: .7, lL: .95, kL: -1.4, lR: -.5, kR: -1.2 }], [66, { aR: .75, eR: .1, sz: -1.05, sy: .7, lL: .95, kL: -1.4, lR: -.5, kR: -1.2 }], [92, {}]],
  sweep: [[0, {}], [38, { sz: -.85, sy: -1.3, aR: -.2, bR: 1.3, eR: .3, lL: 1.05, kL: -1.7, lR: -.3, kR: -1.6 }], [52, { sz: -1, sy: 1.2, aR: .9, bR: -.2, eR: .15, lL: 1.05, kL: -1.7, lR: -.3, kR: -1.6 }], [70, { sz: -1, sy: 1.3, aR: .9, bR: -.4, eR: .15, lL: 1.05, kL: -1.7, lR: -.3, kR: -1.6 }], [96, {}]],
  roar: [[0, {}], [46, { sz: -.55, sy: 0, hd: -.4, aR: .3, bR: .3, eR: 1.6, aL: .3, bL: .3, eL: 1.6 }], [58, { sz: .4, sy: 0, hd: .65, aR: -.3, bR: 1.1, eR: .6, aL: -.3, bL: 1.1, eL: .6 }], [106, { sz: .42, sy: 0, hd: .7, aR: -.3, bR: 1.15, eR: .6, aL: -.3, bL: 1.15, eL: .6 }], [130, {}]],
  beam: [[0, {}], [66, { sz: .22, sy: 0, aR: .7, bR: .5, eR: 1.9, aL: .7, bL: .5, eL: 1.9 }], [78, { sz: -.22, sy: 0, hd: .1, aR: 1.35, bR: .35, eR: .25, aL: 1.35, bL: .35, eL: .25 }], [122, { sz: -.2, sy: 0, hd: .1, aR: 1.35, bR: .35, eR: .25, aL: 1.35, bL: .35, eL: .25 }], [146, {}]],
  hole: [[0, {}], [36, { sz: .25, sy: 0, hd: .3, aR: 2.6, bR: .5, eR: .5, aL: 2.6, bL: .5, eL: .5 }], [46, { sz: -.1, sy: 0, aR: 1.5, bR: .7, eR: .2, aL: 1.5, bL: .7, eL: .2 }], [76, { sz: -.1, sy: 0, aR: 1.5, bR: .7, eR: .2, aL: 1.5, bL: .7, eL: .2 }], [96, {}]],
  counter: [[0, {}], [5, { aL: 1.6, eL: .5, sy: -1.4, sz: -.35, lL: .85, kL: -.8, aR: -.3 }], [14, { aL: 1.6, eL: .5, sy: -1.4, sz: -.35, lL: .85, kL: -.8, aR: -.3 }], [20, {}]],
};
const AIM = { aL: 1.55, eL: .05, sy: -.9, aR: .9, eR: 1.9, lL: .75, kL: -.8, lR: -.65, kR: -.4 }, BRACE = { sz: -.3, sy: -.2, aR: .5, eR: 2, aL: .5, eL: 2, lL: .85, kL: -1.1, lR: -.6, kR: -.9 }, FLEX = { sz: .3, hd: .3, sy: 0, aR: .1, bR: .9, eR: 1.4, aL: .1, bL: .9, eL: 1.4 }, CROUCH = { sz: -.7, sy: -.2, lL: 1.15, kL: -1.8, lR: -.1, kR: -1.6, aR: .9, eR: .5, aL: .6, eL: 1.2 };
/** Hold one pose between two frames. */
const still = (at, end, total, pose, wind = {}) => [[0, {}], [Math.max(1, at - 5), wind], [at, pose], [end, pose], [total, {}]];
Object.assign(KEYS, {
  drillrush: still(10, 44, 62, { ...BLOWS.cross[1], px: .1, sz: -.5 }, BLOWS.cross[0]), sawspin: still(9, 50, 66, { aR: 1.45, bR: .9, eR: .05, aL: .3, bL: .8, eL: .6, sz: -.15, sy: 0 }, { sy: -1, aR: .6 }),
  hammerfall: [[0, {}], [16, { ...BLOWS.cleave[0], aL: 2.6, eL: 1 }], [25, { ...BLOWS.cleave[1], sz: -.85, lL: 1.1, kL: -1.4 }], [40, { ...BLOWS.cleave[1], sz: -.85, lL: 1.1, kL: -1.4 }], [60, {}]], knee: [[0, {}], [5, CROUCH], [10, { lR: 1.9, kR: -2.2, lL: -.15, kL: -.1, sz: .2, py: .12, aR: -.4, eR: 1, aL: 1.4, eL: 1.3 }], [24, { lR: 1.9, kR: -2.2, lL: -.15, kL: -.1, sz: .2, aR: -.4, eR: 1, aL: 1.4, eL: 1.3 }], [44, {}]],
  bash: [[0, {}], [10, { sz: -.3, sy: .9, aR: .2, eR: 2.2 }], [14, { sz: -.8, sy: 1.1, aR: .5, eR: 2.3, aL: .1, run: 1 }], [40, { sz: -.8, sy: 1.1, aR: .5, eR: 2.3, aL: .1, run: 1 }], [58, {}]], rake: [[0, {}], [4, BLOWS.across[0]], [8, BLOWS.across[1]], [12, BLOWS.rise[0]], [15, BLOWS.rise[1]], [19, BLOWS.down[0]], [23, BLOWS.down[1]], [32, BLOWS.down[1]], [46, {}]],
  flame: still(12, 48, 60, { ...AIM, sz: -.3 }), coolant: still(11, 24, 36, AIM), acid: still(11, 18, 32, AIM), net: still(13, 22, 36, AIM), scatter: [[0, {}], [12, AIM], [16, AIM], [20, { ...AIM, aL: 2, eL: .4, sz: .25 }], [48, {}]], grapple: [[0, {}], [11, AIM], [16, AIM], [24, { aL: .4, eL: 2.1, sy: .4, sz: .2 }], [38, {}]],
  throw: [[0, {}], [10, { aR: 1.5, eR: .3, aL: 1.5, eL: .3, sy: 0, sz: -.4 }], [14, { aR: 1.4, eR: .8, aL: 1.4, eL: .8, sy: 0, sz: -.2 }], [24, { aR: 2.7, eR: .4, aL: 2.7, eL: .4, sy: 1.2, sz: .45 }], [34, { aR: 2.7, eR: .4, aL: 2.7, eL: .4, sy: 1.4, sz: .5 }], [52, {}]],
  rail: [[0, {}], [14, { ...AIM, sz: -.25 }], [40, { ...AIM, sz: -.25 }], [44, { ...AIM, aL: 1.9, sz: .2, px: -.08 }], [64, {}]], plasma: [[0, {}], [12, { aL: 1.2, eL: 1, aR: 1.2, eR: 1, sy: 0, sz: .1 }], [20, { aL: 1.55, eL: .1, aR: 1.5, eR: .15, sy: 0, sz: -.3 }], [32, { aL: 1.55, eL: .1, aR: 1.5, eR: .15, sy: 0, sz: -.3 }], [46, {}]],
  missiles: still(12, 38, 44, { ...BRACE, sz: -.45 }), rocket: still(18, 28, 50, { ...BRACE, sz: -.4 }), mortar: still(14, 24, 44, { ...BRACE, sz: .15 }), cluster: still(14, 24, 42, { ...BRACE, sz: .15 }), mine: still(11, 16, 28, CROUCH), turret: still(14, 22, 34, CROUCH), disc: [[0, {}], [8, BLOWS.across[0]], [12, BLOWS.across[1]], [20, BLOWS.across[1]], [34, {}]], rocketfist: [[0, {}], [13, BLOWS.hay[0]], [18, { ...BLOWS.cross[1] }], [38, { ...BLOWS.cross[1] }], [48, {}]],
  laser: still(20, 72, 86, { ...AIM, sz: -.2 }), eyebeam: still(9, 26, 36, { sz: -.45, hd: .15, sy: 0, aR: -.3, bR: .5, eR: .8, aL: -.3, bL: .5, eL: .8 }, { sz: .2, hd: .3 }), gatling: still(13, 66, 78, { ...AIM, sz: -.25 }), tesla: still(13, 28, 40, { aR: 1.5, eR: .1, aL: 1.5, eL: .1, sy: 0, sz: -.2 }, { aR: .4, eR: 2.2, aL: .4, eL: 2.2 }), sonic: still(13, 26, 40, { ...AIM, sz: -.35 }, { ...AIM, sz: .2 }),
  orbital: still(14, 28, 40, { aR: 3, eR: .1, bR: .1, sy: .2, sz: .1, hd: .35 }), drone: still(13, 22, 32, { aL: 2.6, eL: .3, sy: -.3, sz: .1, hd: .3 }), riposte: KEYS.parry, throwback: KEYS.parry, deflect: still(6, 12, 20, { ...AIM, sy: -.6 }), barrier: still(9, 16, 24, FLEX), stance: still(8, 16, 22, CROUCH), repair: still(12, 22, 30, FLEX), overclock: still(9, 16, 24, FLEX), surge: still(9, 14, 22, { ...FLEX, aR: 1.6, eR: 2 }), siphon: still(9, 16, 24, { ...AIM, eL: .4 }), magnetize: still(9, 18, 26, { ...AIM, aR: 1.5, eR: .1, sy: -.2 }),
  vent: still(2, 14, 26, { ...FLEX, sz: .4 }), jetdash: still(4, 16, 20, { sz: -1, lL: 1, kL: -1.2, lR: -.9, kR: -.6, aR: -.8, eR: .4, aL: -.8, eL: .4 }), blink: still(7, 12, 26, CROUCH), emp: [[0, {}], [12, CROUCH], [18, { ...FLEX, sz: .4 }], [30, { ...FLEX, sz: .4 }], [40, {}]], stomp: [[0, {}], [7, CROUCH], [18, { lL: 1.3, kL: -2, lR: 1, kR: -1.9, sz: -.2, aR: 2.2, eR: .6, aL: 2.2, eL: .6 }], [31, { ...CROUCH, aR: .3, aL: .3 }], [44, CROUCH], [58, {}]],
});
const drive = k => 1 - (1 - k) ** 2.6;
const mix = (a, b, k) => { const o = {}; for (const n in STANCE) { const p = a[n] ?? 0; o[n] = p + ((b[n] ?? 0) - p) * k; } return o; };
const ease = k => k * k * (3 - 2 * k), snap = k => k * k * k;
const LIMP = { sz: .15, sy: 0, hy: 0, aR: .5, bR: .9, eR: .5, aL: .2, bL: .8, eL: .6, lR: .1, kR: -.5, lL: .45, kL: -.9, hd: .2 };

function poseFor(f, r, w) {
  const s = base(r), T = r.time;
  switch (f.state) {
    case 'attack': {
      const m = f.move, name = m.kind === 'fly' ? 'fly' : m.step < 0 ? (m.kind === 'kick' ? 'side' : 'jab') : (r.sword && !r.fists ? SWORD_COMBO : FIST_COMBO)[m.step], kick = KICKS.has(name), M = kick && f.face > 0 ? flip : p => p;
      const [a, b, c] = BLOWS[name], A = { ...s, ...M(a) }, B = { ...s, ...M(b) }, C = { ...s, ...M(c) }, t = f.t + 1;
      // step in or lean back so that the fist or foot meets the target instead of stopping short
      const foe = w?.f?.find(o => o.team !== f.team && o.state !== 'ko'), gapTo = foe && Math.abs(foe.x - f.x), near = foe && foe.size === f.size && f.y === 0 ? Math.max(-.3, Math.min(.5, gapTo - (kick ? .98 : name === 'jab' || name === 'cross' || name === 'hay' ? 1.12 : 1))) : 0; B.px += near; C.px += near + (kick ? .08 : .05); A.px += near * .3;
      if (t <= m.startup) { const p = t / m.startup, h = kick ? .5 : .5; return { pose: p < h ? mix(s, A, ease(p / h)) : mix(A, B, drive((p - h) / (1 - h))), rate: 70 }; }
      if (m.kind === 'fly') return { pose: mix(B, C, Math.min(1, (t - m.startup) / 8)), rate: 45 };
      const q = t - m.startup, through = kick ? 6 : 5, hold = kick ? 3 : 2;
      if (q <= through) return { pose: mix(B, C, ease(q / through)), rate: 55 };
      if (q <= through + hold) return { pose: C, rate: 45 };
      const p = Math.min(1, (q - through - hold) / Math.max(6, m.recovery - through - hold + 3));
      if (kick) { const K = { ...A, px: C.px * .5, spin: name === 'round' ? C.spin * .5 : A.spin }; if (name === 'spinkick') K.spin = M({ spin: -5.4 }).spin; return { pose: p < .45 ? mix(C, K, ease(p / .45)) : mix(K, name === 'spinkick' ? { ...s, spin: M({ spin: -2 * PI }).spin } : s, ease((p - .45) / .55)), rate: 38 }; }
      return { pose: mix(C, s, ease(p)), rate: 38 };
    }
    case 'ability': {
      const K = KEYS[f.ab] || KEYS.blaster; let i = K.findIndex(k => k[0] > f.t); if (i < 1) i = K.length - 1;
      const [t0, a] = K[i - 1], [t1, b] = K[i], p = Math.min(1, (f.t - t0) / (t1 - t0));
      const pose = mix({ ...s, ...a }, { ...s, ...b }, t1 - t0 < 8 ? snap(p) : ease(p));
      if (a.run) { const c = f.t * .32; Object.assign(pose, { lR: Math.sin(c) * .85, kR: -.5 - Math.max(0, Math.cos(c)) * .9, lL: -Math.sin(c) * .85, kL: -.5 - Math.max(0, -Math.cos(c)) * .9 }); }
      return { pose, rate: f.size > 2.5 ? 22 : 45 };
    }
    case 'hit': {
      const H = f.hitStep >= 0 ? TAKES[f.hitStep] : f.took === 'kick' ? HURT.side : f.took === 'ability' ? HURT.body : HURT.jab, n = Math.max(16, f.stun || 24), k = f.t < 5 ? drive(Math.min(1, (f.t + 2) / 6)) : 1 - ease(Math.min(1, Math.max(0, (f.t - 9) / n)));
      return { pose: mix(s, { ...s, ...H }, .12 + .88 * k), rate: f.t < 6 ? 60 : 24 };
    }
    case 'dazed': case 'change': { const up = f.state === 'change' && f.t > 80; return { pose: up ? { ...s, sz: .35, sy: 0, hd: .5, aR: -.2, bR: 1.1, eR: .9, aL: -.2, bL: 1.1, eL: .9 } : { ...s, lR: -.12, kR: -1.48, lL: 1.42, kL: -1.45, sz: -.62 + Math.sin(T * 7) * .05, sy: 0, hy: 0, hd: -.45, aR: .5, eR: .3, aL: .6, eL: .3 }, rate: 9 }; }
    case 'held': return { pose: { ...s, ...LIMP, sz: .25, hd: .5, aR: 1.4, eR: 1.9, aL: 1.4, eL: 1.9, lL: .3 + Math.sin(T * 14) * .3, lR: -Math.sin(T * 14) * .3 }, rate: 18 };
    case 'kneel': return { pose: { ...s, lR: -.12, kR: -1.48, lL: 1.42, kL: -1.45, sz: -.42 + Math.sin(T * 9) * .04, sy: 0, hy: 0, hd: -.35, aR: .35, bR: .2, eR: .35, aL: .5, bL: .15, eL: .5 }, rate: 20 };
    case 'launch': case 'ko': {
      const air = f.y > 0;
      return { pose: { ...s, ...LIMP, rl: air ? Math.min(1.35, .5 + f.t * .045) : 1.52, spin: air && f.took === 'kick' ? Math.sin(Math.min(1, f.t / 18) * PI) * 1.1 : 0, sz: air ? .45 : .1, aR: air ? 1.3 : .25, aL: air ? 1 : .1, lL: air ? .8 : .3, kL: air ? -.7 : -.5 }, rate: air ? 16 : 26 };
    }
    case 'down': return { pose: { ...s, ...LIMP, rl: 1.52, aR: .25, aL: .1, lL: .3, kL: -.5 }, rate: 24 };
    case 'getup': { const p = f.t / 26, C = { ...s, lL: 1.3, kL: -1.7, lR: -.1, kR: -1.6, sz: -.7, aR: .6, eR: .4 }; return { pose: p < .6 ? C : mix(C, s, ease((p - .6) / .4)), rate: 15 }; }
    case 'guard': {
      const G = r.shield ? { ...KEYS.block[1][1] } : { aR: 1.2, eR: 1.85, bR: -.05, aL: 1.45, eL: 1.6, bL: -.05, sy: -.15, hy: -.1, sz: -.3, hd: -.2, lL: .75, kL: -.95, lR: -.55, kR: -.7, wR: .1 };
      return { pose: { ...s, ...G }, rate: 34 };
    }
    case 'dodge': { const fwd = f.dodgeDir === f.face; return { pose: fwd ? { ...s, sz: -.95, lL: 1.15, kL: -1.5, lR: -.8, kR: -1.05, hd: .4 } : { ...s, sz: .3, lL: .95, kL: -.5, lR: -.35, kR: -1.15, aL: 1.2, eL: 1.2 }, rate: 26 }; }
    case 'win': return { pose: { ...s, sz: .08, sy: .25, hy: 0, hd: .12, aR: 2.75 + Math.sin(T * 5) * .08, bR: .15, eR: .25, wR: -1.2, aL: .15, bL: .3, eL: .5, lR: -.2, kR: -.05, lL: .2, kL: -.08 }, rate: 9 };
  }
  if (f.y > 0) return { pose: f.vy > 0 ? { ...s, lL: .95, kL: -1.5, lR: .1, kR: -1.1, sz: -.2 } : { ...s, lL: .7, kL: -.8, lR: -.2, kR: -.5 }, rate: 18 };
  const p = { ...s }, br = Math.sin(T * 2.6);
  p.sz += br * .025; p.aR += br * .04; p.aL -= br * .04; p.kR -= .05 + br * .04; p.kL -= .05 + br * .04;
  if (Math.abs(f.vx) > .004) {                    // guarded walk; fast robots lean in
    const c = f.walk * 3.1 * (f.vx * f.face > 0 ? 1 : -1), q = Math.sin(c), z = Math.cos(c), run = Math.min(1, Math.abs(f.vx) / .08);
    p.lR = -.08 + q * .55; p.kR = -.45 - Math.max(0, z) * .8; p.lL = .1 - q * .55; p.kL = -.45 - Math.max(0, -z) * .8;
    p.sz -= .16 * run * Math.sign(f.vx * f.face); p.sy += q * .18; p.aR -= q * .12; p.aL += q * .12;
  }
  return { pose: p, rate: 20 };
}

/** A loose prop from the tools model (rocket, turret, mine...), for the arena. */
export async function loadProps() { await loadModel('tools'); }
const propU = {};
export function prop(name, color = '#c8372b', eye = '#ffb45a') {
  if (!cache.tools?.ready?.[name]) return null; const g = join('tools', [[name, 0]]), key = color + eye; let q = propU[key];
  if (!q) { const T = tables('tools', { a: color, eye, trim: '#e0b02a', steel: '#7d838a', b: '#191b20' }); new THREE.Matrix4().toArray(T.u.uB.value, 0); q = propU[key] = { mat: robotMat(wears.tools, T.u, 0), depth: sameDepth(T.u) }; }
  const m = new THREE.Mesh(g, q.mat), G = new THREE.Group(); m.castShadow = true; m.customDepthMaterial = q.depth; G.add(m); return G;
}
