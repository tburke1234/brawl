// The fight itself: no graphics, one call to step() per 1/60 s. The same inputs always give the same fight.
// Fighters belong to a team: 0 is the players, 1 is the other player, the bot or the boss.
import { ROBOTS, ABILITIES, MOVES, COMBO, ESCAPE_STEPS, RULES, GUARD, BOSSES, PARTY } from './data.js';
import { customRobot, tuned } from './parts.js';

export const BUTTONS = ['jump', 'punch', 'kick', 'dodge', 'a1', 'a2', 'a3'];
const TUNE_OF = { missile: 'missiles', bullet: 'turret', round: 'gatling', shell: 'mortar', bomb: 'cluster', bomblet: 'cluster', laserbolt: 'drone' };
const BUFFER = 14, G = 20 / 3600, STUNNED = new Set(['hit', 'kneel']);
const FLOORED = new Set(['launch', 'down', 'getup', 'ko', 'change', 'held']);

/** spec: { id, team, custom?, boss?, party? } */
export function makeFighter(spec, i, x) {
  const r = spec.boss ? BOSSES[spec.boss].phases[0] : spec.custom ? customRobot(spec.custom) : ROBOTS[spec.id];
  const max = Math.round(r.hp * (spec.boss ? PARTY.hp[(spec.party || 1) - 1] : 1)), mod = r.mod || {};
  return { id: spec.boss ? r.id : spec.id, i, team: spec.team, spec, r, max, x, y: 0, vx: 0, vy: 0, face: spec.team ? -1 : 1, hp: max, state: 'idle', t: 0, inv: 0,
    boss: spec.boss || null, phase: 0, size: spec.boss ? r.size : 1, move: null, ab: null, landed: false, link: -1, linkAt: 0, stun: 0, hitStep: -1, hitN: 0, cds: r.abilities.map((_, n) => spec.boss ? 240 + n * 200 : 0),
    dodgeCd: 0, silenced: 0, immune: 0, rage: 0, guard: GUARD.max * (mod.guard || 1), buf: {}, prev: {}, walk: 0, dir: 0, combo: 0, dealt: 0, starHurt: 0, poise: 0, mod, fx: {}, shield: mod.start || 0, guardMax: GUARD.max * (mod.guard || 1), jumps: 0, fresh: true };
}
export function makeWorld(specs) {
  const boss = specs.some(s => s.boss), n = [0, 0];
  const f = specs.map((s, i) => { const k = n[s.team]++; return makeFighter(s, i, s.team ? (boss ? 3 : 1.9) : boss ? -2 - k * 1.2 : -1.9); });
  return { f, boss, waves: [], shots: [], props: [], stars: [], hole: null, events: [], stop: 0, frame: 0, seed: 7, clock: (boss ? 300 : RULES.roundTime) * 60, live: true, winner: null };
}
const rnd = w => (w.seed = (w.seed * 16807) % 2147483647) / 2147483647;
const body = f => .41 * (f.size > 2.5 ? f.size * .72 : f.size);
/** Distance between two fighters, measured as if both were normal size. */
export const gap = (a, b) => Math.abs(a.x - b.x) - body(a) - body(b) + .82;
export const enemies = (w, f) => w.f.filter(o => o.team !== f.team);
export function other(w, f) {
  let best = null; for (const o of w.f) if (o.team !== f.team && o.state !== 'ko' && !o.gone && (!best || gap(f, o) < gap(f, best))) best = o;
  return best || w.f.find(o => o.team !== f.team);
}
const set = (f, s) => { f.state = s; f.t = 0; };
const emit = (w, type, o) => w.events.push({ type, ...o });
const speedOf = f => (f.rage > 0 ? ABILITIES.rage.speed : f.r.speed) * (f.fx.root > 0 ? 0 : f.fx.slow > 0 ? .55 : 1);
/** Puts a lasting effect on a robot. Bosses can't be rooted, and a firewall chip halves bad ones. */
function afflict(f, k, frames) { if (f.boss && k === 'root') return; f.fx[k] = Math.max(f.fx[k] || 0, Math.round(frames * (f.boss ? .6 : 1 - (f.mod.ward || 0)))); }
/** An ability's numbers for this fighter, with boss changes applied. */
export function abilityOf(f, id) {
  const a = ABILITIES[id], d = f.r.dmg?.[id], q = f.r.tunes?.[id]; if (q) return (abilityOf.c ??= {})[id + '/' + q] ??= tuned(id, q); if (!d) return a;
  const key = f.id + id; return (abilityOf.c ??= {})[key] ??= { ...a, ...d, hits: a.hits?.map(h => ({ ...h, dmg: h.dmg + (d.add || 0), closeDmg: (h.closeDmg || 0) + (d.add || 0) })) };
}

/** The next blow in the combo, or null. Punch always continues it: the robot throws the kicks by itself. */
export function nextInCombo(w, f) {
  const foe = other(w, f);
  return f.link >= 0 && f.link < 7 && (STUNNED.has(foe.state) || foe.boss && foe.state !== 'change' && w.frame - f.linkAt < 26) ? COMBO[f.link + 1] : null;
}

function startMove(w, f, kind, step) {
  const foe = other(w, f), m = MOVES[kind];
  if (f.y === 0) f.face = foe.x >= f.x ? 1 : -1;
  f.move = { kind, step, ...m };
  if (f.r.tempo) { f.move.startup = Math.max(4, Math.round(m.startup * f.r.tempo)); f.move.recovery = Math.round(m.recovery * f.r.tempo); } if (f.r.reach) f.move.reach += f.r.reach;
  if (kind === 'kick' && step === 6) f.move.startup += 3;
  if (f.boss) { const k = step > 0 ? 1.5 : 2.6 + f.size * .3; f.move.startup = Math.round(m.startup * k); f.move.recovery = Math.round(m.recovery * (step === 2 ? 2.6 : 1.9)); f.move.link += 5; f.move.stun += 16; }
  f.landed = false; f.buf = {};
  if (step <= 0) f.combo = 0;
  set(f, 'attack');
  emit(w, 'swing', { i: f.i, kind });
}

