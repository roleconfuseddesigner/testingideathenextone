// Plays Wild Bench many times with different styles, to check that both halves of the decision matter.
const L0 = require('./load')('games/wild.js'), L = L0.games[0].logic, N = +process.argv[2] || 60;
const layouts = (run, r, n) => { // try a handful of formations, as a person fiddling for 15 seconds would
  const all = L.all(run).sort((a, b) => b.lv - a.lv || b.hp * b.atk - a.hp * a.atk), cap = L.cap(run), out = [];
  for (let k = 0; k < n; k++) { const f = L0.formation(r, all.slice(0, cap)); if (k % 2) { const used = new Set(f.map(m => m.i)); for (const m of f) if (r() < 0.4) { const i = Math.floor(r() * 15); if (!used.has(i)) { used.delete(m.i); used.add(i); m.i = i; } } } out.push(f); } return out; };
const apply = (run, f) => { const all = L.all(run); run.board = new Map(f.map(m => [m.i, m.c])); run.bench = Array(6).fill(null); all.filter(c => !f.some(m => m.c === c)).slice(0, 6).forEach((c, i) => { run.bench[i] = c; }); };
const styles = {
  careless: { tries: 1, mark: 'none' }, safe: { tries: 8, mark: 'none' }, greedy: { tries: 5, mark: 'always' }, smart: { tries: 8, mark: 'smart' }
};
for (const [name, st] of Object.entries(styles)) {
  if (process.argv[3] && process.argv[3] !== name) continue;
  const far = [], dur = []; let wins = 0, catches = 0, evo = 0, ev1 = 0, fights = 0;
  for (let s = 0; s < N; s++) {
    const run = L.create(s * 991 + 7), r = L0.rng(s + 5); let t = 0;
    while (run.hearts > 0 && run.round < L.ROUNDS) {
      const cand = [null]; if (st.mark !== 'none') { const own = {}; L.all(run).forEach(c => { own[c.kind + c.lv] = (own[c.kind + c.lv] || 0) + 1; }); cand.length = 0; const fs = run.foes.filter(f => !f.c.boss).map(f => f.c).sort((a, b) => (own[b.kind + b.lv] || 0) + b.lv * 0.6 - (own[a.kind + a.lv] || 0) - a.lv * 0.6); if (fs[0]) cand.push(fs[0]); if (st.mark === 'smart') cand.push(fs[1] || null, null); if (!cand.length) cand.push(null); }
      let best = null;
      for (const c of cand) { L.mark(run, c); for (const f of layouts(run, r, st.tries)) { apply(run, f); const nets = c ? [[2.5, 4.1], [1 + r() * 3, 3.75 + r()], [1 + r() * 3, 3.75 + r() * 1.5]] : [[2.5, 4.15]]; for (const [x, y] of nets) { run.net = { x, y }; const o = L0.odds(L.mine(run), run.foes, L.opts(run), 6); const v = st.mark === 'always' ? o.win * 0.5 + o.win * o.grab : o.win + (c ? o.win * o.grab * 0.35 : 0); if (!best || v > best.v) best = { v, c, f, x, y }; } } }
      L.mark(run, best.c); apply(run, best.f); run.net = { x: best.x, y: best.y };
      const b = new L0.Battle(L.mine(run), run.foes, { ...L.opts(run), seed: s * 31 + fights, quiet: true }).run(); fights++; dur.push(b.t); t += b.t;
      if (!b.win) { L.lose(run); L.mark(run, null); continue; }
      const got = b.caught.slice(); L.mark(run, null); L.recruit(run, got); for (let tr; (tr = L.findTrio(run));) { L.evolve(run, tr); if (run.round < 2) ev1++; } L.win(run);
      if (run.round % 3 === 0 && run.round < L.ROUNDS) { const p = L.perks(run)[0]; p.f(run); run.got.push(p.id); }
    }
    if (run.hearts > 0) wins++; far.push(run.round); catches += run.catches; evo += run.evolves;
  }
  dur.sort((a, b) => a - b);
  console.log(name.padEnd(9), `win ${(wins / N * 100).toFixed(0)}%`, `rounds ${(far.reduce((a, b) => a + b) / N).toFixed(1)}`, `fights/run ${(fights / N).toFixed(1)}`, `catches ${(catches / N).toFixed(1)}`, `evolves ${(evo / N).toFixed(1)} (early ${(ev1 / N).toFixed(1)})`, `battle s ${dur[Math.floor(dur.length * 0.1)].toFixed(0)}/${dur[dur.length >> 1].toFixed(0)}/${dur[Math.floor(dur.length * 0.9)].toFixed(0)}`, 'died at ' + far.reduce((a, f) => { a[f]++; return a; }, Array(11).fill(0)).join(','));
}
