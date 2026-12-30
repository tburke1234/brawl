// Mushroom Hunt: a cheerful forest that stops being cheerful after the third mushroom.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const $ = id => document.getElementById(id);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
let seed = 11;
const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };

// ---------- scene ----------
const EDGE = 27, NIGHT_AFTER = 3, TOTAL = 5;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
renderer.xr.setFoveation(1);
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color();
scene.fog = new THREE.FogExp2(0, .02);
const camera = new THREE.PerspectiveCamera(72, 1, .05, 120);
camera.rotation.order = 'YXZ';
camera.position.y = 1.65;
const rig = new THREE.Group(); // moves the player; the headset moves the camera inside it
rig.add(camera); scene.add(rig);
const resize = () => { if (renderer.xr.isPresenting) return; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); };
addEventListener('resize', resize); resize();

const hemi = new THREE.HemisphereLight(0xffffff, 0x4c7a35, 1);
const sun = new THREE.DirectionalLight(0xfff0cf, 1); sun.position.set(6, 12, 4);
const torch = new THREE.SpotLight(0xffe6bd, 0, 26, .50, .65, 1.4);
const scareLight = new THREE.PointLight(0xffc9a0, 0, 4, 1.5);
scene.add(hemi, sun);
camera.add(torch, torch.target, scareLight);
torch.position.set(.15, -.2, 0); torch.target.position.set(0, 0, -6); scareLight.position.set(0, -.35, -.15);

const mat = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: .95, flatShading: true, ...more });
{
  const g = new THREE.PlaneGeometry(116, 116, 58, 58).rotateX(-Math.PI / 2), p = g.attributes.position, col = [], c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + rnd(-.6, .6), z = p.getZ(i) + rnd(-.6, .6), far = Math.max(0, Math.hypot(x, z) - EDGE - 2);
    p.setXYZ(i, x, rnd(-.05, .02) + far * .12, z); c.setHSL(.27 + rnd(0, .04), .52, rnd(.30, .37)); col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  scene.add(new THREE.Mesh(g, mat(0xffffff, { vertexColors: true })));
}
const trees = [];
while (trees.length < 150) {
  const a = rnd(0, Math.PI * 2), d = Math.sqrt(rnd(.012, 1)) * (EDGE + 9), t = { x: Math.sin(a) * d, z: Math.cos(a) * d, r: rnd(.17, .32), h: rnd(6, 10) };
  if (Math.hypot(t.x, t.z) > 4 && trees.every(o => Math.hypot(o.x - t.x, o.z - t.z) > 2.5)) trees.push(t);
}
const many = (geo, m, list, place) => {
  const mesh = new THREE.InstancedMesh(geo, m, list.length), o = new THREE.Object3D(), c = new THREE.Color();
  list.forEach((t, i) => { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); place(o, t, c); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); mesh.setColorAt(i, c); });
  mesh.frustumCulled = false; scene.add(mesh); return mesh;
};
many(new THREE.CylinderGeometry(.6, 1.15, 1, 7).translate(0, .5, 0), mat(0xffffff), trees, (o, t, c) => { o.position.set(t.x, 0, t.z); o.scale.set(t.r, t.h * .8, t.r); o.rotation.y = t.x; c.setHSL(.07, .35, .24 + (t.h % 1) * .1); });
const leaves = trees.flatMap(t => [0, 1, 2].map(k => ({ t, k })));
many(new THREE.ConeGeometry(1, 1, 7), mat(0xffffff), leaves, (o, { t, k }, c) => { o.position.set(t.x, t.h * (.42 + k * .2), t.z); o.scale.set((1.75 - k * .45), t.h * .32, (1.75 - k * .45)); o.rotation.y = t.z + k; c.setHSL(.30 + (t.h % 1) * .05, .48, .27 + k * .05); });
const tufts = Array.from({ length: 900 }, () => { const a = rnd(0, 6.283), d = Math.sqrt(rnd()) * EDGE; return { x: Math.sin(a) * d, z: Math.cos(a) * d, s: rnd(.12, .34) }; });
many(new THREE.ConeGeometry(.35, 1, 3).translate(0, .5, 0), mat(0xffffff), tufts, (o, t, c) => { o.position.set(t.x, 0, t.z); o.scale.set(t.s, t.s, t.s); o.rotation.set(rnd(-.3, .3), t.x * 9, rnd(-.3, .3)); c.setHSL(.27 + rnd(0, .05), .55, .36); });
const flowers = tufts.slice(0, 160).map(t => ({ x: t.x + .3, z: t.z - .2, s: t.s }));
many(new THREE.IcosahedronGeometry(.055, 0), mat(0xffffff), flowers, (o, t, c) => { o.position.set(t.x, .16 + t.s * .3, t.z); c.setHSL([.0, .13, .85, .6][Math.floor(rnd(0, 4))], .85, .68); });

