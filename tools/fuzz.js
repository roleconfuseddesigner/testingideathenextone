// Throws thousands of random ability mixes at the battle engine. Fails loudly on a crash, a fight that never ends, or bad numbers.
const Q = require('./load')('games/splice.js'), L = Q.games[0].logic, AK = Object.keys(Q.AB), r = Q.rng(99), n = +process.argv[2] || 12000; let max = 0, up = 0;
for (let i = 0; i < n; i++) {
  const side = foe => Q.formation(r, Array.from({ length: 1 + Math.floor(r() * 6) }, () => L.build(Q.pick(r, Object.keys(L.BODY)), Q.shuffle(r, AK).slice(0, 1 + Math.floor(r() * 4)), 0.5 + r() * 4)), foe);
  const f = Q.pick(r, [{}, { burn: 0.022, id: 'x' }, { rate: 0.72 }, { heal: 0.5, poison: 2 }, { range: 0.55 }]), b = new Q.Battle(side(), side(true), { seed: i, quiet: true, field: f }).run();
  if (b.u.some(u => !isFinite(u.hp) || !isFinite(u.x) || !isFinite(u.y))) throw new Error('bad numbers in fight ' + i); if (!b.win) b.why(); max = Math.max(max, b.t); if (b.timeUp) up++;
}
console.log(`${n} fights, no crashes. Longest ${max.toFixed(0)}s, ran out of time ${up}.`);
