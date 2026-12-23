// Progress: Scrap, what you own, and the robots you have built.
// Saved in this browser, and to your account as well when the page offers it, so it follows you to other devices.
import { tidy, item, FIRST, STARTERS, randomBuild } from './parts.js';

export const SLOTS_MAX = 6;
const fresh = () => ({ v: 2, scrap: 2500, earned: 0, own: {}, beaten: {}, wins: 0, best: 0, builds: FIRST.map(tidy), rival: randomBuild(), pick: { p: [0, 1], mode: 'bot', level: 'easy', map: 'boxing', boss: 'jugg', team: 'solo' } });
export let S = fresh();
const KEY = 'robotfight2', listeners = new Set(); let doc = null, timer;
const num = (x, d = 0) => Number.isFinite(x) ? x : d, plain = o => o && typeof o === 'object' && !Array.isArray(o) ? { ...o } : {};
/** The first version had ready-made robots. Keeps what still exists and pays back the rest. */
function upgrade(o) {
  const d = fresh(), back = { jugg: 4000, ronin: 5000, glad: 5000 }, edge = { plasma: 5000, ember: 5500, venom: 6500 }; let scrap = num(o.scrap) + 2500; const own = {};
  for (const k in plain(o.own)) { const [a, b, c] = k.split(':'); if (a === 'part' && back[c]) scrap += back[c]; else if (a === 'blade') scrap += edge[b] || 0; else if (k === 'gear:jetpack') own['back:jet'] = 1; else own[k] = 1; }
  const c = o.custom?.[0]; if (c?.parts) { const w = plain(o.wear?.custom); d.builds.unshift(tidy({ ...d.builds[0], name: c.name, parts: c.parts, abilities: c.abilities, colors: { ...d.builds[0].colors, ...c.colors }, skin: w.skin, gear: w.gear })); }
  return { ...d, scrap, own, earned: num(o.earned), wins: num(o.wins), beaten: plain(o.beaten), pick: { ...d.pick, ...plain(o.pick), p: [0, 1] } };
}
function clean(o) {
  const d = fresh(); if (!o || typeof o !== 'object') return d; if (o.v === 1) o = upgrade(o); if (o.v !== 2) return d;
  const builds = (Array.isArray(o.builds) ? o.builds : []).slice(0, SLOTS_MAX).map(tidy); while (builds.length < 2) builds.push(tidy(FIRST[builds.length])); const pick = { ...d.pick, ...plain(o.pick) }; pick.p = [0, 1].map(i => Math.min(builds.length - 1, Math.max(0, num(pick.p?.[i], i) | 0)));
  return { v: 2, scrap: num(o.scrap), earned: num(o.earned), own: plain(o.own), beaten: plain(o.beaten), wins: num(o.wins), best: num(o.best), builds, rival: tidy(o.rival || d.rival), pick };
}
try { S = clean(JSON.parse(localStorage.getItem(KEY))); } catch { /* storage blocked: start fresh */ }
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* fine */ }
  listeners.forEach(f => f()); clearTimeout(timer); timer = setTimeout(() => doc?.set(JSON.parse(JSON.stringify(S))).catch(() => {}), 1500);
}
/** Joins the account copy to this browser's. Whichever has earned more Scrap wins; things owned are kept from both. */
export async function connect() {
  try {
    const [db, user] = await Promise.all([window.claude?.use('db'), window.claude?.use('user')]); if (!db || !user) return;
    const id = await user.id(); if (!id) return; const d = db.doc('data/users/' + id + '/progress'), snap = await d.get();
    if (snap.metadata?.fromCache && !snap.exists) return;
    if (snap.exists) { const far = clean(JSON.parse(JSON.stringify(snap.data()))), own = { ...far.own, ...S.own }, beaten = { ...far.beaten, ...S.beaten }; if (far.earned > S.earned) S = far; S.own = own; S.beaten = beaten; }
    doc = d; save();
  } catch { /* playing without an account copy is fine */ }
}
/** Do you own this? Free things and the starter parts always count. */
export const has = (kind, id) => { const v = item(kind, id); return !!v && (v.price === 0 || !!S.own[kind + ':' + id]) || kind.startsWith('part:') && STARTERS.includes(id); };
export const locked = (kind, id) => { const v = item(kind, id); return !!v?.boss && !S.beaten[v.boss]; };
export function buy(kind, id) { const v = item(kind, id); if (!v || has(kind, id) || locked(kind, id) || S.scrap < v.price) return false; S.scrap -= v.price; S.own[kind + ':' + id] = 1; save(); return true; }
export function earn(n) { n = Math.max(0, Math.round(n)); S.scrap += n; S.earned += n; save(); return n; }
export const mine = i => S.builds[S.pick.p[i]] || S.builds[0];
