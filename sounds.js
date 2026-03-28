(function () {
  "use strict";

  const prefersReduced = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  );

  let ctx = null;

  function getCtx() {
    if (prefersReduced.matches) return null;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!ctx) ctx = new Ctx();
    return ctx;
  }

  function connect(osc, gain, c) {
    osc.connect(gain);
    gain.connect(c.destination);
  }

  function resume() {
    const c = getCtx();
    if (c && c.state === "suspended") {
      c.resume();
    }
  }

  function beep(freq, when, dur, peak, type) {
    const c = getCtx();
    if (!c) return;
    const t = c.currentTime + when;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.012);
    g.gain.linearRampToValueAtTime(0.001, t + dur);
    connect(osc, g, c);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  window.HeartSounds = {
    resume: resume,

    tap: function () {
      const c = getCtx();
      if (!c) return;
      const t = c.currentTime;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(720, t);
      osc.frequency.exponentialRampToValueAtTime(420, t + 0.06);
      g.gain.setValueAtTime(0.065, t);
      g.gain.linearRampToValueAtTime(0.001, t + 0.09);
      connect(osc, g, c);
      osc.start(t);
      osc.stop(t + 0.11);
    },

    heartComplete: function () {
      const c = getCtx();
      if (!c) return;
      const notes = [523.25, 659.25, 783.99, 987.77];
      notes.forEach(function (f, i) {
        beep(f, i * 0.052, 0.32, 0.055 - i * 0.006, "sine");
      });
    },

    combo: function () {
      beep(880, 0, 0.07, 0.055, "triangle");
      beep(1174.66, 0.07, 0.09, 0.045, "sine");
    },

    levelUp: function () {
      const c = getCtx();
      if (!c) return;
      const notes = [392, 523.25, 659.25, 880];
      notes.forEach(function (f, i) {
        beep(f, i * 0.075, 0.22, 0.058 - i * 0.008, "sine");
      });
    },

    mega: function () {
      const c = getCtx();
      if (!c) return;
      const t = c.currentTime;
      const freqs = [261.63, 329.63, 392, 523.25, 659.25];
      freqs.forEach(function (f, i) {
        const osc = c.createOscillator();
        const g = c.createGain();
        osc.type = "sine";
        osc.frequency.value = f;
        const st = t + i * 0.035;
        g.gain.setValueAtTime(0, st);
        g.gain.linearRampToValueAtTime(0.045, st + 0.025);
        g.gain.linearRampToValueAtTime(0.001, st + 0.55);
        connect(osc, g, c);
        osc.start(st);
        osc.stop(st + 0.6);
      });
    },

    blip: function () {
      beep(1400, 0, 0.05, 0.05, "sine");
    },
  };
})();