export function tryAbility(w, f, n) {
  const id = f.r.abilities[n]; if (!id) return false;
  const a = abilityOf(f, id);
  if (f.cds[n] > 0 || f.silenced > 0) return false;
  if (!f.boss && !!a.whenHit !== STUNNED.has(f.state)) return false;
  if (f.y > 0) return false;
  const foe = other(w, f);
  f.face = foe.x >= f.x ? 1 : -1;
  f.ab = id; f.abHits = 0; f.buf = {}; f.link = -1; f.hitSet = []; f.mark = foe.x; f.markI = foe.i;
  f.cds[n] = Math.round(a.cd * (f.mod.cool || 1)) + (id === 'rage' ? a.lasts : 0); f.did = 0;
  set(f, 'ability');
  emit(w, 'ability', { i: f.i, id });
  if (id === 'vent') { f.inv = a.total; emit(w, 'boom', { x: f.x, r: 1.6 }); w.stop = 8; for (const o of enemies(w, f)) if (gap(f, o) < 2.8) strike(w, f, o, { dmg: a.dmg, kind: 'ability', ability: id, step: -1, knock: 1.6, away: o.x >= f.x ? 1 : -1 }); }
  if (id === 'jetdash') f.inv = 18;
  if (id === 'counter') {
    f.inv = a.total;
    for (const o of enemies(w, f)) if (gap(f, o) < 2.6 && !FLOORED.has(o.state)) {
      if (!o.boss) { set(o, 'kneel'); o.stun = 48; o.hitStep = -1; } o.link = -1;
      emit(w, 'counter', { x: (f.x + o.x) / 2, y: 1.2 * f.size }); w.stop = 10;
    }
  }
  return true;
}

/** Lands one hit. Returns 'miss', 'blocked' or 'hit'. */
export function strike(w, a, d, h) {
  if (d.inv > 0 || FLOORED.has(d.state)) return 'miss';
  const x = d.x - a.face * .25 * d.size, y = d.y + (h.kind === 'kick' ? 1.5 : 1.38) * Math.min(d.size, 1 + (a.size - 1) * .5 + .15);
  let k = a.rage > 0 ? ABILITIES.rage.boost : 1; const M = a.mod;
  if (h.kind === 'ability') k *= 1 + (M.abil || 0); if (h.step === 7) k *= 1 + (M.finish || 0); if (M.last && a.hp < a.max * .3) k *= 1 + M.last;
  if (a.fx.surge > 0) { k *= 1.7; a.fx.surge = 0; } if (M.opener && a.fresh) k *= 1 + M.opener; a.fresh = false; if (d.fx.weak > 0) k *= 1.2; if (d.fx.stance > 0) k *= .75;
  const dmg = Math.max(1, Math.round(h.dmg * k));
  if (d.state === 'ability' && ['block', 'rebound', 'parry', 'riposte', 'throwback'].includes(d.ab)) {
    emit(w, 'block', { x, y, i: d.i }); w.stop = 5;
    if (!h.wave && !a.boss) a.vx = -a.face * .07;
    if (d.ab === 'rebound') {
      const back = Math.round(dmg / 2); emit(w, 'rebound', { x: a.x, y: 1.3 * a.size, dmg: back, i: a.i }); set(d, 'idle'); d.inv = 14; hurt(w, a, d, back);
    } else if (d.ab === 'riposte' || d.ab === 'throwback') {
      const thrown = d.ab === 'throwback', near = !h.wave && gap(a, d) < 2.6; set(d, 'attack'); d.move = { kind: 'punch', step: -1, startup: 4, active: 1, recovery: 16, reach: 0 }; d.landed = 'done'; d.inv = 20; emit(w, 'counter', { x, y });
      if (near && !FLOORED.has(a.state)) { a.state = 'hit'; a.inv = 0; strike(w, d, a, { dmg: abilityOf(d, thrown ? 'throwback' : 'riposte').dmg, kind: 'ability', ability: thrown ? 'throwback' : 'riposte', step: -1, knock: thrown ? 2.4 : 1, away: thrown ? -d.face : d.face, grab: true }); return 'blocked'; }
    } else if (d.ab === 'parry') {
      set(d, 'idle'); d.inv = 14; emit(w, 'counter', { x, y });
      if (!h.wave && !a.boss && !FLOORED.has(a.state)) { set(a, 'kneel'); a.stun = 48; a.hitStep = -1; a.link = -1; }
    }
    return 'blocked';
  }
  if (d.state === 'guard' && !h.grab) {
    d.guard -= h.crush ? 999 : GUARD.perHit; d.vx = a.face * .05; if (!a.boss) a.vx = -a.face * .03;
    emit(w, 'block', { x, y, i: d.i }); w.stop = 4;
    hurt(w, d, a, Math.max(1, Math.round(dmg * (h.kind === 'ability' ? GUARD.ability : GUARD.basic))));
    if (d.state === 'guard' && d.guard <= 0) breakGuard(w, d);
    return 'blocked';
  }
  const wasStunned = STUNNED.has(d.state), linked = h.step > 0;
  a.combo++; d.hitN++; d.lastHit = w.frame; d.took = h.kind;
  const final = h.step === 7, big = !!h.knock || final;
  emit(w, 'hit', { x, y, dmg, i: d.i, by: a.i, big, final, kind: h.kind, step: h.step, ability: h.ability, combo: a.combo });
  w.stop = d.boss ? (big ? 7 : 3) : final ? 13 : big ? 10 : h.step === 6 ? 8 : h.kind === 'kick' ? 5 : 4;
  if (hurt(w, d, a, dmg)) return 'hit';
  const heal = h.kind === 'ability' && ABILITIES[TUNE_OF[h.ability] || h.ability] && a.r.tunes?.[TUNE_OF[h.ability] || h.ability] === 'leech'; if (heal && a.hp > 0) a.hp = Math.min(a.max, Math.round(a.hp + dmg * .3));
  if (d.mod.thorns && !h.wave) { const back = Math.max(1, Math.round(dmg * d.mod.thorns)); if (a.hp > back) a.hp -= back; }
  if (!d.boss && (d.fx.stance > 0 || d.state === 'ability' && d.t < (ABILITIES[d.ab]?.armored || 0))) { w.stop = 4; return 'hit'; }
  if (d.boss) {                                  // bosses don't flinch, but enough damage dazes them
    d.poise += dmg; if (d.poise >= PARTY.daze * PARTY.hp[(d.spec.party || 1) - 1] && d.y === 0 && !d.gone && !(d.state === 'ability' && ['vanish', 'verdict'].includes(d.ab))) { d.poise = 0; set(d, 'dazed'); d.stun = 105; d.ab = null; d.move = null; emit(w, 'dazed', { i: d.i, x: d.x }); }
    return 'hit';
  }
  d.link = -1; d.move = null; d.ab = null; d.combo = 0; d.face = a.x >= d.x ? 1 : -1;
  if (big || d.y > .15) return launch(d, h.away || a.face, h.knock || 1), 'hit';
  if (wasStunned && !linked && !h.keep) {       // out of order: shove away, so no endless jabs
    set(d, 'hit'); d.stun = 14; d.inv = 26; d.hitStep = -1; d.vx = a.face * .16; return 'hit';
  }
  set(d, h.step === 6 ? 'kneel' : 'hit');
  d.stun = h.step === 6 ? 46 : h.stun; d.hitStep = h.step; d.vx = a.face * (h.push || .03);
  return 'hit';
}
/** Takes health away. Returns true if that ended a phase or a robot. */
function hurt(w, d, by, n) {
  if (d.shield > 0) { const s = Math.min(d.shield, n); d.shield -= s; n -= s; emit(w, 'soak', { i: d.i, x: d.x }); if (n <= 0) return false; }
  by.dealt += Math.min(n, d.hp); d.hp -= n; const back = (by.mod.siphon || 0) + (by.fx.siphon > 0 ? .3 : 0); if (back && by !== d && by.hp > 0) by.hp = Math.min(by.max, Math.round(by.hp + n * back));
  if (d.hp > 0) return false;
  d.hp = 0;
  if (d.boss && d.phase === 0) {                 // second form
    set(d, 'change'); d.y = 0; d.vx = 0; d.inv = 999; d.rage = 0; d.ab = null; d.move = null; w.hole = null; w.waves = []; w.stop = 14; emit(w, 'change', { i: d.i, x: d.x });
  } else knockout(w, d, by);
  return true;
}
function changeForm(w, f) {
  const r = BOSSES[f.boss].phases[1];
  f.phase = 1; f.r = r; f.id = r.id; f.size = r.size; f.max = f.hp = Math.round(r.hp * PARTY.hp[(f.spec.party || 1) - 1]); f.cds = r.abilities.map((_, n) => 200 + n * 260); f.silenced = 0; f.link = -1;
  if (r.still) f.x = 3.2;
  emit(w, 'phase', { i: f.i, id: r.id, x: f.x });
  for (const p of enemies(w, f)) {              // teammates get patched up between phases
    if (p.state === 'ko') { p.hp = p.max * PARTY.revive; set(p, 'getup'); p.thud = false; p.inv = 40; } else p.hp = Math.min(p.max, p.hp + p.max * PARTY.heal);
    p.hp = Math.round(p.hp); if (Math.abs(p.x - f.x) < 3 && !FLOORED.has(p.state)) { launch(p, p.x < f.x ? -1 : 1, 1.6); }
  }
}
function breakGuard(w, d) { d.guard = 0; set(d, 'hit'); d.stun = GUARD.broken; d.hitStep = -1; d.hitN++; emit(w, 'guardbreak', { x: d.x, i: d.i }); }
function launch(d, dir, power) { set(d, 'launch'); d.vx = dir * .062 * power; d.vy = .085 + .02 * Math.min(power, 2); d.y = Math.max(d.y, .02); d.inv = 999; }
function knockout(w, d, by) {
  d.hp = 0;
  if (d.boss) { set(d, 'ko'); d.vx = 0; } else { launch(d, d.x >= by.x ? 1 : -1, 1.4); d.state = 'ko'; }
  d.move = null; d.ab = null;
  if (w.live && w.f.every(o => o.team !== d.team || o.state === 'ko')) { w.live = false; w.winner = 1 - d.team; w.stop = 20; emit(w, 'ko', { i: d.i, x: d.x, end: true }); } else emit(w, 'ko', { i: d.i, x: d.x });
}

