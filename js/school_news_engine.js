/**
 * Aseta — School News Engine (Cổng Thông Báo Trường THPT Trần Văn Giàu)
 * Cấu trúc 1 Màn Hình (Single Viewport Fit) + Sidebar Dọc Bên Trái:
 * 1. Sidebar dọc bên trái: Nút tab to rõ, có icon & mô tả phụ, trạng thái Active phát sáng viền.
 * 2. Tab ⚡ Hôm Nay: Bento Grid 1 màn hình chuẩn mẫu Hình 2, không cần cuộn trang.
 * 3. Tab 📅 Lịch Tuần: Accordion từng Thứ thu gọn, mở đóng mượt mà, hỗ trợ tìm kiếm & mở tất cả.
 * 4. Tab 🍱 Thực Đơn: Tỷ lệ ảnh chuẩn trong 1 khung hình, bấm phóng to toàn màn hình.
 * 5. Tab 📢 Thông Báo: Bento Grid văn bản chỉ đạo BGH.
 */

(function(window) {
    'use strict';

    const CACHE_KEY = 'aseta_tvg_school_news_cache_v11';
    const CACHE_TTL_MS = 60 * 1000; // 1 phút (Real-time polling)

    const SchoolNewsEngine = {
        data: null,
        activeTab: 'today', // 'today' | 'schedule' | 'meals' | 'general'
        selectedWeekIdx: 0,
        todaySelectedDay: 'today', // 'today' | 'Thứ Hai' | 'Thứ Ba' ...
        selectedDayFilter: 'all', // 'all' | 'today' | 'Thứ Hai' ...
        expandedDays: new Set(),
        searchQuery: '',
        selectedMealDay: 'Thứ Hai',
        isLoading: false,
        lastFetched: null,

        init: function() {
            this.loadCachedData();
            this.bindGlobalKeys();
            // Pre-fetch immediately in background
            setTimeout(() => {
                this.checkAndRefreshBackground(true);
            }, 100);
            // Standing real-time auto-polling every 60 seconds
            if (this._realtimeTimer) clearInterval(this._realtimeTimer);
            this._realtimeTimer = setInterval(() => {
                this.checkAndRefreshBackground(true);
            }, 60 * 1000);
        },

        loadCachedData: function() {
            try {
                // Clear any legacy caches
                for (let i = 1; i <= 9; i++) {
                    localStorage.removeItem(`aseta_tvg_school_news_cache_v${i}`);
                }
                localStorage.removeItem('aseta_tvg_school_news_cache');

                const raw = localStorage.getItem(CACHE_KEY);
                if (raw) {
                    const parsed = JSON.parse(raw);
                    if (parsed && parsed.data && parsed.data.mealsWeeks && parsed.data.mealsWeeks[0]) {
                        this.data = parsed.data;
                        this.lastFetched = parsed.timestamp;
                        this.initDefaultExpandedDay();
                    }
                }
            } catch (e) {}
        },

        initDefaultExpandedDay: function() {
            if (this.expandedDays.size === 0 && this.data && this.data.scheduleWeeks && this.data.scheduleWeeks[0]) {
                const todayName = this.getTodayDayName();
                const rows = this.data.scheduleWeeks[this.selectedWeekIdx]?.tableRows || [];
                const foundToday = rows.find(r => r.day && r.day.toLowerCase().includes(todayName.toLowerCase()));
                if (foundToday) {
                    this.expandedDays.add(foundToday.day);
                } else if (rows[0] && rows[0].day) {
                    this.expandedDays.add(rows[0].day);
                }
            }
        },

        checkAndRefreshBackground: async function(silent = true) {
            const now = Date.now();
            const hasDishes = this.data && this.data.mealsWeeks && this.data.mealsWeeks[0] && this.data.mealsWeeks[0].dailyDishes;
            // Refresh if missing data, missing dishes, or stale > 60s
            if (!this.data || !hasDishes || !this.lastFetched || (now - this.lastFetched > 60 * 1000)) {
                await this.fetchNews(false, silent);
            }
        },

        fetchNews: async function(force = false, silent = false) {
            if (this.isLoading) return;
            this.isLoading = true;
            this.updateRefreshButtonState(true);

            try {
                const t = Date.now();
                let json = null;

                // 1. Fetch local data with no-store cache-busting
                try {
                    const res = await fetch(`data/school_news.json?_t=${t}`, {
                        cache: 'no-store',
                        headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate' }
                    });
                    if (res.ok) {
                        json = await res.json();
                    }
                } catch (e) {
                    console.warn('[SchoolNewsEngine] Không tải được dữ liệu cục bộ:', e);
                }

                // 2. Fallback to raw GitHub if local is unavailable or if on GitHub Pages with newer commit
                if (force || !json || window.location.hostname.includes('github.io')) {
                    try {
                        const ghRes = await fetch(`https://raw.githubusercontent.com/William7120/aseta/main/data/school_news.json?_t=${t}`, {
                            cache: 'no-store'
                        });
                        if (ghRes.ok) {
                            const ghJson = await ghRes.json();
                            if (!json || (ghJson.lastUpdated && (!json.lastUpdated || new Date(ghJson.lastUpdated) > new Date(json.lastUpdated)))) {
                                json = ghJson;
                            }
                        }
                    } catch (e) {}
                }

                if (!json) throw new Error('Không thể tải file dữ liệu');

                const wasUpdated = !this.data || this.data.lastUpdated !== json.lastUpdated;
                this.data = json;
                this.lastFetched = Date.now();
                this.initDefaultExpandedDay();

                localStorage.setItem(CACHE_KEY, JSON.stringify({
                    data: this.data,
                    timestamp: this.lastFetched
                }));

                if (force && window.SecurityGuard && window.SecurityGuard.showSecurityToast) {
                    window.SecurityGuard.showSecurityToast('🔄 Đã đồng bộ thông tin mới nhất từ THPT Trần Văn Giàu!');
                } else if (!silent && wasUpdated && window.SecurityGuard && window.SecurityGuard.showSecurityToast) {
                    window.SecurityGuard.showSecurityToast('📢 Đã cập nhật lịch tuần & thông báo mới nhất!');
                }

                if (this.isModalOpen()) {
                    this.render();
                }
            } catch (err) {
                console.warn('[SchoolNewsEngine] Lỗi tải dữ liệu:', err);
                if (force && window.SecurityGuard && window.SecurityGuard.showSecurityToast) {
                    window.SecurityGuard.showSecurityToast('⚠️ Đang dùng dữ liệu lưu tạm của trường.');
                }
            } finally {
                this.isLoading = false;
                this.updateRefreshButtonState(false);
            }
        },

        updateRefreshButtonState: function(spinning) {
            const btnIcon = document.getElementById('schoolNewsRefreshIcon');
            if (btnIcon) {
                if (spinning) btnIcon.classList.add('animate-spin');
                else btnIcon.classList.remove('animate-spin');
            }
        },

        bindGlobalKeys: function() {
            window.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && this.isModalOpen()) {
                    this.closeModal();
                }
            });
        },

        isModalOpen: function() {
            const modal = document.getElementById('schoolNewsModal');
            return modal && !modal.classList.contains('hidden');
        },

        openModal: async function(defaultTab = 'today') {
            this.activeTab = defaultTab;
            const modal = document.getElementById('schoolNewsModal');
            if (!modal) return;

            modal.classList.remove('hidden');
            document.body.style.overflow = 'hidden';

            if (!this.data) {
                await this.fetchNews(false);
            } else {
                this.initDefaultExpandedDay();
                // Check if background update is needed
                this.checkAndRefreshBackground(true);
            }

            this.render();
            if (window.AudioHelper && window.AudioHelper.playClick) {
                window.AudioHelper.playClick();
            }
        },

        closeModal: function() {
            const modal = document.getElementById('schoolNewsModal');
            if (modal) {
                modal.classList.add('hidden');
                document.body.style.overflow = '';
            }
        },

        switchTab: function(tabName) {
            if (this.activeTab === tabName) return;
            this.activeTab = tabName;
            this.render();
            if (window.AudioHelper && window.AudioHelper.playTap) {
                window.AudioHelper.playTap();
            }
        },

        setWeekIdx: function(idx) {
            this.selectedWeekIdx = idx;
            this.expandedDays.clear();
            this.initDefaultExpandedDay();
            this.render();
        },

        setTodaySelectedDay: function(dayName) {
            this.todaySelectedDay = dayName;
            this.renderTabToday();
            if (window.AudioHelper && window.AudioHelper.playTap) {
                window.AudioHelper.playTap();
            }
        },

        setDayFilter: function(filter) {
            this.selectedDayFilter = filter;
            this.renderTabSchedule();
        },

        toggleDayAccordion: function(dayKey) {
            if (this.expandedDays.has(dayKey)) {
                this.expandedDays.delete(dayKey);
            } else {
                this.expandedDays.add(dayKey);
            }
            this.renderTabSchedule();
            if (window.AudioHelper && window.AudioHelper.playTap) {
                window.AudioHelper.playTap();
            }
        },

        expandAllDays: function() {
            const weeks = (this.data && this.data.scheduleWeeks) || [];
            const currentWeek = weeks[this.selectedWeekIdx] || weeks[0];
            const rows = currentWeek?.tableRows || [];
            rows.forEach(r => {
                if (r.day) this.expandedDays.add(r.day);
            });
            this.renderTabSchedule();
        },

        collapseAllDays: function() {
            this.expandedDays.clear();
            this.renderTabSchedule();
        },

        setSearchQuery: function(q) {
            this.searchQuery = (q || '').trim().toLowerCase();
            this.renderTabSchedule();
        },

        setSelectedMealDay: function(dayName) {
            this.selectedMealDay = dayName;
            this.renderTabMeals();
        },

        getTodayDayName: function() {
            const days = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
            const today = new Date();
            return days[today.getDay()];
        },

        render: function() {
            // Update Sync Time
            const headerSyncText = document.getElementById('schoolNewsSyncTime');
            if (headerSyncText) {
                const fullText = this.data && this.data.lastUpdatedText ? this.data.lastUpdatedText : 'Vừa cập nhật';
                const timeOnly = this.data && this.data.lastUpdated ? new Date(this.data.lastUpdated).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '';
                headerSyncText.textContent = timeOnly ? `Trực tiếp • Lúc ${timeOnly}` : 'Trực tiếp • Vừa xong';
                headerSyncText.title = `Thời gian đồng bộ: ${fullText}`;
            }

            // Update Vertical Left Sidebar Buttons
            const tabMeta = {
                today: { icon: '⚡', title: 'Hôm Nay', desc: 'Tiêu điểm & Bán trú ngày' },
                schedule: { icon: '📅', title: 'Lịch Tuần', desc: 'Phân công theo từng Thứ' },
                meals: { icon: '🍱', title: 'Thực Đơn Bán Trú', desc: 'Ảnh thực đơn HD & Tải PDF' },
                general: { icon: '📢', title: 'Thông Báo Chung', desc: 'Văn bản chỉ đạo BGH' }
            };

            const tabs = ['today', 'schedule', 'meals', 'general'];
            tabs.forEach(t => {
                const btn = document.getElementById(`schoolNewsTabBtn_${t}`);
                if (btn) {
                    const isActive = (t === this.activeTab);
                    if (isActive) {
                        btn.className = 'schoolNewsSidebarBtn shrink-0 md:w-full px-3.5 py-2.5 rounded-2xl text-left transition-all flex items-center gap-3 cursor-pointer bg-sky-500/15 dark:bg-sky-500/20 text-sky-700 dark:text-white border border-sky-500/35 shadow-sm font-black';
                    } else {
                        btn.className = 'schoolNewsSidebarBtn shrink-0 md:w-full px-3.5 py-2.5 rounded-2xl text-left transition-all flex items-center gap-3 cursor-pointer text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.05] border border-transparent font-medium';
                    }
                }
            });

            // Update Right Header Title & Icon
            const iconEl = document.getElementById('schoolNewsTabIcon');
            const titleEl = document.getElementById('schoolNewsTabTitle');
            if (iconEl && titleEl && tabMeta[this.activeTab]) {
                iconEl.textContent = tabMeta[this.activeTab].icon;
                titleEl.textContent = tabMeta[this.activeTab].title;
            }

            const contentContainer = document.getElementById('schoolNewsContentArea');
            if (!contentContainer) return;

            if (this.activeTab === 'today') {
                this.renderTabToday();
            } else if (this.activeTab === 'schedule') {
                this.renderTabSchedule();
            } else if (this.activeTab === 'meals') {
                this.renderTabMeals();
            } else if (this.activeTab === 'general') {
                this.renderTabGeneral();
            }
        },

        // =========================================================================
        // TAB 1: BENTO SPOTLIGHT - 1 MÀN HÌNH KHÔNG CẦN CUỘN TRANG (HÌNH 2 STYLE)
        // =========================================================================
        renderTabToday: function() {
            const container = document.getElementById('schoolNewsContentArea');
            if (!container) return;

            const weeks = (this.data && this.data.scheduleWeeks) || [];
            const currentWeek = weeks[this.selectedWeekIdx] || weeks[0];
            const rows = currentWeek?.tableRows || [];
            const todayName = this.getTodayDayName();

            // Target day
            let targetDayQuery = todayName;
            if (this.todaySelectedDay !== 'today') {
                targetDayQuery = this.todaySelectedDay;
            }

            const targetRows = rows.filter(r => r.day && r.day.toLowerCase().includes(targetDayQuery.toLowerCase()));
            const targetDayTitle = (targetRows[0] && targetRows[0].day) ? targetRows[0].day : `${targetDayQuery} (Tuần ${currentWeek?.weekNum || 10})`;
            const dutyLeader = targetRows.find(r => r.onDuty && r.onDuty.trim())?.onDuty || 'Ban Lãnh Đạo / Trực Tuần BGH';

            // Meals data
            const mealsWeek = (this.data && this.data.mealsWeeks && this.data.mealsWeeks[0]) || null;
            const dailyDishes = mealsWeek?.dailyDishes || {};
            let dayMeal = null;
            for (const dKey in dailyDishes) {
                if (targetDayQuery.toLowerCase().includes(dKey.toLowerCase()) || dKey.toLowerCase().includes(targetDayQuery.toLowerCase())) {
                    dayMeal = dailyDishes[dKey];
                    break;
                }
            }

            // Top 3 latest notices for clean right-column feed
            const allNotices = (this.data && Array.isArray(this.data.generalNotices) && this.data.generalNotices.length > 0)
                ? this.data.generalNotices
                : [{ title: 'Kế hoạch năm học và thông báo nội bộ trường THPT Trần Văn Giàu', link: 'https://thpttranvangiau.hcm.edu.vn', isNew: true }];
            const topNotices = allNotices.slice(0, 3);

            // Real workload per day (computed from actual schedule rows, zero fake bars!)
            const dayDefs = [
                { key: 'Thứ Hai', short: 'T2' },
                { key: 'Thứ Ba', short: 'T3' },
                { key: 'Thứ Tư', short: 'T4' },
                { key: 'Thứ Năm', short: 'T5' },
                { key: 'Thứ Sáu', short: 'T6' },
                { key: 'Thứ Bảy', short: 'T7' },
                { key: 'Chủ Nhật', short: 'CN' }
            ];
            const dayCounts = dayDefs.map(d => ({
                ...d,
                count: rows.filter(r => r.day && r.day.toLowerCase().includes(d.key.toLowerCase()) && (r.content || r.assignee)).length
            }));
            const maxDayCount = Math.max(1, ...dayCounts.map(d => d.count));

            // Days picker chips (clean single row, compact so T2–CN never clips)
            const daysButtons = [
                { id: 'today', label: '⚡ Hôm Nay' },
                { id: 'Thứ Hai', label: 'T2' },
                { id: 'Thứ Ba', label: 'T3' },
                { id: 'Thứ Tư', label: 'T4' },
                { id: 'Thứ Năm', label: 'T5' },
                { id: 'Thứ Sáu', label: 'T6' },
                { id: 'Thứ Bảy', label: 'T7' },
                { id: 'Chủ Nhật', label: 'CN' }
            ];

            let daySelectorHtml = '<div class="flex items-center flex-wrap gap-1 py-0.5">';
            daysButtons.forEach(btn => {
                const isActive = (this.todaySelectedDay === btn.id);
                daySelectorHtml += `
                    <button type="button" onclick="SchoolNewsEngine.setTodaySelectedDay('${btn.id}')"
                            class="aseta-tap-btn shrink-0 px-2.5 py-1 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${isActive ? 'bg-sky-600 text-white shadow-sm' : 'bg-slate-100 dark:bg-white/[0.05] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10 border border-slate-200/80 dark:border-white/[0.07]'}">
                        ${btn.label}
                    </button>`;
            });
            daySelectorHtml += '</div>';

            // Clean timeline tasks list
            let tasksListHtml = '';
            if (targetRows.length === 0) {
                tasksListHtml = `
                    <div class="py-12 flex flex-col items-center justify-center text-center">
                        <div class="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-white/[0.05] flex items-center justify-center text-2xl mb-3">☕</div>
                        <p class="text-sm font-extrabold text-slate-800 dark:text-slate-100">Không có lịch công tác trong ngày này</p>
                        <p class="text-xs text-slate-500 dark:text-slate-400 mt-1">Chọn thứ khác ở thanh phía trên để xem trước kế hoạch tuần.</p>
                    </div>`;
            } else {
                tasksListHtml = '<div class="space-y-2.5">';
                targetRows.forEach((t, idx) => {
                    if (!t.content && !t.assignee) return;
                    const timeMatch = t.content ? t.content.match(/(\d{1,2}[gh:]\d{2})/i) : null;
                    const cleanContent = t.content ? t.content.replace(/^[-–—]\s*/, '').replace(/^\d{1,2}[gh:]\d{2}\s*[:\-–]\s*/i, '') : '';
                    const timeTag = timeMatch ? timeMatch[1] : `#${idx + 1}`;

                    tasksListHtml += `
                        <div class="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.07] hover:border-sky-500/40 transition-all flex items-start gap-3">
                            <span class="px-2.5 py-1 rounded-xl bg-sky-500/12 text-sky-700 dark:text-sky-300 border border-sky-500/25 font-mono font-black text-[11px] shrink-0 mt-0.5">
                                ${timeTag}
                            </span>
                            <div class="min-w-0 flex-1 space-y-1.5">
                                <div class="text-[13.5px] text-slate-800 dark:text-slate-100 font-semibold leading-relaxed">
                                    ${cleanContent || t.content}
                                </div>
                                ${(t.assignee || t.location) ? `
                                    <div class="flex flex-wrap items-center gap-1.5">
                                        ${t.assignee ? `<span class="px-2 py-0.5 rounded-md bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20 font-bold text-[10px]">👥 ${t.assignee}</span>` : ''}
                                        ${t.location ? `<span class="px-2 py-0.5 rounded-md bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 font-bold text-[10px]">📍 ${t.location}</span>` : ''}
                                    </div>
                                ` : ''}
                            </div>
                        </div>`;
                });
                tasksListHtml += '</div>';
            }

            // Clean Meal Card content
            let lunchHtml = '';
            if (dayMeal && (dayMeal.main?.toLowerCase().includes('nghỉ lễ') || dayMeal.soup?.toLowerCase().includes('nghỉ'))) {
                lunchHtml = `
                    <div class="p-3 rounded-xl bg-pink-500/10 border border-pink-500/25 text-xs text-pink-700 dark:text-pink-200 font-semibold">
                        💐 Nghỉ lễ — Không tổ chức ăn bán trú hôm nay.
                    </div>`;
            } else if (dayMeal) {
                const dishes = [
                    { ico: '🍖', lbl: 'Món chính', val: dayMeal.main },
                    { ico: '🍳', lbl: 'Món phụ', val: dayMeal.side },
                    { ico: '🥣', lbl: 'Canh', val: dayMeal.soup },
                    { ico: '🥗', lbl: 'Rau xào', val: dayMeal.veggie },
                    { ico: '🍰', lbl: 'Tráng miệng', val: dayMeal.dessert }
                ].filter(x => x.val);
                lunchHtml = `
                    <div class="grid grid-cols-2 gap-2">
                        ${dishes.map(d => `
                            <div class="px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.06]">
                                <div class="text-[10px] font-bold text-slate-400">${d.ico} ${d.lbl}</div>
                                <div class="text-xs font-extrabold text-slate-800 dark:text-white truncate mt-0.5">${d.val}</div>
                            </div>
                        `).join('')}
                    </div>`;
            } else {
                lunchHtml = `
                    <div class="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] flex items-center justify-between gap-2">
                        <div class="text-xs text-slate-600 dark:text-slate-300 font-medium">
                            🌟 Nghỉ bán trú (Cuối tuần). Xem đủ thực đơn các ngày trong tuần tại tab Thực Đơn.
                        </div>
                    </div>`;
            }

            container.innerHTML = `
                <div class="h-auto lg:h-full flex flex-col gap-4">
                    <!-- Top Day Bar & Quick Meta -->
                    <div class="flex flex-col md:flex-row md:items-center justify-between gap-2.5 pb-3 border-b border-slate-200/80 dark:border-white/[0.08] shrink-0">
                        <div class="flex items-center gap-2 flex-wrap">
                            <span class="px-3 py-1 rounded-full text-xs font-black bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                                📅 ${targetDayTitle}
                            </span>
                            <span class="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-500/12 text-amber-700 dark:text-amber-300 border border-amber-500/25 truncate max-w-[260px]" title="Trực ban BGH: ${dutyLeader}">
                                👤 BGH: ${dutyLeader}
                            </span>
                        </div>
                        ${daySelectorHtml}
                    </div>

                    <!-- Balanced 12-Col Editorial Grid -->
                    <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 flex-1 min-h-0">
                        <!-- LEFT 7.5 COLS: FULL-HEIGHT TASK LIST -->
                        <div class="lg:col-span-7 xl:col-span-8 p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#111521] border border-slate-200/80 dark:border-white/[0.08] shadow-sm flex flex-col min-h-[300px] lg:min-h-0">
                            <div class="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-200/70 dark:border-white/[0.07] shrink-0">
                                <div class="flex items-center gap-2">
                                    <span class="text-sm font-black text-slate-900 dark:text-white">📋 Công Tác &amp; Lịch Trong Ngày</span>
                                    <span class="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-sky-500/15 text-sky-700 dark:text-sky-300">${targetRows.length} mục</span>
                                </div>
                                <button type="button" onclick="SchoolNewsEngine.switchTab('schedule')" class="text-xs font-bold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer">
                                    Lịch cả tuần →
                                </button>
                            </div>
                            <div class="flex-1 min-h-0 overflow-y-auto pr-1 school-scrollbar">
                                ${tasksListHtml}
                            </div>
                        </div>

                        <!-- RIGHT 4.5 COLS: CLEAN STACKED CARDS (NO FAKE VOID) -->
                        <div class="lg:col-span-5 xl:col-span-4 flex flex-col gap-3.5 min-h-0 overflow-y-auto no-scrollbar">
                            <!-- Card 1: Real Week Density Mini-Strip -->
                            <div class="p-4 rounded-2xl bg-white dark:bg-[#111521] border border-slate-200/80 dark:border-white/[0.08] shadow-sm space-y-2.5 shrink-0">
                                <div class="flex items-center justify-between">
                                    <span class="text-xs font-black text-slate-900 dark:text-white">📊 Mật Độ Tuần ${currentWeek?.weekNum || 14}</span>
                                    <span class="text-[11px] font-bold text-slate-500 dark:text-slate-400">${rows.length} công tác</span>
                                </div>
                                <div class="grid grid-cols-7 gap-1.5 items-end h-14 pt-1">
                                    ${dayCounts.map(d => {
                                        const pct = d.count > 0 ? Math.max(22, Math.round((d.count / maxDayCount) * 100)) : 10;
                                        const isSel = targetDayQuery.toLowerCase().includes(d.key.toLowerCase());
                                        return `
                                            <button type="button" onclick="SchoolNewsEngine.setTodaySelectedDay('${d.key}')" title="${d.key}: ${d.count} công tác" class="flex flex-col items-center gap-1 h-full justify-end cursor-pointer group">
                                                <div class="w-full rounded-t-md transition-all ${isSel ? 'bg-sky-500 shadow-sm shadow-sky-500/40' : (d.count > 0 ? 'bg-emerald-500/55 group-hover:bg-emerald-400' : 'bg-slate-200 dark:bg-white/10')}" style="height: ${pct}%"></div>
                                                <span class="text-[9px] font-bold ${isSel ? 'text-sky-600 dark:text-sky-400' : 'text-slate-400'}">${d.short}</span>
                                            </button>
                                        `;
                                    }).join('')}
                                </div>
                            </div>

                            <!-- Card 2: Lunch Menu -->
                            <div class="p-4 rounded-2xl bg-white dark:bg-[#111521] border border-slate-200/80 dark:border-white/[0.08] shadow-sm space-y-2.5 shrink-0">
                                <div class="flex items-center justify-between gap-2">
                                    <span class="text-xs font-black text-slate-900 dark:text-white whitespace-nowrap">🍱 Cơm Trưa Bán Trú</span>
                                    <button type="button" onclick="SchoolNewsEngine.switchTab('meals')" class="text-[11px] font-bold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer whitespace-nowrap shrink-0">
                                        Xem thực đơn ↗
                                    </button>
                                </div>
                                ${lunchHtml}
                            </div>

                            <!-- Card 3: Top 3 Latest Notices -->
                            <div class="p-4 rounded-2xl bg-white dark:bg-[#111521] border border-slate-200/80 dark:border-white/[0.08] shadow-sm space-y-2.5 flex-1">
                                <div class="flex items-center justify-between gap-2">
                                    <span class="text-xs font-black text-slate-900 dark:text-white">📢 Thông Báo Mới Nhất</span>
                                    <button type="button" onclick="SchoolNewsEngine.switchTab('general')" class="text-[11px] font-bold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer">
                                        Xem tất cả →
                                    </button>
                                </div>
                                <div class="space-y-2">
                                    ${topNotices.map(n => `
                                        <a href="${n.link}" target="_blank" rel="noopener noreferrer" class="block p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] hover:bg-sky-500/10 border border-slate-200/70 dark:border-white/[0.06] hover:border-sky-500/35 transition-all">
                                            <div class="text-xs font-bold text-slate-800 dark:text-slate-100 leading-snug line-clamp-2">${n.title}</div>
                                            <div class="text-[10px] font-semibold text-sky-600 dark:text-sky-400 mt-1">Đọc văn bản ↗</div>
                                        </a>
                                    `).join('')}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>`;
        },

        // =========================================================================
        // TAB 2: LỊCH TUẦN - ACCORDION TỪNG THỨ (1 MÀN HÌNH GỌN GÀNG)
        // =========================================================================
        renderTabSchedule: function() {
            const container = document.getElementById('schoolNewsContentArea');
            if (!container) return;

            const weeks = (this.data && this.data.scheduleWeeks) || [];
            if (weeks.length === 0) {
                container.innerHTML = `
                    <div class="py-12 text-center text-slate-400">
                        <span class="text-4xl">📅</span>
                        <p class="mt-2 text-sm">Chưa có dữ liệu lịch công tác tuần. Vui lòng bấm làm mới.</p>
                    </div>`;
                return;
            }

            const currentWeek = weeks[this.selectedWeekIdx] || weeks[0];
            const rows = currentWeek.tableRows || [];
            const todayName = this.getTodayDayName();

            // Week Selector Pills
            let weekSelectorHtml = '<div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar">';
            weeks.forEach((w, idx) => {
                const isActive = (idx === this.selectedWeekIdx);
                weekSelectorHtml += `
                    <button type="button" onclick="SchoolNewsEngine.setWeekIdx(${idx})"
                            class="shrink-0 px-2.5 py-1 rounded-xl text-xs font-bold transition-all ${isActive ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/25' : 'bg-white/5 text-slate-300 hover:bg-white/10 border border-white/5'}">
                        ${w.isLatest ? '🌟 ' : ''}Tuần ${w.weekNum} ${w.isLatest ? '(Mới)' : ''}
                    </button>`;
            });
            weekSelectorHtml += '</div>';

            // Group rows by Day
            const groupedDays = new Map();
            rows.forEach(r => {
                const dayName = r.day || 'Thông Tin Khác';
                if (!groupedDays.has(dayName)) {
                    groupedDays.set(dayName, []);
                }
                groupedDays.get(dayName).push(r);
            });

            // Accordion rows
            let accordionHtml = '<div class="space-y-2 flex-1 min-h-0 overflow-y-auto pr-1 school-scrollbar">';
            let renderedDayCount = 0;

            groupedDays.forEach((tasks, dayKey) => {
                // Filter by day
                if (this.selectedDayFilter !== 'all') {
                    if (this.selectedDayFilter === 'today') {
                        if (!dayKey.toLowerCase().includes(todayName.toLowerCase())) return;
                    } else {
                        if (!dayKey.toLowerCase().includes(this.selectedDayFilter.toLowerCase())) return;
                    }
                }

                // Filter by search query
                let visibleTasks = tasks;
                if (this.searchQuery) {
                    visibleTasks = tasks.filter(t => {
                        return (t.content && t.content.toLowerCase().includes(this.searchQuery)) ||
                               (t.assignee && t.assignee.toLowerCase().includes(this.searchQuery)) ||
                               (t.location && t.location.toLowerCase().includes(this.searchQuery)) ||
                               (t.onDuty && t.onDuty.toLowerCase().includes(this.searchQuery)) ||
                               dayKey.toLowerCase().includes(this.searchQuery);
                    });
                    if (visibleTasks.length === 0) return;
                }

                renderedDayCount++;
                const isExpanded = this.expandedDays.has(dayKey);
                const isToday = dayKey.toLowerCase().includes(todayName.toLowerCase());
                const onDutyLeader = tasks.find(t => t.onDuty && t.onDuty.trim())?.onDuty || '';
                const escapedDayKey = dayKey.replace(/'/g, "\\'");

                accordionHtml += `
                    <div class="rounded-2xl border transition-all overflow-hidden ${isToday ? 'border-amber-500/40 bg-[#12141e]/90 shadow-md shadow-amber-500/5' : 'border-white/10 bg-[#0e1017]/80 hover:border-white/20'}">
                        
                        <!-- ACCORDION HEADER BUTTON -->
                        <button type="button" onclick="SchoolNewsEngine.toggleDayAccordion('${escapedDayKey}')"
                                class="w-full px-3.5 py-2.5 sm:px-4 sm:py-3 flex items-center justify-between gap-2.5 text-left transition-colors cursor-pointer select-none ${isExpanded ? 'bg-white/[0.04]' : ''}">
                            <div class="flex items-center gap-2 sm:gap-2.5 flex-wrap min-w-0">
                                <span class="text-xs sm:text-sm font-black text-white flex items-center gap-1.5">
                                    <span>📅</span> <span>${dayKey}</span>
                                </span>
                                ${isToday ? `
                                    <span class="px-2 py-0.5 rounded-full text-[9px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/40 uppercase tracking-wider flex items-center gap-1">
                                        <span class="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse"></span> Hôm Nay
                                    </span>` : ''}
                                <span class="px-2 py-0.5 rounded-md text-[10px] font-bold bg-white/5 text-slate-300 border border-white/10">
                                    ${tasks.length} việc
                                </span>
                                ${onDutyLeader ? `
                                    <span class="hidden md:inline-flex px-2 py-0.5 rounded-md text-[10px] font-semibold text-amber-300/90 bg-amber-500/10 border border-amber-500/20">
                                        🛡️ Trực: ${onDutyLeader}
                                    </span>` : ''}
                            </div>

                            <!-- Arrow -->
                            <div class="flex items-center gap-1.5 shrink-0">
                                <span class="text-[10px] text-slate-400 font-semibold hidden sm:inline">
                                    ${isExpanded ? 'Thu gọn' : 'Chi tiết'}
                                </span>
                                <div class="w-6 h-6 rounded-lg bg-white/5 flex items-center justify-center text-slate-400 transition-transform duration-200 ${isExpanded ? 'rotate-180 bg-amber-500/20 text-amber-400' : ''}">
                                    <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M19 9l-7 7-7-7"/></svg>
                                </div>
                            </div>
                        </button>

                        <!-- ACCORDION BODY (EXPANDABLE) -->
                        ${isExpanded ? `
                            <div class="px-3.5 py-2.5 sm:px-4 sm:py-3 pt-1 border-t border-white/5 space-y-2 animate-fadeIn bg-black/20">
                                ${onDutyLeader ? `
                                    <div class="md:hidden py-1 px-2 rounded-lg bg-amber-500/10 border border-amber-500/20 text-[10px] text-amber-300 font-semibold flex items-center gap-1">
                                        <span>🛡️</span> <span>Trực ban: ${onDutyLeader}</span>
                                    </div>` : ''}

                                <div class="grid grid-cols-1 gap-2">
                                    ${visibleTasks.map((t, tIdx) => {
                                        if (!t.content && !t.assignee) return '';
                                        const timeMatch = t.content ? t.content.match(/(\d{1,2}[gh:]\d{2})/i) : null;
                                        const cleanText = t.content ? t.content.replace(/^[-–—]\s*/, '').replace(/^\d{1,2}[gh:]\d{2}\s*[:\-–]\s*/i, '') : '';
                                        const timeLabel = timeMatch ? timeMatch[1] : `Mục ${tIdx + 1}`;

                                        return `
                                            <div class="p-2.5 rounded-xl bg-[#090a10] border border-white/5 hover:border-white/10 transition-all flex flex-col gap-1.5">
                                                <div class="flex items-start gap-2">
                                                    <span class="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/25 font-black text-[10px] shrink-0 mt-0.5">
                                                        ⏰ ${timeLabel}
                                                    </span>
                                                    <div class="text-xs text-slate-100 font-medium leading-relaxed">
                                                        ${cleanText || t.content}
                                                    </div>
                                                </div>
                                                <div class="flex flex-wrap items-center gap-1.5 pl-7 text-[11px]">
                                                    ${t.assignee ? `<span class="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 font-semibold text-[10px]">👥 ${t.assignee}</span>` : ''}
                                                    ${t.location ? `<span class="px-2 py-0.5 rounded bg-blue-500/10 text-blue-300 border border-blue-500/20 font-semibold text-[10px]">📍 ${t.location}</span>` : ''}
                                                </div>
                                            </div>`;
                                    }).join('')}
                                </div>
                            </div>
                        ` : ''}
                    </div>`;
            });

            if (renderedDayCount === 0) {
                accordionHtml += `
                    <div class="py-10 text-center text-slate-400">
                        <span class="text-3xl">🔍</span>
                        <p class="mt-2 text-xs font-semibold">Không tìm thấy công tác phù hợp với từ khóa "${this.searchQuery}"</p>
                    </div>`;
            }
            accordionHtml += '</div>';

            container.innerHTML = `
                <div class="h-full flex flex-col justify-between gap-2.5">
                    
                    <!-- Top Toolbar: Week Selector & Search & Expand/Collapse -->
                    <div class="p-2.5 rounded-2xl bg-[#11131c] border border-white/10 flex flex-col sm:flex-row items-center justify-between gap-2 shrink-0">
                        ${weekSelectorHtml}

                        <div class="flex items-center gap-2 w-full sm:w-auto">
                            <div class="relative flex-1 sm:w-56">
                                <span class="absolute inset-y-0 left-2.5 flex items-center text-slate-400 text-xs">🔍</span>
                                <input type="text" value="${this.searchQuery}" oninput="SchoolNewsEngine.setSearchQuery(this.value)"
                                       placeholder="Lọc công tác, giáo viên..."
                                       class="w-full pl-7 pr-2.5 py-1 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500/50">
                            </div>
                            <button type="button" onclick="SchoolNewsEngine.expandAllDays()"
                                    class="px-2.5 py-1 rounded-xl bg-white/5 hover:bg-white/10 text-[11px] font-bold text-slate-300 border border-white/10 transition-all shrink-0">
                                📂 Mở hết
                            </button>
                            <button type="button" onclick="SchoolNewsEngine.collapseAllDays()"
                                    class="px-2.5 py-1 rounded-xl bg-white/5 hover:bg-white/10 text-[11px] font-bold text-slate-300 border border-white/10 transition-all shrink-0">
                                📁 Thu gọn
                            </button>
                        </div>
                    </div>

                    <!-- Accordion Days List -->
                    ${accordionHtml}
                </div>`;
        },

        // =========================================================================
        // TAB 3: THỰC ĐƠN BÁN TRÚ - XEM ẢNH HD & TẢI FILE PDF (1 MÀN HÌNH)
        // =========================================================================
        renderTabMeals: function() {
            const container = document.getElementById('schoolNewsContentArea');
            if (!container) return;

            const mealsWeeks = (this.data && this.data.mealsWeeks) || [];
            if (mealsWeeks.length === 0) {
                container.innerHTML = `
                    <div class="py-12 text-center text-slate-400">
                        <span class="text-4xl">🍱</span>
                        <p class="mt-2 text-sm">Chưa có dữ liệu thực đơn bán trú. Vui lòng bấm làm mới.</p>
                    </div>`;
                return;
            }

            const currentMeal = mealsWeeks[this.selectedWeekIdx] || mealsWeeks[0];
            const pdfFileUrl = currentMeal.localPdfUrl || 'data/pdf/thuc_don_latest.pdf';
            const imgUrl = currentMeal.imageUrl || `data/pdf/thuc_don_tuan_${currentMeal.weekNum}.png` || 'data/pdf/thuc_don_latest.png';
            const dailyDishes = currentMeal.dailyDishes || {};

            // Week Selector
            let weekSelectorHtml = '<div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar">';
            mealsWeeks.forEach((w, idx) => {
                const isActive = (idx === this.selectedWeekIdx);
                weekSelectorHtml += `
                    <button type="button" onclick="SchoolNewsEngine.setWeekIdx(${idx})"
                            class="shrink-0 px-2.5 py-1 rounded-xl text-xs font-bold transition-all ${isActive ? 'bg-red-500 text-white shadow-md shadow-red-500/25' : 'bg-white/5 text-slate-300 hover:bg-white/10 border border-white/5'}">
                        Tuần ${w.weekNum} ${w.isLatest ? '(Mới)' : ''}
                    </button>`;
            });
            weekSelectorHtml += '</div>';

            container.innerHTML = `
                <div class="h-full flex flex-col justify-between gap-3">
                    
                    <!-- Action Header Bar -->
                    <div class="p-3 rounded-2xl bg-[#11131c] border border-white/10 flex flex-col sm:flex-row items-center justify-between gap-2 shrink-0">
                        <div class="flex items-center gap-2">
                            ${weekSelectorHtml}
                            <span class="text-xs text-slate-400 truncate hidden sm:inline">• Bán trú THPT Trần Văn Giàu</span>
                        </div>
                        <div class="flex items-center gap-2 shrink-0 w-full sm:w-auto">
                            <a href="${imgUrl}" target="_blank" rel="noopener noreferrer"
                               class="flex-1 sm:flex-initial px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-red-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white font-black text-xs shadow-md shadow-red-500/20 flex items-center justify-center gap-1.5 transition-all">
                                <span>🔍 Phóng To Ảnh ↗</span>
                            </a>
                            <a href="${pdfFileUrl}" download="Thuc_Don_Tuan_${currentMeal.weekNum}.pdf"
                                class="flex-1 sm:flex-initial px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs shadow-md shadow-emerald-500/20 flex items-center justify-center gap-1.5 transition-all">
                                <span>📥 Tải File PDF</span>
                            </a>
                        </div>
                    </div>

                    <!-- Menu Image Display (Fitted to viewport height) -->
                    <div class="flex-1 min-h-0 rounded-3xl overflow-hidden border border-white/10 bg-[#090a10] flex flex-col items-center justify-center p-2 sm:p-3 relative shadow-2xl">
                        <img src="${imgUrl}" 
                             alt="Thực đơn bán trú tuần ${currentMeal.weekNum}"
                             class="max-w-full max-h-[56vh] object-contain rounded-2xl shadow-2xl border border-white/10 cursor-pointer hover:brightness-105 transition-all"
                             onclick="window.open(this.src, '_blank')"
                             onerror="this.onerror=null; this.src='data/pdf/thuc_don_latest.png';"
                             title="Bấm vào ảnh để mở xem phóng to toàn màn hình">
                        <p class="text-[10px] text-slate-400 mt-2 flex items-center gap-1 shrink-0">
                            <span>💡</span> <span>Bấm vào ảnh để phóng to toàn màn hình rõ nét nhất</span>
                        </p>
                    </div>

                </div>`;
        },

        // =========================================================================
        // TAB 4: THÔNG BÁO CHUNG - BENTO GRID (1 MÀN HÌNH GỌN GÀNG)
        // =========================================================================
        renderTabGeneral: function() {
            const container = document.getElementById('schoolNewsContentArea');
            if (!container) return;

            const notices = (this.data && this.data.generalNotices) || [];
            if (notices.length === 0) {
                container.innerHTML = `
                    <div class="py-12 text-center text-slate-400">
                        <span class="text-4xl">📢</span>
                        <p class="mt-2 text-sm">Chưa có thông báo chung nào. Vui lòng bấm làm mới.</p>
                    </div>`;
                return;
            }

            let cardsHtml = '<div class="grid grid-cols-1 md:grid-cols-2 gap-3 flex-1 min-h-0 overflow-y-auto pr-1 school-scrollbar">';
            notices.forEach((n, idx) => {
                cardsHtml += `
                    <div class="p-4 rounded-2xl border bg-white dark:bg-[#111521] border-slate-200/80 dark:border-white/[0.08] hover:border-sky-500/40 shadow-sm transition-all flex flex-col justify-between gap-3">
                        <div class="space-y-2">
                            <div class="flex items-center justify-between gap-2">
                                <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${n.isNew ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-500/30' : 'bg-slate-100 dark:bg-white/[0.06] text-slate-500 dark:text-slate-400 border border-slate-200/80 dark:border-white/10'}">
                                    ${n.isNew ? '🔥 Mới cập nhật' : 'Văn bản BGH'}
                                </span>
                                <span class="text-[11px] text-slate-400 font-mono font-bold">#${idx + 1}</span>
                            </div>
                            <h5 class="text-sm font-bold text-slate-900 dark:text-white leading-relaxed">
                                ${n.title}
                            </h5>
                        </div>
                        <div class="pt-2.5 border-t border-slate-200/70 dark:border-white/[0.06] flex items-center justify-between text-xs">
                            <span class="text-slate-500 dark:text-slate-400 font-medium">THPT Trần Văn Giàu</span>
                            <a href="${n.link}" target="_blank" rel="noopener noreferrer"
                               class="px-3 py-1 rounded-lg bg-sky-500/12 text-sky-600 dark:text-sky-300 hover:bg-sky-600 hover:text-white font-bold flex items-center gap-1 transition-colors">
                                <span>Đọc chi tiết</span>
                                <span>↗</span>
                            </a>
                        </div>
                    </div>`;
            });
            cardsHtml += '</div>';

            container.innerHTML = `
                <div class="h-full flex flex-col gap-3">
                    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200/80 dark:border-white/[0.08] shrink-0">
                        <span class="text-xs font-medium text-slate-500 dark:text-slate-400">Danh sách văn bản chỉ đạo &amp; kế hoạch năm học mới nhất (${notices.length} văn bản)</span>
                        <a href="https://thpttranvangiau.hcm.edu.vn/thong-bao/c/42154" target="_blank" rel="noopener noreferrer"
                           class="text-xs text-sky-600 dark:text-sky-400 hover:underline font-bold flex items-center gap-1 shrink-0">
                            <span>Mở trang gốc THPT TVG ↗</span>
                        </a>
                    </div>
                    ${cardsHtml}
                </div>`;
        }
    };

    window.SchoolNewsEngine = SchoolNewsEngine;

    // Auto-init on DOMContentLoaded
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => SchoolNewsEngine.init());
    } else {
        SchoolNewsEngine.init();
    }

})(window);
