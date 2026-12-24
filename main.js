// Ties it together: scene, camera, effects, input, menus, online play and the match flow.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ABILITIES, RULES, BOSSES, PARTY, ROBOTS, SKINS } from './data.js';
import { tidy, lookFor, randomBuild, eyeOf, SPARKS, GEAR } from './parts.js';
import { gadgets } from './gadgets.js';
import { makeWorld, step, nextInCombo, abilityOf, BUTTONS } from './sim.js';
import { makeBot, makeBoss, LEVELS } from './bot.js';
import { Robot, loadModel, modelsFor, loadProps, clock, opts, ALTS } from './robots.js';
import { MAPS } from './maps.js';
import { S, save, earn, connect } from './store.js';
import * as UI from './ui.js';
import * as N from './net.js';
import * as snd from './audio.js';

const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion:reduce)').matches, thumbs = matchMedia('(pointer:coarse)').matches; const asTouch = () => document.documentElement.classList.add('touch'); if (thumbs) asTouch();
const lerp = (a, b, k) => a + (b - a) * k, damp = (r, dt) => 1 - Math.exp(-r * dt), clampN = (x, a, b) => Math.max(a, Math.min(b, x)), net = N.net;

// ---------- renderer ----------
opts.small = thumbs || Math.min(screen.width, screen.height) < 600;
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance', stencil: false });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, .1, 220), pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
const sun = new THREE.DirectionalLight('#fff', 3), hemi = new THREE.HemisphereLight(), rim = new THREE.DirectionalLight('#fff', 2);
sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 9, bottom: -5, near: 1, far: 36 }); sun.shadow.bias = -.0008; sun.shadow.normalBias = .03;
rim.position.set(-3, 5, -7); scene.add(sun, sun.target, hemi, rim);
// Quality levels, best first. The game measures itself and steps down within a second if a device can't keep up.
// pr: sharpness, post: film-style glow (computers only), sh: shadow size, busy: how much crowd and weather, wet: floor reflections.
const TIERS = opts.small ? [{ pr: 1.25, sh: 1024, busy: .7, wet: 1 }, { pr: 1, sh: 1024, busy: .55 }, { pr: .85, sh: 512, busy: .45 }, { pr: .7, sh: 512, busy: .35 }, { pr: .6, sh: 256, busy: .2 }]
  : [{ pr: 1.5, post: 1, sh: 2048, busy: 1, wet: 1 }, { pr: 1, post: 1, sh: 1024, busy: 1, wet: 1 }, { pr: 1, sh: 1024, busy: .7, wet: 1 }, { pr: .85, sh: 512, busy: .5 }, { pr: .65, sh: 512, busy: .3 }];
let composer, bloom, tier = 0, fixed = false; try { const q = localStorage.getItem('rf-quality'); if (q === 'high') { fixed = true; } else if (q === 'low') { fixed = true; tier = 3; } else tier = Math.min(3, +localStorage.getItem('rf-tier') || 0); } catch { /* fine */ }
function resize() {
  const w = innerWidth, h = innerHeight, Q = TIERS[tier], pr = Math.min(Math.max(1, devicePixelRatio || 1) * (Q.pr < 1 ? Q.pr : 1), Q.pr);
  renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
  if (Q.post && !composer) { composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })); bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .3, .55, .92); composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(new OutputPass()); }
  if (Q.post) { composer.setPixelRatio(pr); composer.setSize(w, h); if (arena) bloom.strength = arena.bloom; }
  if (sun.shadow.mapSize.x !== Q.sh) { sun.shadow.mapSize.set(Q.sh, Q.sh); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  arena?.busy?.(Q.busy); bots?.forEach(b => b?.reflect?.(!!Q.wet && arena?.wet || 0)); camera.aspect = w / h; camera.updateProjectionMatrix();
}
const draw = () => TIERS[tier].post ? composer.render(.016) : renderer.render(scene, camera);
/** Builds every shader and uploads every picture before the bell, so nothing stalls in the middle of a fight. */
function warm() {
  const off = []; scene.traverse(o => { if (!o.visible) { o.visible = true; off.push(o); } }); const cull = []; scene.traverse(o => { if (o.frustumCulled) { o.frustumCulled = false; cull.push(o); } });
  try { renderer.compile(scene, camera); draw(); } catch { /* it will build them later */ } off.forEach(o => o.visible = false); cull.forEach(o => o.frustumCulled = true);
}
let slowN = 0, slowT = 0, restT = 0;
function pace(raw) {
  if (fixed || document.hidden || raw > .5) { slowN = slowT = 0; return; } if (restT > 0) { restT -= raw; return; } slowN++; slowT += raw; if (slowN < 12 && slowT < .7) return;
  const avg = slowT / slowN; if (slowN >= 40 || slowT >= .7) { if (avg > 1 / 46 && tier < TIERS.length - 1) { tier = Math.min(TIERS.length - 1, tier + (avg > 1 / 20 ? 2 : 1)); resize(); restT = .6; try { localStorage.setItem('rf-tier', tier); } catch { /* fine */ } } slowN = slowT = 0; }
}
function setQuality(q) { try { localStorage.setItem('rf-quality', q); localStorage.removeItem('rf-tier'); } catch { /* fine */ } fixed = q !== 'auto'; tier = q === 'low' ? 3 : 0; resize(); }
addEventListener('resize', resize);

// ---------- arena ----------
let arena, arenaId, arenaWant; const built = {};
let jobs = 0; const busy = on => { jobs = Math.max(0, jobs + (on ? 1 : -1)); $('busy').hidden = !jobs; };
async function setMap(id) {
  if (!MAPS[id]) id = Object.keys(MAPS)[0]; if (id === arenaWant) return built[id]; arenaWant = id; busy(true);
  if (!built[id]) { const group = new THREE.Group(); built[id] = MAPS[id].build(group).then(m => ({ group, ...m })); built[id].catch(() => { delete built[id]; }); }
  let next; try { next = await built[id]; } catch (e) { arenaWant = null; throw e; } finally { busy(false); } if (arenaWant !== id) return;
  if (arena) scene.remove(arena.group); arena = next; arenaId = id; scene.add(arena.group);
  scene.background = typeof arena.bg === 'string' ? new THREE.Color(arena.bg) : arena.bg; scene.fog = new THREE.Fog(...arena.fog);
  sun.color.set(arena.sun[0]); sun.intensity = arena.sun[1]; sun.position.set(...arena.sun[2]).multiplyScalar(1.4);
  hemi.color.set(arena.hemi[0]); hemi.groundColor.set(arena.hemi[1]); hemi.intensity = arena.hemi[2]; rim.color.set(arena.rim[0]); rim.intensity = arena.rim[1]; if (bloom) bloom.strength = arena.bloom;
  if (!arena.envMap) { const e = new THREE.Scene(), room = new RoomEnvironment(); room.traverse(o => { if (o.isLight) o.intensity *= .5; }); bots.forEach(b => { if (b.root) b.root.visible = false; }); const box = arena.group; scene.remove(box); e.background = scene.background; e.add(box, ...arena.lamps.map(([c, k, x, y, z, w, h]) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide, fog: false })); p.position.set(x, y, z); p.lookAt(0, 1, 0); return p; })); arena.envMap = pmrem.fromScene(e, .03, .1, 90).texture; scene.add(box); bots.forEach(b => { if (b.root) b.root.visible = true; }); }
  scene.environment = arena.envMap; document.body.dataset.map = id; arena.busy?.(TIERS[tier].busy); bots.forEach(b => b.reflect?.(!!TIERS[tier].wet && arena.wet || 0));
  bots.forEach(tint);
}
const tint = r => r && arena && r.mats.forEach(m => m.envMapIntensity = arena.env * 1.6 + .35);

// ---------- robots on show ----------
let bots = [], botTurn = 0;
async function setBots(looks) {
  const turn = ++botTurn; busy(true); try { await Promise.all(looks.flatMap(modelsFor).map(loadModel)); } finally { busy(false); } if (turn !== botTurn) return false;
  const keep = [...bots]; bots = looks.map(l => { const key = JSON.stringify(l), i = keep.findIndex(b => b?.key === key); if (i >= 0) return keep.splice(i, 1)[0]; const r = new Robot(l); r.key = key; scene.add(r.root); tint(r); r.reflect(!!TIERS[tier].wet && arena?.wet || 0); return r; });
  keep.forEach(b => { if (b) { scene.remove(b.root); b.dispose(); } }); return true;
}
function swapBot(i, look) { const r = new Robot(look); scene.remove(bots[i].root); r.yaw = bots[i].yaw; bots[i].dispose(); bots[i] = r; r.key = ''; scene.add(r.root); tint(r); r.reflect(!!TIERS[tier].wet && arena?.wet || 0); }
const bossLook = f => UI.bossLook(f.r || f, f.size), sparkOf = i => SPARKS[bots[i]?.look.build?.spark]?.c || WARM;

