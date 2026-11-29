/**
 * GLOBAL SUCCESS 11 — VOCABULARY STUDY SUITE & CÔ KHẢO BÀI ENGINE (Aseta 3.0)
 * 197 Từ Vựng Chính Thức Units 3, 4, 5 — Chia 9 Chủ Đề Khoa Học
 * Nguồn dữ liệu động: window.ENGLISH_VOCAB_TOPICS & window.ENGLISH_VOCAB_ALL (data/english_vocab_full.js)
 *
 * Tính năng nổi bật:
 * 1. 📚 Bài Học Theo 9 Chủ Đề (Units 3, 4, 5 — theo dõi % thuộc từng chủ đề)
 * 2. 👩‍🏫 Cô Khảo Bài FULL 197 Từ / Theo Unit / Theo Chủ Đề / Từ Hay Sai:
 *    - Tự lưu & khôi phục tiến độ khảo từng phạm vi (không mất bài khi thoát giữa chừng)
 *    - 3 chế độ: Trắc nghiệm 4 đáp án | Tự gõ thông minh (chuẩn UK/US) | Tự khảo phản xạ
 *    - Giọng đọc tiếng Việt (Cô hỏi) + phát âm tiếng Anh (EN-GB/EN-US), bật/tắt 1 chạm
 *    - Lặp lại cách quãng câu sai (3-5 câu sau hỏi lại) cho tới khi thuộc 100%
 *    - Thẻ giải thích chi tiết: IPA, Word Form, Collocation, Lưu ý & Ví dụ
 * 3. 🎴 Flashcard 3D, ⚡ Ghép Thẻ, ✍️ Luyện Viết, 🎯 Trắc Nghiệm, 📖 Bảng Tra Cứu 197 Từ
 * 4. Tương thích hoàn hảo Light Mode & Dark Mode + Chế độ Giảm Lag (AsetaPerfEngine) + Cloud EXP thật
 */

