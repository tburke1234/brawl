// The computer opponent. It presses the same buttons a player does and gets no extra stats.
import { ABILITIES, COMBO, ESCAPE_STEPS } from './data.js';
import { gap, other, nextInCombo, abilityOf } from './sim.js';

const GUARDS = new Set(['block', 'rebound', 'parry', 'riposte', 'throwback']);
export const LEVELS = {
  easy: { label: 'Easy', think: 34, link: .7, react: 24, evade: .12, escape: .1, ability: .25, attack: .5, block: .08 },
  normal: { label: 'Normal', think: 20, link: .87, react: 14, evade: .34, escape: .35, ability: .5, attack: .72, block: .18 },
  hard: { label: 'Hard', think: 10, link: .97, react: 8, evade: .62, escape: .7, ability: .8, attack: .9, block: .24 },
};
export function makeBot(level, random = Math.random) {
  const L = LEVELS[level], roll = p => random() < p;
  let wait = 20, plan = 'near', seen = -1, seenHit = -1, seenLink = -1, lastPress = 0, hold = 0, cued = 0, swat = 0, dodged = null;
  return (w, i) => {
    const f = w.f[i], foe = other(w, f), d = gap(f, foe) - Math.min(.25, f.r.reach || 0), out = {}, toward = foe.x > f.x ? 'right' : 'left', away = toward === 'right' ? 'left' : 'right';
    if (lastPress) { lastPress = 0; return out; }   // let go between presses
    const press = b => { out[b] = true; lastPress = 1; return out; };
    if (f.state === 'hit' || f.state === 'kneel') {
      if (seenHit !== f.hitN && f.t > 3) {
        seenHit = f.hitN;
        const c = f.r.abilities.findIndex(id => ABILITIES[id].whenHit);
        if (c >= 0 && f.cds[c] <= 0 && f.silenced <= 0 && f.hitStep >= 1 && roll(L.escape * .5)) return press('a' + (c + 1));
        if (ESCAPE_STEPS.includes(f.hitStep) && f.dodgeCd <= 0 && roll(L.escape)) return press('dodge');
      }
      return out;
    }
    if (f.state === 'attack' && f.landed === 'hit' && f.move.step >= 0) {
      const next = nextInCombo(w, f), key = f.move.step + f.hitAt * 10;
      if (next && f.t >= f.hitAt + 4 && seenLink !== key) { seenLink = key; if (roll(L.link)) return press(next); }
      return out;
    }
    if (f.state !== 'attack') seenLink = -1;
    if (hold > 0) { hold--; if (f.state === 'idle' || f.state === 'guard') { out.block = true; return out; } }
    if (f.state !== 'idle') return out;
    const cue = foe.state === 'ability' && ABILITIES[foe.ab].cue;             // boss wind-ups are there to be read
    if (cue && foe.t >= cue.at - (cue.jump ? 13 : 9) && foe.t <= cue.at && cued !== w.frame - foe.t) {
      cued = w.frame - foe.t;
      if (roll(L.evade + .3)) { if (cue.jump) return press('jump'); if (f.dodgeCd <= 0) return press('dodge'); hold = 26; out.block = true; return out; }
    }
    if (foe.boss && foe.state === 'attack' && !foe.landed && d < 2.4 && foe.t >= foe.move.startup - 9 && foe.t < foe.move.startup && swat !== w.frame - foe.t) { swat = w.frame - foe.t; if (roll(L.evade + .35)) { hold = 44; out.block = true; return out; } }
    if (w.hole && w.hole.t < 130 && d > 1.4) { out[f.x < w.hole.x ? 'left' : 'right'] = true; return out; }
    const wave = w.waves.find(v => w.f[v.by].team !== f.team && Math.abs(v.x - f.x) < 1.5 && Math.sign(f.x - v.x) === v.dir);
    const mine = w.props.find(p => p.k === 'mine' && w.f[p.by].team !== f.team && Math.abs(p.x - f.x) < 1.3 && (p.x - f.x) * (toward === 'right' ? 1 : -1) > 0); if (mine && f.y === 0 && dodged !== mine) { dodged = mine; if (roll(L.evade + .3)) { out[toward] = true; out.jump = true; return out; } }
    const sky = w.props.find(p => p.k === 'orbital' && w.f[p.by].team !== f.team && Math.abs(p.x - f.x) < 1.3); if (sky && dodged !== sky && sky.t > L.react + 10) { if (roll(L.evade * .12 + .02)) dodged = sky; if (level !== 'easy' || roll(.4)) { out[f.x >= sky.x ? (f.x > 6 ? 'left' : 'right') : (f.x < -6 ? 'right' : 'left')] = true; return out; } }
    const star = w.stars.find(v => v.t > 14 && Math.abs(v.x - f.x) < .8 && w.f[v.by].team !== f.team); if (star) { out[star.x > f.x ? 'left' : 'right'] = true; return out; }
    if (wave && f.y === 0 && seen !== wave) { seen = wave; if (roll(.35 + L.evade)) return press('jump'); }
    const shot = w.shots.find(v => w.f[v.by].team !== f.team && Math.abs(v.x - f.x) < 1.9 && (f.x - v.x) * v.vx > 0 && !['bullet', 'laserbolt', 'round'].includes(v.k)); if (shot && f.y === 0 && seen !== shot) { seen = shot; if (roll(L.evade)) { if (roll(.4) && shot.k !== 'missile') return press('jump'); if (f.dodgeCd <= 0) return press('dodge'); hold = 22; out.block = true; return out; } }
    if (foe.state === 'ability' && ABILITIES[foe.ab].hits && !cue && foe.t >= Math.min(L.react, 16) && seen !== foe.ab + w.frame - foe.t && d < 4.5) {
      seen = foe.ab + w.frame - foe.t;
      if (roll(L.evade)) {
        const g = f.r.abilities.findIndex((id, n) => GUARDS.has(id) && f.cds[n] <= 0);
        if (g >= 0 && f.silenced <= 0) return press('a' + (g + 1));
        if (f.dodgeCd <= 0) return press('dodge');
        if (f.guard > 60 && roll(.6)) { hold = 30; out.block = true; return out; }
        return press('jump');
      }
    }
    if (foe.state === 'attack' && d < 1.9 && foe.move.step <= 0 && !foe.landed && foe.t >= Math.min(5, L.react) && roll(L.evade * .25)) {
      const g = f.r.abilities.findIndex((id, n) => GUARDS.has(id) && f.cds[n] <= 0);
      if (g >= 0 && f.silenced <= 0) return press('a' + (g + 1));
    }
    if (--wait <= 0) {
      wait = L.think * (.6 + random() * .8);
      const busy = ['launch', 'down', 'getup', 'ko'].includes(foe.state);
      if (!busy && f.silenced <= 0) {
        const ready = f.r.abilities.map((id, n) => [abilityOf(f, id), n]).filter(([a, n]) => a.range && !(a.hurt && f.hp > f.max * a.hurt) && f.cds[n] <= 0 && d >= a.range[0] && d <= a.range[1]);
        if (ready.length && roll(L.ability * .5)) return press('a' + (ready[Math.floor(random() * ready.length)][1] + 1));
      }
      if (!busy && d < 1.9 && f.guard > 70 && roll(L.block)) { hold = 16 + random() * 28; out.block = true; return out; }
      if (!busy && d < 1.5 && roll(L.attack)) return press(roll(.86) ? COMBO[0] : 'kick');
      if (!busy && d > 2 && d < 3.2 && roll(.1)) plan = 'leap';
      else plan = busy ? (d < 2 ? 'back' : 'hold') : d > 1.35 ? (roll(.85) ? 'near' : 'hold') : (roll(.25) ? 'back' : 'near');
    }
    if (plan === 'leap') { out[toward] = true; out.jump = f.y === 0; if (f.y > .7) { plan = 'near'; out.kick = true; } return out; }
    if (plan === 'near' && d > 1.2) out[toward] = true;
    if (plan === 'back') out[away] = true;
    return out;
  };
}