// ---------- effects ----------
const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), G = g.createRadialGradient(32, 32, 0, 32, 32, 32); G.addColorStop(0, '#fff'); G.addColorStop(.35, 'rgba(255,255,255,.65)'); G.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = G; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const add = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false };
const DOTS = 420, sparks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, .5, .5), new THREE.MeshBasicMaterial({ ...add, color: '#fff' }), DOTS), SP = Array.from({ length: DOTS }, () => ({ life: 0 }));
sparks.frustumCulled = false; scene.add(sparks); let sp = 0; const O = new THREE.Object3D(), Cc = new THREE.Color(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0);
function burst(x, y, n, color, speed = 5, o = {}) {
  for (let i = 0; i < n; i++) { const s = SP[sp = (sp + 1) % DOTS], a = (o.dir ?? 0) + (Math.random() - .5) * (o.spread ?? 6.28), k = speed * (.25 + Math.random()); s.x = x; s.y = y; s.z = (Math.random() - .5) * .25; s.vx = Math.cos(a) * k; s.vy = Math.sin(a) * k + 1.4; s.vz = (Math.random() - .3) * k * .5; s.life = s.max = .22 + Math.random() * (o.long ?? .45); s.size = (o.size ?? .02) * (.5 + Math.random()); s.g = o.g ?? 13; sparks.setColorAt(sp, Cc.set(color).multiplyScalar(2.4)); }
  if (sparks.instanceColor) sparks.instanceColor.needsUpdate = true;
}
const PUFFS = 96, puffs = Array.from({ length: PUFFS }, () => ({ life: 0, x: 0, y: 0, z: 0 })), puffG = new THREE.InstancedBufferGeometry(), pufP = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * 4), 4), pufC = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * 4), 4); let pf = 0;
{ const q = new THREE.PlaneGeometry(1, 1); puffG.index = q.index; puffG.setAttribute('position', q.attributes.position); puffG.setAttribute('uv', q.attributes.uv); puffG.setAttribute('iP', pufP); puffG.setAttribute('iC', pufC); }
// premultiplied, so smoke and glow share one call: alpha 0 adds light, alpha 1 covers
const puffM = new THREE.Mesh(puffG, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: 'attribute vec4 iP,iC;varying vec2 v;varying vec4 c;void main(){v=uv*2.-1.;c=iC;gl_Position=projectionMatrix*(modelViewMatrix*vec4(iP.xyz,1.)+vec4(position.xy*iP.w,0.,0.));}', fragmentShader: 'varying vec2 v;varying vec4 c;void main(){float r=dot(v,v);float k=max(0.,1.-r);k*=k;float a=abs(c.a);gl_FragColor=vec4(c.rgb*k*a,c.a>0.?k*a:0.);}' })); puffM.frustumCulled = false; puffM.renderOrder = 5; scene.add(puffM);
function puff(x, y, color, size, life, vx = 0, vy = .5, glow = false, z = .1) { const p = puffs[pf = (pf + 1) % PUFFS]; Cc.set(color); Object.assign(p, { life, max: life, size, vx, vy, glow, x, y, z, r: Cc.r, g: Cc.g, b: Cc.b }); }
const rings = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(.82, 1, 48), new THREE.MeshBasicMaterial({ ...add, side: THREE.DoubleSide })); m.visible = false; scene.add(m); return { m, life: 0 }; }); let rg = 0;
function ringFx(x, y, color, size, life, flat) { const r = rings[rg = (rg + 1) % rings.length]; Object.assign(r, { life, max: life, size }); r.m.visible = true; r.m.material.color.set(color); r.m.position.set(x, y, flat ? 0 : .3); r.m.rotation.x = flat ? -Math.PI / 2 : 0; }
const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, ...add })); flash.intensity = 0; flash.color = flash.material.color; scene.add(flash);
const bolts = Array.from({ length: 4 }, () => { const l = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ ...add, color: '#8fdcff', side: THREE.DoubleSide })); l.visible = false; l.frustumCulled = false; scene.add(l); return l; }); let zap = null;
function drawBolt(m, a, b, w) { const n = 16; let g = m.geometry, P = g.attributes.position; if (!P) { P = new THREE.BufferAttribute(new Float32Array((n + 1) * 6), 3); g.setAttribute('position', P); const ix = []; for (let i = 0; i < n; i++) { const q = i * 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } g.setIndex(ix); } for (let i = 0; i <= n; i++) { const k = i / n, j = i && i < n ? .2 : 0, x = lerp(a.x, b.x, k), y = lerp(a.y, b.y, k) + (Math.random() - .5) * j * 2, z = lerp(a.z, b.z, k) + (Math.random() - .5) * j; P.setXYZ(i * 2, x, y - w, z); P.setXYZ(i * 2 + 1, x, y + w, z); } P.needsUpdate = true; }
const waveM = Array.from({ length: 4 }, () => { const g = new THREE.Group(); for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.ConeGeometry(.16 - i * .018, .85 - i * .13, 5), new THREE.MeshStandardMaterial({ color: '#6b5a48', emissive: '#ff8a2a', emissiveIntensity: .9, roughness: 1, flatShading: true })); m.position.set(-i * .24, .3 - i * .05, (i % 2 - .5) * .3); g.add(m); } g.visible = false; scene.add(g); return g; });
/** A ribbon that follows a fist or blade while it swings. */
class Trail {
  constructor(color, w) { this.n = 14; this.w = w; this.pts = []; const g = new THREE.BufferGeometry(), ix = []; for (let i = 0; i < this.n - 1; i++) { const q = i * 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } this.P = new THREE.BufferAttribute(new Float32Array(this.n * 6), 3); this.C = new THREE.BufferAttribute(new Float32Array(this.n * 6), 3); g.setAttribute('position', this.P); g.setAttribute('color', this.C); g.setIndex(ix); this.m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ ...add, vertexColors: true, side: THREE.DoubleSide })); this.m.frustumCulled = false; this.m.visible = false; scene.add(this.m); this.c = new THREE.Color(color); this.spare = Array.from({ length: this.n + 1 }, () => [new THREE.Vector3(), new THREE.Vector3()]); }
  tick(on, root, tip) {
    if (on) { const e = this.pts.length >= this.n ? this.pts.pop() : this.spare.pop(); e[0].copy(root); e[1].copy(tip); this.pts.unshift(e); } else if (this.pts.length) this.spare.push(this.pts.pop());
    const L = this.pts.length; this.m.visible = L > 1; if (L < 2) return;
    this.pts.forEach(([a, b], i) => { const k = (1 - i / L) ** 2 * this.w * .55; this.P.setXYZ(i * 2, a.x, a.y, a.z); this.P.setXYZ(i * 2 + 1, b.x, b.y, b.z); this.C.setXYZ(i * 2, this.c.r * k * .15, this.c.g * k * .15, this.c.b * k * .15); this.C.setXYZ(i * 2 + 1, this.c.r * k, this.c.g * k, this.c.b * k); });
    this.P.needsUpdate = this.C.needsUpdate = true; this.m.geometry.setDrawRange(0, (L - 1) * 6);
  }
}
const trails = Array.from({ length: 4 }, (_, i) => new Trail(i % 2 ? '#a9d2ff' : '#ffc890', .55));
let shake = 0, punchIn = 0, slow = 1, hype = 0;
// boss effects
const basic = (color, more = {}) => new THREE.MeshBasicMaterial({ color, fog: false, ...more });
const marks = Array.from({ length: 16 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(.72, 1, 40), basic('#ff2a1a', { transparent: true, side: THREE.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.visible = false; scene.add(m); return m; });
const stars = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(.26, 1), basic(new THREE.Color(3, 1.6, 3.4))); m.visible = false; scene.add(m); return m; });
const G = gadgets(scene, { burst, puff, dot });
const beamG = new THREE.Group(); beamG.add(new THREE.Mesh(new THREE.PlaneGeometry(1, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: clock }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;uniform float t;void main(){float y=abs(v.y*2.-1.)+.025*sin(v.x*90.-t*60.)+.02*sin(v.x*37.+t*41.);float core=smoothstep(.52,.46,y),e=smoothstep(.16,0.,abs(y-.5)),h=smoothstep(1.,.5,y)*.35;float s=step(.985,fract(sin(dot(floor(vec2(v.x*160.-t*30.,v.y*26.)),vec2(12.9,78.2)))*43758.5))*core;gl_FragColor=vec4(vec3(.62,.16,1.5)*e*2.2+vec3(.4,.1,.9)*h*(1.-core)+vec3(.9,.8,1.4)*s,max(core,max(e,h)));}' }))); beamG.visible = false; scene.add(beamG); let beamT = 0, beamF = null;
const holeG = new THREE.Group(), holeDisk = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: clock, k: { value: 1 } }, vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;uniform float t,k;void main(){float r=length(v),a=atan(v.y,v.x);float s=sin(a*3.+log(r+.02)*9.+t*7.)*.5+.5;float ring=smoothstep(.27,.31,r)*smoothstep(1.,.33,r);vec3 c=mix(vec3(.35,.05,.9),vec3(1.9,.9,2.6),s)*ring*(.55+s*1.5)+vec3(3.2,2.,3.6)*smoothstep(.035,0.,abs(r-.3));float o=max(ring*(.35+s*.65),smoothstep(.31,.29,r));gl_FragColor=vec4(c*step(.285,r),o*k);}' })); holeG.add(holeDisk); holeG.visible = false; scene.add(holeG);

function tickFx(dt) {
  SP.forEach((s, i) => { if (s.life > 0) { s.life -= dt; s.vy -= s.g * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; if (s.y < .02) { s.y = .02; s.vy *= -.4; s.vx *= .6; } v1.set(s.vx, s.vy, s.vz); const l = v1.length(), k = Math.max(0, s.life / s.max); O.position.set(s.x, s.y, s.z); O.quaternion.setFromUnitVectors(X, v1.normalize()); O.scale.set(s.size * (1 + l * .9) * k, s.size * k * 1.5, s.size * k * 1.5); } else O.scale.setScalar(0); O.updateMatrix(); sparks.setMatrixAt(i, O.matrix); }); sparks.instanceMatrix.needsUpdate = true;
  let pn = 0; for (const p of puffs) if (p.life > 0) { p.life -= dt; const k = 1 - Math.max(0, p.life) / p.max; p.x += p.vx * dt; p.y += p.vy * dt; const a = (p.glow ? .8 : .42) * (1 - k) ** 1.5; pufP.setXYZW(pn, p.x, p.y, p.z, p.size * (.4 + k)); pufC.setXYZW(pn, p.r, p.g, p.b, p.glow ? -a : a); pn++; } puffG.instanceCount = pn; puffM.visible = pn > 0; if (pn) { pufP.needsUpdate = pufC.needsUpdate = true; }
  for (const r of rings) if (r.life > 0) { r.life -= dt; const k = 1 - r.life / r.max; r.m.scale.setScalar(r.size * (1 - (1 - k) ** 3) + .01); r.m.material.opacity = .55 * (1 - k) ** 2; if (r.life <= 0) r.m.visible = false; }
  flash.intensity *= Math.exp(-14 * dt); flash.visible = flash.intensity > .4; flash.scale.setScalar(1.6 + Math.min(9, flash.intensity * .16)); flash.material.opacity = Math.min(.5, flash.intensity * .03); shake *= Math.exp(-7 * dt); punchIn *= Math.exp(-5 * dt); hype *= Math.exp(-.9 * dt);
  if (zap && (zap.life -= dt) > 0) bolts.forEach((b, i) => { b.visible = true; drawBolt(b, zap.a, zap.b, .008 + .012 * (i === 0)); }); else bolts.forEach(b => b.visible = false);
}


function bossFx(dt) {
  let k = 0; const mark = (x, r, p, color = '#ff2a1a') => { const m = marks[k++]; if (!m) return; m.visible = true; m.position.set(x, .03, 0); m.scale.setScalar(r * (1.15 - .15 * p)); m.material.color.set(color); m.material.opacity = .35 + .5 * p + .15 * Math.sin(T * 30); };
  for (const f of W.f) if (f.boss && f.state === 'ability') { const c = ABILITIES[f.ab].cue; if (!c || f.t > c.at) continue; const p = f.t / c.at, o = W.f.find(q => q.i === f.markI) || W.f[0]; if (f.ab === 'slam') mark(f.mark, 1.15, p); else if (f.ab === 'meteor') mark(f.t < 40 ? o.x : f.mark, 2.2, p, '#ff6a1a'); else if (f.ab === 'vanish' && f.t > 120) mark(o.x, .8, (f.t - 120) / 84, '#b050ff'); else if (f.ab === 'sweep') for (let i = 0; i < 5; i++) mark(f.x + f.face * (1.6 + i * 1.5), .5, p, '#ff9a2a'); }
  for (const s of W.stars) mark(s.x, .75, s.t / 46, '#c070ff'); for (; k < marks.length; k++) marks[k].visible = false;
  stars.forEach((m, i) => { const s = W.stars[i]; m.visible = !!s; if (s) { const p = 1 - s.t / 46; m.position.set(s.x + p * 3, .2 + p * 9, 0); m.rotation.set(T * 9, T * 7, 0); if (Math.random() < .7) puff(m.position.x, m.position.y, '#b070ff', .8, .35, 0, .4, true); } });
  G.tick(W, bots, T, dt);
  beamT -= dt; beamG.visible = beamT > 0; if (beamT > 0 && beamF) { const f = beamF, L = 26, w = Math.min(1, beamT * 6) * (1 + Math.sin(T * 60) * .06) * (.6 + f.size * .22); bots[f.i].tip(hand, 'R'); const up = hand.y, a = -Math.atan2(Math.max(0, up - .9), 6); beamG.scale.set(L, w * 1.25, 1); beamG.rotation.z = f.face > 0 ? a : -a; beamG.position.set(hand.x + f.face * Math.cos(a) * L / 2, up + Math.sin(a) * L / 2, .5); shake = Math.max(shake, .08); if (Math.random() < .8) burst(f.x + f.face * Math.random() * 9, .2, 3, '#a060ff', 4, { dir: 1.57, spread: 2 }); }
  const H = W.hole, on = H && H.t < 142; holeG.visible = !!on; if (on) { const s = Math.min(1, H.t / 25) * (H.t > 125 ? Math.max(.05, 1 - (H.t - 125) / 17) : 1); holeG.position.set(H.x, 1.7, -.5); holeG.scale.setScalar(s * 1.15); holeDisk.material.uniforms.k.value = 1; if (Math.random() < .8) { const a = Math.random() * 6.28; burst(H.x + Math.cos(a) * 3, 1.7 + Math.sin(a) * 1.6, 2, '#c090ff', 5, { dir: a + Math.PI, spread: .4, g: 0 }); } }
}

// ---------- match ----------
let W = makeWorld([{ id: 'iron', team: 0 }, { id: 'volt', team: 1 }]), phase = 'menu', layout = 'solo', T = 0, wins = [0, 0], round = 1, brains = [], paused = false, wait = 0, prev = [], shown = [], lag = [], hud = [], M = null, earned = 0, flip = false;
const say = (big, small = '', ms = 1300) => { const e = $('say'); e.textContent = ''; const b = document.createElement('b'), s = document.createElement('span'); b.textContent = big; s.textContent = small; e.append(b, s); e.className = ''; void e.offsetWidth; e.className = 'on'; clearTimeout(say.t); say.t = setTimeout(() => e.className = '', ms); };
const note = (i, text) => { const e = hud[i]?.note; if (!e) return; e.textContent = text; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); };
const mine = i => M?.players[i]?.ctl === 'p1' || M?.players[i]?.ctl === 'p2';

