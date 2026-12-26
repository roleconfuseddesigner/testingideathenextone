// WILD BENCH: recruit only by catching. Mark one enemy, then make it fall inside your net.
(function () {
  const B = LAB.BEASTS, ROUNDS = 10;
  const CAP = [3, 4, 4, 5, 5, 5, 6, 6, 6, 7];
  const COUNT = [2, 3, 3, 4, 4, 5, 5, 5, 6, 5];
  const POW = [0.55, 0.62, 0.7, 0.76, 0.82, 0.88, 0.94, 1.02, 1.1, 1.18];
  const PERKS = [
    { id: 'net', em: '🥅', name: 'Wide net', line: 'Much bigger net.', f: r => { r.netR += 0.3; } },
    { id: 'sticky', em: '🍯', name: 'Sticky net', line: 'Your target gets stuck inside.', once: 1, f: r => { r.sticky = true; } },
    { id: 'calm', em: '🎵', name: 'Lullaby', line: 'Marked enemies stay calm.', once: 1, f: r => { r.calm = true; } },
    { id: 'hp', em: '🍖', name: 'Big dinner', line: 'Everyone +18% health.', f: r => { r.hpM *= 1.18; } },
    { id: 'atk', em: '🥊', name: 'Sharp claws', line: 'Everyone +18% attack.', f: r => { r.atkM *= 1.18; } },
    { id: 'cap', em: '🪑', name: 'Extra place', line: 'One more fighter on the board.', once: 1, f: r => { r.capX++; } },
    { id: 'heart', em: '❤️', name: 'Patch up', line: 'Get a heart back.', ok: r => r.hearts < 3, f: r => { r.hearts++; } }
  ];
  const L = {
    ROUNDS, PERKS,
    create(seed) {
      const rng = LAB.rng(seed), k = LAB.shuffle(rng, ['nibblin', 'brrlin', 'embit', 'thudd', 'boomble']), tank = LAB.pick(rng, ['bramblo', 'gravlet']);
      const run = { rng, round: 0, hearts: 3, fails: 0, board: new Map(), bench: Array(6).fill(null), netR: 1.12, sticky: false, calm: false, hpM: 1, atkM: 1, capX: 0, got: [], catches: 0, evolves: 0 };
      // Two of a kind to start, so the very first catch can already evolve.
      const team = [LAB.make(B[k[0]]), LAB.make(B[k[0]]), LAB.make(B[tank])];
      [6, 8, 7].forEach((i, n) => run.board.set(i, team[n]));   // middle row, so the first catch comes to you
      L.newFoes(run); return run;
    },
    cap: r => CAP[r.round] + r.capX,
    all: r => [...r.board.values(), ...r.bench.filter(Boolean)],
    newFoes(run) {
      const { rng, round } = run, n = COUNT[round], cs = [], mine = L.all(run), tally = {};
      for (const c of mine) if (c.lv < 3) tally[c.kind + c.lv] = { k: c.kind, lv: c.lv, n: (tally[c.kind + c.lv]?.n || 0) + 1 };
      const want = Object.values(tally).sort((a, b) => b.n - a.n), keys = Object.keys(B);
      if (want[0]) cs.push([want[0].k, round >= 4 && want[0].lv > 1 ? 2 : 1]);           // always something you need
      if (round > 0) cs.push([LAB.pick(rng, keys), round >= 6 ? 2 : 1]);
      while (cs.length < n) cs.push([rng() < 0.45 && want.length ? LAB.pick(rng, want).k : LAB.pick(rng, keys), round >= 5 && rng() < 0.16 * (round - 4) ? 2 : 1]);
      if (cs.every(c => B[c[0]].range > 1)) cs[cs.length - 1] = ['bramblo', 1];
      const mk = cs.slice(0, n).map(([k, lv]) => LAB.make(B[k], { lv, hpM: POW[round] * (lv > 1 ? 0.72 : 1), atkM: POW[round] * (lv > 1 ? 0.75 : 1) }));
      if (round === ROUNDS - 1) mk[0] = LAB.make({ name: 'Old Mossback', col: '#4f7a3a', shape: 'block', ear: 'horn', hp: 720, atk: 22, rate: 0.85, spd: 1.1, r: 0.6, boss: true, kind: 'boss', abs: ['crush', 'thorns'] }, { hpM: 1.5, atkM: 1.25 });
      run.foes = LAB.formation(rng, mk, true); run.target = null; run.net = { x: 2.5, y: 3.85 };
    },
    // Marking an enemy makes it angry: tougher and stronger.
    mark(run, c) { const old = run.target; if (old && !run.calm) { old.hpM /= 1.25; old.atkM /= 1.2; } run.target = c; if (c && !run.calm) { c.hpM *= 1.25; c.atkM *= 1.2; } },
    mine(run) { const o = []; for (const [i, c] of run.board) { c.tmp = { hp: run.hpM, atk: run.atkM }; o.push({ c, i }); } return o; },
    opts(run) { return run.target ? { net: { x: run.net.x, y: run.net.y, r: run.netR, kind: run.target.kind, uid: run.target.uid, sticky: run.sticky } } : {}; },
    // Adds caught creatures and returns the evolutions that follow.
    recruit(run, caught) {
      const joined = [];
      for (const f of caught) {
        const c = LAB.make(B[f.kind], { lv: f.lv }); let s = run.bench.indexOf(null);
        if (s < 0) { let w = 0; run.bench.forEach((b, i) => { if (b.lv * 1000 + b.hp < run.bench[w].lv * 1000 + run.bench[w].hp) w = i; }); if (run.bench[w].lv > c.lv) continue; s = w; }
        run.bench[s] = c; joined.push({ c, from: f }); run.catches++;
        }
      return joined;
    },
    findTrio(run) {
      const g = {};
      for (const [i, c] of run.board) (g[c.kind + c.lv] ||= []).push({ c, zone: 'mine', slot: i });
      run.bench.forEach((c, i) => c && (g[c.kind + c.lv] ||= []).push({ c, zone: 'bench', slot: i }));
      return Object.values(g).find(a => a.length >= 3 && a[0].c.lv < 4)?.slice(0, 3);
    },
    evolve(run, trio) {
      const at = trio[0], c = LAB.make(B[at.c.kind], { lv: at.c.lv + 1 });
      for (const t of trio) t.zone === 'mine' ? run.board.delete(t.slot) : (run.bench[t.slot] = null);
      at.zone === 'mine' ? run.board.set(at.slot, c) : (run.bench[at.slot] = c); run.evolves++; return { c, at };
    },
    perks(run) { return LAB.shuffle(run.rng, PERKS.filter(p => !(p.once && run.got.includes(p.id)) && (!p.ok || p.ok(run)))).slice(0, 3); },
    lose(run) { run.hearts--; run.fails++; for (const f of run.foes) { f.c.hpM *= 0.88; f.c.atkM *= 0.92; } },
    win(run) { run.round++; run.fails = 0; if (run.round < ROUNDS) L.newFoes(run); }
  };

  LAB.games.push({
    id: 'wild', name: 'Wild Bench', pitch: 'Win safely, or catch what you need?', colour: '#3f7d4e', logic: L,
    face: B.bramblo, theme: { page: '#1f3b2c', a: '#5c9c58', foe: '#4a7f52', cell: 'rgba(255,255,255,.14)', bench: 'rgba(255,255,255,.1)', acc: '#fff27a' },
    hints: [['🎯', 'Tap an enemy to mark it. It gets angry.'], ['🥅', 'Make it fall in your net to recruit it.'], ['⭐', 'Three of a kind evolve.']],
    async run(ui) {
      const S = ui.stage, run = L.create(LAB.seed()); let quick;
      S.setup({ benchN: 6, benchRows: 1, theme: this.theme });
      const views = () => [
        ...run.foes.map(f => ({ c: f.c, zone: 'foe', slot: f.i, ring: run.target === f.c ? '#fff27a' : null, top: run.target === f.c ? '🎯' : null, angry: run.target === f.c && !run.calm })),
        ...[...run.board].map(([i, c]) => ({ c, zone: 'mine', slot: i })), ...run.bench.map((c, i) => c && ({ c, zone: 'bench', slot: i })).filter(Boolean)
      ];
      const refresh = () => {
        S.sync(views()); S.net = run.target ? { x: run.net.x, y: run.net.y, r: run.netR } : null;
        ui.hud({ n: run.round, of: ROUNDS, boss: [9], hearts: run.hearts, extra: `👥${run.board.size}/${L.cap(run)}` });
        clearTimeout(quick); quick = setTimeout(() => {
          if (S.b || LAB.cur?.id !== 'wild') return;
          const o = LAB.odds(L.mine(run), run.foes, L.opts(run), 14);
          if (run.round === 0 && !run.target && !run.fails) ui.info(ui.hintRow());
          else ui.info(ui.meter('Win', o.win) + (run.target ? ui.meter('Catch', o.grab, true) : '<div>🎯 Tap an enemy to catch it</div>'));
        }, 40);
      };
      S.onTap = async (h, v) => {
        if (h.zone === 'foe' && v) {
          if (v.c.boss) { ui.peek(v.c, { note: 'Too big for the net.' }); return; }
          L.mark(run, run.target === v.c ? null : v.c); LAB.sfx('tap'); S.pop(v.uid);
          if (run.target) { const a = v.c.abs[0], own = L.all(run).filter(c => c.kind === v.c.kind && c.lv === v.c.lv).length; ui.toast(`${v.c.name} ${LAB.AB[a].em} ${LAB.AB[a].line}${own === 2 ? ' ⭐ Evolves!' : ''}`, 2200); }
          refresh();
        } else if (v) ui.peek(v.c);
        else if (h.zone === 'mine' && run.target) { S.onNet(h.x, h.y); }
      };
      S.onNet = (x, y, end) => { if (!end) { run.net.x = LAB.clamp(x, 0.6, 4.4); run.net.y = LAB.clamp(y, 3.75, 5.8); S.net.x = run.net.x; S.net.y = run.net.y; } if (end || !S.net) refresh(); else { clearTimeout(quick); quick = setTimeout(refresh, 120); } };
      S.canDrag = v => v.zone === 'mine' || v.zone === 'bench';
      S.canDrop = (v, h) => h.zone === 'mine' || h.zone === 'bench';
      S.onDrop = (v, h) => {
        const get = (z, i) => (z === 'mine' ? run.board.get(i) : run.bench[i]) || null, put = (z, i, c) => { if (z === 'mine') c ? run.board.set(i, c) : run.board.delete(i); else run.bench[i] = c; };
        const other = get(h.zone, h.slot); if (v.zone === h.zone && v.slot === h.slot) return;
        if (h.zone === 'mine' && v.zone === 'bench' && !other && run.board.size >= L.cap(run)) { ui.toast(`Only ${L.cap(run)} can fight. Swap one out.`); return; }
        if (h.zone === 'bench' && v.zone === 'mine' && !other && run.board.size <= 1) { ui.toast('Someone has to fight.'); return; }
        put(h.zone, h.slot, v.c); put(v.zone, v.slot, other); LAB.sfx('tap'); const id = v.uid; refresh(); S.pop(id, 0.35);
      };
      for (;;) {
        // New creatures step onto the board by themselves if there is room.
        for (let i = 0; i < 6 && run.board.size < L.cap(run); i++) if (run.bench[i]) { const c = run.bench[i], order = (c.range > 1 ? [2, 1, 0] : [0, 1, 2]).flatMap(r => [2, 1, 3, 0, 4].map(k => r * 5 + k)), at = order.find(k => !run.board.has(k)); run.bench[i] = null; run.board.set(at, c); }
        refresh(); await ui.go(run.fails ? 'Try again' : 'Fight');
        clearTimeout(quick);
        const b = await ui.fight(L.mine(run), run.foes, { ...L.opts(run), seed: LAB.seed() });
        if (!b.win) {
          L.lose(run); const why = run.target && b.foeLeft() < 0.5 && b.u.some(u => u.c === run.target && !u.dead) ? `The angry ${run.target.name} was too much. Mark a weaker one.` : b.why();
          ui.hud({ hearts: run.hearts });
          if (run.hearts <= 0) { await ui.sleep(300); ui.endFight(); return { won: false, far: run.round, of: ROUNDS, unit: 'Won', reason: why }; }
          await ui.banner('Lost', why, 1900, '#ff9b9b'); ui.endFight(); L.mark(run, null); continue;
        }
        const main = run.target, got = main && b.caught.some(c => c.uid === main.uid) ? b.caught : b.caught.filter(() => main);
        await ui.banner(got.length ? 'Caught!' : 'Won!', got.length ? null : main ? `${main.name} fell outside the net. Stand back to lure it in.` : null, got.length ? 650 : 900, got.length ? '#fff27a' : '#fff');
        const spots = new Map(got.map(c => [c, S.slotPos('foe', 7)])); for (const u of b.u) if (spots.has(u.c)) spots.set(u.c, { x: S.X(u.x), y: S.Y(u.y) });
        ui.endFight(); L.mark(run, null); const joined = L.recruit(run, got);
        S.sync(views().filter(v => v.zone !== 'foe').map(v => { const j = joined.find(j => j.c === v.c); return j ? { ...v, from: spots.get(j.from) } : v; }));
        if (joined.length) { await ui.sleep(450); joined.forEach(j => S.pop(j.c.uid, 0.6)); }
        for (let t; (t = L.findTrio(run));) {
          const p = S.slotPos(t[0].zone, t[0].slot), { c } = L.evolve(run, t);
          await new Promise(r => S.merge(t.map(x => x.c.uid), p, r)); S.sync(views().filter(v => v.zone !== 'foe').map(v => (v.c === c ? { ...v, from: p } : v))); S.pop(c.uid, 0.9); S.say(p.x, p.y - S.cell * 0.8, 'EVOLVED!', '#ffd23f', 30, 1.3); S.rain('⭐', p.x, p.y, 8); await ui.sleep(900);
        }
        L.win(run); ui.hud({ n: run.round, of: ROUNDS, boss: [9] });
        if (run.round >= ROUNDS) return { won: true, far: ROUNDS, of: ROUNDS, reason: `${run.catches} caught, ${run.evolves} evolved.` };
        if (run.round % 3 === 0) { const ps = L.perks(run), i = await ui.cards({ title: 'Pick one', cards: ps }); ps[i].f(run); run.got.push(ps[i].id); }
      }
    }
  });
})();
