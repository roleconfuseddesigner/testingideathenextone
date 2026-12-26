// Plays Long Route with different path choices.
const Q = require('./load')('games/route.js'), L = Q.games[0].logic, N = +process.argv[2] || 60;
for (const st of ['easy', 'hard', 'random', 'smart', 'loyal'].filter(s => !process.argv[3] || s === process.argv[3])) {
  let wins = 0, fights = 0, swaps = 0; const far = [], dur = [];
  for (let s = 0; s < N; s++) {
    const run = L.create(s * 37 + 11), r = Q.rng(s + 8);
    const place = n => { let best = null; for (let k = 0; k < (st === 'random' ? 1 : 4); k++) { const f = Q.formation(r, [...run.team.values()]); L.tune(run, n, f); const o = Q.odds(f, n.foes, { field: L.field(run, n) }, 5).win; if (!best || o > best.o) best = { o, f }; } return best; };
    while (run.hearts > 0 && run.row < L.ROWS) {
      const can = L.next(run), rank = { camp: 0, shrine: 1, fight: 2, hard: 3, boss: 4 }; let n;
      if (st === 'easy' || st === 'loyal') n = can.slice().sort((a, b) => rank[a.type] - rank[b.type])[0]; if (st === 'hard') n = can.slice().sort((a, b) => rank[b.type] - rank[a.type])[0]; if (st === 'random') n = Q.pick(r, can);
      if (st === 'smart') { const hurt = 1 - L.avg(run); n = can.map(n => ({ n, v: n.type === 'camp' ? hurt * 2 : n.type === 'shrine' ? 1.05 : place(n).o * (n.type === 'hard' ? 1.35 : 1) })).sort((a, b) => b.v - a.v)[0].n; }
      if (n.type === 'camp') L.healAll(run, 0.6); else if (n.type === 'shrine') { const p = L.perks(run)[0]; p.f(run); run.got.push(p.id); }
      else {
        let b; do { const p = place(n); run.team = new Map(p.f.map(m => [m.i, m.c])); b = new Q.Battle(L.mine(run, n), n.foes, { field: L.field(run, n), seed: s * 5 + fights, quiet: true }).run(); fights++; dur.push(b.t); if (!b.win) L.lost(run, n); } while (!b.win && run.hearts > 0);
        if (run.hearts <= 0) break; L.won(run, b);
        if (n.type !== 'boss') { const c = L.recruit(run, n), tw = L.twin(run, c.kind), t = [...run.team.values()], weak = t.sort((a, b) => a.g * a.abs.length * (0.5 + a.hpFrac / 2) - b.g * b.abs.length * (0.5 + b.hpFrac / 2))[0], full = t.length >= L.TEAM, val = c.g * c.abs.length > weak.g * weak.abs.length * (0.5 + weak.hpFrac / 2) * 1.05;
          if (st === 'random' ? r() < 0.5 : tw || !full || (st !== 'loyal' && val)) { if (tw) L.bond(run, tw, n); else L.join(run, c, full ? weak : null); } else L.healAll(run, 0.35); }
      }
      run.at = n; run.row = n.y + 1;
    }
    if (run.hearts > 0) wins++; far.push(run.row); swaps += run.swaps;
  }
  dur.sort((a, b) => a - b);
  console.log(st.padEnd(7), `win ${(wins / N * 100).toFixed(0)}%`, `steps ${(far.reduce((a, b) => a + b) / N).toFixed(1)}`, `fights/run ${(fights / N).toFixed(1)}`, `swaps ${(swaps / N).toFixed(1)}`, `battle s ${[0.1, 0.5, 0.9].map(q => dur[Math.floor(dur.length * q)].toFixed(0)).join('/')}`, 'died at ' + far.reduce((a, f) => { a[f]++; return a; }, Array(10).fill(0)).join(','));
}
