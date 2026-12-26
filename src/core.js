// Shared helpers. No DOM in here, so the balance bots can load it in Node.
const LAB = globalThis.LAB = { games: [] };

LAB.rng = function (seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
LAB.seed = () => (Math.random() * 4294967296) >>> 0;
LAB.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
LAB.lerp = (a, b, t) => a + (b - a) * t;
LAB.pick = (r, a) => a[Math.floor(r() * a.length)];
LAB.shuffle = function (r, a) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
LAB.uid = (() => { let n = 1; return () => n++; })();

// Every creature has a body (shape and stats) and one or more abilities.
// How each ability scales is what makes body + ability combinations matter:
//   per hit    -> loves fast bodies (poison, frost, frenzy)
//   max health -> loves big bodies  (thorns, boom, mend, ward)
//   hit size   -> loves heavy hits  (leap, crush, leech)
LAB.AB = {
  poison:  { em: '☠️', name: 'Venom',  line: 'Every hit poisons. It stacks.', adj: 'Venom',  noun: 'Plague' },
  chain:   { em: '⚡', name: 'Arc',    line: 'Hits jump to 2 more enemies.',  adj: 'Storm',  noun: 'Storm' },
  frost:   { em: '❄️', name: 'Chill',  line: 'Hits slow, then freeze.',       adj: 'Frost',  noun: 'Winter' },
  thorns:  { em: '🌵', name: 'Thorns', line: 'Hurts whoever hits it.',        adj: 'Spiky',  noun: 'Bramble' },
  boom:    { em: '💥', name: 'Boom',   line: 'Explodes when it falls.',       adj: 'Volatile', noun: 'Bomb' },
  leap:    { em: '🐾', name: 'Pounce', line: 'Leaps at the back row.',        adj: 'Leaping', noun: 'Hunter' },
  leech:   { em: '🩸', name: 'Leech',  line: 'Heals itself as it hits.',      adj: 'Hungry', noun: 'Vampire' },
  mend:    { em: '💚', name: 'Mend',   line: 'Heals the weakest friend.',     adj: 'Kindly', noun: 'Medic' },
  frenzy:  { em: '🔥', name: 'Frenzy', line: 'Every hit makes it faster.',    adj: 'Raging', noun: 'Fury' },
  rally:   { em: '📣', name: 'Rally',  line: 'Friends attack faster.',        adj: 'Loud',   noun: 'Captain' },
  ward:    { em: '🛡️', name: 'Ward',   line: 'Shields friends nearby.',       adj: 'Guarded', noun: 'Bastion' },
  rebirth: { em: '🐣', name: 'Second wind', line: 'Gets back up once.',       adj: 'Undying', noun: 'Phoenix' },
  crush:   { em: '🔨', name: 'Slam',   line: 'Every 3rd hit slams an area.',  adj: 'Slamming', noun: 'Quake' },
  reap:    { em: '🪓', name: 'Reap',   line: 'Finishes off weak enemies.',    adj: 'Grim',   noun: 'Reaper' },
  brood:   { em: '🥚', name: 'Brood',  line: 'Splits in two when it falls.',  adj: 'Teeming', noun: 'Swarm' }
};

// lv 1, 2, 3 multipliers. Three of a kind must feel like a big step up.
LAB.LVH = [0, 1, 2.1, 4.2, 8];
LAB.LVA = [0, 1, 1.75, 3.1, 5.4];

LAB.make = function (base, o = {}) {
  const c = Object.assign({ hp: 100, atk: 12, rate: 1, range: 0.35, spd: 1.7, r: 0.36, abs: [], lv: 1, hpM: 1, atkM: 1, rateM: 1 }, base, o);
  c.abs = (o.abs || base.abs || []).slice();
  c.kind = o.kind || base.kind || base.name;
  c.uid = LAB.uid();
  return c;
};
