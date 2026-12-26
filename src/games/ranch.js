// CREATURE RANCH: one herd, two shifts. Work by day fills reward bars. Fight by night keeps the ranch. Both cost energy.
(function () {
  const B = LAB.BEASTS, NIGHTS = 8, MAXE = 3, HERD = 7;
  const TIRED = [0.35, 0.65, 1, 1.35];              // strength at 0, 1, 2, 3 energy
  const COUNT = [2, 3, 4, 3, 5, 4, 5, 4], POW = [0.5, 0.7, 1.4, 0.75, 1.72, 0.95, 1.9, 1.35], RAID = [2, 4, 6, 7], SQUAD = [3, 3, 4, 4, 4, 5, 5, 5];
  const JOBS = { food: { em: '🍎', name: 'Feast' }, egg: { em: '🥚', name: 'Egg' }, tool: { em: '⚙️', name: 'Upgrade' } };
  const JOB = { bramblo: 'food', nibblin: 'food', pounceling: 'food', gloop: 'food', tuftal: 'egg', zipkit: 'egg', squawk: 'egg', brrlin: 'egg', gravlet: 'tool', thudd: 'tool', boomble: 'tool', embit: 'tool' };
  const TOOLS = [
    { id: 'bed', em: '🛏️', name: 'Soft beds', line: 'A day of rest gives 2 energy.', once: 1, f: r => { r.bed = 2; } },
    { id: 'tea', em: '🍵', name: 'Strong tea', line: 'Tired fighters barely lose strength.', once: 1, f: r => { r.tea = true; } },
    { id: 'atk', em: '🥊', name: 'Training yard', line: 'Everyone +18% attack.', f: r => { r.atkM *= 1.18; } },
    { id: 'hp', em: '🧱', name: 'Thick hides', line: 'Everyone +18% health.', f: r => { r.hpM *= 1.18; } },
    { id: 'squad', em: '🚩', name: 'Bigger squad', line: 'One more fighter each night.', once: 1, f: r => { r.squadX = 1; } },
    { id: 'cart', em: '🛒', name: 'Farm cart', line: 'Your first worker counts double.', once: 1, f: r => { r.cart = true; } },
    { id: 'heart', em: '❤️', name: 'Patch up', line: 'Get a heart back.', ok: r => r.hearts < 3, f: r => { r.hearts++; } }
  ];
  const L = {
    NIGHTS, RAID, JOBS, JOB, MAXE, HERD,
    create(seed) {
      const rng = LAB.rng(seed), run = { rng, day: 0, hearts: 3, herd: [], work: new Set(), squad: new Map(), bars: { food: 0, egg: 0, tool: 0 }, need: { food: 2, egg: 2, tool: 2 }, bed: 1, tea: false, cart: false, squadX: 0, hpM: 1, atkM: 1, got: [], jobs: 0, boss: 0 };
      for (const k of [LAB.pick(rng, ['bramblo', 'nibblin']), LAB.pick(rng, ['gravlet', 'thudd']), LAB.pick(rng, ['zipkit', 'brrlin']), LAB.pick(rng, ['embit', 'boomble']), LAB.pick(rng, ['gloop', 'tuftal'])]) run.herd.push(L.beast(k, 2));
      L.dusk(run); L.plan(run); return run;
    },
    beast(k, e = 3, lv = 1) { const c = LAB.make(B[k], { lv }); c.e = e; c.job = JOB[k]; return c; },
    dusk(run) { // works out who is coming tonight
      const r = run.rng, p = POW[run.day], keys = LAB.shuffle(r, Object.keys(B)), cs = [];
      for (let i = 0; i < COUNT[run.day]; i++) { const lv = run.day >= 4 && r() < 0.15 * (run.day - 3) ? 2 : 1; cs.push(LAB.make(B[i % 3 === 2 ? keys[0] : keys[i]], { lv, hpM: p * 1.18 * (lv > 1 ? 0.72 : 1), atkM: p * 0.85 * (lv > 1 ? 0.75 : 1) })); }
      if (cs.every(c => c.range > 1)) cs[0] = LAB.make(B.thudd, { hpM: p, atkM: p });
      if (run.day === NIGHTS - 1) cs[0] = LAB.make({ name: 'Lord Snaffle', col: '#7d4b6b', shape: 'ball', ear: 'horn', hp: 950, atk: 24, rate: 0.9, spd: 1.2, r: 0.6, boss: true, abs: ['leech', 'crush'] }, { hpM: 0.95 * Math.pow(0.75, run.boss), atkM: 0.9 });
      run.foes = LAB.formation(r, cs, true);
    },
    plan(run) { run.work = new Set(run.herd.filter(c => c.e >= 2).map(c => c.uid)); },
    cap: run => SQUAD[run.day] + run.squadX,
    str(run, e) { return run.tea ? Math.max(1, TIRED[e]) : TIRED[e]; },
    after(run, c) { return LAB.clamp(c.e + (run.work.has(c.uid) ? -1 : run.bed), 0, MAXE); },
    value: (run, c, e) => LAB.LVH[c.lv] * L.str(run, e) ** 2 * (c.hp * c.atk * c.rate) ** 0.3,
    // The best squad for tonight. Used as the default line-up and for the forecast.
    auto(run, energy = c => c.e) { const cs = run.herd.slice().sort((a, b) => L.value(run, b, energy(b)) - L.value(run, a, energy(a))).slice(0, L.cap(run)); return LAB.formation(LAB.rng(7), cs); },
    tune(run, list, energy = c => c.e) { for (const m of list) { const s = L.str(run, energy(m.c)); m.c.tmp = { hp: s * run.hpM, atk: s * run.atkM }; } return list; },
    // Daytime: workers fill bars, everyone's energy changes. Returns who earned what.
    shift(run) {
      const out = []; let first = run.cart;
      for (const c of run.herd) { if (run.work.has(c.uid)) { const n = c.lv + (first ? 1 : 0); first = false; run.bars[c.job] += n; run.jobs += n; out.push({ c, n }); } }
      for (const c of run.herd) c.e = L.after(run, c);
      return out;
    },
    ready(run) { return Object.keys(JOBS).find(j => run.bars[j] >= run.need[j]); },
    take(run, j) { run.bars[j] -= run.need[j]; run.need[j] = Math.min(5, run.need[j] + 1); if (j === 'food') { run.hpM *= 1.1; for (const c of run.herd) c.e = Math.min(MAXE, c.e + 1); } },
    eggs(run) { // a kind you already have levels it up; anything else joins the herd
      const own = run.herd.filter(c => c.lv < 3).map(c => c.kind), full = run.herd.length >= HERD, fresh = Object.keys(B).filter(k => !run.herd.some(c => c.kind === k));
      const picks = full ? LAB.shuffle(run.rng, own).slice(0, 3) : [...LAB.shuffle(run.rng, own).slice(0, 1), ...LAB.shuffle(run.rng, fresh)].slice(0, 3); return picks;
    },
    hatch(run, k) { const c = run.herd.find(c => c.kind === k && c.lv < 3); if (c) { c.lv++; return { c, up: true }; } const n = L.beast(k, 2); run.herd.push(n); return { c: n }; },
    tools: run => LAB.shuffle(run.rng, TOOLS.filter(p => !(p.once && run.got.includes(p.id)) && (!p.ok || p.ok(run)))).slice(0, 3),
    // Night-time: fighters tire, sleepers recover, anyone who fell loses double.
    night(run, b) {
      const fought = new Map(b.u.filter(u => !u.team && !u.mini).map(u => [u.c.uid, u.dead]));
      for (const c of run.herd) c.e = fought.has(c.uid) ? Math.max(0, c.e - (fought.get(c.uid) ? 2 : 1)) : Math.min(MAXE, c.e + 1);
      if (!b.win) run.hearts--;
      if (b.win || run.day < NIGHTS - 1) run.day++; else run.boss++;
      if (run.day < NIGHTS) { L.dusk(run); L.plan(run); }
    }
  };

  const DAY = { a: '#d9b45f', foe: '#a88a55', cell: 'rgba(120,80,30,.22)', bench: 'rgba(255,255,255,.14)' }, DARK = { a: '#4c4a78', foe: '#33325c', cell: 'rgba(255,255,255,.09)', bench: 'rgba(255,255,255,.1)' };
  LAB.games.push({
    id: 'ranch', name: 'Creature Ranch', pitch: 'Who works, who rests, who fights?', colour: '#b8772b', logic: L, face: B.tuftal,
    theme: { page: '#5a3d1f', acc: '#ffd23f' },
    hints: [['👆', 'Tap a creature to send it up or down.'], ['☀️', 'Day: work fills bars. Rest gives energy.'], ['🌙', 'Night: tired fighters are weak. 🔥 = raid.']],
    async run(ui) {
      const S = ui.stage, run = L.create(LAB.seed()), root = document.documentElement.style; let phase = 'day', quick;
      S.setup({ benchN: HERD, benchRows: 1, benchH: 1.12, theme: DAY });
      const spots = [6, 7, 8, 5, 9, 11, 12, 13, 10, 14], eCol = e => ['#ff5b5b', '#ffb03a', '#a5e35b', '#5be37d'][e];
      const views = () => {
        const o = run.foes.map(f => ({ c: f.c, zone: 'foe', slot: f.i, dim: phase === 'day' })); let w = 0, n = 0;
        const at = new Map([...run.squad].map(([i, c]) => [c.uid, i]));
        for (const c of run.herd) {
          const up = phase === 'day' ? run.work.has(c.uid) : at.has(c.uid), e = phase === 'day' && !S.b ? c.e : c.e;
          o.push({ c, zone: up ? 'mine' : 'bench', slot: up ? (phase === 'day' ? spots[w++] : at.get(c.uid)) : n++, pips: [e, MAXE, eCol(e)], top: phase === 'day' ? JOBS[c.job].em : null, sleep: !up });
        }
        return o;
      };
      const bars = () => { const add = { food: 0, egg: 0, tool: 0 }; if (phase === 'day') { let f = run.cart; for (const c of run.herd) if (run.work.has(c.uid)) { add[c.job] += c.lv + (f ? 1 : 0); f = false; } } return `<div class="m" style="--k:#5be37d;gap:4px">${Object.keys(JOBS).map(j => `<u style="height:15px;align-items:center;font-size:14px">${JOBS[j].em}${Array.from({ length: run.need[j] }, (_, i) => `<s style="height:8px;${i < run.bars[j] ? 'background:#fff' : i < run.bars[j] + add[j] ? 'background:#ffd23f' : ''}"></s>`).join('')}</u>`).join('')}</div>`; };
      const refresh = (busy) => {
        S.sync(views()); ui.hud({ n: run.day, of: NIGHTS, boss: RAID, hearts: run.hearts, extra: phase === 'day' ? '☀️' : `🌙${run.squad.size}/${L.cap(run)}` }); if (busy) return;
        if (phase === 'day') ui.goState(run.work.size ? `Work day (${run.work.size})` : 'Rest day'); else ui.goState('Fight', run.squad.size > 0);
        clearTimeout(quick); quick = setTimeout(() => {
          if (S.b || LAB.cur?.id !== 'ranch') return;
          const e = phase === 'day' ? c => L.after(run, c) : c => c.e, list = L.tune(run, phase === 'day' ? L.auto(run, e) : [...run.squad].map(([i, c]) => ({ c, i })), e), o = LAB.odds(list, run.foes, {}, 14);
          ui.info(ui.meter(RAID.includes(run.day) ? '🔥 Raid' : 'Tonight', o.win) + bars());
        }, 40);
      };
      const toggle = c => {
        if (phase === 'day') { if (run.work.has(c.uid)) run.work.delete(c.uid); else if (c.e < 1) { ui.toast('Too tired to work.'); S.pop(c.uid, -0.3); return; } else run.work.add(c.uid); }
        else { const i = [...run.squad].find(([, x]) => x === c)?.[0]; if (i != null) run.squad.delete(i); else { if (run.squad.size >= L.cap(run)) { ui.toast(`Only ${L.cap(run)} can fight tonight. Send one down first.`); return; } run.squad.set((c.range > 1 ? [12, 11, 13, 10, 14, 7, 6, 8] : [2, 1, 3, 0, 4, 7, 6, 8]).find(i => !run.squad.has(i)), c); } }
        LAB.sfx('tap'); ui.toast(`${c.name} ${LAB.AB[c.abs[0]].em} ${LAB.AB[c.abs[0]].line}`, 1500); refresh(); S.pop(c.uid, 0.5);
      };
      S.onTap = (h, v) => { if (!v) return; if (v.zone === 'foe') ui.peek(v.c); else toggle(v.c); };
      S.canDrag = v => v.zone !== 'foe'; const drag0 = S.canDrag;
      S.canDrop = (v, h) => h.zone === 'mine' || h.zone === 'bench';
      S.onDrop = (v, h) => {
        if (phase === 'day' || h.zone === 'bench' || v.zone === 'bench') { if (h.zone !== v.zone) { toggle(v.c); if (phase === 'night' && h.zone === 'mine') { const f = [...run.squad].find(([, x]) => x === v.c); if (f) { run.squad.delete(f[0]); const o = run.squad.get(h.slot); run.squad.set(h.slot, v.c); if (o) run.squad.set(f[0], o); refresh(); } } } return; }
        const o = run.squad.get(h.slot); run.squad.delete(v.slot); run.squad.set(h.slot, v.c); if (o && o !== v.c) run.squad.set(v.slot, o); refresh();
      };
      for (;;) {
        // ---- day
        phase = 'day'; S.theme = DAY; root.setProperty('--bg', this.theme.page); S.canDrag = drag0; refresh();
        if (!run.day && !run.jobs) { clearTimeout(quick); ui.info(ui.hintRow()); }
        await ui.go(document.getElementById('go').textContent); clearTimeout(quick); S.locked = true;
        const from = new Map([...run.herd].map(c => [c.uid, S.pos(c.uid)])), earned = L.shift(run); refresh(true);
        for (const { c, n } of earned) { S.pop(c.uid, 0.7); S.fly(JOBS[c.job].em, from.get(c.uid), { x: S.w * 0.72, y: S.h + 20 }, n + 1); LAB.sfx('coin'); await ui.sleep(120); }
        for (const c of run.herd) if (!run.work.has(c.uid)) { const p = S.pos(c.uid); S.say(p.x, p.y - 24, '💤+' + run.bed, '#c9f2ff', 17, 0.8); }
        await ui.sleep(450); ui.info('<div>' + (earned.length ? 'Good day’s work.' : 'Everyone is rested.') + '</div>' + bars().replace(/#ffd23f/g, '#fff'));
        for (let j; (j = L.ready(run));) {
          L.take(run, j); LAB.sfx('merge');
          if (j === 'food') { await ui.banner('Feast! 🍎', 'Everyone: +1 energy, +10% health', 1100, '#ffe28a'); refresh(true); run.herd.forEach(c => S.pop(c.uid, 0.6)); }
          else if (j === 'egg') {
            const ks = L.eggs(run); if (!ks.length) continue;
            const i = await ui.cards({ title: '🥚 Hatch one', cards: ks.map(k => { const own = run.herd.find(c => c.kind === k && c.lv < 3); return { c: B[k], name: B[k].name, line: `${LAB.AB[B[k].abs[0]].em} ${LAB.AB[B[k].abs[0]].line}`, tag: own ? '⭐ Levels up yours' : `New. Works for ${JOBS[JOB[k]].em}` }; }) });
            const { c, up } = L.hatch(run, ks[i]); refresh(true); await ui.sleep(260); const p = S.pos(c.uid); S.ringFx(p.x, p.y, '#ffd23f', S.cell * 1.3, 0.5, 9); S.rain(up ? '⭐' : '🥚', p.x, p.y, 8); S.say(p.x, p.y - 34, up ? 'LEVEL UP!' : 'HATCHED!', '#ffd23f', 24, 1.1); S.pop(c.uid, 0.9);
          } else { const ts = L.tools(run), i = await ui.cards({ title: '⚙️ Pick an upgrade', cards: ts }); ts[i].f(run); run.got.push(ts[i].id); ui.hud({ hearts: run.hearts }); }
          await ui.sleep(450);
        }
        // ---- night
        phase = 'night'; S.locked = false; S.theme = DARK; root.setProperty('--bg', '#23223f'); run.squad = new Map(L.auto(run).map(m => [m.i, m.c])); refresh(); if (!run.day) ui.toast('Tap to swap fighters. Drag to move them.', 2600);
        await ui.go('Fight'); clearTimeout(quick);
        const list = L.tune(run, [...run.squad].map(([i, c]) => ({ c, i }))), weak = list.filter(m => L.str(run, m.c.e) < 1).length, last = run.day;
        const b = await ui.fight(list, run.foes, { seed: LAB.seed() });
        const why = b.win ? '' : weak >= Math.ceil(list.length / 2) ? `${weak} of your ${list.length} fighters were too tired. Rest them by day.` : b.why();
        L.night(run, b); ui.hud({ n: run.day, of: NIGHTS, boss: RAID, hearts: run.hearts });
        if (run.hearts <= 0) { await ui.sleep(300); return { won: false, far: last, of: NIGHTS, unit: 'Survived', reason: why }; }
        await ui.banner(b.win ? 'Safe!' : 'Raided', b.win ? null : why, b.win ? 700 : 1900, b.win ? '#ffe28a' : '#ff9b9b'); ui.endFight();
        if (run.day >= NIGHTS) return { won: true, far: NIGHTS, of: NIGHTS, reason: `${run.herd.length} creatures, ${run.jobs} jobs done.` };
      }
    }
  });
})();
