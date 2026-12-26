// NIGHT HARVEST: crops are fighters. They grow only if they survive the night, and sell best when ripe.
(function () {
  const NIGHTS = 9, RENT = { 2: 14, 5: 38, 7: 55 }, PLOTS = [1, 2, 3, 6, 7, 8, 11, 12, 13];
  // Growth steps: sprout, young, RIPE, wild, giant. Price peaks in the middle while strength keeps climbing.
  const POWER = [0.55, 0.95, 1.4, 1.9, 2.5], PRICE = [1, 4, 9, 6, 4], SIZE = [0.23, 0.3, 0.36, 0.41, 0.46];
  const CROPS = {
    potato:  { name: 'Spudlump', em: '🥔', cost: 2, gives: 'hp',   hp: 200, atk: 8,  rate: 0.85, spd: 1.4, taunt: true, abs: ['ward'], col: '#d9a566' },
    chilli:  { name: 'Scorcher', em: '🌶️', cost: 3, gives: 'atk',  hp: 78,  atk: 8,  rate: 1.1, range: 2.4, abs: ['frenzy'], col: '#e2442f' },
    corn:    { name: 'Popshot',  em: '🌽', cost: 3, gives: 'rate', hp: 82,  atk: 7.5, rate: 1.1, range: 2.6, multi: 2, abs: [], col: '#f5cf3a', line: 'Hits two enemies at once.' },
    shroom:  { name: 'Sporeling', em: '🍄', cost: 3, gives: 'atk', hp: 120, atk: 8,  rate: 1.1, abs: ['poison'], col: '#d34a4a' },
    onion:   { name: 'Weepling', em: '🧅', cost: 3, gives: 'rate', hp: 125, atk: 8,  rate: 1.2, abs: ['frost'], col: '#c98a5a' },
    garlic:  { name: 'Clovette', em: '🧄', cost: 3, gives: 'hp',   hp: 105, atk: 6,  rate: 0.8, range: 2.2, abs: ['mend'], col: '#f3ead8' },
    tomato:  { name: 'Splatto',  em: '🍅', cost: 2, gives: 'atk',  hp: 135, atk: 9,  rate: 1, spd: 2, abs: ['boom'], col: '#e84a3c' },
    flower:  { name: 'Glowbud',  em: '🌻', cost: 2, gives: 'coin', hp: 85,  atk: 9,  rate: 0.9, range: 2.3, abs: [], col: '#f7b52b', line: 'Neighbours sell for 2 more.' },
    pumpkin: { name: 'Gourdo',   em: '🎃', cost: 4, gives: 'hp',   hp: 210, atk: 15, rate: 0.9, spd: 1.4, slow: true, abs: ['crush'], col: '#ee8a2c' }
  };
  for (const k in CROPS) Object.assign(CROPS[k], { kind: k, r: 0.3, eyeY: 0.12 });
  const GIVE = { hp: ['❤️', 'healthier'], atk: ['⚔️', 'stronger'], rate: ['⚡', 'faster'], coin: ['🪙', 'pricier'] };
  const PESTS = {
    munch:  { name: 'Munchbug',  col: '#7a8f4e', shape: 'ball',  ear: 'ant',   hp: 95,  atk: 9,  rate: 1.1 },
    gnat:   { name: 'Gnatling',  col: '#b9a7d9', shape: 'tri',   ear: 'ant',   hp: 52,  atk: 5,  rate: 1.6, spd: 2.4, r: 0.25 },
    slime:  { name: 'Slimeback', col: '#5e8a86', shape: 'block', ear: null,    hp: 200, atk: 8,  rate: 0.8, spd: 1.3, r: 0.42, taunt: true },
    hop:    { name: 'Hopgnaw',   col: '#c97b54', shape: 'tri',   ear: 'bun',   hp: 82,  atk: 12, rate: 1.1, spd: 2.3, r: 0.32, abs: ['leap'] },
    moth:   { name: 'Rotmoth',   col: '#8a6bb0', shape: 'gem',   ear: 'ant',   hp: 68,  atk: 6,  rate: 0.9, range: 2.4, r: 0.32, abs: ['poison'] },
    burr:   { name: 'Burrspit',  col: '#a5894d', shape: 'drop',  ear: null,    hp: 75,  atk: 12, rate: 0.9, range: 2.6, r: 0.32 }
  };
  // What comes each night. Letters are pests, the number is their strength.
  const NIGHT = [['munch munch', 0.7], ['gnat gnat gnat gnat', 1.05], ['slime burr munch', 1.35], ['munch munch hop hop', 1.9], ['slime moth moth munch', 2.2], ['gnat gnat gnat gnat gnat gnat burr', 2.5], ['slime hop hop burr moth', 2.15], ['slime slime munch burr burr moth', 2.25], ['boss hop hop moth', 2.4]];
  const PERKS = [
    { id: 'compost', em: '💰', name: 'Fine produce', line: 'Every sale pays 2 more.', f: r => { r.bonus += 2; } },
    { id: 'soil', em: '💩', name: 'Rich soil', line: 'New seeds start one step grown.', once: 1, f: r => { r.start = 1; } },
    { id: 'crow', em: '👒', name: 'Scarecrow', line: 'Pests are 15% weaker.', f: r => { r.crow *= 0.85; } },
    { id: 'roots', em: '🌿', name: 'Deep roots', line: 'Neighbour boosts are twice as strong.', once: 1, f: r => { r.boost *= 2; } },
    { id: 'moon', em: '🌙', name: 'Moonlight', line: 'Fallen crops grow too.', once: 1, f: r => { r.moon = true; } },
    { id: 'heart', em: '❤️', name: 'Patch up', line: 'Get a heart back.', ok: r => r.hearts < 3, f: r => { r.hearts++; } }
  ];
  const step = c => Math.min(4, Math.floor(c.age * (c.slow ? 0.67 : 1) + 0.01));
  const near = i => [i - 5, i + 5, i - 1, i + 1].filter(j => PLOTS.includes(j));
  const L = {
    NIGHTS, PLOTS, CROPS, RENT, step, near, GIVE,
    create(seed) {
      const run = { rng: LAB.rng(seed), day: 0, hearts: 3, coins: 6, plots: new Map(), shop: [], bonus: 0, start: 0, crow: 1, boost: 1, moon: false, got: [], sold: 0, soldTonight: 0, lost: 0 };
      L.plant(run, 2, L.seedling('potato'), true); L.plant(run, 7, L.seedling(LAB.pick(run.rng, ['corn', 'chilli'])), true); for (const c of run.plots.values()) c.age = 1;
      L.dawn(run); L.update(run); return run;
    },
    seedling: k => { const c = LAB.make(CROPS[k]); c.age = 0; return c; },
    dawn(run) {
      const ks = LAB.shuffle(run.rng, Object.keys(CROPS)); run.shop = ks.slice(0, 4).map(L.seedling);
      if (!run.shop.some(c => c.cost === 2)) run.shop[3] = L.seedling(LAB.pick(run.rng, ['potato', 'tomato', 'flower'].filter(k => !run.shop.some(c => c.kind === k))));
      const [who, p] = NIGHT[run.day], cs = who.split(' ').map(k => k === 'boss' ? LAB.make({ name: 'The Big Mole', col: '#6b5561', shape: 'pill', ear: 'round', hp: 900, atk: 24, rate: 0.85, spd: 1.1, r: 0.6, boss: true, abs: ['crush'] }, { hpM: 3 * Math.pow(0.8, run.bossTry || 0), atkM: 1.7 }) : LAB.make(PESTS[k], { hpM: p * 1.5, atkM: p * 0.8 }));
      run.pests = LAB.formation(run.rng, cs, true); run.soldTonight = 0;
    },
    plant(run, i, c, free) {
      if (run.plots.has(i) || (!free && run.coins < c.cost)) return false;
      if (!free) { run.coins -= c.cost; const s = run.shop.indexOf(c); if (s >= 0) run.shop[s] = null; c.age = run.start * (c.slow ? 1.5 : 1); }
      run.plots.set(i, c); L.update(run); return true;
    },
    price(run, i) { const c = run.plots.get(i), s = step(c); return Math.round(PRICE[s] * (c.slow ? 1.8 : 1)) + run.bonus * (s ? 1 : 0) + (s ? near(i).filter(j => run.plots.get(j)?.gives === 'coin').length * 2 : 0); },
    sell(run, i) { const p = L.price(run, i); run.coins += p; run.sold += p; run.soldTonight++; run.plots.delete(i); L.update(run); return p; },
    update(run) {
      for (const [i, c] of run.plots) {
        const p = POWER[step(c)], t = { hp: p, atk: Math.pow(p, 0.9), rate: 1 };
        for (const j of near(i)) { const g = run.plots.get(j)?.gives; if (g && g !== 'coin') t[g] *= 1 + 0.15 * run.boost; }
        c.tmp = t; c.r = SIZE[step(c)];
      }
      for (const f of run.pests || []) f.c.tmp = { hp: run.crow, atk: run.crow };
    },
    rent: run => (run.bossTry ? 0 : RENT[run.day] || 0),
    nextRent(run) { for (let d = run.day; d < NIGHTS; d++) if (RENT[d]) return { d: d - run.day, n: RENT[d] }; return null; },
    payRent(run) { const n = L.rent(run); if (!n) return true; if (run.coins >= n) { run.coins -= n; return true; } run.coins = 0; run.hearts--; run.lost++; return false; },
    mine: run => [...run.plots].map(([i, c]) => ({ c, i })),
    // Survivors grow. Returns the plots that did.
    night(run, b) {
      const fell = new Set(b.u.filter(u => !u.team && u.dead).map(u => u.c)), grew = [];
      for (const [i, c] of run.plots) if (run.moon || !fell.has(c)) { const s = step(c); c.age++; if (step(c) > s) grew.push(i); }
      if (b.win) run.coins += 2; else { run.hearts--; run.lost++; }
      if (b.win || run.day < NIGHTS - 1) run.day++; else run.bossTry = (run.bossTry || 0) + 1; // the boss comes back, still hurt
      if (run.day < NIGHTS) L.dawn(run); L.update(run); return grew;
    },
    perks: run => LAB.shuffle(run.rng, PERKS.filter(p => !(p.once && run.got.includes(p.id)) && (!p.ok || p.ok(run)))).slice(0, 3)
  };

  const DAY = { a: '#8a6240', foe: '#7f9f57', cell: '#6f4a2e', bench: 'rgba(255,255,255,.14)' }, DARK = { a: '#3f3350', foe: '#2b2f55', cell: '#33283f', bench: 'rgba(255,255,255,.1)' };
  LAB.games.push({
    id: 'harvest', name: 'Night Harvest', pitch: 'Cash in now, or let it grow?', colour: '#a5633a', logic: L, face: Object.assign({}, CROPS.pumpkin, { r: 0.36 }),
    theme: { page: '#3a2b20', acc: '#ffc94a' },
    hints: [['🌱', 'Plant seeds. They fight at night.'], ['🌙', 'Survivors grow stronger. Fallen ones don’t.'], ['🪙', 'Sell when ripe ✨ to pay the rent.']],
    async run(ui) {
      const S = ui.stage, run = L.create(LAB.seed()); let sel = null, quick, night = false;
      S.setup({ benchN: 5, benchRows: 1, benchH: 1.15, theme: DAY }); S.valid = i => PLOTS.includes(i);
      S.benchDraw = (g, i, x, y, w, h) => { if (i === 4) { LAB.drawEm(g, '🧺', x, y - h * 0.08, h * 0.5); g.fillStyle = '#fff'; g.font = '700 13px system-ui'; g.textAlign = 'center'; g.fillText('Sell', x, y + h * 0.34); } };
      S.slotDraw = (g, i, x, y, C) => { if (sel && !run.plots.has(i)) { g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.setLineDash([6, 5]); g.strokeRect(x - C * 0.36, y - C * 0.36, C * 0.72, C * 0.72); g.setLineDash([]); } };
      S.links = () => { const o = []; for (const [i, c] of run.plots) for (const j of near(i)) if (run.plots.has(j)) { const v = Math.abs(i - j) === 5, k = S.cell * 0.13 * (i < j ? 1 : -1); o.push({ a: i, b: j, em: GIVE[c.gives][0], dx: v ? k * 1.05 : 0, dy: v ? 0 : k * 1.05 }); } return o; };
      const views = () => [...run.pests.map(f => ({ c: f.c, zone: 'foe', slot: f.i })), ...[...run.plots].map(([i, c]) => ({ c, zone: 'mine', slot: i, badge: night ? null : '🪙' + L.price(run, i), top: step(c) === 2 ? '✨' : null })), ...run.shop.map((c, i) => c && ({ c, zone: 'bench', slot: i, badge: '🪙' + c.cost, dim: c.cost > run.coins, ring: sel === c ? '#fff' : null })).filter(Boolean)];
      const refresh = () => {
        L.update(run); S.sync(views()); ui.hud({ n: run.day, of: NIGHTS, boss: [8], hearts: run.hearts, extra: '🪙' + run.coins });
        const r = L.nextRent(run), due = L.rent(run); ui.goState(due ? (run.coins >= due ? `Pay ${due}, then fight` : `Can’t pay: lose ❤️`) : 'Nightfall', run.plots.size > 0);
        clearTimeout(quick); quick = setTimeout(() => { if (S.b || LAB.cur?.id !== 'harvest') return; const o = LAB.odds(L.mine(run), run.pests, {}, 14); ui.info(run.day === 0 && !run.sold && run.plots.size < 3 ? ui.hintRow() : ui.meter('Tonight', o.win) + (r ? `<div>🏠 Rent ${r.n}<br>${r.d ? `in ${r.d} night${r.d > 1 ? 's' : ''}` : 'due now'}</div>` : '<div>🏠 Rent all paid</div>')); }, 40);
      };
      const plant = (c, i) => {
        if (!PLOTS.includes(i) || run.plots.has(i)) return; if (c.cost > run.coins) { ui.toast('Not enough coins. Sell something ripe.'); return; }
        L.plant(run, i, c); sel = null; LAB.sfx('coin'); refresh(); S.pop(c.uid, 0.8); const p = S.slotPos('mine', i); S.burst(p.x, p.y + 10, '#5c3b22', 12, 130, 6);
      };
      const sell = i => { const from = S.slotPos('mine', i), p = L.sell(run, i); S.fly('🪙', from, { x: S.w * 0.7, y: -10 }, Math.min(9, p)); S.say(from.x, from.y - 20, '+' + p, '#ffd23f', 30, 1); S.burst(from.x, from.y, '#ffd23f', 14, 200, 6); LAB.sfx('coin'); refresh(); };
      S.onTap = async (h, v) => {
        if (h.zone === 'bench' && v) { sel = sel === v.c ? null : v.c; LAB.sfx('tap'); if (sel) ui.toast(`${sel.name}: ${sel.line || LAB.AB[sel.abs[0]].line} ${sel.gives === 'coin' ? '' : `Neighbours ${GIVE[sel.gives][0]}`}`, 2600); refresh(); }
        else if (h.zone === 'mine' && v) {
          const i = v.slot, s = step(v.c), note = [`🌱 Grows if it survives tonight.`, '🌱 Not ripe yet.', '✨ Ripe. Best price now.', 'Past its best price, but strong.', 'Fully grown.'][s];
          const a = await ui.peek(v.c, { btns: [`Sell for 🪙${L.price(run, i)}`, 'Keep'], note: (v.c.line ? v.c.line + ' ' : '') + note }); if (a === 0 && run.plots.get(i) === v.c && !S.b) sell(i);
        } else if (h.zone === 'mine' && sel) plant(sel, h.slot);
        else if (v) ui.peek(v.c);
      };
      S.canDrag = v => v.zone === 'bench' || v.zone === 'mine';
      S.canDrop = (v, h) => (v.zone === 'bench' ? h.zone === 'mine' && PLOTS.includes(h.slot) && !run.plots.has(h.slot) : h.zone === 'bench');
      S.onDrop = (v, h) => { if (v.zone === 'bench') plant(v.c, h.slot); else sell(v.slot); };
      const drag0 = S.canDrag;
      for (;;) {
        night = false; S.canDrag = drag0; S.theme = DAY; refresh(); await ui.go($label()); clearTimeout(quick); sel = null;
        const due = L.rent(run), kept = run.plots.size, sold = run.soldTonight, h0 = run.hearts, paid = L.payRent(run); ui.hud({ hearts: run.hearts, extra: '🪙' + run.coins });
        if (!paid) { if (run.hearts <= 0) return { won: false, far: run.day, of: NIGHTS, unit: 'Survived', reason: `You couldn’t pay the ${due} rent. Sell ripe crops sooner.` }; await ui.banner('No rent!', `You needed 🪙${due}. That costs a heart.`, 1500, '#ff9b9b'); }
        night = true; S.theme = DARK; document.documentElement.style.setProperty('--bg', '#1d1a30'); S.sync(views()); 
        const b = await ui.fight(L.mine(run), run.pests, { seed: LAB.seed() });
        document.documentElement.style.setProperty('--bg', this.theme.page);
        const why = b.win ? '' : sold >= 2 && kept <= 4 ? `You sold ${sold} crops today and fought with only ${kept}.` : kept <= 3 && run.day > 2 ? `Only ${kept} crops to fight. Plant more.` : b.why();
        const plots = new Map(run.plots), last = run.day, grew = L.night(run, b); ui.hud({ n: run.day, of: NIGHTS, boss: [8], hearts: run.hearts, extra: '🪙' + run.coins });
        if (run.hearts <= 0) { await ui.sleep(300); return { won: false, far: last, of: NIGHTS, unit: 'Survived', reason: why }; }
        await ui.banner(b.win ? 'Dawn!' : 'Overrun', b.win ? null : why, b.win ? 650 : 1900, b.win ? '#ffe28a' : '#ff9b9b'); ui.endFight();
        if (run.day >= NIGHTS) return { won: true, far: NIGHTS, of: NIGHTS, reason: `You sold 🪙${run.sold} of crops and kept the farm.` };
        night = false; S.theme = DAY; S.sync(views().filter(v => v.zone === 'mine')); await ui.sleep(250);
        for (const i of grew) { const c = plots.get(i), p = S.slotPos('mine', i), ripe = step(c) === 2; S.pop(c.uid, ripe ? 0.9 : 0.6); S.say(p.x, p.y - S.cell * 0.4, ripe ? 'RIPE!' : 'Grew', ripe ? '#ffe28a' : '#b8f28a', ripe ? 24 : 16, 0.9); S.burst(p.x, p.y, ripe ? '#ffe28a' : '#8fd14f', ripe ? 16 : 8, 150, 5); LAB.sfx('merge'); await ui.sleep(110); }
        await ui.sleep(350);
        if (due && paid) { const ps = L.perks(run), i = await ui.cards({ title: 'Rent paid. Pick one', cards: ps }); ps[i].f(run); run.got.push(ps[i].id); }
      }
      function $label() { return document.getElementById('go').textContent; }
    }
  });
})();
