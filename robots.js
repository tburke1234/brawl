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
const texLoader = new THREE.TextureLoader();
/** Loads one model: geometry per joint, plus its baked wear map. */
export function loadModel(id) {
  return cache[id] ??= (async () => {
    const [m, map] = await Promise.all([fetch(`models/${id}.json`).then(r => { if (!r.ok) throw Error('model ' + id); return r.json(); }), texLoader.loadAsync(`models/${id}.jpg`)]);
    map.flipY = true; map.anisotropy = 4; map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
    const buf = await inflate(m.z);
    const bones = {};
    for (const name in m.bones) {
      const b = m.bones[name];
      bones[name] = b.parts.map(([mat, at, n, ix, count, wide]) => {
        const g = new THREE.BufferGeometry(), P = new Float32Array(n * 3), u16 = new Uint16Array(buf.buffer, at, n * 8), ib = new THREE.InterleavedBuffer(u16, 8), i8 = new THREE.InterleavedBuffer(new Int8Array(buf.buffer, at, n * 16), 16);
        for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) P[i * 3 + k] = b.lo[k] + u16[i * 8 + k] / 65535 * b.s;
        g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(i8, 3, 8, true)); g.setAttribute('uv', new THREE.InterleavedBufferAttribute(ib, 2, 6, true));
        g.setIndex(new THREE.BufferAttribute(wide ? new Uint32Array(buf.buffer, ix, count) : new Uint16Array(buf.buffer, ix, count), 1)); g.computeBoundingSphere(); g.userData.shared = true;
        return { mat, g };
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
vec3 q=vObj; float mk=0., gl=0.;
if(uPat==1){mk=smoothstep(.5,.53,fb(q*7.));diffuseColor.rgb=mix(diffuseColor.rgb,uB,mk);diffuseColor.rgb=mix(diffuseColor.rgb,uC,smoothstep(.56,.59,fb(q*6.+9.)));}
else if(uPat==2){float s=abs(fract((q.y+q.x*.6+q.z*.6)*5.)-.5);mk=smoothstep(.31,.33,s);diffuseColor.rgb=mix(diffuseColor.rgb,uB,mk);}
else if(uPat==3){vec2 g=vec2(atan(q.z,q.x)*4.,q.y*26.);g.x+=.5*mod(floor(g.y),2.);vec2 f=fract(g)-vec2(.5,.1);mk=smoothstep(.25,.62,length(f*vec2(1.,.75)));diffuseColor.rgb=mix(diffuseColor.rgb,uB,mk*.85);gl=smoothstep(.55,.68,length(f*vec2(1.,.75)))*uGlow*.35;}
else if(uPat==4){float c=abs(fb(q*8.)-.5);mk=smoothstep(.05,.0,c);gl=mk*uGlow*(.6+.4*sin(uTime*2.+q.y*9.));diffuseColor.rgb=mix(diffuseColor.rgb,uB,smoothstep(.16,.03,c)*.6);}
else if(uPat==5){float n=fb(q*3.+uTime*.05);diffuseColor.rgb=mix(diffuseColor.rgb,uB,smoothstep(.35,.7,n));vec3 c=floor(q*46.);float s=step(.985,h3(c));gl=s*uGlow*(.5+.5*sin(uTime*3.+h3(c+5.)*40.))+smoothstep(.62,.8,n)*uGlow*.12;}
else if(uPat==6){float n=fb(q*9.);mk=smoothstep(.42,.6,n+vNrm.y*.28);diffuseColor.rgb=mix(diffuseColor.rgb,uB,mk);gl=mk*uGlow*.08;}
else if(uPat==7){float n=fb(q*vec3(4.,3.,4.)-vec3(0.,uTime*.0,0.));mk=smoothstep(.45,.5,n+(-q.y)*.5);diffuseColor.rgb=mix(diffuseColor.rgb,uB,mk);diffuseColor.rgb=mix(diffuseColor.rgb,uC,smoothstep(.55,.6,n+(-q.y)*.5));}
else if(uPat==9){vec2 h=vec2(atan(q.z,q.x)*2.6,q.y*20.);vec2 a=mod(h,vec2(1.,1.732))-vec2(.5,.866),b=mod(h-vec2(.5,.866),vec2(1.,1.732))-vec2(.5,.866);vec2 g=dot(a,a)<dot(b,b)?a:b;g=abs(g);float e=max(dot(g,normalize(vec2(1.,1.732))),g.x);mk=smoothstep(.42,.46,e);diffuseColor.rgb=mix(diffuseColor.rgb,uB,mk);}
else if(uPat==10){vec3 c=floor(q*26.);float n=h3(c)*.5+h3(floor(q*13.))*.5;mk=step(.52,n);diffuseColor.rgb=mix(diffuseColor.rgb,uB,mk);diffuseColor.rgb=mix(diffuseColor.rgb,uC,step(.68,n));}
else if(uPat==11){vec2 c=floor(vec2(q.x+q.z,q.y)*90.);mk=mod(c.x+c.y,2.);diffuseColor.rgb=mix(diffuseColor.rgb,uB,.35+mk*.4);}
else if(uPat==12){float s=fract((q.y*1.4+q.x+q.z)*6.);float zone=smoothstep(.0,.01,sin(q.y*21.+1.)-.15);mk=step(.5,s)*zone;diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.9,.62,.04),vec3(.015),mk),zone);}
else if(uPat==8){vec3 g=abs(fract(q*11.)-.5);float l=smoothstep(.45,.485,max(g.x,g.y))*step(.45,h3(floor(q*11.)));gl=l*uGlow*(.4+.6*smoothstep(.0,.4,sin(uTime*3.-q.y*14.+q.x*6.)));}
`;
export const clock = { value: 0 };
function paint(color, map, { rough = .42, metal = .6, wear = 1, bare = '#9a9da2', skin } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, map });
  const S = skin || {}, u = { uTime: clock, uPat: { value: S.pat || 0 }, uB: { value: new THREE.Color(S.b || '#fff') }, uC: { value: new THREE.Color(S.c || S.b || '#fff') }, uGlow: { value: S.glow || 0 }, uGC: { value: new THREE.Color(S.gc || '#fff') }, uWear: { value: S.wear ?? wear }, uBare: { value: new THREE.Color(bare) }, uFlash: { value: new THREE.Color(0, 0, 0) } };
  m.userData.u = u;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;varying vec3 vNrm;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj=position;vNrm=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;varying vec3 vNrm;uniform float uTime,uGlow,uWear;uniform int uPat;uniform vec3 uB,uC,uGC,uBare,uFlash;' + NOISE)
      .replace('#include <map_fragment>', `vec3 wr=texture2D(map,vMapUv).rgb;${PATTERN}float bareM=clamp(wr.g*uWear,0.,1.);diffuseColor.rgb=mix(diffuseColor.rgb,uBare,bareM)*mix(.16,1.12,wr.r);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness*(.62+wr.b*.75),.3,bareM);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mix(metalness,.95,bareM);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=uGC*gl+uFlash;')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectSpecular*=mix(.1,1.,wr.r);reflectedLight.indirectDiffuse*=mix(.3,1.,wr.r);');
  };
  return m;
}
const glowMat = (color, k) => new THREE.MeshStandardMaterial({ color: '#0a0a0a', emissive: color, emissiveIntensity: k, roughness: .4 });
function matSet(id, skinId, alt) {
  const S = SKINS[skinId]?.look || (typeof skinId === 'object' ? skinId : null), w = wears[id], eye = S?.eye || EYES[id] || '#ffb45a';
  return { paint: paint(S?.a || alt || PAINTS[id] || '#8a8f96', w, { rough: S?.rough ?? (id === 'aegis' ? .3 : .4), metal: S?.metal ?? (id === 'aegis' ? .3 : .55), skin: S }), steel: paint(S?.steel || STEELS[id] || '#7d838a', w, { rough: .4, metal: .72, wear: .6, bare: '#c8ccd2' }), dark: paint('#30343a', w, { rough: .5, metal: .75, wear: .6, bare: '#6a6e74' }), trim: paint(S?.trim || TRIMS[id] || '#e0b02a', w, { rough: .36, metal: id === 'volt' ? .95 : .5 }), blade: paint('#e9eef5', w, { rough: .26, metal: .78, wear: .3, bare: '#fff' }), glow: glowMat(eye, 2.6), core: glowMat(eye, 1.6) };
}

