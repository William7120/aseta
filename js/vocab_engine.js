/**
 * GLOBAL SUCCESS 11 — VOCABULARY STUDY SUITE & CÔ KHẢO BÀI ENGINE (Aseta 3.1 Smooth Edition)
 * 197 Từ Vựng Chính Thức Units 3, 4, 5 — Chia 9 Chủ Đề Khoa Học
 * Nguồn dữ liệu động: window.ENGLISH_VOCAB_TOPICS & window.ENGLISH_VOCAB_ALL (data/english_vocab_full.js)
 *
 * Cải tiến độ mượt & sửa toàn bộ lỗi (v3.1):
 * - An toàn 100% nút phát âm theo STT (không bao giờ lỗi dấu nháy đơn như I'm sure / There's no doubt)
 * - Flashcard 3D lật mượt 60fps không dựng lại DOM + vuốt trái/phải trên điện thoại
 * - Bảo toàn nội dung đang gõ khi bấm 💡 Gợi ý ở Tự gõ & Luyện viết
 * - Tô đỏ rõ đáp án sai vừa bấm + tô xanh đáp án đúng trong Cô Khảo Bài & Trắc Nghiệm
 * - Tự khảo (Self-test) chuyển câu mượt ngay khi bấm Đã thuộc / Hỏi lại, kèm tùy chọn ⚡ Tự chuyển câu khi đúng
 * - Ẩn thông minh các gợi ý tiếng Anh bị lộ trong nghĩa (như "(Mỹ: livable)", "(= ...)", nhóm Contrast)
 * - Đánh dấu ⭐/✓ trong Bảng 197 Từ cập nhật tại chỗ, không mất vị trí cuộn hay ô tìm kiếm
 * - Khóa cuộn trang nền trên điện thoại khi mở modal, hỗ trợ phím tắt đầy đủ 1-4 / Enter / Space / ← →
 */

