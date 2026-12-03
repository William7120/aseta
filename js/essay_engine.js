// ========================================================
// ASETA ESSAY STUDY STUDIO v2.0 (TỰ LUẬN ĐỊA LÍ 11)
// Clean, Bug-Free, Zero-Clipping Study Experience:
// 1. 🃏 Dual-Face Studio Flashcard + Mật Mã 10 Giây (auto-height, zero 3D clipping)
// 2. 🧩 Interactive Cloze Active Recall (smooth pop, zero infinite blink, progress bar)
// 3. ✍️ Smart AI Barem Grader (live word count, inline hint, zero alert())
// 4. 📊 Chart Identification Guide (clean Unicode, Light + Dark parity)
// 5. 🔊 100% Vietnamese Female Voice TTS
// ========================================================

window.EssayEngine = (function () {
    "use strict";

    let state = {
        exam: null,
        questions: [],
        currentIndex: 0,
        subMode: "flashcard", // 'flashcard' | 'cloze' | 'write' | 'chart'
        isFlipped: false,
        highlightKeywords: true,
        showWriteHint: false,
        writeWarning: "",
        mastery: {}, // { [qId]: 'mastered' | 'review' }
        clozeMode: "type", // 'type' (Điền & Chấm điểm) | 'tap' (Bấm mở nhanh)
        clozeRevealed: {}, // { [qId]: { [blankKey]: true/false } }
        clozeInputs: {}, // { [qId]: { [blankKey]: string } }
        clozeResults: {}, // { [qId]: { score, correctCount, totalCount, details } }
        clozeShowHints: false,
        lastRevealedKey: null,
        userDrafts: {}, // { [qId]: text }
        gradingResults: {}, // { [qId]: resultObject }
        isSpeechPlaying: false
    };

    function escapeHTML(str) {
        return String(str || "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function init(examData) {
        if (!examData) {
            const all = window.INITIAL_EXAMS || [];
            examData = all.find(e => e.id === "dia-11-ck1-tu-luan") || all.find(e => e.subject === "Học Tự Luận") || all[0];
        }

        stopSpeech();
        state.exam = examData;
        state.questions = (examData && Array.isArray(examData.questions)) ? examData.questions : [];
        state.currentIndex = 0;
        state.subMode = "flashcard";
        state.isFlipped = false;
        state.showWriteHint = false;
        state.writeWarning = "";
        state.lastRevealedKey = null;
        state.clozeMode = "type";
        state.clozeRevealed = {};
        state.clozeInputs = {};
        state.clozeResults = {};
        state.clozeShowHints = false;
        state.gradingResults = {};

        loadMastery();
        const hdrTitle = document.getElementById("essayViewHeaderTitle");
        if (hdrTitle && state.exam && state.exam.title) {
            hdrTitle.textContent = state.exam.title;
        }
        render();
        setupShortcuts();
    }

    function getMasteryStorageKey() {
        const examId = (state.exam && state.exam.id) ? state.exam.id : "dia-11-ck1-tu-luan";
        return `azota_essay_mastery_${examId}`;
    }

    function loadMastery() {
        try {
            state.mastery = JSON.parse(localStorage.getItem(getMasteryStorageKey()) || "{}");
        } catch (e) {
            state.mastery = {};
        }
    }

    function saveMastery() {
        try {
            localStorage.setItem(getMasteryStorageKey(), JSON.stringify(state.mastery));
        } catch (e) {}
    }

    function setSubMode(mode) {
        if (!["flashcard", "cloze", "write", "chart"].includes(mode)) return;
        state.subMode = mode;
        state.isFlipped = false;
        state.writeWarning = "";
        state.lastRevealedKey = null;
        stopSpeech();
        if (window.AudioHelper) window.AudioHelper.playClick();
        render();
    }

    function goToQuestion(idx) {
        if (idx < 0 || idx >= state.questions.length) return;
        state.currentIndex = idx;
        state.isFlipped = false;
        state.showWriteHint = false;
        state.writeWarning = "";
        state.lastRevealedKey = null;
        stopSpeech();
        if (window.AudioHelper) window.AudioHelper.playClick();
        render();
    }

    function nextQuestion() {
        if (!state.questions.length) return;
        if (state.currentIndex < state.questions.length - 1) {
            goToQuestion(state.currentIndex + 1);
        } else {
            goToQuestion(0);
        }
    }

    function prevQuestion() {
        if (state.currentIndex > 0) {
            goToQuestion(state.currentIndex - 1);
        }
    }

    function toggleFlip() {
        state.isFlipped = !state.isFlipped;
        if (!state.isFlipped) stopSpeech();
        if (window.AudioHelper) window.AudioHelper.playClick();
        renderSubModeContent();
    }

    function toggleKeywordsHighlight() {
        state.highlightKeywords = !state.highlightKeywords;
        if (window.AudioHelper) window.AudioHelper.playClick();
        renderSubModeContent();
    }

    function toggleWriteHint() {
        state.showWriteHint = !state.showWriteHint;
        if (window.AudioHelper) window.AudioHelper.playClick();
        renderSubModeContent();
    }

    function clearDraft(qId) {
        state.userDrafts[qId] = "";
        state.gradingResults[qId] = null;
        state.writeWarning = "";
        if (window.AudioHelper) window.AudioHelper.playClick();
        renderSubModeContent();
    }

    function syncDraft(qId, value) {
        state.userDrafts[qId] = value;
        if (state.writeWarning && value.trim()) {
            state.writeWarning = "";
            const warnEl = document.getElementById("essayWriteWarningBox");
            if (warnEl) warnEl.classList.add("hidden");
        }
        const wcEl = document.getElementById("essayWriteWordCount");
        if (wcEl) {
            const words = value.trim() ? value.trim().split(/\s+/).length : 0;
            wcEl.textContent = `${words} từ`;
        }
    }

    function markStatus(status) {
        const q = state.questions[state.currentIndex];
        if (!q) return;

        state.mastery[q.id] = status;
        saveMastery();

        if (status === "mastered") {
            if (window.AudioHelper) window.AudioHelper.playCorrect();
            try {
                if (window.AsetaProgressCloud && typeof window.AsetaProgressCloud.recordActivity === "function") {
                    window.AsetaProgressCloud.recordActivity({
                        type: "essay",
                        exp: 10,
                        label: `Thuộc Tự luận: ${q.short_question || ("Câu " + q.id)}`,
                        dedupeKey: `essay_master_${state.exam ? state.exam.id : "ck1"}_${q.id}`,
                        cooldownMs: 300000
                    });
                }
            } catch (_) {}
            if (window.confetti && (!window.AsetaPerfEngine || window.AsetaPerfEngine.isEnabled("confetti"))) {
                window.confetti({ particleCount: 45, spread: 58, origin: { y: 0.72 } });
            }
        } else {
            if (window.AudioHelper) window.AudioHelper.playIncorrect();
        }

        renderQuickNav();
        renderStatsPill();
        renderSubModeContent();

        if (status === "mastered" && state.currentIndex < state.questions.length - 1) {
            setTimeout(() => {
                if (state.subMode === "flashcard") nextQuestion();
            }, 550);
        }
    }

    function setupShortcuts() {
        document.removeEventListener("keydown", handleKeyShortcuts);
        document.addEventListener("keydown", handleKeyShortcuts);
    }

    function handleKeyShortcuts(e) {
        const view = document.getElementById("essayView");
        if (!view || view.classList.contains("hidden")) return;
        if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;

        if (e.code === "Space") {
            e.preventDefault();
            if (state.subMode === "flashcard") toggleFlip();
        } else if (e.key === "ArrowRight") {
            if (state.subMode !== "chart") nextQuestion();
        } else if (e.key === "ArrowLeft") {
            if (state.subMode !== "chart") prevQuestion();
        } else if (e.key === "1") {
            setSubMode("flashcard");
        } else if (e.key === "2") {
            setSubMode("cloze");
        } else if (e.key === "3") {
            setSubMode("write");
        } else if (e.key === "4") {
            setSubMode("chart");
        }
    }

    // ==========================================
    // TEXT TO SPEECH (100% GIỌNG NỮ TIẾNG VIỆT)
    // ==========================================
    let activeEssayAudio = null;
    let speechSeqToken = 0;

    function pickFemaleViVoice() {
        if (!("speechSynthesis" in window)) return null;
        const voices = window.speechSynthesis.getVoices() || [];
        const vi = voices.filter(v => (v.lang || "").toLowerCase().startsWith("vi"));
        const nonMale = vi.filter(v => !/\b(an|namminh|nam\s*minh|minh|nam|male)\b/i.test(v.name || ""));
        return nonMale.find(v => /hoaimy|hoài\s*my|linh|mai|lan|huong|female|nữ/i.test(v.name || "")) || null;
    }

    function splitIntoChunks(text, maxLen = 165) {
        const clean = String(text || "")
            .replace(/<[^>]*>?/gm, " ")
            .replace(/[•→]/g, ". ")
            .replace(/^\s*[-+]\s*/gm, "")
            .replace(/\n+/g, ". ")
            .replace(/\s+/g, " ")
            .trim();
        if (!clean) return [];
        const parts = clean.split(/(?<=[.!?;:])\s+/);
        const chunks = [];
        for (const p of parts) {
            if (p.length <= maxLen) {
                if (p.trim()) chunks.push(p.trim());
            } else {
                const words = p.split(/\s+/);
                let cur = "";
                for (const w of words) {
                    if ((cur + " " + w).trim().length > maxLen) {
                        if (cur.trim()) chunks.push(cur.trim());
                        cur = w;
                    } else {
                        cur = (cur + " " + w).trim();
                    }
                }
                if (cur.trim()) chunks.push(cur.trim());
            }
        }
        return chunks;
    }

    function speakText(text) {
        if (state.isSpeechPlaying) {
            stopSpeech();
            return;
        }
        stopSpeech();
        const chunks = splitIntoChunks(text, 165);
        if (!chunks.length) return;

        const token = ++speechSeqToken;
        state.isSpeechPlaying = true;
        updateSpeechBtnUI(true);

        const femaleLocal = pickFemaleViVoice();
        if (femaleLocal && ("speechSynthesis" in window)) {
            const utter = new SpeechSynthesisUtterance(chunks.join(". "));
            utter.voice = femaleLocal;
            utter.lang = "vi-VN";
            utter.rate = 0.96;
            utter.onend = () => { if (token === speechSeqToken) { state.isSpeechPlaying = false; updateSpeechBtnUI(false); } };
            utter.onerror = () => { if (token === speechSeqToken) { state.isSpeechPlaying = false; updateSpeechBtnUI(false); } };
            window.speechSynthesis.speak(utter);
            return;
        }

        let idx = 0;
        const playNext = () => {
            if (token !== speechSeqToken || idx >= chunks.length) {
                if (token === speechSeqToken) {
                    state.isSpeechPlaying = false;
                    updateSpeechBtnUI(false);
                }
                return;
            }
            const url = `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=tw-ob&tl=vi&q=${encodeURIComponent(chunks[idx])}`;
            const audio = new Audio(url);
            audio.playbackRate = 1.02;
            activeEssayAudio = audio;
            audio.onended = () => {
                if (token !== speechSeqToken) return;
                idx++;
                playNext();
            };
            audio.onerror = () => {
                if (token !== speechSeqToken) return;
                if ("speechSynthesis" in window) {
                    const u = new SpeechSynthesisUtterance(chunks.slice(idx).join(". "));
                    u.lang = "vi-VN";
                    u.rate = 0.96;
                    u.pitch = 1.2;
                    u.onend = () => { if (token === speechSeqToken) { state.isSpeechPlaying = false; updateSpeechBtnUI(false); } };
                    window.speechSynthesis.speak(u);
                } else {
                    state.isSpeechPlaying = false;
                    updateSpeechBtnUI(false);
                }
            };
            const p = audio.play();
            if (p && typeof p.catch === "function") p.catch(() => audio.onerror());
        };
        playNext();
    }

    function stopSpeech() {
        speechSeqToken++;
        try {
            if (activeEssayAudio) {
                activeEssayAudio.pause();
                activeEssayAudio.src = "";
                activeEssayAudio = null;
            }
        } catch (e) {}
        if ("speechSynthesis" in window) {
            try { window.speechSynthesis.cancel(); } catch (e) {}
        }
        state.isSpeechPlaying = false;
        updateSpeechBtnUI(false);
    }

    function speakCurrent() {
        const q = state.questions[state.currentIndex];
        if (q && q.full_answer) {
            speakText(q.full_answer);
        }
    }

    function updateSpeechBtnUI(isPlaying) {
        const btn = document.getElementById("essaySpeakBtn");
        if (!btn) return;
        if (isPlaying) {
            btn.innerHTML = `<span>⏹️</span> <span>Dừng Đọc</span>`;
            btn.className = "aseta-tap-btn px-3.5 py-2 rounded-xl text-xs font-black bg-rose-500 text-white shadow-md cursor-pointer flex items-center gap-1.5";
        } else {
            btn.innerHTML = `<span>🔊</span> <span>Nghe Đọc</span>`;
            btn.className = "aseta-tap-btn px-3.5 py-2 rounded-xl text-xs font-bold bg-sky-500/12 text-sky-600 dark:text-sky-300 border border-sky-500/30 hover:bg-sky-500 hover:text-white cursor-pointer flex items-center gap-1.5";
        }
    }

    // ==========================================
    // CLOZE ACTIVE RECALL & FILL-IN-THE-BLANK GRADING ENGINE
    // ==========================================
    function getClozeBlanksList(q) {
        const list = [];
        (q.cloze_items || []).forEach((item, idx) => {
            list.push({ key: `b_${idx}_1`, expected: String(item.blank || "") });
            if (item.blank2) list.push({ key: `b_${idx}_2`, expected: String(item.blank2) });
            if (item.blank3) list.push({ key: `b_${idx}_3`, expected: String(item.blank3) });
        });
        return list;
    }

    function countClozeBlanks(q) {
        const list = getClozeBlanksList(q);
        const total = list.length;
        if (state.clozeMode === "type") {
            const inputs = state.clozeInputs[q.id] || {};
            const filled = list.filter(b => (inputs[b.key] || "").trim().length > 0).length;
            return { total, open: filled };
        }
        const revealed = state.clozeRevealed[q.id] || {};
        const open = list.filter(b => !!revealed[b.key]).length;
        return { total, open };
    }

    function setClozeMode(mode) {
        if (mode !== "type" && mode !== "tap") return;
        state.clozeMode = mode;
        if (window.AudioHelper) window.AudioHelper.playClick();
        renderSubModeContent();
    }

    function toggleClozeHints() {
        state.clozeShowHints = !state.clozeShowHints;
        if (window.AudioHelper) window.AudioHelper.playClick();
        renderSubModeContent();
    }

    function syncClozeInput(qId, blankKey, value) {
        if (!state.clozeInputs[qId]) state.clozeInputs[qId] = {};
        state.clozeInputs[qId][blankKey] = value;

        // Clear stale grade badge on live edit so user can re-grade cleanly
        const q = state.questions.find(item => item.id === qId) || state.questions[state.currentIndex];
        if (q) {
            const stats = countClozeBlanks(q);
            const pct = stats.total > 0 ? Math.round((stats.open / stats.total) * 100) : 0;
            const countEl = document.getElementById("clozeProgressText");
            const barEl = document.getElementById("clozeProgressBar");
            if (countEl) countEl.innerHTML = `Đã điền <strong class="text-emerald-600 dark:text-emerald-400">${stats.open}/${stats.total}</strong> ô (${pct}%)`;
            if (barEl) barEl.style.width = `${pct}%`;
        }
    }

    function handleClozeKeydown(e, qId, blankKey) {
        if (e.key !== "Enter") return;
        e.preventDefault();
        const inputs = Array.from(document.querySelectorAll(`#essaySubModeArea input[data-cloze-qid="${qId}"]`));
        const curIdx = inputs.findIndex(el => el.getAttribute("data-cloze-key") === blankKey);
        if (curIdx >= 0 && curIdx < inputs.length - 1) {
            inputs[curIdx + 1].focus();
            inputs[curIdx + 1].select();
        } else {
            gradeClozeAnswers(qId);
        }
    }

    function stripAccentsForCloze(str) {
        return String(str || "")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/đ/g, "d")
            .replace(/Đ/g, "D")
            .toLowerCase()
            .replace(/(\d),(\d)/g, "$1.$2")
            .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()?"'–—]/g, " ")
            .replace(/\s+/g, " ")
            .trim();
    }

    function matchClozeBlank(userText, expectedText) {
        const uNorm = stripAccentsForCloze(userText);
        const eNorm = stripAccentsForCloze(expectedText);
        if (!uNorm) return false;
        if (uNorm === eNorm) return true;

        // Numbers & key symbols (e.g. 17.8, 2021, 31, 7) MUST match if expected has them
        const expectedNums = eNorm.match(/\d+(?:\.\d+)?/g) || [];
        for (const num of expectedNums) {
            if (!uNorm.includes(num)) return false;
        }

        const stopWords = new Set(["va", "cua", "cac", "nhung", "mot", "so", "ve", "la", "co", "duoc", "trong", "nhieu", "nam", "tai", "voi"]);
        const eTokens = eNorm.split(" ").filter(t => t.length > 0);
        const uTokensSet = new Set(uNorm.split(" ").filter(t => t.length > 0));

        const keyTokens = eTokens.filter(t => !stopWords.has(t));
        const targetTokens = keyTokens.length > 0 ? keyTokens : eTokens;
        if (!targetTokens.length) return false;

        let matched = 0;
        for (const tk of targetTokens) {
            if (uTokensSet.has(tk) || uNorm.includes(tk)) {
                matched++;
            }
        }
        const ratio = matched / targetTokens.length;
        return ratio >= 0.72;
    }

    function buildClozeHintPlaceholder(expected) {
        const words = String(expected || "").trim().split(/\s+/);
        if (!words.length) return "Điền từ khóa...";
        if (words.length === 1) {
            const w = words[0];
            return w.length <= 2 ? `${w[0]}...` : `${w.slice(0, 2)}...`;
        }
        return `${words[0]} ${words[1][0]}... (${words.length} từ)`;
    }

    function gradeClozeAnswers(qId) {
        const q = state.questions.find(item => item.id === qId) || state.questions[state.currentIndex];
        if (!q) return;

        // Read live DOM input values first in case of autofill/IME commit
        if (!state.clozeInputs[q.id]) state.clozeInputs[q.id] = {};
        document.querySelectorAll(`#essaySubModeArea input[data-cloze-qid="${q.id}"]`).forEach(el => {
            const k = el.getAttribute("data-cloze-key");
            if (k) state.clozeInputs[q.id][k] = el.value;
        });

        const blanks = getClozeBlanksList(q);
        const inputs = state.clozeInputs[q.id] || {};
        const details = {};
        let correctCount = 0;

        blanks.forEach(b => {
            const userVal = (inputs[b.key] || "").trim();
            const ok = matchClozeBlank(userVal, b.expected);
            if (ok) correctCount++;
            details[b.key] = { ok, user: userVal, expected: b.expected };
        });

        const totalCount = blanks.length || 1;
        const score = Math.round((correctCount / totalCount) * 100) / 10;

        state.clozeResults[q.id] = {
            score,
            correctCount,
            totalCount,
            details,
            gradedAt: new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })
        };

        if (score >= 9.0) {
            if (window.AudioHelper && window.AudioHelper.playSuccessFanfare) window.AudioHelper.playSuccessFanfare();
            else if (window.AudioHelper) window.AudioHelper.playCorrect();
            if (window.confetti && (!window.AsetaPerfEngine || window.AsetaPerfEngine.isEnabled("confetti"))) {
                window.confetti({ particleCount: 55, spread: 62, origin: { y: 0.68 } });
            }
        } else if (score >= 6.0) {
            if (window.AudioHelper) window.AudioHelper.playCorrect();
        } else {
            if (window.AudioHelper) window.AudioHelper.playIncorrect();
        }

        if (score >= 5.0 && window.AsetaProgressCloud && typeof window.AsetaProgressCloud.recordActivity === "function") {
            const clozeExp = Math.max(10, Math.round(score * 3));
            window.AsetaProgressCloud.recordActivity({
                type: "essay",
                label: `Điền khuyết Địa (${score}đ)`,
                exp: clozeExp,
                dedupeKey: `essay_cloze_${q.id}`,
                cooldownMs: 300000
            });
        }

        renderSubModeContent();
    }

    function fillAllClozeAnswers(qId) {
        const q = state.questions.find(item => item.id === qId) || state.questions[state.currentIndex];
        if (!q) return;
        const blanks = getClozeBlanksList(q);
        if (!state.clozeInputs[q.id]) state.clozeInputs[q.id] = {};
        blanks.forEach(b => {
            state.clozeInputs[q.id][b.key] = b.expected;
        });
        state.clozeResults[q.id] = null;
        if (window.AudioHelper) window.AudioHelper.playClick();
        renderSubModeContent();
    }

    function resetClozeTyping(qId) {
        const q = state.questions.find(item => item.id === qId) || state.questions[state.currentIndex];
        if (!q) return;
        state.clozeInputs[q.id] = {};
        state.clozeResults[q.id] = null;
        if (window.AudioHelper) window.AudioHelper.playClick();
        renderSubModeContent();
        setTimeout(() => {
            const first = document.querySelector(`#essaySubModeArea input[data-cloze-qid="${q.id}"]`);
            if (first) first.focus();
        }, 40);
    }

    function toggleClozeBlank(qId, blankKey) {
        if (!state.clozeRevealed[qId]) state.clozeRevealed[qId] = {};
        const nextVal = !state.clozeRevealed[qId][blankKey];
        state.clozeRevealed[qId][blankKey] = nextVal;
        state.lastRevealedKey = nextVal ? blankKey : null;
        if (window.AudioHelper) window.AudioHelper.playClick();
        renderSubModeContent();
    }

    function revealAllCloze(qId) {
        const q = state.questions.find(item => item.id === qId) || state.questions[state.currentIndex];
        if (!q || !q.cloze_items) return;
        if (!state.clozeRevealed[q.id]) state.clozeRevealed[q.id] = {};
        q.cloze_items.forEach((item, idx) => {
            state.clozeRevealed[q.id][`b_${idx}_1`] = true;
            if (item.blank2) state.clozeRevealed[q.id][`b_${idx}_2`] = true;
            if (item.blank3) state.clozeRevealed[q.id][`b_${idx}_3`] = true;
        });
        state.lastRevealedKey = null;
        if (window.AudioHelper) window.AudioHelper.playClick();
        renderSubModeContent();
    }

    function hideAllCloze(qId) {
        const q = state.questions.find(item => item.id === qId) || state.questions[state.currentIndex];
        if (!q) return;
        state.clozeRevealed[q.id] = {};
        state.lastRevealedKey = null;
        if (window.AudioHelper) window.AudioHelper.playClick();
        renderSubModeContent();
    }

    // ==========================================
    // SMART KEYWORD AI GRADER ENGINE
    // ==========================================
    function gradeUserEssay(qId) {
        const q = state.questions.find(item => item.id === qId) || state.questions[state.currentIndex];
        if (!q) return;

        const textarea = document.getElementById(`userEssayInput_${q.id}`);
        const text = (textarea ? textarea.value : (state.userDrafts[q.id] || "")).trim();
        state.userDrafts[q.id] = text;

        if (!text) {
            state.writeWarning = "Hãy gõ ít nhất 1 ý trả lời theo trí nhớ trước khi bấm Chấm Điểm nhé!";
            if (window.AudioHelper) window.AudioHelper.playIncorrect();
            renderSubModeContent();
            const ta = document.getElementById(`userEssayInput_${q.id}`);
            if (ta) ta.focus();
            return;
        }
        state.writeWarning = "";

        const normalizedInput = normalizeVietnameseText(text);
        let earnedPoints = 0;
        let totalPossible = 0;
        const criteriaResults = [];

        (q.criteria || []).forEach(crit => {
            totalPossible += crit.points || 2.0;
            const matchedKw = [];
            const missingKw = [];

            (crit.keywords || []).forEach(kw => {
                const normKw = normalizeVietnameseText(kw);
                if (normalizedInput.includes(normKw)) {
                    matchedKw.push(kw);
                } else {
                    missingKw.push(kw);
                }
            });

            const matchRatio = (crit.keywords && crit.keywords.length > 0) ? (matchedKw.length / crit.keywords.length) : 0;
            let status = "missing";
            let critScore = 0;

            if (matchRatio >= 0.5) {
                status = "passed";
                critScore = crit.points || 2.0;
            } else if (matchRatio >= 0.25) {
                status = "partial";
                critScore = (crit.points || 2.0) * 0.5;
            }

            earnedPoints += critScore;
            criteriaResults.push({
                criterion: crit,
                status,
                score: critScore,
                maxScore: crit.points || 2.0,
                matchedKw,
                missingKw
            });
        });

        const finalScore = Math.min(10.0, Math.round((earnedPoints / (totalPossible || 10.0)) * 100) / 10);

        let feedback = "";
        if (finalScore >= 9.0) {
            feedback = "Xuất sắc! Bạn đã nắm trọn vẹn các ý chính và từ khóa ăn điểm.";
            if (window.AudioHelper && window.AudioHelper.playSuccessFanfare) window.AudioHelper.playSuccessFanfare();
            if (window.confetti && (!window.AsetaPerfEngine || window.AsetaPerfEngine.isEnabled("confetti"))) {
                window.confetti({ particleCount: 65, spread: 65, origin: { y: 0.65 } });
            }
        } else if (finalScore >= 7.0) {
            feedback = "Rất tốt! Đã nhớ đa số ý quan trọng — bổ sung thêm các từ khóa đỏ bên dưới để đạt 10/10.";
            if (window.AudioHelper) window.AudioHelper.playCorrect();
        } else if (finalScore >= 5.0) {
            feedback = "Khá ổn! Bạn đã nắm được khung cơ bản, hãy ôn thêm các ý còn thiếu.";
            if (window.AudioHelper) window.AudioHelper.playClick();
        } else {
            feedback = "Thử bấm 'Xem gợi ý Mật mã 10s' hoặc luyện Điền Khuyết 1 lượt rồi viết lại nhé!";
            if (window.AudioHelper) window.AudioHelper.playIncorrect();
        }

        state.gradingResults[q.id] = {
            score: finalScore,
            totalPossible: 10.0,
            criteriaResults,
            feedback,
            evaluatedAt: new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })
        };

        if (finalScore >= 5.0 && window.AsetaProgressCloud && typeof window.AsetaProgressCloud.recordActivity === "function") {
            const essayExp = Math.max(15, Math.round(finalScore * 4));
            window.AsetaProgressCloud.recordActivity({
                type: "essay",
                label: `Chấm tự luận (${finalScore}đ)`,
                exp: essayExp,
                dedupeKey: "essay_grade_" + q.id,
                cooldownMs: 300000
            });
        }

        renderSubModeContent();
    }

    function normalizeVietnameseText(str) {
        if (!str) return "";
        return str
            .toLowerCase()
            .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()?"'–—]/g, " ")
            .replace(/\s+/g, " ")
            .trim();
    }

    function formatMnemonicHTML(mnemonic) {
        const lines = String(mnemonic || "").split("\n").map(l => l.trim()).filter(Boolean);
        if (!lines.length) return "";
        const first = lines[0];
        const rest = lines.slice(1);
        return `
            <div class="text-sm sm:text-base font-black text-amber-700 dark:text-amber-300 leading-snug">
                ${escapeHTML(first)}
            </div>
            ${rest.length ? `
                <div class="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    ${rest.map(line => `
                        <div class="px-3 py-2 rounded-xl bg-white/75 dark:bg-black/25 border border-amber-500/20 text-xs sm:text-[13px] text-slate-700 dark:text-amber-100/90 leading-relaxed font-medium">
                            ${escapeHTML(line)}
                        </div>
                    `).join("")}
                </div>
            ` : ""}
        `;
    }

    // ==========================================
    // MAIN RENDER CONTROLLER
    // ==========================================
    function render() {
        const view = document.getElementById("essayView");
        if (!view) return;
        renderQuickNav();
        renderStatsPill();
        renderSubModeContent();
    }

    function renderStatsPill() {
        const pill = document.getElementById("essayMasteryPill");
        if (!pill) return;

        const total = state.questions.length;
        const mastered = state.questions.filter(q => state.mastery[q.id] === "mastered").length;
        const percent = total > 0 ? Math.round((mastered / total) * 100) : 0;

        pill.innerHTML = `
            <div class="flex items-center gap-2">
                <span class="text-xs font-extrabold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">Đã thuộc ${mastered}/${total}</span>
                <div class="w-16 sm:w-20 bg-slate-200 dark:bg-white/10 h-2 rounded-full overflow-hidden">
                    <div class="aseta-progress-fill bg-gradient-to-r from-emerald-500 to-teal-400 h-full rounded-full" style="width: ${percent}%"></div>
                </div>
                <span class="text-[11px] font-bold text-slate-500 dark:text-slate-400 font-mono">${percent}%</span>
            </div>
        `;
    }

    function renderQuickNav() {
        const navContainer = document.getElementById("essayQuickNav");
        if (!navContainer) return;

        navContainer.innerHTML = "";

        state.questions.forEach((q, idx) => {
            const isCurrent = (idx === state.currentIndex && state.subMode !== "chart");
            const status = state.mastery[q.id] || "unseen";

            let dotClass = "bg-slate-300 dark:bg-slate-600";
            if (status === "mastered") dotClass = "bg-emerald-500";
            else if (status === "review") dotClass = "bg-amber-400";

            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `aseta-tap-btn px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer flex items-center gap-2 shrink-0 transition-all ${
                isCurrent
                    ? "bg-emerald-600 text-white border-emerald-500 shadow-md shadow-emerald-500/20"
                    : (status === "mastered"
                        ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/20"
                        : (status === "review"
                            ? "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30 hover:bg-amber-500/20"
                            : "bg-slate-100/80 dark:bg-white/[0.04] text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-white/10 hover:border-emerald-500/40"))
            }`;
            btn.innerHTML = `
                <span class="w-2 h-2 rounded-full ${isCurrent ? "bg-white" : dotClass}"></span>
                <span>Câu ${idx + 1}</span>
            `;
            btn.onclick = () => {
                if (state.subMode === "chart") state.subMode = "flashcard";
                goToQuestion(idx);
            };
            navContainer.appendChild(btn);
        });
    }

    function renderSubModeContent() {
        const area = document.getElementById("essaySubModeArea");
        if (!area) return;

        document.querySelectorAll("[id^='essay-tab-']").forEach(tab => {
            tab.className = "aseta-essay-tab px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer flex items-center gap-1.5 shrink-0 transition-all";
        });
        const currentTab = document.getElementById(`essay-tab-${state.subMode}`);
        if (currentTab) {
            currentTab.className = "aseta-essay-tab px-3 py-1.5 rounded-lg text-xs font-black bg-emerald-600 text-white shadow-sm cursor-pointer flex items-center gap-1.5 shrink-0 transition-all";
        }

        if (state.subMode === "chart") {
            area.innerHTML = buildChartGuideHTML();
            return;
        }

        const q = state.questions[state.currentIndex];
        if (!q) {
            area.innerHTML = `<div class="aseta-essay-surface p-10 rounded-3xl text-center text-slate-500 dark:text-slate-400">Không tìm thấy câu hỏi tự luận.</div>`;
            return;
        }

        if (state.subMode === "flashcard") {
            area.innerHTML = buildFlashcardHTML(q);
        } else if (state.subMode === "cloze") {
            area.innerHTML = buildClozeHTML(q);
        } else if (state.subMode === "write") {
            area.innerHTML = buildWriteHTML(q);
        }
    }

    // ==========================================
    // 1. CLEAN DUAL-FACE STUDIO FLASHCARD (ZERO CLIPPING)
    // ==========================================
    function buildFlashcardHTML(q) {
        const status = state.mastery[q.id] || "unseen";
        const total = state.questions.length;
        const isFirst = state.currentIndex === 0;

        if (!state.isFlipped) {
            // FRONT FACE: QUESTION + MẬT MÃ 10 GIÂY
            return `
                <div class="space-y-4 aseta-panel-enter">
                    <div class="aseta-essay-surface rounded-3xl p-6 sm:p-8 flex flex-col justify-between min-h-[420px] space-y-6">
                        <div class="space-y-5">
                            <!-- Card Meta Row -->
                            <div class="flex items-center justify-between gap-2 flex-wrap">
                                <div class="flex items-center gap-2 flex-wrap">
                                    <span class="px-3 py-1 rounded-full text-xs font-black bg-sky-500/12 text-sky-600 dark:text-sky-400 border border-sky-500/25">
                                        Câu ${state.currentIndex + 1} / ${total}
                                    </span>
                                    <span class="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                                        ${escapeHTML(q.category || "Tự Luận Trọng Tâm")}
                                    </span>
                                    ${status === "mastered" ? '<span class="px-2.5 py-1 rounded-full text-[11px] font-black bg-emerald-500 text-white">✓ Đã thuộc</span>' : ""}
                                    ${status === "review" ? '<span class="px-2.5 py-1 rounded-full text-[11px] font-black bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-500/35">↻ Cần ôn lại</span>' : ""}
                                </div>
                                <span class="text-xs font-bold text-slate-500 dark:text-slate-400">
                                    🎯 Đủ <strong class="text-slate-800 dark:text-white">${q.target_points || 4} ý chính</strong>
                                </span>
                            </div>

                            <!-- Big Clear Question -->
                            <h2 class="text-xl sm:text-2xl lg:text-[26px] font-black text-slate-900 dark:text-white leading-snug tracking-tight">
                                ${escapeHTML(q.question)}
                            </h2>

                            <!-- Structured Mật Mã 10 Giây Card -->
                            <div class="p-4 sm:p-5 rounded-2xl bg-amber-500/[0.08] dark:bg-amber-500/[0.09] border border-amber-500/25">
                                <div class="text-[11px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-1.5 flex items-center gap-1.5">
                                    <span>⚡</span> <span>Mẹo Ghi Nhớ 10 Giây</span>
                                </div>
                                ${formatMnemonicHTML(q.mnemonic)}
                            </div>
                        </div>

                        <!-- Bottom Controls -->
                        <div class="pt-5 border-t border-slate-200/80 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div class="flex items-center gap-2">
                                <button type="button" onclick="EssayEngine.prevQuestion()" ${isFirst ? "disabled" : ""} class="aseta-tap-btn px-3.5 py-2.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-white/10 ${isFirst ? "opacity-40 cursor-not-allowed" : "cursor-pointer hover:bg-slate-200 dark:hover:bg-white/10"}">
                                    ← Câu trước
                                </button>
                                <button type="button" onclick="EssayEngine.nextQuestion()" class="aseta-tap-btn px-3.5 py-2.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-white/10 cursor-pointer">
                                    Câu sau →
                                </button>
                            </div>

                            <button type="button" onclick="EssayEngine.toggleFlip()" class="aseta-tap-btn px-6 py-3 rounded-2xl text-xs sm:text-sm font-black bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white shadow-lg shadow-emerald-500/25 cursor-pointer flex items-center justify-center gap-2">
                                <span>🔄</span> <span>Lật Xem Đáp Án Chuẩn</span>
                                <span class="hidden sm:inline text-[10px] font-mono bg-white/20 px-1.5 py-0.5 rounded-md">Space</span>
                            </button>
                        </div>
                    </div>
                </div>
            `;
        }

        // BACK FACE: FULL STANDARD ANSWER + KEYWORDS + FEMALE TTS + MASTERY
        return `
            <div class="space-y-4 aseta-panel-enter">
                <div class="aseta-essay-surface rounded-3xl p-6 sm:p-8 flex flex-col justify-between min-h-[420px] space-y-5 border-emerald-500/35">
                    <div class="space-y-4">
                        <!-- Top Row -->
                        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-200/80 dark:border-white/10">
                            <div class="flex items-center gap-2 flex-wrap">
                                <span class="px-3 py-1 rounded-full text-xs font-black bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                                    💡 Đáp Án Chuẩn • Câu ${state.currentIndex + 1}/${total}
                                </span>
                                <span class="text-xs font-bold text-slate-500 dark:text-slate-400 truncate max-w-xs sm:max-w-md">
                                    ${escapeHTML(q.short_question || q.question)}
                                </span>
                            </div>

                            <div class="flex items-center gap-2 flex-wrap shrink-0">
                                <button type="button" onclick="EssayEngine.toggleKeywordsHighlight()" class="aseta-tap-btn px-3 py-2 rounded-xl text-xs font-bold cursor-pointer border ${
                                    state.highlightKeywords
                                        ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35"
                                        : "bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10"
                                }">
                                    ${state.highlightKeywords ? "✨ Đang tô từ khóa" : "✨ Bật tô từ khóa"}
                                </button>
                                <button type="button" id="essaySpeakBtn" onclick="EssayEngine.speakCurrent()" class="aseta-tap-btn px-3.5 py-2 rounded-xl text-xs font-bold bg-sky-500/12 text-sky-600 dark:text-sky-300 border border-sky-500/30 hover:bg-sky-500 hover:text-white cursor-pointer flex items-center gap-1.5">
                                    <span>🔊</span> <span>Nghe Đọc</span>
                                </button>
                                <button type="button" onclick="EssayEngine.toggleFlip()" class="aseta-tap-btn px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/10 cursor-pointer">
                                    ↩ Xem Đề
                                </button>
                            </div>
                        </div>

                        <!-- Clean Answer Content Box -->
                        <div class="aseta-essay-answer-box ${state.highlightKeywords ? "" : "aseta-kw-muted"} selectable-text p-5 sm:p-6 rounded-2xl bg-slate-50/90 dark:bg-[#080d18]/90 border border-slate-200/80 dark:border-emerald-500/20 text-slate-800 dark:text-slate-100 text-[15px] sm:text-base leading-[1.85]">
                            ${q.full_answer_html || escapeHTML(q.full_answer)}
                        </div>
                    </div>

                    <!-- Mastery + Next Controls -->
                    <div class="pt-4 border-t border-slate-200/80 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div class="flex items-center gap-2 flex-wrap">
                            <button type="button" onclick="EssayEngine.markStatus('review')" class="aseta-tap-btn px-4 py-2.5 rounded-xl text-xs font-bold bg-amber-500/12 text-amber-700 dark:text-amber-300 hover:bg-amber-500 hover:text-white border border-amber-500/30 cursor-pointer flex items-center gap-1.5">
                                <span>↻</span> <span>Cần Ôn Lại</span>
                            </button>
                            <button type="button" onclick="EssayEngine.markStatus('mastered')" class="aseta-tap-btn px-5 py-2.5 rounded-xl text-xs font-black bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white shadow-md shadow-emerald-500/25 cursor-pointer flex items-center gap-1.5">
                                <span>✓</span> <span>Đã Thuộc Bài (+10 EXP)</span>
                            </button>
                        </div>

                        <div class="flex items-center gap-2 self-end sm:self-auto">
                            <button type="button" onclick="EssayEngine.setSubMode('cloze')" class="aseta-tap-btn px-3.5 py-2.5 rounded-xl text-xs font-bold bg-purple-500/12 text-purple-700 dark:text-purple-300 border border-purple-500/25 hover:bg-purple-500 hover:text-white cursor-pointer">
                                🧩 Điền Khuyết
                            </button>
                            <button type="button" onclick="EssayEngine.nextQuestion()" class="aseta-tap-btn px-4 py-2.5 rounded-xl text-xs font-black bg-sky-600 hover:bg-sky-500 text-white shadow-sm cursor-pointer flex items-center gap-1">
                                <span>Câu Tiếp</span> <span>→</span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    // ==========================================
    // 2. INTERACTIVE CLOZE (FILL-IN-THE-BLANK + GRADING + QUICK REVEAL)
    // ==========================================
    function buildClozeHTML(q) {
        const isTypeMode = state.clozeMode === "type";
        const revealed = state.clozeRevealed[q.id] || {};
        const inputs = state.clozeInputs[q.id] || {};
        const gradeRes = state.clozeResults[q.id] || null;
        const items = q.cloze_items || [];
        const stats = countClozeBlanks(q);
        const pct = stats.total > 0 ? Math.round((stats.open / stats.total) * 100) : 0;

        const renderTapBlank = (key, text) => {
            const isOpen = !!revealed[key];
            const popCls = (state.lastRevealedKey === key) ? "aseta-answer-pop" : "";
            if (isOpen) {
                return `<button type="button" onclick="EssayEngine.toggleClozeBlank(${q.id}, '${key}')" title="Bấm để che lại" class="${popCls} inline-flex items-center px-2.5 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40 font-extrabold mx-0.5 cursor-pointer hover:bg-emerald-500/25 transition-colors">${escapeHTML(text)}</button>`;
            }
            return `<button type="button" onclick="EssayEngine.toggleClozeBlank(${q.id}, '${key}')" class="aseta-tap-btn inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-indigo-500/15 dark:bg-purple-500/20 text-indigo-700 dark:text-purple-200 hover:bg-indigo-600 hover:text-white border border-dashed border-indigo-400/60 dark:border-purple-400/50 text-xs font-extrabold mx-0.5 cursor-pointer"><span>🔓</span><span>Mở từ khóa</span></button>`;
        };

        const renderTypeBlank = (key, expectedText) => {
            const val = inputs[key] || "";
            const detail = gradeRes && gradeRes.details ? gradeRes.details[key] : null;
            const charLen = Math.max(8, Math.min(34, String(expectedText || "").length + 3));
            const placeholder = state.clozeShowHints ? buildClozeHintPlaceholder(expectedText) : "Điền từ khóa...";

            let stateCls = "aseta-cloze-input";
            let badgeHTML = "";
            if (detail) {
                if (detail.ok) {
                    stateCls += " is-correct";
                    badgeHTML = `<span class="inline-flex items-center justify-center w-5 h-5 rounded-full bg-emerald-500 text-white text-[10px] font-black ml-1 align-middle shrink-0" title="Chính xác!">✓</span>`;
                } else {
                    stateCls += " is-wrong";
                    badgeHTML = `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35 text-xs font-extrabold ml-1.5 align-middle"><span>→</span><span>${escapeHTML(expectedText)}</span></span>`;
                }
            }

            return `<span class="inline-flex items-center flex-wrap align-baseline mx-1 my-0.5"><input type="text" data-cloze-qid="${q.id}" data-cloze-key="${key}" value="${escapeHTML(val)}" placeholder="${escapeHTML(placeholder)}" style="width: ${charLen}ch; max-width: 100%;" oninput="EssayEngine.syncClozeInput(${q.id}, '${key}', this.value)" onkeydown="EssayEngine.handleClozeKeydown(event, ${q.id}, '${key}')" autocomplete="off" spellcheck="false" class="${stateCls}">${badgeHTML}</span>`;
        };

        const renderBlank = (key, text) => isTypeMode ? renderTypeBlank(key, text) : renderTapBlank(key, text);

        return `
            <div class="space-y-4 aseta-panel-enter">
                <div class="aseta-essay-surface rounded-3xl p-5 sm:p-7 space-y-5">
                    <!-- Header + Sub-mode toggle -->
                    <div class="flex flex-col lg:flex-row lg:items-start justify-between gap-3.5 pb-4 border-b border-slate-200/80 dark:border-white/10">
                        <div class="space-y-1.5 min-w-0">
                            <div class="flex items-center gap-2 flex-wrap">
                                <span class="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-500/30">
                                    🧩 Điền Khuyết Từ Khóa
                                </span>
                                <span id="clozeProgressText" class="text-xs font-bold text-slate-500 dark:text-slate-400">
                                    ${isTypeMode ? "Đã điền" : "Đã mở"} <strong class="text-emerald-600 dark:text-emerald-400">${stats.open}/${stats.total}</strong> ô (${pct}%)
                                </span>
                            </div>
                            <h3 class="text-base sm:text-xl font-black text-slate-900 dark:text-white leading-snug">
                                ${escapeHTML(q.question)}
                            </h3>
                            <p class="text-xs text-slate-500 dark:text-slate-400">
                                ${isTypeMode
                                    ? "Gõ từ khóa vào từng chỗ trống (không bắt buộc gõ dấu) • Nhấn <strong>Enter</strong> để nhảy ô tiếp theo và chấm điểm."
                                    : "Tự nhẩm từ khóa trong đầu rồi bấm vào từng ô để lật mở kiểm tra nhanh."}
                            </p>
                        </div>

                        <!-- Mode Switcher (Tự Gõ & Chấm vs Bấm Mở Nhanh) -->
                        <div class="flex items-center gap-1 p-1 rounded-xl bg-slate-100/90 dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/10 shrink-0 self-start">
                            <button type="button" onclick="EssayEngine.setClozeMode('type')" class="aseta-tap-btn px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-all ${
                                isTypeMode
                                    ? "bg-purple-600 text-white shadow-sm"
                                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                            }">
                                ⌨️ Tự Gõ &amp; Chấm
                            </button>
                            <button type="button" onclick="EssayEngine.setClozeMode('tap')" class="aseta-tap-btn px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-all ${
                                !isTypeMode
                                    ? "bg-purple-600 text-white shadow-sm"
                                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                            }">
                                👆 Bấm Mở Nhanh
                            </button>
                        </div>
                    </div>

                    <!-- Action Bar + Progress -->
                    <div class="space-y-3">
                        <div class="flex items-center justify-between gap-2 flex-wrap">
                            ${isTypeMode ? `
                                <div class="flex items-center gap-2 flex-wrap">
                                    <button type="button" onclick="EssayEngine.toggleClozeHints()" class="aseta-tap-btn px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                                        state.clozeShowHints
                                            ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35"
                                            : "bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10"
                                    }">
                                        💡 ${state.clozeShowHints ? "Đang bật gợi ý" : "Gợi ý chữ đầu"}
                                    </button>
                                    <button type="button" onclick="EssayEngine.fillAllClozeAnswers(${q.id})" class="aseta-tap-btn px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10 cursor-pointer">
                                        👁️ Hiện đáp án
                                    </button>
                                    <button type="button" onclick="EssayEngine.resetClozeTyping(${q.id})" class="aseta-tap-btn px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-white/[0.06] hover:bg-rose-500/15 text-slate-600 dark:text-slate-300 hover:text-rose-500 border border-slate-200 dark:border-white/10 cursor-pointer">
                                        🔄 Làm lại
                                    </button>
                                </div>
                                <button type="button" onclick="EssayEngine.gradeClozeAnswers(${q.id})" class="aseta-tap-btn px-5 py-2 rounded-xl text-xs sm:text-sm font-black bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white shadow-md shadow-purple-500/25 cursor-pointer flex items-center gap-1.5">
                                    <span>🎯</span> <span>Chấm Điểm Ngay</span>
                                </button>
                            ` : `
                                <div class="text-xs font-semibold text-slate-500 dark:text-slate-400">Chế độ lật thẻ nhanh từng từ khóa</div>
                                <div class="flex items-center gap-2">
                                    <button type="button" onclick="EssayEngine.revealAllCloze(${q.id})" class="aseta-tap-btn px-3.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600 hover:text-white border border-emerald-500/30 cursor-pointer">
                                        🔓 Mở hết
                                    </button>
                                    <button type="button" onclick="EssayEngine.hideAllCloze(${q.id})" class="aseta-tap-btn px-3.5 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/10 border border-slate-200 dark:border-white/10 cursor-pointer">
                                        🔒 Che hết
                                    </button>
                                </div>
                            `}
                        </div>

                        <div class="w-full h-1.5 rounded-full bg-slate-200/80 dark:bg-white/10 overflow-hidden">
                            <div id="clozeProgressBar" class="aseta-progress-fill h-full rounded-full bg-gradient-to-r from-purple-500 to-emerald-500" style="width: ${pct}%"></div>
                        </div>
                    </div>

                    <!-- Grade Result Banner (When graded in Type Mode) -->
                    ${isTypeMode && gradeRes ? `
                        <div class="p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 aseta-panel-enter ${
                            gradeRes.score >= 8.0
                                ? "bg-emerald-500/10 border-emerald-500/35"
                                : (gradeRes.score >= 5.0
                                    ? "bg-amber-500/10 border-amber-500/35"
                                    : "bg-rose-500/10 border-rose-500/35")
                        }">
                            <div class="flex items-center gap-3.5">
                                <div class="w-13 h-13 rounded-2xl flex flex-col items-center justify-center font-black shrink-0 border ${
                                    gradeRes.score >= 8.0
                                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/40"
                                        : (gradeRes.score >= 5.0
                                            ? "bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/40"
                                            : "bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/40")
                                }">
                                    <span class="text-lg leading-none">${gradeRes.score.toFixed(1)}</span>
                                    <span class="text-[9px] opacity-75">/10</span>
                                </div>
                                <div>
                                    <div class="text-sm font-black text-slate-900 dark:text-white">
                                        ${gradeRes.score === 10
                                            ? "🏆 Tuyệt đối 10/10! Thuộc làu từng từ khóa!"
                                            : (gradeRes.score >= 8.0
                                                ? "🎉 Rất đỉnh! Đúng " + gradeRes.correctCount + "/" + gradeRes.totalCount + " ô từ khóa."
                                                : "📌 Đúng " + gradeRes.correctCount + "/" + gradeRes.totalCount + " ô — xem đáp án xanh bên cạnh ô đỏ rồi làm lại nhé!")}
                                    </div>
                                    <div class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                        Chấm lúc ${gradeRes.gradedAt} • Các ô sai đã hiện sẵn đáp án chuẩn ngay bên cạnh
                                    </div>
                                </div>
                            </div>

                            <div class="flex items-center gap-2 shrink-0 self-end sm:self-center">
                                <button type="button" onclick="EssayEngine.resetClozeTyping(${q.id})" class="aseta-tap-btn px-3.5 py-2 rounded-xl text-xs font-bold bg-white/80 dark:bg-white/10 text-slate-700 dark:text-white border border-slate-200 dark:border-white/15 cursor-pointer">
                                    🔄 Điền Lại
                                </button>
                                <button type="button" onclick="EssayEngine.nextQuestion()" class="aseta-tap-btn px-4 py-2 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm cursor-pointer">
                                    Câu Tiếp →
                                </button>
                            </div>
                        </div>
                    ` : ""}

                    <!-- Cloze Rows -->
                    <div class="space-y-3">
                        ${items.map((item, idx) => `
                            <div class="p-4 rounded-2xl bg-slate-50/90 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.07] text-[15px] sm:text-base leading-[2.35] text-slate-800 dark:text-slate-100 flex items-start gap-3">
                                <span class="w-6 h-6 rounded-lg bg-purple-500/15 text-purple-700 dark:text-purple-300 text-xs font-black flex items-center justify-center shrink-0 mt-1.5">${idx + 1}</span>
                                <div class="flex-1 min-w-0">
                                    <span>${escapeHTML(item.before || "")}</span>
                                    ${renderBlank(`b_${idx}_1`, item.blank)}
                                    <span>${escapeHTML(item.after || "")}</span>
                                    ${item.blank2 ? renderBlank(`b_${idx}_2`, item.blank2) : ""}
                                    <span>${escapeHTML(item.after2 || "")}</span>
                                    ${item.blank3 ? renderBlank(`b_${idx}_3`, item.blank3) : ""}
                                    <span>${escapeHTML(item.after3 || "")}</span>
                                </div>
                            </div>
                        `).join("")}
                    </div>

                    <!-- Bottom Nav -->
                    <div class="pt-4 border-t border-slate-200/80 dark:border-white/10 flex items-center justify-between gap-2 flex-wrap">
                        <button type="button" onclick="EssayEngine.setSubMode('flashcard')" class="aseta-tap-btn px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/10 cursor-pointer">
                            ← Về Flashcard
                        </button>
                        <div class="flex items-center gap-2 flex-wrap">
                            ${isTypeMode ? `
                                <button type="button" onclick="EssayEngine.gradeClozeAnswers(${q.id})" class="aseta-tap-btn px-5 py-2.5 rounded-xl text-xs font-black bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white shadow-md cursor-pointer">
                                    🎯 Chấm Điểm
                                </button>
                            ` : ""}
                            <button type="button" onclick="EssayEngine.setSubMode('write')" class="aseta-tap-btn px-5 py-2.5 rounded-xl text-xs font-black bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white shadow-md cursor-pointer">
                                ✍️ Sang Tự Viết &amp; Chấm AI →
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    // ==========================================
    // 3. SMART AI KEYWORD GRADER (LIGHT + DARK CLEAN)
    // ==========================================
    function buildWriteHTML(q) {
        const savedDraft = state.userDrafts[q.id] || "";
        const result = state.gradingResults[q.id];
        const wordCount = savedDraft.trim() ? savedDraft.trim().split(/\s+/).length : 0;

        return `
            <div class="space-y-4 aseta-panel-enter">
                <div class="aseta-essay-surface rounded-3xl p-5 sm:p-7 space-y-4">
                    <!-- Header -->
                    <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-slate-200/80 dark:border-white/10">
                        <div class="space-y-1">
                            <span class="inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-black bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                                ✍️ Tự Viết &amp; Chấm Barem AI
                            </span>
                            <h3 class="text-base sm:text-xl font-black text-slate-900 dark:text-white leading-snug">
                                ${escapeHTML(q.question)}
                            </h3>
                        </div>

                        <button type="button" onclick="EssayEngine.toggleWriteHint()" class="aseta-tap-btn px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-500/12 text-amber-700 dark:text-amber-300 border border-amber-500/30 hover:bg-amber-500 hover:text-white cursor-pointer shrink-0">
                            ${state.showWriteHint ? "🙈 Ẩn gợi ý Mật mã" : "💡 Gợi ý Mật mã 10s"}
                        </button>
                    </div>

                    ${state.showWriteHint ? `
                        <div class="p-4 rounded-2xl bg-amber-500/[0.08] border border-amber-500/25 aseta-panel-enter">
                            ${formatMnemonicHTML(q.mnemonic)}
                        </div>
                    ` : ""}

                    <!-- Inline Warning (No ugly alert) -->
                    <div id="essayWriteWarningBox" class="${state.writeWarning ? "" : "hidden"} px-4 py-2.5 rounded-xl bg-rose-500/12 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs font-bold">
                        ⚠️ ${escapeHTML(state.writeWarning)}
                    </div>

                    <!-- Textarea -->
                    <div class="space-y-2">
                        <textarea id="userEssayInput_${q.id}"
                                  rows="6"
                                  oninput="EssayEngine.syncDraft(${q.id}, this.value)"
                                  placeholder="Gõ lại các ý chính theo trí nhớ của bạn... (Ví dụ: - GDP tăng khá nhanh nhưng quy mô còn nhỏ...)"
                                  class="w-full p-4 rounded-2xl bg-slate-50 dark:bg-[#080d18] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 text-sm sm:text-[15px] leading-relaxed placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/60 focus:border-emerald-500 transition-all font-sans">${escapeHTML(savedDraft)}</textarea>

                        <div class="flex items-center justify-between gap-3 flex-wrap">
                            <div class="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                                <span id="essayWriteWordCount" class="font-mono font-bold">${wordCount} từ</span>
                                <span>•</span>
                                <span>Thang điểm <strong>10.0</strong> theo barem</span>
                            </div>

                            <div class="flex items-center gap-2">
                                ${savedDraft ? `
                                    <button type="button" onclick="EssayEngine.clearDraft(${q.id})" class="aseta-tap-btn px-3.5 py-2.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 hover:text-rose-500 border border-slate-200 dark:border-white/10 cursor-pointer">
                                        Xóa nháp
                                    </button>
                                ` : ""}
                                <button type="button" onclick="EssayEngine.gradeUserEssay(${q.id})" class="aseta-tap-btn px-5 py-2.5 rounded-xl text-xs sm:text-sm font-black bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white shadow-lg shadow-emerald-500/25 cursor-pointer flex items-center gap-2">
                                    <span>🚀</span> <span>Chấm Điểm &amp; Phân Tích</span>
                                </button>
                            </div>
                        </div>
                    </div>

                    <!-- Grading Result Breakdown -->
                    ${result ? `
                        <div class="p-5 mt-2 rounded-2xl bg-slate-50 dark:bg-[#080d18] border border-slate-200 dark:border-white/10 space-y-4 aseta-panel-enter">
                            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-slate-200/80 dark:border-white/10">
                                <div class="flex items-center gap-3.5">
                                    <div class="w-14 h-14 rounded-2xl flex flex-col items-center justify-center font-black shrink-0 border ${
                                        result.score >= 8.0
                                            ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/40"
                                            : (result.score >= 5.0
                                                ? "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/40"
                                                : "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/40")
                                    }">
                                        <span class="text-xl leading-none">${result.score.toFixed(1)}</span>
                                        <span class="text-[9px] opacity-75">/10</span>
                                    </div>
                                    <div>
                                        <div class="text-[11px] font-black uppercase tracking-wider text-slate-400">Kết Quả Barem • ${result.evaluatedAt}</div>
                                        <div class="font-extrabold text-slate-800 dark:text-slate-100 text-sm mt-0.5">${escapeHTML(result.feedback)}</div>
                                    </div>
                                </div>
                            </div>

                            <div class="space-y-2.5">
                                ${result.criteriaResults.map((item, cIdx) => {
                                    const isPassed = item.status === "passed";
                                    const isPartial = item.status === "partial";
                                    const badgeColor = isPassed
                                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35"
                                        : (isPartial
                                            ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35"
                                            : "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/35");
                                    const label = isPassed ? "✓ ĐẠT" : (isPartial ? "⚠ THIẾU Ý" : "✕ CHƯA NÊU");

                                    return `
                                        <div class="p-3.5 rounded-xl bg-white dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.07] space-y-2 text-xs">
                                            <div class="flex items-start justify-between gap-2.5">
                                                <span class="font-bold text-slate-800 dark:text-slate-100 leading-relaxed">Ý ${cIdx + 1}: ${escapeHTML(item.criterion.text)}</span>
                                                <span class="px-2.5 py-0.5 rounded-full font-black text-[10px] shrink-0 border ${badgeColor}">
                                                    ${label} (+${item.score.toFixed(1)}đ)
                                                </span>
                                            </div>
                                            <div class="flex items-center gap-1.5 flex-wrap text-[11px]">
                                                ${item.matchedKw.map(kw => `<span class="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold">✓ ${escapeHTML(kw)}</span>`).join("")}
                                                ${item.missingKw.map(kw => `<span class="px-2 py-0.5 rounded-md bg-rose-500/12 text-rose-600 dark:text-rose-300 font-semibold">Thiếu: ${escapeHTML(kw)}</span>`).join("")}
                                            </div>
                                        </div>
                                    `;
                                }).join("")}
                            </div>
                        </div>
                    ` : ""}
                </div>
            </div>
        `;
    }

    // ==========================================
    // 4. CHART IDENTIFICATION MASTER GUIDE (ZERO RAW LATEX)
    // ==========================================
    function buildChartGuideHTML() {
        const charts = [
            {
                icon: "🥧",
                badge: "1 ĐẾN 3 NĂM",
                accent: "emerald",
                title: "1. Biểu Đồ TRÒN",
                kw: "\"Cơ cấu\", \"Tỉ trọng\", \"Quy mô và cơ cấu\"",
                sign: "Đơn vị là % (hoặc số liệu tuyệt đối cộng lại bằng 100%).",
                tip: "Nếu đề yêu cầu cả \"Quy mô và cơ cấu\" trong 2–3 năm thì vẽ các hình tròn có bán kính R khác nhau."
            },
            {
                icon: "🏔️",
                badge: "≥ 4 MỐC NĂM",
                accent: "purple",
                title: "2. Biểu Đồ MIỀN",
                kw: "\"Chuyển dịch cơ cấu\", \"Thay đổi cơ cấu\"",
                sign: "Bảng số liệu có từ 4 mốc năm trở lên (VD: 2000, 2005, 2010, 2015, 2021).",
                tip: "Quy tắc 3 giây: Cơ cấu ≤ 3 năm → TRÒN; Cơ cấu ≥ 4 năm → MIỀN."
            },
            {
                icon: "📈",
                badge: "TỐC ĐỘ / %",
                accent: "sky",
                title: "3. Biểu Đồ ĐƯỜNG",
                kw: "\"Tốc độ tăng trưởng\", \"Tốc độ phát triển\", \"Chỉ số phát triển\"",
                sign: "Thường có năm gốc lấy mốc 100%.",
                tip: "Cũng dùng để thể hiện sự gia tăng dân số hoặc biến động nhiệt độ qua 12 tháng."
            },
            {
                icon: "📊",
                badge: "QUY MÔ / SẢN LƯỢNG",
                accent: "amber",
                title: "4. Biểu Đồ CỘT (Đơn, Đôi, Nhóm)",
                kw: "\"Quy mô\", \"Sản lượng\", \"Số lượng\", \"Khối lượng\", \"So sánh\"",
                sign: "Giá trị tuyệt đối: tấn, triệu người, tỉ USD, kWh, nghìn ha...",
                tip: "Dùng khi so sánh độ lớn giữa các quốc gia, vùng miền hoặc qua các năm."
            },
            {
                icon: "📊+📈",
                badge: "2 ĐƠN VỊ KHÁC NHAU",
                accent: "rose",
                title: "5. Biểu Đồ KẾT HỢP (Cột + Đường • 2 Trục Tung)",
                kw: "Diện tích & Sản lượng; Sản lượng & Năng suất; Dân số & Tỉ lệ gia tăng",
                sign: "Bảng số liệu có 2 đơn vị đo hoàn toàn khác nhau (VD: Nghìn ha và Nghìn tấn, hoặc Triệu người và %).",
                tip: "Hễ thấy 2 đại lượng khác đơn vị đi cùng nhau theo chuỗi năm → chọn ngay Kết Hợp!",
                fullSpan: true
            }
        ];

        const badgeMap = {
            emerald: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
            purple: "bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30",
            sky: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30",
            amber: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
            rose: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30"
        };

        return `
            <div class="space-y-4 aseta-panel-enter">
                <div class="p-5 sm:p-6 rounded-3xl bg-gradient-to-r from-sky-600 via-indigo-600 to-blue-700 text-white shadow-xl space-y-2">
                    <div class="flex items-center gap-2 flex-wrap">
                        <span class="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-white/20 border border-white/25">📊 KỸ NĂNG ĐỊA LÍ 11</span>
                        <span class="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-amber-300 text-slate-950">NHẬN DẠNG TRONG 10 GIÂY</span>
                    </div>
                    <h2 class="text-lg sm:text-2xl font-black">Cẩm Nang Nhận Dạng 5 Dạng Biểu Đồ Địa Lí</h2>
                    <p class="text-xs sm:text-sm text-sky-100 leading-relaxed">
                        Chỉ cần soi <strong>Từ khóa vàng</strong> trong đề + đếm <strong>số năm / số đơn vị</strong> trên bảng số liệu là chọn chuẩn 100%.
                    </p>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    ${charts.map(c => `
                        <div class="aseta-essay-surface aseta-spring-card p-5 rounded-2xl space-y-2.5 ${c.fullSpan ? "md:col-span-2" : ""}">
                            <div class="flex items-center justify-between gap-2">
                                <span class="text-2xl">${c.icon}</span>
                                <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black border ${badgeMap[c.accent]}">${c.badge}</span>
                            </div>
                            <h4 class="font-black text-slate-900 dark:text-white text-base">${c.title}</h4>
                            <div class="text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 space-y-1.5 leading-relaxed">
                                <div><strong class="text-slate-900 dark:text-white">Từ khóa vàng:</strong> <em>${c.kw}</em></div>
                                <div><strong class="text-slate-900 dark:text-white">Dấu hiệu:</strong> ${c.sign}</div>
                                <div><strong class="text-slate-900 dark:text-white">Mẹo nhớ:</strong> ${c.tip}</div>
                            </div>
                        </div>
                    `).join("")}
                </div>

                <div class="aseta-essay-surface p-4 sm:p-5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <h4 class="font-extrabold text-slate-900 dark:text-white text-sm">
                            Sẵn sàng luyện Trắc nghiệm &amp; Đúng/Sai Địa Lí 11 Cuối Kì I?
                        </h4>
                        <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            Làm ngay trọn bộ 52 câu trắc nghiệm + 2 câu Đúng/Sai để chốt điểm tối đa môn Địa Lí CK1!
                        </p>
                    </div>
                    <button type="button" onclick="AzotaApp.startExam('dia-11-ck1-full', 'practice')" class="aseta-tap-btn px-5 py-2.5 rounded-xl text-xs font-black bg-gradient-to-r from-sky-600 to-blue-700 text-white shadow-md hover:from-sky-500 hover:to-blue-600 cursor-pointer shrink-0">
                        🚀 Luyện Full 54 Câu Địa CK1 →
                    </button>
                </div>
            </div>
        `;
    }

    function printCheatSheet() {
        window.print();
    }

    return {
        init,
        render,
        setSubMode,
        goToQuestion,
        nextQuestion,
        prevQuestion,
        toggleFlip,
        toggleKeywordsHighlight,
        toggleWriteHint,
        clearDraft,
        syncDraft,
        markStatus,
        toggleClozeBlank,
        revealAllCloze,
        hideAllCloze,
        setClozeMode,
        toggleClozeHints,
        syncClozeInput,
        handleClozeKeydown,
        gradeClozeAnswers,
        fillAllClozeAnswers,
        resetClozeTyping,
        gradeUserEssay,
        speakText,
        speakCurrent,
        stopSpeech,
        printCheatSheet
    };
})();
