// Plays Splice with different fusing habits.
const Q = require('./load')('games/splice.js'), L = Q.games[0].logic, N = +process.argv[2] || 60;
for (const st of ['never', 'one', 'random', 'tidy', 'smart'].filter(s => !process.argv[3] || s === process.argv[3])) {
  let wins = 0, fus = 0, fights = 0; const far = [], dur = [];
  for (let s = 0; s < N; s++) {
    const run = L.create(s * 41 + 5), r = Q.rng(s + 3); let pool = L.all(run);
    const line = cs => { const f = Q.formation(Q.rng(4), cs); for (const m of f) m.c.tmp = { hp: run.hpM, atk: run.atkM }; return f; };
    const top = cs => cs.slice().sort((a, b) => b.g * (b.abs.length + 1) - a.g * (a.abs.length + 1)).slice(0, L.CAP);
    const odds = cs => { let w = 0; for (let k = 0; k < 5; k++) { const b = new Q.Battle(line(cs), run.foes, { seed: k * 7, quiet: true }).run(); w += b.win ? 1 : (1 - b.foeLeft()) * 0.5; } return w / 5; };
    const fuse = (a, b) => { const c = L.fuse(run, a, b); pool = pool.filter(x => x !== a && x !== b); pool.push(c); };
    while (run.hearts > 0 && run.round < L.ROUNDS) {
      const lo = () => pool.slice().sort((a, b) => a.g - b.g);
      if (st === 'one') while (pool.length > 1) { const p = lo().reverse(); fuse(p[0], p[1]); }
      if (st === 'random') { let k = Math.floor(r() * 3); while (k-- && pool.length > 2) { const p = Q.shuffle(r, pool); fuse(p[0], p[1]); } }
      if (st === 'tidy' || st === 'smart') while (pool.length > L.CAP) { const p = lo(); fuse(p[0], p[1]); }
      if (st === 'smart') for (let k = 0; k < 2 && pool.length > 2; k++) { const base = odds(top(pool)); let best = null; for (let t = 0; t < 6; t++) { const [a, b] = Q.shuffle(r, pool); const o = L.outcomes(run, a, b).slice(0, 4), rest = pool.filter(x => x !== a && x !== b); const v = o.reduce((q, c) => q + odds(top([...rest, c])), 0) / o.length; if (!best || v > best.v) best = { v, a, b }; } if (best.v > base + 0.05) fuse(best.a, best.b); else break; }
      if (pool.length > 10) pool = lo().slice(-10);
      const b = new Q.Battle(line(top(pool)), run.foes, { seed: s * 3 + fights, quiet: true }).run(); fights++; dur.push(b.t);
      if (!b.win) { L.lose(run); pool.push(L.stray(run)); continue; }
      L.win(run); if (run.round >= L.ROUNDS) break; if (run.round % 3 === 0) { const p = L.perks(run)[0]; p.f(run); run.got.push(p.id); } pool.push(L.draft(run)[0], L.stray(run));
    }
    if (run.hearts > 0) wins++; far.push(run.round); fus += run.fused;
  }
  dur.sort((a, b) => a - b);
  console.log(st.padEnd(7), `win ${(wins / N * 100).toFixed(0)}%`, `rounds ${(far.reduce((a, b) => a + b) / N).toFixed(1)}`, `fights/run ${(fights / N).toFixed(1)}`, `fusions ${(fus / N).toFixed(1)}`, `battle s ${[0.1, 0.5, 0.9].map(q => dur[Math.floor(dur.length * q)].toFixed(0)).join('/')}`, 'died at ' + far.reduce((a, f) => { a[f]++; return a; }, Array(10).fill(0)).join(','));
}
