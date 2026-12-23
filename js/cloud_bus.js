// =========================================================================
// ASETA CLOUD BUS v1.0 & CENTRAL TICKER
// Unifies all 4 Cloud Gist engines (Progress, Presence, Profiles, Solutions):
// 1. In-Flight GET Deduplication & 8s TTL Coalescing (4 GETs -> 1 GET)
// 2. Shared ETag Conditional Requests (304 Not Modified = 0 bytes, 0 quota)
// 3. Serialized Write Queue Mutex + Multi-File Coalescing (zero 409/403 clashes)
// 4. Visibility-Aware Central Ticker (pauses idle work when tab hidden)
// 5. Real-time Telemetry for Admin Diagnostics Panel
// =========================================================================

(function (window) {
    "use strict";

    const GIST_API_URL = "https://api.github.com/gists/589a26500953aa5bbd464b463c1cfd65";
    const GET_CACHE_TTL_MS = 8000;
    const COALESCE_WINDOW_MS = 320;

    let sharedFiles = null; // { [filename]: { content, truncated, raw_url } }
    let sharedEtag = null;
    let lastFetchOkAt = 0;
    let inFlightGet = null;

    // Write Mutex & Multi-File Coalescing Queue
    let pendingFiles = {}; // { [filename]: { content, resolvers: [], token, callers: [] } }
    let coalesceTimer = null;
    let writeChain = Promise.resolve();
    let globalPatchCooldownUntil = 0;

    const stats = {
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

    function normalizeAuthHeader(token) {
        if (!token) return null;
        return token.startsWith("Bearer ") || token.startsWith("token ") ? token : ("Bearer " + token);
    }

    /**
     * Unified Gist GET with in-flight deduplication, 8s TTL cache, and ETag 304 support.
     * Returns: { ok, status, notModified, files, fromCache }
     */
    async function fetchGist(opts = {}) {
        const force = !!opts.force;
        const useEtag = opts.useEtag !== false;
        const token = opts.token || "";
        const now = Date.now();

        // 1. Return fresh TTL-cached files without hitting network if not forced
        if (!force && sharedFiles && (now - lastFetchOkAt) < GET_CACHE_TTL_MS) {
            stats.coalescedGets++;
            return { ok: true, status: 200, notModified: false, files: sharedFiles, fromCache: true };
        }

        // 2. Join existing in-flight GET request if one is already running
        if (inFlightGet && !force) {
            stats.coalescedGets++;
            return inFlightGet;
        }

        const runFetch = async () => {
            const t0 = performance.now();
            try {
                const headers = { "Accept": "application/vnd.github+json" };
                const auth = normalizeAuthHeader(token);
                if (auth) headers["Authorization"] = auth;
                if (useEtag && sharedEtag && sharedFiles && !force) {
                    headers["If-None-Match"] = sharedEtag;
                }

                stats.httpGets++;
                const res = await fetch(GIST_API_URL, { headers, cache: "no-store" });
                stats.lastLatencyMs = Math.round(performance.now() - t0);
                stats.lastUpdatedAt = Date.now();

                if (res.status === 304) {
                    stats.notModified304++;
                    stats.lastStatus = "304 OK";
                    lastFetchOkAt = Date.now();
                    return { ok: true, status: 304, notModified: true, files: sharedFiles || {}, fromCache: false };
                }

                if (!res.ok) {
                    stats.errors++;
                    stats.lastStatus = "GET " + res.status;
                    diag("warn", `Gist GET failed (${res.status}) for ${opts.caller || "unknown"}`);
                    return { ok: false, status: res.status, notModified: false, files: sharedFiles, fromCache: false };
                }

                const etag = res.headers.get("ETag") || res.headers.get("etag");
                if (etag) sharedEtag = etag;

                const data = await res.json();
                if (data && data.files && typeof data.files === "object") {
                    sharedFiles = data.files;
                }
                lastFetchOkAt = Date.now();
                stats.lastStatus = "200 OK";
                return { ok: true, status: 200, notModified: false, files: sharedFiles || {}, fromCache: false };
            } catch (err) {
                stats.errors++;
                stats.lastStatus = "Network Error";
                diag("warn", `Gist GET error: ${err && err.message ? err.message : "offline"}`);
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
     * Flush all coalesced file writes inside the serialized write mutex.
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

                const filesPayload = {};
                let chosenToken = "";
                fileNames.forEach(fn => {
                    filesPayload[fn] = { content: batch[fn].content };
                    if (!chosenToken && batch[fn].token) chosenToken = batch[fn].token;
                });

                const t0 = performance.now();
                try {
                    stats.httpPatches++;
                    const headers = {
                        "Accept": "application/vnd.github+json",
                        "Content-Type": "application/json"
                    };
                    const auth = normalizeAuthHeader(chosenToken);
                    if (auth) headers["Authorization"] = auth;

                    const res = await fetch(GIST_API_URL, {
                        method: "PATCH",
                        headers,
                        body: JSON.stringify({ files: filesPayload })
                    });

                    stats.lastLatencyMs = Math.round(performance.now() - t0);
                    stats.lastUpdatedAt = Date.now();

                    if (res.ok) {
                        stats.lastStatus = "PATCH 200";
                        sharedEtag = null; // Force next GET to receive canonical fresh ETag
                        if (!sharedFiles) sharedFiles = {};
                        fileNames.forEach(fn => {
                            sharedFiles[fn] = { content: batch[fn].content, truncated: false };
                        });
                        lastFetchOkAt = Date.now();
                        const newEtag = res.headers.get("ETag") || res.headers.get("etag");
                        fileNames.forEach(fn => {
                            batch[fn].resolvers.forEach(r => r({ ok: true, status: res.status, etag: newEtag }));
                        });
                    } else {
                        stats.errors++;
                        stats.lastStatus = "PATCH " + res.status;
                        const retryAfterSec = Number(res.headers.get("retry-after") || 0);
                        if (res.status === 403 || res.status === 429) {
                            const cooldown = Math.max(60000, retryAfterSec * 1000);
                            globalPatchCooldownUntil = Date.now() + cooldown;
                            diag("warn", `Gist PATCH rate-limited (${res.status}), global cooldown ${Math.round(cooldown / 1000)}s`);
                        } else {
                            diag("warn", `Gist PATCH failed (${res.status}) for [${fileNames.join(", ")}]`);
                        }
                        fileNames.forEach(fn => {
                            batch[fn].resolvers.forEach(r => r({ ok: false, status: res.status, retryAfterSec }));
                        });
                    }
                } catch (err) {
                    stats.errors++;
                    stats.lastStatus = "PATCH NetErr";
                    diag("warn", `Gist PATCH network error: ${err && err.message ? err.message : "offline"}`);
                    fileNames.forEach(fn => {
                        batch[fn].resolvers.forEach(r => r({ ok: false, status: 0, error: err }));
                    });
                }
            });
        }, COALESCE_WINDOW_MS);
    }

    /**
     * Queue a serialized PATCH for a single Gist file.
     * Keepalive beacons (pagehide) bypass the coalesce delay so browsers don't drop them.
     */
    function patchGistFile(filename, contentString, opts = {}) {
        if (!filename || typeof contentString !== "string") {
            return Promise.resolve({ ok: false, status: 400 });
        }
        if (!opts.token || !String(opts.token).trim()) {
            return Promise.resolve({ ok: false, status: 401, noToken: true });
        }

        if (opts.keepalive) {
            const headers = {
                "Accept": "application/vnd.github+json",
                "Content-Type": "application/json"
            };
            const auth = normalizeAuthHeader(opts.token || "");
            if (auth) headers["Authorization"] = auth;
            stats.httpPatches++;
            return fetch(GIST_API_URL, {
                method: "PATCH",
                headers,
                body: JSON.stringify({ files: { [filename]: { content: contentString } } }),
                keepalive: true
            }).then(res => ({ ok: res.ok, status: res.status })).catch(() => ({ ok: false, status: 0 }));
        }

        return new Promise((resolve) => {
            if (!pendingFiles[filename]) {
                pendingFiles[filename] = {
                    content: contentString,
                    token: opts.token || "",
                    resolvers: [resolve]
                };
            } else {
                // Coalesce newer write to same file
                stats.coalescedPatches++;
                pendingFiles[filename].content = contentString;
                if (opts.token) pendingFiles[filename].token = opts.token;
                pendingFiles[filename].resolvers.push(resolve);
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
        version: "1.0",
        GIST_API_URL,
        fetchGist,
        patchGistFile,
        getStats
    });

    window.AsetaCloudBus = AsetaCloudBus;
    window.AsetaTicker = AsetaTicker;
})(window);
