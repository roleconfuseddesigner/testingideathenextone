(function () {
  'use strict';
  var C = window.EMBERS, root = document.documentElement, body = document.body;
  var list = document.getElementById('list'), note = document.getElementById('note'), clock = document.getElementById('clock');
  var lofi = false, full = false, bluetooth = false, focus = 0, buttons = [], restTimer, noteTimer;
  try { bluetooth = localStorage.getItem('embers.speaker') === 'bluetooth'; } catch (e) {}
  if (TV.real) bluetooth = false; // no switching on the TV yet, so never claim it

  var items = [
    { name: 'Fire', hint: function () { return 'Fill the screen'; }, go: function () { setFull(true); } },
    { name: 'Lofi', live: function () { return lofi; }, go: toggleLofi, hint: function () {
      return (lofi ? 'Playing on ' : 'Play on ') + speaker(); } }
  ].concat(C.apps.map(function (a, i) {
    return { name: a.name, gap: i === 0, hint: function () { return ''; }, go: function () { openApp(a); } };
  })).concat([
    { name: 'Speaker', gap: true, go: changeSpeaker, hint: function () { return TV.real ? 'Choose in TV settings' : bluetooth ? 'Bluetooth' : 'TV'; } }
  ]);

  function speaker() { return TV.real ? 'your chosen speaker' : bluetooth ? 'Bluetooth' : 'TV speakers'; }

  items.forEach(function (it, i) {
    var li = document.createElement('li'), b = document.createElement('button'), w = document.createElement('b'), s = document.createElement('span');
    if (it.gap) li.className = 'gap';
    w.textContent = it.name; b.appendChild(w); b.appendChild(s); li.appendChild(b); list.appendChild(li);
    b.tabIndex = -1;
    b.onmousemove = function () { if (focus !== i) { focus = i; paint(); } };
    b.onclick = function (e) { e.stopPropagation(); if (wake()) return; focus = i; paint(); it.go(); };
    buttons.push(b);
  });

  function paint() {
    items.forEach(function (it, i) {
      var b = buttons[i];
      b.className = (i === focus ? 'on' : '') + (it.live && it.live() ? ' live' : '');
      b.lastChild.textContent = it.hint();
    });
    buttons[focus].focus();
  }
  function say(text, ms) {
    note.textContent = text; note.className = 'show';
    clearTimeout(noteTimer); noteTimer = setTimeout(function () { note.className = ''; }, ms || 4000);
  }

  // Rest: words fade, fire stays. Protects the OLED panel. The first press only wakes the screen.
  function wake() {
    var was = body.classList.contains('rest');
    body.classList.remove('rest');
    clearTimeout(restTimer);
    restTimer = setTimeout(function () { body.classList.add('rest'); }, C.restAfter * 1000);
    return was && !full;
  }

  function setFull(on) {
    full = on; body.classList.toggle('full', on);
    Fire.to(on ? 1 : 0); Sound.fire(on);
    if (on) say('OK for lofi. Back to go home.'); else note.className = '';
    paint();
  }
  function toggleLofi() {
    lofi = !lofi;
    Sound.lofi(lofi, C.stream, function (source) {
      if (source === 'built-in' && C.stream) say('Radio unavailable. Playing the built-in loop.');
    });
    if (full) say(lofi ? 'Lofi on' : 'Lofi off', 2500);
    paint();
  }
  function changeSpeaker() {
    if (TV.real) { TV.launch('com.palm.app.settings', function () { say('Open TV settings, then Sound, then Sound Out.'); }); return; }
    bluetooth = !bluetooth;
    try { localStorage.setItem('embers.speaker', bluetooth ? 'bluetooth' : 'tv'); } catch (e) {}
    say('Preview only. On the TV this switches the real speaker.');
    paint();
  }
  function openApp(a) {
    if (lofi) toggleLofi();
    if (!TV.real) { say('On the TV, this opens ' + a.name + '.'); return; }
    TV.launch(a.id, function () { say(a.name + ' did not open. Is it installed?'); });
  }

  document.addEventListener('keydown', function (e) {
    var k = e.keyCode;
    if ([13, 32, 37, 38, 39, 40, 8, 27, 461, 413, 415, 19].indexOf(k) < 0) return;
    e.preventDefault();
    if (wake() || e.repeat && k === 13) return;
    if (k === 415 || k === 19 || k === 413) { if ((k === 415) !== lofi) toggleLofi(); return; }
    var back = k === 461 || k === 27 || k === 8, ok = k === 13 || k === 32;
    if (full) { if (back) setFull(false); else if (ok) toggleLofi(); return; }
    if (k === 38 && focus > 0) focus--;
    if (k === 40 && focus < items.length - 1) focus++;
    paint();
    if (ok) items[focus].go();
  });
  document.addEventListener('mousemove', function () { if (!full) wake(); });
  document.addEventListener('click', function () { if (full) setFull(false); else wake(); });

  // Leaving for another app: be silent and hand the speakers over.
  document.addEventListener('visibilitychange', function () {
    if (!TV.real) return;
    if (document.hidden) { if (lofi) toggleLofi(); if (full) setFull(false); } else wake();
  });

  function tick() {
    var d = new Date(), m = d.getMinutes();
    clock.textContent = d.getHours() + ':' + (m < 10 ? '0' : '') + m;
    // Nudge the words by a few pixels each minute so nothing sits still on the panel.
    document.getElementById('home').style.transform = 'translate(' + (m % 5 - 2) * 3 + 'px,' + (Math.floor(m / 5) % 5 - 2) * 3 + 'px)';
  }
  function scale() { root.style.fontSize = Math.max(7.6, Math.min(innerWidth / 120, innerHeight / 67.5)) + 'px'; }

  window.addEventListener('resize', scale);
  scale(); tick(); setInterval(tick, 5000);
  TV.keepAwake(function () { return full || lofi; });
  paint(); wake();
})();
