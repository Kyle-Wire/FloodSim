"""Flag Sandy sensors whose recorded peak looks cut short, and rebuild the DEV sites' sensor lifts without them.

Rule (set 10 Dec 2026 before it was run; it uses sensor records only, never the high-water marks). A row of
data/sandy-sensor-peaks.json is "peak suspect" when both hold against the other timed water-level rows within 15 km
(any network; crest-stage gauges have a date only, so they cannot be timed):
  1. its peak time is more than 60 minutes before the peak time of every one of them, and
  2. its peak is more than 0.3 m below the median of their peaks.
peak_suspect is true or false, or null where the rule cannot be applied (no time of its own, or no timed neighbour).

  py -3 -I benchmarks/surge/flag-sensors.py      # run again after fetch-sensors.py, which writes the rows without the flag

Adds the field peak_suspect to each row (no row or other value changes) and writes data/sensor-lift-v2.json: the method
of data/sensor-lift.json (mean peak of up to 3 USGS water-level sensors within 5 km of the box centre, minus the peak
at the site's gauge) skipping flagged sensors. It first rebuilds sensor-lift.json's numbers with nothing skipped and
stops if they differ. sensor-lift.json is only read.
"""
import datetime, json, math, os, statistics

HERE = os.path.dirname(os.path.abspath(__file__))
KM, EARLY_MIN, LOW_M = 15, 60, 0.3
D = lambda n: os.path.join(HERE, 'data', n)
load = lambda p: json.load(open(p, encoding='utf-8'))


def save(p, o):
    with open(p, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(o, f, indent=1, ensure_ascii=False)


def km(a, b, c, d):
    return math.hypot((a - c) * 111.2, (b - d) * 111.2 * math.cos(math.radians(a)))


def when(p):
    t = p['peak_utc']
    return datetime.datetime.strptime(t, '%Y-%m-%dT%H:%MZ') if t and 'T' in t else None


def check(p, rows):
    """(flag, detail) for row p against the timed rows around it."""
    t = when(p)
    if t is None:
        return None, 'no time'
    near = [q for q in rows if q is not p and when(q) and km(p['lat'], p['lon'], q['lat'], q['lon']) <= KM]
    if not near:
        return None, 'no timed neighbour'
    lead = min((when(q) - t).total_seconds() / 60 for q in near)
    low = statistics.median(q['peak_m_navd88'] for q in near) - p['peak_m_navd88']
    return lead > EARLY_MIN and low > LOW_M, {'n': len(near), 'lead': lead, 'low': low}


def lift(box, gauge_peak, rows, skip):
    w, s, e, n = box
    y, x = (s + n) / 2, (w + e) / 2
    near = sorted(((km(y, x, p['lat'], p['lon']), p) for p in rows if p['network'].startswith('USGS') and not (skip and p['peak_suspect'])),
                  key=lambda q: q[0])
    near = [q for q in near if q[0] <= 5][:3]
    if not near:
        return None
    peak = sum(p['peak_m_navd88'] for _, p in near) / len(near)
    return {'lift_m': round(peak - gauge_peak, 3), 'sensor_peak_m': round(peak, 3),
            'sensors': [{'id': p['id'], 'km': round(d, 1), 'peak_m': p['peak_m_navd88'], 'sensor': p['sensor']} for d, p in near]}


if __name__ == '__main__':
    S = load(D('sandy-sensor-peaks.json')); rows = S['peaks']
    res = [(p, *check(p, rows)) for p in rows]
    for p, flag, _ in res:
        p['peak_suspect'] = flag
    count = lambda f: sum(p['peak_suspect'] is f for p in rows)
    nt = sum(d == 'no time' for _, _, d in res)
    print(f"{len(rows)} rows: {count(True)} flagged, {count(False)} pass, {count(None)} cannot be tested ({nt} no time, {count(None) - nt} no timed neighbour within {KM} km)")
    show = lambda p, d: print(f"  {p['id']:<18} {p['state']} {p['county']:<12} {p['sensor']:<22} {p['peak_m_navd88']:.3f} m {p['peak_utc']}  {d['n']} timed neighbours, {d['lead']:.0f} min before the earliest, {d['low']:+.2f} m below their median")
    print('flagged:'); [show(p, d) for p, f, d in res if f]
    print('meets only the time half:'); [show(p, d) for p, f, d in res if f is False and d['lead'] > EARLY_MIN]

    old = load(D('sensor-lift.json')); box = {s['id']: s['box'] for s in load(os.path.join(HERE, 'sites.json'))['sites']}
    new = {}
    print('\nsite                 old lift  new lift  new edge peak  sensors skipped')
    for sid, o in old['sites'].items():
        a = lift(box[sid], o['gauge_peak'], rows, False)
        if not a or [x['id'] for x in a['sensors']] != [x['id'] for x in o['sensors']] or abs(a['lift_m'] - o['lift_m']) > 0.0015:
            raise SystemExit(f'{sid}: cannot reproduce sensor-lift.json: {a} against {o}')
        b = lift(box[sid], o['gauge_peak'], rows, True)
        gone = [x['id'] for x in o['sensors'] if next(p for p in rows if p['id'] == x['id'])['peak_suspect']]
        # a site with nothing skipped keeps its sensor-lift.json entry as it is (no last-digit rounding changes)
        new[sid] = o if not gone else {'lift_m': b['lift_m'], 'gauge': o['gauge'], 'gauge_peak': o['gauge_peak'], 'sensor_peak_m': b['sensor_peak_m'], 'sensors': b['sensors'], 'skipped': gone} if b else None
        n = new[sid]
        print(f"{sid:<20} {o['lift_m']:+8.3f}  " + (f"{n['lift_m']:+8.3f}  {n['sensor_peak_m']:13.3f}" if n else '    none') + f"  {', '.join(gone) or '-'}")
    print('DEV sites without a lift in either file:', ', '.join(s for s in box if s not in old['sites']) or 'none')
    save(D('sandy-sensor-peaks.json'), S)
    save(D('sensor-lift-v2.json'), {'source': old['source'] + '; sensors flagged peak_suspect by flag-sensors.py are skipped', 'sites': {k: v for k, v in new.items() if v}})