(function (window) {
    'use strict';

    // =========================================================================
    // 1. DATA ACCESSORS & ACCOUNT-SCOPED STORAGE
    // =========================================================================
    function getTopics() {
        return Array.isArray(window.ENGLISH_VOCAB_TOPICS) ? window.ENGLISH_VOCAB_TOPICS : [];
    }

    function getAllVocab() {
        return Array.isArray(window.ENGLISH_VOCAB_ALL) ? window.ENGLISH_VOCAB_ALL : [];
    }

    function getTopicById(id) {
        return getTopics().find(t => t.id === id) || null;
    }

    function getCurrentAccountId() {
        try {
            if (window.AuthGate && typeof window.AuthGate.getCurrentUser === 'function') {
                const u = window.AuthGate.getCurrentUser();
                if (u && (u.id || u.username)) return String(u.id || u.username);
            }
            const raw = localStorage.getItem('azota_session_active_3d') || sessionStorage.getItem('azota_session_active_3d');
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && (parsed.id || parsed.username)) return String(parsed.id || parsed.username);
            }
        } catch (e) {}
        return 'guest';
    }

    function getStorageKey() {
        return `aseta_eng_vocab_v3_${getCurrentAccountId()}`;
    }

    function loadProgress() {
        try {
            const raw = localStorage.getItem(getStorageKey());
            if (raw) {
                const data = JSON.parse(raw);
                return {
                    mastered: Array.isArray(data.mastered) ? data.mastered : [],
                    starred: Array.isArray(data.starred) ? data.starred : [],
                    mistakes: Array.isArray(data.mistakes) ? data.mistakes : [],
                    oralSessions: data.oralSessions && typeof data.oralSessions === 'object' ? data.oralSessions : {},
                    bestMatchTime: data.bestMatchTime && typeof data.bestMatchTime === 'object' ? data.bestMatchTime : {},
                    voiceEnabled: data.voiceEnabled !== false
                };
            }
        } catch (e) {}
        return {
            mastered: [],
            starred: [],
            mistakes: [],
            oralSessions: {},
            bestMatchTime: {},
            voiceEnabled: true
        };
    }

    let progress = loadProgress();
    let loadedForAccount = getCurrentAccountId();

    function ensureAccountProgress() {
        const acc = getCurrentAccountId();
        if (acc !== loadedForAccount) {
            loadedForAccount = acc;
            progress = loadProgress();
        }
    }

    function saveProgress() {
        try {
            localStorage.setItem(getStorageKey(), JSON.stringify(progress));
        } catch (e) {}
    }

    function awardCloudExp(points, reason) {
        try {
            if (window.AsetaProgressCloud && typeof window.AsetaProgressCloud.recordActivity === 'function') {
                window.AsetaProgressCloud.recordActivity({
                    type: 'vocab',
                    points: points,
                    label: reason || 'Học từ vựng Tiếng Anh 11'
                });
            }
        } catch (e) {}
    }

    function isLowPerfMode() {
        try {
            if (window.AsetaPerfEngine && typeof window.AsetaPerfEngine.getSettings === 'function') {
                const s = window.AsetaPerfEngine.getSettings();
                return !!(s && (s.disableAnimations || s.disableConfetti));
            }
        } catch (e) {}
        return document.documentElement.classList.contains('perf-no-anim');
    }

    function safeConfetti(opts) {
        if (isLowPerfMode()) return;
        if (typeof window.confetti === 'function') {
            try { window.confetti(opts || { particleCount: 70, spread: 70, origin: { y: 0.65 } }); } catch (e) {}
        }
    }

    // =========================================================================
    // 2. SCOPE FILTERING & METADATA
    // =========================================================================
    const UNIT_META = {
        unit3: { id: 'unit3', title: 'Unit 3: Cities of the Future', short: 'Unit 3', icon: '🏙️', color: '#0ea5e9', examId: 'ta-gs11-unit3-vocab' },
        unit4: { id: 'unit4', title: 'Unit 4: ASEAN and Viet Nam', short: 'Unit 4', icon: '🌏', color: '#10b981', examId: 'ta-gs11-unit4-vocab' },
        unit5: { id: 'unit5', title: 'Unit 5: Global Warming', short: 'Unit 5', icon: '🌡️', color: '#f59e0b', examId: 'ta-gs11-unit5-vocab' }
    };

    function getItemsForScope(scope) {
        ensureAccountProgress();
        const all = getAllVocab();
        if (!scope || scope === 'all') return all.slice();
        if (scope === 'unit3' || scope === 'unit4' || scope === 'unit5') {
            return all.filter(x => x.unit === scope);
        }
        if (scope === 'mistakes') {
            const set = new Set(progress.mistakes);
            return all.filter(x => set.has(x.stt));
        }
        if (scope === 'starred') {
            const set = new Set(progress.starred);
            return all.filter(x => set.has(x.stt));
        }
        return all.filter(x => x.topicId === scope);
    }

    function getScopeInfo(scope) {
        const items = getItemsForScope(scope);
        if (!scope || scope === 'all') {
            return { id: 'all', label: `Toàn bộ 3 Units (${items.length} từ)`, short: `FULL ${items.length} từ`, icon: '🔥', count: items.length };
        }
        if (UNIT_META[scope]) {
            const u = UNIT_META[scope];
            return { id: scope, label: `${u.title} (${items.length} từ)`, short: `${u.short} (${items.length})`, icon: u.icon, count: items.length };
        }
        if (scope === 'mistakes') {
            return { id: 'mistakes', label: `Từ hay sai (${items.length} từ)`, short: `Hay sai (${items.length})`, icon: '⚠️', count: items.length };
        }
        if (scope === 'starred') {
            return { id: 'starred', label: `Từ đã gắn sao (${items.length} từ)`, short: `Gắn sao (${items.length})`, icon: '⭐', count: items.length };
        }
        const t = getTopicById(scope);
        if (t) {
            return { id: t.id, label: `${t.title} (${items.length} từ)`, short: t.shortTitle, icon: t.icon, count: items.length };
        }
        return { id: 'all', label: `Toàn bộ (${items.length} từ)`, short: `FULL`, icon: '📚', count: items.length };
    }

    // =========================================================================
    // 3. SPEECH SYNTHESIS (EN + VI NATURAL VOICE)
    // =========================================================================
    function pickVoice(langPrefix) {
        if (!window.speechSynthesis) return null;
        const voices = window.speechSynthesis.getVoices() || [];
        const lower = langPrefix.toLowerCase();
        const matches = voices.filter(v => (v.lang || '').toLowerCase().startsWith(lower));
        if (!matches.length) return null;
        if (lower === 'vi') {
            return matches.find(v => /hoaimy|linh|female|google|an/i.test(v.name)) || matches[0];
        }
        return matches.find(v => /google uk|libby|sonia|samantha|aria|google us/i.test(v.name)) || matches[0];
    }

    function stopSpeech() {
        try {
            if (window.speechSynthesis) window.speechSynthesis.cancel();
        } catch (e) {}
    }

    function speakEnglish(text) {
        if (!window.speechSynthesis || !text) return;
        try {
            window.speechSynthesis.cancel();
            const clean = String(text)
                .split('/')[0]
                .replace(/\([^)]*\)/g, '')
                .replace(/\+\s*(V-ing|V-inf|N|sb|sth|to V)/gi, '')
                .replace(/\bsb\b/gi, 'somebody')
                .replace(/\bsth\b/gi, 'something')
                .trim();
            if (!clean) return;
            const utter = new SpeechSynthesisUtterance(clean);
            const v = pickVoice('en-gb') || pickVoice('en-us') || pickVoice('en');
            if (v) utter.voice = v;
            utter.lang = (v && v.lang) || 'en-GB';
            utter.rate = 0.92;
            window.speechSynthesis.speak(utter);
        } catch (e) {}
    }

    function speakVietnamesePrompt(text) {
        if (!progress.voiceEnabled || !window.speechSynthesis || !text) return;
        try {
            window.speechSynthesis.cancel();
            const clean = String(text).replace(/\(.*?\)/g, '').trim();
            if (!clean) return;
            const utter = new SpeechSynthesisUtterance(`Từ tiếng Anh nào có nghĩa là: ${clean}?`);
            const v = pickVoice('vi');
            if (v) utter.voice = v;
            utter.lang = 'vi-VN';
            utter.rate = 1.02;
            utter.pitch = 1.05;
            window.speechSynthesis.speak(utter);
        } catch (e) {}
    }

    // =========================================================================
    // 4. FUZZY ANSWER MATCHING (UK/US VARIANTS + PREPOSITIONS + ALTERNATIVES)
    // =========================================================================
    const UK_US_PAIRS = [
        ['liveable', 'livable'],
        ['neighbourhood', 'neighborhood'],
        ['honour', 'honor'],
        ['centre', 'center'],
        ['programme', 'program'],
        ['realise', 'realize'],
        ['organise', 'organize'],
        ['recognise', 'recognize'],
        ['globalisation', 'globalization'],
        ['urbanisation', 'urbanization'],
        ['travelling', 'traveling'],
        ['favour', 'favor'],
        ['colour', 'color'],
        ['behaviour', 'behavior'],
        ['practise', 'practice'],
        ['defence', 'defense'],
        ['licence', 'license'],
        ['metre', 'meter']
    ];

    function normalizeAnswer(str) {
        let s = String(str || '').toLowerCase().trim();
        s = s.replace(/[’‘`]/g, "'");
        s = s.replace(/\([^)]*\)/g, ' ');
        s = s.replace(/\+\s*(v-ing|v-inf|n|sb|sth|to v|v)/gi, ' ');
        s = s.replace(/[^a-z0-9'\s-]/g, ' ');
        s = s.replace(/-/g, ' ');
        s = s.replace(/\s+/g, ' ').trim();
        for (const [uk, us] of UK_US_PAIRS) {
            s = s.replace(new RegExp(`\\b${uk}\\b`, 'g'), us);
        }
        return s;
    }

    function getAcceptedAnswers(item) {
        const set = new Set();
        const add = (raw) => {
            if (!raw) return;
            const n = normalizeAnswer(raw);
            if (n) set.add(n);
            // Also allow without leading "be " or "to " or "a "
            const stripped = n.replace(/^(be|to|a|an|the)\s+/, '').trim();
            if (stripped.length >= 3) set.add(stripped);
            // Also allow without trailing sb/sth
            const noPlaceholder = n.replace(/\b(sb|sth|somebody|something)\b/g, '').replace(/\s+/g, ' ').trim();
            if (noPlaceholder.length >= 3) set.add(noPlaceholder);
        };
        add(item.primaryWord);
        if (item.displayWord) {
            item.displayWord.split(/[\/;=]/).forEach(part => add(part));
        }
        return Array.from(set);
    }

    function levenshtein(a, b) {
        if (a === b) return 0;
        const m = a.length, n = b.length;
        if (!m) return n;
        if (!n) return m;
        const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
        for (let i = 0; i <= m; i++) dp[i][0] = i;
        for (let j = 0; j <= n; j++) dp[0][j] = j;
        for (let i = 1; i <= m; i++) {
            for (let j = 1; j <= n; j++) {
                const cost = a[i - 1] === b[j - 1] ? 0 : 1;
                dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
            }
        }
        return dp[m][n];
    }

    function checkTypedAnswer(userInput, item) {
        const norm = normalizeAnswer(userInput);
        if (!norm) return { ok: false, almost: false };
        const accepted = getAcceptedAnswers(item);
        if (accepted.includes(norm)) return { ok: true, exact: true };
        // Allow tiny typo (edit distance 1) for words >= 6 chars
        for (const ans of accepted) {
            if (ans.length >= 6 && levenshtein(norm, ans) <= 1) {
                return { ok: true, almost: true };
            }
        }
        return { ok: false, almost: false };
    }

    // =========================================================================
    // 5. UTILS & HTML ESCAPING
    // =========================================================================
    function esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function shuffle(arr) {
        const out = arr.slice();
        for (let i = out.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [out[i], out[j]] = [out[j], out[i]];
        }
        return out;
    }

    function buildSmartDistractors(item, scopeItems, count) {
        const all = getAllVocab();
        const target = (item.primaryWord || '').toLowerCase().trim();
        const sameCat = scopeItems.filter(x => x.stt !== item.stt && x.typeCategory === item.typeCategory);
        const sameScope = scopeItems.filter(x => x.stt !== item.stt && x.typeCategory !== item.typeCategory);
        const fallback = all.filter(x => x.stt !== item.stt && x.unit !== item.unit);
        const pool = [...shuffle(sameCat), ...shuffle(sameScope), ...shuffle(fallback)];
        const out = [];
        const seen = new Set([target]);
        for (const c of pool) {
            const k = (c.primaryWord || '').toLowerCase().trim();
            if (!k || seen.has(k)) continue;
            seen.add(k);
            out.push(c);
            if (out.length === count) break;
        }
        return out;
    }

    // =========================================================================
    // 6. GLOBAL MODAL STATE
    // =========================================================================
    let activeTab = 'topics';       // 'topics' | 'oral' | 'flashcards' | 'match' | 'spelling' | 'quiz' | 'list'
    let activeScope = 'all';        // 'all' | 'unit3' | 'unit4' | 'unit5' | topicId | 'mistakes' | 'starred'
    let topicsUnitFilter = 'all';   // 'all' | 'unit3' | 'unit4' | 'unit5'

    // Oral Test live state
    let oralState = {
        scope: 'all',
        mode: 'mcq',                // 'mcq' | 'type' | 'self'
        queue: [],                  // array of stt numbers remaining
        masteredInSession: [],      // array of stt numbers mastered in this run
        wrongInSession: 0,
        streak: 0,
        bestStreak: 0,
        currentItem: null,
        currentOptions: [],
        answered: false,
        lastCorrect: false,
        lastAlmost: false,
        selfRevealed: false,
        hintLevel: 0,
        sessionMasteredSinceExp: 0
    };

    // Flashcard state
    let fcState = {
        items: [],
        index: 0,
        flipped: false,
        shuffled: false,
        onlyUnmastered: false,
        autoPlayTimer: null
    };

    // Match game state
    let matchState = {
        cards: [],
        selected: null,
        matchedCount: 0,
        totalPairs: 6,
        startTime: 0,
        timerInterval: null,
        elapsedSec: 0,
        finished: false,
        wrongPair: null
    };

    // Spelling state
    let spellState = {
        items: [],
        index: 0,
        score: 0,
        streak: 0,
        hintLevel: 0,
        answered: false,
        lastOk: false
    };

    // Quiz state
    let quizState = {
        items: [],
        index: 0,
        score: 0,
        answered: false,
        selectedIdx: -1,
        options: [],
        finished: false
    };

    // List explorer state
    let listState = {
        search: '',
        typeFilter: 'all',
        flagFilter: 'all' // 'all' | 'unmastered' | 'mastered' | 'starred' | 'mistakes'
    };

    // =========================================================================
    // 7. MODAL SHELL & STYLES (LIGHT + DARK MODE CRISP)
    // =========================================================================
    function injectStylesOnce() {
        if (document.getElementById('vocabHubV3Styles')) return;
        const style = document.createElement('style');
        style.id = 'vocabHubV3Styles';
        style.textContent = `
            #vocabHubModal .vh-perspective { perspective: 1200px; }
            #vocabHubModal .vh-card-inner {
                position: relative; width: 100%; min-height: 300px;
                transition: transform 0.55s cubic-bezier(0.22, 1, 0.36, 1);
                transform-style: preserve-3d;
            }
            #vocabHubModal .vh-card-inner.is-flipped { transform: rotateY(180deg); }
            #vocabHubModal .vh-card-face {
                position: absolute; inset: 0; backface-visibility: hidden; -webkit-backface-visibility: hidden;
            }
            #vocabHubModal .vh-card-back { transform: rotateY(180deg); }
            .perf-no-anim #vocabHubModal .vh-card-inner { transition: none !important; }
            #vocabHubModal .vh-tabs-scroll::-webkit-scrollbar { height: 4px; }
            #vocabHubModal .vh-tabs-scroll::-webkit-scrollbar-thumb { background: rgba(148,163,184,0.35); border-radius: 99px; }
        `;
        document.head.appendChild(style);
    }

    function cleanupTimers() {
        stopSpeech();
        if (fcState.autoPlayTimer) { clearInterval(fcState.autoPlayTimer); fcState.autoPlayTimer = null; }
        if (matchState.timerInterval) { clearInterval(matchState.timerInterval); matchState.timerInterval = null; }
    }

    function closeModal() {
        cleanupTimers();
        const modal = document.getElementById('vocabHubModal');
        if (modal) modal.remove();
        document.removeEventListener('keydown', handleGlobalKeydown);
        // Refresh embedded topic hub if visible in Tiếng Anh folder
        const embedded = document.getElementById('englishEmbeddedTopicHub');
        if (embedded) renderEmbeddedTopicHub(embedded);
    }

    function ensureModalOpen() {
        injectStylesOnce();
        ensureAccountProgress();
        let modal = document.getElementById('vocabHubModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'vocabHubModal';
            modal.className = 'fixed inset-0 z-[130] bg-slate-950/75 dark:bg-black/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4';
            modal.onclick = (e) => { if (e.target === modal) closeModal(); };
            modal.innerHTML = `
                <div class="w-full max-w-5xl max-h-[94vh] bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-white/10 rounded-3xl shadow-2xl flex flex-col overflow-hidden">
                    <!-- Top Header -->
                    <div class="px-4 py-3 sm:px-5 sm:py-3.5 border-b border-slate-200 dark:border-white/10 bg-slate-50/90 dark:bg-slate-900/90 flex items-center justify-between gap-3 shrink-0">
                        <div class="flex items-center gap-3 min-w-0">
                            <div class="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center shadow-md shrink-0">
                                <svg class="w-6 h-6 rounded-full overflow-hidden ring-1 ring-white/30" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" fill="#012169"/><path d="M0 0L64 64M64 0L0 64" stroke="#FFF" stroke-width="11"/><path d="M0 0L64 64M64 0L0 64" stroke="#C8102E" stroke-width="6"/><path d="M32 0V64M0 32H64" stroke="#FFF" stroke-width="18"/><path d="M32 0V64M0 32H64" stroke="#C8102E" stroke-width="10"/></svg>
                            </div>
                            <div class="min-w-0">
                                <div class="flex items-center gap-2 flex-wrap">
                                    <h3 class="text-sm sm:text-base font-black text-slate-900 dark:text-white truncate">
                                        Global Success 11 — 197 Từ Vựng (Units 3, 4, 5)
                                    </h3>
                                    <span id="vhHeaderMasteryPill" class="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30"></span>
                                </div>
                                <p class="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                    Chia 9 chủ đề dễ học • Tích hợp Cô Khảo Bài FULL &amp; Theo Chủ Đề
                                </p>
                            </div>
                        </div>
                        <button type="button" onclick="window.VocabHub.close()"
                                class="w-9 h-9 rounded-xl bg-slate-200/80 dark:bg-slate-800 hover:bg-rose-500 hover:text-white text-slate-700 dark:text-slate-200 flex items-center justify-center font-black text-sm cursor-pointer transition-colors shrink-0"
                                title="Đóng (Esc)">✕</button>
                    </div>

                    <!-- Navigation Tabs -->
                    <div id="vhTabsBar" class="px-3 sm:px-5 py-2 border-b border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/60 flex items-center gap-1.5 overflow-x-auto vh-tabs-scroll shrink-0"></div>

                    <!-- Dynamic Body -->
                    <div id="vhBody" class="flex-1 overflow-y-auto p-3.5 sm:p-5 bg-slate-50/70 dark:bg-slate-950"></div>
                </div>
            `;
            document.body.appendChild(modal);
            document.addEventListener('keydown', handleGlobalKeydown);
        }
        updateHeaderStats();
        renderTabsBar();
    }

    function updateHeaderStats() {
        const pill = document.getElementById('vhHeaderMasteryPill');
        if (!pill) return;
        const total = getAllVocab().length;
        const masteredCount = progress.mastered.length;
        const pct = total ? Math.round((masteredCount / total) * 100) : 0;
        pill.textContent = `Đã thuộc ${masteredCount}/${total} (${pct}%)`;
    }

    const TABS_DEF = [
        { id: 'topics', icon: '📚', label: '9 Chủ Đề' },
        { id: 'oral', icon: '👩‍🏫', label: 'Cô Khảo Bài' },
        { id: 'flashcards', icon: '🎴', label: 'Flashcard 3D' },
        { id: 'match', icon: '⚡', label: 'Ghép Thẻ' },
        { id: 'spelling', icon: '✍️', label: 'Luyện Viết' },
        { id: 'quiz', icon: '🎯', label: 'Trắc Nghiệm' },
        { id: 'list', icon: '📖', label: 'Bảng 197 Từ' }
    ];

    function renderTabsBar() {
        const bar = document.getElementById('vhTabsBar');
        if (!bar) return;
        bar.innerHTML = TABS_DEF.map(t => {
            const isActive = activeTab === t.id;
            const cls = isActive
                ? (t.id === 'oral'
                    ? 'bg-gradient-to-r from-rose-600 to-pink-600 text-white shadow-sm'
                    : 'bg-blue-600 text-white shadow-sm')
                : 'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700';
            return `
                <button type="button" onclick="window.VocabHub.switchTab('${t.id}')"
                        class="px-3 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 ${cls}">
                    <span>${t.icon}</span><span>${t.label}</span>
                </button>
            `;
        }).join('');
    }

    function renderScopeSelectBar(onChangeFnName, includeUnitChips) {
        const topics = getTopics();
        const totalAll = getAllVocab().length;
        const u3Count = getItemsForScope('unit3').length;
        const u4Count = getItemsForScope('unit4').length;
        const u5Count = getItemsForScope('unit5').length;
        const mCount = progress.mistakes.length;
        const sCount = progress.starred.length;

        const chip = (id, label, accent) => {
            const active = activeScope === id;
            const activeCls = accent || 'bg-blue-600 text-white border-blue-600 shadow-xs';
            const idleCls = 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10 hover:border-blue-400';
            return `<button type="button" onclick="window.VocabHub.${onChangeFnName}('${id}')"
                            class="px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold border transition-colors cursor-pointer whitespace-nowrap ${active ? activeCls : idleCls}">${label}</button>`;
        };

        const optionsHtml = `
            <option value="all" ${activeScope === 'all' ? 'selected' : ''}>🔥 Toàn bộ 3 Units (${totalAll} từ — Khảo FULL)</option>
            <optgroup label="Theo Unit">
                <option value="unit3" ${activeScope === 'unit3' ? 'selected' : ''}>🏙️ Unit 3: Cities of the Future (${u3Count} từ)</option>
                <option value="unit4" ${activeScope === 'unit4' ? 'selected' : ''}>🌏 Unit 4: ASEAN and Viet Nam (${u4Count} từ)</option>
                <option value="unit5" ${activeScope === 'unit5' ? 'selected' : ''}>🌡️ Unit 5: Global Warming (${u5Count} từ)</option>
            </optgroup>
            <optgroup label="Theo 9 Chủ Đề Nhỏ">
                ${topics.map(t => `<option value="${t.id}" ${activeScope === t.id ? 'selected' : ''}>${t.icon} ${esc(t.title)} (${t.count} từ)</option>`).join('')}
            </optgroup>
            <optgroup label="Ôn Tập Cá Nhân">
                <option value="mistakes" ${activeScope === 'mistakes' ? 'selected' : ''}>⚠️ Từ hay sai (${mCount} từ)</option>
                <option value="starred" ${activeScope === 'starred' ? 'selected' : ''}>⭐ Từ gắn sao (${sCount} từ)</option>
            </optgroup>
        `;

        return `
            <div class="p-3 rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 flex flex-col gap-2.5 mb-4 shadow-xs">
                ${includeUnitChips ? `
                <div class="flex items-center gap-1.5 flex-wrap">
                    ${chip('all', `🔥 FULL (${totalAll})`, 'bg-gradient-to-r from-rose-600 to-pink-600 text-white border-rose-600 shadow-xs')}
                    ${chip('unit3', `🏙️ Unit 3 (${u3Count})`, 'bg-sky-600 text-white border-sky-600')}
                    ${chip('unit4', `🌏 Unit 4 (${u4Count})`, 'bg-emerald-600 text-white border-emerald-600')}
                    ${chip('unit5', `🌡️ Unit 5 (${u5Count})`, 'bg-amber-500 text-slate-950 border-amber-500')}
                    ${mCount > 0 ? chip('mistakes', `⚠️ Hay sai (${mCount})`, 'bg-orange-600 text-white border-orange-600') : ''}
                    ${sCount > 0 ? chip('starred', `⭐ Sao (${sCount})`, 'bg-yellow-500 text-slate-950 border-yellow-500') : ''}
                </div>` : ''}
                <div class="flex items-center gap-2 flex-wrap">
                    <span class="text-[11px] font-bold text-slate-500 dark:text-slate-400 shrink-0">Phạm vi học:</span>
                    <select onchange="window.VocabHub.${onChangeFnName}(this.value)"
                            class="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-white/15 focus:outline-none focus:ring-2 focus:ring-blue-500">
                        ${optionsHtml}
                    </select>
                </div>
            </div>
        `;
    }

    // =========================================================================
    // 8. TAB 0: 9 CHỦ ĐỀ (TOPICS HUB)
    // =========================================================================
    function buildTopicCardsMarkup(unitFilter) {
        const topics = getTopics().filter(t => unitFilter === 'all' || t.unit === unitFilter);
        const all = getAllVocab();
        const masteredSet = new Set(progress.mastered);

        return topics.map(t => {
            const items = all.filter(x => x.topicId === t.id);
            const done = items.filter(x => masteredSet.has(x.stt)).length;
            const pct = items.length ? Math.round((done / items.length) * 100) : 0;
            const savedOral = progress.oralSessions[t.id];
            const hasResume = savedOral && Array.isArray(savedOral.remainingIds) && savedOral.remainingIds.length > 0 && (savedOral.masteredIds || []).length > 0;
            const previewWords = items.slice(0, 4).map(x => x.primaryWord).join(' • ');

            return `
                <div class="p-4 rounded-2xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-white/10 hover:border-blue-400 dark:hover:border-sky-400/50 transition-all shadow-xs flex flex-col justify-between gap-3">
                    <div>
                        <div class="flex items-start justify-between gap-2">
                            <div class="flex items-center gap-2.5 min-w-0">
                                <div class="w-10 h-10 rounded-xl flex items-center justify-center text-xl shrink-0 border"
                                     style="background:${t.color}18; border-color:${t.color}40;">
                                    ${t.icon}
                                </div>
                                <div class="min-w-0">
                                    <div class="text-[10px] font-black uppercase tracking-wider" style="color:${t.color}">
                                        ${esc(t.unitTitle)}
                                    </div>
                                    <h4 class="text-sm font-black text-slate-900 dark:text-white leading-snug">
                                        ${esc(t.title)}
                                    </h4>
                                </div>
                            </div>
                            <span class="px-2 py-0.5 rounded-lg text-[11px] font-black bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 shrink-0">
                                ${items.length} từ
                            </span>
                        </div>
                        <p class="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                            ${esc(t.desc)}
                        </p>
                        <div class="mt-2 text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                            ${esc(previewWords)}${items.length > 4 ? '…' : ''}
                        </div>
                    </div>

                    <div class="space-y-2.5">
                        <div>
                            <div class="flex items-center justify-between text-[11px] font-bold mb-1">
                                <span class="text-slate-500 dark:text-slate-400">Tiến độ thuộc</span>
                                <span class="${pct === 100 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-700 dark:text-slate-200'}">${done}/${items.length} (${pct}%)</span>
                            </div>
                            <div class="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                                <div class="h-full rounded-full transition-all" style="width:${pct}%; background:${pct === 100 ? '#10b981' : t.color};"></div>
                            </div>
                        </div>

                        <div class="grid grid-cols-3 gap-1.5">
                            <button type="button" onclick="window.VocabHub.openTopic('${t.id}', 'oral')"
                                    class="px-2 py-2 rounded-xl text-[11px] font-black bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white cursor-pointer transition-colors flex items-center justify-center gap-1 shadow-xs">
                                <span>👩‍🏫</span><span>${hasResume ? 'Khảo tiếp' : 'Cô Khảo'}</span>
                            </button>
                            <button type="button" onclick="window.VocabHub.openTopic('${t.id}', 'flashcards')"
                                    class="px-2 py-2 rounded-xl text-[11px] font-extrabold bg-indigo-500/12 hover:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border border-indigo-500/25 cursor-pointer transition-colors flex items-center justify-center gap-1">
                                <span>🎴</span><span>Thẻ 3D</span>
                            </button>
                            <button type="button" onclick="window.VocabHub.openTopic('${t.id}', 'list')"
                                    class="px-2 py-2 rounded-xl text-[11px] font-extrabold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/10 cursor-pointer transition-colors flex items-center justify-center gap-1">
                                <span>📖</span><span>Học từ</span>
                            </button>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    }

    function renderTopicsTab() {
        const body = document.getElementById('vhBody');
        if (!body) return;
        const total = getAllVocab().length;
        const fullSession = progress.oralSessions['all'];
        const fullDone = fullSession && Array.isArray(fullSession.masteredIds) ? fullSession.masteredIds.length : 0;
        const hasFullResume = fullSession && Array.isArray(fullSession.remainingIds) && fullSession.remainingIds.length > 0 && fullDone > 0;
        const mistakeCount = progress.mistakes.length;

        const filterBtn = (id, label) => {
            const active = topicsUnitFilter === id;
            return `<button type="button" onclick="window.VocabHub.setTopicsUnitFilter('${id}')"
                            class="px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition-colors border ${active
                                ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10 hover:border-blue-400'}">${label}</button>`;
        };

        body.innerHTML = `
            <!-- Full Oral Banner -->
            <div class="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-rose-600 via-pink-600 to-indigo-700 text-white shadow-lg mb-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <div class="flex items-center gap-2 flex-wrap mb-1">
                        <span class="px-2 py-0.5 rounded-full text-[10px] font-black bg-white/20 uppercase tracking-wider">Chế độ khảo toàn diện</span>
                        ${hasFullResume ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-400 text-slate-950">💾 Đang khảo dở ${fullDone}/${total} từ</span>` : ''}
                    </div>
                    <h4 class="text-base sm:text-lg font-black">👩‍🏫 Cô Khảo Bài FULL Trọn Bộ ${total} Từ Vựng (Units 3, 4, 5)</h4>
                    <p class="text-xs text-rose-100 mt-1 max-w-2xl leading-relaxed">
                        Tự động lưu tiến độ theo tài khoản — em có thể khảo từng đợt, nghỉ rồi vào khảo tiếp. Câu nào sai cô tự ghi nhớ và lặp lại cách quãng cho đến khi thuộc 100%!
                    </p>
                </div>
                <div class="flex items-center gap-2 flex-wrap shrink-0">
                    <button type="button" onclick="window.VocabHub.openOralTest('all')"
                            class="px-4 py-2.5 rounded-xl text-xs font-black bg-white text-rose-700 hover:bg-rose-50 shadow-md cursor-pointer transition-all active:scale-95 flex items-center gap-1.5">
                        <span>👩‍🏫</span><span>${hasFullResume ? `Khảo tiếp FULL (${fullDone}/${total})` : `Bắt đầu Khảo FULL (${total} từ)`}</span>
                    </button>
                    ${mistakeCount > 0 ? `
                    <button type="button" onclick="window.VocabHub.openOralTest('mistakes')"
                            class="px-3.5 py-2.5 rounded-xl text-xs font-black bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-md cursor-pointer transition-all active:scale-95 flex items-center gap-1.5">
                        <span>⚠️</span><span>Khảo lại ${mistakeCount} từ sai</span>
                    </button>` : ''}
                </div>
            </div>

            <!-- Unit Filter Row -->
            <div class="flex items-center justify-between gap-2 flex-wrap mb-3">
                <div class="flex items-center gap-1.5 flex-wrap">
                    ${filterBtn('all', '📚 Tất cả 9 Chủ Đề')}
                    ${filterBtn('unit3', '🏙️ Unit 3 (48 từ)')}
                    ${filterBtn('unit4', '🌏 Unit 4 (68 từ)')}
                    ${filterBtn('unit5', '🌡️ Unit 5 (81 từ)')}
                </div>
                <div class="flex items-center gap-1.5">
                    <button type="button" onclick="window.VocabHub.openOralTest('unit3')" class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-sky-500/12 text-sky-700 dark:text-sky-300 border border-sky-500/25 cursor-pointer hover:bg-sky-500/20">Khảo U3</button>
                    <button type="button" onclick="window.VocabHub.openOralTest('unit4')" class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 cursor-pointer hover:bg-emerald-500/20">Khảo U4</button>
                    <button type="button" onclick="window.VocabHub.openOralTest('unit5')" class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 cursor-pointer hover:bg-amber-500/25">Khảo U5</button>
                </div>
            </div>

            <!-- 9 Topic Cards Grid -->
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                ${buildTopicCardsMarkup(topicsUnitFilter)}
            </div>
        `;
    }

    // =========================================================================
    // 9. TAB 1: CÔ KHẢO BÀI (UPGRADED FULL & PER-TOPIC MASTERY ENGINE)
    // =========================================================================
    function persistOralSession() {
        if (!oralState.scope) return;
        progress.oralSessions[oralState.scope] = {
            remainingIds: oralState.queue.slice(),
            masteredIds: oralState.masteredInSession.slice(),
            wrongCount: oralState.wrongInSession,
            streak: oralState.streak,
            bestStreak: oralState.bestStreak,
            mode: oralState.mode,
            updatedAt: Date.now()
        };
        saveProgress();
    }

    function initOralSession(scope, forceRestart) {
        ensureAccountProgress();
        activeScope = scope || activeScope || 'all';
        const items = getItemsForScope(activeScope);
        const validSet = new Set(items.map(x => x.stt));

        const saved = !forceRestart ? progress.oralSessions[activeScope] : null;
        if (saved && Array.isArray(saved.remainingIds) && saved.remainingIds.length > 0) {
            const cleanRemaining = saved.remainingIds.filter(id => validSet.has(id));
            const cleanMastered = (saved.masteredIds || []).filter(id => validSet.has(id));
            if (cleanRemaining.length > 0) {
                oralState.scope = activeScope;
                oralState.mode = saved.mode || oralState.mode || 'mcq';
                oralState.queue = cleanRemaining;
                oralState.masteredInSession = cleanMastered;
                oralState.wrongInSession = saved.wrongCount || 0;
                oralState.streak = saved.streak || 0;
                oralState.bestStreak = saved.bestStreak || 0;
                oralState.sessionMasteredSinceExp = 0;
                prepareNextOralQuestion();
                return;
            }
        }

        oralState.scope = activeScope;
        oralState.queue = shuffle(items.map(x => x.stt));
        oralState.masteredInSession = [];
        oralState.wrongInSession = 0;
        oralState.streak = 0;
        oralState.bestStreak = 0;
        oralState.sessionMasteredSinceExp = 0;
        persistOralSession();
        prepareNextOralQuestion();
    }

    function prepareNextOralQuestion() {
        const all = getAllVocab();
        const scopeItems = getItemsForScope(oralState.scope);
        oralState.answered = false;
        oralState.lastCorrect = false;
        oralState.lastAlmost = false;
        oralState.selfRevealed = false;
        oralState.hintLevel = 0;

        if (!oralState.queue.length) {
            oralState.currentItem = null;
            oralState.currentOptions = [];
            return;
        }

        const nextStt = oralState.queue[0];
        const item = all.find(x => x.stt === nextStt) || null;
        oralState.currentItem = item;

        if (item) {
            const distractors = buildSmartDistractors(item, scopeItems.length >= 4 ? scopeItems : all, 3);
            oralState.currentOptions = shuffle([item, ...distractors]);
            if (progress.voiceEnabled) {
                setTimeout(() => {
                    if (activeTab === 'oral' && oralState.currentItem && oralState.currentItem.stt === item.stt && !oralState.answered) {
                        speakVietnamesePrompt(item.teacherQuestion || item.primaryMeaning);
                    }
                }, 120);
            }
        }
    }

    function recordOralOutcome(isCorrect, isAlmost) {
        const item = oralState.currentItem;
        if (!item) return;

        oralState.answered = true;
        oralState.lastCorrect = isCorrect;
        oralState.lastAlmost = !!isAlmost;

        // Pop current item from front of queue
        if (oralState.queue[0] === item.stt) oralState.queue.shift();

        if (isCorrect) {
            oralState.streak++;
            if (oralState.streak > oralState.bestStreak) oralState.bestStreak = oralState.streak;
            if (!oralState.masteredInSession.includes(item.stt)) {
                oralState.masteredInSession.push(item.stt);
            }
            if (!progress.mastered.includes(item.stt)) {
                progress.mastered.push(item.stt);
            }
            // Clear from mistakes if answered right
            progress.mistakes = progress.mistakes.filter(id => id !== item.stt);

            oralState.sessionMasteredSinceExp++;
            if (oralState.sessionMasteredSinceExp >= 5) {
                oralState.sessionMasteredSinceExp = 0;
                awardCloudExp(10, `Cô Khảo Bài: thuộc thêm 5 từ (${getScopeInfo(oralState.scope).short})`);
            }
            if (window.AudioHelper && window.AudioHelper.playCorrect) window.AudioHelper.playCorrect();
        } else {
            oralState.wrongInSession++;
            oralState.streak = 0;
            if (!progress.mistakes.includes(item.stt)) {
                progress.mistakes.push(item.stt);
            }
            // Spaced re-queue: put 3 to 5 items ahead (or at end if queue is small)
            const insertAt = Math.min(oralState.queue.length, 3 + Math.floor(Math.random() * 3));
            oralState.queue.splice(insertAt, 0, item.stt);
            if (window.AudioHelper && window.AudioHelper.playWrong) window.AudioHelper.playWrong();
        }

        // Speak English answer for reinforcement
        if (progress.voiceEnabled) {
            setTimeout(() => speakEnglish(item.primaryWord), 150);
        }

        persistOralSession();
        updateHeaderStats();
        renderOralTab();
    }

    function renderOralFeedbackCard(item, isCorrect, isAlmost) {
        const isStarred = progress.starred.includes(item.stt);
        const topic = getTopicById(item.topicId);
        const bannerCls = isCorrect
            ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-800 dark:text-emerald-200'
            : 'bg-rose-500/12 border-rose-500/35 text-rose-800 dark:text-rose-200';

        return `
            <div class="mt-4 p-4 rounded-2xl border ${bannerCls} space-y-2.5">
                <div class="flex items-start justify-between gap-2 flex-wrap">
                    <div>
                        <div class="text-xs font-black uppercase tracking-wider">
                            ${isCorrect
                                ? (isAlmost ? '✅ Đúng (chấp nhận sai chính tả nhẹ)!' : '✅ Chính xác! Cô ghi nhận em đã thuộc từ này.')
                                : '❌ Chưa đúng! Cô sẽ hỏi lại từ này sau 3–5 câu nữa.'}
                        </div>
                        <div class="mt-1 flex items-baseline gap-2 flex-wrap">
                            <span class="text-lg sm:text-xl font-black text-slate-900 dark:text-white">${esc(item.displayWord)}</span>
                            ${item.ipa ? `<span class="text-xs font-mono text-sky-700 dark:text-sky-300">${esc(item.ipa)}</span>` : ''}
                            <span class="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-indigo-500/15 text-indigo-700 dark:text-indigo-300">${esc(item.type)}</span>
                        </div>
                        <div class="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 mt-0.5">
                            Nghĩa: ${esc(item.fullMeaning || item.primaryMeaning)}
                        </div>
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                        <button type="button" onclick="window.VocabHub.speak('${esc(item.primaryWord)}')"
                                class="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-sky-500/15 hover:bg-sky-500/25 text-sky-700 dark:text-sky-300 border border-sky-500/30 cursor-pointer">
                            🔊 Nghe
                        </button>
                        <button type="button" onclick="window.VocabHub.toggleStar(${item.stt})"
                                class="px-2.5 py-1.5 rounded-xl text-xs font-bold ${isStarred ? 'bg-amber-400 text-slate-950' : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-white/10'} cursor-pointer">
                            ${isStarred ? '⭐ Đã lưu' : '☆ Lưu'}
                        </button>
                    </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-2 border-t border-slate-300/60 dark:border-white/10">
                    ${item.wordForm ? `<div class="p-2 rounded-xl bg-white/80 dark:bg-slate-900/70"><span class="font-black text-indigo-600 dark:text-indigo-300">Word form:</span> <span class="text-slate-700 dark:text-slate-200">${esc(item.wordForm)}</span></div>` : ''}
                    ${item.collocation ? `<div class="p-2 rounded-xl bg-white/80 dark:bg-slate-900/70"><span class="font-black text-emerald-600 dark:text-emerald-300">Collocation:</span> <span class="text-slate-700 dark:text-slate-200">${esc(item.collocation)}</span></div>` : ''}
                    ${item.note ? `<div class="p-2 rounded-xl bg-white/80 dark:bg-slate-900/70 sm:col-span-2"><span class="font-black text-amber-700 dark:text-amber-300">Lưu ý thi:</span> <span class="text-slate-700 dark:text-slate-200">${esc(item.note)}</span></div>` : ''}
                    ${item.example ? `<div class="p-2 rounded-xl bg-white/80 dark:bg-slate-900/70 sm:col-span-2"><span class="font-black text-sky-700 dark:text-sky-300">Ví dụ:</span> <em class="text-slate-700 dark:text-slate-200">${esc(item.example)}</em></div>` : ''}
                </div>

                <div class="flex items-center justify-between gap-2 pt-1">
                    <span class="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        ${topic ? `${topic.icon} ${esc(topic.shortTitle)}` : ''} • STT #${item.stt}
                    </span>
                    <button type="button" id="vhOralNextBtn" onclick="window.VocabHub.oralNext()"
                            class="px-5 py-2.5 rounded-xl text-xs sm:text-sm font-black bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-md cursor-pointer transition-all active:scale-95">
                        Câu tiếp theo ➜
                    </button>
                </div>
            </div>
        `;
    }

    function renderOralTab() {
        const body = document.getElementById('vhBody');
        if (!body) return;

        const scopeInfo = getScopeInfo(oralState.scope);
        const scopeItems = getItemsForScope(oralState.scope);

        if (scopeItems.length === 0) {
            body.innerHTML = `
                ${renderScopeSelectBar('setOralScope', true)}
                <div class="p-8 text-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 space-y-3">
                    <div class="text-4xl">🎉</div>
                    <h4 class="text-base font-black text-slate-900 dark:text-white">Không còn từ nào trong mục "${esc(scopeInfo.short)}"!</h4>
                    <p class="text-xs text-slate-500 dark:text-slate-400">Hãy chọn phạm vi khác hoặc bắt đầu Khảo FULL 197 từ.</p>
                    <button type="button" onclick="window.VocabHub.setOralScope('all')"
                            class="px-4 py-2.5 rounded-xl text-xs font-black bg-rose-600 hover:bg-rose-500 text-white cursor-pointer">
                        🔥 Chuyển sang Khảo FULL 197 từ
                    </button>
                </div>
            `;
            return;
        }

        const totalInScope = scopeItems.length;
        const doneCount = oralState.masteredInSession.length;
        const remainingCount = oralState.queue.length;
        const pct = totalInScope ? Math.min(100, Math.round((doneCount / totalInScope) * 100)) : 0;

        // Completion celebration screen!
        if (!oralState.currentItem && remainingCount === 0) {
            safeConfetti({ particleCount: 95, spread: 80, origin: { y: 0.6 } });
            awardCloudExp(25, `Hoàn thành 100% Cô Khảo Bài: ${scopeInfo.short}`);
            body.innerHTML = `
                ${renderScopeSelectBar('setOralScope', true)}
                <div class="p-6 sm:p-8 text-center rounded-3xl bg-white dark:bg-slate-900 border border-emerald-500/40 shadow-lg space-y-4">
                    <div class="text-5xl">🏆</div>
                    <h4 class="text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400">
                        Chúc Mừng Em Đã Thuộc 100% (${totalInScope}/${totalInScope} Từ)!
                    </h4>
                    <p class="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-lg mx-auto">
                        Phạm vi: <strong>${esc(scopeInfo.label)}</strong> • Chuỗi đúng dài nhất: <strong>${oralState.bestStreak}</strong> • Số lượt sai đã khắc phục: <strong>${oralState.wrongInSession}</strong>.
                    </p>
                    <div class="flex items-center justify-center gap-2.5 flex-wrap pt-2">
                        <button type="button" onclick="window.VocabHub.restartOral()"
                                class="px-5 py-2.5 rounded-xl text-xs font-black bg-gradient-to-r from-rose-600 to-pink-600 text-white shadow-md cursor-pointer">
                            🔄 Khảo lại từ đầu
                        </button>
                        <button type="button" onclick="window.VocabHub.switchTab('topics')"
                                class="px-5 py-2.5 rounded-xl text-xs font-black bg-blue-600 text-white shadow-md cursor-pointer">
                            📚 Chọn chủ đề tiếp theo
                        </button>
                    </div>
                </div>
            `;
            return;
        }

        const item = oralState.currentItem;
        const topic = getTopicById(item.topicId);
        const modeBtn = (m, label) => {
            const active = oralState.mode === m;
            return `<button type="button" onclick="window.VocabHub.setOralMode('${m}')"
                            class="px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition-colors border ${active
                                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950 border-slate-900 dark:border-white'
                                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10 hover:border-slate-400'}">${label}</button>`;
        };

        let interactionHtml = '';
        if (oralState.mode === 'mcq') {
            const letters = ['A', 'B', 'C', 'D'];
            interactionHtml = `
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-4">
                    ${oralState.currentOptions.map((opt, idx) => {
                        const isTarget = opt.stt === item.stt;
                        let btnCls = 'bg-white dark:bg-slate-900 hover:bg-blue-50 dark:hover:bg-slate-800 border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100';
                        if (oralState.answered) {
                            if (isTarget) {
                                btnCls = 'bg-emerald-500/15 border-emerald-500 text-emerald-900 dark:text-emerald-200 ring-2 ring-emerald-500/40';
                            } else {
                                btnCls = 'bg-slate-100 dark:bg-slate-900/50 border-slate-200 dark:border-white/5 text-slate-400 dark:text-slate-500 opacity-70';
                            }
                        }
                        return `
                            <button type="button" ${oralState.answered ? 'disabled' : ''}
                                    onclick="window.VocabHub.oralChooseMcq(${opt.stt})"
                                    class="p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-3 ${btnCls}">
                                <span class="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-black text-xs flex items-center justify-center shrink-0">${letters[idx]}</span>
                                <div class="min-w-0">
                                    <div class="font-black text-sm truncate">${esc(opt.primaryWord)}</div>
                                    <div class="text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate">${esc(opt.ipa || opt.type)}</div>
                                </div>
                            </button>
                        `;
                    }).join('')}
                </div>
            `;
        } else if (oralState.mode === 'type') {
            const rawTarget = item.primaryWord || '';
            let hintDisplay = '';
            if (oralState.hintLevel > 0) {
                const revealChars = Math.min(rawTarget.length, oralState.hintLevel * 2);
                hintDisplay = rawTarget.slice(0, revealChars) + rawTarget.slice(revealChars).replace(/[a-zA-Z]/g, '•');
            }
            interactionHtml = `
                <div class="mt-4 space-y-2.5">
                    ${hintDisplay ? `<div class="text-xs font-mono font-bold text-amber-700 dark:text-amber-300 bg-amber-500/12 border border-amber-500/30 rounded-xl px-3 py-1.5 inline-block">💡 Gợi ý: ${esc(hintDisplay)}</div>` : ''}
                    <form onsubmit="event.preventDefault(); window.VocabHub.oralSubmitType();" class="flex flex-col sm:flex-row gap-2">
                        <input id="vhOralTypeInput" type="text" autocomplete="off" spellcheck="false"
                               ${oralState.answered ? 'disabled' : ''}
                               placeholder="Gõ từ / cụm từ tiếng Anh rồi nhấn Enter..."
                               class="flex-1 px-4 py-3 rounded-xl text-sm font-bold bg-white dark:bg-slate-900 text-slate-900 dark:text-white border-2 border-slate-300 dark:border-white/15 focus:outline-none focus:border-blue-500">
                        <div class="flex items-center gap-2">
                            <button type="submit" ${oralState.answered ? 'disabled' : ''}
                                    class="px-5 py-3 rounded-xl text-xs sm:text-sm font-black bg-blue-600 hover:bg-blue-500 text-white cursor-pointer disabled:opacity-50 shrink-0">
                                Kiểm tra ↵
                            </button>
                            ${!oralState.answered ? `
                            <button type="button" onclick="window.VocabHub.oralHint()"
                                    class="px-3.5 py-3 rounded-xl text-xs font-extrabold bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-300 border border-amber-500/30 cursor-pointer shrink-0">
                                💡 Gợi ý
                            </button>
                            <button type="button" onclick="window.VocabHub.oralSkipAsWrong()"
                                    class="px-3.5 py-3 rounded-xl text-xs font-extrabold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer shrink-0">
                                Xem đáp án
                            </button>` : ''}
                        </div>
                    </form>
                </div>
            `;
        } else {
            // Self-test flash recall mode
            interactionHtml = !oralState.selfRevealed ? `
                <div class="mt-5 text-center">
                    <button type="button" onclick="window.VocabHub.oralSelfReveal()"
                            class="px-6 py-3.5 rounded-2xl text-sm font-black bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white shadow-md cursor-pointer transition-all active:scale-95">
                        👁️ Xem Đáp Án Tiếng Anh (Space)
                    </button>
                </div>
            ` : `
                <div class="mt-4 p-4 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 space-y-2">
                    <div class="flex items-center justify-between gap-2 flex-wrap">
                        <div>
                            <div class="text-xl font-black text-slate-900 dark:text-white">${esc(item.displayWord)}</div>
                            <div class="text-xs font-mono text-sky-700 dark:text-sky-300">${esc(item.ipa || '')} <span class="font-sans font-bold text-indigo-600 dark:text-indigo-300 ml-1">${esc(item.type)}</span></div>
                        </div>
                        <button type="button" onclick="window.VocabHub.speak('${esc(item.primaryWord)}')"
                                class="px-3 py-1.5 rounded-xl text-xs font-bold bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30 cursor-pointer">🔊 Phát âm</button>
                    </div>
                    ${item.wordForm ? `<div class="text-xs text-slate-700 dark:text-slate-300"><strong>Word form:</strong> ${esc(item.wordForm)}</div>` : ''}
                    ${item.collocation ? `<div class="text-xs text-slate-700 dark:text-slate-300"><strong>Collocation:</strong> ${esc(item.collocation)}</div>` : ''}
                    ${item.example ? `<div class="text-xs italic text-slate-600 dark:text-slate-400">${esc(item.example)}</div>` : ''}
                    ${!oralState.answered ? `
                    <div class="grid grid-cols-2 gap-2.5 pt-2">
                        <button type="button" onclick="window.VocabHub.oralSelfMark(false)"
                                class="py-3 rounded-xl text-xs sm:text-sm font-black bg-rose-600 hover:bg-rose-500 text-white cursor-pointer shadow-sm">
                            🔁 Chưa thuộc (Hỏi lại sau)
                        </button>
                        <button type="button" onclick="window.VocabHub.oralSelfMark(true)"
                                class="py-3 rounded-xl text-xs sm:text-sm font-black bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer shadow-sm">
                            ✅ Đã thuộc chắc chắn!
                        </button>
                    </div>` : ''}
                </div>
            `;
        }

        body.innerHTML = `
            ${renderScopeSelectBar('setOralScope', true)}

            <!-- Progress + Controls Bar -->
            <div class="p-3.5 rounded-2xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-white/10 mb-4 space-y-2.5 shadow-xs">
                <div class="flex items-center justify-between gap-2 flex-wrap">
                    <div class="flex items-center gap-1.5 flex-wrap">
                        ${modeBtn('mcq', '🎯 Trắc nghiệm')}
                        ${modeBtn('type', '⌨️ Tự gõ từ')}
                        ${modeBtn('self', '🃏 Tự khảo')}
                    </div>
                    <div class="flex items-center gap-1.5 flex-wrap">
                        <button type="button" onclick="window.VocabHub.toggleVoice()"
                                class="px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold border cursor-pointer ${progress.voiceEnabled
                                    ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-white/10'}">
                            ${progress.voiceEnabled ? '🔊 Giọng cô: Bật' : '🔇 Giọng cô: Tắt'}
                        </button>
                        <button type="button" onclick="window.VocabHub.restartOral()"
                                class="px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold bg-slate-100 dark:bg-slate-800 hover:bg-rose-500/15 hover:text-rose-600 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-white/10 cursor-pointer">
                            🔄 Khảo lại
                        </button>
                    </div>
                </div>

                <div>
                    <div class="flex items-center justify-between text-xs font-bold mb-1 flex-wrap gap-1">
                        <span class="text-slate-700 dark:text-slate-200">
                            ${scopeInfo.icon} <strong>${esc(scopeInfo.short)}</strong> — Đã thuộc <strong class="text-emerald-600 dark:text-emerald-400">${doneCount}/${totalInScope}</strong> (${pct}%) • Còn <strong>${remainingCount}</strong> câu
                        </span>
                        <span class="text-[11px] text-slate-500 dark:text-slate-400">
                            🔥 Chuỗi: <strong class="text-amber-600 dark:text-amber-400">${oralState.streak}</strong> • 💾 Tự lưu tiến độ
                        </span>
                    </div>
                    <div class="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <div class="h-full rounded-full bg-gradient-to-r from-rose-500 via-pink-500 to-emerald-500 transition-all" style="width:${pct}%"></div>
                    </div>
                </div>
            </div>

            <!-- Teacher Question Card -->
            <div class="p-4 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-md">
                <div class="flex items-start justify-between gap-3">
                    <div class="flex items-center gap-3">
                        <div class="w-12 h-12 rounded-2xl bg-gradient-to-tr from-rose-500 to-pink-600 flex items-center justify-center text-2xl shadow-md shrink-0">
                            👩‍🏫
                        </div>
                        <div>
                            <div class="flex items-center gap-2 flex-wrap">
                                <span class="text-xs font-black text-rose-600 dark:text-rose-400 uppercase tracking-wider">Cô giáo hỏi bài</span>
                                ${topic ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">${topic.icon} ${esc(topic.shortTitle)}</span>` : ''}
                                <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/12 text-indigo-700 dark:text-indigo-300">${esc(item.type)}</span>
                            </div>
                            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Hãy chọn hoặc gõ từ tiếng Anh tương ứng với nghĩa dưới đây:</p>
                        </div>
                    </div>
                    <button type="button" onclick="window.VocabHub.replayTeacherVoice()"
                            class="px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-500/12 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/25 cursor-pointer shrink-0">
                        🔊 Cô đọc lại
                    </button>
                </div>

                <div class="mt-4 p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-rose-50 via-pink-50/70 to-indigo-50/60 dark:from-rose-950/35 dark:via-slate-900 dark:to-indigo-950/35 border border-rose-200/80 dark:border-rose-500/25 text-center">
                    <div class="text-lg sm:text-2xl font-black text-slate-900 dark:text-white leading-snug">
                        “${esc(item.teacherQuestion || item.primaryMeaning)}”
                    </div>
                    ${item.fullMeaning && item.fullMeaning !== item.primaryMeaning && item.fullMeaning.length <= 130 ? `
                    <div class="text-xs text-slate-600 dark:text-slate-300 mt-1.5">
                        (${esc(item.fullMeaning)})
                    </div>` : ''}
                </div>

                ${interactionHtml}
                ${oralState.answered ? renderOralFeedbackCard(item, oralState.lastCorrect, oralState.lastAlmost) : ''}
            </div>
        `;

        if (oralState.mode === 'type' && !oralState.answered) {
            const inp = document.getElementById('vhOralTypeInput');
            if (inp) setTimeout(() => inp.focus(), 40);
        }
    }

    // =========================================================================
    // 10. TAB 2: FLASHCARD 3D
    // =========================================================================
    function initFlashcards(scope) {
        activeScope = scope || activeScope || 'all';
        let items = getItemsForScope(activeScope);
        if (fcState.onlyUnmastered) {
            const m = new Set(progress.mastered);
            items = items.filter(x => !m.has(x.stt));
        }
        fcState.items = fcState.shuffled ? shuffle(items) : items;
        fcState.index = 0;
        fcState.flipped = false;
    }

    function renderFlashcardsTab() {
        const body = document.getElementById('vhBody');
        if (!body) return;

        if (!fcState.items.length) {
            body.innerHTML = `
                ${renderScopeSelectBar('setFcScope', true)}
                <div class="p-8 text-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 space-y-3">
                    <div class="text-4xl">🎴</div>
                    <h4 class="font-black text-slate-900 dark:text-white">Không có thẻ nào phù hợp bộ lọc hiện tại!</h4>
                    <button type="button" onclick="window.VocabHub.fcResetFilter()" class="px-4 py-2 rounded-xl text-xs font-black bg-blue-600 text-white cursor-pointer">Hiển thị tất cả thẻ</button>
                </div>
            `;
            return;
        }

        const item = fcState.items[fcState.index];
        const topic = getTopicById(item.topicId);
        const isMastered = progress.mastered.includes(item.stt);
        const isStarred = progress.starred.includes(item.stt);

        body.innerHTML = `
            ${renderScopeSelectBar('setFcScope', true)}

            <div class="flex items-center justify-between gap-2 flex-wrap mb-3">
                <div class="text-xs font-extrabold text-slate-600 dark:text-slate-300">
                    Thẻ <strong>${fcState.index + 1}</strong> / ${fcState.items.length}
                </div>
                <div class="flex items-center gap-1.5 flex-wrap">
                    <button type="button" onclick="window.VocabHub.fcToggleShuffle()"
                            class="px-2.5 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer ${fcState.shuffled ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10'}">
                        🔀 Trộn thẻ
                    </button>
                    <button type="button" onclick="window.VocabHub.fcToggleUnmastered()"
                            class="px-2.5 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer ${fcState.onlyUnmastered ? 'bg-amber-500 text-slate-950 border-amber-500' : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10'}">
                        🎯 Chỉ thẻ chưa thuộc
                    </button>
                    <button type="button" onclick="window.VocabHub.fcToggleAutoPlay()"
                            class="px-2.5 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer ${fcState.autoPlayTimer ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10'}">
                        ${fcState.autoPlayTimer ? '⏸ Dừng tự chạy' : '▶ Tự chạy'}
                    </button>
                </div>
            </div>

            <div class="vh-perspective max-w-2xl mx-auto">
                <div onclick="window.VocabHub.fcFlip()" class="vh-card-inner cursor-pointer ${fcState.flipped ? 'is-flipped' : ''}">
                    <!-- Front -->
                    <div class="vh-card-face p-6 rounded-3xl bg-white dark:bg-slate-900 border-2 border-blue-500/30 shadow-lg flex flex-col items-center justify-center text-center gap-3">
                        <div class="flex items-center gap-2 flex-wrap justify-center">
                            ${topic ? `<span class="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-blue-500/12 text-blue-700 dark:text-blue-300">${topic.icon} ${esc(topic.shortTitle)}</span>` : ''}
                            <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-indigo-500/12 text-indigo-700 dark:text-indigo-300">${esc(item.type)}</span>
                            ${isMastered ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">✅ Đã thuộc</span>` : ''}
                        </div>
                        <div class="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                            ${esc(item.displayWord)}
                        </div>
                        ${item.ipa ? `<div class="text-sm font-mono text-sky-700 dark:text-sky-300">${esc(item.ipa)}</div>` : ''}
                        <button type="button" onclick="event.stopPropagation(); window.VocabHub.speak('${esc(item.primaryWord)}')"
                                class="mt-1 px-4 py-2 rounded-xl text-xs font-black bg-sky-500/15 hover:bg-sky-500/25 text-sky-700 dark:text-sky-300 border border-sky-500/30 cursor-pointer">
                            🔊 Nghe phát âm
                        </button>
                        <div class="text-[11px] text-slate-400 mt-2">Nhấp vào thẻ (hoặc Space) để lật xem nghĩa &amp; ví dụ</div>
                    </div>

                    <!-- Back -->
                    <div class="vh-card-face vh-card-back p-5 sm:p-6 rounded-3xl bg-gradient-to-br from-indigo-50 via-white to-sky-50 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/60 border-2 border-indigo-500/40 shadow-lg flex flex-col justify-between gap-2 overflow-y-auto">
                        <div>
                            <div class="text-xs font-black text-indigo-600 dark:text-indigo-300 uppercase">${esc(item.primaryWord)} (${esc(item.type)})</div>
                            <div class="text-lg sm:text-xl font-black text-slate-900 dark:text-white mt-1">${esc(item.primaryMeaning)}</div>
                            ${item.fullMeaning && item.fullMeaning !== item.primaryMeaning ? `<div class="text-xs text-slate-600 dark:text-slate-300 mt-0.5">${esc(item.fullMeaning)}</div>` : ''}
                        </div>
                        <div class="space-y-1.5 text-xs">
                            ${item.wordForm ? `<div class="p-2 rounded-xl bg-white/80 dark:bg-slate-800/70"><strong class="text-indigo-600 dark:text-indigo-300">Word form:</strong> ${esc(item.wordForm)}</div>` : ''}
                            ${item.collocation ? `<div class="p-2 rounded-xl bg-white/80 dark:bg-slate-800/70"><strong class="text-emerald-600 dark:text-emerald-300">Collocation:</strong> ${esc(item.collocation)}</div>` : ''}
                            ${item.note ? `<div class="p-2 rounded-xl bg-white/80 dark:bg-slate-800/70"><strong class="text-amber-700 dark:text-amber-300">Lưu ý:</strong> ${esc(item.note)}</div>` : ''}
                            ${item.example ? `<div class="p-2 rounded-xl bg-white/80 dark:bg-slate-800/70 italic text-slate-700 dark:text-slate-200">“${esc(item.example)}”</div>` : ''}
                        </div>
                    </div>
                </div>
            </div>

            <div class="max-w-2xl mx-auto mt-4 flex items-center justify-between gap-2 flex-wrap">
                <button type="button" onclick="window.VocabHub.fcNav(-1)"
                        class="px-4 py-2.5 rounded-xl text-xs font-black bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-200 hover:bg-slate-100 cursor-pointer">
                    ← Trước
                </button>
                <div class="flex items-center gap-2">
                    <button type="button" onclick="window.VocabHub.toggleStar(${item.stt})"
                            class="px-3.5 py-2.5 rounded-xl text-xs font-black cursor-pointer border ${isStarred ? 'bg-amber-400 text-slate-950 border-amber-400' : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/10'}">
                        ${isStarred ? '⭐ Đã sao' : '☆ Gắn sao'}
                    </button>
                    <button type="button" onclick="window.VocabHub.toggleMastered(${item.stt})"
                            class="px-4 py-2.5 rounded-xl text-xs font-black cursor-pointer border ${isMastered ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'}">
                        ${isMastered ? '✅ Đã thuộc' : '✓ Đánh dấu thuộc'}
                    </button>
                </div>
                <button type="button" onclick="window.VocabHub.fcNav(1)"
                        class="px-4 py-2.5 rounded-xl text-xs font-black bg-blue-600 hover:bg-blue-500 text-white cursor-pointer">
                    Tiếp →
                </button>
            </div>
        `;
    }

    // =========================================================================
    // 11. TAB 3: GHÉP THẺ NHANH (SPEED MATCH)
    // =========================================================================
    function initMatchGame(scope) {
        if (matchState.timerInterval) { clearInterval(matchState.timerInterval); matchState.timerInterval = null; }
        activeScope = scope || activeScope || 'all';
        const pool = getItemsForScope(activeScope);
        const picked = shuffle(pool).slice(0, Math.min(6, pool.length));
        const cards = [];
        picked.forEach(item => {
            cards.push({ uid: `en_${item.stt}`, stt: item.stt, side: 'en', text: item.primaryWord, sub: item.type, matched: false });
            cards.push({ uid: `vi_${item.stt}`, stt: item.stt, side: 'vi', text: item.primaryMeaning, sub: '', matched: false });
        });
        matchState = {
            cards: shuffle(cards),
            selected: null,
            matchedCount: 0,
            totalPairs: picked.length,
            startTime: Date.now(),
            timerInterval: null,
            elapsedSec: 0,
            finished: false,
            wrongPair: null
        };
        if (picked.length > 0) {
            matchState.timerInterval = setInterval(() => {
                matchState.elapsedSec = ((Date.now() - matchState.startTime) / 1000).toFixed(1);
                const el = document.getElementById('vhMatchTimer');
                if (el) el.textContent = `${matchState.elapsedSec}s`;
            }, 150);
        }
    }

    function renderMatchTab() {
        const body = document.getElementById('vhBody');
        if (!body) return;
        const best = progress.bestMatchTime[activeScope];

        if (matchState.totalPairs === 0) {
            body.innerHTML = `${renderScopeSelectBar('setMatchScope', true)}<div class="p-8 text-center text-xs text-slate-500">Không đủ từ trong phạm vi này để ghép thẻ.</div>`;
            return;
        }

        if (matchState.finished) {
            body.innerHTML = `
                ${renderScopeSelectBar('setMatchScope', true)}
                <div class="p-8 text-center rounded-3xl bg-white dark:bg-slate-900 border border-emerald-500/40 shadow-md space-y-3">
                    <div class="text-5xl">⚡</div>
                    <h4 class="text-xl font-black text-emerald-600 dark:text-emerald-400">Hoàn thành ghép ${matchState.totalPairs} cặp trong ${matchState.elapsedSec}s!</h4>
                    ${best ? `<p class="text-xs text-slate-500">Kỷ lục phạm vi này: <strong>${best}s</strong></p>` : ''}
                    <button type="button" onclick="window.VocabHub.restartMatch()"
                            class="px-5 py-2.5 rounded-xl text-xs font-black bg-blue-600 hover:bg-blue-500 text-white cursor-pointer">
                        🔄 Chơi ván mới
                    </button>
                </div>
            `;
            return;
        }

        body.innerHTML = `
            ${renderScopeSelectBar('setMatchScope', true)}
            <div class="flex items-center justify-between gap-2 mb-3 text-xs font-bold">
                <span>Đã ghép: <strong>${matchState.matchedCount}/${matchState.totalPairs}</strong></span>
                <div class="flex items-center gap-3">
                    <span>⏱️ <strong id="vhMatchTimer" class="font-mono text-blue-600 dark:text-sky-400">${matchState.elapsedSec}s</strong></span>
                    ${best ? `<span class="text-amber-600 dark:text-amber-400">🏆 Kỷ lục: ${best}s</span>` : ''}
                    <button type="button" onclick="window.VocabHub.restartMatch()" class="px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer">🔄 Đổi bộ</button>
                </div>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                ${matchState.cards.map(c => {
                    const isSel = matchState.selected && matchState.selected.uid === c.uid;
                    const isWrong = matchState.wrongPair && matchState.wrongPair.includes(c.uid);
                    let cls = 'bg-white dark:bg-slate-900 border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 hover:border-blue-400';
                    if (c.matched) cls = 'bg-emerald-500/15 border-emerald-500/35 text-emerald-700 dark:text-emerald-300 opacity-45 pointer-events-none';
                    else if (isWrong) cls = 'bg-rose-500/20 border-rose-500 text-rose-700 dark:text-rose-200';
                    else if (isSel) cls = 'bg-blue-600 border-blue-600 text-white shadow-md scale-[1.02]';
                    return `
                        <button type="button" onclick="window.VocabHub.matchPick('${c.uid}')"
                                class="p-3.5 min-h-[82px] rounded-2xl border-2 text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1 ${cls}">
                            <span class="text-[10px] font-black uppercase opacity-70">${c.side === 'en' ? 'EN' : 'VI'}</span>
                            <span class="text-xs sm:text-sm font-extrabold leading-snug">${esc(c.text)}</span>
                        </button>
                    `;
                }).join('')}
            </div>
        `;
    }

    // =========================================================================
    // 12. TAB 4: LUYỆN VIẾT TỪ (SPELLING & DICTATION)
    // =========================================================================
    function initSpelling(scope) {
        activeScope = scope || activeScope || 'all';
        spellState = {
            items: shuffle(getItemsForScope(activeScope)),
            index: 0,
            score: 0,
            streak: 0,
            hintLevel: 0,
            answered: false,
            lastOk: false
        };
    }

    function renderSpellingTab() {
        const body = document.getElementById('vhBody');
        if (!body) return;

        if (!spellState.items.length) {
            body.innerHTML = `${renderScopeSelectBar('setSpellScope', true)}<div class="p-8 text-center text-xs text-slate-500">Không có từ trong phạm vi này.</div>`;
            return;
        }
        const item = spellState.items[spellState.index % spellState.items.length];
        const raw = item.primaryWord || '';
        const hint = spellState.hintLevel > 0 ? raw.slice(0, spellState.hintLevel * 2) + raw.slice(spellState.hintLevel * 2).replace(/[a-zA-Z]/g, '•') : '';

        body.innerHTML = `
            ${renderScopeSelectBar('setSpellScope', true)}
            <div class="max-w-2xl mx-auto p-5 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-md space-y-4">
                <div class="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400">
                    <span>Câu ${spellState.index + 1}/${spellState.items.length}</span>
                    <span>Điểm: <strong class="text-emerald-600 dark:text-emerald-400">${spellState.score}</strong> • 🔥 ${spellState.streak}</span>
                </div>

                <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 text-center space-y-2">
                    <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-indigo-500/15 text-indigo-700 dark:text-indigo-300">${esc(item.type)}</span>
                    <div class="text-lg sm:text-xl font-black text-slate-900 dark:text-white">${esc(item.primaryMeaning)}</div>
                    <button type="button" onclick="window.VocabHub.speak('${esc(item.primaryWord)}')"
                            class="px-3.5 py-1.5 rounded-xl text-xs font-extrabold bg-sky-500/15 hover:bg-sky-500/25 text-sky-700 dark:text-sky-300 border border-sky-500/30 cursor-pointer">
                        🔊 Nghe phát âm để chép chính tả
                    </button>
                </div>

                ${hint ? `<div class="text-xs font-mono font-bold text-amber-700 dark:text-amber-300">💡 Gợi ý: ${esc(hint)}</div>` : ''}

                <form onsubmit="event.preventDefault(); window.VocabHub.spellSubmit();" class="flex flex-col sm:flex-row gap-2">
                    <input id="vhSpellInput" type="text" autocomplete="off" spellcheck="false" ${spellState.answered ? 'disabled' : ''}
                           placeholder="Nhập chính tả từ tiếng Anh..."
                           class="flex-1 px-4 py-3 rounded-xl text-sm font-bold bg-white dark:bg-slate-950 text-slate-900 dark:text-white border-2 border-slate-300 dark:border-white/15 focus:outline-none focus:border-blue-500">
                    ${!spellState.answered ? `
                    <button type="submit" class="px-5 py-3 rounded-xl text-xs font-black bg-blue-600 text-white cursor-pointer">Kiểm tra</button>
                    <button type="button" onclick="window.VocabHub.spellHint()" class="px-3.5 py-3 rounded-xl text-xs font-bold bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 cursor-pointer">💡 Gợi ý</button>
                    ` : `
                    <button type="button" onclick="window.VocabHub.spellNext()" class="px-5 py-3 rounded-xl text-xs font-black bg-emerald-600 text-white cursor-pointer">Từ tiếp theo ➜</button>
                    `}
                </form>

                ${spellState.answered ? `
                <div class="p-3.5 rounded-2xl border ${spellState.lastOk ? 'bg-emerald-500/12 border-emerald-500/35' : 'bg-rose-500/12 border-rose-500/35'} text-xs space-y-1">
                    <div class="font-black">${spellState.lastOk ? '✅ Chính xác!' : '❌ Chưa khớp!'} Đáp án chuẩn: <span class="text-sm text-slate-900 dark:text-white">${esc(item.displayWord)}</span> <span class="font-mono text-sky-700 dark:text-sky-300">${esc(item.ipa || '')}</span></div>
                    ${item.example ? `<div class="italic text-slate-600 dark:text-slate-300">${esc(item.example)}</div>` : ''}
                </div>` : ''}
            </div>
        `;
        if (!spellState.answered) {
            const inp = document.getElementById('vhSpellInput');
            if (inp) setTimeout(() => inp.focus(), 40);
        }
    }

    // =========================================================================
    // 13. TAB 5: TRẮC NGHIỆM NHANH (SPEED QUIZ)
    // =========================================================================
    function initQuiz(scope) {
        activeScope = scope || activeScope || 'all';
        const pool = getItemsForScope(activeScope);
        const maxQ = Math.min(20, pool.length);
        quizState = {
            items: shuffle(pool).slice(0, maxQ),
            index: 0,
            score: 0,
            answered: false,
            selectedIdx: -1,
            options: [],
            finished: false
        };
        prepareQuizOptions();
    }

    function prepareQuizOptions() {
        const item = quizState.items[quizState.index];
        if (!item) return;
        const pool = getItemsForScope(activeScope);
        const distractors = buildSmartDistractors(item, pool.length >= 4 ? pool : getAllVocab(), 3);
        quizState.options = shuffle([item, ...distractors]);
        quizState.answered = false;
        quizState.selectedIdx = -1;
    }

    function renderQuizTab() {
        const body = document.getElementById('vhBody');
        if (!body) return;
        if (!quizState.items.length) {
            body.innerHTML = `${renderScopeSelectBar('setQuizScope', true)}<div class="p-8 text-center text-xs text-slate-500">Không có từ trong phạm vi này.</div>`;
            return;
        }
        if (quizState.finished) {
            const pct = Math.round((quizState.score / quizState.items.length) * 100);
            body.innerHTML = `
                ${renderScopeSelectBar('setQuizScope', true)}
                <div class="p-8 text-center rounded-3xl bg-white dark:bg-slate-900 border border-blue-500/30 shadow-md space-y-3">
                    <div class="text-5xl">${pct >= 80 ? '🏆' : '💪'}</div>
                    <h4 class="text-xl font-black text-slate-900 dark:text-white">Kết quả: ${quizState.score}/${quizState.items.length} (${pct}%)</h4>
                    <button type="button" onclick="window.VocabHub.restartQuiz()" class="px-5 py-2.5 rounded-xl text-xs font-black bg-blue-600 text-white cursor-pointer">🔄 Làm bài mới</button>
                </div>
            `;
            return;
        }

        const item = quizState.items[quizState.index];
        const letters = ['A', 'B', 'C', 'D'];
        body.innerHTML = `
            ${renderScopeSelectBar('setQuizScope', true)}
            <div class="max-w-2xl mx-auto p-5 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-md space-y-4">
                <div class="flex items-center justify-between text-xs font-bold text-slate-500">
                    <span>Câu ${quizState.index + 1}/${quizState.items.length}</span>
                    <span>Đúng: <strong class="text-emerald-600 dark:text-emerald-400">${quizState.score}</strong></span>
                </div>
                <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 text-center space-y-1">
                    <div class="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">${esc(item.primaryWord)}</div>
                    <div class="text-xs font-mono text-sky-700 dark:text-sky-300">${esc(item.ipa || '')} <span class="font-sans font-bold text-indigo-600 dark:text-indigo-300">(${esc(item.type)})</span></div>
                </div>
                <div class="space-y-2">
                    ${quizState.options.map((opt, idx) => {
                        const isCorrect = opt.stt === item.stt;
                        let cls = 'bg-white dark:bg-slate-950 border-slate-200 dark:border-white/10 hover:border-blue-400';
                        if (quizState.answered) {
                            if (isCorrect) cls = 'bg-emerald-500/15 border-emerald-500 text-emerald-900 dark:text-emerald-200';
                            else if (idx === quizState.selectedIdx) cls = 'bg-rose-500/15 border-rose-500 text-rose-900 dark:text-rose-200';
                            else cls = 'opacity-55 border-slate-200 dark:border-white/5';
                        }
                        return `
                            <button type="button" ${quizState.answered ? 'disabled' : ''} onclick="window.VocabHub.quizChoose(${idx})"
                                    class="w-full p-3.5 rounded-2xl border-2 text-left text-xs sm:text-sm font-bold flex items-center gap-3 cursor-pointer ${cls}">
                                <span class="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-black text-xs shrink-0">${letters[idx]}</span>
                                <span>${esc(opt.primaryMeaning)}</span>
                            </button>
                        `;
                    }).join('')}
                </div>
                ${quizState.answered ? `
                <div class="flex justify-end">
                    <button type="button" onclick="window.VocabHub.quizNext()" class="px-5 py-2.5 rounded-xl text-xs font-black bg-blue-600 text-white cursor-pointer">
                        ${quizState.index + 1 >= quizState.items.length ? 'Xem kết quả ➜' : 'Câu tiếp theo ➜'}
                    </button>
                </div>` : ''}
            </div>
        `;
    }

    // =========================================================================
    // 14. TAB 6: BẢNG TRA CỨU 197 TỪ (FULL EXPLORER)
    // =========================================================================
    function renderListTab() {
        const body = document.getElementById('vhBody');
        if (!body) return;

        const baseItems = getItemsForScope(activeScope);
        const kw = listState.search.trim().toLowerCase();
        const masteredSet = new Set(progress.mastered);
        const starredSet = new Set(progress.starred);
        const mistakeSet = new Set(progress.mistakes);

        const filtered = baseItems.filter(x => {
            if (listState.typeFilter !== 'all' && x.typeCategory !== listState.typeFilter) return false;
            if (listState.flagFilter === 'mastered' && !masteredSet.has(x.stt)) return false;
            if (listState.flagFilter === 'unmastered' && masteredSet.has(x.stt)) return false;
            if (listState.flagFilter === 'starred' && !starredSet.has(x.stt)) return false;
            if (listState.flagFilter === 'mistakes' && !mistakeSet.has(x.stt)) return false;
            if (!kw) return true;
            return (x.primaryWord + ' ' + x.displayWord + ' ' + x.primaryMeaning + ' ' + x.fullMeaning + ' ' + x.wordForm + ' ' + x.collocation + ' ' + x.note + ' ' + x.example).toLowerCase().includes(kw);
        });

        body.innerHTML = `
            ${renderScopeSelectBar('setListScope', true)}

            <div class="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 mb-3 flex flex-col sm:flex-row gap-2">
                <input id="vhListSearchInput" type="text" value="${esc(listState.search)}"
                       oninput="window.VocabHub.setListSearch(this.value)"
                       placeholder="🔍 Tìm từ tiếng Anh, nghĩa tiếng Việt, Word form, Collocation..."
                       class="flex-1 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-blue-500">
                <select onchange="window.VocabHub.setListFlagFilter(this.value)"
                        class="px-3 py-2 rounded-xl text-xs font-bold bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-white/10">
                    <option value="all" ${listState.flagFilter === 'all' ? 'selected' : ''}>Tất cả trạng thái (${baseItems.length})</option>
                    <option value="unmastered" ${listState.flagFilter === 'unmastered' ? 'selected' : ''}>Chưa thuộc</option>
                    <option value="mastered" ${listState.flagFilter === 'mastered' ? 'selected' : ''}>✅ Đã thuộc</option>
                    <option value="starred" ${listState.flagFilter === 'starred' ? 'selected' : ''}>⭐ Đã gắn sao</option>
                    <option value="mistakes" ${listState.flagFilter === 'mistakes' ? 'selected' : ''}>⚠️ Hay sai</option>
                </select>
            </div>

            <div class="text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-2">
                Hiển thị <strong>${filtered.length}</strong> / ${baseItems.length} từ vựng
            </div>

            <div id="vhListRowsContainer" class="space-y-2">
                ${renderListCardsHtml(filtered)}
            </div>
        `;
    }

    function renderListCardsHtml(items) {
        if (!items.length) {
            return `<div class="p-8 text-center text-xs text-slate-500 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-white/10">Không tìm thấy từ vựng phù hợp.</div>`;
        }
        const masteredSet = new Set(progress.mastered);
        const starredSet = new Set(progress.starred);

        return items.map(item => {
            const topic = getTopicById(item.topicId);
            const isM = masteredSet.has(item.stt);
            const isS = starredSet.has(item.stt);
            return `
                <div class="p-3.5 rounded-2xl bg-white dark:bg-slate-900/90 border ${isM ? 'border-emerald-500/35' : 'border-slate-200 dark:border-white/10'} shadow-2xs flex flex-col gap-1.5">
                    <div class="flex items-start justify-between gap-2">
                        <div class="min-w-0">
                            <div class="flex items-center gap-2 flex-wrap">
                                <span class="text-[10px] font-black text-slate-400">#${item.stt}</span>
                                <span class="text-sm sm:text-base font-black text-blue-700 dark:text-sky-300">${esc(item.displayWord)}</span>
                                ${item.ipa ? `<span class="text-xs font-mono text-slate-500 dark:text-slate-400">${esc(item.ipa)}</span>` : ''}
                                <span class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-indigo-500/12 text-indigo-700 dark:text-indigo-300">${esc(item.type)}</span>
                                ${topic ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">${topic.icon} ${esc(topic.shortTitle)}</span>` : ''}
                            </div>
                            <div class="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 mt-0.5">
                                ${esc(item.fullMeaning || item.primaryMeaning)}
                            </div>
                        </div>
                        <div class="flex items-center gap-1 shrink-0">
                            <button type="button" onclick="window.VocabHub.speak('${esc(item.primaryWord)}')"
                                    class="w-8 h-8 rounded-xl bg-sky-500/12 hover:bg-sky-500/25 text-sky-700 dark:text-sky-300 flex items-center justify-center text-xs cursor-pointer" title="Phát âm">🔊</button>
                            <button type="button" onclick="window.VocabHub.toggleStar(${item.stt})"
                                    class="w-8 h-8 rounded-xl ${isS ? 'bg-amber-400 text-slate-950' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'} flex items-center justify-center text-xs cursor-pointer" title="Gắn sao">${isS ? '⭐' : '☆'}</button>
                            <button type="button" onclick="window.VocabHub.toggleMastered(${item.stt})"
                                    class="w-8 h-8 rounded-xl ${isM ? 'bg-emerald-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'} flex items-center justify-center text-xs cursor-pointer" title="Đánh dấu thuộc">✓</button>
                        </div>
                    </div>
                    ${(item.wordForm || item.collocation || item.note || item.example) ? `
                    <div class="text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5 pt-1 border-t border-slate-100 dark:border-white/5">
                        ${item.wordForm ? `<div><strong class="text-indigo-600 dark:text-indigo-300">Word form:</strong> ${esc(item.wordForm)}</div>` : ''}
                        ${item.collocation ? `<div><strong class="text-emerald-600 dark:text-emerald-300">Collocation:</strong> ${esc(item.collocation)}</div>` : ''}
                        ${item.note ? `<div><strong class="text-amber-700 dark:text-amber-300">Lưu ý:</strong> ${esc(item.note)}</div>` : ''}
                        ${item.example ? `<div class="italic text-slate-500 dark:text-slate-400">Ex: ${esc(item.example)}</div>` : ''}
                    </div>` : ''}
                </div>
            `;
        }).join('');
    }

    // =========================================================================
    // 15. KEYBOARD SHORTCUTS & TAB ROUTING
    // =========================================================================
    function handleGlobalKeydown(e) {
        if (!document.getElementById('vocabHubModal')) return;
        if (e.key === 'Escape') {
            closeModal();
            return;
        }
        const tag = (document.activeElement && document.activeElement.tagName || '').toLowerCase();
        const typing = tag === 'input' || tag === 'textarea' || tag === 'select';

        if (activeTab === 'oral') {
            if (e.key === 'Enter' && oralState.answered) {
                e.preventDefault();
                window.VocabHub.oralNext();
                return;
            }
            if (!typing && oralState.mode === 'mcq' && !oralState.answered) {
                const idx = ['1', '2', '3', '4'].indexOf(e.key);
                if (idx >= 0 && oralState.currentOptions[idx]) {
                    e.preventDefault();
                    window.VocabHub.oralChooseMcq(oralState.currentOptions[idx].stt);
                }
            }
            if (!typing && oralState.mode === 'self' && e.code === 'Space' && !oralState.selfRevealed) {
                e.preventDefault();
                window.VocabHub.oralSelfReveal();
            }
        } else if (activeTab === 'flashcards' && !typing) {
            if (e.code === 'Space') { e.preventDefault(); window.VocabHub.fcFlip(); }
            if (e.key === 'ArrowRight') { e.preventDefault(); window.VocabHub.fcNav(1); }
            if (e.key === 'ArrowLeft') { e.preventDefault(); window.VocabHub.fcNav(-1); }
        }
    }

    function renderActiveTab() {
        renderTabsBar();
        updateHeaderStats();
        if (activeTab === 'topics') renderTopicsTab();
        else if (activeTab === 'oral') renderOralTab();
        else if (activeTab === 'flashcards') renderFlashcardsTab();
        else if (activeTab === 'match') renderMatchTab();
        else if (activeTab === 'spelling') renderSpellingTab();
        else if (activeTab === 'quiz') renderQuizTab();
        else if (activeTab === 'list') renderListTab();
    }

    // =========================================================================
    // 16. EMBEDDED TOPIC HUB (RENDERED DIRECTLY INSIDE TIẾNG ANH 11 FOLDER)
    // =========================================================================
    function renderEmbeddedTopicHub(containerEl) {
        if (!containerEl) return;
        ensureAccountProgress();
        const total = getAllVocab().length;
        const masteredCount = progress.mastered.length;
        const pct = total ? Math.round((masteredCount / total) * 100) : 0;
        const fullSession = progress.oralSessions['all'];
        const fullDone = fullSession && Array.isArray(fullSession.masteredIds) ? fullSession.masteredIds.length : 0;
        const hasFullResume = fullSession && Array.isArray(fullSession.remainingIds) && fullSession.remainingIds.length > 0 && fullDone > 0;

        containerEl.innerHTML = `
            <div class="mb-6 space-y-4">
                <!-- Header Banner -->
                <div data-light-hero="true" class="p-4 sm:p-5 rounded-3xl bg-gradient-to-r from-[#1e3a8a] via-[#312e81] to-[#4c1d95] text-white border border-blue-500/35 shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div class="space-y-1">
                        <div class="flex items-center gap-2 flex-wrap">
                            <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-500 text-white uppercase tracking-wider">Mới Nhất — Global Success 11</span>
                            <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/25 text-emerald-200 border border-emerald-400/30">Đã thuộc ${masteredCount}/${total} từ (${pct}%)</span>
                        </div>
                        <h3 class="text-base sm:text-xl font-black tracking-tight">
                            Bài Học Trọn Bộ ${total} Từ Vựng Tiếng Anh 11 (Units 3, 4, 5 — Chia 9 Chủ Đề)
                        </h3>
                        <p class="text-xs text-slate-200 max-w-2xl leading-relaxed">
                            Đã thay thế hoàn toàn bộ từ vựng cũ bằng tài liệu mới đầy đủ nhất (24 trang: Core, Collocations, Phrasal Verbs &amp; Contrast). Chọn học theo từng chủ đề nhỏ hoặc bấm Cô Khảo FULL 197 từ!
                        </p>
                    </div>
                    <div class="flex items-center gap-2 flex-wrap shrink-0">
                        <button type="button" onclick="window.VocabHub.openOralTest('all')"
                                class="px-4 py-2.5 rounded-xl text-xs font-black bg-gradient-to-r from-rose-600 via-pink-600 to-purple-600 hover:from-rose-500 hover:to-pink-500 text-white shadow-md cursor-pointer flex items-center gap-1.5 active:scale-95">
                            <span>👩‍🏫</span><span>${hasFullResume ? `Khảo tiếp FULL (${fullDone}/${total})` : `Cô Khảo FULL (${total} từ)`}</span>
                        </button>
                        <button type="button" onclick="window.VocabHub.open('topics')"
                                class="px-3.5 py-2.5 rounded-xl text-xs font-black bg-white/15 hover:bg-white/25 text-white border border-white/25 cursor-pointer flex items-center gap-1.5">
                            <span>🎴</span><span>Trung Tâm Học 197 Từ</span>
                        </button>
                        <button type="button" onclick="window.VocabHub.openCheatSheet('all')"
                                class="px-3.5 py-2.5 rounded-xl text-xs font-black bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer flex items-center gap-1.5">
                            <span>📖</span><span>Bảng 197 Từ</span>
                        </button>
                    </div>
                </div>

                <!-- Embedded 9-Topic Grid -->
                <div>
                    <div class="flex items-center justify-between gap-2 flex-wrap mb-3">
                        <h4 class="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                            <span>📚</span><span>Lộ Trình Học Theo 9 Chủ Đề (Units 3 • 4 • 5)</span>
                        </h4>
                        <div class="flex items-center gap-1.5 flex-wrap">
                            <button type="button" onclick="window.VocabHub.openOralTest('unit3')" class="px-2.5 py-1 rounded-xl text-[11px] font-black bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/25 cursor-pointer hover:bg-sky-500/25">👩‍🏫 Khảo Unit 3 (48)</button>
                            <button type="button" onclick="window.VocabHub.openOralTest('unit4')" class="px-2.5 py-1 rounded-xl text-[11px] font-black bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 cursor-pointer hover:bg-emerald-500/25">👩‍🏫 Khảo Unit 4 (68)</button>
                            <button type="button" onclick="window.VocabHub.openOralTest('unit5')" class="px-2.5 py-1 rounded-xl text-[11px] font-black bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 cursor-pointer hover:bg-amber-500/25">👩‍🏫 Khảo Unit 5 (81)</button>
                        </div>
                    </div>
                    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                        ${buildTopicCardsMarkup('all')}
                    </div>
                </div>
            </div>
        `;
    }

    // =========================================================================
    // 17. PUBLIC API (window.VocabHub)
    // =========================================================================
    window.VocabHub = {
        open(tab, scope) {
            cleanupTimers();
            if (scope) activeScope = scope;
            activeTab = tab || 'topics';
            ensureModalOpen();
            if (activeTab === 'oral') initOralSession(activeScope, false);
            else if (activeTab === 'flashcards') initFlashcards(activeScope);
            else if (activeTab === 'match') initMatchGame(activeScope);
            else if (activeTab === 'spelling') initSpelling(activeScope);
            else if (activeTab === 'quiz') initQuiz(activeScope);
            renderActiveTab();
        },
        close: closeModal,
        switchTab(tab) {
            cleanupTimers();
            activeTab = tab;
            if (tab === 'oral') initOralSession(activeScope, false);
            else if (tab === 'flashcards') initFlashcards(activeScope);
            else if (tab === 'match') initMatchGame(activeScope);
            else if (tab === 'spelling') initSpelling(activeScope);
            else if (tab === 'quiz') initQuiz(activeScope);
            renderActiveTab();
        },
        openTopic(topicId, tab) {
            this.open(tab || 'oral', topicId);
        },
        openOralTest(scope) {
            this.open('oral', scope || 'all');
        },
        openFlashcards(scope) {
            this.open('flashcards', scope || activeScope || 'all');
        },
        openMatchGame(scope) {
            this.open('match', scope || activeScope || 'all');
        },
        openQuiz(scope) {
            this.open('quiz', scope || activeScope || 'all');
        },
        openCheatSheet(scope) {
            this.open('list', scope || 'all');
        },
        renderEmbeddedTopicHub,
        speak: speakEnglish,
        setTopicsUnitFilter(u) {
            topicsUnitFilter = u;
            renderTopicsTab();
        },

        // Oral Test actions
        setOralScope(scope) {
            stopSpeech();
            initOralSession(scope, false);
            renderOralTab();
        },
        setOralMode(mode) {
            oralState.mode = mode;
            persistOralSession();
            renderOralTab();
        },
        toggleVoice() {
            progress.voiceEnabled = !progress.voiceEnabled;
            if (!progress.voiceEnabled) stopSpeech();
            saveProgress();
            renderOralTab();
        },
        replayTeacherVoice() {
            if (!oralState.currentItem) return;
            const prev = progress.voiceEnabled;
            progress.voiceEnabled = true;
            speakVietnamesePrompt(oralState.currentItem.teacherQuestion || oralState.currentItem.primaryMeaning);
            progress.voiceEnabled = prev;
        },
        restartOral() {
            stopSpeech();
            initOralSession(oralState.scope, true);
            renderOralTab();
        },
        oralChooseMcq(stt) {
            if (oralState.answered || !oralState.currentItem) return;
            recordOralOutcome(stt === oralState.currentItem.stt, false);
        },
        oralSubmitType() {
            if (oralState.answered || !oralState.currentItem) return;
            const inp = document.getElementById('vhOralTypeInput');
            const val = inp ? inp.value : '';
            const res = checkTypedAnswer(val, oralState.currentItem);
            recordOralOutcome(res.ok, res.almost);
        },
        oralHint() {
            oralState.hintLevel++;
            renderOralTab();
        },
        oralSkipAsWrong() {
            if (oralState.answered || !oralState.currentItem) return;
            recordOralOutcome(false, false);
        },
        oralSelfReveal() {
            oralState.selfRevealed = true;
            if (oralState.currentItem && progress.voiceEnabled) speakEnglish(oralState.currentItem.primaryWord);
            renderOralTab();
        },
        oralSelfMark(ok) {
            if (oralState.answered || !oralState.currentItem) return;
            recordOralOutcome(!!ok, false);
        },
        oralNext() {
            stopSpeech();
            prepareNextOralQuestion();
            renderOralTab();
        },

        // Flashcard actions
        setFcScope(scope) { initFlashcards(scope); renderFlashcardsTab(); },
        fcFlip() { fcState.flipped = !fcState.flipped; renderFlashcardsTab(); },
        fcNav(delta) {
            if (!fcState.items.length) return;
            fcState.index = (fcState.index + delta + fcState.items.length) % fcState.items.length;
            fcState.flipped = false;
            renderFlashcardsTab();
        },
        fcToggleShuffle() { fcState.shuffled = !fcState.shuffled; initFlashcards(activeScope); renderFlashcardsTab(); },
        fcToggleUnmastered() { fcState.onlyUnmastered = !fcState.onlyUnmastered; initFlashcards(activeScope); renderFlashcardsTab(); },
        fcResetFilter() { fcState.onlyUnmastered = false; activeScope = 'all'; initFlashcards('all'); renderFlashcardsTab(); },
        fcToggleAutoPlay() {
            if (fcState.autoPlayTimer) {
                clearInterval(fcState.autoPlayTimer);
                fcState.autoPlayTimer = null;
            } else {
                fcState.autoPlayTimer = setInterval(() => {
                    if (!fcState.flipped) {
                        fcState.flipped = true;
                    } else {
                        fcState.flipped = false;
                        fcState.index = (fcState.index + 1) % Math.max(1, fcState.items.length);
                    }
                    renderFlashcardsTab();
                }, 2600);
            }
            renderFlashcardsTab();
        },

        // Match game actions
        setMatchScope(scope) { initMatchGame(scope); renderMatchTab(); },
        restartMatch() { initMatchGame(activeScope); renderMatchTab(); },
        matchPick(uid) {
            const card = matchState.cards.find(c => c.uid === uid);
            if (!card || card.matched) return;
            if (!matchState.selected) {
                matchState.selected = card;
                matchState.wrongPair = null;
                renderMatchTab();
                return;
            }
            if (matchState.selected.uid === card.uid) {
                matchState.selected = null;
                renderMatchTab();
                return;
            }
            if (matchState.selected.stt === card.stt && matchState.selected.side !== card.side) {
                matchState.selected.matched = true;
                card.matched = true;
                matchState.selected = null;
                matchState.matchedCount++;
                if (window.AudioHelper && window.AudioHelper.playCorrect) window.AudioHelper.playCorrect();
                if (matchState.matchedCount >= matchState.totalPairs) {
                    clearInterval(matchState.timerInterval);
                    matchState.timerInterval = null;
                    matchState.finished = true;
                    const t = parseFloat(matchState.elapsedSec) || 1;
                    if (!progress.bestMatchTime[activeScope] || t < progress.bestMatchTime[activeScope]) {
                        progress.bestMatchTime[activeScope] = t;
                        saveProgress();
                    }
                    awardCloudExp(15, `Hoàn thành Ghép Thẻ Tiếng Anh (${t}s)`);
                    safeConfetti({ particleCount: 60, spread: 65 });
                }
                renderMatchTab();
            } else {
                matchState.wrongPair = [matchState.selected.uid, card.uid];
                matchState.selected = null;
                if (window.AudioHelper && window.AudioHelper.playWrong) window.AudioHelper.playWrong();
                renderMatchTab();
                setTimeout(() => { matchState.wrongPair = null; if (activeTab === 'match') renderMatchTab(); }, 550);
            }
        },

        // Spelling actions
        setSpellScope(scope) { initSpelling(scope); renderSpellingTab(); },
        spellHint() { spellState.hintLevel++; renderSpellingTab(); },
        spellSubmit() {
            if (spellState.answered) return;
            const item = spellState.items[spellState.index % spellState.items.length];
            const inp = document.getElementById('vhSpellInput');
            const res = checkTypedAnswer(inp ? inp.value : '', item);
            spellState.answered = true;
            spellState.lastOk = res.ok;
            if (res.ok) {
                spellState.score++;
                spellState.streak++;
                if (!progress.mastered.includes(item.stt)) progress.mastered.push(item.stt);
                saveProgress();
                if (window.AudioHelper && window.AudioHelper.playCorrect) window.AudioHelper.playCorrect();
            } else {
                spellState.streak = 0;
                if (!progress.mistakes.includes(item.stt)) progress.mistakes.push(item.stt);
                saveProgress();
                if (window.AudioHelper && window.AudioHelper.playWrong) window.AudioHelper.playWrong();
            }
            speakEnglish(item.primaryWord);
            renderSpellingTab();
        },
        spellNext() {
            spellState.index = (spellState.index + 1) % Math.max(1, spellState.items.length);
            spellState.answered = false;
            spellState.hintLevel = 0;
            renderSpellingTab();
        },

        // Quiz actions
        setQuizScope(scope) { initQuiz(scope); renderQuizTab(); },
        restartQuiz() { initQuiz(activeScope); renderQuizTab(); },
        quizChoose(idx) {
            if (quizState.answered) return;
            quizState.answered = true;
            quizState.selectedIdx = idx;
            const item = quizState.items[quizState.index];
            const chosen = quizState.options[idx];
            if (chosen && chosen.stt === item.stt) {
                quizState.score++;
                if (window.AudioHelper && window.AudioHelper.playCorrect) window.AudioHelper.playCorrect();
            } else {
                if (!progress.mistakes.includes(item.stt)) { progress.mistakes.push(item.stt); saveProgress(); }
                if (window.AudioHelper && window.AudioHelper.playWrong) window.AudioHelper.playWrong();
            }
            renderQuizTab();
        },
        quizNext() {
            quizState.index++;
            if (quizState.index >= quizState.items.length) {
                quizState.finished = true;
                awardCloudExp(15, `Trắc nghiệm nhanh Tiếng Anh (${quizState.score}/${quizState.items.length})`);
                if (quizState.score / quizState.items.length >= 0.8) safeConfetti();
            } else {
                prepareQuizOptions();
            }
            renderQuizTab();
        },

        // List explorer actions
        setListScope(scope) { activeScope = scope; renderListTab(); },
        setListFlagFilter(flag) { listState.flagFilter = flag; renderListTab(); },
        setListSearch(val) {
            listState.search = val;
            // Re-render only rows so input never loses focus!
            const container = document.getElementById('vhListRowsContainer');
            if (!container) { renderListTab(); return; }
            const baseItems = getItemsForScope(activeScope);
            const kw = listState.search.trim().toLowerCase();
            const masteredSet = new Set(progress.mastered);
            const starredSet = new Set(progress.starred);
            const mistakeSet = new Set(progress.mistakes);
            const filtered = baseItems.filter(x => {
                if (listState.flagFilter === 'mastered' && !masteredSet.has(x.stt)) return false;
                if (listState.flagFilter === 'unmastered' && masteredSet.has(x.stt)) return false;
                if (listState.flagFilter === 'starred' && !starredSet.has(x.stt)) return false;
                if (listState.flagFilter === 'mistakes' && !mistakeSet.has(x.stt)) return false;
                if (!kw) return true;
                return (x.primaryWord + ' ' + x.displayWord + ' ' + x.primaryMeaning + ' ' + x.fullMeaning + ' ' + x.wordForm + ' ' + x.collocation + ' ' + x.note + ' ' + x.example).toLowerCase().includes(kw);
            });
            container.innerHTML = renderListCardsHtml(filtered);
        },

        // Global toggles
        toggleStar(stt) {
            ensureAccountProgress();
            if (progress.starred.includes(stt)) progress.starred = progress.starred.filter(id => id !== stt);
            else progress.starred.push(stt);
            saveProgress();
            renderActiveTab();
        },
        toggleMastered(stt) {
            ensureAccountProgress();
            if (progress.mastered.includes(stt)) progress.mastered = progress.mastered.filter(id => id !== stt);
            else {
                progress.mastered.push(stt);
                progress.mistakes = progress.mistakes.filter(id => id !== stt);
            }
            saveProgress();
            renderActiveTab();
        },

        // Diagnostics / summary helper
        getSummary() {
            ensureAccountProgress();
            return {
                totalWords: getAllVocab().length,
                totalTopics: getTopics().length,
                masteredCount: progress.mastered.length,
                starredCount: progress.starred.length,
                mistakeCount: progress.mistakes.length
            };
        }
    };

    // Backward-compatible hooks on AzotaApp
    window.addEventListener('DOMContentLoaded', () => {
        if (window.AzotaApp) {
            window.AzotaApp.openUnit4VocabCheatSheet = () => window.VocabHub.open('topics');
            window.AzotaApp.openVocabHub = (tab, scope) => window.VocabHub.open(tab || 'topics', scope);
            window.AzotaApp.openOralTest = (scope) => window.VocabHub.openOralTest(scope || 'all');
            window.AzotaApp.openFlashcards = (scope) => window.VocabHub.openFlashcards(scope || 'all');
        }
    });
})(window);