/** Builds a match from the menu. kind: vs, boss or net. */
function plan(kind) {
  const p = S.pick, as = (w, ctl, team = 0) => ({ id: w.id, ctl, team, custom: w.custom && tidy(w.custom), look: w.look, pic: w.pic }), wild = c => ({ id: 'custom', custom: c, look: lookFor(c), pic: UI.face(c) }), me = (n, ctl, team) => as(UI.who(p.p[n]), ctl, team);
  const apart = (a, b) => { if (a.id === b.id && a.id !== 'custom' && !b.look.skin) b.look = { ...b.look, alt: ALTS[b.id] }; return [a, b]; };   // the same robot twice gets its second colour
  if (kind === 'vs') return { kind, map: p.map, level: p.level, players: apart(me(0, 'p1'), as(UI.rival(), 'bot', 1)) };
  if (kind === 'keys') return { kind: 'vs', map: p.map, level: p.level, players: apart(me(0, 'p1'), me(1, 'p2', 1)) };
  if (kind === 'test') return { kind, map: p.map, level: 'easy', players: [as(UI.who(p.cur), 'p1'), as(UI.who('iron', true), 'dummy', 1)] };
  if (kind === 'run') { const n = run.n, lv = n < 3 ? 'easy' : n < 7 ? 'normal' : 'hard', ids = Object.keys(ROBOTS); return { kind, map: Object.keys(MAPS)[n % 5], level: lv, players: apart(me(0, 'p1'), as(n % 2 ? wild(randomBuild()) : UI.who(ids[Math.floor(Math.random() * ids.length)], true), 'bot', 1)) }; }
  const boss = party => ({ id: p.boss, boss: p.boss, party, team: 1, ctl: 'boss', look: UI.bossLook(BOSSES[p.boss].phases[0]) });
  if (kind === 'boss') { const t = p.team, L = [me(0, 'p1')]; if (t.startsWith('two')) L.push(me(1, 'p2')); if (t.endsWith('ai')) L.push({ ...as(UI.who('aegis', true), 'bot'), look: { id: 'aegis', alt: ALTS.aegis } }); return { kind, boss: p.boss, map: BOSSES[p.boss].map, level: p.level, players: [...L, boss(L.length)] }; }
  const them = { ...lobby.them, ctl: 'net', team: lobby.mode === 'boss' ? 0 : 1 }, a = me(0, 'p1');
  return lobby.mode === 'boss' ? { kind, boss: p.boss, map: BOSSES[p.boss].map, level: p.level, players: [a, them, boss(2)] } : { kind, map: p.map, level: p.level, players: apart(a, them) };
}
const run = { n: 0, hp: 1, got: 0 };                 // the gauntlet: rivals beaten, health carried over
async function startMatch(m) {
  if (startMatch.on) return; startMatch.on = true; snd.startAudio(); save();
  try {
    M = m; const second = m.boss ? [BOSSES[m.boss].phases[1].id] : [];
    await Promise.all([setMap(m.map), loadProps(), setBots(m.players.map(p => p.look)), ...second.map(loadModel)]);
    busy(true); await new Promise(r => setTimeout(r, 30)); bots.forEach((b, i) => b.update(dummy(i ? 1.9 : -1.9, i ? -1 : 1, b.size), null, .02)); warm(); draw(); busy(false); slowN = slowT = 0; restT = .8; wins = [0, 0]; round = 1; earned = 0; paused = false; $('pause').hidden = true; $('over').hidden = true;
    brains = m.players.map(p => p.ctl === 'bot' ? makeBot(p.team === 0 ? 'normal' : m.level) : p.ctl === 'boss' ? makeBoss(m.level) : null);
    document.body.className = 'fight' + (m.boss ? ' bossfight' : '') + (m.players.some(p => p.ctl === 'p2') ? ' two' : ''); N.resetWorld(); snd.pauseMusic(false); startRound(); $('view').focus();
  } catch (e) { console.error(e); jobs = 0; busy(false); toast('That fight could not load. Check your connection and try again.'); toMenu(); }
  startMatch.on = false;
}
function startRound() {
  W = makeWorld(M.players.map(({ id, team, custom, boss, party }) => ({ id, team, custom, boss, party }))); if (M.boss && round >= 1) M.players.forEach((p, i) => { if (p.ctl === 'boss' && bots[i].id !== W.f[i].id) swapBot(i, bossLook(W.f[i])); });
  if (M.kind === 'run') W.f[0].hp = Math.round(W.f[0].max * run.hp); G.hide(); bots.forEach(b => { b.yaw = undefined; }); phase = 'intro'; wait = 1.9; prev = W.f.map(f => [f.x, f.y]); shown = W.f.map(() => 1); lag = W.f.map(() => 1); keys.clear(); N.resetInput(); guest.taps = {}; beamT = 0; buildHud();
  if (M.boss) say(BOSSES[M.boss].phases[0].name, 'Boss battle', 1500); else if (M.kind === 'run') say('Rival ' + (run.n + 1), W.f[1].r.name, 1400); else if (M.kind === 'test') say('Test range', 'Abilities recharge fast here. Pause to leave.', 1900); else say('Round ' + round, 'Get ready', 1100); drawWins();
}
function endRound() {
  const you = M.players.findIndex(p => p.ctl === 'p1'); if (M.kind === 'test') return startRound(); earned += W.f.reduce((s, f, i) => s + (M.players[i].ctl === 'p1' || M.players[i].ctl === 'p2' ? f.dealt : 0), 0);
  if (W.winner != null) wins[W.winner]++; drawWins();
  if (!M.boss && M.kind !== 'run' && Math.max(...wins) < RULES.winsNeeded) { round++; startRound(); return; }
  phase = 'over'; const won = M.boss ? W.winner === 0 : wins[0] > wins[1] ? 0 : 1, good = M.boss ? won : M.players[you].team === won, got = earn(earned), extra = [];
  if (M.boss) {
    const [a, b] = BOSSES[M.boss].phases; $('winner').textContent = won ? `${b.name} is down` : `${W.f.at(-1).r.name} wins`; $('score').textContent = won ? `You beat ${a.name} and ${b.name} with ${M.players.length === 2 ? 'nobody but yourself' : 'your team'}.` : W.f.at(-1).phase ? 'You got him to his second form. Rest up and go again.' : 'Watch his wind-ups, then dodge or jump.';
    if (won && !S.beaten[M.boss]) { S.beaten[M.boss] = 1; const u = BOSSES[M.boss].unlock; if (u) extra.push(`${ROBOTS[u].name} unlocked`); extra.push(`${UI.trophyName(M.boss)} parts in the shop`); }
  } else if (M.kind === 'run') {
    if (W.winner === 0) { run.hp = Math.min(1, W.f[0].hp / W.f[0].max + .35); run.n++; $('winner').textContent = `${run.n} down`; $('score').textContent = `${W.f[1].r.name} is scrap. You patch up to ${Math.round(run.hp * 100)}% health before the next one.`; } else { $('winner').textContent = 'Gauntlet over'; $('score').textContent = `You beat ${run.n} ${run.n === 1 ? 'rival' : 'rivals'}. Your best is ${Math.max(S.best, run.n)}.`; run.n = 0; run.hp = 1; } S.best = Math.max(S.best, run.n);
  } else { const p = M.players[won]; $('winner').textContent = W.f[won].r.name + ' wins'; $('score').textContent = `${wins[won]} rounds to ${wins[1 - won]}` + (M.kind === 'net' ? good ? '. You win.' : '. Your friend wins.' : M.players[1].ctl === 'p2' ? `. Player ${won + 1} takes it.` : good ? ` against the ${LEVELS[M.level].label.toLowerCase()} bot.` : '. The bot takes this one.'); if (good) S.wins++; }
  save(); $('prize').textContent = `+${got.toLocaleString('en-US')} Scrap` + (extra.length ? ` · ${extra.join(' · ')}` : ''); $('overpic').src = M.boss ? won ? M.players[0].pic : UI.bossPic(W.f.at(-1).id) : M.players[won].pic; $('again').textContent = M.kind === 'run' ? run.n ? 'Next rival' : 'Start over' : 'Fight again';
  $('again').hidden = M.kind === 'net' && !net.host; $('over').hidden = false; snd.play('bell', { n: 3 }); ($('again').hidden ? $('tomenu') : $('again')).focus();
}
function toMenu() { touch.clear(); phase = 'menu'; M = null; document.body.className = 'menu'; $('pause').hidden = true; $('over').hidden = true; paused = false; snd.pauseMusic(true); W.waves = []; W.shots = []; W.props = []; W.stars = []; W.hole = null; beamT = 0; G.hide(); if (net.on) UI.show('online', false); else UI.draw(false); }
function setPaused(p) { if (phase !== 'fight' && phase !== 'intro' && p) return; if (M?.kind === 'net') { $('pause').hidden = !p; paused = false; return; } paused = p; $('pause').hidden = !p; snd.pauseMusic(p); if (p) $('resume').focus(); else $('view').focus(); }
const toast = t => { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2800); };

