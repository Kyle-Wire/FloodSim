// Storm surge fast loop (FASTLOOP.md): fetch what the cloud cannot reach. Run on a machine that reaches USGS.
//   node benchmarks/surge/fetch.mjs
// Writes data/stn-events.json (COUNTS of high-water marks by event, state and environment: no elevations, so held-out
// events stay unread) and data/sandy-hwms.json (every Sandy 2012 mark, all fields: Sandy is the DEV event).
// Source: USGS Short-Term Network through api.waterdata.usgs.gov/stnservices (US government work, public domain).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), out = path.join(here, 'data');
const API = 'https://api.waterdata.usgs.gov/stnservices';
const STATES = ['NY', 'NJ', 'CT', 'RI', 'MA', 'DE', 'MD', 'VA', 'PA', 'NC', 'SC', 'GA', 'FL', 'AL', 'MS', 'LA', 'TX'];
const head = process.env.USGS_API_KEY ? { headers: { 'X-Api-Key': process.env.USGS_API_KEY } } : {};
async function get(url) {
  for (let i = 0; ; i++) {
    const r = await fetch(url, head).catch(e => ({ ok: false, status: e.message }));
    if (r.ok) return r.json();
    if (i >= 3) throw new Error(`${r.status} ${url}`);
    await new Promise(ok => setTimeout(ok, 5000 * (i + 1)));
  }
}
fs.mkdirSync(out, { recursive: true });
const counts = {}, sandy = [], fields = new Set();
for (const st of STATES) {
  let rows; try { rows = await get(`${API}/hwms/filteredhwms/?states=${st}`); } catch (e) { console.log(`${st}: FAILED ${e.message}`); continue; }
  for (const h of rows) {
    const ev = h.event_name ?? `event ${h.event_id}`, env = h.environment ?? h.hwm_environment ?? '?';
    const c = ((counts[ev] ??= {})[st] ??= { n: 0, coastal: 0, navd88: 0 });
    c.n++; if (/coast/i.test(env)) c.coastal++; if (/NAVD\s*88/i.test(h.vertical_datum_name ?? '') && Number.isFinite(h.elev_ft)) c.navd88++;
    if (/sandy/i.test(ev)) { sandy.push({ ...h, state_fetched: st }); Object.keys(h).forEach(k => fields.add(k)); }
  }
  console.log(`${st}: ${rows.length} marks, ${rows.filter(h => /sandy/i.test(h.event_name ?? '')).length} Sandy`);
}
fs.writeFileSync(path.join(out, 'stn-events.json'), JSON.stringify({ fetched: new Date().toISOString(), source: `${API}/hwms/filteredhwms/?states=<ST>`, note: 'counts only', counts }, null, 1));
fs.writeFileSync(path.join(out, 'sandy-hwms.json'), JSON.stringify({ fetched: new Date().toISOString(), source: `${API}/hwms/filteredhwms/?states=<ST>`, fields: [...fields], marks: sandy }));
console.log(`Sandy: ${sandy.length} marks; fields: ${[...fields].join(', ')}`);
// Storm-tide sensor peaks (optional: the route is not confirmed; a failure is reported and is not fatal)
for (const route of ['peaksummaries/filteredpeaks/?states=NY,NJ,CT', 'peaksummaries/filteredpeaks/?states=NY', 'events/']) {
  try { const d = await get(`${API}/${route}`); const f = path.join(out, `stn-${route.split('/')[0]}.json`);
    const keep = route.startsWith('events') ? d : d.filter(p => /sandy/i.test(p.event_name ?? ''));
    fs.writeFileSync(f, JSON.stringify(keep)); console.log(`${route}: ${d.length} rows, ${keep.length} kept, keys ${Object.keys(d[0] ?? {}).join(', ')}`); if (route.startsWith('peak')) break;
  } catch (e) { console.log(`${route}: not available (${e.message})`); }
}
