// The automatic battle. Pure simulation: it knows nothing about drawing.
// It pushes events that the stage turns into movement, numbers and sparks.
(function () {
  const DT = 1 / 30, HEAT = 15, CAP = 34;
  const W = 5, H = 6.4;
  LAB.ARENA = { W, H, DT };
  // Board cells: 5 columns, 3 rows a side. Your row 0 is the front. Their row 2 is the front.
  LAB.mineXY = i => ({ x: (i % 5) + 0.5, y: 3.9 + Math.floor(i / 5) });
  LAB.foeXY = i => ({ x: (i % 5) + 0.5, y: 0.5 + Math.floor(i / 5) });

  class Battle {
    // mine and foes are lists of { c: creature, i: cell }
    constructor(mine, foes, o = {}) {
      this.rng = LAB.rng(o.seed ?? LAB.seed());
      this.o = o; this.t = 0; this.heat = 1; this.over = false; this.win = false;
      this.u = []; this.shots = []; this.ev = []; this.caught = []; this.slipped = [];
      this.nid = 1; this.quiet = !!o.quiet;
      this.field = o.field || {};
      for (const m of mine) { const p = LAB.mineXY(m.i); this.add(m.c, 0, p.x, p.y); }
      for (const f of foes) { const p = LAB.foeXY(f.i); this.add(f.c, 1, p.x, p.y); }
      this.n0 = [mine.length, foes.length];
      this.foeMax = this.u.filter(u => u.team).reduce((a, u) => a + u.max, 0);
      this.firstLoss = 0; this.selfThorn = 0; this.poisonIn = 0; this.foeHeal = 0; this.dealt = 0;
      for (const u of this.u.slice()) this.begin(u);
    }
    emit(e) { if (!this.quiet) this.ev.push(e); }
    add(c, team, x, y) {
      const F = this.field, t = c.tmp || {};
      const max = 1.28 * c.hp * c.hpM * LAB.LVH[c.lv] * (t.hp || 1);   // 1.28 sets the pace: most fights land between 8 and 18 seconds
      const u = {
        id: this.nid++, c, team, x, y, r: c.r * (1 + 0.14 * (c.lv - 1)), max, hp: max * (team ? 1 : (c.hpFrac ?? 1)),
        atk: c.atk * c.atkM * LAB.LVA[c.lv] * (t.atk || 1), rate: c.rate * c.rateM * (t.rate || 1) * (F.rate || 1),
        range: c.range > 1 ? c.range * (F.range || 1) : c.range, spd: c.spd * (F.spd || 1),
        ab: {}, cd: 0.25 + this.rng() * 0.35, tgt: null, shield: 0, slow: 0, stun: 0, chill: 0, pois: 0, poisT: 0, poisBy: null,
        fren: 0, hits: 0, tick: 1 + this.rng(), dead: false, reborn: false, first: true, leapCd: 0, leap: null,
        dmg: 0, taken: 0, healed: 0, diedAt: 0, mini: !!c.mini, boss: !!c.boss, dodge: c.dodge || 0, multi: c.multi || 1
      };
      // Flat effects follow the creature's level, so poison never goes out of date.
      u.pw = c.atkM * LAB.LVA[c.lv] * (t.atk || 1);
      for (const a of c.abs) u.ab[a] = 1;
      this.u.push(u);
      return u;
    }
    mates(u) { return this.u.filter(v => v.team === u.team && !v.dead); }
    enemies(u) { return this.u.filter(v => v.team !== u.team && !v.dead); }
    begin(u) {
      if (u.ab.ward) for (const m of this.mates(u)) if (Math.hypot(m.x - u.x, m.y - u.y) < 1.6) {
        m.shield += u.max * (m === u ? 0.22 : 0.18); this.emit({ t: 'ward', u: m });
      }
      if (u.ab.rally) for (const m of this.mates(u)) { m.rate *= m === u ? 1.1 : 1 + 0.2 + 0.08 * (u.c.lv - 1); this.emit({ t: 'rally', u: m }); }
      if (u.ab.leap) u.leapCd = 0.35;
    }
    near(u, list) {
      let b = null, bd = 1e9;
      for (const v of list) { const d = (v.x - u.x) ** 2 + (v.y - u.y) ** 2 - (v.c.taunt ? 2 : 0); if (d < bd) { bd = d; b = v; } }
      return b;
    }
    heal(u, amt, by) {
      if (u.dead) return;
      amt *= (this.field.heal ?? 1) / this.heat;
      const h = Math.min(amt, u.max - u.hp);
      if (h <= 0) return;
      u.hp += h; if (by) by.healed += h; if (u.team) this.foeHeal += h;
      this.emit({ t: 'heal', u, d: h });
    }
    hurt(a, t, d, kind) {
      if (t.dead || t.bang || d <= 0) return;
      d *= this.heat;
      if (t.team === 0 && kind === 'thorn') this.selfThorn += d;
      if (t.team === 0 && kind === 'poison') this.poisonIn += d;
      const s = Math.min(t.shield, d); t.shield -= s;
      const loss = Math.min(t.hp, d - s);
      t.hp -= d - s; t.taken += loss;
      if (a) a.dmg += loss + s;
      if (t.team) this.dealt += loss;
      this.emit({ t: 'hit', a, b: t, d, kind, blocked: s >= d });
      if (a && !a.dead && t.ab.thorns && kind !== 'thorn' && kind !== 'poison' && kind !== 'boom' && kind !== 'field')
        this.hurt(t, a, t.max * 0.022 + d * 0.15, 'thorn');
      if (t.hp > 0 && a && a.ab.reap && t.hp < t.max * (t.boss ? 0.07 : 0.2)) { this.emit({ t: 'reap', u: t }); t.hp = 0; }
      if (t.hp <= 0) this.kill(t, a);
    }
    procs(a, t, d) {
      if (a.ab.leech) this.heal(a, d * 0.4, a);
      if (t.dead) return;
      if (a.ab.poison) { t.pois = Math.min(t.pois + 2.6 * a.pw, 40 * a.pw); t.poisT = 4; t.poisBy = a; }
      if (a.ab.frost) {
        t.slow = 1.6;
        if (++t.chill >= (t.boss ? 10 : 5)) { t.chill = 0; t.stun = Math.max(t.stun, 0.9); this.emit({ t: 'freeze', u: t }); }
      }
    }
    strike(a, t) {
      if (t.dead) return;
      if (t.dodge && this.rng() < t.dodge) { this.emit({ t: 'miss', u: t }); return; }
      let d = a.atk * (0.9 + this.rng() * 0.2), kind = 'hit';
      if (this.rng() < 0.15) { d *= 1.9; kind = 'crit'; }
      if (a.ab.leap && a.first) { d *= 2.4; kind = 'crit'; }
      a.first = false; a.hits++;
      if (a.ab.frenzy) a.fren = Math.min(a.fren + 0.09, 1.8);
      if (a.ab.crush && a.hits % 3 === 0) {
        this.emit({ t: 'slam', x: t.x, y: t.y });
        for (const v of this.enemies(a)) {
          const dx = v.x - t.x, dy = v.y - t.y;
          if (Math.hypot(dx, dy) < 1.25 + v.r * 0.5) {
            this.hurt(a, v, d * 1.35, 'slam'); this.procs(a, v, d);
            if (!v.boss) { const n = Math.hypot(v.x - a.x, v.y - a.y) || 1; v.x += (v.x - a.x) / n * 0.35; v.y += (v.y - a.y) / n * 0.35; }
          }
        }
      } else { this.hurt(a, t, d, kind); this.procs(a, t, d); }
      if (a.ab.chain && !a.dead) {
        let from = t; const seen = [t];
        for (let k = 0; k < 2; k++) {
          const n = this.near(from, this.enemies(a).filter(v => !seen.includes(v) && Math.hypot(v.x - from.x, v.y - from.y) < 2.2));
          if (!n) break;
          this.emit({ t: 'arc', x1: from.x, y1: from.y, x2: n.x, y2: n.y });
          this.hurt(a, n, d * 0.45, 'arc'); this.procs(a, n, d * 0.45);
          seen.push(n); from = n;
        }
      }
    }
    kill(t, a) {
      if (t.dead) return;
      if (t.ab.boom) {
        this.emit({ t: 'boom', x: t.x, y: t.y });
        const hit = this.enemies(t).filter(v => Math.hypot(v.x - t.x, v.y - t.y) < 1.7);
        t.bang = true;   // nothing can touch it mid-explosion, so two bombs cannot set each other off forever
        for (const v of hit) this.hurt(t, v, t.max * 0.34, 'boom');
        t.bang = false;
      }
      if (t.ab.rebirth && !t.reborn) {
        t.reborn = true; t.hp = t.max * 0.5; t.stun = 0.5; t.pois = 0; this.emit({ t: 'rebirth', u: t }); return;
      }
      t.dead = true; t.hp = 0; t.diedAt = this.t;
      if (!t.team && !this.firstLoss && !t.mini) this.firstLoss = this.t;
      this.emit({ t: 'die', u: t, by: a });
      const net = this.o.net;
      if (t.team && net && !t.mini && t.c.kind === net.kind) {
        const inside = Math.hypot(t.x - net.x, t.y - net.y) <= net.r;
        if (inside) this.caught.push(t.c);
        else this.slipped.push(t.c);
        this.emit({ t: inside ? 'caught' : 'slip', u: t, main: t.c.uid === net.uid });
      }
      if (t.ab.brood) for (const s of [-1, 1]) {
        const m = LAB.make(t.c, {
          abs: t.c.abs.filter(x => x !== 'brood' && x !== 'rebirth'), mini: true, boss: false, r: t.c.r * 0.68, hpM: t.c.hpM * 0.3, atkM: t.c.atkM * 0.5, kind: t.c.kind, taunt: false
        });
        m.tmp = t.c.tmp;
        const n = this.add(m, t.team, t.x + s * 0.25, t.y); n.leapCd = 0; n.cd = 0.4; n.hp = n.max; this.emit({ t: 'spawn', u: n });
      }
      if (a && !a.dead && a.ab.leap && a.leapCd <= 0) a.leapCd = 0.12;
    }
    step() {
      if (this.over) return;
      const T = this.t += DT, F = this.field;
      if (T > HEAT) this.heat = 1 + (T - HEAT) * 0.2;
      for (const u of this.u) {
        if (u.dead) continue;
        if (u.pois > 0) {
          u.poisT -= DT; u.poisAcc = (u.poisAcc || 0) + DT;
          if (u.poisAcc >= 0.5) { u.poisAcc -= 0.5; this.hurt(u.poisBy, u, u.pois * 0.5 * (F.poison || 1), 'poison'); }
          if (u.poisT <= 0) u.pois = 0;
          if (u.dead) continue;
        }
        if (F.burn) { u.burnAcc = (u.burnAcc || 0) + DT; if (u.burnAcc >= 1 && !(u.c.home === F.id)) { u.burnAcc = 0; this.hurt(null, u, u.max * F.burn, 'field'); if (u.dead) continue; } }
        u.slow -= DT;
        if (u.stun > 0) { u.stun -= DT; continue; }
        if (u.leap) {
          const L = u.leap; L.t += DT / 0.32; const k = Math.min(1, L.t);
          u.x = LAB.lerp(L.x0, L.x1, k); u.y = LAB.lerp(L.y0, L.y1, k);
          if (k >= 1) { u.leap = null; u.cd = 0; this.emit({ t: 'land', u }); }
          continue;
        }
        if (u.ab.leap && u.leapCd > 0) {
          u.leapCd -= DT;
          if (u.leapCd <= 0) {
            const es = this.enemies(u);
            if (es.length) {
              const far = es.reduce((b, v) => (Math.hypot(v.x - u.x, v.y - u.y) > Math.hypot(b.x - u.x, b.y - u.y) ? v : b));
              const side = u.team ? 1 : -1;
              u.leap = { x0: u.x, y0: u.y, x1: LAB.clamp(far.x + (this.rng() - 0.5) * 0.3, 0.3, W - 0.3), y1: LAB.clamp(far.y + side * (far.r + u.r) * 0.8, 0.3, H - 0.3), t: 0 };
              u.tgt = far; u.first = true; u.leapCd = u.hits ? -1 : 0;
              this.emit({ t: 'leap', u });
              continue;
            }
          }
        }
        if (u.ab.mend) {
          u.tick -= DT;
          if (u.tick <= 0) {
            u.tick = 2;
            const w = this.mates(u).reduce((b, v) => (v.hp / v.max < b.hp / b.max ? v : b));
            if (w.hp < w.max * 0.98) { this.emit({ t: 'mend', a: u, b: w }); this.heal(w, u.max * 0.13, u); }
          }
        }
        if (T < 0.35) continue;
        const slow = u.slow > 0 ? 0.68 : 1;
        u.cd -= DT * slow * u.rate * (1 + u.fren);
        const es = this.enemies(u);
        if (!es.length) continue;
        let t = u.tgt;
        const reach = v => u.range + u.r + v.r;
        if (!t || t.dead || Math.hypot(t.x - u.x, t.y - u.y) > reach(t) + 0.15) t = u.tgt = this.near(u, es);
        const dx = t.x - u.x, dy = t.y - u.y, d = Math.hypot(dx, dy) || 0.001;
        if (d <= reach(t)) {
          if (u.cd <= 0) {
            u.cd = 1;
            const ts = [t];
            if (u.multi > 1) for (const v of es.filter(v => v !== t && Math.hypot(v.x - u.x, v.y - u.y) <= reach(v)).slice(0, u.multi - 1)) ts.push(v);
            this.emit({ t: 'swing', a: u, b: t });
            for (const v of ts) {
              if (u.range > 1) this.shots.push({ a: u, b: v, x: u.x, y: u.y, k: 0 });
              else this.strike(u, v);
              if (u.dead) break;
            }
          }
        } else {
          let s = u.spd * slow * DT;
          const n = this.o.net;
          if (n && u.team && u.c.kind === n.kind && Math.hypot(u.x - n.x, u.y - n.y) < n.r) s *= n.sticky ? 0.25 : 0.6;
          u.x += dx / d * s; u.y += dy / d * s;
        }
      }
      // Keep bodies from sitting on top of each other.
      const L = this.u;
      for (let i = 0; i < L.length; i++) {
        const a = L[i]; if (a.dead || a.leap) continue;
        for (let j = i + 1; j < L.length; j++) {
          const b = L[j]; if (b.dead || b.leap) continue;
          const dx = b.x - a.x, dy = b.y - a.y, m = (a.r + b.r) * 0.92, d2 = dx * dx + dy * dy;
          if (d2 < m * m) {
            const d = Math.sqrt(d2) || 0.01, p = (m - d) * 0.25, nx = d2 ? dx / d : 1, ny = d2 ? dy / d : 0;
            const wa = b.r / (a.r + b.r), wb = 1 - wa;
            a.x -= nx * p * 2 * wa; a.y -= ny * p * 2 * wa; b.x += nx * p * 2 * wb; b.y += ny * p * 2 * wb;
          }
        }
        a.x = LAB.clamp(a.x, a.r, W - a.r); a.y = LAB.clamp(a.y, a.r, H - a.r);
      }
      for (const s of this.shots) {
        const dx = s.b.x - s.x, dy = s.b.y - s.y, d = Math.hypot(dx, dy), v = 7 * DT;
        if (d <= v + s.b.r * 0.5) { s.done = true; this.strike(s.a, s.b); }
        else { s.x += dx / d * v; s.y += dy / d * v; }
      }
      this.shots = this.shots.filter(s => !s.done && !s.b.dead);
      let m = 0, f = 0;
      for (const u of this.u) if (!u.dead) { if (u.team) f++; else m++; }
      if (!f || !m || T > CAP) { this.over = true; this.win = !f; this.timeUp = T > CAP; }
    }
    run() { while (!this.over) this.step(); return this; }
    foeLeft() { return this.u.filter(u => u.team && !u.dead).reduce((a, u) => a + u.hp, 0) / this.foeMax; }
    // The main reason for a loss, in one line.
    why() {
      const foes = this.u.filter(u => u.team), mine = this.u.filter(u => !u.team && !u.mini);
      const total = foes.reduce((a, u) => a + u.dmg, 0) || 1, by = {};
      for (const f of foes) by[f.c.name] = (by[f.c.name] || 0) + f.dmg;
      const [top, amt] = Object.entries(by).sort((a, b) => b[1] - a[1])[0], share = amt / total;
      const topU = foes.find(f => f.c.name === top), left = this.foeLeft(), pct = Math.round(left * 100);
      const taken = mine.reduce((a, u) => a + u.taken, 0) || 1, list = [];
      const say = (s, line) => list.push([s, line]);
      if (this.timeUp) say(3, 'You ran out of time. Add more damage.');
      say(left < 0.15 ? 2 : 0, `So close. They had ${Math.max(1, pct)}% health left.`);
      if (this.n0[1] - this.n0[0] >= 2) say(0.7 + 0.25 * (this.n0[1] - this.n0[0]), `Outnumbered, ${this.n0[0]} against ${this.n0[1]}.`);
      if (this.selfThorn / taken > 0.25) say(1.5, 'You hurt yourself on their thorns 🌵.');
      if (this.poisonIn / taken > 0.4) say(1.4, 'Poison ☠️ wore you down. Win faster or add healing.');
      if (this.foeHeal / (this.dealt || 1) > 0.35) say(1.45, 'Their healing 💚 undid your damage. Reach the healer.');
      if (topU.ab.leap && share > 0.25) say(1.5, `${top} 🐾 tore through your back row.`);
      if (share > 0.42) say(0.9 + share, `${top} did ${Math.round(share * 100)}% of the damage. Stop it sooner.`);
      if (this.firstLoss && this.firstLoss < 4) say(1.1, 'Your front fell in seconds. Put something tough there.');
      say(0.5 + left * 0.8, `Not enough damage. They still had ${pct}% health.`);
      return list.sort((a, b) => b[0] - a[0])[0][1];
    }
  }
  LAB.Battle = Battle;

  // Quick forecast: plays the fight a few times out of sight.
  LAB.odds = function (mine, foes, o = {}, n = 12) {
    if (!mine.length) return { win: 0, grab: 0, time: 0 };
    let w = 0, g = 0, t = 0;
    for (let i = 0; i < n; i++) {
      const b = new Battle(mine, foes, Object.assign({}, o, { seed: 1000 + i * 77, quiet: true })).run();
      if (b.win) { w++; if (o.net && b.caught.some(c => c.uid === o.net.uid)) g++; }
      t += b.t;
    }
    return { win: w / n, grab: w ? g / w : 0, time: t / n };
  };
})();
