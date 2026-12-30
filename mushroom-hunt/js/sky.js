import * as THREE from 'three';
import { dial } from './world.js';
// The mood of a place: sky, fog, baked-light level, headlamp. night 0 = normal, 1 = horror.
const L = new THREE.TextureLoader(), cache = {}, sky = n => cache[n] ||= L.loadAsync(`./assets/tex/${n}.jpg`).then(t => { t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; return t; });
export class Mood {
  constructor(scene, camera) {
    this.scene = scene; this.night = 0; this.flick = 1; scene.fog = new THREE.FogExp2(0, .01);
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(90, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: null }, b: { value: null }, k: { value: 0 }, turn: { value: 0 }, haze: { value: new THREE.Color() } }, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z = gl_Position.w * .99999; }', fragmentShader: `varying vec3 d; uniform sampler2D a, b; uniform float k, turn; uniform vec3 haze; void main(){ vec3 n = normalize(d); vec2 u = vec2(atan(n.x, -n.z) / 6.28318 + .5 - turn, asin(n.y) / 3.14159 + .5); vec3 c = mix(textureLod(a, u, 0.).rgb, textureLod(b, u, 0.).rgb, k); c = mix(haze, c, smoothstep(.0, .13, n.y)); gl_FragColor = vec4(c, 1.); #include <tonemapping_fragment>
      #include <colorspace_fragment> }` }));
    this.dome.renderOrder = -10; this.dome.frustumCulled = false; this.dome.material.fragmentShader = this.dome.material.fragmentShader.replace('#include <tonemapping_fragment>', '\n#include <tonemapping_fragment>\n'); scene.add(this.dome);
    this.air = new THREE.HemisphereLight(0xffffff, 0x998877, 1); this.key = new THREE.DirectionalLight(0xffffff, 1); scene.add(this.air, this.key, this.key.target); // only for moving things; the map has its own baked light
    this.torch = new THREE.SpotLight(0xffe2b8, 0, 30, .52, .7, 1.35); this.torch.position.set(.06, .1, 0); this.torch.target.position.set(0, -.12, -5); this.face = new THREE.PointLight(0xffc9a0, 0, 4, 1.5); this.face.position.set(0, -.3, -.1); camera.add(this.torch, this.torch.target, this.face);
  }
  async use(world) {
    const h = world.head, u = this.dome.material.uniforms; [u.a.value, u.b.value] = await Promise.all([sky(h.sky || 'sky_day'), sky('sky_night')]); this.h = h; this.world = world; const s = h.sun || [0, 1, 0]; dial.uSun.value.set(...s).normalize(); u.turn.value = Math.atan2(s[0], -s[2]) / 6.28318; this.key.position.copy(dial.uSun.value).multiplyScalar(10);
    this.day = { fog: new THREE.Color(...h.fog.slice(0, 3)), k: h.fog[3], sun: new THREE.Color(...(h.sunColor || [1, .93, .8])), key: h.key ?? 2.2, air: h.air ?? 1.5 }; this.dome.visible = !h.indoor; this.set(0);
  }
  set(night) { this.night = night; }
  tick(dt, now, state = {}) {
    if (!this.h) return; const n = this.night, f = this.flick, D = this.day, dark = this.h.dark || [.030, .042, .070], fog = this.scene.fog, e = 1 - n; dial.uTime.value = now; dial.uWind.value = 1 + n * .6; dial.uCaustic.value = (this.h.water !== undefined ? 1 : 0) * (1 - .4 * n); dial.uWater.value = this.h.water ?? -99;
    dial.uTint.value.setRGB(e + n * dark[0], e + n * dark[1], e + n * dark[2]).multiplyScalar(f); fog.color.copy(D.fog).lerp(NIGHT, n).multiplyScalar(n < .5 ? f : 1); fog.density = D.k + (Math.max(D.k * 1.6, .055) - D.k) * n; this.scene.background = this.h.indoor ? fog.color : null;
    const u = this.dome.material.uniforms; u.k.value = n; u.haze.value.copy(fog.color); this.air.intensity = (D.air * e + .10 * n) * f; this.key.intensity = (D.key * e + .10 * n) * f; this.key.color.copy(D.sun).lerp(MOON, n);
    for (const m of this.world.mats) if (m.userData.glow) m.color.copy(m.userData.glow).multiplyScalar(state.glow ?? (e + n * .02) * f);
  }
}
const NIGHT = new THREE.Color(.008, .011, .018), MOON = new THREE.Color(.55, .68, 1);