// silly mushrooms with googly eyes
const caps = [];
const mushroom = () => {
  const g = new THREE.Group(), cap = mat(0xe2402b, { flatShading: false, roughness: .4, emissive: 0xff3a20, emissiveIntensity: 0 }); caps.push(cap);
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  add(new THREE.CylinderGeometry(.085, .12, .3, 12), mat(0xfff3da, { flatShading: false }), 0, .15, 0);
  add(new THREE.SphereGeometry(.24, 18, 10, 0, 6.283, 0, 1.6), cap, 0, .27, 0);
  for (const [a, b] of [[0, .55], [1.4, .8], [2.7, .6], [3.9, .85], [5.1, .7]]) add(new THREE.SphereGeometry(.04, 8, 6), mat(0xffffff), Math.sin(a) * Math.sin(b) * .23, .27 + Math.cos(b) * .23, Math.cos(a) * Math.sin(b) * .23);
  for (const s of [-1, 1]) { add(new THREE.SphereGeometry(.036, 10, 8), mat(0xffffff, { flatShading: false }), s * .043, .2, .092); add(new THREE.SphereGeometry(.018, 8, 6), mat(0x111111), s * .043 + .006, .195, .124); }
  scene.add(g); return g;
};
const shrooms = Array.from({ length: TOTAL }, mushroom);

// text floating in front of the player, and a black curtain for fades
const board = document.createElement('canvas'); board.width = 1024; board.height = 256;
const boardTex = new THREE.CanvasTexture(board); boardTex.colorSpace = THREE.SRGBColorSpace;
const overlay = (geo, opts, order) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false, ...opts })); m.renderOrder = order; camera.add(m); return m; };
const curtain = overlay(new THREE.SphereGeometry(.3, 12, 8), { color: 0, side: THREE.BackSide, opacity: 0 }, 900);
const hud = overlay(new THREE.PlaneGeometry(1.2, .3), { map: boardTex, opacity: 0 }, 950); hud.position.set(0, -.3, -1.5);
let hudUntil = 0;
const say = (text, secs = 4, color = '#ffffff') => {
  const c = board.getContext('2d'); c.clearRect(0, 0, 1024, 256); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 14; c.strokeStyle = '#000c'; c.fillStyle = color;
  const lines = text.split('\n'); c.font = `800 ${lines.length > 1 ? 62 : 78}px ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif`;
  lines.forEach((l, i) => { const y = 128 + (i - (lines.length - 1) / 2) * 88; c.strokeText(l, 512, y, 990); c.fillText(l, 512, y, 990); });
  boardTex.needsUpdate = true; hudUntil = now + secs;
};

