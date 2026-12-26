// LONG ROUTE: a team of four crosses a branching map. Damage lasts between fights, so the path matters as much as the team.
(function () {
  const B = LAB.BEASTS, ROWS = 9, TEAM = 4;
  const HAB = {
    wood:  { em: '🌲', name: 'Thicket',  line: 'Shooters lose half their range.', field: { range: 0.55 }, kin: ['bramblo', 'pounceling', 'nibblin'], a: '#4f8a4c', foe: '#3f7145' },
    fire:  { em: '🌋', name: 'Embers',   line: 'Heat burns everyone.', field: { burn: 0.022 }, kin: ['embit', 'boomble', 'gravlet'], a: '#a85a3c', foe: '#8a4236' },
    snow:  { em: '🏔️', name: 'Snowfield', line: 'Everyone attacks slower.', field: { rate: 0.72 }, kin: ['brrlin', 'tuftal', 'thudd'], a: '#6f9dbd', foe: '#5b84a6' },
    fen:   { em: '🍄', name: 'Fen',      line: 'Poison doubles. Healing halves.', field: { poison: 2, heal: 0.5 }, kin: ['gloop', 'nibblin', 'thudd'], a: '#76648f', foe: '#5f5078' },
    wind:  { em: '💨', name: 'Windy pass', line: 'Everyone is quicker.', field: { rate: 1.3, spd: 1.4 }, kin: ['zipkit', 'squawk', 'pounceling'], a: '#b39a5a', foe: '#968048' }
  };
  const HK = Object.keys(HAB), POW = [0.6, 0.82, 0.98, 1.14, 1.32, 1.5, 1.68, 1.86, 1.65], COUNT = [2, 3, 3, 4, 4, 4, 5, 5, 4], GROW = 1.1;
  const PERKS = [
    { id: 'aid', em: '🩹', name: 'First aid', line: 'Heal 15% more after every win.', f: r => { r.aid += 0.15; } },
    { id: 'boots', em: '🥾', name: 'Good boots', line: 'Habitat effects no longer hurt you.', once: 1, f: r => { r.boots = true; } },
    { id: 'home', em: '🏡', name: 'Homesick', line: 'Home bonus is twice as big.', once: 1, f: r => { r.home = 0.6; } },
    { id: 'hp', em: '🍲', name: 'Hot stew', line: 'Everyone +18% health.', f: r => { r.hpM *= 1.18; } },
    { id: 'atk', em: '🗡️', name: 'Whetstone', line: 'Everyone +18% attack.', f: r => { r.atkM *= 1.18; } },
    { id: 'heart', em: '❤️', name: 'Patch up', line: 'Get a heart back.', ok: r => r.hearts < 3, f: r => { r.hearts++; } }
  ];
  const homes = k => HK.filter(h => HAB[h].kin.includes(k));
  const L = {
    HAB, ROWS, TEAM, homes,
    beast(k, g = 1, extra) { const c = LAB.make(B[k], { hpM: g, atkM: g }); if (extra) c.abs.push(extra); c.g = g; c.stars = 0; c.hpFrac = 1; c.homes = homes(k); return c; },
    create(seed) {
      const rng = LAB.rng(seed), run = { rng, row: 0, at: null, hearts: 3, fails: 0, team: new Map(), aid: 0.08, boots: false, home: 0.3, hpM: 1, atkM: 1, got: [], swaps: 0, fights: 0 };
      const t = [L.beast(LAB.pick(rng, ['bramblo', 'gravlet'])), L.beast(LAB.pick(rng, ['nibblin', 'brrlin', 'thudd'])), L.beast(LAB.pick(rng, ['zipkit', 'gloop']))];
      for (const m of LAB.formation(rng, t)) run.team.set(m.i, m.c); run.map = L.chart(run); return run;
    },
    chart(run) {
      const r = run.rng, rows = [];
      for (let y = 0; y < ROWS; y++) {
        const boss = y === ROWS - 1, cols = boss ? [1] : y % 2 ? LAB.shuffle(r, [0, 1, 2]).slice(0, y === 0 ? 2 : 3).sort() : LAB.shuffle(r, [[0, 1], [1, 2], [0, 2], [0, 1, 2]])[0], hs = LAB.shuffle(r, HK), hardAt = y >= 1 && !boss ? Math.floor(r() * cols.length) : -1;
        rows.push(cols.map((c, i) => L.node(run, y, c, boss ? 'boss' : i === hardAt ? 'hard' : 'fight', hs[i])));
      }
      // Two camps and two shrines sit on the way, never two on the same row.
      const spots = LAB.shuffle(r, [2, 3]).slice(0, 1).concat(LAB.shuffle(r, [5, 6]).slice(0, 1));
      for (const y of spots) { const n = LAB.pick(r, rows[y].filter(n => n.type === 'fight')); if (n) n.type = 'camp'; }
      for (const y of [1, 4, 7]) { const n = LAB.pick(r, rows[y].filter(n => n.type === 'fight')); if (n) n.type = 'shrine'; }
      for (let y = 0; y < ROWS - 1; y++) { for (const n of rows[y]) n.to = rows[y + 1].filter(m => y + 1 === ROWS - 1 || Math.abs(m.c - n.c) <= 1); for (const n of rows[y]) if (!n.to.length) n.to = [rows[y + 1].slice().sort((a, b) => Math.abs(a.c - n.c) - Math.abs(b.c - n.c))[0]]; for (const m of rows[y + 1]) if (!rows[y].some(n => n.to.includes(m))) rows[y].slice().sort((a, b) => Math.abs(a.c - m.c) - Math.abs(b.c - m.c))[0].to.push(m); }
      return rows;
    },
    node(run, y, c, type, hab) {
      const r = run.rng, H = HAB[hab], hard = type === 'hard', p = POW[y] * (hard ? 1.18 : 0.94), n = COUNT[y] + (hard ? 1 : 0), cs = [], kin = LAB.shuffle(r, H.kin);
      const native = kin[0], rare = hard || y >= 5 ? LAB.pick(r, Object.keys(LAB.AB).filter(k => !B[native].abs.includes(k))) : null;
      for (let i = 0; i < n; i++) cs.push(L.beast(i < 2 ? kin[i % 2] : r() < 0.5 ? LAB.pick(r, H.kin) : LAB.pick(r, Object.keys(B)), p, i === 0 && hard ? rare : null));
      if (type === 'boss') { cs[0] = LAB.make({ name: 'The Gatekeeper', col: '#d8d2c4', shape: 'block', ear: 'ant', hp: 1000, atk: 25, rate: 0.85, spd: 1.1, r: 0.6, boss: true, abs: ['ward', 'crush'] }, { hpM: 1.75, atkM: 1.3 }); cs[0].homes = []; }
      for (const x of cs) { x.hpM *= 1.15; x.atkM *= 0.86; }
      if (cs.every(x => x.range > 1)) cs[0].range = 0.35;
      return { y, c, type, hab, foes: LAB.formation(r, cs, true), native, rare, to: [] };
    },
    next: run => (run.at ? run.at.to : run.map[0]),
    field(run, n) { const f = Object.assign({ id: n.hab }, HAB[n.hab].field); if (run.boots) { if (f.burn) f.burn = 0; if (f.range) f.range = 1; if (f.rate < 1) f.rate = 1; if (f.heal) f.heal = 1; } return f; },
    tune(run, n, list) { for (const { c } of list) { const h = c.homes.includes(n.hab) ? 1 + run.home : 1; c.home = h > 1 ? n.hab : null; c.tmp = { hp: run.hpM * h, atk: run.atkM * h }; } for (const f of n.foes) f.c.home = f.c.homes.includes(n.hab) ? n.hab : null; return list; },
    mine: (run, n) => L.tune(run, n, [...run.team].map(([i, c]) => ({ c, i }))),
    avg(run) { const t = [...run.team.values()]; return t.reduce((a, c) => a + c.hpFrac, 0) / t.length; },
    healAll(run, k) { for (const c of run.team.values()) c.hpFrac = Math.min(1, c.hpFrac + k); },
    // After a win everyone grows, and keeps the damage they took.
    won(run, b) { run.fails = 0; run.fights++; for (const u of b.u) if (!u.team && !u.mini) { const c = u.c; c.hpFrac = Math.min(1, (u.dead ? 0.2 : u.hp / u.max) + run.aid); c.hpM *= GROW; c.atkM *= GROW; c.g *= GROW; c.stars = Math.min(5, Math.floor(++c.wins / 2) || 0); } },
    lost(run, n) { run.hearts--; run.fails++; for (const f of n.foes) { f.c.hpM *= 0.86; f.c.atkM *= 0.92; } for (const c of run.team.values()) c.hpFrac = Math.max(c.hpFrac, 0.8); },
    recruit(run, n) { const c = L.beast(n.native, Math.pow(GROW, n.y + 1) * (n.type === 'hard' ? 1.12 : 1), n.rare); c.wins = 0; return c; },
    twin: (run, k) => [...run.team.values()].find(c => c.kind === k),
    bond(run, c, n) { c.hpM *= 1.3; c.atkM *= 1.3; c.g *= 1.3; c.hpFrac = 1; c.stars = Math.min(5, c.stars + 1); if (n.rare && !c.abs.includes(n.rare) && c.abs.length < 3) c.abs.push(n.rare); },
    join(run, c, out) { if (out) { const i = [...run.team].find(([, x]) => x === out)[0]; run.team.delete(i); run.swaps++; } const o = (c.range > 1 ? [12, 11, 13, 7, 6, 8] : [2, 1, 3, 7, 6, 8]).find(i => !run.team.has(i)); run.team.set(o, c); },
    perks: run => LAB.shuffle(run.rng, PERKS.filter(p => !(p.once && run.got.includes(p.id)) && (!p.ok || p.ok(run)))).slice(0, 3)
  };
  const make0 = L.beast; L.beast = (...a) => { const c = make0(...a); c.wins = 0; return c; };

  LAB.games.push({
    id: 'route', name: 'Long Route', pitch: 'Take the safe path, or the one you need?', colour: '#4e6fa8', logic: L, face: B.zipkit,
    theme: { page: '#26324a', acc: '#ffd23f' },
    hints: [['🗺️', 'Pick a path. ☠️ = harder, better recruits.'], ['❤️‍🩹', 'Wounds last. Camp ⛺ or rest to heal.'], ['4️⃣', 'Only four can travel. Choose who goes.']],
    async run(ui) {
      const S = ui.stage, run = L.create(LAB.seed()), root = document.documentElement.style; let quick, node = null;
      const themed = n => ({ a: HAB[n.hab].a, foe: HAB[n.hab].foe, cell: 'rgba(255,255,255,.14)', bench: '#0000' });
      S.setup({ benchN: 0, theme: themed(run.map[0][0]) });
      const homeTop = c => (node && c.homes.includes(node.hab) ? '🏡' : null);
      const views = foes => [...(foes && node ? node.foes.map(f => ({ c: f.c, zone: 'foe', slot: f.i, top: homeTop(f.c) })) : []), ...[...run.team].map(([i, c]) => ({ c, zone: 'mine', slot: i, top: homeTop(c) }))];
      const hud = () => ui.hud({ n: run.row, of: ROWS, boss: [8], hearts: run.hearts, extra: `👥${run.team.size}/${TEAM}` });
      const refresh = () => {
        S.sync(views(true)); hud(); clearTimeout(quick);
        quick = setTimeout(() => { if (S.b || LAB.cur?.id !== 'route' || !node) return; const o = LAB.odds(L.mine(run, node), node.foes, { field: L.field(run, node) }, 14); ui.info(ui.meter('Win', o.win) + `<div>${HAB[node.hab].em} ${HAB[node.hab].line}</div>`); }, 40);
      };
      S.onTap = (h, v) => { if (v) ui.peek(v.c, { note: node && v.c.homes.includes(node.hab) ? `🏡 At home here: +${Math.round((v.zone === 'mine' ? run.home : 0) * 100) || ''}${v.zone === 'mine' ? '%' : 'immune to the habitat'}` : `Home: ${v.c.homes.map(h => HAB[h].em).join(' ') || 'nowhere'}` }); };
      S.canDrag = v => v.zone === 'mine'; const drag0 = S.canDrag; S.canDrop = (v, h) => h.zone === 'mine';
      S.onDrop = (v, h) => { const o = run.team.get(h.slot); run.team.delete(v.slot); run.team.set(h.slot, v.c); if (o && o !== v.c) run.team.set(v.slot, o); LAB.sfx('tap'); refresh(); S.pop(v.uid, 0.35); };

      const teamStrip = () => { const w = document.createElement('div'); w.className = 'strip'; for (const c of run.team.values()) { const d = document.createElement('div'); d.append(ui.pic(c, 46)); d.insertAdjacentHTML('beforeend', `<s><i style="width:${c.hpFrac * 100}%;background:${c.hpFrac > 0.6 ? '#5be37d' : c.hpFrac > 0.3 ? '#ffb03a' : '#ff5b5b'}"></i></s>`); w.append(d); } return w; };
      // The map: your next few steps, with details of the one you tap.
      const choose = () => new Promise(res => {
        const s = document.getElementById('sheet'); s.className = 'map'; s.innerHTML = ''; s.onclick = null; s.hidden = false; const can = L.next(run); let sel = can[0];
        const y0 = run.at ? run.at.y : -1, H = LAB.clamp(s.clientHeight - (run.row ? 306 : 332), 176, 330), show = LAB.clamp(Math.floor(H / 62), 2, 4), rows = [1, 2, 3, 4].slice(0, show).map(k => y0 + k).filter(y => y < ROWS), step = H / show, px = c => 17 + c * 33, py = y => H - (y - y0 - 0.45) * step;
        const m = document.createElement('div'); m.className = 'chart'; m.style.height = H + 'px';
        const line = (x1, y1, x2, y2, on) => `<line x1="${x1}%" y1="${y1}" x2="${x2}%" y2="${y2}" stroke="${on ? '#ffd23f' : '#ffffff44'}" stroke-width="${on ? 5 : 3}" stroke-dasharray="${on ? '' : '3 8'}" stroke-linecap="round"/>`;
        const draw = () => {
          let l = ''; for (const n of can) l += line(run.at ? px(run.at.c) : 50, H, px(n.c), py(n.y), n === sel); for (const y of rows.slice(0, -1)) for (const n of run.map[y]) for (const t of n.to) l += line(px(n.c), py(n.y), px(t.c), py(t.y), false);
          m.innerHTML = `<svg width="100%" height="${H}">${l}</svg>`;
          for (const y of rows) for (const n of run.map[y]) { const b = document.createElement('button'); b.className = 'node' + (can.includes(n) ? ' can' : '') + (n === sel ? ' sel' : ''); b.style.cssText = `left:${px(n.c)}%;top:${py(n.y)}px;--h:${HAB[n.hab].a}`; b.innerHTML = `${n.type === 'camp' ? '⛺' : n.type === 'shrine' ? '🎁' : n.type === 'boss' ? '👑' : HAB[n.hab].em}${n.type === 'hard' ? '<sup>☠️</sup>' : ''}`; b.onclick = () => { sel = n; LAB.sfx('tap'); draw(); info(); }; m.append(b); }
        };
        const box = document.createElement('div'); box.className = 'card stop';
        const info = () => {
          box.innerHTML = ''; const n = sel, H1 = HAB[n.hab], t = document.createElement('div');
          if (n.type === 'camp') t.innerHTML = '<b>⛺ Camp</b><span>No fight. Everyone heals 60%.</span>';
          else if (n.type === 'shrine') t.innerHTML = '<b>🎁 Lost pack</b><span>No fight. Pick one of three upgrades.</span>';
          else {
            const o = LAB.odds(L.mine(run, n), n.foes, { field: L.field(run, n) }, 14), w = o.win >= 0.95 ? '🟢 Safe' : o.win >= 0.72 ? '🟢 Likely win' : o.win >= 0.4 ? '🟡 Coin flip' : o.win >= 0.12 ? '🟠 Risky' : '🔴 Deadly';
            t.innerHTML = `<b>${n.type === 'boss' ? '👑 The Gate' : `${H1.em} ${H1.name}`}${n.type === 'hard' ? ' ☠️' : ''}</b><span>${H1.line}</span><span><b style="display:inline;font-size:15px">${w}</b></span>`;
            const f = document.createElement('div'); f.className = 'foes'; n.foes.forEach(x => f.append(ui.pic(x.c, 40))); t.append(f);
            if (n.type !== 'boss') { const c = L.recruit(run, n), r = document.createElement('div'); r.className = 'rec'; r.append(ui.pic(c, 46)); r.insertAdjacentHTML('beforeend', `<span>${L.twin(run, c.kind) ? '⭐ Boosts your ' : 'Recruit '}<b style="display:inline;font-size:15px">${c.name}</b> ${c.abs.map(k => LAB.AB[k].em).join('')}</span>`); t.append(r); }
          }
          box.append(t); const g = document.createElement('button'); g.className = 'btn'; g.style.flex = 'none'; const ok = can.includes(n); g.textContent = ok ? 'Travel' : 'Not reachable yet'; g.disabled = !ok; if (!ok) g.className += ' q'; else g.onclick = () => { ui.close(); s.className = ''; LAB.sfx('tap'); res(n); }; go.replaceWith(g); go = g;
        };
        let go = document.createElement('button'); s.append(m, box, go); if (run.row) s.prepend(teamStrip()); else { const h = document.createElement('div'); h.className = 'maphint'; h.innerHTML = this.hints.map(([e, t]) => `<span>${e} ${t}</span>`).join(''); s.prepend(h); } draw(); info();
      });
      const guard = async p => { const t = ui.tok, v = await p; if (t !== ui.tok) return new Promise(() => {}); return v; };

      for (;;) {
        hud(); ui.goState('Map', false); ui.info(''); const n = await guard(choose()); node = n; S.theme = themed(n); root.setProperty('--bg', '#26324a');
        if (n.type === 'camp') { S.sync(views(false)); await ui.sleep(250); L.healAll(run, 0.6); for (const c of run.team.values()) { const p = S.pos(c.uid); S.pop(c.uid, 0.6); S.rain('💚', p.x, p.y, 4); } LAB.sfx('merge'); await ui.banner('⛺ Rested', 'Everyone heals 60%', 1000, '#b8f28a'); }
        else if (n.type === 'shrine') { S.sync(views(false)); const ps = L.perks(run), i = await ui.cards({ title: '🎁 Pick one', cards: ps }); ps[i].f(run); run.got.push(ps[i].id); }
        else {
          for (;;) {
            S.canDrag = drag0; refresh(); await ui.go(run.fails ? 'Try again' : 'Fight'); clearTimeout(quick); const start = L.avg(run);
            const b = await ui.fight(L.mine(run, n), n.foes, { field: L.field(run, n), seed: LAB.seed() });
            if (b.win) { L.won(run, b); await ui.banner(n.type === 'boss' ? 'Through!' : 'Won!', null, 650); ui.endFight(); break; }
            const why = start < 0.6 ? `You arrived hurt, at ${Math.round(start * 100)}% health. Rest or camp sooner.` : n.type === 'hard' && run.row > 0 && b.foeLeft() > 0.3 ? 'That ☠️ path was too strong for your team.' : b.why(); L.lost(run, n); ui.hud({ hearts: run.hearts });
            if (run.hearts <= 0) { await ui.sleep(300); return { won: false, far: run.row, of: ROWS, reason: why }; } await ui.banner('Lost', why, 1900, '#ff9b9b'); ui.endFight();
          }
          if (n.type === 'boss') return { won: true, far: ROWS, of: ROWS, reason: `${run.fights} fights, ${run.swaps} goodbyes. You made it.` };
          S.sync(views(false)); await ui.sleep(200); const c = L.recruit(run, n), tw = L.twin(run, c.kind);
          const cards = [{ c, name: tw ? `Bond with ${c.name}` : `Take ${c.name}`, line: tw ? 'Yours grows 30% and heals fully.' : c.abs.map(k => `${LAB.AB[k].em} ${LAB.AB[k].line}`).join('<br>'), tag: n.rare && !tw ? 'Rare: two abilities' : '' }, { em: '💤', name: 'Rest instead', line: `Everyone heals 35%. Team is at ${Math.round(L.avg(run) * 100)}%.` }];
          let pick = await ui.cards({ title: 'Recruit or rest?', cards });
          if (pick === 0 && tw) { L.bond(run, tw, n); S.sync(views(false)); const p = S.pos(tw.uid); S.ringFx(p.x, p.y, '#ffd23f', S.cell * 1.5, 0.5, 10); S.rain('⭐', p.x, p.y, 8); S.say(p.x, p.y - S.cell * 0.7, 'BONDED!', '#ffd23f', 28, 1.2); S.pop(tw.uid, 0.9); LAB.sfx('merge'); await ui.sleep(800); }
          else if (pick === 0) {
            let out = null; if (run.team.size >= TEAM) { const t = [...run.team.values()], i = await ui.cards({ title: 'Who goes home?', cards: t.map(x => ({ c: x, name: x.name + (x.stars ? ' ' + '★'.repeat(x.stars) : ''), line: `${x.abs.map(k => LAB.AB[k].em).join(' ')} ❤️ ${Math.round(x.hpFrac * 100)}%  💪 ${Math.round(x.g * 100)}` })), skip: 'Keep everyone' }); out = t[i] || 0; }
            if (out !== 0) { L.join(run, c, out); S.sync(views(false)); await ui.sleep(120); const p = S.pos(c.uid); S.say(p.x, p.y - S.cell * 0.7, 'JOINED!', '#ffe28a', 24, 1); S.pop(c.uid, 0.9); S.ringFx(p.x, p.y, '#fff', S.cell, 0.4, 7); LAB.sfx('merge'); await ui.sleep(650); } else pick = 1;
          }
          if (pick === 1) { L.healAll(run, 0.35); S.sync(views(false)); for (const x of run.team.values()) { const p = S.pos(x.uid); S.pop(x.uid, 0.5); S.rain('💚', p.x, p.y, 3); } LAB.sfx('coin'); await ui.sleep(600); }
        }
        run.at = n; run.row = n.y + 1; node = null;
      }
    }
  });
})();
