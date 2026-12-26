// The creatures shared by Wild Bench, Creature Ranch and Long Route.
// Shape is role: square = tough, round = brawler, triangle = quick, gem/drop/pill = shoots from the back.
LAB.BEASTS = {
  bramblo:  { name: 'Bramblo',  col: '#6fae4a', shape: 'block', ear: 'horn',  hp: 200, atk: 9,  rate: 0.8, spd: 1.4, r: 0.4,  taunt: true, abs: ['thorns'] },
  gravlet:  { name: 'Gravlet',  col: '#93a3b5', shape: 'block', ear: 'round', hp: 185, atk: 9,  rate: 0.85, spd: 1.4, r: 0.4, taunt: true, abs: ['ward'] },
  boomble:  { name: 'Boomble',  col: '#e2574c', shape: 'ball',  ear: 'fin',   hp: 150, atk: 11, rate: 0.9, spd: 1.9, r: 0.37, abs: ['boom'] },
  nibblin:  { name: 'Nibblin',  col: '#f08cb0', shape: 'ball',  ear: 'round', hp: 118, atk: 12, rate: 1.2, spd: 1.8, r: 0.35, abs: ['leech'] },
  brrlin:   { name: 'Brrlin',   col: '#7cc4ee', shape: 'cloud', ear: null,    hp: 130, atk: 9,  rate: 1.25, spd: 1.7, r: 0.36, abs: ['frost'] },
  thudd:    { name: 'Thudd',    col: '#b98254', shape: 'ball',  ear: 'horn',  hp: 145, atk: 13, rate: 0.95, spd: 1.5, r: 0.4, abs: ['crush'] },
  pounceling: { name: 'Pounceling', col: '#f2913d', shape: 'tri', ear: 'cat', hp: 95,  atk: 15, rate: 1.1, spd: 2.3, r: 0.32, abs: ['leap'] },
  embit:    { name: 'Embit',    col: '#d9483b', shape: 'tri',   ear: 'bun',   hp: 92,  atk: 7.5, rate: 1.6, spd: 2.2, r: 0.31, abs: ['frenzy'] },
  zipkit:   { name: 'Zipkit',   col: '#f0c93a', shape: 'gem',   ear: 'ant',   hp: 75,  atk: 11, rate: 0.9, range: 2.5, spd: 1.6, r: 0.32, abs: ['chain'] },
  gloop:    { name: 'Gloop',    col: '#a06cd5', shape: 'drop',  ear: null,    hp: 82,  atk: 7,  rate: 0.95, range: 2.4, spd: 1.5, r: 0.33, abs: ['poison'] },
  tuftal:   { name: 'Tuftal',   col: '#f3e6cf', shape: 'pill',  ear: 'bun',   hp: 105, atk: 7,  rate: 0.8, range: 2.3, spd: 1.5, r: 0.33, abs: ['mend'], shot: '#7dff9b' },
  squawk:   { name: 'Squawkin', col: '#45b5a4', shape: 'pill',  ear: 'fin',   hp: 90,  atk: 9,  rate: 0.9, range: 2.3, spd: 1.6, r: 0.32, abs: ['rally'] }
};
for (const k in LAB.BEASTS) LAB.BEASTS[k].kind = k;

// Sensible formation: tough ones in front, shooters at the back. front is the row index nearest the enemy.
LAB.formation = function (r, cs, foe) {
  const used = new Set(), out = [], cols = LAB.shuffle(r, [1, 2, 3]).concat(LAB.shuffle(r, [0, 4]));
  const rows = c => (c.range > 1 ? [0, 1, 2] : c.taunt || c.boss ? [2, 1, 0] : c.abs.includes('leap') ? [1, 0, 2] : [2, 1, 0]);
  for (const c of cs.slice().sort((a, b) => (b.boss ? 1 : 0) - (a.boss ? 1 : 0) || b.hp - a.hp)) {
    let cell = -1;
    if (c.boss) cell = 7;
    else for (const row of rows(c)) { for (const col of cols) { const i = (foe ? row : 2 - row) * 5 + col; if (!used.has(i) && !(foe && used.has('b') && [2, 6, 8, 12].includes(i))) { cell = i; break; } } if (cell >= 0) break; }
    if (cell < 0) for (let i = 0; i < 15; i++) if (!used.has(i)) { cell = i; break; }
    used.add(cell); if (c.boss) used.add('b'); out.push({ c, i: cell });
    cols.push(cols.shift());
  }
  return out;
};
