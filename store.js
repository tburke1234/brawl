// Progress: Scrap, what you own, which robots you have unlocked, what they wear, and the robots you have built.
// Saved in this browser, and to your account as well when the page offers it, so it follows you to other devices.
import { ROBOTS, SKINS } from './data.js';
import { tidy, item, FIRST, STARTERS, GEAR, randomBuild } from './parts.js';

export const SLOTS_MAX = 6, FREE = ['iron', 'volt', 'aegis'];
const fresh = () => ({ v: 3, scrap: 0, earned: 0, own: {}, beaten: {}, wins: 0, best: 0, wear: {}, builds: FIRST.map(tidy), rival: 'volt', wild: randomBuild(), pick: { p: ['iron', 'volt'], cur: 0, mode: 'keys', level: 'easy', map: 'boxing', boss: 'jugg', team: 'solo' } });
export let S = fresh();
const KEY = 'robotfight2', listeners = new Set(); let doc = null, timer;
const num = (x, d = 0) => Number.isFinite(x) ? x : d, plain = o => o && typeof o === 'object' && !Array.isArray(o) ? { ...o } : {};
/** Very old saves: keeps what still exists and pays back sword edges, which are gone. */
function upgrade(o) {
  const d = fresh(), edge = { plasma: 5000, ember: 5500, venom: 6500 }; let scrap = num(o.scrap); const own = {};
  for (const k in plain(o.own)) { const [a, b, c] = k.split(':'); if (a === 'part' && ['jugg', 'ronin', 'glad'].includes(c)) scrap += c === 'jugg' ? 4000 : 5000; else if (a === 'blade') scrap += edge[b] || 0; else if (k === 'gear:jetpack') own['back:jet'] = 1; else own[k] = 1; }
  const c = o.custom?.[0]; if (c?.parts) { const w = plain(o.wear?.custom); d.builds.unshift(tidy({ ...d.builds[0], name: c.name, parts: c.parts, abilities: c.abilities, colors: { ...d.builds[0].colors, ...c.colors }, skin: w.skin, gear: w.gear })); }
  return { ...d, scrap, own, wear: plain(o.wear), earned: num(o.earned), wins: num(o.wins), beaten: plain(o.beaten) };
}
export const unlocked = id => typeof id === 'number' || FREE.includes(id) || !!S.beaten[id];
function clean(o) {
  const d = fresh(); if (!o || typeof o !== 'object') return d; if (o.v === 1) o = upgrade(o); if (o.v !== 2 && o.v !== 3) return d; const own = plain(o.own), beaten = plain(o.beaten); if (own['skin:drifter']) { own['skin:ronin'] = 1; delete own['skin:drifter']; }
  const builds = (Array.isArray(o.builds) ? o.builds : []).slice(0, SLOTS_MAX).map(tidy); if (!builds.length) builds.push(tidy(FIRST[0])); const pick = { ...d.pick, ...plain(o.pick) }, ok = (r, x) => typeof r === 'number' && o.v === 3 && r >= 0 && r < builds.length ? r | 0 : ROBOTS[r] && (FREE.includes(r) || beaten[r]) ? r : x;
  pick.p = [ok(pick.p?.[0], 'iron'), ok(pick.p?.[1], 'volt')]; pick.cur = Math.min(builds.length - 1, Math.max(0, num(pick.cur) | 0)); if (o.v === 2) pick.mode = 'keys';
  const wear = {}; for (const id in ROBOTS) { const w = plain(o.wear?.[id]); wear[id] = { ...(SKINS[w.skin] && own['skin:' + w.skin] ? { skin: w.skin } : {}), ...(GEAR[w.gear] && own['gear:' + w.gear] ? { gear: w.gear } : {}) }; }
  return { v: 3, scrap: num(o.scrap), earned: num(o.earned), own, beaten, wins: num(o.wins), best: num(o.best), wear, builds, rival: ROBOTS[o.rival] ? o.rival : o.rival === 'wild' ? 'wild' : 'volt', wild: tidy(o.wild || d.wild), pick };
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
export const wearing = id => S.wear[id] ??= {};
