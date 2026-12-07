// =========================================================================
// ASETA SECURITY SHIELD v3.0 — LIGHTWEIGHT ZERO-LAG PROTECTION
// Protects against 3rd-party attacks without degrading 60fps smoothness:
// 1. Anti-Clickjacking / Frame-Busting guard
// 2. Strict XSS, Bidirectional-Spoof, URL & Avatar DataURL sanitization
// 3. Prototype-Pollution-safe JSON parsing
// 4. Salted SHA-256 PIN hashing & constant-time comparison
// 5. Reverse-Tabnabbing guard (enforces rel="noopener noreferrer")
// 6. Anti-Admin-Spoofing localStorage integrity check
// =========================================================================

(function (window) {
    "use strict";

    // 1. Anti-Clickjacking: prevent unauthorized 3rd-party sites from framing Aseta
    try {
        if (window.top !== window.self) {
            const topOrigin = document.referrer ? new URL(document.referrer).origin : "";
            if (topOrigin && topOrigin !== window.location.origin) {
                window.top.location = window.self.location.href;
            }
        }
    } catch (_) {
        // Cross-origin frame detected — blur/hide login inputs to thwart UI redressing
        try {
            document.documentElement.style.opacity = "0";
            setTimeout(() => { document.documentElement.innerHTML = "<div style='padding:40px;font-family:sans-serif;text-align:center'><h2>🛡️ Bảo vệ chống Clickjacking</h2><p>Vui lòng mở Aseta trực tiếp trên trình duyệt chính.</p></div>"; document.documentElement.style.opacity = "1"; }, 50);
        } catch (__) {}
    }

    const SALT_PREFIX = "aseta_11a7_v3_salt::";

    function escapeHTML(str) {
        return String(str == null ? "" : str)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function sanitizeText(str, maxLen = 120) {
        return String(str == null ? "" : str)
            // Strip HTML tags & invisible bidi spoofing / control chars
            .replace(/<[^>]*>/g, "")
            .replace(/[\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g, "")
            .replace(/\s+/g, " ")
            .trim()
            .slice(0, maxLen);
    }

    function isSafeUrl(url) {
        if (typeof url !== "string") return false;
        const trimmed = url.trim();
        if (!trimmed) return false;
        if (/^(javascript|vbscript|data):/i.test(trimmed)) return false;
        if (trimmed.startsWith("/") || trimmed.startsWith("./") || trimmed.startsWith("../") || trimmed.startsWith("#")) {
            return true;
        }
        try {
            const parsed = new URL(trimmed);
            return parsed.protocol === "https:" || parsed.protocol === "http:";
        } catch (_) {
            return false;
        }
    }

    function isSafeAvatarDataUrl(url) {
        if (typeof url !== "string" || !url) return false;
        if (url.length > 42000) return false;
        // Strictly allow ONLY raster jpeg/png/webp — NEVER svg+xml (XSS vector)
        return /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(url);
    }

    function safeJsonParse(raw, fallback = null) {
        if (typeof raw !== "string" || !raw) return fallback;
        try {
            return JSON.parse(raw, (key, value) => {
                if (key === "__proto__" || key === "constructor" || key === "prototype") {
                    return undefined;
                }
                return value;
            });
        } catch (_) {
            return fallback;
        }
    }

    // Constant-time string comparison (prevents timing side-channels)
    function constantTimeEqual(a, b) {
        const sa = String(a || "");
        const sb = String(b || "");
        let diff = sa.length ^ sb.length;
        const len = Math.max(sa.length, sb.length);
        for (let i = 0; i < len; i++) {
            diff |= (sa.charCodeAt(i) || 0) ^ (sb.charCodeAt(i) || 0);
        }
        return diff === 0;
    }

    // Fast synchronous hash (FNV-1a 64-bit hex pair) + Web Crypto SHA-256 async helper
    async function sha256Salted(input) {
        const msg = SALT_PREFIX + String(input || "");
        try {
            if (window.crypto && window.crypto.subtle) {
                const buf = new TextEncoder().encode(msg);
                const hashBuf = await window.crypto.subtle.digest("SHA-256", buf);
                return Array.from(new Uint8Array(hashBuf))
                    .map(b => b.toString(16).padStart(2, "0"))
                    .join("");
            }
        } catch (_) {}
        // Lightweight fallback when crypto.subtle unavailable (e.g., plain HTTP LAN)
        let h1 = 0x811c9dc5;
        let h2 = 0x01000193;
        for (let i = 0; i < msg.length; i++) {
            const c = msg.charCodeAt(i);
            h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
            h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
        }
        return h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0");
    }

    // Reverse-tabnabbing shield on dynamically opened links
    function hardenExternalLinks() {
        document.addEventListener("click", (e) => {
            const link = e.target && e.target.closest ? e.target.closest('a[target="_blank"]') : null;
            if (!link) return;
            const href = link.getAttribute("href") || "";
            if (!isSafeUrl(href)) {
                e.preventDefault();
                return;
            }
            const rel = (link.getAttribute("rel") || "").toLowerCase();
            if (!rel.includes("noopener") || !rel.includes("noreferrer")) {
                link.setAttribute("rel", "noopener noreferrer");
            }
        }, { passive: false });
    }

    // Anti-Admin-Spoofing lightweight integrity check
    function startIntegrityGuard() {
        const check = () => {
            try {
                const curId = localStorage.getItem("azota_current_account_id");
                const ssActive = sessionStorage.getItem("azota_session_active_3d");
                if ((curId === "acc_vanthua" || curId === "acc_admin") && ssActive !== "true") {
                    localStorage.removeItem("azota_session_active_3d");
                    localStorage.removeItem("azota_auth_logged_in");
                    localStorage.setItem("azota_current_account_id", "acc_ngocbinh");
                }
            } catch (_) {}
        };
        check();
        setInterval(check, 20000);
    }

    const AsetaSecurity = Object.freeze({
        version: "3.0",
        escapeHTML,
        sanitizeText,
        isSafeUrl,
        isSafeAvatarDataUrl,
        safeJsonParse,
        constantTimeEqual,
        sha256Salted
    });

    try {
        Object.defineProperty(window, "AsetaSecurity", {
            value: AsetaSecurity,
            writable: false,
            configurable: false
        });
    } catch (_) {
        window.AsetaSecurity = AsetaSecurity;
    }

    hardenExternalLinks();
    startIntegrityGuard();
})(window);
