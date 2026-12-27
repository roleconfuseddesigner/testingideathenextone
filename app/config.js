// Everything you are likely to change lives here.
window.EMBERS = {
  // Apps on the home screen. Keep it to four or fewer: the short list is the point.
  // To find an app's id: ares-install --device tv --list
  apps: [
    { name: 'Netflix', id: 'netflix' },
    { name: 'YouTube', id: 'youtube.leanback.v4' },
    { name: 'Apple TV', id: 'com.apple.appletv' },
    { name: 'HDMI 1', id: 'com.webos.app.hdmi1' }
  ],

  // Any direct audio stream (MP3, AAC or HLS). If it fails, Embers plays its own built-in loop.
  // Set to '' to always use the built-in loop, which needs no internet.
  stream: 'https://ice1.somafm.com/fluid-128-mp3',

  // Seconds without a button press before the words fade and only the fire is left.
  restAfter: 45
};
