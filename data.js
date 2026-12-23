// Every number a designer would tune lives here. Values follow the design doc.
export const sec = s => Math.round(s * 60);           // the fight runs at 60 steps a second
export const COMBO = ['punch', 'kick', 'punch', 'punch', 'kick', 'punch', 'kick', 'punch'];
export const ESCAPE_STEPS = [1, 4];                   // a ready dodge escapes after hit 2 or hit 5
export const RULES = { dodgeCd: sec(7), roundTime: 99, winsNeeded: 2, wall: 7, maxGap: 8.4, walk: 3.4 };

export const ROBOTS = {
  iron: { name: 'Iron Fist', role: 'Balanced', hp: 1800, speed: 1, punch: 25, kick: 35, abilities: ['piston', 'hook'], color: '#b3382c', alt: '#3f6b4a' },
  volt: { name: 'Voltage', role: 'Fast', hp: 1800, speed: 1.4, punch: 15, kick: 35, abilities: ['epunch', 'shock'], color: '#2456c8', alt: '#7a3fb0' },
  aegis: { name: 'Aegis', role: 'Defender', hp: 1950, speed: .8, punch: 25, kick: 40, launchKick: true, abilities: ['block', 'rebound'], color: '#e6e8ea', alt: '#5d6b78' },
  jugg: { name: 'Juggernaut', role: 'Heavy', hp: 2050, speed: .7, punch: 25, kick: 40, abilities: ['quake', 'rage'], color: '#e0a21b', alt: '#8a2f2a' },
  ronin: { name: 'Ronin', role: 'Swordsman', hp: 1800, speed: 1.2, punch: 25, kick: 35, sword: true, abilities: ['quickdraw', 'crosscut'], color: '#2b3040', alt: '#7c1f2b' },
  glad: { name: 'Gladiator', role: 'Advanced', hp: 1900, speed: 1.1, punch: 30, kick: 35, sword: true, abilities: ['heavy', 'onslaught', 'counter'], color: '#b07a35', alt: '#7f8b96' },
};