function act(w, f, inp) {                        // free to choose: move, attack, dodge, use an ability
  const foe = other(w, f), dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
  if (f.y > 0) {
    if (f.buf.jump && f.jumps < (f.mod.jumps || 0)) { f.jumps++; f.vy = .118; f.buf.jump = 0; if (dir) f.vx = dir * .07; emit(w, 'jump', { i: f.i, x: f.x, air: 1, y: f.y }); return; }
    if (f.mod.glide && inp.jump && f.vy < -.02) f.vy = -.02;
    if (f.buf.kick || f.buf.punch) { f.vx = f.face * Math.max(.06, Math.abs(f.vx)); startMove(w, f, 'fly', -1); }
    return;
  }
  f.face = foe.x >= f.x ? 1 : -1;
  if (inp.use && f.boss && tryAbility(w, f, inp.use - 1)) return;
  if (f.buf.dodge && f.dodgeCd <= 0) return dodge(w, f, dir);
  for (let n = 0; n < 3; n++) if (f.buf['a' + (n + 1)] && tryAbility(w, f, n)) return;
  const next = nextInCombo(w, f);
  if (next && (f.buf.punch || f.buf[next])) return startMove(w, f, next, f.link + 1);
  if (f.buf.punch) return startMove(w, f, 'punch', 0);
  if (f.buf.kick) return startMove(w, f, 'kick', -1);
  if (inp.block && f.guard >= GUARD.least) { f.vx = 0; set(f, 'guard'); return; }
  f.dir = dir * f.face; f.vx = dir * RULES.walk * speedOf(f) / 60; f.walk += Math.abs(f.vx) / f.size;
  if (f.buf.jump && !(f.fx.root > 0)) { f.jumps = 0; f.vy = .128; f.y = .001; f.buf.jump = 0; f.vx *= 1.25; emit(w, 'jump', { i: f.i, x: f.x }); }
}
function dodge(w, f, dir) {
  f.dodgeDir = dir || -f.face; f.dodgeCd = f.mod.dodge || RULES.dodgeCd; f.fx.root = 0; f.inv = 18; f.buf = {}; f.link = -1; f.vy = 0;
  set(f, 'dodge'); emit(w, 'dodge', { i: f.i, x: f.x });
}

