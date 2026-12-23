// All sound is made in code with WebAudio, so there are no audio files.
let ctx, out, sfx, music, noise, muted = false, timer, beat = 0, nextAt = 0;
export function startAudio() {
  if (ctx) { ctx.resume?.().catch(() => {}); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    out = ctx.createGain(); const comp = ctx.createDynamicsCompressor(); out.connect(comp).connect(ctx.destination); out.gain.value = muted ? 0 : .8;
    sfx = ctx.createGain(); sfx.connect(out); music = ctx.createGain(); music.gain.value = .2; music.connect(out);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    nextAt = ctx.currentTime + .1; timer = setInterval(loop, 60);
  } catch { ctx = null; }
}
export function setMuted(m) { muted = m; if (out) out.gain.setTargetAtTime(m ? 0 : .8, ctx.currentTime, .02); }
export const pauseMusic = p => { if (music) music.gain.setTargetAtTime(p ? 0 : .2, ctx.currentTime, .05); };
const env = (g, t, v, d) => { g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); };
function hiss(t, dur, vol, type, f0, f1 = f0, q = 1, to = sfx) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); env(g, t, vol, dur); s.connect(f).connect(g).connect(to); s.start(t, Math.random() * .7); s.stop(t + dur);
}
function tone(t, dur, vol, type, f0, f1 = f0, to = sfx) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); env(g, t, vol, dur); o.connect(g).connect(to); o.start(t); o.stop(t + dur);
}
const clang = (t, f, vol, dur) => [1, 1.48, 2.13, 2.76, 3.81].forEach((k, i) => tone(t, dur / (1 + i * .35), vol / (1 + i * .7), 'sine', f * k * (1 + Math.random() * .03)));
export function play(name, o = {}) {
  if (!ctx || muted) return; const t = ctx.currentTime, r = .92 + Math.random() * .16;
  switch (name) {
    case 'swing': hiss(t, .13, .16, 'bandpass', 700 * r, 2300, 1.4); break;
    case 'slash': hiss(t, .15, .2, 'bandpass', 2200 * r, 6200, 2); break;
    case 'hit': { const k = o.big ? 1.5 : o.kind === 'kick' ? 1.15 : .85; hiss(t, .07 * k, .55 * k, 'lowpass', 3600, 500); tone(t, .16 * k, .75 * k, 'sine', 170 * r, 42); clang(t, (o.blade ? 900 : 330) * r / k, .13 * k, .24 * k); if (o.big) { tone(t, .5, .8, 'sine', 95, 26); hiss(t + .02, .4, .3, 'lowpass', 900, 90); } break; }
    case 'block': clang(t, 620 * r, .26, .6); hiss(t, .05, .3, 'highpass', 3000); break;
    case 'zap': for (let i = 0; i < 7; i++) hiss(t + i * .045, .05, .4, 'bandpass', 1500 + Math.random() * 4000, 700, 4); tone(t, .35, .16, 'sawtooth', 130, 55); break;
    case 'quake': tone(t, 1, 1, 'sine', 75, 22); hiss(t, .9, .6, 'lowpass', 700, 60); break;
    case 'rage': tone(t, .8, .28, 'sawtooth', 60, 190); hiss(t, .8, .3, 'bandpass', 300, 2600, 2); break;
    case 'dodge': hiss(t, .2, .2, 'bandpass', 2600, 500, 1); break;
    case 'land': tone(t, .22, .55, 'sine', 100, 34); clang(t, 190 * r, .1, .35); break;
    case 'bell': for (const d of o.n === 3 ? [0, .28, .56] : [0]) clang(t + d, 640, .22, 1.3); break;
    case 'ko': tone(t, 1.3, .9, 'sine', 120, 20); hiss(t, 1.1, .5, 'lowpass', 2400, 80); clang(t, 210, .3, 1.6); break;
    case 'roar': for (const [f, v] of [[70, .5], [104, .4], [141, .3], [52, .6]]) tone(t, 1.7, v, 'sawtooth', f * 1.5, f * .5); hiss(t, 1.6, .55, 'bandpass', 520, 130, .7); hiss(t, 1.2, .3, 'lowpass', 1800, 200); break;
    case 'charge': tone(t, 1.1, .25, 'sawtooth', 50, 420); hiss(t, 1.1, .2, 'bandpass', 300, 5000, 3); break;
    case 'beam': tone(t, 1, .6, 'sawtooth', 92, 60); tone(t, 1, .5, 'square', 46, 40); hiss(t, 1, .5, 'bandpass', 2400, 500, .8); break;
    case 'shot': hiss(t, .05, .35, 'bandpass', 2600 * r, 700, .8); tone(t, .05, .3, 'square', 190 * r, 60); break;
    case 'rocket': hiss(t, .5, .4, 'bandpass', 500, 2400, .8); tone(t, .25, .5, 'sine', 120, 40); break;
    case 'buy': clang(t, 520, .2, .5); clang(t + .09, 780, .2, .6); break;
    case 'pick': tone(t, .06, .12, 'square', 520 * r, 760); break;
  }
}
function loop() {                                  // a slow industrial beat under the fight
  if (!ctx || ctx.state !== 'running') return;
  if (nextAt < ctx.currentTime) nextAt = ctx.currentTime + .05;
  while (nextAt < ctx.currentTime + .2) {
    const s = beat % 32, t = nextAt, bass = [41.2, 41.2, 49, 36.7][Math.floor(beat / 32) % 4];
    if (s % 8 === 0 || s === 14 || s === 27) tone(t, .22, .9, 'sine', 130, 36, music);
    if (s % 8 === 4) { hiss(t, .16, .55, 'bandpass', 1900, 900, .8, music); tone(t, .1, .25, 'triangle', 240, 120, music); }
    if (s % 2 === 0) hiss(t, .035, .2, 'highpass', 8000, 8000, 1, music);
    if ([0, 3, 6, 10, 12, 16, 19, 22, 26, 28].includes(s)) tone(t, .17, .3, 'sawtooth', bass * (s === 28 ? 1.5 : 1), bass, music);
    if (s === 20) tone(t, .5, .06, 'triangle', 740, 735, music);
    nextAt += 60 / 104 / 4; beat++;
  }
}
