// Fetch an observed gauge level series for sheet.mjs: USGS instantaneous values (default 01311850 Jamaica Bay at Inwood,
// parameter 62620 estuary elevation, ft NAVD88) -> [[isoUTC, metres NAVD88], ...]. Run where USGS is reachable (THE-COW).
// NOTE 11 Dec 2026: waterservices.usgs.gov now redirects to a host that times out from THE-COW; EXP-300 took the same
// series from api.waterdata.usgs.gov/ogcapi/v0 (collection "continuous"). Use that route if this one fails.
//   node benchmarks/tidal/sandbox/fetch_tide.mjs 2026-04-18T22:00Z 2026-04-19T05:00Z out.json [site] [param]
import { writeFileSync } from 'node:fs';
const [from, to, out, site = '01311850', param = '62620'] = process.argv.slice(2);
const url = `https://waterservices.usgs.gov/nwis/iv/?format=json&sites=${site}&parameterCd=${param}&startDT=${encodeURIComponent(new Date(from).toISOString())}&endDT=${encodeURIComponent(new Date(to).toISOString())}`;
const j = await (await fetch(url)).json();
const ts = j.value.timeSeries[0], unit = ts.variable.unit.unitCode, k = /ft/i.test(unit) ? 0.3048 : 1;
const rows = ts.values[0].value.filter(v => v.value !== String(ts.variable.noDataValue)).map(v => [new Date(v.dateTime).toISOString(), +v.value * k]);
writeFileSync(out, JSON.stringify(rows));
const pk = rows.reduce((a, r) => r[1] > a[1] ? r : a, rows[0]);
console.log(`${site} ${param} (${unit}, datum ${ts.variable.variableDescription}): ${rows.length} readings, peak ${pk[1].toFixed(3)} m at ${pk[0]}`);
