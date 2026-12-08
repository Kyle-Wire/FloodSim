"""BED-3 step 1: USGS Water Data API, cached. Per state: annual peaks (00060) and stream monitoring locations, in bulk
(the per-gauge calls of bed.mjs would take ~18,000 requests). Per DEV gauge: channel-measurements (check B).
NLDI: tried for reach slope; the characteristics endpoints answer 404 (8 Dec 2026), so phase 1 runs without slope.
   python benchmarks/rating/bed3/fetch.py
"""
import json
from common import *

API = 'https://api.waterdata.usgs.gov/ogcapi/v0/collections'
STATES = [f'{i:02d}' for i in range(1, 57) if i not in (3, 7, 14, 43, 52)] + ['72']


def main():
    low_priority()
    out = CACHE / 'usgs'; out.mkdir(exist_ok=True)
    n = len(STATES)
    for k, st in enumerate(STATES, 1):
        f = out / f'state-{st}.json'
        if f.exists(): continue
        locs = get_all(f'{API}/monitoring-locations/items?state_code={st}&site_type_code=ST&limit=10000'
                       f'&properties=state_name,drainage_area,altitude,monitoring_location_number&f=json')
        peaks = get_all(f'{API}/peaks/items?state_code={st}&parameter_code=00060&limit=10000'
                        f'&properties=monitoring_location_id,value,water_year&skipGeometry=true&f=json')
        L = {}
        for x in locs:
            p = x['properties']; g = (x.get('geometry') or {}).get('coordinates') or [None, None]
            L[p['monitoring_location_number']] = {'state': p['state_name'], 'areaMi2': p['drainage_area'], 'altFt': p['altitude'], 'lon': g[0], 'lat': g[1]}
        P = {}
        for x in peaks:
            p = x['properties']
            try: v = float(p['value'])
            except (TypeError, ValueError): continue
            P.setdefault(p['monitoring_location_id'].replace('USGS-', ''), []).append([p['water_year'], v])
        save_json(f, {'locs': L, 'peaks': P})
        log(f'[1/6] USGS state {k} of {n} ({st}): {len(L)} stream sites, {len(P)} with peaks')
    for s in dev_sites():
        get_all(f'{API}/channel-measurements/items?monitoring_location_id=USGS-{s["id"]}&limit=10000&f=json')
    log('[1/6] USGS API done (DEV channel-measurements cached); NLDI slope not available, phase 1 runs without slope')


if __name__ == '__main__':
    main()
