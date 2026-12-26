// Everything around the canvas: hearts, buttons, reward cards, banners, saved stats and optional sound.
(function () {
  const $ = id => document.getElementById(id), wait = ms => new Promise(r => setTimeout(r, ms));
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem('lab.' + k)) ?? d; } catch (_) { return d; } },
    set(k, v) { try { localStorage.setItem('lab.' + k, JSON.stringify(v)); } catch (_) {} }
  };
  LAB.store = store;

  // Sound is off by default so it never talks over an audiobook. "ambient" asks iOS to mix, not interrupt.
  let ac = null, snd = store.get('sound', false), last = {};
  LAB.sfx = function (n) {
    if (!snd || !ac) return; const t = ac.currentTime; if (last[n] && t - last[n] < 0.045) return; last[n] = t;
    const P = { hit: [180, 90, 0.06, 'square', 0.03], crit: [420, 120, 0.1, 'square', 0.05], die: [300, 50, 0.18, 'sawtooth', 0.05], boom: [120, 30, 0.35, 'sawtooth', 0.09], merge: [330, 990, 0.35, 'triangle', 0.12], win: [520, 1040, 0.3, 'triangle', 0.12], lose: [300, 110, 0.5, 'triangle', 0.12], tap: [600, 700, 0.04, 'sine', 0.05], coin: [900, 1300, 0.09, 'triangle', 0.07] }[n];
    if (!P) return; const o = ac.createOscillator(), g = ac.createGain(); o.type = P[3]; o.frequency.setValueAtTime(P[0], t); o.frequency.exponentialRampToValueAtTime(P[1], t + P[2]);
    g.gain.setValueAtTime(P[4], t); g.gain.exponentialRampToValueAtTime(0.0001, t + P[2]); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + P[2]);
  };
  const openSound = () => { if (snd && !ac) try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (_) {} ac && ac.state === 'suspended' && ac.resume(); };

  const ui = LAB.ui = { tok: 0, speed: store.get('speed', 1), $ };
  ui.init = function () {
    ui.stage = new LAB.Stage($('cv'));
    const S = s => { ui.speed = s; ui.stage.speed = s; store.set('speed', s); document.querySelectorAll('#spd button').forEach(b => b.classList.toggle('on', +b.dataset.s === s)); };
    document.querySelectorAll('#spd button').forEach(b => { b.onclick = () => S(+b.dataset.s); }); S(ui.speed);
    const icon = () => { $('snd').textContent = snd ? '🔊' : '🔇'; }; icon();
    $('snd').onclick = () => { snd = !snd; store.set('sound', snd); openSound(); icon(); LAB.sfx('coin'); };
    $('back').onclick = () => LAB.showHub(); $('help').onclick = () => ui.hints();
    addEventListener('pointerdown', openSound, { passive: true });
    addEventListener('contextmenu', e => e.preventDefault()); addEventListener('gesturestart', e => e.preventDefault());
  };
  // A promise that never lands if the player has left this run. Keeps abandoned runs from haunting the next.
  const guard = p => { const t = ui.tok; return new Promise(r => p.then(v => { if (t === ui.tok) r(v); })); };
  ui.sleep = ms => guard(wait(ms / Math.max(1, ui.speed * 0.75)));

  ui.hud = function ({ n, of, boss = [], hearts, max = 3, extra }) {
    if (n != null) $('pips').innerHTML = Array.from({ length: of }, (_, i) => `<i class="${i < n ? 'd' : i === n ? 'n' : ''}${boss.includes(i) ? ' b' : ''}"></i>`).join('');
    if (hearts != null) { const s = '❤️'.repeat(Math.max(0, hearts)) + '🖤'.repeat(Math.max(0, max - hearts)), h = $('hearts'); if (h.textContent && h.textContent !== s) bump(h); h.textContent = s; }
    if (extra != null) { const e = $('extra'); if (e.textContent !== extra) { e.textContent = extra; bump(e); } }
  };
  const bump = e => { e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); };
  ui.info = h => { $('info').innerHTML = h; };
  const word = v => v >= 0.95 ? ['Safe', 5, '#5be37d'] : v >= 0.72 ? ['Likely', 4, '#a5e35b'] : v >= 0.4 ? ['Coin flip', 3, '#ffd23f'] : v >= 0.12 ? ['Risky', 2, '#ff9f43'] : ['Deadly', 1, '#ff5b5b'];
  const grabWord = v => v >= 0.9 ? ['Sure', 5, '#fff27a'] : v >= 0.65 ? ['Likely', 4, '#fff27a'] : v >= 0.35 ? ['Maybe', 3, '#fff27a'] : v >= 0.08 ? ['Slim', 2, '#fff27a'] : ['No chance', 0, '#fff27a'];
  ui.meter = function (label, v, grab) { const [w, n, k] = (grab ? grabWord : word)(v); return `<div class="m" style="--k:${k}"><span>${label} <b>${w}</b></span><u>${[1, 2, 3, 4, 5].map(i => `<s class="${i <= n ? 'f' : ''}"></s>`).join('')}</u></div>`; };
  ui.go = function (label) { const b = $('go'); b.textContent = label; b.disabled = false; return guard(new Promise(r => { b.onclick = () => { if (b.disabled) return; b.onclick = null; b.disabled = true; LAB.sfx('tap'); r(); }; })); };
  ui.goState = (label, on = true) => { const b = $('go'); b.textContent = label; b.disabled = !on; };

  ui.banner = async function (text, sub, ms = 1000, col = '#fff') { const b = $('banner'); b.innerHTML = `<b style="color:${col}">${text}</b>${sub ? `<span>${sub}</span>` : ''}`; b.hidden = false; const t = ui.tok; await wait(ms / Math.max(1, ui.speed * 0.7)); if (t === ui.tok) b.hidden = true; return guard(Promise.resolve()); };
  let tt; ui.toast = (s, ms = 1700) => { const t = $('toast'); t.textContent = s; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => { t.hidden = true; }, ms); };

  ui.pic = function (c, size = 62) { const k = document.createElement('canvas'); k.width = k.height = size * 3; const g = k.getContext('2d'); g.scale(3, 3); LAB.critter(g, c, size / 2, size * (c.ear ? 0.6 : 0.54), size * (c.ear ? 0.29 : 0.32), { dir: 0 }); return k; };
  const sheet = (soft) => { const s = $('sheet'); s.className = soft ? 'soft' : ''; s.innerHTML = ''; s.onclick = null; s.hidden = false; return s; };
  ui.close = () => { $('sheet').hidden = true; $('tips').hidden = true; };

  // Pick one of up to four big cards. Returns its index, or -1 for skip.
  ui.cards = function ({ title, sub, cards, skip }) {
    return guard(new Promise(r => {
      const s = sheet(), opened = performance.now(), done = i => { if (performance.now() - opened < 280) return; ui.close(); LAB.sfx('coin'); r(i); };
      s.innerHTML = `<h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}`;
      cards.forEach((c, i) => {
        const b = document.createElement('button'); b.className = 'card'; b.style.animationDelay = i * 0.06 + 's';
        if (c.c) b.append(ui.pic(c.c)); else b.innerHTML = `<i>${c.em}</i>`;
        b.insertAdjacentHTML('beforeend', `<div><b>${c.name}</b><span>${c.line || ''}</span>${c.tag ? `<span class="tag">${c.tag}</span>` : ''}</div>`); b.onclick = () => done(i); s.append(b);
      });
      if (skip) { const b = document.createElement('button'); b.className = 'btn q'; b.style.flex = 'none'; b.textContent = skip; b.onclick = () => done(-1); s.append(b); }
    }));
  };
  // Tap a creature: what it does, plus any actions. Tap anywhere else to close.
  ui.peek = function (c, { btns = [], note = '' } = {}) {
    return guard(new Promise(r => {
      const s = sheet(true), done = i => { ui.close(); r(i); };
      s.onclick = e => { if (e.target === s) done(-1); };
      const k = c.tmp || {}, hp = c.hp * c.hpM * LAB.LVH[c.lv] * (k.hp || 1), atk = c.atk * c.atkM * LAB.LVA[c.lv] * c.rate * c.rateM * (c.multi || 1) * (k.atk || 1) * (k.rate || 1), d = document.createElement('div');
      d.className = 'card'; d.append(ui.pic(c));
      d.insertAdjacentHTML('beforeend', `<div><b>${c.name}${(c.stars ?? c.lv - 1) > 0 ? ' ' + '★'.repeat(c.stars ?? c.lv - 1) : ''}</b>${c.trait ? `<span>${c.trait}</span>` : ''}${c.abs.map(a => `<span>${LAB.AB[a].em} ${LAB.AB[a].line}</span>`).join('')}${note ? `<span>${note}</span>` : ''}<div class="bars">❤️<s><i style="width:${Math.min(100, Math.sqrt(hp / 1200) * 100)}%;background:#4ccb6d"></i></s>⚔️<s><i style="width:${Math.min(100, Math.sqrt(atk / 130) * 100)}%"></i></s></div></div>`);
      s.append(d);
      if (btns.length) { const w = document.createElement('div'); w.className = 'btns'; btns.forEach((t, i) => { const b = document.createElement('button'); b.className = 'btn' + (i ? ' q' : ''); b.textContent = t; b.onclick = () => done(i); w.append(b); }); s.append(w); }
    }));
  };
  ui.hints = function () { const s = $('tips'); s.hidden = false; s.onclick = () => { s.hidden = true; }; s.innerHTML = `<h2>${LAB.cur.name}</h2>` + LAB.cur.hints.map(([e, t]) => `<div class="card"><i>${e}</i><b>${t}</b></div>`).join('') + '<button class="btn q" style="flex:none">Close</button>'; };
  ui.hintRow = () => `<div class="hint">${LAB.cur.hints.map(([e, t]) => `<span>${e} ${t}</span>`).join('')}</div>`;

  // Plays a battle on the canvas and waits for it to finish.
  ui.fight = async function (mine, foes, o) {
    const b = new LAB.Battle(mine, foes, o); ui.stage.canDrag = () => false; ui.goState('Watch…', false);
    await guard(ui.stage.play(b)); LAB.sfx(b.win ? 'win' : 'lose'); return b;
  };
  ui.endFight = function () { const s = ui.stage; s.b = null; s.locked = false; s.net = null; for (const v of s.v.values()) { v.bu = null; if (!v.zone) v.gone = true; v.dead = false; } };

  ui.end = function ({ won, reason, far, of, best, newBest, unit = 'Reached' }) {
    return guard(new Promise(r => {
      const s = sheet(); LAB.sfx(won ? 'win' : 'lose');
      s.innerHTML = `<div class="end"><i>${won ? '🏆' : '💔'}</i><h2>${won ? 'You did it' : `${unit} ${far} of ${of}`}</h2><div class="why">${reason}</div><small>${newBest ? 'New best!' : `Best ${best} of ${of}`}</small></div><div class="btns"><button class="btn q" style="flex:.5">Menu</button><button class="btn">${won ? 'Play again' : 'One more run'}</button></div>`;
      const [m, a] = s.querySelectorAll('button'), t0 = performance.now(); m.onclick = () => { if (performance.now() - t0 > 350) { ui.close(); r('menu'); } }; a.onclick = () => { if (performance.now() - t0 > 350) { ui.close(); r('again'); } };
    }));
  };
})();
