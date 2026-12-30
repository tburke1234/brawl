// Five Silly Rounds. Five maps, five mini games, and one round that is not what it says it is.
import * as THREE from 'three';
import { loadMap } from './js/world.js'; import { Body } from './js/body.js'; import { Mood } from './js/sky.js'; import { Stage } from './js/things.js'; import { GAMES } from './js/games.js'; import { Monster, KIND, fetchMonster } from './js/monsters.js';
import { Sound } from './js/sound.js'; import { Gorilla, loadGorilla } from './js/gorilla.js'; import { Decor } from './js/decor.js'; import { UI } from './js/ui.js'; import { Caster } from './js/net.js';
const $ = id => document.getElementById(id), V = (x, y, z) => new THREE.Vector3(x, y, z), { min, max, random, floor, sin, abs, hypot } = Math, clamp = THREE.MathUtils.clamp, T = V(), F = V(), Q = new THREE.Quaternion(), UP = V(0, 1, 0);
const BLACK = new THREE.Color(0), SECRET = 'd41ea24b553b38ee76ff947e187374d988cc1b66644ac1cef1237f9a0785909c';

// ---------------------------------------------------------------- the picture
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); renderer.setPixelRatio(min(devicePixelRatio, 2)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFoveation(1); document.body.prepend(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(80, 1, .05, 200), rig = new THREE.Group(); camera.rotation.order = 'YXZ'; rig.add(camera); scene.add(rig); scene.background = new THREE.Color(0);
const resize = () => { if (renderer.xr.isPresenting) return; camera.aspect = innerWidth / innerHeight; camera.fov = innerWidth < innerHeight ? 92 : 78; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); }; addEventListener('resize', resize); resize();
const sound = new Sound(), mood = new Mood(scene, camera), stage = new Stage(scene), ui = new UI(scene, camera);
const body = new Body(rig, camera, (what, p, k, h) => { if (what === 'slap') { sound.slap(p, k); buzz(.25 + k * .6, 25 + k * 30, h.i); } else if (what === 'leap') sound.leap(k); else { sound.thud(k); buzz(k, 60); } });
const g = { body, stage, sound, ui, world: null, vr: false, now: 0, say: (...a) => ui.say(...a), buzz: (...a) => buzz(...a) };
const pads = [null, null]; function buzz(k, ms, i) { if (!g.vr) { if (k > .8) navigator.vibrate?.(ms); return; } for (const j of i === undefined ? [0, 1] : [i]) { const p = pads[j], a = p?.hapticActuators?.[0] || p?.vibrationActuator; try { a?.pulse ? a.pulse(min(1, k), ms) : a?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: min(1, k), weakMagnitude: min(1, k) }); } catch { /* no rumble */ } } }

// ---------------------------------------------------------------- waiting, on the game's own clock (it stops when the headset comes off)
let waits = [], run = 0; const until = f => new Promise(yes => waits.push({ f, yes, run })), wait = s => until(dt => (s -= dt) <= 0), fade = (to, s) => { ui.fade(to, s); return until(() => abs(ui.k - to) < .01); };
class Stop extends Error {} const alive = r => { if (r !== run) throw new Stop(); };