// ---------- sound (all generated here except the scream) ----------
let ac, master, wind, scream, noiseBuf;
const audioOn = () => {
  if (ac) return ac.resume();
  ac = new (window.AudioContext || window.webkitAudioContext)();
  master = ac.createDynamicsCompressor(); master.connect(ac.destination);
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const n = ac.createBufferSource(), f = ac.createBiquadFilter(); n.buffer = noiseBuf; n.loop = true; f.type = 'bandpass'; f.frequency.value = 260; f.Q.value = .8;
  wind = ac.createGain(); wind.gain.value = 0; n.connect(f).connect(wind).connect(master); n.start();
  if (screamData) ac.decodeAudioData(screamData.slice(0), b => { scream = b; });
};
const tone = (f0, f1, t, vol, type = 'sine', delay = 0) => {
  if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + delay; o.type = type;
  o.frequency.setValueAtTime(f0, s); o.frequency.exponentialRampToValueAtTime(f1, s + t); g.gain.setValueAtTime(.0001, s); g.gain.linearRampToValueAtTime(vol, s + .012); g.gain.exponentialRampToValueAtTime(.0001, s + t);
  o.connect(g).connect(master); o.start(s); o.stop(s + t + .05);
};
const stepSound = (p, vol) => { // heavy crunch that comes from where he is
  if (!ac) return; const n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), pan = ac.createPanner(), s = ac.currentTime;
  n.buffer = noiseBuf; f.type = 'lowpass'; f.frequency.setValueAtTime(900, s); f.frequency.exponentialRampToValueAtTime(90, s + .22); g.gain.setValueAtTime(vol, s); g.gain.exponentialRampToValueAtTime(.001, s + .28);
  pan.panningModel = 'HRTF'; pan.refDistance = 3; pan.positionX ? (pan.positionX.value = p.x, pan.positionY.value = .2, pan.positionZ.value = p.z) : pan.setPosition(p.x, .2, p.z);
  n.connect(f).connect(g).connect(pan).connect(master); n.start(s, Math.random()); n.stop(s + .3);
};
const listen = () => {
  if (!ac) return; const L = ac.listener, p = headPos, f = camera.getWorldDirection(tmp);
  if (L.positionX) { L.positionX.value = p.x; L.positionY.value = p.y; L.positionZ.value = p.z; L.forwardX.value = f.x; L.forwardY.value = f.y; L.forwardZ.value = f.z; }
  else { L.setPosition(p.x, p.y, p.z); L.setOrientation(f.x, f.y, f.z, 0, 1, 0); }
};
const playScream = () => { if (!ac || !scream) return; const b = ac.createBufferSource(), g = ac.createGain(); b.buffer = scream; g.gain.value = 1.1; b.connect(g).connect(master); b.start(); };

// ---------- the deer ----------
const deer = { root: new THREE.Group(), speed: 0, stepAt: 0 };
deer.root.visible = false; scene.add(deer.root);
let mixer, clips = {}, current, screamData;
const act = (name, fade = .25) => {
  const a = clips[name]; if (!a || current === a) return;
  a.reset().setEffectiveWeight(1).play(); if (current && fade) a.crossFadeFrom(current, fade, false); else if (current) current.stop(); current = a;
};
const progress = {};
const showProgress = () => { const p = Object.values(progress), done = p.reduce((a, b) => a + b, 0) / Math.max(p.length, 1); $('vr').textContent = `Loading… ${Math.round(done * 100)}%`; };
const grab = async (url, size) => {
  progress[url] = 0; const r = await fetch(url); if (!r.ok) throw new Error(`${url} ${r.status}`);
  const rd = r.body.getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; progress[url] = Math.min(n / size, 1); showProgress(); }
  progress[url] = 1; return new Blob(parts).arrayBuffer();
};
const load = async () => {
  const [glb, snd] = await Promise.all([grab('./assets/deer.glb', 3.2e6), grab('./assets/wahhh.mp3', 4e4)]);
  screamData = snd;
  const gltf = await new GLTFLoader().parseAsync(glb, './assets/');
  gltf.scene.traverse(o => { if (o.isMesh) { o.frustumCulled = false; if (/eye/.test(o.material.name)) { o.material.emissiveIntensity = 1.6; o.material.emissive.set(0xffffff); } } });
  deer.root.add(gltf.scene);
  mixer = new THREE.AnimationMixer(gltf.scene);
  for (const c of gltf.animations) clips[c.name] = mixer.clipAction(c);
  clips.Jumpscare.setLoop(THREE.LoopOnce); clips.Jumpscare.clampWhenFinished = true;
  // draw him once now so the first sighting never stutters
  deer.root.visible = true; renderer.compile(scene, camera); deer.root.visible = false;
};

