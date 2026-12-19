# FloodSim/EXP-2026-148 cross-check map: one aerial JPEG per site from the USGS National Map USGSImageryOnly MapServer
# (public domain), model box + 200 m margin, ~2400 px on the long side, Web Mercator (EPSG:3857). Kyle's OK 19 Dec 17:34Z.
#   python aerial148.py <download dir> <map out dir>
import sys, os, json, math, io, datetime
import requests
from pyproj import Transformer
DL, OUT = sys.argv[1], sys.argv[2]; os.makedirs(DL, exist_ok=True); os.makedirs(OUT, exist_ok=True)
PRJ = os.path.join(os.path.expanduser('~'), 'Documents', 'FloodSim Projects')
SITES = {'01467048': 'RT-3 01467048 A area g100', '01480015': 'RT-3 01480015 A join tide area held', '01408029': 'RT-3 01408029 A', '01410784': 'RT-3 01410784 A peaks rising area'}
SVC = 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer'
NAIP = 'https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer'
H = {'User-Agent': 'floodsim-bench'}; to_m = Transformer.from_crs(4326, 3857, always_xy=True); to_ll = Transformer.from_crs(3857, 4326, always_xy=True)
info = {}
try: info = requests.get(SVC, params={'f': 'json'}, headers=H, timeout=60).json()
except Exception as e: info = {'error': repr(e)[:200]}
for site, p in SITES.items():
    w, s, e, n = json.load(open(os.path.join(PRJ, p, 'project.json'), encoding='utf-8'))['area']
    (x0, y0), (x1, y1) = to_m.transform(w, s), to_m.transform(e, n); k = 1 / math.cos(math.radians((s + n) / 2))   # 200 m on the ground in 3857 units
    x0, y0, x1, y1 = x0 - 200 * k, y0 - 200 * k, x1 + 200 * k, y1 + 200 * k; W, Hh = x1 - x0, y1 - y0
    sz = (2400, max(1, round(2400 * Hh / W))) if W >= Hh else (max(1, round(2400 * W / Hh)), 2400)
    used, err = None, []
    for name, url, extra in (('USGSImageryOnly (USGS The National Map)', SVC + '/export', {}), ('USGSNAIPImagery (USDA NAIP via USGS)', NAIP + '/exportImage', {})):
        prm = dict(bbox=f'{x0},{y0},{x1},{y1}', bboxSR=3857, imageSR=3857, size=f'{sz[0]},{sz[1]}', format='jpg', f='image', **extra)
        try:
            r = requests.get(url, params=prm, headers=H, timeout=300)
            if r.status_code == 200 and r.headers.get('content-type', '').startswith('image/'): used = (name, r.url, r.content); break
            err.append(f'{name}: HTTP {r.status_code} {r.headers.get("content-type")} {r.text[:150] if not r.headers.get("content-type", "").startswith("image") else ""}')
        except Exception as ex: err.append(f'{name}: {ex!r}'[:200])
    if not used: print(site, 'FAILED', err, flush=True); continue
    raw = os.path.join(DL, f'{site}-aerial.jpg'); open(raw, 'wb').write(used[2]); data = used[2]; q = None
    if len(data) > 1_200_000:
        from PIL import Image
        im = Image.open(io.BytesIO(data)).convert('RGB')
        for q in (80, 72, 65, 58):
            b = io.BytesIO(); im.save(b, 'JPEG', quality=q, optimize=True); data = b.getvalue()
            if len(data) <= 1_200_000: break
    open(os.path.join(OUT, f'{site}-aerial.jpg'), 'wb').write(data)
    (lw, ls), (le, ln) = to_ll.transform(x0, y0), to_ll.transform(x1, y1)
    meta = {'site': site, 'project': p, 'bounds': {'south': round(ls, 7), 'west': round(lw, 7), 'north': round(ln, 7), 'east': round(le, 7)},
            'bounds_note': 'image is in Web Mercator (EPSG:3857); these lon/lat are its exact corners, so place it as a Mercator image overlay', 'bbox_3857': [x0, y0, x1, y1],
            'margin_m': 200, 'size_px': list(sz), 'service': used[0], 'source_url': used[1], 'licence': 'public domain (USGS / USDA)',
            'image_date': 'not reported per pixel by the service', 'service_copyright': info.get('copyrightText'), 'service_description': (info.get('serviceDescription') or info.get('description') or '')[:400],
            'downloaded_utc': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'), 'bytes': len(data), 'recompressed_quality': q, 'fallback_errors': err}
    json.dump(meta, open(os.path.join(OUT, f'{site}-aerial.json'), 'w', encoding='utf-8'), indent=1)
    print(site, used[0], sz, f'{len(data) / 1e3:.0f} kB', flush=True)
print('ALL_DONE')
