(function () {
  "use strict";

  const CONFIG = {
    lineAfter: "",
  };

  const canvas = document.getElementById("stage");
  const ctx = canvas.getContext("2d", { alpha: true });
  const hud = document.getElementById("hud");
  const reveal = document.getElementById("reveal");
  const messageEl = document.getElementById("messageText");
  const flashOverlay = document.getElementById("flashOverlay");
  const rippleRoot = document.getElementById("rippleRoot");
  const ringsEl = document.getElementById("rings");

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  );

  const STORAGE_KEY = "heartGame_v1";
  const LEVEL_STEPS = [
    { min: 0, title: "Первый контакт" },
    { min: 75, title: "Ещё разок" },
    { min: 190, title: "Уже по привычке" },
    { min: 380, title: "Настоящий заход" },
    { min: 650, title: "Не останавливайся" },
    { min: 1000, title: "Топ настроения" },
  ];
  const CHAIN_MS = 4400;

  const gameLevel = document.getElementById("gameLevel");
  const gameStreak = document.getElementById("gameStreak");
  const gameStreakN = document.getElementById("gameStreakN");
  const gameXpFill = document.getElementById("gameXpFill");
  const gameXpText = document.getElementById("gameXpText");
  const gameChargeFill = document.getElementById("gameChargeFill");
  const gameChargeText = document.getElementById("gameChargeText");
  const gameToast = document.getElementById("gameToast");

  function loadGameState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const o = JSON.parse(raw);
        return {
          xp: Math.max(0, Number(o.xp) || 0),
          plays: Math.max(0, Number(o.plays) || 0),
          charge: Math.min(100, Math.max(0, Number(o.charge) || 0)),
          achievements: Array.isArray(o.achievements) ? o.achievements : [],
        };
      }
    } catch (err) {}
    return { xp: 0, plays: 0, charge: 0, achievements: [] };
  }

  let gameSave = loadGameState();
  let lastHeartCompleteAt = 0;
  let comboChain = 0;

  function getLevelMeta(xp) {
    let idx = 0;
    for (let i = LEVEL_STEPS.length - 1; i >= 0; i--) {
      if (xp >= LEVEL_STEPS[i].min) {
        idx = i;
        break;
      }
    }
    const next = LEVEL_STEPS[idx + 1];
    return {
      level: idx + 1,
      title: LEVEL_STEPS[idx].title,
      prevMin: LEVEL_STEPS[idx].min,
      nextMin: next ? next.min : null,
    };
  }

  function persistGame() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(gameSave));
    } catch (err) {}
  }

  function updateGamebar() {
    if (!gameLevel || !gameXpFill || !gameXpText) return;
    const m = getLevelMeta(gameSave.xp);
    gameLevel.textContent = m.title;
    if (m.nextMin === null) {
      gameXpFill.style.width = "100%";
      gameXpText.textContent = gameSave.xp + " · макс";
    } else {
      const span = m.nextMin - m.prevMin;
      const cur = gameSave.xp - m.prevMin;
      const pct = Math.min(100, Math.max(0, (cur / span) * 100));
      gameXpFill.style.width = pct + "%";
      gameXpText.textContent = gameSave.xp + " / " + m.nextMin;
    }
    if (gameChargeFill && gameChargeText) {
      gameChargeFill.style.width = gameSave.charge + "%";
      gameChargeText.textContent = Math.round(gameSave.charge) + "%";
    }
    if (gameStreak && gameStreakN) {
      if (comboChain > 0) {
        gameStreak.hidden = false;
        gameStreakN.textContent = String(comboChain);
      } else {
        gameStreak.hidden = true;
      }
    }
    document.documentElement.setAttribute(
      "data-heart-tier",
      String(Math.min(5, Math.max(1, getLevelMeta(gameSave.xp).level)))
    );
  }

  function showGameToast(text) {
    if (!gameToast || prefersReducedMotion.matches) return;
    const el = document.createElement("div");
    el.className = "gameToast__item";
    el.textContent = text;
    gameToast.appendChild(el);
    setTimeout(function () {
      el.classList.add("is-out");
      setTimeout(function () {
        el.remove();
      }, 400);
    }, 2600);
  }

  function floatGameText(clientX, clientY, text) {
    if (prefersReducedMotion.matches) return;
    const el = document.createElement("div");
    el.className = "gameFloat";
    el.textContent = text;
    el.style.left = clientX + "px";
    el.style.top = clientY + "px";
    document.body.appendChild(el);
    setTimeout(function () {
      el.remove();
    }, 900);
  }

  function unlockAchievement(id, message) {
    if (gameSave.achievements.indexOf(id) !== -1) return;
    gameSave.achievements.push(id);
    showGameToast(message);
    persistGame();
  }

  function gameOnFirstTap(clientX, clientY) {
    if (gameSave.achievements.indexOf("first_tap") !== -1) return;
    gameSave.achievements.push("first_tap");
    gameSave.xp += 8;
    showGameToast("Первый контакт! +8 ✨");
    persistGame();
    updateGamebar();
    floatGameText(clientX, clientY, "+8 XP");
  }

  function gameOnReplayTap(clientX, clientY) {
    const now = Date.now();
    const prevCombo = comboChain;
    if (
      lastHeartCompleteAt > 0 &&
      now - lastHeartCompleteAt < CHAIN_MS
    ) {
      comboChain = Math.min(comboChain + 1, 8);
      floatGameText(clientX, clientY, "Комбо ×" + comboChain + " 🔥");
      if (comboChain > prevCombo && window.HeartSounds) {
        try {
          HeartSounds.combo();
        } catch (err) {}
      }
    } else {
      comboChain = 0;
    }
    updateGamebar();
  }

  function fireMegaConfetti() {
    const launch =
      typeof confetti === "function"
        ? confetti
        : typeof window.confetti === "function"
          ? window.confetti
          : null;
    if (prefersReducedMotion.matches || !launch) return;
    const tier = Math.min(
      5,
      Math.max(1, getLevelMeta(gameSave.xp).level)
    );
    const u = (tier - 1) / 4;
    const mul = 0.55 + u * 0.45;
    const gold = ["#fde047", "#fbbf24", "#fb7185", "#fda4af", "#fff"];
    launch({
      particleCount: Math.round(200 * mul),
      spread: 85 + u * 18,
      origin: { x: 0.5, y: 0.55 },
      colors: gold,
      ticks: Math.round(340 + u * 80),
      gravity: 0.85,
      scalar: 0.95 + u * 0.15,
    });
    setTimeout(function () {
      launch({
        particleCount: Math.round(120 * mul),
        angle: 90,
        spread: 180,
        startVelocity: 38 + u * 14,
        origin: { x: 0.5, y: 0.6 },
        colors: gold,
      });
    }, 120);
  }

  function gameOnHeartComplete(cx, cy) {
    lastHeartCompleteAt = Date.now();
    gameSave.plays++;
    const bonus = comboChain * 11;
    const gain = 26 + bonus;
    const prevLv = getLevelMeta(gameSave.xp).level;
    gameSave.xp += gain;
    gameSave.charge = Math.min(100, gameSave.charge + 20);
    const newLv = getLevelMeta(gameSave.xp).level;
    if (newLv > prevLv) {
      showGameToast("Новый уровень: " + getLevelMeta(gameSave.xp).title + "!");
    }
    floatGameText(cx, cy, "+" + gain + " XP");
    if (comboChain >= 3) {
      unlockAchievement("combo3", "Комбо ×3 — ты в ударе!");
    }
    if (gameSave.plays === 5) {
      unlockAchievement("plays5", "5 сердец — ты целеустремлённый 💗");
    }
    if (gameSave.plays === 12) {
      unlockAchievement("plays12", "12 раз! Настоящий фанат ✨");
    }
    let discharged = false;
    if (gameSave.charge >= 100) {
      gameSave.charge = 0;
      discharged = true;
      unlockAchievement("full_charge", "Полный заряд! Мега-салют ⚡");
      fireMegaConfetti();
    }
    if (window.HeartSounds) {
      try {
        if (!discharged) {
          HeartSounds.heartComplete();
          if (newLv > prevLv) {
            setTimeout(function () {
              if (window.HeartSounds) HeartSounds.levelUp();
            }, 190);
          }
        } else {
          HeartSounds.mega();
          if (newLv > prevLv) {
            setTimeout(function () {
              if (window.HeartSounds) HeartSounds.levelUp();
            }, 400);
          }
        }
      } catch (err) {}
    }
    persistGame();
    updateGamebar();
  }

  function applyLineAfter() {
    if (!messageEl) return;
    const line = (CONFIG.lineAfter || "").trim();
    if (line) {
      messageEl.textContent = line;
      messageEl.hidden = false;
    } else {
      messageEl.textContent = "";
      messageEl.hidden = true;
    }
  }

  applyLineAfter();
  updateGamebar();

  let w = 0;
  let h = 0;
  let dpr = 1;

  function heartPoint(t) {
    const x = 16 * Math.pow(Math.sin(t), 3);
    const y =
      -(13 * Math.cos(t) -
        5 * Math.cos(2 * t) -
        2 * Math.cos(3 * t) -
        Math.cos(4 * t));
    return { x, y };
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const sw = Math.floor(window.innerWidth * dpr);
    const sh = Math.floor(window.innerHeight * dpr);
    canvas.width = sw;
    canvas.height = sh;
    canvas.style.width = window.innerWidth + "px";
    canvas.style.height = window.innerHeight + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    w = window.innerWidth;
    h = window.innerHeight;
  }

  function random(a, b) {
    return a + Math.random() * (b - a);
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  class Dust {
    constructor() {
      this.reset(true);
    }

    reset(initial) {
      this.x = random(0, w);
      this.y = initial ? random(0, h) : random(h + 10, h + 80);
      this.vy = random(-0.35, -1.1);
      this.r = random(0.35, 1.6);
      this.a = random(0.12, 0.45);
      this.h = random(318, 358);
      this.tw = random(0, Math.PI * 2);
    }

    step() {
      this.y += this.vy;
      this.tw += 0.025;
      this.x += Math.sin(this.tw) * 0.45;
      if (this.y < -30) this.reset(false);
    }

    draw() {
      ctx.fillStyle = `hsla(${this.h}, 55%, 78%, ${this.a})`;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  let dust = [];

  function rebuildDust() {
    dust = [];
    const tier = Math.min(
      5,
      Math.max(1, getLevelMeta(gameSave.xp).level)
    );
    const u = (tier - 1) / 4;
    const mult = 0.32 + u * 0.68;
    const base = Math.floor((w * h) / 26000);
    const n = Math.min(72, Math.max(16, Math.round(base * mult)));
    for (let i = 0; i < n; i++) dust.push(new Dust());
  }

  class Spark {
    constructor(cx, cy, hue, sat) {
      this.x = cx + random(-12, 12);
      this.y = cy + random(-8, 8);
      this.vx = random(-1.2, 1.2);
      this.vy = random(-2.8, -0.6);
      this.life = 1;
      this.decay = random(0.012, 0.022);
      this.r = random(0.8, 2.2);
      this.hue = hue + random(-8, 8);
      this.sat = typeof sat === "number" ? sat : 85;
    }

    step() {
      this.x += this.vx;
      this.y += this.vy;
      this.vy += 0.04;
      this.life -= this.decay;
    }

    draw() {
      if (this.life <= 0) return;
      ctx.fillStyle = `hsla(${this.hue}, ${this.sat}%, 75%, ${this.life * 0.85})`;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.r * this.life, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  let sparks = [];

  const HEART_CENTER = (function () {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let t = 0; t <= Math.PI * 2 + 0.001; t += 0.04) {
      const p = heartPoint(t);
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y);
      maxY = Math.max(maxY, p.y);
    }
    return { x: (minX + maxX) * 0.5, y: (minY + maxY) * 0.5 };
  })();

  function makeSession() {
    const tier = Math.min(
      5,
      Math.max(1, getLevelMeta(gameSave.xp).level)
    );
    const u = (tier - 1) / 4;
    const hue = random(318 + u * 6, 338 - u * 3);
    const scale = Math.min(w, h) * (0.0255 + u * 0.004);
    const anchorX = w * 0.5;
    const anchorY = h * 0.5;
    return {
      visualTier: tier,
      tierNorm: u,
      cx: anchorX - HEART_CENTER.x * scale,
      cy: anchorY - HEART_CENTER.y * scale,
      scale: scale,
      rotation: 0,
      hue: hue,
      satStroke: 38 + u * 54,
      satFill: 35 + u * 52,
      lightStrokeHi: 72 + u * 18,
      lightStrokeLo: 52 + u * 22,
      strokeWidth: 1.5 + u * 2.45,
      shadowBlur: 0.5 + u * 27,
      shadowAlpha: 0.1 + u * 0.48,
      fillInnerAlpha: 0.42 * (0.18 + u * 0.82),
      fillMidAlpha: 0.22 * (0.12 + u * 0.88),
      pulseAmp: 0.006 + u * 0.049,
      pulseSpeed: 0.014 + u * 0.036,
      sparkCount: Math.max(4, Math.round(5 + u * 54)),
      sparkSat: 38 + u * 47,
      drawDuration: Math.round(188 - u * 62),
      auraPower: u,
    };
  }

  let session = null;
  let drawProgress = 0;
  let fillProgress = 0;
  let phase = "idle";
  let pulsePhase = 0;
  let started = false;
  let revealShown = false;

  function heartXYToScreen(s, hx, hy) {
    const cos = Math.cos(s.rotation);
    const sin = Math.sin(s.rotation);
    const rx = hx * cos - hy * sin;
    const ry = hx * sin + hy * cos;
    return { x: s.cx + rx * s.scale, y: s.cy + ry * s.scale };
  }

  function buildPath(s) {
    const step = 0.08;
    const pts = [];
    for (let t = 0; t <= Math.PI * 2 + 0.001; t += step) {
      const p = heartPoint(t);
      pts.push(heartXYToScreen(s, p.x, p.y));
    }
    return pts;
  }

  function pathLength(pts) {
    let len = 0;
    for (let i = 1; i < pts.length; i++) {
      const dx = pts[i].x - pts[i - 1].x;
      const dy = pts[i].y - pts[i - 1].y;
      len += Math.hypot(dx, dy);
    }
    return len;
  }

  function pointAtDistance(pts, dist) {
    let acc = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const seg = Math.hypot(b.x - a.x, b.y - a.y);
      if (acc + seg >= dist) {
        const t = (dist - acc) / seg;
        return {
          x: a.x + (b.x - a.x) * t,
          y: a.y + (b.y - a.y) * t,
        };
      }
      acc += seg;
    }
    return pts[pts.length - 1];
  }

  function clearBg() {
    ctx.clearRect(0, 0, w, h);
  }

  function drawHeart(s, pts, totalLen, strokeT, fillT, pulseMul) {
    const O = heartXYToScreen(s, HEART_CENTER.x, HEART_CENTER.y);
    ctx.save();
    ctx.translate(O.x, O.y);
    ctx.scale(pulseMul, pulseMul);
    ctx.translate(-O.x, -O.y);

    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    if (fillT > 0.01) {
      ctx.beginPath();
      pts.forEach(function (p, i) {
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.closePath();
      const cx = s.cx;
      const cy = s.cy - s.scale * 2;
      const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, s.scale * 22);
      const fi = s.fillInnerAlpha * fillT;
      const fm = s.fillMidAlpha * fillT;
      rg.addColorStop(
        0,
        `hsla(${s.hue}, ${s.satFill}%, 52%, ${fi})`
      );
      rg.addColorStop(
        0.45,
        `hsla(${s.hue + 6}, ${Math.max(30, s.satFill - 12)}%, 42%, ${fm})`
      );
      rg.addColorStop(1, `hsla(${s.hue}, ${s.satFill - 8}%, 32%, 0)`);
      ctx.fillStyle = rg;
      ctx.fill();
    }

    const drawLen = totalLen * strokeT;
    if (drawLen < 0.5) {
      ctx.restore();
      return;
    }

    const segApprox = 2.5;
    let d = 0;
    ctx.beginPath();
    let moved = false;
    while (d < drawLen - 0.01) {
      const p = pointAtDistance(pts, d);
      if (!moved) {
        ctx.moveTo(p.x, p.y);
        moved = true;
      } else {
        ctx.lineTo(p.x, p.y);
      }
      d += segApprox;
    }
    const endP = pointAtDistance(pts, Math.min(drawLen, totalLen));
    if (moved) ctx.lineTo(endP.x, endP.y);
    else ctx.moveTo(endP.x, endP.y);

    if (s.auraPower >= 0.35 && strokeT > 0.93) {
      ctx.save();
      ctx.globalAlpha = (s.auraPower - 0.35) * 0.65;
      ctx.beginPath();
      pts.forEach(function (p, i) {
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.closePath();
      ctx.strokeStyle = `hsla(${s.hue}, ${s.satStroke}%, 62%, 0.4)`;
      ctx.lineWidth = s.strokeWidth * (2 + s.auraPower * 1.8);
      ctx.shadowBlur = s.shadowBlur * 0.85;
      ctx.shadowColor = `hsla(${s.hue}, ${s.satStroke}%, 55%, ${0.35 + s.auraPower * 0.35})`;
      ctx.stroke();
      ctx.restore();
    }

    ctx.shadowBlur = s.shadowBlur;
    ctx.shadowColor = `hsla(${s.hue}, ${s.satStroke}%, 62%, ${s.shadowAlpha})`;

    const strokeGrad = ctx.createLinearGradient(
      pts[0].x,
      pts[0].y,
      endP.x,
      endP.y
    );
    strokeGrad.addColorStop(
      0,
      `hsla(${s.hue}, ${s.satStroke}%, ${s.lightStrokeHi}%, ${0.55 + s.tierNorm * 0.4})`
    );
    strokeGrad.addColorStop(
      1,
      `hsla(${s.hue + 5}, ${Math.max(35, s.satStroke - 8)}%, ${s.lightStrokeLo}%, ${0.5 + s.tierNorm * 0.42})`
    );
    ctx.strokeStyle = strokeGrad;
    ctx.lineWidth = s.strokeWidth;
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.restore();
  }

  let pathCache = null;
  let lenCache = 0;

  function ensurePath() {
    if (!session) return;
    pathCache = buildPath(session);
    lenCache = pathLength(pathCache);
  }

  function burstSparks(s) {
    const n = s.sparkCount;
    for (let i = 0; i < n; i++) {
      sparks.push(
        new Spark(s.cx, s.cy + s.scale * 4, s.hue, s.sparkSat)
      );
    }
    celebrationFX(s.visualTier);
  }

  function flashScreen(tier) {
    if (!flashOverlay || prefersReducedMotion.matches) return;
    const t = Math.min(5, Math.max(1, tier || 1));
    const u = (t - 1) / 4;
    const mid = 0.12 + u * 0.48;
    const outer = 0.06 + u * 0.28;
    flashOverlay.style.background =
      "radial-gradient(circle at 50% 50%, rgba(255, 230, 245, " +
      mid +
      ") 0%, rgba(255, 160, 200, " +
      outer +
      ") 38%, transparent 68%)";
    flashOverlay.classList.remove("is-burst");
    void flashOverlay.offsetWidth;
    flashOverlay.classList.add("is-burst");
    setTimeout(function () {
      flashOverlay.classList.remove("is-burst");
    }, 1100);
  }

  function fireConfetti(tier) {
    const launch =
      typeof confetti === "function"
        ? confetti
        : typeof window.confetti === "function"
          ? window.confetti
          : null;
    if (prefersReducedMotion.matches || !launch) {
      return;
    }
    const t = Math.min(5, Math.max(1, tier || 1));
    const u = (t - 1) / 4;
    const mul = 0.22 + u * 0.78;
    const colors = [
      "#ff6b9d",
      "#ff8fab",
      "#ffc2d4",
      "#f0abfc",
      "#fda4af",
      "#fef08a",
    ];
    launch({
      particleCount: Math.max(18, Math.round(140 * mul)),
      spread: 60 + u * 22,
      origin: { y: 0.62, x: 0.5 },
      colors: colors,
      ticks: Math.round(260 + u * 80),
      gravity: 0.92,
      scalar: 0.85 + u * 0.18,
    });
    if (t < 2) {
      return;
    }
    setTimeout(function () {
      const m2 = Math.max(12, Math.round(70 * mul));
      launch({
        particleCount: m2,
        angle: 58,
        spread: 52,
        origin: { x: 0, y: 0.66 },
        colors: colors,
      });
      launch({
        particleCount: m2,
        angle: 122,
        spread: 52,
        origin: { x: 1, y: 0.66 },
        colors: colors,
      });
    }, 160);
    if (t < 3) {
      return;
    }
    setTimeout(function () {
      launch({
        particleCount: Math.max(25, Math.round(100 * mul)),
        spread: 110,
        startVelocity: 28 + u * 12,
        origin: { x: 0.5, y: 0.48 },
        colors: colors,
        scalar: 0.88 + u * 0.12,
      });
    }, 320);
  }

  function celebrationFX(tier) {
    flashScreen(tier);
    fireConfetti(tier);
  }

  function spawnRipple(clientX, clientY) {
    if (!rippleRoot || prefersReducedMotion.matches) return;
    const el = document.createElement("span");
    el.className = "ripple";
    el.style.left = clientX + "px";
    el.style.top = clientY + "px";
    rippleRoot.appendChild(el);
    setTimeout(function () {
      el.remove();
    }, 1050);
  }

  function setRingsActive(on) {
    if (!ringsEl) return;
    ringsEl.classList.toggle("is-active", on);
  }

  function showReveal() {
    const hasMsg =
      messageEl &&
      !messageEl.hidden &&
      (messageEl.textContent || "").trim().length > 0;
    if (hasMsg) {
      reveal.hidden = false;
    }
    const animated = reveal.querySelectorAll(".reveal__text");
    animated.forEach(function (el) {
      el.style.animation = "none";
    });
    void reveal.offsetWidth;
    animated.forEach(function (el) {
      el.style.animation = "";
    });
  }

  function frame() {
    clearBg();

    if (!session && !prefersReducedMotion.matches) {
      for (let i = 0; i < dust.length; i++) {
        dust[i].step();
        dust[i].draw();
      }
    }

    if (session && pathCache) {
      const s = session;
      let pulseMul = 1;

      if (phase === "drawing") {
        drawProgress += 1 / s.drawDuration;
        if (drawProgress >= 1) {
          drawProgress = 1;
          phase = "filling";
        }
      } else if (phase === "filling") {
        fillProgress += 0.035;
        if (fillProgress >= 1) {
          fillProgress = 1;
          phase = "pulse";
          pulsePhase = 0;
          burstSparks(s);
          gameOnHeartComplete(w * 0.5, h * 0.5);
          if (!revealShown) {
            revealShown = true;
            showReveal();
          }
        }
      } else if (phase === "pulse") {
        pulsePhase += s.pulseSpeed;
        pulseMul = 1 + Math.sin(pulsePhase * 2) * s.pulseAmp;
      }

      const strokeT = easeOutCubic(drawProgress);
      const fillT = easeOutCubic(fillProgress);

      drawHeart(s, pathCache, lenCache, strokeT, fillT, pulseMul);

      sparks = sparks.filter(function (sp) {
        sp.step();
        if (sp.life <= 0) return false;
        sp.draw();
        return true;
      });
    }

    requestAnimationFrame(frame);
  }

  function startAnimation() {
    session = makeSession();
    document.documentElement.setAttribute(
      "data-heart-tier",
      String(session.visualTier)
    );
    pathCache = null;
    lenCache = 0;
    drawProgress = 0;
    fillProgress = 0;
    phase = "drawing";
    sparks = [];
    revealShown = false;
    reveal.hidden = true;
    resize();
    ensurePath();
    setRingsActive(true);
  }

  function onFirstTap(e) {
    if (started) return;
    started = true;
    gameOnFirstTap(e.clientX, e.clientY);
    spawnRipple(e.clientX, e.clientY);
    hud.classList.add("is-hidden");
    startAnimation();
  }

  function onReplay(e) {
    const x = e && typeof e.clientX === "number" ? e.clientX : w * 0.5;
    const y = e && typeof e.clientY === "number" ? e.clientY : h * 0.5;
    gameOnReplayTap(x, y);
    spawnRipple(x, y);
    hud.classList.add("is-hidden");
    startAnimation();
  }

  function handlePointerDown(e) {
    e.preventDefault();
    if (window.HeartSounds) {
      try {
        HeartSounds.resume();
        HeartSounds.tap();
      } catch (err) {}
    }
    if (!started) {
      onFirstTap(e);
      return;
    }
    onReplay(e);
  }

  document.body.addEventListener("pointerdown", handlePointerDown);

  window.addEventListener("resize", function () {
    resize();
    rebuildDust();
    if (session) ensurePath();
  });

  resize();
  rebuildDust();
  requestAnimationFrame(frame);
})();
