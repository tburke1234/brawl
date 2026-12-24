// The workshop catalogue: everything a custom robot can be built from, and how a build turns into fighting stats.
// Nothing here is simply better. Armour weighs you down, weapons trade speed for damage, and abilities and chips use power.
import { ABILITIES, SKINS } from './data.js';
export const STARTERS = ['vanguard', 'scout', 'bastion'];
export const SLOTS = { head: 'Head', torso: 'Chest', arms: 'Arms', legs: 'Legs' };

// line: name, price for one part, then per slot [weight, armour, extras]. Extras: punch, kick, speed, power, guard.
export const LINES = {
  vanguard: { name: 'Vanguard', price: 0, text: 'The standard frame. Good at everything, best at nothing.', head: [6, 0], torso: [14, 0], arms: [10, 0, { punch: 1 }], legs: [12, 0] },
  scout: { name: 'Scout', price: 0, text: 'Thin plates over quick motors.', head: [4, -10], torso: [9, -30], arms: [7, -15, { power: 1 }], legs: [8, -25, { speed: .05 }] },
  bastion: { name: 'Bastion', price: 0, text: 'Built like a bunker door.', head: [8, 20], torso: [18, 45], arms: [12, 15, { guard: .1 }], legs: [15, 25] },
  scrap: { name: 'Scrapyard', price: 1500, text: 'Welded from whatever was lying around.', head: [7, 15], torso: [17, 40], arms: [13, 5, { punch: 2 }], legs: [15, 25] },
  racer: { name: 'Racer', price: 3500, text: 'Everything heavy was thrown out.', head: [3, -22], torso: [8, -50], arms: [6, -25], legs: [6, -60, { speed: .1 }] },
  hazard: { name: 'Hazard', price: 4000, text: 'Industrial demolition gear.', head: [7, 15], torso: [16, 30, { guard: .1 }], arms: [12, 0, { punch: 2 }], legs: [14, 15] },
  ronan: { name: 'Bladewind', price: 4500, text: 'Layered plates that move with the swing.', head: [5, 0], torso: [12, 10], arms: [8, -10, { punch: 2 }], legs: [10, -15, { speed: .04 }] },
  mantis: { name: 'Mantis', price: 5000, text: 'Three eyes, sharp elbows, mean kicks.', head: [4, -15], torso: [10, -35], arms: [8, -35, { punch: 3 }], legs: [9, -45, { kick: 4, speed: .04 }] },
  diver: { name: 'Deep Diver', price: 5500, text: 'Made for crushing pressure.', head: [11, 45], torso: [22, 80], arms: [14, 25], legs: [18, 40, { guard: .1 }] },
  aero: { name: 'Aero', price: 5500, text: 'A jet fighter with fists.', head: [4, -15], torso: [10, -35], arms: [7, -30, { power: 1 }], legs: [8, -45, { speed: .07 }] },
  phantom: { name: 'Phantom', price: 6000, text: 'Stealth plating and a spare power line.', head: [4, -20], torso: [9, -40, { power: 1 }], arms: [7, -25], legs: [8, -40, { speed: .06 }] },
  artillery: { name: 'Artillery', price: 6500, text: 'A walking gun platform. Abilities hit harder.', head: [8, 10, { abil: .01 }], torso: [21, 35, { abil: .03 }], arms: [14, 5, { abil: .03 }], legs: [18, 35] },
  reactor: { name: 'Reactor', price: 6500, text: 'Glows in the dark. More power for everything.', head: [6, -10, { power: 1 }], torso: [16, -15, { power: 2 }], arms: [11, -25, { power: 1 }], legs: [13, -5] },
  titan: { name: 'Titan', price: 7000, text: 'The heaviest frame you can walk in.', head: [12, 50], torso: [30, 100], arms: [21, 50, { punch: 3 }], legs: [25, 85] },
  dino: { name: 'Raptor', price: 7500, text: 'Tail, teeth and claws.', head: [7, 15, { punch: 1 }], torso: [15, 20], arms: [10, -15, { punch: 3 }], legs: [13, -15, { kick: 6 }] },
  royal: { name: 'Sovereign', price: 12000, text: 'Fine parts, finer wiring.', head: [8, 15, { power: 1 }], torso: [18, 40, { power: 1 }], arms: [12, 0, { punch: 2, power: 1 }], legs: [15, 10, { kick: 2 }] },
  // trophies: beat the boss that wears them
  colossus: { name: 'Furnace', price: 5000, boss: 'jugg', text: 'Molten core, thick skin.', head: [11, 30], torso: [28, 90], arms: [20, 15, { punch: 3 }], legs: [23, 55, { kick: 3 }] },
  oni: { name: 'Demon', price: 5000, boss: 'ronin', text: 'Horned, light and vicious.', head: [6, 5], torso: [14, 30], arms: [10, -10, { punch: 3 }], legs: [11, -15, { kick: 3, speed: .03 }] },
  champion: { name: 'Centurion', price: 5000, boss: 'glad', text: 'Arena armor with a crest.', head: [9, 30], torso: [19, 55], arms: [14, 15, { punch: 3 }], legs: [16, 25, { kick: 3 }] },
  tiamat: { name: 'Void', price: 8000, boss: 'tiamat', text: 'Something from the roof. Hums at night.', head: [7, 15, { abil: .02 }], torso: [17, 40, { power: 1 }], arms: [12, 0, { punch: 2, abil: .02 }], legs: [14, 10, { speed: .03 }] },
};
// Right hand. tempo above 1 is slower. blade: swings instead of punches. tip: length, for trails.
export const WEAPONS = {
  fist: { name: 'Bare fists', price: 0, w: 0, tempo: .96, text: 'Fast and light. Nothing in the way.' },
  katana: { name: 'Katana', price: 3000, w: 4, punch: 1, reach: .12, blade: 1, tip: 1, text: 'Light blade with good reach.' },
  gladius: { name: 'Short sword', price: 2000, w: 3, punch: 1, reach: .05, tempo: .97, blade: 1, tip: .74, text: 'Quick and simple.' },
  great: { name: 'Greatsword', price: 7000, w: 11, punch: 8, reach: .3, tempo: 1.26, blade: 1, tip: 1.35, text: 'Slow, long and heavy.' },
  hammer: { name: 'War hammer', price: 6500, w: 13, punch: 10, reach: .16, tempo: 1.27, blade: 1, tip: 1, text: 'The hardest hitter, and the slowest.' },
  axe: { name: 'Battle axe', price: 5500, w: 9, punch: 6, reach: .14, tempo: 1.18, blade: 1, tip: .95, text: 'Heavy chops at medium range.' },
  mace: { name: 'Spiked mace', price: 4000, w: 6, punch: 5, reach: .08, tempo: 1.08, blade: 1, tip: .8, text: 'Short, brutal swings.' },
  claws: { name: 'Claws', price: 4500, w: 4, punch: -3, tempo: .86, tip: .3, text: 'The fastest attacks in the game.' },
  drill: { name: 'Drill arm', price: 6000, w: 8, punch: 4, reach: .1, tempo: 1.08, tip: .5, text: 'Bores straight through armor.' },
  chainsaw: { name: 'Chainsaw', price: 8000, w: 9, punch: 7, reach: .18, tempo: 1.16, blade: 1, tip: 1, text: 'Loud, heavy and mean.' },
  saber: { name: 'Energy saber', price: 9000, w: 2, punch: 2, reach: .12, power: -2, blade: 1, tip: 1.05, text: 'Weighs almost nothing, but drains power.' },
  baton: { name: 'Stun baton', price: 5000, w: 3, punch: -1, reach: .08, tempo: .95, power: -1, blade: 1, tip: .75, text: 'Quick jabs with an electric tip.' },
  trident: { name: 'Trident', price: 6500, w: 8, punch: 2, reach: .42, tempo: 1.16, blade: 1, tip: 1.4, text: 'The longest reach there is.' },
  gauntlet: { name: 'Crusher gauntlet', price: 5500, w: 8, punch: 7, tempo: 1.12, tip: .35, text: 'A giant fist over your fist.' },
};
// Left hand.
export const OFFHAND = {
  none: { name: 'Empty hand', price: 0, w: 0, text: 'Nothing to carry.' },
  buckler: { name: 'Buckler', price: 1500, w: 3, guard: .15, text: 'Small shield. Block lasts a little longer.' },
  round: { name: 'Round shield', price: 3000, w: 6, guard: .3, armor: 15, text: 'Block lasts longer.' },
  tower: { name: 'Tower shield', price: 0, w: 11, guard: .55, armor: 35, text: 'Block for much longer, but it is heavy.' },
  hardlight: { name: 'Hard-light shield', price: 8000, w: 1, guard: .4, power: -2, text: 'Weightless, powered shield.' },
  dagger: { name: 'Parrying dagger', price: 4000, w: 2, punch: 1, dodge: -.5, text: 'Dodge comes back faster.' },
  hook: { name: 'Chain hook', price: 4500, w: 5, punch: 2, text: 'A little extra bite in every punch.' },
  cannon: { name: 'Arm cannon', price: 7000, w: 8, abil: .06, text: 'Abilities hit 6% harder.' },
  spikes: { name: 'Spiked guard', price: 5000, w: 6, guard: .1, thorns: .06, text: 'Attackers hurt themselves.' },
};
export const BACKS = {
  none: { name: 'Nothing', price: 0, w: 0, text: 'Clean back.' },
  jet: { name: 'Jetpack', price: 6000, w: 5, jumps: 1, text: 'Jump again in the air.' },
  wings: { name: 'Steel wings', price: 9000, w: 6, glide: 1, jumps: 1, armor: -20, text: 'Second jump, then glide down.' },
  tank: { name: 'Coolant tanks', price: 5000, w: 7, cool: .07, text: 'Abilities recharge 7% faster.' },
  cell: { name: 'Battery rack', price: 5500, w: 8, power: 2, text: 'Two more power.' },
  plates: { name: 'Back plates', price: 4000, w: 9, armor: 65, text: 'Plain, heavy armor.' },
  boost: { name: 'Dash thrusters', price: 6500, w: 4, dodge: -1.5, text: 'Dodge comes back 1.5 seconds sooner.' },
  guns: { name: 'Twin cannons', price: 7500, w: 10, abil: .08, text: 'Abilities hit 8% harder.' },
  spider: { name: 'Spider arms', price: 11000, w: 7, punch: 2, thorns: .05, text: 'Four extra limbs that stab back.' },
  exhaust: { name: 'Exhaust stacks', price: 3500, w: 6, punch: 1, kick: 2, text: 'A bit more force everywhere.' },
  banner: { name: 'War banner', price: 3000, w: 3, last: .06, text: 'Hit 6% harder when nearly beaten.' },
};
export const CORES = {
  standard: { name: 'Standard cell', price: 0, w: 4, power: 9, text: 'Dependable. No surprises.' },
  light: { name: 'Light cell', price: 2500, w: 1, power: 7, speed: .04, text: 'Less power, more speed.' },
  heavy: { name: 'Armored core', price: 3500, w: 8, power: 8, armor: 70, text: 'Wrapped in steel.' },
  fusion: { name: 'Fusion core', price: 8000, w: 9, power: 13, armor: -50, text: 'The most power, but fragile.' },
  overdrive: { name: 'Overdrive core', price: 7000, w: 5, power: 9, cool: .12, armor: -90, text: 'Abilities recharge 12% faster.' },
  blood: { name: 'Siphon core', price: 9000, w: 5, power: 8, siphon: .05, armor: -60, text: 'Heals you for 5% of the damage you deal.' },
  storm: { name: 'Storm core', price: 7500, w: 5, power: 9, abil: .1, armor: -80, text: 'Abilities hit 10% harder.' },
  rage: { name: 'Berserk core', price: 8500, w: 6, power: 8, last: .18, text: 'Below 30% health you hit 18% harder.' },
  guardian: { name: 'Guardian core', price: 6500, w: 7, power: 8, start: 90, text: 'Start each round with a 90-point shield.' },
};
export const CHIPS = {
  none: { name: 'Empty', price: 0, pw: 0, text: 'No chip in this socket.' },
  heatsink: { name: 'Heat sink', price: 3000, pw: 2, cool: .08, text: 'Abilities recharge 8% faster.' },
  servo: { name: 'Servo tuning', price: 2500, pw: 2, speed: .05, text: '5% faster on your feet.' },
  plating: { name: 'Nano plating', price: 2500, pw: 2, armor: 60, text: '60 more health.' },
  optics: { name: 'Targeting optics', price: 4000, pw: 2, abil: .07, text: 'Abilities hit 7% harder.' },
  knuckle: { name: 'Knuckle driver', price: 3500, pw: 2, punch: 2, text: 'Punches hit 2 harder.' },
  piston: { name: 'Leg pistons', price: 3000, pw: 1, kick: 5, text: 'Kicks hit 5 harder.' },
  brace: { name: 'Block brace', price: 2000, pw: 1, guard: .25, text: 'Block lasts 25% longer.' },
  reflex: { name: 'Reflex wiring', price: 4500, pw: 2, dodge: -1.5, text: 'Dodge comes back 1.5 seconds sooner.' },
  gyro: { name: 'Gyro stabilizer', price: 3000, pw: 1, rise: 1, text: 'Get up from a knockdown much faster.' },
  thorns: { name: 'Shock skin', price: 5000, pw: 2, thorns: .07, text: 'Attackers take 7% of their own damage.' },
  finisher: { name: 'Finisher', price: 4000, pw: 2, finish: .6, text: 'The last hit of a full combo hits 60% harder.' },
  opener: { name: 'Cold start', price: 3500, pw: 1, opener: .35, text: 'Your first hit each round hits 35% harder.' },
  tempo: { name: 'Overclocked motors', price: 6500, pw: 3, tempo: -.07, text: 'Attacks come out 7% faster.' },
  last: { name: 'Last stand', price: 5000, pw: 2, last: .12, text: 'Below 30% health you hit 12% harder.' },
  leech: { name: 'Leech wiring', price: 6000, pw: 3, siphon: .04, text: 'Heals you for 4% of the damage you deal.' },
  shield: { name: 'Spare shield', price: 4500, pw: 2, start: 80, text: 'Start each round with an 80-point shield.' },
  firewall: { name: 'Firewall', price: 3500, pw: 1, ward: .5, text: 'Slows, burns and shut-downs last half as long.' },
  magnet: { name: 'Shock dampers', price: 4000, pw: 1, armor: 25, text: '25 more health for very little power.' },
};
// price, power used, group. The rules for each live in data.js and sim.js.
export const ABIL = {
  blade: [0, 3, 'Strike'], power: [0, 4, 'Strike'], spear: [0, 4, 'Strike'], drillrush: [3500, 4, 'Strike'], sawspin: [4500, 4, 'Strike'], hammerfall: [5000, 5, 'Strike'], knee: [3000, 3, 'Strike'], bash: [4500, 4, 'Strike'], rake: [3500, 3, 'Strike'], flame: [6000, 4, 'Strike'], grapple: [6500, 4, 'Strike'], throw: [5500, 4, 'Strike'],
  blaster: [0, 3, 'Beam'], rail: [7000, 5, 'Beam'], missiles: [7500, 5, 'Rocket'], mine: [4000, 3, 'Rocket'], net: [5000, 3, 'Ranged'], disc: [4500, 4, 'Ranged'], turret: [8000, 6, 'Tech'],
  laser: [9000, 5, 'Beam'], eyebeam: [4500, 3, 'Beam'], tesla: [5500, 4, 'Beam'], plasma: [7000, 4, 'Beam'], orbital: [12000, 6, 'Rocket'], rocket: [6500, 4, 'Rocket'], mortar: [5000, 4, 'Rocket'], cluster: [6500, 4, 'Rocket'], gatling: [6000, 4, 'Ranged'], scatter: [4500, 4, 'Ranged'], sonic: [4500, 3, 'Ranged'], drone: [8500, 5, 'Tech'], coolant: [4000, 3, 'Ranged'], acid: [5000, 3, 'Ranged'], rocketfist: [5500, 4, 'Rocket'],
  parry: [0, 3, 'Defense'], riposte: [6000, 4, 'Defense'], throwback: [5500, 4, 'Defense'], deflect: [3500, 2, 'Defense'], barrier: [5000, 4, 'Defense'], stance: [5000, 4, 'Defense'], repair: [7000, 5, 'Defense'], vent: [6500, 4, 'Defense'],
  jetdash: [3000, 2, 'Tech'], blink: [6500, 3, 'Tech'], stomp: [4000, 3, 'Strike'], emp: [6500, 4, 'Tech'], overclock: [6000, 3, 'Tech'], surge: [4500, 3, 'Tech'], siphon: [6000, 3, 'Tech'], magnetize: [5000, 3, 'Tech'],
};
// Every ability you equip can be tuned one of these ways. More of one thing always costs another.
export const TUNES = {
  std: { name: 'Standard', text: 'Factory settings.' },
  hot: { name: 'Overcharged', dmg: 1.22, cd: 1.25, text: '22% more damage, 25% longer cooldown.' },
  quick: { name: 'Fast cycle', dmg: .84, cd: .78, text: 'Ready 22% sooner, 16% less damage.' },
  long: { name: 'Extended', far: 1.25, dmg: .95, pw: 1, text: 'Reach and lasting effects up 25%, 5% less damage. Uses 1 more power.' },
  lean: { name: 'Low power', dmg: .88, cd: 1.05, pw: -1, text: 'Uses 1 less power. 12% less damage, slightly slower to recharge.' },
  leech: { name: 'Vampiric', dmg: .9, cd: 1.1, pw: 1, text: 'Heals you for 30% of its damage. 10% less damage, uses 1 more power.' },
};
/** An ability's numbers after tuning. */
export function tuned(id, q) {
  const a = ABILITIES[id], t = TUNES[q] || {}, d = t.dmg || 1, far = t.far || 1, o = { ...a, cd: Math.round(a.cd * (t.cd || 1)) };
  for (const k of ['dmg', 'shield', 'heal']) if (a[k]) o[k] = Math.round(a[k] * d * 10) / 10; for (const k of ['reach', 'near', 'lasts', 'life', 'burn', 'slow', 'weak', 'root', 'blast', 'delay']) if (a[k]) o[k] = k === 'reach' || k === 'near' || k === 'blast' ? a[k] * far : Math.round(a[k] * far); if (far > 1) o.fast = 1.25;
  if (a.hits) o.hits = a.hits.map(h => ({ ...h, dmg: Math.round(h.dmg * d * 10) / 10, reach: h.reach * (far > 1 ? 1.15 : 1) }));
  return o;
}
export const cost = (id, q) => Math.max(1, ABIL[id][1] + (TUNES[q]?.pw || 0));
export const PATTERNS = { plain: { name: 'Plain', price: 0, pat: 0 }, camo: { name: 'Camo', price: 1500, pat: 1 }, stripes: { name: 'Racing stripes', price: 1500, pat: 2 }, scales: { name: 'Scales', price: 3000, pat: 3 }, flames: { name: 'Flames', price: 3000, pat: 7 }, hex: { name: 'Hex armor', price: 3500, pat: 9 }, digital: { name: 'Digital', price: 3500, pat: 10 }, carbon: { name: 'Carbon weave', price: 4000, pat: 11 }, hazard: { name: 'Hazard tape', price: 2500, pat: 12 }, frost: { name: 'Frost', price: 4500, pat: 6 }, cracks: { name: 'Glowing cracks', price: 8000, pat: 4, glow: 3.5 }, circuit: { name: 'Circuit', price: 8000, pat: 8, glow: 3 }, stars: { name: 'Night sky', price: 9000, pat: 5, glow: 1.4 } };
export const FINISHES = { satin: { name: 'Satin', price: 0, rough: .4, metal: .5 }, matte: { name: 'Matte', price: 1000, rough: .85, metal: .1 }, gloss: { name: 'Gloss', price: 1500, rough: .14, metal: .15, wear: .4 }, rusty: { name: 'Battle worn', price: 1500, rough: .7, metal: .4, wear: 2.6 }, brushed: { name: 'Brushed metal', price: 3000, rough: .3, metal: .95 }, chrome: { name: 'Chrome', price: 10000, rough: .05, metal: 1, wear: .1 }, pearl: { name: 'Pearl', price: 6000, rough: .2, metal: .45, wear: .1 } };
export const SPARKS = { amber: { name: 'Amber', price: 0, c: '#ffb35c' }, ice: { name: 'Ice', price: 2000, c: '#9fe4ff' }, toxic: { name: 'Toxic', price: 2500, c: '#8cff4a' }, rose: { name: 'Rose', price: 2500, c: '#ff7ab8' }, violet: { name: 'Violet', price: 3000, c: '#b07aff' }, crimson: { name: 'Crimson', price: 3500, c: '#ff3a3a' }, gold: { name: 'Pure gold', price: 6000, c: '#ffd76a' }, white: { name: 'White hot', price: 5000, c: '#ffffff' } };
// Bolt-ons for the head and shoulders. Small effects.
export const GEAR = {
  none: { name: 'Nothing', price: 0, w: 0, text: 'Keep it clean.' },
  horns: { name: 'Bull horns', price: 4000, w: 2, punch: 1, text: 'Punches hit 1 harder.' },
  spikes: { name: 'Shoulder spikes', price: 4500, w: 3, thorns: .03, text: 'Attackers take 3% of their own damage.' },
  cape: { name: 'Scale cape', price: 5000, w: 2, armor: 20, text: '20 more health.' },
  crown: { name: 'Crown', price: 10000, w: 1, last: .03, text: 'Hit 3% harder when nearly beaten.' },
  halo: { name: 'Halo ring', price: 12000, w: 1, cool: .03, text: 'Abilities recharge 3% faster.' },
};
// Full paint wraps. The only shop items that never touch stats.
export const WRAPS = { none: { name: 'My own colors', price: 0, text: 'Use the colors you picked.' }, ...Object.fromEntries(Object.entries(SKINS).map(([k, s]) => [k, { ...s, text: 'A full paint wrap. Looks only.' }])) };
export const COLORS = ['#c8372b', '#e0782a', '#e0b02a', '#9ab82e', '#4f9a3a', '#2a8a86', '#3aa0d8', '#2f63cf', '#5a3fc0', '#8a3fb0', '#c24a8a', '#f0a0b8', '#f2efe6', '#a9adb3', '#6d7278', '#3a3f46', '#191b20', '#7a4a2c', '#c9a06a', '#5a1a1e'];
export const GLOWS = ['#ffb45a', '#ff7a1e', '#ff3b3b', '#ff5ac8', '#b07aff', '#58c8ff', '#6fffe0', '#7dff5a', '#fff3b0', '#ffffff'];

