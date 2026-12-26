// Plays Creature Ranch with different work habits.
const Q = require('./load')('games/ranch.js'), L = Q.games[0].logic, N = +process.argv[2] || 100;
for (const st of ['lazy', 'grind', 'smart', 'random', 'plan', 'split', 'late', 'tides'].filter(s => !process.argv[3] || s === process.argv[3])) {
  let wins = 0, jobs = 0, herd = 0; const far = [], dur = [];
  for (let s = 0; s < N; s++) {
    const run = L.create(s * 57 + 1), r = Q.rng(s + 2);
    while (run.hearts > 0 && run.day < L.NIGHTS) {
      const can = run.herd.filter(c => c.e > 0), E = c => L.after(run, c), odds = () => Q.odds(L.tune(run, L.auto(run, E), E), run.foes, {}, 6).win;
      if (st === 'lazy') run.work = new Set(); if (st === 'grind') run.work = new Set(can.map(c => c.uid)); if (st === 'random') run.work = new Set(can.filter(() => r() < 0.5).map(c => c.uid));
      if (st === 'smart') { run.work = new Set(); const base = odds(); for (const c of can.sort((a, b) => b.e - a.e || a.lv - b.lv)) { run.work.add(c.uid); if (odds() < Math.min(0.8, base - 0.05)) run.work.delete(c.uid); } }
      if (st === 'split' || (st === 'late' && run.day >= 4)) { const top = L.auto(run, () => 3).map(m => m.c); run.work = new Set(can.filter(c => !top.includes(c) || (c.e === 3 && run.day < 6)).map(c => c.uid)); }
      if (st === 'late' && run.day < 4) run.work = new Set(can.map(c => c.uid));
      if (st === 'tides') run.work = L.RAID.includes(run.day) ? new Set(can.filter(c => !L.auto(run, () => 3).some(m => m.c === c)).map(c => c.uid)) : new Set(can.map(c => c.uid)); // work on calm days, rest the best before a raid
      L.shift(run); for (let j; (j = L.ready(run));) { L.take(run, j); if (j === 'egg') { const k = L.eggs(run); if (k.length) L.hatch(run, Q.pick(r, k)); } if (j === 'tool') { const t = L.tools(run)[0]; t.f(run); run.got.push(t.id); } }
      const list = L.tune(run, L.auto(run)), b = new Q.Battle(list, run.foes, { seed: s * 9 + run.day, quiet: true }).run(); dur.push(b.t); L.night(run, b);
    }
    if (run.hearts > 0) wins++; far.push(run.day); jobs += run.jobs; herd += run.herd.length;
  }
  dur.sort((a, b) => a - b);
  console.log(st.padEnd(7), `win ${(wins / N * 100).toFixed(0)}%`, `nights ${(far.reduce((a, b) => a + b) / N).toFixed(1)}`, `jobs ${(jobs / N).toFixed(0)}`, `herd ${(herd / N).toFixed(1)}`, `battle s ${[0.1, 0.5, 0.9].map(q => dur[Math.floor(dur.length * q)].toFixed(0)).join('/')}`, 'died at ' + far.reduce((a, f) => { a[f]++; return a; }, Array(9).fill(0)).join(','));
}
