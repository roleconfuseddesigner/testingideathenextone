// The canvas: draws the board, runs drag and tap, and turns battle events into punchy movement.
(function () {
  const { clamp, lerp, ARENA } = LAB, TAU = Math.PI * 2;

  // ---------- emoji sprites (cached, because drawing text every frame is slow on phones)
  const cache = new Map();
  function emoji(em, size) {
    const px = Math.max(8, Math.round(size * 2 / 4) * 4), k = em + px;
    let c = cache.get(k);
    if (!c) {
      c = document.createElement('canvas'); c.width = c.height = Math.ceil(px * 1.4);
      const g = c.getContext('2d'); g.font = `${px}px "Apple Color Emoji","Noto Color Emoji",sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(em, c.width / 2, c.height / 2 + px * 0.06);
      cache.set(k, c);
    }
    return c;
  }
  function drawEm(g, em, x, y, size) { const s = size * 1.4; g.drawImage(emoji(em, size), x - s / 2, y - s / 2, s, s); }

  const mix = (hex, to, k) => {
    const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), a = p(hex), b = p(to);
    return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * k).toString(16).padStart(2, '0')).join('');
  };
  const shades = {}; const shade = (c, k) => shades[c + k] ||= k < 0 ? mix(c, '#101018', -k) : mix(c, '#ffffff', k);

  // ---------- bodies. Shape tells you the role: square = tough, round = brawler, triangle = quick, gem = shooter.
  function rpoly(g, pts, rad) {
    const n = pts.length; g.beginPath();
    for (let i = 0; i < n; i++) {
      const a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n];
      if (!i) g.moveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      g.arcTo(b[0], b[1], c[0], c[1], rad);
    }
    g.closePath();
  }
  const SH = {
    ball: g => { g.beginPath(); g.ellipse(0, 0, 1, 0.98, 0, 0, TAU); },
    block: g => rpoly(g, [[-1, -0.95], [1, -0.95], [1, 1], [-1, 1]], 0.36),
    tri: g => rpoly(g, [[0, -1.3], [1.25, 0.95], [-1.25, 0.95]], 0.34),
    gem: g => rpoly(g, [[0, -1.2], [1.02, 0], [0, 1.15], [-1.02, 0]], 0.3),
    drop: g => { g.beginPath(); g.moveTo(0, -1.35); g.bezierCurveTo(0.35, -0.7, 1, -0.35, 1, 0.2); g.bezierCurveTo(1, 1.25, -1, 1.25, -1, 0.2); g.bezierCurveTo(-1, -0.35, -0.35, -0.7, 0, -1.35); g.closePath(); },
    pill: g => rpoly(g, [[-0.72, -1.2], [0.72, -1.2], [0.72, 1.05], [-0.72, 1.05]], 0.68),
    cloud: g => { g.beginPath(); g.arc(-0.5, 0.25, 0.6, Math.PI * 0.5, Math.PI * 1.35); g.arc(-0.2, -0.4, 0.62, Math.PI * 1.05, Math.PI * 1.75); g.arc(0.5, -0.15, 0.58, Math.PI * 1.45, Math.PI * 0.2); g.arc(0.5, 0.4, 0.5, Math.PI * 1.9, Math.PI * 0.55); g.closePath(); },
    star: g => { const p = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.78 : 1.25; p.push([Math.cos(a) * r, Math.sin(a) * r]); } rpoly(g, p, 0.2); }
  };
  const EAR = {
    cat: g => { for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 0.85, -0.35); g.lineTo(s * 0.88, -1.35); g.lineTo(s * 0.2, -0.8); g.closePath(); g.fill(); g.stroke(); } },
    horn: g => { for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 0.45, -0.75); g.quadraticCurveTo(s * 1.05, -0.95, s * 1.05, -1.5); g.quadraticCurveTo(s * 0.6, -1.3, s * 0.15, -0.9); g.closePath(); g.fill(); g.stroke(); } },
    bun: g => { for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 0.42, -1.3, 0.2, 0.6, s * 0.18, 0, TAU); g.fill(); g.stroke(); } },
    ant: g => { for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 0.25, -0.8); g.quadraticCurveTo(s * 0.3, -1.4, s * 0.62, -1.5); g.stroke(); g.beginPath(); g.arc(s * 0.66, -1.5, 0.14, 0, TAU); g.fill(); g.stroke(); } },
    fin: g => { g.beginPath(); g.moveTo(-0.3, -0.8); g.quadraticCurveTo(0, -1.8, 0.5, -1.55); g.quadraticCurveTo(0.2, -1.2, 0.35, -0.75); g.closePath(); g.fill(); g.stroke(); },
    round: g => { for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 0.72, -0.8, 0.34, 0, TAU); g.fill(); g.stroke(); } }
  };

  // x, y is the middle of the body, r its radius in pixels.
  LAB.critter = function (g, c, x, y, r, o = {}) {
    const sx = o.sx ?? 1, sy = o.sy ?? 1, dir = o.dir ?? 0, col = o.flash ? '#ffffff' : c.col || '#c9a27a';
    g.save(); g.globalAlpha *= o.alpha ?? 1;
    if (!o.flat) { g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(x, y + r * 0.95 + (o.lift || 0), r * 0.95, r * 0.3, 0, 0, TAU); g.fill(); }
    g.translate(x, y + r); g.scale(sx, sy); g.translate(0, -r); g.rotate(o.rot || 0);
    if (c.em) {
      drawEm(g, c.em, 0, 0, r * 1.95);
      if (o.flash) { g.globalAlpha *= 0.75; g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, r * 0.95, 0, TAU); g.fill(); g.globalAlpha /= 0.75; }
      eyes(g, r, 0, c.eyeY ?? 0.12, dir, o);
    } else {
      g.save(); g.scale(r, r); g.lineWidth = 0.13; g.lineJoin = 'round'; g.strokeStyle = o.flash ? '#fff' : shade(col, -0.45);
      g.fillStyle = o.flash ? '#fff' : shade(col, -0.12); if (c.ear) EAR[c.ear](g);
      g.fillStyle = col; SH[c.shape || 'ball'](g); g.fill();
      if (!o.flash) { g.save(); g.clip(); g.fillStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.ellipse(-0.35, -0.75, 0.9, 0.5, -0.4, 0, TAU); g.fill(); g.fillStyle = 'rgba(0,0,0,.1)'; g.beginPath(); g.ellipse(0.2, 1.05, 1.3, 0.5, 0, 0, TAU); g.fill(); g.restore(); }
      SH[c.shape || 'ball'](g); g.stroke(); g.restore();
      const a = c.abs || [], ey = c.shape === 'tri' || c.shape === 'drop' ? -0.12 : -0.3;
      eyes(g, r, 0, ey, dir, o);
      const by = ey + 0.68, es = a.length > 2 ? 0.6 : a.length > 1 ? 0.72 : 0.86;
      a.forEach((k, i) => drawEm(g, LAB.AB[k].em, (i - (a.length - 1) / 2) * r * (a.length > 2 ? 0.56 : 0.72), by * r, r * es));
    }
    g.restore();
  };
  function eyes(g, r, x, y, dir, o) {
    const shut = o.blink || o.sleep;
    for (const s of [-1, 1]) {
      const ex = (x + s * 0.32) * r, ey = y * r;
      if (shut) { g.strokeStyle = '#1b1b26'; g.lineWidth = Math.max(1.5, r * 0.09); g.lineCap = 'round'; g.beginPath(); g.arc(ex, ey - r * 0.05, r * 0.15, 0.25, Math.PI - 0.25); g.stroke(); continue; }
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(ex, ey, r * 0.2, r * 0.23, 0, 0, TAU); g.fill();
      g.fillStyle = '#1b1b26'; g.beginPath(); g.arc(ex, ey + dir * r * 0.07, r * 0.12, 0, TAU); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(ex - r * 0.04, ey - r * 0.05 + dir * r * 0.07, r * 0.045, 0, TAU); g.fill();
    }
    if (o.angry) { g.strokeStyle = '#1b1b26'; g.lineWidth = r * 0.1; g.lineCap = 'round'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * r * 0.52, (y - 0.38) * r); g.lineTo(s * r * 0.14, (y - 0.24) * r); g.stroke(); } }
  }

  const KC = { hit: '#ffffff', crit: '#ffd23f', poison: '#c77dff', thorn: '#8fd14f', arc: '#ffe66d', boom: '#ff9f43', slam: '#ffb86b', field: '#ff8a5c' };
  const FONT = '"SF Pro Rounded",ui-rounded,system-ui,-apple-system,"Segoe UI",sans-serif';

  class Stage {
    constructor(canvas) {
      this.cv = canvas; this.g = canvas.getContext('2d'); this.v = new Map(); this.parts = []; this.floats = []; this.fx = [];
      this.time = 0; this.shake = 0; this.freeze = 0; this.slowmo = 0; this.speed = 1; this.b = null;
      this.benchN = 0; this.benchRows = 1; this.reset();
      this.bind(); new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
      let last = performance.now();
      const loop = now => { const dt = Math.min(0.05, (now - last) / 1000); last = now; requestAnimationFrame(loop); if (this.on) { this.update(dt); this.draw(); } };
      requestAnimationFrame(loop);
    }
    reset() {
      this.v.clear(); this.parts.length = this.floats.length = this.fx.length = 0; this.b = null; this.net = null; this.links = null; this.zones = null;
      this.valid = () => true; this.canDrag = () => false; this.onDrop = this.onTap = this.onNet = null; this.locked = false; this.hot = null; this.drag = null;
      this.benchDraw = this.canDrop = this.benchH = null; this.slotDraw = null; this.sel = null; this.finish = null; this.over = null; this.trash = null;
    }
    setup(o) { Object.assign(this, { benchN: 0, benchRows: 1, theme: null }, o); this.resize(); }
    resize() {
      const p = this.cv.parentElement.getBoundingClientRect(), d = Math.min(3, devicePixelRatio || 1);
      if (!p.width || !p.height) return;
      this.w = p.width; this.h = p.height; this.dpr = d;
      this.cv.width = Math.round(p.width * d); this.cv.height = Math.round(p.height * d);
      this.cv.style.width = p.width + 'px'; this.cv.style.height = p.height + 'px';
      const br = this.benchN ? this.benchRows : 0, bh = this.benchH || 1.02;
      this.cell = Math.min((p.width - 12) / 5, (p.height - 8) / (ARENA.H + br * bh + (br ? 0.2 : 0)));
      this.ox = (p.width - 5 * this.cell) / 2;
      const used = (ARENA.H + br * bh + (br ? 0.2 : 0)) * this.cell; this.oy = Math.max(4, (p.height - used) / 2);
      this.benchY = this.oy + (ARENA.H + 0.2) * this.cell; this.benchCell = bh * this.cell;
      const per = br ? Math.ceil(this.benchN / br) : 1; this.benchPer = per;
      this.benchW = Math.min(p.width - 12, Math.max(5 * this.cell, per * this.cell * 0.98)) / per; this.benchX = (p.width - this.benchW * per) / 2;
      for (const v of this.v.values()) this.place(v, true);
    }
    X(x) { return this.ox + x * this.cell; }
    Y(y) { return this.oy + y * this.cell; }
    slotPos(zone, i) {
      if (zone === 'bench') return { x: this.benchX + (i % this.benchPer + 0.5) * this.benchW, y: this.benchY + (Math.floor(i / this.benchPer) + 0.5) * this.benchCell };
      const p = zone === 'foe' ? LAB.foeXY(i) : LAB.mineXY(i); return { x: this.X(p.x), y: this.Y(p.y) };
    }
    hit(px, py) {
      if (this.benchN && py >= this.benchY - 6) {
        const c = Math.floor((px - this.benchX) / this.benchW), r = Math.floor((py - this.benchY) / this.benchCell), i = Math.max(0, r) * this.benchPer + c;
        return c >= 0 && c < this.benchPer && i < this.benchN && r < this.benchRows ? { zone: 'bench', slot: i } : null;
      }
      const x = (px - this.ox) / this.cell, y = (py - this.oy) / this.cell;
      if (x < 0 || x >= 5 || y < 0 || y >= ARENA.H) return null;
      if (y < 3) return { zone: 'foe', slot: Math.floor(y) * 5 + Math.floor(x), x, y };
      if (y >= 3.4) return { zone: 'mine', slot: Math.min(2, Math.floor(y - 3.4)) * 5 + Math.floor(x), x, y };
      return { zone: 'gap', slot: -1, x, y };
    }
    at(zone, slot) { for (const v of this.v.values()) if (v.zone === zone && v.slot === slot && !v.gone) return v; return null; }

    // Tell the stage who stands where. Anything new pops in, anything missing pops out.
    sync(list) {
      const seen = new Set();
      for (const it of list) {
        seen.add(it.c.uid);
        let v = this.v.get(it.c.uid);
        if (!v) { v = { uid: it.c.uid, x: null, s: 0, sx: 1, sy: 1, ph: Math.random() * 6, lx: 0, ly: 0, flash: 0 }; this.v.set(it.c.uid, v); }
        Object.assign(v, { c: it.c, zone: it.zone, slot: it.slot, badge: it.badge, dim: it.dim, ring: it.ring, sleep: it.sleep, pips: it.pips, top: it.top, scale: it.scale || 1, angry: it.angry, hide: false, gone: false, bu: null });
        this.place(v, v.x === null);
        if (it.from) { v.x = it.from.x; v.y = it.from.y; }
      }
      for (const v of this.v.values()) if (!seen.has(v.uid) && !v.gone) { v.gone = true; v.zone = null; }
    }
    place(v, snap) { if (!v.zone) return; const p = this.slotPos(v.zone, v.slot); v.tx = p.x; v.ty = p.y; if (snap) { v.x = p.x; v.y = p.y; } }
    pos(uid) { const v = this.v.get(uid); return v ? { x: v.x, y: v.y } : null; }
    pop(uid, k = 0.45) { const v = this.v.get(uid); if (v) { v.sy = 1 + k; v.sx = 1 - k * 0.6; } }

    // ---------- effects
    burst(x, y, col, n = 12, sp = 160, size = 5) {
      if (this.parts.length > 260) n = Math.min(n, 3);
      for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = sp * (0.4 + Math.random() * 0.8); this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - sp * 0.3, l: 0.35 + Math.random() * 0.35, m: 0.7, col, z: size * (0.5 + Math.random()) }); }
    }
    rain(em, x, y, n = 8, sp = 200) { for (let i = 0; i < n; i++) this.parts.push({ x, y, vx: (Math.random() - 0.5) * sp, vy: -sp * (0.7 + Math.random() * 0.7), l: 0.9, m: 0.9, em, z: 18, grav: 700 }); }
    // Emoji that fly to a point, such as coins going to the purse.
    fly(em, from, to, n = 5, done) { for (let i = 0; i < n; i++) this.fx.push({ k: 'fly', em, x0: from.x, y0: from.y, x1: to.x, y1: to.y, bx: (Math.random() - 0.5) * 110, by: -50 - Math.random() * 50, t: -i * 0.05, d: 0.45, done: i === n - 1 ? done : null }); }
    ringFx(x, y, col, r = 60, d = 0.35, w = 6) { this.fx.push({ k: 'ring', x, y, col, r, t: 0, d, w }); }
    say(x, y, text, col = '#fff', size = 22, life = 0.9) { this.floats.push({ x: clamp(x, 40, this.w - 40), y, text, col, z: size, l: life, m: life, vy: -46 }); }
    bump(v) { this.shake = Math.min(14, this.shake + v); }

    merge(uids, at, done) {
      for (const id of uids) { const v = this.v.get(id); if (v) { v.zone = null; v.merging = true; v.tx = at.x; v.ty = at.y; v.gone = false; } }
      const run = LAB.ui.tok;
      setTimeout(() => {
        if (run !== LAB.ui.tok) return;   // the player left mid-merge
        for (const id of uids) this.v.delete(id);
        this.ringFx(at.x, at.y, '#ffd23f', this.cell * 1.7, 0.5, 10); this.ringFx(at.x, at.y, '#ffffff', this.cell, 0.3, 6);
        this.burst(at.x, at.y, '#ffd23f', 26, 260, 7); this.bump(9); this.freeze = 0.05; LAB.sfx?.('merge'); done && done();
      }, 330);
    }

    // ---------- battle playback
    play(b) {
      this.b = b; this.locked = true; this.endT = 0; this.slowmo = 0; this.acc = 0; this.sel = null; this.combo = 0;
      for (const v of this.v.values()) if (v.zone === 'foe' || v.zone === 'mine') v.bu = null;
      for (const u of b.u) { const v = this.v.get(u.c.uid); if (v) { v.bu = u; v.hpShown = u.hp / u.max; } }
      for (const e of b.ev) this.event(e); b.ev.length = 0;
      return new Promise(r => { this.finish = r; });
    }
    vu(u) {
      let v = this.v.get(u.c.uid);
      if (!v) { v = { uid: u.c.uid, c: u.c, x: this.X(u.x), y: this.Y(u.y), s: 0.2, sx: 1, sy: 1, ph: Math.random() * 6, lx: 0, ly: 0, flash: 0, zone: null, scale: 1, bu: u, hpShown: 1 }; this.v.set(u.c.uid, v); }
      return v;
    }
    event(e) {
      const X = x => this.X(x), Y = y => this.Y(y), C = this.cell;
      switch (e.t) {
        case 'hit': {
          const v = this.vu(e.b), k = e.d / e.b.max; if (e.kind !== 'poison' && e.kind !== 'thorn' && e.kind !== 'field') v.flash = 0.05;
          if (e.kind !== 'poison') { v.sx = 1.22; v.sy = 0.8; }
          const x = v.x + (Math.random() - 0.5) * 16, y = v.y - C * 0.35;
          if (e.d >= 1.5 && (e.kind !== 'thorn' && e.kind !== 'poison' || Math.random() < 0.45)) this.say(x, y, e.blocked ? '🛡' : Math.round(e.d), KC[e.kind] || '#fff', e.kind === 'crit' ? 26 : e.kind === 'poison' ? 13 : clamp(13 + k * 40, 14, 24), 0.6);
          if (e.kind !== 'poison') this.burst(v.x, v.y, KC[e.kind] || '#fff', e.kind === 'crit' ? 8 : 3, 130, 4);
          if (e.kind === 'crit') { this.bump(3); LAB.sfx?.('crit'); } else if (e.kind !== 'poison') { this.bump(k > 0.2 ? 2 : 0.4); LAB.sfx?.('hit'); }
          break;
        }
        case 'swing': { const a = this.vu(e.a), dx = e.b.x - e.a.x, dy = e.b.y - e.a.y, d = Math.hypot(dx, dy) || 1, f = e.a.range > 1 ? -0.14 : 0.42; a.lx = dx / d * C * f; a.ly = dy / d * C * f; if (e.a.range > 1) { a.sx = 1.15; a.sy = 0.88; } break; }
        case 'die': {
          const v = this.vu(e.u); v.dead = true; v.gone = true; v.s = Math.max(v.s, 1);
          this.burst(v.x, v.y, e.u.c.col || '#f5d58a', 18, 230, 7); this.ringFx(v.x, v.y, '#fff', C * 0.8, 0.28, 7); this.bump(e.u.boss ? 12 : 5); this.freeze = 0.045; LAB.sfx?.('die');
          if (e.u.team) { this.combo++; if (this.combo > 1) this.say(v.x, v.y - C * 0.7, `${this.combo} down`, '#fff', 17, 0.8); }
          break;
        }
        case 'boom': this.ringFx(X(e.x), Y(e.y), '#ff9f43', C * 1.7, 0.35, 16); this.burst(X(e.x), Y(e.y), '#ff9f43', 26, 320, 8); this.bump(9); this.freeze = 0.06; LAB.sfx?.('boom'); break;
        case 'slam': this.ringFx(X(e.x), Y(e.y), '#ffb86b', C * 1.25, 0.28, 9); this.bump(5); break;
        case 'arc': this.fx.push({ k: 'arc', x0: X(e.x1), y0: Y(e.y1), x1: X(e.x2), y1: Y(e.y2), t: 0, d: 0.16 }); break;
        case 'freeze': { const v = this.vu(e.u); this.say(v.x, v.y - C * 0.5, '❄️', '#fff', 22, 0.7); this.ringFx(v.x, v.y, '#9be7ff', C * 0.6, 0.3); break; }
        case 'heal': { if (e.d < 2) break; const v = this.vu(e.u); this.say(v.x, v.y - C * 0.4, '+' + Math.round(e.d), '#7dff9b', 14, 0.6); break; }
        case 'mend': this.fly('💚', this.vu(e.a), this.vu(e.b), 1); break;
        case 'ward': { const v = this.vu(e.u); this.ringFx(v.x, v.y, '#9be7ff', C * 0.55, 0.45, 5); break; }
        case 'rally': { const v = this.vu(e.u); this.ringFx(v.x, v.y, '#ffd23f', C * 0.55, 0.45, 4); break; }
        case 'reap': { const v = this.vu(e.u); this.say(v.x, v.y - C * 0.3, '🪓', '#fff', 30, 0.6); break; }
        case 'rebirth': { const v = this.vu(e.u); this.ringFx(v.x, v.y, '#fff3b0', C, 0.45, 9); this.say(v.x, v.y - C * 0.5, '🐣', '#fff', 28, 0.9); v.sy = 0.2; break; }
        case 'miss': { const v = this.vu(e.u); this.say(v.x, v.y - C * 0.4, 'miss', '#dfe6ee', 13, 0.5); v.lx = (Math.random() < 0.5 ? -1 : 1) * C * 0.35; break; }
        case 'land': { const v = this.vu(e.u); v.sx = 1.4; v.sy = 0.6; this.ringFx(v.x, v.y, '#fff', C * 0.5, 0.2, 5); break; }
        case 'leap': this.vu(e.u).sy = 1.4; break;
        case 'spawn': this.vu(e.u); break;
        case 'caught': { const v = this.vu(e.u); this.say(v.x, v.y - C * 0.6, e.main ? 'CAUGHT!' : '+1', '#fff27a', e.main ? 32 : 24, 1.4); this.ringFx(X(this.net.x), Y(this.net.y), '#fff27a', C * 1.5, 0.5, 12); this.rain('✨', v.x, v.y, 8); this.freeze = 0.12; this.bump(8); if (this.net) this.net.snap = 1; LAB.sfx?.('win'); break; }
        case 'slip': if (e.main) { const v = this.vu(e.u); this.say(v.x, v.y - C * 0.6, 'Got away', '#ffb3b3', 20, 1.2); } break;
      }
    }
    update(dt) {
      this.time += dt; const C = this.cell;
      if (this.b) {
        if (this.freeze > 0) { this.freeze -= dt; }
        else {
          const slow = this.slowmo > 0 ? 0.3 : 1; if (this.slowmo > 0) this.slowmo -= dt;
          this.acc += dt * this.speed * slow;
          while (this.acc >= ARENA.DT && !this.b.over) { this.acc -= ARENA.DT; this.b.step(); for (const e of this.b.ev) this.event(e); this.b.ev.length = 0; if (this.b.over) this.slowmo = 0.45; if (this.freeze > 0) break; }
          if (this.b.over) { this.endT += dt; if (this.endT > 0.85 && this.finish) { const f = this.finish; this.finish = null; f(this.b); } }
        }
      } else this.freeze = Math.max(0, this.freeze - dt);
      for (const v of this.v.values()) {
        if (v.drag) { v.x = lerp(v.x, v.dx, 1 - Math.pow(1e-9, dt)); v.y = lerp(v.y, v.dy, 1 - Math.pow(1e-9, dt)); }
        else if (v.bu && !v.dead) {
          const u = v.bu; v.x = lerp(v.x, this.X(u.x), 1 - Math.pow(1e-7, dt)); v.y = lerp(v.y, this.Y(u.y), 1 - Math.pow(1e-7, dt));
          v.hop = u.leap ? Math.sin(Math.min(1, u.leap.t) * Math.PI) * C * 0.8 : 0; v.hpShown = lerp(v.hpShown ?? 1, u.hp / u.max, 1 - Math.pow(1e-3, dt));
        } else if (v.tx != null && !v.dead) { const k = 1 - Math.pow(v.merging ? 1e-5 : 1e-6, dt); v.x = lerp(v.x, v.tx, k); v.y = lerp(v.y, v.ty, k); v.hop = 0; }
        const rs = 1 - Math.pow(1e-4, dt); v.sx = lerp(v.sx, 1, rs); v.sy = lerp(v.sy, 1, rs); v.lx = lerp(v.lx, 0, rs); v.ly = lerp(v.ly, 0, rs); v.flash -= dt;
        v.s = lerp(v.s, v.gone ? 0 : 1, 1 - Math.pow(v.gone ? 1e-6 : 1e-5, dt));
        if (v.gone && v.s < 0.04) this.v.delete(v.uid);
      }
      for (const p of this.parts) { p.l -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.grav || 420) * dt; p.vx *= 1 - 2 * dt; }
      for (const f of this.floats) { f.l -= dt; f.y += f.vy * dt; f.vy *= 1 - 3 * dt; }
      for (const f of this.fx) { f.t += dt; if (f.t >= f.d && f.done) { const d = f.done; f.done = null; d(); } }
      this.parts = this.parts.filter(p => p.l > 0); this.floats = this.floats.filter(f => f.l > 0); this.fx = this.fx.filter(f => f.t < f.d);
      this.shake = Math.max(0, this.shake - dt * 40 - this.shake * dt * 5);
      if (this.net && this.net.snap > 0) this.net.snap = Math.max(0, this.net.snap - dt * 1.5);
    }
    draw() {
      const g = this.g, C = this.cell, T = this.theme; if (!C || !T) return;
      g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.clearRect(0, 0, this.w, this.h);
      g.save(); if (this.shake > 0.3) g.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
      const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
      rr(this.ox - 4, this.oy - 2, 5 * C + 8, ARENA.H * C + 4, 18); g.fillStyle = T.a; g.fill(); g.save(); g.clip();
      g.fillStyle = T.foe; g.fillRect(this.ox - 4, this.oy - 2, 5 * C + 8, 3.2 * C);
      const fight = !!this.b;
      for (let i = 0; i < 15; i++) {
        const f = LAB.foeXY(i), m = LAB.mineXY(i), s = C * 0.92;
        if ((i % 5 + Math.floor(i / 5)) % 2 === 0) { g.fillStyle = 'rgba(255,255,255,.045)'; g.fillRect(this.X(f.x) - C / 2, this.Y(f.y) - C / 2, C, C); }
        if (this.valid(i)) {
          rr(this.X(m.x) - s / 2, this.Y(m.y) - s / 2, s, s, 12); g.fillStyle = T.cell; g.globalAlpha = fight ? 0.35 : 1; g.fill(); g.globalAlpha = 1;
          if (this.slotDraw && !fight) this.slotDraw(g, i, this.X(m.x), this.Y(m.y), C);
        }
      }
      if (this.zones) this.zones(g, this);
      g.restore();
      if (this.benchN && !fight) for (let i = 0; i < this.benchN; i++) { const p = this.slotPos('bench', i); rr(p.x - this.benchW * 0.47, p.y - this.benchCell * 0.47, this.benchW * 0.94, this.benchCell * 0.94, 12); g.fillStyle = T.bench; g.fill(); if (this.benchDraw) this.benchDraw(g, i, p.x, p.y, this.benchW, this.benchCell); }
      if (this.hot && this.hot.slot >= 0) { const p = this.slotPos(this.hot.zone, this.hot.slot), bw = this.hot.zone === 'bench' ? this.benchW : C, bh = this.hot.zone === 'bench' ? this.benchCell : C; rr(p.x - bw * 0.46, p.y - bh * 0.46, bw * 0.92, bh * 0.92, 12); g.fillStyle = 'rgba(255,255,255,.28)'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); }
      if (this.links && !fight) for (const l of this.links()) { const a = this.slotPos('mine', l.a), b = this.slotPos('mine', l.b); drawEm(g, l.em, lerp(a.x, b.x, 0.5) + (l.dx || 0), lerp(a.y, b.y, 0.5) + (l.dy || 0), C * 0.25); }
      if (this.net) this.drawNet(g, C);
      const vs = [...this.v.values()].sort((a, b) => (a.drag ? 1 : 0) - (b.drag ? 1 : 0) || a.y - b.y);
      for (const v of vs) this.drawView(g, v, C);
      if (this.b) for (const s of this.b.shots) {
        const x = this.X(s.x), y = this.Y(s.y), dx = s.b.x - s.x, dy = s.b.y - s.y, d = Math.hypot(dx, dy) || 1, c = s.a.c.shot || s.a.c.col || '#ffd23f';
        g.strokeStyle = c; g.lineWidth = 7; g.lineCap = 'round'; g.globalAlpha = 0.35; g.beginPath(); g.moveTo(x, y); g.lineTo(x - dx / d * 20, y - dy / d * 20); g.stroke(); g.globalAlpha = 1;
        g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 5.5, 0, TAU); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x, y, 3.6, 0, TAU); g.fill();
      }
      for (const f of this.fx) {
        if (f.t < 0) continue; const k = f.t / f.d;
        if (f.k === 'ring') { g.globalAlpha = 1 - k; g.strokeStyle = f.col; g.lineWidth = f.w * (1 - k) + 1; g.beginPath(); g.arc(f.x, f.y, f.r * (1 - Math.pow(1 - k, 3)), 0, TAU); g.stroke(); }
        else if (f.k === 'arc') { g.globalAlpha = 1 - k * 0.5; g.strokeStyle = '#ffe66d'; g.lineWidth = 4; g.beginPath(); g.moveTo(f.x0, f.y0); for (let i = 1; i < 5; i++) g.lineTo(lerp(f.x0, f.x1, i / 5) + (Math.random() - 0.5) * 16, lerp(f.y0, f.y1, i / 5) + (Math.random() - 0.5) * 16); g.lineTo(f.x1, f.y1); g.stroke(); }
        else if (f.k === 'fly') { const e = k * k * (3 - 2 * k), m = Math.sin(k * Math.PI); drawEm(g, f.em, lerp(f.x0, f.x1, e) + f.bx * m, lerp(f.y0, f.y1, e) + f.by * m, 22); }
        g.globalAlpha = 1;
      }
      for (const p of this.parts) { g.globalAlpha = clamp(p.l / p.m * 1.5, 0, 1); if (p.em) drawEm(g, p.em, p.x, p.y, p.z); else { g.fillStyle = p.col; const z = p.z * clamp(p.l / p.m + 0.2, 0, 1); g.fillRect(p.x - z / 2, p.y - z / 2, z, z); } }
      g.globalAlpha = 1; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      for (const f of this.floats) { const k = f.l / f.m, z = f.z * (k > 0.8 ? 1 + (k - 0.8) * 2.5 : 1); g.globalAlpha = clamp(k * 2.2, 0, 1); g.font = `800 ${z}px ${FONT}`; g.lineWidth = z * 0.24; g.strokeStyle = 'rgba(20,16,28,.75)'; g.strokeText(f.text, f.x, f.y); g.fillStyle = f.col; g.fillText(f.text, f.x, f.y); }
      g.globalAlpha = 1; g.restore();
    }
    drawNet(g, C) {
      const n = this.net, x = this.X(n.x), y = this.Y(n.y), r = n.r * C * (1 - (n.snap || 0) * 0.35), live = !!this.b;
      g.save(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = `rgba(255,242,122,${live ? 0.16 : 0.2})`; g.fill(); g.clip();
      g.strokeStyle = 'rgba(255,242,122,.45)'; g.lineWidth = 1.5; for (let i = -6; i <= 6; i++) { g.beginPath(); g.moveTo(x + i * 16 - r, y - r); g.lineTo(x + i * 16 + r, y + r); g.moveTo(x + i * 16 + r, y - r); g.lineTo(x + i * 16 - r, y + r); g.stroke(); } g.restore();
      g.strokeStyle = '#fff27a'; g.lineWidth = 3.5; g.setLineDash([10, 7]); g.lineDashOffset = -this.time * 18; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); g.setLineDash([]);
      if (!live) { g.fillStyle = '#fff27a'; g.beginPath(); g.arc(x, y - r, 14, 0, TAU); g.fill(); drawEm(g, '🥅', x, y - r, 17); }
    }
    drawView(g, v, C) {
      if (this.b && v.zone === 'bench' && !v.bu) return;
      const u = v.bu, c = v.c, team = u ? u.team : v.zone === 'foe' ? 1 : 0;
      let r = (u ? u.r : c.r * (1 + 0.14 * (c.lv - 1))) * C * v.scale * Math.max(0.01, v.s);
      if (v.zone === 'bench' && !u) r = Math.min(r, this.benchCell * 0.33);
      const bob = v.dead ? 0 : Math.sin(this.time * (u ? 9 : 3) + v.ph), x = v.x + v.lx, y = v.y + v.ly - (v.hop || 0) + (v.pips || v.badge ? -C * 0.08 : 0);
      const stun = u && u.stun > 0;
      if (v.zone !== 'bench' || u) { g.fillStyle = team ? 'rgba(255,70,70,.32)' : 'rgba(90,190,255,.3)'; g.beginPath(); g.ellipse(x, y + r * 0.95 + (v.hop || 0), r * 1.15, r * 0.42, 0, 0, TAU); g.fill(); }
      if (v.ring || this.sel === v.uid) { g.strokeStyle = this.sel === v.uid ? '#fff' : v.ring; g.lineWidth = 3.5; g.beginPath(); g.arc(x, y, Math.max(0, r * 1.35 + Math.sin(this.time * 6) * 2), 0, TAU); g.stroke(); }
      LAB.critter(g, c, x, y, r * (v.drag ? 1.18 : 1), {
        sx: v.sx * (1 - bob * 0.02), sy: v.sy * (1 + bob * 0.03), dir: team ? 1 : -1, flash: v.flash > 0, lift: v.hop || 0, alpha: v.dim ? 0.45 : 1,
        blink: stun || (this.time * 0.7 + v.ph) % 3 < 0.1, sleep: v.sleep, angry: v.angry || c.boss, rot: v.dead ? (1 - v.s) * 2 : u && u.fren > 0.6 ? Math.sin(this.time * 40) * 0.06 : 0
      });
      if (stun || (u && u.slow > 0)) { g.globalAlpha = stun ? 0.5 : 0.22; g.fillStyle = '#9be7ff'; g.beginPath(); g.arc(x, y, r * 1.05, 0, TAU); g.fill(); g.globalAlpha = 1; }
      if (u && u.pois > 0 && !v.dead && Math.random() < 0.12) this.parts.push({ x: x + (Math.random() - 0.5) * r, y: y - r * 0.5, vx: 0, vy: -40, l: 0.4, m: 0.4, col: '#c77dff', z: 6, grav: 0 });
      if (v.dead) return;
      const frac = u ? v.hpShown : c.hpFrac;
      if (u || (frac != null && frac < 0.999)) {
        const w = r * 1.9, h = u && u.boss ? 9 : 6, bx = x - w / 2, by = y - r * (c.ear ? 1.75 : 1.42) - h;
        g.fillStyle = 'rgba(18,16,28,.7)'; g.fillRect(bx - 1.5, by - 1.5, w + 3, h + 3); g.fillStyle = team ? '#ff5b5b' : '#5be37d'; g.fillRect(bx, by, w * clamp(frac, 0, 1), h);
        if (u && u.shield > 0) { g.fillStyle = '#c9f2ff'; g.fillRect(bx, by - 1, w * Math.min(1, u.shield / u.max), 3.5); }
      }
      const st = c.stars ?? c.lv - 1;
      if (st > 0 && !c.mini) { g.font = `800 ${Math.max(11, C * 0.21)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 4; g.strokeStyle = 'rgba(20,16,28,.8)'; const s = st > 4 ? '★' + st : '★'.repeat(st); g.strokeText(s, x, y + r * 1.08); g.fillStyle = '#ffd23f'; g.fillText(s, x, y + r * 1.08); }
      if (!u && v.top) drawEm(g, v.top, x + r * 0.85, y - r * 0.95, C * 0.32);
      if (!u && v.pips) { const [n, m, col] = v.pips, pw = Math.min(11, this.benchW / (m + 1)); for (let i = 0; i < m; i++) { g.fillStyle = i < n ? col : 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(x + (i - (m - 1) / 2) * pw, y + r * 1.42, 4, 0, TAU); g.fill(); } }
      if (!u && v.badge) { g.font = `800 ${Math.max(12, C * 0.2)}px ${FONT}`; const tw = g.measureText(v.badge).width + 12, by = y + r * 1.28; g.fillStyle = 'rgba(18,16,28,.82)'; g.beginPath(); g.moveTo(x - tw / 2 + 9, by - 9); g.arcTo(x + tw / 2, by - 9, x + tw / 2, by + 9, 9); g.arcTo(x + tw / 2, by + 9, x - tw / 2, by + 9, 9); g.arcTo(x - tw / 2, by + 9, x - tw / 2, by - 9, 9); g.arcTo(x - tw / 2, by - 9, x + tw / 2, by - 9, 9); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(v.badge, x, by + 0.5); }
    }

    // ---------- one-thumb input: tap anything, or drag creatures and the net
    bind() {
      const cv = this.cv; let id = null, sx = 0, sy = 0, v = null, net = false, moved = false;
      const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      cv.addEventListener('pointerdown', e => {
        if (id !== null) return; id = e.pointerId; try { cv.setPointerCapture(id); } catch (_) {}
        [sx, sy] = at(e); moved = false; v = null; net = false; if (this.locked) return;
        const n = this.net;
        if (n && !n.fixed && Math.hypot(sx - this.X(n.x), sy - (this.Y(n.y) - n.r * this.cell)) < 24) { net = true; return; }
        const h = this.hit(sx, sy); v = h && this.at(h.zone, h.slot);
        if (!v && n && !n.fixed && Math.hypot(sx - this.X(n.x), sy - this.Y(n.y)) < n.r * this.cell) net = true;
        if (v) { v.sx = 1.12; v.sy = 0.88; }
      });
      cv.addEventListener('pointermove', e => {
        if (e.pointerId !== id || this.locked) return; const [x, y] = at(e);
        if (!moved && Math.hypot(x - sx, y - sy) < 9) return;
        if (net) { moved = true; this.onNet && this.onNet((x - this.ox) / this.cell, (y - this.oy) / this.cell, false); return; }
        if (v && (moved || this.canDrag(v))) {
          moved = true; v.drag = true; this.drag = v; v.dx = x; v.dy = y - this.cell * 0.45;
          const h = this.hit(v.dx, v.dy + this.cell * 0.2); this.hot = h && (this.canDrop ? this.canDrop(v, h) : h.zone !== 'foe') ? h : null;
        }
      });
      const up = e => {
        if (e.pointerId !== id) return; id = null; const hot = this.hot; this.hot = null;
        if (v) v.drag = false; this.drag = null;
        if (this.locked) return;
        if (net && moved) { this.onNet && this.onNet(null, null, true); return; }
        if (moved && v) { if (e.type === 'pointerup' && hot && this.onDrop) this.onDrop(v, hot); return; }
        if (e.type === 'pointerup' && !moved) { const h = this.hit(sx, sy); if (h && this.onTap) this.onTap(h, this.at(h.zone, h.slot)); }
      };
      cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    }
  }
  LAB.Stage = Stage; LAB.drawEm = drawEm;
})();
