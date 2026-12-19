# FloodSim/EXP-2026-148: a short review sheet for Kyle. For each site, only the spots that need a human look at the aerial
# photo, each with one plain question. One PNG per site (aerial close-ups, numbered) + review/<site>.geojson (spots only).
#   python review148.py <map dir> <out dir>
import sys, os, json, math
import numpy as np
from PIL import Image
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
from pyproj import Transformer
MAP, OUT = sys.argv[1], sys.argv[2]; os.makedirs(OUT, exist_ok=True); Image.MAX_IMAGE_PIXELS = None
to_m = Transformer.from_crs(4326, 3857, always_xy=True)
NAMES = {'01467048': 'Pennypack Creek', '01480015': 'Red Clay Creek', '01408029': 'Manasquan River', '01410784': 'Great Egg Harbor R. (Sicklerville)'}
def centre(geom):
    c = geom['coordinates']
    while isinstance(c[0], list) and isinstance(c[0][0], list): c = c[0]
    if isinstance(c[0], list): a = np.array(c); return float(a[:, 0].mean()), float(a[:, 1].mean())
    return float(c[0]), float(c[1])
WBF = {'01467048': 26, '01480015': 27, '01408029': 15, '01410784': 9}   # EXP-146 regional-curve bankfull width (m)
def spots(F, site):
    g = next(f for f in F if f['properties']['layer'] == 'gauge')
    out = [dict(where=centre(g['geometry']), title='At the gauge', label='gauge', q='The model reads high here. In the photo: does a bridge cross the creek '
                'at the gauge? About how wide is the creek bank to bank, here and just downstream? A creek this size is usually about %d m wide.' % WBF[site])]
    for f in F:
        p = f['properties']; c = p.get('concern'); s = p.get('structure')
        if c == 'flat_ws':
            br = any('bridge' in w for w in p['what'])
            out.append(dict(where=centre(f['geometry']), title='Flat water ' + p['label'].split('flat water surface ')[1].split(' (')[0], length=p['length_m'],
                            q=('The model\'s water goes flat for %d m here, as if something holds it back. A bridge is listed here. '
                               'In the photo, does the creek get narrower at the bridge, or is there a weir or rapids?' % p['length_m']) if br else
                              ('The model\'s water goes flat for %d m here, as if something holds it back. '
                               'In the photo, is there a dam, weir, bridge, rapids or a narrowing across the creek? If so, what?' % p['length_m']),
                            label=p['label']))
        elif c == 'ponding_behind_feature':
            out.append(dict(where=centre(f['geometry']), title=f"Blocked stream: {p['label'].split(' on ')[-1].replace(' (build list)', '')}",
                            q='The model\'s ground blocks this stream here, so water ponds %.1f m deep behind it. In the photo, is there a pipe, culvert or bridge '
                              'that lets the stream through (a road or path crossing the stream)?' % p['pond_m'], label=p['label']))
        elif s == 'dam/weir' and p['kind'] == 'mapped':
            out.append(dict(where=centre(f['geometry']), title='Weir (from OpenStreetMap)', q='OpenStreetMap shows a weir here, but the model has no weir. '
                            'Can you see it in the photo (a line of white water or a low wall across the creek)?', label=p['label']))
    main = NAMES[site].split(' (')[0].replace('R.', 'River')
    for o in out:
        if o['title'].startswith('Blocked stream') and main.split()[0] not in o['title']:
            o['title'] += ' (side stream, lower priority)'
    rank = lambda o: 0 if o['title'] == 'At the gauge' else 1 if o['title'].startswith('Flat') else 2 if o['title'].startswith('Weir') else 3 + ('lower priority' in o['title'])
    return sorted(out, key=rank)
