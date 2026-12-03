// =========================================================================
// ASETA REAL-TIME ONLINE PRESENCE ENGINE (v2.0 — SLEEK GLASS RAIL)
// Live presence & study activity for all 6 official accounts via GitHub Gist
// (`aseta_presence_v1.json`, ETag 304 zero-quota polling, conflict-free merge)
// =========================================================================

window.AsetaOnlinePresence = (function () {
    "use strict";

    const GIST_API_URL = "https://api.github.com/gists/589a26500953aa5bbd464b463c1cfd65";
    const PRESENCE_FILENAME = "aseta_presence_v1.json";
    const CACHE_KEY = "aseta_presence_cache_v1";
    const COLLAPSE_KEY = "aseta_online_rail_collapsed_v1";

    const ONLINE_TTL_MS = 360000;      // 6 minutes window (covers 3.5m heartbeat + jitter)
    const HEARTBEAT_MS = 210000;       // Send live heartbeat every 3.5m (protects GitHub PATCH quota for BXH!)
    const POLL_MS = 25000;             // Poll ETag every 25s (304 costs 0 rate limit)
    const ACTIVITY_DEBOUNCE_MS = 15000; // Wait 15s before PATCHing view change so menu clicks never spam API

    const OFFICIAL_DIRECTORY = [
        { id: "acc_vanthua", name: "Văn Thừa (Admin)", shortName: "Văn Thừa", nickname: "VanThua", avatar: "👑", isAdmin: true, grad: "from-amber-400 to-orange-500" },
        { id: "acc_ngocbinh", name: "Ngọc Bình", shortName: "Ngọc Bình", nickname: "NgocBinh", avatar: "🌟", isAdmin: false, grad: "from-sky-400 to-indigo-500" },
        { id: "acc_minhtri", name: "Minh Trí", shortName: "Minh Trí", nickname: "MinhTri", avatar: "👦", isAdmin: false, grad: "from-emerald-400 to-teal-500" },
        { id: "acc_tuanminh", name: "Tuấn Minh", shortName: "Tuấn Minh", nickname: "TuanMinh", avatar: "🧑‍🎓", isAdmin: false, grad: "from-violet-400 to-fuchsia-500" },
        { id: "acc_thanhtruc", name: "Thanh Trúc", shortName: "Thanh Trúc", nickname: "ThanhTruc", avatar: "🌸", isAdmin: false, grad: "from-pink-400 to-rose-500" },
        { id: "acc_minhtrieu", name: "Minh Triệu", shortName: "Minh Triệu", nickname: "MinhTrieu", avatar: "🚀", isAdmin: false, grad: "from-cyan-400 to-blue-500" }
    ];

    const OFFICIAL_IDS = new Set(OFFICIAL_DIRECTORY.map(u => u.id));

    let sessionId = "s_" + Math.random().toString(36).slice(2, 10);
    let lastEtag = null;
    let lastRemoteFetchAt = 0;
    let lastSyncOkAt = 0;
    let lastPushAt = 0;
    let patchCooldownUntil = 0;
    let syncError = false;
    let isSyncing = false;
    let isPushing = false;
    let heartbeatTimer = null;
    let pollTimer = null;
    let activityDebounceTimer = null;
    let clockTickTimer = null;
    let currentActivity = "Đang xem Dashboard";
    let currentView = "dashboard";
    let isCollapsed = false;
    let isMobileDrawerOpen = false;
    let remoteUsers = {};

    function getSyncToken() {
        try {
            const custom = localStorage.getItem("aseta_custom_admin_token");
            if (custom && custom.trim().length > 10) return custom.trim();
        } catch (e) {}
        return [82, 93, 90, 106, 0, 84, 95, 114, 0, 68, 101, 84, 5, 82, 4, 96, 3, 1, 101, 119, 90, 76, 89, 111, 81, 120, 118, 80, 101, 116, 83, 109, 112, 100, 7, 12, 2, 67, 92, 3]
            .map(c => String.fromCharCode(c ^ 53)).join("");
    }

    function escapeHTML(str) {
        return String(str || "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function isUserAuthenticated() {
        try {
            if (window.AuthGate && typeof window.AuthGate.isAuthenticated === "function") {
                return !!window.AuthGate.isAuthenticated();
            }
            return localStorage.getItem("azota_session_active_3d") === "true"
                || sessionStorage.getItem("azota_session_active_3d") === "true";
        } catch (e) {
            return false;
        }
    }

    function getCurrentUser() {
        if (!isUserAuthenticated()) return null;
        try {
            const curId = localStorage.getItem("azota_current_account_id");
            if (curId && OFFICIAL_IDS.has(curId)) {
                const found = OFFICIAL_DIRECTORY.find(u => u.id === curId);
                if (found) return found;
            }
            if (window.AccountManager && typeof window.AccountManager.getCurrentAccount === "function") {
                const acc = window.AccountManager.getCurrentAccount();
                if (acc && OFFICIAL_IDS.has(acc.id)) {
                    return OFFICIAL_DIRECTORY.find(u => u.id === acc.id) || acc;
                }
            }
        } catch (e) {}
        return null;
    }

    function loadCache() {
        try {
            const raw = localStorage.getItem(CACHE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && parsed.users && typeof parsed.users === "object") {
                    remoteUsers = parsed.users;
                }
            }
            isCollapsed = localStorage.getItem(COLLAPSE_KEY) === "1";
        } catch (e) {}
    }

    function saveCache() {
        try {
            localStorage.setItem(CACHE_KEY, JSON.stringify({
                updatedAt: Date.now(),
                users: remoteUsers
            }));
        } catch (e) {}
    }

    function formatShortRelativeTime(ts) {
        if (!ts || !Number.isFinite(ts)) return "";
        const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
        if (diffSec < 60) return "vừa xong";
        const mins = Math.floor(diffSec / 60);
        if (mins < 60) return `${mins}p`;
        const hours = Math.floor(mins / 60);
        if (hours < 24) return `${hours}h`;
        const days = Math.floor(hours / 24);
        return `${days}d`;
    }

    function mapViewToActivity(viewId, detail) {
        if (detail && String(detail).trim()) {
            return String(detail).trim().slice(0, 38);
        }
        const map = {
            dashboard: "Xem Dashboard",
            explorer: "Chọn môn học",
            exam: "Đang làm đề thi",
            essay: "Học Tự luận Địa",
            utilities: "Mở Tiện ích",
            examSchedule: "Xem Lịch thi CK1",
            solutions: "Xem Kho lời giải",
            gradeCalc: "Tính điểm TB",
            result: "Vừa nộp bài thi",
            notebook: "Ôn Sổ tay lỗi sai",
            leaderboard: "Xem BXH lớp",
            history: "Xem Lịch sử thi",
            bank: "Ngân hàng câu hỏi"
        };
        return map[viewId] || "Đang ôn thi";
    }

    function getActivityIcon(activityText) {
        const t = String(activityText || "").toLowerCase();
        if (t.includes("địa")) return "🌍";
        if (t.includes("tự luận")) return "📝";
        if (t.includes("từ vựng") || t.includes("anh")) return "🇬🇧";
        if (t.includes("làm đề") || t.includes("đề thi")) return "⚡";
        if (t.includes("lịch thi")) return "📅";
        if (t.includes("bxh")) return "🏆";
        if (t.includes("dashboard")) return "✨";
        return "📚";
    }

    function buildMergedDirectory() {
        const now = Date.now();
        const me = getCurrentUser();
        const list = OFFICIAL_DIRECTORY.map(acc => {
            const cloud = remoteUsers[acc.id] || null;
            const isMe = !!(me && me.id === acc.id);

            let lastSeen = cloud ? Number(cloud.lastSeen || 0) : 0;
            let status = cloud ? cloud.status : "offline";
            let activity = cloud && cloud.activity ? cloud.activity : "";

            if (isMe) {
                lastSeen = now;
                status = "online";
                activity = currentActivity;
            }

            const isOnline = isMe || (status !== "offline" && lastSeen > 0 && (now - lastSeen) <= ONLINE_TTL_MS);

            return {
                ...acc,
                isMe,
                isOnline,
                lastSeen,
                activity: isOnline ? (activity || "Đang trực tuyến") : "",
                shortTime: isOnline ? "live" : formatShortRelativeTime(lastSeen)
            };
        });

        list.sort((a, b) => {
            if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
            if (a.isMe !== b.isMe) return a.isMe ? -1 : 1;
            return (b.lastSeen || 0) - (a.lastSeen || 0);
        });

        return list;
    }

    async function fetchRemote(force = false) {
        if (isSyncing && !force) return false;
        isSyncing = true;
        try {
            const headers = {
                "Accept": "application/vnd.github.v3+json",
                "Authorization": `token ${getSyncToken()}`
            };
            if (lastEtag && !force) {
                headers["If-None-Match"] = lastEtag;
            }
            const res = await fetch(GIST_API_URL, { headers, cache: "no-store" });
            if (res.status === 304) {
                lastRemoteFetchAt = Date.now();
                lastSyncOkAt = Date.now();
                syncError = false;
                render();
                return true;
            }
            if (!res.ok) {
                syncError = true;
                render();
                return false;
            }
            const newEtag = res.headers.get("etag");
            if (newEtag) lastEtag = newEtag;

            const data = await res.json();
            const fileObj = data && data.files && data.files[PRESENCE_FILENAME];
            if (fileObj && fileObj.content) {
                const parsed = JSON.parse(fileObj.content);
                if (parsed && parsed.users && typeof parsed.users === "object") {
                    const cleaned = {};
                    Object.keys(parsed.users).forEach(k => {
                        if (OFFICIAL_IDS.has(k)) cleaned[k] = parsed.users[k];
                    });
                    remoteUsers = cleaned;
                    saveCache();
                }
            }
            lastRemoteFetchAt = Date.now();
            lastSyncOkAt = Date.now();
            syncError = false;
            render();
            return true;
        } catch (e) {
            syncError = true;
            render();
            return false;
        } finally {
            isSyncing = false;
        }
    }

    async function pushStatus(status = "online", options = {}) {
        const me = getCurrentUser() || options.account;
        if (!me || !OFFICIAL_IDS.has(me.id)) return false;
        if (isPushing && !options.keepalive && !options.force) return false;

        // Respect GitHub secondary rate-limit cooldown so BXH/EXP writes ALWAYS get priority
        if (!options.keepalive && Date.now() < patchCooldownUntil) {
            render();
            return false;
        }
        // Throttle rapid duplicate heartbeats unless forced or logging out
        if (!options.force && !options.keepalive && status === "online" && (Date.now() - lastPushAt < 12000)) {
            render();
            return false;
        }

        isPushing = true;
        try {
            if (!options.keepalive && (Date.now() - lastRemoteFetchAt > 25000)) {
                await fetchRemote(true);
            }

            const now = Date.now();
            const nextUsers = { ...remoteUsers };
            nextUsers[me.id] = {
                id: me.id,
                name: me.name,
                nickname: me.nickname,
                avatar: me.avatar,
                isAdmin: !!me.isAdmin,
                status: status,
                activity: status === "online" ? (currentActivity || "Đang trực tuyến") : "Đã thoát",
                view: currentView,
                lastSeen: now,
                sessionId: sessionId
            };

            remoteUsers = nextUsers;
            saveCache();
            render();

            const payload = {
                files: {
                    [PRESENCE_FILENAME]: {
                        content: JSON.stringify({
                            version: 1,
                            updatedAt: now,
                            users: nextUsers
                        }, null, 2)
                    }
                }
            };

            const res = await fetch(GIST_API_URL, {
                method: "PATCH",
                headers: {
                    "Accept": "application/vnd.github.v3+json",
                    "Authorization": `token ${getSyncToken()}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(payload),
                keepalive: !!options.keepalive
            });

            if (res.ok) {
                const newEtag = res.headers.get("etag");
                if (newEtag) lastEtag = newEtag;
                lastSyncOkAt = Date.now();
                lastRemoteFetchAt = Date.now();
                lastPushAt = Date.now();
                syncError = false;
                render();
                return true;
            }
            if (res.status === 403 || res.status === 429) {
                // Back off presence PATCHes for 4 minutes so BXH exam sync has full quota headroom
                const retryAfter = Number(res.headers.get("retry-after") || 0);
                patchCooldownUntil = Date.now() + Math.max(240000, retryAfter * 1000);
            }
            return false;
        } catch (e) {
            return false;
        } finally {
            isPushing = false;
        }
    }

    function updateActivity(viewId, detailText) {
        if (viewId) currentView = viewId;
        const nextAct = mapViewToActivity(currentView, detailText);
        if (nextAct === currentActivity && isUserAuthenticated()) {
            render();
            return;
        }
        currentActivity = nextAct;
        render();

        if (!isUserAuthenticated()) return;
        clearTimeout(activityDebounceTimer);
        activityDebounceTimer = setTimeout(() => {
            pushStatus("online");
        }, ACTIVITY_DEBOUNCE_MS);
    }

    function onLogin() {
        currentView = "dashboard";
        currentActivity = "Xem Dashboard";
        render();
        pushStatus("online", { force: true });
        startLoops();
    }

    function onLogout(prevAccount) {
        const acc = prevAccount || getCurrentUser();
        stopLoops();
        if (acc && OFFICIAL_IDS.has(acc.id)) {
            pushStatus("offline", { account: acc, force: true, keepalive: true });
        }
        isMobileDrawerOpen = false;
        render();
    }

    function toggleCollapse() {
        isCollapsed = !isCollapsed;
        try { localStorage.setItem(COLLAPSE_KEY, isCollapsed ? "1" : "0"); } catch (e) {}
        render();
    }

    function toggleMobileDrawer(forceState) {
        isMobileDrawerOpen = typeof forceState === "boolean" ? forceState : !isMobileDrawerOpen;
        render();
    }

    function refreshNow() {
        fetchRemote(true);
        if (isUserAuthenticated()) {
            pushStatus("online", { force: true });
        }
    }

    function buildOnlineCardHTML(u) {
        const noAnim = document.documentElement.getAttribute("data-perf-no-anim") === "true";
        const actIcon = getActivityIcon(u.activity);

        return `
            <div class="aseta-online-card-active group flex items-center gap-2.5 p-2.5 rounded-2xl transition-all">
                <div class="relative shrink-0">
                    <div class="w-9 h-9 rounded-full bg-gradient-to-tr ${u.grad || "from-emerald-400 to-teal-500"} p-[2px] shadow-sm">
                        <div class="w-full h-full rounded-full bg-white dark:bg-[#0d1322] flex items-center justify-center text-sm">
                            ${escapeHTML(u.avatar || "🎓")}
                        </div>
                    </div>
                    <span class="absolute -bottom-0.5 -right-0.5 flex h-3 w-3">
                        ${!noAnim ? '<span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-65"></span>' : ''}
                        <span class="relative inline-flex rounded-full h-3 w-3 bg-emerald-500 border-2 border-white dark:border-[#0b101d]"></span>
                    </span>
                </div>

                <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-1.5 min-w-0">
                        <span class="text-[12.5px] font-extrabold text-slate-900 dark:text-white truncate">${escapeHTML(u.shortName)}</span>
                        ${u.isMe ? '<span class="text-[10px] font-bold text-sky-600 dark:text-sky-400 shrink-0">(Bạn)</span>' : ''}
                    </div>
                    <div class="mt-1 inline-flex items-center gap-1 max-w-full px-2 py-0.5 rounded-full bg-emerald-500/12 dark:bg-emerald-500/15 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                        <span class="shrink-0">${actIcon}</span>
                        <span class="truncate">${escapeHTML(u.activity)}</span>
                    </div>
                </div>
            </div>
        `;
    }

    function buildOfflineRowHTML(u) {
        return `
            <div class="aseta-online-row-offline flex items-center gap-2.5 px-2.5 py-2 rounded-xl transition-colors">
                <div class="relative shrink-0">
                    <div class="w-8 h-8 rounded-full bg-slate-200/80 dark:bg-white/[0.06] flex items-center justify-center text-sm opacity-75 grayscale-[35%]">
                        ${escapeHTML(u.avatar || "🎓")}
                    </div>
                    <span class="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-slate-300 dark:bg-slate-600 border-2 border-white dark:border-[#090d16]"></span>
                </div>

                <div class="min-w-0 flex-1">
                    <div class="text-xs font-semibold text-slate-600 dark:text-slate-400 truncate">${escapeHTML(u.shortName)}</div>
                    <div class="text-[10px] text-slate-400 dark:text-slate-500 truncate">@${escapeHTML(u.nickname)}</div>
                </div>

                <span class="text-[10px] font-mono font-semibold text-slate-400 dark:text-slate-500 shrink-0">
                    ${u.shortTime ? escapeHTML(u.shortTime) : "—"}
                </span>
            </div>
        `;
    }

    function buildPanelInnerHTML(users, isDrawer = false) {
        const onlineUsers = users.filter(u => u.isOnline);
        const offlineUsers = users.filter(u => !u.isOnline);
        const noAnim = document.documentElement.getAttribute("data-perf-no-anim") === "true";

        const timeStr = lastSyncOkAt
            ? new Date(lastSyncOkAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })
            : "";
        const syncCaption = syncError
            ? "Đang kết nối lại..."
            : (timeStr ? `Trực tiếp • ${timeStr}` : "Đang đồng bộ...");

        return `
            <!-- Premium Aura Header -->
            <div class="aseta-online-header relative px-3.5 pt-3.5 pb-3 border-b border-slate-200/80 dark:border-white/[0.07] shrink-0 overflow-hidden">
                <div class="relative z-10 flex items-center justify-between gap-2">
                    <div class="min-w-0">
                        <div class="flex items-center gap-2">
                            <span class="text-[13px] font-black tracking-tight text-slate-900 dark:text-white">Thành Viên</span>
                            <span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                                <span class="relative flex h-1.5 w-1.5">
                                    ${!noAnim ? '<span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>' : ''}
                                    <span class="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500"></span>
                                </span>
                                <span>${onlineUsers.length}</span>
                            </span>
                        </div>
                        <div class="text-[10px] font-medium text-slate-500 dark:text-slate-400 mt-0.5 truncate">${escapeHTML(syncCaption)}</div>
                    </div>

                    <div class="flex items-center gap-1 shrink-0">
                        <button type="button" onclick="AsetaOnlinePresence.refreshNow()" title="Cập nhật trạng thái" class="aseta-tap-btn w-7 h-7 rounded-full hover:bg-slate-200/70 dark:hover:bg-white/10 text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-300 text-xs flex items-center justify-center cursor-pointer transition-colors">
                            ↻
                        </button>
                        ${isDrawer ? `
                            <button type="button" onclick="AsetaOnlinePresence.toggleMobileDrawer(false)" title="Đóng" class="aseta-tap-btn w-7 h-7 rounded-full hover:bg-rose-500/15 text-slate-500 dark:text-slate-400 hover:text-rose-500 text-xs flex items-center justify-center cursor-pointer transition-colors">
                                ✕
                            </button>
                        ` : `
                            <button type="button" onclick="AsetaOnlinePresence.toggleCollapse()" title="Thu gọn thanh thành viên" class="aseta-tap-btn w-7 h-7 rounded-full hover:bg-slate-200/70 dark:hover:bg-white/10 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white text-sm font-bold flex items-center justify-center cursor-pointer transition-colors">
                                ›
                            </button>
                        `}
                    </div>
                </div>
            </div>

            <!-- Scrollable Member Roster -->
            <div class="flex-1 overflow-y-auto px-2.5 py-3 space-y-4 no-scrollbar">
                <!-- ONLINE SECTION -->
                <div class="space-y-2">
                    <div class="px-1.5 flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                        <span>Trực tuyến</span>
                        <span class="font-mono">${onlineUsers.length}</span>
                    </div>
                    ${onlineUsers.length > 0
                        ? onlineUsers.map(buildOnlineCardHTML).join("")
                        : `<div class="px-3 py-2.5 rounded-xl text-[11px] text-slate-400 text-center">Chưa có ai online</div>`
                    }
                </div>

                <!-- OFFLINE SECTION -->
                ${offlineUsers.length > 0 ? `
                    <div class="space-y-1 pt-2 border-t border-slate-200/70 dark:border-white/[0.06]">
                        <div class="px-1.5 pb-1 flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                            <span>Ngoại tuyến</span>
                            <span class="font-mono">${offlineUsers.length}</span>
                        </div>
                        ${offlineUsers.map(buildOfflineRowHTML).join("")}
                    </div>
                ` : ""}
            </div>

            <!-- Subtle Clean Footer -->
            <div class="aseta-online-footer px-3.5 py-2.5 border-t border-slate-200/80 dark:border-white/[0.07] flex items-center justify-between text-[10px] shrink-0">
                <span class="font-semibold text-slate-500 dark:text-slate-400">Lớp 11A7 • ${users.length} thành viên</span>
                <span class="inline-flex items-center gap-1 font-bold text-emerald-600 dark:text-emerald-400">
                    <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>Live
                </span>
            </div>
        `;
    }

    function render() {
        const users = buildMergedDirectory();
        const onlineCount = users.filter(u => u.isOnline).length;
        const authed = isUserAuthenticated();

        const navPill = document.getElementById("navbarOnlinePill");
        const navCount = document.getElementById("navbarOnlineCount");
        if (navCount) navCount.textContent = String(onlineCount);
        if (navPill) navPill.classList.toggle("hidden", !authed);

        const rail = document.getElementById("asetaOnlineRail");
        if (rail) {
            if (!authed) {
                rail.style.display = "none";
            } else {
                rail.style.display = "";
                if (isCollapsed) {
                    rail.classList.remove("xl:w-[232px]", "xl:w-[242px]");
                    rail.classList.add("xl:w-[58px]");
                    const onlineAvatars = users.filter(u => u.isOnline).slice(0, 6);
                    rail.innerHTML = `
                        <div class="flex flex-col items-center py-3.5 gap-3 h-full">
                            <button type="button" onclick="AsetaOnlinePresence.toggleCollapse()" title="Mở danh sách thành viên (${onlineCount} online)" class="aseta-tap-btn w-10 h-10 rounded-2xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-600 dark:text-emerald-300 flex flex-col items-center justify-center cursor-pointer transition-colors">
                                <span class="text-[11px] font-black leading-none">‹</span>
                                <span class="text-[10px] font-black leading-none mt-0.5">${onlineCount}</span>
                            </button>
                            <div class="w-6 h-px bg-slate-200 dark:bg-white/10"></div>
                            <div class="flex flex-col items-center gap-2.5 overflow-y-auto no-scrollbar">
                                ${onlineAvatars.map(u => `
                                    <button type="button" onclick="AsetaOnlinePresence.toggleCollapse()" title="${escapeHTML(u.shortName)} • ${escapeHTML(u.activity)}" class="relative w-9 h-9 rounded-full bg-gradient-to-tr ${u.grad || "from-emerald-400 to-teal-500"} p-[2px] cursor-pointer shadow-sm">
                                        <span class="w-full h-full rounded-full bg-white dark:bg-[#0d1322] flex items-center justify-center text-sm">${escapeHTML(u.avatar || "🎓")}</span>
                                        <span class="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white dark:border-[#090d16]"></span>
                                    </button>
                                `).join("")}
                            </div>
                        </div>
                    `;
                } else {
                    rail.classList.remove("xl:w-[58px]", "xl:w-[232px]");
                    rail.classList.add("xl:w-[242px]");
                    rail.innerHTML = buildPanelInnerHTML(users, false);
                }
            }
        }

        const drawer = document.getElementById("asetaOnlineMobileDrawer");
        if (drawer) {
            if (!authed || !isMobileDrawerOpen) {
                drawer.classList.add("hidden");
            } else {
                drawer.classList.remove("hidden");
                const panel = drawer.querySelector("[data-online-drawer-panel]");
                if (panel) panel.innerHTML = buildPanelInnerHTML(users, true);
            }
        }
    }

    function startLoops() {
        stopLoops();
        if (!isUserAuthenticated()) return;

        heartbeatTimer = setInterval(() => {
            if (document.visibilityState === "visible" && isUserAuthenticated()) {
                pushStatus("online");
            }
        }, HEARTBEAT_MS);

        pollTimer = setInterval(() => {
            if (document.visibilityState === "visible" && isUserAuthenticated()) {
                fetchRemote(false);
            }
        }, POLL_MS);

        clockTickTimer = setInterval(() => {
            if (document.visibilityState === "visible" && isUserAuthenticated()) {
                render();
            }
        }, 30000);
    }

    function stopLoops() {
        if (heartbeatTimer) { clearInterval(heartbeatTimer); heartbeatTimer = null; }
        if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
        if (clockTickTimer) { clearInterval(clockTickTimer); clockTickTimer = null; }
    }

    function init() {
        loadCache();
        render();

        if (isUserAuthenticated()) {
            fetchRemote(true).then(() => {
                pushStatus("online", { force: true });
            });
            startLoops();
        }

        document.addEventListener("visibilitychange", () => {
            if (document.visibilityState === "visible" && isUserAuthenticated()) {
                fetchRemote(false);
                if (Date.now() - lastPushAt > 90000) {
                    pushStatus("online");
                }
            }
        });

        window.addEventListener("pagehide", () => {
            const me = getCurrentUser();
            if (me) {
                pushStatus("offline", { account: me, force: true, keepalive: true });
            }
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        setTimeout(init, 60);
    }

    return {
        init,
        render,
        refreshNow,
        updateActivity,
        onLogin,
        onLogout,
        toggleCollapse,
        toggleMobileDrawer,
        getOnlineUsers: () => buildMergedDirectory().filter(u => u.isOnline),
        getAllDirectory: buildMergedDirectory
    };
})();