const WARM = '#ffb35c', EL = '#7fd4ff';
function onEvent(e) {
  const F = i => W.f[i], B = i => bots[i];
  switch (e.type) {
    case 'swing': snd.play(F(e.i).r.sword && e.kind === 'punch' ? 'slash' : 'swing'); break;
    case 'hit': {
      const a = F(e.by), blade = a.r.sword && e.kind !== 'kick', dir = a.face > 0 ? .4 : Math.PI - .4, el = ['blaster', 'laser', 'eyebeam', 'tesla', 'plasma', 'rail', 'laserbolt', 'emp', 'net', 'coolant'].includes(e.ability), eyeC = el && !a.boss ? eyeOf(B(e.by).look) : EL, dark = ['hole', 'beam', 'roar', 'vanish', 'verdict'].includes(e.ability), c = el ? eyeC : dark ? '#c08aff' : e.ability === 'acid' ? '#8cff3a' : a.boss ? blade ? '#fff0d0' : WARM : sparkOf(e.by);
      snd.play('hit', { big: e.big, kind: e.kind, blade }); burst(e.x, e.y, e.big ? 46 : e.kind === 'kick' ? 20 : 13, c, e.big ? 8 : 5.5, { dir, spread: e.big ? 3 : 1.9 });
      puff(e.x, e.y, el ? eyeC : dark ? '#c08aff' : '#ffe2b0', e.big ? 1.1 : .6, .11, 0, 0, true, .4); ringFx(e.x, e.y, c, e.big ? 1.25 : .55, e.big ? .36 : .2);
      flash.color.set(c); flash.position.set(e.x, e.y, 1); flash.intensity = e.big ? 16 : 7; B(e.i).flash = 1;
      shake = Math.max(shake, e.final ? .22 : e.big ? .17 : .045); punchIn = Math.max(punchIn, e.final ? 1 : e.big ? .7 : e.step === 6 ? .5 : .12); hype = Math.min(1, hype + (e.big ? .7 : .1));
      const h = hud[e.by]; if (e.combo > 1 && h?.combo) { h.combo.textContent = e.final ? 'Full combo' : e.combo + ' hits'; h.combo.classList.remove('on'); void h.combo.offsetWidth; h.combo.classList.add('on'); }
      break;
    }
    case 'burn': if (e.fire) { burst(e.x, 1.1, 5, '#ff8a2a', 2, { g: -3 }); B(e.i).flash = .4; break; } burst(e.x, 1.1, 8, '#c08aff', 3, { g: 0 }); B(e.i).flash = .6; break;
    case 'block': snd.play('block'); burst(e.x, e.y, 24, '#a8e4ff', 5.5); ringFx(e.x, e.y, '#8fdcff', .9, .3); note(e.i, 'Blocked'); break;
    case 'guardbreak': snd.play('hit', { big: true, kind: 'kick' }); ringFx(e.x, 1.2, '#8fdcff', 1.4, .4); burst(e.x, 1.2, 34, '#a8e4ff', 6); note(e.i, 'Block broken'); shake = .12; break;
    case 'rebound': burst(e.x, e.y, 18, '#a8e4ff', 5); B(e.i).flash = 1; break;
    case 'counter': snd.play('block'); ringFx(e.x, e.y, '#ffe0a0', 1.5, .4); burst(e.x, e.y, 30, '#ffe0a0', 6); shake = .1; break;
    case 'dazed': say('Staggered', '', 900); burst(e.x, 1.6, 30, EL, 5); snd.play('land'); break;
    case 'ability': note(e.i, ABILITIES[e.id].name); if (['roar', 'beam', 'hole', 'rail', 'plasma', 'orbital', 'laser'].includes(e.id)) snd.play('charge'); else if (!['quake', 'rage', 'meteor'].includes(e.id)) snd.play(F(e.i).r.sword && e.id !== 'counter' ? 'slash' : 'swing'); break;
    case 'zap': { snd.play('zap'); const f = F(e.i), o = F(e.at ?? 1 - e.i), a = new THREE.Vector3(f.x + f.face * .7, 1.4, .1), b = e.hit ? new THREE.Vector3(o.x, 1.2 + o.y, .1) : new THREE.Vector3(f.x + f.face * 6.5, 1.3, .1); zap = { a, b, life: .42 }; flash.color.set(EL); flash.position.set(b.x, 1.4, 1); flash.intensity = 16; if (e.hit) { burst(b.x, b.y, 34, EL, 4.5); note(o.i, e.soft ? 'Cooldowns up' : 'Abilities off'); shake = .08; } break; }
    case 'shot': { const f = F(e.i), gun = e.k === 'round' || e.k === 'bullet'; snd.play(gun ? 'shot' : ['missile', 'rocket', 'shell', 'bomb', 'rocketfist'].includes(e.k) ? 'rocket' : 'zap'); if (!['bullet', 'laserbolt'].includes(e.k)) { B(e.i).b.foreL.localToWorld(hand.set(0, -.5, 0)); if (['missile', 'shell', 'bomb'].includes(e.k)) hand.y = 2; puff(hand.x, hand.y, gun ? '#ffd08a' : e.k === 'rocket' ? '#ffb060' : eyeOf(B(e.i).look), gun ? .35 : .8, .09, 0, 0, true, .3); if (e.k === 'rail') { shake = .2; ringFx(hand.x, hand.y, eyeOf(B(e.i).look), 1.2, .3); } } break; }
    case 'pop': burst(e.x, e.y, 12, WARM, 3.5); break;
    case 'soak': G.pop(e.i); snd.play('block'); break;
    case 'line': G.line(e.i, e.at, e.hit); snd.play('swing'); break;
    case 'spray': snd.play(e.hot ? 'ko' : 'swing'); if (e.hot) { shake = .14; burst(e.x + e.dir * .9, 1.35, 40, '#ffc060', 11, { dir: e.dir > 0 ? 0 : Math.PI, spread: .7, g: 3 }); puff(e.x + e.dir, 1.35, '#ffb060', 1.6, .12, 0, 0, true, .4); } break;
    case 'sonic': snd.play('roar'); shake = .16; for (let i = 0; i < 5; i++) setTimeout(() => ringFx(e.x + e.dir * (.9 + i * .55), 1.3, '#cfe8ff', .7 + i * .35, .3), i * 45); break;
    case 'emp': snd.play('zap'); shake = .14; ringFx(e.x, 1.1, EL, 3.4, .5); ringFx(e.x, .06, EL, 4, .5, true); burst(e.x, 1.1, 50, EL, 8, { g: 0 }); break;
    case 'orbital': snd.play('beam'); snd.play('quake'); G.orbital(e.x); shake = .4; ringFx(e.x, .06, '#ffb060', 3.4, .6, true); flash.color.set('#ffb060'); flash.position.set(e.x, 1.5, 1); flash.intensity = 50; burst(e.x, .2, 50, '#ffb060', 9, { dir: 1.57, spread: 2.6 }); break;
    case 'buff': { snd.play('charge'); const f = F(e.i), c = eyeOf(B(e.i).look); ringFx(f.x, 1.1, c, 1.7, .4); burst(f.x, 1, 18, c, 3, { g: -3 }); break; }
    case 'rage': snd.play('rage'); ringFx(F(e.i).x, 1, '#ff5a1e', 2.4, .5); burst(F(e.i).x, 1.2, 36, '#ff6a2a', 5, { g: -3, long: .8 }); shake = .1; break;
    case 'quake': { const s = e.size || 1; snd.play('quake'); shake = .3 * Math.min(1.6, s); punchIn = .4; ringFx(e.x, .06, '#ffb060', 4.4 * s, .6, true); burst(e.x, .1, 40, '#e0b080', 6 * s, { dir: 1.57, spread: 2.6 }); for (let i = 0; i < 8; i++) puff(e.x + (i - 3.5) * .35 * s, .2, '#b8a890', 1.3 * s, .8, (i - 3.5) * .7, .6); break; }
    case 'boom': snd.play(e.star ? 'land' : 'quake'); shake = Math.max(shake, e.star ? .1 : .28); if (e.fire) { flash.color.set('#ff9a3a'); flash.position.set(e.x, e.y + .4, 1); flash.intensity = 34 * e.r; for (let i = 0; i < 7; i++) puff(e.x + (Math.random() - .5) * e.r, e.y + .2 + Math.random() * .5, i % 2 ? '#ff7a1e' : '#ffc04a', e.r * 1.3, .3, 0, 1, true, .2); for (let i = 0; i < 4; i++) puff(e.x + (Math.random() - .5) * e.r, e.y + .4, '#3a3634', e.r * 1.6, 1, 0, 1.1); } ringFx(e.x, .06, e.dark || e.star ? '#b070ff' : '#ffb060', e.r * 1.6, .5, true); burst(e.x, .15, e.star ? 16 : 40, e.dark || e.star ? '#c08aff' : '#e0b080', e.star ? 4 : 7, { dir: 1.57, spread: 2.6 }); if (e.dark) { flash.color.set('#b070ff'); flash.position.set(e.x, 1.5, 1); flash.intensity = 40; } break;
    case 'sweep': snd.play('slash'); shake = .16; for (let i = 0; i < 9; i++) puff(e.x + e.dir * (i + 1), .2, '#b8b0a4', 1.2, .6, e.dir * 2, .4); break;
    case 'roar': snd.play('roar'); shake = .5; hype = 1; for (let i = 0; i < 4; i++) setTimeout(() => ringFx(e.x, 4.4, '#8fc8ff', 7 + i * 3, .7), i * 110); break;
    case 'beam': snd.play('beam'); beamT = .8; beamF = F(e.i); shake = .3; break;
    case 'hole': snd.play('roar'); shake = .2; break;
    case 'vanish': snd.play('dodge'); for (let i = 0; i < 9; i++) puff(e.x + (Math.random() - .5), .3 + i * .22, '#3a1a5a', 1.2, .7, (Math.random() - .5) * 2, .5); burst(e.x, 1.2, 26, '#b070ff', 4, { g: 0 }); break;
    case 'change': slow = .3; snd.play('ko'); say(BOSSES[M.boss].phases[0].name + ' falls', 'But it is not over', 1900); for (let i = 0; i < 5; i++) setTimeout(() => { burst(e.x + (Math.random() - .5), .6 + Math.random() * 1.4, 20, WARM, 5); shake = .15; }, i * 260); break;
    case 'phase': { const f = F(e.i); swapBot(e.i, bossLook(f)); say(f.r.name, 'Phase 2', 2000); snd.play('roar'); shake = .5; ringFx(e.x, 1.4, '#ffd0a0', 6, .8); burst(e.x, 1.4, 90, '#ffb060', 9); flash.color.set('#fff'); flash.position.set(e.x, 2, 2); flash.intensity = 60; hud[e.i].name.textContent = f.r.name; hud[e.i].pic.src = UI.bossPic(f.id); hud[e.i].pips?.children[0]?.classList.add('gone'); shown[e.i] = lag[e.i] = 0; break; }
    case 'dodge': snd.play('dodge'); for (let i = 0; i < 3; i++) puff(e.x, .15 + i * .1, '#c8c4bc', .7, .4); break;
    case 'escape': note(e.i, 'Escaped'); break;
    case 'jump': puff(e.x, .1, '#c8c4bc', .6, .35); break;
    case 'land': snd.play('land'); shake = Math.max(shake, .09); for (let i = 0; i < 5; i++) puff(e.x + (i - 2) * .25, .15, '#b8b0a4', .9, .55, (i - 2) * .6, .3); burst(e.x, .1, 10, WARM, 3, { dir: 1.57, spread: 2.5 }); break;
    case 'ko': if (!e.end) { note(e.i, 'Down'); snd.play('land'); break; } snd.play('ko'); slow = .22; hype = 1; say('K.O.', '', 1700); break;
    case 'time': snd.play('bell', { n: 3 }); say('Time', '', 1500); break;
  }
}

