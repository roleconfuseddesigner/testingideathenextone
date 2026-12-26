// SPLICE: fuse any two creatures. One body survives, plus one ability from each parent. Both parents are gone.
(function () {
  const ROUNDS = 9, BENCH = 5, AK = Object.keys(LAB.AB);
  const BODY = {
    brick:   { bn: 'Brick',   shape: 'block', ear: 'horn',  hp: 225, atk: 8,   rate: 0.75, spd: 1.35, r: 0.38, taunt: true, trait: '🧱 Huge and slow.' },
    dart:    { bn: 'Dart',    shape: 'tri',   ear: 'bun',   hp: 86,  atk: 5.2, rate: 2.5, spd: 2.4, r: 0.3, trait: '💨 Tiny. Hits very fast.' },
    lobber:  { bn: 'Lobber',  shape: 'gem',   ear: 'ant',   hp: 80,  atk: 25,  rate: 0.45, range: 3, spd: 1.4, r: 0.32, trait: '🏹 Heavy shots from far away.' },
    slugger: { bn: 'Slugger', shape: 'ball',  ear: 'round', hp: 135, atk: 25,  rate: 0.55, spd: 1.7, r: 0.37, trait: '👊 Slow, massive punches.' },
    twin:    { bn: 'Twin',    shape: 'pill',  ear: 'cat',   hp: 86,  atk: 7,   rate: 1, range: 2.3, multi: 2, spd: 1.6, r: 0.32, trait: '✌️ Shoots two at once.' },
    floof:   { bn: 'Floof',   shape: 'cloud', ear: 'bun',   hp: 112, atk: 10,  rate: 1.15, dodge: 0.3, spd: 1.8, r: 0.35, trait: '🍃 Dodges one hit in three.' },
    whirl:   { bn: 'Whirl',   shape: 'star',  ear: null,    hp: 118, atk: 7,   rate: 1.15, multi: 3, range: 0.55, spd: 1.7, r: 0.34, trait: '🌀 Hits three at once.' },
    gob:     { bn: 'Gob',     shape: 'drop',  ear: 'fin',   hp: 158, atk: 11,  rate: 1, spd: 1.6, r: 0.36, trait: '⚖️ Tough and steady.' }
  };
  const COL = { poison: '#a06cd5', chain: '#f0c93a', frost: '#7cc4ee', thorns: '#6fae4a', boom: '#f07f3c', leap: '#e8a13d', leech: '#e0608a', mend: '#8fd6a0', frenzy: '#e2513f', rally: '#45b5a4', ward: '#93a3b5', rebirth: '#f6d9a0', crush: '#b98254', reap: '#7d6f8f', brood: '#d9d2c0' };
  const blend = (a, b) => '#' + [1, 3, 5].map(i => Math.round((parseInt(a.slice(i, i + 2), 16) + parseInt(b.slice(i, i + 2), 16)) / 2).toString(16).padStart(2, '0')).join('');
  const POW = [0.62, 0.95, 1.38, 1.9, 2.5, 3.25, 4.05, 4.8, 4.7], COUNT = [3, 3, 4, 4, 4, 5, 5, 5, 4], CAP = 5;
  const PERKS = [
    { id: 'mut', em: '🧬', name: 'Unstable lab', line: 'Mutations happen twice as often.', f: r => { r.mut *= 2; } },
    { id: 'body', em: '🧤', name: 'Steady hands', line: 'You choose which body survives.', once: 1, f: r => { r.choose = true; } },
    { id: 'vig', em: '💪', name: 'Hybrid vigour', line: 'New fusions are 15% stronger.', f: r => { r.vig *= 1.15; } },
    { id: 'hp', em: '🥛', name: 'Growth serum', line: 'Everyone +18% health.', f: r => { r.hpM *= 1.18; } },
    { id: 'atk', em: '🧪', name: 'Rage serum', line: 'Everyone +18% attack.', f: r => { r.atkM *= 1.18; } },
    { id: 'heart', em: '❤️', name: 'Patch up', line: 'Get a heart back.', ok: r => r.hearts < 3, f: r => { r.hearts++; } }
  ];
  const L = {
    ROUNDS, BODY, CAP,
    build(body, abs, g, col, ear) {
      const b = BODY[body], stars = Math.max(0, Math.round(Math.log(g) / Math.log(1.58)));
      const name = abs.length > 1 ? `${LAB.AB[abs[0]].adj} ${LAB.AB[abs[1]].noun}` : `${LAB.AB[abs[0]].adj} ${b.bn}`;
      return LAB.make(b, { name, kind: name, abs, body, g, hpM: g, atkM: g, stars, col: col || COL[abs[0]], ear: ear === undefined ? b.ear : ear, r: Math.min(0.56, b.r * (1 + 0.11 * stars)) });
    },
    basic(rng, g = 1) { return L.build(LAB.pick(rng, Object.keys(BODY)), [LAB.pick(rng, AK)], g); },
    create(seed) {
      const rng = LAB.rng(seed), run = { rng, round: 0, hearts: 3, fails: 0, board: new Map(), bench: Array(BENCH).fill(null), mut: 0.14, choose: false, vig: 1, hpM: 1, atkM: 1, fused: 0, got: [], best: null };
      const ab = LAB.shuffle(rng, AK), bs = LAB.shuffle(rng, Object.keys(BODY).filter(b => b !== 'brick')), team = [L.build('brick', [ab[0]], 1), L.build(bs[0], [ab[1]], 1), L.build(bs[1], [ab[2]], 1), L.build(bs[2], [ab[3]], 1)];
      for (const m of LAB.formation(rng, team)) run.board.set(m.i, m.c); L.newFoes(run); return run;
    },
    newFoes(run) {
      const r = run.rng, p = POW[run.round], cs = [];
      for (let i = 0; i < COUNT[run.round]; i++) { const ab = LAB.shuffle(r, AK), two = r() < (run.round - 1) * 0.16; cs.push(L.build(i ? LAB.pick(r, Object.keys(BODY)) : LAB.pick(r, ['brick', 'gob', 'slugger', 'whirl']), ab.slice(0, two ? 2 : 1), p * (two ? 0.86 : 1), two ? blend(COL[ab[0]], COL[ab[1]]) : null)); }
      if (run.round === ROUNDS - 1) { cs[0] = L.build('gob', LAB.shuffle(r, ['crush', 'poison', 'frost', 'leech', 'chain', 'frenzy']).slice(0, 3), 1, '#5d4a6e', 'horn'); Object.assign(cs[0], { name: 'The Mistake', boss: true, r: 0.6, hpM: 24, atkM: 5.4, stars: 0 }); }
      for (const c of cs) { c.hpM *= 1.1; c.atkM *= 0.88; } run.foes = LAB.formation(r, cs, true);
    },
    all: run => [...run.board.values(), ...run.bench.filter(Boolean)],
    // Power adds up, minus a little: two equals make a child 1.6 times as strong.
    power: (run, a, b) => Math.pow(Math.pow(a.g, 1.47) + Math.pow(b.g, 1.47), 1 / 1.47) * run.vig,
    child(run, a, b, body, x, y, extra) { const abs = [...new Set([x, y, extra].filter(Boolean))], other = body === a.body ? b : a; return L.build(body, abs, L.power(run, a, b), blend(a.col, b.col), other.ear); },
    outcomes(run, a, b, body) { const o = [], seen = new Set(); for (const bd of body ? [body] : [...new Set([a.body, b.body])]) for (const x of a.abs) for (const y of b.abs) { const k = bd + [x, y].sort(); if (!seen.has(k)) { seen.add(k); o.push(L.child(run, a, b, bd, x, y)); } } return o; },
    fuse(run, a, b, body) {
      const r = run.rng, x = LAB.pick(r, a.abs), y = LAB.pick(r, b.abs), bd = body || LAB.pick(r, [a.body, b.body]), mutate = x === y || r() < run.mut;   // two of the same always mutate
      const c = L.child(run, a, b, bd, x, y, mutate ? LAB.pick(r, AK.filter(k => k !== x && k !== y)) : null); c.mutant = mutate; run.fused++; if (!run.best || c.g > run.best.g) run.best = c; return c;
    },
    add(run, c) { if (run.board.size < CAP) { const order = (c.range > 1 ? [2, 1, 0] : [0, 1, 2]).flatMap(r => [2, 1, 3, 0, 4].map(k => r * 5 + k)); run.board.set(order.find(k => !run.board.has(k)), c); return true; } const s = run.bench.indexOf(null); if (s < 0) return false; run.bench[s] = c; return true; },
    remove(run, c) { for (const [i, x] of run.board) if (x === c) run.board.delete(i); const s = run.bench.indexOf(c); if (s >= 0) run.bench[s] = null; },
    draft: run => [0, 1, 2].map(() => L.basic(run.rng, 1 + run.round * 0.1)),
    stray: run => L.basic(run.rng, 1 + run.round * 0.1),
    mine: run => [...run.board].map(([i, c]) => { c.tmp = { hp: run.hpM, atk: run.atkM }; return { c, i }; }),
    perks: run => LAB.shuffle(run.rng, PERKS.filter(p => !(p.once && run.got.includes(p.id)) && (!p.ok || p.ok(run)))).slice(0, 3),
    lose(run) { run.hearts--; run.fails++; for (const f of run.foes) { f.c.hpM *= 0.88; f.c.atkM *= 0.92; } },
    win(run) { run.round++; run.fails = 0; if (run.round < ROUNDS) L.newFoes(run); }
  };

  LAB.games.push({
    id: 'splice', name: 'Splice', pitch: 'Keep two good ones, or gamble on one great one?', colour: '#2b7f8c', logic: L, face: L.build('whirl', ['boom'], 1, '#f07f3c'),
    theme: { page: '#123840', a: '#2f7c86', foe: '#7a4a5c', cell: 'rgba(255,255,255,.12)', bench: 'rgba(255,255,255,.1)', acc: '#ffb347' },
    hints: [['🧬', 'Drag one creature onto another to fuse.'], ['🎲', 'One body survives, with an ability from each.'], ['⭐', 'Fusions are stronger, but you have fewer.']],
    async run(ui) {
      const S = ui.stage, run = L.create(LAB.seed()); let quick, busy = false;
      S.setup({ benchN: BENCH, benchRows: 1, theme: this.theme });
      const views = () => [...run.foes.map(f => ({ c: f.c, zone: 'foe', slot: f.i })), ...[...run.board].map(([i, c]) => ({ c, zone: 'mine', slot: i })), ...run.bench.map((c, i) => c && ({ c, zone: 'bench', slot: i })).filter(Boolean)];
      const refresh = () => {
        S.sync(views()); ui.hud({ n: run.round, of: ROUNDS, boss: [8], hearts: run.hearts, extra: `👥${run.board.size}/${CAP}` });
        clearTimeout(quick); quick = setTimeout(() => { if (S.b || LAB.cur?.id !== 'splice') return; if (run.round === 0 && !run.fused && !run.fails) return ui.info(ui.hintRow()); const o = LAB.odds(L.mine(run), run.foes, {}, 14); ui.info(ui.meter('Win', o.win) + `<div>🧬 ${run.fused} fused<br>${run.best ? '⭐'.repeat(Math.min(5, run.best.stars)) : ''}</div>`); }, 40);
      };
      const where = c => { for (const [i, x] of run.board) if (x === c) return { zone: 'mine', slot: i }; const s = run.bench.indexOf(c); return s >= 0 ? { zone: 'bench', slot: s } : null; };
      const put = (w, c) => { if (w.zone === 'mine') c ? run.board.set(w.slot, c) : run.board.delete(w.slot); else run.bench[w.slot] = c || null; };
      const fuse = async (a, b, body) => {
        busy = true; S.locked = true; ui.goState('Fusing…', false); const wa = where(a), wb = where(b), p = S.slotPos(wb.zone, wb.slot), pool = L.outcomes(run, a, b, body), c = L.fuse(run, a, b, body);
        put(wa, null); put(wb, null); await new Promise(r => S.merge([a.uid, b.uid], p, r)); put(wb, c); S.sync(views().map(v => (v.c === c ? { ...v, from: p } : v)));
        // The reel: flick through what it could have been, slowing down, then land.
        const v = S.v.get(c.uid); for (let i = 0, d = 45; i < 9; i++, d *= 1.2) { const s = pool[i % pool.length]; v.c = Object.assign({}, s, { uid: c.uid, stars: 0 }); v.s = 1.15; v.sx = 1.15; v.sy = 0.9; LAB.sfx('tap'); S.burst(p.x, p.y, s.col, 3, 140, 4); await ui.sleep(d); }
        v.c = c; S.pop(c.uid, 1); S.ringFx(p.x, p.y, '#fff', S.cell * 1.6, 0.4, 12); S.burst(p.x, p.y, c.col, 30, 300, 8); S.bump(c.mutant ? 13 : 8); LAB.sfx('win');
        if (c.mutant) { S.rain('🧬', p.x, p.y, 10); S.say(p.x, p.y - S.cell * 1.15, 'MUTATION!', '#b8ff6a', 30, 1.5); }
        S.say(p.x, p.y - S.cell * 0.75, c.name, '#ffe28a', 24, 1.5); ui.toast(`${c.trait} ${c.abs.map(k => LAB.AB[k].em).join(' ')}`, 2200); await ui.sleep(500); busy = false; S.locked = false; refresh(); ui.goState(run.fails ? 'Try again' : 'Fight');
      };
      const ask = async (a, b) => {
        const pool = LAB.shuffle(Math.random, L.outcomes(run, a, b)).slice(0, 4), more = L.outcomes(run, a, b).length;
        const r = await new Promise(res => {
          const s = document.getElementById('sheet'); s.className = 'soft'; s.innerHTML = ''; s.hidden = false; s.onclick = e => { if (e.target === s) { ui.close(); res('no'); } };
          const d = document.createElement('div'); d.className = 'card'; d.style.cssText = 'display:block;text-align:center'; d.innerHTML = `<b>${more > pool.length ? `${more} possible children` : pool.length > 1 ? 'Could be either' : 'It will be'}</b>`; const w = document.createElement('div'); w.style.cssText = 'display:flex;justify-content:center;gap:10px;margin:6px 0'; pool.forEach(c => w.append(ui.pic(Object.assign({}, c, { stars: 0 }), 70))); d.append(w); d.insertAdjacentHTML('beforeend', `<span>About ${Math.round(L.power(run, a, b) / Math.max(a.g, b.g) * 100 - 100)}% stronger than ${a.g > b.g ? a.name : b.name}. ${a.abs.some(x => b.abs.includes(x)) ? 'Shared ability: likely 🧬.' : ''}</span>`); s.append(d);
          const bs = document.createElement('div'); bs.className = 'btns'; const add = (t, k, q) => { const x = document.createElement('button'); x.className = 'btn' + (q ? ' q' : ''); x.textContent = t; x.onclick = () => { ui.close(); res(k); }; bs.append(x); };
          if (run.choose && a.body !== b.body) { add(`Fuse as ${BODY[a.body].bn}`, a.body); add(`Fuse as ${BODY[b.body].bn}`, b.body); } else add('Fuse!', 'fuse'); add('Swap', 'swap', 1); s.append(bs);
        });
        if (S.b || busy) return; if (r === 'no') return; if (r === 'swap') { const wa = where(a), wb = where(b); put(wa, b); put(wb, a); refresh(); return; } fuse(a, b, r === 'fuse' ? null : r);
      };
      S.onTap = (h, v) => { if (v && !busy) ui.peek(v.c); };
      S.canDrag = v => v.zone !== 'foe' && !busy; const drag0 = S.canDrag; S.canDrop = (v, h) => h.zone === 'mine' || h.zone === 'bench';
      S.onDrop = (v, h) => {
        if (busy || (v.zone === h.zone && v.slot === h.slot)) return; const o = h.zone === 'mine' ? run.board.get(h.slot) : run.bench[h.slot]; if (o) return ask(v.c, o);
        if (h.zone === 'mine' && v.zone === 'bench' && run.board.size >= CAP) { ui.toast(`Only ${CAP} can fight. Fuse some!`); return; } if (h.zone === 'bench' && v.zone === 'mine' && run.board.size <= 1) { ui.toast('Someone has to fight.'); return; }
        put(where(v.c), null); put(h, v.c); LAB.sfx('tap'); refresh(); S.pop(v.c.uid, 0.35);
      };
      const join = async (c, how) => { if (!L.add(run, c)) { ui.toast('No room. Fuse to make space!', 2200); return; } S.sync(views().filter(v => v.zone !== 'foe' || !S.hideFoes)); const p = S.pos(c.uid); S.pop(c.uid, 0.8); S.ringFx(p.x, p.y, '#fff', S.cell, 0.35, 6); S.say(p.x, p.y - S.cell * 0.6, how, '#ffe28a', 18, 1); LAB.sfx('coin'); await ui.sleep(260); };
      for (;;) {
        S.canDrag = drag0; refresh(); await ui.go(run.fails ? 'Try again' : 'Fight'); clearTimeout(quick); const n = run.board.size;
        const b = await ui.fight(L.mine(run), run.foes, { seed: LAB.seed() });
        if (!b.win) {
          L.lose(run); ui.hud({ hearts: run.hearts }); const why = !run.fused && run.round > 1 ? 'You never fused. Small creatures can’t win here.' : n <= 2 && b.foeLeft() > 0.3 ? `Too few. ${n === 1 ? 'One great creature' : 'Two creatures'} can’t hold off ${run.foes.length}.` : b.why();
          if (run.hearts <= 0) { await ui.sleep(300); return { won: false, far: run.round, of: ROUNDS, unit: 'Won', reason: why }; }
          await ui.banner('Lost', why, 1900, '#ff9b9b'); ui.endFight(); refresh(); await ui.sleep(200); await join(L.stray(run), 'A stray joins'); continue;
        }
        await ui.banner('Won!', null, 650); ui.endFight(); L.win(run); ui.hud({ n: run.round, of: ROUNDS, boss: [8] });
        if (run.round >= ROUNDS) return { won: true, far: ROUNDS, of: ROUNDS, reason: `${run.fused} fusions. Star: ${run.best ? run.best.name : 'nobody'}.` };
        S.sync(views());
        if (run.round % 3 === 0) { const ps = L.perks(run), i = await ui.cards({ title: 'Pick one', cards: ps }); ps[i].f(run); run.got.push(ps[i].id); }
        const d = L.draft(run), i = await ui.cards({ title: 'Pick a creature', sub: 'A stray joins too', cards: d.map(c => ({ c, name: c.name, line: `${c.trait}<br>${LAB.AB[c.abs[0]].em} ${LAB.AB[c.abs[0]].line}` })) }); await join(d[i], 'Joined'); await join(L.stray(run), 'Stray');
      }
    }
  });
})();
