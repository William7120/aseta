/**
 * Aseta — Animated StatsBento Dashboard & Dedicated Utilities Hub Engine
 * 1. Dashboard (Dynamic 6-col Bento Grid with Live Motion):
 *    - Primary Card (col-span-3 row-span-2): Tên tài khoản + Tổng EXP count-up + Shimmer LV bar + Drifting Hatched Mask
 *    - BIG Day Streak Card (col-span-3): Nổi bật chuỗi ngày học (🔥 animated flame), lịch 7 ngày T2–CN tương tác, kỷ lục cá nhân
 *    - Analytics Card (col-span-2): Phân tích độ chính xác + 11 cột sparkline nảy lên & hover hiển thị số liệu động
 *    - Rank Card (col-span-1): Ngôi sao ★ xoay nhẹ + Hạng hiện tại & Điểm TB
 *    - Bottom Bento Row: Bảng Xếp Hạng EXP có thanh tiến độ nền (col-span-4) + Đồng hồ đếm ngược HK1 chạy từng giây & Tin TVG (col-span-2)
 * 2. Chức Năng (Utilities Hub): Quy tụ gọn gàng tất cả các công cụ & tính năng mở rộng.
 */
(function(window) {
    'use strict';

    const STREAK_KEY_PREFIX = 'aseta_daily_streak_v2_';

    const DashboardHubEngine = {
        lbSearch: '',
        lbFilter: 'all', // 'all' | 'active' | 'aroundMe'
        cachedNotices: null,
        _hk1TickTimer: null,

        getCurrentAccountIdSafe: function() {
            try {
                if (window.AccountManager && typeof window.AccountManager.getCurrentAccountId === 'function') {
                    return window.AccountManager.getCurrentAccountId();
                }
            } catch (_) {}
            return 'acc_ngocbinh';
        },

        getTodayKey: function() {
            if (window.AsetaProgressCloud && typeof window.AsetaProgressCloud.getVietnamDateKey === 'function') {
                return window.AsetaProgressCloud.getVietnamDateKey();
            }
            const d = new Date();
            const y = d.getFullYear();
            const m = String(d.getMonth() + 1).padStart(2, '0');
            const day = String(d.getDate()).padStart(2, '0');
            return `${y}-${m}-${day}`;
        },

        // 100% REAL DAY STREAK — Never fake/auto-incremented on page load!
        // Only lights up when the account completes a genuine study action (Exam, Vocab, Essay, Solution Upload).
        getRealStreak: function() {
            const accId = this.getCurrentAccountIdSafe();
            if (window.AsetaProgressCloud && typeof window.AsetaProgressCloud.getStreakInfo === 'function') {
                return window.AsetaProgressCloud.getStreakInfo(accId);
            }
            return {
                count: 0,
                best: 0,
                didStudyToday: false,
                atRisk: false,
                status: 'inactive',
                today: this.getTodayKey(),
                history: []
            };
        },

        getWeekDaysStrip: function(streakState) {
            const labels = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
            const todayKey = (streakState && streakState.today) || this.getTodayKey();
            const [ty, tm, td] = todayKey.split('-').map(Number);
            const nowUtc = new Date(Date.UTC(ty, tm - 1, td));
            const jsDay = nowUtc.getUTCDay(); // 0=Sun, 1=Mon...
            const todayIdx = jsDay === 0 ? 6 : jsDay - 1;
            const histSet = new Set((streakState && streakState.history) || []);

            const mondayUtc = new Date(nowUtc);
            mondayUtc.setUTCDate(nowUtc.getUTCDate() - todayIdx);

            return labels.map((lbl, idx) => {
                const d = new Date(mondayUtc);
                d.setUTCDate(mondayUtc.getUTCDate() + idx);
                const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
                const isToday = idx === todayIdx;
                // STRICT REAL CHECK: today only lights up if the user actually studied today!
                const isActive = histSet.has(key);
                const isPast = idx < todayIdx;
                return { label: lbl, key, isToday, isActive, isPast, dateNum: d.getUTCDate() };
            });
        },

        getAnalyticsBars: function() {
            const currAccId = this.getCurrentAccountIdSafe();
            let myExams = [];

            // Prefer REAL cloud-synced exams for this account (works seamlessly across phone & laptop!)
            if (window.AsetaProgressCloud && typeof window.AsetaProgressCloud.getAccountProgress === 'function') {
                const prog = window.AsetaProgressCloud.getAccountProgress(currAccId);
                if (prog && Array.isArray(prog.recentExams) && prog.recentExams.length > 0) {
                    myExams = prog.recentExams;
                }
            }

            // Fallback to localStorage history strictly filtered by this account
            if (myExams.length === 0) {
                let examHistory = [];
                try {
                    examHistory = JSON.parse(localStorage.getItem('azota_exam_history') || '[]');
                    if (!Array.isArray(examHistory)) examHistory = [];
                } catch (_) {
                    examHistory = [];
                }
                let currNick = '';
                try {
                    const currAcc = window.AccountManager && window.AccountManager.getCurrentAccount ? window.AccountManager.getCurrentAccount() : null;
                    currNick = currAcc && currAcc.nickname ? currAcc.nickname.toLowerCase() : '';
                } catch (_) {}

                myExams = examHistory.filter(h => {
                    if (!h) return false;
                    if (h.accountId) return h.accountId === currAccId;
                    if (h.nickname && currNick) return h.nickname.toLowerCase() === currNick;
                    return false;
                });
            }

            if (myExams.length === 0) {
                return [];
            }

            // Oldest -> newest for left-to-right chart progression (up to 11 recent real attempts)
            const recent = myExams.slice(0, 11).reverse();
            return recent.map((h, i) => {
                const s = Number(h.score);
                const safeScore = isNaN(s) ? 0 : s;
                const pct = Math.max(14, Math.min(100, Math.round(safeScore * 10)));
                const title = (h.examTitle || `Đề #${i + 1}`).slice(0, 22);
                return { h: pct, score: safeScore, label: `${title}: ${safeScore}đ` };
            });
        },

        getLevelInfo: function(exp) {
            const safeExp = Math.max(0, Number(exp) || 0);
            const xpPerLevel = 500;
            const level = Math.floor(safeExp / xpPerLevel) + 1;
            const currentInLevel = safeExp % xpPerLevel;
            const pct = Math.min(100, Math.round((currentInLevel / xpPerLevel) * 100));
            const titles = [
                'Tân Binh Học Thuật',
                'Học Giả Tập Sự',
                'Chiến Binh Tri Thức',
                'Học Bá Aseta',
                'Cao Thủ Khảo Thí',
                'Huyền Thoại 11A7'
            ];
            const title = titles[Math.min(titles.length - 1, Math.floor((level - 1) / 2))];
            return { level, currentInLevel, xpPerLevel, pct, title };
        },

        animateCountUp: function(el, targetValue, duration = 650, formatFn = (v) => v.toLocaleString('vi-VN')) {
            if (!el) return;
            const target = Number(targetValue) || 0;
            const animOff = window.AsetaPerfEngine && !window.AsetaPerfEngine.isEnabled('animations');
            if (target <= 0 || document.hidden || animOff) {
                el.textContent = formatFn(target);
                return;
            }
            const start = performance.now();
            let finished = false;
            const step = (now) => {
                if (finished) return;
                const p = Math.min(1, (now - start) / duration);
                const eased = p === 1 ? 1 : 1 - Math.pow(2, -10 * p);
                const val = Math.round(target * eased);
                el.textContent = formatFn(val);
                if (p < 1) {
                    requestAnimationFrame(step);
                } else {
                    finished = true;
                    el.textContent = formatFn(target);
                }
            };
            requestAnimationFrame(step);
            // Failsafe: guarantee exact target value even if rAF is throttled in background/low-power mode
            setTimeout(() => {
                finished = true;
                el.textContent = formatFn(target);
            }, duration + 60);
        },

        attachBentoSpotlight: function(rootEl) {
            if (!rootEl) return;
            if (window.AsetaPerfEngine && !window.AsetaPerfEngine.isEnabled('tilt3d')) return;
            const supportsHover = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
            rootEl.querySelectorAll('.bento-interactive').forEach(card => {
                if (supportsHover) {
                    card.addEventListener('mousemove', (e) => {
                        const rect = card.getBoundingClientRect();
                        card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
                        card.style.setProperty('--my', `${e.clientY - rect.top}px`);
                    }, { passive: true });
                } else {
                    // Lightweight 60fps touch spotlight flash on tap (zero scroll jank)
                    card.addEventListener('touchstart', (e) => {
                        const t = e.touches && e.touches[0];
                        if (!t) return;
                        const rect = card.getBoundingClientRect();
                        card.style.setProperty('--mx', `${t.clientX - rect.left}px`);
                        card.style.setProperty('--my', `${t.clientY - rect.top}px`);
                        card.classList.add('bento-touch-active');
                        clearTimeout(card._touchGlowTimer);
                        card._touchGlowTimer = setTimeout(() => card.classList.remove('bento-touch-active'), 420);
                    }, { passive: true });
                }
            });
        },

        startDashboardHk1Ticker: function() {
            if (this._hk1TickTimer) clearInterval(this._hk1TickTimer);
            const tick = () => {
                const slot = document.getElementById('dashHk1LiveClock');
                if (!slot) return;
                const c = window.ExamScheduleEngine
                    ? window.ExamScheduleEngine.getDaysRemaining()
                    : { days: 18, hours: 0, mins: 0, secs: 0, started: false };
                if (c.started) {
                    slot.textContent = 'Đang diễn ra';
                } else {
                    slot.textContent = `${String(c.days).padStart(2, '0')}d : ${String(c.hours).padStart(2, '0')}h : ${String(c.mins).padStart(2, '0')}m : ${String(c.secs).padStart(2, '0')}s`;
                }
            };
            tick();
            this._hk1TickTimer = setInterval(tick, 1000);
        },

        hoverSparkBar: function(label) {
            const readEl = document.getElementById('dashSparkReadout');
            if (readEl) readEl.textContent = label;
        },

        resetSparkBar: function(defaultLabel) {
            const readEl = document.getElementById('dashSparkReadout');
            if (readEl) readEl.textContent = defaultLabel;
        },

        setLeaderboardSearch: function(val) {
            this.lbSearch = (val || '').trim();
            this.renderLeaderboardRowsOnly();
        },

        setLeaderboardFilter: function(mode) {
            this.lbFilter = mode || 'all';
            document.querySelectorAll('.dash-lb-filter-btn').forEach(b => {
                const isAct = b.getAttribute('data-mode') === this.lbFilter;
                b.className = `dash-lb-filter-btn cb-seg-btn ${isAct ? 'is-active' : ''}`;
            });
            this.renderLeaderboardRowsOnly();
        },

        getLiveDashboardPayload: function() {
            if (window.AzotaApp && typeof window.AzotaApp.getDashboardData === 'function') {
                return window.AzotaApp.getDashboardData();
            }
            return {
                user: { id: 'acc_ngocbinh', name: 'Ngọc Bình', nickname: 'NgocBinh', avatar: '🌟', grade: 'Lớp 11', role: '🎓 Học Sinh' },
                exp: 0,
                doneCount: 0,
                gpa: 0,
                accuracy: 0,
                rank: 1,
                leaderboard: []
            };
        },

        ensureNoticesLoaded: async function() {
            if (window.SchoolNewsEngine && window.SchoolNewsEngine.data && window.SchoolNewsEngine.data.generalNotices) {
                this.cachedNotices = window.SchoolNewsEngine.data.generalNotices.slice(0, 4);
                return this.cachedNotices;
            }
            if (this.cachedNotices) return this.cachedNotices;
            try {
                const res = await fetch(`data/school_news.json?_t=${Date.now()}`, { cache: 'no-store' });
                if (res.ok) {
                    const j = await res.json();
                    this.cachedNotices = (j.generalNotices || []).slice(0, 4);
                    this.renderNoticesSlotOnly();
                    return this.cachedNotices;
                }
            } catch (_) {}
            return [];
        },

        renderNoticesSlotOnly: function() {
            const slot = document.getElementById('dashboardNoticesList');
            if (!slot) return;
            const list = this.cachedNotices || (window.SchoolNewsEngine?.data?.generalNotices || []).slice(0, 4);
            if (!list || list.length === 0) {
                slot.innerHTML = `<p class="text-xs text-slate-400 py-4 text-center">Đang đồng bộ thông báo từ THPT Trần Văn Giàu...</p>`;
                return;
            }
            slot.innerHTML = list.map((n, idx) => `
                <a href="${n.link}" target="_blank" rel="noopener noreferrer"
                   class="cb-row group flex items-start gap-2.5 p-2.5 rounded-[14px] border border-[var(--cb-line)] hover:translate-x-0.5 transition-all">
                    <span class="w-5 h-5 rounded-full ${idx === 0 ? 'bg-[var(--cb-down-soft)] text-[var(--cb-down)]' : 'cb-well cb-muted'} flex items-center justify-center text-[10px] font-extrabold shrink-0 mt-0.5">
                        ${idx + 1}
                    </span>
                    <div class="min-w-0 flex-1">
                        <p class="text-[12.5px] font-semibold text-[var(--cb-text)] group-hover:text-[var(--cb-primary-ink)] line-clamp-2 leading-snug transition-colors">
                            ${n.title}
                        </p>
                        ${idx === 0 ? '<span class="inline-flex items-center gap-1 mt-1 text-[10px] font-bold text-[var(--cb-down)]"><span class="w-1.5 h-1.5 rounded-full bg-current"></span> Mới nhất</span>' : ''}
                    </div>
                </a>
            `).join('');
        },

        renderLeaderboardRowsOnly: function() {
            const listEl = document.getElementById('dashboardLeaderboardList');
            if (!listEl) return;

            const payload = this.getLiveDashboardPayload();
            const allRows = payload.leaderboard || [];
            const maxExp = allRows.length > 0 ? Math.max(1, allRows[0].points || 1) : 1;
            const q = this.lbSearch.toLowerCase();

            let rows = allRows.filter(s =>
                !q ||
                (s.name || '').toLowerCase().includes(q) ||
                (s.nickname || '').toLowerCase().includes(q) ||
                (s.grade || '').toLowerCase().includes(q)
            );

            if (!q && this.lbFilter === 'active') {
                rows = rows.filter(s => (s.doneCount || 0) > 0 || (s.points || 0) > 0);
            } else if (!q && this.lbFilter === 'aroundMe') {
                const myIdx = rows.findIndex(s => s.isCurrentUser);
                if (myIdx !== -1) {
                    rows = rows.slice(Math.max(0, myIdx - 2), Math.min(rows.length, myIdx + 3));
                }
            }

            if (rows.length === 0) {
                const emptyMsg = this.lbFilter === 'active'
                    ? 'Chưa có tài khoản nào hoàn thành đề thi. Vào Kho Đề để ghi điểm đầu tiên!'
                    : `Không tìm thấy "${this.lbSearch}" trên bảng xếp hạng.`;
                const emptyHtml = `<div class="py-8 text-center text-slate-400 text-xs">${emptyMsg}</div>`;
                if (listEl._lastHtml !== emptyHtml) {
                    listEl._lastHtml = emptyHtml;
                    listEl.innerHTML = emptyHtml;
                }
                return;
            }

            const nextHtml = rows.map((st, idx) => {
                const rank = st.rank || (idx + 1);
                const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank}`;
                const relPct = (st.points || 0) > 0
                    ? Math.max(10, Math.min(100, Math.round(((st.points || 0) / maxExp) * 100)))
                    : 0;
                const rowCls = st.isCurrentUser
                    ? 'bg-[var(--cb-pill)] text-[var(--cb-on-pill)] border-transparent shadow-sm'
                    : 'cb-row border-[var(--cb-line)] text-[var(--cb-text)]';
                const subTextCls = st.isCurrentUser
                    ? 'opacity-70'
                    : 'cb-faint';
                const expTextCls = st.isCurrentUser
                    ? 'text-[var(--cb-on-pill)]'
                    : 'text-[var(--cb-text)]';
                const barFillCls = st.isCurrentUser
                    ? 'bg-white/10'
                    : 'bg-[var(--cb-primary-soft)] opacity-45';
                const adminPill = st.isAdmin
                    ? '<span class="px-1.5 py-0.2 rounded-full text-[9px] font-black uppercase tracking-wider bg-amber-500/20 text-amber-400 border border-amber-400/30">Admin</span>'
                    : '';
                const statSummary = (st.doneCount || 0) > 0
                    ? `TB ${st.gpa}đ • ${st.accuracy}%`
                    : ((st.points || 0) > 0 ? 'Luyện tập tích cực' : 'Chưa có hoạt động');
                const streakBadge = (st.streak || 0) > 0
                    ? `<span class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-black ${st.isCurrentUser ? 'bg-orange-500/25 text-orange-300 dark:bg-orange-500/15 dark:text-orange-600' : 'bg-orange-500/15 text-orange-500 dark:text-amber-300'} border border-orange-500/25">🔥 ${st.streak}</span>`
                    : '';

                const customProf = (window.AsetaSocialProfile && window.AsetaSocialProfile.getProfile) ? window.AsetaSocialProfile.getProfile(st.id) : null;
                const displayName = (customProf && customProf.displayName) || st.name;
                const avatarHtml = (window.AsetaSocialProfile && window.AsetaSocialProfile.renderAvatarInner)
                    ? window.AsetaSocialProfile.renderAvatarInner(st.id, 'text-base')
                    : (st.avatar || '🎓');

                return `
                    <div onclick="window.AsetaSocialProfile && window.AsetaSocialProfile.open('${st.id}')"
                         title="Bấm xem trang cá nhân của ${displayName.replace(/"/g, '')}"
                         style="animation-delay: ${Math.min(idx * 22, 180)}ms"
                         class="bento-card-enter relative overflow-hidden flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl border hover:translate-x-1 transition-all duration-200 cursor-pointer ${rowCls}">
                        <!-- Proportional subtle EXP progress fill -->
                        <div class="absolute inset-y-0 left-0 pointer-events-none transition-all duration-700 ${barFillCls}" style="width: ${relPct}%"></div>

                        <div class="relative z-10 flex items-center gap-3 min-w-0">
                            <span class="w-7 text-center font-black text-xs shrink-0">${medal}</span>
                            <div class="w-9 h-9 rounded-full overflow-hidden bg-slate-200 dark:bg-white/10 flex items-center justify-center shrink-0">
                                ${avatarHtml}
                            </div>
                            <div class="min-w-0">
                                <div class="flex items-center gap-1.5 flex-wrap">
                                    <span class="text-xs sm:text-sm font-black truncate">${displayName}</span>
                                    ${adminPill}
                                    ${st.isCurrentUser ? '<span class="px-1.5 py-0.2 rounded-full text-[9px] font-black uppercase tracking-wider bg-sky-500 text-white">Bạn</span>' : ''}
                                    ${streakBadge}
                                </div>
                                <div class="text-[11px] truncate ${subTextCls}">
                                    @${st.nickname || 'hocsinh'} • ${st.grade || 'Lớp 11'} • ${st.doneCount || 0} đề
                                </div>
                            </div>
                        </div>
                        <div class="relative z-10 text-right shrink-0">
                            <div class="text-xs sm:text-sm font-black font-mono ${expTextCls}">
                                ${(st.points || 0).toLocaleString('vi-VN')} EXP
                            </div>
                            <div class="text-[10px] font-semibold ${subTextCls}">
                                ${statSummary}
                            </div>
                        </div>
                    </div>
                `;
            }).join('');
            if (listEl._lastHtml !== nextHtml) {
                listEl._lastHtml = nextHtml;
                listEl.innerHTML = nextHtml;
            }
        },

        _lastDashMetricsSig: null,

        refreshLiveMetrics: function() {
            const container = document.getElementById('dashboardHubContainer');
            if (!container || !document.getElementById('dashboardLeaderboardList')) return;
            const payload = this.getLiveDashboardPayload();
            const lv = this.getLevelInfo(payload.exp);
            const streak = this.getRealStreak();
            const sig = `${payload.exp || 0}|${payload.doneCount || 0}|${payload.gpa || 0}|${payload.accuracy || 0}|${payload.rank || 1}|${streak.count || 0}|${streak.didStudyToday ? 1 : 0}`;

            // If EXP / Level / GPA / Done Count / Streak changed (e.g. after Cloud Sync or finishing an exam),
            // re-render the full Dashboard cards cleanly (without triggering another Cloud sync loop)
            if (this._lastDashMetricsSig && this._lastDashMetricsSig !== sig) {
                this.renderDashboard('dashboardHubContainer', true);
                return;
            }
            this._lastDashMetricsSig = sig;

            const expEl = document.getElementById('dashAnimatedExp');
            if (expEl) expEl.textContent = (payload.exp || 0).toLocaleString('vi-VN');
            const barEl = document.getElementById('dashExpBarFill');
            if (barEl) barEl.style.width = `${Math.max(payload.exp > 0 ? 6 : 0, lv.pct)}%`;
            const streakEl = document.getElementById('dashAnimatedStreak');
            if (streakEl) streakEl.textContent = String(streak.count || 0);
            const rankEl = document.getElementById('dashLiveRankNum');
            if (rankEl) rankEl.textContent = `#${payload.rank || 1}`;
            this.renderLeaderboardRowsOnly();
        },

        activeSubjectIdx: 0,
        _subjectSeriesCache: null,

        getSubjectBreakdown: function() {
            const exams = Array.isArray(window.INITIAL_EXAMS) ? window.INITIAL_EXAMS : [];
            const defs = [
                { key: 'Địa Lí', short: 'Địa Lí', icon: '🌍', actionType: 'folder', folder: 'Địa Lí' },
                { key: 'Tiếng Anh', short: 'Tiếng Anh', icon: '🇬🇧', actionType: 'folder', folder: 'Tiếng Anh' },
                { key: 'Lịch Sử', short: 'Lịch Sử', icon: '🏛️', actionType: 'folder', folder: 'Lịch Sử' },
                { key: 'GDKT&PL', short: 'GDKT&PL', icon: '⚖️', actionType: 'folder', folder: 'GDKT&PL' },
                { key: 'Tin Học', short: 'Tin Học', icon: '💻', actionType: 'folder', folder: 'Tin Học' },
                { key: 'Học Tự Luận', short: 'Tự Luận', icon: '✍️', actionType: 'essay' }
            ];
            const history = (window.AsetaStorage && window.AsetaStorage.getExamHistory)
                ? window.AsetaStorage.getExamHistory(false)
                : [];
            const vocabStats = (window.VocabHub && window.VocabHub.getSummary)
                ? window.VocabHub.getSummary()
                : { totalWords: 192, masteredCount: 0 };

            const series = defs.map(d => {
                const subExams = exams.filter(e => e && e.subject === d.key);
                const qCount = d.key === 'Tiếng Anh'
                    ? (subExams.reduce((s, e) => s + ((e.questions && e.questions.length) || 0), 0) + (vocabStats.totalWords || 192))
                    : subExams.reduce((s, e) => s + ((e.questions && e.questions.length) || 0), 0);
                const myAttempts = history.filter(h => h && h.subject === d.key);
                const avgScore = myAttempts.length > 0
                    ? Number((myAttempts.reduce((s, h) => s + (Number(h.score) || 0), 0) / myAttempts.length).toFixed(1))
                    : 0;
                return {
                    ...d,
                    examCount: subExams.length,
                    qCount: Math.max(10, qCount),
                    attempts: myAttempts.length,
                    avgScore
                };
            });
            this._subjectSeriesCache = series;
            return series;
        },

        selectSubjectBar: function(idx, openOnClick = false) {
            const series = this._subjectSeriesCache || this.getSubjectBreakdown();
            if (!series[idx]) return;
            if (openOnClick && this.activeSubjectIdx === idx) {
                this.openSubjectAction(idx);
                return;
            }
            this.activeSubjectIdx = idx;
            const rawTop = Math.max(100, ...series.map(s => s.qCount));
            const yStep = [25, 50, 100, 150, 200].find(st => st * 4 >= rawTop * 1.08) || 100;
            const maxQ = yStep * 4;
            const item = series[idx];
            const fillPct = Math.max(12, Math.min(96, Math.round((item.qCount / maxQ) * 100)));

            const lensWrap = document.getElementById('cbSubjectLensWrap');
            const lensFill = document.getElementById('cbSubjectLensFill');
            const detailBar = document.getElementById('cbSubjectDetailBar');

            if (lensWrap) lensWrap.style.transform = `translateX(${idx * 100}%)`;
            if (lensFill) lensFill.style.transform = `translateY(${100 - fillPct}%)`;

            if (detailBar) {
                detailBar.innerHTML = `
                    <div class="flex items-center gap-2.5 min-w-0 flex-wrap">
                        <span class="inline-flex items-center gap-1.5 font-bold text-[13.5px] text-[var(--cb-text)]">
                            <span>${item.icon}</span><span>${item.short}</span>
                        </span>
                        <span class="cb-faint text-xs">•</span>
                        <span class="text-xs cb-muted"><strong class="font-mono text-[var(--cb-text)]">${item.examCount}</strong> đề</span>
                        <span class="cb-faint text-xs">•</span>
                        <span class="text-xs cb-muted"><strong class="font-mono text-[var(--cb-text)]">${item.qCount}</strong> câu/từ</span>
                        <span class="cb-faint text-xs hidden sm:inline">•</span>
                        <span class="text-xs cb-muted hidden sm:inline">Đã luyện: <strong class="font-mono text-[var(--cb-text)]">${item.attempts}</strong> lượt</span>
                        <span class="cb-faint text-xs hidden md:inline">•</span>
                        <span class="text-xs cb-muted hidden md:inline">TB: <strong class="font-mono text-[var(--cb-text)]">${item.avgScore > 0 ? item.avgScore + 'đ' : 'Chưa thi'}</strong></span>
                    </div>
                    <button type="button" onclick="DashboardHubEngine.openSubjectAction(${idx})" class="cb-btn cb-btn-ink cb-btn-sm shrink-0">
                        <span>Vào ôn ${item.short}</span><span>→</span>
                    </button>
                `;
            }
            document.querySelectorAll('[data-cb-subj-lbl]').forEach((el, i) => {
                el.classList.toggle('font-bold', i === idx);
                el.classList.toggle('text-[var(--cb-text)]', i === idx);
                el.classList.toggle('cb-faint', i !== idx);
            });
            document.querySelectorAll('[data-cb-subj-val]').forEach((el, i) => {
                el.classList.toggle('font-bold', i === idx);
                el.classList.toggle('text-[var(--cb-primary-ink)]', i === idx);
                el.classList.toggle('cb-faint', i !== idx);
            });
        },

        openSubjectAction: function(idx) {
            const series = this._subjectSeriesCache || this.getSubjectBreakdown();
            const item = series[idx];
            if (!item || !window.AzotaApp) return;
            if (item.actionType === 'essay') {
                if (typeof window.AzotaApp.openEssayStudy === 'function') {
                    window.AzotaApp.openEssayStudy();
                } else {
                    window.AzotaApp.openFileExplorer('Hoc_Tu_Luan');
                }
                return;
            }
            if (typeof window.AzotaApp.openFileExplorer === 'function') {
                window.AzotaApp.openFileExplorer(item.folder || item.key || 'root');
            }
        },

        // =========================================================================
        // VIEW 1: CORBEL FLAGSHIP ANALYTICS & STUDY DASHBOARD (100% REAL CLOUD DATA)
        // =========================================================================
        renderDashboard: function(containerId = 'dashboardHubContainer', skipCloudSync = false) {
            const container = document.getElementById(containerId);
            if (!container) return;

            const payload = this.getLiveDashboardPayload();
            const u = payload.user;
            const lv = this.getLevelInfo(payload.exp);
            const streak = this.getRealStreak();
            const weekDays = this.getWeekDaysStrip(streak);
            const bars = this.getAnalyticsBars();
            const totalExamsCatalog = Array.isArray(window.INITIAL_EXAMS) ? window.INITIAL_EXAMS.length : 18;
            const doneCount = Number(payload.doneCount) || 0;
            const hasRealExams = doneCount > 0 || bars.length > 0;
            this._lastDashMetricsSig = `${payload.exp || 0}|${doneCount}|${payload.gpa || 0}|${payload.accuracy || 0}|${payload.rank || 1}|${streak.count || 0}|${streak.didStudyToday ? 1 : 0}`;
            const doneShare = Math.min(1, doneCount / Math.max(1, totalExamsCatalog));
            const vocabStats = (window.VocabHub && window.VocabHub.getSummary)
                ? window.VocabHub.getSummary()
                : { totalWords: 192, masteredCount: 0 };

            // Compute Corbel 0-100 Performance Score from real GPA, accuracy, completion & streak
            const rawScore = hasRealExams
                ? Math.min(100, Math.round((Number(payload.gpa || 0) * 6.5) + (Number(payload.accuracy || 0) * 0.22) + Math.min(13, (streak.count || 0) * 3 + doneCount * 1.5)))
                : Math.min(100, Math.round(Math.min(45, (payload.exp || 0) / 10) + (streak.count || 0) * 5 + (vocabStats.masteredCount || 0) * 0.3));
            const perfScore = Math.max(0, Math.min(100, rawScore));

            const perfHeadline = perfScore >= 85
                ? 'Vượt tiến độ ôn tập'
                : (perfScore >= 60 ? 'Phong độ ổn định' : (doneCount > 0 || (payload.exp || 0) > 0 ? 'Đang tăng tốc học tập' : 'Sẵn sàng khởi động CK1'));
            const perfNote = hasRealExams
                ? `Trung bình ${payload.gpa}đ (${payload.accuracy}% chính xác) qua ${doneCount} đề. Tiếp tục giữ nhịp nhé!`
                : 'Làm thử 1 đề trắc nghiệm hoặc khảo 10 từ vựng Anh để kích hoạt điểm hiệu suất & chuỗi ngày học!';

            // Build Corbel 31-tick Gauge SVG geometry
            const TICKS = 31;
            const litTicks = perfScore > 0 ? Math.round((perfScore / 100) * (TICKS - 1)) : -1;
            const tickSvg = Array.from({ length: TICKS }, (_, i) => {
                const a = Math.PI - (i / (TICKS - 1)) * Math.PI;
                const r1 = 104, r2 = i % 5 === 0 ? 113 : 109;
                const x1 = (120 + r1 * Math.cos(a)).toFixed(1);
                const y1 = (125 - r1 * Math.sin(a)).toFixed(1);
                const x2 = (120 + r2 * Math.cos(a)).toFixed(1);
                const y2 = (125 - r2 * Math.sin(a)).toFixed(1);
                return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="var(--cb-primary)" stroke-width="2" stroke-linecap="round" opacity="${i <= litTicks ? '0.88' : '0.16'}" />`;
            }).join('');

            const knobAngle = Math.PI - (perfScore / 100) * Math.PI;
            const kx = (120 + 90 * Math.cos(knobAngle)).toFixed(1);
            const ky = (125 - 90 * Math.sin(knobAngle)).toFixed(1);
            const arcDash = `${perfScore} 100`;

            // Sparkline points for Tile 2 (GPA)
            const sparkPts = hasRealExams
                ? bars.slice(-7).map(b => Math.max(15, Math.min(100, b.h || 50)))
                : [28, 36, 32, 48, 44, 58, 66];
            const sparkXY = sparkPts.map((v, i) => [4 + i * (76 / Math.max(1, sparkPts.length - 1)), 35 - (v / 100) * 28]);
            const sparkPath = sparkXY.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
            const sparkEnd = sparkXY[sparkXY.length - 1] || [80, 18];

            // MiniBars for Tile 1 (EXP progression)
            const expMiniBars = [
                Math.max(22, Math.round(lv.pct * 0.45)),
                Math.max(38, Math.round(lv.pct * 0.72)),
                Math.max(55, Math.min(96, lv.pct || 62))
            ];

            // 7-Day Equaliser bars for Tile 4 (Day Streak)
            const eqHeights = weekDays.map(d => d.isActive ? 92 : (d.isToday ? 46 : 22));

            // Subject breakdown (clean 2x3 interactive cards — zero busy axes!)
            const subjSeries = this.getSubjectBreakdown();
            const firstName = String(u.name || 'Học Sinh').replace(/\s*\([^)]*\)\s*/g, '').trim();
            const expNeedNext = Math.max(1, (lv.xpPerLevel || 500) - (lv.currentInLevel || 0));

            // Monochrome Lucide SVG icon per subject for ultra-clean Corbel look
            const subjIcons = {
                'Địa Lí': '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>',
                'Tiếng Anh': '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m5 8 6 6"/><path d="m4 14 6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/><path d="m22 22-5-10-5 10"/><path d="M14 18h6"/></svg>',
                'Lịch Sử': '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
                'GDKT&PL': '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="M7 21h10"/><path d="M12 3v18"/><path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/></svg>',
                'Tin Học': '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>',
                'Tự Luận': '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z"/></svg>'
            };

            // Minimalist 7-day dot strip for Focus Card
            const miniWeekDotsHtml = weekDays.map(d => {
                const activeBg = d.isActive ? 'var(--cb-oc-2)' : (d.isToday ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.09)');
                const textColor = d.isActive ? '#14202a' : 'rgba(243,247,248,0.75)';
                return `
                    <div class="flex flex-col items-center gap-1.5 flex-1" title="${d.label} (${d.dateNum}) ${d.isActive ? '• Đã học' : (d.isToday ? '• Hôm nay' : '• Chưa học')}">
                        <span class="w-7 h-7 rounded-full flex items-center justify-center text-[10.5px] font-bold transition-transform"
                              style="background:${activeBg}; color:${textColor}; ${d.isToday && !d.isActive ? 'box-shadow:inset 0 0 0 1.5px rgba(255,255,255,0.55);' : ''}">
                            ${d.label.replace('T', '')}
                        </span>
                    </div>
                `;
            }).join('');

            container.innerHTML = `
                <div class="space-y-6">
                    <!-- ROW 0: AIRY EDITORIAL WELCOME HEADER -->
                    <div class="flex flex-wrap items-end justify-between gap-4">
                        <div class="space-y-1.5">
                            <h1 class="text-[30px] sm:text-[36px] font-bold leading-[1.05] tracking-[-0.03em] text-[var(--cb-text)]">
                                Chào, ${firstName}
                            </h1>
                            <div class="flex flex-wrap items-center gap-2 text-[13px] cb-faint">
                                <span>Lớp 11A7</span>
                                <span>•</span>
                                <span>Hạng <strong class="text-[var(--cb-text)]">#${payload.rank}</strong></span>
                                <span class="hidden sm:inline">•</span>
                                <button type="button" onclick="AzotaApp.showView('examSchedule')" class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full cb-well text-[12px] font-semibold text-[var(--cb-text)] hover:opacity-80 transition-opacity cursor-pointer">
                                    <span class="w-1.5 h-1.5 rounded-full" style="background:var(--cb-warn)"></span>
                                    <span>HK1:</span>
                                    <span id="dashHk1LiveClock" class="font-mono">03d : 12h</span>
                                </button>
                            </div>
                        </div>

                        <div class="flex items-center gap-2.5">
                            <button type="button" onclick="AzotaApp.openFileExplorer('root')" class="cb-btn">
                                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2"/></svg>
                                <span>Kho Đề</span>
                            </button>
                            <button type="button" onclick="AzotaApp.startRandomMockQuiz()" class="cb-btn cb-btn-ink">
                                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/></svg>
                                <span>Luyện Đề Ngay</span>
                            </button>
                        </div>
                    </div>

                    <!-- ROW 1: 3 SPACIOUS MINIMALIST METRIC CARDS (ZERO CLUTTER) -->
                    <section aria-label="Tổng quan nhanh" class="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <!-- Card 1: EXP & Level -->
                        <article onclick="AzotaApp.openLeaderboard()" class="cb-tile cb-sky cb-land flex flex-col justify-between gap-4 p-5 sm:p-6 cursor-pointer" style="animation-delay:40ms">
                            <div class="flex items-center justify-between">
                                <span class="cb-muted text-[13px] font-semibold">Điểm kinh nghiệm</span>
                                <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full cb-well">Cấp ${lv.level}</span>
                            </div>
                            <div class="flex items-end justify-between gap-3">
                                <div>
                                    <p class="text-[32px] font-bold leading-none tracking-[-0.03em] font-mono">
                                        <span id="dashAnimatedExp">${(payload.exp || 0).toLocaleString('vi-VN')}</span><span class="text-sm font-semibold ml-1 opacity-70">EXP</span>
                                    </p>
                                    <p class="cb-faint text-xs mt-2">Còn ${expNeedNext} EXP lên Cấp ${lv.level + 1}</p>
                                </div>
                                <div class="flex h-[36px] items-stretch gap-[5px] shrink-0" aria-hidden="true">
                                    ${expMiniBars.map((h, i) => `
                                        <span class="cb-well relative w-[10px] overflow-hidden rounded-[5px]">
                                            <span class="absolute inset-x-0 bottom-0 rounded-[5px]" style="height:${h}%; background:${i === 2 ? 'var(--cb-primary)' : 'var(--cb-c2)'}"></span>
                                        </span>
                                    `).join('')}
                                </div>
                            </div>
                        </article>

                        <!-- Card 2: Average Score & Class Rank -->
                        <article onclick="AzotaApp.showView('history')" class="cb-tile cb-mint cb-land flex flex-col justify-between gap-4 p-5 sm:p-6 cursor-pointer" style="animation-delay:95ms">
                            <div class="flex items-center justify-between">
                                <span class="cb-muted text-[13px] font-semibold">Điểm trung bình</span>
                                <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full cb-well whitespace-nowrap">Hạng <span id="dashLiveRankNum">#${payload.rank}</span></span>
                            </div>
                            <div class="flex items-end justify-between gap-3">
                                <div>
                                    <p id="dashAnimatedAcc" class="text-[30px] font-bold leading-none tracking-[-0.03em] ${hasRealExams ? 'font-mono' : ''}">
                                        ${hasRealExams ? `${payload.gpa}đ` : 'Chưa thi'}
                                    </p>
                                    <p class="cb-faint text-xs mt-2">${hasRealExams ? `Chính xác ${payload.accuracy}%` : 'Làm 1 đề để có điểm'}</p>
                                </div>
                                <svg viewBox="0 0 84 40" class="h-9 w-[76px] overflow-visible shrink-0" aria-hidden="true">
                                    <path d="${sparkPath} L80 40 L4 40 Z" fill="var(--cb-c1)" opacity="0.14" />
                                    <path d="${sparkPath}" fill="none" stroke="var(--cb-c1)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
                                    <circle cx="${sparkEnd[0].toFixed(1)}" cy="${sparkEnd[1].toFixed(1)}" r="3.2" fill="var(--cb-surface)" stroke="var(--cb-c1)" stroke-width="2.2" />
                                </svg>
                            </div>
                        </article>

                        <!-- Card 3: Exam Progress & Streak -->
                        <article onclick="AzotaApp.openFileExplorer('root')" class="cb-tile cb-lemon cb-land flex flex-col justify-between gap-4 p-5 sm:p-6 cursor-pointer" style="animation-delay:150ms">
                            <div class="flex items-center justify-between">
                                <span class="cb-muted text-[13px] font-semibold">Tiến độ ôn thi</span>
                                <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full cb-well font-mono">Chuỗi <span id="dashAnimatedStreak">${streak.count}</span> ngày</span>
                            </div>
                            <div class="flex items-end justify-between gap-3">
                                <div>
                                    <p class="text-[32px] font-bold leading-none tracking-[-0.03em] font-mono">
                                        ${doneCount}<span class="text-base font-semibold opacity-65">/${totalExamsCatalog}</span>
                                    </p>
                                    <p class="cb-faint text-xs mt-2">Đề thi đã hoàn thành</p>
                                </div>
                                <span class="relative h-[44px] w-[44px] shrink-0" aria-hidden="true">
                                    <svg viewBox="0 0 44 44" class="h-full w-full -rotate-90">
                                        <circle cx="22" cy="22" r="17" fill="none" stroke-width="5" stroke="var(--cb-well)" />
                                        <circle cx="22" cy="22" r="17" fill="none" stroke-width="5" stroke="var(--cb-c3)" stroke-linecap="round" pathLength="100" stroke-dasharray="${Math.max(4, Math.round(doneShare * 100))} 100" />
                                    </svg>
                                    <b class="absolute inset-0 grid place-items-center text-[11px] font-bold">${Math.round(doneShare * 100)}%</b>
                                </span>
                            </div>
                        </article>
                    </section>

                    <!-- ROW 2 (12-COL): 2x3 CLEAN SUBJECT CARDS (7) + DARK OCEAN FOCUS CARD (5) -->
                    <div class="grid grid-cols-1 xl:grid-cols-12 gap-5">
                        <!-- Left 7: Inviting 1-Click Subject Bento Grid -->
                        <section class="cb-pane cb-land xl:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-4" style="animation-delay:210ms">
                            <header class="flex items-center justify-between gap-2">
                                <div>
                                    <h2 class="text-[16px] font-bold tracking-tight">Chọn môn ôn tập</h2>
                                    <p class="cb-faint text-xs mt-0.5">Chạm vào môn bất kỳ để mở kho đề ngay</p>
                                </div>
                                <button type="button" onclick="AzotaApp.openFileExplorer('root')" class="cb-btn cb-btn-sm">
                                    <span>Tất cả</span>
                                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg>
                                </button>
                            </header>

                            <div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
                                ${subjSeries.map((s, idx) => `
                                    <button type="button"
                                            onclick="DashboardHubEngine.openSubjectAction(${idx})"
                                            class="cb-subj-card group text-left p-4 flex flex-col justify-between gap-4 cursor-pointer">
                                        <div class="flex items-center justify-between">
                                            <span class="w-9 h-9 rounded-xl cb-well flex items-center justify-center text-[var(--cb-text)] group-hover:scale-105 transition-transform">
                                                ${subjIcons[s.short] || subjIcons['Tự Luận']}
                                            </span>
                                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="cb-faint opacity-50 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
                                        </div>
                                        <div>
                                            <div class="text-[14.5px] font-bold text-[var(--cb-text)] leading-tight">${s.short}</div>
                                            <div class="text-[12px] cb-faint mt-1 font-mono">${s.examCount} đề • ${s.qCount} câu</div>
                                        </div>
                                    </button>
                                `).join('')}
                            </div>
                        </section>

                        <!-- Right 5: Sleek Dark Ocean Readiness & Weekly Cadence Card -->
                        <section class="cb-ocean cb-land xl:col-span-5 p-5 sm:p-6 flex flex-col justify-between gap-4" style="animation-delay:260ms">
                            <header class="flex items-center justify-between">
                                <h2 class="text-[15.5px] font-bold">Mức độ sẵn sàng</h2>
                                <span class="text-[11px] px-2.5 py-0.5 rounded-full cb-well font-semibold">${perfHeadline}</span>
                            </header>

                            <div class="relative mx-auto w-full max-w-[235px]">
                                <svg viewBox="0 0 240 136" class="block h-auto w-full overflow-visible" role="img" aria-label="Mức độ sẵn sàng ${perfScore} trên 100">
                                    <defs>
                                        <linearGradient id="cbGaugeGrad" x1="0" x2="1" y1="0" y2="0">
                                            <stop offset="0%" style="stop-color:var(--cb-c2)" />
                                            <stop offset="55%" style="stop-color:var(--cb-c1)" />
                                            <stop offset="100%" style="stop-color:var(--cb-c4)" />
                                        </linearGradient>
                                    </defs>
                                    <g>${tickSvg}</g>
                                    <path d="M30 125 A90 90 0 0 1 210 125" fill="none" stroke="var(--cb-well)" stroke-width="15" stroke-linecap="round" />
                                    <path d="M30 125 A90 90 0 0 1 210 125" fill="none" stroke="url(#cbGaugeGrad)" stroke-width="15" stroke-linecap="round" pathLength="100" stroke-dasharray="${arcDash}" />
                                    <circle r="9.5" cx="${kx}" cy="${ky}" fill="var(--cb-surface)" stroke="var(--cb-primary)" stroke-width="3" />
                                    <circle r="3.8" cx="${kx}" cy="${ky}" fill="var(--cb-primary)" />
                                </svg>
                                <div class="absolute inset-x-0 bottom-0 grid justify-items-center">
                                    <p class="flex items-baseline gap-1">
                                        <b class="text-[36px] font-bold leading-none tracking-[-0.035em] font-mono">${perfScore}</b>
                                        <span class="cb-faint text-xs font-mono">/ 100</span>
                                    </p>
                                </div>
                            </div>

                            <!-- Minimal 7-Day Study Dots -->
                            <div class="space-y-2 pt-3 border-t border-[var(--cb-line)]">
                                <div class="flex items-center justify-between text-[11px] cb-faint">
                                    <span>Tuần này</span>
                                    <span>${streak.didStudyToday ? 'Hôm nay đã học' : 'Hôm nay chưa học'}</span>
                                </div>
                                <div class="flex items-center justify-between gap-1">
                                    ${miniWeekDotsHtml}
                                </div>
                            </div>

                            <button type="button" onclick="AzotaApp.startRandomMockQuiz()" class="w-full py-2.5 px-4 rounded-full bg-white text-[#14202a] hover:opacity-90 font-bold text-xs flex items-center justify-center gap-1.5 transition-opacity cursor-pointer">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/></svg>
                                <span>Làm thử 1 đề ngay</span>
                            </button>
                        </section>
                    </div>

                    <!-- ROW 3 (12-COL): CLEAN LEADERBOARD (7) + SCHOOL NOTICES & EXAM SCHEDULE (5) -->
                    <div class="grid grid-cols-1 xl:grid-cols-12 gap-5">
                        <!-- Left 7: Minimalist Class 11A7 Leaderboard -->
                        <section class="cb-pane cb-land xl:col-span-7 p-5 sm:p-6 space-y-4" style="animation-delay:310ms">
                            <div class="flex items-center justify-between gap-3 flex-wrap">
                                <div class="flex items-center gap-2">
                                    <h3 class="text-[15.5px] font-bold tracking-tight">Bảng Xếp Hạng 11A7</h3>
                                    <span data-progress-sync-badge class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold" style="background:var(--cb-up-soft); color:var(--cb-up)">
                                        <span class="w-1.5 h-1.5 rounded-full bg-current"></span>
                                        <span>Live</span>
                                    </span>
                                    <button type="button" onclick="window.AsetaProgressCloud && window.AsetaProgressCloud.manualSync()" class="cb-btn cb-btn-sm !h-7 !w-7 !p-0" title="Làm mới BXH" aria-label="Làm mới BXH">
                                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg>
                                    </button>
                                </div>

                                <div class="flex items-center gap-2">
                                    <div class="relative w-36 sm:w-44">
                                        <input type="text"
                                               value="${this.lbSearch}"
                                               oninput="DashboardHubEngine.setLeaderboardSearch(this.value)"
                                               placeholder="Tìm bạn..."
                                               class="cb-input !h-8 !pl-8 !text-xs">
                                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="absolute left-2.5 top-1/2 -translate-y-1/2 cb-faint pointer-events-none" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
                                    </div>
                                </div>
                            </div>

                            <div id="dashboardLeaderboardList" class="space-y-2 max-h-[340px] overflow-y-auto pr-1 school-scrollbar"></div>
                        </section>

                        <!-- Right 5: Clean School Notices & Quick Exam Schedule -->
                        <section class="cb-pane cb-land xl:col-span-5 p-5 sm:p-6 flex flex-col justify-between gap-4" style="animation-delay:350ms">
                            <div class="space-y-3.5">
                                <div class="flex items-center justify-between gap-2">
                                    <h3 class="text-[15.5px] font-bold tracking-tight">Tin THPT Trần Văn Giàu</h3>
                                    <button type="button" onclick="window.SchoolNewsEngine && window.SchoolNewsEngine.openModal()" class="cb-btn cb-btn-sm">
                                        <span>Tất cả</span>
                                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg>
                                    </button>
                                </div>

                                <!-- Compact HK1 Schedule Shortcut -->
                                <button type="button" onclick="AzotaApp.showView('examSchedule')" class="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl cb-well hover:opacity-90 transition-opacity text-left cursor-pointer">
                                    <div class="flex items-center gap-2.5 min-w-0">
                                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="shrink-0 opacity-75" aria-hidden="true"><path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/></svg>
                                        <span class="text-xs font-semibold truncate">Lịch thi HK1 (14/12 – 22/12)</span>
                                    </div>
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="shrink-0 cb-faint" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
                                </button>

                                <div id="dashboardNoticesList" class="space-y-2"></div>
                            </div>
                        </section>
                    </div>
                </div>
            `;

            this.renderLeaderboardRowsOnly();
            this.renderNoticesSlotOnly();
            this.ensureNoticesLoaded();
            this.startDashboardHk1Ticker();

            if (!skipCloudSync && window.AsetaProgressCloud && typeof window.AsetaProgressCloud.syncFromCloud === 'function') {
                window.AsetaProgressCloud.syncFromCloud(true);
            }

            // Smooth count-up on EXP & Streak
            requestAnimationFrame(() => {
                this.animateCountUp(document.getElementById('dashAnimatedExp'), payload.exp || 0, 850);
                const realStreakCount = Number(streak.count) || 0;
                if (realStreakCount > 0) {
                    this.animateCountUp(document.getElementById('dashAnimatedStreak'), realStreakCount, 600, (v) => String(v));
                }
            });
        },

        // =========================================================================
        // =========================================================================
        // VIEW 2: KHO CHỨC NĂNG & TIỆN ÍCH (TINH GỌN • DỄ NHÌN • DỄ BẤM)
        // =========================================================================
        utilCategory: 'all',

        setUtilitiesCategory: function(cat) {
            this.utilCategory = cat || 'all';
            this.renderUtilities('utilitiesHubContainer');
        },

        renderUtilities: function(containerId = 'utilitiesHubContainer') {
            const container = document.getElementById(containerId);
            if (!container) return;

            const daysInfo = window.ExamScheduleEngine
                ? window.ExamScheduleEngine.getDaysRemaining()
                : { days: 18, started: false };
            const countdownLabel = daysInfo.started ? 'Đang thi HK1' : `Còn ${daysInfo.days} ngày`;

            let attemptsCount = 0;
            try {
                const arr = JSON.parse(localStorage.getItem('azota_exam_history') || '[]');
                if (Array.isArray(arr)) attemptsCount = arr.length;
            } catch (_) {}

            const vocabSummary = (window.VocabHub && window.VocabHub.getSummary)
                ? window.VocabHub.getSummary()
                : { totalWords: 192, masteredCount: 0 };

            const svg = {
                book: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>',
                calendar: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/></svg>',
                calc: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect width="16" height="20" x="4" y="2" rx="2"/><line x1="8" x2="16" y1="6" y2="6"/><line x1="16" x2="16" y1="14" y2="18"/><path d="M16 10h.01"/><path d="M12 10h.01"/><path d="M8 10h.01"/><path d="M12 14h.01"/><path d="M8 14h.01"/><path d="M12 18h.01"/><path d="M8 18h.01"/></svg>',
                camera: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>',
                pen: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z"/></svg>',
                bookmark: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>',
                clock: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
                bell: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>',
                image: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>',
                sliders: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/></svg>',
                lang: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m5 8 6 6"/><path d="m4 14 6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/><path d="m22 22-5-10-5 10"/><path d="M14 18h6"/></svg>',
                arrow: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>'
            };

            const quickShortcuts = [
                {
                    title: 'Thời Khóa Biểu & Balo',
                    sub: 'Lịch học 11A7 & soạn sách vở',
                    icon: svg.calendar,
                    tone: 'sky',
                    action: 'AzotaApp.openTimetable()'
                },
                {
                    title: 'Tính Điểm VietSchool',
                    sub: 'Tính ĐTB môn & xếp loại TT22',
                    icon: svg.calc,
                    tone: 'mint',
                    action: "AzotaApp.showView('gradeCalc')"
                },
                {
                    title: 'Học Từ Vựng Anh 11',
                    sub: `Đã thuộc ${vocabSummary.masteredCount}/${vocabSummary.totalWords} từ`,
                    icon: svg.lang,
                    tone: 'lemon',
                    action: "if(window.VocabHub){window.VocabHub.open('topics');}else{AzotaApp.openFileExplorer('Tiếng Anh');}"
                }
            ];

            const allCards = [
                {
                    cat: 'study',
                    title: 'Kho Lời Giải & Bài Mẫu',
                    desc: 'Ảnh bài giải theo môn, cập nhật trực tiếp.',
                    icon: svg.camera,
                    badge: 'Live',
                    action: "AzotaApp.showView('solutions')"
                },
                {
                    cat: 'study',
                    title: 'Học Tự Luận',
                    desc: 'Flashcard từ khóa, điền chỗ trống & chấm điểm.',
                    icon: svg.pen,
                    badge: 'Tự luận',
                    action: "AzotaApp.openEssayStudy()"
                },
                {
                    cat: 'study',
                    title: 'Từ Vựng Anh 11',
                    desc: '9 chủ đề Units 3–4–5, Cô khảo & Flashcard.',
                    icon: svg.lang,
                    badge: `${vocabSummary.masteredCount}/${vocabSummary.totalWords}`,
                    action: "if(window.VocabHub){window.VocabHub.open('topics');}else{AzotaApp.openFileExplorer('Tiếng Anh');}"
                },
                {
                    cat: 'study',
                    title: 'Sổ Tay Câu Hay Sai',
                    desc: 'Ôn nhanh những câu khó & câu đã đánh dấu.',
                    icon: svg.bookmark,
                    badge: 'Ôn lỗi',
                    action: "AzotaApp.showView('notebook')"
                },
                {
                    cat: 'study',
                    title: 'Lịch Sử Làm Bài',
                    desc: 'Xem điểm số, thời gian & đáp án chi tiết.',
                    icon: svg.clock,
                    badge: `${attemptsCount} lượt`,
                    action: "AzotaApp.showView('history')"
                },
                {
                    cat: 'school',
                    title: 'Lịch Thi & Đề Cương HK1',
                    desc: 'Lịch thi 14/12 – 22/12 & trọn bộ 14 đề cương.',
                    icon: svg.calendar,
                    badge: countdownLabel,
                    badgeId: 'dashboardHk1Countdown',
                    action: "AzotaApp.showView('examSchedule')"
                },
                {
                    cat: 'school',
                    title: 'Thông Báo THPT TVG',
                    desc: 'Lịch công tác tuần, thực đơn bán trú & BGH.',
                    icon: svg.bell,
                    badge: 'TVG',
                    action: "window.SchoolNewsEngine ? window.SchoolNewsEngine.openModal() : AzotaApp.openSchoolNews()"
                },
                {
                    cat: 'school',
                    title: 'Thời Khóa Biểu 11A7',
                    desc: 'Lịch học 2 buổi & danh sách sách vở cần mang.',
                    icon: svg.book,
                    badge: '11A7',
                    action: 'AzotaApp.openTimetable()'
                },
                {
                    cat: 'school',
                    title: 'Kỷ Niệm Lớp 11A7',
                    desc: 'Album ảnh & thước phim lưu bút 10A7 – 11A7.',
                    icon: svg.image,
                    badge: 'Album',
                    action: "window.Class11A7JournalEngine ? window.Class11A7JournalEngine.openModal() : AzotaApp.open11A7Journal()"
                },
                {
                    cat: 'tools',
                    title: 'Tính Điểm & Xếp Loại',
                    desc: 'Bảng điểm VietSchool tính ĐTB môn & cả năm.',
                    icon: svg.calc,
                    badge: 'TT22',
                    action: "AzotaApp.showView('gradeCalc')"
                },
                {
                    cat: 'tools',
                    title: 'Đồ Họa & Hiệu Năng',
                    desc: 'Chỉnh chế độ Siêu Mượt / Cân Bằng / Đầy Đủ.',
                    icon: svg.sliders,
                    badge: 'Cài đặt',
                    action: "window.AsetaPerfEngine && window.AsetaPerfEngine.openSettingsModal()"
                }
            ];

            const activeCat = this.utilCategory || 'all';
            const visibleCards = activeCat === 'all' ? allCards : allCards.filter(c => c.cat === activeCat);

            const filterPills = [
                { id: 'all', label: `Tất cả (${allCards.length})` },
                { id: 'study', label: 'Học tập' },
                { id: 'school', label: 'Trường & Lớp' },
                { id: 'tools', label: 'Công cụ' }
            ];

            container.innerHTML = `
                <div class="space-y-6">
                    <!-- Minimalist Corbel Header -->
                    <div class="flex flex-wrap items-end justify-between gap-4">
                        <div class="space-y-1">
                            <h1 class="text-[28px] sm:text-[34px] font-bold leading-[1.06] tracking-[-0.03em] text-[var(--cb-text)]">
                                Tiện Ích
                            </h1>
                            <p class="text-[13px] cb-faint">
                                Công cụ học tập, lịch trường và cài đặt hệ thống
                            </p>
                        </div>

                        <div class="cb-seg">
                            ${filterPills.map(p => `
                                <button type="button" onclick="DashboardHubEngine.setUtilitiesCategory('${p.id}')"
                                        class="cb-seg-btn ${activeCat === p.id ? 'is-active' : ''}">
                                    ${p.label}
                                </button>
                            `).join('')}
                        </div>
                    </div>

                    ${activeCat === 'all' ? `
                    <!-- 3 Signature Corbel Quick Tiles (Matches Home Row 1) -->
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        ${quickShortcuts.map((q, idx) => `
                            <button type="button" onclick="${q.action}"
                                    style="animation-delay:${idx * 55}ms"
                                    class="cb-tile cb-${q.tone} cb-land group text-left p-5 flex items-center justify-between gap-3.5 cursor-pointer">
                                <div class="flex items-center gap-3.5 min-w-0">
                                    <span class="w-10 h-10 rounded-xl cb-well flex items-center justify-center shrink-0">
                                        ${q.icon}
                                    </span>
                                    <div class="min-w-0">
                                        <div class="text-[14.5px] font-bold leading-tight truncate">${q.title}</div>
                                        <div class="cb-faint text-xs mt-0.5 truncate">${q.sub}</div>
                                    </div>
                                </div>
                                <span class="cb-muted opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all shrink-0">${svg.arrow}</span>
                            </button>
                        `).join('')}
                    </div>` : ''}

                    <!-- Minimalist Corbel Utilities Grid -->
                    <section class="cb-pane cb-land p-5 sm:p-6" style="animation-delay:160ms">
                        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                            ${visibleCards.map(c => `
                                <button type="button" onclick="${c.action}"
                                        class="cb-subj-card group text-left p-4 flex flex-col justify-between gap-3.5 cursor-pointer">
                                    <div class="flex items-center justify-between gap-2">
                                        <span class="w-9 h-9 rounded-xl cb-well flex items-center justify-center text-[var(--cb-text)] group-hover:scale-105 transition-transform shrink-0">
                                            ${c.icon}
                                        </span>
                                        <span ${c.badgeId ? `id="${c.badgeId}"` : ''} class="text-[10.5px] font-semibold px-2.5 py-0.5 rounded-full cb-well cb-muted">
                                            ${c.badge}
                                        </span>
                                    </div>
                                    <div>
                                        <div class="flex items-center justify-between gap-2">
                                            <h4 class="text-[14px] font-bold text-[var(--cb-text)] truncate">${c.title}</h4>
                                            <span class="cb-faint opacity-45 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all shrink-0">${svg.arrow}</span>
                                        </div>
                                        <p class="cb-faint text-xs mt-1 leading-relaxed line-clamp-2">${c.desc}</p>
                                    </div>
                                </button>
                            `).join('')}
                        </div>
                    </section>
                </div>
            `;
        },

        render: function(containerId = 'dashboardHubContainer') {
            this.renderDashboard(containerId);
        }
    };

    window.DashboardHubEngine = DashboardHubEngine;
})(window);
