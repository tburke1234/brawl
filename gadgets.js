// Draws everything the fight throws around: shots, rockets, beams, drones, turrets, mines, shields and status effects.
import * as THREE from 'three';
import { ABILITIES } from './data.js';
import { abilityOf } from './sim.js';
import { prop } from './robots.js';
import { eyeOf } from './parts.js';

const add = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }, { PI } = Math;
export function gadgets(scene, { burst, puff, dot }) {
  const hot = (c, k = 3) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), fog: false }), mesh = (g, m) => new THREE.Mesh(g, m), soft = (c, s) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: c, ...add })); m.scale.setScalar(s); return m; };
  const group = (...m) => { const g = new THREE.Group(); g.add(...m); return g; }, cap = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 10).rotateZ(PI / 2);
  // one maker per kind of shot or prop; col is the owner's glow colour
  const MAKE = {
    blaster: c => group(mesh(cap(.05, .4), hot(c)), soft(c, .7)), bullet: () => group(mesh(cap(.022, .2), hot('#ffd08a', 4))), round: () => group(mesh(cap(.02, .34), hot('#ffd08a', 4))), laserbolt: c => group(mesh(cap(.025, .3), hot(c, 4)), soft(c, .3)),
    rail: c => group(mesh(cap(.05, 2.4), hot('#ffffff', 3)), mesh(cap(.12, 2.2), new THREE.MeshBasicMaterial({ color: c, opacity: .5, ...add })), soft(c, 1.4)),
    acid: () => group(mesh(new THREE.IcosahedronGeometry(.13, 1), hot('#8cff3a', 1.6)), soft('#7dff3a', .8)), plasma: c => group(mesh(new THREE.IcosahedronGeometry(.24, 2), hot(c, 2.4)), mesh(new THREE.IcosahedronGeometry(.36, 1), new THREE.MeshBasicMaterial({ color: c, wireframe: true, ...add })), soft(c, 2)),
    net: c => group(mesh(new THREE.IcosahedronGeometry(.36, 1), new THREE.MeshBasicMaterial({ color: c, wireframe: true, ...add })), soft(c, .9)), disc: () => group(mesh(new THREE.CylinderGeometry(.24, .24, .035, 10), new THREE.MeshStandardMaterial({ color: '#aeb6c0', metalness: 1, roughness: .25, flatShading: true })), mesh(new THREE.TorusGeometry(.24, .018, 6, 24).rotateX(PI / 2), hot('#ffb35c', 3))),
    rocketfist: (c, a) => prop('p_fist', a, c), missile: (c, a) => prop('p_rocket', a, c), rocket: (c, a) => { const g = prop('p_rocket', a, c); g?.scale.setScalar(1.9); return g; },
    shell: (c, a) => { const g = prop('p_rocket', a, c); g?.scale.setScalar(1.5); return g; }, bomb: () => group(mesh(new THREE.IcosahedronGeometry(.17, 0), new THREE.MeshStandardMaterial({ color: '#30343a', metalness: .8, roughness: .4, flatShading: true })), soft('#ff5a1e', .6)), bomblet: () => group(mesh(new THREE.IcosahedronGeometry(.08, 0), hot('#ff7a2a', 2)), soft('#ff7a2a', .4)),
    mine: (c, a) => prop('p_mine', a, '#ff3b30'), turret: (c, a) => prop('p_turret', a, c), drone: (c, a) => { const g = prop('p_drone', a, c); g?.scale.setScalar(1.7); return g; }, orbital: () => new THREE.Group(),
  };
  for (const k of ['blaster', 'plasma', 'acid', 'disc', 'rail', 'bomb']) { const m = MAKE[k]('#ffffff', '#ffffff'); m.visible = false; scene.add(m); }   // so their shaders are built before the bell
  const live = new Map(), pool = {};
  function draw(list, tag, W, bots, place) {
    const seen = new Set();
    list.forEach((s, i) => {
      const by = bots[s.by], c = by ? eyeOf(by.look) : '#7fd8ff', a = by?.look.colors?.a || '#c8372b', key = tag + s.k + c + a, id = key + '#' + i; let m = live.get(id);
      if (!m) { m = (pool[key] ??= []).pop() || MAKE[s.k]?.(c, a); if (!m) return; m.userData.key = key; live.set(id, m); scene.add(m); }
      seen.add(id); m.visible = true; place(m, s, c);
    });
    for (const [id, m] of live) if (id.startsWith(tag) && !seen.has(id)) { scene.remove(m); (pool[m.userData.key] ??= []).push(m); live.delete(id); }
  }
  // beams
  const beams = Array.from({ length: 4 }, () => { const g = group(mesh(new THREE.CylinderGeometry(1, 1, 1, 10, 1, true).rotateZ(PI / 2), hot('#fff', 2)), mesh(new THREE.CylinderGeometry(2.6, 2.6, 1, 12, 1, true).rotateZ(PI / 2), new THREE.MeshBasicMaterial({ opacity: .45, side: THREE.DoubleSide, ...add }))); g.visible = false; scene.add(g); return g; }), va = new THREE.Vector3(), vb = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), vd = new THREE.Vector3();
  let bi = 0; const beam = (a, b, r, c) => { const g = beams[bi++]; if (!g) return; g.visible = true; g.position.copy(a).add(b).multiplyScalar(.5); vd.copy(b).sub(a); const L = vd.length(); g.scale.set(L, r, r); g.quaternion.setFromUnitVectors(X, vd.normalize()); g.children[0].material.color.set(c).lerp(new THREE.Color('#fff'), .6).multiplyScalar(2.6); g.children[1].material.color.set(c); };
  // timed lines: grapple cable and orbital column
  const cable = mesh(new THREE.CylinderGeometry(.014, .014, 1, 6).rotateZ(PI / 2), new THREE.MeshStandardMaterial({ color: '#9aa0a8', metalness: 1, roughness: .3 })); cable.visible = false; scene.add(cable); let line = null, sky = [];
  const column = Array.from({ length: 2 }, () => { const g = group(mesh(new THREE.CylinderGeometry(.34, .34, 14, 16, 1, true), hot('#fff', 2.4)), mesh(new THREE.CylinderGeometry(.85, .85, 14, 20, 1, true), new THREE.MeshBasicMaterial({ color: '#ff9a4a', opacity: .5, side: THREE.DoubleSide, ...add }))); g.visible = false; scene.add(g); return g; });
  const aims = Array.from({ length: 2 }, () => { const g = group(mesh(new THREE.RingGeometry(.86, 1, 40).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#ff3b1e', side: THREE.DoubleSide, transparent: true, depthWrite: false, fog: false })), mesh(new THREE.CylinderGeometry(.012, .012, 14, 6).translate(0, 7, 0), new THREE.MeshBasicMaterial({ color: '#ff3b1e', opacity: .8, ...add }))); g.visible = false; scene.add(g); return g; });
  // bubbles round a robot
  const bubble = Array.from({ length: 4 }, () => { const m = mesh(new THREE.IcosahedronGeometry(1, 2), new THREE.ShaderMaterial({ ...add, fog: false, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color() }, k: { value: 1 } }, vertexShader: 'varying vec3 n,v,p;void main(){n=normalMatrix*normal;vec4 q=modelViewMatrix*vec4(position,1.);v=-q.xyz;p=position;gl_Position=projectionMatrix*q;}', fragmentShader: 'varying vec3 n,v,p;uniform vec3 c;uniform float k;void main(){float f=pow(1.-abs(dot(normalize(n),normalize(v))),2.4);vec2 h=abs(fract(vec2(atan(p.z,p.x)*3.,p.y*5.))-.5);float g=smoothstep(.44,.5,max(h.x,h.y))*.25;gl_FragColor=vec4(c*(f*1.3+g)*k,1.);}' })); m.visible = false; scene.add(m); return m; }), popAt = [0, 0, 0, 0];
  const FXC = { deflect: '#ffe07a', barrier: '#58c8ff', stance: '#c8ccd2', magnet: '#c86bff' };
  return {
    pop(i) { popAt[i] = 1; }, line(a, b, hit) { line = { a, b, hit, t: .4 }; }, orbital(x) { sky.push({ x, t: .5 }); if (sky.length > 2) sky.shift(); },
    hide() { draw([], 's', null, []); draw([], 'p', null, []); beams.forEach(b => b.visible = false); bubble.forEach(b => b.visible = false); [...aims, ...column, cable].forEach(m => m.visible = false); line = null; sky = []; },
    tick(W, bots, T, dt) {
      draw(W.shots, 's', W, bots, (m, s, c) => {
        m.position.set(s.x, s.y, .1); if (s.k === 'disc') m.rotation.set(1.2, T * 20, 0); else if (['plasma', 'net', 'bomb', 'bomblet'].includes(s.k)) { m.rotation.set(T * 5, T * 7, 0); if (s.k === 'plasma') m.scale.setScalar(1 + Math.sin(T * 24) * .08); } else m.rotation.set(0, 0, Math.atan2(s.vy, s.vx));
        if (['missile', 'rocket', 'rocketfist', 'shell'].includes(s.k)) { const L = Math.hypot(s.vx, s.vy) || 1, q = s.k === 'rocket' || s.k === 'shell' ? .38 : .2; if (Math.random() < .7) puff(s.x - s.vx / L * q, s.y - s.vy / L * q, '#a8a29a', s.k === 'rocket' ? .5 : .3, .5, 0, .3); burst(s.x - s.vx / L * q, s.y - s.vy / L * q, 1, '#ff9a3a', 1.6, { dir: Math.atan2(-s.vy, -s.vx), spread: .6, g: 0, long: .1 }); }
        else if (s.k === 'plasma' || s.k === 'blaster' || s.k === 'net') { if (Math.random() < .5) burst(s.x - Math.sign(s.vx) * .2, s.y, 1, c, 1.6, { g: 0 }); } else if (s.k === 'acid' && Math.random() < .5) burst(s.x, s.y, 1, '#8cff3a', .8);
      });
      let ai = 0;
      draw(W.props, 'p', W, bots, (m, p, c) => {
        if (p.k === 'orbital') { const a = aims[ai++]; if (a) { const q = Math.min(1, p.t / (p.t + p.life)); a.visible = true; a.position.set(p.x, .04, 0); a.children[0].scale.setScalar(1.7 - .7 * q); a.children[0].material.opacity = .4 + .5 * q + .1 * Math.sin(T * 40 * (q + .3)); } return; }
        if (p.k === 'drone') { m.position.set(p.x, 1.95 + Math.sin(T * 4) * .07, .3); m.rotation.y = lerpA(m.rotation.y, W.f.find(f => f.team !== W.f[p.by].team)?.x >= p.x ? 0 : PI, .15); return; }
        m.position.set(p.x, 0, .05); if (p.k === 'turret') { const o = W.f.filter(f => f.team !== W.f[p.by].team && f.state !== 'ko')[0]; m.rotation.y = lerpA(m.rotation.y, o && o.x < p.x ? PI : 0, .2); if (p.life < 80 && p.life % 10 < 4) burst(p.x, .4, 1, '#ffb35c', 1); } else if (p.k === 'mine') { m.scale.setScalar(p.t > 40 ? 1 : .8); if (p.t > 40 && Math.floor(T * 3) % 2 && Math.random() < .15) puff(p.x, .1, '#ff3b30', .3, .2, 0, 0, true); }
      });
      for (let i = ai; i < aims.length; i++) aims[i].visible = false;
      bi = 0;
      W.f.forEach((f, i) => {
        const r = bots[i]; if (!r) return; const X2 = f.fx || {}, c = eyeOf(r.look), a = f.state === 'ability' && ABILITIES[f.ab];
        if (a?.ray && f.t >= a.ray[0] && f.t < a.ray[1]) {
          const o = W.f.filter(q => q.team !== f.team && q.state !== 'ko').sort((p, q) => Math.abs(p.x - f.x) - Math.abs(q.x - f.x))[0], reach = abilityOf(f, f.ab).hits[0].reach, ahead = o && (o.x - f.x) * f.face > 0 && Math.abs(o.x - f.x) < reach + .5 && !['launch', 'down', 'getup'].includes(o.state) && o.y < 1, end = ahead ? o.x - f.face * .18 : f.x + f.face * reach, y1 = ahead ? 1.3 + (o.y || 0) : 1.2;
          for (const z of f.ab === 'laser' ? [0] : [.05, -.05]) { if (f.ab === 'laser') r.b.foreL.localToWorld(va.set(0, -.62, 0)); else r.b.head.localToWorld(va.set(.13, .1, z)); vb.set(end, y1 + (f.ab === 'laser' ? Math.sin(T * 9) * .12 : 0), .05 + z); beam(va, vb, (f.ab === 'laser' ? .035 : .017) * (1 + Math.sin(T * 70) * .2), c); }
          if (Math.random() < .7) burst(end, y1, 2, c, 3.4, { dir: f.face > 0 ? PI : 0, spread: 2.4 });
        }
        if (a && ['flame', 'coolant'].includes(f.ab) && f.t > 10 && f.t < (f.ab === 'flame' ? 48 : 24)) { r.b.foreL.localToWorld(va.set(0, -.5, 0)); for (let n = 0; n < 2; n++) puff(va.x, va.y, f.ab === 'flame' ? ['#ff5a14', '#ffb03a', '#ff7a1e'][n % 3] : '#bfeaff', f.ab === 'flame' ? 1 : 1.2, .38, f.face * (5 + Math.random() * 3), (Math.random() - .4) * 1.6, true, .1); }
        if (a && ['plasma', 'rail', 'orbital'].includes(f.ab) && f.t < abilityOf(f, f.ab).at) { r.b.foreL.localToWorld(va.set(0, -.55, 0)); burst(va.x + (Math.random() - .5) * .5, va.y + (Math.random() - .5) * .5, 1, c, .6, { g: 0 }); if (f.t % 5 < 1) puff(va.x, va.y, c, .3 + f.t * .012, .12, 0, 0, true, .2); }
        if (f.state === 'ability' && f.ab === 'jetdash' && Math.random() < .8) puff(f.x - f.face * .4, 1, c, .7, .25, -f.face * 2, 0, true);
        // status effects
        const at = () => f.x + (Math.random() - .5) * .5 * f.size, up = () => .3 + f.y + Math.random() * 1.3 * f.size, some = p => Math.random() < p * dt * 60;
        if (X2.burn > 0 && some(.5)) puff(at(), up(), '#ff7a1e', .5, .35, 0, 1.6, true); if (X2.slow > 0 && some(.25)) puff(at(), up(), '#bfeaff', .45, .5, 0, -.3, true); if (X2.weak > 0 && some(.35)) burst(at(), up(), 1, '#8cff3a', .5); if (X2.root > 0 && some(.5)) burst(at(), up() * .6, 1, '#7fd4ff', 2, { g: 0 });
        if (X2.repair > 0 && some(.3)) burst(at(), up(), 1, '#6fff8a', .7, { g: -5, long: .7 }); if (X2.overclock > 0 && some(.4)) burst(at(), up(), 1, c, 1.6, { g: -3 }); if (X2.surge > 0 && some(.6)) burst(at(), up(), 1, '#ffe07a', 1.4, { g: -4 }); if (X2.siphon > 0 && some(.4)) burst(at(), up(), 1, '#ff3a4a', .9, { g: -4, long: .6 }); if (X2.magnet > 0 && some(.5)) { const b = W.f[f.magnetBy] || W.f.find(q => q.team !== f.team); burst(at(), up(), 1, '#c86bff', 3, { dir: b.x > f.x ? 0 : PI, spread: .3, g: 0 }); }
        const kind = X2.deflect > 0 ? 'deflect' : f.shield > 0 ? 'barrier' : X2.stance > 0 ? 'stance' : null, m = bubble[i]; if (m) { popAt[i] = Math.max(0, popAt[i] - dt * 5); m.visible = !!kind && !f.gone; if (kind) { m.position.set(f.x, f.y + 1 * f.size, 0); m.scale.set(.82 * f.size, 1.18 * f.size, .82 * f.size); m.rotation.y = T * .5; m.material.uniforms.c.value.set(FXC[kind]); m.material.uniforms.k.value = .5 + popAt[i] * 1.6 + Math.sin(T * 6) * .08; } }
      });
      for (let i = bi; i < beams.length; i++) beams[i].visible = false;
      cable.visible = !!line; if (line) { line.t -= dt; const A = bots[line.a], o = W.f[line.b], f = W.f[line.a]; A.b.foreL.localToWorld(va.set(0, -.3, 0)); vb.set(line.hit ? o.x : f.x + f.face * 5, 1.25, 0); vd.copy(vb).sub(va); cable.position.copy(va).add(vb).multiplyScalar(.5); cable.scale.set(vd.length(), 1, 1); cable.quaternion.setFromUnitVectors(X, vd.normalize()); if (line.t <= 0) line = null; }
      sky = sky.filter(s => (s.t -= dt) > 0); column.forEach((g, i) => { const s = sky[i]; g.visible = !!s; if (s) { const k = Math.min(1, s.t * 4) * (1 + Math.sin(T * 60) * .1); g.position.set(s.x, 7, 0); g.scale.set(k, 1, k); if (Math.random() < .9) burst(s.x, .1, 3, '#ffb060', 6, { dir: 1.57, spread: 2.6 }); } });
    },
  };
}
const lerpA = (a, b, k) => a + (b - a) * k;