export const BLADES = { plasma: '#58d8ff', ember: '#ff6a1e', venom: '#8cff4a' };
const GEAR_BONES = ['head', 'spine', 'armR', 'armL'];
const BONES = ['pelvis', 'spine', 'head', 'armR', 'foreR', 'handR', 'armL', 'foreL', 'handL', 'legR', 'shinR', 'footR', 'legL', 'shinL', 'footL'];
const SLOT = { head: 'head', spine: 'torso', pelvis: 'torso' }; for (const s of 'RL') { for (const b of ['arm', 'fore', 'hand']) SLOT[b + s] = 'arms'; for (const b of ['leg', 'shin', 'foot']) SLOT[b + s] = 'legs'; }
/** Which model files a look needs. */
export const modelsFor = look => [...new Set([...Object.values(look.parts || { a: look.id }), ...(look.gear ? ['gear'] : []), ...(look.build ? ['tools', ...(look.build.weapon !== 'fist' || look.build.off !== 'none' ? ['weapons'] : []), ...(look.build.back !== 'none' ? ['backs'] : [])] : [])])];
const TOOL = { blade: 't_blade', spear: 't_spear', drillrush: 't_drill', sawspin: 't_saw', hammerfall: 't_hammer', rake: 't_claw', riposte: 't_blade', flame: 't_flamer', coolant: 't_flamer', grapple: 't_hook', net: 't_cannon', acid: 't_cannon', blaster: 't_cannon', rail: 't_cannon', laser: 't_cannon', plasma: 't_cannon', sonic: 't_cannon', gatling: 't_gatling', missiles: 't_pod', rocket: 't_pod', mortar: 't_pod', cluster: 't_pod', parry: 't_plate', deflect: 't_plate', throwback: 't_plate', barrier: 't_plate' };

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
    this.sets = {}; const set = m => this.sets[m] ??= matSet(m, look.skin || look.colors, look.alt);
    const put = (group, model, bone, override) => (cache[model].ready[bone] || []).forEach(({ mat, g }) => { const m = new THREE.Mesh(g, override?.[mat] || set(model)[mat]); m.castShadow = m.receiveShadow = true; group.add(m); });
    for (const n of BONES) put(b[n], parts[SLOT[n]], n);
    const A = cache[parts.arms].ready, hang = (from, model, name, parent, at) => { const g = new THREE.Group(); g.position.set(...at); put(g, model, name); parent.add(g); return g; };
    if (look.build) {
      const c = look.build;
      if (c.weapon !== 'fist') { const make = () => { const g = hang(0, 'weapons', c.weapon, b.handR, [0, -.08, 0]); g.userData.tip = WEAPONS[c.weapon].tip; return g; }; this.sword = make(); this.fists = !WEAPONS[c.weapon].blade; if (this.fists) { this.sword.rotation.z = -PI / 2; this.sword.position.set(0, c.weapon === 'gauntlet' ? -.06 : -.05, 0); } }
      if (c.off === 'dagger' || c.off === 'hook' || c.off === 'cannon') { const g = hang(0, 'weapons', c.off, c.off === 'cannon' ? b.foreL : b.handL, c.off === 'cannon' ? [-.0, -.12, -.12] : [0, -.08, 0]); if (c.off === 'cannon') g.rotation.z = -PI / 2; } else if (c.off !== 'none') this.shield = hang(0, 'weapons', c.off, b.foreL, [0, -.16, -.13]);
      if (c.back !== 'none') put(b.spine, 'backs', c.back);
      this.tools = {}; const T = cache.tools.ready, bone = { t_plate: ['foreL', -.12, -.09], t_pod: ['spine', 0, 0], t_cannon: ['foreL', -.12, 0], t_gatling: ['foreL', -.12, 0], t_flamer: ['foreL', -.1, 0], t_hook: ['foreL', -.1, 0] };
      for (const t in T) if (t.startsWith('t_')) { const [n, y, z] = bone[t] || ['handR', -.02, 0], g = hang(0, 'tools', t, b[n], [t === 't_plate' ? .06 : 0, y, z]); g.visible = false; this.tools[t] = g; }
    } else {
    if (A.shield) { this.shield = new THREE.Group(); this.shield.position.set(0, -.17, -.1); b.foreL.add(this.shield); put(this.shield, parts.arms, 'shield'); }
    if (A.sword) {
      const make = () => { const g = new THREE.Group(); g.position.y = -.08; put(g, parts.arms, 'sword'); g.userData.tip = { ronin: 1, oni: 1.1 }[parts.arms] || (parts.arms === 'champion' ? .95 : .74); return g; };
      this.sword = make(); b.handR.add(this.sword);
      if (parts.arms === 'glad' || parts.arms === 'champion') { this.extra = [make(), make()]; b.handL.add(this.extra[0]); b.spine.add(this.extra[1]); this.extra[1].position.set(.25, .75, 0); this.extra.forEach(s => s.visible = false); }
    }
    }
    if (look.gear && cache.gear?.ready) for (const n of GEAR_BONES) if (cache.gear.ready[look.gear + '_' + n]) put(b[n], 'gear', look.gear + '_' + n);
    this.mats = Object.values(this.sets).flatMap(s => Object.values(s)); this.glows = Object.values(this.sets).map(s => s.glow); this.cores = Object.values(this.sets).map(s => s.core); this.paints = Object.values(this.sets).map(s => s.paint);
    this.light = new THREE.PointLight(eyeOf(look) || EYES[parts.head], 0, 4); b.spine.add(this.light); this.light.position.set(.35, .4, .2);
    this.cur = { ...STANCE }; this.time = Math.random() * 9; this.flash = 0; this.size = (look.size || 1) * ({ jugg: 1.07, volt: .97, aegis: 1.02 }[parts.torso] || 1); this.root.scale.setScalar(this.size);
  }
  dispose() { this.mats.forEach(m => m.dispose()); }

  /** World position of the weapon tip or fist, for trails and sparks. */
  tip(out, side = 'R') {
    if (side === 'R' && this.sword && this.sword.visible) return this.sword.localToWorld(out.set(this.sword.userData.tip, 0, 0));
    return this.b['hand' + side].localToWorld(out.set(.05, -.1, 0));
  }

  /** Moves toward the pose for the fighter's current state. */
  update(f, w, dt, x = f.x, y = f.y) {
    this.time += dt;
    const { pose, rate } = poseFor(f, this, w), c = this.cur, k = 1 - Math.exp(-rate * dt);
    for (const n in c) c[n] += (pose[n] - c[n]) * k;
    const b = this.b, leg = s => THIGH * Math.cos(c['l' + s]) + SHIN * Math.cos(c['l' + s] + c['k' + s]);
    const stand = Math.max(leg('R'), leg('L')) + FOOT, down = Math.min(1, Math.max(0, c.rl / 1.4));
    this.root.position.set(x, y, f.z || 0);
    const jitter = f.state === 'hit' && w?.stop > 0 ? (Math.random() - .5) * .05 : 0;
    this.body.position.set(c.px + jitter, (stand * (1 - down) + .2 * this.w * down) + c.py, 0);
    this.body.rotation.z = c.rl;
    this.yaw = this.yaw ?? (f.face > 0 ? -.32 : PI + .32);
    const want = f.face > 0 ? -.32 : PI + .32; this.yaw += (want - this.yaw) * (1 - Math.exp(-18 * dt));
    this.root.rotation.y = this.yaw + c.spin;
    b.pelvis.rotation.y = c.hy; b.spine.rotation.set(0, c.sy - c.hy, c.sz, 'ZYX');
    b.head.rotation.set(0, -c.sy * .75, c.hd - c.sz * .55, 'ZYX');
    for (const [s, z] of [['R', 1], ['L', -1]]) {
      b['arm' + s].rotation.set(-c['b' + s] * z, 0, c['a' + s]); b['fore' + s].rotation.z = c['e' + s];
      b['leg' + s].rotation.set(-.07 * z, 0, c['l' + s]); b['shin' + s].rotation.z = c['k' + s];
      const air = Math.min(1, Math.max(0, stand - leg(s) - FOOT) * 5 + down);
      b['foot' + s].rotation.z = -(c['l' + s] + c['k' + s]) * (1 - air) + .15 * air;
    }
    b.handR.rotation.z = this.sword && !this.fists ? c.wR : 0;
    // effects that belong to the body
    const raging = f.rage > 0, charge = f.state === 'ability' && (f.ab === 'epunch' || f.ab === 'shock');
    this.flash = Math.max(0, this.flash - dt * 7);
    const pulse = 1 + Math.sin(this.time * (raging ? 18 : 3)) * .2;
    const eyeK = (f.state === 'ko' ? Math.random() * .8 * Math.max(0, 1 - f.t / 90) : f.silenced > 0 ? .35 + Math.random() * .5 : 2.6) * pulse, coreK = (f.state === 'ko' ? 0 : raging ? 6 : f.silenced > 0 ? .2 : 1.6) * pulse;
    this.glows.forEach(m => m.emissiveIntensity = eyeK); this.cores.forEach(m => m.emissiveIntensity = coreK);
    const F = this.flash * .16; this.paints.forEach(m => m.userData.u.uFlash.value.setRGB(F + (raging ? .11 * pulse : 0), F + (raging ? .02 : 0), F));
    this.light.intensity = raging ? 9 * pulse : charge ? 14 * Math.random() : 0;
    if (this.tools) { const want = f.state === 'ability' ? TOOL[f.ab] : null; for (const k in this.tools) this.tools[k].visible = k === want && f.t > 2; if (this.sword) this.sword.visible = !(want && !['t_pod', 't_plate', 't_cannon', 't_gatling', 't_flamer', 't_hook'].includes(want)); if (want === 't_gatling') this.tools.t_gatling.rotation.y = this.time * 30; if (want === 't_drill') this.tools.t_drill.rotation.y = this.time * 34; if (want === 't_saw') this.tools.t_saw.rotation.z = this.time * 40; }
    if (f.state === 'ability' && f.ab === 'sawspin' && f.t > 8 && f.t < 52) this.root.rotation.y += (f.t - 8) / 44 * PI * 4; if (f.state === 'ability' && f.ab === 'rocketfist') this.b.handR.visible = f.t < 18 || f.t > 42; else this.b.handR.visible = true;
    this.root.visible = !f.gone;
    if (this.extra) { const on = f.state === 'ability' && f.ab === 'onslaught' && f.t > 8 && f.t < 58; this.extra.forEach(s => s.visible = on); this.shield.visible = !on; }
  }
}