// ---------- game ----------
let recenter = 0, state = 'title', now = 0, stateAt = 0, night = 0, nightGoal = 0, found = 0, beatAt = 0, birdAt = 1, turned = false;
const headPos = V(), fwd = V(), tmp = V(), move = { x: 0, y: 0 }, keys = {}, touch = {};
const go = s => { state = s; stateAt = now; };
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const clear = (p, r) => trees.every(t => Math.hypot(t.x - p.x, t.z - p.z) > t.r + r);
const push = (p, r) => { for (const t of trees) { const dx = p.x - t.x, dz = p.z - t.z, d = Math.hypot(dx, dz), m = t.r * 1.1 + r; if (d < m && d > .001) { p.x += dx / d * (m - d); p.z += dz / d * (m - d); } } };
const look = () => { camera.getWorldPosition(headPos); camera.getWorldDirection(fwd); fwd.y = 0; if (fwd.lengthSq() < .001) fwd.set(0, 0, -1); fwd.normalize(); };
const start = () => {
  rig.position.set(0, 0, 0); rig.rotation.y = 0; if (!renderer.xr.isPresenting) camera.rotation.set(0, 0, 0);
  recenter = 3; found = 0; nightGoal = 0; night = Math.min(night, .4); curtain.material.opacity = 0; scareLight.intensity = 0; deer.root.visible = false; if (current) { current.stop(); current = null; }
  const spots = [[0, -4.2]]; // the first one is straight ahead so everyone gets the idea
  let tries = 0;
  while (spots.length < TOTAL && tries++ < 4000) {
    const a = Math.random() * 6.283, d = 6 + Math.random() * 11, s = [Math.sin(a) * d, Math.cos(a) * d];
    if (clear({ x: s[0], z: s[1] }, .7) && spots.every(o => Math.hypot(o[0] - s[0], o[1] - s[1]) > 5)) spots.push(s);
  }
  shrooms.forEach((m, i) => { m.position.set(spots[i][0], 0, spots[i][1]); m.visible = true; m.scale.setScalar(1); m.rotation.y = Math.atan2(-spots[i][0], -spots[i][1]); });
  go('day'); say(`Find ${TOTAL} silly mushrooms!`, 5);
};
const pick = m => {
  m.visible = false; found++;
  if (night < .5) [523, 659, 784].forEach((f, i) => tone(f, f * 1.01, .22, .16, 'triangle', i * .07)); else tone(180, 120, .5, .2, 'triangle');
  if (found === TOTAL) { nightGoal = 0; deer.root.visible = false; go('won'); say('You got away!\nPress to play again', 60, '#ffe27a'); [392, 523, 659, 784].forEach((f, i) => tone(f, f, .4, .16, 'triangle', i * .12)); return; }
  if (found === NIGHT_AFTER) { go('dark'); nightGoal = 1; hudUntil = 0; tone(320, 28, 2.2, .3, 'sawtooth'); return; }
  say(night < .5 ? `${found} of ${TOTAL}` : `${found} of ${TOTAL}...`, 2, night < .5 ? '#ffffff' : '#ff6a55');
};
const appear = () => { // stands between the trees, right where you're looking
  let best; for (let i = 0; i < 60; i++) {
    const a = Math.atan2(fwd.x, fwd.z) + (Math.random() - .5) * .7, d = 8.5 + Math.random() * 2.5, p = V(headPos.x + Math.sin(a) * d, 0, headPos.z + Math.cos(a) * d);
    if (clear(p, .8)) { best = p; if (Math.hypot(p.x, p.z) < EDGE) break; }
  }
  deer.root.position.copy(best || V(headPos.x + fwd.x * 9, 0, headPos.z + fwd.z * 9)); deer.root.scale.setScalar(1); deer.root.visible = true; act('Idle', 0); face(1); go('stalk');
};
const face = k => { const y = Math.atan2(headPos.x - deer.root.position.x, headPos.z - deer.root.position.z); let d = y - deer.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); deer.root.rotation.y += d * k; };
const jumpscare = () => {
  look(); go('scare'); hudUntil = 0;
  deer.root.position.set(headPos.x + fwd.x * 1.78, clamp(headPos.y - 1.80, -.9, .25), headPos.z + fwd.z * 1.78); face(1);
  act('Jumpscare', 0); if (current) current.time = .24;
  playScream();
  renderer.xr.getSession()?.inputSources.forEach(s => s.gamepad?.hapticActuators?.[0]?.pulse?.(1, 1200));
};
const again = () => { if ((state === 'over' || state === 'won') && now - stateAt > 1) start(); };

