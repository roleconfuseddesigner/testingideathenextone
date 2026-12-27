// The only file that talks to the television. In a normal browser every call is a harmless preview.
(function () {
  'use strict';
  var Bridge = window.PalmServiceBridge || window.WebOSServiceBridge;
  var held = null; // a subscription must be kept in memory or the TV drops it

  function call(uri, payload, done) {
    var b = new Bridge();
    b.onservicecallback = function (raw) {
      var reply;
      try { reply = JSON.parse(raw); } catch (e) { reply = { returnValue: false }; }
      if (done) done(reply);
    };
    b.call(uri, JSON.stringify(payload));
    return b;
  }

  window.TV = {
    real: !!Bridge,

    launch: function (id, failed) {
      if (!Bridge) return;
      call('luna://com.webos.applicationManager/launch', { id: id }, function (r) {
        if (r.returnValue === false) failed();
      });
    },

    // Asks LG's own screensaver to stay away while a fire or music is on.
    keepAwake: function (wanted) {
      if (!Bridge || held) return;
      var power = 'luna://com.webos.service.tvpower/power/';
      held = call(power + 'registerScreenSaverRequest', { clientName: 'embers', subscribe: true }, function (r) {
        if (!r.timestamp) return;
        call(power + 'responseScreenSaverRequest', { clientName: 'embers', timestamp: r.timestamp, ack: !wanted() });
      });
    }
  };
})();