// startup: frames before the first hit. total: frames until the robot can act again.
// range: distances (metres) at which the bot likes to use it.
export const ABILITIES = {
  piston: { name: 'Piston Rush', text: 'Two fast punches, 45 each', cd: sec(20), total: 50, dash: [4, 24, .11], range: [0, 2.6],
    hits: [{ at: 13, dmg: 45, reach: 1.5, stun: 24 }, { at: 25, dmg: 45, reach: 1.7, knock: 1 }] },
  hook: { name: 'Rising Hook', text: 'Uppercut that catches jumps, 70', cd: sec(18), total: 44, dash: [2, 9, .06], range: [0, 1.3],
    hits: [{ at: 9, dmg: 70, reach: 1.45, knock: 1.5, high: 2.4 }] },
  epunch: { name: 'Electrified Punch', text: 'Charged punch, 100', cd: sec(22), total: 52, dash: [12, 21, .16], range: [0, 2.4],
    hits: [{ at: 20, dmg: 100, reach: 1.6, knock: 1.3 }] },
  shock: { name: 'System Shock', text: 'Turns off abilities for 10 s', cd: sec(30), lasts: sec(10), total: 40, at: 17, reach: 6.5, range: [1.5, 6] },
  block: { name: 'Shield Block', text: 'Blocks everything for 1.5 s', cd: sec(20), total: sec(1.5) },
  rebound: { name: 'Shield Rebound', text: 'Returns half of one hit', cd: sec(25), total: sec(1) },
  quake: { name: 'Earthquake', text: '60 shockwave, 110 up close', cd: sec(25), total: 74, at: 38, wave: 60, slam: 50, near: 1.9, range: [0, 6] },
  rage: { name: 'Rage', text: '1.4x speed and damage for 10 s', cd: sec(30), lasts: sec(10), total: 34, at: 20, boost: 1.4, speed: 1.4, range: [1.5, 8] },
  quickdraw: { name: 'Quickdraw', text: 'Fast forward slash, 70', cd: sec(15), total: 44, dash: [9, 17, .26], range: [.8, 3.2],
    hits: [{ at: 15, dmg: 70, reach: 1.9, knock: 1 }] },
  crosscut: { name: 'Crosscut', text: 'Two slashes, 45 each', cd: sec(22), total: 54, dash: [6, 26, .06], range: [0, 1.9],
    hits: [{ at: 14, dmg: 45, reach: 1.8, stun: 26 }, { at: 27, dmg: 45, reach: 2, knock: 1.1 }] },
  heavy: { name: 'Heavy Slash', text: '80, or 110 up close', cd: sec(20), total: 56, dash: [14, 22, .08], range: [0, 1.9],
    hits: [{ at: 22, dmg: 80, reach: 2.2, close: 1.35, closeDmg: 110, knock: 1.3 }] },
  onslaught: { name: 'Onslaught', text: 'Three-sword dash, 100', cd: sec(30), total: 66, dash: [18, 40, .27], range: [2, 6],
    hits: [{ at: 20, until: 41, dmg: 100, reach: 1.5, knock: 1.6 }] },
  counter: { name: 'Shield Counter', text: 'Breaks a combo on you', cd: sec(28), total: 20, whenHit: true },
  // custom robots pick two of these five
  blade: { name: 'Retractable Sword', text: 'Quick stab from the arm, 65', cd: sec(15), total: 38, dash: [4, 11, .09], range: [0, 1.9],
    hits: [{ at: 11, dmg: 65, reach: 1.95, knock: .9 }] },
  blaster: { name: 'Arm Blaster', text: 'Fast energy shot, 50', cd: sec(14), total: 34, at: 13, dmg: 50, range: [2, 7] },
  power: { name: 'Power Punch', text: 'Slow, heavy punch, 100', cd: sec(25), total: 58, dash: [18, 27, .1], range: [0, 1.7],
    hits: [{ at: 26, dmg: 100, reach: 1.65, knock: 1.6 }] },
  spear: { name: 'Arm Spear', text: 'Long piercing thrust, 80', cd: sec(20), total: 48, range: [.8, 2.9],
    hits: [{ at: 18, dmg: 80, reach: 3, knock: 1.1 }] },
  parry: { name: 'Mechanical Parry', text: 'Parries a hit and staggers them', cd: sec(22), total: sec(1) },
  drillrush: { name: 'Drill Rush', text: 'Four drilling hits, 20 each', cd: sec(18), total: 62, dash: [5, 38, .055], range: [0, 1.8],
    hits: [{ at: 12, dmg: 20, reach: 1.6, stun: 20 }, { at: 20, dmg: 20, reach: 1.7, stun: 20 }, { at: 28, dmg: 20, reach: 1.7, stun: 20 }, { at: 36, dmg: 20, reach: 1.8, knock: 1 }] },
  sawspin: { name: 'Saw Spin', text: 'Spins to hit both sides, 5 x 15', cd: sec(18), total: 66, around: true, dash: [8, 44, .035], range: [0, 1.6],
    hits: [{ at: 12, dmg: 15, reach: 1.55, stun: 18 }, { at: 20, dmg: 15, reach: 1.6, stun: 18 }, { at: 28, dmg: 15, reach: 1.6, stun: 18 }, { at: 36, dmg: 15, reach: 1.65, stun: 18 }, { at: 44, dmg: 15, reach: 1.7, knock: 1.1 }] },
  hammerfall: { name: 'Hammerfall', text: 'Slow overhead smash, 110. Breaks a block', cd: sec(20), total: 60, dash: [14, 25, .08], range: [0, 1.7],
    hits: [{ at: 25, dmg: 110, reach: 1.9, knock: 1.2, crush: true }] },
  knee: { name: 'Rocket Knee', text: 'Rising knee that catches jumps, 75', cd: sec(16), total: 44, dash: [3, 12, .13], range: [0, 1.9],
    hits: [{ at: 10, until: 14, dmg: 75, reach: 1.4, knock: 1.6, high: 2.4 }] },
  bash: { name: 'Shoulder Charge', text: 'Unstoppable run, 75', cd: sec(20), total: 58, armored: 38, dash: [12, 38, .2], range: [1.2, 5],
    hits: [{ at: 13, until: 38, dmg: 75, reach: 1.35, knock: 1.7 }] },
  rake: { name: 'Claw Rake', text: 'Three fast slashes, 22 to 30', cd: sec(14), total: 46, dash: [4, 24, .06], range: [0, 1.5],
    hits: [{ at: 8, dmg: 22, reach: 1.5, stun: 20 }, { at: 15, dmg: 22, reach: 1.6, stun: 20 }, { at: 23, dmg: 30, reach: 1.7, knock: .8 }] },
  flame: { name: 'Flame Jet', text: 'Close-range fire, 60, then burns for 36', cd: sec(20), total: 60, range: [0, 2.4], burn: 180,
    hits: [14, 20, 26, 32, 38, 44].map(at => ({ at, dmg: 10, reach: 2.7, stun: 12, chip: true })) },
  grapple: { name: 'Grapple Line', text: 'Pulls them to you, 30. Combo time', cd: sec(18), total: 38, at: 15, dmg: 30, reach: 5.4, range: [2, 5] },
  throw: { name: 'Body Slam', text: 'Grab that ignores blocks, 90', cd: sec(20), total: 52, at: 13, dmg: 90, reach: 1.45, range: [0, 1.3] },
  rail: { name: 'Rail Shot', text: 'Charges, then hits right across the arena, 95', cd: sec(24), total: 64, at: 40, dmg: 95, range: [2.5, 8] },
  missiles: { name: 'Missile Pod', text: 'Three homing missiles, 28 each', cd: sec(24), total: 44, at: 14, dmg: 28, range: [2, 8] },
  mine: { name: 'Mine Layer', text: 'Drops a mine that blows for 75', cd: sec(14), total: 28, at: 12, dmg: 75, range: [1, 5] },
  net: { name: 'Shock Net', text: 'Roots them for 1.6 seconds, 15', cd: sec(20), total: 36, at: 14, dmg: 15, root: 96, range: [1.5, 6] },
  disc: { name: 'Return Disc', text: 'Hits going out and coming back, 40 each', cd: sec(18), total: 34, at: 12, dmg: 40, range: [1.5, 6] },
  turret: { name: 'Mini Turret', text: 'Fires for 8 seconds, 8 a shot', cd: sec(32), total: 40, at: 18, dmg: 8, range: [1.5, 8] },
  coolant: { name: 'Coolant Spray', text: 'Slows them for 6 seconds, 40', cd: sec(16), total: 36, at: 12, dmg: 40, reach: 3, slow: 360, range: [0, 2.8] },
  acid: { name: 'Acid Shot', text: 'They take 20% more damage for 7 seconds, 20', cd: sec(22), total: 32, at: 12, dmg: 20, weak: 420, range: [1.5, 7] },
  rocketfist: { name: 'Rocket Fist', text: 'Launches your fist, 70', cd: sec(18), total: 48, at: 18, dmg: 70, range: [1.8, 7] },
  riposte: { name: 'Riposte Blade', text: 'Parries a hit and strikes back for 70', cd: sec(24), total: 54, dmg: 70 },
  throwback: { name: 'Counter Throw', text: 'Catches a hit and throws them, 80', cd: sec(24), total: 46, dmg: 80 },
  deflect: { name: 'Deflector Field', text: 'Sends shots back for 3 seconds', cd: sec(16), total: 20, at: 6, lasts: 180, range: [2.5, 8] },
  barrier: { name: 'Energy Barrier', text: 'Soaks up 150 damage for 6 seconds', cd: sec(24), total: 24, at: 10, shield: 150, lasts: 360, range: [0, 8] },
  stance: { name: 'Iron Stance', text: 'No flinching and 25% less damage for 4 seconds', cd: sec(24), total: 22, at: 8, lasts: 240, range: [0, 2.5] },
  repair: { name: 'Repair Bots', text: 'Heals 180 over 5 seconds', cd: sec(34), total: 30, at: 14, heal: 180, lasts: 300, range: [2.2, 9], hurt: .75 },
  vent: { name: 'Emergency Vent', text: 'Blasts out of a combo on you, 40', cd: sec(28), total: 26, whenHit: true, dmg: 40 },
  jetdash: { name: 'Jet Dash', text: 'Dash right through them, untouchable', cd: sec(9), total: 20, dash: [2, 17, .24], range: [2, 6] },
  blink: { name: 'Blink Drive', text: 'Appear behind them', cd: sec(15), total: 26, at: 12, range: [1.6, 8] },
  stomp: { name: 'Ground Pound', text: 'Leap and land, 65 to anyone close', cd: sec(16), total: 58, at: 32, dmg: 65, near: 2, range: [0, 3.4] },
  emp: { name: 'EMP Pulse', text: 'Turns off nearby abilities for 6 seconds, 20', cd: sec(28), total: 40, at: 18, dmg: 20, near: 3, lasts: 360, range: [0, 2.7] },
  overclock: { name: 'Overclock', text: 'Your other abilities recharge three times as fast for 7 seconds', cd: sec(32), total: 24, at: 10, lasts: 420, range: [0, 9] },
  surge: { name: 'Power Surge', text: 'Your next hit does 70% more', cd: sec(16), total: 22, at: 10, lasts: 480, range: [0, 5] },
  siphon: { name: 'Energy Siphon', text: 'Heal for 30% of your damage for 7 seconds', cd: sec(28), total: 24, at: 10, lasts: 420, range: [0, 3], hurt: .85 },
  magnetize: { name: 'Magnet Field', text: 'Drags them toward you for 2 seconds', cd: sec(18), total: 26, at: 10, lasts: 120, range: [2.5, 8] },
  // beams, rockets and other long-range gear
  laser: { name: 'Laser Beam', text: 'Sweeping beam across the arena, 9 x 9', cd: sec(22), total: 86, range: [1.6, 8], ray: [22, 72],
    hits: [24, 30, 36, 42, 48, 54, 60, 66, 71].map(at => ({ at, dmg: 9, reach: 8.6, stun: 9, chip: true })) },
  eyebeam: { name: 'Eye Beam', text: 'Quick double zap from the eyes, 24 each', cd: sec(12), total: 36, range: [1.2, 5.6], ray: [10, 24],
    hits: [{ at: 11, dmg: 24, reach: 6, stun: 16, chip: true }, { at: 19, dmg: 24, reach: 6, stun: 18, chip: true }] },
  gatling: { name: 'Gatling Gun', text: 'Twelve rounds, 7 each', cd: sec(20), total: 78, at: 16, dmg: 7, range: [1.6, 7.5] },
  scatter: { name: 'Scatter Cannon', text: 'Up to 90 point-blank, much less far away', cd: sec(16), total: 48, at: 16, dmg: 90, reach: 4.2, range: [0, 2.2] },
  rocket: { name: 'Heavy Rocket', text: 'One fat rocket that explodes for 85', cd: sec(22), total: 50, at: 20, dmg: 85, blast: 1.3, range: [2, 8] },
  mortar: { name: 'Mortar', text: 'Lobs a shell over blocks, lands for 80', cd: sec(18), total: 44, at: 16, dmg: 80, blast: 1.15, range: [2.4, 8] },
  cluster: { name: 'Cluster Bomb', text: 'Bursts into four bomblets, 26 each', cd: sec(22), total: 42, at: 15, dmg: 26, blast: .7, range: [2, 7] },
  orbital: { name: 'Orbital Strike', text: 'Marks the floor, then the sky hits it for 120', cd: sec(30), total: 40, at: 18, dmg: 120, fuse: 70, range: [1.5, 9] },
  plasma: { name: 'Plasma Orb', text: 'Slow, huge energy ball, 90', cd: sec(20), total: 46, at: 20, dmg: 90, range: [1.8, 7] },
  tesla: { name: 'Tesla Arc', text: 'Lightning for 50, and adds 3 s to their cooldowns', cd: sec(18), total: 40, at: 15, dmg: 50, reach: 4.6, delay: 180, range: [0, 4.3] },
  sonic: { name: 'Sonic Cannon', text: 'Blasts them away and shatters a block, 40', cd: sec(15), total: 40, at: 15, dmg: 40, reach: 3.8, range: [0, 3.4] },
  drone: { name: 'Attack Drone', text: 'Follows you and shoots for 9 seconds, 8 a shot', cd: sec(28), total: 32, at: 15, dmg: 8, life: 540, range: [0, 9] },
  // boss abilities. cue: when it lands, and whether a jump avoids it (otherwise dodge)
  meteor: { name: 'Meteor Drop', cd: sec(30), total: 118, at: 72, wave: 135, slam: 135, near: 2.2, range: [0, 14], cue: { at: 72, jump: true } },
  stab: { name: 'Stab', cd: sec(25), total: 104, dash: [38, 50, .24], range: [0, 5], hits: [{ at: 40, until: 52, dmg: 120, reach: 2.3, knock: 2 }], cue: { at: 42 } },
  charge: { name: 'Colosseum Charge', cd: sec(28), total: 170, dash: [48, 150, .23], range: [2, 14], hits: [{ at: 48, until: 150, dmg: 130, reach: 1.5, knock: 2.2 }], cue: { at: 54 } },
  vanish: { name: 'The Vanishing', cd: sec(30), total: 262, at: 196, dmg: 110, range: [0, 14], cue: { at: 196 } },
  verdict: { name: 'Crushing Verdict', cd: sec(20), total: 118, at: 32, hit: 80, dmg: 130, reach: 1.75, range: [0, 1.7], cue: { at: 32 } },
  slam: { name: 'Hand Slam', cd: sec(6), total: 92, at: 46, dmg: 90, range: [0, 5], cue: { at: 46 } },
  sweep: { name: 'Ground Sweep', cd: sec(9), total: 96, at: 48, dmg: 70, range: [0, 8], cue: { at: 48, jump: true } },
  roar: { name: 'Divine Roar', cd: sec(35), total: 130, at: 58, dmg: 130, range: [0, 14], cue: { at: 58 } },
  beam: { name: 'Void Beam', cd: sec(30), total: 146, at: 78, dmg: 200, range: [1, 14], cue: { at: 78 } },
  hole: { name: 'Black Hole', cd: sec(40), total: 96, at: 46, pull: 200, burst: 50, star: 25, starMax: 100, range: [0, 14] },
};
// Four encounters, two phases each. dmg overrides an ability's numbers for that phase.
export const PARTY = { hp: [1, 1.75, 2.5], shock: sec(4), shockRest: sec(30), heal: .4, revive: .5, daze: 330 };
export const BOSSES = {
  jugg: { map: 'club', unlock: 'jugg', phases: [
    { id: 'jugg', build: { parts: { head: 'titan', torso: 'titan', arms: 'titan', legs: 'titan' }, weapon: 'gauntlet', back: 'exhaust', colors: { a: '#e0a21b', b: '#191b20', trim: '#26292e', steel: '#6d7278', eye: '#ff7a1e' }, pat: 'hazard' }, name: 'Juggernaut', hp: 2050, size: 1.05, speed: .7, punch: 25, kick: 40, abilities: ['quake', 'rage'] },
    { id: 'colossus', name: 'Colossus', hp: 2300, size: 1.6, speed: .75, punch: 55, kick: 70, abilities: ['quake', 'rage', 'meteor'], dmg: { quake: { wave: 90, slam: 80 } } }] },
  ronin: { map: 'shrine', unlock: 'ronin', phases: [
    { id: 'ronin', build: { parts: { head: 'ronan', torso: 'ronan', arms: 'ronan', legs: 'ronan' }, weapon: 'katana', back: 'banner', colors: { a: '#23283a', b: '#7c1f2b', trim: '#a8232c', steel: '#777d88', eye: '#ff3b3b' } }, name: 'Ronin', hp: 2000, size: 1.05, speed: 1.1, punch: 25, kick: 35, sword: true, abilities: ['quickdraw', 'crosscut'] },
    { id: 'oni', name: 'Oni', hp: 2400, size: 1.6, speed: 1.1, punch: 55, kick: 65, sword: true, abilities: ['quickdraw', 'crosscut', 'stab'], dmg: { quickdraw: { add: 30 }, crosscut: { add: 30 } } }] },
  glad: { map: 'boxing', unlock: 'glad', phases: [
    { id: 'glad', build: { parts: { head: 'royal', torso: 'vanguard', arms: 'bastion', legs: 'royal' }, weapon: 'gladius', off: 'round', colors: { a: '#b07a35', b: '#5a1a1e', trim: '#a32a22', steel: '#8b8880', eye: '#ffd27a' } }, name: 'Gladiator', hp: 2050, size: 1.25, speed: 1, punch: 40, kick: 45, sword: true, abilities: ['heavy', 'onslaught', 'counter'], dmg: { heavy: { add: 10 }, onslaught: { add: 10, range: [0, 6] } } },
    { id: 'champion', name: 'Champion', hp: 2600, size: 2, speed: .85, punch: 70, kick: 75, sword: true, abilities: ['heavy', 'onslaught', 'counter', 'charge'], dmg: { heavy: { add: 40 }, onslaught: { add: 40, range: [0, 6] } } }] },
  tiamat: { map: 'roof', unlock: null, phases: [
    { id: 'tiamat', name: 'Tiamat', hp: 2100, size: 1.25, speed: .6, punch: 45, kick: 100, launchKick: true, abilities: ['vanish', 'verdict'] },
    { id: 'king', name: 'Ītzpāpālōtl', hp: 3000, size: 4, speed: .35, punch: 0, kick: 0, still: true, abilities: ['slam', 'sweep', 'roar', 'beam', 'hole'] }] },
};