// ---------- animation ----------
// Angles in radians. a: arm swing forward, b: arm out to the side, e: elbow, l: leg swing, k: knee,
// sz: spine back(+)/forward(-), sy: spine twist, hy: hip twist, rl: whole body falling back, wR: sword wrist.
const STANCE = { px: 0, py: 0, rl: 0, spin: 0, sz: -.16, sy: -.45, hy: -.15, hd: .02, aR: .5, bR: .16, eR: 2.05, aL: .95, bL: .1, eL: 1.7, lR: -.42, kR: -.42, lL: .55, kL: -.6, wR: -.5 };
const SWORD = { ...STANCE, sy: -.3, aR: .35, eR: 1.25, bR: .22, aL: .7, eL: 1.7, wR: -.45 };
const SHIELD = { ...STANCE, aL: 1.05, eL: 1.25, bL: .15 };
const base = r => r.sword && !r.fists ? SWORD : r.id === 'aegis' ? SHIELD : STANCE;

const BLOWS = {                                   // [wind-up, contact]
  jab: [{ aL: .35, eL: 2.2, sy: -.1 }, { aL: 1.52, eL: .08, sy: -.95, sz: -.26, lL: .7, kL: -.6, aR: .4, eR: 2.2 }],
  cross: [{ sy: -.8, aR: .05, eR: 2.35, sz: -.05 }, { sy: .85, hy: .4, aR: 1.52, eR: .05, sz: -.36, lR: -.75, kR: -.2, lL: .65, kL: -.75, aL: .6, eL: 2.1 }],
  hook: [{ sy: .5, aL: .5, bL: 1, eL: 1.5, sz: -.2 }, { sy: -1.25, hy: -.5, aL: 1.45, bL: .55, eL: .95, sz: -.2 }],
  upper: [{ sz: -.6, sy: -.7, aR: -.5, eR: 1.3, lL: .95, kL: -1.3, lR: -.2, kR: -1 }, { sz: .16, sy: .85, hy: .4, aR: 2.35, eR: .85, lL: .3, kL: -.2, lR: -.4, kR: -.15 }],
  hay: [{ sy: -1.25, sz: .2, aR: -1.1, bR: .7, eR: 1.1, lL: .7, kL: -.35 }, { sy: 1.15, hy: .6, sz: -.62, aR: 1.65, eR: .08, lR: -.95, kR: -.1, lL: .85, kL: -.95, px: .12, aL: .1, eL: 1.6 }],
  front: [{ lR: 1.05, kR: -1.9, sz: .08, lL: .1, kL: -.3 }, { lR: 1.52, kR: -.05, sz: .42, hy: .4, lL: -.05, kL: -.18, aR: .1, aL: .6, eL: 1.9 }],
  round: [{ hy: -.6, lR: .4, kR: -1.8, sy: -.8, lL: .1, kL: -.3 }, { hy: 1.05, sy: .5, lR: 1.72, kR: -.08, sz: .6, lL: -.1, kL: -.12, aR: -.5, eR: .9, bR: .5 }],
  side: [{ lR: 1.35, kR: -2.1, hy: .5, sz: .1, lL: .12, kL: -.35 }, { lR: 1.2, kR: -.06, hy: .9, sz: .5, lL: -.08, kL: -.35, aL: .5, aR: 0, eR: 1.4 }],
  fly: [{ lR: .9, kR: -1.8, lL: .7, kL: -1.6 }, { lR: 1.42, kR: -.05, lL: .75, kL: -2.05, sz: .3, hy: .5, aR: -.4, eR: 1.1, aL: 1, eL: 1.4 }],
  down: [{ aR: 2.75, eR: .9, wR: .2, sy: -.55, sz: .1 }, { aR: 1.1, eR: .12, wR: -1.15, sy: .65, hy: .3, sz: -.4 }],
  across: [{ sy: .95, aR: 1.25, eR: 1.45, bR: -.3, wR: -.3 }, { sy: -.55, aR: 1.5, bR: .75, eR: .08, wR: -1.3, sz: -.2 }],
  rise: [{ aR: -.45, eR: .3, wR: -1.2, sy: -.7, sz: -.45, lL: .85, kL: -1.1 }, { aR: 2.35, eR: .25, wR: -1.05, sy: .6, sz: .12 }],
  thrust: [{ aR: -.5, eR: 1.95, wR: -1.45, sy: -.95 }, { aR: 1.5, eR: .04, wR: -1.5, sy: 1, hy: .4, sz: -.42, lR: -.8, kR: -.15, px: .08 }],
  cleave: [{ aR: 3, eR: 1.1, wR: .5, sy: -.9, sz: .28 }, { aR: .85, eR: .1, wR: -1.2, sy: 1, hy: .5, sz: -.68, lL: .95, kL: -1.05, lR: -.9, kR: -.2, px: .1 }],
};
const FIST_COMBO = ['jab', 'front', 'cross', 'hook', 'round', 'upper', 'side', 'hay'];
const SWORD_COMBO = ['down', 'front', 'across', 'rise', 'round', 'thrust', 'side', 'cleave'];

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
  vanish: [[0, {}], [22, { sz: -.7, sy: 0, aR: 1.2, eR: 2.2, aL: 1.2, eL: 2.2, hd: -.5 }], [184, { aR: 1.5, eR: .7, aL: 1.5, eL: .7, sz: -.3, sy: 0 }], [196, { aR: 1.55, eR: .3, aL: 1.55, eL: .3, sz: -.25, sy: 0 }], [212, { aR: 2.6, eR: .5, aL: 2.6, eL: .5, sz: .35, sy: 0 }], [222, { aR: .9, eR: .1, aL: .9, eL: .1, sz: -.7, sy: 0 }], [240, { aR: .9, eR: .1, aL: .9, eL: .1, sz: -.7, sy: 0 }], [262, {}]],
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
const mix = (a, b, k) => { const o = {}; for (const n in STANCE) o[n] = a[n] + (b[n] - a[n]) * k; return o; };
const ease = k => k * k * (3 - 2 * k), snap = k => k * k * k;
const LIMP = { sz: .15, sy: 0, hy: 0, aR: .5, bR: .9, eR: .5, aL: .2, bL: .8, eL: .6, lR: .1, kR: -.5, lL: .45, kL: -.9, hd: .2 };