// ---------- input ----------
const KEYS = [{ KeyA: 'left', KeyD: 'right', KeyW: 'jump', Space: 'jump', KeyS: 'dodge', ShiftLeft: 'dodge', Mouse0: 'punch', Mouse2: 'block', KeyF: 'kick', KeyQ: 'block', Digit1: 'a1', Digit2: 'a2', Digit3: 'a3' }, { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'jump', ArrowDown: 'dodge', KeyK: 'punch', KeyL: 'kick', KeyJ: 'block', KeyI: 'a1', KeyO: 'a2', KeyP: 'a3' }];
const CAPS = { p1: { dodge: 'S', block: 'R-click', a1: '1', a2: '2', a3: '3' }, p2: { dodge: '↓', block: 'J', a1: 'I', a2: 'O', a3: 'P' } };
const keys = new Set(), touch = new Set(), tapped = new Set();   // tapped keeps very quick presses for one step
const typing = () => phase === 'fight' || phase === 'intro';
addEventListener('keydown', e => { if (e.code === 'Escape') { if (typing()) setPaused($('pause').hidden); return; } if (!typing() || paused || e.ctrlKey || e.metaKey || e.altKey) return; if (KEYS.some(k => k[e.code])) { e.preventDefault(); if (!e.repeat) { keys.add(e.code); tapped.add(e.code); } } });
// Mouse: left button punches, right button blocks while held. A tap on a touch screen also sends mouse events, so skip those.
let pointer = 'mouse'; addEventListener('pointerdown', e => { pointer = e.pointerType; }, true);
addEventListener('mousedown', e => { if (!typing() || paused || pointer !== 'mouse' || e.target.closest('button')) return; const c = 'Mouse' + (e.button === 0 && e.ctrlKey ? 2 : e.button); if (KEYS[0][c]) { e.preventDefault(); $('view').focus(); keys.add(c); tapped.add(c); } });
addEventListener('mouseup', e => { keys.delete('Mouse' + e.button); if (e.button === 0 && e.ctrlKey) keys.delete('Mouse2'); });
addEventListener('contextmenu', e => { if (typing()) e.preventDefault(); });
// No accidental zoom, anywhere. iPhones ignore the page's own no-zoom setting, so the gestures are stopped here as well.
// During a fight every touch belongs to the game. In menus only the second tap of a quick pair is caught, and it still counts as a press.
{ const stop = e => { if (e.cancelable) e.preventDefault(); }, hot = { passive: false, capture: true }; let lastTap = 0;
  for (const t of ['gesturestart', 'gesturechange', 'gestureend', 'dblclick']) document.addEventListener(t, stop, hot);
  document.addEventListener('touchmove', e => { if (e.touches.length > 1 || typing()) stop(e); }, hot);
  document.addEventListener('touchstart', e => { if (e.touches.length > 1 && !typing()) stop(e); if (typing() && !paused && !e.target.closest('.pop')) { stop(e); if (e.target.closest('#pausebtn')) setPaused(true); } }, hot);
  document.addEventListener('touchend', e => { const now = e.timeStamp, quick = now - lastTap < 500; lastTap = now; if (!quick || typing() && !paused || e.target.closest('input,select,summary')) return; const b = e.target.closest('button,[data-act],a'), t = e.changedTouches[0]; if (!b) return stop(e); if (e.cancelable && document.elementFromPoint(t.clientX, t.clientY)?.closest('button,[data-act],a') === b) { stop(e); b.click(); } }, hot);
  addEventListener('wheel', e => { if (e.ctrlKey) stop(e); }, { passive: false }); addEventListener('keydown', e => { if (typing() && (e.ctrlKey || e.metaKey) && ['Equal', 'Minus', 'Digit0'].includes(e.code)) stop(e); });
}
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); touch.clear(); if (typing() && M?.kind !== 'net') setPaused(true); });
document.addEventListener('visibilitychange', () => { if (document.hidden && typing() && M?.kind !== 'net') setPaused(true); });
// Touch: put a thumb anywhere on the left and the stick appears under it, as in Elemental Arena, and round buttons under the right.
addEventListener('pointerdown', e => { if (e.pointerType === 'touch') asTouch(); }, true);
document.querySelectorAll('#pad button').forEach(b => { const n = b.dataset.b, off = () => { touch.delete(n); b.classList.remove('down'); }; b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { /* fine */ } touch.add(n); tapped.add('touch' + n); b.classList.add('down'); }); for (const x of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(x, off); b.addEventListener('contextmenu', e => e.preventDefault()); });
const stick = $('stick'), base = stick.firstElementChild, knob = base.querySelector('i'); let grip = null;
function push(dx, dy) { const R = base.offsetWidth / 2 || 60, l = Math.hypot(dx, dy) / R, k = l > 1 ? 1 / l : 1, on = { left: dx < -.2 * R, right: dx > .2 * R }; knob.style.transform = `translate(${dx * k * .6}px,${dy * k * .6}px)`; for (const n in on) if (on[n]) { if (!touch.has(n)) { touch.add(n); tapped.add('touch' + n); } } else touch.delete(n); }
const letGo = () => { grip = null; push(0, 0); base.style.cssText = ''; };
stick.addEventListener('pointerdown', e => { if (grip) return; e.preventDefault(); try { stick.setPointerCapture(e.pointerId); } catch { /* fine */ } const r = stick.getBoundingClientRect(), R = base.offsetWidth / 2, x = clampN(e.clientX - r.left, R + 6, Math.max(R + 6, r.width - R - 6)), y = clampN(e.clientY - r.top, R + 6, Math.max(R + 6, r.height - R - 6)); grip = { id: e.pointerId, x: x + r.left, y: y + r.top }; base.style.cssText = `left:${x - R}px;top:${y - R}px;bottom:auto`; push(e.clientX - grip.x, e.clientY - grip.y); });
stick.addEventListener('pointermove', e => { if (grip?.id === e.pointerId) push(e.clientX - grip.x, e.clientY - grip.y); }); for (const x of ['pointerup', 'pointercancel', 'lostpointercapture']) stick.addEventListener(x, e => { if (grip?.id === e.pointerId) letGo(); });
async function fullscreen() { try { if (document.fullscreenElement) return await document.exitFullscreen(); await document.documentElement.requestFullscreen(); await screen.orientation?.lock?.('landscape'); } catch { /* not offered on this phone */ } }
function readPlayer(k) {                             // k: 0 for player 1's keys, 1 for player 2's
  const o = {}, alone = !M?.players.some(p => p.ctl === 'p2');
  KEYS.forEach((map, n) => { if (alone || n === k) for (const c in map) if (keys.has(c) || tapped.has(c)) o[map[c]] = true; });
  if (k === 0) for (const n of ['left', 'right', 'block', ...BUTTONS]) if (touch.has(n) && (n !== 'punch' || Math.floor(T * 60) % 12 < 6) || tapped.has('touch' + n)) o[n] = true;   // holding punch keeps punching
  let g; try { g = [...(navigator.getGamepads?.() || [])].filter(Boolean)[k]; } catch { /* blocked */ }
  if (g) { const b = n => g.buttons[n]?.pressed, ax = g.axes[0] || 0; if (b(14) || ax < -.4) o.left = true; if (b(15) || ax > .4) o.right = true; if (b(0) || b(12)) o.jump = true; if (b(2)) o.punch = true; if (b(1)) o.kick = true; if (b(5)) o.dodge = true; if (b(3)) o.a1 = true; if (b(4)) o.a2 = true; if (b(6)) o.block = true; if (b(7)) o.a3 = true; }
  return o;
}