(function (window) {
    'use strict';

    // =========================================================================
    // 1. DATA ACCESSORS & ACCOUNT-SCOPED STORAGE
    // =========================================================================
    function getTopics() {
        return Array.isArray(window.ENGLISH_VOCAB_TOPICS) ? window.ENGLISH_VOCAB_TOPICS : [];
    }

    function getAllRawVocab() {
        return Array.isArray(window.ENGLISH_VOCAB_ALL) ? window.ENGLISH_VOCAB_ALL : [];
    }

    // Filter out non-vocabulary grammar formulas / Everyday English speaking templates from quiz & Cô Khảo Bài
    function isNonVocabEntry(item) {
        if (!item) return true;
        if (item.excludeFromQuiz === true) return true;
        const tp = String(item.type || '').trim().toLowerCase();
        if (tp === '(expr)' || tp === '(conj)') return true;
        const en = String(item.primaryWord || '');
        const vi = String(item.primaryMeaning || '');
        if (/everyday english/i.test(vi)) return true;
        if (/^(A causes|B is caused by|I'm sure|I'm not sure)/i.test(en)) return true;
        return false;
    }

    function getAllVocab() {
        return getAllRawVocab().filter(x => !isNonVocabEntry(x));
    }

    function getItemByStt(stt) {
        const id = Number(stt);
        return getAllRawVocab().find(x => x.stt === id) || null;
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
                    voiceEnabled: data.voiceEnabled !== false,
                    autoAdvance: !!data.autoAdvance
                };
            }
        } catch (e) {}
        return {
            mastered: [],
            starred: [],
            mistakes: [],
            oralSessions: {},
            bestMatchTime: {},
            voiceEnabled: true,
            autoAdvance: false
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
    // 3. SPEECH ENGINE (100% GIỌNG NỮ CÔ GIÁO — CHỐNG GIỌNG NAM MICROSOFT AN)
    // =========================================================================
    let cachedVoices = [];
    let activeTtsAudio = null;
    let ttsSeqToken = 0;

    function refreshVoices() {
        try {
            if (window.speechSynthesis) {
                const list = window.speechSynthesis.getVoices();
                if (list && list.length) cachedVoices = list;
            }
        } catch (e) {}
    }
    refreshVoices();
    try {
        if (window.speechSynthesis && 'onvoiceschanged' in window.speechSynthesis) {
            window.speechSynthesis.onvoiceschanged = refreshVoices;
        }
    } catch (e) {}

    function pickVerifiedFemaleViVoice() {
        if (!cachedVoices.length) refreshVoices();
        const matches = cachedVoices.filter(v => (v.lang || '').toLowerCase().startsWith('vi'));
        if (!matches.length) return null;
        // Explicitly reject known male Vietnamese voices (Microsoft An, NamMinh, Minh, Male)
        const nonMale = matches.filter(v => !/\b(an|namminh|nam\s*minh|minh|nam|male)\b/i.test(v.name || ''));
        if (!nonMale.length) return null;
        return nonMale.find(v => /hoaimy|hoài\s*my|linh|mai|lan|huong|female|nữ/i.test(v.name || '')) || null;
    }

    function pickVerifiedFemaleEnVoice() {
        if (!cachedVoices.length) refreshVoices();
        const matches = cachedVoices.filter(v => (v.lang || '').toLowerCase().startsWith('en'));
        if (!matches.length) return null;
        const nonMale = matches.filter(v => !/\b(male|david|mark|george|daniel|guy|ryan|richard|james|sean|alex)\b/i.test(v.name || ''));
        const pool = nonMale.length ? nonMale : matches;
        return pool.find(v => /google uk english female|libby|sonia|aria|jenny|samantha|zira|hazel|susan|female/i.test(v.name || ''))
            || nonMale[0]
            || null;
    }

    let sharedTtsAudio = null;
    function getSingletonTtsAudio() {
        if (!sharedTtsAudio) {
            sharedTtsAudio = new Audio();
            sharedTtsAudio.preload = 'auto';
        }
        return sharedTtsAudio;
    }

    function stopSpeech() {
        ttsSeqToken++;
        try {
            if (activeTtsAudio) {
                activeTtsAudio.onended = null;
                activeTtsAudio.onerror = null;
                activeTtsAudio.pause();
                activeTtsAudio.currentTime = 0;
                activeTtsAudio.removeAttribute('src');
                activeTtsAudio = null;
            }
        } catch (e) {}
        try {
            if (window.speechSynthesis) window.speechSynthesis.cancel();
        } catch (e) {}
    }

    function splitTtsChunks(str, maxLen = 155) {
        const clean = String(str || '')
            .replace(/\s+/g, ' ')
            .trim();
        if (!clean) return [];
        if (clean.length <= maxLen) return [clean];
        const sentences = clean.split(/(?<=[.!?;:,])\s+/);
        const chunks = [];
        let cur = '';
        for (const s of sentences) {
            if (!s) continue;
            if ((cur + ' ' + s).trim().length <= maxLen) {
                cur = (cur + ' ' + s).trim();
            } else {
                if (cur) chunks.push(cur);
                if (s.length <= maxLen) {
                    cur = s;
                } else {
                    const words = s.split(/\s+/);
                    cur = '';
                    for (const w of words) {
                        if ((cur + ' ' + w).trim().length > maxLen) {
                            if (cur) chunks.push(cur);
                            cur = w;
                        } else {
                            cur = (cur + ' ' + w).trim();
                        }
                    }
                }
            }
        }
        if (cur) chunks.push(cur);
        return chunks;
    }

    function playOnlineFemaleAudio(text, lang, onFallback) {
        const chunks = splitTtsChunks(text, 155);
        if (!chunks.length) return;
        stopSpeech();
        const myToken = ++ttsSeqToken;
        // Reuse singleton Audio element so iOS Safari never locks autoplay on chunk 2+
        const audio = getSingletonTtsAudio();

        let idx = 0;
        const playNext = () => {
            if (myToken !== ttsSeqToken || idx >= chunks.length) {
                if (myToken === ttsSeqToken) activeTtsAudio = null;
                return;
            }
            try {
                const url = `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(lang)}&q=${encodeURIComponent(chunks[idx])}`;
                audio.onended = null;
                audio.onerror = null;
                audio.src = url;
                audio.playbackRate = lang === 'vi' ? 1.04 : 0.96;
                activeTtsAudio = audio;
                let fellBack = false;
                const triggerFallback = () => {
                    if (fellBack || myToken !== ttsSeqToken) return;
                    fellBack = true;
                    activeTtsAudio = null;
                    if (typeof onFallback === 'function') onFallback();
                };
                audio.onerror = triggerFallback;
                audio.onended = () => {
                    if (myToken !== ttsSeqToken) return;
                    idx++;
                    playNext();
                };
                const p = audio.play();
                if (p && typeof p.catch === 'function') {
                    p.catch(() => triggerFallback());
                }
            } catch (e) {
                if (typeof onFallback === 'function') onFallback();
            }
        };
        playNext();
    }

    function speakEnglish(text) {
        if (!text) return;
        const clean = String(text)
            .split(/\s+vs\s+|\s*\/\s*/i)[0]
            .replace(/\([^)]*\)/g, '')
            .replace(/\+\s*(V-ing|V-inf|N|sb|sth|to V|V)/gi, '')
            .replace(/\.\.\./g, '')
            .replace(/\bsb\b/gi, 'somebody')
            .replace(/\bsth\b/gi, 'something')
            .replace(/\s+/g, ' ')
            .trim();
        if (!clean) return;

        const speakLocalEn = () => {
            if (!window.speechSynthesis) return;
            try {
                window.speechSynthesis.cancel();
                const utter = new SpeechSynthesisUtterance(clean);
                const v = pickVerifiedFemaleEnVoice();
                if (v) utter.voice = v;
                utter.lang = (v && v.lang) || 'en-GB';
                utter.rate = 0.92;
                window.speechSynthesis.speak(utter);
            } catch (e) {}
        };

        const femaleEn = pickVerifiedFemaleEnVoice();
        if (femaleEn) {
            stopSpeech();
            speakLocalEn();
        } else {
            playOnlineFemaleAudio(clean, 'en', speakLocalEn);
        }
    }

    function speakByStt(stt) {
        const item = getItemByStt(stt);
        if (item) speakEnglish(item.primaryWord);
    }

    function speakVietnamesePrompt(text) {
        if (!progress.voiceEnabled || !text) return;
        let ordinal = 0;
        const ordinals = ['từ thứ nhất', 'từ thứ hai', 'từ thứ ba', 'từ thứ tư', 'từ thứ năm'];
        // Preserve Vietnamese disambiguating details inside parentheses! Only strip English hints & IPA.
        let clean = String(text)
            .replace(/\((?:Mỹ|Anh|US|UK|!=|=)[^)]*\)/gi, '')
            .replace(/\/[^/\s]{1,18}\//g, '')
            .replace(/___+/g, () => {
                const lbl = ordinals[ordinal] || `từ số ${ordinal + 1}`;
                ordinal++;
                return lbl;
            })
            .replace(/[()]/g, ', ')
            .replace(/\s*[-–—]\s*/g, ', ')
            .replace(/\s*\/\s*/g, ' hoặc ')
            .replace(/\s*;\s*/g, '. ')
            .replace(/,\s*,+/g, ', ')
            .replace(/\.\s*\.+/g, '. ')
            .replace(/\s+/g, ' ')
            .trim();
        if (!clean) return;
        const promptSentence = ordinal > 0
            ? `Phân biệt các từ dễ nhầm sau đây: ${clean}.`
            : `Từ tiếng Anh nào có nghĩa là: ${clean}?`;

        const speakOfflineFallback = () => {
            if (!window.speechSynthesis) return;
            try {
                window.speechSynthesis.cancel();
                const utter = new SpeechSynthesisUtterance(promptSentence);
                const v = pickVerifiedFemaleViVoice();
                if (v) utter.voice = v;
                utter.lang = 'vi-VN';
                utter.rate = 1.02;
                utter.pitch = v ? 1.04 : 1.25;
                window.speechSynthesis.speak(utter);
            } catch (e) {}
        };

        // 1. If the browser has a verified natural female Vietnamese voice (e.g. Edge HoaiMy or Apple Linh), use it!
        const femaleVi = pickVerifiedFemaleViVoice();
        if (femaleVi) {
            stopSpeech();
            speakOfflineFallback();
            return;
        }

        // 2. Otherwise (Chrome on Windows only has male "Microsoft An"), ALWAYS play guaranteed female Vietnamese TTS in full chunks!
        playOnlineFemaleAudio(promptSentence, 'vi', speakOfflineFallback);
    }

    // =========================================================================
    // 4. CLEAN TEACHER PROMPT SANITIZER (NO ACCIDENTAL ENGLISH ANSWER LEAKS!)
    // =========================================================================
    function getCleanTeacherPrompt(item) {
        let q = String(item.teacherQuestion || item.primaryMeaning || '').trim();
        // Strip parenthetical English hints like "(Mỹ: livable)", "(= environmentally friendly)", "(!= turn on)", "(livestream)"
        q = q.replace(/\((?:Mỹ|Anh|US|UK|!=|=)[^)]*\)/gi, '');
        q = q.replace(/\((?:livestream|Everyday English)\)/gi, '');

        // For Contrast groups (e.g. "efficient vs effective"), mask the English answer words in the prompt!
        if (item.topicId && item.topicId.endsWith('_contrast')) {
            const headWords = String(item.primaryWord || '')
                .split(/\s+vs\s+|\s*\/\s*/i)
                .map(w => w.replace(/\.\.\./g, '').trim())
                .filter(w => w.length >= 3);
            headWords.forEach(w => {
                const escaped = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                q = q.replace(new RegExp(`\\b${escaped}(?:\\(s\\))?\\b`, 'gi'), '___');
            });
            // Also strip inline IPA like /lɪv/
            q = q.replace(/\/[^/]{1,18}\//g, '');
        }
        q = q.replace(/\s{2,}/g, ' ').replace(/\s+([,.;:])/g, '$1').trim();
        return q || item.primaryMeaning;
    }

    // =========================================================================
    // 5. FUZZY ANSWER MATCHING (UK/US VARIANTS + MULTI-PHRASE TOLERANCE)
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
            const stripped = n.replace(/^(be|to|a|an|the)\s+/, '').trim();
            if (stripped.length >= 3) set.add(stripped);
            const noPlaceholder = n.replace(/\b(sb|sth|somebody|something)\b/g, '').replace(/\s+/g, ' ').trim();
            if (noPlaceholder.length >= 3) set.add(noPlaceholder);
        };
        add(item.primaryWord);
        if (item.primaryWord) {
            item.primaryWord.split(/\s+vs\s+|\s*\/\s*/i).forEach(part => add(part));
        }
        if (item.displayWord) {
            item.displayWord.split(/[\/;=]|\s+vs\s+/i).forEach(part => add(part));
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
        for (const ans of accepted) {
            if (ans.length >= 5 && levenshtein(norm, ans) <= 1) {
                return { ok: true, almost: true };
            }
        }
        return { ok: false, almost: false };
    }

    // =========================================================================
    // 6. UTILS & HTML ESCAPING
    // =========================================================================
    function esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function fmtType(t) {
        const clean = String(t || '').replace(/^\(+|\)+$/g, '').trim();
        return clean ? `(${clean})` : '';
    }

    function getDistinctNote(item) {
        const note = String(item.note || '').trim();
        if (!note) return '';
        const col = String(item.collocation || '').trim();
        const wf = String(item.wordForm || '').trim();
        // If note simply repeats collocation/wordForm prefixed by "Collocation & lưu ý:" or "Word form:", skip duplicate
        const cleanedNote = note
            .replace(/^(?:Word form|Collocation(?:\s*&\s*lưu ý)?)\s*:\s*/i, '')
            .trim();
        if (col && (cleanedNote === col || note.includes(col) && cleanedNote.length <= col.length + 25)) return '';
        if (wf && cleanedNote === wf) return '';
        return note;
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

    function showMiniToast(msg, tone) {
        const host = document.getElementById('vhToastHost');
        if (!host) return;
        const cls = tone === 'ok'
            ? 'bg-emerald-600 text-white'
            : (tone === 'warn' ? 'bg-rose-600 text-white' : 'bg-slate-900 dark:bg-white text-white dark:text-slate-950');
        host.innerHTML = `<div class="px-3.5 py-1.5 rounded-full text-xs font-black shadow-lg ${cls} animate-fadeIn">${esc(msg)}</div>`;
        clearTimeout(showMiniToast._t);
        showMiniToast._t = setTimeout(() => { if (host) host.innerHTML = ''; }, 1700);
    }

    function scrollBodyTop() {
        const b = document.getElementById('vhBody');
        if (b) b.scrollTop = 0;
    }

    // =========================================================================
    // 7. GLOBAL MODAL STATE
    // =========================================================================
    let activeTab = 'topics';
    let activeScope = 'all';
    let topicsUnitFilter = 'all';
    let autoAdvanceTimer = null;
    let prevBodyOverflow = '';

    // Oral Test live state
    let oralState = {
        scope: 'all',
        mode: 'mcq',
        queue: [],
        masteredInSession: [],
        wrongInSession: 0,
        streak: 0,
        bestStreak: 0,
        currentItem: null,
        currentOptions: [],
        answered: false,
        selectedStt: null,
        typedDraft: '',
        lastCorrect: false,
        lastAlmost: false,
        selfRevealed: false,
        hintLevel: 0,
        sessionMasteredSinceExp: 0,
        completionRewarded: false
    };

    // Flashcard state
    let fcState = {
        items: [],
        index: 0,
        flipped: false,
        shuffled: false,
        onlyUnmastered: false,
        autoPlayTimer: null,
        touchStartX: 0
    };

    // Match game state
    let matchState = {
        cards: [],
        selected: null,
        matchedCount: 0,
        totalPairs: 6,
        startTime: 0,
        timerInterval: null,
        wrongTimer: null,
        elapsedSec: '0.0',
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
        typedDraft: '',
        answered: false,
        lastOk: false,
        lastAlmost: false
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
        flagFilter: 'all'
    };

    // =========================================================================
    // 8. MODAL SHELL & STYLES (SMOOTH 60FPS + MOBILE SAFE)
    // =========================================================================
    function injectStylesOnce() {
        if (document.getElementById('vocabHubV3Styles')) return;
        const style = document.createElement('style');
        style.id = 'vocabHubV3Styles';
        style.textContent = `
            #vocabHubModal button { touch-action: manipulation; }
            #vocabHubModal .vh-perspective { perspective: 1200px; }
            #vocabHubModal .vh-card-inner {
                position: relative; width: 100%; height: 340px;
                transition: transform 0.48s cubic-bezier(0.22, 1, 0.36, 1);
                transform-style: preserve-3d;
                will-change: transform;
            }
            @media (min-width: 640px) {
                #vocabHubModal .vh-card-inner { height: 360px; }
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
        if (autoAdvanceTimer) { clearTimeout(autoAdvanceTimer); autoAdvanceTimer = null; }
        if (fcState.autoPlayTimer) { clearInterval(fcState.autoPlayTimer); fcState.autoPlayTimer = null; }
        if (matchState.timerInterval) { clearInterval(matchState.timerInterval); matchState.timerInterval = null; }
        if (matchState.wrongTimer) { clearTimeout(matchState.wrongTimer); matchState.wrongTimer = null; }
    }

    function closeModal() {
        cleanupTimers();
        const modal = document.getElementById('vocabHubModal');
        if (modal) modal.remove();
        document.body.style.overflow = prevBodyOverflow || '';
        document.removeEventListener('keydown', handleGlobalKeydown);
        const embedded = document.getElementById('englishEmbeddedTopicHub');
        if (embedded) renderEmbeddedTopicHub(embedded);
    }

    function ensureModalOpen() {
        injectStylesOnce();
        ensureAccountProgress();
        let modal = document.getElementById('vocabHubModal');
        if (!modal) {
            prevBodyOverflow = document.body.style.overflow;
            document.body.style.overflow = 'hidden';
            modal = document.createElement('div');
            modal.id = 'vocabHubModal';
            modal.className = 'aseta-modal-backdrop fixed inset-0 z-[130] bg-slate-950/75 dark:bg-black/80 backdrop-blur-sm flex items-center justify-center p-1.5 sm:p-4';
            modal.onclick = (e) => { if (e.target === modal) closeModal(); };
            modal.innerHTML = `
                <div class="aseta-modal-panel relative w-full max-w-5xl max-h-[96vh] sm:max-h-[94vh] bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-white/10 rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
                    <!-- Floating Mini Toast Host -->
                    <div id="vhToastHost" class="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-30"></div>

                    <!-- Streamlined Compact Header -->
                    <div class="px-3.5 py-2.5 sm:px-5 sm:py-3 border-b border-slate-200 dark:border-white/10 bg-slate-50/95 dark:bg-slate-900/95 flex items-center justify-between gap-2.5 shrink-0">
                        <div class="flex items-center gap-2.5 min-w-0">
                            <div class="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center shadow-sm shrink-0">
                                <svg class="w-5 h-5 rounded-full overflow-hidden ring-1 ring-white/30" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" fill="#012169"/><path d="M0 0L64 64M64 0L0 64" stroke="#FFF" stroke-width="11"/><path d="M0 0L64 64M64 0L0 64" stroke="#C8102E" stroke-width="6"/><path d="M32 0V64M0 32H64" stroke="#FFF" stroke-width="18"/><path d="M32 0V64M0 32H64" stroke="#C8102E" stroke-width="10"/></svg>
                            </div>
                            <div class="min-w-0 flex items-center gap-2 flex-wrap">
                                <h3 class="text-sm sm:text-base font-black text-slate-900 dark:text-white truncate">
                                    Từ Vựng Anh 11 (197 từ)
                                </h3>
                                <span id="vhHeaderMasteryPill" class="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 shrink-0"></span>
                            </div>
                        </div>
                        <button type="button" onclick="window.VocabHub.close()"
                                class="aseta-tap-btn w-10 h-10 rounded-xl bg-slate-200/80 dark:bg-slate-800 hover:bg-rose-500 hover:text-white text-slate-700 dark:text-slate-200 flex items-center justify-center font-black text-base cursor-pointer shrink-0"
                                title="Đóng (Esc)">✕</button>
                    </div>

                    <!-- Streamlined Navigation Tabs -->
                    <div id="vhTabsBar" class="px-3 sm:px-5 py-2 border-b border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/60 flex items-center gap-1.5 overflow-x-auto aseta-chip-strip shrink-0"></div>

                    <!-- Dynamic Body -->
                    <div id="vhBody" class="flex-1 overflow-y-auto p-3 sm:p-4 bg-slate-50/70 dark:bg-slate-950"></div>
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
                        class="aseta-tap-btn px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap flex items-center gap-1.5 cursor-pointer shrink-0 ${cls}">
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
            <div class="p-2.5 rounded-2xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center gap-2 mb-3 shadow-xs">
                ${includeUnitChips ? `
                <div class="flex items-center gap-1.5 overflow-x-auto aseta-chip-strip shrink-0">
                    ${chip('all', `🔥 FULL (${totalAll})`, 'bg-gradient-to-r from-rose-600 to-pink-600 text-white border-rose-600 shadow-xs')}
                    ${chip('unit3', `🏙️ U3 (${u3Count})`, 'bg-sky-600 text-white border-sky-600')}
                    ${chip('unit4', `🌏 U4 (${u4Count})`, 'bg-emerald-600 text-white border-emerald-600')}
                    ${chip('unit5', `🌡️ U5 (${u5Count})`, 'bg-amber-500 text-slate-950 border-amber-500')}
                    ${mCount > 0 ? chip('mistakes', `⚠️ Sai (${mCount})`, 'bg-orange-600 text-white border-orange-600') : ''}
                    ${sCount > 0 ? chip('starred', `⭐ Sao (${sCount})`, 'bg-yellow-500 text-slate-950 border-yellow-500') : ''}
                </div>` : ''}
                <select onchange="window.VocabHub.${onChangeFnName}(this.value)"
                        aria-label="Chọn phạm vi từ vựng"
                        class="flex-1 min-w-0 px-3 py-2 rounded-xl text-xs font-bold bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-white/15 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer">
                    ${optionsHtml}
                </select>
            </div>
        `;
    }

    // =========================================================================
    // 9. TAB 0: 9 CHỦ ĐỀ (TOPICS HUB)
    // =========================================================================
    function buildTopicCardsMarkup(unitFilter) {
        const topics = getTopics().filter(t => unitFilter === 'all' || t.unit === unitFilter);
        const all = getAllVocab();
        const masteredSet = new Set(progress.mastered);

        return topics.map((t, idx) => {
            const items = all.filter(x => x.topicId === t.id);
            const done = items.filter(x => masteredSet.has(x.stt)).length;
            const pct = items.length ? Math.round((done / items.length) * 100) : 0;
            const savedOral = progress.oralSessions[t.id];
            const hasResume = savedOral && Array.isArray(savedOral.remainingIds) && savedOral.remainingIds.length > 0 && (savedOral.masteredIds || []).length > 0;
            const previewWords = items.slice(0, 3).map(x => x.primaryWord).join(' • ');

            return `
                <div style="animation-delay:${Math.min(idx * 35, 220)}ms"
                     class="aseta-stagger-card aseta-spring-card p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-white/10 hover:border-blue-400 dark:hover:border-sky-400/50 shadow-xs flex flex-col justify-between gap-3">
                    <div>
                        <div class="flex items-center justify-between gap-2">
                            <div class="flex items-center gap-2.5 min-w-0">
                                <div class="w-10 h-10 rounded-xl flex items-center justify-center text-xl shrink-0 border"
                                     style="background:${t.color}18; border-color:${t.color}40;">
                                    ${t.icon}
                                </div>
                                <div class="min-w-0">
                                    <div class="text-[10px] font-black uppercase tracking-wider truncate" style="color:${t.color}">
                                        ${esc(t.unitTitle)}
                                    </div>
                                    <h4 class="text-sm font-black text-slate-900 dark:text-white leading-tight truncate">
                                        ${esc(t.title)}
                                    </h4>
                                </div>
                            </div>
                            <span class="px-2 py-0.5 rounded-lg text-[11px] font-black bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 shrink-0">
                                ${items.length} từ
                            </span>
                        </div>
                        <p class="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-snug line-clamp-2">
                            ${esc(t.desc)}
                        </p>
                        <div class="mt-1.5 text-[11px] font-mono text-slate-400 truncate">
                            ${esc(previewWords)}${items.length > 3 ? '…' : ''}
                        </div>
                    </div>

                    <div class="space-y-2">
                        <div>
                            <div class="flex items-center justify-between text-[11px] font-bold mb-1">
                                <span class="text-slate-500 dark:text-slate-400">Đã thuộc</span>
                                <span class="${pct === 100 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-700 dark:text-slate-200'}">${done}/${items.length} (${pct}%)</span>
                            </div>
                            <div class="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                                <div class="aseta-progress-fill h-full rounded-full" style="width:${pct}%; background:${pct === 100 ? '#10b981' : t.color};"></div>
                            </div>
                        </div>

                        <div class="grid grid-cols-3 gap-1.5">
                            <button type="button" onclick="window.VocabHub.openTopic('${t.id}', 'oral')"
                                    class="aseta-tap-btn px-2 py-2.5 rounded-xl text-xs font-black bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white cursor-pointer flex items-center justify-center gap-1 shadow-xs">
                                <span>👩‍🏫</span><span>${hasResume ? 'Tiếp' : 'Khảo'}</span>
                            </button>
                            <button type="button" onclick="window.VocabHub.openTopic('${t.id}', 'flashcards')"
                                    class="aseta-tap-btn px-2 py-2.5 rounded-xl text-xs font-extrabold bg-indigo-500/12 hover:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border border-indigo-500/25 cursor-pointer flex items-center justify-center gap-1">
                                <span>🎴</span><span>Thẻ</span>
                            </button>
                            <button type="button" onclick="window.VocabHub.openTopic('${t.id}', 'list')"
                                    class="aseta-tap-btn px-2 py-2.5 rounded-xl text-xs font-extrabold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/10 cursor-pointer flex items-center justify-center gap-1">
                                <span>📖</span><span>Từ</span>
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

            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                ${buildTopicCardsMarkup(topicsUnitFilter)}
            </div>
        `;
    }

    // =========================================================================
    // 10. TAB 1: CÔ KHẢO BÀI (UPGRADED SMOOTH FULL & PER-TOPIC ENGINE)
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
        if (autoAdvanceTimer) { clearTimeout(autoAdvanceTimer); autoAdvanceTimer = null; }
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
                oralState.completionRewarded = false;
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
        oralState.completionRewarded = false;
        persistOralSession();
        prepareNextOralQuestion();
    }

    function prepareNextOralQuestion() {
        if (autoAdvanceTimer) { clearTimeout(autoAdvanceTimer); autoAdvanceTimer = null; }
        const all = getAllVocab();
        const scopeItems = getItemsForScope(oralState.scope);
        oralState.answered = false;
        oralState.selectedStt = null;
        oralState.typedDraft = '';
        oralState.lastCorrect = false;
        oralState.lastAlmost = false;
        oralState.selfRevealed = false;
        oralState.hintLevel = 0;

        if (!oralState.queue.length) {
            oralState.currentItem = null;
            oralState.currentOptions = [];
            if (!oralState.completionRewarded) {
                oralState.completionRewarded = true;
                safeConfetti({ particleCount: 95, spread: 80, origin: { y: 0.6 } });
                awardCloudExp(25, `Hoàn thành 100% Cô Khảo Bài: ${getScopeInfo(oralState.scope).short}`);
            }
            return;
        }

        const nextStt = oralState.queue[0];
        const item = all.find(x => x.stt === nextStt) || null;
        oralState.currentItem = item;

        if (item) {
            const distractors = buildSmartDistractors(item, scopeItems.length >= 4 ? scopeItems : all, 3);
            oralState.currentOptions = shuffle([item, ...distractors]);
            if (progress.voiceEnabled) {
                const promptText = getCleanTeacherPrompt(item);
                setTimeout(() => {
                    if (activeTab === 'oral' && oralState.currentItem && oralState.currentItem.stt === item.stt && !oralState.answered) {
                        speakVietnamesePrompt(promptText);
                    }
                }, 120);
            }
        }
    }

    function recordOralOutcome(isCorrect, isAlmost, opts) {
        const item = oralState.currentItem;
        if (!item) return;
        const instantNext = !!(opts && opts.instantNext);

        oralState.answered = true;
        oralState.lastCorrect = isCorrect;
        oralState.lastAlmost = !!isAlmost;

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
            const insertAt = Math.min(oralState.queue.length, 3 + Math.floor(Math.random() * 3));
            oralState.queue.splice(insertAt, 0, item.stt);
            if (window.AudioHelper && window.AudioHelper.playWrong) window.AudioHelper.playWrong();
        }

        persistOralSession();
        updateHeaderStats();

        if (instantNext) {
            showMiniToast(isCorrect ? `✅ Đã thuộc "${item.primaryWord}"!` : `🔁 Sẽ hỏi lại "${item.primaryWord}" sau`, isCorrect ? 'ok' : 'warn');
            prepareNextOralQuestion();
            renderOralTab();
            return;
        }

        if (progress.voiceEnabled) {
            setTimeout(() => speakEnglish(item.primaryWord), 140);
        }

        renderOralTab();

        if (isCorrect && progress.autoAdvance) {
            autoAdvanceTimer = setTimeout(() => {
                if (activeTab === 'oral' && oralState.answered) {
                    window.VocabHub.oralNext();
                }
            }, 1150);
        }
    }

    function renderOralFeedbackCard(item, isCorrect, isAlmost) {
        const isStarred = progress.starred.includes(item.stt);
        const topic = getTopicById(item.topicId);
        const bannerCls = isCorrect
            ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-800 dark:text-emerald-200'
            : 'bg-rose-500/12 border-rose-500/35 text-rose-800 dark:text-rose-200';

        return `
            <div class="explain-box-anim mt-3.5 p-4 rounded-2xl border ${bannerCls} space-y-2.5">
                <div class="flex items-start justify-between gap-2 flex-wrap">
                    <div class="min-w-0">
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
                        <button type="button" onclick="window.VocabHub.speakByStt(${item.stt})"
                                class="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-sky-500/15 hover:bg-sky-500/25 text-sky-700 dark:text-sky-300 border border-sky-500/30 cursor-pointer">
                            🔊 Nghe
                        </button>
                        <button type="button" onclick="window.VocabHub.toggleStar(${item.stt})"
                                class="px-2.5 py-1.5 rounded-xl text-xs font-bold ${isStarred ? 'bg-amber-400 text-slate-950' : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-white/10'} cursor-pointer">
                            ${isStarred ? '⭐ Đã lưu' : '☆ Lưu'}
                        </button>
                    </div>
                </div>

                ${(item.wordForm || item.collocation || getDistinctNote(item) || item.example) ? `
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-2 border-t border-slate-300/60 dark:border-white/10">
                    ${item.wordForm ? `<div class="p-2 rounded-xl bg-white/80 dark:bg-slate-900/70"><span class="font-black text-indigo-600 dark:text-indigo-300">Word form:</span> <span class="text-slate-700 dark:text-slate-200">${esc(item.wordForm)}</span></div>` : ''}
                    ${item.collocation ? `<div class="p-2 rounded-xl bg-white/80 dark:bg-slate-900/70"><span class="font-black text-emerald-600 dark:text-emerald-300">Collocation:</span> <span class="text-slate-700 dark:text-slate-200">${esc(item.collocation)}</span></div>` : ''}
                    ${getDistinctNote(item) ? `<div class="p-2 rounded-xl bg-white/80 dark:bg-slate-900/70 sm:col-span-2"><span class="font-black text-amber-700 dark:text-amber-300">Lưu ý thi:</span> <span class="text-slate-700 dark:text-slate-200">${esc(getDistinctNote(item))}</span></div>` : ''}
                    ${item.example ? `<div class="p-2 rounded-xl bg-white/80 dark:bg-slate-900/70 sm:col-span-2"><span class="font-black text-sky-700 dark:text-sky-300">Ví dụ:</span> <em class="text-slate-700 dark:text-slate-200">${esc(item.example)}</em></div>` : ''}
                </div>` : ''}

                <div class="flex items-center justify-between gap-2 pt-1 flex-wrap">
                    <span class="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        ${topic ? `${topic.icon} ${esc(topic.shortTitle)}` : ''} • STT #${item.stt}${isCorrect && progress.autoAdvance ? ' • ⚡ Tự chuyển...' : ''}
                    </span>
                    <button type="button" id="vhOralNextBtn" onclick="window.VocabHub.oralNext()"
                            class="px-5 py-2.5 rounded-xl text-xs sm:text-sm font-black bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-md cursor-pointer transition-all active:scale-95">
                        Câu tiếp theo (Enter) ➜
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

        if (!oralState.currentItem && remainingCount === 0) {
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
        const cleanPrompt = getCleanTeacherPrompt(item);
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
                        const isPicked = oralState.selectedStt === opt.stt;
                        let btnCls = 'bg-white dark:bg-slate-900 hover:bg-blue-50 dark:hover:bg-slate-800 border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100';
                        let badgeCls = 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200';
                        let statusIcon = '';
                        if (oralState.answered) {
                            if (isTarget) {
                                btnCls = 'aseta-answer-pop bg-emerald-500/15 border-emerald-500 text-emerald-900 dark:text-emerald-100 ring-2 ring-emerald-500/35';
                                badgeCls = 'bg-emerald-600 text-white';
                                statusIcon = '<span class="ml-auto text-base shrink-0">✅</span>';
                            } else if (isPicked) {
                                btnCls = 'aseta-wrong-shake bg-rose-500/15 border-rose-500 text-rose-900 dark:text-rose-100 ring-2 ring-rose-500/30';
                                badgeCls = 'bg-rose-600 text-white';
                                statusIcon = '<span class="ml-auto text-base shrink-0">❌</span>';
                            } else {
                                btnCls = 'bg-slate-100/70 dark:bg-slate-900/40 border-slate-200 dark:border-white/5 text-slate-400 dark:text-slate-500 opacity-60';
                            }
                        }
                        return `
                            <button type="button" ${oralState.answered ? 'disabled' : ''}
                                    onclick="window.VocabHub.oralChooseMcq(${opt.stt})"
                                    class="aseta-spring-card p-3.5 sm:p-4 min-h-[60px] rounded-2xl border-2 text-left cursor-pointer flex items-center gap-3 ${btnCls}">
                                <span class="w-8 h-8 rounded-xl ${badgeCls} font-black text-xs flex items-center justify-center shrink-0">${letters[idx]}</span>
                                <div class="min-w-0 flex-1">
                                    <div class="font-black text-sm sm:text-[15px] leading-snug break-words">${esc(opt.primaryWord)}</div>
                                    <div class="text-[11px] opacity-75 font-mono truncate">${esc(opt.ipa || opt.type)}</div>
                                </div>
                                ${statusIcon}
                            </button>
                        `;
                    }).join('')}
                </div>
            `;
        } else if (oralState.mode === 'type') {
            const rawTarget = (item.primaryWord || '').split(/\s+vs\s+|\s*\/\s*/i)[0].trim();
            const isMulti = /\s+vs\s+|\s*\/\s*/i.test(item.primaryWord || '');
            let hintDisplay = '';
            if (oralState.hintLevel > 0) {
                const revealChars = Math.min(rawTarget.length, oralState.hintLevel * 2);
                hintDisplay = rawTarget.slice(0, revealChars) + rawTarget.slice(revealChars).replace(/[a-zA-Z]/g, '•');
            }
            interactionHtml = `
                <div class="mt-4 space-y-2.5">
                    <div id="vhOralHintBox" class="${hintDisplay ? '' : 'hidden'} text-xs font-mono font-bold text-amber-700 dark:text-amber-300 bg-amber-500/12 border border-amber-500/30 rounded-xl px-3 py-1.5 inline-block">
                        💡 Gợi ý: <span id="vhOralHintText">${esc(hintDisplay)}</span>
                    </div>
                    ${isMulti && !oralState.answered ? `<div class="text-[11px] text-slate-500 dark:text-slate-400">💡 Nhóm nhiều từ/cụm — chỉ cần gõ đúng 1 từ/cụm tiêu biểu là được tính!</div>` : ''}
                    <form onsubmit="event.preventDefault(); window.VocabHub.oralSubmitType();" class="flex flex-col sm:flex-row gap-2">
                        <input id="vhOralTypeInput" type="text" autocomplete="off" spellcheck="false"
                               value="${esc(oralState.typedDraft)}"
                               oninput="window.VocabHub.setOralDraft(this.value)"
                               ${oralState.answered ? 'disabled' : ''}
                               placeholder="Gõ từ / cụm từ tiếng Anh rồi nhấn Enter..."
                               class="flex-1 px-4 py-3 rounded-xl text-sm font-bold bg-white dark:bg-slate-900 text-slate-900 dark:text-white border-2 border-slate-300 dark:border-white/15 focus:outline-none focus:border-blue-500">
                        <div class="flex items-center gap-2 flex-wrap">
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
            interactionHtml = !oralState.selfRevealed ? `
                <div class="mt-5 text-center space-y-2">
                    <button type="button" onclick="window.VocabHub.oralSelfReveal()"
                            class="px-6 py-3.5 rounded-2xl text-sm font-black bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white shadow-md cursor-pointer transition-all active:scale-95">
                        👁️ Xem Đáp Án Tiếng Anh (Space)
                    </button>
                    <div class="text-[11px] text-slate-400">Tự nhớ trong đầu rồi lật kiểm tra — bấm Đã thuộc / Hỏi lại sẽ tự sang câu mới ngay!</div>
                </div>
            ` : `
                <div class="mt-4 p-4 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 space-y-2.5">
                    <div class="flex items-center justify-between gap-2 flex-wrap">
                        <div class="min-w-0">
                            <div class="text-xl font-black text-slate-900 dark:text-white break-words">${esc(item.displayWord)}</div>
                            <div class="text-xs font-mono text-sky-700 dark:text-sky-300">${esc(item.ipa || '')} <span class="font-sans font-bold text-indigo-600 dark:text-indigo-300 ml-1">${esc(item.type)}</span></div>
                        </div>
                        <button type="button" onclick="window.VocabHub.speakByStt(${item.stt})"
                                class="px-3 py-1.5 rounded-xl text-xs font-bold bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30 cursor-pointer shrink-0">🔊 Phát âm</button>
                    </div>
                    <div class="text-xs text-slate-700 dark:text-slate-200"><strong>Nghĩa đầy đủ:</strong> ${esc(item.fullMeaning || item.primaryMeaning)}</div>
                    ${item.wordForm ? `<div class="text-xs text-slate-700 dark:text-slate-300"><strong>Word form:</strong> ${esc(item.wordForm)}</div>` : ''}
                    ${item.collocation ? `<div class="text-xs text-slate-700 dark:text-slate-300"><strong>Collocation:</strong> ${esc(item.collocation)}</div>` : ''}
                    ${getDistinctNote(item) ? `<div class="text-xs text-amber-800 dark:text-amber-300"><strong>Lưu ý:</strong> ${esc(getDistinctNote(item))}</div>` : ''}
                    ${item.example ? `<div class="text-xs italic text-slate-600 dark:text-slate-400">${esc(item.example)}</div>` : ''}
                    <div class="grid grid-cols-2 gap-2.5 pt-2">
                        <button type="button" onclick="window.VocabHub.oralSelfMark(false)"
                                class="py-3 rounded-xl text-xs sm:text-sm font-black bg-rose-600 hover:bg-rose-500 text-white cursor-pointer shadow-sm active:scale-95">
                            🔁 Chưa thuộc [1]
                        </button>
                        <button type="button" onclick="window.VocabHub.oralSelfMark(true)"
                                class="py-3 rounded-xl text-xs sm:text-sm font-black bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer shadow-sm active:scale-95">
                            ✅ Đã thuộc! [2]
                        </button>
                    </div>
                </div>
            `;
        }

        body.innerHTML = `
            ${renderScopeSelectBar('setOralScope', true)}

            <!-- Unified Compact Mode + Controls + Progress Strip -->
            <div class="p-3 rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-white/10 mb-3 space-y-2 shadow-xs">
                <div class="flex items-center justify-between gap-2 flex-wrap">
                    <div class="flex items-center gap-1 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl">
                        ${modeBtn('mcq', '🎯 Trắc nghiệm')}
                        ${modeBtn('type', '⌨️ Tự gõ')}
                        ${modeBtn('self', '🃏 Tự khảo')}
                    </div>
                    <div class="flex items-center gap-1.5">
                        <button type="button" onclick="window.VocabHub.toggleAutoAdvance()"
                                class="aseta-tap-btn px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold border cursor-pointer ${progress.autoAdvance
                                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10'}"
                                title="Tự chuyển câu sau 1 giây khi trả lời đúng">
                            ⚡<span class="hidden sm:inline"> ${progress.autoAdvance ? 'Tự chuyển: Bật' : 'Tự chuyển'}</span>
                        </button>
                        <button type="button" onclick="window.VocabHub.toggleVoice()"
                                class="aseta-tap-btn px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold border cursor-pointer ${progress.voiceEnabled
                                    ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-white/10'}"
                                title="Bật / Tắt giọng đọc cô giáo">
                            ${progress.voiceEnabled ? '🔊' : '🔇'}<span class="hidden sm:inline"> ${progress.voiceEnabled ? 'Giọng nữ' : 'Tắt tiếng'}</span>
                        </button>
                        <button type="button" onclick="window.VocabHub.restartOral()"
                                class="aseta-tap-btn px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold bg-slate-100 dark:bg-slate-800 hover:bg-rose-500/15 hover:text-rose-600 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-white/10 cursor-pointer"
                                title="Khảo lại từ đầu">
                            🔄<span class="hidden sm:inline"> Khảo lại</span>
                        </button>
                    </div>
                </div>

                <div>
                    <div class="flex items-center justify-between text-[11px] sm:text-xs font-bold mb-1 gap-2">
                        <span class="text-slate-700 dark:text-slate-200 truncate">
                            ${scopeInfo.icon} <strong>${doneCount}/${totalInScope}</strong> (${pct}%) • Còn <strong>${remainingCount}</strong>
                        </span>
                        <span class="text-slate-500 dark:text-slate-400 shrink-0">
                            🔥 <strong class="text-amber-600 dark:text-amber-400">${oralState.streak}</strong> • 💾 Tự lưu
                        </span>
                    </div>
                    <div class="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <div class="aseta-progress-fill h-full rounded-full bg-gradient-to-r from-rose-500 via-pink-500 to-emerald-500" style="width:${pct}%"></div>
                    </div>
                </div>
            </div>

            <!-- Streamlined Teacher Question Card -->
            <div class="aseta-panel-enter p-3.5 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-md">
                <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-2 min-w-0 flex-wrap">
                        <span class="w-8 h-8 rounded-xl bg-gradient-to-tr from-rose-500 to-pink-600 flex items-center justify-center text-base shadow-sm shrink-0">👩‍🏫</span>
                        <span class="text-xs font-black text-rose-600 dark:text-rose-400 uppercase tracking-wider">Cô hỏi</span>
                        ${topic ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">${topic.icon} ${esc(topic.shortTitle)}</span>` : ''}
                        <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/12 text-indigo-700 dark:text-indigo-300">${esc(fmtType(item.type))}</span>
                    </div>
                    <button type="button" onclick="window.VocabHub.replayTeacherVoice()"
                            class="aseta-tap-btn px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-500/12 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/25 cursor-pointer shrink-0">
                        🔊 Đọc lại
                    </button>
                </div>

                <div class="mt-3 p-3.5 sm:p-5 rounded-2xl bg-gradient-to-br from-rose-50 via-pink-50/70 to-indigo-50/60 dark:from-rose-950/35 dark:via-slate-900 dark:to-indigo-950/35 border border-rose-200/80 dark:border-rose-500/25 text-center">
                    <div class="text-base sm:text-2xl font-black text-slate-900 dark:text-white leading-snug break-words">
                        “${esc(cleanPrompt)}”
                    </div>
                </div>

                ${interactionHtml}
                ${oralState.answered ? renderOralFeedbackCard(item, oralState.lastCorrect, oralState.lastAlmost) : ''}
            </div>
        `;

        if (oralState.mode === 'type' && !oralState.answered) {
            const inp = document.getElementById('vhOralTypeInput');
            if (inp) setTimeout(() => { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }, 30);
        }
    }

    // =========================================================================
    // 11. TAB 2: FLASHCARD 3D (SILKY 60FPS IN-PLACE FLIP + TOUCH SWIPE)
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

        if (fcState.index >= fcState.items.length) fcState.index = 0;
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
                        🎯 Chưa thuộc
                    </button>
                    <button type="button" onclick="window.VocabHub.fcToggleAutoPlay()"
                            class="px-2.5 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer ${fcState.autoPlayTimer ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10'}">
                        ${fcState.autoPlayTimer ? '⏸ Dừng tự chạy' : '▶ Tự chạy'}
                    </button>
                </div>
            </div>

            <div class="vh-perspective max-w-2xl mx-auto select-none"
                 ontouchstart="window.VocabHub.fcTouchStart(event)"
                 ontouchend="window.VocabHub.fcTouchEnd(event)">
                <div id="vhFlashcardInner" onclick="window.VocabHub.fcFlip()" class="vh-card-inner cursor-pointer ${fcState.flipped ? 'is-flipped' : ''}">
                    <!-- Front -->
                    <div class="vh-card-face p-5 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border-2 border-blue-500/30 shadow-lg flex flex-col items-center justify-center text-center gap-3 overflow-y-auto">
                        <div class="flex items-center gap-2 flex-wrap justify-center">
                            ${topic ? `<span class="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-blue-500/12 text-blue-700 dark:text-blue-300">${topic.icon} ${esc(topic.shortTitle)}</span>` : ''}
                            <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-indigo-500/12 text-indigo-700 dark:text-indigo-300">${esc(item.type)}</span>
                            <span id="vhFcMasteredBadge" class="${isMastered ? '' : 'hidden'} px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">✅ Đã thuộc</span>
                        </div>
                        <div class="text-xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight break-words max-w-full">
                            ${esc(item.displayWord)}
                        </div>
                        ${item.ipa ? `<div class="text-sm font-mono text-sky-700 dark:text-sky-300">${esc(item.ipa)}</div>` : ''}
                        <button type="button" onclick="event.stopPropagation(); window.VocabHub.speakByStt(${item.stt})"
                                class="mt-1 px-4 py-2 rounded-xl text-xs font-black bg-sky-500/15 hover:bg-sky-500/25 text-sky-700 dark:text-sky-300 border border-sky-500/30 cursor-pointer">
                            🔊 Nghe phát âm
                        </button>
                        <div class="text-[11px] text-slate-400 mt-1">Chạm thẻ (hoặc Space) để lật • Vuốt trái/phải đổi thẻ</div>
                    </div>

                    <!-- Back -->
                    <div class="vh-card-face vh-card-back p-5 sm:p-6 rounded-3xl bg-gradient-to-br from-indigo-50 via-white to-sky-50 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/60 border-2 border-indigo-500/40 shadow-lg flex flex-col justify-between gap-2 overflow-y-auto">
                        <div>
                            <div class="flex items-center justify-between gap-2">
                                <div class="text-xs font-black text-indigo-600 dark:text-indigo-300 uppercase truncate">${esc(item.primaryWord)} ${esc(fmtType(item.type))}</div>
                                <button type="button" onclick="event.stopPropagation(); window.VocabHub.speakByStt(${item.stt})"
                                        class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-sky-500/15 text-sky-700 dark:text-sky-300 cursor-pointer shrink-0">🔊</button>
                            </div>
                            <div class="text-base sm:text-xl font-black text-slate-900 dark:text-white mt-1 break-words">${esc(item.primaryMeaning)}</div>
                            ${item.fullMeaning && item.fullMeaning !== item.primaryMeaning ? `<div class="text-xs text-slate-600 dark:text-slate-300 mt-0.5">${esc(item.fullMeaning)}</div>` : ''}
                        </div>
                        <div class="space-y-1.5 text-xs">
                            ${item.wordForm ? `<div class="p-2 rounded-xl bg-white/85 dark:bg-slate-800/70"><strong class="text-indigo-600 dark:text-indigo-300">Word form:</strong> ${esc(item.wordForm)}</div>` : ''}
                            ${item.collocation ? `<div class="p-2 rounded-xl bg-white/85 dark:bg-slate-800/70"><strong class="text-emerald-600 dark:text-emerald-300">Collocation:</strong> ${esc(item.collocation)}</div>` : ''}
                            ${getDistinctNote(item) ? `<div class="p-2 rounded-xl bg-white/85 dark:bg-slate-800/70"><strong class="text-amber-700 dark:text-amber-300">Lưu ý:</strong> ${esc(getDistinctNote(item))}</div>` : ''}
                            ${item.example ? `<div class="p-2 rounded-xl bg-white/85 dark:bg-slate-800/70 italic text-slate-700 dark:text-slate-200">“${esc(item.example)}”</div>` : ''}
                        </div>
                    </div>
                </div>
            </div>

            <div class="max-w-2xl mx-auto mt-4 flex items-center justify-between gap-2 flex-wrap">
                <button type="button" onclick="window.VocabHub.fcNav(-1)"
                        class="px-4 py-2.5 rounded-xl text-xs font-black bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                    ← Trước
                </button>
                <div class="flex items-center gap-2">
                    <button id="vhFcStarBtn" type="button" onclick="window.VocabHub.toggleStar(${item.stt})"
                            class="px-3.5 py-2.5 rounded-xl text-xs font-black cursor-pointer border ${isStarred ? 'bg-amber-400 text-slate-950 border-amber-400' : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/10'}">
                        ${isStarred ? '⭐ Đã sao' : '☆ Gắn sao'}
                    </button>
                    <button id="vhFcMasterBtn" type="button" onclick="window.VocabHub.toggleMastered(${item.stt})"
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
    // 12. TAB 3: GHÉP THẺ NHANH (NO-FLICKER GRID UPDATES + RACE-SAFE)
    // =========================================================================
    function initMatchGame(scope) {
        if (matchState.timerInterval) { clearInterval(matchState.timerInterval); matchState.timerInterval = null; }
        if (matchState.wrongTimer) { clearTimeout(matchState.wrongTimer); matchState.wrongTimer = null; }
        activeScope = scope || activeScope || 'all';
        const pool = getItemsForScope(activeScope);
        const picked = shuffle(pool).slice(0, Math.min(6, pool.length));
        const cards = [];
        picked.forEach(item => {
            const shortEn = (item.primaryWord || '').length > 34 ? item.primaryWord.split(/\s+vs\s+|\s*\/\s*/i)[0].trim() : item.primaryWord;
            const shortVi = (item.primaryMeaning || '').length > 52 ? item.primaryMeaning.slice(0, 49) + '…' : item.primaryMeaning;
            cards.push({ uid: `en_${item.stt}`, stt: item.stt, side: 'en', text: shortEn, matched: false });
            cards.push({ uid: `vi_${item.stt}`, stt: item.stt, side: 'vi', text: shortVi, matched: false });
        });
        matchState = {
            cards: shuffle(cards),
            selected: null,
            matchedCount: 0,
            totalPairs: picked.length,
            startTime: Date.now(),
            timerInterval: null,
            wrongTimer: null,
            elapsedSec: '0.0',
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

    function renderMatchGridHtml() {
        return matchState.cards.map(c => {
            const isSel = matchState.selected && matchState.selected.uid === c.uid;
            const isWrong = matchState.wrongPair && matchState.wrongPair.includes(c.uid);
            let cls = 'bg-white dark:bg-slate-900 border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 hover:border-blue-400';
            if (c.matched) cls = 'aseta-answer-pop bg-emerald-500/15 border-emerald-500/35 text-emerald-700 dark:text-emerald-300 opacity-40 pointer-events-none';
            else if (isWrong) cls = 'aseta-wrong-shake bg-rose-500/20 border-rose-500 text-rose-700 dark:text-rose-200';
            else if (isSel) cls = 'bg-blue-600 border-blue-600 text-white shadow-md scale-[1.02]';
            return `
                <button type="button" onclick="window.VocabHub.matchPick('${c.uid}')"
                        class="aseta-spring-card p-3 min-h-[84px] rounded-2xl border-2 text-center cursor-pointer flex flex-col items-center justify-center gap-1 ${cls}">
                    <span class="text-[10px] font-black uppercase opacity-70">${c.side === 'en' ? 'EN' : 'VI'}</span>
                    <span class="text-xs sm:text-sm font-extrabold leading-snug break-words">${esc(c.text)}</span>
                </button>
            `;
        }).join('');
    }

    function renderMatchTab() {
        const body = document.getElementById('vhBody');
        if (!body) return;
        const best = progress.bestMatchTime[activeScope];

        if (matchState.totalPairs === 0) {
            body.innerHTML = `${renderScopeSelectBar('setMatchScope', true)}<div class="p-8 text-center text-xs text-slate-500 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-white/10">Không đủ từ trong phạm vi này để ghép thẻ.</div>`;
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
            <div class="flex items-center justify-between gap-2 mb-3 text-xs font-bold flex-wrap">
                <span>Đã ghép: <strong id="vhMatchCount">${matchState.matchedCount}/${matchState.totalPairs}</strong></span>
                <div class="flex items-center gap-3">
                    <span>⏱️ <strong id="vhMatchTimer" class="font-mono text-blue-600 dark:text-sky-400">${matchState.elapsedSec}s</strong></span>
                    ${best ? `<span class="text-amber-600 dark:text-amber-400">🏆 Kỷ lục: ${best}s</span>` : ''}
                    <button type="button" onclick="window.VocabHub.restartMatch()" class="px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer">🔄 Đổi bộ</button>
                </div>
            </div>
            <div id="vhMatchGrid" class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                ${renderMatchGridHtml()}
            </div>
        `;
    }

    function updateMatchGridOnly() {
        const grid = document.getElementById('vhMatchGrid');
        const cnt = document.getElementById('vhMatchCount');
        if (!grid) { renderMatchTab(); return; }
        grid.innerHTML = renderMatchGridHtml();
        if (cnt) cnt.textContent = `${matchState.matchedCount}/${matchState.totalPairs}`;
    }

    // =========================================================================
    // 13. TAB 4: LUYỆN VIẾT TỪ (SPELLING & DICTATION — PRESERVES DRAFT)
    // =========================================================================
    function initSpelling(scope) {
        activeScope = scope || activeScope || 'all';
        spellState = {
            items: shuffle(getItemsForScope(activeScope)),
            index: 0,
            score: 0,
            streak: 0,
            hintLevel: 0,
            typedDraft: '',
            answered: false,
            lastOk: false,
            lastAlmost: false
        };
    }

    function renderSpellingTab() {
        const body = document.getElementById('vhBody');
        if (!body) return;

        if (!spellState.items.length) {
            body.innerHTML = `${renderScopeSelectBar('setSpellScope', true)}<div class="p-8 text-center text-xs text-slate-500 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-white/10">Không có từ trong phạm vi này.</div>`;
            return;
        }
        const item = spellState.items[spellState.index % spellState.items.length];
        const raw = (item.primaryWord || '').split(/\s+vs\s+|\s*\/\s*/i)[0].trim();
        const hint = spellState.hintLevel > 0 ? raw.slice(0, spellState.hintLevel * 2) + raw.slice(spellState.hintLevel * 2).replace(/[a-zA-Z]/g, '•') : '';
        const cleanPrompt = getCleanTeacherPrompt(item);

        body.innerHTML = `
            ${renderScopeSelectBar('setSpellScope', true)}
            <div class="aseta-panel-enter max-w-2xl mx-auto p-4 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-md space-y-4">
                <div class="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400">
                    <span>Câu ${spellState.index + 1}/${spellState.items.length}</span>
                    <span>Điểm: <strong class="text-emerald-600 dark:text-emerald-400">${spellState.score}</strong> • 🔥 ${spellState.streak}</span>
                </div>

                <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 text-center space-y-2">
                    <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-indigo-500/15 text-indigo-700 dark:text-indigo-300">${esc(item.type)}</span>
                    <div class="text-base sm:text-xl font-black text-slate-900 dark:text-white break-words">${esc(cleanPrompt)}</div>
                    <button type="button" onclick="window.VocabHub.speakByStt(${item.stt})"
                            class="px-3.5 py-1.5 rounded-xl text-xs font-extrabold bg-sky-500/15 hover:bg-sky-500/25 text-sky-700 dark:text-sky-300 border border-sky-500/30 cursor-pointer">
                        🔊 Nghe phát âm để chép chính tả
                    </button>
                </div>

                <div id="vhSpellHintBox" class="${hint ? '' : 'hidden'} text-xs font-mono font-bold text-amber-700 dark:text-amber-300 bg-amber-500/12 border border-amber-500/30 rounded-xl px-3 py-1.5 inline-block">
                    💡 Gợi ý: <span id="vhSpellHintText">${esc(hint)}</span>
                </div>

                <form onsubmit="event.preventDefault(); window.VocabHub.spellSubmit();" class="flex flex-col sm:flex-row gap-2">
                    <input id="vhSpellInput" type="text" autocomplete="off" spellcheck="false"
                           value="${esc(spellState.typedDraft)}"
                           oninput="window.VocabHub.setSpellDraft(this.value)"
                           ${spellState.answered ? 'disabled' : ''}
                           placeholder="Nhập chính tả từ tiếng Anh rồi nhấn Enter..."
                           class="flex-1 px-4 py-3 rounded-xl text-sm font-bold bg-white dark:bg-slate-950 text-slate-900 dark:text-white border-2 border-slate-300 dark:border-white/15 focus:outline-none focus:border-blue-500">
                    ${!spellState.answered ? `
                    <div class="flex items-center gap-2">
                        <button type="submit" class="px-5 py-3 rounded-xl text-xs font-black bg-blue-600 hover:bg-blue-500 text-white cursor-pointer shrink-0">Kiểm tra ↵</button>
                        <button type="button" onclick="window.VocabHub.spellHint()" class="px-3.5 py-3 rounded-xl text-xs font-bold bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 cursor-pointer shrink-0">💡 Gợi ý</button>
                    </div>
                    ` : `
                    <button type="button" onclick="window.VocabHub.spellNext()" class="px-5 py-3 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer shrink-0">Từ tiếp theo (Enter) ➜</button>
                    `}
                </form>

                ${spellState.answered ? `
                <div class="p-3.5 rounded-2xl border ${spellState.lastOk ? 'bg-emerald-500/12 border-emerald-500/35' : 'bg-rose-500/12 border-rose-500/35'} text-xs space-y-1">
                    <div class="font-black">${spellState.lastOk ? (spellState.lastAlmost ? '✅ Đúng (chấp nhận sai nhẹ)!' : '✅ Chính xác!') : '❌ Chưa khớp!'} Đáp án chuẩn: <span class="text-sm text-slate-900 dark:text-white">${esc(item.displayWord)}</span> <span class="font-mono text-sky-700 dark:text-sky-300">${esc(item.ipa || '')}</span></div>
                    ${item.example ? `<div class="italic text-slate-600 dark:text-slate-300">${esc(item.example)}</div>` : ''}
                </div>` : ''}
            </div>
        `;
        if (!spellState.answered) {
            const inp = document.getElementById('vhSpellInput');
            if (inp) setTimeout(() => { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }, 30);
        }
    }

    // =========================================================================
    // 14. TAB 5: TRẮC NGHIỆM NHANH (SPEED QUIZ + AUDIO + EXPLANATION)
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
            body.innerHTML = `${renderScopeSelectBar('setQuizScope', true)}<div class="p-8 text-center text-xs text-slate-500 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-white/10">Không có từ trong phạm vi này.</div>`;
            return;
        }
        if (quizState.finished) {
            const pct = Math.round((quizState.score / quizState.items.length) * 100);
            body.innerHTML = `
                ${renderScopeSelectBar('setQuizScope', true)}
                <div class="p-8 text-center rounded-3xl bg-white dark:bg-slate-900 border border-blue-500/30 shadow-md space-y-3">
                    <div class="text-5xl">${pct >= 80 ? '🏆' : '💪'}</div>
                    <h4 class="text-xl font-black text-slate-900 dark:text-white">Kết quả: ${quizState.score}/${quizState.items.length} (${pct}%)</h4>
                    <p class="text-xs text-slate-500 dark:text-slate-400">Các câu làm sai đã được tự động đưa vào mục ⚠️ Từ hay sai để em ôn lại.</p>
                    <button type="button" onclick="window.VocabHub.restartQuiz()" class="px-5 py-2.5 rounded-xl text-xs font-black bg-blue-600 hover:bg-blue-500 text-white cursor-pointer">🔄 Làm bài mới</button>
                </div>
            `;
            return;
        }

        const item = quizState.items[quizState.index];
        const letters = ['A', 'B', 'C', 'D'];
        body.innerHTML = `
            ${renderScopeSelectBar('setQuizScope', true)}
            <div class="aseta-panel-enter max-w-2xl mx-auto p-4 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-md space-y-4">
                <div class="flex items-center justify-between text-xs font-bold text-slate-500">
                    <span>Câu ${quizState.index + 1}/${quizState.items.length}</span>
                    <span>Đúng: <strong class="text-emerald-600 dark:text-emerald-400">${quizState.score}</strong></span>
                </div>
                <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 text-center space-y-1.5">
                    <div class="text-xl sm:text-2xl font-black text-slate-900 dark:text-white break-words">${esc(item.primaryWord)}</div>
                    <div class="flex items-center justify-center gap-2 flex-wrap">
                        <span class="text-xs font-mono text-sky-700 dark:text-sky-300">${esc(item.ipa || '')}</span>
                        <span class="text-xs font-bold text-indigo-600 dark:text-indigo-300">${esc(fmtType(item.type))}</span>
                        <button type="button" onclick="window.VocabHub.speakByStt(${item.stt})"
                                class="px-2 py-0.5 rounded-lg text-[11px] font-bold bg-sky-500/15 text-sky-700 dark:text-sky-300 cursor-pointer">🔊 Nghe</button>
                    </div>
                </div>
                <div class="space-y-2">
                    ${quizState.options.map((opt, idx) => {
                        const isCorrect = opt.stt === item.stt;
                        let cls = 'bg-white dark:bg-slate-950 border-slate-200 dark:border-white/10 hover:border-blue-400';
                        let mark = '';
                        if (quizState.answered) {
                            if (isCorrect) { cls = 'aseta-answer-pop bg-emerald-500/15 border-emerald-500 text-emerald-900 dark:text-emerald-200'; mark = '<span class="ml-auto">✅</span>'; }
                            else if (idx === quizState.selectedIdx) { cls = 'aseta-wrong-shake bg-rose-500/15 border-rose-500 text-rose-900 dark:text-rose-200'; mark = '<span class="ml-auto">❌</span>'; }
                            else cls = 'opacity-55 border-slate-200 dark:border-white/5';
                        }
                        return `
                            <button type="button" ${quizState.answered ? 'disabled' : ''} onclick="window.VocabHub.quizChoose(${idx})"
                                    class="aseta-spring-card w-full p-3.5 sm:p-4 min-h-[56px] rounded-2xl border-2 text-left text-xs sm:text-sm font-bold flex items-center gap-3 cursor-pointer ${cls}">
                                <span class="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-black text-xs shrink-0">${letters[idx]}</span>
                                <span class="flex-1 break-words">${esc(opt.primaryMeaning)}</span>
                                ${mark}
                            </button>
                        `;
                    }).join('')}
                </div>
                ${quizState.answered ? `
                <div class="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-white/10 text-xs space-y-1">
                    <div><strong>${esc(item.displayWord)}</strong>: ${esc(item.fullMeaning || item.primaryMeaning)}</div>
                    ${item.example ? `<div class="italic text-slate-600 dark:text-slate-300">${esc(item.example)}</div>` : ''}
                </div>
                <div class="flex justify-end">
                    <button type="button" onclick="window.VocabHub.quizNext()" class="px-5 py-2.5 rounded-xl text-xs font-black bg-blue-600 hover:bg-blue-500 text-white cursor-pointer">
                        ${quizState.index + 1 >= quizState.items.length ? 'Xem kết quả (Enter) ➜' : 'Câu tiếp theo (Enter) ➜'}
                    </button>
                </div>` : ''}
            </div>
        `;
    }

    // =========================================================================
    // 15. TAB 6: BẢNG TRA CỨU 197 TỪ (ZERO SCROLL RESET ON STAR/MASTER)
    // =========================================================================
    function getFilteredListItems() {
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
        return { baseItems, filtered };
    }

    function renderSingleListCardHtml(item) {
        const topic = getTopicById(item.topicId);
        const isM = progress.mastered.includes(item.stt);
        const isS = progress.starred.includes(item.stt);
        return `
            <div id="vhListRow_${item.stt}" class="p-3.5 rounded-2xl bg-white dark:bg-slate-900/90 border ${isM ? 'border-emerald-500/40' : 'border-slate-200 dark:border-white/10'} shadow-2xs flex flex-col gap-1.5">
                <div class="flex items-start justify-between gap-2">
                    <div class="min-w-0">
                        <div class="flex items-center gap-1.5 flex-wrap">
                            <span class="text-[10px] font-black text-slate-400">#${item.stt}</span>
                            <span class="text-sm sm:text-base font-black text-blue-700 dark:text-sky-300 break-words">${esc(item.displayWord)}</span>
                            ${item.ipa ? `<span class="text-xs font-mono text-slate-500 dark:text-slate-400">${esc(item.ipa)}</span>` : ''}
                            <span class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-indigo-500/12 text-indigo-700 dark:text-indigo-300">${esc(item.type)}</span>
                            ${topic ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">${topic.icon} ${esc(topic.shortTitle)}</span>` : ''}
                        </div>
                        <div class="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 mt-0.5 break-words">
                            ${esc(item.fullMeaning || item.primaryMeaning)}
                        </div>
                    </div>
                    <div class="flex items-center gap-1 shrink-0">
                        <button type="button" onclick="window.VocabHub.speakByStt(${item.stt})"
                                class="w-8 h-8 rounded-xl bg-sky-500/12 hover:bg-sky-500/25 text-sky-700 dark:text-sky-300 flex items-center justify-center text-xs cursor-pointer" title="Phát âm">🔊</button>
                        <button type="button" onclick="window.VocabHub.toggleStar(${item.stt})"
                                class="w-8 h-8 rounded-xl ${isS ? 'bg-amber-400 text-slate-950' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'} flex items-center justify-center text-xs cursor-pointer" title="Gắn sao">${isS ? '⭐' : '☆'}</button>
                        <button type="button" onclick="window.VocabHub.toggleMastered(${item.stt})"
                                class="w-8 h-8 rounded-xl ${isM ? 'bg-emerald-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'} flex items-center justify-center text-xs cursor-pointer" title="Đánh dấu thuộc">✓</button>
                    </div>
                </div>
                ${(item.wordForm || item.collocation || getDistinctNote(item) || item.example) ? `
                <div class="text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5 pt-1 border-t border-slate-100 dark:border-white/5">
                    ${item.wordForm ? `<div><strong class="text-indigo-600 dark:text-indigo-300">Word form:</strong> ${esc(item.wordForm)}</div>` : ''}
                    ${item.collocation ? `<div><strong class="text-emerald-600 dark:text-emerald-300">Collocation:</strong> ${esc(item.collocation)}</div>` : ''}
                    ${getDistinctNote(item) ? `<div><strong class="text-amber-700 dark:text-amber-300">Lưu ý:</strong> ${esc(getDistinctNote(item))}</div>` : ''}
                    ${item.example ? `<div class="italic text-slate-500 dark:text-slate-400">Ex: ${esc(item.example)}</div>` : ''}
                </div>` : ''}
            </div>
        `;
    }

    function renderListCardsHtml(items) {
        if (!items.length) {
            return `<div class="p-8 text-center text-xs text-slate-500 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-white/10">Không tìm thấy từ vựng phù hợp.</div>`;
        }
        return items.map(renderSingleListCardHtml).join('');
    }

    function renderListTab() {
        const body = document.getElementById('vhBody');
        if (!body) return;
        const { baseItems, filtered } = getFilteredListItems();

        body.innerHTML = `
            ${renderScopeSelectBar('setListScope', true)}

            <div class="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 mb-3 flex flex-col sm:flex-row gap-2">
                <div class="relative flex-1">
                    <input id="vhListSearchInput" type="text" value="${esc(listState.search)}"
                           oninput="window.VocabHub.setListSearch(this.value)"
                           placeholder="🔍 Tìm từ tiếng Anh, nghĩa tiếng Việt, Word form, Collocation..."
                           class="w-full px-3.5 pr-9 py-2 rounded-xl text-xs font-semibold bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-blue-500">
                    <button id="vhListClearBtn" type="button" onclick="window.VocabHub.clearListSearch()"
                            class="${listState.search ? '' : 'hidden'} absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-200 text-[10px] font-black cursor-pointer">✕</button>
                </div>
                <select onchange="window.VocabHub.setListFlagFilter(this.value)"
                        class="px-3 py-2 rounded-xl text-xs font-bold bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-white/10">
                    <option value="all" ${listState.flagFilter === 'all' ? 'selected' : ''}>Tất cả trạng thái (${baseItems.length})</option>
                    <option value="unmastered" ${listState.flagFilter === 'unmastered' ? 'selected' : ''}>Chưa thuộc</option>
                    <option value="mastered" ${listState.flagFilter === 'mastered' ? 'selected' : ''}>✅ Đã thuộc</option>
                    <option value="starred" ${listState.flagFilter === 'starred' ? 'selected' : ''}>⭐ Đã gắn sao</option>
                    <option value="mistakes" ${listState.flagFilter === 'mistakes' ? 'selected' : ''}>⚠️ Hay sai</option>
                </select>
            </div>

            <div id="vhListCountLabel" class="text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-2">
                Hiển thị <strong>${filtered.length}</strong> / ${baseItems.length} từ vựng
            </div>

            <div id="vhListRowsContainer" class="space-y-2">
                ${renderListCardsHtml(filtered)}
            </div>
        `;
    }

    // =========================================================================
    // 16. KEYBOARD SHORTCUTS & TAB ROUTING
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
            if (!typing && oralState.mode === 'self') {
                if (e.code === 'Space' && !oralState.selfRevealed) {
                    e.preventDefault();
                    window.VocabHub.oralSelfReveal();
                } else if (oralState.selfRevealed) {
                    if (e.key === '1') { e.preventDefault(); window.VocabHub.oralSelfMark(false); }
                    if (e.key === '2' || e.key === 'Enter') { e.preventDefault(); window.VocabHub.oralSelfMark(true); }
                }
            }
        } else if (activeTab === 'flashcards' && !typing) {
            if (e.code === 'Space') { e.preventDefault(); window.VocabHub.fcFlip(); }
            if (e.key === 'ArrowRight') { e.preventDefault(); window.VocabHub.fcNav(1); }
            if (e.key === 'ArrowLeft') { e.preventDefault(); window.VocabHub.fcNav(-1); }
        } else if (activeTab === 'spelling') {
            if (e.key === 'Enter' && spellState.answered) {
                e.preventDefault();
                window.VocabHub.spellNext();
            }
        } else if (activeTab === 'quiz' && !typing) {
            if (e.key === 'Enter' && quizState.answered) {
                e.preventDefault();
                window.VocabHub.quizNext();
            } else if (!quizState.answered && !quizState.finished) {
                const idx = ['1', '2', '3', '4'].indexOf(e.key);
                if (idx >= 0 && quizState.options[idx]) {
                    e.preventDefault();
                    window.VocabHub.quizChoose(idx);
                }
            }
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
    // 17. EMBEDDED TOPIC HUB (INSIDE TIẾNG ANH 11 FOLDER)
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
    // 18. PUBLIC API (window.VocabHub)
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
            scrollBodyTop();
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
            scrollBodyTop();
        },
        openTopic(topicId, tab) { this.open(tab || 'oral', topicId); },
        openOralTest(scope) { this.open('oral', scope || 'all'); },
        openFlashcards(scope) { this.open('flashcards', scope || activeScope || 'all'); },
        openMatchGame(scope) { this.open('match', scope || activeScope || 'all'); },
        openQuiz(scope) { this.open('quiz', scope || activeScope || 'all'); },
        openCheatSheet(scope) { this.open('list', scope || 'all'); },
        renderEmbeddedTopicHub,
        speak: speakEnglish,
        speakByStt,
        setTopicsUnitFilter(u) { topicsUnitFilter = u; renderTopicsTab(); },

        // Oral Test actions
        setOralScope(scope) {
            cleanupTimers();
            initOralSession(scope, false);
            renderOralTab();
            scrollBodyTop();
        },
        setOralMode(mode) {
            if (autoAdvanceTimer) { clearTimeout(autoAdvanceTimer); autoAdvanceTimer = null; }
            oralState.mode = mode;
            persistOralSession();
            renderOralTab();
        },
        setOralDraft(val) {
            oralState.typedDraft = val;
        },
        toggleVoice() {
            progress.voiceEnabled = !progress.voiceEnabled;
            if (!progress.voiceEnabled) stopSpeech();
            saveProgress();
            renderOralTab();
        },
        toggleAutoAdvance() {
            progress.autoAdvance = !progress.autoAdvance;
            saveProgress();
            renderOralTab();
            showMiniToast(progress.autoAdvance ? '⚡ Bật tự chuyển câu khi đúng' : '⏸ Tắt tự chuyển câu', 'info');
        },
        replayTeacherVoice() {
            if (!oralState.currentItem) return;
            const prev = progress.voiceEnabled;
            progress.voiceEnabled = true;
            speakVietnamesePrompt(getCleanTeacherPrompt(oralState.currentItem));
            progress.voiceEnabled = prev;
        },
        restartOral() {
            cleanupTimers();
            initOralSession(oralState.scope, true);
            renderOralTab();
            scrollBodyTop();
        },
        oralChooseMcq(stt) {
            if (oralState.answered || !oralState.currentItem) return;
            oralState.selectedStt = stt;
            recordOralOutcome(stt === oralState.currentItem.stt, false);
        },
        oralSubmitType() {
            if (oralState.answered || !oralState.currentItem) return;
            const inp = document.getElementById('vhOralTypeInput');
            const val = inp ? inp.value : oralState.typedDraft;
            oralState.typedDraft = val;
            if (!val.trim()) {
                showMiniToast('Hãy nhập từ tiếng Anh hoặc bấm Xem đáp án', 'warn');
                if (inp) inp.focus();
                return;
            }
            const res = checkTypedAnswer(val, oralState.currentItem);
            recordOralOutcome(res.ok, res.almost);
        },
        oralHint() {
            if (!oralState.currentItem || oralState.answered) return;
            oralState.hintLevel++;
            const rawTarget = (oralState.currentItem.primaryWord || '').split(/\s+vs\s+|\s*\/\s*/i)[0].trim();
            const revealChars = Math.min(rawTarget.length, oralState.hintLevel * 2);
            const hintStr = rawTarget.slice(0, revealChars) + rawTarget.slice(revealChars).replace(/[a-zA-Z]/g, '•');
            const box = document.getElementById('vhOralHintBox');
            const txt = document.getElementById('vhOralHintText');
            if (box && txt) {
                box.classList.remove('hidden');
                txt.textContent = hintStr;
                const inp = document.getElementById('vhOralTypeInput');
                if (inp) inp.focus();
            } else {
                renderOralTab();
            }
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
            recordOralOutcome(!!ok, false, { instantNext: true });
        },
        oralNext() {
            cleanupTimers();
            prepareNextOralQuestion();
            renderOralTab();
            scrollBodyTop();
        },

        // Flashcard actions (in-place smooth flip!)
        setFcScope(scope) { initFlashcards(scope); renderFlashcardsTab(); },
        fcFlip() {
            fcState.flipped = !fcState.flipped;
            const cardEl = document.getElementById('vhFlashcardInner');
            if (cardEl) {
                cardEl.classList.toggle('is-flipped', fcState.flipped);
            } else {
                renderFlashcardsTab();
            }
        },
        fcNav(delta) {
            if (!fcState.items.length) return;
            fcState.index = (fcState.index + delta + fcState.items.length) % fcState.items.length;
            fcState.flipped = false;
            renderFlashcardsTab();
        },
        fcTouchStart(e) {
            if (e && e.touches && e.touches[0]) fcState.touchStartX = e.touches[0].clientX;
        },
        fcTouchEnd(e) {
            if (!e || !e.changedTouches || !e.changedTouches[0]) return;
            const dx = e.changedTouches[0].clientX - fcState.touchStartX;
            if (Math.abs(dx) > 55) {
                this.fcNav(dx < 0 ? 1 : -1);
            }
        },
        fcToggleShuffle() { fcState.shuffled = !fcState.shuffled; initFlashcards(activeScope); renderFlashcardsTab(); },
        fcToggleUnmastered() { fcState.onlyUnmastered = !fcState.onlyUnmastered; initFlashcards(activeScope); renderFlashcardsTab(); },
        fcResetFilter() { fcState.onlyUnmastered = false; activeScope = 'all'; initFlashcards('all'); renderFlashcardsTab(); },
        fcToggleAutoPlay() {
            if (fcState.autoPlayTimer) {
                clearInterval(fcState.autoPlayTimer);
                fcState.autoPlayTimer = null;
                renderFlashcardsTab();
            } else {
                fcState.autoPlayTimer = setInterval(() => {
                    if (!fcState.flipped) {
                        window.VocabHub.fcFlip();
                    } else {
                        fcState.flipped = false;
                        fcState.index = (fcState.index + 1) % Math.max(1, fcState.items.length);
                        renderFlashcardsTab();
                    }
                }, 2600);
                renderFlashcardsTab();
            }
        },

        // Match game actions (race-safe & flicker-free)
        setMatchScope(scope) { initMatchGame(scope); renderMatchTab(); },
        restartMatch() { initMatchGame(activeScope); renderMatchTab(); },
        matchPick(uid) {
            if (matchState.finished) return;
            const card = matchState.cards.find(c => c.uid === uid);
            if (!card || card.matched) return;
            if (matchState.wrongTimer) {
                clearTimeout(matchState.wrongTimer);
                matchState.wrongTimer = null;
                matchState.wrongPair = null;
            }
            if (!matchState.selected) {
                matchState.selected = card;
                updateMatchGridOnly();
                return;
            }
            if (matchState.selected.uid === card.uid) {
                matchState.selected = null;
                updateMatchGridOnly();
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
                    renderMatchTab();
                } else {
                    updateMatchGridOnly();
                }
            } else {
                matchState.wrongPair = [matchState.selected.uid, card.uid];
                matchState.selected = null;
                if (window.AudioHelper && window.AudioHelper.playWrong) window.AudioHelper.playWrong();
                updateMatchGridOnly();
                matchState.wrongTimer = setTimeout(() => {
                    matchState.wrongPair = null;
                    matchState.wrongTimer = null;
                    if (activeTab === 'match' && !matchState.finished) updateMatchGridOnly();
                }, 480);
            }
        },

        // Spelling actions (preserves draft!)
        setSpellScope(scope) { initSpelling(scope); renderSpellingTab(); },
        setSpellDraft(val) { spellState.typedDraft = val; },
        spellHint() {
            if (!spellState.items.length || spellState.answered) return;
            const item = spellState.items[spellState.index % spellState.items.length];
            spellState.hintLevel++;
            const raw = (item.primaryWord || '').split(/\s+vs\s+|\s*\/\s*/i)[0].trim();
            const hintStr = raw.slice(0, spellState.hintLevel * 2) + raw.slice(spellState.hintLevel * 2).replace(/[a-zA-Z]/g, '•');
            const box = document.getElementById('vhSpellHintBox');
            const txt = document.getElementById('vhSpellHintText');
            if (box && txt) {
                box.classList.remove('hidden');
                txt.textContent = hintStr;
                const inp = document.getElementById('vhSpellInput');
                if (inp) inp.focus();
            } else {
                renderSpellingTab();
            }
        },
        spellSubmit() {
            if (spellState.answered || !spellState.items.length) return;
            const item = spellState.items[spellState.index % spellState.items.length];
            const inp = document.getElementById('vhSpellInput');
            const val = inp ? inp.value : spellState.typedDraft;
            spellState.typedDraft = val;
            if (!val.trim()) {
                showMiniToast('Hãy gõ từ tiếng Anh trước khi kiểm tra', 'warn');
                if (inp) inp.focus();
                return;
            }
            const res = checkTypedAnswer(val, item);
            spellState.answered = true;
            spellState.lastOk = res.ok;
            spellState.lastAlmost = !!res.almost;
            if (res.ok) {
                spellState.score++;
                spellState.streak++;
                if (!progress.mastered.includes(item.stt)) progress.mastered.push(item.stt);
                progress.mistakes = progress.mistakes.filter(id => id !== item.stt);
                saveProgress();
                updateHeaderStats();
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
            spellState.typedDraft = '';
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
            scrollBodyTop();
        },

        // List explorer actions (in-place updates!)
        setListScope(scope) { activeScope = scope; renderListTab(); },
        setListFlagFilter(flag) { listState.flagFilter = flag; renderListTab(); },
        clearListSearch() {
            listState.search = '';
            const inp = document.getElementById('vhListSearchInput');
            if (inp) { inp.value = ''; inp.focus(); }
            this.setListSearch('');
        },
        setListSearch(val) {
            listState.search = val;
            const clearBtn = document.getElementById('vhListClearBtn');
            if (clearBtn) clearBtn.classList.toggle('hidden', !val);
            const container = document.getElementById('vhListRowsContainer');
            const countLabel = document.getElementById('vhListCountLabel');
            if (!container) { renderListTab(); return; }
            const { baseItems, filtered } = getFilteredListItems();
            if (countLabel) countLabel.innerHTML = `Hiển thị <strong>${filtered.length}</strong> / ${baseItems.length} từ vựng`;
            container.innerHTML = renderListCardsHtml(filtered);
        },

        // Global toggles (in-place DOM update for List & Flashcards — zero scroll jump!)
        toggleStar(stt) {
            ensureAccountProgress();
            const isNowStarred = !progress.starred.includes(stt);
            if (isNowStarred) progress.starred.push(stt);
            else progress.starred = progress.starred.filter(id => id !== stt);
            saveProgress();
            updateHeaderStats();

            if (activeTab === 'list') {
                const row = document.getElementById(`vhListRow_${stt}`);
                const item = getItemByStt(stt);
                if (row && item && listState.flagFilter !== 'starred') {
                    row.outerHTML = renderSingleListCardHtml(item);
                    return;
                }
            } else if (activeTab === 'flashcards') {
                const btn = document.getElementById('vhFcStarBtn');
                if (btn) {
                    btn.className = `px-3.5 py-2.5 rounded-xl text-xs font-black cursor-pointer border ${isNowStarred ? 'bg-amber-400 text-slate-950 border-amber-400' : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/10'}`;
                    btn.textContent = isNowStarred ? '⭐ Đã sao' : '☆ Gắn sao';
                    return;
                }
            }
            renderActiveTab();
        },
        toggleMastered(stt) {
            ensureAccountProgress();
            const isNowMastered = !progress.mastered.includes(stt);
            if (isNowMastered) {
                progress.mastered.push(stt);
                progress.mistakes = progress.mistakes.filter(id => id !== stt);
            } else {
                progress.mastered = progress.mastered.filter(id => id !== stt);
            }
            saveProgress();
            updateHeaderStats();

            if (activeTab === 'list') {
                const row = document.getElementById(`vhListRow_${stt}`);
                const item = getItemByStt(stt);
                if (row && item && listState.flagFilter !== 'mastered' && listState.flagFilter !== 'unmastered') {
                    row.outerHTML = renderSingleListCardHtml(item);
                    return;
                }
            } else if (activeTab === 'flashcards') {
                const btn = document.getElementById('vhFcMasterBtn');
                const badge = document.getElementById('vhFcMasteredBadge');
                if (btn && !fcState.onlyUnmastered) {
                    btn.className = `px-4 py-2.5 rounded-xl text-xs font-black cursor-pointer border ${isNowMastered ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'}`;
                    btn.textContent = isNowMastered ? '✅ Đã thuộc' : '✓ Đánh dấu thuộc';
                    if (badge) badge.classList.toggle('hidden', !isNowMastered);
                    return;
                }
            }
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

    window.addEventListener('DOMContentLoaded', () => {
        if (window.AzotaApp) {
            window.AzotaApp.openUnit4VocabCheatSheet = () => window.VocabHub.open('topics');
            window.AzotaApp.openVocabHub = (tab, scope) => window.VocabHub.open(tab || 'topics', scope);
            window.AzotaApp.openOralTest = (scope) => window.VocabHub.openOralTest(scope || 'all');
            window.AzotaApp.openFlashcards = (scope) => window.VocabHub.openFlashcards(scope || 'all');
        }
    });
})(window);
