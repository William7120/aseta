// ========================================================
// AZOTA OS CONTROLLER (DESKTOP OS, FILE EXPLORER, LIVE CLOCK, DOCK)
// ========================================================
window.AzotaApp = (function() {

    let allExams = [];
    let currentFilter = {
        subject: "all",
        grade: "all",
        search: ""
    };
    let currentResultData = null;
    let appTheme = "dark";
    let activeAppName = "File Explorer";

    // ==========================================
    // FILE EXPLORER STATE & CONFIGURATION
    // ==========================================
    let currentExplorerFolder = 'root';
    let explorerLayout = 'grid'; // 'grid' | 'list'
    let explorerKeyword = '';
    let currentExplorerCategory = 'all'; // 'all' | 'lop11' | 'tuluan' | 'tracnghiem'
    let currentExplorerSort = 'default'; // 'default' | 'name' | 'questions'
    let isSidebarMainFoldersCollapsed = false;
    let isSubjectTreeCollapsed = false;
    let selectedAvatar = '👦';

    // SHUFFLE PREFERENCES STATE (Synchronized across Header & Exam Settings)
    let shuffleQuestions = false;
    let shuffleOptions = false;

    function updateShuffleUI() {
        const btnQ = document.getElementById("headerToggleShuffleQ");
        const statusTextQ = document.getElementById("statusTextShuffleQ");
        const btnOpt = document.getElementById("headerToggleShuffleOpt");
        const statusTextOpt = document.getElementById("statusTextShuffleOpt");
        const chkQ = document.getElementById("prefShuffleQ");
        const chkOpt = document.getElementById("prefShuffleOpt");

        if (btnQ) {
            if (shuffleQuestions) {
                btnQ.classList.add("active-emerald");
                if (statusTextQ) statusTextQ.textContent = "BẬT";
            } else {
                btnQ.classList.remove("active-emerald");
                if (statusTextQ) statusTextQ.textContent = "TẮT";
            }
        }
        if (chkQ) {
            chkQ.checked = shuffleQuestions;
        }

        if (btnOpt) {
            if (shuffleOptions) {
                btnOpt.classList.add("active-sky");
                if (statusTextOpt) statusTextOpt.textContent = "BẬT";
            } else {
                btnOpt.classList.remove("active-sky");
                if (statusTextOpt) statusTextOpt.textContent = "TẮT";
            }
        }
        if (chkOpt) {
            chkOpt.checked = shuffleOptions;
        }
    }

    function toggleShuffleQuestions() {
        shuffleQuestions = !shuffleQuestions;
        try {
            localStorage.setItem("azota_shuffle_q", shuffleQuestions);
        } catch (e) {}
        if (window.AudioHelper && window.AudioHelper.playPlip) {
            window.AudioHelper.playPlip();
        } else if (window.AudioHelper && window.AudioHelper.playClick) {
            window.AudioHelper.playClick();
        }
        updateShuffleUI();
    }

    function toggleShuffleOptions() {
        shuffleOptions = !shuffleOptions;
        try {
            localStorage.setItem("azota_shuffle_opt", shuffleOptions);
        } catch (e) {}
        if (window.AudioHelper && window.AudioHelper.playPlip) {
            window.AudioHelper.playPlip();
        } else if (window.AudioHelper && window.AudioHelper.playClick) {
            window.AudioHelper.playClick();
        }
        updateShuffleUI();
    }

    // ========================================================
    // AZOTA SECURITY GUARD & RATE LIMITING (ANTI-FLOOD / DDOS)
    // ========================================================
    const SecurityGuard = {
        actionTimestamps: [],
        MAX_ACTIONS_PER_SECOND: 6,
        toastTimeout: null,

        sanitize: function(input) {
            if (typeof input !== "string") return "";
            return input
                .replace(/&/g, "&amp;")
                .replace(/</g, "&lt;")
                .replace(/>/g, "&gt;")
                .replace(/"/g, "&quot;")
                .replace(/'/g, "&#x27;")
                .replace(/\//g, "&#x2F;");
        },

        checkRateLimit: function(actionName = "thao tác") {
            const now = Date.now();
            this.actionTimestamps = this.actionTimestamps.filter(t => now - t < 1000);
            this.actionTimestamps.push(now);

            if (this.actionTimestamps.length > this.MAX_ACTIONS_PER_SECOND) {
                this.showSecurityToast(`⚠️ Phát hiện thao tác quá nhanh (${actionName})! Vui lòng chờ 1s để bảo vệ hệ thống.`);
                if (window.AudioHelper) window.AudioHelper.playIncorrect();
                return false;
            }
            return true;
        },

        showSecurityToast: function(msg) {
            if (window.AsetaAnimatedToast && typeof window.AsetaAnimatedToast.show === "function") {
                return window.AsetaAnimatedToast.show(msg);
            }
            const toast = document.getElementById("securityToast");
            const msgEl = document.getElementById("securityToastMsg");
            if (msgEl) msgEl.textContent = typeof msg === "string" ? msg : (msg && (msg.description || msg.message) || "");
            if (toast) {
                toast.classList.add("show");
                clearTimeout(this.toastTimeout);
                this.toastTimeout = setTimeout(() => {
                    toast.classList.remove("show");
                }, 2800);
            }
        }
    };

    let selectedNewAccAvatar = "🎓";
    function selectNewAccAvatar(av) {
        selectedNewAccAvatar = av;
        document.querySelectorAll(".new-acc-avatar-btn").forEach(btn => {
            if (btn.getAttribute("data-avatar") === av) {
                btn.classList.add("border-sky-500", "scale-110");
                btn.classList.remove("border-transparent");
            } else {
                btn.classList.remove("border-sky-500", "scale-110");
                btn.classList.add("border-transparent");
            }
        });
        if (window.AudioHelper) window.AudioHelper.playClick();
    }


    // ========================================================
    // SLEEK IN-APP GLASS MODAL (Replaces ugly browser alerts/confirms)
    // ========================================================
    const AzotaModal = {
        show: function(options) {
            const {
                title = "Thông Báo",
                message = "",
                icon = "ℹ️",
                confirmText = "Đồng Ý",
                cancelText = "Hủy Bỏ",
                isConfirm = false,
                onConfirm = null,
                onCancel = null
            } = options;

            const modal = document.getElementById("azotaAppModal");
            const titleEl = document.getElementById("appModalTitle");
            const msgEl = document.getElementById("appModalMessage");
            const iconBox = document.getElementById("appModalIconBox");
            const confirmBtn = document.getElementById("appModalConfirmBtn");
            const cancelBtn = document.getElementById("appModalCancelBtn");

            if (!modal) {
                if (isConfirm) {
                    const ok = window.confirm(title + "\n\n" + message);
                    if (ok && onConfirm) onConfirm();
                    else if (!ok && onCancel) onCancel();
                } else {
                    window.alert(title + "\n\n" + message);
                    if (onConfirm) onConfirm();
                }
                return;
            }

            if (titleEl) titleEl.textContent = title;
            if (msgEl) msgEl.textContent = message;
            if (iconBox) iconBox.textContent = icon;
            if (confirmBtn) confirmBtn.textContent = confirmText;

            if (cancelBtn) {
                if (isConfirm) {
                    cancelBtn.textContent = cancelText;
                    cancelBtn.classList.remove("hidden");
                } else {
                    cancelBtn.classList.add("hidden");
                }
            }

            modal.classList.remove("hidden");
            modal.classList.add("flex");

            if (window.AudioHelper && window.AudioHelper.playPlip) {
                window.AudioHelper.playPlip();
            }

            confirmBtn.onclick = () => {
                modal.classList.add("hidden");
                modal.classList.remove("flex");
                if (window.AudioHelper && window.AudioHelper.playClick) {
                    window.AudioHelper.playClick();
                }
                if (typeof onConfirm === "function") onConfirm();
            };

            if (cancelBtn) {
                cancelBtn.onclick = () => {
                    modal.classList.add("hidden");
                    modal.classList.remove("flex");
                    if (window.AudioHelper && window.AudioHelper.playClick) {
                        window.AudioHelper.playClick();
                    }
                    if (typeof onCancel === "function") onCancel();
                };
            }
        },

        alert: function(msg, title = "Thông Báo", icon = "ℹ️", callback = null) {
            this.show({
                title,
                message: msg,
                icon,
                confirmText: "Đồng Ý",
                isConfirm: false,
                onConfirm: callback
            });
        },

        confirm: function(msg, onConfirm, onCancel = null, title = "Xác Nhận Thao Tác", icon = "⚠️") {
            this.show({
                title,
                message: msg,
                icon,
                confirmText: "Xác Nhận",
                cancelText: "Hủy Bỏ",
                isConfirm: true,
                onConfirm,
                onCancel
            });
        }
    };
    window.AzotaModal = AzotaModal;

    // ========================================================
    // ACCOUNT MANAGER & MULTI-USER SYSTEM (STRICT 4 ACCOUNTS)
    // ========================================================
    const AccountManager = {
        STORAGE_KEY: "azota_user_accounts",
        CURRENT_KEY: "azota_current_account_id",
        SCHEMA_KEY: "azota_accounts_schema_v",
        SCHEMA_VERSION: "v4_strict_6_accounts",

        getDefaultAccounts: function() {
            if (Array.isArray(window.ASETA_CLASS_11A7_ROSTER) && window.ASETA_CLASS_11A7_ROSTER.length > 0) {
                return window.ASETA_CLASS_11A7_ROSTER.map(a => ({
                    id: a.id,
                    name: a.name,
                    fullName: a.fullName || a.name,
                    nickname: a.nickname,
                    grade: a.grade || "Lớp 11A7",
                    role: a.role || (a.isAdmin ? "👑 Quản Trị Viên (Admin)" : "🎓 Học Sinh"),
                    pinHash: a.pinHash || undefined,
                    pin: a.pinHash ? undefined : a.pin,
                    avatar: a.avatar || "🎓",
                    goal: a.goal || "Chinh phục điểm cao Học Kỳ 1",
                    isAdmin: !!a.isAdmin,
                    isDefault: true,
                    createdAt: a.createdAt || "2026-12-20T00:00:00.000Z"
                }));
            }
            return [
                {
                    id: "acc_vanthua",
                    name: "Văn Thừa (Admin)",
                    nickname: "VanThua",
                    grade: "Quản Trị Hệ Thống",
                    role: "👑 Quản Trị Viên (Admin)",
                    pinHash: "98d4a00217b84e3b2626185af02a92ec27461b9435288a8aefd85555b3989ac4",
                    avatar: "👑",
                    goal: "Toàn quyền quản trị hệ thống Aseta",
                    isAdmin: true,
                    isDefault: true,
                    createdAt: "2026-01-01T00:00:00.000Z"
                },
                {
                    id: "acc_ngocbinh",
                    name: "Ngọc Bình",
                    nickname: "NgocBinh",
                    grade: "Lớp 11",
                    role: "🎓 Học Sinh",
                    pinHash: "db858092a115eaf664247f4d12d63cfe0fb2a8256cb197a9c0e01ace81da704c",
                    avatar: "🌟",
                    goal: "Chinh phục điểm cao Học Kỳ 1",
                    isAdmin: false,
                    isDefault: true,
                    createdAt: "2026-01-01T00:00:00.000Z"
                },
                {
                    id: "acc_minhtri",
                    name: "Minh Trí",
                    nickname: "MinhTri",
                    grade: "Lớp 11",
                    role: "🎓 Học Sinh",
                    pinHash: "7d940fd467ce79b45b4d04846f3b0e9854e74dbe3fb1c0d885197921ac80a09c",
                    avatar: "👦",
                    goal: "9.0+ Học Kỳ 1",
                    isAdmin: false,
                    isDefault: true,
                    createdAt: "2026-01-01T00:00:00.000Z"
                },
                {
                    id: "acc_tuanminh",
                    name: "Tuấn Minh",
                    nickname: "TuanMinh",
                    grade: "Lớp 11",
                    role: "🎓 Học Sinh",
                    pinHash: "b3bd3e32399a3e2b76f0670b66d656c3cc9277cb9f4d5e1d99e37abd1773ba5c",
                    avatar: "🧑‍🎓",
                    goal: "Thủ khoa khối A / D",
                    isAdmin: false,
                    isDefault: true,
                    createdAt: "2026-01-01T00:00:00.000Z"
                },
                {
                    id: "acc_thanhtruc",
                    name: "Thanh Trúc",
                    nickname: "ThanhTruc",
                    grade: "Lớp 11",
                    role: "🎓 Học Sinh",
                    pinHash: "b16622a5505e2b0ae7158d8a2b03a44ffba4432587532c6533555815923c6273",
                    avatar: "🌸",
                    goal: "Chinh phục điểm cao Học Kỳ 1",
                    isAdmin: false,
                    isDefault: true,
                    createdAt: "2026-11-28T00:00:00.000Z"
                },
                {
                    id: "acc_minhtrieu",
                    name: "Minh Triều",
                    nickname: "MinhTrieu",
                    grade: "Lớp 11",
                    role: "🎓 Học Sinh",
                    pinHash: "e62e1d83c16cd61c73319d53044340b8bf9bc6bb7533c25a17c13398ee4d89e6",
                    avatar: "🚀",
                    goal: "9.0+ Học Kỳ 1",
                    isAdmin: false,
                    isDefault: true,
                    createdAt: "2026-11-28T00:00:00.000Z"
                },
                {
                    id: "acc_phuocthinh",
                    name: "Phước Thịnh",
                    nickname: "PhuocThinh",
                    grade: "Lớp 11",
                    role: "🎓 Học Sinh",
                    pinHash: "5cc45ba890042a5fb2895a4ae83021b2d1837cacd27431339bd0ede268bfdea1",
                    avatar: "⚡",
                    goal: "Chinh phục điểm cao Học Kỳ 1",
                    isAdmin: false,
                    isDefault: true,
                    createdAt: "2026-12-10T00:00:00.000Z"
                },
                {
                    id: "acc_huykhanh",
                    name: "Huy Khánh",
                    nickname: "HuyKhanh",
                    grade: "Lớp 11",
                    role: "🎓 Học Sinh",
                    pinHash: "ead02361a0947701f2906f8b41765d21e0a80ef97b426fb005e3391bb6e2aea7",
                    avatar: "🎯",
                    goal: "Bứt phá điểm cao Học Kỳ 1",
                    isAdmin: false,
                    isDefault: true,
                    createdAt: "2026-12-16T00:00:00.000Z"
                }
            ];
        },

        getAllAccounts: function() {
            const coreAccounts = this.getDefaultAccounts();
            const legacyIds = new Set(["acc_admin", "acc_ban_a", "acc_ban_b", "acc_guest", "acc_dothanhtruc"]);
            const legacyNicks = new Set(["hocsinh11", "hoang11a", "lan11b", "guest"]);
            let list = null;
            let schemaMatch = false;

            try {
                schemaMatch = localStorage.getItem(this.SCHEMA_KEY) === this.SCHEMA_VERSION;
                if (schemaMatch) {
                    const raw = localStorage.getItem(this.STORAGE_KEY);
                    if (raw) list = JSON.parse(raw);
                }
            } catch (e) {}

            // One-time clean wipe of all old accounts when migrating to v3_strict_4_accounts
            if (!schemaMatch || !Array.isArray(list) || list.length === 0) {
                list = coreAccounts.map(a => ({ ...a }));
                this.saveAccounts(list);
                try {
                    localStorage.setItem(this.SCHEMA_KEY, this.SCHEMA_VERSION);
                    const prevCurr = localStorage.getItem(this.CURRENT_KEY);
                    if (!list.some(a => a.id === prevCurr)) {
                        localStorage.setItem(this.CURRENT_KEY, "acc_ngocbinh");
                        localStorage.removeItem("azota_session_active_3d");
                        localStorage.removeItem("azota_auth_logged_in");
                        localStorage.removeItem("azota_user_profile");
                    }
                } catch (e) {}
                return list;
            }

            // Always prune any legacy accounts and enforce exact PIN/roles for the 4 core accounts
            let changed = false;
            const cleaned = list.filter(a => {
                if (!a || !a.id) { changed = true; return false; }
                const nickLow = (a.nickname || "").toLowerCase();
                if (legacyIds.has(a.id) || legacyNicks.has(nickLow)) {
                    changed = true;
                    return false;
                }
                return true;
            });

            coreAccounts.forEach(core => {
                const idx = cleaned.findIndex(a => a.id === core.id || (a.nickname && a.nickname.toLowerCase() === core.nickname.toLowerCase()));
                if (idx === -1) {
                    cleaned.push({ ...core });
                    changed = true;
                } else {
                    const cur = cleaned[idx];
                    if (cur.id === "acc_minhtrieu" && cur.name === "Minh Triệu") {
                        cur.name = "Minh Triều";
                        changed = true;
                    }
                    if (cur.pinHash !== core.pinHash || cur.pin !== core.pin || cur.nickname !== core.nickname || cur.isAdmin !== core.isAdmin || cur.id !== core.id) {
                        const nextAcc = {
                            ...cur,
                            id: core.id,
                            nickname: core.nickname,
                            pinHash: core.pinHash,
                            role: core.role,
                            isAdmin: core.isAdmin,
                            isDefault: true
                        };
                        if (core.pinHash) delete nextAcc.pin;
                        else if (core.pin) nextAcc.pin = core.pin;
                        cleaned[idx] = nextAcc;
                        if (core.isAdmin) {
                            cleaned[idx].name = core.name;
                            cleaned[idx].avatar = core.avatar;
                        }
                        changed = true;
                    }
                }
            });

            if (changed) {
                this.saveAccounts(cleaned);
            }
            return cleaned;
        },

        saveAccounts: function(list) {
            try {
                localStorage.setItem(this.STORAGE_KEY, JSON.stringify(list));
            } catch (e) {}
        },

        getCurrentAccountId: function() {
            try {
                const id = localStorage.getItem(this.CURRENT_KEY) || "acc_ngocbinh";
                // Extra protection: if id is admin but session is not valid in sessionStorage, force acc_ngocbinh
                if (id === "acc_vanthua" || id === "acc_admin") {
                    const isSessionValid = typeof sessionStorage !== "undefined" && sessionStorage.getItem("azota_session_active_3d") === "true";
                    if (!isSessionValid) return "acc_ngocbinh";
                }
                return id;
            } catch(e) {
                return "acc_ngocbinh";
            }
        },

        getCurrentAccount: function() {
            const list = this.getAllAccounts();
            const currId = this.getCurrentAccountId();
            let acc = list.find(a => a.id === currId);
            // Extra protection: if acc is Admin but session is not valid in sessionStorage, force student
            if (acc && (acc.isAdmin === true || acc.id === "acc_vanthua")) {
                const isSessionValid = typeof sessionStorage !== "undefined" && sessionStorage.getItem("azota_session_active_3d") === "true";
                if (!isSessionValid) {
                    acc = null;
                }
            }
            return acc || list.find(a => a.id === "acc_ngocbinh") || list.find(a => !a.isAdmin) || list[0];
        },

        verifyPin: async function(account, rawPin) {
            const candidate = String(rawPin || "").trim().toUpperCase();
            if (!candidate) return false;
            const eq = (a, b) => (window.AsetaSecurity && window.AsetaSecurity.constantTimeEqual)
                ? window.AsetaSecurity.constantTimeEqual(a, b)
                : (a === b);
            if (account && account.pinHash) {
                if (window.AsetaSecurity && typeof window.AsetaSecurity.sha256Salted === "function") {
                    const hashed = await window.AsetaSecurity.sha256Salted(candidate);
                    return eq(hashed, String(account.pinHash));
                }
                return false;
            }
            if (account && account.pin) {
                return eq(candidate, String(account.pin).toUpperCase());
            }
            return true;
        },

        switchAccount: async function(accountId, opts) {
            const bypassRateLimit = !!(opts && opts.bypassRateLimit);
            if (!bypassRateLimit && !SecurityGuard.checkRateLimit("chuyển tài khoản")) return;
            const list = this.getAllAccounts();
            const target = list.find(a => a.id === accountId);
            if (!target) return;

            // Security gate: Switching to Admin REQUIRES PIN verification
            if (target.isAdmin === true || target.id === "acc_vanthua") {
                const isSessionValid = typeof sessionStorage !== "undefined" && sessionStorage.getItem("azota_session_active_3d") === "true";
                if (!isCurrentUserAdmin() && !isSessionValid) {
                    const enteredPin = prompt("Vui lòng nhập Mật khẩu Quản Trị Viên (Admin) để xác thực chuyển tài khoản:");
                    const ok = await this.verifyPin(target, enteredPin);
                    if (!ok) {
                        SecurityGuard.showSecurityToast("❌ Mật khẩu Admin không đúng! Quyền truy cập bị từ chối.");
                        if (window.AudioHelper) window.AudioHelper.playIncorrect();
                        return;
                    }
                    if (typeof sessionStorage !== "undefined") {
                        sessionStorage.setItem("azota_session_active_3d", "true");
                    }
                }
            }

            localStorage.setItem(this.CURRENT_KEY, target.id);
            // Sync with UserProfile
            UserProfile.save({
                id: target.id,
                name: target.name,
                nickname: target.nickname,
                grade: target.grade,
                goal: target.goal || "9.0+ Học Kỳ 1",
                avatar: target.avatar || "🌟",
                isAdmin: !!target.isAdmin,
                role: target.role
            });

            this.renderAccountsList();
            UserProfile.updateUI();
            if (window.AsetaProgressCloud && typeof window.AsetaProgressCloud.syncFromCloud === "function") {
                window.AsetaProgressCloud.syncFromCloud(false);
            }
            if (currentActiveViewId === "dashboard" && window.DashboardHubEngine && typeof window.DashboardHubEngine.renderDashboard === "function") {
                window.DashboardHubEngine.renderDashboard("dashboardHubContainer");
            }
            if (currentActiveViewId === "gradeCalc" && window.GradeCalcEngine && typeof window.GradeCalcEngine.render === "function") {
                window.GradeCalcEngine.render("gradeCalcContainer");
            }
            if (currentActiveViewId === "solutions" && window.SolutionEngine && typeof window.SolutionEngine.render === "function") {
                window.SolutionEngine.render();
            }
            SecurityGuard.showSecurityToast(`✅ Đã chuyển sang tài khoản: ${target.name} (@${target.nickname})`);
            if (window.AudioHelper) window.AudioHelper.playSuccess();
        },

        createAccount: function(name, nickname, grade, pin, role, avatar) {
            if (!SecurityGuard.checkRateLimit("tạo tài khoản")) return;

            const cleanName = SecurityGuard.sanitize(name.trim()) || "Bạn Học Mới";
            const cleanNick = SecurityGuard.sanitize(nickname.trim().replace(/^@/, '')) || ("banhoc_" + Math.floor(Math.random() * 1000));
            const cleanGrade = SecurityGuard.sanitize(grade) || "Lớp 11";
            const cleanPin = (pin && pin.trim()) || "1234";
            const cleanRole = SecurityGuard.sanitize(role) || "🎓 Học Sinh";
            const cleanAvatar = avatar || "🎓";

            const list = this.getAllAccounts();
            if (list.some(a => a.nickname.toLowerCase() === cleanNick.toLowerCase())) {
                AzotaModal.alert(`Tên đăng nhập @${cleanNick} đã tồn tại! Vui lòng chọn biệt danh khác.`, "Biệt Danh Đã Tồn Tại", "⚠️");
                return false;
            }

            const newAcc = {
                id: "acc_" + Date.now(),
                name: cleanName,
                nickname: cleanNick,
                grade: cleanGrade,
                role: cleanRole,
                pin: cleanPin,
                avatar: cleanAvatar,
                goal: "Chăm chỉ ôn tập 100%",
                createdAt: new Date().toISOString()
            };

            list.push(newAcc);
            this.saveAccounts(list);
            this.switchAccount(newAcc.id);
            this.switchTab("list");
            SecurityGuard.showSecurityToast(`🎉 Cấp tài khoản mới thành công cho @${cleanNick}!`);
            return true;
        },

        deleteAccount: function(accountId) {
            const list = this.getAllAccounts();
            if (list.length <= 1) {
                alert("Hệ thống phải có ít nhất 1 tài khoản!");
                return;
            }
            if (accountId === "acc_admin" || accountId === "acc_vanthua") {
                alert("Không thể xóa tài khoản Quản trị viên tối cao!");
                return;
            }
            if (!confirm("Bạn có chắc chắn muốn xóa tài khoản này khỏi hệ thống?")) return;

            const filtered = list.filter(a => a.id !== accountId);
            this.saveAccounts(filtered);
            if (this.getCurrentAccountId() === accountId) {
                this.switchAccount(filtered[0].id);
            } else {
                this.renderAccountsList();
            }
            if (window.AudioHelper) window.AudioHelper.playClick();
        },

        renderAccountsList: function() {
            const container = document.getElementById("accountsListContainer");
            const badge = document.getElementById("accountCountBadge");
            const onlineStat = document.getElementById("adminOnlineCountStat");
            const cloudStat = document.getElementById("adminCloudStatusStat");
            if (!container) return;

            const list = this.getAllAccounts();
            const currId = this.getCurrentAccountId();
            const onlineUsers = (window.AsetaOnlinePresence && window.AsetaOnlinePresence.getOnlineUsers)
                ? window.AsetaOnlinePresence.getOnlineUsers()
                : [];
            const onlineSet = new Set(onlineUsers.map(u => u.id));

            if (badge) badge.textContent = `${list.length} tài khoản`;
            if (onlineStat) onlineStat.textContent = `${onlineUsers.length} Online`;
            if (cloudStat && window.AsetaProgressCloud) {
                const st = window.AsetaProgressCloud.getStatus ? window.AsetaProgressCloud.getStatus() : "synced";
                cloudStat.textContent = st === "synced" ? "Live Sync" : (st === "queued" ? "Đang chờ đẩy" : "Offline");
            }

            container.innerHTML = "";
            list.forEach(acc => {
                const isCurrent = (acc.id === currId);
                const isVanThuaAdmin = (acc.isAdmin || (acc.nickname && acc.nickname.toLowerCase() === "vanthua"));
                const isOnline = onlineSet.has(acc.id);
                const cloudProg = (window.AsetaProgressCloud && window.AsetaProgressCloud.getAccountProgress)
                    ? window.AsetaProgressCloud.getAccountProgress(acc.id)
                    : { exp: 0, doneCount: 0 };
                const customProf = (window.AsetaSocialProfile && window.AsetaSocialProfile.getProfile)
                    ? window.AsetaSocialProfile.getProfile(acc.id)
                    : null;
                const displayName = (customProf && customProf.displayName) || acc.name;
                const avatarHtml = (window.AsetaSocialProfile && window.AsetaSocialProfile.renderAvatarInner)
                    ? window.AsetaSocialProfile.renderAvatarInner(acc.id, "text-lg")
                    : (acc.avatar || (isVanThuaAdmin ? '👑' : '👦'));

                const card = document.createElement("div");
                card.className = `p-3.5 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    isCurrent
                        ? 'bg-sky-500/[0.08] border-sky-500/40 shadow-sm'
                        : 'bg-slate-50 dark:bg-white/[0.03] border-slate-200/80 dark:border-white/[0.07] hover:border-sky-500/35'
                }`;
                card.innerHTML = `
                    <div class="flex items-center gap-3 min-w-0">
                        <div class="relative shrink-0">
                            <div class="w-11 h-11 rounded-2xl overflow-hidden bg-slate-200 dark:bg-slate-800 border ${isVanThuaAdmin ? 'border-amber-400/60' : (isCurrent ? 'border-sky-400' : 'border-slate-300/70 dark:border-white/10')} flex items-center justify-center">
                                ${avatarHtml}
                            </div>
                            <span class="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white dark:border-[#0d1220] ${isOnline ? 'bg-emerald-500' : 'bg-slate-400 dark:bg-slate-600'}"></span>
                        </div>
                        <div class="min-w-0">
                            <div class="flex items-center gap-1.5 flex-wrap">
                                <h4 class="font-extrabold text-sm text-slate-900 dark:text-white truncate">${SecurityGuard.sanitize(displayName)}</h4>
                                <span class="text-[10px] px-2 py-0.5 rounded-full font-bold ${isVanThuaAdmin ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30' : 'bg-slate-200/70 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300'}">
                                    ${acc.role || (isVanThuaAdmin ? '👑 Admin' : 'Học Sinh')}
                                </span>
                                <span class="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">${cloudProg.exp || 0} EXP</span>
                            </div>
                            <div class="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2 mt-1 flex-wrap">
                                <span class="font-bold text-slate-700 dark:text-slate-300">@${acc.nickname}</span>
                                <span>•</span>
                                <span>${cloudProg.doneCount || 0} đề</span>
                                <span>•</span>
                                ${acc.pinHash ? `
                                    <span class="font-mono text-[10px] px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25" title="Mã PIN đã được bảo vệ bằng SHA-256 có salt">
                                        🛡️ PIN: Đã mã hóa
                                    </span>
                                ` : `
                                    <button type="button" onclick="const sp=this.querySelector('strong'); const show=sp.dataset.shown==='1'; sp.textContent=show?'••••••':sp.dataset.pin; sp.dataset.shown=show?'0':'1';" class="font-mono text-[10px] px-2 py-0.5 rounded-md bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/25 cursor-pointer" title="Bấm để hiện/ẩn mã PIN">
                                        👁️ PIN: <strong data-pin="${acc.pin || '••••'}" data-shown="0">••••••</strong>
                                    </button>
                                `}
                            </div>
                        </div>
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                        <button type="button" onclick="AzotaApp.closeUserProfileModal(); window.AsetaSocialProfile && window.AsetaSocialProfile.open('${acc.id}');" class="aseta-tap-btn px-2.5 py-1.5 rounded-xl text-xs font-bold bg-slate-200/70 dark:bg-white/[0.06] hover:bg-sky-600 text-slate-700 dark:text-slate-200 hover:text-white transition-all cursor-pointer" title="Xem trang cá nhân">
                            👤 Hồ sơ
                        </button>
                        ${isCurrent ? `
                            <span class="px-3 py-1.5 rounded-xl text-xs font-black bg-sky-600 text-white shadow-sm flex items-center gap-1">
                                <span>✓</span> <span>Đang dùng</span>
                            </span>
                        ` : `
                            <button type="button" onclick="AzotaApp.switchUserAccount('${acc.id}')" class="aseta-tap-btn px-3 py-1.5 rounded-xl text-xs font-bold bg-sky-500/12 hover:bg-sky-600 text-sky-700 dark:text-sky-300 hover:text-white border border-sky-500/25 transition-all cursor-pointer">
                                Chuyển
                            </button>
                        `}
                        ${(!acc.isDefault && !isVanThuaAdmin) ? `
                            <button type="button" onclick="AzotaApp.deleteUserAccount('${acc.id}')" title="Xóa tài khoản này" class="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 text-xs transition-colors cursor-pointer">
                                🗑️
                            </button>
                        ` : ""}
                    </div>
                `;
                container.appendChild(card);
            });
        },

        switchTab: function(tab) {
            const tabList = document.getElementById("accTabList");
            const tabCreate = document.getElementById("accTabCreate");
            const tabSecurity = document.getElementById("accTabSecurity");
            const tabEdit = document.getElementById("accTabEdit");
            const paneList = document.getElementById("accPaneList");
            const paneCreate = document.getElementById("accPaneCreate");
            const paneSecurity = document.getElementById("accPaneSecurity");
            const paneEdit = document.getElementById("accPaneEdit");

            [tabList, tabCreate, tabSecurity, tabEdit].forEach(t => {
                if (t) {
                    t.classList.remove("bg-sky-600", "bg-sky-500", "text-white", "shadow-sm");
                    t.classList.add("text-slate-500", "dark:text-slate-400");
                }
            });
            [paneList, paneCreate, paneSecurity, paneEdit].forEach(p => {
                if (p) p.classList.add("hidden");
            });

            if (tab === "list") {
                if (tabList) { tabList.classList.add("bg-sky-600", "text-white", "shadow-sm"); tabList.classList.remove("text-slate-500", "dark:text-slate-400"); }
                if (paneList) paneList.classList.remove("hidden");
                this.renderAccountsList();
            } else if (tab === "create") {
                if (tabCreate) { tabCreate.classList.add("bg-sky-600", "text-white", "shadow-sm"); tabCreate.classList.remove("text-slate-500", "dark:text-slate-400"); }
                if (paneCreate) paneCreate.classList.remove("hidden");
            } else if (tab === "security") {
                if (tabSecurity) { tabSecurity.classList.add("bg-sky-600", "text-white", "shadow-sm"); tabSecurity.classList.remove("text-slate-500", "dark:text-slate-400"); }
                if (paneSecurity) paneSecurity.classList.remove("hidden");
                this.renderSecurityDiagnostics();
            } else if (tab === "edit") {
                if (tabEdit) { tabEdit.classList.add("bg-sky-600", "text-white", "shadow-sm"); tabEdit.classList.remove("text-slate-500", "dark:text-slate-400"); }
                if (paneEdit) paneEdit.classList.remove("hidden");
                UserProfile.openModalFields();
            }
            if (window.AudioHelper) window.AudioHelper.playClick();
        },

        renderSecurityDiagnostics: function() {
            const box = document.getElementById("adminLiveDiagnosticsBox");
            if (!box) return;
            const esc = (s) => (window.AsetaSecurity && window.AsetaSecurity.escapeHTML) ? window.AsetaSecurity.escapeHTML(s) : String(s == null ? "" : s);
            const usage = (window.AsetaStorage && window.AsetaStorage.getUsageStats)
                ? window.AsetaStorage.getUsageStats()
                : { kb: 0, maxKb: 5120, pct: 0, keyCount: 0 };
            const bus = (window.AsetaCloudBus && window.AsetaCloudBus.getStats)
                ? window.AsetaCloudBus.getStats()
                : { httpGets: 0, savedRequests: 0, httpPatches: 0, lastLatencyMs: 0, lastStatus: "N/A", errors: 0 };
            const logs = (window.AsetaDiagnostics && window.AsetaDiagnostics.getLogs)
                ? window.AsetaDiagnostics.getLogs().slice(0, 5)
                : [];

            const barColor = usage.pct > 80 ? "bg-rose-500" : (usage.pct > 55 ? "bg-amber-500" : "bg-emerald-500");

            box.innerHTML = `
                <div class="flex items-center justify-between gap-2">
                    <span class="font-black text-slate-800 dark:text-white">📊 Chẩn Đoán Trực Tiếp &amp; Bộ Nhớ</span>
                    <span class="text-[10px] font-mono font-bold text-slate-400">${esc(bus.lastStatus)} • ${bus.lastLatencyMs || 0}ms</span>
                </div>
                <div class="space-y-1">
                    <div class="flex items-center justify-between text-[11px]">
                        <span class="text-slate-600 dark:text-slate-300 font-semibold">Bộ nhớ cục bộ (${usage.keyCount} khóa)</span>
                        <span class="font-mono font-black text-slate-800 dark:text-white">${usage.kb} KB / ${usage.maxKb} KB (${usage.pct}%)</span>
                    </div>
                    <div class="w-full h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                        <div class="h-full rounded-full ${barColor} transition-all" style="width:${Math.max(2, usage.pct)}%"></div>
                    </div>
                </div>
                <div class="grid grid-cols-3 gap-2 pt-1 text-center">
                    <div class="p-2 rounded-xl bg-white dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.06]">
                        <div class="text-[10px] text-slate-400 font-bold">HTTP GET / PATCH</div>
                        <div class="font-mono font-black text-sky-600 dark:text-sky-400 text-xs mt-0.5">${bus.httpGets} / ${bus.httpPatches}</div>
                    </div>
                    <div class="p-2 rounded-xl bg-white dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.06]">
                        <div class="text-[10px] text-slate-400 font-bold">Request Tiết Kiệm</div>
                        <div class="font-mono font-black text-emerald-600 dark:text-emerald-400 text-xs mt-0.5">${bus.savedRequests}</div>
                    </div>
                    <div class="p-2 rounded-xl bg-white dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.06]">
                        <div class="text-[10px] text-slate-400 font-bold">Cảnh Báo</div>
                        <div class="font-mono font-black ${logs.length ? 'text-amber-500' : 'text-emerald-500'} text-xs mt-0.5">${logs.length}</div>
                    </div>
                </div>
                ${logs.length > 0 ? `
                    <div class="pt-1 space-y-1 max-h-24 overflow-y-auto school-scrollbar">
                        ${logs.map(l => `
                            <div class="px-2.5 py-1 rounded-lg bg-amber-500/10 text-[10px] font-mono text-amber-700 dark:text-amber-300 truncate">
                                [${esc(l.scope)}] ${esc(l.message)}
                            </div>
                        `).join("")}
                    </div>
                ` : `
                    <div class="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">✅ Hệ thống vận hành ổn định, chưa ghi nhận cảnh báo nào.</div>
                `}
            `;
        }
    };

    function createNewFriendAccount() {
        const nameInput = document.getElementById("newAccName");
        const nickInput = document.getElementById("newAccNickname");
        const gradeInput = document.getElementById("newAccGrade");
        const pinInput = document.getElementById("newAccPin");
        const roleInput = document.getElementById("newAccRole");

        const name = (nameInput && nameInput.value) || "";
        const nick = (nickInput && nickInput.value) || "";
        const grade = (gradeInput && gradeInput.value) || "Lớp 11A";
        const pin = (pinInput && pinInput.value) || "1234";
        const role = (roleInput && roleInput.value) || "🎓 Học Sinh";

        if (!name.trim()) {
            AzotaModal.alert("Vui lòng nhập họ và tên của bạn bè!", "Thiếu Thông Tin", "✍️");
            return;
        }

        const success = AccountManager.createAccount(name, nick, grade, pin, role, selectedNewAccAvatar);
        if (success) {
            if (nameInput) nameInput.value = "";
            if (nickInput) nickInput.value = "";
            if (pinInput) pinInput.value = "";
            if (typeof AuthGate !== "undefined" && AuthGate.renderQuickAccounts) {
                AuthGate.renderQuickAccounts();
            }
        }
    }

    // ========================================================
    // AUTH GATE: AZOTA OS SIGN-IN & ACCESS CONTROL ENGINE
    // ========================================================
    const AuthGate = {
        SESSION_KEY: "azota_session_active_3d",
        FAIL_COUNT_KEY: "azota_auth_fail_count",
        LOCKOUT_UNTIL_KEY: "azota_auth_lockout_until",
        MAX_FAIL_ATTEMPTS: 5,
        LOCKOUT_DURATION_MS: 30000,
        lockoutInterval: null,

        getStorage: function(isSession = false) {
            try {
                if (isSession && typeof sessionStorage !== "undefined") return sessionStorage;
                if (!isSession && typeof localStorage !== "undefined") return localStorage;
            } catch (e) {}
            return null;
        },

        isAuthenticated: function() {
            this.checkLockout();
            let loggedIn = null;
            try {
                const ls = this.getStorage(false);
                const ss = this.getStorage(true);
                const currAccId = ls ? ls.getItem("azota_current_account_id") : null;
                // Extra shield: Admin cannot rely on localStorage alone
                if (currAccId === "acc_vanthua" || currAccId === "acc_admin") {
                    loggedIn = ss ? ss.getItem(this.SESSION_KEY) : null;
                    if (loggedIn !== "true" && ls) {
                        ls.removeItem(this.SESSION_KEY);
                        ls.removeItem("azota_auth_logged_in");
                        ls.setItem("azota_current_account_id", "acc_ngocbinh");
                    }
                } else {
                    loggedIn = (ls && ls.getItem(this.SESSION_KEY)) || (ss && ss.getItem(this.SESSION_KEY));
                }
            } catch (e) {}
            return loggedIn === "true";
        },

        init3DCard: function() {
            // Architectural Zinc flat login card: keep card crisp and rock-steady (no 3D hover tilt)
            const card = document.getElementById("loginCard3D");
            if (card) {
                card.style.transform = "";
            }
        },

        init: function() {
            this.init3DCard();
            this.renderQuickAccounts();
            this.checkLockout();

            if (this.isAuthenticated()) {
                this.hideLoginGate();
            } else {
                this.showLoginGate();
                // If user already clicked "ĐĂNG NHẬP" while scripts were still downloading, complete login immediately!
                if (window.__asetaPendingLogin) {
                    window.__asetaPendingLogin = false;
                    setTimeout(() => this.handleLoginSubmit(), 0);
                }
            }
        },

        showLoginGate: function() {
            this.init3DCard();
            const gate = document.getElementById("authGateView");
            if (gate) {
                gate.classList.remove("hidden", "opacity-0", "pointer-events-none");
                gate.style.cssText = "position: fixed !important; top: 0 !important; left: 0 !important; right: 0 !important; bottom: 0 !important; width: 100% !important; height: 100dvh !important; min-height: 100vh !important; z-index: 999999 !important; background-color: #09090b !important; display: flex !important; flex-direction: column !important; align-items: center !important; justify-content: safe center !important; overflow-y: auto !important; -webkit-overflow-scrolling: touch !important; opacity: 1 !important; visibility: visible !important; pointer-events: auto !important;";
            }
            const wrapper = document.getElementById("loginCardWrapper");
            if (wrapper) {
                wrapper.style.width = "100%";
                wrapper.style.maxWidth = "390px";
            }
            this.renderQuickAccounts();
            this.checkLockout();
        },

        hideLoginGate: function() {
            const gate = document.getElementById("authGateView");
            if (gate) {
                gate.classList.add("opacity-0", "pointer-events-none");
                // Override showLoginGate's !important inline styles immediately so fade-out starts on frame 1
                gate.style.setProperty("opacity", "0", "important");
                gate.style.setProperty("pointer-events", "none", "important");
                setTimeout(() => {
                    gate.classList.add("hidden");
                    gate.style.cssText = "display: none !important; visibility: hidden !important; pointer-events: none !important;";
                }, 260);
            }
        },

        checkLockout: function() {
            let lockoutUntil = 0;
            try {
                const ls = this.getStorage(false);
                if (ls) lockoutUntil = parseInt(ls.getItem(this.LOCKOUT_UNTIL_KEY) || "0", 10);
            } catch (e) {}

            const now = Date.now();
            const lockoutBox = document.getElementById("loginLockoutBox");
            const submitBtn = document.getElementById("loginSubmitBtn");

            if (lockoutUntil > now) {
                if (submitBtn) submitBtn.disabled = true;
                if (lockoutBox) lockoutBox.classList.remove("hidden");
                this.startLockoutCountdown(lockoutUntil);
                return true;
            } else {
                if (submitBtn) submitBtn.disabled = false;
                if (lockoutBox) lockoutBox.classList.add("hidden");
                clearInterval(this.lockoutInterval);
                return false;
            }
        },

        startLockoutCountdown: function(lockoutUntil) {
            clearInterval(this.lockoutInterval);
            const timerEl = document.getElementById("loginLockoutTimer");
            const barEl = document.getElementById("loginLockoutBar");

            const update = () => {
                const remaining = Math.max(0, Math.ceil((lockoutUntil - Date.now()) / 1000));
                if (timerEl) timerEl.textContent = `${remaining}s`;
                if (barEl) {
                    const pct = Math.max(0, Math.min(100, (remaining / (this.LOCKOUT_DURATION_MS / 1000)) * 100));
                    barEl.style.width = `${pct}%`;
                }

                if (remaining <= 0) {
                    clearInterval(this.lockoutInterval);
                    try {
                        const ls = this.getStorage(false);
                        if (ls) {
                            ls.removeItem(this.LOCKOUT_UNTIL_KEY);
                            ls.setItem(this.FAIL_COUNT_KEY, "0");
                        }
                    } catch (e) {}
                    this.checkLockout();
                    this.hideAlert();
                }
            };

            update();
            this.lockoutInterval = setInterval(update, 1000);
        },

        handleLoginSubmit: function(e) {
            if (e && e.preventDefault) e.preventDefault();
            if (this._isLoggingIn) return false;
            if (this.checkLockout()) return false;

            const uInput = document.getElementById("loginUsernameInput");
            const pInput = document.getElementById("loginPinInput");
            const remInput = document.getElementById("loginRememberMe");

            const username = (uInput && uInput.value.trim().replace(/^@/, '')) || "";
            const usernameCompact = username.replace(/\s+/g, "").toLowerCase();
            const pin = (pInput && pInput.value.trim()) || "";
            const remember = remInput ? (remInput.checked !== false) : true;

            if (!username) {
                this.showAlert("Vui lòng nhập Tên Đăng Nhập hoặc Biệt Danh (@username)!", "warning");
                if (uInput) uInput.focus();
                return false;
            }

            if (!pin) {
                this.showAlert("Vui lòng nhập Mã PIN hoặc Mật Khẩu!", "warning");
                if (pInput) pInput.focus();
                return false;
            }

            const stripDiacritics = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").replace(/\s+/g, "").toLowerCase();
            const usernameFold = stripDiacritics(username);

            const accounts = AccountManager.getAllAccounts();
            const matchedAcc = accounts.find(a =>
                (a.nickname && a.nickname.toLowerCase() === username.toLowerCase()) ||
                (a.nickname && a.nickname.toLowerCase() === usernameCompact) ||
                (a.nickname && stripDiacritics(a.nickname) === usernameFold) ||
                (a.name && a.name.toLowerCase() === username.toLowerCase()) ||
                (a.name && stripDiacritics(a.name) === usernameFold) ||
                (a.fullName && a.fullName.toLowerCase() === username.toLowerCase()) ||
                (a.fullName && stripDiacritics(a.fullName) === usernameFold) ||
                (a.id && a.id.toLowerCase() === username.toLowerCase())
            );

            if (!matchedAcc) {
                this.handleFailedAttempt(`Không tìm thấy tài khoản "@${username}". Nếu vừa được tạo tài khoản mới, hãy bấm tải lại trang (F5) rồi đăng nhập lại nhé!`);
                return false;
            }

            const finishLoginCheck = (pinOk) => {
                if (!pinOk) {
                    this.handleFailedAttempt(`Mật khẩu không chính xác cho tài khoản @${matchedAcc.nickname}!`);
                    return;
                }
                this.loginSuccess(matchedAcc, remember);
            };

            if (matchedAcc.pinHash) {
                AccountManager.verifyPin(matchedAcc, pin).then(finishLoginCheck).catch(() => finishLoginCheck(false));
                return false;
            }

            const pinOk = !matchedAcc.pin || (
                (window.AsetaSecurity && window.AsetaSecurity.constantTimeEqual)
                    ? window.AsetaSecurity.constantTimeEqual(pin.toUpperCase(), String(matchedAcc.pin).toUpperCase())
                    : (pin.toUpperCase() === String(matchedAcc.pin).toUpperCase())
            );
            finishLoginCheck(pinOk);
            return false;
        },

        handleFailedAttempt: function(errMsg) {
            let fails = 0;
            try {
                const ls = this.getStorage(false);
                if (ls) {
                    fails = parseInt(ls.getItem(this.FAIL_COUNT_KEY) || "0", 10) + 1;
                    ls.setItem(this.FAIL_COUNT_KEY, fails.toString());
                    if (fails >= this.MAX_FAIL_ATTEMPTS) {
                        const lockoutUntil = Date.now() + this.LOCKOUT_DURATION_MS;
                        ls.setItem(this.LOCKOUT_UNTIL_KEY, lockoutUntil.toString());
                    }
                }
            } catch (e) {}

            if (fails >= this.MAX_FAIL_ATTEMPTS) {
                this.checkLockout();
                this.showAlert(`Đã nhập sai ${fails} lần! Tạm khóa đăng nhập 30 giây để bảo vệ an toàn hệ thống.`, "error");
            } else {
                const remaining = this.MAX_FAIL_ATTEMPTS - fails;
                this.showAlert(`${errMsg} (Còn ${remaining} lần thử trước khi bị khóa)`, "error");
            }

            if (window.AudioHelper) window.AudioHelper.playIncorrect();
        },

        loginSuccess: function(account, remember = true) {
            try {
                const ls = this.getStorage(false);
                const ss = this.getStorage(true);
                if (ls) {
                    ls.setItem(this.FAIL_COUNT_KEY, "0");
                    ls.removeItem(this.LOCKOUT_UNTIL_KEY);
                }

                const isAccAdmin = (account.isAdmin === true || account.id === "acc_vanthua" || (account.nickname && account.nickname.toLowerCase() === "vanthua"));

                if (isAccAdmin) {
                    // CRITICAL SECURITY: Admin session is ONLY permitted in sessionStorage (current browser tab).
                    // NEVER persist Admin session across browser restarts or shared link opens via localStorage!
                    if (ss) ss.setItem(this.SESSION_KEY, "true");
                    if (ls) {
                        ls.removeItem(this.SESSION_KEY);
                        ls.removeItem("azota_auth_logged_in");
                    }
                } else {
                    if (remember) {
                        if (ls) ls.setItem(this.SESSION_KEY, "true");
                        if (ss) ss.removeItem(this.SESSION_KEY);
                    } else {
                        if (ss) ss.setItem(this.SESSION_KEY, "true");
                        if (ls) ls.removeItem(this.SESSION_KEY);
                    }
                }
            } catch (e) {}

            this._isLoggingIn = true;
            window.__asetaLoginCompleted = true;
            // Visual button loading state
            const spinner = document.getElementById("loginBtnSpinner");
            const btnText = document.getElementById("loginBtnText");
            if (spinner) spinner.classList.remove("hidden");
            if (btnText) btnText.textContent = "ĐANG VÀO...";

            setTimeout(() => {
                this._isLoggingIn = false;
                if (spinner) spinner.classList.add("hidden");
                if (btnText) btnText.textContent = "ĐĂNG NHẬP";

                // Switch to this account in AccountManager & sync profile (never rate-limit login)
                AccountManager.switchAccount(account.id, { bypassRateLimit: true });

                // Hide alert and login view
                this.hideAlert();
                this.hideLoginGate();

                // Always land on Dashboard first after login
                showView("dashboard", true);

                // Broadcast live online status to cloud presence rail
                if (window.AsetaOnlinePresence && typeof window.AsetaOnlinePresence.onLogin === "function") {
                    window.AsetaOnlinePresence.onLogin();
                }

                // Audio & confetti (respects user graphics setting)
                if (window.AudioHelper) {
                    if (window.AudioHelper.playSuccess) window.AudioHelper.playSuccess();
                    else if (window.AudioHelper.playPlip) window.AudioHelper.playPlip();
                }

                if (window.confetti && (!window.AsetaPerfEngine || window.AsetaPerfEngine.isEnabled("confetti"))) {
                    window.confetti({
                        particleCount: 50,
                        spread: 60,
                        origin: { y: 0.6 }
                    });
                }

                // Offer quick Graphics / Anti-Lag chooser right after login
                if (window.AsetaPerfEngine && typeof window.AsetaPerfEngine.openPostLoginPicker === "function") {
                    setTimeout(() => {
                        window.AsetaPerfEngine.openPostLoginPicker();
                    }, 180);
                }
            }, 60);

            SecurityGuard.showSecurityToast(`👋 Chào mừng ${account.name} (@${account.nickname}) đã đăng nhập thành công!`);
        },

        loginAsGuest: function() {
            this.showAlert("Chế độ khách đã tắt. Vui lòng đăng nhập bằng tài khoản được cấp!", "warning");
        },

        logout: function() {
            window.__asetaLoginCompleted = false;
            this._isLoggingIn = false;
            const prevAcc = (typeof AccountManager !== "undefined" && AccountManager.getCurrentAccount)
                ? AccountManager.getCurrentAccount()
                : null;
            if (window.AsetaOnlinePresence && typeof window.AsetaOnlinePresence.onLogout === "function") {
                try { window.AsetaOnlinePresence.onLogout(prevAcc); } catch (e) {}
            }
            try {
                const ls = this.getStorage(false);
                const ss = this.getStorage(true);
                if (ls) {
                    ls.removeItem(this.SESSION_KEY);
                    ls.removeItem("azota_auth_logged_in");
                }
                if (ss) {
                    ss.removeItem(this.SESSION_KEY);
                    ss.removeItem("azota_auth_logged_in");
                }
            } catch (e) {}

            const uInput = document.getElementById("loginUsernameInput");
            const pInput = document.getElementById("loginPinInput");
            if (uInput) uInput.value = "";
            if (pInput) pInput.value = "";

            if (typeof AzotaApp !== "undefined" && AzotaApp.closeUserProfileModal) {
                try { AzotaApp.closeUserProfileModal(); } catch(e) {}
            }

            this.showLoginGate();
            try { window.scrollTo({ top: 0, behavior: "instant" }); } catch(e) {}
            if (window.AudioHelper && window.AudioHelper.playClick) {
                try { window.AudioHelper.playClick(); } catch(e) {}
            }
            if (typeof SecurityGuard !== "undefined" && SecurityGuard.showSecurityToast) {
                try { SecurityGuard.showSecurityToast("🚪 Bạn đã đăng xuất an toàn khỏi Aseta."); } catch(e) {}
            }
        },

        fillAccount: function(nickname, pin) {
            const uInput = document.getElementById("loginUsernameInput");
            const pInput = document.getElementById("loginPinInput");
            if (uInput) uInput.value = nickname;
            if (pInput) pInput.value = pin;
            this.hideAlert();
            if (window.AudioHelper && window.AudioHelper.playPlip) {
                window.AudioHelper.playPlip();
            } else if (window.AudioHelper) {
                window.AudioHelper.playClick();
            }
        },

        renderQuickAccounts: function() {
            const container = document.getElementById("loginQuickAccountsList");
            if (!container) return;
            // Never leak PINs/passwords on the login card
            container.innerHTML = "";
        },

        showAlert: function(msg, type = "error") {
            const box = document.getElementById("loginAlertBox");
            const text = document.getElementById("loginAlertText");
            const icon = document.getElementById("loginAlertIcon");
            if (!box || !text) return;

            text.textContent = msg;
            box.classList.remove("hidden");
            if (type === "warning") {
                box.className = "mb-4 p-3 rounded-xl text-xs font-medium border flex items-center gap-2 bg-amber-500/15 border-amber-500/30 text-amber-300 relative z-10";
                if (icon) icon.textContent = "⚠️";
            } else {
                box.className = "mb-4 p-3 rounded-xl text-xs font-medium border flex items-center gap-2 bg-rose-500/15 border-rose-500/30 text-rose-300 animate-shake relative z-10";
                if (icon) icon.textContent = "✕";
            }
        },

        hideAlert: function() {
            const box = document.getElementById("loginAlertBox");
            if (box) box.classList.add("hidden");
        },

        togglePasswordVisibility: function() {
            const input = document.getElementById("loginPinInput");
            const btn = document.getElementById("loginTogglePinVisibility");
            const eyeIcon = document.getElementById("loginEyeIcon");
            if (!input) return;
            if (input.type === "password") {
                input.type = "text";
                if (eyeIcon) {
                    eyeIcon.innerHTML = '<path d="m15 18-.722-3.25"/><path d="M2 8a10.645 10.645 0 0 0 20 0"/><path d="m20 15-1.726-2.05"/><path d="m4 15 1.726-2.05"/><path d="m9 18 .722-3.25"/>';
                } else if (btn) {
                    btn.textContent = "🙈";
                }
            } else {
                input.type = "password";
                if (eyeIcon) {
                    eyeIcon.innerHTML = '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>';
                } else if (btn) {
                    btn.textContent = "👁️";
                }
            }
        },

        showPinHelp: function() {
            const accounts = AccountManager.getAllAccounts().filter(a => !a.isAdmin && a.nickname.toLowerCase() !== "vanthua");
            const names = accounts.map(a => `@${a.nickname} (${a.name})`).join('\n• ');
            AzotaModal.alert(`Danh sách tài khoản học sinh hợp lệ:\n• ${names}\n\nVui lòng nhập mật khẩu riêng đã được Admin (@VanThua) cấp!`, "Hướng Dẫn Đăng Nhập", "🔑");
        }
    };

    // Make globally accessible for inline HTML onclicks
    window.SecurityGuard = SecurityGuard;
    window.AuthGate = AuthGate;
    window.AccountManager = AccountManager;

    // HELPER: KIỂM TRA QUYỀN ADMIN (QUẢN TRỊ VIÊN) - BẢO MẬT TUYỆT ĐỐI
    function isCurrentUserAdmin() {
        try {
            // Must be authenticated in AuthGate
            if (typeof AuthGate !== "undefined" && typeof AuthGate.isAuthenticated === "function") {
                if (!AuthGate.isAuthenticated()) return false;
            }
            // Admin session MUST be active in sessionStorage (current browser tab/session)
            const isSessionActive = typeof sessionStorage !== "undefined" && sessionStorage.getItem("azota_session_active_3d") === "true";
            if (!isSessionActive) return false;

            const acc = AccountManager.getCurrentAccount();
            if (acc) {
                // Strict Admin: Only genuine VanThua Admin Account with isAdmin: true
                if (acc.isAdmin === true && (acc.id === "acc_vanthua" || (acc.nickname && acc.nickname.toLowerCase() === "vanthua"))) {
                    return true;
                }
                return false;
            }
        } catch(e) {}
        return false;
    }
    window.isCurrentUserAdmin = isCurrentUserAdmin;
    window.AuthGate.isCurrentUserAdmin = isCurrentUserAdmin;

    // USER PROFILE CONTROLLER
    const UserProfile = {
        get: function() {
            try {
                const raw = localStorage.getItem("azota_user_profile");
                if (raw) return JSON.parse(raw);
            } catch (e) {}
            return {
                id: "acc_ngocbinh",
                name: "Ngọc Bình",
                nickname: "NgocBinh",
                grade: "Lớp 11",
                role: "🎓 Học Sinh",
                goal: "Chinh phục điểm cao Học Kỳ 1",
                avatar: "🌟",
                isAdmin: false
            };
        },
        save: function(profile) {
            try {
                localStorage.setItem("azota_user_profile", JSON.stringify(profile));
            } catch (e) {}
            this.updateUI();
        },
        updateUI: function() {
            const p = this.get();
            const isAdmin = isCurrentUserAdmin();

            const nameEl = document.getElementById("userNameDisplay");
            const nickEl = document.getElementById("userNicknameDisplay");
            const avatarEl = document.getElementById("userAvatarPill");
            if (nameEl) nameEl.textContent = p.name || "Học Sinh Aseta";
            if (nickEl) nickEl.textContent = `@${p.nickname || "hocsinh11"} • ${p.grade || "Lớp 11"}`;
            if (avatarEl) avatarEl.textContent = p.avatar || "👦";

            const sideNameEl = document.getElementById("sidebarUserName");
            const sideNickEl = document.getElementById("sidebarUserHandle");
            const sideAvatarEl = document.getElementById("sidebarAvatarIcon");
            if (sideNameEl) sideNameEl.textContent = p.name || "Học Sinh Aseta";
            if (sideNickEl) sideNickEl.textContent = `@${p.nickname || "hocsinh11"}`;
            if (sideAvatarEl) sideAvatarEl.textContent = p.avatar || "👦";

            // CHỈ ADMIN MỚI CÓ BUTTON QUẢN LÝ TÀI KHOẢN TRÊN THANH SIDEBAR
            const accBtn = document.getElementById("sidebar-util-accounts");
            if (accBtn) {
                if (isAdmin) {
                    accBtn.classList.remove("hidden");
                    accBtn.style.removeProperty("display");
                } else {
                    accBtn.classList.add("hidden");
                    accBtn.style.setProperty("display", "none", "important");
                }
            }

            // User Account Pill trên Navbar — luôn bấm được cho cả Admin lẫn Học Sinh!
            const navAccountPill = document.getElementById("explorerUserAccountPill");
            if (navAccountPill) {
                navAccountPill.classList.add("cursor-pointer");
                if (isAdmin) {
                    navAccountPill.setAttribute("title", "Mở Trung Tâm Quản Trị (Admin) & Trang Cá Nhân");
                } else {
                    navAccountPill.setAttribute("title", "Bấm để mở & tùy chỉnh Trang Cá Nhân của bạn");
                }
            }
            if (window.AsetaSocialProfile && typeof window.AsetaSocialProfile.applyCurrentUserToNavbar === "function") {
                window.AsetaSocialProfile.applyCurrentUserToNavbar();
            }
        },
        openModal: function() {
            if (!isCurrentUserAdmin()) {
                const acc = AccountManager.getCurrentAccount();
                if (window.SecurityGuard && window.SecurityGuard.showSecurityToast) {
                    window.SecurityGuard.showSecurityToast(`👤 Bạn đang đăng nhập bằng tài khoản học sinh: ${acc ? acc.name : 'Minh Trí'} (@${acc ? acc.nickname : 'MinhTri'}). Chức năng Quản Trị Hệ Thống chỉ dành riêng cho Admin.`);
                }
                const modal = document.getElementById("userProfileModal");
                if (modal) {
                    modal.classList.add("hidden");
                    modal.style.setProperty("display", "none", "important");
                }
                return;
            }
            const modal = document.getElementById("userProfileModal");
            if (modal) {
                modal.style.removeProperty("display");
                modal.classList.remove("hidden");
            }
            AccountManager.switchTab("list");
        },
        handleProfileClick: function() {
            if (isCurrentUserAdmin()) {
                this.openModal();
            } else if (window.AsetaSocialProfile && typeof window.AsetaSocialProfile.open === "function") {
                window.AsetaSocialProfile.open();
            } else {
                const acc = AccountManager.getCurrentAccount();
                if (window.SecurityGuard && window.SecurityGuard.showSecurityToast) {
                    window.SecurityGuard.showSecurityToast(`👤 Tài khoản học sinh: ${acc ? acc.name : 'Minh Trí'} (@${acc ? acc.nickname : 'MinhTri'}) • Khối ${acc ? acc.grade : 'Lớp 11'}`);
                }
            }
        },
        openModalFields: function() {
            const p = this.get();
            selectedAvatar = p.avatar || "👑";
            const nameInput = document.getElementById("modalInputName");
            const nickInput = document.getElementById("modalInputNickname");
            const gradeInput = document.getElementById("modalInputGrade");
            const goalInput = document.getElementById("modalInputGoal");
            if (nameInput) nameInput.value = p.name || "";
            if (nickInput) nickInput.value = p.nickname || "";
            if (gradeInput) gradeInput.value = p.grade || "Lớp 11";
            if (goalInput) goalInput.value = p.goal || "";
            this.updateAvatarOptionUI();
        },
        closeModal: function() {
            const modal = document.getElementById("userProfileModal");
            if (modal) {
                modal.classList.add("hidden");
                modal.style.setProperty("display", "none", "important");
            }
        },
        updateAvatarOptionUI: function() {
            document.querySelectorAll(".avatar-opt-btn").forEach(btn => {
                const av = btn.getAttribute("data-avatar");
                if (av === selectedAvatar) {
                    btn.classList.add("border-sky-500", "scale-105");
                    btn.classList.remove("border-transparent");
                } else {
                    btn.classList.remove("border-sky-500", "scale-105");
                    btn.classList.add("border-transparent");
                }
            });
        },
        selectAvatar: function(av) {
            selectedAvatar = av;
            this.updateAvatarOptionUI();
            if (window.AudioHelper) window.AudioHelper.playClick();
        },
        saveFromModal: function() {
            if (!SecurityGuard.checkRateLimit("lưu hồ sơ")) return;

            const nameInput = document.getElementById("modalInputName");
            const nickInput = document.getElementById("modalInputNickname");
            const gradeInput = document.getElementById("modalInputGrade");
            const goalInput = document.getElementById("modalInputGoal");

            const name = SecurityGuard.sanitize((nameInput && nameInput.value.trim()) || "Học Sinh Aseta");
            const nick = SecurityGuard.sanitize((nickInput && nickInput.value.trim().replace(/^@/, '')) || "hocsinh11");
            const grade = SecurityGuard.sanitize((gradeInput && gradeInput.value) || "Lớp 11");
            const goal = SecurityGuard.sanitize((goalInput && goalInput.value.trim()) || "9.0+ Học Kỳ 1");

            this.save({
                name: name,
                nickname: nick,
                grade: grade,
                goal: goal,
                avatar: selectedAvatar || "👑"
            });

            // Also update in AccountManager list
            const accounts = AccountManager.getAllAccounts();
            const currId = AccountManager.getCurrentAccountId();
            const currAcc = accounts.find(a => a.id === currId);
            if (currAcc) {
                currAcc.name = name;
                currAcc.nickname = nick;
                currAcc.grade = grade;
                currAcc.goal = goal;
                currAcc.avatar = selectedAvatar || "👑";
                AccountManager.saveAccounts(accounts);
            }

            AccountManager.switchTab("list");
            SecurityGuard.showSecurityToast("💾 Đã lưu thay đổi hồ sơ thành công!");
            if (window.AudioHelper) window.AudioHelper.playSuccess();
        }
    };

    const SUBJECT_FOLDERS = [
        {
            id: "Tiếng Anh",
            title: "Tiếng Anh 11",
            abbr: "EN",
            grade: "11",
            icon: '<svg class="inline-block w-[1.2em] h-[1.2em] rounded-full overflow-hidden shrink-0 align-[-0.18em] ring-1 ring-white/15" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" fill="#012169"/><path d="M0 0L64 64M64 0L0 64" stroke="#FFF" stroke-width="11"/><path d="M0 0L64 64M64 0L0 64" stroke="#C8102E" stroke-width="6"/><path d="M32 0V64M0 32H64" stroke="#FFF" stroke-width="18"/><path d="M32 0V64M0 32H64" stroke="#C8102E" stroke-width="10"/></svg>',
            category: "tracnghiem",
            isLop11: true,
            folderBoxBg: "bg-blue-950/70 border border-blue-500/40 text-blue-400",
            badgeBg: "bg-blue-500 text-white",
            lineBg: "bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.7)]",
            progressTextColor: "text-blue-400 font-bold",
            defaultProgress: 100,
            defaultFiles: 3,
            defaultQuestions: 197,
            colorClass: "from-blue-600 to-indigo-600",
            bgLight: "bg-blue-500/10 text-blue-500 border-blue-500/20",
            description: "Trọn bộ 197 từ vựng Global Success 11 (Units 3, 4, 5) chia 9 chủ đề dễ học. Tích hợp Cô Khảo Bài FULL, Flashcard 3D & Trắc nghiệm.",
            tags: ["Global Success 11", "197 Từ • 9 Chủ Đề", "Units 3–4–5"]
        },
        {
            id: "Ngữ Văn",
            title: "Ngữ Văn 11",
            abbr: "NV",
            grade: "11",
            icon: "📖",
            category: "tracnghiem",
            isLop11: true,
            folderBoxBg: "bg-rose-950/70 border border-rose-500/40 text-rose-400",
            badgeBg: "bg-rose-500 text-white",
            lineBg: "bg-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.7)]",
            progressTextColor: "text-rose-400 font-bold",
            defaultProgress: 0,
            defaultFiles: 0,
            defaultQuestions: 0,
            colorClass: "from-rose-500 via-pink-600 to-red-600",
            bgLight: "bg-rose-500/10 text-rose-400 border-rose-500/20",
            description: "Đọc hiểu văn bản, nghị luận văn học, nghị luận xã hội & phân tích tác phẩm văn học 11.",
            tags: ["⭐ Tạm Thời Rỗng", "Đã Qua Cuối Kì", "Chờ Cập Nhật"]
        },
        {
            id: "Toán",
            title: "Toán 11",
            abbr: "TO",
            grade: "11",
            icon: "📐",
            category: "tracnghiem",
            isLop11: true,
            folderBoxBg: "bg-blue-950/70 border border-blue-500/40 text-blue-400",
            badgeBg: "bg-blue-600 text-white",
            lineBg: "bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.7)]",
            progressTextColor: "text-blue-400 font-bold",
            defaultProgress: 0,
            defaultFiles: 0,
            defaultQuestions: 0,
            colorClass: "from-blue-600 to-indigo-600",
            bgLight: "bg-blue-500/10 text-blue-400 border-blue-500/20",
            description: "Đại số & Giải tích, Hình học không gian 11.",
            tags: ["⭐ Tạm Thời Rỗng", "Đã Qua Cuối Kì", "Chờ Cập Nhật"]
        },
        {
            id: "Vật Lí",
            title: "Vật Lí 11",
            abbr: "VL",
            grade: "11",
            icon: "⚡",
            category: "tracnghiem",
            isLop11: true,
            folderBoxBg: "bg-amber-950/70 border border-amber-500/40 text-amber-400",
            badgeBg: "bg-amber-500 text-slate-950",
            lineBg: "bg-amber-400 shadow-[0_0_10px_rgba(245,158,11,0.7)]",
            progressTextColor: "text-amber-400 font-bold",
            defaultProgress: 0,
            defaultFiles: 0,
            defaultQuestions: 0,
            colorClass: "from-amber-500 to-orange-600",
            bgLight: "bg-amber-500/10 text-amber-500 border-amber-500/20",
            description: "Dao động điều hòa, Sóng cơ & sóng âm, Điện trường.",
            tags: ["⭐ Tạm Thời Rỗng", "Đã Qua Cuối Kì", "Chờ Cập Nhật"]
        },
        {
            id: "Địa Lí",
            title: "Địa Lí 11",
            abbr: "DL",
            grade: "11",
            icon: "🌍",
            category: "tracnghiem",
            isLop11: true,
            folderBoxBg: "bg-teal-950/70 border border-cyan-500/40 text-cyan-400",
            badgeBg: "bg-cyan-500 text-slate-950",
            lineBg: "bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.7)]",
            progressTextColor: "text-cyan-400 font-bold",
            defaultProgress: 100,
            defaultFiles: 5,
            defaultQuestions: 54,
            colorClass: "from-teal-500 via-cyan-600 to-blue-600",
            bgLight: "bg-cyan-500/10 text-cyan-400 border-cyan-500/20",
            description: "Đề cương ôn tập Cuối Kì I (2026–2027): EU & CHLB Đức, Đông Nam Á, ASEAN (52 câu TN + 2 câu Đúng/Sai).",
            tags: ["🔥 Cuối Kì I", "EU • ĐNA • ASEAN", "52 TN + Đ/S"]
        },
        {
            id: "Tin Học",
            title: "Tin Học 11",
            abbr: "TH",
            grade: "11",
            icon: "💻",
            category: "tracnghiem",
            isLop11: true,
            folderBoxBg: "bg-rose-950/70 border border-rose-500/40 text-rose-400",
            badgeBg: "bg-rose-500 text-white",
            lineBg: "bg-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.7)]",
            progressTextColor: "text-rose-400 font-bold",
            defaultProgress: 0,
            defaultFiles: 0,
            defaultQuestions: 0,
            colorClass: "from-rose-500 via-pink-600 to-purple-600",
            bgLight: "bg-rose-500/10 text-rose-500 border-rose-500/20",
            description: "Hệ điều hành, Kiến trúc máy tính & Lưu trữ đám mây.",
            tags: ["⭐ Tạm Thời Rỗng", "Đã Qua Cuối Kì", "Chờ Cập Nhật"]
        },
        {
            id: "Lịch Sử",
            title: "Lịch Sử 11",
            abbr: "LS",
            grade: "11",
            icon: "🏛️",
            category: "tracnghiem",
            isLop11: true,
            folderBoxBg: "bg-amber-950/70 border border-amber-500/40 text-amber-400",
            badgeBg: "bg-amber-500 text-slate-950",
            lineBg: "bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.7)]",
            progressTextColor: "text-amber-400 font-bold",
            defaultProgress: 0,
            defaultFiles: 0,
            defaultQuestions: 0,
            colorClass: "from-amber-500 to-orange-600",
            bgLight: "bg-amber-500/10 text-amber-500 border-amber-500/20",
            description: "Lịch sử thế giới cận hiện đại & Lịch sử Việt Nam.",
            tags: ["⭐ Tạm Thời Rỗng", "Đã Qua Cuối Kì", "Chờ Cập Nhật"]
        },
        {
            id: "GDKT&PL",
            title: "GDKT & PL 11",
            abbr: "PL",
            grade: "11",
            icon: "⚖️",
            category: "tracnghiem",
            isLop11: true,
            folderBoxBg: "bg-purple-950/70 border border-purple-500/40 text-purple-400",
            badgeBg: "bg-purple-500 text-white",
            lineBg: "bg-purple-500 shadow-[0_0_10px_rgba(168,85,247,0.7)]",
            progressTextColor: "text-purple-400 font-bold",
            defaultProgress: 0,
            defaultFiles: 0,
            defaultQuestions: 0,
            colorClass: "from-purple-600 to-fuchsia-600",
            bgLight: "bg-purple-500/10 text-purple-500 border-purple-500/20",
            description: "Giáo dục kinh tế & pháp luật 11.",
            tags: ["⭐ Tạm Thời Rỗng", "Đã Qua Cuối Kì", "Chờ Cập Nhật"]
        },
        {
            id: "GDQP&AN",
            title: "GDQP & AN 11",
            abbr: "QP",
            grade: "11",
            icon: "🛡️",
            category: "tracnghiem",
            isLop11: true,
            folderBoxBg: "bg-emerald-950/70 border border-emerald-500/40 text-emerald-400",
            badgeBg: "bg-emerald-500 text-slate-950",
            lineBg: "bg-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.7)]",
            progressTextColor: "text-emerald-400 font-bold",
            defaultProgress: 0,
            defaultFiles: 0,
            defaultQuestions: 0,
            colorClass: "from-emerald-600 to-teal-600",
            bgLight: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
            description: "Giáo dục quốc phòng & an ninh 11.",
            tags: ["⭐ Tạm Thời Rỗng", "Đã Qua Cuối Kì", "Chờ Cập Nhật"]
        },
        {
            id: "Hoc_Tu_Luan",
            title: "Học Tự Luận",
            abbr: "TL",
            grade: "Đa môn",
            icon: "📝",
            category: "tuluan",
            isLop11: true,
            folderBoxBg: "bg-emerald-950/70 border border-emerald-500/40 text-emerald-400",
            badgeBg: "bg-emerald-500 text-slate-950",
            lineBg: "bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.7)]",
            progressTextColor: "text-emerald-400 font-bold",
            defaultProgress: 100,
            defaultFiles: 1,
            defaultQuestions: 5,
            colorClass: "from-emerald-500 via-teal-600 to-green-600",
            bgLight: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
            description: "Thư mục riêng học Tự Luận 11: Môn Địa Lí 11 (5 câu CK1), Flashcard Mật Mã 10s, Active Recall & Chấm AI.",
            tags: ["📁 Môn Địa Lí 11", "🔥 5 Câu CK1", "Mật Mã 10s"]
        }
    ];

    function init() {
        loadSettings();
        applyTheme();
        UserProfile.updateUI();
        AccountManager.renderAccountsList();
        updateShuffleUI();
        loadExams();
        renderDashboardStats();
        setupEventListeners();
        checkInProgressExam();
        startLiveClock();
        
        // Initialize Authentication Gateway
        AuthGate.init();

        // Update sync timestamp in bottom status bar
        const now = new Date();
        const syncEl = document.getElementById("explorerSyncTime");
        if (syncEl) {
            const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
            syncEl.textContent = `Đã đồng bộ lúc ${timeStr}`;
        }
        
        // Start in Dashboard view by default (Dashboard is primary landing page)
        showView('dashboard', true);

        // Restore saved sidebar mode if set to expanded
        try {
            const savedSidebarMode = localStorage.getItem("azota_sidebar_mode");
            if (savedSidebarMode === "expanded") {
                const sidebar = document.getElementById("appSidebar");
                if (sidebar) sidebar.classList.add("sidebar-expanded");
            }
        } catch (e) {}

        if (window.AzotaDock) {
            window.AzotaDock.init();
        try {
            if (window.SolutionEngine && typeof window.SolutionEngine.syncFromCloud === "function") {
                window.SolutionEngine.syncFromCloud(false);
            }
        } catch(e) {}
            window.AzotaDock.setActiveApp("dashboard");
        }
    }

    function loadSettings() {
        try {
            appTheme = localStorage.getItem("azota_theme") || "dark";
            shuffleQuestions = localStorage.getItem("azota_shuffle_q") === "true";
            shuffleOptions = localStorage.getItem("azota_shuffle_opt") === "true";
        } catch (e) {
            appTheme = "dark";
        }
    }

    function applyTheme() {
        const html = document.documentElement;
        const themeBtn = document.getElementById("toggleThemeBtn");
        const body = document.body;

        if (appTheme === "dark") {
            html.classList.add("dark");
            body.classList.remove("text-slate-800");
            body.classList.add("text-slate-100");
            if (themeBtn) themeBtn.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>`;
        } else {
            html.classList.remove("dark");
            body.classList.remove("text-slate-100");
            body.classList.add("text-slate-800");
            if (themeBtn) themeBtn.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`;
        }

        localStorage.setItem("azota_theme", appTheme);
    }

    function toggleTheme() {
        appTheme = (appTheme === "dark") ? "light" : "dark";
        applyTheme();
        window.AudioHelper.playClick();
    }

    function toggleFullscreen() {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen().catch(() => {});
        } else {
            document.exitFullscreen().catch(() => {});
        }
    }

    function startLiveClock() {
        const clockEl = document.getElementById("osLiveClock");
        if (!clockEl) return;

        function updateTime() {
            const now = new Date();
            const days = ["CN", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
            const dayName = days[now.getDay()];
            const h = String(now.getHours()).padStart(2, '0');
            const m = String(now.getMinutes()).padStart(2, '0');
            const d = now.getDate();
            const mon = now.getMonth() + 1;
            clockEl.textContent = `${dayName}, ${d} Th${mon} • ${h}:${m}`;
        }

        updateTime();
        setInterval(updateTime, 1000);
    }

    function loadExams() {
        const initial = window.INITIAL_EXAMS || [];
        let custom = [];
        try {
            custom = JSON.parse(localStorage.getItem("azota_custom_exams") || "[]");
        } catch (e) {
            custom = [];
        }
        allExams = [...custom, ...initial];
    }

    function setupEventListeners() {
        const searchInput = document.getElementById("examSearchInput");
        if (searchInput) {
            searchInput.addEventListener("input", (e) => {
                currentFilter.search = e.target.value.trim().toLowerCase();
                renderExamGrid();
            });
        }

        const bankInput = document.getElementById("bankSearchInput");
        if (bankInput) {
            bankInput.addEventListener("input", () => {
                renderQuestionBank();
            });
        }

        const soundBtn = document.getElementById("toggleSoundBtn");
        if (soundBtn) {
            soundBtn.addEventListener("click", () => {
                const enabled = window.AudioHelper.toggleSound();
                soundBtn.innerHTML = enabled ? `<span>🔊</span> <span class="hidden sm:inline">Bật</span>` : `<span>🔇</span> <span class="hidden sm:inline">Tắt</span>`;
            });
        }

        // 2-way data binding for Kho Đề Thi inline preferences
        const prefQ = document.getElementById("prefShuffleQ");
        if (prefQ) {
            prefQ.addEventListener("change", (e) => {
                shuffleQuestions = e.target.checked;
                try { localStorage.setItem("azota_shuffle_q", shuffleQuestions); } catch (err) {}
                if (window.AudioHelper && window.AudioHelper.playPlip) window.AudioHelper.playPlip();
                updateShuffleUI();
            });
        }
        const prefOpt = document.getElementById("prefShuffleOpt");
        if (prefOpt) {
            prefOpt.addEventListener("change", (e) => {
                shuffleOptions = e.target.checked;
                try { localStorage.setItem("azota_shuffle_opt", shuffleOptions); } catch (err) {}
                if (window.AudioHelper && window.AudioHelper.playPlip) window.AudioHelper.playPlip();
                updateShuffleUI();
            });
        }
    }

    function checkInProgressExam() {
        const resumeBanner = document.getElementById("resumeExamBanner");
        if (!resumeBanner) return;
        const inProgress = window.ExamEngine ? window.ExamEngine.restoreInProgress() : null;
        if (inProgress && inProgress.exam) {
            resumeBanner.classList.remove("hidden");
            const titleEl = document.getElementById("resumeExamTitle");
            if (titleEl) {
                const totalQ = inProgress.questions ? inProgress.questions.length : 0;
                const currentNum = (typeof inProgress.currentIndex === 'number' ? inProgress.currentIndex : 0) + 1;
                titleEl.textContent = `${inProgress.exam.title} • Đang dừng ở Câu ${currentNum}/${totalQ}`;
            }
        } else {
            resumeBanner.classList.add("hidden");
        }
    }

    function resumeExam() {
        let resumed = false;
        try {
            if (window.ExamEngine && typeof window.ExamEngine.resumeExam === "function") {
                resumed = window.ExamEngine.resumeExam();
            }
        } catch(e) {
            console.error("[Aseta] Error calling ExamEngine.resumeExam:", e);
            resumed = false;
        }

        if (resumed) {
            showView("exam");
            const resumeBanner = document.getElementById("resumeExamBanner");
            if (resumeBanner) resumeBanner.classList.add("hidden");
            return;
        }

        // Fallback: if direct resume returned false, re-start with stored exam
        try {
            const inProgress = window.ExamEngine ? window.ExamEngine.restoreInProgress() : null;
            if (inProgress && inProgress.exam) {
                window.ExamEngine.startExam(inProgress.exam, inProgress.mode, {
                    layout: inProgress.layout,
                    duration: inProgress.totalDurationSeconds > 0 ? Math.round(inProgress.totalDurationSeconds / 60) : -1
                });
                showView("exam");
                const resumeBanner = document.getElementById("resumeExamBanner");
                if (resumeBanner) resumeBanner.classList.add("hidden");
            }
        } catch(err) {
            console.error("[Aseta] Fallback resume failed:", err);
        }
    }

    function discardInProgressExam() {
        if (window.AsetaStorage && window.AsetaStorage.clearInProgressExam) {
            window.AsetaStorage.clearInProgressExam();
        } else {
            localStorage.removeItem("azota_in_progress");
        }
        const resumeBanner = document.getElementById("resumeExamBanner");
        if (resumeBanner) resumeBanner.classList.add("hidden");
    }

    function updateActiveAppName(name) {
        activeAppName = name;
        const appLabel = document.getElementById("osActiveAppName");
        const windowTitle = document.getElementById("osWindowTitle");
        if (appLabel) appLabel.textContent = name;
        if (windowTitle) windowTitle.textContent = `Aseta — ${name}`;
        document.title = `${name} • Aseta`;
    }

    function toggleSidebar(forceState) {
        const sidebar = document.getElementById("appSidebar");
        const backdrop = document.getElementById("sidebarBackdrop");
        if (!sidebar) return;
        const isCurrentlyOpen = !sidebar.classList.contains("-translate-x-full");
        const shouldOpen = (typeof forceState === "boolean") ? forceState : !isCurrentlyOpen;
        if (shouldOpen) {
            sidebar.classList.remove("-translate-x-full");
            if (backdrop) backdrop.classList.remove("hidden");
        } else {
            sidebar.classList.add("-translate-x-full");
            if (backdrop) backdrop.classList.add("hidden");
        }
    }

    function toggleSidebarExpand(forceState) {
        const sidebar = document.getElementById("appSidebar");
        if (!sidebar) return;
        const willExpand = (typeof forceState === "boolean") ? forceState : !sidebar.classList.contains("sidebar-expanded");
        if (willExpand) {
            sidebar.classList.add("sidebar-expanded");
            try { localStorage.setItem("azota_sidebar_mode", "expanded"); } catch(e) {}
        } else {
            sidebar.classList.remove("sidebar-expanded");
            try { localStorage.setItem("azota_sidebar_mode", "collapsed"); } catch(e) {}
        }
    }

    let currentActiveViewId = "explorer";
    const viewHistoryStack = [];

    function goBack() {
        if (window.AudioHelper && window.AudioHelper.playTap) {
            window.AudioHelper.playTap();
        }
        while (viewHistoryStack.length > 0) {
            const prev = viewHistoryStack.pop();
            if (prev && prev !== currentActiveViewId) {
                showView(prev, true);
                return;
            }
        }
        // Smart default: if inside a utility sub-view, return to Utilities hub; else Dashboard
        const utilitySubs = ["solutions", "gradeCalc", "history", "notebook", "bank", "creator", "essay", "examSchedule"];
        if (utilitySubs.includes(currentActiveViewId)) {
            showView("utilities", true);
        } else {
            showView("dashboard", true);
        }
    }

    function getDashboardData() {
        const currAcc = AccountManager.getCurrentAccount();
        const user = {
            ...UserProfile.get(),
            id: currAcc ? currAcc.id : "acc_ngocbinh",
            name: (currAcc && currAcc.name) || UserProfile.get().name,
            nickname: (currAcc && currAcc.nickname) || UserProfile.get().nickname,
            grade: (currAcc && currAcc.grade) || UserProfile.get().grade,
            avatar: (currAcc && currAcc.avatar) || UserProfile.get().avatar,
            role: (currAcc && currAcc.role) || UserProfile.get().role,
            isAdmin: !!(currAcc && currAcc.isAdmin)
        };
        let leaderboard = [];
        try {
            const raw = getCompiledLeaderboardData();
            leaderboard = [...raw].sort((a, b) => {
                if ((b.points || 0) !== (a.points || 0)) return (b.points || 0) - (a.points || 0);
                if ((b.gpa || 0) !== (a.gpa || 0)) return (b.gpa || 0) - (a.gpa || 0);
                if ((b.doneCount || 0) !== (a.doneCount || 0)) return (b.doneCount || 0) - (a.doneCount || 0);
                return (a.name || "").localeCompare(b.name || "", "vi");
            }).map((st, idx) => ({
                ...st,
                rank: idx + 1
            }));
        } catch (e) {
            leaderboard = [];
        }
        const me = leaderboard.find(s => s.isCurrentUser) || {
            points: 0,
            doneCount: 0,
            gpa: 0,
            accuracy: 0,
            rank: 1
        };
        return {
            user: user,
            exp: me.points || 0,
            doneCount: me.doneCount || 0,
            gpa: me.gpa || 0,
            accuracy: me.accuracy || 0,
            rank: me.rank || 1,
            leaderboard: leaderboard
        };
    }

    function updateMobileDockActive(dockKey) {
        document.querySelectorAll(".mobile-dock-btn").forEach(btn => btn.classList.remove("active"));
        const targetBtn = document.getElementById(`mobile-dock-${dockKey}`);
        if (targetBtn) {
            targetBtn.classList.add("active");
        } else {
            const utilBtn = document.getElementById("mobile-dock-utilities") || document.getElementById("mobile-dock-root");
            if (utilBtn) utilBtn.classList.add("active");
        }
    }

    function updateSidebarActive(targetKey) {
        document.querySelectorAll(".nav-item-modern").forEach(item => {
            item.classList.remove("nav-item-active", "liquid-active", "liquid-active-amber");
        });
        let el = document.getElementById(targetKey);
        if (!el) {
            if (targetKey && targetKey.startsWith("sidebar-folder-") && targetKey !== "sidebar-folder-leaderboard" && targetKey !== "sidebar-folder-Hoc_Tu_Luan") {
                el = document.getElementById("sidebar-folder-root");
            } else {
                el = document.getElementById("sidebar-nav-utilities") || document.getElementById("sidebar-folder-root");
            }
        }
        if (el) {
            el.classList.add("nav-item-active");
        }

        // Synchronize Mobile Bottom Dock (Compact 4-item hub)
        if (targetKey === "sidebar-folder-root" || (el && el.id === "sidebar-folder-root")) {
            updateMobileDockActive("root");
        } else if (targetKey === "sidebar-nav-dashboard") {
            updateMobileDockActive("dashboard");
        } else if (targetKey === "sidebar-nav-exam-schedule") {
            updateMobileDockActive("examSchedule");
        } else {
            updateMobileDockActive("utilities");
        }
    }

    function showView(viewId, isBackNav = false) {
        // Auto-close any open full-screen modals or popovers so Click #1 on navigation ALWAYS shows the target view cleanly
        try { if (window.VocabHub && typeof window.VocabHub.close === "function") window.VocabHub.close(); } catch (_) {}
        try { if (window.TimetableEngine && typeof window.TimetableEngine.closeImageModal === "function") window.TimetableEngine.closeImageModal(); } catch (_) {}
        try { if (window.SchoolNewsEngine && typeof window.SchoolNewsEngine.closeModal === "function") window.SchoolNewsEngine.closeModal(); } catch (_) {}
        try { if (window.Class11A7JournalEngine && typeof window.Class11A7JournalEngine.closeModal === "function") window.Class11A7JournalEngine.closeModal(); } catch (_) {}
        try { if (window.AsetaPerfEngine && typeof window.AsetaPerfEngine.closeSettingsModal === "function") window.AsetaPerfEngine.closeSettingsModal(); } catch (_) {}
        try { if (window.AsetaSocialProfile && typeof window.AsetaSocialProfile.close === "function") window.AsetaSocialProfile.close(); } catch (_) {}
        try { if (window.AsetaOnlinePresence && typeof window.AsetaOnlinePresence.togglePopover === "function") window.AsetaOnlinePresence.togglePopover(false); } catch (_) {}
        try { if (window.CorbelUI && typeof window.CorbelUI.togglePalettePopover === "function") window.CorbelUI.togglePalettePopover(false); } catch (_) {}
        try { closeExamLaunchConfig(); } catch (_) {}

        if (!isBackNav && currentActiveViewId && currentActiveViewId !== viewId && viewId !== "home") {
            viewHistoryStack.push(currentActiveViewId);
            if (viewHistoryStack.length > 20) viewHistoryStack.shift();
        }
        if (viewId !== "home") {
            currentActiveViewId = viewId;
        }

        const views = ["explorerView", "homeView", "dashboardView", "utilitiesView", "examScheduleView", "examView", "essayView", "resultView", "notebookView", "creatorView", "bankView", "historyView", "leaderboardView", "solutionsView", "gradeCalcView"];
        views.forEach(v => {
            const el = document.getElementById(v);
            if (el) {
                el.classList.add("hidden");
                el.classList.remove("view-animated");
            }
        });

        const activeEl = document.getElementById(viewId + "View");
        if (activeEl) {
            window.scrollTo(0, 0);
            activeEl.classList.remove("hidden");
            activeEl.classList.remove("smooth-fade-view");
            void activeEl.offsetWidth;
            activeEl.classList.add("smooth-fade-view");
        }

        if (window.AzotaDock) {
            window.AzotaDock.setActiveApp(viewId);
        }

        if (window.AsetaOnlinePresence && typeof window.AsetaOnlinePresence.updateActivity === "function") {
            window.AsetaOnlinePresence.updateActivity(viewId);
        }

        // Auto close mobile drawer on navigation
        toggleSidebar(false);

        if (viewId === "explorer") {
            updateActiveAppName("Kho Đề & Môn Học");
            updateSidebarActive("sidebar-folder-root");
            renderFileExplorer();
            checkInProgressExam();
        } else if (viewId === "dashboard") {
            updateActiveAppName("Dashboard — Tổng Quan & BXH");
            updateSidebarActive("sidebar-nav-dashboard");
            if (window.DashboardHubEngine && typeof window.DashboardHubEngine.renderDashboard === "function") {
                window.DashboardHubEngine.renderDashboard("dashboardHubContainer");
            }
        } else if (viewId === "utilities") {
            updateActiveAppName("Chức Năng & Tiện Ích");
            updateSidebarActive("sidebar-nav-utilities");
            if (window.DashboardHubEngine && typeof window.DashboardHubEngine.renderUtilities === "function") {
                window.DashboardHubEngine.renderUtilities("utilitiesHubContainer");
            }
        } else if (viewId === "examSchedule") {
            updateActiveAppName("Lịch Thi & Đề Cương Cuối HK1");
            updateSidebarActive("sidebar-nav-exam-schedule");
            if (window.ExamScheduleEngine && typeof window.ExamScheduleEngine.render === "function") {
                window.ExamScheduleEngine.render("examScheduleContainer");
            }
        } else if (viewId === "home") {
            openFileExplorer('root');
            return;
        } else if (viewId === "solutions") {
            updateActiveAppName("Kho Lời Giải & Bài Mẫu Chi Tiết");
            updateSidebarActive("sidebar-nav-utilities");
            if (window.SolutionEngine) {
                if (typeof window.SolutionEngine.syncFromCloud === "function") {
                    window.SolutionEngine.syncFromCloud(true);
                } else if (typeof window.SolutionEngine.render === "function") {
                    window.SolutionEngine.render();
                }
            }
        } else if (viewId === "gradeCalc") {
            updateActiveAppName("Tính Điểm & Xếp Loại THPT (TT 22)");
            updateSidebarActive("sidebar-nav-utilities");
            if (window.GradeCalcEngine && typeof window.GradeCalcEngine.render === "function") {
                window.GradeCalcEngine.render("gradeCalcContainer");
            }
        } else if (viewId === "essay") {
            updateActiveAppName("Học Tự Luận Siêu Tốc — Môn Địa");
            updateSidebarActive("sidebar-nav-utilities");
            if (window.EssayEngine) window.EssayEngine.render();
        } else if (viewId === "notebook") {
            updateActiveAppName("Câu Cần Ghi Nhớ");
            updateSidebarActive("sidebar-nav-utilities");
            renderMistakeNotebook();
        } else if (viewId === "bank") {
            updateActiveAppName("Tra Cứu Ngân Hàng Câu Hỏi");
            updateSidebarActive("sidebar-nav-utilities");
            renderQuestionBank();
        } else if (viewId === "creator") {
            updateActiveAppName("Trình Tạo Đề Nhanh AI");
            updateSidebarActive("sidebar-nav-utilities");
        } else if (viewId === "history") {
            updateActiveAppName("Lịch Sử Khảo Thí");
            updateSidebarActive("sidebar-nav-utilities");
            renderExamHistory();
        } else if (viewId === "leaderboard") {
            showView("dashboard", true);
            return;
        } else if (viewId === "exam") {
            updateActiveAppName("Phòng Khảo Thí Trực Tuyến");
        } else if (viewId === "result") {
            updateActiveAppName("Báo Cáo Điểm Số");
        }
    }

    function openEssayStudy(examId = "dia-11-ck1-tu-luan", initialSubMode = null) {
        let exam = allExams.find(e => e.id === examId);
        if (!exam) {
            exam = (window.INITIAL_EXAMS || []).find(e => e.id === examId) || allExams[0];
        }
        if (window.EssayEngine) {
            window.EssayEngine.init(exam);
            if (initialSubMode) {
                window.EssayEngine.setSubMode(initialSubMode);
            }
        }
        if (window.AzotaDock) {
            window.AzotaDock.setActiveApp("explorer");
        }
        window.AudioHelper.playClick();
        showView("essay");
    }

    // ==========================================
    // FILE EXPLORER IMPLEMENTATION
    // ==========================================
    function openFileExplorer(folderName = 'root') {
        const aliasMap = {
            'anh-11': 'Tiếng Anh',
            'ta-11': 'Tiếng Anh',
            'tieng-anh': 'Tiếng Anh',
            'van-11': 'Ngữ Văn',
            'th-11': 'Tin Học',
            'su-11': 'Lịch Sử',
            'ls-11': 'Lịch Sử',
            'dia-11': 'Địa Lí',
            'gdktpl-11': 'GDKT&PL',
            'gdkt-11': 'GDKT&PL',
            'toan-11': 'Toán',
            'ly-11': 'Vật Lí',
            'tuluan': 'Hoc_Tu_Luan'
        };
        if (aliasMap[folderName]) {
            folderName = aliasMap[folderName];
        }
        currentExplorerFolder = folderName || 'root';
        explorerKeyword = '';
        const searchInput = document.getElementById("explorerSearchInput");
        if (searchInput) searchInput.value = '';

        if (window.AzotaDock) {
            window.AzotaDock.bounceItem("explorer");
            window.AzotaDock.setActiveApp("explorer");
        }
        window.AudioHelper.playClick();
        showView("explorer");
    }

    function goBackExplorer() {
        window.AudioHelper.playClick();
        openFileExplorer('root');
    }

    function handleExplorerSearch(kw) {
        explorerKeyword = (kw || '').trim().toLowerCase();
        renderFileExplorer();
    }

    function expandSearch() {
        const dock = document.getElementById("expandingSearchDock");
        const input = document.getElementById("explorerSearchInput");
        if (dock) {
            dock.classList.add("is-expanded");
        }
        if (input) {
            setTimeout(() => {
                input.focus();
                input.select();
            }, 60);
        }
        if (window.AudioHelper && window.AudioHelper.playPlip) {
            window.AudioHelper.playPlip();
        }
    }

    function collapseSearch() {
        const dock = document.getElementById("expandingSearchDock");
        const input = document.getElementById("explorerSearchInput");
        if (dock) {
            dock.classList.remove("is-expanded");
        }
        if (input) {
            input.value = "";
            handleExplorerSearch("");
        }
        if (window.AudioHelper && window.AudioHelper.playPlip) {
            window.AudioHelper.playPlip();
        }
    }

    function setExplorerLayout(layout) {
        explorerLayout = layout;
        const gridBtn = document.getElementById("explorerGridBtn");
        const listBtn = document.getElementById("explorerListBtn");
        if (gridBtn && listBtn) {
            const activeClass = "cb-seg-btn is-active !px-2.5 !h-7 flex items-center justify-center";
            const inactiveClass = "cb-seg-btn !px-2.5 !h-7 flex items-center justify-center";
            if (layout === 'grid') {
                gridBtn.className = activeClass;
                listBtn.className = inactiveClass;
            } else {
                listBtn.className = activeClass;
                gridBtn.className = inactiveClass;
            }
        }
        renderFileExplorer();
    }

    // ==========================================
    // 3D GLASS FOLDERS (Kho Đề & Môn Học Chính)
    // ==========================================
    const GLASS_FOLDER_SUBJECTS = [
        {
            id: "ta-11",
            subjectName: "Tiếng Anh",
            title: "Tiếng Anh 11",
            meta: "3 đề • 197 từ vựng Units 3, 4, 5 (9 chủ đề)",
            category: "tracnghiem",
            art: "glacier",
            sheets: [
                { id: "ta-gs11-unit3-vocab", name: "Unit 3: Cities of the Future", meta: "48 câu • 35p", art: "aurora" },
                { id: "ta-gs11-unit4-vocab", name: "Unit 4: ASEAN and Viet Nam", meta: "68 câu • 45p", art: "glacier" },
                { id: "ta-gs11-unit5-vocab", name: "Unit 5: Global Warming", meta: "81 câu • 50p", art: "ember" }
            ]
        },
        {
            id: "van-11",
            subjectName: "Ngữ Văn",
            title: "Ngữ Văn 11",
            meta: "0 đề • Tạm thời rỗng",
            category: "tracnghiem",
            art: "dusk",
            sheets: [
                { id: "van-11-coming", name: "Chưa có đề thi", meta: "Đã qua cuối kì", art: "dusk", isEmpty: true },
                { id: "van-11-coming-2", name: "Tạm thời rỗng", meta: "Chờ cập nhật", lines: true, isEmpty: true }
            ]
        },
        {
            id: "toan-11",
            subjectName: "Toán",
            title: "Toán 11",
            meta: "0 đề • Tạm thời rỗng",
            category: "tracnghiem",
            art: "aurora",
            sheets: [
                { id: "toan-11-coming", name: "Chưa có đề thi", meta: "Đã qua cuối kì", art: "aurora", isEmpty: true },
                { id: "toan-11-coming-2", name: "Tạm thời rỗng", meta: "Chờ cập nhật", lines: true, isEmpty: true }
            ]
        },
        {
            id: "ly-11",
            subjectName: "Vật Lí",
            title: "Vật Lí 11",
            meta: "0 đề • Tạm thời rỗng",
            category: "tracnghiem",
            art: "ember",
            sheets: [
                { id: "ly-11-coming", name: "Chưa có đề thi", meta: "Đã qua cuối kì", art: "ember", isEmpty: true },
                { id: "ly-11-coming-2", name: "Tạm thời rỗng", meta: "Chờ cập nhật", lines: true, isEmpty: true }
            ]
        },
        {
            id: "dia-11",
            subjectName: "Địa Lí",
            title: "Địa Lí 11",
            meta: "🔥 Đề cương CK1 • 52 TN + 2 Đ/S",
            category: "tracnghiem",
            art: "aurora",
            sheets: [
                { id: "dia-11-ck1-full", name: "Trọn Bộ CK1 (52 TN + 2 Đ/S)", meta: "54 câu • 45p", art: "aurora" },
                { id: "dia-11-ck1-dna", name: "Phần C: Khu Vực Đông Nam Á", meta: "26 câu • 25p", art: "glacier" },
                { id: "dia-11-ck1-asean", name: "Phần D: ASEAN (Câu 36–52)", meta: "17 câu • 20p", art: "verdant" }
            ]
        },
        {
            id: "th-11",
            subjectName: "Tin Học",
            title: "Tin Học 11",
            meta: "9 đề • 100 câu Ôn Thi CK1 (Bài 10–13 + 20 CSDL)",
            category: "tracnghiem",
            art: "ember",
            sheets: [
                { id: "th-11-ck1-full", name: "Trọn Bộ 100 Câu CK1", meta: "100 câu • 60p", art: "ember" },
                { id: "th-11-ck1-csdl", name: "Thực Hành 20 CSDL (80–100)", meta: "21 câu • 20p", art: "aurora" },
                { id: "th-11-ck1-bai10", name: "Bài 10: Lưu Trữ Dữ Liệu", meta: "20 câu • 15p", art: "glacier" }
            ]
        },
        {
            id: "ls-11",
            subjectName: "Lịch Sử",
            title: "Lịch Sử 11",
            meta: "0 đề • Tạm thời rỗng",
            category: "tracnghiem",
            art: "dusk",
            sheets: [
                { id: "ls-11-coming", name: "Chưa có đề thi", meta: "Đã qua cuối kì", art: "dusk", isEmpty: true },
                { id: "ls-11-coming-2", name: "Tạm thời rỗng", meta: "Chờ cập nhật", lines: true, isEmpty: true }
            ]
        },
        {
            id: "gdkt-11",
            subjectName: "GDKT&PL",
            title: "GDKT & PL 11",
            meta: "0 đề • Tạm thời rỗng",
            category: "tracnghiem",
            art: "dusk",
            sheets: [
                { id: "gdkt-11-coming", name: "Chưa có đề thi", meta: "Đã qua cuối kì", art: "dusk", isEmpty: true },
                { id: "gdkt-11-coming-2", name: "Tạm thời rỗng", meta: "Chờ cập nhật", lines: true, isEmpty: true }
            ]
        },
        {
            id: "gdqp-11",
            subjectName: "GDQP&AN",
            title: "GDQP & AN 11",
            meta: "0 đề • Tạm thời rỗng",
            category: "tracnghiem",
            art: "verdant",
            sheets: [
                { id: "gdqp-11-coming", name: "Chưa có đề thi", meta: "Đã qua cuối kì", art: "verdant", isEmpty: true },
                { id: "gdqp-11-coming-2", name: "Tạm thời rỗng", meta: "Chờ cập nhật", lines: true, isEmpty: true }
            ]
        },
        {
            id: "tuluan",
            subjectName: "Hoc_Tu_Luan",
            title: "Học Tự Luận",
            meta: "📁 1 thư mục môn • Địa Lí 11 (5 câu CK1)",
            category: "tuluan",
            art: "verdant",
            sheets: [
                { id: "dia-11-ck1-tu-luan", name: "📁 Địa Lí 11: 5 Câu Tự Luận CK1", meta: "5 câu • Mật mã 10s", art: "verdant", isEssay: true }
            ]
        }
    ];

    function attachGlassFolderEvents(folderEl) {
        let raf = 0;
        let px = 0;
        let py = 0;
        const write = () => {
            raf = 0;
            folderEl.style.setProperty("--gf-px", px.toFixed(3));
            folderEl.style.setProperty("--gf-py", py.toFixed(3));
        };
        folderEl.addEventListener("pointermove", (e) => {
            if (e.pointerType === "touch") return;
            if (window.AsetaPerfEngine && !window.AsetaPerfEngine.isEnabled("tilt3d")) return;
            const r = folderEl.getBoundingClientRect();
            px = ((e.clientX - r.left) / r.width) * 2 - 1;
            py = ((e.clientY - r.top) / r.height) * 2 - 1;
            if (!raf) raf = requestAnimationFrame(write);
        });
        folderEl.addEventListener("pointerleave", () => {
            px = 0;
            py = 0;
            if (!raf) raf = requestAnimationFrame(write);
        });
    }

    function buildGlassFolderCard(subjectData) {
        const { id, title, meta, sheets } = subjectData;
        const folder = document.createElement("div");
        folder.className = "cb-pane cb-subj-card group w-full p-5 flex flex-col justify-between gap-4 cursor-pointer";
        folder.onclick = () => handleGlassFolderClick(id);

        const realSheets = (sheets || []).filter(sh => !sh.isEmpty).slice(0, 2);
        const quickPillsHtml = realSheets.length > 0
            ? `<div class="flex flex-wrap gap-1.5 pt-2 border-t border-[var(--cb-line)]">
                ${realSheets.map(sheet => `
                    <button type="button"
                            onclick="event.stopPropagation(); ${sheet.isEssay ? ('AzotaApp.openEssayStudy(\'' + sheet.id + '\')') : ('AzotaApp.startExam(\'' + sheet.id + '\', \'practice\')')};"
                            class="text-[11px] font-semibold px-2.5 py-1 rounded-full cb-well cb-muted hover:text-[var(--cb-text)] transition-colors truncate max-w-full cursor-pointer"
                            title="Mở nhanh: ${sheet.name}">
                        ${sheet.name}
                    </button>
                `).join("")}
               </div>`
            : `<div class="pt-2 border-t border-[var(--cb-line)] text-[11px] cb-faint">Đang cập nhật thêm đề thi</div>`;

        folder.innerHTML = `
            <div class="flex items-start justify-between gap-3">
                <span class="w-10 h-10 rounded-xl cb-well flex items-center justify-center text-[var(--cb-text)] group-hover:scale-105 transition-transform shrink-0">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2"/></svg>
                </span>
                <span class="w-8 h-8 rounded-full cb-well flex items-center justify-center cb-faint group-hover:text-[var(--cb-text)] group-hover:translate-x-0.5 transition-all shrink-0">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
                </span>
            </div>
            <div>
                <h4 class="text-[15.5px] font-bold text-[var(--cb-text)] tracking-tight leading-snug">${title}</h4>
                <p class="text-xs cb-faint mt-1 font-mono">${meta}</p>
            </div>
            ${quickPillsHtml}
        `;
        return folder;
    }

    function handleGlassFolderClick(folderId) {
        if (window.AudioHelper && window.AudioHelper.playPlip) {
            window.AudioHelper.playPlip();
        } else if (window.AudioHelper && window.AudioHelper.playClick) {
            window.AudioHelper.playClick();
        }
        const item = GLASS_FOLDER_SUBJECTS.find(s => s.id === folderId);
        if (!item) return;

        if (item.subjectName === "Hoc_Tu_Luan" || item.id === "tuluan") {
            openFileExplorer("Hoc_Tu_Luan");
            return;
        }

        openFileExplorer(item.subjectName);
    }


    function renderFileExplorer() {
        const crumbEl = document.getElementById("explorerCurrentCrumb");
        const crumbBadge = document.getElementById("explorerCrumbBadge");
        const contentArea = document.getElementById("explorerContentArea");
        if (!contentArea) return;

        // Update sidebar highlight with Modernize & Liquid Glass styles
        document.querySelectorAll("[id^='sidebar-folder-']").forEach(el => {
            el.classList.remove("nav-item-active", "liquid-active", "liquid-active-amber", "bg-sky-500/15", "text-sky-500", "font-black", "bg-amber-500/20", "text-amber-400");
        });
        const currentSidebarItem = document.getElementById(`sidebar-folder-${currentExplorerFolder}`);
        if (currentSidebarItem) {
            if (currentExplorerFolder === 'leaderboard') {
                currentSidebarItem.classList.add("liquid-active-amber");
            } else {
                currentSidebarItem.classList.add("nav-item-active");
            }
        }
        updateMobileDockActive(currentExplorerFolder);

        const toolbarEl = document.getElementById("explorerToolbar");
        if (toolbarEl) {
            if (currentExplorerFolder === 'timetable') {
                toolbarEl.classList.add("hidden");
            } else {
                toolbarEl.classList.remove("hidden");
            }
        }

        const backBtn = document.getElementById("explorerBackBtn");
        if (backBtn) {
            if (currentExplorerFolder === 'root') {
                backBtn.classList.add("hidden");
            } else {
                backBtn.classList.remove("hidden");
            }
        }

        if (currentExplorerFolder === 'root') {
            if (crumbEl) crumbEl.textContent = "Thư Mục Môn Học";
            if (crumbBadge) {
                crumbBadge.textContent = `${GLASS_FOLDER_SUBJECTS.length} môn`;
                crumbBadge.className = "px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/15 text-sky-400 border border-sky-500/20";
            }
            renderExplorerRootFolders(contentArea);
        } else if (currentExplorerFolder === 'timetable') {
            updateActiveAppName("Thời Khóa Biểu & Balo 11A7");
            if (crumbEl) crumbEl.textContent = "Thời Khóa Biểu";
            if (crumbBadge) {
                crumbBadge.textContent = "11A7";
                crumbBadge.className = "px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/20 text-sky-400 border border-sky-500/30";
            }
            renderExplorerTimetable(contentArea);
        } else if (currentExplorerFolder === 'Hoc_Tu_Luan' || currentExplorerFolder === 'Học Tự Luận') {
            updateActiveAppName("Học Tự Luận — Thư Mục Môn Địa Lí");
            if (crumbEl) crumbEl.textContent = "Học Tự Luận";
            if (crumbBadge) {
                crumbBadge.textContent = "1 thư mục • 5 câu CK1";
                crumbBadge.className = "px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-500 dark:text-emerald-400 border border-emerald-500/30";
            }
            renderExplorerHocTuLuan(contentArea);
        } else if (currentExplorerFolder === 'leaderboard') {
            if (crumbEl) crumbEl.textContent = "Bảng Xếp Hạng & Đua Top";
            if (crumbBadge) {
                crumbBadge.textContent = "Top 10 🔥";
                crumbBadge.className = "px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30";
            }
            renderExplorerLeaderboard(contentArea);
        } else {
            if (crumbEl) crumbEl.textContent = currentExplorerFolder;
            if (crumbBadge) {
                crumbBadge.textContent = "Chi tiết";
                crumbBadge.className = "px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-500/15 text-teal-400 border border-teal-500/20";
            }
            renderExplorerSubjectFiles(contentArea, currentExplorerFolder);
        }
    }

    function toggleSubjectTree(e) {
        if (e && e.stopPropagation) e.stopPropagation();
        const subTree = document.getElementById("sidebarSubjectsSubTree");
        const arrow = document.getElementById("subjectTreeArrow");
        if (!subTree) return;

        isSubjectTreeCollapsed = !isSubjectTreeCollapsed;
        if (isSubjectTreeCollapsed) {
            subTree.style.maxHeight = "0px";
            subTree.style.opacity = "0";
            subTree.style.pointerEvents = "none";
            if (arrow) arrow.style.transform = "rotate(-90deg)";
        } else {
            subTree.style.maxHeight = "500px";
            subTree.style.opacity = "1";
            subTree.style.pointerEvents = "auto";
            if (arrow) arrow.style.transform = "rotate(0deg)";
        }
        if (window.AudioHelper && window.AudioHelper.playPlip) {
            window.AudioHelper.playPlip();
        } else if (window.AudioHelper) {
            window.AudioHelper.playClick();
        }
    }

    function openTimetable() {
        currentExplorerFolder = 'timetable';
        explorerKeyword = '';
        const searchInput = document.getElementById("explorerSearchInput");
        if (searchInput) searchInput.value = '';

        if (window.AzotaDock) {
            window.AzotaDock.bounceItem("explorer");
            window.AzotaDock.setActiveApp("explorer");
        }
        if (window.AudioHelper && window.AudioHelper.playPlip) {
            window.AudioHelper.playPlip();
        } else if (window.AudioHelper) {
            window.AudioHelper.playClick();
        }
        showView("explorer");
        renderFileExplorer();
    }

    function openLeaderboard() {
        showView("dashboard");
    }

    function refreshLeaderboard() {
        if (window.AudioHelper) window.AudioHelper.playSuccess();
        renderFileExplorer();
    }

    function toggleSidebarMainFolders() {
        const list = document.getElementById("sidebarMainFoldersList");
        const arrow = document.getElementById("sidebarFolderArrow");
        if (!list) return;

        isSidebarMainFoldersCollapsed = !isSidebarMainFoldersCollapsed;
        if (isSidebarMainFoldersCollapsed) {
            list.style.maxHeight = "0px";
            list.style.opacity = "0";
            list.style.pointerEvents = "none";
            if (arrow) arrow.style.transform = "rotate(-90deg)";
        } else {
            list.style.maxHeight = "1200px";
            list.style.opacity = "1";
            list.style.pointerEvents = "auto";
            if (arrow) arrow.style.transform = "rotate(0deg)";
        }
        if (window.AudioHelper && window.AudioHelper.playPlip) {
            window.AudioHelper.playPlip();
        } else if (window.AudioHelper) {
            window.AudioHelper.playClick();
        }
    }

    function setExplorerCategoryFilter(category) {
        currentExplorerCategory = category || 'all';
        document.querySelectorAll(".explorer-cat-btn").forEach(btn => {
            const cat = btn.getAttribute("data-cat");
            if (cat === currentExplorerCategory) {
                btn.className = "explorer-cat-btn active-cat px-3.5 py-1.5 rounded-xl text-xs font-black cursor-pointer shrink-0 transition-all";
            } else {
                btn.className = "explorer-cat-btn px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer shrink-0 transition-all";
            }
        });
        if (window.AudioHelper && window.AudioHelper.playPlip) {
            window.AudioHelper.playPlip();
        } else if (window.AudioHelper) {
            window.AudioHelper.playClick();
        }
        renderFileExplorer();
    }

    function handleExplorerSort(sortKey) {
        currentExplorerSort = sortKey || 'default';
        renderFileExplorer();
    }

    function renderExplorerRootFolders(container) {
        container.innerHTML = "";

        // 1. Filter folders by keyword & category
        let activeSubjects = GLASS_FOLDER_SUBJECTS.filter(s => {
            // Category filter
            if (currentExplorerCategory === 'lop11') return true;
            if (currentExplorerCategory === 'tuluan') return s.id === 'tuluan' || s.subjectName === 'Hoc_Tu_Luan';
            if (currentExplorerCategory === 'tracnghiem') return s.id !== 'tuluan' && s.subjectName !== 'Hoc_Tu_Luan';

            // Keyword search filter
            if (!explorerKeyword) return true;
            const kw = explorerKeyword.toLowerCase();
            return s.title.toLowerCase().includes(kw) ||
                   s.subjectName.toLowerCase().includes(kw) ||
                   s.meta.toLowerCase().includes(kw) ||
                   s.sheets.some(sh => sh.name.toLowerCase().includes(kw));
        });

        // 2. Sort folders
        if (currentExplorerSort === 'name') {
            activeSubjects.sort((a, b) => a.title.localeCompare(b.title, 'vi'));
        } else if (currentExplorerSort === 'questions') {
            activeSubjects.sort((a, b) => {
                const parseQ = meta => {
                    const m = meta.match(/(\d+)\s*câu/);
                    return m ? parseInt(m[1]) : 0;
                };
                return parseQ(b.meta) - parseQ(a.meta);
            });
        }

        // Section Title & Counter (Minimalist Corbel Header)
        const headerDiv = document.createElement("div");
        headerDiv.className = "flex items-end justify-between mb-4 flex-wrap gap-2";
        headerDiv.innerHTML = `
            <div>
                <h2 class="text-[24px] sm:text-[28px] font-bold tracking-[-0.03em] text-[var(--cb-text)] leading-tight flex items-center gap-2">
                    ${(window.AsetaChristmas && window.AsetaChristmas.treeSvg) ? window.AsetaChristmas.treeSvg(24) : ''}
                    <span class="xmas-text-festive">Kho Đề Thi</span>
                    ${(window.AsetaChristmas && window.AsetaChristmas.hollySvg) ? window.AsetaChristmas.hollySvg(20) : ''}
                </h2>
                <p class="text-xs cb-faint mt-1">Chọn môn học hoặc mở nhanh đề thi bên dưới</p>
            </div>
            <div class="text-xs font-semibold cb-faint font-mono" id="explorerFolderCountDisplay">
                ${activeSubjects.length} / ${GLASS_FOLDER_SUBJECTS.length} môn học
            </div>
        `;
        // Mini Timetable Banner for Today
        if (window.TimetableEngine && window.TimetableEngine.renderMiniBanner) {
            const bannerBox = document.createElement("div");
            window.TimetableEngine.renderMiniBanner(bannerBox);
            container.appendChild(bannerBox);
        }

        container.appendChild(headerDiv);

        // FEATURED CARD: CORBEL DARK OCEAN — GLOBAL SUCCESS 11 (Matches Home Focus Card)
        const unit4Hero = document.createElement("div");
        unit4Hero.className = "cb-ocean cb-land mb-6 p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4";
        unit4Hero.innerHTML = `
            <div class="space-y-1.5 min-w-0">
                <div class="flex items-center gap-2 flex-wrap">
                    <span class="text-[10.5px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full cb-well">Global Success 11</span>
                    <span class="text-xs cb-faint">Units 3, 4, 5 • 9 chủ đề</span>
                </div>
                <h3 class="text-lg sm:text-xl font-bold tracking-tight">
                    Trọn Bộ 192 Từ Vựng Tiếng Anh 11
                </h3>
                <p class="text-xs cb-muted max-w-xl leading-relaxed">
                    Học theo chủ đề, ôn Flashcard 3D hoặc để Cô Khảo đọc chấm điểm tự động.
                </p>
            </div>

            <div class="flex items-center gap-2 flex-wrap shrink-0">
                <button type="button"
                        onclick="if(window.VocabHub){window.VocabHub.openOralTest('all');}else{AzotaApp.openUnit4VocabCheatSheet();}"
                        class="h-9 px-4 rounded-full bg-white text-[#14202a] hover:opacity-90 text-xs font-bold inline-flex items-center gap-1.5 transition-opacity cursor-pointer">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>
                    <span>Cô Khảo Anh</span>
                </button>
                <button type="button"
                        onclick="if(window.VocabHub){window.VocabHub.open('topics');}else{AzotaApp.openUnit4VocabCheatSheet();}"
                        class="h-9 px-3.5 rounded-full cb-well hover:opacity-85 text-xs font-semibold inline-flex items-center gap-1.5 transition-opacity cursor-pointer">
                    <span>9 Chủ Đề</span>
                </button>
                <button type="button"
                        onclick="if(window.VocabHub){window.VocabHub.openFlashcards('all');}else{AzotaApp.openUnit4VocabCheatSheet();}"
                        class="h-9 px-3.5 rounded-full cb-well hover:opacity-85 text-xs font-semibold inline-flex items-center gap-1.5 transition-opacity cursor-pointer">
                    <span>Flashcard</span>
                </button>
            </div>
        `;
        container.appendChild(unit4Hero);

        if (activeSubjects.length === 0) {
            const emptyDiv = document.createElement("div");
            emptyDiv.className = "cb-pane p-12 text-center space-y-3";
            emptyDiv.innerHTML = `
                <h4 class="font-bold text-sm text-[var(--cb-text)]">Không tìm thấy môn học phù hợp</h4>
                <p class="text-xs cb-faint">Hãy thử từ khóa khác hoặc xem lại toàn bộ danh sách.</p>
                <button type="button" onclick="AzotaApp.setExplorerCategoryFilter('all')" class="cb-btn cb-btn-ink cb-btn-sm">
                    Xem tất cả môn học
                </button>
            `;
            container.appendChild(emptyDiv);
            return;
        }

        if (explorerLayout === 'list') {
            const listGrid = document.createElement("div");
            listGrid.className = "space-y-2.5";
            activeSubjects.forEach(sub => {
                const card = document.createElement("button");
                card.type = "button";
                card.className = "cb-pane cb-subj-card group w-full text-left px-5 py-4 flex items-center justify-between gap-3 cursor-pointer";
                card.onclick = () => handleGlassFolderClick(sub.id);

                card.innerHTML = `
                    <div class="flex items-center gap-3.5 min-w-0">
                        <span class="w-10 h-10 rounded-xl cb-well flex items-center justify-center text-[var(--cb-text)] shrink-0">
                            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2"/></svg>
                        </span>
                        <div class="min-w-0">
                            <h4 class="font-bold text-sm sm:text-[15px] text-[var(--cb-text)] truncate">${sub.title}</h4>
                            <div class="text-xs cb-faint font-mono mt-0.5">${sub.meta}</div>
                        </div>
                    </div>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="cb-faint group-hover:text-[var(--cb-text)] group-hover:translate-x-0.5 transition-all shrink-0"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
                `;
                listGrid.appendChild(card);
            });
            container.appendChild(listGrid);
        } else {
            // Minimalist Corbel Subject Grid
            const grid = document.createElement("div");
            grid.className = "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4";
            activeSubjects.forEach(sub => {
                const folderCard = buildGlassFolderCard(sub);
                grid.appendChild(folderCard);
            });
            container.appendChild(grid);
        }
    }

    // ==========================================
    // MULTI-SCOPE HIGH-DENSITY LEADERBOARD SYSTEM
    // Compact, information-dense, subject-specific & overall GPA
    // ==========================================
    let currentLeaderboardSubject = 'all'; // 'all' (GPA Tổng Hợp), 'dia-11', 'th-11', 'tu-luan', 'en-11', 'ls-11', 'gd-11'
    let currentLeaderboardSort = 'gpa'; // 'gpa' (Điểm TB cao nhất), 'points' (Tổng điểm), 'done' (Số đề)
    let leaderboardSearchQuery = '';

    const LEADERBOARD_SCOPES = [
        { id: 'all', name: '🌟 Tổng Hợp (Điểm TB)', shortName: 'Điểm TB Tổng Hợp', icon: '🌟', badge: 'bg-amber-500/20 text-amber-400 border border-amber-500/30' },
        { id: 'dia-11', name: '🌍 Địa Lí 11', shortName: 'Địa Lí 11', icon: '🌍', badge: 'bg-teal-500/20 text-teal-400 border border-teal-500/30' },
        { id: 'th-11', name: '💻 Tin Học 11', shortName: 'Tin Học 11', icon: '💻', badge: 'bg-rose-500/20 text-rose-400 border border-rose-500/30' },
        { id: 'tu-luan', name: '📝 Học Tự Luận', shortName: 'Tự Luận', icon: '📝', badge: 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' },
        { id: 'en-11', name: '🌐 Tiếng Anh 11', shortName: 'Tiếng Anh 11', icon: '🌐', badge: 'bg-blue-500/20 text-blue-400 border border-blue-500/30' },
        { id: 'ls-11', name: '🏛️ Lịch Sử 11', shortName: 'Lịch Sử 11', icon: '🏛️', badge: 'bg-amber-500/20 text-amber-500 border border-amber-500/30' },
        { id: 'gd-11', name: '⚖️ GDKT & PL 11', shortName: 'GDKT&PL 11', icon: '⚖️', badge: 'bg-purple-500/20 text-purple-400 border border-purple-500/30' }
    ];

    // REAL-DATA LEADERBOARD ONLY — ZERO FAKE/MOCK CLASSMATES
    const CLASSMATE_LEADERBOARD_ROSTER = [];

    function getCompiledLeaderboardData() {
        const currAcc = AccountManager.getCurrentAccount();
        const currAccId = currAcc ? currAcc.id : AccountManager.getCurrentAccountId();
        const hasCloud = !!(window.AsetaProgressCloud && typeof window.AsetaProgressCloud.getAccountProgress === "function");

        let examHistory = [];
        if (!hasCloud) {
            try {
                examHistory = JSON.parse(localStorage.getItem("azota_exam_history") || "[]");
                if (!Array.isArray(examHistory)) examHistory = [];
            } catch (e) {
                examHistory = [];
            }
        }

        function computeStatsFromExams(exams, roleFallback) {
            const count = exams.length;
            if (count === 0) {
                return { gpa: 0, points: 0, doneCount: 0, accuracy: 0, role: roleFallback || "Chưa làm đề" };
            }
            const totalScore = exams.reduce((sum, h) => sum + (Number(h.score) || 0), 0);
            const gpa = Number((totalScore / count).toFixed(2));
            const points = exams.reduce((sum, h) => sum + 20 + Math.round((Number(h.score) || 0) * 20), 0);
            const accSum = exams.reduce((sum, h) => {
                if (h.totalQuestions > 0 && typeof h.correctCount === "number") {
                    return sum + (h.correctCount / h.totalQuestions) * 100;
                }
                return sum + Math.min(100, Math.max(0, (Number(h.score) || 0) * 10));
            }, 0);
            const accuracy = Math.round(accSum / count);
            return { gpa, points, doneCount: count, accuracy, role: roleFallback || "🎓 Học Sinh" };
        }

        function buildSubjectBucketStat(subObj, roleFallback) {
            if (!subObj || !subObj.doneCount) {
                return { gpa: 0, points: 0, doneCount: 0, accuracy: 0, role: roleFallback || "Chưa làm đề" };
            }
            const c = subObj.doneCount;
            return {
                gpa: Number(((subObj.totalScoreSum || 0) / c).toFixed(2)),
                points: Math.max(0, Math.floor(Number(subObj.exp) || 0)),
                doneCount: c,
                accuracy: Math.min(100, Math.max(0, Math.round((subObj.totalAccuracySum || 0) / c))),
                role: roleFallback || "🎓 Học Sinh"
            };
        }

        const allAccounts = AccountManager.getAllAccounts();
        const combined = allAccounts.map(acc => {
            if (hasCloud) {
                const cloudProg = window.AsetaProgressCloud.getAccountProgress(acc.id);
                const streakInfo = window.AsetaProgressCloud.getStreakInfo(acc.id);
                const subMap = cloudProg.subjectStats || {};
                const allStat = {
                    gpa: cloudProg.gpa || 0,
                    points: cloudProg.exp || 0,
                    doneCount: cloudProg.doneCount || 0,
                    accuracy: cloudProg.accuracy || 0,
                    role: acc.role || "🎓 Học Sinh"
                };
                const scores = {
                    all: allStat,
                    "dia-11": buildSubjectBucketStat(subMap["dia-11"], acc.role),
                    "th-11": buildSubjectBucketStat(subMap["th-11"], acc.role),
                    "tu-luan": buildSubjectBucketStat(subMap["tu-luan"], acc.role),
                    "en-11": buildSubjectBucketStat(subMap["en-11"], acc.role),
                    "ls-11": buildSubjectBucketStat(subMap["ls-11"], acc.role),
                    "gd-11": buildSubjectBucketStat(subMap["gd-11"], acc.role)
                };
                return {
                    id: acc.id,
                    name: acc.name,
                    nickname: acc.nickname,
                    avatar: acc.avatar || (acc.isAdmin ? "👑" : "🎓"),
                    grade: acc.grade || "Lớp 11",
                    isAdmin: !!acc.isAdmin,
                    streak: streakInfo.count || 0,
                    bestStreak: streakInfo.best || 0,
                    didStudyToday: !!streakInfo.didStudyToday,
                    isCurrentUser: acc.id === currAccId,
                    scores: scores
                };
            }

            // Offline/fallback path
            const nickLow = (acc.nickname || "").toLowerCase();
            const accExams = examHistory.filter(h => h && (h.accountId === acc.id || (h.nickname && h.nickname.toLowerCase() === nickLow)));
            const scores = {
                all: computeStatsFromExams(accExams, acc.role || "🎓 Học Sinh")
            };
            return {
                id: acc.id,
                name: acc.name,
                nickname: acc.nickname,
                avatar: acc.avatar || (acc.isAdmin ? "👑" : "🎓"),
                grade: acc.grade || "Lớp 11",
                isAdmin: !!acc.isAdmin,
                streak: 0,
                bestStreak: 0,
                didStudyToday: false,
                isCurrentUser: acc.id === currAccId,
                scores: scores
            };
        });

        const mapped = combined.map(student => {
            const subScore = student.scores[currentLeaderboardSubject] || student.scores.all;
            return {
                id: student.id,
                name: student.name,
                nickname: student.nickname,
                avatar: student.avatar,
                grade: student.grade,
                isAdmin: student.isAdmin,
                streak: student.streak || 0,
                bestStreak: student.bestStreak || 0,
                didStudyToday: !!student.didStudyToday,
                isCurrentUser: !!student.isCurrentUser,
                gpa: subScore.gpa,
                points: subScore.points,
                doneCount: subScore.doneCount,
                accuracy: subScore.accuracy,
                role: subScore.role
            };
        });

        let filtered = mapped;
        if (leaderboardSearchQuery.trim()) {
            const q = leaderboardSearchQuery.trim().toLowerCase();
            filtered = mapped.filter(s =>
                s.name.toLowerCase().includes(q) ||
                s.nickname.toLowerCase().includes(q) ||
                s.grade.toLowerCase().includes(q)
            );
        }

        filtered.sort((a, b) => {
            if (currentLeaderboardSort === 'points') {
                if (b.points !== a.points) return b.points - a.points;
                if (b.gpa !== a.gpa) return b.gpa - a.gpa;
            } else if (currentLeaderboardSort === 'done') {
                if (b.doneCount !== a.doneCount) return b.doneCount - a.doneCount;
                if (b.points !== a.points) return b.points - a.points;
            } else {
                if (b.points !== a.points) return b.points - a.points;
                if (b.gpa !== a.gpa) return b.gpa - a.gpa;
            }
            return (a.name || "").localeCompare(b.name || "", "vi");
        });

        return filtered.map((item, idx) => ({ ...item, rank: idx + 1 }));
    }

    function setLeaderboardScope(scopeId) {
        currentLeaderboardSubject = scopeId || 'all';
        if (window.AudioHelper && window.AudioHelper.playPlip) {
            window.AudioHelper.playPlip();
        } else if (window.AudioHelper) {
            window.AudioHelper.playClick();
        }
        const contentArea = document.getElementById("explorerContentArea");
        if (contentArea) renderExplorerLeaderboard(contentArea);
    }

    function setLeaderboardSort(sortKey) {
        currentLeaderboardSort = sortKey || 'gpa';
        if (window.AudioHelper) window.AudioHelper.playClick();
        const contentArea = document.getElementById("explorerContentArea");
        if (contentArea) renderExplorerLeaderboard(contentArea);
    }

    function handleLeaderboardSearch(query) {
        leaderboardSearchQuery = query || '';
        const contentArea = document.getElementById("explorerContentArea");
        if (contentArea) renderExplorerLeaderboard(contentArea);
    }

    function renderExplorerTimetable(container) {
        if (window.TimetableEngine && window.TimetableEngine.render) {
            window.TimetableEngine.render(container);
        } else {
            container.innerHTML = '<div class="p-8 text-center text-slate-400">Đang tải thời khóa biểu...</div>';
        }
    }

    function renderExplorerLeaderboard(container) {
        container.innerHTML = "";
        const rows = getCompiledLeaderboardData();
        const maxExp = rows.length > 0 ? Math.max(1, rows[0].points || 1) : 1;

        const scopes = [
            { id: "all", label: "✨ Tổng Hợp" },
            { id: "en-11", label: "Tiếng Anh" },
            { id: "th-11", label: "💻 Tin Học" },
            { id: "dia-11", label: "🌍 Địa Lí" },
            { id: "ls-11", label: "🏛️ Lịch Sử" },
            { id: "gd-11", label: "⚖️ GDKT & PL" },
            { id: "tu-luan", label: "📝 Tự Luận" }
        ];

        const wrapper = document.createElement("div");
        wrapper.id = "explorerLiveLeaderboardRoot";
        wrapper.className = "max-w-4xl mx-auto space-y-5 animate-fadeIn py-2";

        wrapper.innerHTML = `
            <div class="p-5 sm:p-6 rounded-3xl bg-white/80 dark:bg-[#0e1017] border border-slate-200/80 dark:border-white/10 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div class="space-y-1">
                    <div class="flex items-center gap-2 flex-wrap">
                        <span data-progress-sync-badge class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/25">
                            <span class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                            <span>Cloud Live</span>
                        </span>
                        <span class="text-[11px] font-semibold text-slate-400">Dữ liệu thật 100% • Đồng bộ đa thiết bị</span>
                    </div>
                    <h2 class="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                        <span>🏆</span> <span>Bảng Xếp Hạng Aseta 11A7</span>
                    </h2>
                    <p class="text-xs text-slate-500 dark:text-slate-400">
                        EXP &amp; Day Streak chỉ tăng khi hoàn thành đề thi, ôn từ vựng, chấm tự luận hoặc đóng góp bài giải thật.
                    </p>
                </div>
                <button type="button" onclick="window.AsetaProgressCloud && window.AsetaProgressCloud.manualSync()"
                        class="px-4 py-2 rounded-2xl text-xs font-bold bg-slate-900 text-white dark:bg-white dark:text-slate-950 hover:opacity-90 transition-all cursor-pointer shrink-0 flex items-center gap-1.5 self-start sm:self-center">
                    <span>🔄</span> <span>Đồng Bộ Ngay</span>
                </button>
            </div>

            <div class="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                ${scopes.map(sc => {
                    const active = sc.id === currentLeaderboardSubject;
                    return `<button type="button" onclick="AzotaApp.setLeaderboardScope('${sc.id}')" class="px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${active ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 shadow-sm' : 'bg-white/70 dark:bg-white/[0.04] text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/10'}">${sc.label}</button>`;
                }).join("")}
            </div>

            <div class="space-y-2.5">
                ${rows.map((st, idx) => {
                    const rank = st.rank || (idx + 1);
                    const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank}`;
                    const relPct = (st.points || 0) > 0 ? Math.max(8, Math.min(100, Math.round((st.points / maxExp) * 100))) : 0;
                    const rowCls = st.isCurrentUser
                        ? 'bg-slate-950 text-white dark:bg-white dark:text-slate-950 border-transparent shadow-lg'
                        : 'bg-white/80 dark:bg-[#12151f] border-slate-200/80 dark:border-white/10 text-slate-900 dark:text-white';
                    const subCls = st.isCurrentUser ? 'text-slate-300 dark:text-slate-600' : 'text-slate-500 dark:text-slate-400';
                    const streakPill = st.streak > 0
                        ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-orange-500/15 text-orange-500 dark:text-amber-300 border border-orange-500/30">🔥 ${st.streak} ngày</span>`
                        : `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200/60 dark:bg-white/5 text-slate-400">0 ngày</span>`;

                    const customProf = (window.AsetaSocialProfile && window.AsetaSocialProfile.getProfile) ? window.AsetaSocialProfile.getProfile(st.id) : null;
                    const displayName = (customProf && customProf.displayName) || st.name;
                    const avatarInner = (window.AsetaSocialProfile && window.AsetaSocialProfile.renderAvatarInner) ? window.AsetaSocialProfile.renderAvatarInner(st.id, 'text-lg') : (st.avatar || '🎓');

                    return `
                        <div onclick="window.AsetaSocialProfile && window.AsetaSocialProfile.open('${st.id}')" title="Bấm để xem trang cá nhân của ${SecurityGuard.sanitize(displayName)}" class="relative overflow-hidden flex items-center justify-between gap-3 p-4 rounded-2xl border transition-all cursor-pointer hover:border-sky-500/45 ${rowCls}">
                            <div class="absolute inset-y-0 left-0 pointer-events-none ${st.isCurrentUser ? 'bg-white/10 dark:bg-slate-950/10' : 'bg-sky-500/[0.06] dark:bg-white/[0.03]'}" style="width: ${relPct}%"></div>
                            <div class="relative z-10 flex items-center gap-3.5 min-w-0">
                                <span class="w-8 text-center font-black text-sm shrink-0">${medal}</span>
                                <div class="w-10 h-10 rounded-full overflow-hidden bg-slate-200 dark:bg-white/10 flex items-center justify-center shrink-0">${avatarInner}</div>
                                <div class="min-w-0">
                                    <div class="flex items-center gap-2 flex-wrap">
                                        <span class="text-sm font-black truncate">${SecurityGuard.sanitize(displayName)}</span>
                                        ${st.isAdmin ? '<span class="px-1.5 py-0.2 rounded-full text-[9px] font-black uppercase bg-amber-500/20 text-amber-400 border border-amber-400/30">Admin</span>' : ''}
                                        ${st.isCurrentUser ? '<span class="px-1.5 py-0.2 rounded-full text-[9px] font-black uppercase bg-sky-500 text-white">Bạn</span>' : ''}
                                        ${streakPill}
                                    </div>
                                    <div class="text-xs ${subCls} truncate mt-0.5">
                                        @${st.nickname} • ${st.doneCount || 0} đề • TB ${st.gpa || 0}đ • Chính xác ${st.accuracy || 0}%
                                    </div>
                                </div>
                            </div>
                            <div class="relative z-10 text-right shrink-0">
                                <div class="text-base font-black font-mono">${(st.points || 0).toLocaleString('vi-VN')} <span class="text-[11px] opacity-70">EXP</span></div>
                                <div class="text-[10px] font-semibold ${subCls}">Kỷ lục chuỗi: ${st.bestStreak || 0}</div>
                            </div>
                        </div>
                    `;
                }).join("")}
            </div>
        `;

        container.appendChild(wrapper);
        if (window.AsetaProgressCloud && typeof window.AsetaProgressCloud.syncFromCloud === "function") {
            window.AsetaProgressCloud.syncFromCloud(true);
        }
    }

    function renderExplorerHocTuLuan(container) {
        container.innerHTML = "";

        // Sleek Subject Header (Back button moved up to toolbar)
        const headerDiv = document.createElement("div");
        headerDiv.className = "mb-5 p-4 sm:p-5 rounded-2xl bg-white/60 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm";
        headerDiv.innerHTML = `
            <div class="flex items-center gap-3 min-w-0">
                <div class="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-500 dark:text-emerald-400 flex items-center justify-center text-xl shrink-0 border border-emerald-500/25">
                    📝
                </div>
                <div class="min-w-0">
                    <h3 class="text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2 truncate">
                        Thư Mục: Học Tự Luận
                    </h3>
                    <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1 sm:line-clamp-none">
                        Chọn môn học bên dưới để bắt đầu học thuộc tự luận với Flashcard 3D, Active Recall & Chấm điểm AI
                    </p>
                </div>
            </div>
            <div class="flex items-center gap-2 shrink-0">
                <span class="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                    ✨ Phương Pháp Ghi Nhớ Hiện Đại
                </span>
            </div>
        `;
        container.appendChild(headerDiv);

        // Subject cards inside "Học Tự Luận"
        const grid = document.createElement("div");
        grid.className = "grid grid-cols-1 lg:grid-cols-2 gap-5";

        // Card 1: Thư Mục Môn Địa Lí 11 — 5 Câu Tự Luận Cuối Kì I (Học Nhanh)
        const diaCk1Card = document.createElement("div");
        diaCk1Card.className = "aseta-spring-card p-5 sm:p-6 rounded-3xl bg-gradient-to-br from-emerald-500/12 via-teal-500/8 to-cyan-500/12 border-2 border-emerald-500/50 hover:border-emerald-500/85 shadow-xl space-y-4";
        diaCk1Card.innerHTML = `
            <div class="flex items-start justify-between gap-3">
                <div class="flex items-center gap-3.5">
                    <div class="w-13 h-13 rounded-2xl bg-gradient-to-tr from-emerald-600 via-teal-500 to-cyan-500 text-white flex items-center justify-center text-2xl shadow-lg shadow-emerald-500/25 shrink-0">
                        🌍
                    </div>
                    <div>
                        <div class="flex items-center gap-2 flex-wrap">
                            <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-600 text-white uppercase tracking-wider">
                                📁 Thư Mục Môn Địa Lí
                            </span>
                            <span class="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-600 text-white uppercase tracking-wider">
                                Cuối Kì I
                            </span>
                            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-700 dark:text-amber-300">
                                5 Câu Trọng Tâm
                            </span>
                        </div>
                        <h4 class="text-lg font-black text-slate-900 dark:text-white mt-1.5">
                            Môn Địa Lí 11 — 5 Câu Tự Luận Cuối Kì I
                        </h4>
                    </div>
                </div>
            </div>

            <p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Chuẩn 100% ảnh đề cương CK1: (1) Kinh tế Đông Nam Á, (2) Mục tiêu ASEAN, (3) Vị thế kinh tế EU, (4) Vị trí địa lí ĐNA, (5) Dân cư ĐNA. Kèm <strong>Mật mã nhớ 10 giây</strong>, Điền khuyết từ khóa, Nghe đọc giọng nữ &amp; Chấm AI!
            </p>

            <div class="grid grid-cols-2 gap-2.5 pt-2 border-t border-emerald-500/20">
                <button type="button" onclick="AzotaApp.openEssayStudy('dia-11-ck1-tu-luan', 'flashcard')" class="aseta-tap-btn p-3 rounded-xl bg-white/85 dark:bg-slate-800/85 hover:bg-emerald-600 hover:text-white border border-slate-200 dark:border-slate-700 text-left cursor-pointer group">
                    <div class="text-xs font-black flex items-center gap-1.5"><span>🃏</span> Flashcard + Mật Mã</div>
                    <div class="text-[10px] text-slate-500 dark:text-slate-400 group-hover:text-emerald-100 mt-0.5">Nhớ khung 4 chữ trong 10 giây</div>
                </button>
                <button type="button" onclick="AzotaApp.openEssayStudy('dia-11-ck1-tu-luan', 'cloze')" class="aseta-tap-btn p-3 rounded-xl bg-white/85 dark:bg-slate-800/85 hover:bg-teal-600 hover:text-white border border-slate-200 dark:border-slate-700 text-left cursor-pointer group">
                    <div class="text-xs font-black flex items-center gap-1.5"><span>✏️</span> Che Khuyết Từ Khóa</div>
                    <div class="text-[10px] text-slate-500 dark:text-slate-400 group-hover:text-teal-100 mt-0.5">Điền số liệu 17,8% / 31% / G7</div>
                </button>
                <button type="button" onclick="AzotaApp.openEssayStudy('dia-11-ck1-tu-luan', 'write')" class="aseta-tap-btn p-3 rounded-xl bg-white/85 dark:bg-slate-800/85 hover:bg-indigo-600 hover:text-white border border-slate-200 dark:border-slate-700 text-left cursor-pointer group">
                    <div class="text-xs font-black flex items-center gap-1.5"><span>🤖</span> Tự Viết &amp; Chấm AI</div>
                    <div class="text-[10px] text-slate-500 dark:text-slate-400 group-hover:text-indigo-100 mt-0.5">Kiểm tra thiếu ý nào theo barem</div>
                </button>
                <button type="button" onclick="AzotaApp.openEssayStudy('dia-11-ck1-tu-luan', 'chart')" class="aseta-tap-btn p-3 rounded-xl bg-white/85 dark:bg-slate-800/85 hover:bg-amber-500 hover:text-white border border-slate-200 dark:border-slate-700 text-left cursor-pointer group">
                    <div class="text-xs font-black flex items-center gap-1.5"><span>📊</span> Bí Kíp Biểu Đồ</div>
                    <div class="text-[10px] text-slate-500 dark:text-slate-400 group-hover:text-amber-100 mt-0.5">Nhận dạng Tròn, Miền, Cột, Đường</div>
                </button>
            </div>

            <button type="button" onclick="AzotaApp.openEssayStudy('dia-11-ck1-tu-luan', 'flashcard')" class="aseta-tap-btn w-full py-3 rounded-2xl text-xs sm:text-sm font-black bg-gradient-to-r from-emerald-600 via-teal-500 to-cyan-600 text-white shadow-lg shadow-emerald-500/25 hover:from-emerald-500 hover:to-cyan-500 cursor-pointer flex items-center justify-center gap-2">
                <span>🚀</span> Mở Thư Mục Địa Lí 11 — Học Ngay 5 Câu CK1
            </button>
        `;
        grid.appendChild(diaCk1Card);

        // Placeholder cards for other subjects
        const placeholderSubjects = [
            {
                name: "Môn Tin Học 11 — Tự Luận Kiến Thức Cốt Lõi",
                icon: "💻",
                gradient: "from-rose-500/10 to-pink-500/10 border-rose-500/20",
                badge: "Sắp Ra Mắt",
                desc: "Hệ điều hành, mã nguồn mở, kiến trúc CPU/RAM/ROM, truyền dữ liệu bus và lưu trữ đám mây."
            },
            {
                name: "Môn GDKT & PL 11 — Tự Luận Tình Huống Pháp Luật",
                icon: "⚖️",
                gradient: "from-purple-500/10 to-fuchsia-500/10 border-purple-500/20",
                badge: "Sắp Ra Mắt",
                desc: "Phân tích quy luật cung cầu, lạm phát, thất nghiệp và kỹ năng giải quyết tình huống pháp luật."
            },
            {
                name: "Môn Lịch Sử 11 — Tự Luận Sự Kiện & Ý Nghĩa",
                icon: "🏛️",
                gradient: "from-amber-500/10 to-orange-500/10 border-amber-500/20",
                badge: "Sắp Ra Mắt",
                desc: "Nguyên nhân, ý nghĩa các cuộc cách mạng tư sản, lịch sử các cuộc kháng chiến và tổ chức ASEAN."
            }
        ];

        placeholderSubjects.forEach(s => {
            const card = document.createElement("div");
            card.className = `p-5 sm:p-6 rounded-3xl bg-gradient-to-br ${s.gradient} border transition-all shadow-md space-y-3.5 opacity-80`;
            card.innerHTML = `
                <div class="flex items-start justify-between gap-3">
                    <div class="flex items-center gap-3.5">
                        <div class="w-12 h-12 rounded-2xl bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center text-2xl shrink-0">
                            ${s.icon}
                        </div>
                        <div>
                            <div class="flex items-center gap-2 flex-wrap">
                                <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-slate-300 dark:bg-slate-700 text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                                    ${s.badge}
                                </span>
                                <span class="text-xs text-slate-400">Lớp 11</span>
                            </div>
                            <h4 class="text-base font-black text-slate-800 dark:text-slate-200 mt-1">
                                ${s.name}
                            </h4>
                        </div>
                    </div>
                </div>
                <p class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    ${s.desc}
                </p>
                <div class="pt-2 border-t border-slate-200/50 dark:border-white/5 flex items-center justify-between">
                    <span class="text-[11px] text-slate-400 italic">Đang cập nhật ngân hàng đề cương...</span>
                    <button type="button" disabled class="px-3 py-1 rounded-xl text-xs font-bold bg-slate-200/70 dark:bg-slate-800 text-slate-400 cursor-not-allowed">
                        Chưa Mở
                    </button>
                </div>
            `;
            grid.appendChild(card);
        });

        container.appendChild(grid);
    }

    function renderExplorerSubjectFiles(container, subjectName) {

        container.innerHTML = "";

        const folderMeta = SUBJECT_FOLDERS.find(f => f.id === subjectName) || {
            title: subjectName,
            icon: "📁",
            description: "Thư mục tài liệu khảo thí"
        };

        let exams = allExams.filter(e => e.subject === subjectName);
        if (explorerKeyword) {
            exams = exams.filter(e => 
                e.title.toLowerCase().includes(explorerKeyword) ||
                (e.description && e.description.toLowerCase().includes(explorerKeyword))
            );
        }

        // Sleek Subject Header (Back button moved up to toolbar)
        const headerDiv = document.createElement("div");
        headerDiv.className = "mb-5 p-4 sm:p-5 rounded-2xl bg-white/60 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm";
        headerDiv.innerHTML = `
            <div class="flex items-center gap-3 min-w-0">
                <div class="w-10 h-10 rounded-xl bg-sky-500/15 text-sky-500 dark:text-sky-400 flex items-center justify-center text-xl shrink-0 border border-sky-500/25">
                    ${folderMeta.icon || '📁'}
                </div>
                <div class="min-w-0">
                    <h3 class="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2 truncate">
                        ${folderMeta.title}
                    </h3>
                    <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                        Tổng cộng ${exams.length} tệp đề thi (.azota)
                    </p>
                </div>
            </div>
            <div class="flex items-center gap-2 shrink-0">
                <span class="px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold ${exams.length > 0 ? 'bg-sky-500/10 text-sky-400 border border-sky-500/20' : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'}">
                    ${exams.length > 0 ? 'Sẵn sàng ôn luyện & thi thử' : 'Tạm thời rỗng (Chờ cập nhật)'}
                </span>
            </div>
        `;
        container.appendChild(headerDiv);

        if (subjectName === "Tiếng Anh") {
            const hubMount = document.createElement("div");
            hubMount.id = "englishEmbeddedTopicHub";
            container.appendChild(hubMount);
            if (window.VocabHub && typeof window.VocabHub.renderEmbeddedTopicHub === "function") {
                window.VocabHub.renderEmbeddedTopicHub(hubMount);
            }
        }

        if (subjectName === "Địa Lí") {
            const ck1Hero = document.createElement("div");
            ck1Hero.setAttribute("data-light-hero", "true");
            ck1Hero.className = "mb-5 p-4 sm:p-5 rounded-3xl bg-gradient-to-r from-[#0f766e] via-[#0e7490] to-[#1d4ed8] text-white border border-cyan-400/35 shadow-lg space-y-3.5 aseta-panel-enter";
            ck1Hero.innerHTML = `
                <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div class="space-y-1">
                        <div class="flex items-center gap-2 flex-wrap">
                            <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-400 text-slate-950 uppercase tracking-wider">Mới Nhất • Cuối Kì I (2026–2027)</span>
                            <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-white/15 text-cyan-100 border border-white/20">Chuẩn 100% 6 Trang Đề Cương</span>
                        </div>
                        <h3 class="text-base sm:text-xl font-black tracking-tight text-white">
                            🌍 Ôn Tập Trắc Nghiệm Cuối HKI Địa Lí 11 (52 Câu TN + 2 Câu Đúng/Sai)
                        </h3>
                        <p class="text-xs text-cyan-50/90 max-w-2xl leading-relaxed">
                            Đầy đủ đáp án chuẩn đề cương và lời giải chi tiết: Phần B. EU &amp; CHLB Đức (9 câu), Phần C. Khu vực Đông Nam Á (26 câu), Phần D. ASEAN (17 câu) và Phần II. Trắc nghiệm Đúng/Sai (8 ý).
                        </p>
                    </div>
                    <button type="button" onclick="AzotaApp.startExam('dia-11-ck1-full', 'practice')"
                            class="aseta-tap-btn px-4 py-3 rounded-2xl text-xs sm:text-sm font-black bg-white text-teal-800 hover:bg-cyan-50 shadow-md cursor-pointer flex items-center justify-center gap-2 shrink-0">
                        <span>🔥</span><span>Làm Full 54 Câu CK1</span>
                    </button>
                </div>
                <div class="flex items-center gap-2 flex-wrap pt-2 border-t border-white/15">
                    <button type="button" onclick="AzotaApp.startExam('dia-11-ck1-eu', 'practice')" class="aseta-tap-btn px-3 py-2 rounded-xl text-xs font-extrabold bg-white/15 hover:bg-white/25 text-white border border-white/20 cursor-pointer">🏛️ EU &amp; Đức (9 câu)</button>
                    <button type="button" onclick="AzotaApp.startExam('dia-11-ck1-dna', 'practice')" class="aseta-tap-btn px-3 py-2 rounded-xl text-xs font-extrabold bg-white/15 hover:bg-white/25 text-white border border-white/20 cursor-pointer">🌏 Đông Nam Á (26 câu)</button>
                    <button type="button" onclick="AzotaApp.startExam('dia-11-ck1-asean', 'practice')" class="aseta-tap-btn px-3 py-2 rounded-xl text-xs font-extrabold bg-white/15 hover:bg-white/25 text-white border border-white/20 cursor-pointer">🤝 ASEAN (17 câu)</button>
                    <button type="button" onclick="AzotaApp.startExam('dia-11-ck1-tf', 'practice')" class="aseta-tap-btn px-3 py-2 rounded-xl text-xs font-extrabold bg-amber-400/95 hover:bg-amber-300 text-slate-950 cursor-pointer">✅ Đúng / Sai (8 ý)</button>
                    <button type="button" onclick="AzotaApp.openFileExplorer('Hoc_Tu_Luan')" class="aseta-tap-btn ml-auto px-3 py-2 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-400/40 shadow-sm cursor-pointer">📁 Sang Mục Tự Luận (Địa Lí) ➔</button>
                </div>
            `;
            container.appendChild(ck1Hero);
        }

        if (exams.length === 0) {
            container.innerHTML += `
                <div class="py-16 px-6 text-center rounded-3xl bg-white/40 dark:bg-slate-900/50 border border-slate-200/80 dark:border-white/10 backdrop-blur-xl space-y-4 max-w-xl mx-auto shadow-lg my-6">
                    <div class="w-18 h-18 mx-auto rounded-3xl bg-gradient-to-tr from-sky-500/20 via-blue-500/10 to-indigo-500/20 border border-sky-500/30 flex items-center justify-center text-4xl shadow-inner">
                        📁
                    </div>
                    <div class="space-y-1.5">
                        <h4 class="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                            Thư mục môn ${folderMeta.title} hiện đang rỗng
                        </h4>
                        <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                            Đề thi và tài liệu khảo thí cho môn học này đang được chuẩn bị và sẽ sớm được cập nhật vào hệ thống.
                        </p>
                    </div>
                    <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-500 dark:text-amber-400 border border-amber-500/25">
                        <span class="w-2 h-2 rounded-full bg-amber-400"></span>
                        <span>Trạng thái: 0 đề thi • Tạm thời rỗng (Chờ cập nhật)</span>
                    </div>
                    <div class="pt-2">
                        <button type="button" 
                                onclick="AzotaApp.openFileExplorer('root')" 
                                class="px-5 py-2.5 rounded-2xl text-xs font-bold bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white shadow-lg shadow-sky-500/30 transition-all cursor-pointer inline-flex items-center gap-2 active:scale-95">
                            <span>←</span>
                            <span>Quay lại Thư Mục Môn Học</span>
                        </button>
                    </div>
                </div>
            `;
            return;
        }

        // Grid or List Layout
        const listDiv = document.createElement("div");
        listDiv.className = (explorerLayout === 'grid') 
            ? "grid grid-cols-1 md:grid-cols-2 gap-4" 
            : "space-y-3";

        // Sort so that newest CK1 review packs (Địa Lí, Tin Học 100q, GDKT&PL 92q+4TF) always appear first
        const ck1Order = [
            "dia-11-ck1-full", "dia-11-ck1-eu", "dia-11-ck1-dna", "dia-11-ck1-asean", "dia-11-ck1-tf",
            "th-11-ck1-full", "th-11-ck1-bai10", "th-11-ck1-bai11", "th-11-ck1-bai12", "th-11-ck1-bai13", "th-11-ck1-csdl",
            "gdktpl-11-ck1-full", "gdktpl-11-ck1-bai1", "gdktpl-11-ck1-bai2", "gdktpl-11-ck1-bai3-4", "gdktpl-11-ck1-bai5-7", "gdktpl-11-ck1-tf"
        ];
        const sortedExams = [...exams].sort((a, b) => {
            const ai = ck1Order.indexOf(a.id);
            const bi = ck1Order.indexOf(b.id);
            if (ai !== -1 || bi !== -1) {
                if (ai === -1) return 1;
                if (bi === -1) return -1;
                return ai - bi;
            }
            if (a.id === "dia-11-full-64" || a.id === "th-11-chude-4") return -1;
            if (b.id === "dia-11-full-64" || b.id === "th-11-chude-4") return 1;
            return 0;
        });

        sortedExams.forEach(exam => {
            const isCk1Full = (exam.id === "dia-11-ck1-full" || exam.id === "th-11-ck1-full" || exam.id === "gdktpl-11-ck1-full");
            const isCk1Part = exam.id && (exam.id.startsWith("dia-11-ck1-") || exam.id.startsWith("th-11-ck1-") || exam.id.startsWith("gdktpl-11-ck1-")) && !isCk1Full;
            const isChude4 = (exam.id === "th-11-chude-4");
            const isFull64 = (exam.id === "dia-11-full-64");
            const isHighlight = isCk1Full || isCk1Part || isChude4 || isFull64;
            const qCount = exam.questions ? exam.questions.length : 0;
            const card = document.createElement("div");
            card.className = `exam-file-card aseta-spring-card cursor-pointer group ${isCk1Full ? 'ring-2 ring-teal-500/60' : (isHighlight ? (isCk1Part || isFull64 ? 'ring-1 ring-teal-500/35' : 'ring-1 ring-rose-500/40') : '')}`;

            card.innerHTML = `
                <div class="flex items-start justify-between gap-3 min-w-0">
                    <div class="flex items-start gap-3 min-w-0 flex-1">
                        <div class="w-10 h-10 rounded-xl flex items-center justify-center text-lg shrink-0 ${isCk1Full ? 'bg-gradient-to-tr from-teal-500 via-cyan-500 to-blue-600 text-white shadow-md' : (isHighlight ? (isCk1Part || isFull64 ? 'bg-gradient-to-tr from-teal-500 to-cyan-600 text-white shadow-md' : 'bg-gradient-to-tr from-rose-500 to-pink-600 text-white shadow-md') : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300')}">
                            ${isCk1Full ? '🔥' : (isCk1Part ? '🌍' : (isHighlight ? '🔥' : '📄'))}
                        </div>
                        <div class="min-w-0 flex-1">
                            <div class="flex items-center gap-1.5 flex-wrap">
                                ${isCk1Full ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-black bg-gradient-to-r from-teal-600 to-blue-600 text-white shrink-0">🔥 TRỌN BỘ CUỐI KÌ I</span>' : ''}
                                ${isCk1Part ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-black bg-teal-600 text-white shrink-0">CUỐI KÌ I (2026–2027)</span>' : ''}
                                ${isFull64 ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-600 text-white shrink-0">GIỮA KÌ I (64 CÂU)</span>' : ''}
                                ${isChude4 ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500 text-white shrink-0">CHỦ ĐỀ 4 (BÀI 12-13)</span>' : ''}
                                <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-500/15 text-sky-400 border border-sky-500/30 shrink-0">${exam.grade ? 'Lớp ' + exam.grade : 'Khảo sát'}</span>
                                <span class="text-xs text-slate-400 font-mono shrink-0">.azota</span>
                            </div>
                            <h4 class="font-bold text-slate-900 dark:text-white text-sm sm:text-base mt-1 leading-snug line-clamp-2 break-words group-hover:text-fuchsia-300 transition-colors">
                                ${exam.title}
                            </h4>
                            <p class="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2 leading-relaxed break-words">
                                ${exam.description || 'Đề khảo sát trắc nghiệm kiến thức trọng tâm.'}
                            </p>
                        </div>
                    </div>
                </div>

                <div class="pt-3 border-t border-slate-200/60 dark:border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div class="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 shrink-0">
                        <span>📝 ${qCount} câu hỏi</span>
                        <span>⏱️ ${exam.duration > 0 ? exam.duration + ' phút' : 'Không giới hạn'}</span>
                    </div>

                    <div class="flex items-center gap-2 shrink-0">
                        <button type="button" onclick="AzotaApp.startExam('${exam.id}', 'practice')" class="btn-card-practice px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap">
                            <span>💡</span> Luyện Tập
                        </button>
                        <button type="button" onclick="AzotaApp.startExam('${exam.id}', 'exam')" class="btn-card-exam px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap">
                            <span>⏱️</span> Thi Thử
                        </button>
                    </div>
                </div>
            `;
            listDiv.appendChild(card);
        });

        container.appendChild(listDiv);
    }

    function setExamViewMode(mode) {
        examViewMode = mode;
        const btnGrouped = document.getElementById("examViewGroupedBtn");
        const btnAll = document.getElementById("examViewAllBtn");
        if (btnGrouped && btnAll) {
            if (mode === "grouped") {
                btnGrouped.className = "px-3 py-1 rounded-lg bg-white dark:bg-slate-700 text-sky-500 shadow-sm cursor-pointer flex items-center gap-1.5 transition-all";
                btnAll.className = "px-3 py-1 rounded-lg hover:text-sky-500 cursor-pointer flex items-center gap-1.5 transition-all";
            } else {
                btnAll.className = "px-3 py-1 rounded-lg bg-white dark:bg-slate-700 text-sky-500 shadow-sm cursor-pointer flex items-center gap-1.5 transition-all";
                btnGrouped.className = "px-3 py-1 rounded-lg hover:text-sky-500 cursor-pointer flex items-center gap-1.5 transition-all";
            }
        }
        if (window.AudioHelper && window.AudioHelper.playPlip) {
            window.AudioHelper.playPlip();
        }
        renderExamGrid();
    }

    function setSubjectFilter(sub) {
        currentFilter.subject = sub;
        if (sub === "all") {
            examViewMode = "grouped";
            const btnGrouped = document.getElementById("examViewGroupedBtn");
            const btnAll = document.getElementById("examViewAllBtn");
            if (btnGrouped && btnAll) {
                btnGrouped.className = "px-3 py-1 rounded-lg bg-white dark:bg-slate-700 text-sky-500 shadow-sm cursor-pointer flex items-center gap-1.5 transition-all";
                btnAll.className = "px-3 py-1 rounded-lg hover:text-sky-500 cursor-pointer flex items-center gap-1.5 transition-all";
            }
        }
        document.querySelectorAll(".subject-tab").forEach(tab => {
            if (tab.dataset.subject === sub) {
                tab.className = "subject-tab active-sub-tab px-3.5 py-1.5 rounded-xl text-xs font-black cursor-pointer shrink-0";
            } else {
                tab.className = "subject-tab px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer shrink-0 transition-all flex items-center gap-1.5";
            }
        });
        if (window.AudioHelper && window.AudioHelper.playPlip) {
            window.AudioHelper.playPlip();
        }
        renderExamGrid();
    }

    function setGradeFilter(gr) {
        currentFilter.grade = gr;
        document.querySelectorAll(".grade-tab").forEach(tab => {
            if (tab.dataset.grade === gr) {
                tab.className = "grade-tab px-3.5 py-1.5 rounded-xl text-xs font-black bg-slate-900 dark:bg-white text-white dark:text-slate-900 transition-all cursor-pointer shadow-sm";
            } else {
                tab.className = "grade-tab px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 transition-all cursor-pointer";
            }
        });
        renderExamGrid();
    }

    function renderDashboardStats() {
        const history = (window.AsetaStorage && window.AsetaStorage.getExamHistory)
            ? window.AsetaStorage.getExamHistory(false)
            : [];
        const notebook = (window.AsetaStorage && window.AsetaStorage.getMistakeNotebook)
            ? window.AsetaStorage.getMistakeNotebook()
            : [];

        const totalExamsDone = history.length;
        let avgScore = 0;
        let totalCorrect = 0;
        let totalIncorrect = 0;

        if (totalExamsDone > 0) {
            const sumScore = history.reduce((acc, cur) => acc + (cur.score || 0), 0);
            avgScore = (sumScore / totalExamsDone).toFixed(1);
            totalCorrect = history.reduce((acc, cur) => acc + (cur.correctCount || 0), 0);
            totalIncorrect = history.reduce((acc, cur) => acc + (cur.incorrectCount || 0), 0);
        }

        const elDone = document.getElementById("statExamsDone");
        const elAvg = document.getElementById("statAvgScore");
        const elCorrect = document.getElementById("statCorrectRate");
        const elMistakes = document.getElementById("statMistakeCount");

        if (elDone) elDone.textContent = totalExamsDone;
        if (elAvg) elAvg.textContent = totalExamsDone > 0 ? avgScore : "--";
        if (elCorrect) {
            const grandTotal = totalCorrect + totalIncorrect;
            const rate = grandTotal > 0 ? Math.round((totalCorrect / grandTotal) * 100) : 0;
            elCorrect.textContent = grandTotal > 0 ? `${rate}%` : "--";
        }
        if (elMistakes) elMistakes.textContent = notebook.length;
    }

    function renderExamGrid() {
        const grid = document.getElementById("examGrid");
        const countEl = document.getElementById("examCountBadge");
        const titleEl = document.getElementById("examSectionTitle");
        const subTitleEl = document.getElementById("examSectionSubtitle");
        const bannerEl = document.getElementById("examSubjectDetailBanner");
        if (!grid) return;

        grid.innerHTML = "";

        // MODE 1: Grouped Subject Folders (Glass Folder 3D with Lifting Sheets)
        if (currentFilter.subject === "all" && !currentFilter.search && examViewMode === "grouped") {
            if (bannerEl) bannerEl.classList.add("hidden");
            if (titleEl) titleEl.innerHTML = `<span>Danh Sách Đề Thi Theo Môn</span>`;
            if (subTitleEl) subTitleEl.textContent = `${GLASS_FOLDER_SUBJECTS.length} Thư Mục 3D`;
            if (countEl) countEl.textContent = `${allExams.length} đề thi (${GLASS_FOLDER_SUBJECTS.length} môn)`;

            grid.className = "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 justify-items-center";

            GLASS_FOLDER_SUBJECTS.forEach(sub => {
                const folderCard = buildGlassFolderCard(sub);
                grid.appendChild(folderCard);
            });
            return;
        }

        // MODE 2: Specific Subject Detail OR All Exams Flat List OR Search Active
        grid.className = "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5";

        const history = (window.AsetaStorage && window.AsetaStorage.getExamHistory)
            ? window.AsetaStorage.getExamHistory(false)
            : [];

        const filtered = allExams.filter(exam => {
            const matchSub = (currentFilter.subject === "all" || exam.subject === currentFilter.subject);
            const matchGrade = (currentFilter.grade === "all" || exam.grade === currentFilter.grade);
            const matchSearch = !currentFilter.search || 
                (exam.title && exam.title.toLowerCase().includes(currentFilter.search)) ||
                (exam.description && exam.description.toLowerCase().includes(currentFilter.search)) ||
                (exam.subject && exam.subject.toLowerCase().includes(currentFilter.search));
            return matchSub && matchGrade && matchSearch;
        });

        if (countEl) countEl.textContent = `${filtered.length} đề thi`;

        // Update banner if in specific subject
        if (bannerEl) {
            if (currentFilter.subject !== "all") {
                bannerEl.classList.remove("hidden");
                const bTitle = document.getElementById("subjectDetailTitle");
                const bDesc = document.getElementById("subjectDetailDesc");
                const bIcon = document.getElementById("subjectDetailIcon");
                if (bTitle) bTitle.textContent = `Đang xem: ${currentFilter.subject}`;
                if (bDesc) bDesc.textContent = `Hiển thị ${filtered.length} đề ôn tập khảo sát kiến thức chuẩn chương trình.`;
                if (bIcon) {
                    if (currentFilter.subject.includes("Địa Lí")) bIcon.textContent = "🌍";
                    else if (currentFilter.subject.includes("Tin Học")) bIcon.textContent = "💻";
                    else if (currentFilter.subject.includes("Tự Luận")) bIcon.textContent = "📝";
                    else if (currentFilter.subject.includes("Tiếng Anh")) bIcon.textContent = "🌐";
                    else if (currentFilter.subject.includes("Lịch Sử")) bIcon.textContent = "🏛️";
                    else if (currentFilter.subject.includes("GDKT")) bIcon.textContent = "⚖️";
                    else bIcon.textContent = "📁";
                }
            } else {
                bannerEl.classList.add("hidden");
            }
        }

        if (titleEl) {
            titleEl.innerHTML = currentFilter.subject !== "all" 
                ? `<span>Danh Sách Đề Thi — ${currentFilter.subject}</span>`
                : `<span>Danh Sách Toàn Bộ Đề Thi Khảo Sát</span>`;
        }
        if (subTitleEl) {
            subTitleEl.textContent = `${filtered.length} đề`;
        }

        if (filtered.length === 0) {
            grid.innerHTML = `
                <div class="col-span-full py-16 text-center text-slate-400">
                    <div class="text-5xl mb-3">🔍</div>
                    <p class="font-bold text-lg text-slate-700 dark:text-slate-300">Không tìm thấy đề thi phù hợp</p>
                    <p class="text-sm mt-1">Hãy thử đổi môn học hoặc bấm nút quay lại xem thư mục 3D.</p>
                    <button type="button" onclick="AzotaApp.setSubjectFilter('all')" class="mt-4 px-4 py-2 rounded-xl text-xs font-black bg-sky-600 text-white shadow-md hover:bg-sky-500 transition-all cursor-pointer">
                        ⬅ Về Thư Mục 3D
                    </button>
                </div>
            `;
            return;
        }

        filtered.forEach(exam => {
            const attempts = history.filter(h => h.examId === exam.id);
            let bestScore = null;
            if (attempts.length > 0) {
                bestScore = Math.max(...attempts.map(a => a.score || 0));
            }

            const card = document.createElement("div");
            card.className = "neon-beam-card p-3.5 sm:p-4 rounded-2xl flex flex-col justify-between group cursor-pointer";

            const qCount = exam.questions ? exam.questions.length : 0;
            const isChude4 = (exam.id === "th-11-chude-4");
            const isFullCk1 = (exam.id === "dia-11-ck1-full");

            card.innerHTML = `
                <div>
                    <div class="flex items-center justify-between gap-1.5 mb-2">
                        <div class="flex items-center gap-1.5 flex-wrap">
                            ${isChude4 ? '<span class="px-2 py-0.2 rounded-md text-[10px] font-black bg-rose-500 text-white shadow-sm">TRỌN BỘ 56 CÂU</span>' : ''}
                            ${isFullCk1 ? '<span class="px-2 py-0.2 rounded-md text-[10px] font-black bg-teal-600 text-white shadow-sm">FULL 54 CÂU CK1</span>' : ''}
                            <span class="px-2 py-0.2 rounded-md text-[10px] font-black ${getSubjectBadge(exam.subject)}">
                                ${exam.subject}
                            </span>
                            <span class="px-1.5 py-0.2 rounded-md text-[10px] font-semibold bg-slate-200/60 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                                Lớp ${exam.grade || '11'}
                            </span>
                        </div>
                        ${bestScore !== null ? `
                            <span class="text-[10px] font-black px-1.5 py-0.2 rounded-md bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 shrink-0">
                                ⭐ ${bestScore.toFixed(1)}
                            </span>
                        ` : ''}
                    </div>

                    <h4 class="font-bold text-slate-900 dark:text-white text-xs sm:text-sm leading-snug line-clamp-2 break-words group-hover:text-fuchsia-300 transition-colors">
                        ${exam.title}
                    </h4>

                    <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-1 leading-relaxed break-words">
                        ${exam.description || 'Đề ôn tập khảo sát kiến thức chuẩn chương trình.'}
                    </p>
                </div>

                <div class="mt-3 pt-2.5 border-t border-slate-200/60 dark:border-white/5">
                    <div class="flex items-center justify-between text-[11px] text-slate-400 mb-2 font-medium">
                        <span>📝 ${qCount} câu hỏi</span>
                        <span>⏱️ ${exam.duration > 0 ? exam.duration + ' phút' : 'Tự do'}</span>
                    </div>

                    ${(exam.isEssay || (exam.id && exam.id.includes('tu-luan'))) ? `
                        <div class="space-y-1.5">
                            <button type="button" onclick="AzotaApp.openEssayStudy('${exam.id}')" class="w-full py-1.5 px-3 rounded-xl text-xs font-bold bg-gradient-to-r from-emerald-500 via-teal-500 to-green-600 text-white shadow-sm hover:from-emerald-400 hover:to-green-500 transition-all cursor-pointer text-center flex items-center justify-center gap-1.5 whitespace-nowrap">
                                <span>📝</span> Học Tự Luận Siêu Tốc (AI)
                            </button>
                            <div class="grid grid-cols-2 gap-1.5">
                                <button type="button" onclick="AzotaApp.startExam('${exam.id}', 'practice')" class="btn-card-practice w-full py-1.5 rounded-xl text-xs font-semibold text-center cursor-pointer whitespace-nowrap">
                                    Luyện Viết
                                </button>
                                <button type="button" onclick="AzotaApp.startExam('${exam.id}', 'exam')" class="btn-card-exam w-full py-1.5 rounded-xl text-xs font-bold text-center cursor-pointer whitespace-nowrap">
                                    Thi Thử
                                </button>
                            </div>
                        </div>
                    ` : `
                        <div class="grid grid-cols-2 gap-2">
                            <button type="button" onclick="AzotaApp.startExam('${exam.id}', 'practice')" class="btn-card-practice w-full py-1.5 rounded-xl text-xs font-semibold text-center flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap">
                                <span>💡</span> Luyện Tập
                            </button>
                            <button type="button" onclick="AzotaApp.startExam('${exam.id}', 'exam')" class="btn-card-exam w-full py-1.5 rounded-xl text-xs font-bold text-center flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap">
                                <span>⏱️</span> Thi Thử
                            </button>
                        </div>
                    `}
                </div>
            `;
            grid.appendChild(card);
        });
    }

    function getSubjectBadge(sub) {
        switch (sub) {
            case "Học Tự Luận": return "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40";
            case "Địa Lí": return "bg-teal-500/15 text-teal-400 border border-teal-500/30";
            case "Tin Học": return "bg-rose-500/15 text-rose-500 border border-rose-500/30";
            case "Tiếng Anh": return "bg-blue-500/15 text-blue-500 border border-blue-500/30";
            case "Lịch Sử": return "bg-amber-500/15 text-amber-500 border border-amber-500/30";
            case "GDKT&PL": return "bg-purple-500/15 text-purple-500 border border-purple-500/30";
            default: return "bg-slate-500/15 text-slate-600 dark:text-slate-400 border border-slate-500/30";
        }
    }

    let pendingExamLaunch = null;

    function launchExamNow(exam, mode = "exam", customOpts = {}) {
        if (!exam) return;
        const layout = customOpts.layout || document.getElementById("prefLayoutSelect")?.value || "single";
        const useShuffleQ = (typeof customOpts.shuffleQuestions === "boolean") ? customOpts.shuffleQuestions : shuffleQuestions;
        const useShuffleOpt = (typeof customOpts.shuffleOptions === "boolean") ? customOpts.shuffleOptions : shuffleOptions;
        let savedAutoNext = false;
        try { savedAutoNext = localStorage.getItem("azota_auto_next") === "true"; } catch (_) {}
        const useAutoNext = (typeof customOpts.autoNext === "boolean") ? customOpts.autoNext : savedAutoNext;

        window.ExamEngine.startExam(exam, mode, {
            layout: layout,
            shuffleQuestions: useShuffleQ,
            shuffleOptions: useShuffleOpt,
            autoNext: useAutoNext
        });
        showView("exam");
        updateActiveAppName(customOpts.appName || exam.title);
        if (window.AsetaOnlinePresence && typeof window.AsetaOnlinePresence.updateActivity === "function") {
            window.AsetaOnlinePresence.updateActivity("exam", "Làm đề: " + (exam.subject || exam.title));
        }
    }

    function closeExamLaunchConfig() {
        const modal = document.getElementById("examLaunchConfigModal");
        if (modal) {
            modal.style.display = "none";
            modal.setAttribute("aria-hidden", "true");
        }
        pendingExamLaunch = null;
    }

    function updateExamLaunchModalUI() {
        if (!pendingExamLaunch) return;
        const { exam, mode, layout, shuffleQ, shuffleOpt, autoNext, hasChoiceOptions } = pendingExamLaunch;
        const modePracticeBtn = document.getElementById("launchModePracticeBtn");
        const modeExamBtn = document.getElementById("launchModeExamBtn");
        const layoutSingleBtn = document.getElementById("launchLayoutSingleBtn");
        const layoutFullBtn = document.getElementById("launchLayoutFullBtn");
        const toggleQBtn = document.getElementById("launchShuffleQBtn");
        const toggleQKnob = document.getElementById("launchShuffleQKnob");
        const toggleQState = document.getElementById("launchShuffleQState");
        const toggleOptBtn = document.getElementById("launchShuffleOptBtn");
        const toggleOptKnob = document.getElementById("launchShuffleOptKnob");
        const toggleOptState = document.getElementById("launchShuffleOptState");
        const toggleAutoBtn = document.getElementById("launchAutoNextBtn");
        const toggleAutoKnob = document.getElementById("launchAutoNextKnob");
        const toggleAutoState = document.getElementById("launchAutoNextState");
        const startBtn = document.getElementById("examLaunchStartBtn");
        const modeHint = document.getElementById("launchModeHint");

        const setSegStyle = (btn, active) => {
            if (!btn) return;
            btn.setAttribute("aria-pressed", active ? "true" : "false");
            btn.style.background = active ? "var(--cb-pill, #14202a)" : "transparent";
            btn.style.color = active ? "var(--cb-on-pill, #ffffff)" : "var(--cb-muted, #64748b)";
            btn.style.boxShadow = active ? "0 4px 12px rgba(15,23,42,.18)" : "none";
        };

        setSegStyle(modePracticeBtn, mode === "practice");
        setSegStyle(modeExamBtn, mode === "exam");
        setSegStyle(layoutSingleBtn, layout === "single");
        setSegStyle(layoutFullBtn, layout === "full");

        if (modeHint) {
            modeHint.textContent = mode === "practice"
                ? "Luyện Tập: Chọn xong hiện ngay đáp án & lời giải chi tiết. Bấm Nộp Bài để nhận EXP."
                : "Thi Thử: Tính giờ chuẩn như thi thật, chấm điểm & cộng EXP ngay khi nộp bài.";
        }

        const setSwitchStyle = (rowBtn, knob, stateBadge, on, disabled) => {
            if (!rowBtn) return;
            rowBtn.setAttribute("aria-checked", on ? "true" : "false");
            rowBtn.disabled = !!disabled;
            rowBtn.style.opacity = disabled ? "0.52" : "1";
            rowBtn.style.cursor = disabled ? "not-allowed" : "pointer";
            rowBtn.style.borderColor = on ? "var(--cb-primary, #2a6f9a)" : "var(--cb-line-2, rgba(148,163,184,.25))";
            rowBtn.style.background = on ? "var(--cb-primary-soft, rgba(42,111,154,.12))" : "var(--cb-well, rgba(148,163,184,.08))";
            const track = rowBtn.querySelector("[data-switch-track]");
            if (track) {
                track.style.background = on ? "var(--cb-primary, #2a6f9a)" : "var(--cb-line-2, rgba(148,163,184,.35))";
            }
            if (knob) {
                knob.style.transform = on ? "translateX(20px)" : "translateX(0px)";
            }
            if (stateBadge) {
                stateBadge.textContent = disabled ? "Không áp dụng" : (on ? "Đang bật" : "Đang tắt");
                stateBadge.style.color = on && !disabled ? "var(--cb-primary-ink, #2a6f9a)" : "var(--cb-faint, #94a3b8)";
            }
        };

        setSwitchStyle(toggleQBtn, toggleQKnob, toggleQState, !!shuffleQ, false);
        setSwitchStyle(toggleOptBtn, toggleOptKnob, toggleOptState, hasChoiceOptions && !!shuffleOpt, !hasChoiceOptions);
        setSwitchStyle(toggleAutoBtn, toggleAutoKnob, toggleAutoState, hasChoiceOptions && !!autoNext, !hasChoiceOptions);

        if (startBtn) {
            const qCount = (exam && exam.questions) ? exam.questions.length : 0;
            startBtn.textContent = mode === "practice"
                ? `Bắt đầu Luyện Tập (${qCount} câu) →`
                : `Bắt đầu Thi Thử (${qCount} câu) →`;
        }
    }

    function setLaunchConfigMode(newMode) {
        if (!pendingExamLaunch) return;
        pendingExamLaunch.mode = (newMode === "practice") ? "practice" : "exam";
        if (window.AudioHelper && window.AudioHelper.playTap) window.AudioHelper.playTap();
        updateExamLaunchModalUI();
    }

    function setLaunchConfigLayout(newLayout) {
        if (!pendingExamLaunch) return;
        pendingExamLaunch.layout = (newLayout === "full") ? "full" : "single";
        const sel = document.getElementById("prefLayoutSelect");
        if (sel) sel.value = pendingExamLaunch.layout;
        if (window.AudioHelper && window.AudioHelper.playTap) window.AudioHelper.playTap();
        updateExamLaunchModalUI();
    }

    function toggleLaunchShuffleQ() {
        if (!pendingExamLaunch) return;
        pendingExamLaunch.shuffleQ = !pendingExamLaunch.shuffleQ;
        shuffleQuestions = pendingExamLaunch.shuffleQ;
        try { localStorage.setItem("azota_shuffle_q", shuffleQuestions); } catch (_) {}
        updateShuffleUI();
        if (window.AudioHelper && window.AudioHelper.playPlip) window.AudioHelper.playPlip();
        updateExamLaunchModalUI();
    }

    function toggleLaunchShuffleOpt() {
        if (!pendingExamLaunch || !pendingExamLaunch.hasChoiceOptions) return;
        pendingExamLaunch.shuffleOpt = !pendingExamLaunch.shuffleOpt;
        shuffleOptions = pendingExamLaunch.shuffleOpt;
        try { localStorage.setItem("azota_shuffle_opt", shuffleOptions); } catch (_) {}
        updateShuffleUI();
        if (window.AudioHelper && window.AudioHelper.playPlip) window.AudioHelper.playPlip();
        updateExamLaunchModalUI();
    }

    function toggleLaunchAutoNext() {
        if (!pendingExamLaunch || !pendingExamLaunch.hasChoiceOptions) return;
        pendingExamLaunch.autoNext = !pendingExamLaunch.autoNext;
        try { localStorage.setItem("azota_auto_next", pendingExamLaunch.autoNext ? "true" : "false"); } catch (_) {}
        if (window.AudioHelper && window.AudioHelper.playPlip) window.AudioHelper.playPlip();
        updateExamLaunchModalUI();
    }

    function confirmExamLaunch() {
        if (!pendingExamLaunch) return;
        const snap = { ...pendingExamLaunch };
        shuffleQuestions = !!snap.shuffleQ;
        if (snap.hasChoiceOptions) {
            shuffleOptions = !!snap.shuffleOpt;
        }
        try {
            localStorage.setItem("azota_shuffle_q", shuffleQuestions);
            if (snap.hasChoiceOptions) {
                localStorage.setItem("azota_shuffle_opt", shuffleOptions);
                localStorage.setItem("azota_auto_next", snap.autoNext ? "true" : "false");
            }
        } catch (_) {}
        updateShuffleUI();
        closeExamLaunchConfig();
        if (window.AudioHelper && window.AudioHelper.playClick) window.AudioHelper.playClick();
        launchExamNow(snap.exam, snap.mode, {
            layout: snap.layout,
            shuffleQuestions: !!snap.shuffleQ,
            shuffleOptions: snap.hasChoiceOptions ? !!snap.shuffleOpt : false,
            autoNext: snap.hasChoiceOptions ? !!snap.autoNext : false,
            appName: snap.appName
        });
    }

    function ensureExamLaunchModalDOM() {
        let modal = document.getElementById("examLaunchConfigModal");
        if (modal) return modal;

        modal = document.createElement("div");
        modal.id = "examLaunchConfigModal";
        modal.setAttribute("role", "dialog");
        modal.setAttribute("aria-modal", "true");
        modal.setAttribute("aria-labelledby", "examLaunchModalTitle");
        modal.setAttribute("aria-hidden", "true");
        modal.style.cssText = "position:fixed;inset:0;z-index:1000005;display:none;align-items:center;justify-content:center;padding:16px;background:rgba(9,13,20,.64);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);";
        modal.addEventListener("click", (e) => {
            if (e.target === modal) closeExamLaunchConfig();
        });

        modal.innerHTML = `
            <div id="examLaunchConfigCard" style="width:100%;max-width:460px;max-height:92dvh;overflow-y:auto;border-radius:24px;padding:22px;background:var(--cb-float, #1a242b);color:var(--cb-text, #e8eef1);border:1px solid var(--cb-line-2, rgba(255,255,255,.14));box-shadow:var(--cb-shadow-pop, 0 24px 60px rgba(0,0,0,.55));">
                <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:14px;">
                    <div style="min-width:0;">
                        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
                            ${(window.AsetaChristmas && window.AsetaChristmas.treeSvg) ? window.AsetaChristmas.treeSvg(16) : ''}
                            <span id="launchExamSubjectBadge" style="display:inline-flex;align-items:center;padding:3px 10px;border-radius:999px;font-size:11px;font-weight:700;background:var(--cb-primary-soft, rgba(121,182,227,.16));color:var(--cb-primary-ink, #a9d2f1);"></span>
                            <span id="launchExamMetaText" style="font-size:11.5px;font-weight:600;color:var(--cb-faint, #8d9aa3);"></span>
                        </div>
                        <h3 id="examLaunchModalTitle" style="margin:0;font-size:17px;font-weight:800;line-height:1.3;letter-spacing:-0.015em;color:var(--cb-text, #e8eef1);"></h3>
                    </div>
                    <button type="button" onclick="AzotaApp.closeExamLaunchConfig()" aria-label="Đóng" style="width:32px;height:32px;border-radius:999px;border:1px solid var(--cb-line, rgba(255,255,255,.1));background:var(--cb-well, rgba(255,255,255,.06));color:var(--cb-muted, #a7b3bb);display:inline-grid;place-items:center;flex:none;cursor:pointer;font-size:15px;font-weight:700;">✕</button>
                </div>

                <!-- Mode Selector -->
                <div style="margin-bottom:14px;">
                    <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:var(--cb-faint, #8d9aa3);margin-bottom:6px;">Chế độ làm bài</div>
                    <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:4px;border-radius:14px;background:var(--cb-well, rgba(255,255,255,.06));border:1px solid var(--cb-line, rgba(255,255,255,.08));">
                        <button type="button" id="launchModePracticeBtn" onclick="AzotaApp.setLaunchConfigMode('practice')" style="height:36px;border:0;border-radius:10px;font-size:12.5px;font-weight:700;cursor:pointer;transition:all .18s;">💡 Luyện Tập</button>
                        <button type="button" id="launchModeExamBtn" onclick="AzotaApp.setLaunchConfigMode('exam')" style="height:36px;border:0;border-radius:10px;font-size:12.5px;font-weight:700;cursor:pointer;transition:all .18s;">⏱️ Thi Thử</button>
                    </div>
                    <p id="launchModeHint" style="margin:6px 2px 0;font-size:11.5px;line-height:1.45;color:var(--cb-muted, #a7b3bb);"></p>
                </div>

                <!-- Shuffle Questions & Shuffle Options Toggles -->
                <div style="display:grid;gap:9px;margin-bottom:14px;">
                    <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:var(--cb-faint, #8d9aa3);">Tùy chọn trộn đề</div>

                    <button type="button" id="launchShuffleQBtn" role="switch" aria-checked="false" onclick="AzotaApp.toggleLaunchShuffleQ()" style="width:100%;text-align:left;padding:12px 14px;border-radius:16px;border:1.5px solid var(--cb-line-2, rgba(255,255,255,.14));background:var(--cb-well, rgba(255,255,255,.06));display:flex;align-items:center;justify-content:space-between;gap:12px;cursor:pointer;transition:all .18s;">
                        <div style="min-width:0;">
                            <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">
                                <span style="font-size:13.5px;font-weight:700;color:var(--cb-text, #e8eef1);">🔀 Trộn thứ tự câu hỏi</span>
                                <span id="launchShuffleQState" style="font-size:11px;font-weight:700;"></span>
                            </div>
                            <div style="font-size:11.5px;color:var(--cb-muted, #a7b3bb);margin-top:2px;line-height:1.35;">Đảo ngẫu nhiên thứ tự các câu trong đề mỗi lần vào làm.</div>
                        </div>
                        <span data-switch-track style="width:44px;height:24px;border-radius:999px;padding:2px;display:inline-flex;align-items:center;flex:none;transition:background-color .18s;">
                            <span id="launchShuffleQKnob" style="width:20px;height:20px;border-radius:50%;background:#ffffff;box-shadow:0 2px 6px rgba(0,0,0,.25);transition:transform .18s ease;"></span>
                        </span>
                    </button>

                    <button type="button" id="launchShuffleOptBtn" role="switch" aria-checked="false" onclick="AzotaApp.toggleLaunchShuffleOpt()" style="width:100%;text-align:left;padding:12px 14px;border-radius:16px;border:1.5px solid var(--cb-line-2, rgba(255,255,255,.14));background:var(--cb-well, rgba(255,255,255,.06));display:flex;align-items:center;justify-content:space-between;gap:12px;cursor:pointer;transition:all .18s;">
                        <div style="min-width:0;">
                            <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">
                                <span style="font-size:13.5px;font-weight:700;color:var(--cb-text, #e8eef1);">🎲 Trộn thứ tự đáp án (A/B/C/D)</span>
                                <span id="launchShuffleOptState" style="font-size:11px;font-weight:700;"></span>
                            </div>
                            <div id="launchShuffleOptDesc" style="font-size:11.5px;color:var(--cb-muted, #a7b3bb);margin-top:2px;line-height:1.35;">Đảo vị trí A, B, C, D &amp; các ý Đúng/Sai; chấm điểm và lời giải tự khớp.</div>
                        </div>
                        <span data-switch-track style="width:44px;height:24px;border-radius:999px;padding:2px;display:inline-flex;align-items:center;flex:none;transition:background-color .18s;">
                            <span id="launchShuffleOptKnob" style="width:20px;height:20px;border-radius:50%;background:#ffffff;box-shadow:0 2px 6px rgba(0,0,0,.25);transition:transform .18s ease;"></span>
                        </span>
                    </button>

                    <button type="button" id="launchAutoNextBtn" role="switch" aria-checked="false" onclick="AzotaApp.toggleLaunchAutoNext()" style="width:100%;text-align:left;padding:12px 14px;border-radius:16px;border:1.5px solid var(--cb-line-2, rgba(255,255,255,.14));background:var(--cb-well, rgba(255,255,255,.06));display:flex;align-items:center;justify-content:space-between;gap:12px;cursor:pointer;transition:all .18s;">
                        <div style="min-width:0;">
                            <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">
                                <span style="font-size:13.5px;font-weight:700;color:var(--cb-text, #e8eef1);">⚡ Tự động chuyển câu hỏi</span>
                                <span id="launchAutoNextState" style="font-size:11px;font-weight:700;"></span>
                            </div>
                            <div style="font-size:11.5px;color:var(--cb-muted, #a7b3bb);margin-top:2px;line-height:1.35;">Tự nhảy sang câu tiếp theo sau khi chọn đáp án (hỗ trợ bật/tắt ngay trong bài).</div>
                        </div>
                        <span data-switch-track style="width:44px;height:24px;border-radius:999px;padding:2px;display:inline-flex;align-items:center;flex:none;transition:background-color .18s;">
                            <span id="launchAutoNextKnob" style="width:20px;height:20px;border-radius:50%;background:#ffffff;box-shadow:0 2px 6px rgba(0,0,0,.25);transition:transform .18s ease;"></span>
                        </span>
                    </button>
                </div>

                <!-- Layout Selector -->
                <div style="margin-bottom:16px;">
                    <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:var(--cb-faint, #8d9aa3);margin-bottom:6px;">Kiểu hiển thị</div>
                    <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:4px;border-radius:14px;background:var(--cb-well, rgba(255,255,255,.06));border:1px solid var(--cb-line, rgba(255,255,255,.08));">
                        <button type="button" id="launchLayoutSingleBtn" onclick="AzotaApp.setLaunchConfigLayout('single')" style="height:34px;border:0;border-radius:10px;font-size:12px;font-weight:700;cursor:pointer;transition:all .18s;">👁️ Lướt từng câu</button>
                        <button type="button" id="launchLayoutFullBtn" onclick="AzotaApp.setLaunchConfigLayout('full')" style="height:34px;border:0;border-radius:10px;font-size:12px;font-weight:700;cursor:pointer;transition:all .18s;">📜 Toàn bộ đề</button>
                    </div>
                </div>

                <!-- Footer Actions -->
                <div style="display:flex;align-items:center;justify-content:flex-end;gap:8px;padding-top:12px;border-top:1px solid var(--cb-line, rgba(255,255,255,.1));">
                    <button type="button" onclick="AzotaApp.closeExamLaunchConfig()" style="height:40px;padding:0 16px;border-radius:999px;border:1px solid var(--cb-line-2, rgba(255,255,255,.16));background:transparent;color:var(--cb-muted, #a7b3bb);font-size:13px;font-weight:700;cursor:pointer;">Hủy</button>
                    <button type="button" id="examLaunchStartBtn" onclick="AzotaApp.confirmExamLaunch()" style="height:40px;padding:0 20px;border-radius:999px;border:0;background:var(--cb-pill, #e8eef1);color:var(--cb-on-pill, #0f171c);font-size:13px;font-weight:800;cursor:pointer;box-shadow:0 6px 18px rgba(15,23,42,.22);">Bắt đầu làm bài →</button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        if (!window._asetaLaunchModalEscBound) {
            window._asetaLaunchModalEscBound = true;
            document.addEventListener("keydown", (e) => {
                const m = document.getElementById("examLaunchConfigModal");
                if (!m || m.style.display === "none") return;
                if (e.key === "Escape") {
                    e.preventDefault();
                    closeExamLaunchConfig();
                }
            });
        }
        return modal;
    }

    function openExamLaunchConfig(exam, mode = "exam", opts = {}) {
        if (!exam) return;
        const modal = ensureExamLaunchModalDOM();
        const qs = Array.isArray(exam.questions) ? exam.questions : [];
        const hasChoiceOptions = qs.some(q =>
            ((q.type === "mcq" || !q.type) && Array.isArray(q.options) && q.options.length >= 2) ||
            (q.type === "true_false" && Array.isArray(q.items) && q.items.length >= 2)
        );
        const defaultLayout = opts.layout || document.getElementById("prefLayoutSelect")?.value || "single";

        let savedAutoNext = false;
        try { savedAutoNext = localStorage.getItem("azota_auto_next") === "true"; } catch (_) {}

        pendingExamLaunch = {
            exam: exam,
            mode: (mode === "practice") ? "practice" : "exam",
            layout: (defaultLayout === "full") ? "full" : "single",
            shuffleQ: (typeof opts.shuffleQuestions === "boolean") ? opts.shuffleQuestions : !!shuffleQuestions,
            shuffleOpt: hasChoiceOptions ? ((typeof opts.shuffleOptions === "boolean") ? opts.shuffleOptions : !!shuffleOptions) : false,
            autoNext: hasChoiceOptions ? ((typeof opts.autoNext === "boolean") ? opts.autoNext : savedAutoNext) : false,
            hasChoiceOptions: hasChoiceOptions,
            appName: opts.appName || exam.title
        };

        const titleEl = document.getElementById("examLaunchModalTitle");
        const subjEl = document.getElementById("launchExamSubjectBadge");
        const metaEl = document.getElementById("launchExamMetaText");
        const optDescEl = document.getElementById("launchShuffleOptDesc");

        if (titleEl) titleEl.textContent = exam.title || "Chuẩn bị làm bài";
        if (subjEl) subjEl.textContent = exam.subject || "Đề ôn tập";
        if (metaEl) {
            const durText = exam.duration > 0 ? `${exam.duration} phút` : "Tự do";
            metaEl.textContent = `${qs.length} câu • ${durText}`;
        }
        if (optDescEl) {
            optDescEl.textContent = hasChoiceOptions
                ? "Đảo vị trí A, B, C, D & các ý Đúng/Sai; chấm điểm và lời giải tự khớp."
                : "Đề tự luận không có phương án trắc nghiệm để trộn.";
        }

        updateExamLaunchModalUI();
        modal.style.display = "flex";
        modal.setAttribute("aria-hidden", "false");
        if (window.AudioHelper && window.AudioHelper.playPlip) window.AudioHelper.playPlip();
    }

    function startExam(examId, mode = "exam", opts = {}) {
        const exam = allExams.find(e => e.id === examId);
        if (!exam) {
            AzotaModal.alert("Không tìm thấy đề thi này!", "Thông Báo", "🔍");
            return;
        }

        if (opts && opts.skipPrompt) {
            launchExamNow(exam, mode, opts);
            return;
        }

        openExamLaunchConfig(exam, mode, opts);
    }

    function launchFullTinHoc(mode = "practice") {
        if (window.AzotaDock) {
            window.AzotaDock.bounceItem("tinhoc");
            window.AzotaDock.setActiveApp("tinhoc");
        }
        startExam("th-11-chude-4", mode);
    }

    function startRandomMockQuiz(count = 20) {
        let pool = [];
        allExams.forEach(e => {
            if (e.questions) {
                e.questions.forEach(q => pool.push({ ...q, originSubject: e.subject, originExam: e.title }));
            }
        });

        if (pool.length === 0) return;

        pool = [...pool].sort(() => Math.random() - 0.5);
        const selected = pool.slice(0, count);

        const customExam = {
            id: `random-mock-${Date.now()}`,
            title: `Đề Thi Thử Ngẫu Nhiên (${count} câu hỏi)`,
            subject: "Tổng Hợp",
            grade: "11",
            duration: Math.round(count * 1.25),
            description: `Đề thi tổng hợp chọn lọc ngẫu nhiên ${count} câu hỏi từ ngân hàng hệ thống.`,
            author: "Aseta Random Generator",
            questions: selected
        };

        openExamLaunchConfig(customExam, "exam", {
            layout: "single",
            shuffleQuestions: true,
            appName: "Thi Thử Ngẫu Nhiên"
        });
    }

    let currentResultReviewFilter = 'all';

    function isQuestionInNotebook(qId) {
        try {
            const notebook = (window.AsetaStorage && window.AsetaStorage.getMistakeNotebook)
                ? window.AsetaStorage.getMistakeNotebook()
                : JSON.parse(localStorage.getItem("azota_mistake_notebook") || "[]");
            return notebook.some(item => String(item.id) === String(qId));
        } catch (e) {
            return false;
        }
    }

    function toggleRememberQuestion(qId, event) {
        if (event && event.stopPropagation) event.stopPropagation();
        let notebook = (window.AsetaStorage && window.AsetaStorage.getMistakeNotebook)
            ? window.AsetaStorage.getMistakeNotebook()
            : [];
        if (!Array.isArray(notebook)) notebook = [];

        const qIndex = notebook.findIndex(item => String(item.id) === String(qId));
        let isSavedNow = false;

        if (qIndex >= 0) {
            notebook.splice(qIndex, 1);
            isSavedNow = false;
        } else {
            const qs = (currentResultData && (currentResultData.examQuestions || currentResultData.questions)) || [];
            let targetQ = qs.find(q => String(q.id) === String(qId));
            if (!targetQ) {
                allExams.forEach(e => {
                    if (e.questions) {
                        const found = e.questions.find(q => String(q.id) === String(qId));
                        if (found) targetQ = { ...found, examTitle: e.title, subject: e.subject };
                    }
                });
            }
            if (targetQ) {
                notebook.unshift({
                    ...targetQ,
                    examTitle: targetQ.examTitle || (currentResultData ? currentResultData.examTitle : 'Đề Khảo Sát'),
                    subject: targetQ.subject || (currentResultData ? currentResultData.subject : 'Tổng Hợp'),
                    savedAt: new Date().toISOString()
                });
                isSavedNow = true;
            }
        }

        if (window.AsetaStorage && window.AsetaStorage.setMistakeNotebook) {
            window.AsetaStorage.setMistakeNotebook(notebook);
        } else {
            localStorage.setItem("azota_mistake_notebook", JSON.stringify(notebook));
        }

        // Update button UI in-place
        const btn = (event && event.currentTarget) ? event.currentTarget : document.getElementById(`btn-remember-${qId}`);
        if (btn) {
            if (isSavedNow) {
                btn.className = "px-3 py-1.5 rounded-xl text-xs font-black bg-amber-500/20 text-amber-400 border border-amber-500/40 cursor-pointer flex items-center gap-1.5 transition-all shadow-sm";
                btn.innerHTML = `<span>⭐</span> <span>Đã Lưu Vào Ghi Nhớ</span>`;
            } else {
                btn.className = "px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-300 border border-white/10 cursor-pointer flex items-center gap-1.5 transition-all";
                btn.innerHTML = `<span>📌</span> <span>Thêm Vào Câu Cần Ghi Nhớ</span>`;
            }
        }

        if (window.AudioHelper && window.AudioHelper.playPlip) {
            window.AudioHelper.playPlip();
        } else if (window.AudioHelper) {
            window.AudioHelper.playClick();
        }

        renderDashboardStats();
    }

    function showResultView(result) {
        currentResultData = result;
        showView("result");
        updateActiveAppName("Báo Cáo Điểm Số");

        const scoreEl = document.getElementById("resultScoreBig");
        const rankEl = document.getElementById("resultRankBadge");
        const titleEl = document.getElementById("resultExamTitle");
        const correctEl = document.getElementById("resultCorrectCount");
        const incorrectEl = document.getElementById("resultIncorrectCount");
        const timeEl = document.getElementById("resultTimeSpent");
        const dateEl = document.getElementById("resultCompletedDate");

        if (scoreEl) scoreEl.textContent = result.score.toFixed(1);
        if (titleEl) titleEl.textContent = result.examTitle;
        if (correctEl) correctEl.textContent = `${result.correctCount}/${result.totalQuestions}`;
        if (incorrectEl) incorrectEl.textContent = `${result.incorrectCount}/${result.totalQuestions}`;
        if (timeEl) {
            const m = Math.floor(result.timeSpentSeconds / 60);
            const s = result.timeSpentSeconds % 60;
            timeEl.textContent = `${m} phút ${s} giây`;
        }
        if (dateEl) {
            const d = new Date(result.timestamp || result.date || Date.now());
            dateEl.textContent = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')} - ${d.getDate()}/${d.getMonth()+1}/${d.getFullYear()}`;
        }

        if (rankEl) {
            const expTag = (typeof result.expEarned === "number" && result.expEarned > 0)
                ? ` • ⚡ +${result.expEarned} EXP`
                : ((result.correctCount || 0) + (result.incorrectCount || 0) === 0 ? " • 0 EXP (chưa làm câu nào)" : "");
            if (result.score >= 9.0) {
                rankEl.className = "inline-flex px-4 py-1.5 rounded-full text-xs font-black bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 mb-3";
                rankEl.textContent = "Xuất sắc! Đạt chuẩn học sinh giỏi 🌟" + expTag;
            } else if (result.score >= 8.0) {
                rankEl.className = "inline-flex px-4 py-1.5 rounded-full text-xs font-black bg-sky-500/20 text-sky-400 border border-sky-500/40 mb-3";
                rankEl.textContent = "Giỏi! Nắm rất chắc kiến thức trọng tâm 🎉" + expTag;
            } else if (result.score >= 6.5) {
                rankEl.className = "inline-flex px-4 py-1.5 rounded-full text-xs font-black bg-amber-500/20 text-amber-400 border border-amber-500/40 mb-3";
                rankEl.textContent = "Khá! Cần ôn luyện thêm các câu hỏi phân hóa 👍" + expTag;
            } else {
                rankEl.className = "inline-flex px-4 py-1.5 rounded-full text-xs font-black bg-rose-500/20 text-rose-400 border border-rose-500/40 mb-3";
                rankEl.textContent = "Cần cố gắng! Hãy xem lại câu sai và bấm lưu vào Câu Cần Ghi Nhớ 📖" + expTag;
            }
        }

        const wrongTotal = (result.incorrectCount || 0) + (result.skippedCount || 0);
        const defaultFilter = (wrongTotal > 0) ? 'incorrect' : 'all';
        renderResultQuestionsReview(defaultFilter);
    }

    function showWrongQuestionsReview() {
        renderResultQuestionsReview('incorrect');
        const section = document.getElementById("resultReviewSection");
        if (section) {
            section.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        if (window.AudioHelper && window.AudioHelper.playPlip) {
            window.AudioHelper.playPlip();
        }
    }

    function renderResultQuestionsReview(filter = 'all') {
        if (!currentResultData) return;
        currentResultReviewFilter = filter;
        const container = document.getElementById("resultReviewList") || document.getElementById("resultReviewContainer");
        if (!container) return;

        // Update filter tabs
        const allBtn = document.getElementById("reviewFilterAllBtn");
        const wrongBtn = document.getElementById("reviewFilterWrongBtn");
        const correctBtn = document.getElementById("reviewFilterCorrectBtn");

        if (allBtn) {
            allBtn.className = (filter === 'all')
                ? "px-3.5 py-1.5 rounded-xl text-xs font-black bg-sky-500 text-white shadow-sm cursor-pointer transition-all"
                : "px-3.5 py-1.5 rounded-xl text-xs font-bold bg-slate-800 text-slate-300 hover:text-white border border-white/5 cursor-pointer transition-all";
        }
        if (wrongBtn) {
            wrongBtn.className = (filter === 'incorrect')
                ? "px-3.5 py-1.5 rounded-xl text-xs font-black bg-rose-600 text-white shadow-sm cursor-pointer transition-all"
                : "px-3.5 py-1.5 rounded-xl text-xs font-bold bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border border-rose-500/30 cursor-pointer transition-all";
        }
        if (correctBtn) {
            correctBtn.className = (filter === 'correct')
                ? "px-3.5 py-1.5 rounded-xl text-xs font-black bg-emerald-600 text-white shadow-sm cursor-pointer transition-all"
                : "px-3.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30 cursor-pointer transition-all";
        }

        container.innerHTML = "";
        const allQuestions = currentResultData.examQuestions || currentResultData.questions || [];
        const userAnsMap = currentResultData.userAnswers || {};

        const evaluateQuestionReview = (q, userAns) => {
            if (q.type === "true_false" && Array.isArray(q.items)) {
                const userTF = (userAns && typeof userAns === "object") ? userAns : {};
                let answeredSub = 0;
                let correctSub = 0;
                const wrongSubs = [];
                q.items.forEach((it, idx) => {
                    const key = it.sub || ["A", "B", "C", "D"][idx] || String(idx + 1);
                    const picked = userTF[key];
                    if (picked) answeredSub++;
                    if (picked && it.ans && picked === it.ans) {
                        correctSub++;
                    } else {
                        wrongSubs.push(String(key).toUpperCase());
                    }
                });
                const totalSub = q.items.length;
                return {
                    isCorrect: totalSub > 0 && correctSub === totalSub,
                    isUnanswered: answeredSub === 0,
                    answeredSub,
                    correctSub,
                    totalSub,
                    wrongSubs,
                    userTF
                };
            }
            if (q.type === "essay") {
                const txt = typeof userAns === "string" ? userAns.trim() : "";
                return {
                    isCorrect: false,
                    isUnanswered: !txt,
                    essayText: txt
                };
            }
            return {
                isCorrect: !!userAns && userAns === q.correct,
                isUnanswered: !userAns
            };
        };

        const tfLabel = (val) => val === "Đ" ? "Đúng" : (val === "S" ? "Sai" : "Chưa chọn");

        let filteredQs = allQuestions.filter(q => {
            const ev = evaluateQuestionReview(q, userAnsMap[q.id]);
            if (filter === 'correct') return ev.isCorrect;
            if (filter === 'incorrect') return !ev.isCorrect;
            return true;
        });

        if (filteredQs.length === 0) {
            container.innerHTML = `
                <div class="py-12 text-center text-slate-400">
                    <div class="text-4xl mb-2">${filter === 'incorrect' ? '🎉' : '🔍'}</div>
                    <p class="font-bold text-slate-300">${filter === 'incorrect' ? 'Tuyệt vời! Bạn không làm sai câu nào trong bài thi này!' : 'Không có câu hỏi nào phù hợp với bộ lọc.'}</p>
                </div>
            `;
            return;
        }

        filteredQs.forEach((q, qIdx) => {
            const userAns = userAnsMap[q.id];
            const ev = evaluateQuestionReview(q, userAns);
            const isCorrect = ev.isCorrect;
            const isUnanswered = ev.isUnanswered;
            const isSaved = isQuestionInNotebook(q.id);

            const card = document.createElement("div");
            card.className = `p-4 sm:p-5 rounded-2xl border ${isCorrect ? 'bg-emerald-500/5 border-emerald-500/30' : (isUnanswered ? 'bg-slate-500/5 border-slate-500/30' : 'bg-rose-500/5 border-rose-500/30')} space-y-3`;

            let ansStatusBadge = "";
            if (q.type === "true_false") {
                if (isCorrect) {
                    ansStatusBadge = `<span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">✓ Chính xác (${ev.correctSub}/${ev.totalSub} ý)</span>`;
                } else if (isUnanswered) {
                    ansStatusBadge = `<span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-500/20 text-slate-400 border border-slate-500/30">Chưa trả lời (0/${ev.totalSub} ý)</span>`;
                } else {
                    const wrongList = ev.wrongSubs.length > 0 ? ` • Sai ý ${ev.wrongSubs.join(", ")}` : "";
                    ansStatusBadge = `<span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-500/20 text-rose-500 dark:text-rose-400 border border-rose-500/30">✕ Đúng ${ev.correctSub}/${ev.totalSub} ý${wrongList}</span>`;
                }
            } else if (q.type === "essay") {
                ansStatusBadge = isUnanswered
                    ? `<span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-500/20 text-slate-400 border border-slate-500/30">Chưa trả lời</span>`
                    : `<span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-sky-500/20 text-sky-500 dark:text-sky-300 border border-sky-500/30">✍️ Đã trả lời tự luận</span>`;
            } else if (isCorrect) {
                ansStatusBadge = `<span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">✓ Chính xác</span>`;
            } else if (isUnanswered) {
                ansStatusBadge = `<span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-500/20 text-slate-400 border border-slate-500/30">Chưa trả lời</span>`;
            } else {
                const safeChoice = typeof userAns === "string" ? userAns : "—";
                ansStatusBadge = `<span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-500/20 text-rose-500 dark:text-rose-400 border border-rose-500/30">✕ Làm sai (Bạn chọn ${safeChoice})</span>`;
            }

            const stimulusText = q.passage || q.context || q.stimulus || "";
            const stimulusHTML = stimulusText
                ? `<div class="p-3.5 rounded-2xl bg-slate-100/80 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">${stimulusText}</div>`
                : "";

            let optsHTML = "";
            if ((q.type === 'mcq' || !q.type) && Array.isArray(q.options)) {
                const letters = ["A", "B", "C", "D"];
                optsHTML = `
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5 my-3">
                        ${q.options.map((opt, i) => {
                            const isKey = (q.correct === letters[i]);
                            const isUser = (userAns === letters[i]);
                            let optClass = "p-3 rounded-2xl border text-xs sm:text-sm font-medium flex items-center gap-2.5 ";
                            if (isKey) {
                                optClass += "bg-emerald-500/15 border-emerald-500/50 text-emerald-950 dark:text-emerald-100 font-bold";
                            } else if (isUser) {
                                optClass += "bg-rose-500/15 border-rose-500/50 text-rose-950 dark:text-rose-100 font-bold";
                            } else {
                                optClass += "bg-white/40 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 text-slate-400 opacity-70";
                            }
                            return `
                                <div class="${optClass} min-w-0">
                                    <span class="w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${isKey ? 'bg-emerald-600 text-white' : (isUser ? 'bg-rose-600 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300')}">${letters[i]}</span>
                                    <span class="flex-1 min-w-0 break-words leading-relaxed">${opt}</span>
                                    ${isKey ? '<span class="ml-auto text-emerald-400 font-bold text-xs shrink-0 whitespace-nowrap">✓ Đáp án đúng</span>' : ''}
                                </div>
                            `;
                        }).join('')}
                    </div>
                `;
            } else if (q.type === "true_false" && Array.isArray(q.items)) {
                const userTF = ev.userTF || {};
                optsHTML = `
                    <div class="space-y-2.5 my-3">
                        ${q.items.map((it, idx) => {
                            const subKey = it.sub || ["A", "B", "C", "D"][idx] || String(idx + 1);
                            const picked = userTF[subKey];
                            const rightAns = it.ans;
                            const subRight = !!(picked && rightAns && picked === rightAns);
                            const subSkipped = !picked;

                            const rowCls = subRight
                                ? "bg-emerald-500/12 border-emerald-500/45 text-emerald-950 dark:text-emerald-50"
                                : (subSkipped
                                    ? "bg-slate-500/10 border-slate-400/35 text-slate-700 dark:text-slate-200"
                                    : "bg-rose-500/12 border-rose-500/45 text-rose-950 dark:text-rose-50");

                            const letterBg = subRight
                                ? "bg-emerald-600 text-white"
                                : (subSkipped ? "bg-slate-500 text-white" : "bg-rose-600 text-white");

                            const userPill = subRight
                                ? `<span class="px-2 py-0.5 rounded-lg text-[11px] font-extrabold bg-emerald-600 text-white whitespace-nowrap">✓ Bạn chọn: ${tfLabel(picked)}</span>`
                                : (subSkipped
                                    ? `<span class="px-2 py-0.5 rounded-lg text-[11px] font-bold bg-slate-500/25 text-slate-600 dark:text-slate-300 whitespace-nowrap">Chưa chọn</span>`
                                    : `<span class="px-2 py-0.5 rounded-lg text-[11px] font-extrabold bg-rose-600 text-white whitespace-nowrap">✕ Bạn chọn: ${tfLabel(picked)}</span>`);

                            const keyPill = rightAns
                                ? `<span class="px-2 py-0.5 rounded-lg text-[11px] font-extrabold bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40 whitespace-nowrap">Đáp án: ${tfLabel(rightAns)}</span>`
                                : "";

                            return `
                                <div class="p-3.5 rounded-2xl border ${rowCls} space-y-2">
                                    <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                                        <div class="flex items-start gap-2.5 min-w-0 flex-1">
                                            <span class="w-6 h-6 rounded-lg flex items-center justify-center text-xs font-black shrink-0 mt-0.5 ${letterBg}">${String(subKey).toUpperCase()}</span>
                                            <span class="text-xs sm:text-sm font-semibold leading-relaxed break-words flex-1">${it.text || ""}</span>
                                        </div>
                                        <div class="flex items-center gap-1.5 flex-wrap shrink-0 sm:justify-end pl-8 sm:pl-0">
                                            ${userPill}
                                            ${!subRight ? keyPill : ""}
                                        </div>
                                    </div>
                                    ${it.explain ? `<div class="pl-8 text-[11.5px] sm:text-xs text-slate-600 dark:text-slate-300 leading-relaxed">↳ ${it.explain}</div>` : ""}
                                </div>
                            `;
                        }).join("")}
                    </div>
                `;
            } else if (q.type === "essay") {
                optsHTML = `
                    <div class="p-3.5 rounded-2xl bg-slate-100/70 dark:bg-slate-800/60 border border-slate-200 dark:border-white/10 text-xs sm:text-sm space-y-1 my-2">
                        <div class="font-bold text-slate-500 dark:text-slate-400">Bài làm của bạn:</div>
                        <div class="text-slate-800 dark:text-slate-100 whitespace-pre-wrap">${ev.essayText ? SecurityGuard.sanitize(ev.essayText) : '<span class="italic text-slate-400">(Chưa nhập câu trả lời)</span>'}</div>
                    </div>
                `;
            }

            card.innerHTML = `
                <div class="flex items-center justify-between gap-2 flex-wrap">
                    <div class="flex items-center gap-2 flex-wrap">
                        <span class="font-extrabold text-sky-500 dark:text-sky-400 text-sm">Câu ${q.id || (qIdx + 1)}</span>
                        ${q.type === "true_false" ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/15 text-indigo-500 dark:text-indigo-300 border border-indigo-500/30">Đúng / Sai</span>' : ''}
                        ${ansStatusBadge}
                    </div>
                    <button type="button" 
                            id="btn-remember-${q.id}"
                            onclick="AzotaApp.toggleRememberQuestion('${q.id}', event)" 
                            class="px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${isSaved ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40 font-black' : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-white/10'}">
                        <span>${isSaved ? '⭐' : '📌'}</span>
                        <span>${isSaved ? 'Đã Lưu Vào Ghi Nhớ' : 'Thêm Vào Câu Cần Ghi Nhớ'}</span>
                    </button>
                </div>
                ${stimulusHTML}
                <div class="text-slate-900 dark:text-white font-bold leading-relaxed">${q.question}</div>
                ${optsHTML}
                <div class="p-3.5 rounded-2xl bg-sky-500/10 border border-sky-500/25 text-sky-950 dark:text-sky-200 text-xs sm:text-sm mt-3">
                    <div class="font-bold text-sky-500 dark:text-sky-400 mb-1">💡 Lời giải chi tiết:</div>
                    <div>${q.explain || 'Kiến thức trọng tâm bài học chuẩn SGK.'}</div>
                </div>
            `;
            container.appendChild(card);
        });

        if (window.renderMathInElement) {
            window.renderMathInElement(container, {
                delimiters: [
                    { left: '$$', right: '$$', display: true },
                    { left: '$', right: '$', display: false }
                ],
                throwOnError: false
            });
        }
    }

    function retryCurrentExam() {
        if (!currentResultData) return;
        startExam(currentResultData.examId, currentResultData.mode);
    }

    // ==========================================
    // QUESTION BANK SEARCH
    // ==========================================
    function renderQuestionBank() {
        const container = document.getElementById("bankQuestionsList");
        const totalBadge = document.getElementById("bankTotalBadge");
        const kwInput = document.getElementById("bankSearchInput");
        const subSelect = document.getElementById("bankSubjectSelect");
        if (!container) return;

        const kw = (kwInput ? kwInput.value : "").trim().toLowerCase();
        const selectedSub = subSelect ? subSelect.value : "all";

        let pool = [];
        allExams.forEach(exam => {
            if (exam.questions) {
                exam.questions.forEach(q => {
                    pool.push({
                        ...q,
                        originSubject: exam.subject,
                        originExam: exam.title
                    });
                });
            }
        });

        const filtered = pool.filter(q => {
            const matchSub = (selectedSub === "all" || q.originSubject === selectedSub);
            const matchKw = !kw || 
                q.question.toLowerCase().includes(kw) ||
                (q.explain && q.explain.toLowerCase().includes(kw)) ||
                (q.options && q.options.some(opt => typeof opt === 'string' && opt.toLowerCase().includes(kw)));
            return matchSub && matchKw;
        });

        if (totalBadge) totalBadge.textContent = `${filtered.length} câu hỏi`;

        container.innerHTML = "";
        if (filtered.length === 0) {
            container.innerHTML = `
                <div class="py-16 text-center text-slate-400">
                    <div class="text-4xl mb-2">🔍</div>
                    <p class="font-bold">Không tìm thấy câu hỏi phù hợp với từ khóa "${kw}"</p>
                </div>
            `;
            return;
        }

        const toShow = filtered.slice(0, 100);

        toShow.forEach((q, idx) => {
            const card = document.createElement("div");
            card.className = "p-5 rounded-3xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-white/10 space-y-3";

            let optsHTML = "";
            if (q.type === "mcq" && q.options) {
                const letters = ["A", "B", "C", "D"];
                optsHTML = `
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-2 my-2">
                        ${q.options.map((opt, i) => `
                            <div class="p-2.5 rounded-xl border text-xs sm:text-sm flex items-center gap-2 ${q.correct === letters[i] ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-900 dark:text-emerald-200 font-bold' : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'}">
                                <span class="w-5 h-5 rounded-md flex items-center justify-center font-bold text-xs shrink-0 ${q.correct === letters[i] ? 'bg-emerald-600 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'}">${letters[i]}</span>
                                <span>${opt}</span>
                                ${q.correct === letters[i] ? '<span class="ml-auto text-emerald-500 text-xs font-bold">✓ Đáp án</span>' : ''}
                            </div>
                        `).join('')}
                    </div>
                `;
            } else if (q.type === "true_false" && Array.isArray(q.items)) {
                optsHTML = `
                    <div class="space-y-1.5 my-2">
                        ${q.items.map((it, i) => `
                            <div class="p-2.5 rounded-xl border text-xs sm:text-sm flex items-start justify-between gap-2 bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200">
                                <span><strong class="text-sky-500 mr-1">${String(it.sub || ["A", "B", "C", "D"][i]).toUpperCase()}.</strong> ${it.text || ""}</span>
                                <span class="px-2 py-0.5 rounded-md text-[11px] font-bold shrink-0 ${it.ans === 'Đ' ? 'bg-emerald-500/20 text-emerald-500' : 'bg-rose-500/20 text-rose-500'}">${it.ans === 'Đ' ? 'Đúng' : 'Sai'}</span>
                            </div>
                        `).join('')}
                    </div>
                `;
            }

            card.innerHTML = `
                <div class="flex items-center justify-between text-xs text-slate-400">
                    <span class="font-bold text-sky-500">${q.originSubject} • ${q.originExam}</span>
                    <span>ID: ${q.id}</span>
                </div>
                <div class="text-slate-900 dark:text-white font-extrabold text-sm sm:text-base">${q.question}</div>
                ${optsHTML}
                <div class="p-3 rounded-2xl bg-sky-500/10 border border-sky-500/20 text-sky-900 dark:text-sky-200 text-xs">
                    <span class="font-bold text-sky-500">${q.type === 'true_false' ? '💡 Gợi ý:' : `💡 Đáp án đúng: ${q.correct || '—'}.`}</span> ${q.explain || 'Kiến thức bài học.'}
                </div>
            `;
            container.appendChild(card);
        });

        if (window.renderMathInElement) {
            window.renderMathInElement(container, {
                delimiters: [
                    { left: '$$', right: '$$', display: true },
                    { left: '$', right: '$', display: false }
                ],
                throwOnError: false
            });
        }
    }

    // ==========================================
    // CÂU CẦN GHI NHỚ (MEMORY NOTEBOOK)
    // ==========================================
    function renderMistakeNotebook() {
        const container = document.getElementById("notebookList");
        const countBadge = document.getElementById("notebookTotalBadge") || document.getElementById("notebookCountBadge");
        if (!container) return;

        const notebook = (window.AsetaStorage && window.AsetaStorage.getMistakeNotebook)
            ? window.AsetaStorage.getMistakeNotebook()
            : [];

        if (countBadge) countBadge.textContent = `${notebook.length} câu đã lưu`;
        container.innerHTML = "";

        if (notebook.length === 0) {
            container.innerHTML = `
                <div class="py-16 text-center text-slate-400">
                    <div class="text-5xl mb-3">📖</div>
                    <p class="font-bold text-lg text-slate-700 dark:text-slate-300">Danh sách câu cần ghi nhớ đang trống!</p>
                    <p class="text-xs sm:text-sm mt-1 max-w-md mx-auto leading-relaxed text-slate-500">Khi bạn làm bài thi hoặc xem lại kết quả bài làm, hãy bấm nút <strong class="text-amber-400 font-bold">"📌 Thêm Vào Câu Cần Ghi Nhớ"</strong> ở những câu bạn muốn ôn tập riêng để lưu vào đây.</p>
                </div>
            `;
            return;
        }

        notebook.forEach((item, index) => {
            const card = document.createElement("div");
            card.className = "p-5 rounded-3xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-white/10 space-y-3";

            let optsHTML = "";
            if (item.options && item.options.length === 4) {
                const letters = ["A", "B", "C", "D"];
                optsHTML = `
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-2 my-2">
                        ${item.options.map((opt, i) => `
                            <div class="p-2.5 rounded-xl border text-xs sm:text-sm flex items-center gap-2 ${item.correct === letters[i] ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-950 dark:text-emerald-100 font-bold' : (item.userAnswer === letters[i] ? 'bg-rose-500/15 border-rose-500/50 text-rose-950 dark:text-rose-100 font-bold' : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800 text-slate-500')}">
                                <span class="w-5 h-5 rounded-md flex items-center justify-center font-bold text-xs shrink-0 ${item.correct === letters[i] ? 'bg-emerald-600 text-white' : (item.userAnswer === letters[i] ? 'bg-rose-600 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300')}">${letters[i]}</span>
                                <span>${opt}</span>
                                ${item.correct === letters[i] ? '<span class="ml-auto text-emerald-500 text-xs font-bold">✓ Đáp án đúng</span>' : (item.userAnswer === letters[i] ? '<span class="ml-auto text-rose-500 text-xs font-bold">✕ Bạn chọn</span>' : '')}
                            </div>
                        `).join('')}
                    </div>
                `;
            } else if (item.type === "true_false" && Array.isArray(item.items)) {
                optsHTML = `
                    <div class="space-y-1.5 my-2">
                        ${item.items.map((it, i) => `
                            <div class="p-2.5 rounded-xl border text-xs sm:text-sm flex items-start justify-between gap-2 bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200">
                                <span><strong class="text-amber-500 mr-1">${String(it.sub || ["A", "B", "C", "D"][i]).toUpperCase()}.</strong> ${it.text || ""}</span>
                                <span class="px-2 py-0.5 rounded-md text-[11px] font-bold shrink-0 ${it.ans === 'Đ' ? 'bg-emerald-500/20 text-emerald-500' : 'bg-rose-500/20 text-rose-500'}">${it.ans === 'Đ' ? 'Đúng' : 'Sai'}</span>
                            </div>
                        `).join('')}
                    </div>
                `;
            }

            card.innerHTML = `
                <div class="flex items-center justify-between text-xs text-slate-400">
                    <span class="font-bold text-amber-500">${item.subject || 'Đề thi'} • ${item.examTitle || ''}</span>
                    <button type="button" onclick="AzotaApp.removeMistake(${index})" class="text-rose-400 hover:text-rose-300 font-bold cursor-pointer transition-colors flex items-center gap-1">
                        <span>✕</span> Bỏ ghi nhớ
                    </button>
                </div>
                <div class="text-slate-900 dark:text-white font-black text-sm sm:text-base">${item.question}</div>
                ${optsHTML}
                <div class="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-amber-950 dark:text-amber-200 text-xs">
                    <span class="font-bold text-amber-500">💡 Giải thích chi tiết:</span> ${item.explain || 'Kiến thức trọng tâm bài học.'}
                </div>
            `;
            container.appendChild(card);
        });

        if (window.renderMathInElement) {
            window.renderMathInElement(container, {
                delimiters: [
                    { left: '$$', right: '$$', display: true },
                    { left: '$', right: '$', display: false }
                ],
                throwOnError: false
            });
        }
    }

    function removeMistake(index) {
        const notebook = (window.AsetaStorage && window.AsetaStorage.getMistakeNotebook)
            ? window.AsetaStorage.getMistakeNotebook()
            : [];

        notebook.splice(index, 1);
        if (window.AsetaStorage && window.AsetaStorage.setMistakeNotebook) {
            window.AsetaStorage.setMistakeNotebook(notebook);
        } else {
            localStorage.setItem("azota_mistake_notebook", JSON.stringify(notebook));
        }
        renderMistakeNotebook();
        renderDashboardStats();
    }

    function practiceMistakesNow() {
        const notebook = (window.AsetaStorage && window.AsetaStorage.getMistakeNotebook)
            ? window.AsetaStorage.getMistakeNotebook()
            : [];

        if (notebook.length === 0) {
            AzotaModal.alert("Danh sách câu cần ghi nhớ hiện đang trống! Hãy bấm 'Thêm Vào Câu Cần Ghi Nhớ' khi xem lại bài thi.", "Sổ Tay Ghi Nhớ", "📖");
            return;
        }

        const customExam = {
            id: `mistakes-practice-${Date.now()}`,
            title: `Luyện Tập Lại ${notebook.length} Câu Cần Ghi Nhớ`,
            subject: "Ghi Nhớ",
            grade: "11",
            duration: Math.round(notebook.length * 1.5),
            description: "Bài luyện tập đặc biệt giúp bạn ôn luyện sâu các câu hỏi đã lưu vào danh sách ghi nhớ.",
            author: "Aseta Memory Trainer",
            questions: notebook
        };

        openExamLaunchConfig(customExam, "practice", {
            layout: "single",
            appName: "Luyện Tập Câu Ghi Nhớ"
        });
    }

    // ==========================================
    // SMART TEXT PARSER
    // ==========================================
    let lastParsedExam = null;

    function parseAndPreviewText() {
        const textInput = document.getElementById("creatorRawText");
        const titleInput = document.getElementById("creatorTitleInput");
        const subjectInput = document.getElementById("creatorSubjectSelect");
        const gradeInput = document.getElementById("creatorGradeSelect");
        const durationInput = document.getElementById("creatorDurationInput");
        const previewEl = document.getElementById("creatorParsedPreview");
        const badgeEl = document.getElementById("creatorParsedBadge");
        const saveBtn = document.getElementById("creatorSaveBtn");

        if (!textInput || !textInput.value.trim()) {
            AzotaModal.alert("Vui lòng dán nội dung đề thi vào ô văn bản!", "Chưa Có Nội Dung", "📋");
            return;
        }

        const parsed = window.SmartParser.parseAzotaText(textInput.value);

        if (parsed.questions.length === 0) {
            AzotaModal.alert("Không tìm thấy câu hỏi hợp lệ! Hãy chắc chắn văn bản có dạng 'Câu 1: ...', các đáp án 'A. ...', 'B. ...' và 'Đáp án: C'.", "Lỗi Cú Pháp Đề Thi", "⚠️");
            return;
        }

        lastParsedExam = {
            id: `custom-${Date.now()}`,
            title: (titleInput && titleInput.value.trim()) ? titleInput.value.trim() : (parsed.title || "Đề Thi Tự Tạo Mới"),
            subject: subjectInput ? subjectInput.value : "Tin Học",
            grade: gradeInput ? gradeInput.value : "11",
            duration: durationInput ? parseInt(durationInput.value, 10) || 15 : 15,
            description: `Đề thi trích xuất thông minh từ văn bản với ${parsed.questions.length} câu hỏi.`,
            author: "Người dùng Aseta",
            questions: parsed.questions
        };

        if (badgeEl) badgeEl.textContent = `${parsed.questions.length} câu hỏi hợp lệ`;
        if (saveBtn) saveBtn.classList.remove("hidden");

        if (previewEl) {
            previewEl.classList.remove("hidden");
            previewEl.innerHTML = `
                <div class="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-200 mb-4 text-xs font-bold flex items-center justify-between">
                    <span>✓ Trích xuất thành công ${parsed.questions.length} câu hỏi!</span>
                    <span>Thời gian làm bài: ${lastParsedExam.duration} phút</span>
                </div>
                <div class="space-y-3">
                    ${parsed.questions.slice(0, 10).map((q, i) => `
                        <div class="p-3.5 rounded-2xl bg-white/60 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs">
                            <div class="font-extrabold text-sky-500 mb-1">Câu ${i+1}: ${q.question}</div>
                            <div class="grid grid-cols-2 gap-1.5 my-2 text-slate-600 dark:text-slate-300">
                                <div>A. ${q.options[0]}</div>
                                <div>B. ${q.options[1]}</div>
                                <div>C. ${q.options[2]}</div>
                                <div>D. ${q.options[3]}</div>
                            </div>
                            <div class="text-emerald-500 font-bold">Đáp án: ${q.correct} | Lời giải: ${q.explain || 'Kiến thức bài học'}</div>
                        </div>
                    `).join('')}
                    ${parsed.questions.length > 10 ? `<div class="text-center text-xs text-slate-400 font-bold">... và ${parsed.questions.length - 10} câu hỏi khác</div>` : ''}
                </div>
            `;
        }
    }

    function saveCustomExam() {
        if (!lastParsedExam) return;

        let custom = [];
        try {
            custom = JSON.parse(localStorage.getItem("azota_custom_exams") || "[]");
        } catch (e) {}

        custom.unshift(lastParsedExam);
        localStorage.setItem("azota_custom_exams", JSON.stringify(custom));

        loadExams();
        AzotaModal.alert(`Đã lưu thành công đề thi "${lastParsedExam.title}"! Bạn có thể bắt đầu làm bài ngay.`, "Tạo Đề Thành Công", "🎉");
        
        openFileExplorer('root');
    }

    function exportExamAsJSON() {
        if (!lastParsedExam) return;
        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(lastParsedExam, null, 2));
        const downloadAnchor = document.createElement('a');
        downloadAnchor.setAttribute("href", dataStr);
        downloadAnchor.setAttribute("download", `${lastParsedExam.id}.json`);
        document.body.appendChild(downloadAnchor);
        downloadAnchor.click();
        downloadAnchor.remove();
    }

    // ==========================================
    // EXAM HISTORY
    // ==========================================
    function renderExamHistory() {
        const listEl = document.getElementById("historyList");
        if (!listEl) return;

        const history = (window.AsetaStorage && window.AsetaStorage.getExamHistory)
            ? window.AsetaStorage.getExamHistory(false)
            : [];

        listEl.innerHTML = "";

        if (history.length === 0) {
            listEl.innerHTML = `
                <div class="py-16 text-center text-slate-400">
                    <div class="text-5xl mb-3">📜</div>
                    <p class="font-bold text-lg text-slate-700 dark:text-slate-300">Chưa có lịch sử làm bài</p>
                    <p class="text-xs sm:text-sm mt-1">Lịch sử và điểm số sẽ được ghi lại tự động mỗi khi bạn nộp bài thi.</p>
                </div>
            `;
            return;
        }

        history.forEach((h, idx) => {
            const card = document.createElement("div");
            card.className = "p-5 rounded-3xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4";

            const escH = (s) => (window.AsetaSecurity && window.AsetaSecurity.escapeHTML) ? window.AsetaSecurity.escapeHTML(s) : String(s == null ? "" : s);
            const dateStr = new Date(h.timestamp || h.date || Date.now()).toLocaleDateString('vi-VN', {
                day: '2-digit', month: '2-digit', year: 'numeric',
                hour: '2-digit', minute: '2-digit'
            });

            let scoreColor = "text-emerald-500 border-emerald-500/30 bg-emerald-500/10";
            if (h.score < 5.0) scoreColor = "text-rose-500 border-rose-500/30 bg-rose-500/10";
            else if (h.score < 8.0) scoreColor = "text-sky-500 border-sky-500/30 bg-sky-500/10";

            card.innerHTML = `
                <div class="flex items-start gap-4">
                    <div class="w-14 h-14 rounded-2xl border-2 flex flex-col items-center justify-center font-black shrink-0 ${scoreColor}">
                        <span class="text-lg leading-none">${Number(h.score || 0).toFixed(1)}</span>
                        <span class="text-[10px] uppercase">Điểm</span>
                    </div>
                    <div>
                        <div class="flex items-center gap-2 mb-1">
                            <span class="px-2 py-0.5 rounded-full text-xs font-bold ${getSubjectBadge(h.subject)}">${escH(h.subject)}</span>
                            <span class="text-xs text-slate-400">• ${dateStr}</span>
                        </div>
                        <h4 class="font-bold text-slate-900 dark:text-white text-base">${escH(h.examTitle)}</h4>
                        <div class="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-3">
                            <span>✓ Đúng: ${Number(h.correctCount) || 0}/${Number(h.totalQuestions) || 0} câu</span>
                            <span>⏱️ ${Math.floor((Number(h.timeSpentSeconds) || 0) / 60)}p ${(Number(h.timeSpentSeconds) || 0) % 60}s</span>
                        </div>
                    </div>
                </div>

                <div class="flex items-center gap-2 self-end sm:self-center">
                    <button type="button" onclick="AzotaApp.viewHistoryAttempt(${idx})" class="px-3.5 py-2 rounded-xl text-xs font-bold glass-panel hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                        Xem chi tiết
                    </button>
                    <button type="button" onclick="AzotaApp.startExam('${escH(h.examId)}', 'exam')" class="px-3.5 py-2 rounded-xl text-xs font-bold bg-sky-600 text-white hover:bg-sky-700 cursor-pointer">
                        Làm lại
                    </button>
                </div>
            `;
            listEl.appendChild(card);
        });
    }

    function viewHistoryAttempt(index) {
        const history = (window.AsetaStorage && window.AsetaStorage.getExamHistory)
            ? window.AsetaStorage.getExamHistory(false)
            : [];
        const item = history[index];
        if (item) showResultView(item);
    }

    function clearAllHistory() {
        AzotaModal.confirm("Bạn có chắc muốn xóa toàn bộ lịch sử làm bài của tài khoản này?", () => {
            if (window.AsetaStorage && window.AsetaStorage.clearScopedExamHistory) {
                window.AsetaStorage.clearScopedExamHistory();
            } else {
                localStorage.removeItem("azota_exam_history");
            }
            renderExamHistory();
            renderDashboardStats();
        }, null, "Xác Nhận Xóa Lịch Sử", "🗑️");
    }

    
    // ========================================================
    // GLOBAL SUCCESS 11 VOCABULARY HUB BRIDGE (197 TỪ — UNITS 3, 4, 5)
    // ========================================================
    function speakVocabWord(word) {
        if (window.VocabHub && window.VocabHub.speak) {
            window.VocabHub.speak(word);
            return;
        }
        if (!window.speechSynthesis) return;
        try {
            window.speechSynthesis.cancel();
            const clean = String(word || '').split('\n')[0].replace(/[=()]/g, '').trim();
            const utter = new SpeechSynthesisUtterance(clean);
            utter.lang = 'en-GB';
            utter.rate = 0.92;
            window.speechSynthesis.speak(utter);
        } catch (e) {}
    }

    function openUnit4VocabCheatSheet(initialTab = 'topics', scope = 'all') {
        if (window.VocabHub && window.VocabHub.open) {
            window.VocabHub.open(initialTab || 'topics', scope || 'all');
            return;
        }
    }

    return {
        init: init,
        showView: showView,
        goBack: goBack,
        getDashboardData: getDashboardData,
        openDashboard: () => showView("dashboard"),
        openUtilities: () => showView("utilities"),
        openExamSchedule: () => showView("examSchedule"),
        openGradeCalculator: () => showView("gradeCalc"),
        openFileExplorer: openFileExplorer,
        openEssayStudy: openEssayStudy,
        openUnit4VocabCheatSheet: openUnit4VocabCheatSheet,
        openVocabHub: function(tab, scope) { if (window.VocabHub) window.VocabHub.open(tab || 'topics', scope || 'all'); },
        openOralTest: function(scope) { if (window.VocabHub) window.VocabHub.openOralTest(scope || 'all'); },
        openFlashcards: function(scope) { if (window.VocabHub) window.VocabHub.openFlashcards(scope || 'all'); },
        speakVocabWord: speakVocabWord,
        goBackExplorer: goBackExplorer,
        handleExplorerSearch: handleExplorerSearch,
        expandSearch: expandSearch,
        collapseSearch: collapseSearch,
        setExplorerLayout: setExplorerLayout,
        renderFileExplorer: renderFileExplorer,
        toggleSidebarMainFolders: toggleSidebarMainFolders,
        toggleSubjectTree: toggleSubjectTree,
        openLeaderboard: openLeaderboard,
        openTimetable: openTimetable,
        openSchoolNews: (tab) => window.SchoolNewsEngine ? window.SchoolNewsEngine.openModal(tab) : null,
        open11A7Journal: (idx) => window.Class11A7JournalEngine ? window.Class11A7JournalEngine.openModal(idx) : null,
        refreshLeaderboard: refreshLeaderboard,
        refreshExplorerLeaderboard: () => {
            const contentArea = document.getElementById("explorerContentArea");
            if (contentArea && document.getElementById("explorerLiveLeaderboardRoot")) {
                renderExplorerLeaderboard(contentArea);
            }
        },
        setLeaderboardScope: setLeaderboardScope,
        setLeaderboardSort: setLeaderboardSort,
        handleLeaderboardSearch: handleLeaderboardSearch,
        setExplorerCategoryFilter: setExplorerCategoryFilter,
        handleExplorerSort: handleExplorerSort,
        openUserProfileModal: () => UserProfile.openModal(),
        handleProfileClick: () => UserProfile.handleProfileClick(),
        closeUserProfileModal: () => UserProfile.closeModal(),
        saveUserProfileFromModal: () => UserProfile.saveFromModal(),
        selectAvatarOption: (av) => UserProfile.selectAvatar(av),
        switchAccountTab: (t) => AccountManager.switchTab(t),
        switchUserAccount: (id) => AccountManager.switchAccount(id),
        deleteUserAccount: (id) => AccountManager.deleteAccount(id),
        createNewFriendAccount: () => createNewFriendAccount(),
        selectNewAccAvatar: (av) => selectNewAccAvatar(av),
        toggleSidebar: toggleSidebar,
        toggleSidebarExpand: toggleSidebarExpand,
        updateSidebarActive: updateSidebarActive,
        toggleTheme: toggleTheme,
        toggleFullscreen: toggleFullscreen,
        toggleShuffleQuestions: toggleShuffleQuestions,
        toggleShuffleOptions: toggleShuffleOptions,
        updateShuffleUI: updateShuffleUI,
        setExamViewMode: setExamViewMode,
        handleGlassFolderClick: handleGlassFolderClick,
        setSubjectFilter: setSubjectFilter,
        setGradeFilter: setGradeFilter,
        startExam: startExam,
        closeExamLaunchConfig: closeExamLaunchConfig,
        confirmExamLaunch: confirmExamLaunch,
        setLaunchConfigMode: setLaunchConfigMode,
        setLaunchConfigLayout: setLaunchConfigLayout,
        toggleLaunchShuffleQ: toggleLaunchShuffleQ,
        toggleLaunchShuffleOpt: toggleLaunchShuffleOpt,
        toggleLaunchAutoNext: toggleLaunchAutoNext,
        launchFullTinHoc: launchFullTinHoc,
        startRandomMockQuiz: startRandomMockQuiz,
        showResultView: showResultView,
        showWrongQuestionsReview: showWrongQuestionsReview,
        toggleRememberQuestion: toggleRememberQuestion,
        isQuestionInNotebook: isQuestionInNotebook,
        retryCurrentExam: retryCurrentExam,
        renderResultQuestionsReview: renderResultQuestionsReview,
        renderQuestionBank: renderQuestionBank,
        renderMistakeNotebook: renderMistakeNotebook,
        removeMistake: removeMistake,
        practiceMistakesNow: practiceMistakesNow,
        parseAndPreviewText: parseAndPreviewText,
        saveCustomExam: saveCustomExam,
        exportExamAsJSON: exportExamAsJSON,
        resumeExam: resumeExam,
        discardInProgressExam: discardInProgressExam,
        viewHistoryAttempt: viewHistoryAttempt,
        clearAllHistory: clearAllHistory,
        AuthGate: AuthGate
    };
})();

document.addEventListener("DOMContentLoaded", () => {
    window.AzotaApp.init();
    window.AsetaApp = window.AzotaApp;
    window.AsetaModal = window.AzotaModal;
});
