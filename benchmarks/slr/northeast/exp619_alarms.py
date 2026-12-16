#!/usr/bin/env python3
"""EXP-2026-619 readout: EXP-616's never-wet FloodNet sensors under the water-path gauge map (screen.py GAUGE_BY=water).

North Channel 8517201 is a datum station with no recent water levels: its highest DEV-day high water is taken as Sandy
Hook's plus the MHHW difference (0.83 - 0.735 m), stated. Needs the water-path dump (SCREEN_DUMP) from screen.py.
    SCREEN_DUMP=/tmp/slr619 python3 exp619_alarms.py
"""
import json, os
import numpy as np, pandas as pd
HERE = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(HERE, 'results')
d = np.load(os.path.join(os.environ.get('SCREEN_DUMP', '/tmp/slr619'), 'exp610-nyc-full.npz'))
c, a, f0, e = d['transform']; near = d['near']; gs = list(d['gauges'])
name = {'8518750': 'battery', '8516945': 'kingspt', '8531680': 'sandyhook', '8517201': 'northchannel'}
res616 = json.load(open(os.path.join(R, 'exp616-result.json'))); hw = dict(res616['hw_max_dev'])
hw['northchannel'] = hw['sandyhook'] + (0.83 - 0.735)
S = pd.read_csv(os.path.join(HERE, '..', '..', 'tidal', 'data', 'floodnet-sensors.csv')).rename(columns={'Sensor ID': 'sid', 'Latitude': 'lat', 'Longitude': 'lon'}).set_index('sid')
N = pd.read_csv(os.path.join(R, 'exp616-negatives.csv'))
g2 = []
for sid in N.sid:
    lo, la = S.loc[sid, 'lon'], S.loc[sid, 'lat']
    g2.append(name[gs[near[int((la - f0) / e), int((lo - c) / a)]]])
N['gauge_water'] = g2
# same installed-period window is not re-derived: scale each sensor's own hw_max by its gauge's whole-period max ratio
N['hw_water'] = [h - hw[g] + hw[g2_] for h, g, g2_ in zip(N.hw_max, N.gauge, N.gauge_water)]
N['alarm_water'] = (N.S <= N.hw_water).astype(int)
T = pd.read_csv(os.path.join(R, 'exp616-sensors.csv'))
T['gauge_water'] = [name[gs[near[int((la - f0) / e), int((lo - c) / a)]]] for la, lo in zip(T.lat, T.lon)]
out = dict(exp='EXP-2026-619', alarms_straight=int(N.alarm.sum()), alarms_water=int(N.alarm_water.sum()),
           alarm_rows=N[(N.alarm == 1) | (N.alarm_water == 1)][['sid', 'gauge', 'gauge_water', 'hw_max', 'hw_water', 'S']].to_dict('records'),
           gauge_moves_negatives=N.groupby(['gauge', 'gauge_water']).size().reset_index().values.tolist(),
           primary_gauges=T[T.primary == 1][['name', 'gauge', 'gauge_water']].values.tolist())
json.dump(out, open(os.path.join(R, 'exp619-alarms.json'), 'w'), indent=1, default=str)
print(json.dumps(out, indent=1, default=str))