// ---------- controls ----------
let torchHand = null;
for (const i of [0, 1]) {
  const c = renderer.xr.getController(i); rig.add(c); c.addEventListener('selectstart', again);
  const hand = new THREE.Mesh(new THREE.CapsuleGeometry(.032, .09, 4, 10).rotateX(Math.PI / 2), mat(0xf2c9a0, { flatShading: false })); c.add(hand);
  c.addEventListener('connected', e => { c.userData.on = true; hand.visible = true; if (e.data.handedness !== 'left') { torchHand = c; c.add(torch, torch.target); torch.position.set(0, 0, -.05); } });
  c.addEventListener('disconnected', () => { c.userData.on = false; hand.visible = false; if (torchHand === c) { torchHand = null; camera.add(torch, torch.target); torch.position.set(.15, -.2, 0); } });
  hand.visible = false;
}
const hands = [0, 1].map(i => renderer.xr.getController(i));
const readXR = () => {
  move.x = move.y = 0;
  for (const s of renderer.xr.getSession()?.inputSources || []) {
    const a = s.gamepad?.axes; if (!a || a.length < 4) continue;
    if (s.handedness === 'left') { move.x = Math.abs(a[2]) > .15 ? a[2] : 0; move.y = Math.abs(a[3]) > .15 ? a[3] : 0; }
    else if (Math.abs(a[2]) > .65) { if (!turned) { turned = true; turn(-Math.sign(a[2]) * Math.PI / 6); } } else if (Math.abs(a[2]) < .3) turned = false;
  }
};
const turn = a => { camera.getWorldPosition(headPos); rig.position.sub(tmp.set(headPos.x, 0, headPos.z)).applyAxisAngle(V(0, 1, 0), a).add(tmp); rig.rotation.y += a; };
const readFlat = () => {
  move.x = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + (touch.mx || 0); move.y = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0) + (touch.my || 0);
};
addEventListener('keydown', e => { keys[e.code] = true; if (e.code === 'Space' || e.code === 'Enter') again(); }); addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
const swing = (dx, dy, k) => { camera.rotation.y -= dx * k; camera.rotation.x = clamp(camera.rotation.x - dy * k, -1.3, 1.3); };
const cv = renderer.domElement;
cv.addEventListener('pointerdown', e => {
  if (state === 'title') return; again();
  if (e.pointerType === 'mouse') { cv.requestPointerLock?.()?.catch?.(() => {}); touch.drag = true; return; }
  const left = e.clientX < innerWidth / 2; touch[e.pointerId] = { left, x: e.clientX, y: e.clientY };
});
addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse') { if (state !== 'title' && (document.pointerLockElement || touch.drag)) swing(e.movementX, e.movementY, .0024); return; }
  const t = touch[e.pointerId]; if (!t) return;
  if (t.left) { touch.mx = clamp((e.clientX - t.x) / 55, -1, 1); touch.my = clamp((e.clientY - t.y) / 55, -1, 1); } else { swing(e.clientX - t.x, e.clientY - t.y, .006); t.x = e.clientX; t.y = e.clientY; }
});
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { touch.drag = false; if (touch[e.pointerId]?.left) touch.mx = touch.my = 0; delete touch[e.pointerId]; });

