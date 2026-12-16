// EXP-2026-210 (ii): one scratch project per ponding box, copied from its PLUV-<site>-2025-10-30 project as the PLUVCB
// runs were (PLUVCB = PLUV + downspout 100, built with ?utilities=all), plus outfallCity on and outfallReach 75.
// Builds only: storm set to the Atlas 14 design, sensor points, tide and gauge start removed, so no event rain, tide or
// depth is read (same as Core's EXP-706 project copies). Writes <out>/projects/X210-<key>/project.json and <out>/boxes.json.
import fs from 'node:fs'; import path from 'node:path'; import { homedir } from 'node:os'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const D = process.env.FLOODSIM_PROJECTS || path.join(homedir(), 'Documents', 'FloodSim Projects'), O = process.argv[2] || 'C:/Users/kylew/sparc-scratch/pond3';
const SJ = JSON.parse(fs.readFileSync(path.join(here, '..', '..', 'sites.json'), 'utf8')), short = s => s.sensor.replace(/[^A-Za-z0-9-]/g, '').slice(0, 28);
const KEY = { 'BK-ocean': 'ocean', 'Q-bell-': 'bell', 'BK-utica': 'utica', 'Q-133rd': 'q133', 'BK-walla': 'wallabout', 'Q-51st-': 'q51', 'Q-white': 'linden', 'BX-alle': 'gunhill', 'M-w-125': 'w125', 'M-e-108': 'e108' };
const out = {};
for (const s of SJ.sites) {
  const key = Object.entries(KEY).find(([k]) => s.sensor.startsWith(k))[1], src = path.join(D, `PLUV-${short(s)}-2025-10-30`), p = JSON.parse(fs.readFileSync(path.join(src, 'project.json'), 'utf8')), i = p.inputs;
  p.name = 'X210-' + key; p.stormSrc = 'a14'; p.hist = null; p.obs = []; i.tCoast = false; i.startWater = 'lidar'; i.tideSite = ''; i.histEvent = '';
  i.downspout = '100'; i.outfallCity = true; i.outfallReach = '75';
  fs.mkdirSync(path.join(O, 'projects', p.name), { recursive: true }); fs.writeFileSync(path.join(O, 'projects', p.name, 'project.json'), JSON.stringify(p, null, 1));
  out[key] = { sensor: s.sensor, name: s.name, lat: s.lat, lon: s.lon, src: path.basename(src), area: p.area, drainSrc: p.drainSrc, dxSel: i.dxSel, spacing: i.spacing, designAri: i.designAri, csoOn: i.csoOn, shoreOutfalls: !!i.shoreOutfalls, downspout: i.downspout };
}
fs.writeFileSync(path.join(O, 'boxes.json'), JSON.stringify(out, null, 1)); console.table(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, { src: v.src, dx: v.dxSel, drain: v.drainSrc, cso: v.csoOn }])));
