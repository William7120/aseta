// =========================================================================
// ASETA REAL-TIME ONLINE PRESENCE ENGINE (v3.0 — ULTRA-COMPACT POPOVER)
// Zero permanent sidebar waste! Displays a sleek live pill + stacked avatars
// in the top bar; clicking opens a crisp floating member card where every
// classmate can be clicked to open their Personalized Social Profile.
// =========================================================================

window.AsetaOnlinePresence = (function () {
    "use strict";

    const GIST_API_URL = "https://api.github.com/gists/589a26500953aa5bbd464b463c1cfd65";
    const PRESENCE_FILENAME = "aseta_presence_v1.json";
    const CACHE_KEY = "aseta_presence_cache_v1";

    const ONLINE_TTL_MS = 360000;      // 6 minutes window
    const HEARTBEAT_MS = 210000;       // 3.5 minutes heartbeat (keeps GitHub PATCH quota healthy for BXH)
    const POLL_MS = 25000;             // 25s ETag 304 polling
    const ACTIVITY_DEBOUNCE_MS = 15000;

    const OFFICIAL_DIRECTORY = [
        { id: "acc_vanthua", name: "Văn Thừa (Admin)", shortName: "Văn Thừa", nickname: "VanThua", avatar: "👑", isAdmin: true, grad: "from-amber-400 to-orange-500" },
        { id: "acc_ngocbinh", name: "Ngọc Bình", shortName: "Ngọc Bình", nickname: "NgocBinh", avatar: "🌟", isAdmin: false, grad: "from-sky-400 to-indigo-500" },
        { id: "acc_minhtri", name: "Minh Trí", shortName: "Minh Trí", nickname: "MinhTri", avatar: "👦", isAdmin: false, grad: "from-emerald-400 to-teal-500" },
        { id: "acc_tuanminh", name: "Tuấn Minh", shortName: "Tuấn Minh", nickname: "TuanMinh", avatar: "🧑‍🎓", isAdmin: false, grad: "from-violet-400 to-fuchsia-500" },
        { id: "acc_thanhtruc", name: "Thanh Trúc", shortName: "Thanh Trúc", nickname: "ThanhTruc", avatar: "🌸", isAdmin: false, grad: "from-pink-400 to-rose-500" },
        { id: "acc_minhtrieu", name: "Minh Triều", shortName: "Minh Triều", nickname: "MinhTrieu", avatar: "🚀", isAdmin: false, grad: "from-cyan-400 to-blue-500" },
        { id: "acc_phuocthinh", name: "Phước Thịnh", shortName: "Phước Thịnh", nickname: "PhuocThinh", avatar: "⚡", isAdmin: false, grad: "from-amber-400 to-rose-500" },
        { id: "acc_huykhanh", name: "Huy Khánh", shortName: "Huy Khánh", nickname: "HuyKhanh", avatar: "🎯", isAdmin: false, grad: "from-indigo-400 to-violet-500" }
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
    let currentActivity = "Xem Dashboard";
    let currentView = "dashboard";
    let isPopoverOpen = false;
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
        if (window.AsetaSecurity && typeof window.AsetaSecurity.escapeHTML === "function") {
            return window.AsetaSecurity.escapeHTML(str);
        }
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
            const customProf = (window.AsetaSocialProfile && window.AsetaSocialProfile.getProfile)
                ? window.AsetaSocialProfile.getProfile(acc.id)
                : null;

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
                shortName: (customProf && customProf.displayName) || acc.shortName,
                avatar: (customProf && customProf.avatar) || acc.avatar,
                avatarImg: (customProf && customProf.avatarImg) || "",
                vibe: (customProf && customProf.vibe) || "",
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

    function renderAvatarBadge(u, sizeCls = "text-xs") {
        if (window.AsetaSocialProfile && window.AsetaSocialProfile.renderAvatarInner) {
            return window.AsetaSocialProfile.renderAvatarInner(u.id, sizeCls);
        }
        return `<span class="${sizeCls} leading-none">${escapeHTML(u.avatar || "🎓")}</span>`;
    }

    async function fetchRemote(force = false) {
        if (isSyncing && !force) return false;
        isSyncing = true;
        try {
            let files = null;
            if (window.AsetaCloudBus && window.AsetaCloudBus.fetchGist) {
                const busRes = await window.AsetaCloudBus.fetchGist({
                    token: getSyncToken(),
                    useEtag: !force,
                    force: !!force,
                    caller: "online_presence"
                });
                if (busRes.notModified) {
                    lastRemoteFetchAt = Date.now();
                    lastSyncOkAt = Date.now();
                    syncError = false;
                    render();
                    return true;
                }
                if (!busRes.ok || !busRes.files) {
                    syncError = true;
                    render();
                    return false;
                }
                files = busRes.files;
            } else {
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
                files = data && data.files ? data.files : null;
            }

            const fileObj = files && files[PRESENCE_FILENAME];
            if (fileObj && fileObj.content) {
                const parsed = (window.AsetaSecurity && window.AsetaSecurity.safeJsonParse)
                    ? window.AsetaSecurity.safeJsonParse(fileObj.content, null)
                    : JSON.parse(fileObj.content);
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

        if (!options.keepalive && Date.now() < patchCooldownUntil) {
            render();
            return false;
        }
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

            const contentStr = JSON.stringify({
                version: 1,
                updatedAt: now,
                users: nextUsers
            }, null, 2);

            let resOk = false;
            let resStatus = 0;
            let retryAfter = 0;
            let newEtag = null;

            if (window.AsetaCloudBus && window.AsetaCloudBus.patchGistFile) {
                const busRes = await window.AsetaCloudBus.patchGistFile(PRESENCE_FILENAME, contentStr, {
                    token: getSyncToken(),
                    keepalive: !!options.keepalive,
                    caller: "online_presence"
                });
                resOk = !!busRes.ok;
                resStatus = busRes.status || 0;
                retryAfter = Number(busRes.retryAfterSec || 0);
                newEtag = busRes.etag || null;
            } else {
                const res = await fetch(GIST_API_URL, {
                    method: "PATCH",
                    headers: {
                        "Accept": "application/vnd.github.v3+json",
                        "Authorization": `token ${getSyncToken()}`,
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({ files: { [PRESENCE_FILENAME]: { content: contentStr } } }),
                    keepalive: !!options.keepalive
                });
                resOk = res.ok;
                resStatus = res.status;
                retryAfter = Number(res.headers.get("retry-after") || 0);
                newEtag = res.headers.get("etag");
            }

            if (resOk) {
                if (newEtag) lastEtag = newEtag;
                lastSyncOkAt = Date.now();
                lastRemoteFetchAt = Date.now();
                lastPushAt = Date.now();
                syncError = false;
                render();
                return true;
            }
            if (resStatus === 403 || resStatus === 429) {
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
        isPopoverOpen = false;
        render();
    }

    function togglePopover(forceState) {
        isPopoverOpen = typeof forceState === "boolean" ? forceState : !isPopoverOpen;
        if (isPopoverOpen) {
            fetchRemote(false);
        }
        render();
    }

    function openMemberProfile(accId) {
        isPopoverOpen = false;
        render();
        if (window.AsetaSocialProfile && typeof window.AsetaSocialProfile.open === "function") {
            window.AsetaSocialProfile.open(accId);
        }
    }

    function refreshNow() {
        fetchRemote(true);
        if (isUserAuthenticated()) {
            pushStatus("online", { force: true });
        }
    }

    function buildOnlineRowHTML(u) {
        const noAnim = document.documentElement.getAttribute("data-perf-no-anim") === "true";
        const actIcon = getActivityIcon(u.activity);
        return `
            <button type="button" onclick="AsetaOnlinePresence.openMemberProfile('${u.id}')" class="aseta-online-card-active w-full text-left flex items-center gap-2.5 p-2 rounded-2xl transition-all cursor-pointer group">
                <div class="relative shrink-0">
                    <div class="w-9 h-9 rounded-full bg-gradient-to-tr ${u.grad || "from-emerald-400 to-teal-500"} p-[2px] shadow-xs">
                        <div class="w-full h-full rounded-full overflow-hidden bg-white dark:bg-[#0d1322] flex items-center justify-center">
                            ${renderAvatarBadge(u, "text-sm")}
                        </div>
                    </div>
                    <span class="absolute -bottom-0.5 -right-0.5 flex h-2.5 w-2.5">
                        ${!noAnim ? '<span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-65"></span>' : ''}
                        <span class="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500 border-2 border-white dark:border-[#0d1220]"></span>
                    </span>
                </div>

                <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-1.5 min-w-0">
                        <span class="text-xs font-extrabold text-slate-900 dark:text-white truncate group-hover:text-sky-600 dark:group-hover:text-sky-300 transition-colors">${escapeHTML(u.shortName)}</span>
                        ${u.isMe ? '<span class="text-[10px] font-bold text-sky-600 dark:text-sky-400 shrink-0">(Bạn)</span>' : ''}
                    </div>
                    <div class="mt-0.5 inline-flex items-center gap-1 max-w-full text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-300 truncate">
                        <span>${actIcon}</span>
                        <span class="truncate">${escapeHTML(u.activity)}</span>
                    </div>
                </div>
                <span class="text-[10px] text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">Hồ sơ ›</span>
            </button>
        `;
    }

    function buildOfflineRowHTML(u) {
        return `
            <button type="button" onclick="AsetaOnlinePresence.openMemberProfile('${u.id}')" class="aseta-online-row-offline w-full text-left flex items-center gap-2.5 px-2 py-1.5 rounded-xl transition-colors cursor-pointer group">
                <div class="relative shrink-0">
                    <div class="w-7.5 h-7.5 rounded-full overflow-hidden bg-slate-200/80 dark:bg-white/[0.06] flex items-center justify-center opacity-80 grayscale-[25%]">
                        ${renderAvatarBadge(u, "text-xs")}
                    </div>
                    <span class="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-slate-300 dark:bg-slate-600 border-[1.5px] border-white dark:border-[#0d1220]"></span>
                </div>
                <div class="min-w-0 flex-1">
                    <div class="text-xs font-semibold text-slate-600 dark:text-slate-300 group-hover:text-sky-600 dark:group-hover:text-sky-300 truncate transition-colors">${escapeHTML(u.shortName)}</div>
                </div>
                <span class="text-[10px] font-mono text-slate-400 dark:text-slate-500 shrink-0">${u.shortTime ? escapeHTML(u.shortTime) : "—"}</span>
            </button>
        `;
    }

    function ensurePopover() {
        let pop = document.getElementById("asetaOnlinePopover");
        if (!pop) {
            pop = document.createElement("div");
            pop.id = "asetaOnlinePopover";
            pop.className = "hidden fixed top-[68px] right-3 sm:right-5 w-[280px] max-w-[92vw] max-h-[75vh] z-40 rounded-3xl shadow-2xl overflow-hidden flex flex-col border border-slate-200/90 dark:border-white/10";
            document.body.appendChild(pop);
        }
        return pop;
    }

    function render() {
        const users = buildMergedDirectory();
        const onlineUsers = users.filter(u => u.isOnline);
        const offlineUsers = users.filter(u => !u.isOnline);
        const authed = isUserAuthenticated();
        const noAnim = document.documentElement.getAttribute("data-perf-no-anim") === "true";

        // 1. Update Compact Top Navbar Pill (Always visible on Desktop + Mobile, zero wasted sidebar space!)
        const navPill = document.getElementById("navbarOnlinePill");
        if (navPill) {
            navPill.classList.toggle("hidden", !authed);
            if (authed) {
                const stackedAvatars = onlineUsers.slice(0, 3).map(u => `
                    <span class="w-5 h-5 rounded-full overflow-hidden bg-white dark:bg-slate-800 border border-emerald-400/70 flex items-center justify-center shrink-0 shadow-xs">
                        ${renderAvatarBadge(u, "text-[10px]")}
                    </span>
                `).join("");
                navPill.innerHTML = `
                    <span class="relative flex h-2 w-2 shrink-0">
                        ${!noAnim ? '<span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>' : ''}
                        <span class="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                    </span>
                    <span id="navbarOnlineCount" class="font-mono font-black">${onlineUsers.length}</span>
                    <span class="hidden sm:inline text-[11.5px] font-semibold">online</span>
                    <span class="hidden md:flex items-center -space-x-1.5 ml-0.5">${stackedAvatars}</span>
                `;
            }
        }

        // 2. Render Compact Floating Popover (#asetaOnlinePopover)
        const pop = ensurePopover();
        if (!authed || !isPopoverOpen) {
            pop.classList.add("hidden");
        } else {
            pop.classList.remove("hidden");
            const timeStr = lastSyncOkAt
                ? new Date(lastSyncOkAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })
                : "";
            const syncCaption = syncError ? "Đang kết nối lại..." : (timeStr ? `Trực tiếp • ${timeStr}` : "Lớp 11A7 • Live");

            pop.innerHTML = `
                <div class="aseta-online-header px-3.5 py-3 border-b border-slate-200/80 dark:border-white/[0.08] flex items-center justify-between gap-2 shrink-0">
                    <div>
                        <div class="flex items-center gap-2">
                            <span class="text-xs font-black text-slate-900 dark:text-white">Thành Viên 11A7</span>
                            <span class="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">${onlineUsers.length}/${users.length}</span>
                        </div>
                        <div class="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">${escapeHTML(syncCaption)} • Bấm tên xem hồ sơ</div>
                    </div>
                    <div class="flex items-center gap-1 shrink-0">
                        <button type="button" onclick="AsetaOnlinePresence.refreshNow()" title="Cập nhật" class="aseta-tap-btn w-7 h-7 rounded-full hover:bg-slate-200/70 dark:hover:bg-white/10 text-slate-500 dark:text-slate-400 text-xs flex items-center justify-center cursor-pointer">↻</button>
                        <button type="button" onclick="AsetaOnlinePresence.togglePopover(false)" title="Đóng" class="aseta-tap-btn w-7 h-7 rounded-full hover:bg-rose-500/15 text-slate-500 dark:text-slate-400 hover:text-rose-500 text-xs flex items-center justify-center cursor-pointer">✕</button>
                    </div>
                </div>
                <div class="flex-1 overflow-y-auto p-2.5 space-y-3 school-scrollbar">
                    <div class="space-y-1.5">
                        <div class="px-1.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center justify-between">
                            <span>Trực tuyến</span>
                            <span>${onlineUsers.length}</span>
                        </div>
                        ${onlineUsers.length > 0 ? onlineUsers.map(buildOnlineRowHTML).join("") : '<div class="text-[11px] text-slate-400 text-center py-2">Chưa có ai online</div>'}
                    </div>
                    ${offlineUsers.length > 0 ? `
                        <div class="space-y-0.5 pt-2 border-t border-slate-200/70 dark:border-white/[0.06]">
                            <div class="px-1.5 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center justify-between">
                                <span>Ngoại tuyến</span>
                                <span>${offlineUsers.length}</span>
                            </div>
                            ${offlineUsers.map(buildOfflineRowHTML).join("")}
                        </div>
                    ` : ""}
                </div>
            `;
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
            if (document.visibilityState === "visible" && isUserAuthenticated() && isPopoverOpen) {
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

        document.addEventListener("click", (e) => {
            if (!isPopoverOpen) return;
            const pop = document.getElementById("asetaOnlinePopover");
            const pill = document.getElementById("navbarOnlinePill");
            if (pop && !pop.contains(e.target) && (!pill || !pill.contains(e.target))) {
                isPopoverOpen = false;
                render();
            }
        });

        window.addEventListener("keydown", (e) => {
            if (e.key === "Escape" && isPopoverOpen) {
                isPopoverOpen = false;
                render();
            }
        });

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
        togglePopover,
        toggleMobileDrawer: togglePopover, // backward compatibility alias
        openMemberProfile,
        getOnlineUsers: () => buildMergedDirectory().filter(u => u.isOnline),
        getAllDirectory: buildMergedDirectory
    };
})();
