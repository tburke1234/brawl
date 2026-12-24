// Online play between people who have this page open. One player (the host) runs the fight and sends the
// picture of it about 20 times a second; the other sends only the buttons they hold.
import { BUTTONS } from './sim.js';
const KEYS = ['left', 'right', 'block', ...BUTTONS];
let room = null, R = null; export const net = { on: false, host: false, code: '', peer: null, ready: false, slot: 0 };
let heard = () => {}, gone = () => {}, lastSeen = 0;
export const ONLINE = false;                         // the website edition turns this off: it has no server
export async function available() { try { room ??= await window.claude?.use('room'); } catch { room = null; } return !!room; }
export async function open(code, host, onHear, onGone) {
  if (!await available()) throw Error('Online play needs this page opened on claude.ai while signed in.');
  heard = onHear; gone = onGone; R = await room.join('rf-' + code); Object.assign(net, { on: true, host, code, peer: null, slot: host ? 0 : 1 });
  R.onPeers(({ peers, left }) => {
    if (!net.on) return;
    if (net.peer && left.some(p => p.peer === net.peer)) { net.peer = null; gone(); return; }
    const p = net.peer ? peers.find(q => q.peer === net.peer) : peers.find(q => !q.sameTab && q.kind === 'viewer' && q.presence?.role === (host ? 'guest' : 'host'));
    if (p) { net.peer = p.peer; lastSeen = performance.now(); heard(p.presence); }
  }, () => { if (net.on) gone(); });
  await R.presence({ role: host ? 'host' : 'guest' });
}
export const send = patch => R?.presence(patch).catch(() => {});
export const quiet = () => performance.now() - lastSeen;
export async function close() { net.on = false; net.peer = null; const r = R; R = null; try { await r?.leave(); } catch { /* gone already */ } }

// ---------- buttons, packed into one number, with press counters so a quick tap is never lost ----------
const count = {}; let was = {};
export function packInput(inp) { for (const b of BUTTONS) { if (inp[b] && !was[b]) count[b] = ((count[b] || 0) + 1) % 1000; } was = { ...inp }; return [KEYS.reduce((n, k, i) => n | (inp[k] ? 1 << i : 0), 0), ...BUTTONS.map(b => count[b] || 0)]; }
let seen = null;
export function readInput(a) {
  if (!Array.isArray(a) || typeof a[0] !== 'number') return {}; const o = {}; KEYS.forEach((k, i) => { if (a[0] & 1 << i) o[k] = true; });
  if (seen) BUTTONS.forEach((b, i) => { if (a[i + 1] !== seen[i + 1]) o[b] = true; else if (o[b]) o[b] = 'held'; }); seen = a; return o;
}
export const resetInput = () => { seen = null; was = {}; };

// ---------- the fight, packed small ----------
const r2 = n => Math.round(n * 1000) / 1000, F = ['hp', 'state', 't', 'face', 'ab', 'silenced', 'rage', 'dodgeCd', 'hitN', 'link', 'linkAt', 'hitStep', 'combo', 'dodgeDir', 'phase', 'dealt', 'stun', 'mark', 'took'];
let log = [], eid = 0;
export function packWorld(w, events, extra) {
  for (const e of events) if (e.type !== 'swing') log.push([++eid, e]); log = log.slice(-9);
  return { ...extra, k: w.frame, c: w.clock, l: w.live ? 1 : 0, n: w.winner, st: w.stop, f: w.f.map(f => [r2(f.x), r2(f.y), r2(f.vx), r2(f.vy), Math.round(f.guard), f.cds, f.move && [f.move.kind, f.move.step, f.move.startup, f.move.active, f.move.recovery], f.gone ? 1 : 0, ...F.map(k => typeof f[k] === 'number' ? r2(f[k]) : f[k])]), wv: w.waves.map(v => [r2(v.x), v.dir, v.big ? 1 : 0]), sh: w.shots.slice(-16).map(s => [r2(s.x), r2(s.y), s.k, r2(s.vx), r2(s.vy), s.by]), pr: w.props.map(p => [p.k, r2(p.x), p.by, p.t, p.life]), fx: w.f.map(f => Object.fromEntries(Object.entries(f.fx).filter(([, v]) => v > 0))), sd: w.f.map(f => Math.round(f.shield)), sr: w.stars.map(s => [r2(s.x), s.t]), h: w.hole && [w.hole.x, w.hole.t], ev: log.map(([id, e]) => [id, Object.fromEntries(Object.entries(e).map(([k, v]) => [k, typeof v === 'number' ? r2(v) : v]))]) };
}
let lastEv = 0; export const resetWorld = () => { log = []; lastEv = 0; eid = 0; };
/** Copies a received picture into our own world and returns the events we have not shown yet. */
export function readWorld(w, d, form) {
  if (!d || !Array.isArray(d.f) || d.f.length !== w.f.length) return [];
  w.frame = +d.k; w.clock = +d.c; w.live = !!d.l; w.winner = d.n; w.stop = +d.st;
  d.f.forEach((a, i) => { const f = w.f[i], ph = a[8 + F.indexOf('phase')]; if (f.boss && ph !== f.phase) form(f, ph); [f.x, f.y, f.vx, f.vy] = a.slice(0, 4).map(Number); f.guard = +a[4]; f.cds = Array.isArray(a[5]) ? a[5].map(Number) : f.cds; f.move = a[6] && { kind: a[6][0], step: a[6][1], startup: a[6][2], active: a[6][3], recovery: a[6][4] }; f.gone = !!a[7]; F.forEach((k, n) => { f[k] = a[8 + n]; }); });
  w.waves = (d.wv || []).map(v => ({ x: v[0], dir: v[1], big: v[2] })); w.shots = (d.sh || []).slice(0, 24).map(s => ({ x: +s[0], y: +s[1], k: String(s[2]), vx: +s[3], vy: +s[4], by: s[5] === 1 ? 1 : 0 })); w.props = (d.pr || []).slice(0, 12).map(p => ({ k: String(p[0]), x: +p[1], by: p[2] === 1 ? 1 : 0, t: +p[3], life: +p[4] })); w.f.forEach((f, i) => { f.fx = d.fx?.[i] && typeof d.fx[i] === 'object' ? d.fx[i] : {}; f.shield = +d.sd?.[i] || 0; }); w.stars = (d.sr || []).map(s => ({ x: s[0], t: s[1] })); w.hole = d.h ? { x: d.h[0], t: d.h[1] } : null;
  const out = []; for (const [id, e] of d.ev || []) if (id > lastEv) { lastEv = id; if (e && typeof e.type === 'string') out.push(e); } return out;
}
