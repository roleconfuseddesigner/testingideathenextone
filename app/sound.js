// Two sounds: the crackle of the fire, and lofi (a radio stream, or a built-in loop when there is none).
(function () {
  'use strict';
  var Ctx = window.AudioContext || window.webkitAudioContext;
  var ctx, noise, crackle, band, timer, step, next, radio, playing = false;
  var EIGHTH = 60 / 72 / 2;
  // Dm9, G13, Cmaj9, Am9 as MIDI notes, bass first
  var CHORDS = [[38, 53, 57, 60, 64], [43, 53, 57, 59, 64], [36, 52, 55, 59, 62], [45, 52, 55, 59, 60]];
  var TUNE = [76, 0, 74, 0, 0, 72, 0, 69, 0, 0, 71, 0, 74, 0, 0, 0, 67, 0, 0, 71, 0, 72, 0, 0, 0, 76, 0, 72, 0, 0, 0, 0];

  function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function gain(c, v, to) { var g = c.createGain(); g.gain.value = v; g.connect(to); return g; }

  function makeNoise(c) {
    var b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  // Low rumble plus short random snaps, built once and looped every 11 seconds.
  function makeCrackle(c) {
    var len = c.sampleRate * 11, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0), low = 0, i, k;
    for (i = 0; i < len; i++) { low = low * .985 + (Math.random() * 2 - 1) * .015; d[i] = low * .8 * Math.min(1, i / 4000, (len - i) / 4000); }
    for (k = 0; k < 95; k++) {
      var at = Math.floor(Math.random() * (len - 4000)), n = 60 + Math.random() * 700, v = Math.pow(Math.random(), 3) * .7 + .03;
      for (i = 0; i < n; i++) d[at + i] += (Math.random() * 2 - 1) * v * Math.pow(1 - i / n, 3);
    }
    return b;
  }

  function tone(c, out, midi, at, dur, vol, type) {
    var o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = hz(midi); o.detune.value = (Math.random() - .5) * 9;
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + .02);
    g.gain.exponentialRampToValueAtTime(vol * .3, at + dur * .5); g.gain.linearRampToValueAtTime(0, at + dur);
    o.connect(g); g.connect(out); o.start(at); o.stop(at + dur + .05);
  }
  function hit(c, out, buf, at, dur, vol, kind, freq) {
    var s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = buf; f.type = kind; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(.0001, at + dur);
    s.connect(f); f.connect(g); g.connect(out); s.start(at, Math.random()); s.stop(at + dur);
  }
  function kick(c, out, at) {
    var o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(115, at); o.frequency.exponentialRampToValueAtTime(42, at + .12);
    g.gain.setValueAtTime(.55, at); g.gain.exponentialRampToValueAtTime(.0001, at + .32);
    o.connect(g); g.connect(out); o.start(at); o.stop(at + .35);
  }

  // One eighth note of music. Off-beats land late, which gives the lazy swing.
  function play(c, out, buf, s, at) {
    var beat = s % 8, chord = CHORDS[Math.floor(s / 8) % 4], i;
    if (s % 2) at += EIGHTH * .22;
    if (beat === 0) {
      tone(c, out, chord[0], at, EIGHTH * 5, .3, 'sine');
      for (i = 1; i < 5; i++) tone(c, out, chord[i], at + i * .018, EIGHTH * 7.6, .075, 'triangle');
    }
    if (beat === 5) tone(c, out, chord[0], at, EIGHTH * 2.5, .2, 'sine');
    if (beat === 0 || beat === 5) kick(c, out, at);
    if (beat === 2 || beat === 6) hit(c, out, buf, at, .16, .16, 'bandpass', 1700);
    hit(c, out, buf, at, .045, beat % 2 ? .025 : .045, 'highpass', 6500);
    var m = TUNE[s % 32];
    if (m && Math.floor(s / 32) % 2) tone(c, out, m, at, EIGHTH * 2.6, .06, 'sine');
  }
  function chain(c, vol) {
    var g = gain(c, vol, c.destination), f = c.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 2900; f.connect(g);
    return { input: f, gain: g };
  }

  function ready() {
    if (!ctx) { ctx = new Ctx(); noise = makeNoise(ctx); }
    if (ctx.state === 'suspended') ctx.resume();
  }
  function builtIn() {
    ready(); if (band) return;
    band = chain(ctx, .8); step = 0; next = ctx.currentTime + .1;
    timer = setInterval(function () {
      while (next < ctx.currentTime + .6) { play(ctx, band.input, noise, step++, next); next += EIGHTH; }
    }, 200);
  }

  window.Sound = {
    // changed() fires when the source settles, so the screen can say what is really playing.
    lofi: function (on, url, changed) {
      playing = on;
      if (radio) { radio.onerror = radio.onplaying = null; radio.pause(); radio.removeAttribute('src'); radio.load(); radio = null; }
      if (timer) { clearInterval(timer); timer = null; }
      if (band) { band.gain.gain.linearRampToValueAtTime(0, ctx.currentTime + .4); band = null; }
      if (!on) return;
      if (!url) { builtIn(); changed('built-in'); return; }
      var r = radio = new Audio(), done = false;
      function fall() { if (done || !playing || radio !== r) return; done = true; r.pause(); radio = null; builtIn(); changed('built-in'); }
      ready(); // unlock audio during the button press, in case the fallback is needed
      r.onerror = fall;
      r.onplaying = function () { if (!done) changed('radio'); };
      r.src = url;
      var p = r.play(); if (p && p['catch']) p['catch'](fall);
      setTimeout(function () { if (r.readyState < 3) fall(); }, 9000);
    },
    fire: function (on) {
      if (on && !crackle) {
        ready();
        var s = ctx.createBufferSource(), g = gain(ctx, 0, ctx.destination);
        s.buffer = makeCrackle(ctx); s.loop = true; s.connect(g); s.start();
        g.gain.linearRampToValueAtTime(.5, ctx.currentTime + 1.5);
        crackle = { s: s, g: g };
      } else if (!on && crackle) {
        crackle.g.gain.setValueAtTime(crackle.g.gain.value, ctx.currentTime);
        crackle.g.gain.linearRampToValueAtTime(0, ctx.currentTime + .8);
        crackle.s.stop(ctx.currentTime + .9); crackle = null;
      }
    },
    // Used by the level check in tests: renders the built-in loop without speakers.
    render: function (seconds) {
      var c = new OfflineAudioContext(1, 44100 * seconds, 44100), out = chain(c, .8), b = makeNoise(c);
      for (var s = 0; s * EIGHTH < seconds - 1; s++) play(c, out.input, b, s, s * EIGHTH + .05);
      return c.startRendering();
    }
  };
})();