function runAttack(w, f) {
  const m = f.move, foe = other(w, f), d = gap(f, foe), t = f.t;
  if (m.kind !== 'fly') {
    f.vx *= .7;
    if (t < m.startup && d > 1.02) f.vx = f.face * Math.min(m.step > 0 ? .13 : .045, (d - 1) / (m.startup - t));
  }
  if (!f.landed && t >= m.startup && t < m.startup + m.active) {
    for (const o of f.boss ? enemies(w, f) : [foe]) {
      const ahead = (o.x - f.x) * f.face > -.3, dy = o.y - f.y;
      if (!ahead || gap(f, o) > m.reach + (f.size - 1) * .25 || dy > 1.05 * f.size || dy < -1.05 * o.size) continue;
      const kick = m.kind !== 'punch', alone = m.step < 0, last = f.boss && m.step === 2;
      const res = strike(w, f, o, { kind: kick ? 'kick' : 'punch', dmg: kick ? f.r.kick : f.r.punch, step: f.boss ? Math.min(m.step, 1) : m.step, stun: m.stun,
        push: alone ? .1 : m.push, knock: last ? 1.3 : alone && f.r.launchKick ? (f.boss ? 3.4 : 1.2) : 0 });
      if (res !== 'miss') { f.landed = res; f.hitAt = t; if (res === 'hit') { f.link = m.step; f.linkAt = w.frame; } else f.link = -1; }
    }
    if (f.state !== 'attack') return;
  }
  if (f.landed && m.step >= 0 && t >= f.hitAt + m.link) {
    if (f.boss) { if (m.step < 2) return startMove(w, f, COMBO[m.step + 1], m.step + 1); }
    else if (f.landed === 'hit') { const next = nextInCombo(w, f); if (next && (f.buf.punch || f.buf[next])) return startMove(w, f, next, m.step + 1); }
  }
  if (m.kind === 'fly') { if (f.y === 0 && t > 2) set(f, 'idle'); return; }
  if (t >= m.startup + m.active + m.recovery + (!f.landed && m.missed || 0)) { set(f, 'idle'); if (f.landed !== 'hit') f.link = -1; }
}

/** Hits every enemy that `test` accepts. */
const area = (w, f, test, h) => { for (const o of enemies(w, f)) if (test(o)) strike(w, f, o, { kind: 'ability', ability: f.ab, step: -1, away: o.x >= f.x ? 1 : -1, ...h }); };

