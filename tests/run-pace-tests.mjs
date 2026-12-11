// Per-host pacing of the cache proxy (server/pace.mjs). Usage: node tests/run-pace-tests.mjs
// A fake clock and sleep: nothing here waits or touches the network.
import { offlineHosts, isOffline } from '../server/pace.mjs';
import { makePacer, retryAfterMs, isRefusal, HOST_PACE, COOL_BASE_MS, COOL_MAX_MS } from '../server/pace.mjs';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); if (!ok) fails++; };
const clock = () => { let t = 1e6; return { now: () => t, sleep: async (ms) => { t += ms; }, add: (ms) => { t += ms; } }; };
const H = 'mtarchive.geol.iastate.edu';

check('retry-after: seconds, an HTTP date, and junk', retryAfterMs('120') === 120e3 && retryAfterMs('Fri, 11 Dec 2026 10:30:00 GMT', Date.parse('2026-12-11T10:29:00Z')) === 60e3
  && retryAfterMs('soon') === null && retryAfterMs(null) === null && retryAfterMs('-5') === null);
check('refusal: 429 always, 503 only with a retry-after, 500 and 404 never', isRefusal(429, null) && isRefusal(503, '30') && !isRefusal(503, null) && !isRefusal(500, null) && !isRefusal(404, '30'));
check('the Iowa State hosts go one at a time with a gap', HOST_PACE[H].parallel === 1 && HOST_PACE[H].gapMs >= 1000 && HOST_PACE['mesonet.agron.iastate.edu'] === HOST_PACE[H]);

{ // FLOODSIM_OFFLINE
  const none = offlineHosts(undefined), two = offlineHosts(' Mtarchive.geol.iastate.edu, mesonet.agron.iastate.edu '), all = offlineHosts('all');
  check('offline: unset means no host is offline', !isOffline(none, H) && !isOffline(none, 'example.org'));
  check('offline: listed hosts only, case and spaces ignored', isOffline(two, H) && isOffline(two, 'MESONET.agron.iastate.edu') && !isOffline(two, 'data.cityofnewyork.us'));
  check('offline: "all" covers every host', isOffline(all, H) && isOffline(all, 'example.org'));
}
{ // the 11 Dec burst: 12 files asked for at once start at least a gap apart, never two in flight
  const c = clock(), p = makePacer({ now: c.now, sleep: c.sleep, rules: { [H]: { parallel: 1, gapMs: 3000 } } });
  const starts = []; let inFlight = 0, most = 0;
  await Promise.all(Array.from({ length: 12 }, async () => { const done = await p.acquire(H); starts.push(c.now()); most = Math.max(most, ++inFlight); await c.sleep(200); inFlight--; done(); }));
  const gaps = starts.slice(1).map((t, i) => t - starts[i]);
  check('12 requests at once: one in flight at a time', most === 1, `most ${most}`);
  check('12 requests at once: every start at least 3 s after the last', gaps.every(g => g >= 3000), `least gap ${Math.min(...gaps)} ms`);
  check('12 requests at once: all 12 are sent', starts.length === 12);
}
{ // an unlisted host keeps the default: several in flight, no gap
  const c = clock(), p = makePacer({ now: c.now, sleep: c.sleep });
  let inFlight = 0, most = 0; const t0 = c.now();
  const turns = await Promise.all(Array.from({ length: 6 }, () => p.acquire('example.org')));
  check('other hosts: six at once, no waiting', turns.every(Boolean) && c.now() === t0);
  turns.forEach(d => d());
}
{ // a refusal: nothing more is sent, queued requests included, until the cool-down ends
  const c = clock(), p = makePacer({ now: c.now, sleep: c.sleep, rules: { [H]: { parallel: 1, gapMs: 3000 } } });
  const first = await p.acquire(H);
  const queued = [p.acquire(H), p.acquire(H), p.acquire(H)];
  const ms = p.refused(H, null); first();
  const got = await Promise.all(queued);
  check('refused: the cool-down with no retry-after is the base', ms === COOL_BASE_MS, `${ms} ms`);
  check('refused: requests already queued are not sent', got.every(g => g === null));
  check('refused: a new request during the cool-down is not sent', (await p.acquire(H)) === null && p.cooling(H) > 0);
  c.add(COOL_BASE_MS + 1);
  const again = await p.acquire(H);
  check('refused: after the cool-down the host is asked again', typeof again === 'function' && p.cooling(H) === 0);
  const ms2 = p.refused(H, null); again();
  check('refused twice in a row: the cool-down doubles', ms2 === 2 * COOL_BASE_MS, `${ms2} ms`);
  for (let i = 0; i < 10; i++) p.refused(H, null);
  check('refused many times: the doubling stops at the cap', p.refused(H, null) === COOL_MAX_MS);
  check('the publisher\'s retry-after wins when it is longer, past the cap too', p.refused(H, '3600') === 3600e3);
  c.add(3600e3 + 1); const t = await p.acquire(H); p.ok(H); t();
  check('a good answer clears the count', p.refused(H, null) === COOL_BASE_MS);
}
{ // one host's cool-down does not hold another
  const c = clock(), p = makePacer({ now: c.now, sleep: c.sleep });
  p.refused(H, '600');
  check('a cool-down is per host', (await p.acquire(H)) === null && typeof (await p.acquire('mesonet.agron.iastate.edu')) === 'function');
}
process.exit(fails ? 1 : 0);