// ---------- every frame ----------
const day = { sky: new THREE.Color(0x8fd3ff), hemi: 1.7, sun: 2.3, fog: .014 }, dark = { sky: new THREE.Color(0x05070c), hemi: .11, sun: .09, fog: .085 };
const tick = dt => {
  now += dt; const vr = renderer.xr.isPresenting;
  vr ? readXR() : readFlat();
  look();
  if (state === 'title') { camera.rotation.y = Math.sin(now * .08) * .5; }
  else if (state !== 'scare' && state !== 'over') {
    const len = Math.hypot(move.x, move.y); if (len > .01) {
      const k = Math.min(1, len) / len * 2.5 * dt, p = { x: headPos.x + (fwd.x * -move.y - fwd.z * move.x) * k, z: headPos.z + (fwd.z * -move.y + fwd.x * move.x) * k };
      push(p, .22); const d = Math.hypot(p.x, p.z); if (d > EDGE) { p.x *= EDGE / d; p.z *= EDGE / d; }
      rig.position.x += p.x - headPos.x; rig.position.z += p.z - headPos.z; headPos.x = p.x; headPos.z = p.z;
    }
  }
  if (vr && recenter > 0 && --recenter === 0) { // wherever they face in their room becomes "straight ahead"
    turn(Math.atan2(fwd.x, fwd.z) - Math.PI > -Math.PI ? Math.PI - Math.atan2(fwd.x, fwd.z) : -Math.PI - Math.atan2(fwd.x, fwd.z)); rig.updateMatrixWorld(true); look(); rig.position.x -= headPos.x; rig.position.z -= headPos.z;
  }
  // light
  night += clamp(nightGoal - night, -dt * .8, dt * .8); const n = night * night * (3 - 2 * night);
  scene.background.copy(day.sky).lerp(dark.sky, n); scene.fog.color.copy(scene.background); scene.fog.density = lerp(day.fog, dark.fog, n);
  hemi.intensity = lerp(day.hemi, dark.hemi, n); sun.intensity = lerp(day.sun, dark.sun, n); sun.color.setHex(n > .5 ? 0x9db8ff : 0xfff0cf);
  const torchOn = night > .9 && (state !== 'dark' || now - stateAt > 2.6);
  torch.intensity = torchOn ? 62 * (state === 'scare' ? .035 : deer.root.visible ? clamp((flat(deer.root.position, headPos) - 1) / 6, .08, 1) : 1) * (state === 'hunt' && Math.sin(now * 37) * Math.sin(now * 5.3) > .82 ? .25 : 1) : 0;
  for (const c of caps) c.emissiveIntensity = n * .55;
  if (wind) wind.gain.value = n * .22 * (1 + .5 * Math.sin(now * .7));
  if (state === 'day' && now > birdAt) { birdAt = now + .4 + Math.random() * 1.6; const f = 2200 + Math.random() * 1800; for (let i = 0; i < 3; i++) tone(f, f * (Math.random() < .5 ? 1.3 : .75), .09, .022, 'sine', i * .11); }
  // mushrooms
  if (['day', 'stalk', 'hunt'].includes(state)) for (const m of shrooms) {
    if (!m.visible) continue; m.rotation.z = Math.sin(now * 4 + m.position.x) * .12; m.scale.y = 1 + Math.sin(now * 5 + m.position.z) * .06;
    const near = flat(m.position, headPos) < .75 || (vr && hands.some(h => h.userData.on && h.getWorldPosition(tmp).distanceTo(tmp2.copy(m.position).setY(.25)) < .38));
    if (near) { pick(m); if (!['day', 'stalk', 'hunt'].includes(state)) break; }
  }
  // the deer
  const dist = flat(deer.root.position, headPos), t = now - stateAt;
  if (state === 'dark' && t > 3.4) appear();
  else if (state === 'stalk') { face(dt * 3); if (t > 4.5 || dist < 5.5) { go('hunt'); act('Walk'); say('RUN', 2, '#ff3b26'); deer.stepAt = 0; } }
  else if (state === 'hunt') {
    deer.speed = Math.min(1.35 + t * .03, 3.1); if (clips.Walk) clips.Walk.timeScale = deer.speed / 1.3; face(dt * 5);
    const p = deer.root.position, d = tmp.set(headPos.x - p.x, 0, headPos.z - p.z).normalize(); p.x += d.x * deer.speed * dt; p.z += d.z * deer.speed * dt;
    const bx = p.x, bz = p.z; push(p, .3); if (Math.abs(p.x - bx) + Math.abs(p.z - bz) > .0005) { p.x += -d.z * deer.speed * dt * .8; p.z += d.x * deer.speed * dt * .8; } // slide around trunks
    if (now > deer.stepAt) { deer.stepAt = now + .62 / deer.speed; stepSound(p, 1.1); }
    if (now > beatAt) { beatAt = now + clamp(dist / 9, .34, 1.1); tone(62, 38, .16, .55); tone(56, 34, .16, .4, 'sine', .15); }
    if (dist < 1.75) jumpscare();
  } else if (state === 'scare') {
    scareLight.intensity = 1.5 * (1 - clamp((t - 1.3) / .3, 0, 1)); if (t > 1.45) curtain.material.opacity = clamp((t - 1.45) / .12, 0, 1);
    if (t > 2.6) { deer.root.visible = false; nightGoal = 0; go('over'); say('He got you.\nPress to try again', 1e9, '#ff5a45'); }
  }
  mixer?.update(dt);
  hud.material.opacity += ((now < hudUntil ? 1 : 0) - hud.material.opacity) * Math.min(1, dt * 7);
  listen();
};
const tmp2 = V();
let last = 0;
renderer.setAnimationLoop(ms => { const dt = Math.min((ms - last) / 1000 || 0, .05); last = ms; tick(dt); renderer.render(scene, camera); });

