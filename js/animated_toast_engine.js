// =========================================================================
// ASETA ANIMATED LIST TOAST ENGINE v1.0
// Inspired by 21st.dev @dillionverma/animated-list (Magic UI)
// - Pure Vanilla JS + CSS Spring Physics + FLIP Layout Transitions
// - Smart Notification Classifier (Security / Warning / Success / Sync / UI)
// - 100% XSS-Safe (textContent only, zero innerHTML with untrusted data)
// - Auto-pause on hover, click-to-dismiss, responsive Dark/Light Glass UI
// =========================================================================

(function (window, document) {
    "use strict";

    const MAX_VISIBLE_TOASTS = 4;
    const DEFAULT_DURATION_MS = 3800;
    const STYLE_ID = "aseta-animated-toast-styles";
    const STACK_ID = "asetaAnimatedToastStack";

    let toastSeq = 0;
    const activeToasts = new Map(); // id -> { el, timer, createdAt, duration, remaining, startedAt, paused }

    function injectStyles() {
        if (document.getElementById(STYLE_ID)) return;
        const style = document.createElement("style");
        style.id = STYLE_ID;
        style.textContent = `
            #${STACK_ID} {
                position: fixed;
                top: 76px;
                right: 18px;
                z-index: 99999;
                display: flex;
                flex-direction: column;
                align-items: flex-end;
                gap: 10px;
                width: min(340px, calc(100vw - 24px));
                pointer-events: none;
            }
            @media (max-width: 640px) {
                #${STACK_ID} {
                    top: 68px;
                    left: 50%;
                    right: auto;
                    transform: translateX(-50%);
                    align-items: center;
                    width: calc(100vw - 28px);
                    max-width: 340px;
                }
            }

            .aseta-al-item {
                width: 100%;
                pointer-events: auto;
                transform-origin: top center;
                will-change: transform, opacity;
            }

            .aseta-al-card {
                position: relative;
                width: 100%;
                overflow: hidden;
                border-radius: 14px;
                padding: 10px 12px;
                cursor: pointer;
                display: flex;
                align-items: center;
                gap: 10px;
                transition: transform 200ms cubic-bezier(0.22, 1, 0.36, 1),
                            box-shadow 200ms ease,
                            border-color 200ms ease;
                /* Light mode — Magic UI / Spline crisp glass */
                background: rgba(255, 255, 255, 0.94);
                backdrop-filter: blur(18px) saturate(160%);
                -webkit-backdrop-filter: blur(18px) saturate(160%);
                border: 1px solid rgba(15, 23, 42, 0.07);
                box-shadow:
                    0 0 0 1px rgba(0, 0, 0, 0.03),
                    0 2px 4px rgba(0, 0, 0, 0.05),
                    0 12px 24px rgba(0, 0, 0, 0.07);
            }
            .aseta-al-card:hover {
                transform: scale(1.025);
            }
            .dark .aseta-al-card,
            html.dark .aseta-al-card {
                background: rgba(15, 23, 42, 0.78);
                border: 1px solid rgba(255, 255, 255, 0.11);
                box-shadow:
                    0 -20px 80px -20px rgba(255, 255, 255, 0.12) inset,
                    0 14px 32px rgba(0, 0, 0, 0.45);
            }

            .aseta-al-icon {
                width: 34px;
                height: 34px;
                min-width: 34px;
                border-radius: 11px;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 16px;
                line-height: 1;
                color: #ffffff;
                box-shadow: 0 4px 12px -3px rgba(0, 0, 0, 0.25);
                user-select: none;
            }

            .aseta-al-body {
                flex: 1;
                min-width: 0;
                display: flex;
                flex-direction: column;
                gap: 2px;
            }

            .aseta-al-header {
                display: flex;
                align-items: center;
                gap: 5px;
                min-width: 0;
            }

            .aseta-al-title {
                font-size: 13.5px;
                font-weight: 700;
                line-height: 1.25;
                color: #0f172a;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .dark .aseta-al-title,
            html.dark .aseta-al-title {
                color: #ffffff;
            }

            .aseta-al-dot {
                font-size: 12px;
                color: #94a3b8;
                flex-shrink: 0;
            }

            .aseta-al-time {
                font-size: 11px;
                font-weight: 500;
                color: #64748b;
                white-space: nowrap;
                flex-shrink: 0;
            }
            .dark .aseta-al-time,
            html.dark .aseta-al-time {
                color: rgba(255, 255, 255, 0.48);
            }

            .aseta-al-desc {
                font-size: 12px;
                line-height: 1.35;
                font-weight: 450;
                color: #475569;
                display: -webkit-box;
                -webkit-line-clamp: 2;
                -webkit-box-orient: vertical;
                overflow: hidden;
                word-break: break-word;
            }
            .dark .aseta-al-desc,
            html.dark .aseta-al-desc {
                color: rgba(255, 255, 255, 0.68);
            }

            .aseta-al-close {
                align-self: flex-start;
                width: 22px;
                height: 22px;
                min-width: 22px;
                border-radius: 8px;
                border: none;
                background: transparent;
                color: #94a3b8;
                font-size: 12px;
                font-weight: 700;
                cursor: pointer;
                display: flex;
                align-items: center;
                justify-content: center;
                opacity: 0.6;
                transition: opacity 150ms ease, background 150ms ease, color 150ms ease;
            }
            .aseta-al-close:hover {
                opacity: 1;
                background: rgba(148, 163, 184, 0.16);
                color: #0f172a;
            }
            .dark .aseta-al-close:hover,
            html.dark .aseta-al-close:hover {
                color: #ffffff;
            }

            /* Spring Enter & Exit (Framer Motion stiffness: 350, damping: 40 feel) */
            @keyframes asetaAlEnter {
                0% {
                    opacity: 0;
                    transform: scale(0.55) translateY(-10px);
                }
                65% {
                    opacity: 1;
                    transform: scale(1.025) translateY(0);
                }
                100% {
                    opacity: 1;
                    transform: scale(1) translateY(0);
                }
            }
            @keyframes asetaAlExit {
                0% {
                    opacity: 1;
                    transform: scale(1);
                }
                100% {
                    opacity: 0;
                    transform: scale(0.75) translateY(-6px);
                }
            }
            .aseta-al-enter {
                animation: asetaAlEnter 380ms cubic-bezier(0.22, 1.28, 0.36, 1) forwards;
            }
            .aseta-al-exit {
                animation: asetaAlExit 230ms cubic-bezier(0.4, 0, 1, 1) forwards;
                pointer-events: none;
            }

            /* Hide legacy static #securityToast so it never doubles up */
            #securityToast {
                display: none !important;
            }

            @media (prefers-reduced-motion: reduce) {
                .aseta-al-enter, .aseta-al-exit {
                    animation-duration: 1ms !important;
                }
                .aseta-al-card:hover {
                    transform: none;
                }
            }
        `;
        document.head.appendChild(style);
    }

    function getStackContainer() {
        injectStyles();
        let stack = document.getElementById(STACK_ID);
        if (!stack && document.body) {
            stack = document.createElement("div");
            stack.id = STACK_ID;
            stack.setAttribute("role", "status");
            stack.setAttribute("aria-live", "polite");
            document.body.appendChild(stack);
        }
        return stack;
    }

    function stripLeadingEmoji(text) {
        return String(text || "")
            .replace(/^[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F\u200D\s]+/u, "")
            .trim();
    }

    function shortenMessage(text) {
        let s = stripLeadingEmoji(text).replace(/\s+/g, " ").trim();
        if (!s) return "";

        // Rút gọn các mẫu câu dài quen thuộc trong hệ thống
        const mSwitch = s.match(/Đã chuyển sang tài khoản:\s*[^(@]+(\(@[^)]+\))?/i);
        if (mSwitch) {
            const handle = s.match(/@[A-Za-z0-9_]+/);
            return handle ? `Đã chuyển sang ${handle[0]}` : "Đã chuyển tài khoản";
        }
        const mWelcome = s.match(/Chào mừng\s+([^(!@]+)/i);
        if (mWelcome) {
            return `Chào mừng ${mWelcome[1].trim()}`;
        }
        if (/Phát hiện thao tác quá nhanh/i.test(s)) return "Thao tác quá nhanh, chờ 1 giây";
        if (/Mật khẩu Admin không đúng/i.test(s)) return "Sai mật khẩu Admin";
        if (/đăng xuất an toàn/i.test(s)) return "Đã đăng xuất an toàn";
        if (/lưu thay đổi hồ sơ thành công/i.test(s)) return "Đã lưu hồ sơ";
        if (/Đã dọn sạch\s+\d+/i.test(s)) {
            const n = s.match(/\d+/);
            return n ? `Đã dọn ${n[0]} mục cache tạm` : "Đã dọn cache tạm";
        }
        if (/Đã chuyển đồ họa sang:/i.test(s)) {
            const mode = s.split(":")[1] || "";
            return `Đồ họa: ${mode.trim().split(/[(.!]/)[0].trim()}`;
        }
        if (/Đã đồng bộ Lịch Thi/i.test(s)) return "Đã đồng bộ lịch thi mới nhất";
        if (/Đã đồng bộ thông báo/i.test(s)) return "Đã đồng bộ tin trường";
        if (/Đang dùng dữ liệu dự phòng/i.test(s)) return "Đang dùng dữ liệu dự phòng";

        // Bỏ các câu thừa sau dấu chấm than / chấm nếu chuỗi quá dài
        if (s.length > 64) {
            const firstSentence = s.split(/[.!]/)[0].trim();
            if (firstSentence.length >= 12 && firstSentence.length <= 64) {
                s = firstSentence;
            }
        }
        if (s.length > 64) {
            s = s.slice(0, 61).trimEnd() + "…";
        }
        return s;
    }

    function classifyNotification(input) {
        if (input && typeof input === "object") {
            const presets = {
                success: { title: "Thành công", icon: "✅", color: "#00C9A7" },
                error: { title: "Bảo mật", icon: "🛡️", color: "#FF3D71" },
                warning: { title: "Lưu ý", icon: "⚠️", color: "#FFB800" },
                info: { title: "Thông báo", icon: "💬", color: "#1E86FF" },
                sync: { title: "Đồng bộ", icon: "🔄", color: "#1E86FF" },
                theme: { title: "Giao diện", icon: "✨", color: "#8B5CF6" }
            };
            const p = presets[input.type] || presets.info;
            return {
                title: input.title || p.title,
                description: shortenMessage(input.description || input.message || ""),
                icon: input.icon || p.icon,
                color: input.color || p.color,
                duration: Number(input.duration) || DEFAULT_DURATION_MS
            };
        }

        const raw = String(input || "").trim();
        const lower = raw.toLowerCase();
        const cleanDesc = shortenMessage(raw) || raw;

        // 1. Security / Error / Denied
        if (
            raw.startsWith("❌") ||
            lower.includes("mật khẩu") ||
            lower.includes("bị từ chối") ||
            lower.includes("không hợp lệ") ||
            lower.includes("thất bại") ||
            lower.includes("lỗi")
        ) {
            return {
                title: lower.includes("mật khẩu") || lower.includes("từ chối") ? "Bảo mật tài khoản" : "Thao tác thất bại",
                description: cleanDesc,
                icon: lower.includes("mật khẩu") || lower.includes("từ chối") ? "🛡️" : "❌",
                color: "#FF3D71",
                duration: 4400
            };
        }

        // 2. Rate-limit / Warning
        if (
            raw.startsWith("⚠️") ||
            lower.includes("quá nhanh") ||
            lower.includes("cảnh báo") ||
            lower.includes("bảo vệ hệ thống") ||
            lower.includes("dữ liệu dự phòng")
        ) {
            return {
                title: lower.includes("quá nhanh") ? "Chống spam hệ thống" : "Lưu ý hệ thống",
                description: cleanDesc,
                icon: "⚠️",
                color: "#FFB800",
                duration: 4200
            };
        }

        // 3. Appearance / Tet Festive / Performance
        if (
            raw.startsWith("🏮") ||
            raw.startsWith("🧧") ||
            raw.startsWith("🌸") ||
            raw.startsWith("🎄") ||
            raw.startsWith("✨") ||
            raw.startsWith("⚡") ||
            lower.includes("tết") ||
            lower.includes("xuân") ||
            lower.includes("giáng sinh") ||
            lower.includes("đồ họa") ||
            lower.includes("giao diện")
        ) {
            const isPerf = raw.startsWith("⚡") || lower.includes("đồ họa");
            const isTet = raw.startsWith("🏮") || raw.startsWith("🧧") || raw.startsWith("🌸") || lower.includes("tết") || lower.includes("xuân");
            return {
                title: isPerf ? "Hiệu năng & Đồ họa" : (isTet ? "Giao diện Tết 2027" : "Tùy chỉnh giao diện"),
                description: cleanDesc,
                icon: isPerf ? "⚡" : (isTet ? "🏮" : "✨"),
                color: isTet ? "#E11D48" : "#8B5CF6",
                duration: 3400
            };
        }

        // 4. Sync / School news / Schedule
        if (
            raw.startsWith("🔄") ||
            raw.startsWith("📢") ||
            lower.includes("đồng bộ") ||
            lower.includes("lịch thi") ||
            lower.includes("thông báo trường") ||
            lower.includes("lịch tuần")
        ) {
            return {
                title: "Cập nhật dữ liệu",
                description: cleanDesc,
                icon: raw.startsWith("📢") ? "📢" : "🔄",
                color: "#1E86FF",
                duration: 3600
            };
        }

        // 5. Logout
        if (raw.startsWith("🚪") || lower.includes("đăng xuất")) {
            return {
                title: "Phiên đăng nhập",
                description: cleanDesc,
                icon: "🚪",
                color: "#1E86FF",
                duration: 3400
            };
        }

        // 6. Welcome / Account / Success / Save / Pin / Cache clean
        if (
            raw.startsWith("✅") ||
            raw.startsWith("🎉") ||
            raw.startsWith("👋") ||
            raw.startsWith("💾") ||
            raw.startsWith("🧹") ||
            raw.startsWith("🔖") ||
            raw.startsWith("🔥") ||
            lower.includes("thành công") ||
            lower.includes("chào mừng") ||
            lower.includes("đã lưu") ||
            lower.includes("đã chuyển") ||
            lower.includes("đã dọn") ||
            lower.includes("đã ghim") ||
            lower.includes("exp")
        ) {
            const icon = raw.startsWith("🎉") ? "🎉"
                : raw.startsWith("👋") ? "👋"
                : raw.startsWith("💾") ? "💾"
                : raw.startsWith("🧹") ? "🧹"
                : raw.startsWith("🔖") ? "🔖"
                : raw.startsWith("🔥") ? "🔥"
                : "✅";
            const title = lower.includes("chào mừng") ? "Chào mừng trở lại"
                : lower.includes("tài khoản") ? "Tài khoản Aseta"
                : lower.includes("cache") ? "Tối ưu bộ nhớ"
                : "Hoàn tất";
            return {
                title,
                description: cleanDesc,
                icon,
                color: "#00C9A7",
                duration: 3600
            };
        }

        // 7. User role / Account info
        if (raw.startsWith("👤")) {
            return {
                title: "Thông tin tài khoản",
                description: cleanDesc,
                icon: "👤",
                color: "#1E86FF",
                duration: 3800
            };
        }

        return {
            title: "Thông báo Aseta",
            description: cleanDesc,
            icon: "🔔",
            color: "#1E86FF",
            duration: DEFAULT_DURATION_MS
        };
    }

    function formatNowTime() {
        try {
            const now = new Date();
            const hh = String(now.getHours()).padStart(2, "0");
            const mm = String(now.getMinutes()).padStart(2, "0");
            return `${hh}:${mm}`;
        } catch (_) {
            return "Vừa xong";
        }
    }

    function animateExistingItemsFLIP(stack, firstRects) {
        if (!firstRects || firstRects.size === 0) return;
        firstRects.forEach((firstRect, el) => {
            if (!el.isConnected) return;
            const lastRect = el.getBoundingClientRect();
            const dy = firstRect.top - lastRect.top;
            if (Math.abs(dy) < 1) return;
            el.style.transition = "none";
            el.style.transform = `translateY(${dy}px)`;
            // Force reflow
            void el.offsetHeight;
            el.style.transition = "transform 340ms cubic-bezier(0.22, 1.2, 0.36, 1)";
            el.style.transform = "";
            setTimeout(() => {
                if (el.isConnected) el.style.transition = "";
            }, 360);
        });
    }

    function dismiss(id) {
        const entry = activeToasts.get(id);
        if (!entry) return;
        clearTimeout(entry.timer);
        activeToasts.delete(id);

        const el = entry.el;
        if (!el || !el.isConnected) return;
        el.classList.remove("aseta-al-enter");
        el.classList.add("aseta-al-exit");
        setTimeout(() => {
            if (el.isConnected) el.remove();
        }, 230);
    }

    function show(msgOrOptions) {
        const cfg = classifyNotification(msgOrOptions);
        if (!cfg.description) return null;

        // Ưu tiên hiển thị trực tiếp ngay trên Dynamic Island chuẩn iPhone (không hiện trùng 2 nơi)
        if (window.AsetaLivingDesk && window.AsetaLivingDesk.DynamicIsland && typeof window.AsetaLivingDesk.DynamicIsland.notify === "function") {
            window.AsetaLivingDesk.DynamicIsland.notify(cfg);
            return "island";
        }

        const stack = getStackContainer();
        if (!stack) return null;

        // Capture current positions for FLIP layout animation (like Framer Motion layout)
        const firstRects = new Map();
        Array.from(stack.children).forEach(child => {
            firstRects.set(child, child.getBoundingClientRect());
        });

        // Enforce max visible items (remove oldest at the bottom)
        if (activeToasts.size >= MAX_VISIBLE_TOASTS) {
            const oldestId = activeToasts.keys().next().value;
            if (oldestId !== undefined) dismiss(oldestId);
        }

        const id = ++toastSeq;
        const itemEl = document.createElement("div");
        itemEl.className = "aseta-al-item aseta-al-enter";
        itemEl.dataset.toastId = String(id);

        const card = document.createElement("figure");
        card.className = "aseta-al-card";

        const iconBox = document.createElement("div");
        iconBox.className = "aseta-al-icon";
        iconBox.style.backgroundColor = cfg.color;
        iconBox.textContent = cfg.icon;

        const body = document.createElement("div");
        body.className = "aseta-al-body";

        const header = document.createElement("figcaption");
        header.className = "aseta-al-header";

        const titleEl = document.createElement("span");
        titleEl.className = "aseta-al-title";
        titleEl.textContent = cfg.title;

        const dotEl = document.createElement("span");
        dotEl.className = "aseta-al-dot";
        dotEl.textContent = "·";

        const timeEl = document.createElement("span");
        timeEl.className = "aseta-al-time";
        timeEl.textContent = formatNowTime();

        header.appendChild(titleEl);
        header.appendChild(dotEl);
        header.appendChild(timeEl);

        const descEl = document.createElement("p");
        descEl.className = "aseta-al-desc";
        descEl.textContent = cfg.description;

        body.appendChild(header);
        body.appendChild(descEl);

        const closeBtn = document.createElement("button");
        closeBtn.type = "button";
        closeBtn.className = "aseta-al-close";
        closeBtn.setAttribute("aria-label", "Đóng thông báo");
        closeBtn.textContent = "✕";
        closeBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            dismiss(id);
        });

        card.appendChild(iconBox);
        card.appendChild(body);
        card.appendChild(closeBtn);
        itemEl.appendChild(card);

        // Prepend newest item at the top (matching AnimatedList .reverse() order)
        stack.insertBefore(itemEl, stack.firstChild);
        animateExistingItemsFLIP(stack, firstRects);

        const entry = {
            el: itemEl,
            remaining: cfg.duration,
            startedAt: Date.now(),
            paused: false,
            timer: null
        };

        const startTimer = () => {
            entry.startedAt = Date.now();
            entry.timer = setTimeout(() => dismiss(id), entry.remaining);
        };

        card.addEventListener("mouseenter", () => {
            if (entry.paused) return;
            entry.paused = true;
            clearTimeout(entry.timer);
            entry.remaining = Math.max(800, entry.remaining - (Date.now() - entry.startedAt));
        });

        card.addEventListener("mouseleave", () => {
            if (!entry.paused) return;
            entry.paused = false;
            startTimer();
        });

        card.addEventListener("click", () => dismiss(id));

        activeToasts.set(id, entry);
        startTimer();
        return id;
    }

    function clearAll() {
        Array.from(activeToasts.keys()).forEach(dismiss);
    }

    window.AsetaAnimatedToast = Object.freeze({
        version: "1.0",
        show,
        dismiss,
        clearAll
    });
})(window, document);
