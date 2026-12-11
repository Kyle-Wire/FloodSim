// Per-host pacing for the cache proxy (server/server.mjs). Written after 11 Dec 2026: a replay day that had never been
// downloaded sent 12 radar files to mtarchive.geol.iastate.edu in 6 seconds (src/mrms.js runs 6 hours at a time, two
// files an hour), the archive answered 429, and the proxy tried each refused file three times within 4.5 seconds.
// The run failed before any modelling and the archive refused that machine for about 12 minutes.
//
// What this does, for every upstream request the proxy makes:
//   - a host's requests wait their turn: at most `parallel` in flight and at least `gapMs` between starts;
//   - a 429 (or a 503 that names a Retry-After) opens a cool-down for that host. While it lasts the proxy answers 429
//     itself, with a Retry-After, and sends nothing upstream: a limit is the publisher's and is not worked around;
//   - the cool-down is the publisher's Retry-After when it gives one, else 60 s, doubling with each refusal in a row
//     up to 10 minutes, and it clears at the first good answer.
// The pace for the Iowa State hosts (one at a time, 3 s apart) is our choice, not a limit the archive publishes. On
// 11 Dec 2026 it took 18 files in a row at that pace, then refused one after about 15 minutes and 250 files (a plain
// nginx 429, no Retry-After): a long first download will meet the cool-down and has to be resumed.
// FLOODSIM_PACE_MS overrides the gap for those hosts.
// Pure apart from the clock and the sleep, which are injected so tests run with no waiting.

const IOWA = { parallel: 1, gapMs: Number(process.env.FLOODSIM_PACE_MS) > 0 ? Number(process.env.FLOODSIM_PACE_MS) : 3000 };
export const HOST_PACE = {
  'mtarchive.geol.iastate.edu': IOWA,   // MRMS radar archive (hourly totals, 2-minute frames)
  'mesonet.agron.iastate.edu': IOWA,    // IEM daily and hourly station records
};
export const DEFAULT_PACE = { parallel: 6, gapMs: 0 };
export const COOL_BASE_MS = 60e3, COOL_MAX_MS = 600e3;

/** A Retry-After header (seconds, or an HTTP date) → milliseconds from `now`, or null when absent or unreadable. */
export function retryAfterMs(value, now = Date.now()) {
  if (value == null || value === '') return null;
  const s = Number(value);
  if (Number.isFinite(s)) return s >= 0 ? s * 1000 : null;
  const t = Date.parse(value);
  return Number.isFinite(t) ? Math.max(0, t - now) : null;
}

/** Does this answer mean "slow down"? 429 always; 503 only when the publisher names a Retry-After. */
export const isRefusal = (status, retryAfter) => status === 429 || (status === 503 && retryAfterMs(retryAfter, 0) != null);

export function makePacer({ now = Date.now, sleep = (ms) => new Promise(ok => setTimeout(ok, ms)), rules = HOST_PACE, fallback = DEFAULT_PACE } = {}) {
  const hosts = new Map();
  const state = (host) => { let s = hosts.get(host); if (!s) hosts.set(host, s = { active: 0, next: 0, waiting: [], coolUntil: 0, strikes: 0 }); return s; };
  const rule = (host) => rules[host] ?? fallback;
  return {
    /** Milliseconds of cool-down left for a host (0 = none). */
    cooling(host) { return Math.max(0, state(host).coolUntil - now()); },
    /** Wait for this host's turn. Resolves to a release function, or to null if the host is (or goes) into cool-down. */
    async acquire(host) {
      const s = state(host), r = rule(host);
      if (this.cooling(host)) return null;
      if (s.active >= r.parallel) await new Promise(ok => s.waiting.push(ok));
      if (this.cooling(host)) { s.waiting.shift()?.(); return null; } // refused while we queued: pass the turn on, send nothing
      s.active++;
      const wait = Math.max(0, s.next - now()); s.next = now() + wait + r.gapMs; // reserve the start time before sleeping
      if (wait) await sleep(wait);
      if (this.cooling(host)) { s.active--; s.waiting.shift()?.(); return null; }
      let released = false;
      return () => { if (released) return; released = true; s.active--; s.waiting.shift()?.(); };
    },
    /** The host refused: open (or lengthen) its cool-down. Returns the cool-down in ms. */
    refused(host, retryAfter) {
      const s = state(host), asked = retryAfterMs(retryAfter, now());
      const ms = Math.max(asked ?? 0, Math.min(COOL_MAX_MS, COOL_BASE_MS * 2 ** s.strikes)); // never shorter than the publisher asked
      s.strikes++; s.coolUntil = Math.max(s.coolUntil, now() + ms);
      return ms;
    },
    /** A good answer clears the count of refusals in a row. */
    ok(host) { state(host).strikes = 0; },
  };
}

// Offline hosts (FLOODSIM_OFFLINE): "all", or host names separated by commas. For a listed host the proxy serves only
// what is already in its cache and sends nothing: a miss is answered here with 504. For runs whose data was fetched
// beforehand, so that a run can never surprise a publisher with a request (11 Dec 2026: runs judged "fully cached"
// still asked Iowa State for an hourly file and gauge lists the rain itself did not need).
export function offlineHosts(v) {
  const list = String(v ?? '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
  return { all: list.includes('all'), hosts: new Set(list.filter(x => x !== 'all')) };
}
export const isOffline = (off, host) => !!off && (off.all || off.hosts.has(String(host).toLowerCase()));