// ---------- menu ----------
const begin = () => { audioOn(); $('menu').hidden = true; start(); };
// Headsets only, so nobody gets it spoiled on a phone or a computer. A phone in a cardboard holder doesn't count.
const canPlay = async () => { const phone = /Android|iPhone|iPod/i.test(navigator.userAgent) && !/OculusBrowser|Quest|Pico|VIVE|Wolvic/i.test(navigator.userAgent); return !phone && !!await navigator.xr?.isSessionSupported('immersive-vr').catch(() => false); };
const testing = async () => { const k = new URLSearchParams(location.search).get('test'); if (!k) return false; history.replaceState(null, '', location.pathname); const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(k.trim().toLowerCase())); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('') === 'd41ea24b553b38ee76ff947e187374d988cc1b66644ac1cef1237f9a0785909c'; };
const ready = async () => {
  const vr = await canPlay(), test = await testing();
  if (!vr && !test) { $('vr').textContent = 'VR headset only'; $('how').textContent = 'Open this page in the browser on your VR headset to play.'; $('warn').hidden = true; return; }
  shrooms.forEach((m, i) => m.position.set([-1.3, 1.2, .1, -2.6, 2.7][i], 0, [-3, -3.2, -4.4, -4.6, -4.8][i]));
  await load();
  $('vr').disabled = false; $('vr').textContent = vr ? 'Play in VR' : 'Play'; $('flat').hidden = !(vr && test);
  $('how').textContent = vr ? 'Find 5 silly mushrooms. Left stick walks, right stick turns.' : matchMedia('(pointer: coarse)').matches ? 'Find 5 silly mushrooms. Drag on the left to walk, on the right to look.' : 'Find 5 silly mushrooms. WASD to walk, mouse to look.';
  $('vr').onclick = async () => {
    if (!vr) return begin();
    audioOn();
    try {
      const s = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'] });
      s.addEventListener('end', () => { $('menu').hidden = false; state = 'title'; nightGoal = 0; deer.root.visible = false; curtain.material.opacity = 0; hudUntil = 0; rig.position.set(0, 0, 0); rig.rotation.y = 0; camera.position.set(0, 1.65, 0); setTimeout(resize, 100); });
      await renderer.xr.setSession(s); begin();
    } catch (e) { $('how').textContent = `VR didn't start: ${e.message}`; }
  };
  $('flat').onclick = begin;
};
ready().catch(e => { $('vr').textContent = 'Could not load'; $('how').textContent = `Something went wrong: ${e.message}. Try reloading the page.`; console.error(e); });
window.game = { skip: s => { for (let i = 0; i < s * 20; i++) tick(.05); }, get state() { return state; }, get found() { return found; }, get night() { return night; }, rig, camera, deer, shrooms, renderer, trees, headPos };