summary = {}
for site, nm in NAMES.items():
    gj = json.load(open(os.path.join(MAP, f'{site}.geojson'), encoding='utf-8')); F = gj['features']; S = spots(F, site)
    meta = json.load(open(os.path.join(MAP, f'{site}-aerial.json'), encoding='utf-8')); x0, y0, x1, y1 = meta['bbox_3857']
    im = Image.open(os.path.join(MAP, f'{site}-aerial.jpg')); Wp, Hp = im.size
    px = lambda lon, lat: ((to_m.transform(lon, lat)[0] - x0) / (x1 - x0) * Wp, (y1 - to_m.transform(lon, lat)[1]) / (y1 - y0) * Hp)
    g = next(f for f in F if f['properties']['layer'] == 'gauge'); gpx = px(*g['geometry']['coordinates'])
    e = next(f for f in F if f['properties']['layer'] == 'gauge')['properties']['e_median_m']
    feats = []
    n = len(S); fig = plt.figure(figsize=(14, 5.2 + 4.6 * math.ceil(n / 2) if n else 6.5))
    ax0 = fig.add_axes([0.03, 1 - 5.0 / fig.get_figheight(), 0.94, 4.6 / fig.get_figheight()]); ax0.imshow(im); ax0.set_axis_off()
    ax0.plot(*gpx, marker='^', ms=14, mfc='yellow', mec='k'); ax0.annotate('USGS gauge', gpx, xytext=(8, -8), textcoords='offset points', color='yellow', fontsize=10, weight='bold')
    for k, sp in enumerate(S, 1):
        q_ = px(*sp['where']); ax0.plot(*q_, 'o', ms=22, mfc='none', mec='red', mew=2.5); ax0.annotate(str(k), q_, color='white', fontsize=12, weight='bold', ha='center', va='center')
    ax0.set_title(f"{nm} ({site}): model reads {e:+.2f} m high at the gauge. " + (f"{n} spot(s) to check in the photo" if n else "nothing to check here"), fontsize=12)
    for k, sp in enumerate(S, 1):
        r_, c_ = divmod(k - 1, 2); h = 4.2 / fig.get_figheight(); top = 1 - (5.3 + 4.6 * r_) / fig.get_figheight()
        ax = fig.add_axes([0.03 + 0.48 * c_, top - h, 0.22, h]); cx, cy = px(*sp['where']); half = 150 / ((x1 - x0) / Wp * math.cos(math.radians(sp['where'][1])))  # 250 m each way
        ax.imshow(im.crop((int(cx - half), int(cy - half), int(cx + half), int(cy + half)))); ax.plot(half, half, 'o', ms=30, mfc='none', mec='red', mew=2.5); ax.set_axis_off()
        ax.set_title(f'{k}. {sp["title"]}', fontsize=10, loc='left')
        tx = fig.add_axes([0.26 + 0.48 * c_, top - h, 0.21, h]); tx.set_axis_off()
        import textwrap; tx.text(0, 0.95, '\n'.join(textwrap.wrap(sp['q'], 42)) + '\n\n(300 m across; red ring = the spot)', va='top', fontsize=10)
        feats.append({'type': 'Feature', 'geometry': {'type': 'Point', 'coordinates': [round(sp['where'][0], 6), round(sp['where'][1], 6)]},
                      'properties': {'layer': 'review', 'number': k, 'title': sp['title'], 'question': sp['q'], 'from': sp['label'], 'kind': 'model', 'source': 'EXP-147 / EXP-148, model ground and OSM'}})
    fig.text(0.03, 0.005, f"Photo: USGS The National Map imagery (public domain). Spots from the FloodSim model run {gj['properties']['run']} (highest flow step) and OpenStreetMap (ODbL). DEV data.", fontsize=8)
    fig.savefig(os.path.join(OUT, f'review-{site}.png'), dpi=90); plt.close(fig)
    json.dump({'type': 'FeatureCollection', 'name': f'{site} review spots', 'features': feats}, open(os.path.join(OUT, f'{site}.geojson'), 'w', encoding='utf-8'), indent=1)
    summary[site] = [dict(number=f_['properties']['number'], title=f_['properties']['title'], question=f_['properties']['question']) for f_ in feats]
    print(site, len(S), [s_['title'] for s_ in S], flush=True)
json.dump(summary, open(os.path.join(OUT, 'review.json'), 'w', encoding='utf-8'), indent=1)
print('ALL_DONE')