function runAbility(w, f) {
  const a = abilityOf(f, f.ab), foe = other(w, f), t = f.t, d = gap(f, foe), id = f.ab;
  f.vx = 0;
  if (a.dash && t >= a.dash[0] && t < a.dash[1] && (d > .95 || id === 'charge') && !(f.abHits && id === 'onslaught')) f.vx = f.face * a.dash[2];
  (a.hits || []).forEach((h, n) => {
    if (t < h.at || t > (h.until ?? h.at + 2)) return;
    for (const o of f.boss ? enemies(w, f) : [foe]) {
      const key = n * 10 + o.i; if (f.hitSet.includes(key)) continue;
      const D = gap(f, o);
      if (D <= h.reach + (f.size - 1) * .3 && (a.around || (o.x - f.x) * f.face > -.3) && o.y < (h.high || 1.05) * f.size) {
        const res = strike(w, f, o, { ...h, dmg: h.close && D <= h.close ? h.closeDmg : h.dmg, kind: 'ability', ability: id, step: -1, keep: true });
        if (res !== 'miss') { f.abHits++; f.hitSet.push(key); if (a.burn && res === 'hit') afflict(o, 'burn', a.burn); }
        if (f.state !== 'ability') return;
      }
    }
  });
  if (f.state !== 'ability') return;
  switch (id) {
    case 'shock': if (t === a.at) {
      const hit = d <= a.reach && (foe.x - f.x) * f.face > 0 && foe.inv <= 0 && foe.immune <= 0 && !(foe.state === 'ability' && ['block', 'rebound', 'parry'].includes(foe.ab)), n = f.r.abilities.indexOf('shock');
      if (hit) { foe.silenced = foe.boss ? PARTY.shock : a.lasts; if (foe.boss) foe.immune = PARTY.shock + PARTY.shockRest; f.cds[n] = a.cd + a.lasts; }
      emit(w, 'zap', { i: f.i, hit, at: foe.i });
    } break;
    case 'rage': if (t === a.at) { f.rage = a.lasts; emit(w, 'rage', { i: f.i }); } break;
    case 'blaster': case 'acid': case 'net': case 'disc': case 'rocketfist': case 'rail': if (t === a.at) shoot(w, f, id, a); break;
    case 'plasma': case 'rocket': if (t === a.at) shoot(w, f, id, a); break;
    case 'gatling': if (t >= a.at && t < a.at + 48 && (t - a.at) % 4 === 0) shoot(w, f, 'round', a, { y: 1.28 + ((t * 7) % 5) * .035 }); break;
    case 'mortar': case 'cluster': if (t === a.at) { const n = 46, dx = foe.x + (foe.vx || 0) * 14 - f.x; shoot(w, f, id === 'mortar' ? 'shell' : 'bomb', a, { x: f.x, y: 2, vx: dx / n, dir: Math.sign(dx) || 1, vy: G * n / 2 - 1.9 / n }); } break;
    case 'scatter': if (t === a.at) { emit(w, 'spray', { i: f.i, x: f.x, dir: f.face, hot: 1 }); f.vx = -f.face * .06; const near = Math.max(.25, Math.min(1, 1.35 - d / a.reach)); if (d <= a.reach && (foe.x - f.x) * f.face > -.3 && foe.y < 1.3) strike(w, f, foe, { dmg: a.dmg * near, kind: 'ability', ability: id, step: -1, stun: 20, knock: near > .7 ? 1.2 : 0, keep: true, push: .08 }); } break;
    case 'sonic': if (t === a.at) { emit(w, 'sonic', { x: f.x, dir: f.face }); if (d <= a.reach && (foe.x - f.x) * f.face > -.3) strike(w, f, foe, { dmg: a.dmg, kind: 'ability', ability: id, step: -1, knock: 2.3, crush: true }); } break;
    case 'tesla': if (t === a.at) { const hit = d <= a.reach && (foe.x - f.x) * f.face > -.3 && foe.inv <= 0 && !FLOORED.has(foe.state); emit(w, 'zap', { i: f.i, hit, at: foe.i, soft: 1 }); if (hit && strike(w, f, foe, { dmg: a.dmg, kind: 'ability', ability: id, step: -1, stun: 24, keep: true }) === 'hit') foe.cds = foe.cds.map(c => c + a.delay); } break;
    case 'orbital': if (t === a.at) w.props.push({ k: 'orbital', x: foe.x, by: f.i, t: 0, life: a.fuse, dmg: a.dmg }); break;
    case 'drone': if (t === a.at) { w.props = w.props.filter(p => !(p.k === 'drone' && p.by === f.i)); w.props.push({ k: 'drone', x: f.x - f.face * .6, by: f.i, t: 0, life: a.life, dmg: a.dmg }); } break;
    case 'missiles': if (t >= a.at && t < a.at + 24 && (t - a.at) % 8 === 0) shoot(w, f, 'missile', a, { y: 1.9 + (t - a.at) * .01, vy: .06, vx: f.face * .07 }); break;
    case 'mine': if (t === a.at) { w.props = w.props.filter(p => !(p.k === 'mine' && p.by === f.i && w.props.filter(q => q.k === 'mine' && q.by === f.i).length > 1 && p === w.props.find(q => q.k === 'mine' && q.by === f.i))); w.props.push({ k: 'mine', x: f.x + f.face * .7, by: f.i, t: 0, life: 1200, dmg: a.dmg }); } break;
    case 'turret': if (t === a.at) w.props.push({ k: 'turret', x: Math.max(-6.8, Math.min(6.8, f.x - f.face * .7)), by: f.i, t: 0, life: 480, dmg: a.dmg }); break;
    case 'coolant': if (t === a.at) { emit(w, 'spray', { i: f.i, x: f.x, dir: f.face }); if (d <= a.reach && (foe.x - f.x) * f.face > -.3 && foe.y < 1.4) { if (strike(w, f, foe, { dmg: a.dmg, kind: 'ability', ability: id, step: -1, stun: 16, keep: true }) !== 'miss') afflict(foe, 'slow', a.slow); } } break;
    case 'grapple': if (t === a.at) { const hit = d <= a.reach && foe.inv <= 0 && !FLOORED.has(foe.state) && foe.y < 1; emit(w, 'line', { i: f.i, at: foe.i, hit }); if (hit) { if (foe.boss) f.x = foe.x - f.face * (body(foe) + .7); else if (strike(w, f, foe, { dmg: a.dmg, kind: 'ability', ability: id, step: -1, stun: 34, keep: true }) === 'hit' && foe.state === 'hit') { foe.pull = f.i; foe.vx = 0; foe.stun = 40; } } } break;
    case 'throw': if (t === a.at && d <= a.reach && foe.y < .7 && !foe.boss) { if (foe.state === 'guard') set(foe, 'hit'); strike(w, f, foe, { dmg: a.dmg, kind: 'ability', ability: id, step: -1, knock: 2.2, away: -f.face, grab: true }); } else if (t === a.at && foe.boss && d <= a.reach + .6) strike(w, f, foe, { dmg: a.dmg, kind: 'ability', ability: id, step: -1, knock: 1 }); break;
    case 'deflect': case 'stance': case 'overclock': case 'surge': case 'siphon': if (t === a.at) { f.fx[id] = a.lasts; emit(w, 'buff', { i: f.i, x: f.x, k: id }); } break;
    case 'barrier': if (t === a.at) { f.shield = Math.max(f.shield, a.shield); f.fx.barrier = a.lasts; emit(w, 'buff', { i: f.i, x: f.x, k: id }); } break;
    case 'repair': if (t === a.at) { f.fx.repair = a.lasts; emit(w, 'buff', { i: f.i, x: f.x, k: id }); } break;
    case 'magnetize': if (t === a.at) { afflict(foe, 'magnet', a.lasts); foe.magnetBy = f.i; emit(w, 'buff', { i: f.i, x: f.x, k: id }); } break;
    case 'blink': if (t === a.at - 5) { emit(w, 'vanish', { i: f.i, x: f.x }); f.inv = 12; } if (t === a.at) { f.x = Math.max(-RULES.wall, Math.min(RULES.wall, foe.x + (foe.x > f.x ? 1 : -1) * (body(foe) + .75))); f.face = foe.x >= f.x ? 1 : -1; emit(w, 'vanish', { i: f.i, x: f.x }); set(f, 'idle'); return; } break;
    case 'stomp': f.y = t < a.at ? Math.sin(Math.max(0, (t - 7) / (a.at - 7)) * Math.PI) * 1.7 : 0; if (t > 7 && t < a.at) f.vx = f.face * Math.min(.07, Math.max(0, d - .8) / (a.at - t)); if (t === a.at) { emit(w, 'quake', { x: f.x, size: .8 }); area(w, f, o => gap(f, o) < a.near && o.y < .8, { dmg: a.dmg, knock: 1.1 }); } break;
    case 'emp': if (t === a.at) { emit(w, 'emp', { x: f.x }); for (const o of enemies(w, f)) if (gap(f, o) < a.near && o.inv <= 0 && o.immune <= 0) { o.silenced = Math.max(o.silenced, o.boss ? PARTY.shock : Math.round(a.lasts * (1 - (o.mod.ward || 0)))); if (o.boss) o.immune = PARTY.shock + PARTY.shockRest; } area(w, f, o => gap(f, o) < a.near, { dmg: a.dmg, stun: 20, keep: true }); w.props = w.props.filter(p => p.by === f.i || Math.abs(p.x - f.x) > 4); } break;
    case 'quake': case 'meteor': {
      const up = id === 'meteor' ? 26 : 10, high = id === 'meteor' ? 3.6 : 1.5;
      f.y = t < a.at ? Math.sin(Math.min(1, Math.max(0, (t - up) / (a.at - up))) * Math.PI) * high : 0;
      if (id === 'meteor' && t > up && t < a.at) f.vx = Math.max(-.12, Math.min(.12, (f.mark - f.x) / (a.at - t)));
      if (t === a.at) {
        emit(w, 'quake', { x: f.x, size: f.size }); w.stop = 6; const hit = [];
        for (const o of enemies(w, f)) if (gap(f, o) <= a.near && o.y < .9) { strike(w, f, o, { dmg: id === 'meteor' ? a.slam : a.slam + a.wave, kind: 'ability', ability: id, step: -1, knock: 1.4, away: o.x >= f.x ? 1 : -1 }); hit.push(o.i); }
        if (hit.length < enemies(w, f).length) for (const s of [-1, 1]) w.waves.push({ x: f.x + s * .6 * f.size, dir: s, by: f.i, life: 100, dmg: a.wave, big: id === 'meteor', hit });
      }
      break;
    }
    case 'charge': if (t > 60 && Math.abs(f.x) >= RULES.wall - .02) { emit(w, 'quake', { x: f.x, size: 1.2 }); set(f, 'dazed'); f.stun = 90; return; } break;
    case 'vanish': {
      const o = w.f[f.markI]; if (t === 24) emit(w, 'vanish', { i: f.i, x: f.x });
      f.gone = t >= 24 && t < a.at - 12; if (t >= 20 && t < a.at) f.inv = 3;
      if (t === a.at - 12) { if (o.state === 'ko') f.markI = foe.i; const q = w.f[f.markI]; f.x = q.x - q.face * 1.15; f.face = q.x >= f.x ? 1 : -1; emit(w, 'vanish', { i: f.i, x: f.x }); }
      if (t === a.at) { const q = w.f[f.markI]; f.caught = q.inv <= 0 && !FLOORED.has(q.state) && gap(f, q) < 2.2; if (f.caught) hold(q, f); }
      if (t === a.at + 26 && f.caught) release(w, f, a.dmg);
      break;
    }
    case 'verdict':
      if (t === a.at) { f.caught = foe.inv <= 0 && !FLOORED.has(foe.state) && d < a.reach && foe.y < .7; f.markI = foe.i; if (f.caught) hold(foe, f); else { set(f, 'dazed'); f.stun = 46; return; } }
      if (t === a.hit) release(w, f, a.dmg); break;
    case 'slam': if (t === a.at) { emit(w, 'boom', { x: f.mark, r: 1.3 }); area(w, f, o => Math.abs(o.x - f.mark) < 1.15 && o.y < .7, { dmg: a.dmg, knock: 1.2 }); } break;
    case 'sweep': if (t === a.at) { emit(w, 'sweep', { x: f.x, dir: f.face }); area(w, f, o => (o.x - f.x) * f.face > -1 && o.y < .5, { dmg: a.dmg, knock: 1.1 }); } break;
    case 'roar': if (t === a.at) { emit(w, 'roar', { i: f.i, x: f.x }); area(w, f, () => true, { dmg: a.dmg, knock: 2.4 }); } break;
    case 'beam': if (t === a.at) { emit(w, 'beam', { i: f.i }); area(w, f, o => (o.x - f.x) * f.face > -.5, { dmg: a.dmg, knock: 2.6 }); } break;
    case 'hole': if (t === a.at) { w.hole = { x: -.6, t: 0, by: f.i }; w.f.forEach(o => { o.starHurt = 0; }); emit(w, 'hole', { x: -.6 }); } break;
  }
  if (t >= a.total) { set(f, 'idle'); f.gone = false; }
}
function shoot(w, f, k, a, o = {}) {
  const S = { blaster: { v: .24, life: 80 }, acid: { v: .2, life: 80 }, net: { v: .19, life: 60 }, disc: { v: .2, life: 110 }, rocketfist: { v: .2, life: 70 }, rail: { v: .62, life: 40 }, missile: { v: .1, life: 130 }, bullet: { v: .3, life: 60 }, round: { v: .38, life: 40 }, laserbolt: { v: .36, life: 50 }, rocket: { v: .15, life: 110 }, plasma: { v: .075, life: 150 }, shell: { v: 0, life: 200 }, bomb: { v: 0, life: 200 }, bomblet: { v: 0, life: 120 } }[k];
  w.shots.push({ k, x: f.x + f.face * .75, y: 1.3, dir: f.face, vx: f.face * S.v * (a.fast || 1), vy: 0, by: f.i, life: S.life, dmg: a.dmg, blast: a.blast, hit: 0, ...o }); emit(w, 'shot', { i: f.i, k });
}
/** Lasting effects that tick: fire, repairs, magnets, shields wearing off. */
function tickFx(w, f) {
  const X = f.fx; for (const k in X) if (X[k] > 0) X[k]--;
  if (f.state === 'ko' || !w.live) return;
  if (X.burn > 0 && X.burn % 30 === 0) { emit(w, 'burn', { i: f.i, x: f.x, fire: 1 }); hurt(w, f, other(w, f), 6); }
  if (X.repair > 0 && X.repair % 10 === 0) f.hp = Math.min(f.max, f.hp + 6);
  if (X.barrier === 0) { X.barrier = -1; f.shield = 0; }
  if (X.magnet > 0 && !FLOORED.has(f.state) && f.state !== 'dodge') { const b = w.f[f.magnetBy], dx = b.x - f.x; if (Math.abs(dx) > 1.1) f.x += Math.sign(dx) * (f.boss ? .015 : .045); }
  if (f.pull !== undefined) { const b = w.f[f.pull]; if (f.state === 'hit' && gap(f, b) > 1.05) f.x += Math.sign(b.x - f.x) * Math.min(.42, gap(f, b) - 1); else f.pull = undefined; }
  if (X.overclock > 0) f.cds = f.cds.map((c, n) => f.r.abilities[n] !== 'overclock' && c > 0 ? Math.max(0, c - 2) : c);
}
function runShots(w) {
  w.shots = w.shots.filter(s => {
    const by = w.f[s.by]; s.life--;
    if (s.k === 'missile') { const o = other(w, by), tx = o.x - s.x, ty = o.y + 1.1 * o.size - s.y, L = Math.hypot(tx, ty) || 1, g = s.life < 112 ? .16 : .03; s.vx += (tx / L * .15 - s.vx) * g; s.vy += (ty / L * .15 - s.vy) * g; if (s.y < .12) return void emit(w, 'pop', { x: s.x, y: .1 }); }
    if (s.k === 'rocket') s.vx *= 1.018;
    if (s.k === 'shell' || s.k === 'bomb' || s.k === 'bomblet') {
      s.vy -= G; const near = enemies(w, by).some(o => o.y < 1.2 && o.inv <= 0 && !FLOORED.has(o.state) && Math.abs(o.x - s.x) < body(o) && s.y < o.y + 1.6 * o.size && s.vy < 0);
      if (s.y <= .15 || near) { blast(w, by, s); if (s.k === 'bomb') for (const v of [-1.5, -.5, .5, 1.5]) w.shots.push({ ...s, k: 'bomblet', y: .4, vx: v * .024, vy: .09 + Math.abs(v) * .008, life: 120, hit: 0 }); return false; }
      s.x += s.vx; s.y += s.vy; return Math.abs(s.x) < RULES.wall + 1;
    }
    if (s.k === 'disc' && !s.back && s.life < 82) { s.back = 1; s.hit = 0; s.vx *= -1; }
    s.x += s.vx; s.y += s.vy;
    if (s.k === 'disc' && s.back && Math.abs(s.x - by.x) < .5) return false;
    for (const o of enemies(w, by)) {
      if (s.hit & 1 << o.i || Math.abs(o.x - s.x) > body(o) + Math.abs(s.vx) * .5 || s.y > o.y + 1.95 * o.size || s.y < o.y - .1) continue;
      if (o.fx.deflect > 0) { s.by = o.i; s.vx = -s.vx * 1.2; s.vy *= -1; s.hit = 0; s.life = Math.max(s.life, 60); emit(w, 'block', { x: s.x, y: s.y, i: o.i }); return true; }
      if (s.k === 'rocket') { by.face = s.vx >= 0 ? 1 : -1; blast(w, by, s); return false; }
      const a = abilityOf(by, TUNE_OF[s.k] || s.k), face = by.face; by.face = s.vx >= 0 ? 1 : -1;
      const res = strike(w, by, o, { dmg: s.dmg, kind: 'ability', ability: s.k, step: -1, stun: s.k === 'bullet' || s.k === 'laserbolt' ? 5 : s.k === 'round' ? 11 : 20, push: .05, knock: { rocketfist: 1.1, rail: 1.5, plasma: 1.4 }[s.k] || 0, wave: true, keep: true }); by.face = face;
      if (res === 'miss') continue; if (res === 'hit') { if (a.root) afflict(o, 'root', a.root); if (a.weak) afflict(o, 'weak', a.weak); }
      if (s.k === 'disc' && res === 'hit') { s.hit |= 1 << o.i; continue; } emit(w, 'pop', { x: s.x, y: s.y }); return false;
    }
    return s.life > 0 && Math.abs(s.x) < RULES.wall + 2;
  });
  w.props = w.props.filter(p => {
    p.t++; p.life--; const by = w.f[p.by], foes = enemies(w, by).filter(o => o.state !== 'ko'); if (p.life <= 0) { if (p.k !== 'orbital') return void emit(w, 'pop', { x: p.x, y: p.k === 'drone' ? 2.1 : .3 }); emit(w, 'orbital', { x: p.x }); for (const o of foes) if (Math.abs(o.x - p.x) < 1 + body(o) - .41 && o.y < 3) strike(w, by, o, { dmg: p.dmg, kind: 'ability', ability: 'orbital', step: -1, knock: 1.8, wave: true, away: o.x >= p.x ? 1 : -1 }); return false; }
    if (p.k === 'orbital') return true;
    if (p.k === 'drone') { if (by.state === 'ko') return false; p.x += (by.x - by.face * .95 - p.x) * .06; if (p.t > 25 && p.t % 36 === 0 && foes.length) { const o = other(w, by), dir = o.x >= p.x ? 1 : -1; shoot(w, by, 'laserbolt', { dmg: p.dmg }, { x: p.x + dir * .2, y: 1.9, vx: dir * .34, vy: -.018, dir }); } return true; }
    if (p.k === 'mine') { if (p.t > 40 && foes.some(o => Math.abs(o.x - p.x) < .55 + body(o) - .41 && o.y < .35 && o.inv <= 0 && !FLOORED.has(o.state))) { emit(w, 'boom', { x: p.x, r: 1.2 }); for (const o of foes) if (Math.abs(o.x - p.x) < 1.2 + body(o) - .41 && o.y < 1) strike(w, by, o, { dmg: p.dmg, kind: 'ability', ability: 'mine', step: -1, knock: 1.3, wave: true, away: o.x >= p.x ? 1 : -1 }); return false; } }
    else if (p.t > 25 && p.t % 34 === 0 && foes.length) { const o = foes.sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0], dir = o.x >= p.x ? 1 : -1; shoot(w, by, 'bullet', { dmg: p.dmg }, { x: p.x + dir * .35, y: .95, vx: dir * .28, dir, vy: 0 }); }
    if (p.k === 'turret' && foes.some(o => o.state === 'attack' && o.landed === false && o.t >= o.move.startup && Math.abs(o.x + o.face * .8 - p.x) < .55)) { emit(w, 'pop', { x: p.x, y: .6 }); return false; }
    return true;
  });
}
/** An explosion that hurts everyone near it. */
function blast(w, by, s) {
  emit(w, 'boom', { x: s.x, y: Math.max(.15, s.y), r: s.blast, fire: 1 });
  for (const o of enemies(w, by)) if (Math.abs(o.x - s.x) < s.blast + body(o) - .41 && s.y < o.y + 1.8 * o.size && o.y < s.y + 1.3) strike(w, by, o, { dmg: s.dmg, kind: 'ability', ability: s.k, step: -1, stun: 18, knock: s.k === 'bomblet' || s.k === 'bomb' ? 0 : 1.2, wave: true, keep: true, away: o.x >= s.x ? 1 : -1 });
}
function hold(o, f) { set(o, 'held'); o.vx = 0; o.y = 0; o.by = f.i; o.link = -1; o.ab = null; o.move = null; }
function release(w, f, dmg) { const o = w.f[f.markI]; if (o.state !== 'held') return; o.state = 'hit'; o.inv = 0; o.y = .3; strike(w, f, o, { dmg, kind: 'ability', ability: f.ab, step: -1, knock: 3.4, grab: true }); }