// The basic attacks. Combo hits can be linked `link` frames after they land.
export const MOVES = {
  punch: { startup: 6, active: 3, recovery: 12, reach: 1.42, stun: 26, link: 6, push: .03 },
  kick: { startup: 9, active: 3, recovery: 17, reach: 1.62, stun: 29, link: 8, push: .045, missed: 12 },
  fly: { startup: 5, active: 30, recovery: 6, reach: 1.45, stun: 24, push: .09 },
};

// Hold to block. Every robot can. Holding it and taking hits both drain the guard; at zero it breaks.
export const GUARD = { max: 180, least: 30, refill: .7, perHit: 24, basic: .2, ability: .5, broken: 48 };

export const fullCombo = r => r.punch * 5 + r.kick * 3;

// 24 launch skins. look: a = main colour, b/c = pattern colours, pat = pattern, glow = moving light.
// Patterns: 1 camo, 2 stripes, 3 scales, 4 glowing cracks, 5 night sky, 6 frost, 7 flames, 8 circuit lines.
const skin = (name, rarity, price, look) => ({ name, rarity, price, look });
export const RARITY = { Common: '#aeb4bd', Uncommon: '#5fc46a', Rare: '#4a9bff', Epic: '#b06bff', Legendary: '#ffae3a', Mythic: '#ff4f6d' };
export const SKINS = {
  factory: skin('Factory Fresh', 'Common', 500, { a: '#d9dcdf', trim: '#e8812a', steel: '#aab0b6', wear: .05, rough: .28, metal: .2 }),
  worn: skin('Battle Worn', 'Common', 800, { a: '#6d6458', trim: '#3f3b36', wear: 2.6, rough: .62 }),
  bluesteel: skin('Blue Steel', 'Common', 1000, { a: '#3f6286', steel: '#8fa6bd', trim: '#1d2b3a', metal: .95, rough: .26 }),
  arctic: skin('Arctic', 'Common', 1500, { a: '#e8eef2', b: '#a9bccb', c: '#6f8799', pat: 1, trim: '#4d6475', metal: .2, rough: .5, eye: '#9fe6ff' }),
  redline: skin('Redline', 'Uncommon', 1800, { a: '#16181b', b: '#d81f26', pat: 2, trim: '#d81f26', rough: .25, metal: .4, eye: '#ff3b30' }),
  warmachine: skin('War Machine', 'Uncommon', 2000, { a: '#5a6040', b: '#3b4029', c: '#7d7350', pat: 1, trim: '#22241c', steel: '#55584c', rough: .7, metal: .3, wear: 1.7 }),
  royal: skin('Royal Purple', 'Uncommon', 2500, { a: '#4b1f8a', trim: '#e2b84a', steel: '#c9a24a', rough: .22, metal: .6, eye: '#e9b8ff' }),
  copper: skin('Copperhead', 'Uncommon', 3000, { a: '#b8623a', b: '#5e2c1b', pat: 3, trim: '#2e1a14', steel: '#a87a5a', metal: .9, rough: .32, eye: '#ffd23a' }),
  gold: skin('Gold Standard', 'Rare', 4000, { a: '#e0a52a', trim: '#f4f0e6', steel: '#d8a63c', metal: 1, rough: .2, wear: .3 }),
  drifter: skin('Drifter', 'Rare', 4300, { a: '#1c2a2c', b: '#c9502a', c: '#e8dcc0', pat: 7, trim: '#e8dcc0', rough: .45, metal: .3, eye: '#ffb070' }),
  overclocked: skin('Overclocked', 'Rare', 4700, { a: '#15201c', pat: 8, glow: 3, gc: '#39ff88', trim: '#1fae5c', rough: .35, eye: '#5dffa0' }),
  nightfall: skin('Nightfall', 'Rare', 5000, { a: '#0e1122', b: '#23305e', pat: 5, glow: 1.2, gc: '#cfe0ff', trim: '#4a5fae', steel: '#3a4160', rough: .25, eye: '#a9c0ff' }),
  volcanic: skin('Volcanic', 'Epic', 6000, { a: '#1c1715', b: '#5a1d0c', pat: 4, glow: 4, gc: '#ff5a14', trim: '#3a2a24', steel: '#3b3431', rough: .75, metal: .2, eye: '#ff7a1e' }),
  celestial: skin('Celestial', 'Epic', 6500, { a: '#dfe3f4', b: '#8ea6f0', pat: 5, glow: 1.6, gc: '#fff2b8', trim: '#e6c25a', steel: '#cdb871', rough: .22, eye: '#fff0a8' }),
  thunder: skin('Thunderstrike', 'Epic', 7000, { a: '#1b2f66', b: '#2f5cd0', pat: 4, glow: 4, gc: '#8fd4ff', trim: '#ffd43a', rough: .28, metal: .7, eye: '#bfe8ff' }),
  dread: skin('Dreadlord', 'Epic', 8000, { a: '#1a1a1e', b: '#5a0f1a', pat: 3, glow: 2, gc: '#ff1f3a', trim: '#7a1220', steel: '#3c3a40', rough: .4, eye: '#ff2038' }),
  emperor: skin('Emperor', 'Legendary', 9000, { a: '#7a0f16', b: '#e5b23c', pat: 3, trim: '#f0c14c', steel: '#e0ae40', metal: .85, rough: .22, eye: '#ffe08a' }),
  apocalypse: skin('Apocalypse', 'Legendary', 10000, { a: '#4a4038', b: '#8c5a2a', c: '#231c18', pat: 7, glow: 0, trim: '#a83a14', wear: 2.4, rough: .8, metal: .4, eye: '#ff8a2a' }),
  frostbite: skin('Frostbite', 'Legendary', 11000, { a: '#2f6f9e', b: '#e9f8ff', pat: 6, glow: 2.4, gc: '#9fe4ff', trim: '#bfeaff', steel: '#9cc4d8', rough: .16, metal: .3, eye: '#c8f4ff' }),
  warking: skin('War King', 'Legendary', 12000, { a: '#24262a', b: '#b98a2c', pat: 2, trim: '#c8962f', steel: '#8a7240', metal: .9, rough: .3, eye: '#ffc24a' }),
  ascendant: skin('Ascendant', 'Mythic', 15000, { a: '#f4f1ea', pat: 8, glow: 5, gc: '#ffd76a', trim: '#f2c84e', steel: '#ead9a0', metal: .4, rough: .15, wear: .1, eye: '#fff3b0' }),
  godforge: skin('Godforge', 'Mythic', 17000, { a: '#2a1d16', b: '#c9822a', pat: 4, glow: 7, gc: '#ffb52e', trim: '#ffcf5a', steel: '#c79a48', metal: .95, rough: .25, eye: '#ffe27a' }),
  kitsune: skin('Kitsune', 'Mythic', 18000, { a: '#f5efe8', b: '#ff6a2a', c: '#c8201c', pat: 7, glow: 0, trim: '#c8201c', steel: '#e8d9c8', metal: .2, rough: .24, wear: .2, eye: '#59f0ff' }),
  dragon: skin('Dragon King', 'Mythic', 20000, { a: '#0f4a3a', b: '#d8a62e', pat: 3, glow: 5, gc: '#5dffb0', trim: '#e6b53a', steel: '#b8923a', metal: .9, rough: .2, eye: '#7dffc0' }),
};