// ---------------------------------------------------------------- the rounds
let game = null, monster = null, decor = null, gorilla = null, phase = 'menu', creepy = false, night = 0, nightTo = 0, roundNo = 0, stars = [], stepOn = false, fake = null; const seen = { first: true };
const params = new URLSearchParams(location.search), family = () => $('family').checked;
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
async function play() {
  const r = ++run; waits = []; clean(); stars = []; ui.fade(1, 0); let list = shuffle([...GAMES]), secret = family() ? -1 : 1 + floor(random() * 4);
  if (opts.only) { list = [GAMES.find(G => G.map === opts.only) || GAMES[0], ...list.filter(G => G.map !== opts.only)]; if (opts.scary !== undefined && !family()) secret = opts.scary ? 0 : 1 + floor(random() * 4); }
  if (secret >= 0) { const m = list[secret].monster; fetchMonster(m).catch(() => {}); sound.load(KIND[m].scream).catch(() => {}); }
  try { for (let i = 0; i < 5; i++) { await round(r, i, list[i], i === secret, list[i + 1]); alive(r); } await finale(r); } catch (e) { if (!(e instanceof Stop)) { console.error(e); ui.fade(1, 0); ui.card({ over: 'Something went wrong', text: `${e.message}\nReload the page to try again.` }); } }
}
function clean() { game?.close?.(); stage.clear(); monster?.dispose(); monster = null; game = null; creepy = false; fake = null; stage.creepy = false; body.frozen = false; night = nightTo = 0; mood.torch.intensity = mood.face.intensity = 0; ui.hud(null); ui.hush(); sound.stop(); for (const h of body.hands) h.busy = false; }
async function round(r, i, G, secret, next) {
  phase = 'card'; roundNo = i; const t0 = g.now, how = (g.vr ? G.how : G.howFlat || G.how), first = seen.first; seen.first = false; clean(); ui.fade(1, 0);
  const move = g.vr ? 'You are a gorilla! Slap the ground with your hands\nand push yourself along. Push hard to jump.\n\n' : ''; ui.card({ over: `ROUND ${i + 1} OF 5`, title: G.title, text: (first ? move : '') + how, foot: 'Loading…' });
  const [w, m] = await Promise.all([loadMap(G.map), secret ? fetchMonster(G.monster) : null]); alive(r); if (g.world) g.world.dispose(); g.world = w; scene.add(w.group); decor = new Decor(w); await mood.use(w); alive(r); const s = w.spots.start[0]; body.world = w; body.put(T.set(s[0], w.floorAt(s[0], s[1] + 1.2, s[2]), s[2]), s[3] || 0); if (!g.vr) camera.rotation.set(0, 0, 0); w.grid();
  game = new G(g); game.start(); if (secret) { monster = new Monster(G.monster, m, scene, g); } await renderer.compileAsync(scene, camera).catch(() => {}); alive(r); loadMapSoon(next);
  ui.card({ over: `ROUND ${i + 1} OF 5`, title: G.title, text: (first ? move : '') + how, foot: g.vr ? 'Squeeze to start' : 'Click or tap to start' }); stepOn = false; await until(() => g.now - t0 > (first ? 11 : 7) || (stepOn && g.now - t0 > 1)); alive(r); stepOn = false;
  ui.card(null); sound.play(G.map); ui.fade(0, .5); phase = 'play'; ui.say('GO!', 1.1, '#ffd23a'); const trap = { at: 34 + random() * 14, need: Math.ceil(game.total * .42) };
  await until(() => game.over || game.t >= game.limit || (secret && ((game.t > trap.at) || (game.t > 26 && game.got >= trap.need)))); alive(r);
  if (secret && !game.over) { await horror(r, G); alive(r); return; }
  await wellDone(r, G, game.over ? (game.t < game.limit * .72 ? 3 : 2 + (game.late ? 0 : 1) - (game.t > game.limit * .88)) : game.got >= game.total * .5 ? 1 : 0);
}
async function wellDone(r, G, n, quick) {
  phase = 'end'; n = clamp(n, 0, 3); if (game.got > 0 && n < 1) n = 1; stars.push(n); ui.hud(null); sound.stop(); if (!quick) { game.over ? sound.win() : sound.lose(); ui.say(game.over ? 'ALL DONE!' : "TIME'S UP!", 2, '#ffd23a'); await wait(1.9); alive(r); await fade(1, .5); alive(r); }
  ui.card({ over: `${game.got} of ${game.total} ${G.icon}`, title: ['Good try!', 'Nice one!', 'Great job!', 'Perfect!'][n], stars: n }); [0, 1, 2].slice(0, n).forEach(i => sound.tone(523 * 1.26 ** i, 523 * 1.26 ** i, .35, .14, 'triangle', .2 + i * .22)); await wait(3); alive(r);
}