function runHole(w) {
  const H = w.hole, a = ABILITIES.hole, f = w.f[H.by]; H.t++;
  const foes = enemies(w, f);
  if (H.t < 130) for (const o of foes) {
    if (o.state === 'ko' || o.state === 'dodge') continue;
    const dx = H.x - o.x; if (Math.abs(dx) > .15) o.x += Math.sign(dx) * .043 * Math.min(1, H.t / 30);
    if (H.t % 12 === 0 && H.t > 8 && Math.abs(dx) < 1.35 && o.inv <= 0 && o.state !== 'held') { emit(w, 'burn', { i: o.i, x: o.x }); hurt(w, o, f, a.pull / 10); }
  }
  if (H.t === 140) { emit(w, 'boom', { x: H.x, r: 4, dark: true }); for (const o of foes) if (Math.abs(o.x - H.x) < 4) strike(w, f, o, { dmg: a.burst, kind: 'ability', ability: 'hole', step: -1, knock: 1.7, away: o.x >= H.x ? 1 : -1 }); }
  if (H.t >= 190 && H.t < 440 && H.t % 13 === 0) { const live = foes.filter(o => o.state !== 'ko'), o = live[Math.floor(rnd(w) * live.length)]; w.stars.push({ x: Math.max(-7, Math.min(7, rnd(w) < .4 && o ? o.x : (rnd(w) - .5) * 14)), t: 0, by: H.by }); }
  if (H.t > 500) w.hole = null;
}

