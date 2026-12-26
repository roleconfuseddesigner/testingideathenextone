// Plays Night Harvest with different selling habits.
const Q = require('./load')('games/harvest.js'), L = Q.games[0].logic, N = +process.argv[2] || 100;
const styles = ['hoard', 'cash', 'smart', 'random'].filter(s => !process.argv[3] || s === process.argv[3]);
for (const st of styles) {
  let wins = 0; const far = [], dur = []; let rentFail = 0, sold = 0, crops = 0, days = 0;
  for (let s = 0; s < N; s++) {
    const run = L.create(s * 77 + 3), r = Q.rng(s + 9);
    const win = () => Q.odds(L.mine(run), run.pests, {}, 6).win;
    const buy = () => { for (;;) { const free = L.PLOTS.filter(i => !run.plots.has(i)), can = run.shop.filter(c => c && c.cost <= run.coins); if (!free.length || !can.length) return; const c = can.sort((a, b) => (st === 'random' ? r() - 0.5 : b.hp * b.atk * b.rate / b.cost - a.hp * a.atk * a.rate / a.cost))[0]; const rows = c.range > 1 ? [10, 5, 0] : [0, 5, 10]; const i = st === 'random' ? Q.pick(r, free) : rows.flatMap(b => [2, 1, 3].map(k => b + k)).find(i => free.includes(i)); L.plant(run, i, c); } };
    while (run.hearts > 0 && run.day < L.NIGHTS) {
      const nr = L.nextRent(run), due = L.rent(run), by = f => [...run.plots.keys()].sort(f), ripe = () => by((a, b) => L.price(run, b) - L.price(run, a)).filter(i => L.step(run.plots.get(i)) >= 2);
      if (st === 'cash') for (const i of ripe()) L.sell(run, i);
      if (st === 'random') for (const i of ripe()) if (r() < 0.4) L.sell(run, i);
      if (st === 'smart') for (const i of ripe()) { if (L.step(run.plots.get(i)) !== 2 || run.plots.size < 5 || (nr && run.coins > nr.n + 6) || (!nr && run.coins > 5)) continue; const c = run.plots.get(i), snap = new Map(run.plots), co = run.coins, so = run.sold; L.sell(run, i); if (win() < 0.8) { run.plots = snap; run.coins = co; run.sold = so; L.update(run); } }
      if (due && st !== 'random') for (const i of by((a, b) => L.price(run, b) - L.price(run, a))) if (run.coins < due && L.price(run, i) > 3) L.sell(run, i);
      const hold = due || (nr && nr.d === 1 && st === 'smart' ? Math.max(0, nr.n - ripe().length * 9 - 8) : 0); run.coins -= hold; if (run.coins > 0) buy(); run.coins += hold;
      if (!L.payRent(run)) rentFail++; if (run.hearts <= 0) break;
      crops += run.plots.size; days++;
      const b = new Q.Battle(L.mine(run), run.pests, { seed: s * 13 + run.day, quiet: true }).run(); dur.push(b.t); L.night(run, b);
      if (due) { const p = L.perks(run)[0]; p.f(run); run.got.push(p.id); }
    }
    if (run.hearts > 0) wins++; far.push(run.day); sold += run.sold;
  }
  dur.sort((a, b) => a - b);
  console.log(st.padEnd(7), `win ${(wins / N * 100).toFixed(0)}%`, `nights ${(far.reduce((a, b) => a + b) / N).toFixed(1)}`, `rent missed ${(rentFail / N).toFixed(2)}`, `sold ${(sold / N).toFixed(0)}`, `crops ${(crops / days).toFixed(1)}`, `battle s ${[0.1, 0.5, 0.9].map(q => dur[Math.floor(dur.length * q)].toFixed(0)).join('/')}`, 'died at ' + far.reduce((a, f) => { a[f]++; return a; }, Array(10).fill(0)).join(','));
}
