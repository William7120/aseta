// =========================================================================
// ASETA REAL-TIME ONLINE PRESENCE ENGINE (v1.0)
// Tracks live online status & study activity for all 6 official accounts
// via dedicated GitHub Gist file `aseta_presence_v1.json` (ETag 304 polling)
// =========================================================================

window.AsetaOnlinePresence = (function () {
    "use strict";

    const GIST_API_URL = "https://api.github.com/gists/589a26500953aa5bbd464b463c1cfd65";
    const PRESENCE_FILENAME = "aseta_presence_v1.json";
    const CACHE_KEY = "aseta_presence_cache_v1";
    const COLLAPSE_KEY = "aseta_online_rail_collapsed_v1";

    const ONLINE_TTL_MS = 120000;      // 2 minutes window (covers 45s heartbeat + jitter)
    const HEARTBEAT_MS = 45000;        // Send live heartbeat every 45s while visible
    const POLL_MS = 12000;             // Poll ETag every 12s (304 costs 0 rate limit)

    const OFFICIAL_DIRECTORY = [
        { id: "acc_vanthua", name: "Văn Thừa (Admin)", shortName: "Văn Thừa", nickname: "VanThua", avatar: "👑", isAdmin: true },
        { id: "acc_ngocbinh", name: "Ngọc Bình", shortName: "Ngọc Bình", nickname: "NgocBinh", avatar: "🌟", isAdmin: false },
        { id: "acc_minhtri", name: "Minh Trí", shortName: "Minh Trí", nickname: "MinhTri", avatar: "👦", isAdmin: false },
        { id: "acc_tuanminh", name: "Tuấn Minh", shortName: "Tuấn Minh", nickname: "TuanMinh", avatar: "🧑‍🎓", isAdmin: false },
        { id: "acc_thanhtruc", name: "Thanh Trúc", shortName: "Thanh Trúc", nickname: "ThanhTruc", avatar: "🌸", isAdmin: false },
        { id: "acc_minhtrieu", name: "Minh Triệu", shortName: "Minh Triệu", nickname: "MinhTrieu", avatar: "🚀", isAdmin: false }
    ];

    const OFFICIAL_IDS = new Set(OFFICIAL_DIRECTORY.map(u => u.id));

    let sessionId = "s_" + Math.random().toString(36).slice(2, 10);
    let lastEtag = null;
    let lastRemoteFetchAt = 0;
    let lastSyncOkAt = 0;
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

    function formatRelativeTime(ts) {
        if (!ts || !Number.isFinite(ts)) return "Chưa hoạt động";
        const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
        if (diffSec < 60) return "Vừa mới xong";
        const mins = Math.floor(diffSec / 60);
        if (mins < 60) return `${mins} phút trước`;
        const hours = Math.floor(mins / 60);
        if (hours < 24) return `${hours} giờ trước`;
        const days = Math.floor(hours / 24);
        return `${days} ngày trước`;
    }

    function mapViewToActivity(viewId, detail) {
        if (detail && String(detail).trim()) {
            return String(detail).trim().slice(0, 42);
        }
        const map = {
            dashboard: "Đang xem Dashboard",
            explorer: "Đang chọn môn học",
            exam: "Đang làm đề thi",
            essay: "Đang học Tự Luận Địa",
            utilities: "Đang mở Tiện ích",
            examSchedule: "Đang xem Lịch thi CK1",
            solutions: "Đang xem Kho lời giải",
            gradeCalc: "Đang tính điểm TB",
            result: "Vừa hoàn thành đề thi",
            notebook: "Đang ôn Sổ tay lỗi sai",
            leaderboard: "Đang xem BXH lớp",
            history: "Đang xem Lịch sử thi",
            bank: "Đang xem Ngân hàng câu hỏi"
        };
        return map[viewId] || "Đang ôn thi trên Aseta";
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
                relativeTime: isOnline ? "Đang hoạt động" : formatRelativeTime(lastSeen)
            };
        });

        // Sort: Online first (current user at very top, then most recently active), then Offline by most recent lastSeen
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
                    // Preserve only official accounts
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

        isPushing = true;
        try {
            // Refresh remote state first (if stale > 15s and not unloading) to avoid clobbering peers
            if (!options.keepalive && (Date.now() - lastRemoteFetchAt > 15000)) {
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
                syncError = false;
                render();
                return true;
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
        }, 2000);
    }

    function onLogin() {
        currentView = "dashboard";
        currentActivity = "Đang xem Dashboard";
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
        if (typeof forceState === "boolean") {
            isMobileDrawerOpen = forceState;
        } else {
            isMobileDrawerOpen = !isMobileDrawerOpen;
        }
        render();
    }

    function refreshNow() {
        fetchRemote(true);
        if (isUserAuthenticated()) {
            pushStatus("online", { force: true });
        }
    }

    function buildUserRowHTML(u) {
        const noAnim = document.documentElement.getAttribute("data-perf-no-anim") === "true";
        const pingDot = (u.isOnline && !noAnim)
            ? `<span class="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 animate-ping"></span>`
            : "";

        return `
            <div class="aseta-online-user-row flex items-center gap-2.5 p-2 rounded-xl border transition-all ${
                u.isOnline
                    ? 'bg-emerald-500/[0.07] dark:bg-emerald-500/[0.08] border-emerald-500/25'
                    : 'bg-slate-100/70 dark:bg-white/[0.025] border-slate-200/70 dark:border-white/[0.05] opacity-75'
            }">
                <div class="relative shrink-0">
                    <div class="w-8 h-8 rounded-full flex items-center justify-center text-sm shadow-xs ${
                        u.isOnline
                            ? 'bg-gradient-to-tr from-emerald-500/25 to-sky-500/25 border border-emerald-400/40'
                            : 'bg-slate-200/90 dark:bg-slate-800 border border-slate-300/60 dark:border-white/10 grayscale-[45%]'
                    }">
                        ${escapeHTML(u.avatar || "🎓")}
                    </div>
                    <span class="absolute -bottom-0.5 -right-0.5 flex h-2.5 w-2.5">
                        ${pingDot}
                        <span class="relative inline-flex rounded-full h-2.5 w-2.5 border-2 border-white dark:border-[#090d16] ${
                            u.isOnline ? 'bg-emerald-500' : 'bg-slate-400 dark:bg-slate-600'
                        }"></span>
                    </span>
                </div>

                <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-1 min-w-0">
                        <span class="text-xs font-extrabold truncate ${
                            u.isOnline ? 'text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-400'
                        }">${escapeHTML(u.shortName)}</span>
                        ${u.isAdmin ? '<span class="px-1 py-[1px] rounded text-[8px] font-black uppercase bg-amber-500/20 text-amber-600 dark:text-amber-300 shrink-0">ADM</span>' : ''}
                        ${u.isMe ? '<span class="px-1 py-[1px] rounded text-[8px] font-black uppercase bg-sky-500 text-white shrink-0">Bạn</span>' : ''}
                    </div>
                    <div class="text-[10px] truncate mt-0.5 ${
                        u.isOnline ? 'text-emerald-600 dark:text-emerald-300 font-semibold' : 'text-slate-500 dark:text-slate-500 font-medium'
                    }">
                        ${escapeHTML(u.isOnline ? u.activity : u.relativeTime)}
                    </div>
                </div>
            </div>
        `;
    }

    function buildPanelInnerHTML(users, isDrawer = false) {
        const onlineUsers = users.filter(u => u.isOnline);
        const offlineUsers = users.filter(u => !u.isOnline);
        const noAnim = document.documentElement.getAttribute("data-perf-no-anim") === "true";

        const statusBadgeText = syncError
            ? "Đang thử kết nối lại..."
            : (lastSyncOkAt ? `Trực tiếp • ${new Date(lastSyncOkAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}` : "Đang đồng bộ...");

        return `
            <div class="p-3 border-b border-slate-200/80 dark:border-white/10 flex items-center justify-between gap-2 shrink-0">
                <div class="flex items-center gap-2 min-w-0">
                    <span class="relative flex h-2.5 w-2.5 shrink-0">
                        ${!noAnim ? '<span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>' : ''}
                        <span class="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                    </span>
                    <div class="min-w-0">
                        <div class="text-xs font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-1.5">
                            <span>User Online</span>
                            <span class="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30">${onlineUsers.length}/${users.length}</span>
                        </div>
                        <div class="text-[9px] font-medium text-slate-500 dark:text-slate-400 truncate">${escapeHTML(statusBadgeText)}</div>
                    </div>
                </div>
                <div class="flex items-center gap-1 shrink-0">
                    <button type="button" onclick="AsetaOnlinePresence.refreshNow()" title="Cập nhật ngay" class="aseta-tap-btn w-7 h-7 rounded-lg bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 text-xs flex items-center justify-center cursor-pointer">
                        ↻
                    </button>
                    ${isDrawer ? `
                        <button type="button" onclick="AsetaOnlinePresence.toggleMobileDrawer(false)" title="Đóng" class="aseta-tap-btn w-7 h-7 rounded-lg bg-slate-100 dark:bg-white/5 hover:bg-rose-500/15 text-slate-600 dark:text-slate-300 hover:text-rose-500 text-xs flex items-center justify-center cursor-pointer">
                            ✕
                        </button>
                    ` : `
                        <button type="button" onclick="AsetaOnlinePresence.toggleCollapse()" title="Thu gọn thanh Online" class="aseta-tap-btn w-7 h-7 rounded-lg bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 text-xs font-bold flex items-center justify-center cursor-pointer">
                            ›
                        </button>
                    `}
                </div>
            </div>

            <div class="flex-1 overflow-y-auto p-2.5 space-y-3 no-scrollbar">
                <!-- ONLINE LIST -->
                <div class="space-y-1.5">
                    <div class="px-1 text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center justify-between">
                        <span>Đang trực tuyến</span>
                        <span>${onlineUsers.length}</span>
                    </div>
                    ${onlineUsers.length > 0
                        ? onlineUsers.map(buildUserRowHTML).join("")
                        : `<div class="p-2.5 rounded-xl text-[11px] text-slate-500 dark:text-slate-400 bg-slate-100/70 dark:bg-white/[0.03] text-center">Chưa có ai đang online</div>`
                    }
                </div>

                <!-- OFFLINE LIST -->
                ${offlineUsers.length > 0 ? `
                    <div class="space-y-1.5 pt-2 border-t border-slate-200/70 dark:border-white/[0.06]">
                        <div class="px-1 text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center justify-between">
                            <span>Ngoại tuyến</span>
                            <span>${offlineUsers.length}</span>
                        </div>
                        ${offlineUsers.map(buildUserRowHTML).join("")}
                    </div>
                ` : ''}
            </div>

            <div class="px-3 py-2 border-t border-slate-200/80 dark:border-white/10 text-[10px] text-slate-500 dark:text-slate-400 flex items-center justify-between shrink-0 bg-slate-50/70 dark:bg-white/[0.02]">
                <span>Phòng học 11A7</span>
                <span class="font-bold text-emerald-600 dark:text-emerald-400">Live Cloud</span>
            </div>
        `;
    }

    function render() {
        const users = buildMergedDirectory();
        const onlineCount = users.filter(u => u.isOnline).length;
        const authed = isUserAuthenticated();

        // 1. Update Navbar Online Pill count (mobile / tablet / collapsed desktop)
        const navPill = document.getElementById("navbarOnlinePill");
        const navCount = document.getElementById("navbarOnlineCount");
        if (navCount) navCount.textContent = String(onlineCount);
        if (navPill) {
            navPill.classList.toggle("hidden", !authed);
        }

        // 2. Render Desktop Right Rail (#asetaOnlineRail)
        const rail = document.getElementById("asetaOnlineRail");
        if (rail) {
            if (!authed) {
                rail.style.display = "none";
            } else {
                rail.style.display = "";
                if (isCollapsed) {
                    rail.classList.remove("xl:w-[232px]");
                    rail.classList.add("xl:w-[54px]");
                    const onlineAvatars = users.filter(u => u.isOnline).slice(0, 5);
                    rail.innerHTML = `
                        <div class="flex flex-col items-center py-3 gap-2.5 h-full">
                            <button type="button" onclick="AsetaOnlinePresence.toggleCollapse()" title="Mở danh sách User Online (${onlineCount}/${users.length})" class="aseta-tap-btn w-9 h-9 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-600 dark:text-emerald-300 flex flex-col items-center justify-center cursor-pointer">
                                <span class="text-[10px] font-black leading-none">‹</span>
                                <span class="text-[10px] font-black leading-none mt-0.5">${onlineCount}</span>
                            </button>
                            <div class="w-6 h-px bg-slate-200 dark:bg-white/10"></div>
                            <div class="flex flex-col items-center gap-2 overflow-y-auto no-scrollbar">
                                ${onlineAvatars.map(u => `
                                    <button type="button" onclick="AsetaOnlinePresence.toggleCollapse()" title="${escapeHTML(u.shortName)} — ${escapeHTML(u.activity)}" class="relative w-9 h-9 rounded-full bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-sm cursor-pointer">
                                        ${escapeHTML(u.avatar || "🎓")}
                                        <span class="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white dark:border-[#090d16]"></span>
                                    </button>
                                `).join("")}
                            </div>
                        </div>
                    `;
                } else {
                    rail.classList.remove("xl:w-[54px]");
                    rail.classList.add("xl:w-[232px]");
                    rail.innerHTML = buildPanelInnerHTML(users, false);
                }
            }
        }

        // 3. Render Mobile / Popover Drawer (#asetaOnlineMobileDrawer)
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

        // Keep relative "X phút trước" fresh every 30s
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
                pushStatus("online");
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
