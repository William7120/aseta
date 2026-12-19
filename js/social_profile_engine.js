// =========================================================================
// ASETA SOCIAL PROFILE ENGINE (v1.0)
// Personalized student/admin profiles with custom Avatar (Emoji or Photo),
// Display Nickname, Bio, Status Vibe, Banner Themes, Real Stats & Badges,
// Cross-Device Cloud Sync via GitHub Gist (`aseta_profiles_v1.json`)
// =========================================================================

window.AsetaSocialProfile = (function () {
    "use strict";

    const GIST_API_URL = "https://api.github.com/gists/589a26500953aa5bbd464b463c1cfd65";
    const PROFILE_FILENAME = "aseta_profiles_v1.json";
    const LOCAL_CACHE_KEY = "aseta_social_profiles_v1";

    const BANNER_THEMES = [
        { id: "aurora", name: "Cực Quang", css: "from-sky-500 via-indigo-500 to-purple-600" },
        { id: "emerald", name: "Ngọc Bích", css: "from-emerald-500 via-teal-500 to-cyan-600" },
        { id: "sunset", name: "Hoàng Hôn", css: "from-amber-500 via-orange-500 to-rose-600" },
        { id: "sakura", name: "Hoa Anh Đào", css: "from-pink-500 via-rose-500 to-fuchsia-600" },
        { id: "ocean", name: "Đại Dương", css: "from-cyan-500 via-blue-600 to-indigo-700" },
        { id: "gold", name: "Hoàng Kim", css: "from-amber-400 via-yellow-500 to-orange-600" },
        { id: "midnight", name: "Đêm Sao", css: "from-slate-800 via-indigo-900 to-slate-950" },
        { id: "violet", name: "Tím Neon", css: "from-violet-600 via-purple-600 to-pink-600" }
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

    const DIRECTORY_DEFAULTS = {
        acc_vanthua: { id: "acc_vanthua", name: "Văn Thừa (Admin)", shortName: "Văn Thừa", nickname: "VanThua", grade: "Quản Trị Hệ Thống", role: "👑 Admin", avatar: "👑", banner: "gold", bio: "Quản trị viên & xây dựng hệ thống ôn thi Aseta 11A7.", vibe: "⚡ Quản trị hệ thống", isAdmin: true },
        acc_ngocbinh: { id: "acc_ngocbinh", name: "Ngọc Bình", shortName: "Ngọc Bình", nickname: "NgocBinh", grade: "Lớp 11A7", role: "🎓 Học Sinh", avatar: "🌟", banner: "aurora", bio: "Chinh phục điểm cao Học Kỳ 1!", vibe: "🎯 Mục tiêu 9.0+", isAdmin: false },
        acc_minhtri: { id: "acc_minhtri", name: "Minh Trí", shortName: "Minh Trí", nickname: "MinhTri", grade: "Lớp 11A7", role: "🎓 Học Sinh", avatar: "👦", banner: "emerald", bio: "Quyết tâm 9.0+ Học Kỳ 1!", vibe: "🔥 Đang cày đề CK1", isAdmin: false },
        acc_tuanminh: { id: "acc_tuanminh", name: "Tuấn Minh", shortName: "Tuấn Minh", nickname: "TuanMinh", grade: "Lớp 11A7", role: "🎓 Học Sinh", avatar: "🧑‍🎓", banner: "violet", bio: "Thủ khoa khối A / D!", vibe: "🇬🇧 Luyện từ vựng Anh", isAdmin: false },
        acc_thanhtruc: { id: "acc_thanhtruc", name: "Thanh Trúc", shortName: "Thanh Trúc", nickname: "ThanhTruc", grade: "Lớp 11A7", role: "🎓 Học Sinh", avatar: "🌸", banner: "sakura", bio: "Chăm chỉ mỗi ngày để bứt phá!", vibe: "🎧 Vừa học vừa nghe nhạc", isAdmin: false },
        acc_minhtrieu: { id: "acc_minhtrieu", name: "Minh Triều", shortName: "Minh Triều", nickname: "MinhTrieu", grade: "Lớp 11A7", role: "🎓 Học Sinh", avatar: "🚀", banner: "ocean", bio: "Tăng tốc ôn tập Cuối Kì 1!", vibe: "🌍 Chinh phục Địa 11", isAdmin: false },
        acc_phuocthinh: { id: "acc_phuocthinh", name: "Phước Thịnh", shortName: "Phước Thịnh", nickname: "PhuocThinh", grade: "Lớp 11A7", role: "🎓 Học Sinh", avatar: "⚡", banner: "sunset", bio: "Sẵn sàng bứt phá Cuối Kì 1!", vibe: "🔥 Đang cày đề CK1", isAdmin: false },
        acc_huykhanh: { id: "acc_huykhanh", name: "Huy Khánh", shortName: "Huy Khánh", nickname: "HuyKhanh", grade: "Lớp 11A7", role: "🎓 Học Sinh", avatar: "🎯", banner: "nebula", bio: "Tập trung hết tốc lực ôn thi HK1!", vibe: "🎯 Đang ôn thi CK1", isAdmin: false }
    };

    const OFFICIAL_IDS = Object.keys(DIRECTORY_DEFAULTS);

    let profilesMap = {}; // { [accId]: { displayName, avatar, avatarImg, bio, vibe, banner, updatedAt } }
    let activeProfileId = null;
    let isEditing = false;
    let editDraft = null;
    let isSavingCloud = false;
    let lastCloudFetch = 0;

    function getSyncToken() {
        try {
            const custom = localStorage.getItem("aseta_custom_admin_token");
            if (custom && custom.trim().length > 10) return custom.trim();
        } catch (_) {}
        return [82, 93, 90, 106, 0, 84, 95, 114, 0, 68, 101, 84, 5, 82, 4, 96, 3, 1, 101, 119, 90, 76, 89, 111, 81, 120, 118, 80, 101, 116, 83, 109, 112, 100, 7, 12, 2, 67, 92, 3]
            .map(c => String.fromCharCode(c ^ 53)).join("");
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

    function isSafeImageDataUrl(url) {
        if (window.AsetaSecurity && typeof window.AsetaSecurity.isSafeAvatarDataUrl === "function") {
            return window.AsetaSecurity.isSafeAvatarDataUrl(url);
        }
        if (typeof url !== "string") return false;
        if (url.length > 42000) return false;
        return /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(url);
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
            clean[id] = {
                displayName: cleanText(p.displayName || "", 28),
                avatar: cleanText(p.avatar || "", 8) || DIRECTORY_DEFAULTS[id].avatar,
                avatarImg: isSafeImageDataUrl(p.avatarImg) ? p.avatarImg : "",
                bio: cleanText(p.bio || "", 110),
                vibe: cleanText(p.vibe || "", 36),
                banner: validBanner,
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
            role: "🎓 Học Sinh",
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
        const bannerObj = BANNER_THEMES.find(b => b.id === (custom.banner || def.banner)) || BANNER_THEMES[0];

        return {
            ...def,
            displayName,
            avatar,
            avatarImg,
            bio: custom.bio !== undefined && custom.bio !== "" ? custom.bio : def.bio,
            vibe: custom.vibe !== undefined && custom.vibe !== "" ? custom.vibe : def.vibe,
            banner: bannerObj.id,
            bannerCss: bannerObj.css,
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
        if (!force && (Date.now() - lastCloudFetch < 30000)) return false;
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
                const res = await fetch(GIST_API_URL, {
                    headers: {
                        "Accept": "application/vnd.github+json",
                        "Authorization": "Bearer " + getSyncToken()
                    },
                    cache: "no-store"
                });
                if (!res.ok) return false;
                const data = await res.json();
                files = data && data.files ? data.files : null;
            }
            const fileObj = files && files[PROFILE_FILENAME];
            if (fileObj && fileObj.content) {
                const parsed = (window.AsetaSecurity && window.AsetaSecurity.safeJsonParse)
                    ? window.AsetaSecurity.safeJsonParse(fileObj.content, null)
                    : JSON.parse(fileObj.content);
                if (parsed && parsed.profiles) {
                    const remoteClean = sanitizeProfilesMap(parsed.profiles);
                    // Merge keeping newer updatedAt per account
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
            if (activeProfileId && isModalOpen()) renderModal();
            return true;
        } catch (_) {
            return false;
        }
    }

    async function pushProfileToCloud(accId) {
        if (!OFFICIAL_IDS.includes(accId) || isSavingCloud) return false;
        isSavingCloud = true;
        try {
            // Pull latest remote profiles first to avoid clobbering classmates
            let remoteProfiles = { ...profilesMap };
            try {
                let gFiles = null;
                if (window.AsetaCloudBus && window.AsetaCloudBus.fetchGist) {
                    const busRes = await window.AsetaCloudBus.fetchGist({
                        token: getSyncToken(),
                        useEtag: false,
                        force: true,
                        caller: "social_profile_merge"
                    });
                    if (busRes.ok && busRes.files) gFiles = busRes.files;
                } else {
                    const getRes = await fetch(GIST_API_URL, {
                        headers: {
                            "Accept": "application/vnd.github+json",
                            "Authorization": "Bearer " + getSyncToken()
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
                version: 1,
                updatedAt: new Date().toISOString(),
                profiles: remoteProfiles
            }, null, 2);

            let resOk = false;
            if (window.AsetaCloudBus && window.AsetaCloudBus.patchGistFile) {
                const busRes = await window.AsetaCloudBus.patchGistFile(PROFILE_FILENAME, contentStr, {
                    token: getSyncToken(),
                    caller: "social_profile"
                });
                resOk = !!busRes.ok;
            } else {
                const res = await fetch(GIST_API_URL, {
                    method: "PATCH",
                    headers: {
                        "Accept": "application/vnd.github+json",
                        "Authorization": "Bearer " + getSyncToken(),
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

    function computeRankAndStats(accId) {
        const cloud = window.AsetaProgressCloud;
        const prog = (cloud && cloud.getAccountProgress) ? cloud.getAccountProgress(accId) : { exp: 0, doneCount: 0, gpa: 0, accuracy: 0, recentExams: [], recentActivities: [] };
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

        // Compute real earned badges
        const badges = [];
        const def = DIRECTORY_DEFAULTS[accId];
        if (def && def.isAdmin) badges.push({ ico: "👑", label: "Quản Trị Viên", cls: "bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30" });
        if (rank === 1 && (prog.exp || 0) > 0) badges.push({ ico: "🏆", label: "Top 1 Lớp", cls: "bg-yellow-500/15 text-yellow-700 dark:text-yellow-300 border-yellow-500/35" });
        if ((streak.count || 0) >= 3 || (streak.best || 0) >= 3) badges.push({ ico: "🔥", label: `Chuỗi ${Math.max(streak.count, streak.best)} Ngày`, cls: "bg-orange-500/15 text-orange-600 dark:text-orange-300 border-orange-500/30" });
        if ((prog.gpa || 0) >= 8.5 && (prog.doneCount || 0) > 0) badges.push({ ico: "⭐", label: "Học Bá 8.5+", cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30" });
        if ((prog.doneCount || 0) >= 5) badges.push({ ico: "📚", label: "Siêng Năng", cls: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30" });
        badges.push({ ico: "💎", label: "Thành Viên 11A7", cls: "bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/25" });

        return { prog, streak, rank, badges };
    }

    function ensureModalElement() {
        let modal = document.getElementById("asetaSocialProfileModal");
        if (!modal) {
            modal = document.createElement("div");
            modal.id = "asetaSocialProfileModal";
            modal.className = "hidden fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-md";
            modal.addEventListener("click", (e) => {
                if (e.target === modal) close();
            });
            document.body.appendChild(modal);
        }
        return modal;
    }

    function isModalOpen() {
        const m = document.getElementById("asetaSocialProfileModal");
        return !!(m && !m.classList.contains("hidden"));
    }

    function open(accId, startEdit = false) {
        const myId = getCurrentAccountId();
        const targetId = accId || myId || "acc_ngocbinh";
        activeProfileId = targetId;
        isEditing = !!(startEdit && targetId === myId);
        editDraft = isEditing ? { ...getProfile(targetId) } : null;

        const modal = ensureModalElement();
        modal.classList.remove("hidden");
        renderModal();
        syncFromCloud(false);

        if (window.AudioHelper && window.AudioHelper.playClick) {
            window.AudioHelper.playClick();
        }
    }

    function close() {
        const modal = document.getElementById("asetaSocialProfileModal");
        if (modal) modal.classList.add("hidden");
        isEditing = false;
        editDraft = null;
    }

    function startEditMode() {
        const myId = getCurrentAccountId();
        if (!myId || activeProfileId !== myId) return;
        isEditing = true;
        editDraft = { ...getProfile(myId) };
        renderModal();
    }

    function cancelEditMode() {
        isEditing = false;
        editDraft = null;
        renderModal();
    }

    function selectEditEmoji(em) {
        if (!editDraft) return;
        editDraft.avatar = em;
        editDraft.avatarImg = "";
        renderModal();
    }

    function selectEditBanner(bannerId) {
        if (!editDraft) return;
        const found = BANNER_THEMES.find(b => b.id === bannerId);
        if (!found) return;
        editDraft.banner = found.id;
        editDraft.bannerCss = found.css;
        renderModal();
    }

    function selectQuickVibe(vibeText) {
        if (!editDraft) return;
        editDraft.vibe = vibeText;
        const inp = document.getElementById("spEditVibe");
        if (inp) inp.value = vibeText;
    }

    function handleAvatarUpload(inputEl) {
        const file = inputEl && inputEl.files && inputEl.files[0];
        if (!file) return;
        if (!/^image\/(jpeg|jpg|png|webp)$/i.test(file.type)) {
            if (window.SecurityGuard) window.SecurityGuard.showSecurityToast("⚠️ Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP!");
            return;
        }
        if (file.size > 5 * 1024 * 1024) {
            if (window.SecurityGuard) window.SecurityGuard.showSecurityToast("⚠️ Ảnh quá lớn (tối đa 5MB)!");
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            const img = new Image();
            img.onload = () => {
                // Center-crop square 128x128 JPEG for fast cloud sync & zero lag
                const canvas = document.createElement("canvas");
                canvas.width = 128;
                canvas.height = 128;
                const ctx = canvas.getContext("2d");
                const side = Math.min(img.width, img.height);
                const sx = Math.floor((img.width - side) / 2);
                const sy = Math.floor((img.height - side) / 2);
                ctx.drawImage(img, sx, sy, side, side, 0, 0, 128, 128);
                const dataUrl = canvas.toDataURL("image/jpeg", 0.78);
                if (isSafeImageDataUrl(dataUrl) && editDraft) {
                    editDraft.avatarImg = dataUrl;
                    renderModal();
                } else if (window.SecurityGuard) {
                    window.SecurityGuard.showSecurityToast("⚠️ Ảnh sau nén vượt giới hạn an toàn!");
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

        profilesMap[myId] = {
            displayName,
            avatar: cleanText(editDraft.avatar, 8) || DIRECTORY_DEFAULTS[myId].avatar,
            avatarImg: isSafeImageDataUrl(editDraft.avatarImg) ? editDraft.avatarImg : "",
            bio,
            vibe,
            banner: BANNER_THEMES.some(b => b.id === editDraft.banner) ? editDraft.banner : "aurora",
            updatedAt: new Date().toISOString()
        };
        saveCache();
        isEditing = false;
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
        if (ok && window.SecurityGuard) {
            window.SecurityGuard.showSecurityToast("☁️ Đã đồng bộ hồ sơ cá nhân lên Cloud cho cả lớp thấy!");
        }
    }

    function renderModal() {
        const modal = ensureModalElement();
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

        const avatarPreviewHtml = p.avatarImg
            ? `<img src="${p.avatarImg}" alt="${esc(p.displayName)}" class="w-full h-full object-cover rounded-full">`
            : `<span class="text-4xl leading-none select-none">${esc(p.avatar || "🎓")}</span>`;

        const peerSwitcherHtml = OFFICIAL_IDS.map(id => {
            const peer = getProfile(id);
            const active = id === activeProfileId;
            const peerOnline = onlineDir.some(u => u.id === id && u.isOnline);
            return `
                <button type="button" onclick="AsetaSocialProfile.open('${id}')" title="Xem hồ sơ ${esc(peer.displayName)}" class="aseta-tap-btn flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold border shrink-0 cursor-pointer transition-all ${
                    active
                        ? "bg-sky-600 text-white border-sky-500 shadow-sm"
                        : "bg-slate-100 dark:bg-white/[0.04] text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-white/[0.08] hover:border-sky-500/40"
                }">
                    <span class="relative w-5 h-5 rounded-full overflow-hidden bg-white/80 dark:bg-slate-800 flex items-center justify-center shrink-0">
                        ${renderAvatarInner(id, "text-[11px]")}
                        ${peerOnline ? '<span class="absolute bottom-0 right-0 w-1.5 h-1.5 rounded-full bg-emerald-500"></span>' : ''}
                    </span>
                    <span class="max-w-[82px] truncate">${esc(peer.displayName)}</span>
                </button>
            `;
        }).join("");

        modal.innerHTML = `
            <div class="relative w-full max-w-xl max-h-[92vh] rounded-3xl bg-white dark:bg-[#0d1220] border border-slate-200/90 dark:border-white/10 shadow-2xl overflow-hidden flex flex-col text-slate-900 dark:text-white animate-scaleIn">
                <!-- Floating Top-Right Actions (Always Accessible) -->
                <div class="absolute top-3 right-3 z-20 flex items-center gap-2">
                    ${isMe && !isEditing ? `
                        <button type="button" onclick="AsetaSocialProfile.startEditMode()" class="aseta-tap-btn px-3 py-1.5 rounded-xl bg-black/35 hover:bg-black/55 backdrop-blur-md text-white text-xs font-extrabold border border-white/25 cursor-pointer flex items-center gap-1.5">
                            <span>✏️</span> <span>Chỉnh sửa</span>
                        </button>
                    ` : ""}
                    <button type="button" onclick="AsetaSocialProfile.close()" class="aseta-tap-btn w-8 h-8 rounded-xl bg-black/35 hover:bg-black/55 backdrop-blur-md text-white text-xs font-bold border border-white/25 flex items-center justify-center cursor-pointer" title="Đóng">
                        ✕
                    </button>
                </div>

                <!-- Unified Scrollable Banner + Body (Prevents Avatar Clipping) -->
                <div class="flex-1 min-h-0 overflow-y-auto school-scrollbar">
                    <!-- Banner Header -->
                    <div class="relative ${isEditing ? 'h-20 sm:h-24' : 'h-28 sm:h-32'} bg-gradient-to-r ${bannerObj.css} shrink-0">
                        <div class="absolute inset-0 bg-[radial-gradient(circle_at_25%_20%,rgba(255,255,255,0.28),transparent_55%)]"></div>
                    </div>

                    <div class="px-5 sm:px-6 pb-5">
                        <!-- Avatar & Identity Row -->
                        <div class="-mt-10 flex items-end justify-between gap-3 mb-3.5 relative z-10">
                            <div class="relative">
                                <div class="w-20 h-20 rounded-full bg-white dark:bg-[#0d1220] p-1 shadow-xl">
                                    <div class="w-full h-full rounded-full overflow-hidden bg-slate-100 dark:bg-slate-800 flex items-center justify-center border border-slate-200 dark:border-white/10">
                                        ${avatarPreviewHtml}
                                    </div>
                                </div>
                                <span class="absolute bottom-1 right-1 w-4 h-4 rounded-full border-[3px] border-white dark:border-[#0d1220] ${isOnline ? "bg-emerald-500" : "bg-slate-400 dark:bg-slate-600"}" title="${isOnline ? "Đang Online" : "Ngoại tuyến"}"></span>
                            </div>

                            <div class="flex items-center gap-1.5 flex-wrap pb-1">
                                <span class="px-2.5 py-1 rounded-full text-[11px] font-black ${isOnline ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30" : "bg-slate-100 dark:bg-white/[0.06] text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-white/10"}">
                                    ${isOnline ? ("🟢 " + esc(liveActivity || "Đang Online")) : "⚪ Ngoại tuyến"}
                                </span>
                            </div>
                        </div>

                    ${isEditing ? `
                        <!-- EDIT PROFILE FORM -->
                        <div class="space-y-4 aseta-panel-enter">
                            <div class="flex items-center justify-between">
                                <h3 class="text-base font-black text-slate-900 dark:text-white">🎨 Tùy Chỉnh Trang Cá Nhân</h3>
                                <label class="aseta-tap-btn px-3 py-1.5 rounded-xl text-xs font-extrabold bg-sky-500/12 text-sky-700 dark:text-sky-300 border border-sky-500/30 hover:bg-sky-600 hover:text-white cursor-pointer flex items-center gap-1.5">
                                    <span>📷</span> <span>Tải Ảnh Avatar</span>
                                    <input type="file" accept="image/png,image/jpeg,image/webp" class="hidden" onchange="AsetaSocialProfile.handleAvatarUpload(this)">
                                </label>
                            </div>

                            <!-- Emoji Picker -->
                            <div>
                                <label class="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">Hoặc chọn biểu tượng Avatar</label>
                                <div class="flex items-center gap-1.5 flex-wrap">
                                    ${EMOJI_AVATARS.map(em => `
                                        <button type="button" onclick="AsetaSocialProfile.selectEditEmoji('${em}')" class="w-9 h-9 rounded-xl border text-base flex items-center justify-center cursor-pointer transition-all ${
                                            (!p.avatarImg && p.avatar === em)
                                                ? "bg-sky-500/15 border-sky-500 scale-105"
                                                : "bg-slate-50 dark:bg-white/[0.04] border-slate-200 dark:border-white/10 hover:border-sky-400"
                                        }">${em}</button>
                                    `).join("")}
                                </div>
                            </div>

                            <!-- Banner Picker -->
                            <div>
                                <label class="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">Màu Ảnh Bìa (Banner)</label>
                                <div class="grid grid-cols-4 gap-2">
                                    ${BANNER_THEMES.map(b => `
                                        <button type="button" onclick="AsetaSocialProfile.selectEditBanner('${b.id}')" class="h-9 rounded-xl bg-gradient-to-r ${b.css} text-[10px] font-black text-white shadow-xs cursor-pointer transition-all ${
                                            p.banner === b.id ? "ring-2 ring-offset-2 ring-sky-500 dark:ring-offset-[#0d1220] scale-[1.02]" : "opacity-80 hover:opacity-100"
                                        }">${b.name}</button>
                                    `).join("")}
                                </div>
                            </div>

                            <!-- Name, Vibe, Bio -->
                            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Tên hiển thị / Biệt danh</label>
                                    <input type="text" id="spEditName" maxlength="28" value="${esc(p.displayName)}" placeholder="Nhập biệt danh..." class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500">
                                </div>
                                <div>
                                    <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Trạng thái (Vibe)</label>
                                    <input type="text" id="spEditVibe" maxlength="36" value="${esc(p.vibe)}" placeholder="VD: 🔥 Đang cày đề CK1" class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500">
                                </div>
                            </div>

                            <div class="flex items-center gap-1.5 flex-wrap">
                                ${QUICK_VIBES.map(v => `
                                    <button type="button" onclick="AsetaSocialProfile.selectQuickVibe('${esc(v)}')" class="px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-white/[0.05] hover:bg-sky-500/15 text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-300 border border-slate-200/80 dark:border-white/10 cursor-pointer">${esc(v)}</button>
                                `).join("")}
                            </div>

                            <div>
                                <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Giới thiệu bản thân / Slogan học tập</label>
                                <textarea id="spEditBio" rows="2" maxlength="110" placeholder="Viết vài dòng giới thiệu..." class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500">${esc(p.bio)}</textarea>
                            </div>

                            <div class="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/80 dark:border-white/10">
                                <button type="button" onclick="AsetaSocialProfile.cancelEditMode()" class="aseta-tap-btn px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 cursor-pointer">Hủy</button>
                                <button type="button" onclick="AsetaSocialProfile.saveProfileEdits()" class="aseta-tap-btn px-5 py-2 rounded-xl text-xs font-black bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 text-white shadow-md cursor-pointer">
                                    💾 Lưu &amp; Đồng Bộ Cloud
                                </button>
                            </div>
                        </div>
                    ` : `
                        <!-- VIEW PROFILE MODE -->
                        <div class="space-y-4">
                            <div>
                                <div class="flex items-center gap-2 flex-wrap">
                                    <h3 class="text-xl font-black text-slate-900 dark:text-white tracking-tight">${esc(p.displayName)}</h3>
                                    ${isMe ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-black bg-sky-500 text-white">Bạn</span>' : ''}
                                    <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-white/[0.07] text-slate-600 dark:text-slate-300">${esc(p.role)}</span>
                                </div>
                                <div class="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-2 flex-wrap">
                                    <span class="font-mono font-bold">@${esc(p.nickname)}</span>
                                    <span>•</span>
                                    <span>${esc(p.grade)}</span>
                                    ${p.vibe ? `<span>•</span><span class="text-sky-600 dark:text-sky-400 font-bold">${esc(p.vibe)}</span>` : ""}
                                </div>
                                ${p.bio ? `
                                    <p class="mt-2.5 p-3 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.06] text-xs sm:text-[13px] text-slate-700 dark:text-slate-200 leading-relaxed">
                                        “${esc(p.bio)}”
                                    </p>
                                ` : ""}
                            </div>

                            <!-- 4 Live Stats -->
                            <div class="grid grid-cols-4 gap-2">
                                <div class="p-2.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.07] text-center">
                                    <div class="text-[10px] font-bold text-slate-400 uppercase">Hạng</div>
                                    <div class="text-base font-black text-amber-500 font-mono mt-0.5">#${rank}</div>
                                </div>
                                <div class="p-2.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.07] text-center">
                                    <div class="text-[10px] font-bold text-slate-400 uppercase">EXP</div>
                                    <div class="text-base font-black text-sky-600 dark:text-sky-400 font-mono mt-0.5">${(prog.exp || 0).toLocaleString("vi-VN")}</div>
                                </div>
                                <div class="p-2.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.07] text-center">
                                    <div class="text-[10px] font-bold text-slate-400 uppercase">Streak</div>
                                    <div class="text-base font-black text-orange-500 font-mono mt-0.5">🔥 ${streak.count || 0}</div>
                                </div>
                                <div class="p-2.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.07] text-center">
                                    <div class="text-[10px] font-bold text-slate-400 uppercase">Điểm TB</div>
                                    <div class="text-base font-black text-emerald-600 dark:text-emerald-400 font-mono mt-0.5">${prog.doneCount > 0 ? prog.gpa : "—"}</div>
                                </div>
                            </div>

                            <!-- Badges -->
                            <div class="flex items-center gap-1.5 flex-wrap">
                                ${badges.map(b => `<span class="px-2.5 py-1 rounded-full text-[11px] font-extrabold border ${b.cls}">${b.ico} ${b.label}</span>`).join("")}
                            </div>

                            <!-- Recent Activity -->
                            <div class="space-y-1.5">
                                <div class="text-[10px] font-black uppercase tracking-wider text-slate-400">Hoạt động gần đây (${prog.doneCount || 0} đề đã hoàn thành)</div>
                                ${(prog.recentActivities && prog.recentActivities.length > 0) ? `
                                    <div class="space-y-1.5">
                                        ${prog.recentActivities.slice(0, 3).map(act => `
                                            <div class="px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] flex items-center justify-between gap-2 text-xs">
                                                <span class="font-semibold text-slate-700 dark:text-slate-200 truncate">${esc(act.label || "Hoạt động học tập")}</span>
                                                <span class="font-mono font-black text-emerald-600 dark:text-emerald-400 shrink-0">+${act.exp || 0} EXP</span>
                                            </div>
                                        `).join("")}
                                    </div>
                                ` : `
                                    <div class="px-3 py-3 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] text-xs text-slate-400 text-center">
                                        Chưa có hoạt động gần đây
                                    </div>
                                `}
                            </div>
                        </div>
                    `}
                    </div>
                </div>

                <!-- Bottom Quick Classmate Switcher -->
                <div class="px-4 py-3 border-t border-slate-200/80 dark:border-white/[0.08] bg-slate-50/80 dark:bg-white/[0.02] shrink-0">
                    <div class="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">Xem trang cá nhân thành viên khác</div>
                    <div class="flex items-center gap-1.5 overflow-x-auto aseta-chip-strip">
                        ${peerSwitcherHtml}
                    </div>
                </div>
            </div>
        `;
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
        startEditMode,
        cancelEditMode,
        selectEditEmoji,
        selectEditBanner,
        selectQuickVibe,
        handleAvatarUpload,
        saveProfileEdits
    };
})();