// ---------- online ----------
const lobby = { them: null, mode: '1v1', msg: '' }, guest = { held: {}, taps: {}, last: 0, go: 0 }; let sendAt = 0;
const card = () => { const w = UI.who(S.pick.p[0]); if (w.custom) { const { pic, ...c } = tidy(w.custom); return { custom: c }; } return { id: w.id, skin: w.look.skin || '', gear: w.look.gear || '' }; };
/** A friend's robot goes through the same check as our own saves, so only robots this game could make get in. */
function trust(c) {
  if (!c || typeof c !== 'object') return null; const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  if (own(ROBOTS, c.id)) return { id: c.id, look: { id: c.id, skin: own(SKINS, c.skin) ? c.skin : undefined, gear: own(GEAR, c.gear) && c.gear !== 'none' ? c.gear : undefined }, name: ROBOTS[c.id].name, pic: UI.bossPic(c.id) };
  if (!c.custom) return null; const b = tidy(c.custom); delete b.pic; return { id: 'custom', look: lookFor(b), name: b.name, custom: b, pic: UI.face(b) };
}
function hear(p) {
  const t = trust(p.me), was = JSON.stringify(lobby.them); if (t) lobby.them = t; if (phase === 'menu' && UI.current() === 'online' && JSON.stringify(lobby.them) !== was) UI.draw();
  if (net.host) { if (p.in) { const o = N.readInput(p.in); guest.held = o; for (const b of BUTTONS) if (o[b]) guest.taps[b] = true; } return; }
  const g = p.go; if (g && g.n !== guest.go && lobby.them && MAPS[g.map] && LEVELS[g.level]) { guest.go = g.n; const me = { ...plan('vs').players[0] }, boss = BOSSES[g.boss] ? g.boss : null; const host = { ...lobby.them, ctl: 'net', team: 0 }; me.ctl = 'p1'; me.team = boss ? 0 : 1; const players = [host, me]; if (boss) players.push({ id: boss, boss, party: 2, team: 1, ctl: 'boss', look: UI.bossLook(BOSSES[boss].phases[0]) }); startMatch({ kind: 'net', guest: true, boss, map: g.map, level: g.level, players }); }
  if (p.w && M?.guest && !startMatch.on) applyWorld(p.w);
}
function applyWorld(d) {
  if (d.g !== guest.go) return; if (d.r > round && phase !== 'over') { if (Array.isArray(d.ws)) wins = d.ws.map(Number); round = d.r; startRound(); }
  const old = W.f.map(f => [f.x, f.y]); N.readWorld(W, d, (f, ph) => { const r = BOSSES[f.boss].phases[ph] || BOSSES[f.boss].phases[1]; f.phase = ph; f.r = r; f.id = r.id; f.size = r.size; f.max = Math.round(r.hp * PARTY.hp[1]); }).forEach(e => { try { onEvent(e); } catch { /* skip a bad event */ } });
  if (phase === 'intro' && d.p === 'fight') { phase = 'fight'; say('Fight', '', 700); snd.play('bell'); } if (d.p === 'over' && phase !== 'over' && !W.live) { if (W.winner != null && !M.boss) wins = d.ws.map((n, i) => i === W.winner ? n - 1 : n); round = 99; endRound(); }
}
const code = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ'[Math.floor(Math.random() * 23)]).join('');
async function join(c, host) {
  if (!/^[A-Z]{5}$/.test(c)) { lobby.msg = 'A game code is five letters.'; return UI.draw(); }
  lobby.msg = 'Connecting…'; lobby.them = null; guest.go = 0; UI.draw();
  try { await N.open(c.toLowerCase(), host, hear, left); net.code = c; N.send({ me: card() }); lobby.msg = ''; } catch (e) { lobby.msg = e.code === 'not_permitted' || e.code === 'not_granted' ? 'You need permission on this page to play online. Ask its owner to share it with you.' : e.message || 'Could not connect. Try again.'; }
  UI.draw();
}
function left() { lobby.them = null; if (M?.kind === 'net') { toast('Your friend left the game.'); toMenu(); } else if (UI.current() === 'online') UI.draw(); }
async function leave() { await N.close(); lobby.them = null; if (M?.kind === 'net') toMenu(); else if (UI.current() === 'online') UI.draw(); }
let sendEv = [];
function sync(now) {
  if (!net.on || M?.kind !== 'net' || startMatch.on) return; if (now - sendAt < 45) return; sendAt = now;
  if (net.host) { N.send({ w: N.packWorld(W, sendEv, { g: guest.go, r: round, p: phase, ws: wins }) }); sendEv = []; } else { N.send({ in: N.packInput(readPlayer(0)) }); tapped.clear(); }
}

