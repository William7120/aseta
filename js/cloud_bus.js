// =========================================================================
// ASETA CLOUD BUS v2.0 — SUPABASE REALTIME & POSTGRES BACKEND + CENTRAL TICKER
// Powers all 4 Cloud engines (Online Presence, BXH Progress, Profiles, Solutions)
// with ZERO GitHub tokens required on student devices and ZERO 60 req/hr limits:
// 1. Atomic per-student rows in `public.aseta_presence` (zero race conditions)
// 2. Unified JSON documents in `public.aseta_cloud_files` (BXH, Profiles, Solutions)
// 3. In-Flight GET Deduplication & 6s TTL Coalescing
// 4. Serialized Write Queue Mutex + Multi-File Coalescing
// 5. Visibility-Aware Central Ticker (pauses idle work when tab hidden)
// =========================================================================

(function (window) {
    "use strict";

    const SUPABASE_URL = "https://hslmlaficscikofyttrz.supabase.co";
    const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_kTZPKvQyU9vqupGQJTVXeQ_43o2uayV";
    const GIST_API_URL = SUPABASE_URL + "/rest/v1";

    const GET_CACHE_TTL_MS = 6000;
    const COALESCE_WINDOW_MS = 260;

    let sharedFiles = null; // { [filename]: { content, truncated } }
    let lastFetchOkAt = 0;
    let inFlightGet = null;

    // Write Mutex & Multi-File Coalescing Queue
    let pendingFiles = {}; // { [filename]: { content, resolvers: [] } }
    let coalesceTimer = null;
    let writeChain = Promise.resolve();
    let globalPatchCooldownUntil = 0;

    const stats = {
        backend: "supabase",
        httpGets: 0,
        coalescedGets: 0,
        notModified304: 0,
        httpPatches: 0,
        coalescedPatches: 0,
        errors: 0,
        lastLatencyMs: 0,
        lastStatus: "idle",
        lastUpdatedAt: 0
    };

    function diag(level, msg) {
        if (window.AsetaDiagnostics && window.AsetaDiagnostics[level]) {
            window.AsetaDiagnostics[level]("cloud_bus", msg);
        }
    }

    function sbHeaders(extra = {}) {
        return {
            "apikey": SUPABASE_PUBLISHABLE_KEY,
            "Accept": "application/json",
            ...extra
        };
    }

    function normalizeFilename(filename) {
        if (filename === "aseta_solutions.json") return "aseta_solutions_v1.json";
        return filename;
    }

    function isSupabaseReady() {
        return !!(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);
    }

    /**
     * Build `aseta_presence_v1.json` content from atomic `public.aseta_presence` rows.
     */
    function presenceRowsToFileContent(rows) {
        const users = {};
        if (Array.isArray(rows)) {
            rows.forEach((r) => {
                if (!r || !r.account_id) return;
                users[r.account_id] = {
                    id: r.account_id,
                    name: r.name || "",
                    nickname: r.nickname || "",
                    avatar: r.avatar || "🎓",
                    isAdmin: !!r.is_admin,
                    status: r.status || "online",
                    activity: r.activity || "",
                    view: r.view || "dashboard",
                    lastSeen: Number(r.last_seen || 0),
                    sessionId: r.session_id || ""
                };
            });
        }
        return JSON.stringify({
            version: 2,
            updatedAt: Date.now(),
            users
        });
    }

    /**
     * Unified Cloud GET (drop-in replacement for fetchGist) with 6s TTL & in-flight deduplication.
     * Fetches `aseta_cloud_files` + `aseta_presence` in parallel from Supabase Singapore.
     */
    async function fetchGist(opts = {}) {
        const force = !!opts.force;
        const now = Date.now();

        if (!force && sharedFiles && (now - lastFetchOkAt) < GET_CACHE_TTL_MS) {
            stats.coalescedGets++;
            return { ok: true, status: 200, notModified: false, files: sharedFiles, fromCache: true };
        }

        if (inFlightGet && !force) {
            stats.coalescedGets++;
            return inFlightGet;
        }

        const runFetch = async () => {
            const t0 = performance.now();
            try {
                stats.httpGets++;
                const [filesRes, presRes] = await Promise.all([
                    fetch(`${SUPABASE_URL}/rest/v1/aseta_cloud_files?select=filename,content,updated_at`, {
                        headers: sbHeaders(),
                        cache: "no-store"
                    }),
                    fetch(`${SUPABASE_URL}/rest/v1/aseta_presence?select=*`, {
                        headers: sbHeaders(),
                        cache: "no-store"
                    })
                ]);

                stats.lastLatencyMs = Math.round(performance.now() - t0);
                stats.lastUpdatedAt = Date.now();

                if (!filesRes.ok && !presRes.ok) {
                    stats.errors++;
                    stats.lastStatus = "GET " + filesRes.status;
                    diag("warn", `Supabase GET failed (${filesRes.status}/${presRes.status}) for ${opts.caller || "unknown"}`);
                    return { ok: false, status: filesRes.status, notModified: false, files: sharedFiles, fromCache: false };
                }

                const nextFiles = { ...(sharedFiles || {}) };

                if (filesRes.ok) {
                    const rows = await filesRes.json();
                    if (Array.isArray(rows)) {
                        rows.forEach((row) => {
                            if (!row || !row.filename) return;
                            const entry = { content: String(row.content || "{}"), truncated: false };
                            nextFiles[row.filename] = entry;
                            if (row.filename === "aseta_solutions_v1.json") {
                                nextFiles["aseta_solutions.json"] = entry;
                            }
                        });
                    }
                }

                if (presRes.ok) {
                    const presRows = await presRes.json();
                    nextFiles["aseta_presence_v1.json"] = {
                        content: presenceRowsToFileContent(presRows),
                        truncated: false
                    };
                }

                sharedFiles = nextFiles;
                lastFetchOkAt = Date.now();
                stats.lastStatus = "200 OK";
                return { ok: true, status: 200, notModified: false, files: sharedFiles, fromCache: false };
            } catch (err) {
                stats.errors++;
                stats.lastStatus = "Network Error";
                diag("warn", `Supabase GET error: ${err && err.message ? err.message : "offline"}`);
                return { ok: false, status: 0, notModified: false, files: sharedFiles, fromCache: false, error: err };
            } finally {
                if (inFlightGet === promise) inFlightGet = null;
            }
        };

        const promise = runFetch();
        if (!force) inFlightGet = promise;
        return promise;
    }

    /**
     * Fetch a single student's latest presence row from Supabase (~60ms) for Strict Single-Device Lock.
     */
    async function fetchPresenceRow(accountId) {
        if (!accountId) return { ok: false, row: null };
        try {
            const res = await fetch(
                `${SUPABASE_URL}/rest/v1/aseta_presence?account_id=eq.${encodeURIComponent(accountId)}&select=account_id,status,last_seen,session_id,activity&limit=1`,
                { headers: sbHeaders(), cache: "no-store" }
            );
            if (!res.ok) return { ok: false, row: null, status: res.status };
            const rows = await res.json();
            return { ok: true, row: (Array.isArray(rows) && rows.length > 0) ? rows[0] : null, status: res.status };
        } catch (err) {
            return { ok: false, row: null, status: 0, error: err };
        }
    }

    /**
     * Atomic per-student Online Presence upsert (zero race conditions across 42 students).
     */
    async function upsertPresence(record, opts = {}) {
        if (!record || !record.id) return { ok: false, status: 400 };
        const payload = {
            account_id: String(record.id),
            name: String(record.name || "").slice(0, 80),
            nickname: String(record.nickname || "").slice(0, 40),
            avatar: String(record.avatar || "🎓").slice(0, 16),
            is_admin: !!record.isAdmin,
            status: (record.status === "offline" || record.status === "away") ? record.status : "online",
            activity: String(record.activity || "").slice(0, 80),
            view: String(record.view || "dashboard").slice(0, 40),
            last_seen: Number(record.lastSeen || Date.now()),
            session_id: String(record.sessionId || "").slice(0, 40),
            updated_at: new Date().toISOString()
        };

        const t0 = performance.now();
        try {
            stats.httpPatches++;
            const res = await fetch(`${SUPABASE_URL}/rest/v1/aseta_presence?on_conflict=account_id`, {
                method: "POST",
                headers: sbHeaders({
                    "Content-Type": "application/json",
                    "Prefer": "resolution=merge-duplicates,return=minimal"
                }),
                body: JSON.stringify(payload),
                keepalive: !!opts.keepalive
            });
            stats.lastLatencyMs = Math.round(performance.now() - t0);
            stats.lastUpdatedAt = Date.now();
            if (res.ok) {
                stats.lastStatus = "PRESENCE 200";
                return { ok: true, status: res.status };
            }
            stats.errors++;
            stats.lastStatus = "PRESENCE " + res.status;
            return { ok: false, status: res.status };
        } catch (err) {
            stats.errors++;
            stats.lastStatus = "PRESENCE NetErr";
            return { ok: false, status: 0, error: err };
        }
    }

    /**
     * Flush all coalesced file upserts inside the serialized write mutex.
     */
    function scheduleFlush() {
        if (coalesceTimer) return;
        coalesceTimer = setTimeout(() => {
            coalesceTimer = null;
            const batch = pendingFiles;
            pendingFiles = {};
            const fileNames = Object.keys(batch);
            if (fileNames.length === 0) return;

            if (fileNames.length > 1) {
                stats.coalescedPatches += (fileNames.length - 1);
            }

            writeChain = writeChain.then(async () => {
                const now = Date.now();
                if (now < globalPatchCooldownUntil) {
                    const retryAfterSec = Math.ceil((globalPatchCooldownUntil - now) / 1000);
                    fileNames.forEach(fn => {
                        batch[fn].resolvers.forEach(r => r({ ok: false, status: 429, retryAfterSec }));
                    });
                    return;
                }

                const nowIso = new Date().toISOString();
                const rowsPayload = fileNames.map((fn) => ({
                    filename: normalizeFilename(fn),
                    content: batch[fn].content,
                    updated_at: nowIso
                }));

                const t0 = performance.now();
                try {
                    stats.httpPatches++;
                    const res = await fetch(`${SUPABASE_URL}/rest/v1/aseta_cloud_files?on_conflict=filename`, {
                        method: "POST",
                        headers: sbHeaders({
                            "Content-Type": "application/json",
                            "Prefer": "resolution=merge-duplicates,return=minimal"
                        }),
                        body: JSON.stringify(rowsPayload)
                    });

                    stats.lastLatencyMs = Math.round(performance.now() - t0);
                    stats.lastUpdatedAt = Date.now();

                    if (res.ok) {
                        stats.lastStatus = "UPSERT 200";
                        if (!sharedFiles) sharedFiles = {};
                        fileNames.forEach((fn) => {
                            const entry = { content: batch[fn].content, truncated: false };
                            sharedFiles[fn] = entry;
                            sharedFiles[normalizeFilename(fn)] = entry;
                        });
                        lastFetchOkAt = Date.now();
                        fileNames.forEach(fn => {
                            batch[fn].resolvers.forEach(r => r({ ok: true, status: res.status }));
                        });
                    } else {
                        stats.errors++;
                        stats.lastStatus = "UPSERT " + res.status;
                        const retryAfterSec = Number(res.headers.get("retry-after") || 0);
                        if (res.status === 429) {
                            globalPatchCooldownUntil = Date.now() + Math.max(30000, retryAfterSec * 1000);
                        }
                        diag("warn", `Supabase UPSERT failed (${res.status}) for [${fileNames.join(", ")}]`);
                        fileNames.forEach(fn => {
                            batch[fn].resolvers.forEach(r => r({ ok: false, status: res.status, retryAfterSec }));
                        });
                    }
                } catch (err) {
                    stats.errors++;
                    stats.lastStatus = "UPSERT NetErr";
                    diag("warn", `Supabase UPSERT network error: ${err && err.message ? err.message : "offline"}`);
                    fileNames.forEach(fn => {
                        batch[fn].resolvers.forEach(r => r({ ok: false, status: 0, error: err }));
                    });
                }
            });
        }, COALESCE_WINDOW_MS);
    }

    /**
     * Queue a serialized cloud file write (drop-in replacement for patchGistFile).
     * Zero GitHub token required — automatically authenticated via Supabase Publishable Key + RLS.
     */
    function patchGistFile(filename, contentString, opts = {}) {
        if (!filename || typeof contentString !== "string") {
            return Promise.resolve({ ok: false, status: 400 });
        }
        const normName = normalizeFilename(filename);

        if (opts.keepalive) {
            stats.httpPatches++;
            return fetch(`${SUPABASE_URL}/rest/v1/aseta_cloud_files?on_conflict=filename`, {
                method: "POST",
                headers: sbHeaders({
                    "Content-Type": "application/json",
                    "Prefer": "resolution=merge-duplicates,return=minimal"
                }),
                body: JSON.stringify([{ filename: normName, content: contentString, updated_at: new Date().toISOString() }]),
                keepalive: true
            }).then(res => ({ ok: res.ok, status: res.status })).catch(() => ({ ok: false, status: 0 }));
        }

        return new Promise((resolve) => {
            if (!pendingFiles[normName]) {
                pendingFiles[normName] = {
                    content: contentString,
                    resolvers: [resolve]
                };
            } else {
                stats.coalescedPatches++;
                pendingFiles[normName].content = contentString;
                pendingFiles[normName].resolvers.push(resolve);
            }
            scheduleFlush();
        });
    }

    function getStats() {
        const savedRequests = stats.coalescedGets + stats.notModified304 + stats.coalescedPatches;
        return {
            ...stats,
            savedRequests,
            hasSharedCache: !!sharedFiles,
            cooldownRemainingSec: Math.max(0, Math.ceil((globalPatchCooldownUntil - Date.now()) / 1000))
        };
    }

    // =========================================================================
    // VISIBILITY-AWARE CENTRAL TICKER
    // =========================================================================
    const tickerCallbacks = new Map(); // id -> { fn, everySec, ticks }
    let tickerInterval = null;

    function ensureTickerRunning() {
        if (tickerInterval || tickerCallbacks.size === 0) return;
        tickerInterval = setInterval(() => {
            if (document.hidden) return;
            tickerCallbacks.forEach((entry) => {
                entry.ticks++;
                if (entry.ticks >= entry.everySec) {
                    entry.ticks = 0;
                    try { entry.fn(); } catch (_) {}
                }
            });
        }, 1000);
    }

    const AsetaTicker = Object.freeze({
        register(id, everySec, fn) {
            if (!id || typeof fn !== "function") return;
            tickerCallbacks.set(id, { fn, everySec: Math.max(1, Number(everySec) || 1), ticks: 0 });
            ensureTickerRunning();
        },
        unregister(id) {
            tickerCallbacks.delete(id);
            if (tickerCallbacks.size === 0 && tickerInterval) {
                clearInterval(tickerInterval);
                tickerInterval = null;
            }
        },
        count() {
            return tickerCallbacks.size;
        }
    });

    const AsetaCloudBus = Object.freeze({
        version: "2.0-supabase",
        SUPABASE_URL,
        GIST_API_URL,
        isSupabaseReady,
        fetchGist,
        fetchPresenceRow,
        upsertPresence,
        patchGistFile,
        getStats
    });

    window.AsetaCloudBus = AsetaCloudBus;
    window.AsetaTicker = AsetaTicker;
})(window);
