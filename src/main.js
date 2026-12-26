// The menu, and the loop that starts, ends and restarts runs.
(function () {
  const { ui, store } = LAB, $ = ui.$;
  const stats = id => store.get('st.' + id, { runs: 0, wins: 0, best: 0, again: 0 });
  LAB.showHub = function () {
    ui.tok++; ui.close(); ui.stage.on = false; ui.stage.reset(); $('game').hidden = true; $('hub').hidden = false; $('banner').hidden = $('toast').hidden = true;
    document.documentElement.style.setProperty('--bg', '#1d2a2a');
    const box = $('games'); box.innerHTML = '';
    for (const g of LAB.games) {
      const s = stats(g.id), b = document.createElement('button'); b.className = 'g'; b.id = 'play-' + g.id; b.style.setProperty('--c', g.colour); b.append(ui.pic(LAB.make(g.face), 64));
      b.insertAdjacentHTML('beforeend', `<div><b>${g.name}</b><span>${g.pitch}</span></div><em>${s.runs ? `${s.runs} run${s.runs > 1 ? 's' : ''}<br>${s.wins ? '🏆 ' + s.wins : `best ${s.best}`}` : 'New'}</em>`);
      b.onclick = () => LAB.start(g); box.append(b);
    }
  };
  LAB.start = async function (g) {
    LAB.cur = g; $('hub').hidden = true; $('game').hidden = false;
    document.documentElement.style.setProperty('--bg', g.theme.page); document.documentElement.style.setProperty('--acc', g.theme.acc || '#ffd23f');
    for (;;) {
      const tok = ++ui.tok; ui.close(); $('banner').hidden = $('toast').hidden = true; $('extra').textContent = ''; $('hearts').textContent = ''; ui.stage.reset(); ui.stage.on = true; ui.goState('…', false); ui.info('');
      const t0 = Date.now(), res = await g.run(ui); if (tok !== ui.tok) return;
      const s = stats(g.id), nb = res.far > s.best; s.runs++; if (res.won) s.wins++; s.best = Math.max(s.best, res.far); s.secs = (s.secs || 0) + (Date.now() - t0) / 1000; store.set('st.' + g.id, s);
      const next = await ui.end(Object.assign({ best: s.best, newBest: nb && s.runs > 1 }, res));
      if (next === 'menu') return LAB.showHub();
      s.again++; store.set('st.' + g.id, s);
    }
  };
  ui.init(); LAB.showHub();
  // Some hosts (such as a sandboxed frame) refuse this outright. The game plays on without it.
  try { if (location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (_) {}
})();