export function step(w, inputs) {
  w.events.length = 0;
  w.f.forEach((f, i) => {                         // remember presses for a moment, even during hit-stop
    const inp = inputs[i] || {}; for (const b of BUTTONS) { if (inp[b] && !f.prev[b]) f.buf[b] = BUFFER; f.prev[b] = !!inp[b]; }
  });
  if (w.stop > 0) { w.stop--; return w.events; }
  w.frame++;
  if (w.live && !w.f.some(f => f.state === 'change')) {
    w.clock--;
    if (w.clock <= 0) { const [a, b] = [0, 1].map(k => { const T = w.f.filter(f => f.team === k); return T.reduce((s, f) => s + f.hp / f.max, 0) / T.length; }); w.live = false; w.winner = w.boss ? 1 : a === b ? null : a > b ? 0 : 1; emit(w, 'time', {}); }
  }
  w.f.forEach((f, i) => {
    f.t++;
    for (const k of ['dodgeCd', 'silenced', 'immune', 'rage', 'inv']) if (f[k] > 0) f[k]--;
    if (f.state !== 'guard') f.guard = Math.min(f.guardMax, f.guard + GUARD.refill);
    tickFx(w, f);
    f.cds = f.cds.map(c => c > 0 ? c - 1 : 0);
    const inp = w.live ? inputs[i] || {} : {};
    if (!w.live) f.buf = {};
    switch (f.state) {
      case 'idle': act(w, f, inp); break;
      case 'guard':
        f.vx *= .8; f.guard--;
        if (f.guard <= 0) breakGuard(w, f);
        else if (f.t > 6 && !inp.block || BUTTONS.some(b => f.buf[b] > 0)) { set(f, 'idle'); act(w, f, { ...inp, block: false }); }
        break;
      case 'attack': runAttack(w, f); break;
      case 'ability': runAbility(w, f); break;
      case 'change': f.inv = 9; f.vx = 0; if (f.t === 80) changeForm(w, f); if (f.t >= 170) { set(f, 'idle'); f.inv = 20; } break;
      case 'dazed': f.vx = 0; if (f.t >= f.stun) set(f, 'idle'); break;
      case 'held': f.vx = 0; if (f.t > 90) set(f, 'idle'); break;
      case 'hit': case 'kneel':
        f.vx *= .86;
        if (w.live) {
          if (f.buf.dodge && f.dodgeCd <= 0 && ESCAPE_STEPS.includes(f.hitStep)) { dodge(w, f, -f.face); emit(w, 'escape', { i }); break; }
          const n = f.r.abilities.indexOf('counter');
          if (n >= 0 && f.buf['a' + (n + 1)] && tryAbility(w, f, n)) break;
        }
        if (f.t >= f.stun) { set(f, 'idle'); f.hitStep = -1; }
        break;
      case 'dodge': f.vx = f.dodgeDir * .17 * Math.max(0, 1 - f.t / 22); if (f.t >= 20) set(f, 'idle'); break;
      case 'launch': case 'ko':
        f.vx *= .985;
        if (f.y === 0 && f.t > 3) { f.vx *= .8; if (f.state === 'launch') { set(f, 'down'); emit(w, 'land', { x: f.x }); } else if (!f.thud) { f.thud = true; emit(w, 'land', { x: f.x }); } }
        break;
      case 'down': f.vx *= .8; if (f.t >= (f.mod.rise ? 12 : 34)) set(f, 'getup'); break;
      case 'getup': f.vx = 0; if (f.t >= 26) { set(f, 'idle'); f.inv = 8; } break;
    }
    if (f.y > 0 && !(f.state === 'ability' && ['quake', 'meteor', 'stomp'].includes(f.ab))) { f.vy -= G; f.y += f.vy; if (f.y <= 0) { f.y = 0; f.vy = 0; } }
    f.x += f.vx;
    for (const b in f.buf) if (f.buf[b] > 0) f.buf[b]--;
  });
  for (const f of w.f) if (f.link >= 0 && f.state === 'idle' && !nextInCombo(w, f)) { f.link = -1; f.combo = 0; }
  const wall = f => { f.x = Math.max(-RULES.wall, Math.min(RULES.wall, f.x)); }, solid = f => !FLOORED.has(f.state) && f.state !== 'dodge' && !f.gone && !(f.state === 'ability' && f.ab === 'jetdash');
  w.f.forEach(wall);
  for (const a of w.f) for (const b of w.f) {
    if (a.team !== 0 || b.team !== 1 || !solid(a) || !solid(b) || a.y - b.y > 1.2 * b.size || b.y - a.y > 1.2 || gap(a, b) >= .82) continue;
    const s = a.x < b.x || a.x === b.x && a.face > 0 ? 1 : -1, over = .82 - gap(a, b), k = b.boss ? Math.min(1, b.size / (b.size + 1) + .2) : .5;
    const max = b.boss ? .16 : 9; a.x -= s * Math.min(max, over * k); b.x += s * Math.min(max, over * (1 - k)); w.f.forEach(wall);
    const left = .82 - gap(a, b); if (left > .001 && !b.boss) { if (Math.abs(a.x) >= RULES.wall) b.x += s * left; else a.x -= s * left; }
  }
  if (!w.boss) { const [a, b] = w.f; if (gap(a, b) > RULES.maxGap) { const m = (a.x + b.x) / 2, s = Math.sign(b.x - a.x); a.x = m - s * RULES.maxGap / 2; b.x = m + s * RULES.maxGap / 2; w.f.forEach(wall); } }
  w.waves = w.waves.filter(v => {
    v.x += v.dir * (v.big ? .13 : .15); v.life--;
    const by = w.f[v.by];
    for (const o of enemies(w, by)) if (!v.hit.includes(o.i) && Math.abs(o.x - v.x) < .35 + body(o) - .41 && o.y < .3) {
      const face = by.face; by.face = v.dir; const res = strike(w, by, o, { dmg: v.dmg, kind: 'ability', ability: 'quake', step: -1, knock: .8, wave: true }); by.face = face;
      if (res !== 'miss') v.hit.push(o.i);
    }
    return v.life > 0 && Math.abs(v.x) < RULES.wall + 2 && v.hit.length < enemies(w, by).length;
  });
  runShots(w);
  if (w.hole) runHole(w);
  w.stars = w.stars.filter(s => {
    if (++s.t < 46) return true;
    emit(w, 'boom', { x: s.x, r: .8, star: true }); const by = w.f[s.by];
    for (const o of enemies(w, by)) if (Math.abs(o.x - s.x) < .75 && o.y < .9 && o.inv <= 0 && !FLOORED.has(o.state) && o.starHurt < ABILITIES.hole.starMax) { o.starHurt += ABILITIES.hole.star; strike(w, by, o, { dmg: ABILITIES.hole.star, kind: 'ability', ability: 'hole', step: -1, stun: 18, push: .04 }); }
    return false;
  });
  return w.events;
}