// ---------------------------------------------------------------- the round that is not what it says it is
async function horror(r, G) {
  phase = 'horror'; fake = { left: max(12, game.limit - game.t), t: 0 }; sound.die(); await wait(1.5); alive(r); ui.hud(null); ui.hush(); creepy = true; await fade(1, .25); alive(r); // the lights go
  body.frozen = true; ui.card({ dark: true, text: "Don't make a sound.\nWe want this to be fun\nfor everyone.\n(for real)" }); game.lightsOut(); stage.creepy = true; night = nightTo = 1; await wait(4.6); alive(r);
  body.frozen = false; monster.appear(); ui.card(null); sound.step(monster.p, 1.2); await fade(0, 1.1); alive(r); await wait(3.4); alive(r); monster.hunt();
  await until(() => monster.caught); alive(r); phase = 'scare'; body.frozen = true; ui.hud(null); ui.hush(); monster.scare(); await wait(monster.k.cut); alive(r); ui.fade(1, 0); sound.quiet(); monster.hide(); creepy = false; night = nightTo = 0; await wait(2.2); alive(r);
  ui.card({ dark: true, text: "Shhh. Don't tell\nthe next person.\n(for real)" }); await wait(3.6); alive(r); await wellDone(r, G, game.got > game.total * .5 ? 2 : 1, true);
}
async function finale(r) {
  phase = 'over'; clean(); const n = stars.reduce((a, b) => a + b, 0); sound.win(); ui.fade(1, 0); ui.card({ over: 'THAT WAS ALL FIVE!', title: `${n} of 15 stars`, stars: n > 12 ? 3 : n > 7 ? 2 : 1, foot: g.vr ? 'Pass the headset on, then squeeze to play again' : 'Click or tap to play again' }); await wait(2); alive(r); stepOn = false; await until(() => stepOn); alive(r); seen.first = true; play();
}
const maps = {}; function loadMapSoon(G) { if (!G || maps[G.map]) return; maps[G.map] = 1; for (const u of [`${G.map}.bin.gz`, `${G.map}_light.jpg`]) fetch(`./assets/maps/${u}`).catch(() => {}); } // so the next round is ready in time

// ---------------------------------------------------------------- hands in the headset
const tipOf = (h, n, frame, space) => { const j = h.get(n), r = j && frame.getJointPose?.(j, space); return r?.transform.position; }, gap = (a, b) => a && b ? hypot(a.x - b.x, a.y - b.y, a.z - b.z) : 1; let turned = false, sees = false;
function readHeadset(frame, dt) {
  const space = renderer.xr.getReferenceSpace(); if (!frame || !space) return false; const view = frame.getViewerPose(space); if (!view) return false; const o = view.transform; camera.position.set(o.position.x, o.position.y, o.position.z); camera.quaternion.set(o.orientation.x, o.orientation.y, o.orientation.z, o.orientation.w);
  for (const h of body.hands) h.valid = false; let press = false; body.stick[0] = body.stick[1] = 0;
  for (const src of frame.session.inputSources) {
    const i = src.handedness === 'left' ? 0 : src.handedness === 'right' ? 1 : -1; if (i < 0) continue; const h = body.hands[i], bare = !!src.hand; let pose = null; if (bare) { const j = src.hand.get('middle-finger-metacarpal') || src.hand.get('wrist'); pose = j && frame.getJointPose?.(j, space); } else if (src.gripSpace) pose = frame.getPose(src.gripSpace, space); if (!pose) continue;
    const p = pose.transform.position, q = pose.transform.orientation; T.set(p.x, p.y, p.z); if (h.known) h.vel.lerp(F.subVectors(T, h.local).divideScalar(max(dt, .004)), .6); h.local.copy(T); h.known = true; h.valid = true; h.bare = bare; (h.wq ||= new THREE.Quaternion()).set(q.x, q.y, q.z, q.w); if (bare) h.wq.multiply(Q.setFromAxisAngle(T.set(0, 0, 1), (i ? 1 : -1) * Math.PI / 2)); h.wq.premultiply(Q.setFromAxisAngle(UP, rig.rotation.y));
    if (bare) { h.squeeze = gap(tipOf(src.hand, 'thumb-tip', frame, space), tipOf(src.hand, 'index-finger-tip', frame, space)) < (h.squeeze ? .04 : .022); h.grip = gap(tipOf(src.hand, 'ring-finger-tip', frame, space), tipOf(src.hand, 'wrist', frame, space)) < .09; pads[i] = null; }
    else { const pad = src.gamepad, b = pad?.buttons || [], a = pad?.axes || []; pads[i] = pad; const pull = b[0]?.value || 0, sq = b[1]?.value || 0; h.grip = sq > (h.grip ? .35 : .6); h.squeeze = max(pull, sq) > (h.squeeze ? .3 : .55); const s = a.length > 3 ? [a[2], a[3]] : [a[0] || 0, a[1] || 0]; if (i === 0) { if (hypot(...s) > .25) { body.stick[0] = s[0]; body.stick[1] = s[1]; } } else if (abs(s[0]) > .65 && !turned) { turned = true; if (!body.frozen) body.turn(-Math.sign(s[0]) * Math.PI / 6); } else if (abs(s[0]) < .3) turned = false; }
    h.shut = h.squeeze || h.grip; press ||= h.squeeze && !h.down; h.down = h.squeeze;
  }
  for (const h of body.hands) if (!h.valid) h.known = false; if (press) stepOn = true; return true;
}

