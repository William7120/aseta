/**
 * ASETA 11A7 — TẾT 2027 (XUÂN AN KHANG) FESTIVE ENGINE
 * - 1-click toggle persisted in localStorage['aseta_xmas_mode'] (default ON)
 * - Crisp inline SVG Hoa Mai Vàng, Bao Lì Xì Đỏ, Đèn Lồng Đỏ & Hoa Đào
 * - Delicate top Red Lantern & Golden Blossom garland + lightweight falling petals canvas
 * - Zero pointer-events interference; 0% idle CPU in Cân Bằng / Siêu Mượt / hidden tab
 * - Keeps window.AsetaChristmas alias alongside window.AsetaTet for 100% compatibility
 */
(function (window, document) {
  "use strict";

  const STORAGE_KEY = "aseta_xmas_mode";

  // Crisp vector Hoa Mai Vàng 5 cánh (Yellow Apricot Blossom)
  function treeSvg(size = 20, extraClass = "") {
    return `<span class="xmas-only xmas-pine-inline ${extraClass}" aria-hidden="true"><svg width="${size}" height="${size}" viewBox="0 0 28 28" fill="none">
      <circle cx="14" cy="7.2" r="4.6" fill="#facc15"/>
      <circle cx="20.4" cy="11.8" r="4.6" fill="#fde047"/>
      <circle cx="18" cy="19.3" r="4.6" fill="#facc15"/>
      <circle cx="10" cy="19.3" r="4.6" fill="#fde047"/>
      <circle cx="7.6" cy="11.8" r="4.6" fill="#facc15"/>
      <circle cx="14" cy="14" r="3.4" fill="#ea580c"/>
      <circle cx="14" cy="14" r="1.7" fill="#fef08a"/>
      <circle cx="14" cy="10.2" r="0.7" fill="#fef08a"/>
      <circle cx="17.5" cy="12.8" r="0.7" fill="#fef08a"/>
      <circle cx="16.2" cy="16.9" r="0.7" fill="#fef08a"/>
      <circle cx="11.8" cy="16.9" r="0.7" fill="#fef08a"/>
      <circle cx="10.5" cy="12.8" r="0.7" fill="#fef08a"/>
    </svg></span>`;
  }

  // Crisp vector Bao Lì Xì Đỏ Viền Vàng (Lucky Red Envelope)
  function hollySvg(size = 18) {
    return `<span class="xmas-only inline-flex items-center shrink-0" aria-hidden="true"><svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none">
      <rect x="4.5" y="2.5" width="15" height="19" rx="2.6" fill="#dc2626" stroke="#facc15" stroke-width="1.2"/>
      <path d="M5 7.2C8.5 10.2 15.5 10.2 19 7.2" stroke="#facc15" stroke-width="1.3" stroke-linecap="round"/>
      <rect x="9.6" y="10.2" width="4.8" height="4.8" rx="0.8" transform="rotate(45 12 12.6)" fill="#facc15"/>
      <circle cx="12" cy="12.6" r="1.2" fill="#dc2626"/>
    </svg></span>`;
  }

  // Crisp vector Hoa Đào Hồng (Pink Peach Blossom)
  function snowSvg(size = 15) {
    return `<span class="xmas-only inline-flex items-center shrink-0" aria-hidden="true"><svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="6.4" r="3.8" fill="#fda4af"/>
      <circle cx="17.3" cy="10.2" r="3.8" fill="#fb7185"/>
      <circle cx="15.3" cy="16.4" r="3.8" fill="#fda4af"/>
      <circle cx="8.7" cy="16.4" r="3.8" fill="#fb7185"/>
      <circle cx="6.7" cy="10.2" r="3.8" fill="#fda4af"/>
      <circle cx="12" cy="12" r="2.4" fill="#fef08a"/>
    </svg></span>`;
  }

  // Crisp Mini Red Tet Lantern perched on Logo
  function hatSvg(className = "xmas-logo-hat") {
    return `<svg class="xmas-only ${className}" viewBox="0 0 28 32" fill="none" aria-hidden="true">
      <line x1="14" y1="1" x2="14" y2="5" stroke="#facc15" stroke-width="1.8" stroke-linecap="round"/>
      <rect x="9.5" y="4.5" width="9" height="3" rx="1.2" fill="#facc15"/>
      <ellipse cx="14" cy="14.5" rx="9.5" ry="8.5" fill="#dc2626"/>
      <ellipse cx="14" cy="14.5" rx="5.2" ry="8.3" stroke="#fca5a5" stroke-opacity=".55" stroke-width="1.1"/>
      <line x1="14" y1="6.2" x2="14" y2="22.8" stroke="#facc15" stroke-opacity=".5" stroke-width="1"/>
      <rect x="9.5" y="21.8" width="9" height="2.8" rx="1.2" fill="#facc15"/>
      <line x1="14" y1="24.6" x2="14" y2="30.5" stroke="#f59e0b" stroke-width="1.8" stroke-linecap="round"/>
      <circle cx="14" cy="27.2" r="1.4" fill="#ef4444"/>
    </svg>`;
  }

  // Build Curved Top Red Lanterns & Golden Mai Blossoms Garland
  function buildGarlandHTML() {
    const lanterns = [
      { x: 6, y: 15, type: "lantern", cls: "xmas-bulb-a" },
      { x: 14, y: 17, type: "mai", cls: "xmas-bulb-b" },
      { x: 22, y: 13, type: "lantern", cls: "xmas-bulb-c" },
      { x: 31, y: 17, type: "dao", cls: "xmas-bulb-a" },
      { x: 40, y: 14, type: "lantern", cls: "xmas-bulb-b" },
      { x: 50, y: 18, type: "mai", cls: "xmas-bulb-c" },
      { x: 60, y: 14, type: "lantern", cls: "xmas-bulb-a" },
      { x: 69, y: 17, type: "dao", cls: "xmas-bulb-b" },
      { x: 78, y: 13, type: "lantern", cls: "xmas-bulb-c" },
      { x: 86, y: 17, type: "mai", cls: "xmas-bulb-a" },
      { x: 94, y: 14, type: "lantern", cls: "xmas-bulb-b" }
    ];

    const itemsMarkup = lanterns
      .map((b) => {
        const cx = b.x * 10;
        if (b.type === "lantern") {
          return `
            <g class="${b.cls}">
              <line x1="${cx}" y1="${b.y - 6}" x2="${cx}" y2="${b.y - 2}" stroke="#facc15" stroke-width="1.2"/>
              <rect x="${cx - 2.6}" y="${b.y - 2.2}" width="5.2" height="1.8" rx="0.6" fill="#facc15"/>
              <ellipse cx="${cx}" cy="${b.y + 3.2}" rx="5" ry="4.4" fill="#dc2626"/>
              <ellipse cx="${cx}" cy="${b.y + 3.2}" rx="2.4" ry="4.2" fill="none" stroke="#fde047" stroke-opacity="0.65" stroke-width="0.8"/>
              <rect x="${cx - 2.4}" y="${b.y + 7.2}" width="4.8" height="1.5" rx="0.5" fill="#facc15"/>
              <line x1="${cx}" y1="${b.y + 8.7}" x2="${cx}" y2="${b.y + 12.2}" stroke="#f59e0b" stroke-width="1.2" stroke-linecap="round"/>
            </g>`;
        }
        const petalColor = b.type === "mai" ? "#facc15" : "#fda4af";
        const coreColor = b.type === "mai" ? "#ea580c" : "#fef08a";
        return `
          <g class="${b.cls}">
            <circle cx="${cx}" cy="${b.y - 2.4}" r="2.2" fill="${petalColor}"/>
            <circle cx="${cx + 2.3}" cy="${b.y - 0.6}" r="2.2" fill="${petalColor}"/>
            <circle cx="${cx + 1.4}" cy="${b.y + 2}" r="2.2" fill="${petalColor}"/>
            <circle cx="${cx - 1.4}" cy="${b.y + 2}" r="2.2" fill="${petalColor}"/>
            <circle cx="${cx - 2.3}" cy="${b.y - 0.6}" r="2.2" fill="${petalColor}"/>
            <circle cx="${cx}" cy="${b.y}" r="1.4" fill="${coreColor}"/>
          </g>`;
      })
      .join("");

    return `<svg viewBox="0 0 1000 30" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0,4 Q125,22 250,6 T500,6 T750,6 T1000,6" fill="none" stroke="rgba(234,179,8,0.55)" stroke-width="1.6"/>
      ${itemsMarkup}
    </svg>`;
  }

  let enabled = true;
  let snowRaf = 0;
  let lastSnowFrame = 0;
  let petals = [];
  let canvas = null;
  let ctx = null;
  let lifecycleBound = false;
  const PETAL_FRAME_MS = 42; // ~24fps: gentle falling Mai/Dao petals, ultra-low GPU/CPU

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
    const targetCount = isMobile ? 10 : 18;
    if (petals.length !== targetCount) {
      petals = Array.from({ length: targetCount }, (_, i) => makePetal(true, i % 3 === 0));
    }
  }

  function makePetal(randomY, isPink) {
    const w = canvas ? canvas.width : window.innerWidth;
    const h = canvas ? canvas.height : window.innerHeight;
    return {
      x: Math.random() * w,
      y: randomY ? Math.random() * h : -12 - Math.random() * 40,
      rx: 3.2 + Math.random() * 2.2,
      ry: 1.8 + Math.random() * 1.4,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.06,
      vy: 0.7 + Math.random() * 1.0,
      vx: -0.35 + Math.random() * 0.7,
      swayPhase: Math.random() * Math.PI * 2,
      swaySpeed: 0.016 + Math.random() * 0.02,
      isPink: !!isPink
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
      snowRaf = requestAnimationFrame(tickPetals);
    }
  }

  function tickPetals(now) {
    snowRaf = 0;
    if (!canvas || !ctx || !enabled || document.hidden || !isMotionAllowed()) {
      if (ctx && canvas) ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    if (now - lastSnowFrame < PETAL_FRAME_MS) {
      snowRaf = requestAnimationFrame(tickPetals);
      return;
    }
    lastSnowFrame = now;

    const w = canvas.width;
    const h = canvas.height;
    const isDark = document.documentElement.classList.contains("dark");
    ctx.clearRect(0, 0, w, h);

    const goldFill = isDark ? "rgba(250, 204, 21, 0.76)" : "rgba(234, 179, 8, 0.68)";
    const pinkFill = isDark ? "rgba(253, 164, 175, 0.76)" : "rgba(244, 63, 94, 0.48)";

    for (let i = 0; i < petals.length; i++) {
      const p = petals[i];
      p.swayPhase += p.swaySpeed;
      p.rot += p.rotSpeed;
      p.y += p.vy;
      p.x += p.vx + Math.sin(p.swayPhase) * 0.55;

      if (p.y > h + 16) {
        petals[i] = makePetal(false, p.isPink);
        continue;
      }
      if (p.x < -16) p.x = w + 12;
      if (p.x > w + 16) p.x = -12;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.isPink ? pinkFill : goldFill;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.rx, p.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    snowRaf = requestAnimationFrame(tickPetals);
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
      ? "Giao diện Tết 2027 đang BẬT (bấm để tắt)"
      : "Giao diện Tết 2027 đang TẮT (bấm để bật)";
    btn.style.opacity = enabled ? "1" : "0.62";
  }

  function applyState() {
    document.documentElement.classList.toggle("xmas-mode", enabled);
    document.documentElement.classList.toggle("tet-mode", enabled);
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
        enabled ? "🏮 Đã bật giao diện Tết Xuân 2027 rực rỡ!" : "✨ Đã tạm tắt trang trí Tết."
      );
    }
  }

  function init() {
    enabled = readSaved();
    document.documentElement.classList.toggle("xmas-mode", enabled);
    document.documentElement.classList.toggle("tet-mode", enabled);
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", applyState, { once: true });
    } else {
      applyState();
    }
  }

  const api = {
    init,
    toggle,
    isEnabled: () => enabled,
    treeSvg,
    hollySvg,
    snowSvg,
    hatSvg
  };

  window.AsetaTet = api;
  window.AsetaChristmas = api;

  init();
})(window, document);