function poseFor(f, r, w) {
  const s = base(r), T = r.time;
  switch (f.state) {
    case 'attack': {
      const m = f.move, name = m.kind === 'fly' ? 'fly' : m.step < 0 ? 'front' : (r.sword && !r.fists ? SWORD_COMBO : FIST_COMBO)[m.step];
      const A = { ...s, ...BLOWS[name][0] }, B = { ...s, ...BLOWS[name][1] }, t = f.t + 1;
      if (t <= m.startup) { const p = t / m.startup; return { pose: p < .55 ? mix(s, A, ease(p / .55)) : mix(A, B, snap((p - .55) / .45)), rate: 60 }; }
      const p = (t - m.startup - 5) / m.recovery;
      return { pose: m.kind === 'fly' || p <= 0 ? B : mix(B, s, ease(Math.min(1, p))), rate: 45 };
    }
    case 'ability': {
      const K = KEYS[f.ab] || KEYS.blaster; let i = K.findIndex(k => k[0] > f.t); if (i < 1) i = K.length - 1;
      const [t0, a] = K[i - 1], [t1, b] = K[i], p = Math.min(1, (f.t - t0) / (t1 - t0));
      const pose = mix({ ...s, ...a }, { ...s, ...b }, t1 - t0 < 8 ? snap(p) : ease(p));
      if (a.run) { const c = f.t * .32; Object.assign(pose, { lR: Math.sin(c) * .85, kR: -.5 - Math.max(0, Math.cos(c)) * .9, lL: -Math.sin(c) * .85, kL: -.5 - Math.max(0, -Math.cos(c)) * .9 }); }
      return { pose, rate: f.size > 2.5 ? 22 : 45 };
    }
    case 'hit': {
      const k = Math.min(1, f.t / 5) * Math.max(0, 1 - Math.max(0, f.t - 8) / 26);
      const H = f.hitN % 3 === 0 ? { sz: .42, hd: .55, sy: .5, aR: .1, eR: 1.2, aL: .5, eL: 1.1, lR: -.65, kR: -.35 }
        : f.hitN % 3 === 1 ? { sz: -.72, hd: -.35, aR: .7, eR: 1.4, aL: .8, eL: 1.3, lL: .75, kL: -1, lR: -.2, kR: -.8, px: -.08 }
          : { sz: .28, hd: .35, sy: -1.2, aR: .8, bR: .6, eR: 1.1, aL: -.2, eL: 1, lR: -.6, kR: -.4 };
      return { pose: mix(s, { ...s, ...H }, .35 + .65 * k), rate: 38 };
    }
    case 'dazed': case 'change': { const up = f.state === 'change' && f.t > 80; return { pose: up ? { ...s, sz: .35, sy: 0, hd: .5, aR: -.2, bR: 1.1, eR: .9, aL: -.2, bL: 1.1, eL: .9 } : { ...s, lR: -.12, kR: -1.48, lL: 1.42, kL: -1.45, sz: -.62 + Math.sin(T * 7) * .05, sy: 0, hy: 0, hd: -.45, aR: .5, eR: .3, aL: .6, eL: .3 }, rate: 9 }; }
    case 'held': return { pose: { ...s, ...LIMP, sz: .25, hd: .5, aR: 1.4, eR: 1.9, aL: 1.4, eL: 1.9, lL: .3 + Math.sin(T * 14) * .3, lR: -Math.sin(T * 14) * .3 }, rate: 18 };
    case 'kneel': return { pose: { ...s, lR: -.12, kR: -1.48, lL: 1.42, kL: -1.45, sz: -.42 + Math.sin(T * 9) * .04, sy: 0, hy: 0, hd: -.35, aR: .35, bR: .2, eR: .35, aL: .5, bL: .15, eL: .5 }, rate: 20 };
    case 'launch': case 'ko': {
      const air = f.y > 0;
      return { pose: { ...s, ...LIMP, rl: air ? Math.min(1.35, .5 + f.t * .045) : 1.52, aR: air ? 1.3 : .25, aL: air ? 1 : .1, lL: air ? .8 : .3, kL: air ? -.7 : -.5 }, rate: air ? 16 : 26 };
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
const propMats = {};
export function prop(name, color = '#c8372b', eye = '#ffb45a') { const T = cache.tools?.ready?.[name]; if (!T) return null; const g = new THREE.Group(), S = propMats[color + eye] ??= matSet('tools', { a: color, eye, trim: '#e0b02a', steel: '#7d838a', b: '#191b20' }); T.forEach(({ mat, g: geo }) => { const m = new THREE.Mesh(geo, S[mat]); m.castShadow = true; g.add(m); }); return g; }