// ---------- on-screen display ----------
function buildHud() {
  const top = $('top'); top.textContent = ''; hud = []; const boss = M.boss;
  M.players.forEach((p, i) => {
    const f = W.f[i], isBoss = p.ctl === 'boss', el = document.createElement('div'), caps = CAPS[p.ctl]; el.className = 'card' + (isBoss ? ' bossbar' : boss ? ' mate m' + i : p.team ? ' right' : '');
    el.innerHTML = `<img class="pic" alt=""><div class="main"><div class="line"><span class="name"></span><span class="wins"></span><span class="pct">100%</span></div><div class="bar"><i class="lag"></i><i class="hp"></i><i class="sh"></i></div><div class="abil"></div><div class="fx"></div></div><div class="combo"></div><div class="note"></div>`;
    const q = s => el.querySelector(s); q('.pic').src = isBoss ? UI.bossPic(f.id) : p.pic; q('.name').textContent = f.r.name; const h = { el, pic: q('.pic'), name: q('.name'), wins: q('.wins'), pct: q('.pct'), hp: q('.hp'), lag: q('.lag'), bar: q('.bar'), sh: q('.sh'), fx: q('.fx'), combo: q('.combo'), note: q('.note'), chips: [] };
    if (isBoss) { h.pips = h.wins; h.wins.innerHTML = '<i class="won"></i><i class="won"></i>'; }
    if (!isBoss) for (const [id, key] of [...f.r.abilities.map((id, n) => [id, 'a' + (n + 1)]), ['dodge', 'dodge'], ['guard', 'block']]) { const d = document.createElement('div'); d.className = 'chip'; d.innerHTML = `${UI.icon(id)}<u></u><s></s>${caps && !thumbs ? `<kbd>${caps[key]}</kbd>` : ''}`; d.title = ABILITIES[id]?.name || (id === 'dodge' ? 'Dodge' : 'Block'); q('.abil').append(d); h.chips.push({ d, id, u: d.querySelector('u'), s: d.querySelector('s') }); }
    if (mine(i)) { const g = document.createElement('div'); g.className = 'guide'; g.innerHTML = '<i></i>'.repeat(8); q('.main').append(g); h.guide = g; }
    top.append(el); hud[i] = h; if (!boss && i === 0) { const c = document.createElement('div'); c.id = 'clock'; c.textContent = '99'; top.append(c); }
  });
  const me = W.f[M.players.findIndex(p => p.ctl === 'p1')]; document.querySelectorAll('#pad [data-b^=a]').forEach((b, n) => { const id = me.r.abilities[n]; b.hidden = !id; if (id) { b.innerHTML = UI.icon(id); b.setAttribute('aria-label', ABILITIES[id].name); } }); const mineHud = hud[W.f.indexOf(me)]; mineHud?.chips.forEach((c, n) => { const b = document.querySelector(`#pad [data-b=${c.id === 'guard' ? 'block' : c.id === 'dodge' ? 'dodge' : 'a' + (n + 1)}]`); b.querySelectorAll('s').forEach(x => x.remove()); c.b2 = b; b.classList.remove('wait', 'pop1'); b.style.setProperty('--p', 0); c.s2 = b.appendChild(document.createElement('s')); });
}
const drawWins = () => { if (!M.boss) hud.forEach((h, i) => { h.wins.innerHTML = [0, 1].map(n => `<i class="${wins[i] > n ? 'won' : ''}"></i>`).join(''); }); };
const FXN = { burn: 'Burning:bad', slow: 'Slowed:bad', root: 'Stuck:bad', weak: 'Armor melted:bad', magnet: 'Pulled:bad', deflect: 'Deflecting:good', barrier: 'Barrier:good', stance: 'Iron stance:good', repair: 'Repairing:good', overclock: 'Overclocked:good', surge: 'Next hit +70%:good', siphon: 'Draining:good' };
function tickHud(dt) {
  W.f.forEach((f, i) => {
    const h = hud[i]; if (!h) return; const v = Math.max(0, f.hp / f.max); shown[i] = lerp(shown[i], v, damp(f.state === 'change' ? 3 : 22, dt)); lag[i] = ['hit', 'kneel', 'launch'].includes(f.state) ? lag[i] : lerp(lag[i], v, damp(4, dt));
    h.hp.style.transform = `scaleX(${shown[i]})`; h.lag.style.transform = `scaleX(${Math.max(lag[i], shown[i])})`; const pc = v > 0 ? Math.max(1, Math.round(v * 100)) : 0; if (h.p !== pc) { h.p = pc; h.pct.textContent = pc + '%'; h.bar.classList.toggle('low', pc <= 25); }
    h.chips.forEach((c, n) => { const guard = c.id === 'guard', dod = c.id === 'dodge', cd = guard ? 0 : dod ? f.dodgeCd : f.cds[n], max = dod ? f.mod.dodge || RULES.dodgeCd : guard ? 1 : abilityOf(f, c.id).cd * (f.mod.cool || 1), off = !guard && !dod && f.silenced > 0, left = off ? Math.ceil(f.silenced / 60) : Math.ceil(cd / 60), k = guard ? 1 - f.guard / f.guardMax : off ? 1 : Math.min(1, cd / max); c.u.style.transform = `scaleY(${k})`; if (c.b2) { c.b2.style.setProperty('--p', k.toFixed(3)); const w = left > 0; if (w !== c.b2.classList.contains('wait')) { c.b2.classList.toggle('wait', w); c.b2.classList.toggle('pop1', !w); } } const key = (off ? 'x' : '') + left; if (c.key !== key) { c.key = key; c.d.className = 'chip' + (off ? ' off' : cd > 0 ? '' : ' ready'); c.s.textContent = left > 0 ? left : ''; if (c.s2) c.s2.textContent = c.s.textContent; } });
    if (h.sv !== f.shield) { h.sv = f.shield; h.sh.style.transform = `scaleX(${Math.min(1, f.shield / f.max * 2)})`; } const tags = Object.entries(FXN).filter(([k]) => f.fx[k] > 0).map(([k, t]) => t).join('|'); if (h.tags !== tags) { h.tags = tags; h.fx.innerHTML = tags ? tags.split('|').map(t => { const [a, b] = t.split(':'); return `<span class="${b}">${a}</span>`; }).join('') : ''; }
    if (h.guide) { const at = nextInCombo(W, f) ? f.link + 1 : 0; if (h.g !== at) { h.g = at; [...h.guide.children].forEach((e, n) => { e.className = n < at ? 'done' : ''; }); } }
  });
  const c = $('clock'), s = Math.max(0, Math.ceil(W.clock / 60)); if (c && hud.s !== s) { hud.s = s; c.textContent = s; }
}

/** Takes a portrait of any of your robots that needs a new one, for the menus. */
let snapT; function snapBuilds() {
  clearTimeout(snapT); snapT = setTimeout(async () => {
    const c0 = S.builds.find(b => !b.pic); if (!c0 || phase !== 'menu' || startMatch.on) return;
    try {
      const l = lookFor(c0), before = JSON.stringify(c0); await Promise.all(modelsFor(l).map(loadModel)); if (phase !== 'menu' || startMatch.on || !S.builds.includes(c0) || JSON.stringify(c0) !== before) return snapBuilds();
      const s = new THREE.Scene(), r = new Robot(l), c = new THREE.PerspectiveCamera(24, camera.aspect, .1, 50), k = document.createElement('canvas'), f = dummy(0, 1), bg = new THREE.Color(l.colors.a).lerp(new THREE.Color('#10151d'), .72); s.environment = scene.environment; s.background = bg;
      const A = new THREE.DirectionalLight('#fff0dc', 3.6), B = new THREE.DirectionalLight('#6fa8ff', 5); A.position.set(3, 4.5, 5); B.position.set(-4, 3, -3); s.add(A, B, r.root); for (let i = 0; i < 50; i++) r.update(f, null, .03); r.root.rotation.y = -.8; r.mats.forEach(m => m.envMapIntensity = 1.3); c.position.set(0, 1.6, 3.4); c.lookAt(0, 1.45, 0);
      renderer.render(s, c); const H = renderer.domElement.height, w = Math.min(renderer.domElement.width, H * .8), g = k.getContext('2d'); k.width = 168; k.height = 208; g.drawImage(renderer.domElement, (renderer.domElement.width - w) / 2, 0, w, H, 0, 0, 168, 208); c0.pic = k.toDataURL('image/jpeg', .8); r.dispose(); save(); if (phase === 'menu') UI.draw(); snapBuilds();
    } catch { /* the portrait is only decoration */ }
  }, 450);
}

// ---------- menu stage ----------
let turnBack = false;
UI.init({
  muted: () => $('mute').getAttribute('aria-pressed') === 'true', touch: () => document.documentElement.classList.contains('touch'), quality: () => { try { return localStorage.getItem('rf-quality') || 'auto'; } catch { return 'auto'; } }, setQuality, full: document.documentElement.requestFullscreen ? fullscreen : null, mute, toast, alts: ALTS, sound: k => { snd.startAudio(); snd.play(k); },
  stage(looks, how, map, back) { if (startMatch.on || phase !== 'menu') return; layout = how; turnBack = !!back; setMap(map).catch(() => {}); setBots(looks).catch(() => toast('A model could not load. Check your connection.')); },
  start(kind) { if (kind === 'net') { const m = plan('net'); guest.go = Date.now() % 1e9; N.send({ go: { n: guest.go, map: m.map, level: m.level, boss: m.boss || null } }); startMatch(m); } else { if (kind === 'run') Object.assign(run, { n: 0, hp: 1 }); startMatch(plan(kind)); } },
  lobby: () => lobby, host: () => join(code(), true), join: c => join(c, false), leave, announce: () => { if (net.on) N.send({ me: card() }); }, snap: snapBuilds,
});
$('again').addEventListener('click', () => { if (M.kind === 'run') return startMatch(plan('run')); if (M.kind === 'net') { guest.go = (guest.go + 1) % 1e9; N.send({ go: { n: guest.go, map: M.map, level: M.level, boss: M.boss || null } }); } startMatch(M); });
$('resume').addEventListener('click', () => setPaused(false)); $('pausebtn').addEventListener('click', () => setPaused(true)); document.querySelectorAll('.tomenu').forEach(b => b.addEventListener('click', toMenu));
function mute() { const m = $('mute').getAttribute('aria-pressed') !== 'true'; $('mute').setAttribute('aria-pressed', m); $('mute').textContent = m ? 'Sound off' : 'Sound on'; snd.setMuted(m); }
$('mute').addEventListener('click', mute);

// ---------- camera ----------
const cam = { x: 0, y: 1.6, z: 9, ty: 1.15, sx: 0, sy: 0 };
function tickCamera(dt) {
  const menu = phase === 'menu', tan = Math.tan(camera.fov * Math.PI / 360), wide = camera.aspect > 1; let x, y, z, ty, sx = 0, sy = 0;
  if (menu) {
    const big = layout === 'boss'; z = layout === 'duel' ? Math.max(6.4, (wide ? 6.2 : 4.6) / 2 / tan / camera.aspect) : big ? Math.max(9.5, (wide ? 7.5 : 5.4) / 2 / tan / camera.aspect) : 6.4; if (!wide) z = Math.max(z, layout === 'boss' ? 0 : 8); x = Math.sin(T * .22) * .3; y = 1.35; ty = big ? 1.3 : 1.02;
    if (layout === 'work') { z = 7; if (wide) sx = -.1; else { sy = .27; z = 11.5; } } else if (layout === 'solo') { if (wide) sx = -.24; else sy = .24; } else if (layout === 'duel') sy = wide ? .12 : .2; else sy = wide ? .06 : .2;
  } else {
    const F = W.f.filter(f => f.state !== 'ko' || !W.live), xs = F.map(f => f.gone ? 0 : f.x), pad = f => (f.boss && camera.aspect < 1 ? .8 : .5) * f.size, L = Math.min(...F.map((f, i) => xs[i] - pad(f))), Rr = Math.max(...F.map((f, i) => xs[i] + pad(f))), hi = Math.max(...F.map(f => f.y)), tall = Math.max(...F.map(f => 2.15 * f.size + (f.boss ? f.y : 0)));
    x = (L + Rr) / 2; z = Math.max(6.6, (Rr - L + (camera.aspect < 1 ? 1 : 1.9)) / 2 / tan / camera.aspect, (tall + 1.5) / 2 / tan * 1.04); z = Math.min(z, 26); const h = Math.max(0, tall - 2.3);
    y = 1.55 + hi * .35 + (z - 7) * .05 + h * .22; ty = 1.2 + hi * .4 + h * .42; z *= 1 - punchIn * .13;
  }
  const k = damp(menu ? 5 : 8, dt); for (const [n, v] of Object.entries({ x, y, z, ty, sx, sy })) cam[n] = lerp(cam[n], v, k);
  const s = calm ? 0 : shake; camera.position.set(cam.x + (Math.random() - .5) * s, cam.y + (Math.random() - .5) * s, cam.z); camera.lookAt(cam.x * (menu ? .4 : 1) + (Math.random() - .5) * s * .5, cam.ty, 0);
  const w = innerWidth, h = innerHeight; camera.setViewOffset(w, h, cam.sx * w, cam.sy * h, w, h);
}

