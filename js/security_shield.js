// =========================================================================
// ASETA SECURITY SHIELD v4.0 + SAFESTORAGE + DIAGNOSTICS
// Lightweight zero-lag core loaded before all other modules:
// 1. Anti-Clickjacking / Frame-Busting guard
// 2. Strict XSS, Bidirectional-Spoof, URL & Avatar DataURL sanitization
// 3. Prototype-Pollution-safe JSON parsing
// 4. Salted SHA-256 PIN hashing & constant-time comparison
// 5. Reverse-Tabnabbing guard (enforces rel="noopener noreferrer")
// 6. Anti-Admin-Spoofing visibility-aware integrity guard
// 7. AsetaStorage: Quota-safe localStorage wrapper + account-scoped keys
// 8. AsetaDiagnostics: Lightweight ring-buffer telemetry for Admin panel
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
        try {
            document.documentElement.style.opacity = "0";
            setTimeout(() => {
                document.documentElement.innerHTML = "<div style='padding:40px;font-family:sans-serif;text-align:center'><h2>🛡️ Bảo vệ chống Clickjacking</h2><p>Vui lòng mở Aseta trực tiếp trên trình duyệt chính.</p></div>";
                document.documentElement.style.opacity = "1";
            }, 50);
        } catch (__) {}
    }

    const SALT_PREFIX = "aseta_11a7_v4_salt::";
    const DIAG_LIMIT = 30;
    const diagLogs = [];

    function pushDiag(level, scope, message) {
        try {
            diagLogs.unshift({
                ts: Date.now(),
                level: level || "warn",
                scope: String(scope || "core").slice(0, 32),
                message: String(message || "").slice(0, 180)
            });
            if (diagLogs.length > DIAG_LIMIT) diagLogs.length = DIAG_LIMIT;
        } catch (_) {}
    }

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
        } catch (err) {
            pushDiag("warn", "json", err && err.message ? err.message : "Invalid JSON");
            return fallback;
        }
    }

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
        let h1 = 0x811c9dc5;
        let h2 = 0x01000193;
        for (let i = 0; i < msg.length; i++) {
            const c = msg.charCodeAt(i);
            h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
            h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
        }
        return h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0");
    }

    // =========================================================================
    // SAFESTORAGE — QUOTA-SAFE & ACCOUNT-SCOPED STORAGE
    // =========================================================================
    const EXPENDABLE_CACHE_PREFIXES = [
        "aseta_school_news",
        "school_news_",
        "aseta_solutions_cache",
        "azota_solutions_cache",
        "aseta_presence_cache",
        "aseta_profiles_cache",
        "aseta_exam_schedule_cache",
        "aseta_gist_etag"
    ];

    function getCurrentAccountId() {
        try {
            const id = localStorage.getItem("azota_current_account_id");
            if (id && /^[A-Za-z0-9_-]{2,48}$/.test(id)) return id;
        } catch (_) {}
        return "guest";
    }

    function scopedKey(baseKey, accountId) {
        const id = accountId || getCurrentAccountId();
        return `${baseKey}__${id}`;
    }

    function clearSafeCaches() {
        let removed = 0;
        try {
            const keysToRemove = [];
            for (let i = 0; i < localStorage.length; i++) {
                const k = localStorage.key(i);
                if (!k) continue;
                if (EXPENDABLE_CACHE_PREFIXES.some(p => k.startsWith(p))) {
                    keysToRemove.push(k);
                }
            }
            keysToRemove.forEach(k => {
                try {
                    localStorage.removeItem(k);
                    removed++;
                } catch (_) {}
            });
            pushDiag("info", "storage", `Cleared ${removed} expendable cache entries`);
        } catch (_) {}
        return removed;
    }

    function safeSet(key, value) {
        const strVal = typeof value === "string" ? value : JSON.stringify(value);
        try {
            localStorage.setItem(key, strVal);
            return true;
        } catch (err) {
            pushDiag("warn", "storage", `Quota error on ${key}, evicting caches...`);
            clearSafeCaches();
            try {
                localStorage.setItem(key, strVal);
                return true;
            } catch (err2) {
                pushDiag("error", "storage", `Write failed after cleanup on ${key}: ${err2 && err2.name}`);
                return false;
            }
        }
    }

    function safeGet(key, fallback = null) {
        try {
            const v = localStorage.getItem(key);
            return v !== null ? v : fallback;
        } catch (_) {
            return fallback;
        }
    }

    function safeGetJson(key, fallback = null) {
        const raw = safeGet(key, null);
        if (raw === null) return fallback;
        return safeJsonParse(raw, fallback);
    }

    function safeSetJson(key, obj) {
        try {
            return safeSet(key, JSON.stringify(obj));
        } catch (err) {
            pushDiag("error", "storage", `JSON stringify failed for ${key}`);
            return false;
        }
    }

    function getUsageStats() {
        let totalChars = 0;
        let keyCount = 0;
        try {
            keyCount = localStorage.length;
            for (let i = 0; i < keyCount; i++) {
                const k = localStorage.key(i);
                const v = k ? localStorage.getItem(k) : "";
                totalChars += (k ? k.length : 0) + (v ? v.length : 0);
            }
        } catch (_) {}
        const bytes = totalChars * 2; // UTF-16
        const kb = Math.round(bytes / 102.4) / 10;
        const maxKb = 5120;
        const pct = Math.min(100, Math.round((kb / maxKb) * 100));
        return { bytes, kb, maxKb, pct, keyCount };
    }

    // Account-scoped Mistake Notebook (auto-migrates legacy shared key once)
    function getMistakeNotebook(accountId) {
        const accId = accountId || getCurrentAccountId();
        const key = scopedKey("azota_mistake_notebook", accId);
        let list = safeGetJson(key, null);
        if (Array.isArray(list)) return list;
        // One-time migration from legacy unscoped key if present
        const legacy = safeGetJson("azota_mistake_notebook", null);
        if (Array.isArray(legacy) && legacy.length > 0 && !safeGet("azota_notebook_migrated_v4")) {
            safeSetJson(key, legacy);
            safeSet("azota_notebook_migrated_v4", accId);
            return legacy;
        }
        return [];
    }

    function setMistakeNotebook(list, accountId) {
        const key = scopedKey("azota_mistake_notebook", accountId);
        return safeSetJson(key, Array.isArray(list) ? list : []);
    }

    // Account-scoped In-Progress Exam Draft
    function getInProgressExam(accountId) {
        const accId = accountId || getCurrentAccountId();
        const key = scopedKey("azota_in_progress", accId);
        const scoped = safeGetJson(key, null);
        if (scoped) return scoped;
        const legacy = safeGetJson("azota_in_progress", null);
        if (legacy && (!legacy.accountId || legacy.accountId === accId)) {
            return legacy;
        }
        return null;
    }

    function setInProgressExam(payload, accountId) {
        const accId = accountId || getCurrentAccountId();
        const key = scopedKey("azota_in_progress", accId);
        const enriched = payload && typeof payload === "object" ? { ...payload, accountId: accId } : payload;
        return safeSetJson(key, enriched);
    }

    function clearInProgressExam(accountId) {
        const accId = accountId || getCurrentAccountId();
        try {
            localStorage.removeItem(scopedKey("azota_in_progress", accId));
            const legacy = safeGetJson("azota_in_progress", null);
            if (!legacy || !legacy.accountId || legacy.accountId === accId) {
                localStorage.removeItem("azota_in_progress");
            }
        } catch (_) {}
    }

    // Account-scoped view over exam history (preserves cloud reconciler compatibility)
    function getExamHistory(allAccounts = false, accountId) {
        const all = safeGetJson("azota_exam_history", []);
        if (!Array.isArray(all)) return [];
        if (allAccounts) return all;
        const accId = accountId || getCurrentAccountId();
        return all.filter(item => item && (item.accountId === accId || (!item.accountId && accId === "acc_vanthua")));
    }

    function clearScopedExamHistory(accountId) {
        const accId = accountId || getCurrentAccountId();
        const all = safeGetJson("azota_exam_history", []);
        if (!Array.isArray(all)) return;
        const remaining = all.filter(item => item && item.accountId && item.accountId !== accId);
        safeSetJson("azota_exam_history", remaining);
    }

    // Reverse-tabnabbing shield on dynamically opened links
    function hardenExternalLinks() {
        document.addEventListener("click", (e) => {
            const link = e.target && e.target.closest ? e.target.closest('a[target="_blank"]') : null;
            if (!link) return;
            const href = link.getAttribute("href") || "";
            if (!isSafeUrl(href)) {
                e.preventDefault();
                pushDiag("warn", "security", `Blocked unsafe URL: ${href.slice(0, 48)}`);
                return;
            }
            const rel = (link.getAttribute("rel") || "").toLowerCase();
            if (!rel.includes("noopener") || !rel.includes("noreferrer")) {
                link.setAttribute("rel", "noopener noreferrer");
            }
        }, { passive: false });
    }

    // Anti-Admin-Spoofing visibility-aware integrity check
    function startIntegrityGuard() {
        const check = () => {
            if (document.hidden) return;
            try {
                const curId = localStorage.getItem("azota_current_account_id");
                const ssActive = sessionStorage.getItem("azota_session_active_3d");
                if ((curId === "acc_vanthua" || curId === "acc_admin") && ssActive !== "true") {
                    localStorage.removeItem("azota_session_active_3d");
                    localStorage.removeItem("azota_auth_logged_in");
                    localStorage.setItem("azota_current_account_id", "acc_ngocbinh");
                    pushDiag("warn", "security", "Reset unverified admin session token");
                }
            } catch (_) {}
        };
        check();
        setInterval(check, 30000);
        document.addEventListener("visibilitychange", () => {
            if (!document.hidden) check();
        });
    }

    const AsetaSecurity = Object.freeze({
        version: "4.0",
        escapeHTML,
        sanitizeText,
        isSafeUrl,
        isSafeAvatarDataUrl,
        safeJsonParse,
        constantTimeEqual,
        sha256Salted
    });

    const AsetaStorage = Object.freeze({
        getCurrentAccountId,
        scopedKey,
        safeGet,
        safeSet,
        safeGetJson,
        safeSetJson,
        clearSafeCaches,
        getUsageStats,
        getMistakeNotebook,
        setMistakeNotebook,
        getInProgressExam,
        setInProgressExam,
        clearInProgressExam,
        getExamHistory,
        clearScopedExamHistory
    });

    const AsetaDiagnostics = Object.freeze({
        warn: (scope, msg) => pushDiag("warn", scope, msg),
        error: (scope, msg) => pushDiag("error", scope, msg),
        info: (scope, msg) => pushDiag("info", scope, msg),
        getLogs: () => diagLogs.slice(),
        clear: () => { diagLogs.length = 0; }
    });

    function defineLockedGlobal(name, val) {
        try {
            Object.defineProperty(window, name, { value: val, writable: false, configurable: false });
        } catch (_) {
            window[name] = val;
        }
    }

    defineLockedGlobal("AsetaSecurity", AsetaSecurity);
    defineLockedGlobal("AsetaStorage", AsetaStorage);
    defineLockedGlobal("AsetaDiagnostics", AsetaDiagnostics);

    hardenExternalLinks();
    startIntegrityGuard();
})(window);