// ---------------------------------------------------------------- test mode: keys and mouse, or thumbs
const keys = {}, touch = { move: null, look: null, mx: 0, my: 0, jump: false }; let lookX = 0, lookY = 0;
addEventListener('keydown', e => { if (e.repeat) return; keys[e.code] = true; if (e.code === 'Space' && phase !== 'menu') { e.preventDefault(); stepOn = true; } if (e.code === 'KeyF' && game?.tap && phase !== 'card') game.tap(); }); addEventListener('keyup', e => { keys[e.code] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
const cv = renderer.domElement; cv.addEventListener('mousedown', () => { if (g.vr || phase === 'menu') return; stepOn = true; if (document.pointerLockElement !== cv) cv.requestPointerLock?.()?.catch?.(() => {}); else if (phase !== 'card') game?.tap?.(); }); addEventListener('mousemove', e => { if (document.pointerLockElement === cv) { lookX -= e.movementX * .0023; lookY -= e.movementY * .0023; } });
cv.addEventListener('touchstart', e => { e.preventDefault(); stepOn = true; for (const t of e.changedTouches) { if (t.clientX < innerWidth * .42 && !touch.move) touch.move = { id: t.identifier, x: t.clientX, y: t.clientY }; else if (!touch.look) touch.look = { id: t.identifier, x: t.clientX, y: t.clientY, t: performance.now(), far: 0 }; } }, { passive: false });
cv.addEventListener('touchmove', e => { e.preventDefault(); for (const t of e.changedTouches) { if (t.identifier === touch.move?.id) { touch.mx = clamp((t.clientX - touch.move.x) / 52, -1, 1); touch.my = clamp((t.clientY - touch.move.y) / 52, -1, 1); } else if (t.identifier === touch.look?.id) { const dx = t.clientX - touch.look.x, dy = t.clientY - touch.look.y; lookX -= dx * .006; lookY -= dy * .006; touch.look.far += abs(dx) + abs(dy); touch.look.x = t.clientX; touch.look.y = t.clientY; } } }, { passive: false });
for (const n of ['touchend', 'touchcancel']) cv.addEventListener(n, e => { for (const t of e.changedTouches) { if (t.identifier === touch.move?.id) { touch.move = null; touch.mx = touch.my = 0; } else if (t.identifier === touch.look?.id) { if (touch.look.far < 12 && performance.now() - touch.look.t < 350 && phase !== 'card') game?.tap?.(); touch.look = null; } } }); $('jump').addEventListener('touchstart', e => { e.preventDefault(); touch.jump = true; }, { passive: false }); $('jump').addEventListener('touchend', () => { touch.jump = false; });

// ---------------------------------------------------------------- every frame
let last = 0, beatAt = 0; const lookDir = V();
function tick(dt, frame) {
  g.now += dt; if (g.vr) { sees = readHeadset(frame, dt); if (!sees && !frame) return; } const on = body.world && phase !== 'menu';
  if (on) {
    const still = phase === 'card'; if (still) body.frozen = true; else if (phase === 'play') body.frozen = false;
    if (g.vr) body.vr(min(dt, 1 / 30)); else { camera.rotation.y += lookX; camera.rotation.x = clamp(camera.rotation.x + lookY, -1.45, 1.45); lookX = lookY = 0; camera.position.set(0, 0, 0); const k = (a, b) => (keys[a] || keys[b] ? 1 : 0); for (let n = dt > .025 ? 2 : 1, i = 0; i < n; i++) body.flat(dt / n, k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + touch.mx, k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp') + touch.my, i === 0 && (keys.Space || touch.jump)); }
    body.lost = () => { const s = g.world.spots.start[0]; body.put(T.set(s[0], g.world.floorAt(s[0], s[1] + 1.2, s[2]), s[2]), rig.rotation.y); };
    for (const [x, y, z, r] of g.world.spots.bounce || []) if (hypot(body.head.x - x, body.head.z - z) < r + .15 && body.head.y - y < 1.0 && body.head.y > y - .2 && body.v.y <= .5) { body.bounce(8.4); sound.boing(T.set(x, y, z)); buzz(.8, 90); }
    if (phase === 'play' || phase === 'horror') { if (phase === 'play' || (monster?.state === 'hunt')) game.tick(dt); body.track(dt); const G = game.constructor; if (phase === 'play') ui.hud({ got: game.got, total: game.total, icon: G.icon, time: game.limit - game.t }); else if (monster?.state === 'hunt') ui.hud({ got: game.got, total: game.total, dark: true }); }
    if (monster && monster.root.visible) {
      const hit = monster.tick(dt); if (monster.state === 'hunt') { const b = game.bait(); let grabbed = b === body.head; if (b && !grabbed) for (const h of body.hands) if (h.pos.distanceTo(b) < .95) grabbed = true; if (b && !grabbed && hypot(b.x - body.head.x, b.z - body.head.z) < (g.vr ? .95 : 1.5) && abs(b.y - body.head.y) < 1.7) grabbed = true; if (hit || grabbed || game.over) monster.caught = true; const d = monster.dist(); if (g.now > beatAt) { beatAt = g.now + clamp(Math.min(d / 11, 2.6 / max(1.8, monster.speed)), .32, 1.15); sound.beat(clamp(1.25 - d / 13, .15, 1)); } }
    }
  } else if (phase === 'menu') { camera.rotation.set(-.04, g.now * .04, 0); camera.position.set(0, 0, 0); body.head.setFromMatrixPosition(camera.matrixWorld); }
  body.look(); camera.getWorldDirection(lookDir); if (fake) fake.t += dt;
  night += clamp(nightTo - night, -dt * 2, dt * 2); mood.set(night); let flick = 1; if (creepy && night < 1) flick = random() < .4 ? .25 : .9; else if (phase === 'horror' && fake && fake.t < 1.6) flick = sin(g.now * 47) * sin(g.now * 13) > .3 ? .35 : 1; mood.flick = flick;
  if (g.blink > 0) { g.blink -= dt; mood.flick = .12; } if (night > .5) { const s = phase === 'scare', d = monster?.root.visible ? monster.dist() : 9; mood.torch.intensity = s ? 1.5 : 60 * clamp((d - .6) / 5, .10, 1) * (monster?.state === 'hunt' && sin(g.now * 37) * sin(g.now * 5.3) > .84 ? .25 : 1) * (g.blink > 0 ? 0 : 1); mood.face.intensity = s ? 2.3 * (random() < .12 ? .4 : 1) : 0; } else mood.torch.intensity = mood.face.intensity = 0;
  if (g.world) g.world.group.visible = stage.root.visible = phase !== 'scare'; mood.dome.material.visible = phase !== 'scare'; // nothing but him
  mood.tick(dt, g.now, {}); if (phase === 'scare') { scene.background = BLACK; scene.fog.density = 0; } mood.dome.position.copy(body.head); decor?.tick(g.now); stage.tick(dt, g.now); sound.listen(body.head, lookDir); sound.tick(dt, night, creepy ? 1 : 0);
  if (gorilla) { const show = on && phase !== 'card' && phase !== 'over'; gorilla.root.visible = show && phase !== 'scare'; gorilla.skin.color.setScalar(1 - .9 * night); if (show) { if (!g.vr) { for (const h of body.hands) { h.wq = null; h.shut = h.busy && !!game?.hold; } } for (const h of body.hands) { if (!g.vr) h.valid = true; gorilla.hand(h.i, h, body.look(), dt); } camera.getWorldQuaternion(Q); gorilla.pose(body.head, Q, body.hands, dt); } }
  ui.tick(dt, body.head, lookDir); for (let i = 0; i < waits.length; i++) { const w = waits[i]; if (w.run !== run) { waits.splice(i--, 1); w.yes(); } else if (w.f(dt)) { waits.splice(i--, 1); w.yes(); } }
  cast(dt);
}
renderer.setAnimationLoop((ms, frame) => { const dt = min((ms - last) / 1000 || 0, .05); last = ms; tick(dt, frame); renderer.render(scene, camera); });

// ---------------------------------------------------------------- what watchers get: the cheerful half only
let caster = null, sent = 0, puffs = [], saidN = 0; stage.onPuff = (p, c, n, u) => { if (caster?.lines.size && !creepy) puffs.push([p.x, p.y, p.z, c, n, u].map(v => typeof v === 'number' ? +v.toFixed(2) : v)); };
const r2 = v => +v.toFixed(2), r3 = v => +v.toFixed(3);
function cast(dt) {
  if (!caster?.lines.size || (sent += dt) < .05) return; sent = 0; const card = phase === 'card' || phase === 'menu' || phase === 'over', G = game?.constructor, ev = g.now; camera.getWorldQuaternion(Q); const m = { n: r2(ev), p: phase === 'horror' || phase === 'scare' ? 'play' : phase, i: roundNo };
  if (G) { m.map = G.map; m.got = game.got; m.tot = game.total; m.time = fake ? max(3, Math.round(fake.left * (1 - fake.t / 92))) : max(0, Math.ceil(game.limit - game.t)); if (!card) { m.h = [...body.head.toArray(), ...Q.toArray()].map(r3); m.a = body.hands.map((h, i) => [...h.pos.toArray(), ...gorilla.arms[i].q.toArray(), ...h.n.toArray()].map(r3).concat(h.touch ? 1 : 0, gorilla.arms[i].shut ? 1 : 0, h.valid ? 1 : 0)); m.t = stage.list.map(t => [t.id, t.kind, r2(t.p.x), r2(t.p.y), r2(t.p.z), r2(t.yaw), r2(t.s), creepy ? 0 : r2(min(9, t.go || 0)), (t.air ? 1 : 0) + (t.dry ? 2 : 0) + (t.obj.visible ? 0 : 4) + (t.spin ? 8 : 0)]); } }
  if (phase === 'over') m.stars = stars; if (phase === 'end') m.star = stars.at(-1); if (puffs.length) { m.f = puffs; puffs = []; } if (ui.said && ui.said.n !== saidN && !creepy && phase !== 'horror' && phase !== 'scare') { saidN = ui.said.n; m.say = [ui.said.t, ui.said.s, ui.said.color]; } caster.send(m);
}
$('share').onclick = () => { if (caster) return; sound.on(); caster = new Caster(c => { $('code').hidden = false; $('code').textContent = c.state === 'making' ? 'Getting a code…' : c.state === 'error' ? 'No connection. Reload and try again.' : c.code; $('codehelp').hidden = c.state !== 'open'; $('watching').textContent = c.lines.size === 1 ? '1 screen is watching' : `${c.lines.size} screens are watching`; $('share').hidden = c.state === 'open'; }); caster.open(); };

// ---------------------------------------------------------------- the start page. Headsets only, so nobody gets it spoiled on a phone or a computer
const opts = {}; const headset = async () => { const u = navigator.userAgent, phone = /Android|iPhone|iPod/i.test(u) && !/OculusBrowser|Quest|Pico|VIVE|Wolvic/i.test(u); return !phone && !!await navigator.xr?.isSessionSupported('immersive-vr').catch(() => false); };
const testing = async () => { const k = params.get('test'); if (!k) return false; history.replaceState(null, '', location.pathname); const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(k.trim().toLowerCase())); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('') === SECRET; };
const menu = on => { $('menu').hidden = !on; document.body.classList.toggle('playing', !on); if (on) { run++; phase = 'menu'; clean(); ui.card(null); ui.fade(0, .3); } };
async function ready() {
  const [vr, test] = await Promise.all([headset(), testing()]); if (!vr && !test) { document.body.classList.add('locked'); renderer.setAnimationLoop(null); return; }
  $('host').hidden = false; $('family').checked = localStorage.getItem('family') === '1'; $('warn').hidden = family(); $('family').onchange = () => { localStorage.setItem('family', family() ? '1' : '0'); $('warn').hidden = family(); };
  const [w, gg] = await Promise.all([loadMap('forest'), loadGorilla()]); g.world = w; scene.add(w.group); decor = new Decor(w); await mood.use(w); body.world = w; const s = w.spots.start[0]; body.put(T.set(s[0], w.floorAt(s[0], s[1] + 1.2, s[2]) + .5, s[2]), 0); gorilla = new Gorilla(gg, scene, false); gorilla.root.visible = false;
  $('vr').textContent = 'Play in VR'; $('vr').disabled = false; $('vr').hidden = !vr;
  $('vr').onclick = async () => { sound.on(); $('vr').disabled = true; try { const s = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking'] }); s.addEventListener('end', () => { g.vr = ui.vr = false; $('vr').disabled = false; camera.position.set(0, 0, 0); camera.rotation.set(0, 0, 0); menu(true); setTimeout(resize, 100); }); s.addEventListener('visibilitychange', () => { if (s.visibilityState === 'hidden') sound.ac?.suspend(); else sound.ac?.resume(); }); await renderer.xr.setSession(s); if (s.updateTargetFrameRate && s.supportedFrameRates?.includes(72)) s.updateTargetFrameRate(72).catch(() => {}); g.vr = ui.vr = true; menu(false); phase = 'card'; seen.first = true; let n = 0; await until(() => sees && ++n > 3); play(); } catch (e) { $('vr').disabled = false; $('note').textContent = `VR didn't start: ${e.message}`; } };
  if (test) { $('tester').hidden = false; for (const G of GAMES) $('pick').append(new Option(G.title, G.map)); const go = scary => { sound.on(); opts.only = $('pick').value || null; opts.scary = opts.only ? scary : undefined; g.vr = ui.vr = false; menu(false); if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch'); play(); }; $('tnormal').onclick = () => go(false); $('tscary').onclick = () => { if (!opts.only && !$('pick').value) $('pick').selectedIndex = 1 + floor(random() * 5); go(true); }; addEventListener('keydown', e => { if (e.code === 'KeyM' && !g.vr && phase !== 'menu') { document.exitPointerLock?.(); menu(true); } });
    window.five = { g, body, ui, stage, mood, sound, renderer, scene, camera, rig, opts, get game() { return game; }, get monster() { return monster; }, get phase() { return phase; }, get stars() { return stars; }, get caster() { return caster; }, set step(v) { stepOn = v; }, skip(t) { game.t = t; }, tick }; }
}
ready().catch(e => { console.error(e); $('vr').hidden = false; $('vr').textContent = 'Could not load'; $('note').textContent = `${e.message}. Try reloading the page.`; });