// ---------- main loop ----------
let last = performance.now(), acc = 0, frames = 0, spent = 0;
const root = Array.from({ length: 4 }, () => new THREE.Vector3()), tip = Array.from({ length: 4 }, () => new THREE.Vector3()), hand = new THREE.Vector3();
const swinging = f => f.state === 'attack' && f.move && f.t >= f.move.startup * .5 && f.t < f.move.startup + 7 || f.state === 'ability' && ABILITIES[f.ab]?.hits && !ABILITIES[f.ab].ray && f.ab !== 'flame' && f.t > ABILITIES[f.ab].hits[0].at - 6 && f.t < ABILITIES[f.ab].hits[0].at + 22;
const dummy = (x, face, size = 1) => ({ x, y: 0, face, state: 'idle', t: 0, vx: 0, vy: 0, rage: 0, silenced: 0, walk: 0, hitN: 0, size, r: { sword: false } });
/** Test range: no clock, fast recharge, and the target patches itself up. */
function testRange() { const [f, o] = W.f; W.clock = 99 * 60; f.cds = f.cds.map(c => Math.max(0, c - 5)); f.dodgeCd = Math.max(0, f.dodgeCd - 4); f.hp = f.max; if (o.hp < o.max * .2 || o.hp < o.max && W.frame - (o.lastHit || 0) > 100) { o.hp = o.max; W.f[0].dealt = 0; } }
function advance(dt) {
  T += dt; clock.value = T; slow = lerp(slow, 1, damp(slow < .5 ? .9 : 3, dt)); const sdt = dt * slow;
  if (phase === 'menu') {
    bots.forEach((r, i) => { if (!r.root) return; const solo = layout === 'solo' || layout === 'work', x = solo ? 0 : layout === 'boss' ? (i ? 1.35 : -1.5) : (i ? 1 : -1) * (camera.aspect > 1 ? 1.25 : .85), f = dummy(x, i && layout === 'duel' ? -1 : 1, r.size); r.update(f, null, dt); if (solo) { r.spinT = (r.spinT ?? 0) + dt; r.root.rotation.y = (turnBack ? Math.PI - .6 : -.75) + Math.sin(r.spinT * .5) * .5; } else if (layout === 'boss') r.root.rotation.y = -.9 - i * .15; });
    trails.forEach(t => t.tick(false)); waveM.forEach(m => m.visible = false); marks.forEach(m => m.visible = false); stars.forEach(m => m.visible = false); beamG.visible = holeG.visible = false;
    arena?.update?.(T, dt, 0); tickFx(dt); tickCamera(dt); tapped.clear(); return;
  }
  const g = M.guest;
  if (phase === 'intro' && !g && (wait -= dt) <= 0) { phase = 'fight'; say('Fight', '', 700); snd.play('bell'); }
  if (phase === 'fight' && !g) {
    acc += sdt; let guard = 6;
    while (acc >= 1 / 60 && guard--) {
      acc -= 1 / 60; prev = W.f.map(f => [f.x, f.y]);
      const inp = W.f.map((f, i) => { const c = M.players[i].ctl; if (brains[i]) return brains[i](W, i); if (c === 'dummy') return {}; if (c === 'net') { const o = { ...guest.held }; for (const b in guest.taps) { o[b] = true; f.prev[b] = false; } guest.taps = {}; if (N.quiet() > 3000) return {}; return o; } return readPlayer(c === 'p2' ? 1 : 0); });
      tapped.clear(); if (M.kind === 'test') testRange(); const ev = step(W, inp); if (net.on) sendEv.push(...ev.map(e => ({ ...e }))); [...ev].forEach(e => onEvent(e)); if (!W.live && !W.done) { W.done = true; wait = 2.6; }
    }
    if (guard < 0) acc = 0;
    if (W.done) { wait -= dt; if (wait < 1.7) W.f.forEach(f => { if (f.team === W.winner && f.state === 'idle' && f.y === 0) f.state = 'win'; }); if (wait <= 0) endRound(); }
  } else if (g && phase === 'fight') { W.f.forEach(f => { f.t += dt * 60; }); acc = 0; } else { acc = 0; prev = W.f.map(f => [f.x, f.y]); }
  const k = Math.min(1, acc * 60), hold = W.stop > 0;
  W.f.forEach((f, i) => {
    const r = bots[i]; if (!r) return; let x, y; if (g) { const p = prev[i] ??= [f.x, f.y], q = damp(26, dt); if (Math.abs(p[0] - f.x) > 2.5) p[0] = f.x; p[0] = x = lerp(p[0], f.x, q); p[1] = y = lerp(p[1], f.y, q); if (f.state === 'idle') f.walk += Math.abs(f.vx) * dt * 60; } else { x = hold ? f.x : lerp(prev[i][0], f.x, k); y = hold ? f.y : lerp(prev[i][1], f.y, k); }
    if (f.state === 'held') { const h = W.f.find(q => q.state === 'ability' && (q.ab === 'verdict' || q.ab === 'vanish')); if (h) { bots[h.i].tip(hand, 'L'); x = hand.x; y = Math.max(0, hand.y - 1.45); } }
    r.update(f, W, hold ? sdt * .25 : sdt, x, y); r.root.updateMatrixWorld(true);
    const left = f.state === 'attack' && !f.r.sword && [0, 3].includes(f.move?.step), foot = f.state === 'attack' && f.move && f.move.kind !== 'punch', side = left ? 'L' : 'R';
    if (foot) { const q = f.face > 0 ? 'L' : 'R'; r.b['foot' + q].localToWorld(tip[i].set(.08, -.05, 0)); r.b['shin' + q].localToWorld(root[i].set(0, -.15, 0)); } else { r.tip(tip[i], side); r.b['fore' + side].localToWorld(root[i].set(0, f.r.sword ? -.3 : -.12, 0)); }
    trails[i].c.set(f.boss ? WARM : sparkOf(i)); trails[i].tick(swinging(f), root[i], tip[i]);
    if (f.hp / f.max < .3 && Math.random() < dt * 5) { puff(f.x - f.face * .1, 1.35 * f.size + f.y, '#3a3838', .6 * f.size, 1.1, (Math.random() - .5) * .3, .9, false, -.15); if (Math.random() < .4) burst(f.x, 1.2 * f.size + f.y, 6, WARM, 2.6); }
    if (f.rage > 0 && Math.random() < dt * 40) burst(f.x + (Math.random() - .5) * .6 * f.size, .3 + Math.random() * 1.3 * f.size, 1, '#ff6a2a', 1.2, { g: -4, long: .7 });
    if (f.silenced > 0 && Math.random() < dt * 9) burst(f.x, .7 + Math.random() * .9, 4, EL, 2.2);
    if (f.state === 'ability' && f.ab === 'epunch' && f.t < 22) burst(tip[i].x, tip[i].y, 2, EL, 2); if (f.state === 'ability' && ['beam', 'hole', 'roar'].includes(f.ab) && f.t < ABILITIES[f.ab].at) burst(f.x + f.face * .3 * f.size, 1.5 * f.size * .8, 2, '#a080ff', 3, { g: 0 });
  });
  for (let i = W.f.length; i < trails.length; i++) trails[i].tick(false);
  waveM.forEach((m, i) => { const v = W.waves[i]; m.visible = !!v; if (v) { m.position.set(v.x, -.04 + Math.random() * .05, 0); m.scale.set(v.dir * (v.big ? 1.5 : 1), v.big ? 1.6 : 1, 1); if (Math.random() < .5) puff(v.x, .15, '#b8a48c', .7, .4); } });
  bossFx(sdt); arena?.update?.(T, dt, hype); tickFx(sdt); tickCamera(dt); tickHud(dt);
}
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - last) / 1000, dt = Math.min(.05, raw); last = now;
  if (!paused) advance(dt); sync(now); draw(); if (phase !== 'menu' && !paused) pace(raw);
}
// A hidden tab stops drawing. When we host an online fight, keep it going for the other player.
setInterval(() => { if (document.hidden && net.on && M?.kind === 'net') { const now = performance.now(), dt = Math.min(.25, (now - last) / 1000); last = now; for (let t = dt; t > 0; t -= .05) advance(Math.min(.05, t)); sync(now); } }, 100);

try { await Promise.race([document.fonts.load('800 40px "Saira Extra Condensed"'), new Promise(r => setTimeout(r, 1500))]); } catch { /* fallback font */ }
resize(); document.body.className = 'menu'; UI.show('home', false);
connect().then(() => { if (phase === 'menu') UI.draw(); snapBuilds(); });
if (new URLSearchParams(location.search).has('test')) window.game = { renderer, advance, render: draw, scene, camera, warm, setQuality, get tier() { return tier; }, set tier(t) { tier = t; resize(); }, get W() { return W; }, get M() { return M; }, get bots() { return bots; }, get phase() { return phase; }, S, UI, plan, startMatch, toMenu, onEvent, brain: (i, l) => { brains[i] = makeBot(l); }, cam, get ready() { return !!arena && bots.length > 0 && $('busy').hidden; } };
else requestAnimationFrame(frame);
