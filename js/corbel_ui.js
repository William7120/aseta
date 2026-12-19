// =========================================================================
// ASETA × CORBEL UI CONTROLLER v5.0
// Powers:
// 1. 4 Corbel Palettes (Pastel, Mono, Ocean, Sage) persisted in localStorage
// 2. Circular Ripple View-Transition Theme Toggle (Light <-> Dark)
// 3. Top Bar Primary Pill-Tabs Active Sync
// 4. Palette & Quick Settings Popover
// =========================================================================

(function (window) {
    "use strict";

    const PALETTE_KEY = "aseta_corbel_palette";
    const PALETTES = [
        { id: "pastel", label: "Pastel", desc: "4 thẻ màu Corbel đặc trưng", sw: ["#a9d2f1", "#a7e1ca", "#f1e08f", "#f6b4a3"] },
        { id: "mono",   label: "Mono",   desc: "Tối giản đen trắng tinh tế",  sw: ["#121212", "#ffffff", "#e2e2de", "#a6a6a1"] },
        { id: "ocean",  label: "Ocean",  desc: "Xanh đại dương dịu mắt",      sw: ["#173f5f", "#9fcbef", "#9fdce0", "#8fc6d6"] },
        { id: "sage",   label: "Sage",   desc: "Xanh lá trà thư thái",        sw: ["#234a3a", "#bfe0c4", "#ece2a8", "#e9c9a7"] }
    ];

    let currentPalette = "pastel";
    let palettePopOpen = false;
    let activeThemeTransition = null;

    function loadPalette() {
        try {
            const saved = localStorage.getItem(PALETTE_KEY);
            if (PALETTES.some(p => p.id === saved)) return saved;
        } catch (_) {}
        return "pastel";
    }

    function applyPalette(palId, persist = true) {
        if (!PALETTES.some(p => p.id === palId)) palId = "pastel";
        currentPalette = palId;
        document.documentElement.setAttribute("data-corbel-palette", palId);
        if (persist) {
            try { localStorage.setItem(PALETTE_KEY, palId); } catch (_) {}
        }
        updatePaletteButtonUI();
        if (palettePopOpen) renderPalettePopover();
    }

    function updatePaletteButtonUI() {
        const dot = document.getElementById("corbelPaletteDot");
        const found = PALETTES.find(p => p.id === currentPalette) || PALETTES[0];
        if (dot && found) {
            dot.style.background = `conic-gradient(${found.sw[0]} 0 25%, ${found.sw[1]} 25% 50%, ${found.sw[2]} 50% 75%, ${found.sw[3]} 75% 100%)`;
        }
        const label = document.getElementById("corbelPaletteLabel");
        if (label && found) label.textContent = found.label;
    }

    function ensurePalettePopover() {
        let pop = document.getElementById("corbelPalettePopover");
        if (!pop) {
            pop = document.createElement("div");
            pop.id = "corbelPalettePopover";
            pop.className = "cb-palette-pop hidden";
            pop.setAttribute("role", "dialog");
            pop.setAttribute("aria-label", "Chọn giao diện & bảng màu Corbel");
            document.body.appendChild(pop);
        }
        return pop;
    }

    function renderPalettePopover() {
        const pop = ensurePalettePopover();
        const isDark = document.documentElement.classList.contains("dark");
        pop.innerHTML = `
            <div class="flex items-center justify-between mb-3">
                <div>
                    <div class="text-xs font-extrabold tracking-tight">Giao Diện Corbel</div>
                    <div class="text-[11px] cb-faint">Đổi màu &amp; chế độ sáng tối tức thì</div>
                </div>
                <button type="button" onclick="CorbelUI.togglePalettePopover(false)" class="w-7 h-7 rounded-full cb-well flex items-center justify-center cursor-pointer" aria-label="Đóng">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
                </button>
            </div>
            <div class="mb-3">
                <div class="text-[10px] font-bold uppercase tracking-wider cb-faint mb-1.5">Chế độ hiển thị</div>
                <div class="cb-seg w-full grid grid-cols-2">
                    <button type="button" onclick="CorbelUI.setTheme('light', this)" class="cb-seg-btn inline-flex items-center justify-center gap-1.5 ${!isDark ? 'is-active' : ''}">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>
                        <span>Nền Sáng</span>
                    </button>
                    <button type="button" onclick="CorbelUI.setTheme('dark', this)" class="cb-seg-btn inline-flex items-center justify-center gap-1.5 ${isDark ? 'is-active' : ''}">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>
                        <span>Nền Tối</span>
                    </button>
                </div>
            </div>
            <div>
                <div class="text-[10px] font-bold uppercase tracking-wider cb-faint mb-1.5">Bảng màu (4 Palette)</div>
                <div class="grid grid-cols-2 gap-2">
                    ${PALETTES.map(p => `
                        <button type="button" onclick="CorbelUI.applyPalette('${p.id}')" class="cb-swatch-btn ${p.id === currentPalette ? 'is-active' : ''}">
                            <span class="grid grid-cols-2 w-7 h-7 rounded-lg overflow-hidden shrink-0" style="box-shadow:inset 0 0 0 1px rgba(0,0,0,.08)">
                                ${p.sw.map(c => `<i style="background:${c}"></i>`).join("")}
                            </span>
                            <span class="truncate">${p.label}</span>
                        </button>
                    `).join("")}
                </div>
            </div>
            <div class="mt-3 pt-2.5 border-t border-[var(--cb-line)] flex flex-wrap items-center justify-between gap-2">
                <button type="button" onclick="CorbelUI.togglePalettePopover(false); window.AsetaPerfEngine && window.AsetaPerfEngine.openSettingsModal();" class="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--cb-primary-ink)] hover:underline cursor-pointer">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/></svg>
                    <span>Đồ họa</span>
                </button>
                <button type="button" onclick="CorbelUI.toggleSound()" class="inline-flex items-center gap-1 text-[11px] font-bold cb-muted hover:text-[var(--cb-text)] cursor-pointer">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>
                    <span>Âm thanh: ${(window.AudioHelper && typeof window.AudioHelper.isSoundEnabled === 'function' && !window.AudioHelper.isSoundEnabled()) ? 'Tắt' : 'Bật'}</span>
                </button>
                <button type="button" onclick="CorbelUI.toggleShuffle()" class="inline-flex items-center gap-1 text-[11px] font-bold cb-muted hover:text-[var(--cb-text)] cursor-pointer">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 18h1.4c1.3 0 2.5-.6 3.3-1.7l6.1-8.6c.7-1.1 2-1.7 3.3-1.7H22"/><path d="m18 2 4 4-4 4"/><path d="M2 6h1.9c1.5 0 2.9.9 3.6 2.2"/><path d="M22 18h-5.9c-1.3 0-2.6-.7-3.3-1.8l-.5-.8"/><path d="m18 14 4 4-4 4"/></svg>
                    <span>Đảo câu: ${(typeof localStorage !== 'undefined' && localStorage.getItem('azota_shuffle_q') === 'true') ? 'Bật' : 'Tắt'}</span>
                </button>
            </div>
        `;
    }

    function togglePalettePopover(forceState) {
        const pop = ensurePalettePopover();
        palettePopOpen = typeof forceState === "boolean" ? forceState : !palettePopOpen;
        if (palettePopOpen) {
            // Close online popover if open
            if (window.AsetaOnlinePresence && window.AsetaOnlinePresence.togglePopover) {
                window.AsetaOnlinePresence.togglePopover(false);
            }
            renderPalettePopover();
            pop.classList.remove("hidden");
        } else {
            pop.classList.add("hidden");
        }
    }

    function toggleSound() {
        if (window.AudioHelper && typeof window.AudioHelper.toggleSound === "function") {
            const enabled = window.AudioHelper.toggleSound();
            const soundBtn = document.getElementById("toggleSoundBtn");
            if (soundBtn) soundBtn.innerHTML = enabled ? "<span>🔊</span>" : "<span>🔇</span>";
        }
        if (palettePopOpen) renderPalettePopover();
    }

    function toggleShuffle() {
        if (window.AzotaApp && typeof window.AzotaApp.toggleShuffleQuestions === "function") {
            window.AzotaApp.toggleShuffleQuestions();
        }
        if (palettePopOpen) renderPalettePopover();
    }

    function runCircularThemeTransition(flipFn) {
        // Use lightweight non-blocking CSS transition instead of document.startViewTransition,
        // because Chromium's ::view-transition top-layer intercepts/swallows real clicks for 400-800ms.
        const html = document.documentElement;
        const reduce = html.classList.contains("reduce-motion") ||
            html.classList.contains("perf-ultra-low") ||
            html.getAttribute("data-perf-no-anim") === "true" ||
            (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
        if (!reduce) {
            html.classList.add("cb-theme-xfade");
            clearTimeout(activeThemeTransition);
            activeThemeTransition = setTimeout(() => {
                html.classList.remove("cb-theme-xfade");
                activeThemeTransition = null;
            }, 220);
        }
        flipFn();
    }

    function setTheme(nextTheme, btnEl) {
        const isDarkNow = document.documentElement.classList.contains("dark");
        const wantDark = nextTheme === "dark";
        if (isDarkNow === wantDark) return;
        toggleTheme(btnEl);
    }

    function toggleTheme(btnEl) {
        const doToggle = () => {
            if (window.AzotaApp && typeof window.AzotaApp.toggleTheme === "function") {
                window.AzotaApp.toggleTheme();
            } else {
                document.documentElement.classList.toggle("dark");
            }
            if (palettePopOpen) renderPalettePopover();
        };
        runCircularThemeTransition(doToggle, btnEl || document.getElementById("toggleThemeBtn"));
    }

    // Sync active highlight on the PC Floating Bottom Dock & any legacy tabs
    function syncPrimaryTabs(viewId) {
        const map = {
            dashboard: "dashboard",
            explorer: "explorer",
            home: "explorer",
            exam: "explorer",
            result: "explorer",
            essay: "essay",
            utilities: "utilities",
            solutions: "utilities",
            gradeCalc: "utilities",
            history: "utilities",
            notebook: "utilities",
            creator: "utilities",
            bank: "utilities",
            examSchedule: "examSchedule"
        };
        const activeKey = map[viewId] || "dashboard";
        document.querySelectorAll("#corbelBottomDock [data-cb-tab], #corbelPrimaryTabs [data-cb-tab]").forEach(btn => {
            const key = btn.getAttribute("data-cb-tab");
            btn.classList.toggle("is-active", key === activeKey);
        });
    }

    function init() {
        applyPalette(loadPalette(), false);

        // Close palette popover on outside click / Escape
        document.addEventListener("pointerdown", (e) => {
            if (!palettePopOpen) return;
            const pop = document.getElementById("corbelPalettePopover");
            const btn = document.getElementById("corbelPaletteBtn");
            if (pop && !pop.contains(e.target) && (!btn || !btn.contains(e.target))) {
                togglePalettePopover(false);
            }
        });
        document.addEventListener("keydown", (e) => {
            if (e.key === "Escape" && palettePopOpen) togglePalettePopover(false);
        });

        // Observe view visibility changes so Corbel top tabs ALWAYS stay synced automatically
        const watchIds = ["dashboardView", "explorerView", "homeView", "essayView", "utilitiesView", "examScheduleView", "examView", "resultView", "solutionsView", "gradeCalcView", "historyView", "notebookView"];
        const mo = new MutationObserver(() => {
            for (const id of watchIds) {
                const el = document.getElementById(id);
                if (el && !el.classList.contains("hidden")) {
                    syncPrimaryTabs(id.replace("View", ""));
                    break;
                }
            }
        });
        watchIds.forEach(id => {
            const el = document.getElementById(id);
            if (el) mo.observe(el, { attributes: true, attributeFilter: ["class"] });
        });
    }

    // Apply saved palette immediately before first paint to prevent flash
    document.documentElement.setAttribute("data-corbel-palette", loadPalette());

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }

    window.CorbelUI = Object.freeze({
        applyPalette,
        getPalette: () => currentPalette,
        togglePalettePopover,
        toggleTheme,
        setTheme,
        toggleSound,
        toggleShuffle,
        syncPrimaryTabs,
        PALETTES
    });
})(window);
