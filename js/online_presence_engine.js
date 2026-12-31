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

    const ONLINE_TTL_MS = 240000;      // 4 minutes online display window
    const STRICT_LOCK_TTL_MS = 120000; // 2 minutes strict single-device lock window
    const HEARTBEAT_MS = 45000;        // 45s heartbeat keeps active session locked continuously
    const POLL_MS = 12000;             // 12s live polling for snappy online updates
    const ACTIVITY_DEBOUNCE_MS = 6000;
    const DEVICE_ID_KEY = "aseta_device_id_v1";

    function getOrCreateDeviceId() {
        try {
            let id = localStorage.getItem(DEVICE_ID_KEY);
            if (!id || !/^dev_[a-z0-9]{6,20}$/.test(id)) {
                id = "dev_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
                localStorage.setItem(DEVICE_ID_KEY, id);
            }
            return id;
        } catch (_) {
            return "dev_" + Math.random().toString(36).slice(2, 12);
        }
    }

    const deviceId = getOrCreateDeviceId();

    const OFFICIAL_DIRECTORY = (Array.isArray(window.ASETA_CLASS_11A7_ROSTER) && window.ASETA_CLASS_11A7_ROSTER.length > 0)
        ? window.ASETA_CLASS_11A7_ROSTER.map(a => ({
            id: a.id,
            name: a.name,
            shortName: a.shortName || a.name,
            nickname: a.nickname,
            avatar: a.avatar || "🎓",
            isAdmin: !!a.isAdmin,
            grad: a.grad || "from-sky-400 to-indigo-500"
        }))
        : [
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

    let sessionId = deviceId + "|" + Math.random().toString(36).slice(2, 8);
    let sessionClaimedAt = 0;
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
        return null;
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

    /**
     * Mức 2 — Strict Online Session Lock:
     * Blocks login if the account is actively online (< 2 min) on a DIFFERENT device.
     * Same-device refresh (F5) is always allowed.
     */
    async function checkAccountActiveElsewhere(accountId) {
        if (!accountId || !OFFICIAL_IDS.has(accountId)) return { blocked: false };
        if (!(window.AsetaCloudBus && typeof window.AsetaCloudBus.fetchPresenceRow === "function")) {
            return { blocked: false };
        }
        const res = await window.AsetaCloudBus.fetchPresenceRow(accountId);
        if (!res || !res.ok || !res.row) return { blocked: false };

        const row = res.row;
        const lastSeen = Number(row.last_seen || 0);
        const ageMs = Date.now() - lastSeen;
        const remoteSession = String(row.session_id || "");
        const remoteDeviceId = remoteSession.split("|")[0] || "";
        const isActive = row.status !== "offline" && lastSeen > 0 && ageMs >= -30000 && ageMs < STRICT_LOCK_TTL_MS;

        if (isActive && remoteDeviceId && remoteDeviceId !== deviceId) {
            const remainSec = Math.max(15, Math.ceil((STRICT_LOCK_TTL_MS - Math.max(0, ageMs)) / 1000));
            return {
                blocked: true,
                remainSec,
                activity: row.activity || "Đang trực tuyến",
                remoteDeviceId
            };
        }
        return { blocked: false };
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
                if (!busRes.ok) {
                    syncError = true;
                    render();
                    return false;
                }
                // Always read sharedFiles even on 304 Not Modified in case another engine
                // (e.g. progress_cloud) fetched the newer Gist and advanced the shared ETag!
                files = busRes.files || null;
                if (!files && busRes.notModified) {
                    lastRemoteFetchAt = Date.now();
                    lastSyncOkAt = Date.now();
                    syncError = false;
                    render();
                    return true;
                }
            } else {
                const headers = {
                    "Accept": "application/vnd.github.v3+json"
                };
                const token = getSyncToken();
                if (token) headers["Authorization"] = `token ${token}`;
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

                    // Defense-in-depth: if a different device somehow raced & claimed this student account, auto-logout
                    const me = getCurrentUser();
                    if (me && !me.isAdmin && sessionClaimedAt > 0 && cleaned[me.id]) {
                        const r = cleaned[me.id];
                        const rDev = String(r.sessionId || "").split("|")[0] || "";
                        const rSeen = Number(r.lastSeen || 0);
                        if (r.status !== "offline" && rDev && rDev !== deviceId && rSeen > sessionClaimedAt + 3000) {
                            sessionClaimedAt = 0;
                            if (window.SecurityGuard && window.SecurityGuard.showSecurityToast) {
                                window.SecurityGuard.showSecurityToast("🔒 Tài khoản đang được đăng nhập trên thiết bị khác — tự động đăng xuất!");
                            }
                            if (window.AuthGate && typeof window.AuthGate.logout === "function") {
                                setTimeout(() => window.AuthGate.logout(), 900);
                            }
                        }
                    }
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

            const hasSupabase = !!(window.AsetaCloudBus && window.AsetaCloudBus.isSupabaseReady && window.AsetaCloudBus.isSupabaseReady());
            if (hasSupabase && window.AsetaCloudBus.upsertPresence) {
                const busRes = await window.AsetaCloudBus.upsertPresence(nextUsers[me.id], {
                    keepalive: !!options.keepalive
                });
                resOk = !!busRes.ok;
                resStatus = busRes.status || 0;
            } else {
                const token = getSyncToken();
                if (!token) return false;

                if (window.AsetaCloudBus && window.AsetaCloudBus.patchGistFile) {
                    const busRes = await window.AsetaCloudBus.patchGistFile(PRESENCE_FILENAME, contentStr, {
                        token,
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
                            "Authorization": `token ${token}`,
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
            }

            if (resOk) {
                if (newEtag) lastEtag = newEtag;
                if (status === "online") sessionClaimedAt = now;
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
            if (window.CorbelUI && typeof window.CorbelUI.togglePalettePopover === "function") {
                window.CorbelUI.togglePalettePopover(false);
            }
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
        return `
            <button type="button" onclick="AsetaOnlinePresence.openMemberProfile('${u.id}')" class="cb-online-row is-online w-full text-left flex items-center gap-2.5 p-2 rounded-[14px] transition-all cursor-pointer group">
                <div class="relative shrink-0" style="width:36px;height:36px;">
                    <div class="rounded-full overflow-hidden flex items-center justify-center cb-well" style="width:36px;height:36px;box-shadow:inset 0 0 0 1.5px var(--cb-up);">
                        ${renderAvatarBadge(u, "text-sm")}
                    </div>
                    <span class="absolute -bottom-0.5 -right-0.5 flex h-2.5 w-2.5">
                        ${!noAnim ? '<span class="animate-ping absolute inline-flex h-full w-full rounded-full opacity-65" style="background:var(--cb-up)"></span>' : ''}
                        <span class="relative inline-flex rounded-full h-2.5 w-2.5" style="background:var(--cb-up);box-shadow:0 0 0 2px var(--cb-float);"></span>
                    </span>
                </div>

                <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-1.5 min-w-0">
                        <span class="text-[12.5px] font-bold text-[var(--cb-text)] truncate">${escapeHTML(u.shortName)}</span>
                        ${u.isMe ? '<span class="text-[10px] font-semibold px-1.5 py-px rounded-full cb-well cb-muted shrink-0">Bạn</span>' : ''}
                    </div>
                    <div class="mt-0.5 text-[11px] font-medium truncate" style="color:var(--cb-up)">
                        ${escapeHTML(u.activity)}
                    </div>
                </div>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="cb-faint opacity-0 group-hover:opacity-100 transition-opacity shrink-0" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>
            </button>
        `;
    }

    function buildOfflineRowHTML(u) {
        return `
            <button type="button" onclick="AsetaOnlinePresence.openMemberProfile('${u.id}')" class="cb-online-row w-full text-left flex items-center gap-2.5 px-2 py-1.5 rounded-[12px] transition-colors cursor-pointer group">
                <div class="relative shrink-0" style="width:30px;height:30px;">
                    <div class="rounded-full overflow-hidden flex items-center justify-center cb-well" style="width:30px;height:30px;">
                        ${renderAvatarBadge(u, "text-xs")}
                    </div>
                    <span class="absolute -bottom-0.5 -right-0.5 rounded-full" style="width:8px;height:8px;background:var(--cb-faint);opacity:0.55;box-shadow:0 0 0 1.5px var(--cb-float);"></span>
                </div>
                <div class="min-w-0 flex-1">
                    <div class="text-[12.5px] font-medium cb-muted group-hover:text-[var(--cb-text)] truncate transition-colors">${escapeHTML(u.shortName)}</div>
                </div>
                <span class="text-[11px] font-mono cb-faint shrink-0">${u.shortTime ? escapeHTML(u.shortTime) : "—"}</span>
            </button>
        `;
    }

    function ensurePopover() {
        let pop = document.getElementById("asetaOnlinePopover");
        if (!pop) {
            pop = document.createElement("div");
            pop.id = "asetaOnlinePopover";
            pop.className = "hidden fixed top-[70px] right-3 sm:right-5 w-[288px] max-w-[92vw] max-h-[75vh] z-[65] rounded-[22px] overflow-hidden flex flex-col";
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

        // 1. Update Compact Top Navbar Pill (diffed so DOM is never destroyed mid-click!)
        const navPill = document.getElementById("navbarOnlinePill");
        if (navPill) {
            navPill.classList.toggle("hidden", !authed);
            if (authed) {
                const stackedAvatars = onlineUsers.slice(0, 3).map(u => `
                    <span class="rounded-full overflow-hidden bg-white dark:bg-slate-800 border border-emerald-400/70 flex items-center justify-center shrink-0" style="width:20px;height:20px;">
                        ${renderAvatarBadge(u, "text-[10px]")}
                    </span>
                `).join("");
                const nextPillHtml = `
                    <span class="relative flex h-2 w-2 shrink-0">
                        ${!noAnim ? '<span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>' : ''}
                        <span class="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                    </span>
                    <span id="navbarOnlineCount" class="font-mono font-black">${onlineUsers.length}</span>
                    <span class="hidden sm:inline text-[11.5px] font-semibold">online</span>
                    <span class="hidden md:flex items-center -space-x-1.5 ml-0.5">${stackedAvatars}</span>
                `;
                if (navPill._lastRenderedHtml !== nextPillHtml) {
                    navPill._lastRenderedHtml = nextPillHtml;
                    navPill.innerHTML = nextPillHtml;
                }
            }
        }

        // 2. Render Minimalist Corbel Floating Popover (#asetaOnlinePopover)
        const pop = ensurePopover();
        if (!authed || !isPopoverOpen) {
            pop.classList.add("hidden");
        } else {
            pop.classList.remove("hidden");
            const timeStr = lastSyncOkAt
                ? new Date(lastSyncOkAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })
                : "";
            const syncCaption = syncError ? "Đang kết nối lại..." : (timeStr ? `Trực tiếp • ${timeStr}` : "Lớp 11A7 • Live");

            const nextPopHtml = `
                <div class="px-4 py-3.5 border-b border-[var(--cb-line)] flex items-center justify-between gap-2 shrink-0">
                    <div class="min-w-0">
                        <div class="flex items-center gap-2">
                            <span class="text-[13px] font-bold text-[var(--cb-text)] tracking-tight">Thành viên 11A7</span>
                            <span class="px-2 py-0.5 rounded-full text-[10.5px] font-bold font-mono" style="background:var(--cb-up-soft);color:var(--cb-up);">${onlineUsers.length}/${users.length}</span>
                        </div>
                        <div class="text-[11px] cb-faint mt-0.5 truncate">${escapeHTML(syncCaption)} • Xem hồ sơ</div>
                    </div>
                    <div class="flex items-center gap-1 shrink-0">
                        <button type="button" onclick="AsetaOnlinePresence.refreshNow()" title="Cập nhật" aria-label="Cập nhật" class="w-7 h-7 rounded-full cb-well cb-muted hover:text-[var(--cb-text)] flex items-center justify-center transition-colors cursor-pointer">
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg>
                        </button>
                        <button type="button" onclick="AsetaOnlinePresence.togglePopover(false)" title="Đóng" aria-label="Đóng" class="w-7 h-7 rounded-full cb-well cb-muted hover:text-[var(--cb-text)] flex items-center justify-center transition-colors cursor-pointer">
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
                        </button>
                    </div>
                </div>
                <div class="flex-1 overflow-y-auto p-2.5 space-y-3 school-scrollbar">
                    <div class="space-y-1">
                        <div class="px-2 text-[10px] font-bold uppercase tracking-wider flex items-center justify-between" style="color:var(--cb-up)">
                            <span>Đang trực tuyến</span>
                            <span class="font-mono">${onlineUsers.length}</span>
                        </div>
                        ${onlineUsers.length > 0 ? onlineUsers.map(buildOnlineRowHTML).join("") : '<div class="text-xs cb-faint text-center py-2">Chưa có ai online</div>'}
                    </div>
                    ${offlineUsers.length > 0 ? `
                        <div class="space-y-0.5 pt-2.5 border-t border-[var(--cb-line)]">
                            <div class="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider cb-faint flex items-center justify-between">
                                <span>Ngoại tuyến</span>
                                <span class="font-mono">${offlineUsers.length}</span>
                            </div>
                            ${offlineUsers.map(buildOfflineRowHTML).join("")}
                        </div>
                    ` : ""}
                </div>
            `;
            if (pop._lastRenderedHtml !== nextPopHtml) {
                pop._lastRenderedHtml = nextPopHtml;
                pop.innerHTML = nextPopHtml;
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

        document.addEventListener("pointerdown", (e) => {
            if (!isPopoverOpen) return;
            const pop = document.getElementById("asetaOnlinePopover");
            const pill = document.getElementById("navbarOnlinePill");
            const path = typeof e.composedPath === "function" ? e.composedPath() : [];
            const inPop = pop && (pop.contains(e.target) || path.includes(pop));
            const inPill = pill && (pill.contains(e.target) || path.includes(pill));
            if (pop && !inPop && !inPill) {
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
        checkAccountActiveElsewhere,
        getDeviceId: () => deviceId,
        getOnlineUsers: () => buildMergedDirectory().filter(u => u.isOnline),
        getAllDirectory: buildMergedDirectory
    };
})();