const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k), hex = (h, d) => /^#[0-9a-f]{6}$/i.test(h) ? h : d;
const OLD = { iron: 'vanguard', volt: 'scout', aegis: 'bastion', jugg: 'titan', ronin: 'ronan', glad: 'royal' };
/** Turns anything (an old save, a friend's robot) into a valid build. */
export function tidy(c) {
  c = c && typeof c === 'object' ? c : {}; const p = c.parts || {}, k = c.colors || {}, get = (o, v, d) => own(o, v) ? v : d, line = v => get(LINES, own(OLD, v) ? OLD[v] : v, 'vanguard');
  const abilities = [...new Set((Array.isArray(c.abilities) ? c.abilities : []).filter(a => own(ABIL, a)))].slice(0, 2); for (const a of ['blade', 'blaster']) if (abilities.length < 2 && !abilities.includes(a)) abilities.push(a);
  const tunes = {}; for (const a of abilities) { const t = c.tunes?.[a]; if (own(TUNES, t) && t !== 'std') tunes[a] = t; }
  const chips = [0, 1, 2].map(i => get(CHIPS, c.chips?.[i], 'none')).map((x, i, l) => x !== 'none' && l.indexOf(x) < i ? 'none' : x);
  return { name: String(c.name || 'My robot').slice(0, 16), parts: { head: line(p.head), torso: line(p.torso), arms: line(p.arms), legs: line(p.legs) }, weapon: get(WEAPONS, c.weapon, 'fist'), off: get(OFFHAND, c.off, 'none'), back: get(BACKS, c.back, 'none'), core: get(CORES, c.core, 'standard'), chips, abilities, tunes,
    colors: { a: hex(k.a, '#2a8a86'), b: hex(k.b, '#191b20'), trim: hex(k.trim, '#e0b02a'), steel: hex(k.steel, '#6d7278'), eye: hex(k.eye, '#ffb45a') }, pat: get(PATTERNS, c.pat, 'plain'), fin: get(FINISHES, c.fin, 'satin'), spark: get(SPARKS, c.spark, 'amber'), gear: get(GEAR, c.gear, 'none'), skin: get(WRAPS, c.skin, 'none'), ...(typeof c.pic === 'string' ? { pic: c.pic } : {}) };
}
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), r2 = x => Math.round(x * 100) / 100;
/** The numbers behind a build: stats, plus how much weight and power it uses. */
export function sheet(c) {
  const T = { w: 0, armor: 0, punch: 0, kick: 0, speed: 0, power: 0, guard: 0, reach: 0, tempo: 1, dodge: 0, cool: 0, abil: 0, thorns: 0, siphon: 0, last: 0, start: 0, finish: 0, opener: 0, rise: 0, ward: 0, jumps: 0, glide: 0, scrap: 0 };
  const add = o => { for (const k in T) if (k !== 'tempo' && typeof o[k] === 'number') T[k] += o[k]; };
  for (const s in SLOTS) { const [w, armor, more] = LINES[c.parts[s]][s]; add({ w, armor, ...more }); }
  add(GEAR[c.gear] || {}); const wp = WEAPONS[c.weapon]; add(wp); T.tempo = wp.tempo || 1; for (const o of [OFFHAND[c.off], BACKS[c.back], CORES[c.core], ...c.chips.map(x => CHIPS[x])]) { add(o); if (o.tempo && o.tempo < 0) T.tempo += o.tempo; }
  const used = c.abilities.reduce((n, a) => n + cost(a, c.tunes?.[a]), 0) + c.chips.reduce((n, x) => n + CHIPS[x].pw, 0), over = Math.max(0, used - T.power);
  const speed = clamp(1.02 + (50 - T.w) * .0076 + T.speed - over * .035, .68, 1.5), cool = clamp(1 - T.cool + over * .06, .72, 2);
  return { ...T, used, over, hp: Math.round(1800 + T.armor), speed: r2(speed), punch: 20 + T.punch, kick: 35 + T.kick, tempo: r2(T.tempo), cool: r2(cool), guardMul: 1 + T.guard, dodgeCd: Math.max(3.5, 7 + T.dodge) };
}
export function customRobot(raw) {
  const c = tidy(raw), s = sheet(c);
  return { name: c.name, tunes: c.tunes, hp: s.hp, speed: s.speed, punch: s.punch, kick: s.kick, abilities: c.abilities, sword: !!WEAPONS[c.weapon].blade, tempo: s.tempo, reach: s.reach, mod: { cool: s.cool, abil: s.abil, guard: s.guardMul, dodge: Math.round(s.dodgeCd * 60), thorns: s.thorns, siphon: s.siphon, last: s.last, start: s.start, finish: s.finish, opener: s.opener, rise: s.rise, ward: s.ward, jumps: s.jumps, glide: s.glide } };
}
/** A random build that stays within its power, for rivals and for the dice button. mine(kind, id) limits it to things you own. */
export function randomBuild(random = Math.random, mine = () => true) {
  const pick = (o, kind) => { const k = Object.keys(o).filter(x => mine(kind, x)); return k[Math.floor(random() * k.length)]; }, tries = [];
  for (let i = 0; i < 40; i++) { const parts = {}, two = [pick(LINES, 'part:torso'), pick(LINES, 'part:arms')]; for (const s in SLOTS) { const l = two[Math.floor(random() * 2)]; parts[s] = random() < .85 && mine('part:' + s, l) ? l : pick(LINES, 'part:' + s); } const ab = Object.keys(ABIL).filter(x => mine('abil', x)).sort(() => random() - .5).slice(0, 2); const col = () => COLORS[Math.floor(random() * COLORS.length)];
    const c = tidy({ name: NAMES[0][Math.floor(random() * NAMES[0].length)] + ' ' + NAMES[1][Math.floor(random() * NAMES[1].length)], parts, weapon: pick(WEAPONS, 'wpn'), off: pick(OFFHAND, 'off'), back: pick(BACKS, 'back'), core: pick(CORES, 'core'), chips: [pick(CHIPS, 'chip'), pick(CHIPS, 'chip'), pick(CHIPS, 'chip')], abilities: ab, tunes: Object.fromEntries(ab.map(a => [a, Object.keys(TUNES)[Math.floor(random() * 6)]])), gear: random() < .35 ? pick(GEAR, 'gear') : 'none', spark: pick(SPARKS, 'spark'), pat: pick(PATTERNS, 'pat'), fin: pick(FINISHES, 'fin'), colors: { a: col(), b: col(), trim: col(), steel: ['#6d7278', '#3a3f46', '#a9adb3'][i % 3], eye: GLOWS[Math.floor(random() * GLOWS.length)] } });
    if (sheet(c).over === 0) return c; tries.push(c); }
  return { ...tries[0], chips: ['none', 'none', 'none'] };
}
const NAMES = [['Rusty', 'Turbo', 'Iron', 'Mega', 'Silent', 'Mad', 'Atomic', 'Grim', 'Lucky', 'Heavy', 'Neon', 'Wild'], ['Bolt', 'Crank', 'Wrecker', 'Piston', 'Fang', 'Gizmo', 'Hornet', 'Anvil', 'Rivet', 'Spark', 'Diesel', 'Kong']];

