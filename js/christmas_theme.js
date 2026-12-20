/**
 * ASETA 11A7 — CHRISTMAS 2026 FESTIVE ENGINE
 * - 1-click toggle persisted in localStorage['aseta_xmas_mode'] (default ON)
 * - Crisp inline SVG Christmas trees, Santa hat, holly & star helpers for text headings
 * - Delicate top fairy lights garland + lightweight GPU-friendly snowfall canvas
 * - Zero pointer-events interference; auto-pauses in Siêu Mượt / hidden tab / reduced-motion
 */
(function (window, document) {
  "use strict";

  const STORAGE_KEY = "aseta_xmas_mode";

  // Crisp vector Christmas Tree SVG (with star + colorful ornaments)
  function treeSvg(size = 20, extraClass = "") {
    return `<span class="xmas-only xmas-pine-inline ${extraClass}" aria-hidden="true"><svg width="${size}" height="${size}" viewBox="0 0 28 28" fill="none">
      <path d="M14 2.2l1.15 2.33 2.57.37-1.86 1.81.44 2.56L14 8.06l-2.3 1.21.44-2.56-1.86-1.81 2.57-.37L14 2.2z" fill="#facc15"/>
      <path d="M14 6.5L7.6 14.3h12.8L14 6.5z" fill="#22c55e"/>
      <path d="M14 11.2L5.6 19.8h16.8L14 11.2z" fill="#16a34a"/>
      <path d="M14 16L4.2 24.4h19.6L14 16z" fill="#15803d"/>
      <rect x="12.1" y="24.2" width="3.8" height="3.1" rx="0.8" fill="#92400e"/>
      <circle cx="11.6" cy="13.2" r="1.15" fill="#fb7185"/>
      <circle cx="16.6" cy="16.4" r="1.2" fill="#fde047"/>
      <circle cx="10.4" cy="19.6" r="1.25" fill="#38bdf8"/>
      <circle cx="16.8" cy="21.4" r="1.25" fill="#f43f5e"/>
      <circle cx="13.5" cy="22.1" r="1.1" fill="#fde047"/>
    </svg></span>`;
  }

  // Crisp vector Holly sprig with berries
  function hollySvg(size = 18) {
    return `<span class="xmas-only inline-flex items-center shrink-0" aria-hidden="true"><svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none">
      <path d="M11.5 13C8.5 13 5 11.4 3 8.2c3.2-.6 6.2.2 8.5 2.4V13z" fill="#16a34a"/>
      <path d="M12.5 13c3 0 6.5-1.6 8.5-4.8-3.2-.6-6.2.2-8.5 2.4V13z" fill="#22c55e"/>
      <circle cx="12" cy="13.8" r="2.2" fill="#ef4444"/>
      <circle cx="9.6" cy="15.4" r="1.75" fill="#dc2626"/>
      <circle cx="14.4" cy="15.4" r="1.75" fill="#f43f5e"/>
      <circle cx="11.4" cy="13.1" r="0.6" fill="#fecaca"/>
    </svg></span>`;
  }

  // Crisp vector Snowflake
  function snowSvg(size = 15) {
    return `<span class="xmas-only inline-flex items-center shrink-0" aria-hidden="true"><svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="#7dd3fc" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <line x1="12" y1="2" x2="12" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/>
      <line x1="4.9" y1="4.9" x2="19.1" y2="19.1"/><line x1="19.1" y1="4.9" x2="4.9" y2="19.1"/>
      <polyline points="9 4 12 7 15 4"/><polyline points="9 20 12 17 15 20"/>
    </svg></span>`;
  }

  // Crisp Santa Hat SVG
  function hatSvg(className = "xmas-logo-hat") {
    return `<svg class="xmas-only ${className}" viewBox="0 0 36 32" fill="none" aria-hidden="true">
      <path d="M6 23C8.5 11.5 17 4.5 27.5 6.8C29 7.1 30.5 8.5 31 10.5C26 9.5 23.2 12.6 24.5 23H6Z" fill="#dc2626"/>
      <path d="M9 21C11 12.5 18 7.5 26 8.5" stroke="#fca5a5" stroke-opacity=".45" stroke-width="2" stroke-linecap="round"/>
      <rect x="4" y="21.5" width="22.5" height="6" rx="3" fill="#f8fafc"/>
      <circle cx="31.5" cy="11.5" r="3.4" fill="#ffffff"/>
    </svg>`;
  }

  // Build Curved Top Fairy Lights Garland
  function buildGarlandHTML() {
    const bulbs = [
      { x: 4, y: 15, c: "#fb7185", cls: "xmas-bulb-a" },
      { x: 10, y: 18, c: "#fde047", cls: "xmas-bulb-b" },
      { x: 16, y: 14, c: "#34d399", cls: "xmas-bulb-c" },
      { x: 22, y: 11, c: "#38bdf8", cls: "xmas-bulb-a" },
      { x: 28, y: 16, c: "#fb7185", cls: "xmas-bulb-b" },
      { x: 34, y: 19, c: "#fde047", cls: "xmas-bulb-c" },
      { x: 40, y: 15, c: "#34d399", cls: "xmas-bulb-a" },
      { x: 46, y: 11, c: "#f43f5e", cls: "xmas-bulb-b" },
      { x: 52, y: 16, c: "#38bdf8", cls: "xmas-bulb-c" },
      { x: 58, y: 19, c: "#fde047", cls: "xmas-bulb-a" },
      { x: 64, y: 15, c: "#34d399", cls: "xmas-bulb-b" },
      { x: 70, y: 11, c: "#fb7185", cls: "xmas-bulb-c" },
      { x: 76, y: 16, c: "#fde047", cls: "xmas-bulb-a" },
      { x: 82, y: 19, c: "#38bdf8", cls: "xmas-bulb-b" },
      { x: 88, y: 15, c: "#34d399", cls: "xmas-bulb-c" },
      { x: 94, y: 12, c: "#f43f5e", cls: "xmas-bulb-a" }
    ];

    const bulbMarkup = bulbs
      .map(
        (b) => `
        <g style="color:${b.c}" class="${b.cls}">
          <rect x="${b.x * 10 - 2}" y="${b.y - 4.5}" width="4" height="3.2" rx="0.8" fill="#166534"/>
          <ellipse cx="${b.x * 10}" cy="${b.y + 1.2}" rx="3.4" ry="4.6" fill="${b.c}"/>
          <circle cx="${b.x * 10 - 1}" cy="${b.y}" r="1" fill="#ffffff" fill-opacity="0.7"/>
        </g>`
      )
      .join("");

    return `<svg viewBox="0 0 1000 28" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0,4 Q120,24 235,6 T470,6 T710,6 T1000,6" fill="none" stroke="rgba(22,101,52,0.58)" stroke-width="1.8"/>
      ${bulbMarkup}
    </svg>`;
  }

  let enabled = true;
  let snowRaf = 0;
  let lastSnowFrame = 0;
  let flakes = [];
  let canvas = null;
  let ctx = null;
  let lifecycleBound = false;
  const SNOW_FRAME_MS = 42; // ~24fps: silky gentle snowfall, 2.5x lower GPU/CPU load

  function readSaved() {
    try {
      const v = localStorage.getItem(STORAGE_KEY);
      return v === null ? true : v === "true";
    } catch (_) {
      return true;
    }
  }

  function isMotionAllowed() {
    if (!enabled) return false;
    const root = document.documentElement;
    if (root && (root.dataset.perfNoAnim === "true" || root.dataset.perfNoAmbient === "true")) return false;
    if (document.body && document.body.classList.contains("aseta-no-anim")) return false;
    if (window.AsetaPerfEngine && typeof window.AsetaPerfEngine.isEnabled === "function") {
      if (!window.AsetaPerfEngine.isEnabled("animations") || !window.AsetaPerfEngine.isEnabled("ambientBg")) {
        return false;
      }
    }
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
    return true;
  }

  function resizeCanvas() {
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const isMobile = canvas.width < 768;
    const targetCount = isMobile ? 12 : 20;
    if (flakes.length !== targetCount) {
      flakes = Array.from({ length: targetCount }, () => makeFlake(true));
    }
  }

  function makeFlake(randomY) {
    const w = canvas ? canvas.width : window.innerWidth;
    const h = canvas ? canvas.height : window.innerHeight;
    return {
      x: Math.random() * w,
      y: randomY ? Math.random() * h : -10 - Math.random() * 40,
      r: 1.4 + Math.random() * 2.2,
      vy: 0.75 + Math.random() * 1.15,
      vx: -0.3 + Math.random() * 0.6,
      swayPhase: Math.random() * Math.PI * 2,
      swaySpeed: 0.014 + Math.random() * 0.02,
      alpha: 0.4 + Math.random() * 0.45
    };
  }

  function stopSnow() {
    if (snowRaf) {
      cancelAnimationFrame(snowRaf);
      snowRaf = 0;
    }
    if (ctx && canvas) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  function startSnowIfAllowed() {
    if (!enabled || document.hidden || !isMotionAllowed()) {
      stopSnow();
      return;
    }
    ensureOverlays();
    if (!snowRaf) {
      lastSnowFrame = 0;
      snowRaf = requestAnimationFrame(tickSnow);
    }
  }

  function tickSnow(now) {
    snowRaf = 0;
    if (!canvas || !ctx || !enabled || document.hidden || !isMotionAllowed()) {
      if (ctx && canvas) ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    if (now - lastSnowFrame < SNOW_FRAME_MS) {
      snowRaf = requestAnimationFrame(tickSnow);
      return;
    }
    lastSnowFrame = now;

    const w = canvas.width;
    const h = canvas.height;
    const isDark = document.documentElement.classList.contains("dark");
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = isDark ? "rgba(241, 245, 249, 0.78)" : "rgba(56, 148, 210, 0.36)";

    ctx.beginPath();
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      f.swayPhase += f.swaySpeed;
      f.y += f.vy;
      f.x += f.vx + Math.sin(f.swayPhase) * 0.42;

      if (f.y > h + 12) {
        flakes[i] = makeFlake(false);
        continue;
      }
      if (f.x < -12) f.x = w + 10;
      if (f.x > w + 12) f.x = -10;

      ctx.moveTo(f.x + f.r, f.y);
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    }
    ctx.fill();

    snowRaf = requestAnimationFrame(tickSnow);
  }

  function ensureOverlays() {
    if (!document.body) return;

    if (!document.getElementById("asetaXmasSnowCanvas")) {
      canvas = document.createElement("canvas");
      canvas.id = "asetaXmasSnowCanvas";
      canvas.setAttribute("aria-hidden", "true");
      document.body.appendChild(canvas);
      ctx = canvas.getContext("2d");
      resizeCanvas();
      window.addEventListener("resize", resizeCanvas, { passive: true });
    } else {
      canvas = document.getElementById("asetaXmasSnowCanvas");
      ctx = canvas.getContext("2d");
    }

    if (!document.getElementById("asetaXmasGarland")) {
      const garland = document.createElement("div");
      garland.id = "asetaXmasGarland";
      garland.setAttribute("aria-hidden", "true");
      garland.innerHTML = buildGarlandHTML();
      document.body.appendChild(garland);
    }
  }

  function updateToggleButton() {
    const btn = document.getElementById("toggleXmasBtn");
    if (!btn) return;
    btn.setAttribute("aria-pressed", enabled ? "true" : "false");
    btn.title = enabled
      ? "Giao diện Giáng Sinh đang BẬT (bấm để tắt)"
      : "Giao diện Giáng Sinh đang TẮT (bấm để bật)";
    btn.style.opacity = enabled ? "1" : "0.62";
  }

  function applyState() {
    document.documentElement.classList.toggle("xmas-mode", enabled);
    updateToggleButton();
    if (!lifecycleBound) {
      lifecycleBound = true;
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) stopSnow();
        else startSnowIfAllowed();
      });
      window.addEventListener("aseta:perf-changed", () => {
        startSnowIfAllowed();
      });
    }
    if (enabled) {
      ensureOverlays();
      startSnowIfAllowed();
    } else {
      stopSnow();
    }
  }

  function toggle(forceVal) {
    enabled = typeof forceVal === "boolean" ? forceVal : !enabled;
    try {
      localStorage.setItem(STORAGE_KEY, enabled ? "true" : "false");
    } catch (_) {}
    applyState();
    if (window.AudioHelper && window.AudioHelper.playPlip) window.AudioHelper.playPlip();
    if (window.SecurityGuard && window.SecurityGuard.showSecurityToast) {
      window.SecurityGuard.showSecurityToast(
        enabled ? "🎄 Đã bật giao diện Giáng Sinh an lành!" : "✨ Đã tạm tắt trang trí Giáng Sinh."
      );
    }
  }

  function init() {
    enabled = readSaved();
    document.documentElement.classList.toggle("xmas-mode", enabled);
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", applyState, { once: true });
    } else {
      applyState();
    }
  }

  window.AsetaChristmas = {
    init,
    toggle,
    isEnabled: () => enabled,
    treeSvg,
    hollySvg,
    snowSvg,
    hatSvg
  };

  init();
})(window, document);
