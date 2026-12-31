// =========================================================================
// ASETA SOCIAL PROFILE ENGINE (v2.0 — EDITORIAL FULL-BLEED CARD)
// - Full-bleed portrait/cover photo fading into pure obsidian (#050507)
// - Floating circular avatar badge + massive stacked editorial display name
// - Overlapping classmate trio + live EXP counter + twin 62px circular buttons
// - 3-tab bottom icon bar (Overview / Classmates / Edit or Subject Stats)
// - Cloud sync via GitHub Gist (`aseta_profiles_v1.json`) incl. coverImg & kudos
// =========================================================================

window.AsetaSocialProfile = (function () {
    "use strict";

    const GIST_API_URL = "https://api.github.com/gists/589a26500953aa5bbd464b463c1cfd65";
    const PROFILE_FILENAME = "aseta_profiles_v1.json";
    const LOCAL_CACHE_KEY = "aseta_social_profiles_v1";
    const BOOKMARK_KEY = "aseta_profile_bookmarks_v1";

    // Curated dark studio editorial cover gradients (used when no custom coverImg uploaded)
    const BANNER_THEMES = [
        { id: "aurora", name: "Cực Quang", css: "from-sky-500 via-indigo-500 to-purple-600", studio: "radial-gradient(85% 70% at 55% 24%, rgba(76, 134, 214, 0.52), rgba(26, 39, 74, 0.78) 54%, #050507 100%)" },
        { id: "emerald", name: "Ngọc Bích", css: "from-emerald-500 via-teal-500 to-cyan-600", studio: "radial-gradient(85% 70% at 52% 24%, rgba(16, 185, 129, 0.45), rgba(12, 48, 44, 0.80) 54%, #050507 100%)" },
        { id: "sunset", name: "Hoàng Hôn", css: "from-amber-500 via-orange-500 to-rose-600", studio: "radial-gradient(85% 70% at 52% 24%, rgba(234, 88, 12, 0.52), rgba(66, 23, 28, 0.82) 54%, #050507 100%)" },
        { id: "sakura", name: "Hoa Anh Đào", css: "from-pink-500 via-rose-500 to-fuchsia-600", studio: "radial-gradient(85% 70% at 52% 24%, rgba(236, 72, 153, 0.46), rgba(68, 20, 48, 0.82) 54%, #050507 100%)" },
        { id: "ocean", name: "Đại Dương", css: "from-cyan-500 via-blue-600 to-indigo-700", studio: "radial-gradient(85% 70% at 52% 24%, rgba(14, 165, 233, 0.48), rgba(14, 34, 68, 0.82) 54%, #050507 100%)" },
        { id: "gold", name: "Hoàng Kim", css: "from-amber-400 via-yellow-500 to-orange-600", studio: "radial-gradient(85% 70% at 52% 24%, rgba(245, 158, 11, 0.46), rgba(56, 38, 10, 0.82) 54%, #050507 100%)" },
        { id: "midnight", name: "Đêm Sao", css: "from-slate-800 via-indigo-900 to-slate-950", studio: "radial-gradient(85% 70% at 52% 24%, rgba(100, 116, 139, 0.42), rgba(20, 26, 44, 0.85) 54%, #050507 100%)" },
        { id: "violet", name: "Tím Neon", css: "from-violet-600 via-purple-600 to-pink-600", studio: "radial-gradient(85% 70% at 52% 24%, rgba(139, 92, 246, 0.50), rgba(44, 20, 74, 0.82) 54%, #050507 100%)" }
    ];

    const EMOJI_AVATARS = [
        "👑", "🌟", "👦", "🧑‍🎓", "🌸", "🚀", "🦊", "🦁", "🐱", "🐼",
        "⚡", "🔥", "🎧", "🎮", "📚", "💎", "🌙", "🍀", "🦋", "🧑‍💻"
    ];

    const QUICK_VIBES = [
        "🔥 Đang cày đề CK1",
        "🌍 Chinh phục Địa 11",
        "🇬🇧 Luyện từ vựng Anh",
        "🎯 Mục tiêu 9.0+",
        "🎧 Vừa học vừa nghe nhạc",
        "☕ Đang nghỉ giải lao"
    ];

    const DIRECTORY_DEFAULTS = (function buildDirectoryDefaults() {
        const fallback = {
            acc_vanthua: { id: "acc_vanthua", name: "Văn Thừa (Admin)", shortName: "Văn Thừa", nickname: "VanThua", grade: "Quản Trị Hệ Thống", role: "Admin 11A7", avatar: "👑", banner: "gold", bio: "Quản trị viên & xây dựng hệ thống ôn thi Aseta 11A7.", vibe: "⚡ Quản trị hệ thống", isAdmin: true },
            acc_ngocbinh: { id: "acc_ngocbinh", name: "Ngọc Bình", shortName: "Ngọc Bình", nickname: "NgocBinh", grade: "Lớp 11A7", role: "Học Sinh 11A7", avatar: "🌟", banner: "aurora", bio: "Chinh phục điểm cao Học Kỳ 1!", vibe: "🎯 Mục tiêu 9.0+", isAdmin: false },
            acc_minhtri: { id: "acc_minhtri", name: "Minh Trí", shortName: "Minh Trí", nickname: "MinhTri", grade: "Lớp 11A7", role: "Học Sinh 11A7", avatar: "👦", banner: "emerald", bio: "Quyết tâm 9.0+ Học Kỳ 1!", vibe: "🔥 Đang cày đề CK1", isAdmin: false },
            acc_tuanminh: { id: "acc_tuanminh", name: "Tuấn Minh", shortName: "Tuấn Minh", nickname: "TuanMinh", grade: "Lớp 11A7", role: "Học Sinh 11A7", avatar: "🧑‍🎓", banner: "violet", bio: "Thủ khoa khối A / D!", vibe: "🇬🇧 Luyện từ vựng Anh", isAdmin: false },
            acc_thanhtruc: { id: "acc_thanhtruc", name: "Thanh Trúc", shortName: "Thanh Trúc", nickname: "ThanhTruc", grade: "Lớp 11A7", role: "Học Sinh 11A7", avatar: "🌸", banner: "sakura", bio: "Chăm chỉ mỗi ngày để bứt phá!", vibe: "🎧 Vừa học vừa nghe nhạc", isAdmin: false },
            acc_minhtrieu: { id: "acc_minhtrieu", name: "Minh Triều", shortName: "Minh Triều", nickname: "MinhTrieu", grade: "Lớp 11A7", role: "Học Sinh 11A7", avatar: "🚀", banner: "ocean", bio: "Tăng tốc ôn tập Cuối Kì 1!", vibe: "🌍 Chinh phục Địa 11", isAdmin: false },
            acc_phuocthinh: { id: "acc_phuocthinh", name: "Phước Thịnh", shortName: "Phước Thịnh", nickname: "PhuocThinh", grade: "Lớp 11A7", role: "Học Sinh 11A7", avatar: "⚡", banner: "sunset", bio: "Sẵn sàng bứt phá Cuối Kì 1!", vibe: "🔥 Đang cày đề CK1", isAdmin: false },
            acc_huykhanh: { id: "acc_huykhanh", name: "Huy Khánh", shortName: "Huy Khánh", nickname: "HuyKhanh", grade: "Lớp 11A7", role: "Học Sinh 11A7", avatar: "🎯", banner: "midnight", bio: "Tập trung hết tốc lực ôn thi HK1!", vibe: "🎯 Đang ôn thi CK1", isAdmin: false }
        };
        if (Array.isArray(window.ASETA_CLASS_11A7_ROSTER) && window.ASETA_CLASS_11A7_ROSTER.length > 0) {
            const map = {};
            window.ASETA_CLASS_11A7_ROSTER.forEach(a => {
                map[a.id] = {
                    id: a.id,
                    name: a.name,
                    fullName: a.fullName || a.name,
                    shortName: a.shortName || a.name,
                    nickname: a.nickname,
                    grade: a.grade || "Lớp 11A7",
                    role: a.profileRole || (a.isAdmin ? "Admin 11A7" : "Học Sinh 11A7"),
                    avatar: a.avatar || "🎓",
                    banner: a.banner || "aurora",
                    bio: a.bio || "Cùng ôn tập hiệu quả mỗi ngày!",
                    vibe: a.vibe || "📚 Đang ôn thi CK1",
                    isAdmin: !!a.isAdmin
                };
            });
            return map;
        }
        return fallback;
    })();

    const OFFICIAL_IDS = Object.keys(DIRECTORY_DEFAULTS);

    let profilesMap = {}; // { [accId]: { displayName, avatar, avatarImg, coverImg, bio, vibe, banner, likedBy, updatedAt } }
    let activeProfileId = null;
    let activeTab = "overview"; // 'overview' | 'peers' | 'edit' | 'subjects'
    let isEditing = false;
    let editDraft = null;
    let isSavingCloud = false;
    let lastCloudFetch = 0;

    function getSyncToken() {
        try {
            const custom = localStorage.getItem("aseta_custom_admin_token");
            if (custom && custom.trim().length > 10) return custom.trim();
        } catch (_) {}
        return null;
    }

    function esc(str) {
        if (window.AsetaSecurity && typeof window.AsetaSecurity.escapeHTML === "function") {
            return window.AsetaSecurity.escapeHTML(str);
        }
        return String(str || "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function cleanText(str, maxLen) {
        if (window.AsetaSecurity && typeof window.AsetaSecurity.sanitizeText === "function") {
            return window.AsetaSecurity.sanitizeText(str, maxLen);
        }
        return String(str || "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, maxLen || 60);
    }

    function isSafeImageDataUrl(url, maxLen = 90000) {
        if (typeof url !== "string" || !url) return false;
        if (url.length > maxLen) return false;
        return /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(url);
    }

    function isSafeCoverDataUrl(url) {
        return isSafeImageDataUrl(url, 260000);
    }

    // Adaptive multi-pass encoder: guarantees ANY photo (even 4K ultra-detailed) fits crisply under maxChars
    function encodeImageAdaptive(img, { cropSquare = false, maxSides = [960, 800, 680, 560, 440, 340], maxChars = 250000 } = {}) {
        const qualitySteps = [
            ["image/webp", 0.88],
            ["image/webp", 0.78],
            ["image/webp", 0.66],
            ["image/jpeg", 0.86],
            ["image/jpeg", 0.74],
            ["image/jpeg", 0.62],
            ["image/jpeg", 0.50]
        ];
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");
        let lastFallback = "";

        for (let sIdx = 0; sIdx < maxSides.length; sIdx++) {
            const maxSide = maxSides[sIdx];
            if (cropSquare) {
                canvas.width = maxSide;
                canvas.height = maxSide;
            } else {
                const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
                canvas.width = Math.max(1, Math.round((img.width || 1) * scale));
                canvas.height = Math.max(1, Math.round((img.height || 1) * scale));
            }
            ctx.fillStyle = "#050507";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = "high";

            if (cropSquare) {
                const side = Math.min(img.width, img.height);
                const sx = Math.floor((img.width - side) / 2);
                const sy = Math.floor((img.height - side) / 2);
                ctx.drawImage(img, sx, sy, side, side, 0, 0, canvas.width, canvas.height);
            } else {
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            }

            for (let qIdx = 0; qIdx < qualitySteps.length; qIdx++) {
                const [mime, q] = qualitySteps[qIdx];
                const out = canvas.toDataURL(mime, q);
                if (out && out.startsWith("data:" + mime)) {
                    lastFallback = out;
                    if (out.length <= maxChars) return out;
                }
            }
        }
        return lastFallback || canvas.toDataURL("image/jpeg", 0.42);
    }

    function isLikelyImageFile(file) {
        if (!file) return false;
        if (file.type && /^image\//i.test(file.type)) return true;
        if (!file.type && /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(file.name || "")) return true;
        return false;
    }

    function getCurrentAccountId() {
        try {
            if (window.AccountManager && typeof window.AccountManager.getCurrentAccountId === "function") {
                return window.AccountManager.getCurrentAccountId();
            }
            return localStorage.getItem("azota_current_account_id") || null;
        } catch (_) {
            return null;
        }
    }

    function getBookmarks() {
        try {
            const arr = JSON.parse(localStorage.getItem(BOOKMARK_KEY) || "[]");
            return Array.isArray(arr) ? arr : [];
        } catch (_) {
            return [];
        }
    }

    function toggleBookmark(accId) {
        const list = getBookmarks();
        const idx = list.indexOf(accId);
        let pinned = false;
        if (idx >= 0) {
            list.splice(idx, 1);
            pinned = false;
        } else {
            list.push(accId);
            pinned = true;
        }
        try { localStorage.setItem(BOOKMARK_KEY, JSON.stringify(list)); } catch (_) {}
        if (window.AudioHelper && window.AudioHelper.playPlip) window.AudioHelper.playPlip();
        const p = getProfile(accId);
        if (window.SecurityGuard && window.SecurityGuard.showSecurityToast) {
            window.SecurityGuard.showSecurityToast(pinned ? `🔖 Đã ghim hồ sơ ${p.displayName}!` : `Đã bỏ ghim hồ sơ ${p.displayName}.`);
        }
        renderModal();
    }

    function shareProfile(accId) {
        const p = getProfile(accId);
        const { prog, rank } = computeRankAndStats(accId);
        const text = `Aseta 11A7 • ${p.displayName} (@${p.nickname}) • Hạng #${rank} • ${(prog.exp || 0).toLocaleString("vi-VN")} EXP • TB ${prog.doneCount > 0 ? prog.gpa + "đ" : "—"}`;
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).catch(() => {});
        }
        if (window.AudioHelper && window.AudioHelper.playPlip) window.AudioHelper.playPlip();
        if (window.SecurityGuard && window.SecurityGuard.showSecurityToast) {
            window.SecurityGuard.showSecurityToast(`📤 Đã sao chép thẻ hồ sơ của ${p.displayName}!`);
        }
    }

    function loadCache() {
        try {
            const raw = localStorage.getItem(LOCAL_CACHE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === "object") {
                    profilesMap = sanitizeProfilesMap(parsed);
                }
            }
        } catch (_) {}
    }

    function saveCache() {
        try {
            localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(profilesMap));
        } catch (_) {}
    }

    function sanitizeProfilesMap(raw) {
        const clean = {};
        if (!raw || typeof raw !== "object") return clean;
        OFFICIAL_IDS.forEach(id => {
            const p = raw[id];
            if (!p || typeof p !== "object") return;
            const validBanner = BANNER_THEMES.some(b => b.id === p.banner) ? p.banner : DIRECTORY_DEFAULTS[id].banner;
            const likedBy = Array.isArray(p.likedBy)
                ? [...new Set(p.likedBy.filter(x => OFFICIAL_IDS.includes(x)))].slice(0, 16)
                : [];
            const numClamp = (v, lo, hi, def) => {
                const n = Number(v);
                return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : def;
            };
            clean[id] = {
                displayName: cleanText(p.displayName || "", 28),
                avatar: cleanText(p.avatar || "", 8) || DIRECTORY_DEFAULTS[id].avatar,
                avatarImg: isSafeImageDataUrl(p.avatarImg) ? p.avatarImg : "",
                coverImg: isSafeCoverDataUrl(p.coverImg) ? p.coverImg : "",
                coverFit: p.coverFit === "contain" ? "contain" : "cover",
                coverFrame: (p.coverFrame === "tall" || p.coverFrame === "full") ? p.coverFrame : "standard",
                coverPosX: numClamp(p.coverPosX, 0, 100, 50),
                coverPosY: numClamp(p.coverPosY, 0, 100, 22),
                coverZoom: numClamp(p.coverZoom, 70, 150, 100),
                coverDim: numClamp(p.coverDim, 0, 65, 18),
                bio: cleanText(p.bio || "", 110),
                vibe: cleanText(p.vibe || "", 36),
                banner: validBanner,
                likedBy,
                updatedAt: p.updatedAt || null
            };
        });
        return clean;
    }

    function getProfile(accId) {
        const id = accId || getCurrentAccountId() || "acc_ngocbinh";
        const def = DIRECTORY_DEFAULTS[id] || {
            id,
            name: "Thành Viên Aseta",
            shortName: "Thành Viên",
            nickname: "member",
            grade: "Lớp 11A7",
            role: "Học Sinh 11A7",
            avatar: "🎓",
            banner: "aurora",
            bio: "Cùng ôn tập hiệu quả mỗi ngày!",
            vibe: "📚 Đang ôn thi",
            isAdmin: false
        };
        const custom = profilesMap[id] || {};
        const displayName = custom.displayName || def.shortName || def.name;
        const avatar = custom.avatar || def.avatar;
        const avatarImg = isSafeImageDataUrl(custom.avatarImg) ? custom.avatarImg : "";
        const coverImg = isSafeCoverDataUrl(custom.coverImg) ? custom.coverImg : "";
        const coverFit = custom.coverFit === "contain" ? "contain" : "cover";
        const coverFrame = (custom.coverFrame === "tall" || custom.coverFrame === "full") ? custom.coverFrame : "standard";
        const coverPosX = Number.isFinite(Number(custom.coverPosX)) ? Math.min(100, Math.max(0, Math.round(Number(custom.coverPosX)))) : 50;
        const coverPosY = Number.isFinite(Number(custom.coverPosY)) ? Math.min(100, Math.max(0, Math.round(Number(custom.coverPosY)))) : 22;
        const coverZoom = Number.isFinite(Number(custom.coverZoom)) ? Math.min(150, Math.max(70, Math.round(Number(custom.coverZoom)))) : 100;
        const coverDim = Number.isFinite(Number(custom.coverDim)) ? Math.min(65, Math.max(0, Math.round(Number(custom.coverDim)))) : 18;
        const bannerObj = BANNER_THEMES.find(b => b.id === (custom.banner || def.banner)) || BANNER_THEMES[0];
        const likedBy = Array.isArray(custom.likedBy) ? custom.likedBy : [];

        return {
            ...def,
            displayName,
            avatar,
            avatarImg,
            coverImg,
            coverFit,
            coverFrame,
            coverPosX,
            coverPosY,
            coverZoom,
            coverDim,
            bio: custom.bio !== undefined && custom.bio !== "" ? custom.bio : def.bio,
            vibe: custom.vibe !== undefined && custom.vibe !== "" ? custom.vibe : def.vibe,
            banner: bannerObj.id,
            bannerCss: bannerObj.css,
            bannerStudio: bannerObj.studio,
            likedBy,
            updatedAt: custom.updatedAt || null
        };
    }

    function renderAvatarInner(accId, emojiSizeClass = "text-sm") {
        const p = getProfile(accId);
        if (p.avatarImg) {
            return `<img src="${p.avatarImg}" alt="${esc(p.displayName)}" class="w-full h-full object-cover rounded-full block" style="width:100%;height:100%;object-fit:cover;display:block;border-radius:9999px;">`;
        }
        return `<span class="${emojiSizeClass} leading-none select-none">${esc(p.avatar || "🎓")}</span>`;
    }

    function applyCurrentUserToNavbar() {
        const myId = getCurrentAccountId();
        if (!myId) return;
        const p = getProfile(myId);
        const pillAvatar = document.getElementById("userAvatarPill");
        const pillName = document.getElementById("userNameDisplay");
        const sidebarAvatar = document.getElementById("sidebarAvatarIcon");

        if (pillAvatar) {
            pillAvatar.innerHTML = renderAvatarInner(myId, "text-xs");
            pillAvatar.classList.add("overflow-hidden");
        }
        if (sidebarAvatar) {
            sidebarAvatar.innerHTML = renderAvatarInner(myId, "text-sm");
            sidebarAvatar.classList.add("overflow-hidden");
        }
        if (pillName) {
            pillName.textContent = p.isAdmin ? `${p.displayName} (Admin)` : p.displayName;
        }
    }

    async function syncFromCloud(force = false) {
        if (!force && (Date.now() - lastCloudFetch < 4000)) return false;
        try {
            let files = null;
            if (window.AsetaCloudBus && window.AsetaCloudBus.fetchGist) {
                const busRes = await window.AsetaCloudBus.fetchGist({
                    token: getSyncToken(),
                    useEtag: !force,
                    force: !!force,
                    caller: "social_profile"
                });
                if (!busRes.ok || !busRes.files) return false;
                files = busRes.files;
            } else {
                const headers = { "Accept": "application/vnd.github+json" };
                const token = getSyncToken();
                if (token) headers["Authorization"] = "Bearer " + token;
                const res = await fetch(GIST_API_URL, {
                    headers,
                    cache: "no-store"
                });
                if (!res.ok) return false;
                const data = await res.json();
                files = data && data.files ? data.files : null;
            }
            const myId = getCurrentAccountId();
            let remoteClean = {};
            const fileObj = files && files[PROFILE_FILENAME];
            if (fileObj && fileObj.content) {
                const parsed = (window.AsetaSecurity && window.AsetaSecurity.safeJsonParse)
                    ? window.AsetaSecurity.safeJsonParse(fileObj.content, null)
                    : JSON.parse(fileObj.content);
                if (parsed && parsed.profiles) {
                    remoteClean = sanitizeProfilesMap(parsed.profiles);
                    OFFICIAL_IDS.forEach(id => {
                        const r = remoteClean[id];
                        const l = profilesMap[id];
                        if (r && (!l || !l.updatedAt || (r.updatedAt && r.updatedAt >= l.updatedAt))) {
                            profilesMap[id] = r;
                        }
                    });
                    saveCache();
                }
            }
            lastCloudFetch = Date.now();
            applyCurrentUserToNavbar();
            if (window.AsetaOnlinePresence && window.AsetaOnlinePresence.render) {
                window.AsetaOnlinePresence.render();
            }
            if (activeProfileId && isModalOpen() && !isEditing) renderModal();

            // Auto-migrate local-only profile edits (saved before Supabase migration) up to Cloud once
            if (myId && OFFICIAL_IDS.includes(myId) && profilesMap[myId] && profilesMap[myId].updatedAt) {
                const localTs = profilesMap[myId].updatedAt;
                const remoteTs = remoteClean[myId] && remoteClean[myId].updatedAt;
                if (!remoteTs || localTs > remoteTs) {
                    pushProfileToCloud(myId).catch(() => {});
                }
            }
            return true;
        } catch (_) {
            return false;
        }
    }

    async function pushProfileToCloud(accId) {
        if (!OFFICIAL_IDS.includes(accId) || isSavingCloud) return false;
        const hasSupabase = !!(window.AsetaCloudBus && window.AsetaCloudBus.isSupabaseReady && window.AsetaCloudBus.isSupabaseReady());
        const token = getSyncToken();
        if (!token && !hasSupabase) {
            saveCache();
            return false;
        }
        isSavingCloud = true;
        try {
            let remoteProfiles = { ...profilesMap };
            try {
                let gFiles = null;
                if (window.AsetaCloudBus && window.AsetaCloudBus.fetchGist) {
                    const busRes = await window.AsetaCloudBus.fetchGist({
                        token,
                        useEtag: false,
                        force: true,
                        caller: "social_profile_merge"
                    });
                    if (busRes.ok && busRes.files) gFiles = busRes.files;
                } else {
                    const getRes = await fetch(GIST_API_URL, {
                        headers: {
                            "Accept": "application/vnd.github+json",
                            "Authorization": "Bearer " + token
                        },
                        cache: "no-store"
                    });
                    if (getRes.ok) {
                        const g = await getRes.json();
                        gFiles = g && g.files ? g.files : null;
                    }
                }
                const f = gFiles && gFiles[PROFILE_FILENAME];
                if (f && f.content) {
                    const parsed = (window.AsetaSecurity && window.AsetaSecurity.safeJsonParse)
                        ? window.AsetaSecurity.safeJsonParse(f.content, null)
                        : JSON.parse(f.content);
                    if (parsed && parsed.profiles) {
                        remoteProfiles = sanitizeProfilesMap(parsed.profiles);
                    }
                }
            } catch (_) {}

            remoteProfiles[accId] = profilesMap[accId];
            const contentStr = JSON.stringify({
                version: 2,
                updatedAt: new Date().toISOString(),
                profiles: remoteProfiles
            }, null, 2);

            let resOk = false;
            if (window.AsetaCloudBus && window.AsetaCloudBus.patchGistFile) {
                const busRes = await window.AsetaCloudBus.patchGistFile(PROFILE_FILENAME, contentStr, {
                    token,
                    caller: "social_profile"
                });
                resOk = !!busRes.ok;
            } else {
                const res = await fetch(GIST_API_URL, {
                    method: "PATCH",
                    headers: {
                        "Accept": "application/vnd.github+json",
                        "Authorization": "Bearer " + token,
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({ files: { [PROFILE_FILENAME]: { content: contentStr } } })
                });
                resOk = res.ok;
            }

            if (resOk) {
                profilesMap = remoteProfiles;
                saveCache();
                return true;
            }
            return false;
        } catch (_) {
            return false;
        } finally {
            isSavingCloud = false;
        }
    }

    async function toggleKudos(targetId) {
        const myId = getCurrentAccountId();
        if (!myId || !OFFICIAL_IDS.includes(targetId) || targetId === myId) return;
        const curr = getProfile(targetId);
        const set = new Set(Array.isArray(curr.likedBy) ? curr.likedBy : []);
        let added = false;
        if (set.has(myId)) {
            set.delete(myId);
            added = false;
        } else {
            set.add(myId);
            added = true;
        }
        profilesMap[targetId] = {
            displayName: curr.displayName,
            avatar: curr.avatar,
            avatarImg: curr.avatarImg || "",
            coverImg: curr.coverImg || "",
            coverFit: curr.coverFit,
            coverFrame: curr.coverFrame,
            coverPosX: curr.coverPosX,
            coverPosY: curr.coverPosY,
            coverZoom: curr.coverZoom,
            coverDim: curr.coverDim,
            bio: curr.bio,
            vibe: curr.vibe,
            banner: curr.banner,
            likedBy: Array.from(set),
            updatedAt: new Date().toISOString()
        };
        saveCache();
        if (window.AudioHelper && window.AudioHelper.playPlip) window.AudioHelper.playPlip();
        if (window.SecurityGuard && window.SecurityGuard.showSecurityToast) {
            window.SecurityGuard.showSecurityToast(added ? `❤️ Đã cổ vũ cho ${curr.displayName}!` : `Đã bỏ cổ vũ ${curr.displayName}.`);
        }
        renderModal();
        await pushProfileToCloud(targetId);
    }

    function computeRankAndStats(accId) {
        const cloud = window.AsetaProgressCloud;
        const prog = (cloud && cloud.getAccountProgress) ? cloud.getAccountProgress(accId) : { exp: 0, doneCount: 0, gpa: 0, accuracy: 0, recentExams: [], recentActivities: [], subjectStats: {} };
        const streak = (cloud && cloud.getStreakInfo) ? cloud.getStreakInfo(accId) : { count: 0, best: 0 };

        let rank = 1;
        if (cloud && cloud.getAllAccountsProgress) {
            const all = cloud.getAllAccountsProgress();
            const myExp = prog.exp || 0;
            OFFICIAL_IDS.forEach(id => {
                if (id !== accId && ((all[id] && all[id].exp) || 0) > myExp) {
                    rank++;
                }
            });
        }

        const badges = [];
        const def = DIRECTORY_DEFAULTS[accId];
        if (def && def.isAdmin) badges.push({ ico: "👑", label: "Admin" });
        if (rank === 1 && (prog.exp || 0) > 0) badges.push({ ico: "🏆", label: "Top 1 Lớp" });
        if ((streak.count || 0) >= 2 || (streak.best || 0) >= 3) badges.push({ ico: "🔥", label: `Chuỗi ${Math.max(streak.count || 0, streak.best || 0)} ngày` });
        if ((prog.gpa || 0) >= 8.5 && (prog.doneCount || 0) > 0) badges.push({ ico: "⭐", label: "Học Bá 8.5+" });
        if ((prog.doneCount || 0) >= 5) badges.push({ ico: "📚", label: `${prog.doneCount} đề` });
        badges.push({ ico: "💎", label: "11A7" });

        return { prog, streak, rank, badges };
    }

    function ensureModalElement() {
        let modal = document.getElementById("asetaSocialProfileModal");
        if (!modal) {
            modal = document.createElement("div");
            modal.id = "asetaSocialProfileModal";
            modal.className = "hidden";
            modal.style.cssText = "position:fixed;inset:0;z-index:1000010;display:none;align-items:center;justify-content:center;padding:12px;background:rgba(0,0,0,0.82);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);";
            let downOnBackdrop = false;
            modal.addEventListener("pointerdown", (e) => {
                downOnBackdrop = (e.target === modal);
            });
            modal.addEventListener("click", (e) => {
                if (e.target === modal && downOnBackdrop) close();
                downOnBackdrop = false;
            });
            document.body.appendChild(modal);
        }
        return modal;
    }

    function isModalOpen() {
        const m = document.getElementById("asetaSocialProfileModal");
        return !!(m && !m.classList.contains("hidden") && m.style.display !== "none");
    }

    function open(accId, startEdit = false) {
        const myId = getCurrentAccountId();
        const targetId = accId || myId || "acc_ngocbinh";
        activeProfileId = targetId;
        isEditing = !!(startEdit && targetId === myId);
        activeTab = isEditing ? "edit" : "overview";
        editDraft = isEditing ? { ...getProfile(targetId) } : null;

        const modal = ensureModalElement();
        modal.classList.remove("hidden");
        modal.style.display = "flex";
        renderModal();
        syncFromCloud(true);

        if (window.AudioHelper && window.AudioHelper.playClick) {
            window.AudioHelper.playClick();
        }
    }

    function close() {
        const modal = document.getElementById("asetaSocialProfileModal");
        if (modal) {
            modal.classList.add("hidden");
            modal.style.display = "none";
        }
        isEditing = false;
        editDraft = null;
    }

    function syncDraftFromInputs() {
        if (!editDraft) return;
        const nameInp = document.getElementById("spEditName");
        const bioInp = document.getElementById("spEditBio");
        const vibeInp = document.getElementById("spEditVibe");
        if (nameInp) editDraft.displayName = nameInp.value;
        if (bioInp) editDraft.bio = bioInp.value;
        if (vibeInp) editDraft.vibe = vibeInp.value;
    }

    function updateDraftField(field, value) {
        if (!editDraft) return;
        if (field === "displayName") {
            editDraft.displayName = String(value || "").slice(0, 28);
            const heroName = document.getElementById("spHeroDisplayName");
            if (heroName) heroName.innerHTML = formatStackedDisplayName(editDraft.displayName || "Thành Viên");
        } else if (field === "vibe") {
            editDraft.vibe = String(value || "").slice(0, 36);
            const heroVibe = document.getElementById("spHeroVibeText");
            if (heroVibe) heroVibe.textContent = editDraft.vibe || editDraft.role || "";
        } else if (field === "bio") {
            editDraft.bio = String(value || "").slice(0, 110);
        }
    }

    function switchTab(tab) {
        const myId = getCurrentAccountId();
        const isMe = activeProfileId === myId;
        if (isEditing && editDraft) {
            syncDraftFromInputs();
        }
        if (tab === "edit") {
            if (!isMe) {
                activeTab = "subjects";
                isEditing = false;
            } else {
                activeTab = "edit";
                isEditing = true;
                if (!editDraft) editDraft = { ...getProfile(myId) };
            }
        } else {
            activeTab = tab || "overview";
            isEditing = false;
        }
        if (window.AudioHelper && window.AudioHelper.playTap) window.AudioHelper.playTap();
        renderModal(false);
    }

    function startEditMode() {
        const myId = getCurrentAccountId();
        if (!myId || activeProfileId !== myId) return;
        isEditing = true;
        activeTab = "edit";
        if (!editDraft) editDraft = { ...getProfile(myId) };
        renderModal(false);
    }

    function cancelEditMode() {
        isEditing = false;
        activeTab = "overview";
        editDraft = null;
        renderModal(false);
    }

    function selectEditEmoji(em) {
        if (!editDraft) return;
        syncDraftFromInputs();
        editDraft.avatar = em;
        editDraft.avatarImg = "";
        renderModal(true);
    }

    function selectEditBanner(bannerId) {
        if (!editDraft) return;
        syncDraftFromInputs();
        const found = BANNER_THEMES.find(b => b.id === bannerId);
        if (!found) return;
        editDraft.banner = found.id;
        editDraft.bannerCss = found.css;
        editDraft.bannerStudio = found.studio;
        renderModal(true);
    }

    function clearCoverPhoto() {
        if (!editDraft) return;
        syncDraftFromInputs();
        editDraft.coverImg = "";
        editDraft.coverFit = "cover";
        editDraft.coverFrame = "standard";
        editDraft.coverPosX = 50;
        editDraft.coverPosY = 22;
        editDraft.coverZoom = 100;
        editDraft.coverDim = 18;
        renderModal(true);
    }

    function setCoverFit(mode) {
        if (!editDraft) return;
        syncDraftFromInputs();
        editDraft.coverFit = mode === "contain" ? "contain" : "cover";
        if (editDraft.coverFit === "contain") {
            editDraft.coverPosX = 50;
            editDraft.coverPosY = 50;
            editDraft.coverZoom = 100;
        }
        renderModal(true);
    }

    function setCoverFrame(frame) {
        if (!editDraft) return;
        syncDraftFromInputs();
        editDraft.coverFrame = (frame === "tall" || frame === "full") ? frame : "standard";
        renderModal(true);
    }

    function resetCoverFrame() {
        if (!editDraft) return;
        syncDraftFromInputs();
        editDraft.coverFit = "cover";
        editDraft.coverFrame = "standard";
        editDraft.coverPosX = 50;
        editDraft.coverPosY = 22;
        editDraft.coverZoom = 100;
        editDraft.coverDim = 18;
        renderModal(true);
    }

    function updateCoverAdjust(field, rawVal) {
        if (!editDraft) return;
        const n = Math.round(Number(rawVal));
        if (!Number.isFinite(n)) return;
        if (field === "posX") editDraft.coverPosX = Math.min(100, Math.max(0, n));
        if (field === "posY") editDraft.coverPosY = Math.min(100, Math.max(0, n));
        if (field === "zoom") editDraft.coverZoom = Math.min(150, Math.max(70, n));
        if (field === "dim") editDraft.coverDim = Math.min(65, Math.max(0, n));

        const posX = Number.isFinite(Number(editDraft.coverPosX)) ? editDraft.coverPosX : 50;
        const posY = Number.isFinite(Number(editDraft.coverPosY)) ? editDraft.coverPosY : 22;
        const zoom = Number.isFinite(Number(editDraft.coverZoom)) ? editDraft.coverZoom : 100;
        const dim = Number.isFinite(Number(editDraft.coverDim)) ? editDraft.coverDim : 18;

        const imgEl = document.getElementById("spHeroCoverImg");
        const dimEl = document.getElementById("spHeroCoverDim");
        if (imgEl) {
            imgEl.style.objectPosition = `${posX}% ${posY}%`;
            imgEl.style.transformOrigin = `${posX}% ${posY}%`;
            imgEl.style.transform = `scale(${(zoom / 100).toFixed(2)})`;
        }
        if (dimEl) {
            dimEl.style.background = `rgba(5,5,7,${(dim / 100).toFixed(2)})`;
        }
        const lblPosX = document.getElementById("spCoverPosXVal");
        const lblPosY = document.getElementById("spCoverPosYVal");
        const lblZoom = document.getElementById("spCoverZoomVal");
        const lblDim = document.getElementById("spCoverDimVal");
        if (lblPosX) lblPosX.textContent = `${posX}%`;
        if (lblPosY) lblPosY.textContent = `${posY}%`;
        if (lblZoom) lblZoom.textContent = `${zoom}%`;
        if (lblDim) lblDim.textContent = `${dim}%`;
    }

    function selectQuickVibe(vibeText) {
        if (!editDraft) return;
        editDraft.vibe = vibeText;
        const inp = document.getElementById("spEditVibe");
        if (inp) inp.value = vibeText;
        const heroVibe = document.getElementById("spHeroVibeText");
        if (heroVibe) heroVibe.textContent = vibeText;
    }

    function handleAvatarUpload(inputEl) {
        const file = inputEl && inputEl.files && inputEl.files[0];
        if (inputEl) { try { inputEl.value = ""; } catch (_) {} }
        if (!file) return;
        if (!isLikelyImageFile(file)) {
            if (window.SecurityGuard) window.SecurityGuard.showSecurityToast("⚠️ Vui lòng chọn tệp hình ảnh (JPG, PNG, WebP...)!");
            return;
        }
        if (file.size > 25 * 1024 * 1024) {
            if (window.SecurityGuard) window.SecurityGuard.showSecurityToast("⚠️ Ảnh quá lớn (tối đa 25MB)!");
            return;
        }
        const reader = new FileReader();
        reader.onerror = () => {
            if (window.SecurityGuard) window.SecurityGuard.showSecurityToast("⚠️ Không thể đọc tệp ảnh này, hãy thử lại!");
        };
        reader.onload = () => {
            const img = new Image();
            img.onerror = () => {
                if (window.SecurityGuard) window.SecurityGuard.showSecurityToast("⚠️ Định dạng ảnh không được trình duyệt hỗ trợ (hãy dùng JPG/PNG/WebP)!");
            };
            img.onload = () => {
                const dataUrl = encodeImageAdaptive(img, {
                    cropSquare: true,
                    maxSides: [320, 256, 192, 144],
                    maxChars: 86000
                });
                if (!editDraft) {
                    const myId = getCurrentAccountId();
                    if (myId && activeProfileId === myId) {
                        editDraft = { ...getProfile(myId) };
                        isEditing = true;
                        activeTab = "edit";
                    }
                }
                if (isSafeImageDataUrl(dataUrl) && editDraft) {
                    syncDraftFromInputs();
                    editDraft.avatarImg = dataUrl;
                    renderModal(true);
                    if (window.SecurityGuard) window.SecurityGuard.showSecurityToast("📷 Đã gắn ảnh đại diện! Bấm Lưu để đồng bộ.");
                } else if (window.SecurityGuard) {
                    window.SecurityGuard.showSecurityToast("⚠️ Không thể nén ảnh đại diện này, hãy thử ảnh khác!");
                }
            };
            img.src = reader.result;
        };
        reader.readAsDataURL(file);
    }

    function handleCoverUpload(inputEl) {
        const file = inputEl && inputEl.files && inputEl.files[0];
        if (inputEl) { try { inputEl.value = ""; } catch (_) {} }
        if (!file) return;
        if (!isLikelyImageFile(file)) {
            if (window.SecurityGuard) window.SecurityGuard.showSecurityToast("⚠️ Vui lòng chọn tệp hình ảnh (JPG, PNG, WebP...)!");
            return;
        }
        if (file.size > 25 * 1024 * 1024) {
            if (window.SecurityGuard) window.SecurityGuard.showSecurityToast("⚠️ Ảnh bìa quá lớn (tối đa 25MB)!");
            return;
        }
        const reader = new FileReader();
        reader.onerror = () => {
            if (window.SecurityGuard) window.SecurityGuard.showSecurityToast("⚠️ Không thể đọc tệp ảnh bìa này, hãy thử lại!");
        };
        reader.onload = () => {
            const img = new Image();
            img.onerror = () => {
                if (window.SecurityGuard) window.SecurityGuard.showSecurityToast("⚠️ Định dạng ảnh không được trình duyệt hỗ trợ (nếu là ảnh iPhone HEIC hãy chụp màn hình lại rồi tải lên)!");
            };
            img.onload = () => {
                // Preserve full original aspect ratio & auto-adapt resolution so ANY photo succeeds crisply
                const dataUrl = encodeImageAdaptive(img, {
                    cropSquare: false,
                    maxSides: [960, 800, 680, 560, 440, 340],
                    maxChars: 250000
                });

                if (isSafeCoverDataUrl(dataUrl)) {
                    if (!editDraft) {
                        const myId = getCurrentAccountId();
                        if (myId && activeProfileId === myId) {
                            editDraft = { ...getProfile(myId) };
                            isEditing = true;
                            activeTab = "edit";
                        }
                    }
                    if (editDraft) {
                        syncDraftFromInputs();
                        editDraft.coverImg = dataUrl;
                        editDraft.coverPosX = 50;
                        editDraft.coverPosY = editDraft.coverFit === "contain" ? 50 : 22;
                        editDraft.coverZoom = 100;
                        renderModal(true);
                        if (window.SecurityGuard) window.SecurityGuard.showSecurityToast("🖼️ Đã gắn ảnh bìa HD! Căn chỉnh khung hình rồi bấm Lưu.");
                    }
                } else if (window.SecurityGuard) {
                    window.SecurityGuard.showSecurityToast("⚠️ Không thể xử lý ảnh bìa này, hãy thử ảnh khác!");
                }
            };
            img.src = reader.result;
        };
        reader.readAsDataURL(file);
    }

    async function saveProfileEdits() {
        const myId = getCurrentAccountId();
        if (!myId || activeProfileId !== myId || !editDraft) return;

        const nameInp = document.getElementById("spEditName");
        const bioInp = document.getElementById("spEditBio");
        const vibeInp = document.getElementById("spEditVibe");

        const displayName = cleanText(nameInp ? nameInp.value : editDraft.displayName, 28) || DIRECTORY_DEFAULTS[myId].shortName;
        const bio = cleanText(bioInp ? bioInp.value : editDraft.bio, 110);
        const vibe = cleanText(vibeInp ? vibeInp.value : editDraft.vibe, 36);
        const prev = getProfile(myId);

        profilesMap[myId] = {
            displayName,
            avatar: cleanText(editDraft.avatar, 8) || DIRECTORY_DEFAULTS[myId].avatar,
            avatarImg: isSafeImageDataUrl(editDraft.avatarImg) ? editDraft.avatarImg : "",
            coverImg: isSafeCoverDataUrl(editDraft.coverImg) ? editDraft.coverImg : "",
            coverFit: editDraft.coverFit === "contain" ? "contain" : "cover",
            coverFrame: (editDraft.coverFrame === "tall" || editDraft.coverFrame === "full") ? editDraft.coverFrame : "standard",
            coverPosX: Number.isFinite(Number(editDraft.coverPosX)) ? Math.min(100, Math.max(0, Math.round(Number(editDraft.coverPosX)))) : 50,
            coverPosY: Number.isFinite(Number(editDraft.coverPosY)) ? Math.min(100, Math.max(0, Math.round(Number(editDraft.coverPosY)))) : 22,
            coverZoom: Number.isFinite(Number(editDraft.coverZoom)) ? Math.min(150, Math.max(70, Math.round(Number(editDraft.coverZoom)))) : 100,
            coverDim: Number.isFinite(Number(editDraft.coverDim)) ? Math.min(65, Math.max(0, Math.round(Number(editDraft.coverDim)))) : 18,
            bio,
            vibe,
            banner: BANNER_THEMES.some(b => b.id === editDraft.banner) ? editDraft.banner : "aurora",
            likedBy: Array.isArray(prev.likedBy) ? prev.likedBy : [],
            updatedAt: new Date().toISOString()
        };
        saveCache();
        isEditing = false;
        activeTab = "overview";
        editDraft = null;

        applyCurrentUserToNavbar();
        if (window.AsetaOnlinePresence && window.AsetaOnlinePresence.render) window.AsetaOnlinePresence.render();
        if (window.DashboardHubEngine && window.DashboardHubEngine.refreshLiveMetrics) {
            try { window.DashboardHubEngine.refreshLiveMetrics(); } catch (_) {}
        }
        renderModal();

        if (window.SecurityGuard) {
            window.SecurityGuard.showSecurityToast("✨ Đã lưu hồ sơ cá nhân! Đang đồng bộ lên Cloud...");
        }
        const ok = await pushProfileToCloud(myId);
        if (window.SecurityGuard) {
            if (ok) {
                window.SecurityGuard.showSecurityToast("☁️ Đã đồng bộ hồ sơ & ảnh bìa lên Supabase cho cả lớp thấy!");
            } else {
                window.SecurityGuard.showSecurityToast("⚠️ Đã lưu trên máy nhưng chưa đồng bộ được Cloud — kiểm tra mạng và thử bấm Lưu lại!");
            }
        }
    }

    // Format display name into dramatic stacked 2 lines like "Slava / Kornilov"
    function formatStackedDisplayName(name) {
        const clean = String(name || "Thành Viên").trim();
        const words = clean.split(/\s+/).filter(Boolean);
        if (words.length <= 1) return esc(clean);
        const mid = Math.ceil(words.length / 2);
        return `${esc(words.slice(0, mid).join(" "))}<br>${esc(words.slice(mid).join(" "))}`;
    }

    function renderModal(preserveScroll = false) {
        const modal = ensureModalElement();
        if (isEditing && editDraft) {
            syncDraftFromInputs();
        }
        const prevScrollEl = modal.querySelector("#spModalScrollBody");
        const prevScrollTop = (preserveScroll && prevScrollEl) ? prevScrollEl.scrollTop : 0;
        const myId = getCurrentAccountId();
        const isMe = activeProfileId === myId;
        const p = isEditing && editDraft ? editDraft : getProfile(activeProfileId);
        const { prog, streak, rank, badges } = computeRankAndStats(activeProfileId);

        const onlineDir = (window.AsetaOnlinePresence && window.AsetaOnlinePresence.getAllDirectory)
            ? window.AsetaOnlinePresence.getAllDirectory()
            : [];
        const presenceInfo = onlineDir.find(u => u.id === activeProfileId);
        const isOnline = !!(presenceInfo && presenceInfo.isOnline);
        const liveActivity = (presenceInfo && presenceInfo.isOnline && presenceInfo.activity) ? presenceInfo.activity : "";

        const bannerObj = BANNER_THEMES.find(b => b.id === p.banner) || BANNER_THEMES[0];
        const bookmarks = getBookmarks();
        const isBookmarked = bookmarks.includes(activeProfileId);
        const likedBy = Array.isArray(p.likedBy) ? p.likedBy : [];
        const hasLiked = !!(myId && likedBy.includes(myId));

        // Pick 3 classmates for the iconic overlapping trio cluster (prefer likers, then top peers)
        const trioIds = [
            ...likedBy.filter(id => id !== activeProfileId),
            ...OFFICIAL_IDS.filter(id => id !== activeProfileId && !likedBy.includes(id))
        ].slice(0, 3);

        const avatarInnerHtml = p.avatarImg
            ? `<img src="${p.avatarImg}" alt="${esc(p.displayName)}" style="width:100%;height:100%;object-fit:cover;display:block;border-radius:9999px;">`
            : `<span style="font-size:24px;line-height:1;">${esc(p.avatar || "🎓")}</span>`;

        // Full-bleed hero background:
        // 1. Custom HD coverImg -> crystal-clear full-bleed portrait
        // 2. Old 128px avatarImg (no coverImg yet) -> intentional soft ambient studio aura + crisp centered portrait (zero ugly pixelation!)
        // 3. No photo -> dark luxury studio gradient
        const hasDedicatedCover = !!p.coverImg;
        const coverFit = p.coverFit === "contain" ? "contain" : "cover";
        const coverFrame = (p.coverFrame === "tall" || p.coverFrame === "full") ? p.coverFrame : "standard";
        const coverHeightPx = coverFrame === "full" ? 560 : (coverFrame === "tall" ? 470 : 372);
        const coverPosX = Number.isFinite(Number(p.coverPosX)) ? p.coverPosX : 50;
        const coverPosY = Number.isFinite(Number(p.coverPosY)) ? p.coverPosY : 22;
        const coverZoom = Number.isFinite(Number(p.coverZoom)) ? p.coverZoom : 100;
        const coverDim = Number.isFinite(Number(p.coverDim)) ? p.coverDim : 18;
        const heroBgHtml = hasDedicatedCover
            ? `${coverFit === "contain" ? `<img id="spHeroCoverBackdrop" src="${p.coverImg}" alt="" style="position:absolute;inset:-24px;width:calc(100% + 48px);height:calc(100% + 48px);object-fit:cover;filter:blur(24px) saturate(1.25) brightness(0.42);transform:scale(1.12);pointer-events:none;">` : ""}
               <img id="spHeroCoverImg" src="${p.coverImg}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:${coverFit};object-position:${coverPosX}% ${coverPosY}%;transform:scale(${(coverZoom / 100).toFixed(2)});transform-origin:${coverPosX}% ${coverPosY}%;display:block;transition:transform .08s linear;">
               <div id="spHeroCoverDim" style="position:absolute;inset:0;pointer-events:none;background:rgba(5,5,7,${(coverDim / 100).toFixed(2)});"></div>`
            : (p.avatarImg
                ? `<div style="position:absolute;inset:0;background:${bannerObj.studio};"></div>
                   <img src="${p.avatarImg}" alt="" style="position:absolute;inset:-24px;width:calc(100% + 48px);height:calc(100% + 48px);object-fit:cover;filter:blur(26px) saturate(1.3) brightness(0.55);transform:scale(1.08);pointer-events:none;">
                   <div style="position:absolute;top:52px;left:50%;transform:translateX(-50%);width:152px;height:152px;border-radius:9999px;overflow:hidden;border:2px solid rgba(255,255,255,0.22);box-shadow:0 24px 60px rgba(0,0,0,0.72),0 0 0 8px rgba(255,255,255,0.04);pointer-events:none;">
                       <img src="${p.avatarImg}" alt="" style="width:100%;height:100%;object-fit:cover;display:block;">
                   </div>`
                : `<div style="position:absolute;inset:0;background:${bannerObj.studio};"></div>
                   <div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 30%, rgba(255,255,255,0.12), transparent 55%);"></div>
                   <div style="position:absolute;top:14%;left:50%;transform:translateX(-50%);font-size:112px;opacity:0.16;filter:blur(1px);user-select:none;pointer-events:none;">${esc(p.avatar || "🎓")}</div>`);

        // Build tab panel body
        let tabBodyHtml = "";

        if (activeTab === "edit" && isMe) {
            tabBodyHtml = `
                <div style="display:grid;gap:14px;padding:16px 20px 20px;">
                    <!-- DEDICATED HD COVER PHOTO EDITOR BOX -->
                    <div style="padding:12px 13px;border-radius:16px;background:#101015;border:1px solid rgba(255,255,255,0.1);display:grid;gap:10px;">
                        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                            <div>
                                <div style="font-size:12.5px;font-weight:800;color:#ffffff;">🖼️ Ảnh Bìa Nền (Full-Bleed HD)</div>
                                <div style="font-size:11px;color:#a1a1aa;margin-top:1px;">${hasDedicatedCover ? "Kéo thanh trượt bên dưới để căn chỉnh góc ảnh bìa" : "Tải ảnh nền riêng (720×840 HD) sắc nét tràn viền"}</div>
                            </div>
                            <div style="display:flex;align-items:center;gap:6px;">
                                <label id="spUploadCoverBtn" style="display:inline-flex;align-items:center;gap:5px;padding:7px 12px;border-radius:999px;background:#ffffff;color:#050507;font-size:11.5px;font-weight:800;cursor:pointer;">
                                    <span>${hasDedicatedCover ? "Đổi ảnh bìa" : "Tải ảnh bìa"}</span>
                                    <input type="file" accept="image/*" style="display:none;" onchange="AsetaSocialProfile.handleCoverUpload(this)">
                                </label>
                                ${hasDedicatedCover ? `<button type="button" onclick="AsetaSocialProfile.clearCoverPhoto()" style="padding:7px 10px;border-radius:999px;background:rgba(244,63,94,0.16);color:#fda4af;border:1px solid rgba(244,63,94,0.3);font-size:11px;font-weight:700;cursor:pointer;">Xóa</button>` : ""}
                            </div>
                        </div>

                        ${hasDedicatedCover ? `
                            <div style="display:grid;gap:9px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.07);">
                                <div style="display:grid;gap:5px;">
                                    <div style="display:flex;align-items:center;justify-content:space-between;font-size:11px;color:#d4d4d8;font-weight:700;">
                                        <span>Chế độ khung hình</span>
                                        <button type="button" onclick="AsetaSocialProfile.resetCoverFrame()" style="background:transparent;border:0;color:#a1a1aa;font-size:10.5px;font-weight:700;cursor:pointer;padding:0;">↺ Đặt lại</button>
                                    </div>
                                    <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
                                        <button type="button" id="spCoverFitCoverBtn" onclick="AsetaSocialProfile.setCoverFit('cover')" style="height:32px;border-radius:10px;font-size:11px;font-weight:700;cursor:pointer;border:1px solid ${coverFit === "cover" ? "#facc15" : "rgba(255,255,255,0.12)"};background:${coverFit === "cover" ? "rgba(250,204,21,0.16)" : "#18181b"};color:${coverFit === "cover" ? "#fef08a" : "#d4d4d8"};">🖼️ Lấp đầy khung</button>
                                        <button type="button" id="spCoverFitContainBtn" onclick="AsetaSocialProfile.setCoverFit('contain')" style="height:32px;border-radius:10px;font-size:11px;font-weight:700;cursor:pointer;border:1px solid ${coverFit === "contain" ? "#facc15" : "rgba(255,255,255,0.12)"};background:${coverFit === "contain" ? "rgba(250,204,21,0.16)" : "#18181b"};color:${coverFit === "contain" ? "#fef08a" : "#d4d4d8"};">🔲 Hiện toàn bộ ảnh</button>
                                    </div>
                                </div>

                                <div style="display:grid;gap:5px;">
                                    <div style="font-size:11px;color:#d4d4d8;font-weight:700;">Chiều cao khung ảnh bìa</div>
                                    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;">
                                        <button type="button" id="spCoverFrameStdBtn" onclick="AsetaSocialProfile.setCoverFrame('standard')" style="height:30px;border-radius:10px;font-size:11px;font-weight:700;cursor:pointer;border:1px solid ${coverFrame === "standard" ? "#facc15" : "rgba(255,255,255,0.12)"};background:${coverFrame === "standard" ? "rgba(250,204,21,0.16)" : "#18181b"};color:${coverFrame === "standard" ? "#fef08a" : "#d4d4d8"};">Vừa</button>
                                        <button type="button" id="spCoverFrameTallBtn" onclick="AsetaSocialProfile.setCoverFrame('tall')" style="height:30px;border-radius:10px;font-size:11px;font-weight:700;cursor:pointer;border:1px solid ${coverFrame === "tall" ? "#facc15" : "rgba(255,255,255,0.12)"};background:${coverFrame === "tall" ? "rgba(250,204,21,0.16)" : "#18181b"};color:${coverFrame === "tall" ? "#fef08a" : "#d4d4d8"};">Cao</button>
                                        <button type="button" id="spCoverFrameFullBtn" onclick="AsetaSocialProfile.setCoverFrame('full')" style="height:30px;border-radius:10px;font-size:11px;font-weight:700;cursor:pointer;border:1px solid ${coverFrame === "full" ? "#facc15" : "rgba(255,255,255,0.12)"};background:${coverFrame === "full" ? "rgba(250,204,21,0.16)" : "#18181b"};color:${coverFrame === "full" ? "#fef08a" : "#d4d4d8"};">Toàn cảnh</button>
                                    </div>
                                </div>

                                <label style="display:grid;gap:3px;">
                                    <div style="display:flex;justify-content:space-between;font-size:11px;color:#d4d4d8;font-weight:600;">
                                        <span>Vị trí Ngang (Trái / Phải)</span>
                                        <span id="spCoverPosXVal" style="font-family:monospace;color:#facc15;">${coverPosX}%</span>
                                    </div>
                                    <input type="range" id="spCoverPosXRange" min="0" max="100" value="${coverPosX}" oninput="AsetaSocialProfile.updateCoverAdjust('posX', this.value)" style="width:100%;accent-color:#facc15;cursor:pointer;">
                                </label>
                                <label style="display:grid;gap:3px;">
                                    <div style="display:flex;justify-content:space-between;font-size:11px;color:#d4d4d8;font-weight:600;">
                                        <span>Vị trí Dọc (Lên / Xuống)</span>
                                        <span id="spCoverPosYVal" style="font-family:monospace;color:#facc15;">${coverPosY}%</span>
                                    </div>
                                    <input type="range" id="spCoverPosYRange" min="0" max="100" value="${coverPosY}" oninput="AsetaSocialProfile.updateCoverAdjust('posY', this.value)" style="width:100%;accent-color:#facc15;cursor:pointer;">
                                </label>
                                <label style="display:grid;gap:3px;">
                                    <div style="display:flex;justify-content:space-between;font-size:11px;color:#d4d4d8;font-weight:600;">
                                        <span>Thu phóng ảnh bìa</span>
                                        <span id="spCoverZoomVal" style="font-family:monospace;color:#facc15;">${coverZoom}%</span>
                                    </div>
                                    <input type="range" id="spCoverZoomRange" min="70" max="150" value="${coverZoom}" oninput="AsetaSocialProfile.updateCoverAdjust('zoom', this.value)" style="width:100%;accent-color:#facc15;cursor:pointer;">
                                </label>
                                <label style="display:grid;gap:3px;">
                                    <div style="display:flex;justify-content:space-between;font-size:11px;color:#d4d4d8;font-weight:600;">
                                        <span>Độ tối phủ nền (dễ đọc tên)</span>
                                        <span id="spCoverDimVal" style="font-family:monospace;color:#facc15;">${coverDim}%</span>
                                    </div>
                                    <input type="range" id="spCoverDimRange" min="0" max="65" value="${coverDim}" oninput="AsetaSocialProfile.updateCoverAdjust('dim', this.value)" style="width:100%;accent-color:#facc15;cursor:pointer;">
                                </label>
                            </div>
                        ` : ""}
                    </div>

                    <!-- AVATAR UPLOAD + EMOJI PICKER -->
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                        <span style="font-size:12px;font-weight:700;color:#d4d4d8;">📷 Ảnh đại diện (Avatar tròn)</span>
                        <label style="display:inline-flex;align-items:center;gap:5px;padding:6px 12px;border-radius:999px;background:#18181b;color:#f4f4f5;border:1px solid rgba(255,255,255,0.14);font-size:11.5px;font-weight:700;cursor:pointer;">
                            <span>Tải ảnh Avatar</span>
                            <input type="file" accept="image/*" style="display:none;" onchange="AsetaSocialProfile.handleAvatarUpload(this)">
                        </label>
                    </div>

                    <div style="display:grid;gap:10px;">
                        <div>
                            <label style="display:block;font-size:11px;font-weight:700;color:#a1a1aa;margin-bottom:5px;">Tên hiển thị</label>
                            <input type="text" id="spEditName" maxlength="28" value="${esc(p.displayName)}" oninput="AsetaSocialProfile.updateDraftField('displayName', this.value)" placeholder="VD: Huy Khánh" style="width:100%;height:38px;padding:0 12px;border-radius:12px;background:#121216;border:1px solid rgba(255,255,255,0.12);color:#ffffff;font-size:13px;font-weight:700;outline:none;">
                        </div>
                        <div>
                            <label style="display:block;font-size:11px;font-weight:700;color:#a1a1aa;margin-bottom:5px;">Trạng thái / Tagline</label>
                            <input type="text" id="spEditVibe" maxlength="36" value="${esc(p.vibe)}" oninput="AsetaSocialProfile.updateDraftField('vibe', this.value)" placeholder="VD: 🔥 Đang cày đề CK1" style="width:100%;height:38px;padding:0 12px;border-radius:12px;background:#121216;border:1px solid rgba(255,255,255,0.12);color:#ffffff;font-size:12.5px;font-weight:600;outline:none;">
                        </div>
                        <div style="display:flex;gap:5px;flex-wrap:wrap;">
                            ${QUICK_VIBES.map(v => `
                                <button type="button" onclick="AsetaSocialProfile.selectQuickVibe('${esc(v)}')" style="padding:4px 9px;border-radius:999px;background:#18181b;border:1px solid rgba(255,255,255,0.09);color:#d4d4d8;font-size:10.5px;font-weight:600;cursor:pointer;">${esc(v)}</button>
                            `).join("")}
                        </div>
                        <div>
                            <label style="display:block;font-size:11px;font-weight:700;color:#a1a1aa;margin-bottom:5px;">Giới thiệu bản thân</label>
                            <textarea id="spEditBio" rows="2" maxlength="110" oninput="AsetaSocialProfile.updateDraftField('bio', this.value)" placeholder="Viết vài dòng giới thiệu..." style="width:100%;padding:9px 12px;border-radius:12px;background:#121216;border:1px solid rgba(255,255,255,0.12);color:#ffffff;font-size:12.5px;outline:none;resize:none;">${esc(p.bio)}</textarea>
                        </div>
                    </div>

                    <div>
                        <div style="font-size:11px;font-weight:700;color:#a1a1aa;margin-bottom:6px;">Biểu tượng Avatar</div>
                        <div style="display:flex;gap:5px;flex-wrap:wrap;">
                            ${EMOJI_AVATARS.map(em => `
                                <button type="button" onclick="AsetaSocialProfile.selectEditEmoji('${em}')" style="width:32px;height:32px;border-radius:10px;border:1px solid ${(!p.avatarImg && p.avatar === em) ? "#facc15" : "rgba(255,255,255,0.1)"};background:${(!p.avatarImg && p.avatar === em) ? "rgba(250,204,21,0.18)" : "#121216"};font-size:15px;display:grid;place-items:center;cursor:pointer;">${em}</button>
                            `).join("")}
                        </div>
                    </div>

                    <div>
                        <div style="font-size:11px;font-weight:700;color:#a1a1aa;margin-bottom:6px;">Tông nền studio mặc định</div>
                        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;">
                            ${BANNER_THEMES.map(b => `
                                <button type="button" onclick="AsetaSocialProfile.selectEditBanner('${b.id}')" class="bg-gradient-to-r ${b.css}" style="height:30px;border-radius:10px;font-size:10px;font-weight:800;color:#fff;cursor:pointer;border:${p.banner === b.id ? "2px solid #facc15" : "1px solid rgba(255,255,255,0.14)"};opacity:${p.banner === b.id ? "1" : "0.78"};">${b.name}</button>
                            `).join("")}
                        </div>
                    </div>

                    <div style="display:flex;align-items:center;justify-content:flex-end;gap:8px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.08);">
                        <button type="button" onclick="AsetaSocialProfile.cancelEditMode()" style="height:36px;padding:0 14px;border-radius:999px;background:#18181b;border:1px solid rgba(255,255,255,0.12);color:#d4d4d8;font-size:12px;font-weight:700;cursor:pointer;">Hủy</button>
                        <button type="button" onclick="AsetaSocialProfile.saveProfileEdits()" style="height:36px;padding:0 18px;border-radius:999px;background:#ffffff;border:0;color:#050507;font-size:12px;font-weight:800;cursor:pointer;">Lưu &amp; Đồng Bộ</button>
                    </div>
                </div>
            `;
        } else if (activeTab === "peers") {
            const peerRows = OFFICIAL_IDS.map(id => {
                const peer = getProfile(id);
                const st = computeRankAndStats(id);
                const peerOnline = onlineDir.some(u => u.id === id && u.isOnline);
                const isActive = id === activeProfileId;
                return `
                    <button type="button" onclick="AsetaSocialProfile.open('${id}')" style="width:100%;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border-radius:16px;background:${isActive ? "rgba(250,204,21,0.12)" : "#101014"};border:1px solid ${isActive ? "rgba(250,204,21,0.38)" : "rgba(255,255,255,0.07)"};color:#ffffff;text-align:left;cursor:pointer;transition:background-color .15s;">
                        <div style="display:flex;align-items:center;gap:10px;min-width:0;">
                            <span style="position:relative;width:36px;height:36px;border-radius:9999px;overflow:hidden;background:#1c1c22;display:grid;place-items:center;flex:none;border:1px solid rgba(255,255,255,0.1);">
                                ${renderAvatarInner(id, "text-base")}
                                ${peerOnline ? '<span style="position:absolute;bottom:1px;right:1px;width:8px;height:8px;border-radius:9999px;background:#22c55e;border:1.5px solid #050507;"></span>' : ""}
                            </span>
                            <div style="min-width:0;">
                                <div style="font-size:13px;font-weight:800;color:#ffffff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(peer.displayName)}</div>
                                <div style="font-size:11px;color:#a1a1aa;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">@${esc(peer.nickname)} · Hạng #${st.rank}</div>
                            </div>
                        </div>
                        <div style="text-align:right;flex:none;">
                            <div style="font-size:12px;font-weight:800;font-family:monospace;color:#facc15;">${(st.prog.exp || 0).toLocaleString("vi-VN")} EXP</div>
                            <div style="font-size:10.5px;color:#71717a;">${st.prog.doneCount || 0} đề</div>
                        </div>
                    </button>
                `;
            }).join("");

            tabBodyHtml = `
                <div style="padding:14px 18px 18px;display:grid;gap:8px;">
                    <div style="display:flex;align-items:center;justify-content:space-between;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#71717a;padding:0 2px;">
                        <span>Thành viên lớp 11A7 (${OFFICIAL_IDS.length})</span>
                        <span>Chạm để xem</span>
                    </div>
                    ${peerRows}
                </div>
            `;
        } else if (activeTab === "subjects") {
            const subDefs = [
                { key: "gd-11", name: "GDKT & PL 11", ico: "⚖️" },
                { key: "th-11", name: "Tin Học 11", ico: "💻" },
                { key: "dia-11", name: "Địa Lí 11", ico: "🌍" },
                { key: "en-11", name: "Tiếng Anh 11", ico: "🇬🇧" },
                { key: "ls-11", name: "Lịch Sử 11", ico: "🏛️" },
                { key: "tu-luan", name: "Tự Luận", ico: "✍️" }
            ];
            const subMap = prog.subjectStats || {};
            const rows = subDefs.map(sd => {
                const s = subMap[sd.key];
                const done = s && s.doneCount ? s.doneCount : 0;
                const gpa = done > 0 ? Number(((s.totalScoreSum || 0) / done).toFixed(2)) : 0;
                const exp = s && s.exp ? Math.floor(s.exp) : 0;
                return `
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border-radius:14px;background:#101014;border:1px solid rgba(255,255,255,0.07);">
                        <div style="display:flex;align-items:center;gap:9px;">
                            <span style="font-size:16px;">${sd.ico}</span>
                            <div>
                                <div style="font-size:12.5px;font-weight:700;color:#ffffff;">${sd.name}</div>
                                <div style="font-size:11px;color:#71717a;">${done > 0 ? `${done} đề · TB ${gpa}đ` : "Chưa làm đề"}</div>
                            </div>
                        </div>
                        <span style="font-size:12px;font-weight:800;font-family:monospace;color:${exp > 0 ? "#4ade80" : "#52525b"};">${exp} EXP</span>
                    </div>
                `;
            }).join("");

            tabBodyHtml = `
                <div style="padding:14px 18px 18px;display:grid;gap:8px;">
                    <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#71717a;padding:0 2px;">Thành tích theo môn học</div>
                    ${rows}
                </div>
            `;
        } else {
            // DEFAULT TAB: OVERVIEW (Clean editorial dark cards + recent activity)
            tabBodyHtml = `
                <div style="padding:14px 18px 18px;display:grid;gap:12px;">
                    ${p.bio ? `
                        <p style="margin:0;padding:11px 13px;border-radius:16px;background:#101014;border:1px solid rgba(255,255,255,0.07);font-size:12.5px;line-height:1.5;color:#d4d4d8;">
                            “${esc(p.bio)}”
                        </p>
                    ` : ""}

                    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:7px;">
                        <div style="padding:10px 6px;border-radius:14px;background:#101014;border:1px solid rgba(255,255,255,0.07);text-align:center;">
                            <div style="font-size:10px;font-weight:700;color:#71717a;text-transform:uppercase;">Hạng</div>
                            <div style="font-size:15px;font-weight:900;font-family:monospace;color:#facc15;margin-top:2px;">#${rank}</div>
                        </div>
                        <div style="padding:10px 6px;border-radius:14px;background:#101014;border:1px solid rgba(255,255,255,0.07);text-align:center;">
                            <div style="font-size:10px;font-weight:700;color:#71717a;text-transform:uppercase;">Điểm TB</div>
                            <div style="font-size:15px;font-weight:900;font-family:monospace;color:#4ade80;margin-top:2px;">${prog.doneCount > 0 ? prog.gpa : "—"}</div>
                        </div>
                        <div style="padding:10px 6px;border-radius:14px;background:#101014;border:1px solid rgba(255,255,255,0.07);text-align:center;">
                            <div style="font-size:10px;font-weight:700;color:#71717a;text-transform:uppercase;">Streak</div>
                            <div style="font-size:15px;font-weight:900;font-family:monospace;color:#fb923c;margin-top:2px;">🔥${streak.count || 0}</div>
                        </div>
                        <div style="padding:10px 6px;border-radius:14px;background:#101014;border:1px solid rgba(255,255,255,0.07);text-align:center;">
                            <div style="font-size:10px;font-weight:700;color:#71717a;text-transform:uppercase;">Số đề</div>
                            <div style="font-size:15px;font-weight:900;font-family:monospace;color:#38bdf8;margin-top:2px;">${prog.doneCount || 0}</div>
                        </div>
                    </div>

                    <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                        <span style="padding:4px 9px;border-radius:999px;font-size:10.5px;font-weight:700;background:${isOnline ? "rgba(34,197,94,0.16)" : "#141418"};color:${isOnline ? "#4ade80" : "#a1a1aa"};border:1px solid ${isOnline ? "rgba(34,197,94,0.3)" : "rgba(255,255,255,0.08)"};">
                            ${isOnline ? ("● " + esc(liveActivity || "Đang Online")) : "○ Ngoại tuyến"}
                        </span>
                        ${badges.map(b => `<span style="padding:4px 9px;border-radius:999px;font-size:10.5px;font-weight:700;background:#141418;color:#e4e4e7;border:1px solid rgba(255,255,255,0.08);">${b.ico} ${b.label}</span>`).join("")}
                        ${likedBy.length > 0 ? `<span style="padding:4px 9px;border-radius:999px;font-size:10.5px;font-weight:700;background:rgba(244,63,94,0.16);color:#fda4af;border:1px solid rgba(244,63,94,0.28);">❤️ ${likedBy.length} cổ vũ</span>` : ""}
                    </div>

                    <div style="display:grid;gap:6px;">
                        <div style="font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#71717a;">Hoạt động gần đây</div>
                        ${(prog.recentActivities && prog.recentActivities.length > 0) ? prog.recentActivities.slice(0, 3).map(act => `
                            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 12px;border-radius:13px;background:#101014;border:1px solid rgba(255,255,255,0.06);font-size:12px;">
                                <span style="color:#e4e4e7;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(act.label || "Hoàn thành đề thi")}</span>
                                <span style="font-family:monospace;font-weight:800;color:#4ade80;flex:none;">+${act.exp || 0} EXP</span>
                            </div>
                        `).join("") : `
                            <div style="padding:12px;border-radius:13px;background:#101014;border:1px solid rgba(255,255,255,0.06);font-size:12px;color:#71717a;text-align:center;">
                                Chưa có hoạt động gần đây
                            </div>
                        `}
                    </div>
                </div>
            `;
        }

        // Twin circular action buttons (exact signature of reference image!)
        const primaryCircleBtn = isMe
            ? (activeTab === "edit"
                ? `<button type="button" id="spPrimaryActionBtn" onclick="AsetaSocialProfile.saveProfileEdits()" style="width:62px;height:62px;border-radius:9999px;background:#facc15;color:#050507;border:0;font-size:12px;font-weight:800;display:grid;place-items:center;cursor:pointer;box-shadow:0 8px 20px rgba(250,204,21,0.28);flex:none;transition:transform .16s;">Lưu</button>`
                : `<button type="button" id="spPrimaryActionBtn" onclick="AsetaSocialProfile.switchTab('edit')" style="width:62px;height:62px;border-radius:9999px;background:#ffffff;color:#050507;border:0;font-size:12px;font-weight:800;display:grid;place-items:center;cursor:pointer;box-shadow:0 8px 20px rgba(255,255,255,0.14);flex:none;transition:transform .16s;">Sửa</button>`)
            : `<button type="button" id="spPrimaryActionBtn" onclick="AsetaSocialProfile.toggleKudos('${activeProfileId}')" style="width:62px;height:62px;border-radius:9999px;background:${hasLiked ? "#facc15" : "#ffffff"};color:#050507;border:0;font-size:11.5px;font-weight:800;display:grid;place-items:center;cursor:pointer;box-shadow:0 8px 20px rgba(255,255,255,0.14);flex:none;transition:transform .16s;">${hasLiked ? "Đã cổ vũ" : "Cổ vũ"}</button>`;

        const secondaryCircleBtn = isMe
            ? (p.isAdmin
                ? `<button type="button" id="spSecondaryActionBtn" onclick="AsetaSocialProfile.close(); AzotaApp.openUserProfileModal();" style="width:62px;height:62px;border-radius:9999px;background:#121216;color:#ffffff;border:1px solid rgba(255,255,255,0.16);font-size:11.5px;font-weight:700;display:grid;place-items:center;cursor:pointer;flex:none;">Admin</button>`
                : `<label id="spSecondaryActionBtn" title="Đổi ảnh bìa toàn màn hình" style="width:62px;height:62px;border-radius:9999px;background:#121216;color:#ffffff;border:1px solid rgba(255,255,255,0.16);font-size:11.5px;font-weight:700;display:grid;place-items:center;cursor:pointer;flex:none;"><span>Ảnh bìa</span><input type="file" accept="image/*" style="display:none;" onchange="AsetaSocialProfile.handleCoverUpload(this)"></label>`)
            : `<button type="button" id="spSecondaryActionBtn" onclick="AsetaSocialProfile.switchTab('peers')" style="width:62px;height:62px;border-radius:9999px;background:#121216;color:#ffffff;border:1px solid rgba(255,255,255,0.16);font-size:11.5px;font-weight:700;display:grid;place-items:center;cursor:pointer;flex:none;">Lớp 11A7</button>`;

        const tabBtnStyle = (isAct) =>
            `height:46px;border-radius:14px;border:0;background:${isAct ? "#1b1b1f" : "transparent"};color:${isAct ? "#facc15" : "#71717a"};display:grid;place-items:center;cursor:pointer;transition:background-color .18s,color .18s;`;

        modal.innerHTML = `
            <div id="asetaEditorialProfileCard" style="position:relative;width:100%;max-width:410px;max-height:92dvh;border-radius:34px;background:#050507;color:#ffffff;border:1px solid rgba(255,255,255,0.11);box-shadow:0 34px 80px -20px rgba(0,0,0,0.92);overflow:hidden;display:flex;flex-direction:column;">

                <!-- Scrollable Portrait Hero + Active Tab Content -->
                <div id="spModalScrollBody" class="school-scrollbar" style="flex:1;min-height:0;overflow-y:auto;">

                    <!-- FULL-BLEED PORTRAIT HERO -->
                    <div id="spHeroWrap" style="position:relative;min-height:${coverHeightPx}px;display:flex;flex-direction:column;justify-content:space-between;overflow:hidden;background:#050507;transition:min-height .2s ease;">
                        ${heroBgHtml}

                        <!-- Multi-stop Dramatic Fade into Pure Obsidian -->
                        <div style="position:absolute;inset:0;pointer-events:none;background:${coverFit === "contain" ? "linear-gradient(180deg, rgba(5,5,7,0.34) 0%, rgba(5,5,7,0.02) 22%, rgba(5,5,7,0.06) 62%, rgba(5,5,7,0.72) 86%, #050507 100%)" : "linear-gradient(180deg, rgba(5,5,7,0.42) 0%, rgba(5,5,7,0.06) 28%, rgba(5,5,7,0.34) 55%, rgba(5,5,7,0.88) 84%, #050507 100%)"};"></div>

                        <!-- Floating Top Minimal Bar (Bookmark Left | Share + More/Close Right) -->
                        <div style="position:relative;z-index:10;display:flex;align-items:center;justify-content:space-between;padding:16px 18px 0;">
                            <button type="button" onclick="AsetaSocialProfile.toggleBookmark('${activeProfileId}')" aria-label="Ghim hồ sơ" title="${isBookmarked ? "Bỏ ghim hồ sơ" : "Ghim hồ sơ"}" style="width:36px;height:36px;border-radius:9999px;background:rgba(5,5,7,0.36);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,0.12);color:${isBookmarked ? "#facc15" : "#ffffff"};display:grid;place-items:center;cursor:pointer;">
                                <svg width="17" height="17" viewBox="0 0 24 24" fill="${isBookmarked ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>
                            </button>

                            ${isMe ? `
                                <label style="display:inline-flex;align-items:center;gap:5px;padding:6px 12px;border-radius:9999px;background:rgba(5,5,7,0.52);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,0.18);color:#f4f4f5;font-size:11px;font-weight:700;cursor:pointer;">
                                    <span>🖼️ ${hasDedicatedCover ? "Đổi ảnh bìa" : "Chọn ảnh bìa HD"}</span>
                                    <input type="file" accept="image/*" style="display:none;" onchange="AsetaSocialProfile.handleCoverUpload(this)">
                                </label>
                            ` : ""}

                            <div style="display:flex;align-items:center;gap:8px;">
                                <button type="button" onclick="AsetaSocialProfile.shareProfile('${activeProfileId}')" aria-label="Chia sẻ hồ sơ" title="Sao chép thông tin hồ sơ" style="width:36px;height:36px;border-radius:9999px;background:rgba(5,5,7,0.36);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,0.12);color:#ffffff;display:grid;place-items:center;cursor:pointer;">
                                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>
                                </button>
                                <button type="button" onclick="AsetaSocialProfile.close()" aria-label="Đóng hồ sơ" title="Đóng (Esc)" style="width:36px;height:36px;border-radius:9999px;background:rgba(5,5,7,0.36);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,0.12);color:#ffffff;display:grid;place-items:center;cursor:pointer;font-size:14px;font-weight:700;">
                                    ✕
                                </button>
                            </div>
                        </div>

                        <!-- Bottom Editorial Identity Stack -->
                        <div style="position:relative;z-index:10;padding:0 20px 14px;">
                            <!-- Floating Small Circular Avatar -->
                            <div style="position:relative;width:52px;height:52px;margin-bottom:12px;">
                                <div style="width:52px;height:52px;border-radius:9999px;overflow:hidden;background:#18181b;border:2px solid rgba(255,255,255,0.22);box-shadow:0 10px 24px rgba(0,0,0,0.65);display:grid;place-items:center;">
                                    ${avatarInnerHtml}
                                </div>
                                <span style="position:absolute;bottom:1px;right:1px;width:12px;height:12px;border-radius:9999px;background:${isOnline ? "#22c55e" : "#52525b"};border:2.5px solid #050507;" title="${isOnline ? "Đang Online" : "Ngoại tuyến"}"></span>
                            </div>

                            <!-- Massive Stacked Bold Display Name -->
                            <h2 id="spHeroDisplayName" style="margin:0;font-size:40px;font-weight:800;line-height:0.98;letter-spacing:-0.035em;color:#ffffff;word-break:break-word;">
                                ${formatStackedDisplayName(p.displayName)}
                            </h2>

                            <!-- Compact Metadata Line: Aseta @handle · Role/Vibe -->
                            <div style="margin-top:10px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:13px;line-height:1.35;">
                                <strong style="color:#ffffff;font-weight:700;">Aseta</strong>
                                <span style="color:#a1a1aa;font-weight:500;">@${esc(p.nickname)}</span>
                                <span style="color:#52525b;">·</span>
                                <span id="spHeroVibeText" style="color:#a1a1aa;font-weight:500;">${esc(p.vibe || p.role)}</span>
                            </div>
                        </div>
                    </div>

                    <!-- METRICS CLUSTER + TWIN CIRCULAR ACTION BUTTONS -->
                    <div style="padding:10px 20px 16px;background:#050507;display:flex;align-items:center;justify-content:space-between;gap:12px;">
                        <!-- Left: Overlapping 3-Circle Cluster + Bold EXP Counter -->
                        <button type="button" onclick="AsetaSocialProfile.switchTab('peers')" style="display:flex;align-items:center;gap:12px;background:transparent;border:0;padding:0;text-align:left;cursor:pointer;min-width:0;">
                            <div style="position:relative;width:54px;height:46px;flex:none;">
                                ${trioIds.map((tid, idx) => {
                                    const pos = [
                                        "top:0;left:0;z-index:2;",
                                        "top:1px;left:22px;z-index:1;",
                                        "bottom:0;left:11px;z-index:3;"
                                    ][idx];
                                    return `<span style="position:absolute;${pos}width:28px;height:28px;border-radius:9999px;overflow:hidden;background:#ffffff;color:#050507;border:2px solid #050507;display:grid;place-items:center;box-shadow:0 3px 10px rgba(0,0,0,0.45);">${renderAvatarInner(tid, "text-xs")}</span>`;
                                }).join("")}
                            </div>
                            <div style="min-width:0;">
                                <div style="font-size:21px;font-weight:800;line-height:1.05;letter-spacing:-0.02em;color:#ffffff;font-variant-numeric:tabular-nums;">
                                    ${(prog.exp || 0).toLocaleString("vi-VN")}
                                </div>
                                <div style="font-size:11.5px;font-weight:500;color:#71717a;margin-top:2px;white-space:nowrap;">
                                    EXP · Hạng #${rank}
                                </div>
                            </div>
                        </button>

                        <!-- Right: Twin 62px Circular Action Buttons -->
                        <div style="display:flex;align-items:center;gap:8px;flex:none;">
                            ${primaryCircleBtn}
                            ${secondaryCircleBtn}
                        </div>
                    </div>

                    <!-- TAB CONTENT PANEL -->
                    <div style="background:#050507;border-top:1px solid rgba(255,255,255,0.06);">
                        ${tabBodyHtml}
                    </div>
                </div>

                <!-- BOTTOM 3-TAB ICON BAR (Exact Match: Active Dark Pill + Yellow Icon) -->
                <div style="padding:8px 10px 10px;background:#08080b;border-top:1px solid rgba(255,255,255,0.08);display:grid;grid-template-columns:repeat(3,1fr);gap:6px;flex:none;">
                    <button type="button" data-sp-tab="overview" onclick="AsetaSocialProfile.switchTab('overview')" aria-label="Tổng quan" title="Tổng quan & Thành tích" style="${tabBtnStyle(activeTab === "overview")}">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>
                    </button>
                    <button type="button" data-sp-tab="peers" onclick="AsetaSocialProfile.switchTab('peers')" aria-label="Thành viên 11A7" title="Thành viên 11A7" style="${tabBtnStyle(activeTab === "peers")}">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M7 8h10"/><path d="M7 12h10"/><path d="M7 16h6"/></svg>
                    </button>
                    <button type="button" data-sp-tab="${isMe ? "edit" : "subjects"}" onclick="AsetaSocialProfile.switchTab('${isMe ? "edit" : "subjects"}')" aria-label="${isMe ? "Chỉnh sửa hồ sơ" : "Thành tích theo môn"}" title="${isMe ? "Chỉnh sửa ảnh bìa, avatar & tiểu sử" : "Thành tích theo môn học"}" style="${tabBtnStyle(activeTab === "edit" || activeTab === "subjects")}">
                        ${isMe
                            ? `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z"/></svg>`
                            : `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="14" x="3" y="5" rx="2"/><path d="m10 9 5 3-5 3z"/></svg>`
                        }
                    </button>
                </div>
            </div>
        `;
        if (preserveScroll && prevScrollTop > 0) {
            const newScrollEl = modal.querySelector("#spModalScrollBody");
            if (newScrollEl) newScrollEl.scrollTop = prevScrollTop;
        }
    }

    function init() {
        loadCache();
        setTimeout(() => {
            applyCurrentUserToNavbar();
            syncFromCloud(true);
        }, 300);

        window.addEventListener("keydown", (e) => {
            if (e.key === "Escape" && isModalOpen()) close();
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }

    return {
        open,
        close,
        getProfile,
        renderAvatarInner,
        applyCurrentUserToNavbar,
        syncFromCloud,
        switchTab,
        toggleBookmark,
        shareProfile,
        toggleKudos,
        startEditMode,
        cancelEditMode,
        selectEditEmoji,
        selectEditBanner,
        updateDraftField,
        clearCoverPhoto,
        setCoverFit,
        setCoverFrame,
        resetCoverFrame,
        updateCoverAdjust,
        selectQuickVibe,
        handleAvatarUpload,
        handleCoverUpload,
        saveProfileEdits
    };
})();