// ---------- the shop's shelves ----------
export const TROPHY = id => LINES[id]?.boss;
export const CATS = {
  'part:head': { label: 'Heads', one: 'Head', group: 'Body', list: LINES }, 'part:torso': { label: 'Chests', one: 'Chest', group: 'Body', list: LINES }, 'part:arms': { label: 'Arms', one: 'Arms', group: 'Body', list: LINES }, 'part:legs': { label: 'Legs', one: 'Legs', group: 'Body', list: LINES },
  wpn: { label: 'Right hand', one: 'Right hand', group: 'Weapons', list: WEAPONS }, off: { label: 'Left hand', one: 'Left hand', group: 'Weapons', list: OFFHAND }, back: { label: 'Back units', one: 'Back unit', group: 'Weapons', list: BACKS }, gear: { label: 'Bolt-ons', one: 'Bolt-on', group: 'Weapons', list: GEAR },
  core: { label: 'Cores', one: 'Core', group: 'Systems', list: CORES }, chip: { label: 'Chips', one: 'Chip', group: 'Systems', list: CHIPS }, abil: { label: 'Abilities', one: 'Ability', group: 'Abilities', list: ABIL },
  skin: { label: 'Paint wraps', one: 'Paint wrap', group: 'Paint', list: WRAPS }, pat: { label: 'Patterns', one: 'Pattern', group: 'Paint', list: PATTERNS }, fin: { label: 'Finishes', one: 'Finish', group: 'Paint', list: FINISHES }, spark: { label: 'Hit sparks', one: 'Hit sparks', group: 'Paint', list: SPARKS },
};
export const FIELD = { wpn: 'weapon', off: 'off', back: 'back', gear: 'gear', core: 'core', skin: 'skin', pat: 'pat', fin: 'fin', spark: 'spark' };
/** Name, price and description of anything you can own. */
export function item(kind, id) {
  const o = CATS[kind]?.list; if (!o || !own(o, id)) return null; const v = o[id];
  if (kind === 'abil') return { kind, id, name: ABILITIES[id].name, price: v[0], text: ABILITIES[id].text + '.', tag: v[2], core5: ['blade', 'blaster', 'power', 'spear', 'parry'].includes(id) };
  if (kind.startsWith('part:')) return { kind, id, name: v.name + ' ' + SLOTS[kind.slice(5)].toLowerCase(), price: v.price, text: v.text, boss: v.boss };
  return { kind, id, name: v.name, price: v.price, text: v.text || 'Looks only.', rarity: v.rarity };
}
/** The build with one thing swapped in. socket: which chip or ability slot it goes to. */
export function fit(c, kind, id, socket = 0) {
  c = JSON.parse(JSON.stringify(c)); if (kind.startsWith('part:')) c.parts[kind.slice(5)] = id; else if (kind === 'chip') { const i = c.chips.indexOf(id); if (i >= 0 && id !== 'none') c.chips[i] = c.chips[socket]; c.chips[socket] = id; } else if (kind === 'abil') { const i = c.abilities.indexOf(id); if (i >= 0) c.abilities[i] = c.abilities[socket]; c.abilities[socket] = id; } else c[FIELD[kind]] = id; return c;
}
export const fitted = (c, kind, id) => kind.startsWith('part:') ? c.parts[kind.slice(5)] === id : kind === 'chip' ? c.chips.includes(id) : kind === 'abil' ? c.abilities.includes(id) : c[FIELD[kind]] === id;
const pct = x => Math.round(x * 100) + '%', sg = (x, t = String(Math.abs(x))) => (x > 0 ? '+' : '\u2212') + t;
/** What an item does, as short lines: [text, good (1) or bad (-1) or neutral (0)]. */
export function effects(kind, id) {
  const v = CATS[kind].list[id], o = kind.startsWith('part:') ? { w: v[kind.slice(5)][0], armor: v[kind.slice(5)][1], ...v[kind.slice(5)][2] } : v, L = []; if (kind === 'abil') { const a = ABILITIES[id]; return [[`${v[1]} power`, 0], [`${Math.round(a.cd / 60)} s cooldown`, 0], [v[2], 0]]; }
  const put = (k, f, flip) => { if (o[k]) L.push([f(o[k]), (o[k] > 0) !== !!flip ? 1 : -1]); }; if (['skin', 'pat', 'fin', 'spark'].includes(kind)) return [['Looks only', 0]];
  if (kind === 'core') L.push([`${o.power} power`, 0]); else put('power', x => sg(x) + ' power'); put('armor', x => sg(x) + ' health'); put('punch', x => sg(x) + ' punch'); put('kick', x => sg(x) + ' kick'); put('speed', x => sg(x, pct(Math.abs(x))) + ' speed'); if (o.tempo) { const t = kind === 'chip' ? 1 + o.tempo : o.tempo; L.push([t < 1 ? `Attacks ${pct(1 - t)} faster` : `Attacks ${pct(t - 1)} slower`, t < 1 ? 1 : -1]); }
  put('reach', x => sg(x, Math.abs(x).toFixed(2) + ' m') + ' reach'); put('guard', x => sg(x, pct(Math.abs(x))) + ' block time'); put('dodge', x => sg(x, Math.abs(x) + ' s') + ' dodge cooldown', true); put('cool', x => pct(x) + ' faster abilities'); put('abil', x => sg(x, pct(Math.abs(x))) + ' ability damage'); put('thorns', x => pct(x) + ' damage reflected'); put('siphon', x => pct(x) + ' life drain'); put('start', x => x + ' starting shield'); put('last', x => sg(x, pct(x)) + ' damage when nearly beaten'); put('finish', x => sg(x, pct(x)) + ' combo finisher'); put('opener', x => sg(x, pct(x)) + ' first hit'); put('rise', () => 'Quick get-up'); put('ward', x => pct(x) + ' shorter bad effects'); put('jumps', () => 'Double jump'); put('glide', () => 'Glide'); put('scrap', x => sg(x, pct(x)) + ' Scrap');
  if (o.w) L.push([`${o.w} weight`, 0]); if (o.pw) L.push([`${o.pw} power used`, 0]); return L;
}
/** Everything the 3D view needs to draw a build. */
export function lookFor(raw) {
  const c = tidy(raw), p = PATTERNS[c.pat], f = FINISHES[c.fin], k = c.colors; delete c.pic; const { name, core, chips, abilities, tunes, spark, ...build } = c; build.spark = spark;
  return { id: 'custom', build, abilities, parts: { ...c.parts }, skin: c.skin !== 'none' ? c.skin : undefined, colors: { a: k.a, b: k.b, c: k.trim, trim: k.trim, steel: k.steel, eye: k.eye, gc: k.eye, pat: p.pat, glow: p.glow || 0, rough: f.rough, metal: f.metal, wear: f.wear }, gear: c.gear !== 'none' ? c.gear : undefined };
}
export const eyeOf = look => look.skin && SKINS[look.skin]?.look.eye || look.colors?.eye || '#ffb45a';
/** Ready-made robots for the first visit. */
export const FIRST = [
  { name: 'Prototype', parts: { head: 'vanguard', torso: 'vanguard', arms: 'vanguard', legs: 'vanguard' }, weapon: 'fist', off: 'none', core: 'standard', abilities: ['blaster', 'blade'], colors: { a: '#c8372b', b: '#191b20', trim: '#f2efe6', steel: '#6d7278', eye: '#ffb45a' } },
  { name: 'Quickshot', parts: { head: 'scout', torso: 'scout', arms: 'scout', legs: 'scout' }, weapon: 'fist', off: 'none', core: 'standard', abilities: ['blaster', 'spear'], colors: { a: '#2f63cf', b: '#f2efe6', trim: '#e0b02a', steel: '#3a3f46', eye: '#58c8ff' } },
  { name: 'Breaker', parts: { head: 'bastion', torso: 'bastion', arms: 'bastion', legs: 'bastion' }, weapon: 'fist', off: 'tower', core: 'standard', abilities: ['power', 'parry'], colors: { a: '#f2efe6', b: '#2a8a86', trim: '#e0782a', steel: '#6d7278', eye: '#6fffe0' } },
];