/** Boss brain. It pauses between attacks so players get openings. */
export function makeBoss(level, random = Math.random) {
  const L = { easy: { rest: 105, use: .4, step: .55 }, normal: { rest: 72, use: .6, step: .7 }, hard: { rest: 40, use: .85, step: .9 } }[level];
  let wait = 60, go = true, held = 0;
  return (w, i) => {
    const f = w.f[i], foe = other(w, f), out = {}; if (f.state !== 'idle' || !w.live || foe.state === 'ko') { if (f.state !== 'idle') wait = Math.max(wait, L.rest * (f.boss === 'tiamat' ? .78 : 1) * (f.phase ? .75 : 1) * (.7 + random() * .6)); return out; }
    const d = gap(f, foe), toward = foe.x > f.x ? 'right' : 'left', n = f.r.abilities.indexOf('counter');
    if (n >= 0 && f.cds[n] <= 0 && foe.link >= 3 && d < 2.2) { out.use = n + 1; return out; }
    if (--wait <= 0) {
      wait = 16 + random() * 14; go = random() < .92;
      const ready = f.r.abilities.map((id, k) => [abilityOf(f, id), k]).filter(([a, k]) => a.range && f.cds[k] <= 0 && f.silenced <= 0 && d >= a.range[0] && d <= a.range[1] && !(w.hole && a === ABILITIES.hole));
      if (ready.length && random() < L.use) { out.use = ready[Math.floor(random() * ready.length)][1] + 1; return out; }
      if (d < 1.6 && f.r.punch && !['down', 'launch', 'getup'].includes(foe.state)) { if (held) { held = 0; return out; } held = 1; out[random() < .72 ? 'punch' : 'kick'] = true; return out; }
    }
    held = 0; if (go && d > 1.2) { if (random() < L.step + .3) out[toward] = true; }
    return out;
  };
}
